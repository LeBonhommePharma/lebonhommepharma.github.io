/* ---------- the shared trees: what each girl hangs, the other one sees ----------
   This phone's own copy is always written first and is enough to play. The shared copy holds one row for each phone, made by the phone's own random key, and a call can only ever add to the row of the key it carries.
   Nobody proves who she is: on her own phone Alice is Alice. Another phone shows a tree under the name Alice or Ariel only once the two have played together; until then, and to everyone else, she has a made-up name. */
const STORE = { url: 'https://vfvxfjjlkvobzssavias.supabase.co/rest/v1/rpc/', key: 'sb_publishable_ByGQng9jHfTcpveFncGyaQ_bjqSd4Tn' }, GIRLS = ['alice', 'ariel'];
const rowOf = d => { const r = { ...d, pts: d && +d.pts || 0 }; for (const k of ['orn', 'lit', 'done', 'best', 'plays']) if (!r[k] || typeof r[k] !== 'object' || Array.isArray(r[k])) r[k] = {}; return r; }, other = who => who === 'alice' ? 'ariel' : 'alice', numberOf = n => Array.isArray(n) ? n[0] * 48 + n[1] : -1;
let shared = { alice: rowOf(), ariel: rowOf() }, everyone = [], line = 'new';  // line: new, yes, no (no answer), off (this copy has no shared trees)
const mine = () => GIRLS.includes(save.me) ? save.me : '', started = () => !!(save.pts || save.orn.length || save.gifts.length || save.run);
const unpack = d => Object.entries(d.orn || {}).filter(([, o]) => o && o.i >= 0 && Number.isFinite(o.x) && Number.isFinite(o.y) && GIRLS.includes(o.w)).map(([n, o]) => ({ n, id: o.i, x: o.x, y: o.y, w: o.w, g: o.g || 0, t: o.t || 0, ...(o.s && { s: 1 }), ...(o.of && { of: o.of }) }));
const pack = () => ({ orn: Object.fromEntries(save.orn.map(o => [o.n, { i: o.id, w: o.w, x: o.x, y: o.y, g: o.g, t: o.t || 0, ...(o.s && { s: 1 }), ...(o.of && { of: o.of }) }])), lit: save.lit, done: save.done, best: save.best, plays: save.plays });
const score = who => who === mine() ? round(save.pts) : shared[who].pts, known = who => who === mine() || !!shared[who].name;   // known: this phone has met her
const bestOf = (who, key) => max(shared[who].best[key] || 0, who === mine() ? save.best[key] || 0 : 0);
/* names for everyone else, made of two words that live here: the shared copy only knows their places in the lists, so nobody can write one */
const LISTS = FR ? ['de neige|de givre|d’étoile|de lune|en sucre|de bonbon|au gingembre|au cacao|de velours|d’argent|d’or|d’ambre|aux cerises|d’érable|au miel|à la vanille|à la cannelle|à la menthe|de houx|de lierre|de sapin|d’hiver|de minuit|du matin|des nuages|de pluie|de tonnerre|du vent|de rivière|d’océan|de corail|de perle|de cristal|à lanterne|à ruban|à boutons|de marbre|en papier|à plumes|de trèfle|des prairies|de comète|d’aurore|de lumière|à grelots|à bulles|de coton|de laine', 'Loutre|Renard|Lapin|Hibou|Hérisson|Écureuil|Renne|Pingouin|Phoque|Baleine|Dauphin|Tortue|Étoile de mer|Hippocampe|Chaton|Chiot|Panda|Koala|Ours|Loup|Lynx|Cerf|Orignal|Castor|Blaireau|Souris|Hamster|Rouge-gorge|Moineau|Cygne|Canard|Oie|Héron|Toucan|Perroquet|Paon|Dragon|Licorne|Phénix|Poney|Agneau|Luciole|Coccinelle|Papillon|Abeille|Escargot|Grenouille|Pieuvre']
  : ['Snow|Frost|Star|Moon|Sugar|Candy|Ginger|Cocoa|Velvet|Silver|Golden|Amber|Cherry|Maple|Honey|Vanilla|Cinnamon|Mint|Holly|Ivy|Pine|Winter|Midnight|Morning|Cloud|Rain|Thunder|Wind|River|Ocean|Coral|Pearl|Crystal|Lantern|Ribbon|Button|Marble|Paper|Feather|Clover|Meadow|Comet|Aurora|Light|Jingle|Bubble|Cotton|Woolly', 'Otter|Fox|Rabbit|Owl|Hedgehog|Squirrel|Reindeer|Penguin|Seal|Whale|Dolphin|Turtle|Starfish|Seahorse|Kitten|Puppy|Panda|Koala|Bear|Wolf|Lynx|Deer|Moose|Beaver|Badger|Mouse|Hamster|Robin|Sparrow|Swan|Duck|Goose|Heron|Toucan|Parrot|Peacock|Dragon|Unicorn|Phoenix|Pony|Lamb|Firefly|Ladybug|Butterfly|Bee|Snail|Frog|Octopus'];
const WORDS = LISTS.map(l => l.split('|')), madeUp = (a, b) => FR ? `${WORDS[1][b]} ${WORDS[0][a]}` : `${WORDS[0][a]} ${WORDS[1][b]}`;
/* the one board, highest first: the same points in the same order on every phone */
const ranks = () => {
  const l = everyone.map(([a, b, pts, tree]) => { const n = a * 48 + b, me = n === save.nom, who = me ? mine() : GIRLS.find(w => w !== mine() && numberOf(shared[w].name) === n) || ''; return { name: who ? NAMES[who] : madeUp(a, b), pts, n, tree: !!tree, ...(who && { who }), ...(me && { me }) }; });
  const own = round(mine() ? save.pts : save.vpts); if (own && !l.some(r => r.me)) l.push({ name: mine() ? NAMES[mine()] : save.nom >= 0 ? madeUp(floor(save.nom / 48), save.nom % 48) : SAY.you, pts: own, n: -1, tree: false, me: true, ...(mine() && { who: mine() }) }); return l;
};
/* everything there is to see: this phone's own, then what the other girl hung on hers. `peek`: one tree from the board, being looked at instead */
let forestOf = null, forestKey = null, peek = null;
function forest() {
  if (peek) return peek.list;
  if (forestKey !== shared || !forestOf || forestOf.from !== save.orn || forestOf.count !== save.orn.length) {
    const seen = new Set(save.orn.map(o => o.n)), rest = []; for (const w of GIRLS) if (w !== mine()) for (const o of unpack(shared[w])) if (!seen.has(o.n)) { seen.add(o.n); rest.push(o); }
    forestOf = { from: save.orn, count: save.orn.length, rest }; forestKey = shared;
  }
  return save.orn.concat(forestOf.rest);
}
async function ask(fn, args, ms = 9000) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
  try { const r = await fetch(STORE.url + fn, { method: 'POST', headers: { apikey: STORE.key, 'content-type': 'application/json' }, body: JSON.stringify(args || {}), signal: stop.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: JSON.stringify(args || {}).length < 60000 }); if (!r.ok) throw Error('store ' + r.status); return await r.json(); } finally { clearTimeout(timer); }
}
function take(all) {                                          // the shared copy has arrived
  if (!all || !Array.isArray(all.board)) return; everyone = all.board; if (all.you) { const n = numberOf(all.you); if (n !== save.nom) { save.nom = n; store(); } }
  const her = all.her, next = { ...shared }; if (her && GIRLS.includes(her.girl) && her.girl !== mine()) { next[other(her.girl)] = rowOf(); next[her.girl] = rowOf(her); }
  if (JSON.stringify(next) !== JSON.stringify(shared)) { shared = next; litStamp++; }
  try { localStorage.setItem(KEY + '.all', JSON.stringify({ shared, everyone })); } catch (e) { /* only a copy */ }
}
const keyed = () => { if (!save.key) { const b = new Uint8Array(24); crypto.getRandomValues(b); save.key = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); store(true); } return save.key; };
/* she says who she is, with one tap. Points she made on this phone before are hers */
function iAm(who) { if (GIRLS.includes(who)) { save.pts += save.vpts || 0; save.vpts = 0; } save.me = who; sent = ''; if (line !== 'off') keyed(); store(true); sync(true); }
/* the two phones have played together: from now on this one knows which Alice, which Ariel */
function meet2(n, girl) { if (!Number.isInteger(n) || n < 0 || n > 2303 || !GIRLS.includes(girl) || girl === mine() || save.mate === n) return; save.mate = n; store(true); sync(true); }
let busy = false, dirty = false, tries = 0, nextLook = 0, sent = '';
async function sync(force) {
  if (line === 'off' || busy) { dirty = dirty || !!force; return; }
  const me = mine(), pts = round(me ? save.pts : save.vpts), doc = me ? pack() : null, text = me || pts ? JSON.stringify([me, doc, pts]) : '', news = text && text !== sent, mate = save.mate >= 0 ? { mate: save.mate } : {}; if (!force && !news && Date.now() < nextLook) return;
  busy = true; dirty = false; try {
    const all = await (!news ? ask('arilice_look', mate) : me ? ask('arilice_keep', { who: me, phone: keyed(), mine: doc, pts, ...mate }) : ask('arilice_visit', { phone: keyed(), pts, ...mate }));
    if (all && all.no) { save.key = ''; save.nom = -1; keyed(); dirty = true; } else if (news && all.you && all.you[2] >= pts && !all.wait) sent = text;   // not all counted or written yet, or the door was busy: it asks again
    line = 'yes'; tries = 0; take(all); if (scene && scene.told) scene.told();
  } catch (e) { line = 'no'; tries++; }
  nextLook = Date.now() + (line === 'yes' ? 20000 : min(120000, 4000 * 2 ** min(tries, 6))); busy = false; if (dirty) sync(true);
}
function openShare() {
  if (framed || !window.fetch || !window.crypto) { line = 'off'; return; }
  try { const a = JSON.parse(localStorage.getItem(KEY + '.all')); if (a && a.shared && Array.isArray(a.everyone)) { shared = { alice: rowOf(a.shared.alice), ariel: rowOf(a.shared.ariel) }; everyone = a.everyone; } } catch (e) { /* none yet */ }
  sync(true); const beat = () => { if (!document.hidden) sync(); setTimeout(beat, 2500); }; setTimeout(beat, 2500);
}
