/* ---------- the two worlds, thicker with every level; the visits; the two great powers ----------
   Only these six names leave this block. Nothing is remembered: all of it follows from scroll, T and rand(i). */
const { wonderMore, seaMore, crossing, powerAlice, powerAriel, shockwave } = (() => {
const DUSK = mix(mix(TANGERINE, STRAWBERRY, .5), INK, .86), ABYSS = mix(VIOLET, INK, .86), EMBER = mix(TANGERINE, FIRE, .45), CREAM = mix(FG, TANGERINE, .3);
const warm = (c, k = .5, a = 1) => css(mix(c, DUSK, k), a), cold = (c, k = .5, a = 1) => css(mix(c, ABYSS, k), a);
const SONG = mix(MAUVE, FG, .45), FOAM = mix(AQUA, FG, .5), LILAC = mix(VIOLET, FG, .4);

/* a sprite through a full matrix (4 calls), or turned, or tumbling when flat goes from 1 to -1 */
const put = (s, x, y, a, b = 1, c = 0, d = 0, e = 1) => { if (a < .01) return; g.save(); g.transform(b, c, d, e, x, y); stamp(s, 0, 0, 1, a); g.restore(); };
const turn = (s, x, y, k, r, a = 1, flat = 1, squash = 1) => put(s, x, y, a, cos(r) * k * flat, sin(r) * k * flat, -sin(r) * k * squash, cos(r) * k * squash);
/* endless rows of things: down = she falls past them, up = she swims past them */
const passing = (y0, y1, s, gap, pad, falls, fn) => { for (let i = Math.ceil((s - pad) / gap); i * gap < y1 - y0 + pad + s; i++) { const d = i * gap - s; fn(i, falls ? y0 + d : y1 - d); } };
const mod = (a, n) => ((a % n) + n) % n;
const share = (i, more, n = 3) => clamp(1 + more * (n - 1) - mod(i, n));      // one in n at first, all of them once more = 1
const edge = (x, r = .34) => { const d = clamp(abs(x - W / 2) / (W * r)); return .3 + .7 * d * d; };   // quieter near the middle, where the notes are
const melt = (y0, y1, ...a) => { g.globalCompositeOperation = 'destination-in'; g.fillStyle = vgrad(y0, y1, ...a.map(v => css(FG, v))); g.fillRect(-400, -400, 800, 800); };

/* ---------- Wonderland's things ---------- */
const suit = (n, x, y, s) => c => {                          // heart, diamond, club, spade
  if (n === 0) return heart(x, y, s)(c);
  if (n === 1) { c.moveTo(x, y - s * 1.1); c.quadraticCurveTo(x + s * .3, y - s * .3, x + s * .82, y); c.quadraticCurveTo(x + s * .3, y + s * .3, x, y + s * 1.1); c.quadraticCurveTo(x - s * .3, y + s * .3, x - s * .82, y); c.quadraticCurveTo(x - s * .3, y - s * .3, x, y - s * 1.1); return; }
  if (n === 2) { [[0, -.5], [-.52, .22], [.52, .22]].forEach(p => { c.moveTo(x + p[0] * s + s * .46, y + p[1] * s); c.arc(x + p[0] * s, y + p[1] * s, s * .46, 0, TAU); }); }
  else { c.moveTo(x, y - s); c.bezierCurveTo(x - s * 1.5, y + s * .1, x - s * .8, y + s * .95, x, y + s * .35); c.bezierCurveTo(x + s * .8, y + s * .95, x + s * 1.5, y + s * .1, x, y - s); }
  c.moveTo(x, y); c.quadraticCurveTo(x, y + s * .8, x - s * .4, y + s); c.lineTo(x + s * .4, y + s); c.quadraticCurveTo(x, y + s * .8, x, y); c.closePath();
};
/* 0-3 aces, 4-7 fives, 8-11 the court, 12 the back; k = how far it sinks into the dark */
const card = (n, k) => sprite('w-card' + n + ':' + k, 48, 66, () => {
  const paper = mix(FG, TANGERINE, .16), ink = n % 4 < 2 ? mix(FIRE, DUSK, k * .7) : mix(DUSK, INK, .3), pip = css(ink);
  if (n === 12) {
    shape(vgrad(-31, 31, warm(GOLD, k), warm(TANGERINE, k)), box(-22, -31, 44, 62, 6)); shape(warm(mix(FIRE, TANGERINE, .18), .3 + k * .6), box(-18.5, -27.5, 37, 55, 4));
    g.save(); g.beginPath(); box(-18.5, -27.5, 37, 55, 4)(g); g.clip();
    shape(null, c => { for (let i = -8; i < 9; i++) { c.moveTo(i * 8 - 30, -30); c.lineTo(i * 8 + 30, 30); c.moveTo(i * 8 + 30, -30); c.lineTo(i * 8 - 30, 30); } }, warm(GOLD, .2 + k * .7, .5), 1); g.restore();
    shape(warm(GOLD, k), oval(0, 0, 9)); shape(warm(mix(FIRE, TANGERINE, .18), .3 + k * .6), star(0, 0, 7.5, 3.2, 6)); return;
  }
  shape(vgrad(-31, 31, warm(paper, k), warm(mix(paper, TANGERINE, .2), k + (1 - k) * .16)), box(-22, -31, 44, 62, 6), warm(GOLD, k), 1);
  for (const s of [1, -1]) at(0, 0, 1, s > 0 ? 0 : PI, () => { shape(pip, suit(n % 4, -15.5, -20, 3.6)); shape(pip, suit(n % 4, -15.5, -11.5, 2)); });
  if (n < 4) shape(pip, suit(n, 0, 0, 13));
  else if (n < 8) [[-7, -15], [7, -15], [0, 0], [-7, 15], [7, 15]].forEach(p => shape(pip, suit(n % 4, p[0], p[1], 5)));
  else { shape(null, box(-11, -21, 22, 42, 3), pip, 1.1); shape(warm(GOLD, k), poly([[-8, -4], [-9.5, -16], [-4, -9.5], [0, -18], [4, -9.5], [9.5, -16], [8, -4]]), pip, .8); shape(pip, suit(n % 4, 0, 8, 7.5)); }
});
const lantern = () => sprite('w-lantern', 52, 92, () => {
  const iron = css(mix(DUSK, INK, .35)), brass = warm(GOLD, .5);
  shape(null, c => { c.moveTo(0, -46); c.lineTo(0, -34); }, brass, 1.6); shape(null, oval(0, -30, 4), brass, 2);
  shape(iron, c => { c.moveTo(-5, -26); c.quadraticCurveTo(-7, -18, -18, -14); c.lineTo(18, -14); c.quadraticCurveTo(7, -18, 5, -26); c.closePath(); }, brass, 1.2);
  shape(vgrad(-14, 26, warm(TANGERINE, .6), warm(GOLD, .3), warm(TANGERINE, .42)), poly([[-15, -13], [15, -13], [12, 25], [-12, 25]]));
  const q = g.createRadialGradient(0, 10, 1, 0, 8, 17); q.addColorStop(0, css(mix(GOLD, FG, .4), .85)); q.addColorStop(1, css(GOLD, 0)); g.fillStyle = q; g.fillRect(-15, -13, 30, 38);
  shape(css(mix(GOLD, FG, .6)), c => { c.moveTo(0, -1); c.quadraticCurveTo(6, 9, 0, 14); c.quadraticCurveTo(-6, 9, 0, -1); }); shape(warm(FG, .4), box(-3, 14, 6, 11, 1));
  shape(null, c => { c.moveTo(-15, -13); c.lineTo(-12, 25); c.moveTo(-5.4, -13); c.lineTo(-4.4, 25); c.moveTo(5.4, -13); c.lineTo(4.4, 25); c.moveTo(15, -13); c.lineTo(12, 25); }, iron, 2.2);
  shape(iron, box(-15, 24, 30, 6, 2), brass, 1); shape(iron, oval(0, 33, 3.4), brass, 1);
});
const bracket = () => sprite('w-bracket', 60, 44, () => {    // curled iron, reaching out of the shelves
  g.lineCap = 'round'; const c = css(mix(DUSK, INK, .25));
  shape(null, c => { c.moveTo(-30, -10); c.lineTo(26, -10); c.moveTo(-30, 18); c.bezierCurveTo(-8, 18, 2, 6, 8, -9); c.moveTo(-12, 2); c.bezierCurveTo(-20, 4, -21, -6, -14, -5); c.moveTo(26, -10); c.bezierCurveTo(33, -12, 26, -20, 21, -15); }, c, 4);
  shape(null, c => { c.moveTo(-30, -11.4); c.lineTo(25, -11.4); }, warm(GOLD, .55), 1);
});
const clock = () => sprite('w-clock', 104, 128, () => {
  const rim = vgrad(-34, 46, warm(GOLD, .6), warm(TANGERINE, .72));
  shape(null, c => c.arc(0, -47, 8, 0, TAU), warm(GOLD, .6), 3.4); shape(warm(GOLD, .6), box(-6, -41, 12, 9, 2));
  shape(rim, oval(0, 8, 43)); shape(warm(EMBER, .82), oval(0, 8, 37), css(DUSK), 1.4);
  const q = g.createRadialGradient(-8, -4, 4, 0, 8, 37); q.addColorStop(0, warm(GOLD, .76)); q.addColorStop(1, warm(EMBER, .86)); shape(q, oval(0, 8, 35.5));
  g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i * PI / 6, r = i % 3 ? 29 : 26; shape(null, c => { c.moveTo(cos(a) * r, 8 + sin(a) * r); c.lineTo(cos(a) * 32, 8 + sin(a) * 32); }, warm(CREAM, .44), i % 3 ? 1.6 : 3.2); }
  shape(null, oval(0, 8, 20), warm(GOLD, .5, .5), .9); shape(null, c => c.arc(0, 8, 40, PI * 1.05, PI * 1.5), warm(FG, .15, .7), 1.8);
});
const mushroom = n => sprite('w-mushroom' + n, 180, 180, () => {   // the wall is on the left, at x = -90
  const paint = (hue, spots) => {
    const cap = c => { c.moveTo(-60, 2); c.bezierCurveTo(-62, -42, -30, -66, 4, -66); c.bezierCurveTo(40, -66, 64, -38, 60, 4); c.bezierCurveTo(36, 18, -34, 17, -60, 2); c.closePath(); };
    shape(vgrad(-66, 14, warm(mix(hue, GOLD, .3), .52), warm(hue, .66), warm(hue, .82)), cap);
    shape(warm(mix(hue, FG, .2), .84), oval(0, 5, 55, 9.5, .02)); shape(null, c => { for (let i = -9; i < 10; i++) { c.moveTo(i * 1.6, 0); c.lineTo(i * 5.7, 4 + 9 * Math.sqrt(1 - i * i / 90)); } }, warm(CREAM, .7, .5), 1);
    g.save(); g.beginPath(); cap(g); g.clip(); spots.forEach(p => { shape(warm(CREAM, .64), oval(...p, .2)); shape(warm(CREAM, .56), oval(p[0] - 1.6, p[1] - 1.6, p[2] * .7, p[3] * .7, .2)); }); g.restore();
    g.lineCap = 'round'; shape(null, c => { c.moveTo(-55, -13); c.bezierCurveTo(-50, -42, -27, -61, 0, -62); }, warm(GOLD, .3, .7), 2.2);
  }, hue = [FIRE, TANGERINE, mix(STRAWBERRY, FIRE, .45)][n], flesh = (a, b) => vgrad(a, b, warm(CREAM, .84), warm(CREAM, .7), warm(CREAM, .88));
  tube(curve(-92, 46, -66, 44, -60, 14, 7), [15, 14, 12, 10.5, 9.6, 9.4, 10], flesh(8, 54)); at(-60, 14, .42, -.16, () => paint(hue, [[-24, -30, 11, 9], [18, -38, 13, 9], [42, -12, 8, 10]]));
  tube(curve(-96, 78, -4, 84, 14, 0, 10), [40, 36, 32, 28, 25, 22, 20.5, 20, 21, 23], flesh(0, 92));
  shape(null, c => { c.moveTo(-90, 72); c.quadraticCurveTo(-14, 74, 8, 16); c.moveTo(-90, 86); c.quadraticCurveTo(-4, 86, 16, 22); }, warm(CREAM, .88, .7), 1.5);
  at(14, 24, 1, .16, () => shape(warm(CREAM, .66), c => { c.moveTo(-13, -4); c.quadraticCurveTo(0, -11, 13, -4); c.quadraticCurveTo(24, 8, 21, 15); c.quadraticCurveTo(13, 8, 6, 16); c.quadraticCurveTo(-2, 8, -9, 16); c.quadraticCurveTo(-15, 9, -22, 14); c.closePath(); }));
  at(16, -2, 1, .16, () => paint(hue, [[-34, -26, 10, 12], [-4, -45, 13, 9], [28, -38, 8, 7], [6, -16, 12, 10], [42, -12, 9, 11], [-22, -4, 8, 5], [-50, -6, 5, 8]]));
});
const door = n => sprite('w-door' + n, 84, 112, () => {
  const arch = (r, b, t) => c => { c.moveTo(-r, b); c.lineTo(-r, t); c.arc(0, t, r, PI, 0); c.lineTo(r, b); c.closePath(); };
  if (n) {                                                    // a keyhole as big as a window
    shape(vgrad(-46, 46, warm(GOLD, .5), warm(TANGERINE, .7)), c => { c.moveTo(0, -50); c.bezierCurveTo(16, -44, 30, -38, 26, -16); c.bezierCurveTo(22, 0, 26, 12, 22, 26); c.bezierCurveTo(18, 42, 8, 42, 0, 52); c.bezierCurveTo(-8, 42, -18, 42, -22, 26); c.bezierCurveTo(-26, 12, -22, 0, -26, -16); c.bezierCurveTo(-30, -38, -16, -44, 0, -50); }, warm(GOLD, .3), 1.6);
    shape(warm(EMBER, .84), c => { c.arc(0, -13, 14.5, PI * .72, PI * .28); c.lineTo(14, 30); c.lineTo(-14, 30); c.closePath(); });
    shape(vgrad(-26, 30, warm(mix(GOLD, FG, .3), .16), warm(GOLD, .24), warm(TANGERINE, .34)), c => { c.arc(0, -13, 11, PI * .7, PI * .3); c.lineTo(10.5, 26.5); c.lineTo(-10.5, 26.5); c.closePath(); });
    [[0, -40], [0, 41]].forEach(p => shape(warm(EMBER, .7), oval(p[0], p[1], 2.6))); return;
  }
  shape(vgrad(-46, 46, warm(GOLD, .62), warm(EMBER, .78)), arch(32, 44, -14)); shape(null, arch(28, 44, -14), css(DUSK), 1.4);
  for (let i = 0; i < 7; i++) { const a = PI + i * PI / 6; shape(null, c => { c.moveTo(cos(a) * 25, -14 + sin(a) * 25); c.lineTo(cos(a) * 32, -14 + sin(a) * 32); }, css(DUSK), 1.2); }
  shape(vgrad(-38, 44, warm(mix(GOLD, FG, .3), .16), warm(GOLD, .24), warm(TANGERINE, .34)), arch(24, 44, -14));
  shape(warm(EMBER, .55), c => { c.moveTo(-24, 44); c.lineTo(-24, -14); c.bezierCurveTo(-24, -34, -8, -38, 3, -33); c.lineTo(3, 50); c.closePath(); }, css(DUSK), 1.2);   // the leaf, ajar
  shape(null, c => [-17, -10.5, -4].forEach(x => { c.moveTo(x, -33 - x * .1); c.lineTo(x, 46); }), warm(EMBER, .85), 1.3); shape(css(mix(GOLD, FG, .2)), heart(-10.5, -14, 5)); shape(warm(GOLD, .1), oval(-1.5, 10, 2.4));
  shape(warm(GOLD, .7), box(-38, 44, 76, 7, 2)); shape(warm(EMBER, .84), box(-33, 51, 66, 5, 2));
});
const spill = () => sprite('w-spill', 150, 120, () => { shape(vgrad(-60, 60, css(GOLD, .0), css(GOLD, .5), css(GOLD, 0)), poly([[-75, -8], [75, -60], [75, 60], [-75, 14]])); g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(-75, 0, 75, 0); q.addColorStop(0, css(FG, 1)); q.addColorStop(.4, css(FG, .4)); q.addColorStop(1, css(FG, 0)); g.fillStyle = q; g.fillRect(-75, -60, 150, 120); });
const cup = n => sprite('w-cup' + n, 100, 76, () => {
  const c0 = [CREAM, mix(TANGERINE, FIRE, .3)][n], c1 = [EMBER, GOLD][n];
  shape(vgrad(12, 34, warm(c0, .54), warm(c0, .78)), oval(0, 22, 46, 11)); shape(null, oval(0, 21, 38, 8), warm(c1, .52), 1.6); shape(css(DUSK, .5), oval(0, 23, 20, 4.4));
  shape(null, c => { c.moveTo(27, -15); c.bezierCurveTo(48, -20, 46, 9, 20, 8); }, warm(c0, .62), 5);
  const body = c => { c.moveTo(-32, -20); c.bezierCurveTo(-30, 6, -18, 20, -9, 22); c.quadraticCurveTo(0, 24, 9, 22); c.bezierCurveTo(18, 20, 30, 6, 32, -20); c.closePath(); };
  shape(vgrad(-20, 24, warm(c0, .5), warm(c0, .76)), body); g.save(); g.beginPath(); body(g); g.clip();
  shape(warm(c1, .52), c => { for (let i = -4; i < 4; i++) { c.moveTo(i * 9, -8); c.lineTo(i * 9 + 4.5, 3); c.lineTo(i * 9 + 9, -8); } }); shape(null, c => { c.moveTo(-32, 7); c.quadraticCurveTo(0, 13, 32, 7); }, warm(c1, .52), 1.8); g.restore();
  shape(warm(c0, .44), oval(0, -20, 32, 7.4)); shape(warm(EMBER, .72), oval(0, -19.4, 28, 5.6)); shape(warm(GOLD, .3, .7), oval(-9, -18.4, 10, 1.8));
});
const steam = () => sprite('w-steam', 44, 74, () => { g.lineCap = 'round'; [[-9, 5, .3], [3, 7, .42], [13, 4, .26]].forEach(([x, w, a]) => shape(null, c => { c.moveTo(x, 36); c.bezierCurveTo(x - 13, 16, x + 13, 2, x, -14); c.quadraticCurveTo(x - 7, -24, x, -34); }, css(FG, a), w)); melt(-37, 37, 0, .8, .6, 0); });
/* a stair of the floating spiral, seen from a little above, already turned to its place on the round */
const STEPS = 20;
const stair = n => sprite('w-stair' + n, 128, 74, () => {
  const a = n / STEPS * TAU, d = PI / STEPS * .92, at2 = (r, t) => [cos(a + t) * r - cos(a) * 128, (sin(a + t) * r - sin(a) * 128) * .34], face = [[88, -d], [168, -d], [168, d], [88, d]].map(p => at2(...p)), low = p => [p[0], p[1] + 9];
  const side = (p, q, k) => shape(warm(GOLD, k), poly([p, q, low(q), low(p)]));
  const order = [[0, 1, .74], [1, 2, .6], [2, 3, .74], [3, 0, .82]].filter(([i, j]) => face[j][0] < face[i][0]);
  order.forEach(([i, j, k]) => side(face[i], face[j], k));
  for (let r = 0; r < 4; r++) for (let s = 0; s < 2; s++) { const r0 = 88 + r * 20, t0 = -d + s * d; shape((r + s) % 2 ? warm(mix(FG, TANGERINE, .3), .42) : warm(EMBER, .78), poly([at2(r0, t0), at2(r0 + 20, t0), at2(r0 + 20, t0 + d), at2(r0, t0 + d)])); }
  shape(null, poly(face), warm(GOLD, .4), 1.3);
});
const whirl = () => sprite('w-whirl', 260, 260, () => {      // the bottom of the hole, turning
  const arm = g.createRadialGradient(0, 0, 4, 0, 0, 126); arm.addColorStop(0, css(GOLD, .7)); arm.addColorStop(.5, css(mix(GOLD, STRAWBERRY, .3), .42)); arm.addColorStop(1, css(STRAWBERRY, 0));
  for (let k = 0; k < 10; k++) { const p = [], w = [], o = k % 2; for (let i = 0; i <= 40; i++) { const f = i / 40, a = k * TAU / 10 + f * 5.2, r = 6 + 120 * Math.pow(f, .9); p.push([cos(a) * r, sin(a) * r]); w.push((o ? .6 : 1) * (1 + 15 * f)); } tube(p, w, arm); }
  for (let i = 0; i < 90; i++) { const r = 12 + 112 * Math.sqrt(rand(i)), a = rand(i + 90) * TAU; shape(css(FG, .5 * (1 - r / 130)), oval(cos(a) * r, sin(a) * r, .5 + rand(i + 7))); }
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 60); q.addColorStop(0, css(mix(GOLD, FG, .3), .8)); q.addColorStop(.3, css(TANGERINE, .3)); q.addColorStop(1, css(TANGERINE, 0)); g.fillStyle = q; g.fillRect(-60, -60, 120, 120);
});
const mote = n => sprite('w-mote' + n, 26, 26, () => { const c = [mix(FIRE, FG, .15), GOLD, mix(FG, TANGERINE, .3), mix(STRAWBERRY, FG, .2), GOLD, mix(FOAM, FG, .6)][n]; n < 4 ? shape(css(c), suit(n, 0, 0, 8)) : shape(css(c), star(0, 0, 11, 3, 4, 0)); });

function wonderMore(y0, y1, scroll, lvl) {
  if (!(lvl > 0)) return;
  const h = y1 - y0, A = i => clamp(lvl - i), G = i => clamp((lvl - i - 1) / 4), falling = (k, gap, off, pad, fn) => passing(y0, y1, scroll * k - off * u, gap * u, pad * u, true, fn);
  const wall = (i, x) => mod(i, 2) ? W - x * u : x * u, inward = i => mod(i, 2) ? -1 : 1; let a;   // the odd ones on the right
  // 8: far below, a slow whirl of light; out of it climb stars and suits
  if (a = A(7)) {
    const cy = y1 - h * .13; g.save(); g.transform(W / 172, 0, 0, W / 172 * .36, W / 2, cy); g.rotate(T * .22); stamp(whirl(), 0, 0, 1, .36 * a); g.rotate(T * .13 + 1); stamp(whirl(), 0, 0, .62, .34 * a); g.restore();
    for (let i = 0; i < 30; i++) { const f = mod(i / 30 + T * .022, 1), w = i * 2.4 + T * .3 + f * 4, r = W * (.16 + .42 * f), z = sin(w), x = W / 2 + cos(w) * r; stamp(mote(i % 5), x, cy - f * h * .92 + z * r * .2, (.45 + .4 * f + .16 * z) * u, a * sin(PI * f) * (.42 + .16 * z) * edge(x)); }
  }
  // 7: a spiral of floating checkerboard stairs all round the shaft
  if (a = A(6)) falling(.4, 20, 0, 84, (i, y) => { const n = mod(i, STEPS), w = n / STEPS * TAU, k = W * .00235, x = W / 2 + cos(w) * 128 * k; stamp(stair(n), x, y + sin(w) * 43 * k + sin(T * .8 + i * .7) * 2.5 * u, k * (1 + .1 * sin(w)), a * (.52 + .08 * sin(w)) * edge(x, .24)); });
  // 1: playing cards, tumbling slowly
  if (a = A(0)) falling(.46, 66, 0, 50, (i, y) => { const s = mod(i, 2) ? 1 : -1, x = W / 2 + s * W * (.13 + .27 * rand(i + 5)) + sin(T * .5 + i) * 7 * u, t = T * (.5 + rand(i) * .5) + i * 2, f = cos(t); turn(card(f > 0 ? floor(rand(i + 3) * 12) : 12, .5), x, y, u * (.56 + .4 * rand(i + 8)) * (1 + .15 * G(0)), sin(T * .35 + i * 1.3) * .8, a * share(i >> 1, G(0), 2) * (.44 + .14 * f) * (.45 + .55 * edge(x)), max(.05, abs(f))); });
  // 6: cups of tea, still hot
  if (a = A(5)) falling(.54, 196, 196, 130, (i, y) => { const x = wall(i, 82 + 40 * rand(i + 4)) + sin(T * .7 + i) * 6 * u, k = u * (.66 + .24 * rand(i)) * (1 + .15 * G(5)), r = sin(T * .9 + i * 2) * .16 + inward(i) * .12, v = a * share(i >> 1, G(5), 2) * .9; for (let q = 0; q < 2; q++) { const f = mod(T * .28 + q / 2 + rand(i), 1); stamp(steam(), x + sin(T + q * 3 + i) * 5 * u, y - (38 + 34 * f) * k, k * (.8 + .5 * f), v * sin(PI * f) * .5); } turn(cup(mod(i, 3) ? 0 : 1), x, y, k, r, v); });
  // 3: pocket watches, their hands running
  if (a = A(2)) falling(.54, 196, 0, 74, (i, y) => {
    const x = wall(i, 82 + 34 * rand(i + 6)), k = u * (.66 + .3 * rand(i + 2)) * (1 + .12 * G(2)), v = a * share(i >> 1, G(2), 2) * .9, r = sin(T * 1.1 + i) * .2, t = T * (.5 + rand(i)) * (mod(i, 3) ? 1 : -1.6) + i;
    if (v < .01) return; g.save(); g.transform(cos(r) * k, sin(r) * k, -sin(r) * k, cos(r) * k, x, y); stamp(clock(), 0, 0, 1, v);
    g.lineCap = 'round'; g.strokeStyle = warm(CREAM, .36, v); g.lineWidth = 3; g.beginPath(); g.moveTo(sin(t) * -6, 8 + cos(t) * 6); g.lineTo(sin(t) * 27, 8 - cos(t) * 27); g.moveTo(0, 8); g.lineTo(sin(t / 12) * 17, 8 - cos(t / 12) * 17); g.stroke(); g.restore();
  });
  // 5: little doors and keyholes in the walls, with somebody's light behind
  if (a = A(4)) falling(.8, 177, 236, 80, (i, y) => { const s = inward(i), x = wall(i, 66), n = mod(i, 3) ? 0 : 1, k = u * (n ? .6 : .7) * (1 + .15 * G(4)), v = a * share(i >> 1, G(4), 2); put(spill(), x + s * 84 * u, y + 2, v * (.3 + .06 * sin(T * 2.3 + i)), s * u, 0, 0, u * .9); stamp(door(n), x, y, k, v * .86); });
  // 4: giant mushrooms leaning in from the walls
  if (a = A(3)) falling(.8, 177, 118, 100, (i, y) => { const s = inward(i), k = u * (.5 + .2 * rand(i + 1)) * (1 + .2 * G(3)); turn(mushroom(mod(i, 3)), wall(i, 40) + s * 84 * k, y, k, s * .035 * sin(T * .8 + i), a * share(i >> 1, G(3), 2) * .95, s); });
  // 2: lanterns swinging from iron arms
  if (a = A(1)) falling(.8, 177, 0, 110, (i, y) => { const s = inward(i), x = wall(i, 52), v = a * share(i >> 1, G(1), 2), r = sin(T * 1.3 + i * 1.7) * .13, hx = x + s * 21 * u, k = u * .74, f = .3 + .05 * sin(T * 7 + i * 3) + .04 * sin(T * 11.3 + i); shine(TANGERINE, hx, y + 40 * u, 62 * u, v * f); put(bracket(), x, y, v * .8, s * u, 0, 0, u); turn(lantern(), hx - sin(r) * 34 * k, y - 6 * u + 45 * k, k, r, v * .86); });
}

/* ---------- the sea's things ---------- */
const TURNS = 24;
const fish = n => sprite('w-fish' + n, 34, 34, () => {
  const a = n / TURNS * TAU; g.rotate(a); if (cos(a) < 0) g.scale(1, -1);
  shape(vgrad(-6, 6, cold(LILAC, .5), cold(SONG, .24)), c => { c.moveTo(14, 0); c.bezierCurveTo(8, -7, -3, -6, -9, 0); c.bezierCurveTo(-3, 6, 8, 6, 14, 0); });
  shape(cold(MAUVE, .4), c => { c.moveTo(-8, 0); c.lineTo(-15, -6); c.quadraticCurveTo(-12, 0, -15, 6); c.closePath(); c.moveTo(4, -4); c.quadraticCurveTo(-1, -10, -5, -7); c.lineTo(-3, -3); c.closePath(); });
  shape(css(ABYSS), oval(9, -1.2, 1.3)); shape(null, c => { c.moveTo(5, 1.6); c.lineTo(-6, .8); }, css(FG, .35), 1);
});
const bubble = () => sprite('w-bubble', 40, 40, () => { const q = g.createRadialGradient(4, 5, 2, 0, 0, 17); q.addColorStop(0, css(FOAM, 0)); q.addColorStop(.75, css(FOAM, .08)); q.addColorStop(1, css(FOAM, .34)); shape(q, oval(0, 0, 17), css(FOAM, .6), 1.4); g.lineCap = 'round'; shape(null, c => c.arc(0, 0, 11.5, PI * 1.08, PI * 1.42), css(FG, .85), 2.6); shape(css(FG, .5), oval(6, 7, 1.8)); });
const bell = n => sprite('w-bell' + n, 112, 84, () => {
  const c0 = [MAUVE, LILAC, FOAM][n], dome = c => { c.moveTo(-46, 22); c.bezierCurveTo(-54, -48, 54, -48, 46, 22); for (let i = 0; i < 6; i++) c.quadraticCurveTo(46 - (i + .5) * 15.33, 32 + (i % 5 ? 3 : 0), 46 - (i + 1) * 15.33, 22 + (i < 5 ? 2.5 : 0)); c.closePath(); };
  shape(vgrad(-32, 32, css(mix(c0, FG, .25), .72), css(mix(c0, VIOLET, .45), .42), css(mix(c0, FG, .2), .66)), dome);
  g.save(); g.beginPath(); dome(g); g.clip(); shape(null, c => [-34, -21, -7, 7, 21, 34].forEach(x => { c.moveTo(x * .22, -30); c.quadraticCurveTo(x * 1.05, -14, x, 28); }), css(FG, .24), 1.5);
  [[-13, -5, .5], [13, -5, -.5], [-5, 5, .2], [6, 5, -.2]].forEach(p => shape(css(mix(c0, FG, .5), .34), oval(p[0], p[1], 8, 5.4, p[2]), css(FG, .3), 1)); g.restore();
  g.lineCap = 'round'; shape(null, c => { c.moveTo(-37, 2); c.bezierCurveTo(-34, -18, -20, -27, -6, -29); }, css(FG, .7), 2.6); shape(null, c => { c.moveTo(-46, 22); for (let i = 0; i < 6; i++) c.quadraticCurveTo(-46 + (i + .5) * 15.33, 33, -46 + (i + 1) * 15.33, 22 + (i < 5 ? 2.5 : 0)); }, css(FG, .4), 1.5);
});
const trails = n => sprite('w-trails' + n, 100, 150, () => {
  const c0 = [MAUVE, LILAC, FOAM][n]; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 9.4, k = i % 2 ? 1 : -1, l = 118 - abs(i - 4) * 9; shape(null, c => { c.moveTo(x, -72); c.bezierCurveTo(x + 9 * k, -72 + l * .3, x - 12 * k, -72 + l * .6, x * .8 + 4 * k, -72 + l); }, css(mix(c0, FG, .2), .5), 1.5); }
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 9, L = [], R = []; for (let q = 0; q <= 9; q++) { const y = -74 + q * 9, w = (5.4 - q * .45) * (q % 2 ? 1.25 : .7), m = x + sin(q * .8 + i) * 4; L.push([m - w, y]); R.unshift([m + w, y]); } shape(css(mix(c0, VIOLET, .25), .5), blob(L.concat(R))); }
  melt(-75, 75, 1, .85, .5, 0);
});
const anemone = n => sprite('w-anemone' + n, 136, 144, () => {   // rooted at (0, 52); 0 and 1 are the two rows of arms, 2 the foot
  if (n === 2) { shape(vgrad(14, 58, cold(STRAWBERRY, .56), cold(VIOLET, .8)), c => { c.moveTo(-25, 16); c.bezierCurveTo(-18, 34, -24, 48, -32, 58); c.lineTo(32, 58); c.bezierCurveTo(24, 48, 18, 34, 25, 16); c.closePath(); }); shape(null, c => [-14, -5, 5, 14].forEach(x => { c.moveTo(x, 22); c.lineTo(x * 1.3, 58); }), cold(MAUVE, .55, .6), 1.6); shape(cold(STRAWBERRY, .66), oval(0, 16, 26, 7)); return; }
  const m = n ? 8 : 9;
  for (let i = 0; i < m; i++) { const a = lerp(-1, 1, i / (m - 1)), l = (n ? 58 : 74) - abs(a) * 16, x = a * 21, tx = x + a * 32, ty = 16 - l + abs(a) * 12; tube(curve(x, 18, x + a * 2, 16 - l * .55, tx, ty, 7), [8, 7.6, 7, 6.4, 5.8, 5.4, 5], vgrad(-60, 18, cold(MAUVE, n ? .48 : .62), cold(STRAWBERRY, n ? .6 : .74))); shape(cold(SONG, n ? .34 : .5), oval(tx, ty, 4.2)); }
});
const ruin = () => sprite('w-ruin', 250, 380, () => {       // a marble arch that lost its middle
  const lit = (k, a) => cold(LILAC, k, a), column = (x, y0, y1, r) => {
    const q = g.createLinearGradient(x - r, 0, x + r, 0); q.addColorStop(0, lit(.5)); q.addColorStop(.35, lit(.62)); q.addColorStop(1, lit(.84)); g.fillStyle = q; g.beginPath(); g.moveTo(x - r, y0); g.bezierCurveTo(x - r * .86, lerp(y0, y1, .3), x - r, lerp(y0, y1, .7), x - r * 1.08, y1); g.lineTo(x + r * 1.08, y1); g.bezierCurveTo(x + r, lerp(y0, y1, .7), x + r * .86, lerp(y0, y1, .3), x + r, y0); g.fill();
    shape(null, c => [-.62, -.22, .2, .6].forEach(k => { c.moveTo(x + k * r, y0 + 4); c.lineTo(x + k * r * 1.06, y1); }), css(ABYSS, .6), 1.5); };
  column(-98, -58, 150, 16); column(98, -40, 150, 16); column(-60, 38, 150, 9); column(62, 78, 150, 9);
  shape(lit(.6), poly([[-52, 38], [-56, 30], [-66, 34], [-70, 40]])); shape(lit(.6), poly([[70, 80], [66, 68], [58, 74], [53, 80]]));
  for (const s of [-1, 1]) { const y = s < 0 ? -58 : -40; shape(lit(.5), box(s * 98 - 22, y - 7, 44, 9, 3)); shape(lit(.66), poly([[s * 98 - 17, y - 7], [s * 98 - 24, y - 16], [s * 98 + 24, y - 16], [s * 98 + 17, y - 7]])); }
  const stone = (a0, a1, r0, r1, k, dx, dy) => shape(lit(k), c => { c.arc(dx, dy, r1, a0, a1); c.arc(dx, dy, r0, a1, a0, true); c.closePath(); }, css(ABYSS), 1.4);
  for (let i = 0; i < 13; i++) if (i < 7 || i > 9) { const a0 = PI + i * PI / 13, y = i > 9 ? -56 : -74, a1 = a0 + PI / 13 - .012; stone(a0, a1, 86, 111, .56 + .1 * (i % 2) + i * .012, 0, y); stone(a0 - .004, a1 + .012, 111, 118, .5, 0, y); shape(null, c => c.arc(0, y, 98, a0 + .05, a1 - .05), lit(.44, .6), 1.5); }
  shape(null, c => { c.arc(0, -74, 118, PI, PI * 1.535); }, css(FG, .26), 1.4);
  at(26, 118, 1, .5, () => { shape(lit(.68), box(-20, -12, 40, 24, 4)); shape(null, c => [-6, 0, 6].forEach(y => { c.moveTo(-18, y); c.lineTo(18, y); }), css(ABYSS, .6), 1.4); });   // a fallen drum
  at(12, -128, 1, .35, () => shape(lit(.6), box(-12, -10, 24, 19, 2)));
  shape(cold(MINT, .84), c => { [[-112, -66, 26], [-86, -66, 40], [104, -48, 34], [-20, -186, 30], [-44, -180, 22]].forEach(([x, y, l]) => { c.moveTo(x - 4, y); c.quadraticCurveTo(x + 5, y + l * .5, x - 1, y + l); c.quadraticCurveTo(x + 7, y + l * .5, x + 5, y); c.closePath(); }); });
  melt(-190, 150, 1, 1, 1, .8, 0);
});
const wreck = () => sprite('w-wreck', 260, 250, () => {     // bow up on a ledge, her masts broken
  const wood = (k, a) => cold(mix(VIOLET, MAUVE, .35), k, a);
  shape(vgrad(70, 125, cold(VIOLET, .74), cold(VIOLET, .95)), blob([[-150, 78], [-96, 66], [-60, 84], [-10, 78], [38, 92], [84, 96], [112, 118], [60, 150], [-150, 150]]));
  at(-22, 34, 1, -.2, () => {
    g.lineCap = 'round'; shape(null, c => { c.moveTo(-42, -2); c.lineTo(-48, -112); c.moveTo(14, 0); c.lineTo(20, -84); c.moveTo(20, -84); c.lineTo(44, -72); c.moveTo(-74, -84); c.lineTo(-20, -88); c.moveTo(-66, -44); c.lineTo(-20, -47); c.moveTo(-4, -52); c.lineTo(40, -48); c.moveTo(74, -8); c.lineTo(122, -34); }, wood(.6), 5);
    shape(wood(.5, .6), c => { c.moveTo(-72, -82); c.quadraticCurveTo(-60, -62, -66, -46); c.lineTo(-54, -54); c.lineTo(-47, -45); c.lineTo(-38, -57); c.lineTo(-22, -48); c.quadraticCurveTo(-14, -68, -22, -86); c.closePath(); c.moveTo(-2, -50); c.quadraticCurveTo(8, -32, 1, -14); c.lineTo(14, -26); c.lineTo(22, -12); c.quadraticCurveTo(40, -30, 38, -47); c.closePath(); });
    shape(null, c => { c.moveTo(-48, -110); c.lineTo(-92, -10); c.moveTo(-48, -110); c.lineTo(10, -6); c.moveTo(20, -84); c.lineTo(74, -8); c.moveTo(20, -84); c.lineTo(-14, -4); c.moveTo(120, -33); c.quadraticCurveTo(66, -34, 22, -82); }, wood(.5, .5), 1.1);
    const hull = c => { c.moveTo(-104, -26); c.lineTo(-74, -26); c.lineTo(-70, -8); c.quadraticCurveTo(0, 6, 78, -12); c.quadraticCurveTo(74, 26, 40, 48); c.quadraticCurveTo(-20, 62, -78, 46); c.quadraticCurveTo(-100, 20, -104, -26); };
    shape(vgrad(-26, 58, wood(.56), wood(.8)), hull); g.save(); g.beginPath(); hull(g); g.clip(); shape(null, c => [10, 22, 34, 46].forEach(y => { c.moveTo(-110, y - 10); c.quadraticCurveTo(0, y + 8, 90, y - 14); }), css(ABYSS, .7), 1.6);
    shape(css(ABYSS), blob([[-6, 20], [6, 10], [22, 16], [30, 30], [18, 40], [2, 36]])); shape(null, c => [6, 14, 22].forEach(x => { c.moveTo(x, 8); c.lineTo(x + 1, 42); }), wood(.72), 2.4); g.restore();
    shape(null, c => { c.moveTo(-104, -26); c.lineTo(-74, -26); c.lineTo(-70, -8); c.quadraticCurveTo(0, 6, 78, -12); }, wood(.3, .8), 2.4);
    [-88, -58, -36, 48].forEach((x, i) => { shine(i % 2 ? AQUA : MAUVE, x, 8, 16, .7); shape(css(i % 2 ? FOAM : SONG, .8), oval(x, i ? 9 : -8, 3.2), wood(.4), 1.4); });
  });
  melt(-125, 125, 1, 1, 1, .1);
});
const curtain = () => sprite('w-curtain', 120, 200, () => {  // light folded like cloth
  for (let i = 0; i < 40; i++) { const x = -58 + i * 2.95, f = i / 39, v = sin(PI * f) * (.3 + .5 * abs(sin(i * .55)) + .25 * rand(i)), l = 90 + 100 * abs(sin(i * .31 + 1)); g.fillStyle = vgrad(-100, -100 + l, css(mix(AQUA, FG, .35), .1 * v), css(mix(AQUA, VIOLET, .3), .7 * v), css(mix(VIOLET, STRAWBERRY, .4), .34 * v), css(VIOLET, 0)); g.fillRect(x - 1.6, -100, 3.3, l); }
});

/* a whale swimming along any path: way(q) is the point q px along it, her nose is at q, `belly` says on which side her belly is */
function whale(way, q, len, belly, tint, a, rich) {
  const spine = s => { const p = way(q - s * len), o = way(q - s * len - 3), d = hypot(p[0] - o[0], p[1] - o[1]) || 1, hx = (p[0] - o[0]) / d, hy = (p[1] - o[1]) / d, k = sin(T * 1.9 - s * 3.4) * s * s * len * .07; return [p[0] - hy * belly * k, p[1] + hx * belly * k, hx, hy]; };
  const girth = (s, v) => v < 0 ? v * (.27 * Math.pow(s, .46) * Math.pow(1 - s, 1.2) + .012) : v * (.47 * Math.pow(s, .55) * Math.pow(1 - s, 1.72) + .012);
  const pt = (s, v) => { const p = spine(s), w = girth(s, v) * len * belly; return [p[0] - p[3] * w, p[1] + p[2] * w]; };
  const off = (s, f, n) => { const p = spine(s); f *= len; n *= len * belly; return [p[0] + p[2] * f - p[3] * n, p[1] + p[3] * f + p[2] * n]; };   // a point f ahead of and n below the spine at s
  const S = rich ? [.012, .05, .11, .19, .28, .38, .48, .58, .68, .78, .88, .965] : [.015, .07, .17, .3, .44, .6, .78, .96], flow = (list, closed) => { const n = list.length; const e = list[n - 1], o = list[0]; closed ? g.moveTo((e[0] + o[0]) / 2, (e[1] + o[1]) / 2) : g.moveTo(...o); for (let i = closed ? 0 : 1; i < n; i++) { const p = list[i], z = list[i + 1] || (closed ? o : p); g.quadraticCurveTo(p[0], p[1], (p[0] + z[0]) / 2, (p[1] + z[1]) / 2); } if (closed) g.closePath(); };
  const f = sin(T * 1.9 - 3.6), body = [spine(0)].concat(S.map(s => pt(s, -1)), S.slice().reverse().map(s => pt(s, 1))), core = spine(.4);
  // flukes, seen a little from above
  const root = off(.955, 0, 0), L1 = off(.97, -.1, -.16 - .03 * f), L2 = off(.97, -.1, .15 - .03 * f), n1 = off(.97, -.045, 0), a1 = off(.97, .01, -.075), a2 = off(.97, .01, .07), b1 = off(.97, -.07, -.07), b2 = off(.97, -.07, .065);
  const fluke = c => { c.moveTo(root[0], root[1]); c.quadraticCurveTo(a1[0], a1[1], L1[0], L1[1]); c.quadraticCurveTo(b1[0], b1[1], n1[0], n1[1]); c.quadraticCurveTo(b2[0], b2[1], L2[0], L2[1]); c.quadraticCurveTo(a2[0], a2[1], root[0], root[1]); };
  const m = sin(T * 1.2) * .05, r0 = pt(.25, .5), r1 = pt(.34, .62), tip = off(.3, -.2 - m, .24 + m), c0 = off(.27, -.02, .2 + m), c1 = off(.33, -.08, .13), fin = c => { c.moveTo(r0[0], r0[1]); c.quadraticCurveTo(c0[0], c0[1], tip[0], tip[1]); c.quadraticCurveTo(c1[0], c1[1], r1[0], r1[1]); };
  g.lineCap = g.lineJoin = 'round'; let fill = css(tint, a);
  if (rich) { fill = g.createRadialGradient(core[0], core[1], len * .02, core[0], core[1], len * .5); fill.addColorStop(0, css(mix(mix(AQUA, VIOLET, .45), FG, .18), .74 * a)); fill.addColorStop(.5, css(mix(VIOLET, AQUA, .15), .72 * a)); fill.addColorStop(1, css(mix(MAUVE, VIOLET, .45), .74 * a)); }
  g.fillStyle = fill; g.beginPath(); fluke(g); g.fill(); if (rich) { g.strokeStyle = css(FOAM, .8 * a); g.lineWidth = 1.8 * u; g.stroke(); }
  g.fillStyle = fill; g.beginPath(); flow(body, true); g.fill();
  if (rich) [[14, .1], [5, .24], [1.8, .95]].forEach(([w, v]) => { g.strokeStyle = css(FOAM, v * a); g.lineWidth = w * u; g.stroke(); });
  // a paler belly, and the pleats of her throat
  if (rich) { const b = S.slice(1, 9); g.fillStyle = css(mix(FOAM, FG, .5), .17 * a); g.beginPath(); flow([pt(.012, .35)].concat(b.map(s => pt(s, lerp(.3, .96, s * s / .47))), b.slice().reverse().map(s => pt(s, .96))), true); g.fill(); }
  g.beginPath(); (rich ? [.42, .56, .69, .81, .91] : [.5, .72]).forEach((v, i) => flow((rich ? [.075 + i * .004, .13, .2, .28, .36, .45 - i * .02] : [.09, .2, .32, .42]).map(s => pt(s, v)))); g.strokeStyle = css(rich ? FG : mix(tint, FG, .3), (rich ? .5 : .4) * a); g.lineWidth = (rich ? 1.5 : 1.2) * u; g.stroke();
  const lip = [pt(.004, .3), pt(.06, .2), pt(.12, .2), pt(.165, .42)], eye = pt(.178, .12); g.beginPath(); g.moveTo(lip[0][0], lip[0][1]); g.bezierCurveTo(lip[1][0], lip[1][1], lip[2][0], lip[2][1], lip[3][0], lip[3][1]); g.strokeStyle = css(rich ? FG : mix(tint, FG, .4), (rich ? .8 : .5) * a); g.lineWidth = 2 * u; g.stroke();
  if (rich) { shine(FG, eye[0], eye[1], 15 * u, a * .8); shape(css(mix(VIOLET, INK, .7), a), oval(eye[0], eye[1], 7.4 * u)); shape(css(FG, a), oval(eye[0] - 2 * u, eye[1] - 2.6 * u, 2.7 * u)); const e = [pt(.15, .06), pt(.176, -.13), pt(.212, .08)]; shape(null, c => { c.moveTo(...e[0]); c.quadraticCurveTo(...e[1], ...e[2]); }, css(FG, .85 * a), 2 * u); shine(STRAWBERRY, ...pt(.2, .34), 22 * u, .55 * a); }
  else shape(css(ABYSS, a), oval(eye[0], eye[1], 2 * u));
  g.fillStyle = rich ? css(mix(VIOLET, FOAM, .42), .8 * a) : css(mix(tint, FG, .12), a); g.beginPath(); fin(g); g.fill(); if (rich) { g.strokeStyle = css(FOAM, .85 * a); g.lineWidth = 1.8 * u; g.stroke(); }
  if (rich) for (let i = 0; i < 26; i++) { const s = .05 + .84 * rand(i + 2), p = pt(s, lerp(-.86, .25, rand(i + 30))), z = .5 + .5 * sin(T * 2.6 + i * 2); stamp(mote(5), p[0], p[1], (.24 + .5 * z * rand(i)) * u * 1.5, a * (.35 + .6 * z)); }   // stars on her back
}

function seaMore(y0, y1, scroll, lvl) {
  if (!(lvl > 0)) return;
  const h = y1 - y0, A = i => clamp(lvl - i), G = i => clamp((lvl - i - 1) / 4), rising = (k, gap, pad, fn) => passing(y0, y1, scroll * k, gap * u, pad * u, false, fn);
  const wall = (i, x) => mod(i, 2) ? W - x * u : x * u, inward = i => mod(i, 2) ? -1 : 1; let a;
  // 8: an aurora hangs from the surface, and the plankton lights up
  if (a = A(7)) for (let i = 0; i < 5; i++) { const x = W * (-.02 + i * .26) + sin(T * .23 + i * 2) * 34 * u, k = W / 330, v = .5 + .22 * sin(T * .6 + i * 1.8); put(curtain(), x, y0 + h * .29, a * v * (i === 2 ? .6 : 1), k * (1.1 + .25 * sin(T * .31 + i)), 0, sin(T * .37 + i) * .3, h / 330 * (1 + .1 * sin(T * .4 + i))); }
  // 7: a whale goes by, very far away
  if (a = A(6)) { const len = W * .98, turnaround = W + len * 1.5, t = T * 25 * u + turnaround * .52, n = floor(t / turnaround), s = mod(n, 2) ? -1 : 1, y = y0 + h * (.24 + .3 * rand(n + 3)); whale(q => [s > 0 ? q : W - q, y + sin(q * .0085 / u + n) * 26 * u], t - n * turnaround, len, s, mix(mix(VIOLET, MAUVE, .25), INK, .32), a * .5, false); }
  // 6: a ship that sank a long time ago
  if (a = A(5)) rising(.24, 640, 420, (i, y) => { const s = inward(i), k = u * 1.24; put(wreck(), wall(i, 104), y + 260 * u, a * .72, s * k, 0, 0, k); });
  // 5: an arch of broken columns to swim through
  if (a = A(4)) rising(.38, 620, 420, (i, y) => stamp(ruin(), W / 2, y + 90 * u, W / 236, a * .62));
  // 1: a school of small fish that turns all together
  if (a = A(0)) { const n = 24 + 18 * G(0), way = (t, j) => [W * (.5 + .5 * sin(t * .29 + .4)) + ((rand(j) - .5) * 150 + sin(t * .9 + j) * 9) * u, y0 + h * (.4 + .2 * sin(t * .47 + 2)) + ((rand(j + 50) - .5) * 104 + cos(t * 1.1 + j * 2) * 8) * u]; for (let j = 0; j < n; j++) { const t = T - rand(j + 20) * .8, p = way(t, j), o = way(t - .12, j), d = Math.atan2(p[1] - o[1], p[0] - o[0]); stamp(fish(mod(round(d / TAU * TURNS), TURNS)), p[0], p[1], u * (.6 + .5 * rand(j + 9)), a * clamp(n - j) * (.36 + .26 * rand(j + 70)) * (.6 + .4 * edge(p[0]))); } }
  // 4: jellyfish, beating slowly
  if (a = A(3)) rising(.5, 188, 170, (i, y) => { const n = mod(i, 3), b = T * 1.8 + i * 2.3, z = sin(b), x = wall(i, 66 + 44 * rand(i + 2)) + sin(T * .4 + i) * 12 * u, k = u * (.52 + .32 * rand(i)) * (1 + .15 * G(3)), v = a * share(i, G(3), 2), lift = y - sin(b - .6) * 7 * u; shine([STRAWBERRY, VIOLET, AQUA][n], x, lift, 74 * k, v * (.3 + .08 * z)); put(trails(n), x, lift + 86 * k, v * .56, k * (.86 - .1 * z), 0, k * sin(T * .8 + i) * .2, k * (1 + .1 * z)); put(bell(n), x, lift, v * .62, k * (1 - .1 * z), 0, 0, k * (1 + .11 * z)); });
  // 3: anemones on the walls
  if (a = A(2)) rising(.85, 168, 130, (i, y) => { const s = inward(i), k = u * (.7 + .3 * rand(i + 1)) * (1 + .2 * G(2)), v = a * share(i, G(2), 2) * .82, x = wall(i, 26 * k / u), r = s * 1.05; for (let n = 0; n < 3; n++) { const w = n < 2 ? sin(T * 1.2 + i + n * 1.4) * .16 : 0, c = cos(r) * k, d = sin(r) * k, m = [2, 0, 1][n]; put(anemone(m), x + (m < 2 ? c * w * -16 : 0), y + 40 * u + (m < 2 ? d * w * -16 : 0), v, c, d, -d - c * w, c - d * w); } });
  // 2: two tall columns of bubbles
  if (a = A(1)) for (let c = 0; c < 3; c++) { const n = 9 + 6 * G(1), v = c < 2 ? 1 : G(1), x0 = W * [.17, .85, .69][c]; if (v) for (let j = 0; j < n; j++) { const f = mod(j * .618 + T * (.1 + .04 * rand(j)) + scroll * -.0002, 1), y = y1 + 20 * u - f * (h + 40 * u), r = .24 + .5 * rand(j + c * 20) * (.5 + .7 * f); stamp(bubble(), x0 + sin(f * 9 + T * .9 + c * 2 + j) * (7 + 13 * f) * u, y, r * u, a * v * clamp(n - j) * .62 * min(1, f * 6)); } }
  if (a = A(7)) for (let i = 0; i < 32; i++) { const x = W * mod(rand(i) + sin(T * .13 + i) * .06, 1), y = y0 + mod(rand(i + 40) * h + scroll * (.3 + .3 * rand(i + 5)), h), z = .5 + .5 * sin(T * 1.7 + i * 2.1); shine([AQUA, MAUVE, VIOLET, FOAM][i % 4], x, y, (5 + 9 * rand(i + 8)) * u, a * (.2 + .6 * z) * edge(x)); }
}

/* ---------- a visit to the other world, in the girl's own coordinates ---------- */
function crossing(girl) {
  g.lineCap = 'round';
  if (girl === 'alice') {                                     // a glass bowl on a brass collar
    const x = 0, y = -63, r = 53, q = g.createRadialGradient(x - 14, y - 16, 10, x, y, r); q.addColorStop(0, css(FOAM, 0)); q.addColorStop(.72, css(FOAM, .07)); q.addColorStop(1, css(FOAM, .34));
    shape(q, oval(x, y, r), css(mix(FOAM, FG, .5), .85), 2.2);
    shape(null, c => c.arc(x, y, r - 6, PI * 1.08, PI * 1.42), css(FG, .9), 4.4); shape(null, c => c.arc(x, y, r - 6, PI * 1.49, PI * 1.54), css(FG, .9), 4.4); shape(null, c => c.arc(x, y, r - 5, .12, .8), css(SONG, .55), 3);
    shape(css(FG, .16), c => { c.moveTo(17, -111); c.quadraticCurveTo(42, -98, 47, -70); c.quadraticCurveTo(34, -88, 17, -111); });
    shape(vgrad(-26, -8, css(mix(GOLD, FG, .5)), css(TANGERINE), css(mix(TANGERINE, INK, .45))), c => { c.moveTo(-28, -23); c.quadraticCurveTo(0, -13, 28, -23); c.lineTo(31, -13); c.quadraticCurveTo(0, -1, -31, -13); c.closePath(); }, css(mix(TANGERINE, INK, .55)), 1);
    shape(null, c => { c.moveTo(-26, -20.5); c.quadraticCurveTo(0, -11, 26, -20.5); }, css(FG, .7), 1.4); shape(css(mix(TANGERINE, INK, .5)), c => [[-21, -14], [0, -9.4], [21, -14]].forEach(p => { c.moveTo(p[0] + 2, p[1]); c.arc(p[0], p[1], 2, 0, TAU); }));
    for (let i = 0; i < 3; i++) { const f = mod(T * .42 + i * .37, 1); stamp(bubble(), 38 + i * 5 + sin(T * 2.4 + i * 2 + f * 5) * 5, -40 - f * 96, (.2 + .16 * f) * (1 + i * .25), min(1, f * 5) * (1 - f)); }
  } else {                                                    // a sphere of her own sea, trembling
    const R = 122, y = 6, ring = Array.from({ length: 18 }, (_, i) => { const w = i / 18 * TAU, r = R * 1.026 + sin(T * 1.9 - w * 2) * 2.6 + sin(T * 3.3 + w * 3) * 1.7 + sin(T * 5.2 - w * 5) * .7; return [cos(w) * r, y + sin(w) * r]; });
    const q = g.createRadialGradient(-26, y - 34, 14, 0, y, R + 6); q.addColorStop(0, css(LILAC, .03)); q.addColorStop(.66, css(VIOLET, .12)); q.addColorStop(.9, css(mix(VIOLET, AQUA, .4), .3)); q.addColorStop(1, css(FOAM, .5));
    shape(q, blob(ring), css(mix(FOAM, FG, .4), .9), 2.4);
    const w = sin(T * 1.7) * .05; shape(null, c => c.arc(0, y, R - 13, PI * 1.1 + w, PI * 1.4 + w), css(FG, .85), 6); shape(null, c => c.arc(0, y, R - 13, PI * 1.45 + w, PI * 1.485 + w), css(FG, .85), 6); shape(null, c => c.arc(0, y, R - 10, .25 - w, 1.05 - w), css(SONG, .6), 4); shape(null, c => c.arc(0, y, R - 19, .5 - w, .85 - w), css(SONG, .4), 2.4);
    for (let i = 0; i < 7; i++) { const f = mod(T * .2 + i * .29, 1), s = i % 2 ? 1 : -1; stamp(bubble(), s * (58 + 26 * rand(i)) * sin(PI * lerp(.18, .82, f)) + sin(T * 2 + i) * 4, y + 78 - f * 150, .16 + .2 * rand(i + 4), min(1, f * 6, (1 - f) * 6) * .9); }
    for (let i = 0; i < 3; i++) { const b = T * 1.3 + i * 2.1, p = R + 13 + sin(b) * 5; stamp(bubble(), cos(b * .3 + i * 2) * p, y + sin(b * .3 + i * 2) * p, .24 - i * .04, .8); }   // drops that will not leave her
  }
}

/* ---------- the great powers, behind the girl ---------- */
const rays = () => sprite('w-rays', 240, 240, () => {
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, w = i % 2 ? .055 : .11; g.fillStyle = css(i % 2 ? GOLD : mix(TANGERINE, GOLD, .3), i % 2 ? .6 : .8); g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a - w) * 124, sin(a - w) * 124); g.lineTo(cos(a + w) * 124, sin(a + w) * 124); g.fill(); }
  g.globalCompositeOperation = 'destination-in'; const q = g.createRadialGradient(0, 0, 0, 0, 0, 120); q.addColorStop(0, css(FG, 1)); q.addColorStop(.35, css(FG, .5)); q.addColorStop(1, css(FG, 0)); g.fillStyle = q; g.fillRect(-120, -120, 240, 240);
});
function powerAlice(x, y, k, age, y0 = 0, y1 = H) {
  if (!(k > 0)) return;
  const h = y1 - y0, wide = 1 - Math.exp(-age * 1.5), far = hypot(W, h), n = 50, spin = age * 1.15 + 2.2 * wide, add = g.globalCompositeOperation;
  g.fillStyle = css(DUSK, .6 * k); g.fillRect(-2, y0, W + 4, h);
  g.globalCompositeOperation = 'lighter'; turn(rays(), x, y, far / 130, age * .22, .34 * k); turn(rays(), x, y, far / 165, 1 - age * .31, .26 * k); shine(TANGERINE, x, y, W * .8, .5 * k); g.globalCompositeOperation = add;
  // the deck: a funnel of cards, wider and wider, from behind her to in front of the screen
  for (const front of [0, 1]) {
    g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const f = mod(i / 4 + age * .2 + front * .1, 1), r = W * (.16 + .56 * f) * wide, a0 = spin * 1.3 + i * 2 + front * PI; shape(null, c => c.ellipse(x, lerp(y + h * .4, y - h * .62, f), r, r * .27, -.06, front ? .2 : PI + .2, (front ? PI : TAU) - .5 * abs(sin(a0))), css(mix(GOLD, FG, .3), .34 * k * sin(PI * f)), (1 + 5 * f) * u); }
    for (let i = 0; i < n; i++) {
      const f = mod(i / n + age * .085, 1), a = i * 2.39996 + spin * (1.5 - .6 * f), z = sin(a); if (z > 0 !== !!front) continue;
      const r = W * (.2 + .42 * f + .1 * rand(i)) * wide, px = x + cos(a) * r, py = lerp(y, lerp(y + h * .56, y - h * .6, f), wide) + z * r * .27, t = age * (2 + 2 * rand(i + 4)) + i, c = cos(t), mid = .34 + .66 * clamp(abs(px - x) / (W * .34));
      if (px < -60 || px > W + 60 || py < y0 - 60 || py > y1 + 60) continue;
      turn(card(c > 0 ? i % 12 : 12, front ? .2 : .46), px, py, u * (.72 + .42 * z + .5 * f * (front ? 1 : .3)), sin(t * .6 + i) * .9 + cos(a) * .4, k * min(1, sin(PI * f) * 3) * (front ? mid * .92 : .8), max(.05, abs(c)));
    }
  }
}
const billow = (y, end, amp, len, t, c0, c1, line) => {           // one wall of water, from its crest down to the end
  g.beginPath(); g.moveTo(-6, end + 6); const n = 9, p = i => [-6 + i * (W + 12) / n, y + (sin(i * len + t) + .5 * sin(i * len * 2.3 - t * 1.4)) * amp]; g.lineTo(...p(0)); for (let i = 0; i < n; i++) { const a = p(i), b = p(i + 1); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.lineTo(...p(n)); g.lineTo(W + 6, end + 6); g.closePath();
  g.fillStyle = vgrad(y - amp, end, c0, c1); g.fill(); g.strokeStyle = line; g.lineWidth = 2.4 * u; g.stroke();
};
function powerAriel(x, y, k, age, y0 = 0, y1 = H) {
  if (!(k > 0)) return;
  const h = y1 - y0, Y = f => y0 + h * f, rise = 1 - Math.exp(-age * 1.1), add = g.globalCompositeOperation;
  g.fillStyle = css(ABYSS, .62 * k); g.fillRect(-2, y0, W + 4, h);
  billow(Y(lerp(1.05, .07, rise)), y1, 13 * u, .9, age * 1.3, css(mix(AQUA, VIOLET, .4), .4 * k), css(mix(VIOLET, STRAWBERRY, .2), .14 * k), css(FOAM, .7 * k));
  g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) put(curtain(), W * (.08 + i * .28) + sin(age * .7 + i * 2) * 26 * u, Y(.42), k * rise * (.3 + .14 * sin(age * 1.3 + i * 2)), W / 230, 0, sin(age * .5 + i) * .25, h / 210); shine(mix(VIOLET, AQUA, .4), W / 2, Y(.5), h * .62, .34 * k); g.globalCompositeOperation = add;
  // the whale: straight up out of the deep on the left, then over and round behind her
  const rx = min(W * .36, h * .36), ry = min(h * .25, W * .5), cx = W * .5, cy = Y(.47), per = (rx + ry) * .5, way = q => q < 0 ? [cx - rx, cy - q] : [cx - cos(q / per) * rx, cy - sin(q / per) * ry], len = min(h * 1.02, W * 1.58);
  whale(way, -h * .55 + len * .75 * (1 - Math.exp(-age * .9)) + age * len * .135, len, 1, VIOLET, k, true);
  // rings of song
  g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const b = age * .42 - i / 5, f = mod(b, 1); if (b < 0) continue; const r = (40 + 330 * f) * u; shape(null, oval(x, y, r, r * .94), css(i % 2 ? SONG : FOAM, (1 - f) * .6 * k), (1.2 + 4 * (1 - f)) * u); }
  billow(Y(lerp(1.1, .8, rise)), y1, 9 * u, 1.2, -age * 1.7, css(mix(VIOLET, AQUA, .3), .55 * k), css(mix(VIOLET, INK, .3), .5 * k), css(SONG, .6 * k));
}
const halo = () => sprite('w-halo', 200, 200, () => { const q = g.createRadialGradient(0, 0, 40, 0, 0, 100), c = mix(GOLD, MAUVE, .5); q.addColorStop(0, css(c, 0)); q.addColorStop(.62, css(c, .22)); q.addColorStop(.8, css(mix(c, FG, .5), .85)); q.addColorStop(.86, css(c, .4)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.fillRect(-100, -100, 200, 200); });
function shockwave(x, y, p) {
  if (!(p > 0 && p < 1)) return; const far = hypot(W, H) * .72, e = 1 - Math.pow(1 - p, 3), f = 1 - p, r2 = far * (1 - Math.pow(1 - clamp((p - .12) / .88), 3)) * .82;
  shine(FG, x, y, far * .5 * (.3 + e), f * f * .9); stamp(halo(), x, y, far * e / 80, f * .9);
  shape(null, oval(x, y, far * e), css(FG, f), (2 + 9 * f) * u); shape(null, oval(x, y, r2), css(mix(GOLD, MAUVE, .5), f * .85), (1 + 6 * f) * u);
}
return { wonderMore, seaMore, crossing, powerAlice, powerAriel, shockwave };
})();
