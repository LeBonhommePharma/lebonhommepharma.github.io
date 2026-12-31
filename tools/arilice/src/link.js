/* ---------- two phones, one song ----------
   Each girl plays on her own phone, near or apart. An invite is a long random name for one line between two phones; it lives in the page's own address, so whatever shares the page (two iPhones touching, a message)
   shares the invite. It belongs to the game being started and to no other: the phone that made it is the only one that can say yes, only while it waits, and only once. Nothing about it is written down anywhere.
   On the line go: which notes were caught and when, where the song is, how well she hums. Nothing that names anyone. */
const AIR = STORE.url.replace('https', 'wss').replace(/rest\/v1\/rpc\/$/, 'realtime/v1/websocket') + '?apikey=' + STORE.key + '&vsn=1.0.0', SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const clock = () => max(last, performance.now());             // the pictures' own clock, in ms
const sane = (v, hi, lo = 0) => { const n = typeof v === 'number' ? v : NaN; return n >= lo && n <= hi ? n : n > hi ? hi : n < lo ? lo : max(0, lo); };   // whatever comes over the line is a number between two others, or nothing
const visit2 = fresh36(6);                                    // this page, this once: another word in the other phone's messages means that it loaded the page again and its clock began anew
const newInvite = (k, girl) => { const b = new Uint8Array(22); crypto.getRandomValues(b); return SIGNS[k] + (girl === 'ariel' ? 'M' : 'A') + [...b].map(v => SIGNS[v & 63]).join(''); };   // the song, who invites, and 132 bits of chance
const readInvite = h => { const m = /^#j=([A-Za-z0-9_-]([AM])[A-Za-z0-9_-]{22})$/.exec(h || ''), song = m ? SIGNS.indexOf(m[1][0]) : -1; return m && SONGS[song] ? { token: m[1], song, from: m[2] === 'M' ? 'ariel' : 'alice' } : null; };
/* the page's own address, with or without an invite. A shared page is shared under the address it gives itself, so that one follows too */
function address(h) {
  try {
    if (!window.history || framed || (window.location.hash || '') === h) return; window.history.replaceState(window.history.state, '', window.location.pathname + (window.location.search || '') + h);
    const here = window.location.origin + window.location.pathname + h, tag = q => document.querySelector && document.querySelector(q), a = tag('link[rel=canonical]'), b = tag('meta[property="og:url"]'); if (a) a.href = here; if (b) b.content = here;
  } catch (e) { /* this page may not touch its address: the button still shares the invite */ }
}

/* one line. It opens, joins its channel, notices when it is dead even if nobody said so, and opens again by itself, a little later each time. It is moved on by the pictures, so it rests when they rest. */
let wire = null;                                              // one at most, on any phone, at any time
function Wire(token, first2) {
  const topic = 'realtime:' + token; let s = null, up = false, shut = false, ref = 1, next = 0, tries = 0, born = 0, heard = 0, asked = 0, first = 0;
  const raw = (event, payload, to = topic, r = String(++ref)) => { try { s.send(JSON.stringify({ topic: to, event, payload, ref: r, join_ref: to === topic ? '1' : null })); return true; } catch (e) { return false; } };
  const drop = () => { const old = s; s = null; if (up) tries = 0; up = false; asked = 0; next = clock() + min(4000, 250 * 2 ** tries++); if (old) try { old.close(); } catch (e) { /* gone already */ } };
  function open() {
    born = clock(); let me; try { me = s = new window.WebSocket(AIR); } catch (e) { s = null; next = clock() + 4000; return; }
    me.onopen = () => { if (me === s) raw('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } }, topic, '1'); };
    me.onmessage = e => {
      if (me !== s || shut) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } heard = clock(); asked = 0;
      if (m.event === 'broadcast') { const p = m.topic === topic && m.payload && m.payload.payload; if (p && typeof p === 'object') self.hear(p); }
      else if (m.topic === topic && m.event === 'phx_reply' && m.ref === '1') { if (m.payload && m.payload.status === 'ok') { up = true; self.trip = heard - born; if (!first) first = heard; } else drop(); }
      else if (m.topic === topic && (m.event === 'phx_error' || m.event === 'phx_close')) drop();
    };
    me.onclose = me.onerror = () => { if (me === s) drop(); };
  }
  const self = {
    token, hear: first2, game: null, trip: 0, get up() { return up; }, get open() { return !!s && s.readyState === 1; }, get since() { return first; },
    tick() {
      if (shut || !window.WebSocket) return; const t = clock(); if (!s) { if (t >= next) open(); return; }
      if (!up) { if (t - born > 9000) drop(); return; }
      if (!asked && t - heard > 5000) { asked = t; raw('heartbeat', {}, 'phoenix'); } else if (asked && t - asked > 4000 + 2 * self.trip) drop();   // silence: is anyone there? No: open a new one
    },
    send: o => self.open && raw('broadcast', { type: 'broadcast', event: 'x', payload: o }, topic, null),
    fresh() { if (s && !shut) { tries = 0; drop(); next = 0; } else next = 0; },                                     // the phone slept: whatever it had is not to be trusted
    close() { shut = true; const old = s; s = null; up = false; if (old) try { old.close(); } catch (e) { /* gone already */ } if (wire === self) wire = null; },
    /* moved on once a picture; `rest` once the phone comes back from sleep */
    step() { self.tick(); if (self.game) self.game.tick(); }, wake() { if (self.game) self.game.wake(); else self.fresh(); },
  };
  if (wire) wire.close(); return wire = self;
}

/* What the two phones know of each other during a song. `girl` is who plays here. All moments are beats of the song; `s` is a phone's own clock. */
function Link(o) {
  const girl = o.girl, her = other(girl), CODE = '0123456789abcdefghijklmnopqrstuvwxyz'; let echo = null, off = 0, best = Infinity, trips = [], said = 0, news = false, at = null, seen = -1e9, quit = false;
  const self = {
    girl, her, token: o.token, host: o.host, peer: o.peer, song: o.song, base: o.base, here: false, hum: 0, score: 0, twin: 0, heat: 0, streak: 0, miss: 0, joy: 0, won: undefined, res: [], when: [], sure: [], catches: 0, page: undefined,
    get wire() { return self.line; }, line: null,
    pack: () => ({ girl, token: o.token, host: o.host, peer: o.peer, base: o.base }),
    /* how sure the two clocks are of each other, in seconds: half the quickest there-and-back */
    get blur() { return best < Infinity ? best / 2000 : 0; }, get trip() { return best < Infinity ? best : 0; },
    /* where the song is on the other phone at this very moment, or null */
    get place() { return self.here && at && at.on ? at.t + at.v * (clock() + off - at.s) : null; },
    hear(m) {
      if (quit) return; if (m.k === 'knock') { if (self.host) { if (m.i === self.peer) self.say('yes'); else self.line.send({ k: 'no', i: m.i }); } return; } if (m.i !== self.peer || !(sane(m.s, 1e12) > 0)) return;
      const now = clock(), there = sane(m.s, 1e12), tune = SONGS[o.song], all = tune.melody.length; if (m.z !== self.page) { self.page = m.z; at = null; trips = []; best = Infinity; } echo = { s: there, at: now, z: m.z };
      if (self.catches && self.mine && self.mine().l.res.includes(1)) meet2(m.j, m.f);                          // a note caught by each of them: they have played together
      if (m.r && m.y === visit2) { const trip = now - sane(m.r, 1e12) - sane(m.d, 1e6); if (trip >= 0) { trips.push({ trip, off: there + trip / 2 - now, at: now }); trips = trips.filter(q => now - q.at < 25000).slice(-40); const b = trips.reduce((x, y) => y.trip < x.trip ? y : x); best = b.trip; off = b.off; } }
      if (m.k === 'bye') { self.here = false; at = null; seen = -1e9; return; } if (m.k === 'knock') return; seen = now; self.here = true;
      if (!at || there >= at.s) { at = { t: sane(m.t, 1e4, -10), v: sane(m.v, 1.2 * (1.3 + .3 * o.base) * (1 + (tune.rush || 0)) / tune.spb / 1000), s: there, on: !!m.on }; self.score = sane(m.p, all * 300) | 0; self.hum = sane(m.h, 99) / 99; self.twin = sane(m.w, all); self.heat = sane(m.q, o.base + 1); self.streak = sane(m.n, all) | 0; self.miss = sane(m.m, 1); }
      if (typeof m.c === 'string') for (let i = 0; i < all && i * 2 < m.c.length; i++) { if (self.res[i]) continue; const a = m.c[i * 2], b = m.c[i * 2 + 1]; if (a === '-') self.res[i] = 2; else if (CODE.includes(a)) { self.res[i] = 1; self.when[i] = CODE.indexOf(a) / 35; self.sure[i] = CODE.indexOf(b) / 35; self.catches++; self.joy = T; if (self.caught) self.caught(i); } }
      if (m.e !== undefined && self.won === undefined) { self.won = PAIRS.includes(m.e) ? m.e : 0; if (self.ended) self.ended(self.won); }
    },
    /* the whole of what she did so far goes in every message, so whatever the line loses is made good by the next one */
    say(k = 'x') {
      if (quit || !self.line) return; const now = clock(), q = self.mine ? self.mine() : { t: 0, v: 0, on: 0, l: null }, c = q.l ? q.l.res.map((r, i) => r === 1 ? CODE[round(clamp((q.l.when[i] || 0) - q.l.notes[i].t) * 35)] + CODE[round(clamp(q.l.sure[i] || 0) * 35)] : r === 2 ? '--' : '..').join('').replace(/\.+$/, '') : '';
      if (self.line.send({ k, i: o.me, z: visit2, s: now, j: save.nom, f: mine(), ...(echo && { r: echo.s, d: now - echo.at, y: echo.z }), t: q.t, v: q.v, on: q.on ? 1 : 0, c: c.length % 2 ? c + '.' : c, p: q.p | 0, h: round(99 * clamp(q.h || 0)), w: q.w || 0, q: q.q || 0, n: q.n | 0, m: q.m || 0, ...(q.e !== undefined && { e: q.e }), ...(k === 'yes' && { b: o.base }) })) { said = now; news = false; }
    },
    tell() { news = true; },
    tick() { const now = clock(); if (now - seen > 2200 + 2 * self.trip) { if (self.here) { self.here = false; self.hum = 0; } } if (now - said > (news ? 60 : 500)) self.say(); },
    wake() { trips = []; best = Infinity; echo = null; at = null; seen = -1e9; self.here = false; if (self.line) self.line.fresh(); },
    leave() { if (!quit) self.say('bye'); quit = true; if (self.line) self.line.close(); },
  };
  return self;
}
const canCall = () => !framed && !!window.WebSocket && !!window.crypto;
/* a song that was being played by two when the page was closed: her own line opens again, and if the other girl is still there they go on together */
const linkAgain = r => { const l = Link({ ...r.link, me: save.sid, song: r.song }); if (canCall()) { l.line = Wire(r.link.token, l.hear); l.line.game = l; } return l; };

/* a made choice of a song for two: this phone waits, and the page's address is the invite */
const Invite = song => {
  const girl = mine() || save.as || 'alice', her = other(girl), token = newInvite(song, girl); let t0 = T, sent = false; if (canCall()) Wire(token, hear); const line2 = wire;
  function hear(m) {
    if (scene !== self || m.k !== 'knock' || typeof m.i !== 'string' || !m.i) return;                                // the first one to knock is the one who plays
    const l = Link({ girl, token, host: true, peer: m.i, me: save.sid, song, base: baseOf(save.plays.duo || 0, song, false) }); l.line = line2; line2.game = l; line2.hear = l.hear; sound.full(); go(Play('duo', song, null, false, l)); l.hear({ ...m, k: 'hello' }); l.say('yes');
  }
  const self = {
    name: 'invite', song, girl, token, get wire() { return line2; }, enter() { address('#j=' + token); try { localStorage.setItem(KEY + '.mine', token); } catch (e) { /* only a memory */ } save.where = 'songs:duo'; store(true); },
    draw(dt) {
      worlds2(T * 30, T * 30, levelOf('duo')); g.fillStyle = css(INK, .5); g.fillRect(-OX, 0, FULL, H); const ready = line2 && line2.up, cx = by(W / 2, W * .27), cy = by((top + bottom - 96 * u) / 2, top + (bottom - top) * .54), tx = by(W / 2, W * .71);
      touching(cx, cy, by(min(1.06 * u, (bottom - top - 340 * u) / 330), .92 * u), girl, (T - t0) % 4.4, ready);
      words(SAY2.touch, tx, by(top + 74 * u, top + 78 * u), 21 * u, FG, by(W - 40 * u, W * .5)); words(SAY2.share, tx, by(top + 104 * u, top + 110 * u), 14.5 * u, mix(MINT, FG, .35), by(W - 40 * u, W * .5), 500);
      const y = by(bottom - 188 * u, top + 160 * u); pill('share', tx, y, SAY2.invite, MINT, () => { sent = true; send(); }, 0);
      pill('start', tx, y + 58 * u, SAY2.start, TINT[girl], () => go(Play(girl, song)));
      words(SAY2.alone, tx, y + 91 * u, 12 * u, mix(FG, INK, .25), by(W - 40 * u, W * .5), 500);
      pill('one', tx, y + by(136, 134) * u, SAY2.one, mix(MAGNESIUM, INK, .18), () => go(Play('duo', song)), 0);
      roundButton('back', 32 * u, top + 32 * u, 22 * u, 'back', () => visit(Songs('duo'))); soundButton();
      g.font = `700 ${12 * u}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(mix(MINT, FG, .3)); g.fillText(SONGS[song].name[FR ? 1 : 0], by(W / 2, cx), top + 32 * u);
    },
  };
  function send() { const url = window.location.origin + window.location.pathname + '#j=' + token, d = { title: 'Arilice', text: SAY2.come(NAMES[girl], SONGS[song].name[FR ? 1 : 0]), url }; try { if (navigator.share) { const p = navigator.share(d); if (p && p.catch) p.catch(() => {}); } else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => tell(SAY2.copied), () => {}); } catch (e) { /* closed again */ } }
  return self;
};

/* the other phone: the invite was opened here. Knock until the phone that made it answers; if nobody does, say so, and always leave a way on */
const Join = q => {
  const from = q.from, girl = other(from), t0 = clock(); let state = 'knocking', knocked = -1e9, told = T; if (canCall()) Wire(q.token, hear); const line2 = wire;
  const call = Link({ girl, token: q.token, host: false, peer: null, me: save.sid, song: q.song, base: 0 });
  const known2 = () => { if (!save.me && line !== 'off') iAm(girl); };                  // from the first note on this is her phone; an invite that is over makes nobody anyone
  const gone = () => { if (state === 'gone') return; state = 'gone'; told = T; };
  function hear(m) {
    if (scene !== self) { return; } if (m.k === 'no' && m.i === save.sid) { gone(); line2.close(); return; } if (m.k !== 'yes' || typeof m.i !== 'string') return;
    const l = Link({ girl, token: q.token, host: false, peer: m.i, me: save.sid, song: q.song, base: sane(m.b, 12) }); l.line = line2; line2.game = l; line2.hear = l.hear; l.hear(m); sound.full(); known2(); go(Play('duo', q.song, null, false, l)); l.say();
  }
  const self = {
    name: 'join', song: q.song, girl, get state() { return state; }, get wire() { return line2; }, enter() { address(''); save.as = girl; },
    draw(dt) {
      const now = clock(); /* the first knock follows right behind the request to join, without waiting for its answer */ if (line2) { const every = state === 'gone' ? 1200 : line2.up ? 350 : 150; if (line2.open && now - knocked > every) { knocked = now; line2.send({ k: 'knock', i: save.sid, s: now }); } }
      if (state === 'knocking' && (!line2 || now - t0 > 9000 || line2.up && now - line2.since > 2600 + 5 * line2.trip)) gone();   // far longer than any answer takes on this line
      worlds2(T * 30, T * 30, levelOf('duo')); g.fillStyle = css(INK, .42); g.fillRect(-OX, 0, FULL, H); const late = state === 'gone', y = by(H * .4, top + (bottom - top) * .56), d = by(.25, .16) * W, near = late ? 1 : .82 + .06 * sin(T * 2.4);
      GIRLS.forEach((w, i) => { const x = by(W / 2, W * .3) + (i ? 1 : -1) * d * near, there = w === girl || !late; shine(TINT[w], x, y, 110 * u, there ? .5 : .15); g.globalAlpha = there ? 1 : .34; at(x, y + sin(T * 1.6 + i) * 4, u, 0, () => (i ? drawAriel : drawAlice)({ t: T + i, look: i ? -.8 : .8, mood: late ? '' : 'joy', wave: !i && !late, style: save.style[w] })); g.globalAlpha = 1; });
      const tx = by(W / 2, W * .72), room2 = by(W - 40 * u, W * .48); words(late ? SAY2.gone(NAMES[from]) : SAY2.joining(NAMES[from]), tx, by(top + 78 * u, top + 96 * u), 20 * u, FG, room2);
      if (!late) for (let i = 0; i < 3; i++) shape(css(MINT, .35 + .65 * abs(sin(T * 3 + i * .7))), oval(tx + (i - 1) * 22 * u, by(top + 112 * u, top + 132 * u), 5 * u));
      else { words(SAY2.still, tx, by(top + 108 * u, top + 126 * u), 14 * u, mix(MINT, FG, .35), room2, 500); pill('alone', tx, by(bottom - 132 * u, top + 186 * u), SAY2.solo, TINT[girl], () => { known2(); go(Play(girl, q.song)); }); pill('home', tx, by(bottom - 72 * u, top + 246 * u), SAY2.home, mix(MAGNESIUM, INK, .18), () => save.me || line === 'off' ? visit(Home()) : go(Who()), 0); }
      soundButton();
    },
  };
  return self;
};
const SAY2 = FR ? { touch: 'Faites se toucher vos deux iPhone', share: 'puis touche Partager sur celui-ci', invite: 'INVITER DE LOIN', start: 'COMMENCER', alone: 'Si personne n’est arrivé, tu joues en solo.', one: 'À DEUX SUR CE TÉLÉPHONE', come: (n, s) => `${n} t’attend pour jouer « ${s} »`, copied: 'Lien copié', joining: n => `Tu rejoins ${n}`, gone: n => `Cette partie de ${n} est commencée ou finie`, still: 'Demande une nouvelle invitation, ou joue ici.', solo: 'JOUER EN SOLO', home: 'VOIR L’ARBRE' }
  : { touch: 'Touch your two iPhones together', share: 'then tap Share on this one', invite: 'INVITE FROM AFAR', start: 'START', alone: 'Nobody here yet? You play on your own.', one: 'BOTH ON THIS PHONE', come: (n, s) => `${n} is waiting to play “${s}” with you`, copied: 'Link copied', joining: n => `Joining ${n}`, gone: n => `${n}’s game has started or ended`, still: 'Ask for a new invite, or play here.', solo: 'PLAY ON MY OWN', home: 'SEE THE TREE' };
/* a line of words, as large as it fits */
function words(text, x, y, size, c, room = W, weight = 600) { g.font = `${weight} ${size}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const k = min(1, room / g.measureText(text).width); if (k < 1) g.font = `${weight} ${size * k}px ${DISPLAY}`; g.fillStyle = css(c); g.fillText(text, x, y); }
/* two phones, top to top: they come together, light runs from one to the other, and the song is on both */
function touching(x, y, k, girl, t, ready) {
  const inn = ease(clamp(t / 1.1)), out = ease(clamp((t - 3.7) / .7)), c = inn * (1 - out), lit = clamp((t - 1.1) * 1.6) * (1 - out), gap = lerp(64, 5, c);
  at(x, y, k, -.1, () => {
    if (lit) { shine(MINT, 0, 0, 150 * (.7 + .3 * lit), .75 * lit); for (let q = 0; q < 3; q++) { const f = ((t - 1.1) * .55 + q / 3) % 1; shape(null, oval(0, 0, 20 + 110 * f), css(MINT, (1 - f) * .7 * lit), 3); } }
    [[girl, 1], [other(girl), -1]].forEach(([w, d]) => at(0, d * (gap + 74), 1, d > 0 ? 0 : PI, () => {
      const on = d > 0 ? 1 : lit; shape(css(mix(INK, FG, .16)), box(-37, -74, 74, 148, 15), css(mix(MAGNESIUM, INK, .1)), 3); g.save(); g.beginPath(); box(-32, -69, 64, 138, 11)(g); g.clip(); shape(css(mix(TINT[w], INK, .55 - .1 * on)), box(-32, -69, 64, 138, 11)); shine(TINT[w], 0, 6, 62, .5 * on);
      at(0, d > 0 ? 12 : 12, .5, 0, () => (w === 'alice' ? drawAlice : drawAriel)({ t: T, mood: lit > .5 ? 'joy' : '', style: save.style[w] })); g.restore(); shape(css(INK), box(-13, -69, 26, 8, 4)); if (d < 0 && !on) return;
    }));
    if (ready && !lit) shape(css(MINT, .5 + .5 * sin(T * 4)), oval(0, 0, 4));
  });
}
