/**
 * Check every external link in the site resolves.
 *   node tools/responsive/extlinks.mjs --root . --out out/extlinks.json
 * Static extraction of href/src (http/https) from every page outside rive/,
 * transitA/, transit/; then HEAD, falling back to GET, 20s timeout, 6 at a time.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('--root', '.'));
const OUT = arg('--out', 'extlinks.json');
const SKIP = /^(rive|transitA|transit|\.git|node_modules|patches|out|responsive-out)\//;
const files = [];
(function walk(d, rel) { for (const e of readdirSync(d)) { const r = rel ? rel + '/' + e : e; if (SKIP.test(r + '/') || e.startsWith('.')) continue; const p = path.join(d, e); if (statSync(p).isDirectory()) walk(p, r); else if (e.endsWith('.html')) files.push(r); } })(ROOT, '');
const links = new Map();
for (const f of files) {
  const html = readFileSync(path.join(ROOT, f), 'utf8');
  for (const m of html.matchAll(/(?:href|src)\s*=\s*["'](https?:\/\/[^"'\s<>]+)["']/gi)) {
    let u = m[1].replace(/&amp;/g, '&');
    if (/fonts\.(googleapis|gstatic)\.com\/?$/.test(u)) continue; // preconnect hints
    if (u.includes("'+") || u.includes('${')) continue;
    if (!links.has(u)) links.set(u, new Set());
    links.get(u).add(f);
  }
}
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36 lbp-linkcheck';
async function check(u) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const r = await fetch(u, { method, redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': UA, accept: 'text/html,*/*' } });
      if (r.ok || method === 'GET') return { status: r.status, final: r.url };
    } catch (e) { if (method === 'GET') return { status: 0, err: String(e.cause?.code || e.message).slice(0, 80) }; }
  }
}
const list = [...links.keys()];
const res = {};
let i = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (i < list.length) { const u = list[i++]; res[u] = { ...(await check(u)), pages: [...links.get(u)].slice(0, 5), nPages: links.get(u).size }; } }));
const bad = Object.entries(res).filter(([, r]) => !(r.status >= 200 && r.status < 400));
writeFileSync(OUT, JSON.stringify({ total: list.length, bad: Object.fromEntries(bad), all: res }, null, 1));
console.log(`external links: ${list.length}, not OK: ${bad.length}`);
for (const [u, r] of bad) console.log(r.status, r.err || '', u, '<-', r.pages.slice(0, 2).join(' '));
