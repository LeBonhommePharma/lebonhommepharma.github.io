/* ---------- the stage ---------- */
const canvas = document.getElementById('game'), page = canvas.getContext('2d'); g = page;
const probe = document.getElementById('safe');
const SAY = FR ? { who: 'QUI JOUE ?', look: 'JE REGARDE', you: 'Toi', all: 'TOUT LE MONDE', tree: 'Touche un nom pour voir son arbre.', none: 'Personne n’a encore de points.', off: 'Pas de réseau pour le moment.', plays: n => `${n} joue sur son téléphone`, shiny: 'BRILLANT !', pair: 'ENSEMBLE !', power: 'POUVOIR', land: 'MERVEILLES', sea: 'SOUS LA MER', beat: n => `Tu as battu ${n} !`, ring: 'RÉSONANCE', hard: 'DUR', easy: 'FACILE', tall: m => `${m.toFixed(1).replace('.', ',')} M` }
  : { who: 'WHO’S PLAYING?', look: 'JUST LOOKING', you: 'You', all: 'EVERYONE', tree: 'Tap a name to see that tree.', none: 'Nobody has points yet.', off: 'No network right now.', plays: n => `${n} plays on her own phone`, shiny: 'SHINY!', pair: 'TOGETHER!', power: 'POWER', land: 'WONDERLAND', sea: 'UNDER THE SEA', beat: n => `You beat ${n}!`, ring: 'RESONANCE', hard: 'HARD', easy: 'EASY', tall: m => `${m.toFixed(1)} M` };
const NAMES = { alice: 'Alice', ariel: 'Ariel' }, TINT = { alice: TANGERINE, ariel: MAUVE, duo: MINT };
const GREETING = FR ? 'Joyeux Noël' : 'Merry Christmas', DUO = FR ? 'À DEUX' : 'TOGETHER', LEVEL = FR ? 'NIVEAU ' : 'LEVEL ', SAVED = FR ? 'ENREGISTRÉ' : 'SAVED';
const DISPLAY = '"Space Grotesk", system-ui, sans-serif', MONO = '"JetBrains Mono", ui-monospace, monospace';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mark = new Image(); mark.src = document.getElementById('mark').dataset.src;
let W = 390, H = 664, OX = 0, FULL = 390, u = 1, top = 0, bottom = 664, L = 0, R = 390, side = 0, T = 0, quality = 2.5;
/* how the screen is shared out. Upright: one column, everything in it. On its side (side = 1): wide, except a song for one, which keeps a column that a thumb can cross, with the scenery going on to both edges.
   L and R are the edges of the glass, seen from that column. */
let rim = { t: 0, b: 664, l: 0, r: 0 }, glide = null, slim = false;
function plan() {
  const { t, b, l, r } = rim; if (FULL <= H) { const w = min(FULL, H * .68); return { W: w, OX: (FULL - w) / 2, u: min(w / 390, (b - t) / 640), top: t, bottom: b, side: 0, L: 0, R: w }; }
  const room = FULL - l - r, w = slim ? FULL * .52 : room, o = slim ? (FULL - w) / 2 : l; return { W: w, OX: o, u: min((b - t) / 360, room / 640), top: t, bottom: b, side: 1, L: l - o, R: FULL - r - o };
}
/* When the phone is turned nothing stops. The picture starts from where everything was, as shares of the screen, and flows to its new place; the song, the notes and her hand never notice. */
function lay() {
  const want = !!(scene && scene.slim); if (want !== slim) { slim = want; glide = null; } const to = plan(), k = glide ? ease(clamp((T - glide.at) / .45)) : 1; if (k >= 1) glide = null;
  const v = n => glide ? lerp(glide.from[n], to[n], k) : to[n]; W = v('W'); OX = v('OX'); u = v('u'); top = v('top'); bottom = v('bottom'); side = v('side'); L = v('L'); R = v('R');
}
function fit() {
  const w = window.innerWidth, h = window.innerHeight, dpr = min(window.devicePixelRatio || 1, quality), pad = getComputedStyle(probe), px = k => parseFloat(pad[k]) || 0;
  if (canvas.scale && (w !== FULL || h !== H) && !calm) { const a = w / FULL, b = h / H; glide = { at: T, from: { W: W * a, OX: OX * a, u, top: top * b, bottom: bottom * b, side, L: L * a, R: R * a } }; }
  FULL = w; H = h; rim = { t: px('paddingTop'), b: h - px('paddingBottom'), l: px('paddingLeft'), r: px('paddingRight') };
  canvas.width = round(w * dpr); canvas.height = round(h * dpr); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; canvas.scale = dpr;
  if (spriteScale !== dpr * 1.5) { spriteScale = dpr * 1.5; sprites.clear(); } lay();
}
const by = (upright, wide) => side ? lerp(upright, wide, side) : upright;
/* the scenery fills the glass from edge to edge, whatever part of it is played in */
function wide(fn) { const w = W, o = OX; g.save(); g.translate(-OX, 0); W = FULL; OX = 0; fn(); W = w; OX = o; g.restore(); }

/* ---------- touch ---------- */
let hits = [], pressed = null; const fingers = new Map();
const hit = (x, y, w, h, fn, id, { soft = false, glass = false, firm = false } = {}) => { w = max(44, w); h = max(44, h); hits.push({ x: x - w / 2, y: y - h / 2, w, h, fn, id, soft, glass, firm }); };   // never smaller than a fingertip. `soft`: part of a list, which a finger may also push along. `firm`: a button that is drawn over the tree, so a decoration behind it doesn't take its touch. `glass`: it lives at the edge of the glass (L, R), not in the playing column
const find = p => { for (let i = hits.length - 1; i >= 0; i--) { const b = hits[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b; } return null; };
const where = e => ({ x: e.clientX - OX, y: e.clientY });
function down(e) {
  touched = true; e.preventDefault(); const p = where(e), b0 = find(p), b = b0 && !b0.firm && scene.over && scene.over(p) >= 0 ? null : b0;   // a decoration comes before the wide place round a girl that answers for her, but not before a button
  fingers.set(e.pointerId, { ...p, x0: p.x, y0: p.y, lane: scene.laneAt ? scene.laneAt(p) : 0, on: b });
  if (b) pressed = b.id; else if (scene.down) scene.down(p, e.pointerId);
}
function move(e) {
  const f = fingers.get(e.pointerId); if (!f) return; const p = where(e); f.x = p.x; f.y = p.y;
  if (f.on && f.on.soft && abs(p.y - f.y0) > 12 * u) { f.on = pressed = null; if (scene.down) scene.down(p, e.pointerId); }
  if (!f.on && scene.move) scene.move(p, f, e.pointerId);
}
let leant = false;
function up(e) {
  const f = fingers.get(e.pointerId); sound.wake(); if (save.tilt && !tilt.on && !leant) { leant = true; tilt.ask(); } if (!f) return; fingers.delete(e.pointerId);   // a page that opens straight into a song (an invite, a browser that was killed) has had no tap yet to ask the phone with
  if (f.on) { const b = find(where(e)); pressed = null; if (b && b.id === f.on.id && e.type !== 'pointercancel') b.fn(); }
  else if (scene.up) scene.up(where(e), e.pointerId);
}

/* ---------- sparkles ---------- */
let bits = [];
function burst(x, y, c, n = 9, power = 1, big = 1) {
  if (calm) n = min(n, 4);
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (60 + Math.random() * 130) * power; bits.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, c, r: (2 + Math.random() * 3.6) * big, life: 1, spin: Math.random() * 6 }); }
}
function drawBits(dt) {
  bits = bits.filter(b => (b.life -= dt * 1.7) > 0);
  bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .96; b.vy *= .96; g.globalAlpha = min(1, b.life * 1.6); shape(css(b.c), star(b.x, b.y, b.r * 1.7, b.r * .7, 4, b.spin + T * 3)); }); g.globalAlpha = 1;
}

/* ---------- buttons ---------- */
const ICONS = {
  play: c => { c.moveTo(-6, -10); c.lineTo(11, 0); c.lineTo(-6, 10); c.closePath(); },
  pause: c => { box(-8, -9, 5.4, 18, 2)(c); box(2.6, -9, 5.4, 18, 2)(c); },
};
function roundButton(id, x, y, r, icon, fn, o = {}) {
  const k = pressed === id ? .9 : 1, c = o.colour || MINT; hit(x, y, max(44, r * 2 + 8), max(44, r * 2 + 8), () => { sound.tap(); fn(); }, id, { ...o, firm: true });
  at(x, y, k, 0, () => {
    if (o.solid) { shine(c, 0, 0, r * 2.1, .5); shape(css(c), oval(0, 0, r)); } else { shape(css(mix(INK, FG, .06), .9), oval(0, 0, r)); shape(null, oval(0, 0, r - .75), css(c, .55), 1.5); }
    const ink = o.solid ? css(INK) : css(c), s = r / 22 * (o.k || 1);
    at(0, 0, s, 0, () => {
      g.lineCap = g.lineJoin = 'round';
      if (ICONS[icon]) shape(ink, ICONS[icon], icon === 'play' ? ink : 0, 3);
      else if (icon === 'back') shape(null, c2 => { c2.moveTo(4, -8); c2.lineTo(-5, 0); c2.lineTo(4, 8); }, ink, 3.4);
      else if (icon === 'home') { shape(ink, c2 => { c2.moveTo(0, -12); c2.lineTo(7, -3); c2.lineTo(4, -3); c2.lineTo(10, 5); c2.lineTo(-10, 5); c2.lineTo(-4, -3); c2.lineTo(-7, -3); c2.closePath(); }, ink, 1.6); shape(ink, box(-2, 5, 4, 5, 1)); }
      else if (icon === 'sound') { shape(ink, c2 => { c2.moveTo(-10, -4); c2.lineTo(-5, -4); c2.lineTo(1, -9); c2.lineTo(1, 9); c2.lineTo(-5, 4); c2.lineTo(-10, 4); c2.closePath(); }); if (sound.on) shape(null, c2 => { c2.arc(1, 0, 6, -.8, .8); c2.moveTo(8.6, -7.8); c2.arc(1, 0, 11, -.78, .78); }, ink, 2.4); else shape(null, c2 => { c2.moveTo(6, -4.5); c2.lineTo(13, 4.5); c2.moveTo(13, -4.5); c2.lineTo(6, 4.5); }, ink, 2.6); }
      else if (typeof icon === 'function') icon();
    });
  });
}
const soundButton = () => roundButton('sound', R - 32 * u, top + 32 * u, 22 * u, 'sound', () => { sound.on = save.sound = !sound.on; store(true); if (sound.on) sound.tap(); }, { colour: sound.on ? MINT : MUTED, glass: true });
function pill(id, x, y, text, colour, fn, icon = 1) {
  g.font = `700 ${13 * u}px ${MONO}`; const w = g.measureText(text).width + (icon ? 58 : 34) * u, h = 44 * u, k = pressed === id ? .94 : 1;
  hit(x, y, w + 10, h + 8, () => { sound.tap(); fn(); }, id, { firm: true });
  at(x, y, k, 0, () => {
    shape(css(colour), box(-w / 2, -h / 2, w, h, h / 2)); g.fillStyle = css(INK); g.textAlign = 'left'; g.textBaseline = 'middle';
    if (icon) at(-w / 2 + 23 * u, 0, u * .66, 0, () => shape(css(INK), ICONS.play, css(INK), 3)); g.fillText(text, -w / 2 + (icon ? 40 : 17) * u, 1);
  });
}
function hand(x, y, k = 1) {                                // a pointing hand, for showing what to do
  at(x, y, k, -.12, () => { shape(css(FG), c => { c.moveTo(-6, 0); c.quadraticCurveTo(-6, -7, 0, -7); c.quadraticCurveTo(6, -7, 6, 0); c.lineTo(6, 17); c.quadraticCurveTo(24, 17, 25, 26); c.lineTo(22, 46); c.quadraticCurveTo(20, 53, 12, 53); c.lineTo(-3, 53); c.quadraticCurveTo(-9, 52, -12, 46); c.lineTo(-23, 29); c.quadraticCurveTo(-22, 20, -14, 24); c.lineTo(-6, 31); c.closePath(); }, css(INK), 2.4); });
}

/* ---------- worlds ---------- */
const dim = (i, c, k) => sprite('dim' + i, 64, 64, () => { ORNAMENTS[i](); g.globalCompositeOperation = 'source-atop'; g.fillStyle = css(mix(c, INK, k)); g.globalAlpha = .74; g.fillRect(-32, -32, 64, 64); });
function wonder(y0, y1, scroll) {
  const plum = mix(mix(TANGERINE, STRAWBERRY, .5), INK, .8), deep = mix(mix(TANGERINE, FIRE, .5), INK, .68), warm = mix(mix(TANGERINE, FIRE, .22), INK, .4), h = y1 - y0;
  g.save(); g.beginPath(); g.rect(-1, y0, W + 2, h); g.clip();
  g.fillStyle = vgrad(y0, y1, css(plum), css(deep), css(warm)); g.fillRect(-1, y0, W + 2, h);
  shine(TANGERINE, W / 2, y1 + h * .08, W * 1.1, .5);
  const gap = 170 * u; g.lineCap = 'round';
  for (let i = floor(scroll * .55 / gap) - 1, y; (y = y0 + i * gap - scroll * .55) < y1 + gap; i++) shape(null, oval(W / 2, y, W * .64, 40 * u), css(mix(TANGERINE, FG, .2), .13), 2);
  const tile = sprite('shelf', 46, 240, () => {
    g.fillStyle = css(mix(mix(TANGERINE, FIRE, .5), INK, .8)); g.fillRect(-23, -120, 40, 240);
    for (let s = 0; s < 3; s++) {
      const y = -120 + s * 80; shape(css(mix(TANGERINE, INK, .5)), box(-24, y + 70, 45, 7, 2)); let x = -21;
      for (let b = 0; x < 6; b++) { const bw = 5 + rand(s * 7 + b) * 5, bh = 34 + rand(s * 11 + b + 5) * 22, c = [TANGERINE, FIRE, MAUVE, VIOLET, MINT][floor(rand(s * 5 + b * 3) * 5)]; shape(css(mix(c, INK, .5)), box(x, y + 70 - bh, bw, bh, 1.5)); x += bw + 1.4; }
    }
    shape(css(mix(TANGERINE, INK, .5)), box(16, -121, 5, 242, 0));
  });
  const th = 240 * u, tw = 46 * u;
  for (let i = floor(scroll * .8 / th) - 1, y; (y = y0 + i * th - scroll * .8) < y1 + th; i++) { stamp(tile, tw / 2 - 2, y, u, .9); g.save(); g.translate(W - tw / 2 + 2, y); g.scale(-1, 1); stamp(tile, 0, 0, u, .9); g.restore(); }
  const gap2 = 128 * u;
  for (let i = floor(scroll * .72 / gap2) - 1, y; (y = y0 + i * gap2 - scroll * .72) < y1 + gap2; i++) { const s = dim(floor(rand(i) * 4), mix(TANGERINE, FIRE, .45), .5), x = W * (.22 + .56 * rand(i + 40)); at(x, y, u * (.75 + rand(i + 9) * .45), sin(T * .6 + i) * .5, () => stamp(s, 0, 0, 1, .62)); }
  for (let i = 0; i < 26; i++) { const k = 1.1 + rand(i) * .7, y = y0 + h - ((rand(i + 3) * h + scroll * k) % h); shape(css(FG, .2 + rand(i + 8) * .4), oval(W * rand(i + 60) + sin(T + i) * 6, y, (1 + rand(i + 2) * 1.8) * u)); }
  g.restore();
}
function sea(y0, y1, scroll) {
  const h = y1 - y0, light = mix(mix(VIOLET, STRAWBERRY, .28), INK, .5), mid = mix(VIOLET, INK, .74);
  g.save(); g.beginPath(); g.rect(-1, y0, W + 2, h); g.clip();
  g.fillStyle = vgrad(y0, y1, css(light), css(mid), css(mix(VIOLET, INK, .88))); g.fillRect(-1, y0, W + 2, h);
  for (let i = 0; i < 4; i++) { const x = W * (.1 + i * .28) + sin(T * .4 + i) * 14, w = (26 + i % 2 * 22) * u; g.fillStyle = vgrad(y0, y0 + h * .8, css(mix(MAUVE, FG, .3), .17), css(MAUVE, 0)); g.beginPath(); poly([[x, y0], [x + w, y0], [x + w * 2.4 - 60 * u, y0 + h * .8], [x - w - 60 * u, y0 + h * .8]])(g); g.fill(); }
  const gap2 = 138 * u, wrap = (i, k, G) => y1 - i * G + scroll * k;
  for (let i = floor(scroll * .6 / gap2) - 1, y; (y = wrap(i, .6, gap2)) > y0 - gap2; i++) { const s = dim(5 + floor(rand(i) * 3), VIOLET, .5), x = W * (.22 + .56 * rand(i + 40)); at(x, y, u * (.75 + rand(i + 9) * .45), sin(T * .7 + i) * .25, () => stamp(s, 0, 0, 1, .62)); }
  const seg = 210 * u;
  for (const side of [0, 1]) for (let i = floor(scroll * .85 / seg) - 1, y; (y = wrap(i, .85, seg) + side * 90 * u) > y0 - seg; i++) {
    const s = side ? -1 : 1, x = side ? W + 4 : -4, a = sin(T * 1.1 + i * 2 + side) * 10 * u;
    if ((i + side) % 2 === 0) {                              // kelp with a lantern
      const p = curve(x, y + 60 * u, x + s * 44 * u + a, y - 10 * u, x + s * 22 * u + a * 1.6, y - 110 * u, 8); tube(p, [15, 14, 13, 12, 10, 8, 5, 1].map(v => v * u), css(mix(MINT, INK, .66)));
      [2, 4].forEach(j => { g.fillStyle = css(mix(MINT, INK, .58)); g.beginPath(); g.ellipse(p[j][0] + s * 9 * u, p[j][1], 13 * u, 5 * u, s * -.5, 0, TAU); g.fill(); });
      const q = p[5], c = NOTE_COLOURS[(i % 7 + 7) % 7]; shine(c, q[0] + s * 6 * u, q[1] + 10 * u, 34 * u, .6); shape(css(mix(c, FG, .25)), oval(q[0] + s * 6 * u, q[1] + 10 * u, 5 * u));
    } else {                                                  // coral fan
      const c = css(mix(STRAWBERRY, INK, .55)); g.lineCap = 'round';
      const twig = (bx, by, ang, len, w, n) => { const ex = bx + cos(ang) * len, ey = by + sin(ang) * len; shape(null, k => { k.moveTo(bx, by); k.quadraticCurveTo(bx + cos(ang - .3 * s) * len * .6, by + sin(ang - .3 * s) * len * .6, ex, ey); }, c, w); if (n) { twig(ex, ey, ang - .45, len * .72, w * .72, n - 1); twig(ex, ey, ang + .45, len * .72, w * .72, n - 1); } };
      twig(x, y, side ? PI + .35 : -.35, 26 * u, 9 * u, 2);
    }
  }
  for (let i = 0; i < 20; i++) { const k = .5 + rand(i) * .8, y = y0 + (rand(i + 3) * h + scroll * k) % h, r = (1.6 + rand(i + 2) * 4) * u, x = W * rand(i + 60) + sin(T * 1.6 + i) * 8; shape(css(FG, .05), oval(x, y, r), css(FG, .34), 1); }
  g.restore();
}
function grumpy(who, x, y, k) {                              // the things to float around
  at(x, y, k, sin(T * 3 + x) * .16, () => {
    if (who === 'alice') {
      shape(null, c => c.arc(20, 0, 9, -1.4, 1.5), css(mix(VIOLET, FG, .5)), 5);
      shape(vgrad(-16, 20, css(mix(VIOLET, FG, .6)), css(mix(VIOLET, FG, .25))), c => { c.moveTo(-22, -13); c.lineTo(22, -13); c.bezierCurveTo(21, 9, 13, 20, 0, 20); c.bezierCurveTo(-13, 20, -21, 9, -22, -13); }); shape(css(mix(TANGERINE, INK, .5)), oval(0, -13, 21, 5));
    } else {
      const p = []; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, r = i % 2 ? 19 : 28; p.push([cos(a) * r, sin(a) * r]); } shape(css(mix(AQUA, INK, .25)), poly(p)); shape(vgrad(-20, 20, css(mix(AQUA, FG, .15)), css(mix(AQUA, FG, .55))), oval(0, 0, 21, 20));
    }
    for (const s of [-1, 1]) { shape(css(FG), oval(s * 7.5, 0, 5, 5.4)); shape(css(INK), oval(s * 6.5, 1.4, 2.4)); g.lineCap = 'round'; shape(null, c => { c.moveTo(s * 13, -8); c.lineTo(s * 3.5, -4.6); }, css(INK), 2.8); }
    shape(null, c => c.arc(0, 13, 4.4, PI + .4, -.4), css(INK), 2.2);
  });
}

/* ---------- home: a fir above the water, its coral mirror below ---------- */
/* Both are round and turn together, `spin` being how far. Everything on them is placed by its depth d, 0 at the tip to 1 at the base, and its angle a, 0 being the side turned to her; seen a little from above, what is further round sits a little nearer to the tip.
   And both grow, each with what hangs on it, without end. A tree of today's full size fills its half of the glass; beyond that it grows past the edge, and she climbs it: `perch` is how far up she is (down in the sea: less than 0), in such full sizes. The more there are, the more room is left. */
const tree = { shore: 300, alice: { c: -1 }, ariel: { c: -1 } }, TILT = .15, BIG = 1.12;
const lush = c => Math.pow(1 + c, .44), tall = c => 1 - .3 / lush(c), grown = c => tall(c) + Math.pow(1 + c * c / 64, .3) - 1, sizeOf = c => BIG * Math.pow(1 + c, -.18);   // how full its branches are with c decorations, how large they are drawn, how high it is, how big each decoration hangs
let spin = 0, whirl = 0, wheel = null, carry = 0, aim = null, treeAt = 0, grownFor = null, step2 = 0, near = 0, nearTo = '', nearAt = '';   // near: how close she has stepped to one of the two, to hang something on it
let perch = 0, soar = 0, trip = [], lift2 = 0;                  // soar: how fast she glides up or down; trip: where the view goes by itself, stop after stop, each with how long it stays there; lift2: carried to the edge of the glass, what she holds takes her along
const wrap = a => a - TAU * Math.round(a / TAU), girth = d => .1 + .9 * clamp(d), way = w => w === 'alice' ? -1 : 1;
function layoutTree() {
  const h = bottom - top, dt = clamp(T - treeAt, 0, .05), c = crowd(), wide = by(.45, .6), far = by(min(h * .53 - 96 * u, W * .7), h * .505 - 27 * u); treeAt = T; tree.x = W / 2;
  if (nearTo) nearAt = nearTo; step2 = calm ? +!!nearTo : clamp(step2 + (nearTo ? dt : -dt) / .45); near = ease(step2);
  const close = max(far, min(h * .8 - 40 * u, W * .46 / wide)), spare = max(0, h - close - 110 * u) / 2, full = lerp(far, close, near); tree.full = full; const nearShore = w => w === 'ariel' ? bottom - 34 * u - spare - close : top + 76 * u + spare * by(.3, 1) + close; tree.close = { full: close, alice: nearShore('alice'), ariel: nearShore('ariel') }; tree.shore = lerp(top + h * by(.53, .505), nearShore(nearAt), near);
  tree.u = by(u, far / 256) * full / far;
  for (const w of GIRLS) { const t = tree[w], gap = c[w] - t.c; t.c = t.c < 0 || grownFor !== peek || abs(gap) < .002 ? c[w] : t.c + gap * (1 - Math.exp(-dt * 5)); t.k = tall(t.c); const m = grown(t.c); t.h = full * m; t.half = m > 1 ? max(full * wide, min(full * wide * Math.pow(m, .4), W * by(.38, .15))) : t.h * wide; } grownFor = peek; tree.h = tree.alice.h; tree.half = tree.alice.half;
  if (wheel) { if (dt) { wheel.v = lerp(wheel.v, wheel.sum / dt, .35); wheel.sum = 0; wheel.vy = lerp(wheel.vy, wheel.rise / dt, .35); wheel.rise = 0; } } else if (carry) spin += carry * dt; else if (aim !== null) { spin += (aim - spin) * (1 - Math.exp(-dt * 6)); if (abs(aim - spin) < .002) { spin = aim; aim = null; } } else if (whirl) { spin += whirl * dt; whirl *= Math.exp(-dt * 2.6); if (abs(whirl) < .04) whirl = 0; }
  /* up and down: by her finger, by what she carries, by itself to somewhere, or gliding on; and never beyond the two ends */
  const [lo, hi] = reachOf(); if (!(wheel && wheel.way === 'climb')) {
    if (lift2) { perch += lift2 * dt; soar = 0; trip = []; } else if (trip.length) { const q = trip[0], to = clamp(q.to, lo, hi), d = to - perch, v = min(max(1.6, (hi - lo) * .9), 3.6 * abs(d) + .25) * dt; if (abs(d) > v) perch += Math.sign(d) * v; else { perch = to; if ((q.wait -= dt) <= 0) trip.shift(); } } else if (soar) { perch += soar * dt; soar *= Math.exp(-dt * 2.2); if (abs(soar) < .02) soar = 0; }
    if (perch < lo || perch > hi) { soar = 0; const end = clamp(perch, lo, hi); perch = calm || abs(perch - end) < .001 ? end : lerp(end, perch, Math.exp(-dt * 12)); }
  }
  tree.water = tree.shore + perch * full;
}
const reachOf = () => tree.full ? [-max(0, tree.ariel.h / tree.full - 1), max(0, (tree.alice.h - min(tree.full, tree.shore - top - 37 * tree.u)) / tree.full)] : [0, 0];   // how far down and up there is tree beyond the glass: at the end its tip is where a full-sized tree has it, with room for the cat
const adrift = () => { const [lo, hi] = reachOf(); return perch < lo || perch > hi; };   // pulled a little beyond an end, and on its way back
const climbs = () => { const [lo, hi] = reachOf(); return hi > .02 || lo < -.02; }, away = (w, y = tree.water) => w === 'alice' ? tree.water - tree.alice.h - 35 * tree.u < 0 : tree.water + tree.ariel.h > H;   // is there more than fits on the glass; is this end of it out of sight
const travel = (...stops) => { trip = stops.map(([to, wait = 0]) => ({ to, wait })); if (calm) { perch = clamp(trip.at(-1).to, ...reachOf()); trip = []; } soar = 0; }, foot = () => { perch = soar = 0; trip = []; };
/* how tall a tree is, for telling her: an empty one is two metres */
const metres = w => grown(tree[w].c < 0 ? crowd()[w] : tree[w].c) / .35;
const asItIs = () => { tree.alice.c = tree.ariel.c = -1; };   // a tree that has just been opened has its size already; it only grows before her eyes when something is hung
/* a finger on the tree turns it, and lets it glide on. Only the one that took hold of it: another may be holding a decoration meanwhile */
const halt = () => { whirl = soar = 0; aim = null; trip = []; ride = ''; };   // a finger on the tree, or on something that hangs on it, stops whatever it was doing by itself
const grabTree = (p, id) => { if (wheel) return; wheel = { x: p.x, y: p.y, x0: p.x, y0: p.y, v: 0, sum: 0, vy: 0, rise: 0, went: 0, way: '', id }; halt(); };
const freeTree = id => { if (wheel && id !== undefined && wheel.id !== id) return; if (wheel) { if (wheel.way === 'climb') soar = calm ? 0 : clamp(wheel.vy, -9, 9); else whirl = calm ? 0 : clamp(wheel.v, -9, 9); } wheel = null; };
/* sideways it turns; up or down, where there is more of it than the glass shows, she climbs. Which of the two is clear after a few points, and stays so until she lets go */
function pullTree(p, id) {
  if (!wheel || wheel.id !== id) return; const dx = p.x - wheel.x, dy = p.y - wheel.y; wheel.x = p.x; wheel.y = p.y;
  if (!wheel.way) { const x = abs(p.x - wheel.x0), y = abs(p.y - wheel.y0); if (hypot(x, y) > 7 * u) wheel.way = y > 1.2 * x && climbs() ? 'climb' : 'turn'; if (wheel.way === 'climb') { climbBy(p.y - wheel.y0); return; } }
  if (wheel.way === 'climb') { climbBy(dy); return; }
  const d = dx / (tree.half * .62); wheel.sum += d; wheel.went += abs(d); spin += d; if (wheel.went > 1 && !save.taught.turn) { save.taught.turn = 1; store(); }
}
function climbBy(dy) { const [lo, hi] = reachOf(), d = dy / tree.full * (perch + dy / tree.full > hi || perch + dy / tree.full < lo ? .3 : 1); perch = clamp(perch + d, lo - .22, hi + .22); wheel.rise += d; wheel.went += abs(d); if (wheel.went > .5 && !save.taught.climb) { save.taught.climb = 1; store(); } }
/* what she carries to the top or the bottom of the glass takes her up or down with it, as far as its own tree goes */
const ferry = (y, where) => { const [lo, hi] = reachOf(), up = clamp((top + H * .2 - y) / (H * .12)), down = clamp((y - bottom + H * .16) / (H * .1)), a = where === 'ariel' ? min(0, hi) : hi, b = where === 'alice' ? max(0, lo) : lo; return up && perch < a ? min(1.5 * up, (a - perch) * 20) : down && perch > b ? max(-1.5 * down, (b - perch) * 20) : 0; };
/* what she carries to the edge takes the tree round with it, faster the further out */
const edge = (x, y) => { const t = tree[y > tree.water ? 'ariel' : 'alice'], v = abs(y - tree.water) / t.h, q = (x - tree.x) / (girth(1 - v) * t.half); return v > 1.1 ? 0 : -Math.sign(q) * 1.9 * clamp((abs(q) - .7) / .4); };
const TIERS = [.96, .73, .5, .27];                            // where the strings and garlands of the songs hang
const treed = fn => { const k = u; u = tree.u; fn(); u = k; };   // drawn to the tree's own scale
const ringAt = (w, d, a, out = 1) => { const t = tree[w], r = girth(d) * t.half * out; return [tree.x + r * sin(a), tree.water + way(w) * ((1 - d) * t.h + TILT * r * (1 - cos(a))), cos(a)]; };
/* All the lights are one long string, wound round the tree from the base to the tip with a bulb for every note, each as far from the next as the last. The first four songs begin at four heights, the ones after them go on from there: with every song played the whole tree is lit.
   The hard songs have a second string, wound the other way round: so every light that was lit before they came is still where it was. */
const STRINGS = (() => {
  const out = [], wind = (songs, round2) => {
    const order = songs.slice().sort((a, b) => a % 4 - b % 4 || a - b), from = .95, to = .13, all = songs.reduce((n, k) => n + SONGS[k].melody.length, 0), long = TAU * (.1 * (from - to) + .45 * (from * from - to * to)), pitch = Math.sqrt(.6 * long / all), gap = pitch / .6; let d = from, a = -PI / 2;
    for (const k of order) out[k] = SONGS[k].melody.map(m => { const at = [d, a * round2, m.deg], da = gap / girth(d); a += da; d -= pitch * da / TAU; return at; });
  }, all = SONGS.map((s, k) => k); wind(all.filter(k => !SONGS[k].hard), 1); wind(all.filter(k => SONGS[k].hard), -1); return out;
})();
const bulbAt = (side, song, i) => { const [d, a] = STRINGS[song][i]; return ringAt(side, d, a + spin); };
/* the lights and songs of both girls together, whoever's phone this is */
let litStamp = 0;                                             // another number whenever something about them has changed
const either = (a, b) => { if (!b || a === b) return a; let s = ''; for (let i = 0; i < max(a.length, b.length); i++) s += a[i] === '1' || b[i] === '1' ? '1' : '0'; return s; };
const litOf = key => { if (litOf.stamp !== litStamp || litOf.peek !== peek) { litOf.stamp = litStamp; litOf.peek = peek; litOf.kept = {}; } return litOf.kept[key] ??= litNow(key); }, litNow = key => peek ? peek.lit[key] || '' : GIRLS.filter(w => w !== mine()).reduce((a, w) => either(a, shared[w].lit[key] || ''), save.lit[key] || '');
const doneBy = (who, id) => peek ? 0 : [who + ':' + id, who + ':' + id + '!', 'duo:' + id].reduce((a, key) => a + max(save.done[key] || 0, ...GIRLS.map(w => shared[w].done[key] || 0)), 0);
const count = key => litOf(key).split('').filter(c => c === '1').length;
const NOEL = SONGS.map(s => s.melody.length);
const mod2 = (a, n) => ((a % n) + n) % n;
function sky() {
  const sea = min(tree.water, H); if (sea <= 0) return; const h = tree.shore;
  g.fillStyle = vgrad(tree.water - h, tree.water, css(INK), css(mix(INK, VIOLET, .16)), css(mix(INK, VIOLET, .38))); g.fillRect(-OX, 0, FULL, sea + 1);
  if (tree.water > h) { const q = clamp((tree.water - h) / h); g.fillStyle = vgrad(0, H, css(mix(INK, VIOLET, .22), q), css(mix(INK, AQUA, .1), q * .8), css(INK, 0)); g.fillRect(-OX, 0, FULL, sea); }   // high up the night is clear, not black
  g.strokeStyle = css(FG, .035); g.lineWidth = 1; g.beginPath(); for (let x = -OX - (-OX % 32); x < FULL; x += 32) { g.moveTo(x + .5, 0); g.lineTo(x + .5, sea); } for (let y = mod2(tree.water - h, 32) + .5; y < sea; y += 32) { g.moveTo(-OX, y); g.lineTo(FULL, y); } g.stroke();
  SONGS.forEach((s, k) => {                                   // each duet lights a ribbon in the sky
    const f = count('duo:' + s.id) / NOEL[k]; if (!f) return; const c = [MINT, AQUA, VIOLET, MAUVE][k % 4], y = top + (72 + (k % 4) * 26 + (k >> 2) * 9) * u;
    const edgeAt = i => round((i / 26 * FULL) * canvas.scale) / canvas.scale - OX;                                                       // fold beside fold, to the very point: where two overlapped there was a hard line
    for (let i = 0; i < 26; i++) { const x = edgeAt(i), w = edgeAt(i + 1) - x, yy = y + sin(i * .42 + T * .35 + k * 1.7) * 17 * u + sin(i * .17 - T * .2) * 12 * u, a = f * (.2 + .1 * sin(i * .8 + T + k)); g.fillStyle = vgrad(yy - 58 * u, yy + 12 * u, css(c, 0), css(c, a), css(c, 0)); g.fillRect(x, yy - 58 * u, w, 70 * u); }
  });
  const deep = h * .82 + max(0, H - h * .82) * clamp((tree.water - h) / h); for (let i = 0; i < 80; i++) { const y = mod2(rand(i + 90) * H + (tree.water - h) * (.12 + .1 * rand(i + 60)), H); if (y < deep) shape(css(FG, (.25 + .5 * rand(i + 5)) * (.7 + .3 * sin(T * 1.4 + i * 2))), oval(-OX + rand(i) * FULL, y, .7 + rand(i + 20) * 1.1)); }   // the stars are far away: they hardly move when she climbs
}
function waters() {
  const y = tree.water; if (y >= H) return; g.fillStyle = vgrad(y, y + (H - tree.shore) * (1 + 1.5 * clamp((tree.shore - y) / tree.shore)), css(mix(mix(VIOLET, STRAWBERRY, .22), INK, .5)), css(mix(VIOLET, INK, .72)), css(mix(mix(VIOLET, AQUA, .25), INK, .8))); g.fillRect(-OX, max(0, y), FULL, H - max(0, y));
  for (let i = 0; i < 5; i++) { const x = W * (i * .25) + sin(T * .3 + i) * 12, w = (20 + i % 2 * 20) * u; g.fillStyle = vgrad(y, y + (H - y) * .9, css(mix(MAUVE, FG, .3), .16), css(MAUVE, 0)); g.beginPath(); poly([[x, y], [x + w, y], [x + w * 2 - 20, H], [x - w - 20, H]])(g); g.fill(); }
  const far = min(H - y, H + 20); for (let i = 0; i < 14; i++) { const r = (1.5 + rand(i) * 3.4) * u, yy = H - mod2(rand(i + 7) * far + T * (14 + 18 * rand(i)) + (y < 0 ? y : 0), far); shape(css(FG, .05), oval(W * rand(i + 33) + sin(T + i) * 6, yy, r), css(FG, .32), 1); }
}
/* many round things of one colour are drawn in one go: there are hundreds, sixty times a second while the tree turns */
const dotted = l => c => { for (const [x, y, r] of l) if (r > 0) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } };
/* one tree, drawn from the base up: skirts of branches, each a ring of lobes that goes round with it. The taller the tree, the more skirts */
function skirts(w) {
  const t = tree[w], coral = w === 'ariel', { h, half } = t, x = tree.x, water = tree.water, y0 = water - h, q = u * t.k, more = Math.pow(max(1, h / tree.full), .7), gap = .92 / (3 * Math.sqrt(lush(t.c)) * more), hang = gap * h;
  { const r = min(h, tree.full * 1.3) * .9, y = water + way(w) * h * .44, y2 = h > tree.full ? clamp(H / 2, min(water, water + way(w) * h), max(water, water + way(w) * h)) : y; shine(coral ? MAUVE : MINT, x, y2, r, coral ? .28 : .22); } g.save();
  if (coral) { g.beginPath(); g.rect(-OX, water, FULL, max(H, H - water)); g.clip(); g.translate(0, water * 2); g.scale(1, -1); } else shape(css(mix(TANGERINE, INK, .66)), box(x - 9 * q, water - 18 * q, 18 * q, 20 * q, 3));
  for (let k0 = 0, d = .96; d > .07; k0++, d -= gap) {
    { const y = water + way(w) * (1 - d) * h, m = 2.6 * hang + TILT * half; if (y < -m || y > H + m) continue; } const k = k0 / more;
    const wd = girth(d) * half, yb = y0 + d * h - 4 * q, yt = y0 + max(-.02, d - 1.83 * gap) * h, tier = yb - yt, n = max(8, 14 - 2 * floor(k)), step = TAU / n, turn = spin - k0 * step / 2, droop = (coral ? .24 : .3) * hang, col = coral ? mix(MAUVE, VIOLET, clamp(k * gap * 1.15)) : MINT, up = k * gap * 4.4;
    const rimY = a => yb - TILT * wd * (1 - cos(a)) + droop * (.25 + .75 * cos(a)) * Math.pow(abs(sin((a - turn) * n / 2)), coral ? .7 : 1), pts = [[x + wd, rimY(PI / 2)]]; for (let j = Math.ceil((-PI / 2 - turn) / step * 6), a; (a = turn + j * step / 6) < PI / 2; j++) pts.push([x + wd * sin(a), rimY(a)]); pts.push([x - wd, rimY(-PI / 2)]); const line = pts.slice(1, -1).reverse(), L0 = pts.at(-1), R0 = pts[0];
    const p = c => { c.moveTo(x, yt); c.bezierCurveTo(x + wd * .24, yt + tier * .5, x + wd * .74, R0[1] - tier * .2, R0[0], R0[1]); for (const r of line) c.lineTo(r[0], r[1]); c.lineTo(L0[0], L0[1]); c.bezierCurveTo(x - wd * .74, L0[1] - tier * .2, x - wd * .24, yt + tier * .5, x, yt); c.closePath(); };
    g.save(); g.translate(0, 5 * q); shape(css(INK, .35), p); g.restore();
    shape(coral ? vgrad(yt, yb + droop, css(mix(col, INK, .5)), css(mix(col, INK, .3)), css(mix(col, INK, .12))) : vgrad(yt, yb + droop, css(mix(MINT, INK, .32 - up * .045)), css(mix(MINT, INK, .6 - up * .05))), p);
    /* the ribs between the lobes, and the light along the middle of each, both going round */
    const seen = [], rib = (c, a, end, f) => { const s = sin(a); c.moveTo(x + wd * .2 * s, yt + tier * .42); c.quadraticCurveTo(x + wd * .62 * s, yt + tier * .66, x + wd * f * s, end); }; for (let j = 0; j < n; j++) { const a = wrap(turn + j * step); if (cos(a) > .06) seen.push(a); }
    g.lineCap = 'round'; shape(null, c => seen.forEach(a => rib(c, a, rimY(a) - 1, 1)), css(mix(col, INK, .72), .62), 2 * q); shape(null, c => { for (let j = 0; j < n; j++) { const b = wrap(turn + (j + .5) * step); if (cos(b) > .2) rib(c, b, rimY(b) - droop * .55, .95); } }, css(mix(col, FG, .35), .2), 3.4 * q);
    const round2 = g.createLinearGradient(x - wd, 0, x + wd, 0); round2.addColorStop(0, css(INK, .5)); round2.addColorStop(.26, css(INK, .06)); round2.addColorStop(.42, css(FG, .09)); round2.addColorStop(.62, css(INK, .08)); round2.addColorStop(1, css(INK, .62)); shape(round2, p);
    if (!coral) shape(css(FG, .9), c => {                      // snow on the top of each skirt: down along its two edges to one height, and across in waves
      const m = .14, n2 = 1 - m, X = [0, .24 * wd, .74 * wd, wd], edge = (sd, end) => { const Y = [yt, yt + tier * .5, end - tier * .2, end], cut = l => { const a = l[0] * n2 + l[1] * m, b = l[1] * n2 + l[2] * m, d2 = a * n2 + b * m; return [a, d2, d2 * n2 + (b * n2 + (l[2] * n2 + l[3] * m) * m) * m]; }, [ax, bx, ex] = cut(X), [ay, by2, ey] = cut(Y); return [x + sd * ax, ay, x + sd * bx, by2, x + sd * ex, ey]; }, r = edge(1, R0[1]), l = edge(-1, L0[1]);
      c.moveTo(x, yt); c.bezierCurveTo(...r); for (let j = 1; j < 8; j++) c.lineTo(lerp(r[4], l[4], j / 8), lerp(r[5], l[5], j / 8) + tier * .09 * abs(sin(j / 8 * PI * 1.5 - spin * 2)) + tier * .03 * sin(j / 8 * PI)); c.lineTo(l[4], l[5]); c.bezierCurveTo(l[2], l[3], l[0], l[1], x, yt); c.closePath();
    });
    if (!coral) shape(css(FG, .88), c => { for (let j = 0; j < n; j++) {   // snow along the edge of some branches
      const b = wrap(turn + (j + .5) * step); if (cos(b) < .1 || rand(k0 * 17 + j) < .45) continue; const deep = droop * (.4 + .3 * rand(k0 + j * 7)), at2 = (f, lift) => { const a = b + (f - .5) * step * .92; return [x + wd * sin(a), rimY(a) - lift]; };
      for (let i = 0; i <= 8; i++) { const r = at2(i / 8, -q); i ? c.lineTo(r[0], r[1]) : c.moveTo(r[0], r[1]); } for (let i = 8; i >= 0; i--) { const r = at2(i / 8, deep * Math.pow(sin(i / 8 * PI), .7)); c.lineTo(r[0], r[1]); } c.closePath();
    } });
    else { const pearl = seen.map(a => [x + wd * sin(a), rimY(a) + 1, cos(a)]); shape(css(mix(FG, MAUVE, .3)), dotted(pearl.map(r => [r[0], r[1], (1.4 + 1.8 * r[2]) * q]))); shape(css(FG), dotted(pearl.map(r => [r[0] - .8 * q, r[1] + .8 * q, 1.1 * r[2] * q]))); }
  }
  g.restore();
}
function shore() {
  const y = tree.water, w = W; if (y > H + 40 * u || y < -80 * u) return; shape(css(mix(FG, VIOLET, .22)), c => { c.moveTo(-OX - 9, y + 40 * u); c.lineTo(-OX - 9, y - 26 * u); c.bezierCurveTo(w * .05, y - 30 * u, w * .2, y - 18 * u, w * .34, y - 5 * u); c.bezierCurveTo(w * .42, y - 12 * u, w * .58, y - 12 * u, w * .66, y - 2 * u); c.quadraticCurveTo(w * .7, y + 7 * u, w * .6, y + 6 * u); c.bezierCurveTo(w * .5, y + 13 * u, w * .4, y + 7 * u, w * .33, y + 14 * u); c.bezierCurveTo(w * .26, y + 58 * u, w * .1, y + 66 * u, -OX - 9, y + 64 * u); c.closePath(); });
  shape(css(FG), c => { c.moveTo(-OX - 9, y + 40 * u); c.lineTo(-OX - 9, y - 26 * u); c.bezierCurveTo(w * .05, y - 30 * u, w * .2, y - 18 * u, w * .34, y - 5 * u); c.bezierCurveTo(w * .42, y - 12 * u, w * .58, y - 12 * u, w * .66, y - 2 * u); c.bezierCurveTo(w * .54, y + 4 * u, w * .42, y - 2 * u, w * .33, y + 3 * u); c.bezierCurveTo(w * .24, y + 42 * u, w * .1, y + 52 * u, -OX - 9, y + 50 * u); c.closePath(); });
}
function surface() {
  const y = tree.water; if (y > H + 20 || y < -20) return; g.lineCap = 'round';
  for (let k = 0; k < 2; k++) shape(null, c => { for (let x = W * .62; x <= FULL - OX + 10; x += 9) { const yy = y + 2 + k * 6 * u + sin(x * .055 + T * (1.6 - k * .5) + k) * 2.6 * u; x === W * .62 ? c.moveTo(x, yy) : c.lineTo(x, yy); } }, css(mix(MAUVE, FG, .5), .75 - k * .4), 2.2 - k * .7);
}
/* the tree dresses up with every song finished: silver string, then gold, then baubles, then bows */
const finishes = () => ['alice', 'ariel', 'duo'].reduce((a, w) => a + max(peek ? peek.plays[w] || 0 : save.plays[w] || 0, ...GIRLS.filter(q => !peek && q !== mine()).map(q => shared[q].plays[w] || 0)), 0);
const bow = (x, y, k, c) => at(x, y, k, 0, () => { shape(css(mix(c, INK, .18)), q => { q.moveTo(0, 0); q.lineTo(-6, 13); q.lineTo(-1, 10); q.lineTo(0, 2); q.lineTo(1, 10); q.lineTo(6, 13); q.closePath(); }); shape(css(c), q => { q.moveTo(0, 0); q.bezierCurveTo(-5, -9, -14, -8, -12, 0); q.bezierCurveTo(-11, 6, -4, 5, 0, 0); q.bezierCurveTo(5, -9, 14, -8, 12, 0); q.bezierCurveTo(11, 6, 4, 5, 0, 0); }); shape(css(mix(c, FG, .5)), oval(0, 0, 2.8)); });
function garlands(who) {
  const { h, half, k: grown } = tree[who], x = tree.x, water = tree.water, y0 = water - h, sea2 = who === 'ariel', q2 = u * grown; g.save(); if (sea2) { g.translate(0, water * 2); g.scale(1, -1); }
  const strings = TIERS.map((d, k) => SONGS.reduce((a, q, i) => i % 4 === k ? a + doneBy(who, q.id) : a, 0)), parts = max(1, round(h / tree.full * .8)); for (let j = 0; j < TIERS.length * parts; j++) {
    const k = floor(j / parts), d = TIERS[k] - .23 * (j % parts) / parts, c = strings[k]; if (!c) continue; { const y = water + way(who) * (1 - d) * h, m = TILT * half + 60 * u; if (y < -m || y > H + m) continue; }
    const wd = girth(d) * half * .98, yb = y0 + (d - .02) * h - 8 * q2, n = 10 - 2 * (k > 1), deep = (11 + 2 * min(c, 4)) * q2, p = (a, drop = 0) => [x + wd * sin(a), yb - TILT * wd * (1 - cos(a)) + drop, cos(a)];
    const metal = c > 1 ? GOLD : mix(MAGNESIUM, FG, .5), lit = sea2 ? [mix(MAUVE, FG, .5), AQUA, FG] : [FIRE, TANGERINE, AQUA], thread = css(mix(metal, INK, .25), .95), beads = [css(mix(metal, FG, .1)), css(mix(metal, FG, .65))];
    const strung = [[], []], bright = [], glints = [], lamps = [[], [], []], bows = [], line = []; for (let i = 0; i < n; i++) {
      const a0 = spin + i / n * TAU, pts = Array.from({ length: 11 }, (_, j) => p(a0 + j / 10 * TAU / n, deep * 4 * (j / 10) * (1 - j / 10))).filter(r => r[2] > -.05); if (pts.length < 2) continue;
      line.push(pts); pts.forEach((r, j) => strung[j % 2].push([r[0], r[1], (1.1 + .32 * min(c, 4)) * (.6 + .4 * r[2]) * q2]));
      if (c > 2) { const r = p(a0 + PI / n, deep); if (r[2] > .1) { bright.push([lit[i % 3], r[0], r[1] + 5 * q2]); lamps[i % 3].push([r[0], r[1] + 5 * q2, 4.4 * q2]); glints.push([r[0] - 1.3 * q2, r[1] + 3.6 * q2, 1.2 * q2]); } }
      if (c > 3) { const r = p(a0); if (r[2] > .15) bows.push(r); }
    }
    g.lineCap = 'round'; shape(null, q => line.forEach(l => l.forEach((r, j) => j ? q.lineTo(r[0], r[1]) : q.moveTo(r[0], r[1]))), thread, (.9 + .45 * min(c, 4)) * q2); strung.forEach((l, j) => shape(beads[j], dotted(l)));
    bright.forEach(([c2, bx, by2]) => shine(c2, bx, by2, 15 * q2, .6)); lamps.forEach((l, j) => l.length && shape(css(lit[j]), dotted(l))); if (glints.length) shape(css(FG, .8), dotted(glints)); bows.forEach(r => at(r[0], r[1], 1, 0, () => { g.scale(.35 + .65 * r[2], 1); bow(0, 0, .62 * q2, sea2 ? MAUVE : FIRE); }));
  }
  g.restore();
}
function parcels() {                                          // one more parcel under the tree for every song finished
  if (tree.water > H + 60 * u || tree.water < -20) return; const n = min(9, finishes()), papers = [TANGERINE, VIOLET, FIRE, MINT, AQUA, STRAWBERRY, MAUVE, TANGERINE, VIOLET];
  for (let i = n - 1; i >= 0; i--) { const side = i % 2 ? 1 : -1, x = tree.x - 14 * u + side * (12 + (i >> 1) * 21) * u, k = (.15 + .035 * rand(i + 3)) * u; if (x < W * .27) continue; at(x, tree.water - 1 * u - (i % 3) * 1.5 * u, k, (rand(i) - .5) * .12, () => gift(mix(papers[i], INK, .12), i > 2 ? GOLD : FG)); }
}
let newly = null;                                             // bulbs waiting to be switched on
const LIT = [...NOTE_COLOURS.map(c => css(mix(c, FG, .45))), css(FG, .3)];
function bulbs(group) {                                       // no group: strings and bulbs; 0 to 2: one third of the glow
  for (const who of GIRLS) {
    const q = u * tree[who].k, dots = LIT.map(() => []), wire2 = []; SONGS.forEach((s, k) => {
      const lit = litOf(who + ':' + s.id); if (k > 3 && !lit.includes('1')) return; let was = false;
      STRINGS[k].forEach((b, i) => {
        const on = lit[i] === '1' && !(newly && newly.has(who + k + '.' + i)); if (group !== undefined && (i % 3 !== group || !on)) return; const p = ringAt(who, b[0], b[1] + spin), here = p[2] > -.05 && p[1] > -14 && p[1] < H + 14, z = .62 + .38 * p[2];
        if (group === undefined) { if (here) { wire2.push(p[0], p[1], was); dots[on ? b[2] : 7].push(p[0], p[1], (on ? 2.3 : 1.5) * z * q); } was = here; } else if (here && (still2 || i % 2)) shine(NOTE_COLOURS[b[2]], p[0], p[1], (still2 ? 8.5 : 11) * z * q);
      });
    });
    if (group !== undefined) continue; g.lineWidth = 1; g.strokeStyle = css(FG, .15); g.beginPath(); for (let i = 0; i < wire2.length; i += 3) wire2[i + 2] ? g.lineTo(wire2[i], wire2[i + 1]) : g.moveTo(wire2[i], wire2[i + 1]); g.stroke();
    dots.forEach((l, c) => { if (!l.length) return; g.fillStyle = LIT[c]; g.beginPath(); for (let i = 0; i < l.length; i += 3) { g.moveTo(l[i] + l[i + 2], l[i + 1]); g.arc(l[i], l[i + 1], l[i + 2], 0, TAU); } g.fill(); });   // all of one colour at once: hundreds of them, sixty times a second
  }
}
/* the parts of home that stand still are drawn once and kept */
const layers = {};
function layer(name, draw) {
  const key = [FULL, H, canvas.scale, top, bottom, W, u, side, litStamp, newly ? newly.size : -1, pose].join(); let l = layers[name];
  if (!l) l = layers[name] = { c: document.createElement('canvas') };
  if (l.key !== key) {
    l.key = key; l.c.width = canvas.width; l.c.height = canvas.height; const keep = g; g = l.c.getContext('2d'); g.setTransform(canvas.scale, 0, 0, canvas.scale, 0, 0); g.translate(OX, 0); draw(); g = keep;
  }
  g.drawImage(l.c, -OX, 0, FULL, H);
}
/* Where a decoration hangs is two numbers, as it always was: y, its height, and x, how far out, both in the tree's own measure. x runs on round the tree: 0 in front, r at the rim, 2r right behind.
   So whatever was hung while the tree was flat hangs on the front of the round one, in the very same place, and a page or a store that knows nothing of all this keeps it to the letter. */
const reach = y => girth(1 - abs(y)), angleOf = o => { const q = abs(o.x) / reach(o.y), a = q <= 1 ? Math.asin(q) : PI - Math.asin(clamp(2 - q)); return o.x < 0 ? -a : a; };
const ornSpot = o => { const t = tree[o.w] || tree.alice, r = reach(o.y) * t.half, a = angleOf(o), b = a + spin; return [tree.x + r * sin(b), tree.water + o.y * t.h + way(o.w) * TILT * r * (cos(a) - cos(b)), cos(b)]; };   // across, down, and how much it faces her: 1 right in front, -1 right behind
const seen3 = z => clamp((z + .35) / .5);                     // light that comes from behind the tree is seen only at its edges
/* the decoration under her finger; none that is behind the tree */
const underFinger = p => { const all = forest(), size = crowd(); let best = -1, near = 1e9; all.forEach((o, i) => { const q = ornSpot(o); if (q[2] < 0) return; const d = hypot(p.x - q[0], p.y - q[1]); if (d <= max(16, 27 * sizeOf(size[o.w])) * u && d <= near) { near = d; best = i; } }); return best; };
/* turn the tree until a decoration is in front */
const turnTo = o => { const a = -angleOf(o); wheel = null; whirl = 0; aim = a + TAU * Math.round((spin - a) / TAU); };
/* and climb until something at this height is in the middle of the glass; not at all if it is well in sight */
const levelWith = y => { if (y < top + 120 * u || y > bottom - 120 * u) travel([perch + (H * .48 - y) / tree.full, 9]); };
let lifted = '';                                              // the decoration in her hand, off its branch
let rising = null;                                            // a decoration on its way up a grade: { n, k, turned }
const crowd = () => { const c = { alice: 0, ariel: 0 }; for (const o of forest()) c[o.w]++; return c; };
/* Resonance. Two decorations of a kind are two bells tuned to the same note: once both hang, on either tree, they pull each other into step
   (phase locking: the gap between them closes exponentially, faster the more of them there are), swing wider, shine together and hold a standing wave of light between them. */
const PENTA = [0, 2, 4, 7, 9], five = id => PENTA[abs(round(id)) % 5] || 0, pitchOf = id => 67 + five(id) + 12 * (floor(id / 5) % 2), rung = {}; let locked = {};
function circles() { const m = {}; for (const o of forest()) (m[o.id] = m[o.id] || []).push(o); return m; }
function ornaments(behind) {
  const all = forest(), k = { alice: sizeOf(tree.alice.c) * u, ariel: sizeOf(tree.ariel.c) * u }, spots2 = new Map(), sets = behind ? {} : circles();
  /* a tall tree has far more on it than the glass shows: what is well above or below is passed over before anything is worked out for it */
  const slack = 100 * u + 2 * TILT * max(tree.alice.half, tree.ariel.half), high = o => tree.water + o.y * (tree[o.w] || tree.alice).h, above = o => high(o) < -slack, under = o => high(o) > H + slack, spotOf = o => { let p = spots2.get(o); if (!p) spots2.set(o, p = ornSpot(o)); return p; };
  for (const id in sets) {
    const set = sets[id], n = set.length; if (n < 2) { delete locked[id]; continue; } const L = locked[id] = locked[id] && locked[id].n === n ? locked[id] : { n, t: T }, c = HUES[drawn(id)], hot = clamp(1 - (T - (rung[id] || -9)) / 2.4), together = 1 - Math.exp(-(T - L.t) * .5 * n), beat = .5 + .5 * sin(T * 1.5 * (1 + .1 * five(id))); L.together = together; L.beat = beat; L.hot = hot;
    for (let i = 1; i < n; i++) {
      if (above(set[i]) && above(set[i - 1]) || under(set[i]) && under(set[i - 1])) continue; const a = spotOf(set[i - 1]), b = spotOf(set[i]), vis = min(seen3(a[2]), seen3(b[2])); if (!vis || max(a[1], b[1]) < -40 * u || min(a[1], b[1]) > H + 40 * u) continue; const d = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, waves = 2 + id % 4, amp = (5 + 11 * hot) * u * cos(T * 7) * together; g.lineCap = 'round';
      for (const way2 of [-1, 1]) shape(null, q => { for (let j = 0; j <= 26; j++) { const f = j / 26, v = way2 * sin(f * PI * waves) * amp, x = lerp(a[0], b[0], f) + nx * v, y = lerp(a[1], b[1], f) + ny * v; j ? q.lineTo(x, y) : q.moveTo(x, y); } }, css(mix(c, FG, .5), (.2 + .25 * beat + .5 * hot) * together * vis), (1.4 + 1.8 * hot) * u);
    }
    set.forEach(o => { if (above(o) || under(o)) return; const p = spotOf(o), vis = seen3(p[2]); if (vis && p[1] > -90 * u && p[1] < H + 90 * u) shine(c, p[0], p[1], (30 + 16 * beat + 34 * hot) * u, (.16 + .3 * beat + .4 * hot) * together * vis); });
  }
  all.map((o, i) => [o, i]).filter(([o]) => !above(o) && !under(o)).map(([o, i]) => [o, i, spotOf(o)]).filter(([o, , p]) => p[2] < 0 === !!behind && p[1] > -70 * u && p[1] < H + 70 * u && !(rising && rising.n === o.n)).sort((a, b) => a[2][2] - b[2][2]).forEach(([o, i, p]) => {   // the nearest last
    const L = locked[o.id], own = sin(T * 1.5 + i) * .08, sway = L ? lerp(own, sin(T * 1.5 * (1 + .1 * five(o.id))) * (.15 + .16 * L.hot), L.together) : own + sin(T * 9) * .2 * clamp(1 - (T - (rung[o.id] || -9)) / 1.2);
    ornament(o.id, p[0], p[1], k[o.w] * (.84 + .16 * p[2]) * (o.n === lifted ? 1.35 : 1) * (L ? 1 + .06 * L.beat * L.together + .16 * L.hot : 1), sway - wheeling * .5, o.g, o.s);
  });
  const o = !behind && rising && save.orn.find(q => q.n === rising.n); if (o) { const p = ornSpot(o), f = sin(clamp(rising.k) * PI); shine(FG, p[0], p[1], (40 + 120 * f) * u, .7 * f); ornament(o.id, p[0], p[1], k[o.w] * (1 + 1.5 * f), sin(rising.k * 9) * .16 * f, rising.turned ? o.g : o.g - 1, o.s); }
}
function ring(o) { const n = (circles()[o.id] || []).length; rung[o.id] = T; sound.chime(pitchOf(o.id), n, o.s); }
/* a place on the branches. where: 'alice' above the water, 'ariel' below, 'both' on the side it is let go */
function place(where, x, y) {
  const below = where === 'both' ? y > tree.water : where === 'ariel', w = below ? 'ariel' : 'alice', t = tree[w], high = v => below ? clamp(v, .1, .86) : clamp(v, -.86, -.1); let v = high((y - tree.water) / t.h), a = 0, r = 1;
  for (let i = 0; i < 9; i++) {                               // on the side of the tree she sees: its angle there says how much higher it sits than on the front, and that says how far out the branches go
    r = reach(v); const far = r * .86, clear = v > 0 && v * t.h < 66 * u ? (spots.alice()[0] + 76 * u - tree.x) / t.half : -far, b = Math.asin(clamp((x - tree.x) / t.half, max(-far, clear), far) / r); a = wrap(b - spin);   // never behind Alice's button
    const next = high((y - tree.water - way(w) * TILT * r * t.half * (cos(a) - cos(b))) / t.h); if (abs(next - v) < 1e-9) break; v = next;
  }
  r = reach(v); const out = sin(abs(a)) * r; return { x: (a < 0 ? -1 : 1) * (abs(a) <= PI / 2 ? out : 2 * r - out), y: v, w };
}
const roams = o => o.id === STAR || /^duo:/.test(o.of || '') ? 'both' : o.w;
const cat64 = () => sprite('cat', 128, 96, () => g.drawImage(mark, -64, -48, 128, 96));   // the house mark, untouched: 4 to 3
let catAt = null; const catTop = () => tree.water - tree.h - 35 * tree.u;
function topper(k = 1, a = 1) {
  const y = tree.water - tree.h - 15 * u, s = 40 * u * k, all = 1 - Math.exp(-finishes() / 7); catAt = a > 0 ? { x: tree.x - s * 2 / 3, y: y - s / 2, w: s * 4 / 3, h: s } : null; if (!catAt || y < -90 * u || y > H + 90 * u) return;
  if (all) for (let q = 0; q < 2; q++) shape(css(q ? mix(GOLD, FG, .5) : GOLD, (.16 + .1 * sin(T * 1.7 + q * 2)) * all * a), star(tree.x, y, (34 + 24 * all) * u, 20 * u, 9 + q * 3, (q ? -1 : 1) * T * .12));   // a glory behind the cat, wider with every song
  shine(FG, tree.x, y, s * 1.35, .35 * a); g.globalAlpha = a; if (mark.width) stamp(cat64(), tree.x, y, s / 96); g.globalAlpha = 1;
}
function title(text, y, size, a = 1, x = W / 2) {
  g.save(); g.globalAlpha = a; g.font = `700 ${size}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width, q = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  q.addColorStop(0, css(MAUVE)); q.addColorStop(.38, css(mix(MAUVE, STRAWBERRY, .35))); q.addColorStop(1, css(TANGERINE)); g.fillStyle = q; g.fillText(text, x, y); g.restore();
}
function snow() { for (let i = 0; i < 34; i++) { const h = min(tree.water, H + 10); if (h < 4) return; const y = mod2(rand(i + 11) * h + T * (16 + 22 * rand(i)) + (tree.water - tree.shore) * .6, h); shape(css(FG, .55 * rand(i + 4) + .2), oval(-OX + rand(i + 70) * FULL + sin(T * .7 + i) * 9, y, (1 + rand(i) * 1.7) * u)); } }
let still2 = true, pose = '', posedAt = -9, wheeling = 0, wasSpin = 0, hinting = false;
function homeScene(o = {}) {
  layoutTree(); if (o.ride) rideNow(); sky(); waters(); const now = [spin, tree.alice.h, tree.ariel.h, tree.water].map(v => v.toFixed(4)).join(); if (now !== pose) { pose = now; posedAt = T; } wheeling = lerp(wheeling, clamp((spin - wasSpin) * 6, -.6, .6), .2); wasSpin = spin; hinting = !!o.hint && (!save.taught.turn || climbs() && !save.taught.climb);
  treed(() => ornaments(true));
  /* drawn once and kept while it stands still, drawn afresh while it turns or grows */
  const still = () => { treed(() => { for (const w of GIRLS) { skirts(w); garlands(w); } }); shore(); treed(() => { parcels(); bulbs(); }); }, kept = still2 = T - posedAt > .2, glowing = k => treed(() => bulbs(k)); if (kept) layer('still', still); else still();
  for (let k = 0; k < 3; k++) { g.globalAlpha = .72 + .28 * sin(T * 2.4 + k * 2.1); if (kept) layer('glow' + k, () => glowing(k)); else glowing(k); } g.globalAlpha = 1;
  treed(() => { ornaments(); topper(1, o.cat ?? 1); }); surface(); snow(); if (o.arrows || hinting && !save.taught.turn) turnSign(o.arrows || 'alice', hinting); else if (hinting) climbSign();
}
/* two arrows round the tree, and a hand that shows it: it turns */
function turnSign(w, taught) {
  const d = clamp(1 - (.38 + (w === 'alice' ? perch : -perch)) * tree.full / tree[w].h, .12, .9), a1 = 1.12, dash = 9 * u, pt = a => ringAt(w, d, a, 1.16), a = .45 + .25 * sin(T * 3); g.save(); g.lineCap = g.lineJoin = 'round';
  for (const s of [-1, 1]) { const tip = pt(s * a1), tail = pt(s * (a1 - .2)), e = Math.atan2(tip[1] - tail[1], tip[0] - tail[0]); g.setLineDash([dash, dash]); g.lineDashOffset = -T * 26 * u; shape(null, c => { for (let i = 0; i <= 12; i++) { const p = pt(s * lerp(.12, a1, i / 12)); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } }, css(MINT, a), 3 * u); g.setLineDash([]); shape(null, c => { for (const z of [-1, 1]) { c.moveTo(tip[0] + cos(e) * 3 * u, tip[1] + sin(e) * 3 * u); c.lineTo(tip[0] - cos(e + z * .6) * 11 * u, tip[1] - sin(e + z * .6) * 11 * u); } }, css(MINT, a + .3), 3.4 * u); } g.restore();
  if (taught) { const p = pt(sin(T * 1.7) * .8); hand(p[0], p[1] + 8 * u, .8 * u); }
}
/* and it goes on above the glass: two arrows and a hand that slides down the tree, which brings the top nearer */
function climbSign() {
  const x = tree.x + 34 * u, y = tree.shore - tree.full * .42, r2 = 46 * u, f = mod2(T * .5, 1), k = ease(clamp(f * 1.5)), a = .5 + .25 * sin(T * 3); g.save(); g.lineCap = g.lineJoin = 'round';
  for (const s2 of [-1, 1]) { const y1 = y + s2 * r2 * 1.5; g.setLineDash([9 * u, 9 * u]); g.lineDashOffset = -T * 26 * u; shape(null, c => { c.moveTo(x, y + s2 * 8 * u); c.lineTo(x, y1); }, css(MINT, a), 3 * u); g.setLineDash([]); shape(null, c => { c.moveTo(x - 9 * u, y1 - s2 * 8 * u); c.lineTo(x, y1 + s2 * 2 * u); c.lineTo(x + 9 * u, y1 - s2 * 8 * u); }, css(MINT, a + .3), 3.4 * u); } g.restore();
  g.globalAlpha = clamp((1 - f) * 5); hand(x, y + lerp(-r2, r2, k), .8 * u); g.globalAlpha = 1;
}
/* As long as an end of her tree is out of sight a round button says so, with how tall it is. One tap takes her there, the next one back to the foot. */
function ends(o = {}) {
  const [lo, hi] = reachOf(), r2 = 21 * u; for (const [id, w, dir] of [['top', 'alice', 1], ['deep', 'ariel', -1]]) {
    const end = dir > 0 ? hi : lo; if (end * dir < .02) continue; const there = perch * dir > end * dir - .02 || trip.length && trip[0].to * dir > 0, x = W / 2 + by(dir > 0 ? 64 : 0, 62) * u, y = dir > 0 ? by(top + 90 * u, top + 38 * u) : bottom - by(62, 40) * u, c = dir > 0 ? MINT : MAUVE, bob = there ? 0 : sin(T * 2.6) * 3 * u * -dir;
    roundButton(id, x, y, r2, () => { const up = there ? -dir : dir; if (dir > 0 && !there && mark.width) { stamp(cat64(), 0, 2, .27); } else { shape(null, q => { q.moveTo(-8, 5 * up); q.lineTo(0, -4 * up); q.lineTo(8, 5 * up); }, css(c), 3.4); } }, () => travel([there ? 0 : end, 0]), { glass: true, colour: c, solid: false });
    if (!there) { const ay = y - dir * (r2 + 7 * u) + bob; shape(null, q => { q.moveTo(x - 7 * u, ay + dir * 3 * u); q.lineTo(x, ay - dir * 4 * u); q.lineTo(x + 7 * u, ay + dir * 3 * u); }, css(c, .9), 3 * u); }
    g.font = `700 ${11 * u}px ${MONO}`; const text = SAY.tall(metres(w)), tw = g.measureText(text).width + 12 * u, tx = x, ty = y + dir * (r2 + 11 * u); shape(css(INK, .72), box(tx - tw / 2, ty - 9 * u, tw, 18 * u, 9 * u)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(mix(c, FG, .4)); g.fillText(text, tx, ty + .5);
  }
}
/* Her tree shown from its far end to the foot: once when the page opens, and each time it has grown. `ride` waits until there is a tree to show; a finger on the tree ends it. */
let ride = 'open';
function rideNow() {
  if (!ride) return; const [lo, hi] = reachOf(), sea2 = ride === 'ariel' || ride !== 'alice' && (peek ? peek.girl : mine()) === 'ariel', end = sea2 && lo < -.02 || hi <= .02 ? lo : hi, first2 = ride === 'open'; ride = ''; if (abs(end) < .02) return;
  if (first2 && !calm) { perch = end; tree.water = tree.shore + perch * tree.full; } travel([end, .7], [0]);
}
/* where there is most room for one more: of all the places along the tree the one with the fewest decorations in front of her for the branches there, and of two that are as good the nearer. For a tree of one girl it is reckoned as it will be once she has stepped close */
function roomiest(w) {
  const at2 = []; for (const q of w === 'both' ? GIRLS : [w]) {
    const dir = -way(q), near2 = w !== 'both', full = near2 ? tree.close.full : tree.full, base = near2 ? tree.close[q] : tree.shore, h = full * tree[q].h / tree.full, far = max(0, h - full) / full, n = Math.ceil(far / .1), front = save.orn.filter(o => o.w === q && ornSpot(o)[2] > 0).map(o => dir * -o.y * h);   // points above the foot, or below it in the sea
    for (let i = 0; i <= n; i++) { const p = n ? far * i / n : 0, y0 = dir > 0 ? base + p * full : H - base + p * full, lo = y0 - H * .8, hi = y0 - H * .2; let branches = 0; for (let e = max(0, lo); e < min(h, hi); e += h / 200) branches += girth(1 - e / h) * h / 200; const c = front.reduce((a, e) => a + (e >= lo && e <= hi), 0); if (branches > 0) at2.push([(c + .3 * p / (far || 1)) / branches, p * dir]); }
  }
  return at2.sort((a, b) => a[0] - b[0])[0][1];
}
/* As soon as a tree is taller than the glass, anything can come to stand behind the name of the game: its branches, the snow, the deep. So the picture gets darker towards the top, and the name can always be read. */
function overhead() { const [lo, hi] = reachOf(), k = clamp(max(hi, -lo) * 4); if (!k) return; const y = top + by(92, 62) * u; g.fillStyle = vgrad(0, y, css(INK, .88 * k), css(INK, .72 * k), css(INK, 0)); g.fillRect(-OX, 0, FULL, y); }
const spots = { alice: () => [W * by(.155, .2) - by(46, 40) * u * near, tree.shore - by(62, 58) * u], ariel: () => [W * by(.84, .79) + by(46, 40) * u * near, tree.shore + by(82, 80) * u] };
function girls(o = {}) {
  const a = spots.alice(), b = spots.ariel(), hop = who => (o.joy === who || o.joy === 'duo') ? abs(sin(T * 6)) * 13 * u : 0;
  shine(TANGERINE, a[0], a[1], 95 * u, .3); at(a[0], a[1] - hop('alice'), .74 * u, 0, () => drawAlice({ t: T, wave: !o.joy || o.joy === 'alice' || o.joy === 'duo', look: .8, mood: o.joy ? 'joy' : '', fall: clamp(tree.water - a[1] > 0 ? (tree.water - tree.shore) / (60 * u) : 0) * .5, style: o.style && o.joy === 'alice' ? o.style : save.style.alice, seed: .3 }));
  /* they go with her: Alice floats up beside the tree, and has her glass bowl on under water; Ariel takes a drop of her sea along into the air */
  if (tree.water < a[1] - 30 * u) at(a[0], a[1] - hop('alice'), .74 * u, 0, () => crossing('alice'));
  shine(MAUVE, b[0], b[1], 105 * u, .34); at(b[0], b[1] + sin(T * 1.3) * 4 * u - hop('ariel'), .74 * u, 0, () => drawAriel({ t: T + 4, look: -.8, mood: o.joy ? 'joy' : '', style: o.style && o.joy === 'ariel' ? o.style : save.style.ariel, seed: .7 }));
  if (tree.water > b[1] - 20 * u) at(b[0], b[1] + sin(T * 1.3) * 4 * u - hop('ariel'), .74 * u, 0, () => crossing('ariel'));
}

/* ---------- presents ---------- */
const KIN = { alice: [0, 1, 2, 3, 13, 14, 15, 16, 17], ariel: [4, 5, 6, 7, 18, 19, 20, 21, 22], both: [8, 9, 10, 11, 23, 24, 25, 26, 27] }, RARE = { 13: 1, 14: 1, 15: 2, 16: 1, 17: 2, 18: 1, 19: 1, 20: 2, 21: 2, 22: 2, 23: 1, 24: 1, 25: 1, 26: 2, 27: 2 }, SCARCE = [1, .45, .18];
/* how much a song was worth, 0 to 1: how well it went, times how hard it was. An easy song is worth nothing here, however well it goes. */
const meritOf = (caught, base) => caught * caught * base / (1 + base);
const STEEPER = 1.5;   // how much faster it gets harder with practice where it is meant to be hard: in the other world, and in the hard songs. The first run through a hard song is one a beginner can clear
const baseOf = (plays, k, over) => (.55 * Math.log2(1 + plays / 3) * (SONGS[k].hard ? STEEPER : 1) + .3 * Math.sqrt(k)) * (over ? STEEPER : 1) + (over ? 1.2 : 0);
/* Shiny ones: about four in a whole playthrough, a handful. A whole playthrough here is ten days of twenty minutes, about
   120 songs, one in three in the other world. The chance is that handful shared out over all the merit those songs add up to; it is not picked by hand. */
const FIRST = SONGS.filter(s => !s.hard).length;                // the songs before the hard ones. What a playthrough is, and how much fills her power, is reckoned with these, so that nothing got slower when the hard ones came
const WHOLE = { songs: 120, wanted: 4, caught: .85, presents: .6, pair: 1.5, share: .6 }, SHINY = WHOLE.wanted / Array.from({ length: WHOLE.songs }, (_, i) => WHOLE.presents * meritOf(WHOLE.caught, baseOf(i, i % FIRST, i % 3 === 2))).reduce((a, b) => a + b, 0);
/* Won together: kinds 28 to 32 come only from notes both girls caught at the same moment, and from nothing else. `share` is how much of the song that was. The chance grows with its cube, so half together is an eighth
   of all together, times the song's merit. Its size is shared out like the shiny ones: a third of a whole playthrough is played together, and two players who catch six notes in ten together find one and a half in it. */
const PAIRS = [28, 29, 30, 31, 32], PAIR = WHOLE.pair / (Math.pow(WHOLE.share, 3) * Array.from({ length: WHOLE.songs / 3 }, (_, i) => meritOf(WHOLE.caught, baseOf(i, i % FIRST, false))).reduce((a, b) => a + b, 0));
const pairChance = (share, merit) => 1 - Math.exp(-PAIR * share * share * share * merit);
/* how hard a kind is to come by, as the songs it takes to meet one (one she hasn't, for the five won together): the harder, the more it gleams */
const rarity = (id, s) => PAIRS.includes(id) ? WHOLE.songs / WHOLE.pair * PAIRS.length : (s ? WHOLE.songs / WHOLE.wanted : 1) / SCARCE[RARE[id] || 0];
const gleamOf = (id, s = 0) => Math.log2(1 + rarity(id, s)) / Math.log2(1 + rarity(28, 0));
function pick(who, over, merit, luck = Math.random) {         // which kind is in the box: the rarer ones for the harder songs, new ones before doubles
  const from = [...(who === 'duo' ? KIN.alice.concat(KIN.ariel) : KIN[over ? other(who) : who]), ...KIN.both], have = {}; for (const o of [...save.orn, ...save.gifts]) have[o.id] = (have[o.id] || 0) + 1;
  const w = from.map(id => Math.pow(SCARCE[RARE[id] || 0], 1 - .85 * merit) * Math.pow(.55, have[id] || 0)); let r = luck() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < from.length; i++) if ((r -= w[i]) <= 0) return from[i]; return from[from.length - 1];
}

/* ---------- scenes ---------- */
let scene = {}, veil = 0, savedAt = -9, owed = false;         // owed: a decoration was hung and the word "saved" is still to come
const go = s => { if (scene.leave) scene.leave(); if (!['songs', 'invite', 'play'].includes(s.name)) sound.mic.rest(); if (wire && s.wire !== wire) { if (wire.game) wire.game.leave(); else wire.close(); } if (s.name !== 'invite') address(''); scene = s; veil = 1; pressed = null; hits = []; fingers.clear(); if (s.enter) s.enter(); };
const mayPlay = who => who === 'duo' || !mine() || mine() === who;
const hung = () => { owed = true; kept.stamp = -9; store(true); };
let called = null;                                             // an invite this page was opened with, until it is answered
const visit = s => { save.where = s.name === 'songs' ? 'songs:' + s.who : 'home'; store(true); go(s); };
/* back to exactly where they were: the same song, the same present, the same screen */
function whereLeft() {
  if (called) { const q = called; called = null; return Join(q); }                       // straight in, even on a phone that was never asked whose it is
  if (!save.me && line !== 'off') return Who();
  const r = save.run, p = save.gifts[0]; if (r && SONGS[r.song] && r.res && r.res.length === (r.who === 'duo' && !r.link ? 2 : 1)) return Play(r.who, r.song, r, r.over, r.link && linkAgain(r));
  if (p) return Lights(p.who, p.k, [], { waiting: true });
  const m = /^songs:(alice|ariel|duo)$/.exec(save.where || ''); return m && mayPlay(m[1]) ? Songs(m[1]) : Home();
}

/* who holds this phone: asked once, answered with one tap */
const Who = () => {
  const self = {
    name: 'who', plate: null, enter: foot, pick(w) { iAm(w); sound.grow(); litStamp++; go(whereLeft()); },
    draw() {
      layoutTree(); const y = top + (bottom - top) * by(.44, .5), at2 = by(min(y - 156 * u, max(catTop() - 24 * u, top + 72 * u)), y - 34 * u); homeScene({ cat: side ? 1 : clamp((catTop() - at2 - 16 * u) / (6 * u)) });   // the question above the cat, or, where the tree is too tall for both, without it
      g.fillStyle = css(INK, .34); g.fillRect(-OX, 0, FULL, H); title('Arilice', top + by(33, 30) * u, by(40, 34) * u, 1, by(W / 2, W * .24));
      GIRLS.forEach((w, i) => { const x = W * (i ? by(.72, .76) : by(.28, .24)), k = pressed === 'im-' + w ? .94 : 1; hit(x, y, W * .4, 210 * u, () => { sound.tap(); self.pick(w); }, 'im-' + w); shine(TINT[w], x, y, 110 * u, .5); at(x, y + sin(T * 1.6 + i) * 4, k * u, 0, () => (i ? drawAriel : drawAlice)({ t: T + i, look: i ? -.8 : .8, mood: 'joy', wave: !i, style: save.style[w] })); pill('im2-' + w, x, y + 104 * u, NAMES[w].toUpperCase(), TINT[w], () => self.pick(w)); });
      /* the question last, on a plate of its own, so that nothing hangs over it or shows through it: above the tallest hat, or between the two when the phone lies on its side */
      const x = W / 2; g.font = `700 ${16 * u}px ${MONO}`; g.textAlign = 'center'; const wide = g.measureText(SAY.who).width + 28 * u; self.plate = { x: x - wide / 2, y: at2 - 16 * u, w: wide, h: 32 * u }; shape(css(INK, .86), box(x - wide / 2, at2 - 16 * u, wide, 32 * u, 16 * u)); g.textBaseline = 'middle'; g.fillStyle = css(FG); g.fillText(SAY.who, x, at2);
      pill('look', W / 2, bottom - by(70, 34) * u, SAY.look, MAGNESIUM, () => self.pick('guest'), 0); soundButton();
    },
  };
  return self;
};

/* the score of each girl, counting up, a crown for whoever leads */
const shown = {}, spell = n => String(floor(n)).replace(/\B(?=(\d{3})+$)/g, ' ');
const seenScores = () => { const rows = GIRLS.filter(known).map(w => [w, NAMES[w], score(w), TINT[w], w === 'ariel']); if (!mine()) rows.unshift(['guest', SAY.you, round(save.vpts), MINT, rows.some(r => r[0] === 'alice')]); return rows.slice(0, 2); };
function board(y) {
  const me = mine(), seen = seenScores(), lead = seen.length > 1 && seen[0][2] !== seen[1][2] ? seen[seen[0][2] > seen[1][2] ? 0 : 1][0] : '';
  seen.forEach(([w, name, now, c, right]) => {
    if (!(shown[w] >= 0) || shown[w] > now) shown[w] = now; const gap = now - shown[w]; if (gap > 0) shown[w] = min(now, shown[w] + max(1, gap * .06)); const x = right ? by(W - 14 * u, W - 76 * u) : by(14 * u, W * .64), own = w === me || w === 'guest', bump = gap > 1 ? 1 + .06 * abs(sin(T * 20)) : 1;
    hit(x + (right ? -44 : 44) * u, y + 9 * u, 100 * u, 48 * u, () => { sound.tap(); go(Board()); }, 'board');
    g.textAlign = right ? 'right' : 'left'; g.textBaseline = 'middle'; g.font = `700 ${10.5 * u}px ${MONO}`; g.fillStyle = css(mix(c, FG, .3)); g.fillText(name.toUpperCase(), x, y);
    g.font = `700 ${19 * u * bump}px ${MONO}`; g.fillStyle = css(own ? FG : mix(FG, INK, .25)); const text = spell(shown[w]), wide2 = g.measureText(text).width, d = right ? -1 : 1; g.fillText(text, x, y + 17 * u);
    if (lead === w) at(x + d * (wide2 + 14 * u), y + 16 * u, .62 * u, sin(T * 2) * .08, () => { shine(GOLD, 0, 0, 30, .5); shape(css(GOLD), poly([[-12, 8], [-15, -8], [-7, -1], [0, -13], [7, -1], [15, -8], [12, 8]])); });
    if (own) [9, 14, 6].forEach((h, i) => shape(css(MINT, .8), box(x + d * (6 * i * u) - (right ? 4.4 * u : 0), y + 41 * u - h * u, 4.4 * u, h * u, 1.4 * u)));   // three steps: there is a board behind it
  });
}

/* everyone who plays, highest first, under a name the game made up; her own row stands out. A tap on a name shows that tree */
const Board = () => {
  let y0 = 0, from = null, v = 0; const step = () => 52 * u, first = () => top + by(100, 86) * u, over = n => max(0, first() + n * step() + 20 * u - bottom);
  return {
    name: 'board', down(p) { from = { y: p.y, y0 }; v = 0; }, move(p) { if (from) { const y = from.y0 + from.y - p.y; v = y - y0; y0 = y; } }, up() { from = null; }, enter() { sync(true); },
    draw(dt) {
      homeScene(); g.fillStyle = css(INK, .8); g.fillRect(-OX, 0, FULL, H); const l = ranks(), lim = over(l.length); if (!from) { y0 += v; v *= Math.exp(-dt * 5); if (y0 < 0 || y0 > lim) { y0 += (clamp(y0, 0, lim) - y0) * (1 - Math.exp(-dt * 12)); v *= .8; } }
      const x0 = by(16 * u, W * .22), x1 = W - x0, a = first(); g.save(); g.beginPath(); g.rect(-OX, a - 26 * u, FULL, H); g.clip();
      l.forEach((r, i) => {
        const y = a + i * step() - y0; if (y < a - 60 * u || y > H + 40 * u) return; const c = r.who ? TINT[r.who] : r.me ? MINT : MAGNESIUM, id = 'row' + i, k = pressed === id ? .97 : 1; if (r.tree && y > a - 24 * u) hit(W / 2, y, x1 - x0, 46 * u, () => { sound.tap(); go(Look(r)); }, id, { soft: true });
        at(W / 2, y, k, 0, () => {
          const w = x1 - x0; shape(css(r.me ? mix(INK, c, .3) : mix(INK, FG, .07), .94), box(-w / 2, -22 * u, w, 44 * u, 14 * u), css(c, r.me ? .9 : r.who ? .6 : .16), r.me ? 2 : 1.2); g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `700 ${(i < 3 ? 16 : 13) * u}px ${MONO}`; g.fillStyle = css(i < 3 ? GOLD : MUTED); g.fillText(i + 1, -w / 2 + 24 * u, 1);
          g.textAlign = 'right'; g.font = `700 ${15 * u}px ${MONO}`; g.fillStyle = css(FG); const pts = spell(r.pts), pw = g.measureText(pts).width; g.fillText(pts, w / 2 - 14 * u, 1); g.textAlign = 'left'; let fs = 15 * u; g.font = `600 ${fs}px ${DISPLAY}`; fs *= min(1, (w - pw - 84 * u) / g.measureText(r.name).width); g.font = `600 ${fs}px ${DISPLAY}`; g.fillStyle = css(r.who || r.me ? mix(c, FG, .35) : FG); g.fillText(r.name, -w / 2 + 48 * u, 1);
        });
      });
      g.restore(); if (!l.length) words(line === 'no' ? SAY.off : SAY.none, W / 2, H * .45, 16 * u, FG, W - 40 * u); title(SAY.all, top + by(32, 28) * u, by(26, 24) * u); if (l.some(r => r.tree)) words(SAY.tree, W / 2, top + by(62, 52) * u, 12.5 * u, mix(MINT, FG, .3), W - 90 * u, 500);
      roundButton('back', L + 32 * u, top + 32 * u, 22 * u, 'back', () => go(Home()), { glass: true }); soundButton();
    },
  };
};
/* somebody's tree, to look at */
const Look = r => {
  let orn = null, off = false; const self = {
    name: 'look', title: r.name, get orn() { return orn || []; },
    enter() {
      spin = whirl = 0; foot(); if (r.me) { orn = save.orn; ride = 'open'; peek = { list: orn, lit: save.lit, plays: save.plays, girl: mine() }; litStamp++; sound.open(); return; }          // her own: what hangs on this phone, which is never behind
      peek = { list: [], lit: {}, plays: {} }; litStamp++; ask('arilice_look', { mate: r.n }).then(a => { if (scene !== self) return; const d = rowOf(a && a.her); orn = unpack(d); ride = 'open'; peek = { list: orn, lit: d.lit, plays: d.plays, girl: a && a.her && a.her.girl }; litStamp++; sound.open(); }, () => { off = true; });
    },
    leave() { peek = null; litStamp++; freeTree(); whirl = 0; foot(); }, over: underFinger, down(p, id) { const o = forest()[this.over(p)]; if (o) ring(o); grabTree(p, id); }, move: (p, f, id) => pullTree(p, id), up: (p, id) => freeTree(id),
    draw(dt) { homeScene({ ride: !!orn }); overhead(); title(r.name, top + by(21, 27) * u, by(23, 24) * u, 1, by(W / 2, W * .24)); words(spell(r.pts), by(W / 2, W * .24), top + by(45, 54) * u, by(13.5, 15) * u, mix(MINT, FG, .4), W * .6, 700); if (off) words(SAY.off, W / 2, bottom - 40 * u, 14 * u, FG, W - 40 * u); else if (!orn) for (let i = 0; i < 3; i++) shape(css(MINT, .35 + .65 * abs(sin(T * 3 + i * .7))), oval(W / 2 + (i - 1) * 22 * u, bottom - 40 * u, 5 * u)); drawBits(dt); ends(); roundButton('back', L + 32 * u, top + 32 * u, 22 * u, 'back', () => go(Board()), { glass: true }); soundButton(); },
  };
  return self;
};
let whisper = { text: '', t: -9 }; const tell = text => { whisper = { text, t: T }; };
const Home = () => {
  let held = '', hand2 = 0, moved = 0, last = null, first = null; let turnedAt = ''; const where = () => spin + ',' + perch, lift = () => { lifted = held; last = last || first; turnedAt = where(); sound.tick(); }, drop = () => { held = lifted = ''; last = first = null; carry = lift2 = 0; }, own = n => save.orn.find(o => o.n === n), hangAt = (o, p) => { Object.assign(o, place(roams(o), p.x, p.y), { t: max(Date.now(), (o.t || 0) + 1) }); store(); };
  return {
    name: 'home', enter() { if (!ride) foot(); },
    over: underFinger,
    down(p, id) { const o = forest()[this.over(p)]; if (o) ring(o); if (o && own(o.n) && !held && !wheel) { halt(); moved = 0; held = o.n; hand2 = id; first = { ...p, t: T }; } else grabTree(p, id); },
    /* on a full tree there is a decoration under every finger. A quick slide sideways turns the tree all the same; on a tree taller than the glass a quick one up or down climbs. One that she rests her finger on comes off its branch and goes with her; on a small tree a pull up or down takes it off as well */
    move(p, f, id) {
      const o = held && id === hand2 && own(held); if (!o) { pullTree(p, id); return; }
      if (!lifted) { const x = abs(p.x - first.x), y = abs(p.y - first.y); if (hypot(x, y) < 7 * u) return; if (x > 1.5 * y || climbs()) { held = ''; grabTree(first, id); pullTree(p, id); return; } lift(); }
      hangAt(o, p); last = p; moved++;
    },
    up(p, id) { freeTree(id); if (!held || id !== hand2) return; const o = own(held); if (o && moved) { sound.hang(); hung(); sync(true); } drop(); }, leave() { drop(); freeTree(); },
    get held() { return held && own(held) ? save.orn.indexOf(own(held)) : -1; },
    draw() {
      if (held && !lifted && first && T - first.t > .3 && own(held)) lift(); const mineNow = held && last && own(held); const taken = mineNow && first && hypot(last.x - first.x, last.y - first.y) > 14 * u; carry = taken ? edge(last.x, last.y) : 0; lift2 = taken && lifted ? ferry(last.y, roams(mineNow)) : 0; homeScene({ hint: !held && !trip.length, ride: !held }); if (mineNow && where() !== turnedAt && (lift2 || !adrift())) { turnedAt = where(); hangAt(mineNow, last); moved++; } overhead(); title('Arilice', top + by(33, 27) * u, by(40, 36) * u, 1, by(W / 2, W * .345)); girls(); if (line !== 'off') { const k = clamp((top + 160 * u - tree.water) / (50 * u)); if (k) for (const [, , , , x] of seenScores()) shape(css(INK, .62 * k), box(by(x ? W - 104 * u : 6 * u, x ? W - 170 * u : W * .64 - 8 * u), top + by(60, 10) * u, 98 * u, 58 * u, 12 * u)); board(top + by(70, 20) * u); }
      const a = spots.alice(), b = spots.ariel(), visitTo = w => () => { sound.tap(); if (mayPlay(w)) visit(Songs(w)); else { tell(SAY.plays(NAMES[w])); forest().forEach(o => { if (o.w === w) rung[o.id] = T; }); sound.chime(w === 'alice' ? 67 : 72, 3); } };
      hit(a[0], a[1], 110 * u, 150 * u, visitTo('alice'), 'alice'); hit(b[0], b[1], 110 * u, 170 * u, visitTo('ariel'), 'ariel');
      ends(); pill('alice', a[0] + 6 * u, tree.shore + 27 * u, 'ALICE', mayPlay('alice') ? TANGERINE : mix(TANGERINE, INK, .45), visitTo('alice'), mayPlay('alice') ? 1 : 0);
      pill('ariel', b[0] - 6 * u, min(b[1] + by(96, 74) * u, bottom - by(30, 26) * u), 'ARIEL', mayPlay('ariel') ? MAUVE : mix(MAUVE, INK, .45), visitTo('ariel'), mayPlay('ariel') ? 1 : 0);
      const dx = by(62, 58) * u, dy = bottom - by(78, 74) * u; hit(dx, dy, 110 * u, 120 * u, () => { sound.tap(); visit(Songs('duo')); }, 'duo');
      at(dx, dy, pressed === 'duo' ? .93 : 1, 0, () => twoFaces(0, 0, 40 * u));
      pill('duo', dx, dy + 44 * u, DUO, MINT, () => visit(Songs('duo')), 0);
      if (line !== 'off' && (!mine() || !started())) roundButton('whose', R - 32 * u, bottom - 32 * u, 18 * u, () => { shape(css(MINT), oval(0, -4, 5)); shape(css(MINT), c => { c.moveTo(-9, 10); c.quadraticCurveTo(-8, 2, 0, 2); c.quadraticCurveTo(8, 2, 9, 10); c.closePath(); }); }, () => go(Who()), { glass: true });
      g.font = `600 ${10.5 * u}px ${DISPLAY}`; g.textAlign = 'center'; const told = clamp((2.6 - (T - savedAt)) * 2), said = clamp((3.4 - (T - whisper.t)) * 2); g.fillStyle = css(MUTED, 1 - max(told, said)); g.fillText('Le Bonhomme Pharma', W * by(.52, .4), bottom - 12 * u);
      if (said) { g.font = `600 ${14 * u}px ${DISPLAY}`; g.textAlign = 'center'; const w = g.measureText(whisper.text).width + 28 * u; shape(css(INK, .86 * said), box(W / 2 - w / 2, tree.shore - 17 * u, w, 34 * u, 17 * u), css(MINT, said), 1.5); g.textBaseline = 'middle'; g.fillStyle = css(FG, said); g.fillText(whisper.text, W / 2, tree.shore + 1); }
      if (told && !said) { g.font = `700 ${10.5 * u}px ${MONO}`; g.textAlign = 'center'; g.fillStyle = css(MINT, told); g.fillText(SAVED, W * .52, bottom - 12 * u); const tx = W * .52 - g.measureText(SAVED).width / 2 - 9 * u, ty = bottom - 15.5 * u; g.lineCap = g.lineJoin = 'round'; shape(null, q => { q.moveTo(tx - 4 * u, ty); q.lineTo(tx - 1 * u, ty + 3.4 * u); q.lineTo(tx + 4.6 * u, ty - 4 * u); }, css(MINT, told), 2 * u); }
      soundButton();
    },
  };
};
function twoFaces(x, y, r) {
  shine(MINT, x, y, r * 1.7, .3);
  pane('both', x, y, r, () => { for (const s of [-1, 1]) {
    g.save(); g.beginPath(); g.rect(s < 0 ? -r : 0, -r, r, r * 2); g.clip(); shape(css(s < 0 ? mix(TANGERINE, INK, .5) : mix(MAUVE, INK, .45)), box(-r, -r, r * 2, r * 2));
    at(s * r * .5, r * .92, r / 62, 0, () => (s < 0 ? drawAlice : drawAriel)({ t: T, look: -s * .8, style: save.style[s < 0 ? 'alice' : 'ariel'], swim: 0 })); g.restore();
  } });
  shape(null, oval(x, y, r), css(MINT), 3 * u);
}

/* a song for two: upright, one girl at each end of the phone; on its side, one on each half. In between, the two halves slide */
const half = k => k ? { x: by(0, W / 2), y: by(H / 2, 0), w: by(W, W / 2), h: by(H / 2, H) } : { x: 0, y: 0, w: by(W, W / 2), h: by(H / 2, H) };
function worlds2(s1, s2, lvl) {
  for (const k of [0, 1]) wide(() => { const b = half(k), w = W; g.save(); g.translate(b.x, 0); g.beginPath(); g.rect(0, b.y, b.w, b.h); g.clip(); W = b.w; if (k) { sea(b.y, b.y + b.h, s2); seaMore(b.y, b.y + b.h, s2, lvl); } else { wonder(b.y, b.y + b.h, s1); wonderMore(b.y, b.y + b.h, s1, lvl); } W = w; g.restore(); });
}
const PAGES = Math.ceil(SONGS.length / 4), STEEP = SONGS.findIndex(s => s.hard) >> 2; let leaf = { alice: 0, ariel: 0, duo: 0 };
/* a little fire, standing on (x, y) */
function flame(x, y, k, i = 0, a = 1) {
  const w = sin(T * 9 + i * 2) * 1.6 + sin(T * 5.3 + i) * 1.2, h = 1 + .07 * sin(T * 11 + i * 3), one = (s2, c) => shape(css(c, a), q => { q.moveTo(0, 0); q.bezierCurveTo(-11 * s2, 0, -12 * s2, -11 * s2 * h, -5 * s2, -17 * s2 * h); q.bezierCurveTo(-4 * s2, -13 * s2 * h, -2 * s2, -13 * s2 * h, -1 * s2 + w * s2 * .4, -26 * s2 * h); q.bezierCurveTo(8 * s2, -20 * s2 * h, 13 * s2, -5 * s2 * h, 0, 0); });
  shine(TANGERINE, x, y - 11 * k, 24 * k, .35 * a); at(x, y, k, 0, () => { one(1, FIRE); one(.7, TANGERINE); one(.4, GOLD); });
}
const crossed = who => who !== 'duo' && !!save.over;          // in the other girl's world
const Songs = who => { let slide = 0, from = null; const turnTo = d => { const q = clamp(leaf[who] + d, 0, PAGES - 1); if (q !== leaf[who]) { slide = q > leaf[who] ? 1 : -1; leaf[who] = q; sound.tap(); } }; return {
  name: 'songs', who, turnTo, get page() { return leaf[who]; }, get calls() { return !save.taught.hard; },   // until she has been to the hard songs once, their button calls her
  down(p) { from = p; }, up(p) { if (from && abs(p.x - from.x) > 40 * u) turnTo(p.x < from.x ? 1 : -1); from = null; },
  draw(dt) {
    slide *= Math.exp(-dt * 11); const over = crossed(who), duo = who === 'duo', c = duo ? MINT : who === 'alice' ? TANGERINE : MAUVE;
    const lvl = levelOf(who); if (duo) worlds2(T * 40, T * 40, lvl); else { const land = (who === 'alice') !== over; wide(() => { if (land) { wonder(0, H, T * 46); wonderMore(0, H, T * 46, lvl); } else { sea(0, H, T * 46); seaMore(0, H, T * 46, lvl); } }); }
    // upright: she stands above her four songs; on its side: beside them
    const gap = 11 * u, h = by(min(132 * u, (bottom - top) * .215), (bottom - top - 104 * u - gap) / 2), y0 = by(bottom - 14 * u - 2 * h - gap, top + 60 * u), x0 = by(16 * u, W * .4), w = (W - x0 - 16 * u - gap) / 2, mid = x0 + w + gap / 2, cx = by(W * .44, W * .2), cy = by(lerp(top + 40 * u, y0, .52), top + (bottom - top) * .56), k = by(min(1.28 * u, (y0 - top - 40 * u) / 196), 1.2 * u);
    if (duo) { [[by(W * .3, W * .12), 'alice', drawAlice], [by(W * .7, W * .28), 'ariel', drawAriel]].forEach(([x, n, f]) => { shine(n === 'alice' ? TANGERINE : MAUVE, x, cy, 120 * u, .4); at(x, cy + sin(T * 1.6 + x) * 5, k * .92, 0, () => f({ t: T, style: save.style[n], look: n === 'alice' ? .8 : -.8, mood: 'joy' })); }); }
    else {
      shine(c, cx, cy, 160 * u, .42); at(cx, cy + sin(T * 1.6) * 5, k, 0, () => { (who === 'alice' ? drawAlice : drawAriel)({ t: T, fall: who === 'alice' ? .55 + .2 * sin(T * 1.6) : 0, style: save.style[who] }); if (over) crossing(who); });
      const st = save.style[who], hats = 1 + (min(4, SONGS.filter(s => save.done[who + ':' + s.id]).length)), bx = by(W - 40 * u, cx + 104 * u), step = by(min(66 * u, (y0 - top - 70 * u) / 3), 70 * u), b0 = by(top + 92 * u, top + 104 * u);
      const dress = (key, n) => () => { st[key] = (st[key] + 1) % n; store(true); burst(cx, cy - 50 * k, c, 10); };
      if (hats > 1) roundButton('hat', bx, b0, 26 * u, () => at(-2, 48, .52, 0, () => hat('santa', 0)), dress('hat', hats), { colour: c });
      roundButton('hair', bx, b0 + step, 26 * u, () => { shape(css(FG, .3), oval(0, 3, 8.5, 9)); shape(css(HAIRS[who][st.hair]), c2 => { c2.moveTo(-9, 11); c2.bezierCurveTo(-15, -14, 15, -14, 9, 11); c2.quadraticCurveTo(12, -3, 0, -3); c2.quadraticCurveTo(-12, -3, -9, 11); }, css(FG, .7), 1.4); }, dress('hair', 4), { colour: c });
      roundButton('skin', bx, b0 + step * 2, 26 * u, () => { shape(css(SKINS[st.skin]), oval(0, 0, 11), css(FG, .7), 1.4); shape(null, c2 => { c2.arc(0, 1, 5, .4, PI - .4); }, css(INK), 1.8); [-3.6, 3.6].forEach(x => shape(css(INK), oval(x, -2.6, 1.3))); }, dress('skin', 4), { colour: c });
    }
    SONGS.forEach((s, i) => {
      if (i >> 2 !== leaf[who]) return; const j4 = i % 4, x = x0 + (j4 % 2) * (w + gap) + slide * W, y = y0 + (j4 >> 1) * (h + gap), id = 's' + i, key = who + ':' + s.id, lit = save.lit[key] || ''; if (abs(slide) < .3) hit(x + w / 2, y + h / 2, w, h, () => { sound.tap(); if (save.tilt) tilt.ask(); go(duo && line !== 'off' ? Invite(i) : Play(who, i, null, over)); }, id);
      at(x + w / 2, y + h / 2, pressed === id ? .95 : 1, 0, () => {
        shape(css(s.hard ? mix(INK, FIRE, .2) : mix(INK, c, .1), .92), box(-w / 2, -h / 2, w, h, 18 * u), css(over ? TINT[other(who)] : s.hard ? TANGERINE : c, over ? .9 : s.hard ? .85 : .5), over ? 2.4 : 1.5); if (s.hard) flame(-w / 2 + 30 * u, -h / 2 + 40 * u, 1.5 * u, i, .5);
        const own = save.orn.find(o => o.of === key + (over ? '!' : '') && o.id !== STAR); ornament(own ? own.id : s.icon, -w / 2 + 30 * u, -h / 2 + 30 * u, (own ? .7 : .8) * u, sin(T * 1.4 + i) * .1, own ? own.g : 1, own && own.s);
        at(w / 2 - 25 * u, -h / 2 + 27 * u, .7 * u, 0, () => { shape(css(c), oval(0, 0, 20)); at(1, 0, .8, 0, () => shape(css(INK), ICONS.play, css(INK), 3)); });
        const best = save.best[key + (over ? '!' : '')]; if (best) { g.font = `700 ${11 * u}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(mix(c, FG, .45)); g.fillText(spell(best), 4 * u, -h / 2 + 27 * u); }
        // its name, as large as it fits
        const name = s.name[FR ? 1 : 0]; let size = 14.5 * u; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${size}px ${DISPLAY}`; size *= min(1, (w - 18 * u) / g.measureText(name).width); g.font = `600 ${size}px ${DISPLAY}`; g.fillStyle = css(FG); g.fillText(name, 0, -h / 2 + 60 * u);
        // the tune itself, drawn: left to right is time, up is pitch; caught notes are in colour
        const v = s.melody, gx = w - 26 * u, gh = h * .28, yb = h / 2 - 13 * u; g.lineWidth = 1.2; g.strokeStyle = css(FG, .14); g.beginPath(); v.forEach((n, j) => { const px = -gx / 2 + (n.t - LEAD) / (s.end - LEAD) * gx, py = yb - n.p * gh; j ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke();
        v.forEach((n, j) => { const px = -gx / 2 + (n.t - LEAD) / (s.end - LEAD) * gx, py = yb - n.p * gh, on = lit[j] === '1'; shape(on ? css(mix(NOTE_COLOURS[n.deg], FG, .2)) : css(FG, .34), oval(px, py, (on ? 2.3 : 1.3) * u)); });
      });
    });
    if (!duo && tilt.can) roundButton('tilt', by(40 * u, W * .2 - 104 * u), by(top + 92 * u, top + 104 * u), 26 * u, () => at(0, 0, 1, sin(T * 2.4) * .34, () => { shape(null, box(-6.5, -11, 13, 22, 3), css(FG), 2.2); shape(css(FG), oval(0, 7.5, 1.3)); for (const d of [-1, 1]) shape(null, c2 => { c2.moveTo(d * 11, -4); c2.lineTo(d * 15, 0); c2.lineTo(d * 11, 4); }, css(c), 2.2); }),
      () => { if (save.tilt) { save.tilt = false; tilt.off(); store(true); } else tilt.ask().then(yes => { if (yes) { save.tilt = true; store(true); sound.full(); } }); }, { colour: save.tilt ? c : MUTED, solid: false });
    { const a = !duo && tilt.can ? 1 : 0; micButton(by(40 * u, duo ? 34 * u : W * .2 - 104 * u), by(top + 92 * u + a * min(66 * u, (y0 - top - 70 * u) / 3), top + (duo ? 92 : 104) * u + a * 70 * u), 26 * u); }
    // which page, and the way to the next
    const py = by(y0 - 20 * u, bottom - 23 * u); for (let q = 0; q < PAGES; q++) shape(css(q === leaf[who] ? c : FG, q === leaf[who] ? 1 : .3), oval(mid + (q - (PAGES - 1) / 2) * 16 * u, py, (q === leaf[who] ? 4.6 : 3.2) * u));
    for (const d of [-1, 1]) if (leaf[who] + d >= 0 && leaf[who] + d < PAGES) roundButton(d < 0 ? 'less' : 'more', mid + d * 74 * u, py, 17 * u, () => { g.lineCap = g.lineJoin = 'round'; shape(null, c2 => { c2.moveTo(-d * 4, -8); c2.lineTo(d * 5, 0); c2.lineTo(-d * 4, 8); }, css(FG), 3.4); }, () => turnTo(d), { colour: c });
    {                                                         // the hard songs: one tap there, one tap back
      const steep = leaf[who] >= STEEP, call = this.calls && !steep, hw = 78 * u, x = by(W - 14 * u - hw / 2, R - 14 * u - hw / 2), hue = steep ? c : FIRE, bob = call ? abs(sin(T * 3.2)) : 0; hit(x, min(py, H - 22), hw, 40 * u, () => { save.taught.hard = 1; store(true); turnTo((steep ? 0 : STEEP) - leaf[who]); }, 'hard', { glass: true });
      if (call) shine(TANGERINE, x, py, (56 + 14 * bob) * u, .55 + .3 * bob); at(x, py - 3 * bob * u, (pressed === 'hard' ? .93 : 1) + .05 * bob, 0, () => { shape(css(steep ? INK : mix(INK, FIRE, .38), .92), box(-hw / 2, -17 * u, hw, 34 * u, 17 * u), css(steep ? hue : TANGERINE), 1.8); let fs = 11.5 * u; const label = steep ? SAY.easy : SAY.hard; g.font = `700 ${fs}px ${MONO}`; fs *= min(1, (hw - (steep ? 18 : 40) * u) / g.measureText(label).width); g.font = `700 ${fs}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(steep ? mix(c, FG, .3) : FG); g.fillText(label, steep ? 0 : 9 * u, .5); if (!steep) flame(-hw / 2 + 19 * u, 9 * u, .74 * u, 0); });
    }
    g.font = `700 ${13 * u}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(mix(c, FG, .35)); g.fillText(LEVEL + (save.plays[who] + 1), by(W / 2, W * .2), top + 26 * u);
    if (!duo) {                                               // her own world, or the other girl's: far harder, and the best presents come from there
      const tw = 96 * u, ty = top + by(56, 30) * u; [[false, who], [true, other(who)]].forEach(([o2, w2], i) => { const x = mid + (i ? 1 : -1) * tw / 2, on = over === o2, id = o2 ? 'theirs' : 'ours', label = w2 === 'alice' ? SAY.land : SAY.sea; hit(x, ty, tw, 40 * u, () => { save.over = o2; store(true); sound.tap(); burst(x, ty, TINT[w2], 8); }, id); shape(css(on ? TINT[w2] : INK, on ? 1 : .6), box(x - tw / 2 + 2, ty - 14 * u, tw - 4, 28 * u, 14 * u), css(TINT[w2]), 1.5); let fs = 10 * u; g.font = `700 ${fs}px ${MONO}`; fs *= min(1, (tw - 16 * u) / g.measureText(label).width); g.font = `700 ${fs}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(on ? INK : TINT[w2]); g.fillText(label, x, ty + .5); });
      if (over) for (let i = 0; i < 3; i++) shape(css(GOLD), star(mid + by((i - 1) * 15 * u, tw + (16 + i * 15) * u), ty + by(27, 0) * u, 6 * u, 2.6 * u, 5, sin(T * 3 + i) * .2));
    }
    roundButton('back', 32 * u, top + 32 * u, 22 * u, 'back', () => visit(Home())); soundButton();
  },
}; };
/* Singing along pays: each voice by itself, and both together something on top. a and b are how well each of the two follows the tune, 0 to 1. Nobody sings: exactly 1.
   On one shared phone there is one microphone, which can't tell one voice from two, so it counts as one. */
const chorus = (a, b) => (1 + .5 * a) * (1 + .5 * b) * (1 + .5 * a * b);
/* the button for it, with a ring that fills the better she sings */
function micButton(x, y, r, o = {}) {
  if (!sound.mic.can) return; const m = sound.mic, k = clamp(o.level === undefined ? m.level : o.level); if (m.want && k > .05) shine(GOLD, x, y, r * (1.6 + 1.6 * k), .8 * k);
  roundButton('mic', x, y, r, () => { g.lineCap = g.lineJoin = 'round'; const c = m.want ? (k > .05 ? GOLD : MINT) : MUTED; shape(css(c), box(-4.2, -11.5, 8.4, 14, 4.2)); shape(null, c2 => { c2.arc(0, -1.5, 8, 0, PI); c2.moveTo(0, 6.5); c2.lineTo(0, 11); c2.moveTo(-4.5, 11); c2.lineTo(4.5, 11); if (!m.want) { c2.moveTo(-10, -10); c2.lineTo(10, 10); } }, css(c), 2.4); }, () => { if (m.want) m.off(); else { const playing = scene.name === 'play' && !scene.link && !scene.run.paused && scene; if (playing) playing.pause(); m.ask().then(yes => { if (yes) sound.full(); if (playing && scene === playing && scene.run.paused) scene.resume(); }); } }, { ...o, colour: m.want ? MINT : MUTED });
  if (k > .02 && m.want) shape(null, c => c.arc(x, y, r + 2 * u, -PI / 2, -PI / 2 + TAU * k), css(GOLD), 3.2 * u);
}
const levelOf = who => 2 * Math.log2(1 + (save.plays[who] || 0));       // how rich the scenery is: every song finished adds to it, a little less each time

/* ---------- playing ---------- */
const Play = (who, songIndex, saved, over = false, link = null) => {
  /* `duo`: a song for two. `split`: both on this one screen. With a `link` each girl has her own phone, and this one shows hers alone */
  const song = SONGS[songIndex], duo = who === 'duo', split = duo && !link, land = link ? link.girl === 'alice' : duo || (who === 'alice') !== !!over, songKey = who + ':' + song.id + (over ? '!' : ''), lvl = levelOf(who), rival = mine() ? other(mine()) : '';
  const lane = (girl, notes, dir) => ({ girl, notes, dir, res: notes.map(() => 0), when: [], pay: [], sure: [], live: 0, was: .5, i: 0, x: .5, to: .5, lean: 0, power: -9, joy: 0, oops: 0, bump: 0, moved: 0 });
  const lanes = link ? [lane(link.girl, link.girl === 'alice' ? song.melody : song.harmony, link.girl === 'alice' ? 1 : -1)] : duo ? [lane('alice', song.melody, 1), lane('ariel', song.harmony, -1)] : [lane(who, song.melody, who === 'alice' ? 1 : -1)];
  /* harder and harder, and never lost. `base` climbs with every song this player has finished and with the carol itself, always a
     little more and never up to a wall. During the song `heat` rises with the song and with each catch in a row, and sinks when notes
     get away, so there is always a next step up and never a wall. Heat makes the carol run faster, the catch narrower, the leaps wider,
     the notes sway and the grumpy ones crowd in. */
  const plays = save.plays[who] || 0, base = link ? link.base : baseOf(plays, songIndex, over), pays = over ? 3 * (1 + base) / (1 + baseOf(plays, songIndex, false)) : 1;   // the other world: triple, times how much harder it is
 
  const run = { t: 0, beat: -1, hold: 0, paused: false, ended: 0, stamp: 0, heat: base, streak: 0, miss: 0, score: 0, last: 0, mighty: -9, used: 0, burst: -9, twin: 0 };
  /* The same moment, for two: closer to each other than to any other note, which is half the shortest gap in this song. */
  const near = song.melody.slice(1).reduce((a, n, i) => min(a, n.t - song.melody[i].t), 9) / 2; let cheers = [];
  /* What she misses eases it. An old song never eases by more than half; a hard one asks for just the share she catches: the better she plays it the harder it gets, and nobody is left standing in a storm. */
  const goal = () => { const both = link && link.here, n = both ? (run.streak + link.streak) / 2 : run.streak, m = both ? (run.miss + link.miss) / 2 : run.miss; return (base + .55 * clamp((run.t - LEAD) / (song.end - LEAD)) + .35 * (1 - Math.exp(-n / 24))) * (1 - (song.hard ? 1 : .55) * m); };   // two phones, one song: what either of them does moves it for both
  const hers = () => link && link.here ? link.hum : 0, choir = () => chorus(me.hum, hers());
  const pace = () => (1 + (song.rush || 0) * clamp((run.t - LEAD) / (song.end - LEAD))) * (1 + .3 * run.heat) * (1 + .15 * (link && link.here ? (me.hum + hers()) / 2 : me.hum));   // times the carol's own tempo; a voice right on the tune carries it along faster, and two phones go by both voices, so that they stay together
  const sway = () => song.hard ? min(run.heat, baseOf(0, songIndex, false) + .9) : run.heat;   // in a hard song the notes and the grumpy ones never rock more than for somebody who plays it for the first time: with practice it gets faster and finer, and stays a tune that can be caught note for note
  const spot = n => clamp(.5 + (n.p - .5) * (1 - .24 * Math.exp(-1.4 * run.heat)) + sin(run.t * 1.1 + n.t * .9) * .07 * sway() * sway() / (1 + sway()), -.04, 1.04);
  const bumps = []; if (!duo) {
    const gap = (3 + 3 / (base + .001)) / (over ? 2 : 1), v = lanes[0].notes; let next = LEAD + 8;
    v.forEach((n, i) => { const q = v[i + 1]; if (!q || n.d < 1 || n.t < next) return; next = n.t + gap; bumps.push(n.d >= 1.5 ? { t: n.t + n.d * .5, p: (n.p + q.p) / 2 } : { t: q.t, p: q.p + (q.p > .5 ? -.32 : .32) }); });   // in the way on a long note, beside the path on a short one
  }
  const drift = b => b.p + sin(run.t * .8 + b.t * 2) * .05 * sway();
  const current = () => over ? .16 * (1 - Math.exp(-run.heat / 2)) * sin(run.t * .37) + .06 * sin(run.t * .91) : 0;   // the other world pulls sideways: she has to lean against it
  /* the power: it fills with every catch, more for a fast one and more in a long run of them, so only playing well fills it. A full charge is
     what a whole page of songs brings (four, of average length), caught without a single miss, at the level she is at now. */
  const gain = streak => pace() * (1 - Math.exp(-streak / 24)), notes = SONGS.reduce((a, q) => q.hard ? a : a + q.melody.length, 0) / FIRST * lanes.length;
  const need = (() => { let e = 0; for (let i = 1; i <= notes; i++) e += (1 + .3 * (base + .55 * i / notes + .35 * (1 - Math.exp(-i / 24)))) * (1 - Math.exp(-i / 24)); return e * 4; })();
  const mighty = () => run.t < run.mighty, ready = () => (save.charge[who] || 0) >= 1;
  const unleash = () => { if (!ready() || mighty() || run.paused || run.ended) return; save.charge[who] = 0; run.mighty = run.t + 16; run.used++; run.burst = T; sound.power(48 + song.chordAt(max(run.t, LEAD))[0] + song.shift + 12); burst(X(lanes[0].x), home(lanes[0]), TINT[who], 40, 2); keep(); };
  if (saved) { run.t = saved.t; run.heat = saved.heat === undefined ? base : saved.heat; run.streak = saved.streak || 0; run.miss = saved.miss || 0; run.score = saved.score || 0; run.mighty = saved.mighty || -9; run.used = saved.used || 0; run.twin = saved.twin || 0; run.beat = floor(saved.t); run.paused = true; lanes.forEach((l, k) => { l.res = saved.res[k].split('').map(Number); l.x = l.to = saved.x[k]; if (saved.power) l.power = saved.power[k]; l.i = l.res.findIndex(r => !r); if (l.i < 0) l.i = l.notes.length; l.bump = bumps.filter(b => b.t < run.t).length; l.moved = 99; }); }
  if (link && !saved) { const p = link.place; run.t = p === null ? -3 : p; run.beat = floor(run.t); }   // a longer way in, so that both are there before the first note
  const margin = () => 58 * u, box2 = l => split ? half(l.girl === 'ariel' ? 1 : 0) : { x: 0, y: 0, w: W, h: H }, slot = l => { const b = box2(l), m = split ? by(margin(), 46 * u) : margin(); return [b.x + m, b.x + b.w - m]; };
  const X = (p, l = lanes[0]) => { const [a, b] = slot(l); return lerp(a, b, p); }, P = (x, l = lanes[0]) => { const [a, b] = slot(l); return clamp((x - a) / (b - a), -.06, 1.06); };
  const alone = l => l.dir > 0 ? top + (bottom - top) * .3 : bottom - (bottom - top) * .27, home = l => split ? by(l.dir > 0 ? top + 92 * u : bottom - 92 * u, l.dir > 0 ? top + (bottom - top) * .4 : alone(l)) : alone(l);
  const run2 = l => (l.dir > 0 ? H - home(l) : home(l)) / 2.7, speed = l => split ? by((H / 2 - 92 * u) / 2.1, run2(l)) : run2(l);       // px per second
  const range = l => mighty() ? W * 2 : (run.t < l.power ? 150 : 41 / (1 + .6 * run.heat)) * u;
  const keep = () => { save.run = run.ended ? null : { who, song: songIndex, t: run.t, res: lanes.map(l => l.res.join('')), x: lanes.map(l => l.x), power: lanes.map(l => l.power), heat: run.heat, streak: run.streak, miss: run.miss, score: run.score, mighty: run.mighty, used: run.used, twin: run.twin, over: !!over, ...(link && { link: link.pack() }) }; store(); };
  const pause = () => { if (run.paused || run.ended) return; run.paused = true; keep(); if (link) link.say(); };
  const resume = () => { run.paused = false; if (link) { link.tell(); if (link.here) return; } run.hold = 1.5; run.t = max(0, run.t - 1.5); run.beat = floor(run.t); };
  function sing(l, n) { (l.girl === 'alice' ? sound.alice : sound.ariel)(n.m, duo && l.girl === 'ariel' ? .8 : 1); if (mighty()) { sound.ariel(n.m + 12, .3); sound.alice(n.m + 7, .22); sound.bass(n.m - 24); } }
  function earn(l, points) { run.last = points; run.score += points; if (mine() === l.girl) save.pts += points; else if (!mine()) save.vpts += points; }
  /* both at the same moment: each is paid double, and a spark jumps from one to the other. It has to be both of them: a girl nobody steers still bumps into notes, and that is nobody's catch.
     `live` is 1 while a hand moves or holds her, and fades within a bar once it is gone */
  function together(i, l, q) {
    const w = l.sure[i] * q.sure[i]; if (!w) return; run.twin += w; earn(l, round((l.pay[i] || 0) * w)); if (q.pay) earn(q, round(q.pay[i] * w)); const n = l.notes[i], a = [X(l.x, l), home(l)], b = q.pay ? [X(q.x, q), home(q)] : [holeX(), holeY()]; cheers.push({ a, b, t: T, c: NOTE_COLOURS[n.deg] }); burst((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, GOLD, 4, 1.3); sound.twin(n.m);
  }
  /* two phones: she hears of the other's catch a moment later, and then it counts for both. The same moment is the same place in the song, give or take what the line itself blurs */
  const met = []; function meet(i) { const l = lanes[0]; if (!link || met[i] || run.ended || l.when[i] === undefined || l.res[i] !== 1 || link.res[i] !== 1 || abs(l.when[i] - l.notes[i].t - link.when[i]) > near + link.blur * pace() / song.spb) return; met[i] = 1; together(i, l, { sure: link.sure, pay: null, x: 0 }); }
  function skip(p) { const l = lanes[0]; run.t = p; for (let i = l.i; i < l.notes.length && l.notes[i].t < p; i++) if (!l.res[i]) l.res[i] = 2; l.i = l.res.findIndex(r => !r); if (l.i < 0) l.i = l.notes.length; }
  function drawCheers() {
    cheers = cheers.filter(c => T - c.t < .7); for (const c of cheers) { const f = (T - c.t) / .7, m = [(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2]; g.lineCap = 'round'; for (const way of [-1, 1]) shape(null, q => { for (let j = 0; j <= 16; j++) { const k = j / 16, v = way * sin(k * PI * 3) * 12 * u * (1 - f); const x = lerp(c.a[0], c.b[0], k) + v, y = lerp(c.a[1], c.b[1], k) + v * .3; j ? q.lineTo(x, y) : q.moveTo(x, y); } }, css(mix(c.c, FG, .5), .8 * (1 - f)), (3.4 - 2.6 * f) * u); g.font = `700 ${(20 + 10 * f) * u}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(GOLD, 1 - f * f); g.fillText('×2', m[0], m[1] - 24 * f * u); }
  }
  /* the phone asks her something (may it hear her, may it feel how it leans) and covers the glass: her song waits. On a phone that lets her play beside the question a touch is enough to go on. Two phones never wait */
  let goOn = false, heard = false; const asks = () => !link && !goOn && (sound.mic.asking || tilt.asking);
  function step(dt) {
    if (asks()) { if (run.t >= LEAD - 1 && run.hold <= 0) run.hold = 1.5; return; }
    if (!split && tilt.on) { const l = lanes[0], x = tilt.steer(l.to, [...fingers.values()].some(f => !f.on), dt); if (x !== null) { if (abs(x - l.to) > .02) l.moved += dt; l.to = x; } }
    if (run.hold > 0) { const b = Math.ceil(run.hold / .5); run.hold -= dt; if (Math.ceil(run.hold / .5) !== b || run.hold <= 0) sound.tick(); return; }
    let rate = 1; if (link) {                                 // both phones at the same place in the song: the one that joined leans gently towards the other, and whoever is a beat behind (she slept, the line was gone) steps in where the song is
      const p = link.place, off = p === null ? 0 : p - run.t; if (off > 1) skip(p); else if (!link.host && off > -1) rate = 1 + clamp(off * song.spb / pace() * 1.6, -.09, .09); if (link.here && !link.host) run.heat += (link.heat - run.heat) * (1 - Math.exp(-dt / .4)); }
    if (!link || link.host || !link.here) run.heat += (goal() - run.heat) * (1 - Math.exp(-dt / 1.5)); run.t += dt * pace() / song.spb * rate; const beat = floor(run.t); let news = false;
    if (beat !== run.beat) {
      run.beat = beat; const b = beat - LEAD - song.pickup, inBar = ((b % song.bar) + song.bar) % song.bar, c = song.chordAt(max(beat, LEAD));
      if (beat < LEAD) sound.tick();
      else if (beat < song.end) { if (inBar === 0) sound.bass(48 + c[0] + song.shift + (c[0] + song.shift < 4 ? 12 : 0)); else sound.chord(c.map(p => 60 + (p + song.shift + 24) % 12)); if (song.bells) sound.bells(inBar % 2 ? .6 : 1); }
    }
    lanes.forEach((l, j) => {
      l.live = l.to !== l.was || [...fingers.values()].some(f => !f.on && f.lane === j) ? 1 : max(0, l.live - dt * pace() / song.spb / song.bar); l.was = l.to;
      const k = 1 - Math.exp(-dt * 17 * (song.hard ? 1 + run.heat : 1)), before = l.x; l.x += (clamp(l.to + current(), -.04, 1.04) - l.x) * k; l.lean = lerp(l.lean, clamp((l.x - before) / max(dt, .001) * .5, -.5, .5), .2); l.joy -= dt; l.oops -= dt;
      const late = .15 / (1 + .5 * run.heat) * pace() / song.spb;                            // a little forgiveness
      for (let i = l.i; i < l.notes.length; i++) {
        const n = l.notes[i]; if (n.t > run.t) break; if (l.res[i]) { if (i === l.i) l.i++; continue; }
        if (abs(X(spot(n), l) - X(l.x, l)) < range(l) && l.oops < .25) {
          l.res[i] = 1; l.when[i] = run.t; news = true; run.streak++; run.miss *= .88; const deep = 1 - Math.exp(-run.streak / 18); sing(l, n); sound.deep(n.m, deep); buzz(run.streak);
          l.pay[i] = round(10 * pace() * (1 + 2 * (1 - Math.exp(-run.streak / 24))) * pays * choir()); earn(l, l.pay[i]); l.sure[i] = l.live; const twin = lanes.find(q => q !== l && q.res[i] === 1 && abs(q.when[i] - run.t) <= near); if (twin) together(i, l, twin); if (link) { link.tell(); meet(i); }
          if (!mighty()) { const had = save.charge[who] || 0; save.charge[who] = min(1, had + gain(run.streak) / need); if (had < 1 && save.charge[who] >= 1) { sound.full(); burst(powerX(), powerY(), GOLD, 24); } } l.joy = .4; burst(X(spot(n), l), home(l), NOTE_COLOURS[n.deg], round(((n.gift ? 20 : 8) + 20 * deep) * (split ? .55 : 1)), 1 + .7 * deep, 1 + .55 * deep); if (i === l.i) l.i++;
          if (n.gift) { l.power = run.t + 8 / (1 + .3 * run.heat); sound.grow(); }
        } else if (run.t > n.t + late) { l.res[i] = 2; news = true; run.streak >>= 1; run.miss += (1 - run.miss) * .12; if (i === l.i) l.i++; }
      }
      if (!duo) { const b = bumps[l.bump]; if (b && run.t >= b.t) { l.bump++; if (run.t >= l.power && !mighty() && abs(X(drift(b)) - X(l.x)) < 40 * u) { l.oops = .7; l.to = clamp(l.to + (l.x < drift(b) ? -.16 : .16)); sound.boing(); burst(X(drift(b)), home(l), FG, 6); } } }
    });
    run.stamp += dt; if (news || run.stamp > 1) { run.stamp = 0; keep(); }
    if (run.t > song.end + 1 && !run.ended) finish();
  }
  function finish() {
    run.ended = 1; litStamp++; const fresh2 = [], add = (key, res, side) => { const old = save.lit[key] || ''; let s = ''; res.forEach((r, i) => { const on = r === 1 || old[i] === '1'; if (side && on && old[i] !== '1') fresh2.push(side + songIndex + '.' + i); s += on ? '1' : '0'; }); save.lit[key] = s; };
    const key = who + ':' + song.id, first = !save.done[songKey], total = lanes.reduce((a, l) => a + l.res.length, 0), caught = lanes.reduce((a, l) => a + l.res.filter(r => r === 1).length, 0) / total, worth = base + (song.hard ? 1.2 : 0), merit = meritOf(caught, worth), mineOf = o => o.of === songKey && o.id !== STAR;
    const grade = () => min(GRADES, gradeFor(save.orn.length + save.gifts.length) + (over ? 1 : 0) + (run.used ? 1 : 0)), shine2 = () => Math.random() < SHINY * merit ? 1 : 0;
    const wrap2 = (id, more = {}) => { const s1 = shine2(); save.gifts.push({ n: fresh36(10), id, who, k: songIndex, g: grade(), of: songKey, w: duo || id === STAR ? 'both' : who, ...(s1 && { s: 1 }), ...more }); };
    const beaten = rival && who !== 'duo' && run.score > bestOf(rival, rival + ':' + song.id + (over ? '!' : '')) && bestOf(rival, rival + ':' + song.id + (over ? '!' : '')) > 0;
    save.done[songKey] = (save.done[songKey] || 0) + 1; save.best[songKey] = max(save.best[songKey] || 0, run.score + (link ? link.score : 0)); save.plays[who]++; save.run = null; save.where = 'home';
    lanes.forEach(l => add(l.girl + ':' + song.id, l.res, l.girl)); if (duo) { const hers = link ? link.res : lanes[1].res; add(key, lanes[0].res.map((r, i) => r === 1 || hers[i] === 1 ? 1 : 2)); }
    const all = caught === 1; let risen = '';
    /* the first time through a song there is a present for it. After that the same decoration comes back richer, in its own place, and playing well fills
       the ring that brings a new one: sooner for a hard song, sooner still for one of the eight hardest, which are worth as much more as a song in the other world, and from the other world the other girl's own kinds */
    const had = save.orn.find(mineOf); if (!first && had && had.g < GRADES) { had.g++; risen = had.n; }
    save.ring[who] = (save.ring[who] || 0) + (first ? 0 : .2 + .25 * caught * caught + .3 * merit + (song.hard ? .2 * caught : 0) + (run.used ? .15 : 0)); const full2 = save.ring[who] >= 1; if (full2) save.ring[who] -= 1;
    if (first || full2) wrap2(first && !over && songIndex < 4 ? presentFor(who, songIndex) : pick(who, over, merit), { hat: duo || !first ? 0 : min(4, SONGS.filter(q => save.done[who + ':' + q.id]).length) });
    if (link) {                                               // two phones: the same luck on both, drawn from the invite, so that both win or neither does, and the two halves match
      const luck = i => { let h = 2166136261; for (const c of link.token + i) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ h >>> 15) >>> 0) / 4294967296; }, all2 = (lanes[0].res.filter(r => r === 1).length + link.res.filter(r => r === 1).length) / total / 2;
      const give = id => save.gifts.push({ n: fresh36(10), id, who, k: songIndex, g: min(GRADES, grade() + 1), of: songKey, w: 'both' }), won = luck('?') < pairChance(max(run.twin, link.twin) / total, meritOf(all2, worth)) ? PAIRS[floor(luck('!') * PAIRS.length)] : 0;
      run.won = won || link.won || 0; if (run.won) give(run.won); else link.ended = id => { if (PAIRS.includes(id) && !run.won) { run.won = id; give(id); store(true); } }; link.say();
    } else if (duo && Math.random() < pairChance(run.twin / lanes[0].notes.length, merit)) { const have = id => [...save.orn, ...save.gifts].filter(o => o.id === id).length, few = min(...PAIRS.map(have)), from = PAIRS.filter(id => have(id) === few); save.gifts.push({ n: fresh36(10), id: from[floor(Math.random() * from.length)], who, k: songIndex, g: min(GRADES, grade() + 1), of: songKey, w: 'both' }); }   // won together, one she has the fewest of
    if (all && ![...save.orn, ...save.gifts].some(o => o.id === STAR && o.of === songKey)) wrap2(STAR);   // every note caught: a gold star as well
    store(true); sync(true); go(Lights(who, songIndex, fresh2, { all, risen, beaten: beaten ? rival : '', link }));
  }
  const powerY = () => split ? by(H / 2 - 52 * u, bottom - 46 * u) : lanes[0].dir > 0 ? bottom - 46 * u : by(top + 152 * u, bottom - 46 * u), powerX = () => split ? by(W - 40 * u, W / 2) : R - 40 * u;
  /* the other girl, far or near: a round window into her world. She shines with each catch, and sleeps while her phone does */
  const holeX = () => L + 42 * u, holeY = () => lanes[0].dir > 0 ? bottom - 50 * u : by(top + 104 * u, bottom - 50 * u);
  function porthole() {
    const x = holeX(), y = holeY(), r = 33 * u, w = link.her, joy = clamp(1 - (T - link.joy) * 2.2), here = link.here ? 1 : .35, c = TINT[w]; if (joy) shine(c, x, y, r * (2 + joy), .7 * joy); pane('her', x, y, r, () => {
      shape(css(mix(c, INK, .55)), box(-r, -r, r * 2, r * 2)); g.globalAlpha = here; at(0, r * .92 - joy * 6 * u, r / 62, joy * sin(T * 30) * .06, () => (w === 'alice' ? drawAlice : drawAriel)({ t: T, look: 0, mood: joy ? 'joy' : '', style: save.style[w], swim: 0 })); }); shape(null, oval(x, y, r), css(link.here ? c : MUTED), (2.4 + 2 * joy) * u);
    if (!link.here) for (let i = 0; i < 3; i++) shape(css(FG, .3 + .7 * abs(sin(T * 2.4 + i * .7))), oval(x + (i - 1) * 11 * u, y, 3 * u));
  }
  function powerButton() {
    const f = clamp(save.charge[who] || 0), x = powerX(), y = powerY(), r = 27 * u, on = ready(), c = TINT[who]; if (mighty()) return;
    if (on) { shine(GOLD, x, y, r * (2.6 + .5 * sin(T * 6)), .7); hit(x, y, r * 2.6, r * 2.6, unleash, 'power', { glass: !split }); }
    at(x, y, on ? 1 + .07 * sin(T * 6) : .86, 0, () => { shape(css(INK, .72), oval(0, 0, r), css(FG, .2), 3 * u); g.lineCap = 'round'; if (f > .005) shape(null, c2 => c2.arc(0, 0, r, -PI / 2, -PI / 2 + TAU * f), css(on ? GOLD : c), 4.4 * u); g.globalAlpha = on ? 1 : .25 + .4 * f; shape(css(on ? GOLD : FG), poly([[4, -17], [-10, 3], [-1, 3], [-5, 17], [10, -4], [1, -4]].map(p => [p[0] * u, p[1] * u]))); g.globalAlpha = 1; });
  }
  function drawLane(l) {
    const y = home(l), v = speed(l) * song.spb, zone = box2(l), end = split ? by(H / 2, l.dir > 0 ? H + 40 : -40) : l.dir > 0 ? H + 40 : -40, Y = t => y + l.dir * (t - run.t) * v, powered = run.t < l.power;
    // the path the tune takes
    const from = max(0, l.i - 1), seen = []; for (let i = from; i < l.notes.length; i++) { const n = l.notes[i], yy = Y(n.t); seen.push([X(spot(n), l), yy, n, i]); if (l.dir > 0 ? yy > end + 60 : yy < end - 60) break; }
    g.save(); if (split) { g.beginPath(); g.rect(zone.x ? zone.x : -OX, zone.y, zone.w + OX, zone.h); g.clip(); }
    g.setLineDash([2, 9 * u]); g.lineCap = 'round'; shape(null, c => seen.forEach((p, i) => { if (!i) c.moveTo(p[0], p[1]); else { const q = seen[i - 1], m = (q[1] + p[1]) / 2; c.bezierCurveTo(q[0], m, p[0], m, p[0], p[1]); } }), css(l.girl === 'alice' ? mix(TANGERINE, FG, .4) : mix(MAUVE, FG, .4), .5), 3 * u); g.setLineDash([]);
    if (!duo) bumps.forEach((b, i) => { if (i < l.bump - 1) return; const yy = Y(b.t); if (yy > -50 && yy < H + 50) grumpy(land === (l.girl === 'alice') || duo ? l.girl : other(l.girl), X(drift(b)), yy, u * (powered ? .8 : 1)); });
    seen.slice().reverse().forEach(([x, yy, n, i]) => {
      const r = l.res[i]; if (r === 1) return; const gone = r === 2 ? clamp(1 - abs(yy - y) / (90 * u)) * .5 : 1, near = clamp(1 - abs(yy - y) / (170 * u)), px = (powered || mighty()) && !r ? lerp(x, X(l.x, l), mighty() ? ease(clamp(1.25 - abs(yy - y) / (260 * u))) : near * .7) : x, big = (n.d >= 2 ? 1.02 : n.d < 1 ? .74 : .88) * u, c = NOTE_COLOURS[n.deg];
      shine(c, px, yy, (n.gift ? 58 : 36) * u, .75 * gone); if (n.gift) at(px, yy, 1, T * .8, () => shape(css(FG, .22 * gone), star(0, 0, 40 * u, 17 * u, 8)));
      thing(n.gift ? (l.girl === 'alice' ? 'cake' : 'conch') : (duo ? l.girl === 'alice' : land) ? 'clementine' : 'pearl', px, yy, n.gift ? 1.12 * u : big, gone);
    });
    // the girl
    const x = X(l.x, l), glad = l.joy > 0, k = u * (split ? .56 : .66) * (powered ? 1 + .42 * ease(clamp((l.power - run.t) * 1.5)) * (l.girl === 'alice' ? 1 : .35) : 1), spin = l.oops > 0 ? sin(l.oops * 26) * .3 : 0;
    shine(l.girl === 'alice' ? TANGERINE : MAUVE, x, y, (powered ? 150 : 92) * u, powered ? .6 : .38);
    for (let q = 0, n = min(12, run.streak / 2 | 0); q < n; q++) { const f = (T * .8 + q * .381) % 1; shape(css(NOTE_COLOURS[q % 7], (1 - f) * .85), star(x + sin(q * 2.4 + f * 3) * 34 * u, y - l.dir * (26 + 96 * f) * u, (6.5 - 4 * f) * u, (2.6 - 1.6 * f) * u, 4, T + q)); }   // a tail of stars that grows with every catch in a row
    if (powered && l.girl === 'ariel') for (let q = 0; q < 3; q++) { const f = (T * .9 + q / 3) % 1; shape(null, oval(x, y, (30 + 120 * f) * u), css(mix(MAUVE, FG, .4), (1 - f) * .6), 2.5 * u); }
    if (mighty()) { const left = clamp(run.mighty - run.t), age = T - run.burst, blaze = x => (l.girl === 'alice' ? powerAlice : powerAriel)(x, y, u * (.6 + .4 * left), age > 60 ? 8 : age, zone.y, zone.y + zone.h), off = OX; if (split) blaze(x); else wide(() => blaze(x + off)); }
    const mood = l.oops > 0 ? 'oops' : powered && l.girl === 'ariel' ? 'sing' : glad ? 'joy' : '';
    at(x, y + sin(T * 2.4) * 3 * u, k, (split && l.dir > 0 ? PI * (1 - side) : 0) + l.lean * .5 * (split && l.dir > 0 ? by(-1, 1) : 1) + spin, () => l.girl === 'alice' ? drawAlice({ t: T, fall: split ? .15 : 1, mood, gaze: split ? -1 : 1, look: l.lean * 2, style: save.style.alice }) : drawAriel({ t: T * 1.25, mood, gaze: -1, look: l.lean * 2, bend: -l.lean * 1.4, style: save.style.ariel })); if (over) at(x, y + sin(T * 2.4) * 3 * u, k, l.lean * .5 + spin, () => crossing(l.girl));
    g.restore();
    if (l.moved < 1 && !run.paused) { const hx = W / 2 + sin(T * 2.2) * W * .26, hy = split ? (l.dir > 0 ? H * .3 : H * .7) : H * .8; g.lineCap = g.lineJoin = 'round'; shape(null, c => { c.moveTo(W * .2, hy + 4); c.lineTo(W * .8, hy + 4); [[.2, 1], [.8, -1]].forEach(([p, s]) => { c.moveTo(W * p + s * 11, hy - 6); c.lineTo(W * p, hy + 4); c.lineTo(W * p + s * 11, hy + 14); }); }, css(FG, .55), 3.4); at(hx, hy, u, split && l.dir > 0 ? PI : 0, () => hand(0, 0)); }
  }
  const laneAt = p => !split ? 0 : lerp(p.y / H, p.x / W, side) < .5 ? 0 : 1, steer = (p, f) => { const l = lanes[f ? f.lane : laneAt(p)], to = P(p.x, l); l.moved += abs(to - l.to) * 2.4; l.to = to; };
  if (link) { link.caught = i => meet(i); link.mine = () => { const on = !run.paused && !run.ended; return { t: run.t, v: on ? pace() / song.spb / 1000 : 0, on, l: lanes[0], p: run.score, h: me.hum, w: run.twin, q: run.heat, n: run.streak, m: run.miss, e: run.won }; }; }
  const me = {
    name: 'play', hum: 0, slim: !split, link, get wire() { return link ? link.line : undefined; }, laneAt, at: (l = lanes[0]) => [X(l.x, l), home(l)], who, song, run, lanes, bumps, base, pause, resume, keep, X, range, spot, pace, drift,
    unleash, get ready() { return ready(); }, get mighty() { return mighty(); }, need, songKey, across: !!over, current,
    down: p => { if (asks()) goOn = true; if (!run.paused) steer(p); }, up: () => { if (!run.paused) for (const f of fingers.values()) if (!f.on) steer(f, f); }, move: (p, f) => { if (!run.paused) steer(p, f); },
    enter() { tilt.begin(); if (sound.mic.want) sound.mic.ask(); if (!saved) { save.where = 'songs:' + who; keep(); } },
    draw(dt) {
      if (heard && !sound.mic.live) { heard = false; me.hum = 0; } if (sound.mic.live) { heard = true; const t = run.t, n = run.paused ? null : song.melody.find(q => q.t <= t && t < q.t + q.d); sound.mic.note = n ? n.m : null; me.hum = run.paused ? 0 : sound.mic.level; } if (!run.paused) step(dt); if (scene.run !== run) return;
      const s = run.t * song.spb * speed(lanes[0]);
      if (split) worlds2(s, s, lvl); else wide(() => { if (land) { wonder(0, H, s); wonderMore(0, H, s, lvl); } else { sea(0, H, s); seaMore(0, H, s, lvl); } });
      if (split) at(W / 2, H / 2, 1, side * PI / 2, () => { const r = by(FULL, H) / 2; shine(FG, 0, 0, by(W * .7, H * .6), .3); g.lineCap = 'round'; for (let k = 0; k < 2; k++) shape(null, c => { for (let x = -r; x <= r; x += 8) { const y = (k * 6 - 3) * u + sin(x * .05 + T * 2 + k * 2) * 3; x > -r ? c.lineTo(x, y) : c.moveTo(x, y); } }, css(FG, .75 - k * .35), 2.6); });   // where the two worlds meet
      lanes.forEach(drawLane); if (link) porthole(); drawBits(dt); drawCheers(); const boom = (T - run.burst) / 1.1; if (boom < 1) shockwave(X(lanes[0].x), home(lanes[0]), boom); powerButton();
      // the song so far: every note is a tick on the line, caught ones in colour
      const rows = duo ? 2 : 1, x0 = by(66 * u, duo ? W * .2 : 20 * u), x1 = W - x0, py = split ? by(H / 2, top + 28 * u) : top + by(32, duo ? 28 : 24) * u, f = clamp((run.t - LEAD) / (song.end - LEAD)), plate = split ? side : 1; if (plate) { g.globalAlpha = plate; shape(css(INK, .5), box(x0 - 10 * u, py - (duo ? 19 : 13) * u, x1 - x0 + 20 * u, (duo ? 38 : 26) * u, (duo ? 19 : 13) * u)); g.globalAlpha = 1; }
      const row = [...lanes, ...(link ? [{ notes: lanes[0].notes, res: link.res }] : [])]; row.forEach((l, k) => l.notes.forEach((n, i) => { const x = lerp(x0, x1, (n.t - LEAD) / (song.end - LEAD)), y = py + (rows > 1 ? (k ? 9 : -9) * u : 0); shape(l.res[i] === 1 ? css(mix(NOTE_COLOURS[n.deg], FG, .2)) : css(FG, .24), oval(x, y, (l.res[i] === 1 ? 2.6 : 1.4) * u)); }));
      ornament(duo ? 9 : who === 'alice' ? 3 : 6, lerp(x0, x1, f), py, .5 * u, sin(T * 6) * .15);
      if (line !== 'off' && !split) { g.font = `700 ${15 * u}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const sx = by(W / 2, L + 74 * u), sy = top + by(60, 82) * u, their = rival ? bestOf(rival, rival + ':' + song.id + (over ? '!' : '')) : 0; shape(css(INK, .5), box(sx - 62 * u, sy - 12 * u, 124 * u, 24 * u, 12 * u)); g.fillStyle = css(their && run.score > their ? GOLD : FG); g.fillText(spell(run.score + (link ? link.score : 0)), sx, sy + .5); if (their) { g.font = `700 ${10.5 * u}px ${MONO}`; g.fillStyle = css(mix(TINT[rival], FG, .3)); g.fillText(NAMES[rival].toUpperCase() + ' ' + spell(their), sx, sy + 22 * u); } }
      if (run.hold > 0) for (let i = 0; i < Math.ceil(run.hold / .5); i++) shape(css(MINT), oval(W / 2 + (i - 1) * 30 * u, H * .5, 9 * u));
      if (run.paused) {
        g.fillStyle = css(INK, .62); g.fillRect(-OX, 0, FULL, H); roundButton('resume', by(W / 2, W / 2 - 62 * u), by(H * .47, H * .5), 54 * u, 'play', resume, { solid: true, k: .9 });
        roundButton('quit', by(W / 2, W / 2 + 74 * u), by(H * .47 + 118 * u, H * .5), 31 * u, 'home', () => { run.ended = 1; save.run = null; visit(Home()); }); soundButton();
      } else { roundButton('pause', L + 32 * u, split ? by(H / 2, top + 32 * u) : top + 32 * u, 22 * u, 'pause', pause, { glass: true }); if (split) roundButton('sound', R - 32 * u, by(H / 2, top + 32 * u), 22 * u, 'sound', () => { sound.on = save.sound = !sound.on; store(true); }, { colour: sound.on ? MINT : MUTED, glass: true }); else soundButton(); micButton(split ? L + 32 * u : R - 32 * u, split ? by(H / 2 + 54 * u, top + 84 * u) : top + 84 * u, 22 * u, { glass: true, level: me.hum }); }
    },
  };
  return me;
};

/* ---------- the tree lights up, then a present ---------- */
const Lights = (who, k, list, { all = false, risen = '', waiting = false, beaten = '', link = null } = {}) => {
  let t0 = T, shown = 0, state = waiting ? 'gift' : 'lights', open = 0, held = false, hand2 = 0, pos = null, cat = 0, from = null; newly = new Set(list); litStamp++;
  if (risen) rising = { n: risen, k: 0, turned: false };
  let grew = ''; const span = clamp(list.length * .035, .6, 3.2), now = () => save.gifts[0];
  const next = () => { state = now() ? 'gift' : 'end'; t0 = T; open = 0; };
  return {
    name: 'lights', get wire() { return link ? link.line : undefined; }, get state() { return state; }, get present() { return now(); },
    down(p, id) { if (state === 'gift' && now()) { state = 'open'; open = 0; sound.open(); burst(W / 2, H * .46, now().who === 'ariel' ? MAUVE : TANGERINE, 26, 1.5); } else if (state === 'hang') { if (hypot(p.x - pos[0], p.y - pos[1]) < 70 * u && !held) { held = true; hand2 = id; } else grabTree(p, id); } },
    enter() { if (!waiting) foot(); }, move(p, f, id) { if (held && id === hand2) pos = [p.x, p.y - 26 * u]; else pullTree(p, id); }, leave() { carry = lift2 = 0; nearTo = ''; freeTree(); if (grew) ride = grew; },
    up(p, id) {
      freeTree(id); if (!held || id !== hand2) return; held = false; carry = lift2 = 0; if (!now()) return; const q = save.gifts.shift(), o = { n: q.n, id: q.id, ...place(q.w || 'both', pos[0], pos[1]), g: q.g, t: Date.now(), ...(q.of && { of: q.of }), ...(q.s && { s: 1 }) };
      save.orn.push(o); grew = o.w; lift2 = 0; hung(); sync(true); if (circles()[o.id].length > 1) { ring(o); tell(SAY.ring); } const spot = ornSpot(o); burst(spot[0], spot[1], FG, 14 + o.g * 5); sound.hang(); state = 'hung'; t0 = T;
    },
    draw(dt) {
      let age = T - t0; const around = state === 'lights' && list.length && !calm; if (around) { if (from === null) from = spin; spin = from + TAU * ease(clamp(age / (span + 1))); } else if (from !== null) { spin = from; from = null; } carry = held ? edge(pos[0], pos[1]) : 0; lift2 = held && now() ? ferry(pos[1] + 26 * u, now().w || 'both') : 0; { const w = (now() || {}).w; nearTo = state === 'hang' && GIRLS.includes(w) ? w : state === 'hung' ? nearTo : ''; }
      homeScene({ arrows: state === 'hang' && !held && (now() || {}).w && (now().w === 'ariel' ? 'ariel' : 'alice') }); girls({ joy: who }); const tx = by(W / 2, W * .2);
      if (state === 'lights') {
        const want = floor(clamp((age - .5) / span) * list.length);
        while (shown < want) { const key = list[shown++], m = /^([a-z]+)(\d+)\.(\d+)$/.exec(key), n = SONGS[+m[2]].melody[+m[3]], p = bulbAt(m[1], +m[2], +m[3]); if (climbs()) travel([(H * by(.34, .4) - tree.shore - p[1] + tree.water) / tree.full, 9]); newly.delete(key); if (p[2] > 0) shine(FG, p[0], p[1], 16 * u); if (shown % 3 === 1) sound.alice(n.m + 12, .32); if (shown % 4 === 0 && p[2] > 0) burst(p[0], p[1], NOTE_COLOURS[n.deg], 2, .5); }
        title(GREETING, top + by(33, 26) * u, by(32, 26) * u, clamp(age * 2), tx);
        g.font = `700 ${13 * u}px ${MONO}`; g.textAlign = 'center'; g.fillStyle = css(MINT, clamp(age * 2 - 1)); g.fillText(beaten ? SAY.beat(NAMES[beaten]) : LEVEL + (save.plays[who] + 1), by(W / 2, W * .8), top + by(62, 26) * u);
        if (age > span + 1.1) { newly = null; if (all && !cat) { cat = T; sound.cat(); } if (!cat || T - cat > 2.6) { cat = 0; if (rising) { state = 'rise'; t0 = T; sound.grow(); if (from !== null) { spin = from; from = null; } const o = save.orn.find(q => q.n === rising.n); if (o && ornSpot(o)[2] < .6) turnTo(o); if (o) levelWith(ornSpot(o)[1]); } else next(); } }
        if (state !== 'lights') age = T - t0;
      }
      if (state === 'rise') {                                 // the decoration from this song comes back richer
        const up2 = rising && save.orn.find(o => o.n === rising.n); if (!up2) { rising = null; next(); return; } rising.k = age / 1.9; if (!rising.turned && rising.k >= .5) { const p = ornSpot(up2); rising.turned = true; sound.hang(); burst(p[0], p[1], FG, 26, 1.4); } if (rising.k >= 1) { rising = null; next(); age = 0; }
      }
      if (cat) {                                              // a perfect song: the cat appears, whiskers first
        const a = T - cat, s = 190 * u, x = W / 2, y = H * .42, whisk = clamp(a * 2.2) * clamp((2.5 - a) * 4), face2 = clamp((a - .55) * 2) * clamp((2.1 - a) * 4); g.fillStyle = css(INK, .55 * whisk); g.fillRect(-OX, 0, FULL, H); shine(FG, x, y, s * 1.1, .3 * face2);
        if (mark.width) { const w = s * 4 / 3, draw = al => stamp(cat64(), x, y, s / 96, al), side = w * 8.3 / 64; g.save(); g.beginPath(); g.rect(x - w / 2, y - s / 2, side, s); g.rect(x + w / 2 - side, y - s / 2, side, s); g.clip(); draw(whisk); g.restore(); if (face2) draw(face2); }
      }
      if (!now() && (state === 'gift' || state === 'open' || state === 'hang')) next();                                        // hung meanwhile on another phone
      const gy = H * .46, q = now();
      if (state === 'gift' || state === 'open') {
        const sea2 = q.who === 'ariel', rich = q.g / GRADES;
        g.fillStyle = css(INK, .5); g.fillRect(-OX, 0, FULL, H); const drop = state === 'gift' ? outBack(clamp(age * 1.6)) : 1; if (state === 'open') open = clamp(open + dt * 1.5);
        if (rich) shape(css(GOLD, .1 + .22 * rich), star(W / 2, gy, (120 + 90 * rich) * u, 60 * u, 10, T * .25));
        shine(sea2 ? MAUVE : TANGERINE, W / 2, gy, 190 * u, .5); at(W / 2, lerp(-120, gy, drop), 1.35 * u * (1 + .04 * sin(T * 6)), state === 'gift' ? sin(T * 9) * .04 : 0, () => gift(q.id === STAR ? mix(GOLD, INK, .1) : q.who === 'alice' ? TANGERINE : sea2 ? VIOLET : mix(MINT, INK, .15), q.id === STAR ? FIRE : rich > .5 ? GOLD : q.who === 'alice' ? FG : sea2 ? MAUVE : FIRE, open));
        if (state === 'gift' && age > 1.2) hand(W / 2 + 24 * u, gy + (30 + 8 * sin(T * 5)) * u, u * 1.1);
        if (state === 'open') {
          const r = ease(clamp(open * 1.3 - .3)); ornament(q.id, W / 2, gy - 60 * u * r, r * 2 * u, sin(T * 3) * .1, q.g, q.s); if (q.s || PAIRS.includes(q.id)) { if (!q.told) { q.told = 1; sound.chime(pitchOf(q.id), 1, 1, .5); burst(W / 2, gy - 60 * u, MINT, 40, 2); } title(q.s ? SAY.shiny : SAY.pair, by(gy - 190 * u, top + 26 * u), 34 * u, r); }
          if (q.hat) { const s = spots[q.who](), f = ease(clamp(open * 1.5 - .5)); at(lerp(W / 2, s[0], f), lerp(gy, s[1], f), lerp(1.3, .74, f) * u, (1 - f) * 4, () => hat(HATS[q.hat], T)); if (open >= 1) { save.style[q.who].hat = q.hat; q.hat = 0; burst(s[0], s[1] - 60 * u, FG, 14); sound.hang(); } }
          if (open >= 1) { pos = [W / 2, gy - 60 * u]; state = 'hang'; t0 = T; travel([roomiest(q.w || 'both'), 9]); store(true); }
        }
      }
      if (state === 'hang') {
        const id = q.id, low = q.w === 'ariel', tall2 = min(tree.full, tree[low ? 'ariel' : 'alice'].h), ty = tree.shore + (low ? .4 : -.4) * tall2, f = (T * .55) % 1;
        shine(FG, tree.x, ty, tall2 * .5 * (1 + .06 * sin(T * 4)), .2); shine(FG, pos[0], pos[1], 74 * u, .55); ornament(id, pos[0], pos[1], (held ? 1.25 : 1.9 + .08 * sin(T * 5)) * u, sin(T * 3) * .1, q.g, q.s);
        if (!held) hand(W / 2 + 10 * u, lerp(pos[1] + 16 * u, ty + (low ? 60 : -30) * u, ease(clamp(f * 1.5))), u);
      }
      if (state === 'hung' && age > 1.1) next();
      if (state === 'end' && age > .5) { newly = rising = null; go(Home()); }
      drawBits(dt); if (state !== 'open') soundButton();
    },
  };
};

/* ---------- the loop ---------- */
let last = 0, cost = 0, seen2 = 0, sum2 = 0, tried = null, enough = false;
/* Smooth comes before sharp: when forty pictures in a row come too slowly the next ones get fewer points. If that is no help, because it is the phone itself that allows only so many a second to save its battery, back to sharp for good. */
function easier(ms) {
  if (enough || ms > 200) return; sum2 += ms; if (++seen2 < 40) return; const mean = sum2 / seen2; seen2 = sum2 = 0;       // a pause is no measure of anything
  if (tried && mean > tried.mean * .9) { quality = tried.points; tried = null; enough = true; fit(); return; } tried = null;
  if (mean > 22 && canvas.scale > 1) { tried = { points: canvas.scale, mean }; quality = max(1, canvas.scale - .5); fit(); }
}
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) return; sound.keep(now); easier(now - last);
  const dt = clamp((now - last) / 1000, 0, .05); last = now; T += dt;
  if (cost > 13 && canvas.scale > 1.5) { quality = canvas.scale - .5; cost = 0; fit(); }                                 // before anything is drawn: a canvas of another size is blank
  const t0 = performance.now(); tick(dt); cost = cost * .97 + (performance.now() - t0) * .03;
}
function tick(dt) {
  glint = calm ? 2.3 : T; if (wire) wire.step();
  const d = canvas.scale; page.setTransform(d, 0, 0, d, 0, 0); g = page; hits = []; lay();
  g.fillStyle = css(INK); g.fillRect(0, 0, FULL, H);
  if (owed && safe() && (!framed || kept.stamp >= 0 && T - kept.stamp < 5)) { owed = false; savedAt = T; }
  g.save(); g.translate(OX, 0); scene.draw(dt); g.restore(); notice(scene.name === 'home' || scene.name === 'songs');
  if (veil > 0) { g.fillStyle = css(INK, veil); g.fillRect(0, 0, FULL, H); veil = max(0, veil - dt * 4); }
}
const sleep = () => { if (scene.pause) scene.pause(); flush(); };
/* a copy that turns up late: take it in. If nobody has touched the game yet, or they are only looking at the tree, go to where that copy was left */
let touched = false;
function arrive(s, heal = true) {
  const sum = () => JSON.stringify([save.orn, save.gifts, save.lit, save.done, save.run, save.plays, save.style, save.where]), was = sum(), looking = scene.name === 'home' && !fingers.size && !(scene.held >= 0), m = merge(save, s);
  if (scene.name === 'play' && touched) m.run = save.run; const mine = body(), theirs = JSON.stringify({ ...s, at: 0 });
  save = m; written = body(); const both = written !== mine && written !== theirs || won(save) !== won(s); if (both) save.at++;                     // the two together are a tree neither had: news for the other tab
  if (scene.name === 'waking' || scene.name === 'join' || scene.name === 'invite' || scene.link) return; if (heal || both) settle(); if (sum() === was) return;
  litStamp++; sound.on = save.sound; if (touched && !looking) return; newly = rising = null; asItIs(); scene = whereLeft(); veil = 1;
}
const again = () => { try { const t = localStorage.getItem(KEY), s = t !== seen && read(t); if (s) { seen = t; arrive(s, false); } } catch (e) { /* blocked */ } };   // played in another tab meanwhile, also in one that began a tree of its own
const Waking = () => ({ name: 'waking', draw() { layoutTree(); sky(); waters(); snow(); if (T > .4) for (let i = 0; i < 3; i++) shape(css(MINT, .35 + .65 * abs(sin(T * 3 + i * .7))), oval(W / 2 + (i - 1) * 22 * u, tree.water - 60 * u, 5 * u)); } });
function start(extra) {
  fit(); scene = Waking(); const open = () => { if (!save.sid) save.sid = fresh().sid; sound.on = save.sound; litStamp++; asItIs(); scene = whereLeft(); veil = 1; written = body(); let had = null; try { had = read(localStorage.getItem(KEY)); } catch (e) { /* blocked */ } if (had && JSON.stringify({ ...had, at: 0 }) !== written) { save = merge(save, had); written = body(); save.at = max(Date.now(), save.at + 1); } settle(); };
  called = readInvite(window.location && window.location.hash); try { if (called && localStorage.getItem(KEY + '.mine') === called.token) called = null; } catch (e) { /* blocked */ } address('');   // her own invite, opened again on the phone that made it, is no invite
  recall(extra, arrive).then(() => { openShare(); open(); }); watch(); addEventListener('storage', e => { if (e.key === KEY) again(); });
  const turned = () => { if (canvas.width !== round(window.innerWidth * canvas.scale) || canvas.height !== round(window.innerHeight * canvas.scale)) { fit(); tick(0); } };   // drawn again at once: a resized canvas is blank
  addEventListener('resize', turned); addEventListener('orientationchange', () => { turned(); for (const ms of [120, 300, 700]) setTimeout(turned, ms); });   // the phone settles its new size a little late
  document.addEventListener('visibilitychange', () => { if (document.hidden) { sleep(); sync(true); } else { again(); sync(true); if (wire) wire.wake(); } }); addEventListener('pagehide', sleep); addEventListener('blur', sleep);
  canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  canvas.addEventListener('touchend', () => sound.wake()); addEventListener('click', () => sound.wake());
  document.addEventListener('touchstart', e => { const x = e.touches[0].clientX; if (x < 28 || x > window.innerWidth - 28) e.preventDefault(); }, { passive: false });   // no swipe-back in the middle of a song
  for (const n of ['touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
  requestAnimationFrame(n => { last = n; frame(n); });
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => save);
let begun = false; const boot = d => { const begin = () => { if (begun) return; begun = true; start(d); }; Promise.all([document.fonts.load(`700 40px ${DISPLAY}`), document.fonts.load(`700 13px ${MONO}`)]).then(begin, begin); setTimeout(begin, 1500); };
if (hot && hot.ready) { hot.ready(boot); setTimeout(boot, 2500); } else boot(hot && hot.data);
