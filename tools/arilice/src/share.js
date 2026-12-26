/* ---------- the shared trees: what each girl hangs, everyone sees ----------
   This phone's own copy is always written first and is enough to play. The shared copy holds two rows, one per girl: what hangs where, songs
   finished, points. Anyone may look; only a phone that gave a girl's secret word may add to her row, and nothing is ever taken off it. */
const STORE = { url: 'https://vfvxfjjlkvobzssavias.supabase.co/rest/v1/rpc/', key: 'sb_publishable_ByGQng9jHfTcpveFncGyaQ_bjqSd4Tn' }, GIRLS = ['alice', 'ariel'];
const rowOf = d => ({ orn: {}, lit: {}, done: {}, best: {}, plays: {}, pts: {}, ...d }), other = who => who === 'alice' ? 'ariel' : 'alice';
let shared = { alice: rowOf(), ariel: rowOf() }, line = 'new';  // line: new, yes, no (no answer), off (this copy has no shared trees)
const mine = () => GIRLS.includes(save.me) ? save.me : '';
const unpack = d => Object.entries(d.orn || {}).map(([n, o]) => ({ n, id: o.i, x: o.x, y: o.y, w: o.w, g: o.g || 0, t: o.t || 0, ...(o.s && { s: 1 }), ...(o.of && { of: o.of }) })).filter(o => ORNAMENTS[o.id]);
const pack = () => ({ orn: Object.fromEntries(save.orn.map(o => [o.n, { i: o.id, w: o.w, x: o.x, y: o.y, g: o.g, t: o.t || 0, ...(o.s && { s: 1 }), ...(o.of && { of: o.of }) }])), lit: save.lit, done: save.done, best: save.best, plays: save.plays, pts: { [save.sid]: round(save.pts) } });
const score = who => { const p = { ...shared[who].pts }; if (who === mine()) p[save.sid] = max(p[save.sid] || 0, round(save.pts)); return Object.values(p).reduce((a, b) => a + b, 0); };
const bestOf = (who, key) => max(shared[who].best[key] || 0, who === mine() ? save.best[key] || 0 : 0);
/* everything there is to see: this phone's own, then what the girls hung elsewhere */
let forestOf = null, forestKey = null;
function forest() {
  if (forestKey !== shared || !forestOf || forestOf.from !== save.orn || forestOf.count !== save.orn.length) {
    const seen = new Set(save.orn.map(o => o.n)), rest = []; for (const w of GIRLS) for (const o of unpack(shared[w])) if (!seen.has(o.n)) { seen.add(o.n); rest.push(o); }
    forestOf = { from: save.orn, count: save.orn.length, rest }; forestKey = shared;
  }
  return save.orn.concat(forestOf.rest);
}
async function ask(fn, args, ms = 9000) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
  try { const r = await fetch(STORE.url + fn, { method: 'POST', headers: { apikey: STORE.key, 'content-type': 'application/json' }, body: JSON.stringify(args || {}), signal: stop.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: JSON.stringify(args || {}).length < 60000 }); if (!r.ok) throw Error('store ' + r.status); return await r.json(); } finally { clearTimeout(timer); }
}
function take(all) {                                          // the shared copy has arrived
  if (!all || !all.alice || !all.ariel) return; const next = { alice: rowOf(all.alice), ariel: rowOf(all.ariel) }; if (JSON.stringify(next) !== JSON.stringify(shared)) { shared = next; litStamp++; try { localStorage.setItem(KEY + '.all', JSON.stringify(shared)); } catch (e) { /* only a copy */ } }
  const me = mine(); if (!me) return; const d = shared[me], was = JSON.stringify([save.orn, save.lit, save.done, save.best, save.plays]);   // her own row, played on another phone: it all comes here too
  const m = merge(save, { ...save, gifts: [], orn: unpack(d), lit: d.lit, done: d.done, best: d.best, plays: { ...save.plays, ...d.plays } });
  Object.assign(save, { orn: m.orn, lit: m.lit, done: m.done, best: m.best, plays: m.plays }); if (JSON.stringify([save.orn, save.lit, save.done, save.best, save.plays]) !== was) { litStamp++; store(); }
}
let busy = false, dirty = false, tries = 0, nextLook = 0, sent = '';
async function sync(force) {
  if (line === 'off' || busy) { dirty = dirty || !!force; return; } const me = mine(), text = me ? JSON.stringify(pack()) : '', news = me && text !== sent; if (!force && !news && Date.now() < nextLook) return;
  busy = true; dirty = false; try {
    let all = await ask(news ? 'arilice_keep' : 'arilice_look', news ? { who: me, phone: save.key, mine: JSON.parse(text) } : {}); if (all && all.no) { save.me = 'guest'; store(true); all = await ask('arilice_look'); } else if (news) sent = text;
    line = 'yes'; tries = 0; take(all); if (scene && scene.told) scene.told();
  } catch (e) { line = 'no'; tries++; }
  nextLook = Date.now() + (line === 'yes' ? 20000 : min(120000, 4000 * 2 ** min(tries, 6))); busy = false; if (dirty) sync(true);
}
async function join(word) {                                   // her word, typed once on each phone
  if (!save.key) { const b = new Uint8Array(24); crypto.getRandomValues(b); save.key = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); }
  const r = await ask('arilice_join', { word, phone: save.key }); line = 'yes'; if (!r || !r.role) return r && r.wait ? { wait: r.wait } : {}; const was = save.me;
  save.me = r.role; if (GIRLS.includes(r.role) && was !== r.role && GIRLS.includes(was)) save.pts = 0; sent = ''; store(true); sync(true); return r;
}
function openShare() {
  if (framed || !window.fetch || !window.crypto) { line = 'off'; return; }
  try { const a = JSON.parse(localStorage.getItem(KEY + '.all')); if (a && a.alice && a.ariel) shared = { alice: rowOf(a.alice), ariel: rowOf(a.ariel) }; } catch (e) { /* none yet */ }
  sync(true); const beat = () => { if (!document.hidden) sync(); setTimeout(beat, 2500); }; setTimeout(beat, 2500);
}
