/* ---------- saving: every change is written down at once, in every place that can hold it ----------
   1. this browser's storage, written in the same instant;
   2. its database, a second copy;
   3. the tab's own history entry, which comes back with the tab;
   4. inside Claude, the player's own private row on the artifact.
   Why the last one: an iPhone empties the storage of a page framed inside another site each time the browser quits. */
const KEY = 'arilice.v1', VERSION = 3;                        // the key keeps its first name, so older trees are still found
const GRADES = 5, gradeFor = n => min(GRADES, floor(1.7 * Math.sqrt(n)));   // the nth present: each one richer than those before
const looks = () => ({ alice: { hat: 0, hair: 0, skin: 0 }, ariel: { hat: 0, hair: 0, skin: 0 } });
const fresh36 = n => Array.from({ length: n }, () => floor(Math.random() * 36).toString(36)).join('');
/* A decoration: n its own name, id its kind, x y its place, w whose tree it hangs on, g its grade, s = 1 when it shines, t when it was last moved, of the song that gave it.
   me: who plays on this phone (alice, ariel, guest, all); key: this phone's own random key, never shown and never sent anywhere but to the shared trees. */
const fresh = () => ({ v: VERSION, sid: fresh36(8), at: 0, lit: {}, done: {}, best: {}, plays: { alice: 0, ariel: 0, duo: 0 }, orn: [], gifts: [], style: looks(), sound: true, taught: {}, where: 'home', run: null, me: '', key: '', pts: 0, charge: { alice: 0, ariel: 0, duo: 0 }, ring: { alice: 0, ariel: 0, duo: 0 }, over: false, tilt: false, sing: false, vpts: 0, as: '', nom: -1, mate: -1 });
let save = fresh();

/* each step turns one version into the next; a save from a later version is kept whole and read for what is known */
const UPGRADES = {
  1: s => {
    const plays = { alice: 0, ariel: 0, duo: 0 }, orn = (s.orn || []).map((o, i) => ({ ...o, g: gradeFor(i) })), gifts = [];
    Object.keys(s.done || {}).forEach(key => {
      const [who, name] = key.split(':'), k = SONGS.findIndex(q => q.id === name); if (k < 0 || !(who in plays)) return; plays[who]++;
      const id = presentFor(who, k); if (!orn.some(o => o.id === id)) gifts.push({ id, who, k, g: gradeFor(orn.length + gifts.length) });   // a present that was won but never hung
    });
    return { ...s, v: 2, plays, orn, gifts };
  },
  2: s => named({ ...s, v: 3, orn: s.orn || [], gifts: s.gifts || [] }),          // every decoration keeps its place, its tree and its grade, and gets a name of its own
};
const presentFor = (who, k) => who === 'alice' ? k : who === 'ariel' ? 4 + k : 8 + k, STAR = 12;
/* A decoration without a name comes from the page as it was before, or from a tab that still has that page open. It gets one that is always the same for the same decoration, however often this runs. Of two that are alike the second
   gets a name of its own, so neither is taken for the other. */
function named(s) {
  const bare = o => !o.n; if (s.v !== VERSION || !s.orn.some(bare) && !s.gifts.some(bare)) return s; const sid = (s.sid || 'old').replace(/[^a-z0-9]/g, '').slice(0, 8), count = {};
  const tag = o => {
    const of = o.of || (o.id < 12 && SONGS[o.id % 4] ? ['alice', 'ariel', 'duo'][o.id >> 2] + ':' + SONGS[o.id % 4].id : undefined), n = sid + o.id.toString(36).replace(/[^a-z0-9]/g, '').slice(0, 3).padStart(2, '0') + (o.of ? o.of.replace(/^(..)\w*:(\w{1,5}).*$/, '$1$2') : ''), i = count[n] = (count[n] || 0) + 1;
    return { ...o, n: i > 1 ? n + 'x' + i.toString(36) : n, ...(of && { of }) };
  };
  return { ...s, orn: s.orn.map(o => o.n ? o : { ...tag(o), w: o.w || (o.y > 0 ? 'ariel' : 'alice'), t: o.t || 0 }), gifts: s.gifts.map(o => o.n ? o : { ...tag(o), w: o.w || (o.id === STAR || o.id > 7 ? 'both' : o.who === 'ariel' ? 'ariel' : 'alice') }) };
}
/* the same one twice, once with the name it had and once under the name it was just given back: put together like any two copies */
function once(s) {
  const seen = new Set(), first = {}, rest = {}; for (const k of ['orn', 'gifts']) { first[k] = []; rest[k] = []; for (const o of s[k]) { (seen.has(o.n) ? rest : first)[k].push(o); seen.add(o.n); } }
  return rest.orn.length || rest.gifts.length ? merge({ ...s, ...first }, { ...s, ...rest }) : s;
}
function read(text) {
  let s; try { s = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return null; }
  if (!s || typeof s !== 'object' || !(s.v >= 1)) return null;
  s = JSON.parse(JSON.stringify(s)); while (UPGRADES[s.v]) s = UPGRADES[s.v](s);
  const f = fresh(), st = s.style || {}; return once(named({ ...f, sid: '', ...s, plays: { ...f.plays, ...s.plays }, charge: { ...f.charge, ...s.charge }, ring: { ...f.ring, ...s.ring }, style: { alice: { ...f.style.alice, ...st.alice }, ariel: { ...f.style.ariel, ...st.ariel } } }));
}

/* two copies become one: the newer leads, and nothing earned in either is lost */
const worth = s => s.orn.length * 100 + s.gifts.length * 100 + Object.values(s.lit).join('').split('1').length;
const same = (a, b) => a.n === b.n;
function merge(a, b) {
  if (!a || !b) return a || b;
  const [x, y] = (a.sid === b.sid || worth(a) === worth(b) ? a.at >= b.at : worth(a) > worth(b)) ? [a, b] : [b, a], out = { ...x, lit: { ...x.lit }, done: { ...x.done }, plays: { ...x.plays }, taught: { ...y.taught, ...x.taught }, orn: x.orn.slice(), gifts: x.gifts.slice(), at: max(a.at, b.at) };
  for (const k in y.lit) { const p = x.lit[k] || '', q = y.lit[k]; let s = ''; for (let i = 0; i < max(p.length, q.length); i++) s += p[i] === '1' || q[i] === '1' ? '1' : '0'; out.lit[k] = s; }
  out.best = { ...x.best }; for (const [to, from] of [[out.done, y.done], [out.best, y.best || {}]]) for (const k in from) to[k] = max(to[k] || 0, from[k]);
  out.pts = max(x.pts || 0, y.pts || 0); out.vpts = max(x.vpts || 0, y.vpts || 0); out.me = x.me || y.me; out.key = x.key || y.key;
  for (const k in y.plays) out.plays[k] = max(x.plays[k] || 0, y.plays[k]);
  out.orn = out.orn.map(o => { const q = y.orn.find(q2 => same(q2, o)); return q ? { ...((q.t || 0) > (o.t || 0) ? q : o), g: max(o.g, q.g) } : o; });      // the newer place, the richer grade
  for (const o of y.orn) if (!out.orn.some(q => same(q, o))) { out.orn.push(o); out.gifts = out.gifts.filter(q => !same(q, o)); }
  for (const o of y.gifts) if (!out.orn.some(q => same(q, o)) && !out.gifts.some(q => same(q, o))) out.gifts.push(o);
  const rich = o => { let k = o.g || 0; for (const l of [x.orn, y.orn, x.gifts, y.gifts]) for (const q of l) if (same(q, o)) k = max(k, q.g || 0); return k === (o.g || 0) ? o : { ...o, g: k }; }; out.orn = out.orn.map(rich); out.gifts = out.gifts.map(rich);   // the richer grade, hung or still wrapped
  return out;
}

/* a place that takes a moment to write: one write at a time, always the latest, and it tries again */
function mirror(write, gap) {
  let busy = false, next = null, last = 0, timer = 0, wait = gap, dead = false;
  const later = ms => { if (!timer && !dead) timer = setTimeout(go2, max(0, ms)); };
  const go2 = () => {
    timer = 0; if (busy || next === null || dead) return; const text = next; next = null; busy = true; last = Date.now();
    Promise.resolve().then(() => write(text)).then(() => { wait = gap; }, e => { if (e && e.final) dead = true; if (next === null) next = text; wait = min(30000, wait * 2 + 500); }).then(() => { busy = false; if (next !== null) later(last + wait - Date.now()); });
  };
  return { put(text, now) { next = text; if (now) { clearTimeout(timer); timer = 0; go2(); } else if (!busy) later(last + wait - Date.now()); } };
}
const framed = (() => { try { return window.top !== window; } catch (e) { return true; } })();
const kept = { here: false, base: false, at: 0, claude: '', row: 0, stamp: -9 };   // which places have confirmed that they hold the tree
let toBase = null, toClaude = null, toTab = null;

let written = '', seen = ''; const body = () => JSON.stringify({ ...save, at: 0 }), won = s => JSON.stringify([s.orn, s.gifts, s.lit, s.done, s.plays]);
/* What lies in the quick storage may have come from another tab since this one last looked. It is taken in before anything is written over it, so nothing that either tab holds can be lost, whatever their clocks say. */
function takeIn() {
  let t = ''; try { t = localStorage.getItem(KEY) || ''; } catch (e) { return false; } if (!t || t === seen) return false; seen = t; const s = read(t); if (!s) return false;
  const was = won(save), m = merge({ ...save, at: max(save.at, s.at) + 1 }, s); m.at = max(save.at, s.at); save = m; if (won(m) !== won(s)) written = ''; if (won(m) !== was) litStamp++; return written === '';
}
function store(now = false) {                                 // call it after every change
  takeIn(); const b = body(); if (b !== written) { written = b; save.at = max(Date.now(), save.at + 1); }   // the time of the change, not of the writing
  const text = JSON.stringify(save);
  try { localStorage.setItem(KEY, text); kept.here = localStorage.getItem(KEY) === text; seen = text; } catch (e) { kept.here = false; }
  if (toBase) toBase.put(text, now); if (toTab) toTab.put(text, false); if (toClaude) toClaude.put(text, now);
}
const settle = () => { if (takeIn()) { store(true); return; } const text = JSON.stringify(save); try { localStorage.setItem(KEY, text); seen = text; } catch (e) { /* the notice says so */ } if (toBase) toBase.put(text, true); };   // both copies here agree again
const flush = () => { store(true); if (toTab) toTab.put(JSON.stringify(save), true); };

const later = (ms, v) => new Promise(r => setTimeout(() => r(v), ms));
function openBase() {                                         // the browser's database
  return new Promise((ok, no) => {
    const q = indexedDB.open('arilice', 1); q.onupgradeneeded = () => q.result.createObjectStore('tree'); q.onerror = () => no(q.error); q.onblocked = () => no(Error('blocked'));
    q.onsuccess = () => {
      const d = q.result, get = d.transaction('tree').objectStore('tree').get('save'); get.onerror = () => no(get.error);
      get.onsuccess = () => {
        toBase = mirror(text => new Promise((y, n) => { const t = d.transaction('tree', 'readwrite'); t.objectStore('tree').put(text, 'save'); t.oncomplete = () => { kept.base = true; kept.at = JSON.parse(text).at; y(); }; t.onerror = t.onabort = () => { kept.base = false; n(t.error); }; }), 60); ok(read(get.result));
      };
    };
  });
}
async function openClaude(found) {                            // the player's own row on the artifact
  const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && user && await user.id();
  if (!id) { kept.claude = 'none'; return; }
  const doc = db.doc('data/users/' + id + '/tree');
  doc.onSnapshot(snap => {
    const sure = !snap.metadata.fromCache, d = snap.exists && snap.data(), s = d && read(d.save);
    if (s && !snap.metadata.hasPendingWrites) found(s);
    if (sure && !toClaude) {                                  // only now is it known what was there, so only now may it be written
      toClaude = mirror(text => doc.set({ v: VERSION, save: text }).then(() => { kept.claude = 'yes'; kept.row = JSON.parse(text).at; kept.stamp = T; }, e => { const final = /revoked|not_granted|invalid_argument|capability/.test(e && e.code); kept.claude = final ? 'none' : 'no'; throw Object.assign(Error('save'), { final }); }), 1200);
      kept.claude = 'yes'; if (save.at && (!s || s.at < save.at)) toClaude.put(JSON.stringify(save), true); found(null);
    }
  }, () => { kept.claude = 'no'; toClaude = null; found(null); setTimeout(() => openClaude(found).catch(() => {}), 20000); });
}
const tab = () => { try { return !framed && window.history && window.history; } catch (e) { return null; } };

/* What is known at once, then what takes a moment; `arrive` is called with each copy that turns up. A browser that is killed may not have
   put its quick storage on disk yet (Chrome takes some seconds), so the database is always asked before the tree is shown. */
function recall(extra, arrive) {
  const h = tab(); let here = null; try { here = read(localStorage.getItem(KEY)); } catch (e) { /* blocked: the notice says so */ }
  try { const k = KEY + '.try'; localStorage.setItem(k, '1'); kept.here = localStorage.getItem(k) === '1'; localStorage.removeItem(k); } catch (e) { kept.here = false; }
  const own = h && h.state && read(h.state.arilice); save = merge(merge(here, read(extra)), own) || save;
  if (h) toTab = mirror(text => h.replaceState({ ...h.state, arilice: text }, ''), 1200);
  const base = Promise.resolve().then(openBase).then(s => { if (s) arrive(s); }, () => {});
  let claude = null; if (framed && window.claude && window.claude.use) claude = new Promise(done => openClaude(s => { if (s) arrive(s); done(); }).then(() => { if (kept.claude === 'none') done(); }, () => { kept.claude = 'no'; done(); }));
  return Promise.race([Promise.all([base, here ? null : claude]), later(!here && claude ? 5000 : 1500)]);   // nothing here: ask Claude too before showing a bare tree
}

/* say so plainly when the tree cannot be kept */
const FR = /^fr/i.test(navigator.language || '');
const NOTICE = {
  framed: FR ? 'Ici, l’arbre s’efface quand tu fermes le navigateur. Sur thebonhomme.com/arilice, il reste.' : 'This copy forgets the tree when the browser closes. The one at thebonhomme.com/arilice keeps it.',
  line: FR ? 'Pas encore enregistré : aucune réponse du réseau.' : 'Not saved yet: no answer from the network.',
  blocked: FR ? 'Ce navigateur empêche Arilice de garder ton arbre. Ouvre le jeu hors navigation privée.' : 'This browser won’t let Arilice keep your tree. Open it outside Private Browsing.',
  secret: FR ? 'En navigation privée, l’arbre s’efface à la fermeture. Ouvre Arilice dans un onglet normal.' : 'Private Browsing forgets the tree when you close it. Open Arilice in a normal tab to keep it.',
};
let secret = false, waited = false, hushed = '';
function trouble() {                                          // which notice applies now, if any
  if (framed) return kept.claude === 'yes' ? '' : kept.claude === 'none' || !(window.claude && window.claude.use) ? 'framed' : kept.claude === 'no' || waited ? 'line' : '';
  return !kept.here && !kept.base ? (waited ? 'blocked' : '') : secret ? 'secret' : '';
}
const safe = () => framed ? kept.claude === 'yes' && kept.row >= save.at : (kept.here || kept.base && kept.at >= save.at) && !secret;                  // the word "saved" is only for the tree as it is now
function notice(show) {
  const el = document.getElementById('note'), t = show ? trouble() : '', on = t && t !== hushed; if (el.hidden === !on && (!on || el.dataset.t === t)) return;
  el.hidden = !on; if (on) { el.dataset.t = t; el.textContent = NOTICE[t]; el.onclick = () => { hushed = t; el.hidden = true; }; }
}
function watch() {
  setTimeout(() => { waited = true; }, 12000); if (framed) return;
  setTimeout(() => { if (!kept.here && !kept.base) waited = true; }, 2500);
  // private tabs on an iPhone accept a save and then drop it: they give themselves away by refusing a private folder
  try { const s = navigator.storage; if (s && s.getDirectory) s.getDirectory().catch(e => { secret = /unknown transient reason/i.test(String(e && e.message)); }); } catch (e) { /* older phone */ }
}
