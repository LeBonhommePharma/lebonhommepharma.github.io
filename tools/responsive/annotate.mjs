/**
 * Print a responsive report as GitHub annotations, so the numbers are readable
 * from the PR's checks page without downloading the artifact.
 *   node tools/responsive/annotate.mjs <report.json> <label> [part]
 * part: overflow | targets | contrast | errors | ext   (one step per part keeps
 * each step under GitHub's 10-annotations-per-step limit)
 */
import { readFileSync, existsSync } from 'node:fs';
const [file, label, part = 'overflow'] = process.argv.slice(2);
if (!existsSync(file)) { console.log(`::warning title=${label}::no report at ${file}`); process.exit(0); }
const R = JSON.parse(readFileSync(file, 'utf8'));
const esc = (s) => s.replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A');
const emit = (title, lines) => {
  const chunks = []; let cur = '';
  for (const l of lines) { if ((cur + l).length > 3800) { chunks.push(cur); cur = ''; } cur += l + '\n'; }
  if (cur) chunks.push(cur);
  chunks.slice(0, 9).forEach((c, i) => console.log(`::notice title=${label} ${title} ${i + 1}/${chunks.length}::${esc(c)}`));
  if (!lines.length) console.log(`::notice title=${label} ${title}::none`);
};
if (part === 'ext') {
  emit('external links', [`total ${R.total}, not OK ${Object.keys(R.bad).length}`, ...Object.entries(R.bad).map(([u, r]) => `${r.status}${r.err ? ' ' + r.err : ''} ${u} <- ${r.pages.slice(0, 2).join(' ')} (${r.nPages})`)]);
  process.exit(0);
}
const S = R.summary;
const strip = (p) => p.replace(/\/index\.html$/, '/');
if (part === 'overflow') emit('overflow', S.overflow.map((o) => `${strip(o.p)} ${o.k} +${o.by}px ${o.offenders.join(' ; ')}`));
if (part === 'errors') emit('errors', Object.entries(S.errors).map(([p, e]) => `${strip(p)}: ${[...new Set(e.map((x) => x.replace(/^\S+ /, '')))].slice(0, 4).join(' | ')}`));
if (part === "targets" || part === "contrast") {
  // Group identical findings across pages (drug pages share a template).
  const g = new Map();
  for (const [p, byKey] of Object.entries(R.pages)) for (const [k, m] of Object.entries(byKey)) {
    for (const f of (part === 'targets' ? m.targets : m.contrast) || []) {
      const key = part === 'targets' ? `${k} ${f.s} "${f.t}" ${f.w}x${f.h}` : `${k} ${f.s} "${f.t}" ${f.ratio}<${f.need} ${f.fg} ${f.fs}px`;
      const norm = key.replace(/"[^"]*"/, (q) => (q.length > 14 ? q.slice(0, 14) + '…"' : q));
      if (!g.has(norm)) g.set(norm, new Set());
      g.get(norm).add(strip(p));
    }
  }
  const lines = [...g.entries()].sort((a, b) => b[1].size - a[1].size)
    .map(([k, ps]) => `${k} ×${ps.size} [${[...ps].slice(0, 3).join(' ')}${ps.size > 3 ? ' …' : ''}]`);
  emit(part, lines);
}
