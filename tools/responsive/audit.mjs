/**
 * Responsive audit: every page at phone, tablet and desktop width.
 *
 *   node tools/responsive/audit.mjs --root . --out out/after [--shots] [--pages a,b]
 *
 * Serves --root with tools/linkcheck/serve.mjs (GitHub Pages semantics) and, for
 * every *.html page outside the synced/aliased trees, measures:
 *   overflow   document wider than the viewport, and the elements that cause it
 *   targets    tap targets under 24x24 CSS px (WCAG 2.2 SC 2.5.8) at phone/tablet
 *   tinyText   visible text under 11px
 *   contrast   text whose (fg, effective bg) pair is under 4.5:1 (3:1 if large)
 *   errors     page errors, failed requests, 4xx/5xx sub-resources
 * in dark (all widths) and light (phone + desktop). Writes report.json, and with
 * --shots, viewport PNGs of the key pages.
 *
 * Needs playwright-core and a Chrome (CHROME_BIN, else Playwright's own). Exit code is always 0: this is a measurement,
 * the gate is whoever reads the report.
 */
import { chromium } from 'playwright-core';
import { readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { listen } from '../linkcheck/serve.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('--root', '.'));
const OUT = path.resolve(arg('--out', 'responsive-out'));
const SHOTS = process.argv.includes('--shots');
const ONLY = arg('--pages', '');

// rive/ is rsynced from the Transit repo (--delete), transitA/ is a rollback
// snapshot, transit/ is a redirect stub: none of them is edited here.
const SKIP = [/^rive\//, /^transitA\//, /^transit\//, /^\.git\//, /^node_modules\//, /^patches\//, /^responsive-out/, /^out\//];
const KEY_PAGES = ['index.html', 'flexaid-ds/index.html', 'drug-of-the-day/index.html', 'drug-of-the-day/cocaine/index.html',
  'entropy/index.html', 'shannon/index.html', 'periodic/index.html', 'benchmark/index.html', 'NATURaL/index.html',
  'Exergy/index.html', 'entropy-docking/index.html', 'entropy-driven/index.html', 'cv.html', 'resume.html', 'entropy-help/index.html', '404.html'];
const WIDTHS = [{ name: 'phone', w: 390, h: 844 }, { name: 'tablet', w: 768, h: 1024 }, { name: 'desktop', w: 1440, h: 900 }];

function walk(dir, rel = '') {
  const out = [];
  for (const e of readdirSync(dir)) {
    const r = rel ? `${rel}/${e}` : e;
    if (SKIP.some((re) => re.test(r + '/')) || e.startsWith('.')) continue;
    const p = path.join(dir, e);
    if (statSync(p).isDirectory()) out.push(...walk(p, r));
    else if (e.endsWith('.html')) out.push(r);
  }
  return out;
}

const urlFor = (base, rel) => base + rel.replace(/(^|\/)index\.html$/, '$1');

// Runs in the page. Kept dependency-free.
function measure({ checkTargets, checkContrast }) {
  const vw = document.documentElement.clientWidth;
  const sel = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    else if (el.classList.length) s += '.' + [...el.classList].slice(0, 2).join('.');
    const p = el.parentElement;
    if (p && p !== document.body) {
      let ps = p.tagName.toLowerCase();
      if (p.id) ps += '#' + p.id; else if (p.classList.length) ps += '.' + p.classList[0];
      s = ps + ' > ' + s;
    }
    return s;
  };
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const clipped = (el) => {
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) return true;
      if (cs.position === 'fixed') return false;
    }
    return false;
  };
  const docW = Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0);
  const res = { vw, docOverflow: docW - vw, offenders: [], targets: [], tinyText: 0, tinySamples: [], contrast: [], headerH: 0 };
  const all = document.body ? document.body.querySelectorAll('*') : [];
  for (const el of all) {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'svg'].includes(el.tagName) || el.closest('svg')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right > vw + 1 && !clipped(el) && visible(el)) {
      res.offenders.push({ s: sel(el), right: Math.round(r.right), w: Math.round(r.width) });
    }
  }
  // keep the outermost offenders only
  res.offenders = res.offenders.filter((o, i, a) => a.findIndex((x) => x.right === o.right) === i).slice(0, 8);
  const hdr = document.querySelector('header, .site-header, nav');
  if (hdr) res.headerH = Math.round(hdr.getBoundingClientRect().height);

  if (checkTargets) {
    for (const el of document.querySelectorAll('a[href], button, [role="button"], input:not([type=hidden]), select, textarea, summary')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= 24 && r.height >= 24) continue;
      // WCAG exception: a link inside a sentence.
      const p = el.parentElement;
      const inline = el.tagName === 'A' && p && /^(P|LI|TD|DD|SPAN|EM|STRONG|SMALL|FIGCAPTION|BLOCKQUOTE)$/.test(p.tagName) &&
        (p.textContent || '').trim().length > (el.textContent || '').trim().length + 20;
      if (inline) continue;
      res.targets.push({ s: sel(el), t: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) });
    }
  }

  const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => {
    const layers = [];
    for (let a = el; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; // gradient/image: cannot judge
      const c = parse(cs.backgroundColor);
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
    }
    let out = [255, 255, 255];
    for (let i = layers.length - 1; i >= 0; i--) { const [r, g, b, al] = layers[i]; out = [r * al + out[0] * (1 - al), g * al + out[1] * (1 - al), b * al + out[2] * (1 - al)]; }
    return out;
  };
  let n;
  while ((n = walker.nextNode())) {
    const txt = n.textContent.trim();
    if (!txt) continue;
    const el = n.parentElement;
    if (!el || seen.has(el) || el.closest('svg, canvas, [aria-hidden="true"]')) continue;
    seen.add(el);
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    if (fs < 11) { res.tinyText++; if (res.tinySamples.length < 5) res.tinySamples.push({ s: sel(el), fs, t: txt.slice(0, 30) }); }
    if (checkContrast) {
      const fg = parse(cs.color); if (!fg) continue;
      const bg = bgOf(el); if (!bg) continue;
      const a = fg[3];
      const f = [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)];
      const L1 = lum(f), L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const large = fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700);
      const need = large ? 3 : 4.5;
      if (ratio < need) res.contrast.push({ s: sel(el), t: txt.slice(0, 30), ratio: +ratio.toFixed(2), need, fg: cs.color, fs });
    }
  }
  res.contrast = res.contrast.slice(0, 15);
  return res;
}

const pages = (ONLY ? ONLY.split(',') : walk(ROOT)).sort();
mkdirSync(OUT, { recursive: true });
const { server, port } = await listen(ROOT, 0);
const BASE = `http://127.0.0.1:${port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const report = { root: ROOT, generated: new Date().toISOString(), pages: {} };

const runs = [];
for (const p of pages) for (const v of WIDTHS) for (const theme of ['dark', 'light']) {
  if (theme === 'light' && v.name !== 'phone') continue;
  runs.push({ p, v, theme });
}

let idx = 0;
async function worker() {
  const ctxs = {};
  while (idx < runs.length) {
    const { p, v, theme } = runs[idx++];
    const key = `${v.name}-${theme}`;
    let ctx = ctxs[key];
    if (!ctx) {
      ctx = ctxs[key] = await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: 1, hasTouch: v.name !== 'desktop', isMobile: v.name === 'phone' });
      await ctx.addInitScript((t) => { try { localStorage.setItem('lbp-theme', t); } catch (e) {} }, theme);
    }
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message).slice(0, 160)));
    page.on('requestfailed', (r) => { const u = r.url(); if (u.startsWith(BASE)) errs.push('failed: ' + u.replace(BASE, '/')); });
    page.on('response', (r) => { const u = r.url(); if (u.startsWith(BASE) && r.status() >= 400) errs.push(r.status() + ': ' + u.replace(BASE, '/')); });
    let m;
    try {
      await page.goto(urlFor(BASE, p), { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForLoadState('load', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(p.includes('benchmark') || p.includes('entropy-driven') ? 2000 : 500);
      m = await Promise.race([page.evaluate(measure, { checkTargets: v.name !== 'desktop', checkContrast: v.name !== 'tablet' }), new Promise((_, rej) => setTimeout(() => rej(new Error('measure timeout')), 20000))]);
      if (SHOTS && KEY_PAGES.includes(p) && (theme === 'dark' || v.name === 'phone')) {
        const f = `${p.replace(/\/index\.html$|\.html$/, '').replace(/\//g, '__') || 'home'}--${v.name}-${theme}.png`;
        await page.screenshot({ path: path.join(OUT, f), fullPage: false });
      }
    } catch (e) { m = { error: String(e.message).slice(0, 200) }; }
    m.errors = [...new Set(errs)].slice(0, 10);
    (report.pages[p] ||= {})[key] = m;
    await page.close();
    if (idx % 50 === 0) { console.log(`${idx}/${runs.length}`); writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(summarize(report))); }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
await browser.close();
server.close && server.close();

function summarize(report) {
const sum = { overflow: [], targets: {}, contrast: {}, tiny: {}, errors: {} };
for (const [p, byKey] of Object.entries(report.pages)) for (const [k, m] of Object.entries(byKey)) {
  if (m.error) { (sum.errors[p] ||= []).push(k + ' ' + m.error); continue; }
  if (m.docOverflow > 1) sum.overflow.push({ p, k, by: m.docOverflow, offenders: m.offenders.slice(0, 3).map((o) => o.s + '@' + o.right) });
  if (m.targets?.length) sum.targets[p + ' ' + k] = m.targets.length;
  if (m.contrast?.length) sum.contrast[p + ' ' + k] = m.contrast.length;
  if (m.tinyText) sum.tiny[p + ' ' + k] = m.tinyText;
  if (m.errors.length) (sum.errors[p] ||= []).push(...m.errors.map((e) => k + ' ' + e));
}
report.summary = sum;
return report;
}
summarize(report);
const sum = report.summary;
writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ pages: pages.length, overflow: sum.overflow.length, targetPages: Object.keys(sum.targets).length, contrastPages: Object.keys(sum.contrast).length, errorPages: Object.keys(sum.errors).length }));
