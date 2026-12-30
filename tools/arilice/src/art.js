/* ---------- colour: everything is a token, or a mix of two tokens ---------- */
const rootStyle = getComputedStyle(document.documentElement);
const token = name => {
  const h = rootStyle.getPropertyValue('--' + name).trim();
  return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

const INK = token('bg'), FG = token('fg'), MUTED = token('fg-muted');
const MINT = token('mint'), VIOLET = token('violet'), TANGERINE = token('tangerine'), FIRE = token('firetruck');
const AQUA = token('aqua'), STRAWBERRY = token('strawberry'), MAGNESIUM = token('magnesium');
const MAUVE = mix(STRAWBERRY, FG, .52);            // Ariel's pink
const GOLD = mix(TANGERINE, FG, .42);
const CLEMENTINE = mix(TANGERINE, FIRE, .12);
const NOTE_COLOURS = [MINT, AQUA, VIOLET, MAUVE, STRAWBERRY, TANGERINE, MAGNESIUM]; // do re mi fa so la ti

const SKINS = (() => {
  const warm = (t, dark) => mix(mix(mix(FG, TANGERINE, t), STRAWBERRY, .06), INK, dark);
  return [warm(.28, 0), warm(.46, .1), warm(.6, .32), warm(.7, .56)];
})();
const HAIRS = {
  alice: [mix(TANGERINE, INK, .66), mix(TANGERINE, FG, .42), mix(TANGERINE, INK, .84), mix(mix(TANGERINE, FIRE, .5), INK, .42)],
  ariel: [mix(VIOLET, INK, .42), mix(TANGERINE, INK, .66), mix(TANGERINE, INK, .84), mix(TANGERINE, FG, .42)],
};
const HATS = ['none', 'santa', 'antlers', 'crown', 'tophat'];

/* ---------- small drawing kit ---------- */
let g; // the 2D context everything draws into
const TAU = Math.PI * 2;
const { sin, cos, min, max, abs, PI, hypot, floor, round } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const outBack = t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
const rand = seed => { const x = sin(seed * 127.1 + 311.7) * 43758.5453; return x - floor(x); };

function shape(fill, path, stroke, width) {
  g.beginPath(); path(g);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width || 2; g.stroke(); }
}
const oval = (x, y, rx, ry = rx, rot = 0) => c => c.ellipse(x, y, abs(rx), abs(ry), rot, 0, TAU);
const poly = pts => c => { pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
const box = (x, y, w, h, r = 6) => c => {
  r = min(r, w / 2, h / 2);
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
};
const star = (x, y, R, r, n = 5, rot = -PI / 2) => c => {
  for (let i = 0; i < n * 2; i++) {
    const a = rot + i * PI / n, q = i % 2 ? r : R;
    i ? c.lineTo(x + cos(a) * q, y + sin(a) * q) : c.moveTo(x + cos(a) * q, y + sin(a) * q);
  }
  c.closePath();
};
const heart = (x, y, s) => c => {
  c.moveTo(x, y + s * .9);
  c.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .8, y - s * 1.1, x, y - s * .35);
  c.bezierCurveTo(x + s * .8, y - s * 1.1, x + s * 1.5, y - s * .1, x, y + s * .9);
  c.closePath();
};
/* smooth closed curve through points */
const blob = pts => c => {
  const n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let p = m(pts[n - 1], pts[0]); c.moveTo(p[0], p[1]);
  for (let i = 0; i < n; i++) { p = m(pts[i], pts[(i + 1) % n]); c.quadraticCurveTo(pts[i][0], pts[i][1], p[0], p[1]); }
  c.closePath();
};
/* a ribbon with a width at each point: hair, arms, tails, stems */
function tube(pts, widths, fill) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], d = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, w = widths[i] / 2;
    L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); R.unshift([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  const all = L.concat(R);
  shape(fill, c => {
    c.moveTo(all[0][0], all[0][1]);
    for (let i = 1; i < all.length - 1; i++) c.quadraticCurveTo(all[i][0], all[i][1], (all[i][0] + all[i + 1][0]) / 2, (all[i][1] + all[i + 1][1]) / 2);
    c.lineTo(all[all.length - 1][0], all[all.length - 1][1]); c.closePath();
  });
}
const curve = (x0, y0, x1, y1, x2, y2, n = 7) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1), u = 1 - t;
  return [u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2];
});
const vgrad = (y0, y1, ...stops) => {
  const q = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => q.addColorStop(i / (stops.length - 1), c)); return q;
};
function at(x, y, s, rot, fn) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (s !== 1) g.scale(s, s); fn(); g.restore(); }

/* a round window: what is in it is drawn on a small canvas of its own and cut there. Cut on the big picture, it costs a whole screen on an iPhone */
const panes = {};
function pane(name, x, y, r, draw) {
  const c = panes[name] = panes[name] || document.createElement('canvas'), k = canvas.scale || 2, n = Math.ceil(r * k) * 2 + 2, keep = g; if (c.width !== n) c.width = c.height = n;
  g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.save(); g.setTransform(k, 0, 0, k, n / 2, n / 2); draw(); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; shape(css(FG), oval(0, 0, r)); g.restore(); g = keep; g.drawImage(c, x - n / 2 / k, y - n / 2 / k, n / k, n / k);
}
/* sprites drawn once, then stamped */
let spriteScale = 2; const sprites = new Map();
function sprite(key, w, h, draw) {
  let s = sprites.get(key);
  if (!s) {
    s = document.createElement('canvas'); s.width = Math.ceil(w * spriteScale); s.height = Math.ceil(h * spriteScale);
    const keep = g; g = s.getContext('2d'); g.scale(spriteScale, spriteScale); g.translate(w / 2, h / 2); draw(); g = keep;
    s.w = w; s.h = h; sprites.set(key, s);
  }
  return s;
}
const stamp = (s, x, y, k = 1, a = 1) => {
  if (a <= 0) return; const o = g.globalAlpha; g.globalAlpha = o * a;
  g.drawImage(s, x - s.w * k / 2, y - s.h * k / 2, s.w * k, s.h * k); g.globalAlpha = o;
};
const glow = c => sprite('glow' + css(c), 128, 128, () => {
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 64);
  q.addColorStop(0, css(c, .9)); q.addColorStop(.25, css(c, .42)); q.addColorStop(.6, css(c, .1)); q.addColorStop(1, css(c, 0));
  g.fillStyle = q; g.fillRect(-64, -64, 128, 128);
});
const shine = (c, x, y, r, a = 1) => stamp(glow(c), x, y, r / 64, a);

/* ---------- faces, shared by both girls ---------- */
const HEAD = { x: 0, y: -58, rx: 35, ry: 32 };
function face(o, skin) {
  const { x, y, rx, ry } = HEAD, look = o.look || 0, up = o.gaze || 0, t = o.t || 0;
  shape(css(skin), oval(x, y, rx, ry));
  const blink = o.blink !== undefined ? o.blink : ((t * .31 + (o.seed || 0)) % 1 > .965 ? .1 : 1);
  const night = mix(INK, VIOLET, .14);
  for (const s of [-1, 1]) {
    const ex = x + s * 13.5 + look * 3, ey = y + 5 + up * 2;
    shape(css(STRAWBERRY, .32), oval(x + s * 22 + look * 2, y + 15, 6.4, 4));
    if (o.mood === 'joy' && blink === 1) {                                   // laughing eyes
      g.lineCap = 'round'; shape(null, c => { c.moveTo(ex - 6, ey + 2); c.quadraticCurveTo(ex, ey - 7, ex + 6, ey + 2); }, css(night), 3);
      continue;
    }
    shape(css(night), oval(ex, ey, 6, 8 * blink));
    if (blink === 1) {
      shape(css(mix(s && o.iris || VIOLET, FG, .15), .75), oval(ex, ey + 3.4, 3.9, 3.6));
      shape(css(FG), oval(ex - 1.8 + look, ey - 3, 2.3)); shape(css(FG, .85), oval(ex + 2.3, ey + 2.6, 1.1));
    }
    g.lineCap = 'round';
    shape(null, c => { c.moveTo(ex + s * 5, ey - 5 * blink); c.lineTo(ex + s * 8.4, ey - 7.6 * blink); }, css(night), 2);
    shape(null, c => { c.moveTo(ex - 4.6, ey - 12.5 - up); c.quadraticCurveTo(ex, ey - 15 - up, ex + 4.6, ey - 12.5 - up); }, css(mix(skin, INK, .5), .8), 1.8);
  }
  const mx = x + look * 2, my = y + 16.5;
  if (o.mood === 'oops') shape(css(mix(FIRE, INK, .5)), oval(mx, my + 1.5, 3.6, 4.6));
  else if (o.mood === 'joy' || o.mood === 'sing') {
    const h = o.mood === 'sing' ? 5 + 2.4 * sin(t * 9) : 7;
    shape(css(mix(FIRE, INK, .55)), c => { c.moveTo(mx - 7, my - 1); c.quadraticCurveTo(mx, my + 1.5, mx + 7, my - 1); c.quadraticCurveTo(mx + 5, my + h, mx, my + h); c.quadraticCurveTo(mx - 5, my + h, mx - 7, my - 1); });
    shape(css(mix(STRAWBERRY, FG, .35)), oval(mx, my + h - 2, 3.2, 1.7));
  } else { g.lineCap = 'round'; shape(null, c => { c.moveTo(mx - 5.5, my); c.quadraticCurveTo(mx, my + 5, mx + 5.5, my); }, css(mix(FIRE, INK, .45)), 2.3); }
}

function hat(kind, t = 0) {
  const y = HEAD.y - HEAD.ry;
  if (kind === 'santa') {
    const s = sin(t * 2.2) * 3;
    shape(css(FIRE), c => { c.moveTo(-31, y + 13); c.bezierCurveTo(-30, y - 18, -4, y - 40, 22, y - 30); c.bezierCurveTo(38, y - 24, 44 + s, y - 8, 46 + s, y + 3); c.bezierCurveTo(36, y - 8, 28, y - 8, 31, y + 13); c.closePath(); });
    shape(css(mix(FIRE, INK, .3), .7), c => { c.moveTo(12, y - 28); c.bezierCurveTo(30, y - 26, 41 + s, y - 10, 46 + s, y + 3); c.bezierCurveTo(36, y - 8, 28, y - 8, 27, y + 4); c.bezierCurveTo(26, y - 14, 20, y - 22, 12, y - 28); });
    shape(css(FG), blob([[-36, y + 8], [-20, y + 2], [0, y], [20, y + 2], [36, y + 8], [36, y + 19], [18, y + 13], [0, y + 11], [-18, y + 13], [-36, y + 19]]));
    shape(css(FG), oval(47 + s, y + 7, 8));
  } else if (kind === 'antlers') {
    for (const s of [-1, 1]) {
      const c1 = css(mix(TANGERINE, INK, .42)); g.lineCap = 'round'; g.lineJoin = 'round';
      shape(null, c => { c.moveTo(s * 13, y + 5); c.quadraticCurveTo(s * 18, y - 16, s * 31, y - 28); c.moveTo(s * 19, y - 11); c.quadraticCurveTo(s * 30, y - 11, s * 37, y - 17); c.moveTo(s * 24, y - 21); c.quadraticCurveTo(s * 20, y - 30, s * 21, y - 36); }, c1, 6.5);
    }
    shape(css(FIRE), oval(0, y + 1, 6.5)); shape(css(FG, .8), oval(-2, y - 1, 1.8));
    shape(css(mix(MINT, INK, .3)), c => { c.ellipse(-11, y + 3, 8, 4, .35, 0, TAU); c.ellipse(11, y + 3, 8, 4, -.35, 0, TAU); });
  } else if (kind === 'crown') {
    shape(vgrad(y - 24, y + 8, css(mix(TANGERINE, FG, .5)), css(TANGERINE)), c => { c.moveTo(-23, y + 7); c.lineTo(-27, y - 16); c.lineTo(-13, y - 5); c.lineTo(0, y - 24); c.lineTo(13, y - 5); c.lineTo(27, y - 16); c.lineTo(23, y + 7); c.quadraticCurveTo(0, y - 1, -23, y + 7); });
    [[-27, -17, AQUA], [0, -25, STRAWBERRY], [27, -17, MINT]].forEach(p => { shape(css(p[2]), oval(p[0], y + p[1], 4.4)); shape(css(FG, .8), oval(p[0] - 1.2, y + p[1] - 1.4, 1.3)); });
    [-12, 0, 12].forEach(x => shape(css(FIRE), oval(x, y + 1 - (x ? 0 : 1.5), 2.6)));
  } else if (kind === 'tophat') {
    at(6, y + 4, 1, .13, () => {
      shape(css(mix(VIOLET, INK, .5)), c => { c.moveTo(-18, 0); c.bezierCurveTo(-17, -16, -25, -32, -23, -40); c.quadraticCurveTo(0, -46, 23, -40); c.bezierCurveTo(25, -32, 17, -16, 18, 0); c.closePath(); });
      shape(css(mix(VIOLET, INK, .25)), oval(0, -40.5, 23, 4.6));
      shape(css(FIRE), poly([[-18.6, -3], [-19.4, -13], [19.4, -13], [18.6, -3]]));
      shape(css(mix(VIOLET, INK, .38)), oval(0, 0, 31, 6));
      at(-12, -14, 1, -.3, () => { shape(css(mix(MINT, INK, .25)), c => { c.ellipse(-6, 0, 8, 4, .5, 0, TAU); c.ellipse(5, -3, 8, 4, -.9, 0, TAU); }); [[-1, 0], [3, 4], [-3, 5]].forEach(p => shape(css(FIRE), oval(p[0], p[1], 2.8), css(FG, .5), .6)); });
    });
  }
}

function strands(list, colour, light) {
  list.forEach(s => tube(curve(...s.p, 8), [.86, 1, .98, .9, .76, .56, .32, .04].map(k => k * s.w), css(s.lit ? light : colour)));
}

/* ---------- Alice: an orange dress, a rabbit hole, a Christmas clementine ---------- */
function drawAlice(o) {
  const t = o.t || 0, f = o.fall || 0, look = o.style || {}, skin = SKINS[look.skin || 0], hair = HAIRS.alice[look.hair || 0];
  const lite = mix(hair, TANGERINE, .3), hy = HEAD.y, sway = sin(t * 2.1) * 4, dark = mix(TANGERINE, INK, .3);
  // long hair, lifted by the fall
  const back = [];
  for (let i = 0; i < 9; i++) {
    const a = lerp(-1, 1, i / 8), k = sin(t * 3 + i * 1.7) * 5;
    const x0 = a * 27, y0 = hy - 6 + abs(a) * 6;
    const side = a < 0 ? -1 : 1, q = abs(a), down = [a * 47 + sway * (1 + q), hy + 78 - q * 20];
    const up = [side * (46 + 34 * q) + k, hy - 58 + q * 46 + k * .6], bow = [side * (34 + 44 * q), hy + 6 + q * 22];
    const tip = [lerp(down[0], up[0], f), lerp(down[1], up[1], f)], bend = [lerp(a * 50, bow[0], f), lerp(hy + 26, bow[1], f)];
    back.push({ p: [x0, y0, bend[0], bend[1], tip[0], tip[1]], w: lerp(21, 24, f), lit: i % 3 === 1 });
  }
  strands(back, hair, mix(hair, lite, .5));
  shape(css(hair), oval(0, hy - 3, 39, 37));

  // legs: striped stockings and boots
  for (const s of [-1, 1]) {
    const kick = f ? sin(t * 5 + s * 1.6) * 6 : (o.hop || 0) * s * 2, x = s * 11, foot = [x + s * 3 + kick, 72 - abs(kick) * .4];
    const leg = curve(x, 26, x + s * 1, 48, foot[0], foot[1], 9);
    tube(leg, leg.map(() => 10.5), css(FG));
    for (let i = 1; i < 8; i += 2) tube([leg[i], leg[i + 1]], [10.6, 10.6], css(TANGERINE));
    at(foot[0], foot[1], 1, kick * .02, () => {
      shape(css(mix(VIOLET, INK, .3)), c => { c.moveTo(-6.5, -4); c.lineTo(6.5, -4); c.bezierCurveTo(7 + s * 2, 2, 9 + s * 4, 4, 8 + s * 4, 9); c.quadraticCurveTo(0, 12, -8 + s * 4, 9); c.bezierCurveTo(-9 + s * 4, 4, -7 + s * 2, 2, -6.5, -4); });
      shape(css(mix(VIOLET, FG, .45)), oval(s * 1, 1, 1.7));
    });
  }
  // dress: opens like a parachute when she falls
  const w = lerp(44, 56, f) + sin(t * 4) * f * 2, hem = lerp(36, 26, f), dome = lerp(0, 9, f);
  const skirt = c => {
    c.moveTo(-13, -25); c.bezierCurveTo(-15, -12, -13, -6, -14, 0);
    c.bezierCurveTo(-24 - dome, 4 - dome, -w - 1, hem - 24, -w, hem);
    for (let i = 0; i < 6; i++) { const x0 = lerp(-w, w, i / 6), x1 = lerp(-w, w, (i + 1) / 6), b = 5 * sin((i + .5) / 6 * PI); c.quadraticCurveTo((x0 + x1) / 2, hem + 9 + b, x1, hem + (i < 5 ? 4 * sin((i + 1) / 6 * PI) : 0)); }
    c.bezierCurveTo(w + 1, hem - 24, 24 + dome, 4 - dome, 14, 0); c.bezierCurveTo(13, -6, 15, -12, 13, -25); c.closePath();
  };
  at(0, 5, 1, 0, () => shape(css(mix(FG, TANGERINE, .12)), skirt));
  shape(vgrad(-25, hem + 8, css(mix(TANGERINE, FG, .12)), css(TANGERINE), css(CLEMENTINE), css(dark)), skirt);
  const hemAt = X => { const q = clamp((X / w + 1) * 3, 0, 5.99), i = floor(q), r = q - i, edge = j => hem + (j % 6 ? 4 * sin(j / 6 * PI) : 0); return (1 - r) * (1 - r) * edge(i) + 2 * r * (1 - r) * (hem + 9 + 5 * sin((i + .5) / 6 * PI)) + r * r * edge(i + 1); };
  g.lineCap = 'round'; [-.62, -.3, .3, .62].forEach(a => shape(null, c => { c.moveTo(a * 18, 2); c.quadraticCurveTo(a * w * .9, hem * .4, a * w * 1.08, hemAt(a * w * 1.08) - 1.4); }, css(dark, .55), 2.4));   // each fold ends at the hem: nothing to cut off
  // apron with a clementine on the pocket
  shape(css(FG), c => { c.moveTo(-9, -20); c.quadraticCurveTo(0, -17, 9, -20); c.lineTo(11, 0); c.bezierCurveTo(20 + dome * .5, 6, 26, hem - 20, 25, hem - 10); for (let i = 0; i < 4; i++) { const x1 = 25 - (i + 1) * 12.5; c.quadraticCurveTo(x1 + 6.2, hem - 1, x1, hem - (i < 3 ? 6 : 10)); } c.bezierCurveTo(-26, hem - 20, -20 - dome * .5, 6, -11, 0); c.closePath(); });
  shape(css(mix(TANGERINE, INK, .12)), box(-14, -3, 28, 6, 3));
  at(0, hem * .5 + 1, .42, 0, () => clementine());
  // arms
  for (const s of [-1, 1]) {
    const wave = o.wave && s > 0 ? -1 : f, h = [lerp(s * 34, s * 45, abs(wave)), lerp(9, -30, abs(wave)) + (wave ? sin(t * (o.wave ? 9 : 3) + s) * 5 : sin(t * 2 + s) * 1.5)];
    const arm = curve(s * 17, -15, s * 31, lerp(-7, -12, abs(wave)), h[0], h[1], 7);
    tube(arm, [9, 9, 8.6, 8, 7.6, 7.4, 7.2], css(mix(skin, INK, .05))); shape(css(skin), oval(h[0], h[1], 5.2));
    shape(css(mix(TANGERINE, FG, .16)), oval(s * 18.5, -16.5, 10.5, 9.6)); shape(css(FG), oval(s * 24, -11, 3.2, 5.4, s * .7));
  }
  shape(css(FG), c => { c.ellipse(-7.5, -25, 9, 4.8, .35, 0, TAU); c.ellipse(7.5, -25, 9, 4.8, -.35, 0, TAU); });
  // head
  face({ ...o, iris: mix(MINT, INK, .1) }, skin);
  for (const s of [-1, 1]) {
    const k = f * 10; strands([{ p: [s * 32, hy - 10, s * (39 + k * .3), hy + 6 - k, s * (34 + k), hy + 24 - k * 2.4], w: 11 }], hair);
  }
  shape(css(hair), c => {
    c.moveTo(-36.5, hy + 1); c.bezierCurveTo(-40, hy - 42, 40, hy - 42, 36.5, hy + 1);
    c.quadraticCurveTo(33, hy - 9, 27, hy - 12); c.quadraticCurveTo(20, hy - 7, 14, hy - 8); c.quadraticCurveTo(12, hy - 13, 9, hy - 15);
    c.quadraticCurveTo(3, hy - 6, -5, hy - 7); c.quadraticCurveTo(-8, hy - 11, -9, hy - 14); c.quadraticCurveTo(-16, hy - 5, -26, hy - 7); c.quadraticCurveTo(-33, hy - 7, -36.5, hy + 1);
  });
  g.lineCap = 'round'; shape(null, c => { c.moveTo(-24, hy - 20); c.quadraticCurveTo(-14, hy - 30, 0, hy - 31.5); }, css(lite, .6), 3);
  // ribbon band
  shape(null, c => { c.moveTo(-35, hy - 13); c.bezierCurveTo(-26, hy - 39, 26, hy - 39, 35, hy - 13); }, css(TANGERINE), 6);
  if (!look.hat) at(20, hy - 30, 1, .5, () => {
    shape(css(CLEMENTINE), c => { c.moveTo(0, 0); c.bezierCurveTo(-8, -15, -23, -12, -20, 0); c.bezierCurveTo(-23, 11, -8, 13, 0, 0); c.bezierCurveTo(8, -15, 23, -12, 20, 0); c.bezierCurveTo(23, 11, 8, 13, 0, 0); });
    shape(css(mix(TANGERINE, FG, .4)), oval(0, 0, 5)); });
  else hat(HATS[look.hat], t);
}

/* ---------- Ariel: a mauve mermaid with star freckles and little fins for ears ---------- */
function drawAriel(o) {
  const t = o.t || 0, look = o.style || {}, skin = SKINS[look.skin || 0], hair = HAIRS.ariel[look.hair || 0], swim = o.swim === undefined ? 1 : o.swim;
  const lite = mix(hair, MAUVE, .38), hy = HEAD.y, deep = mix(VIOLET, INK, .18), bend = o.bend || 0;
  // long waves of hair trailing behind her
  const back = [];
  for (let i = 0; i < 9; i++) {
    const a = lerp(-1, 1, i / 8), k = sin(t * 2.2 + i * .9) * 8;
    back.push({ p: [a * 28, hy - 6 + abs(a) * 6, a * 62 - k * .5 - bend * 10, hy + 32, a * 46 + k - bend * 26, hy + 104 - abs(a) * 22], w: 23, lit: i % 3 === 1 });
  }
  strands(back, hair, mix(hair, lite, .6));
  shape(css(hair), oval(0, hy - 3, 39, 37));
  // fin ears
  for (const s of [-1, 1]) at(s * 34, hy + 5, 1, s * (.25 + sin(t * 3) * .07), () => {
    shape(css(MAUVE), c => { c.moveTo(-s * 4, -7); c.quadraticCurveTo(s * 9, -17, s * 19, -13); c.quadraticCurveTo(s * 13, -6, s * 18, -1); c.quadraticCurveTo(s * 11, 1, s * 13, 9); c.quadraticCurveTo(s * 3, 11, -s * 4, 7); c.closePath(); });
    g.lineCap = 'round'; shape(null, c => { c.moveTo(0, -4); c.lineTo(s * 13, -11); c.moveTo(0, 0); c.lineTo(s * 13, -2); c.moveTo(0, 4); c.lineTo(s * 9, 6); }, css(mix(MAUVE, VIOLET, .5), .8), 1.7);
  });
  // tail
  const n = 15, spine = [], width = [];
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1), amp = (4 + 15 * s) * s;
    spine.push([sin(t * 4.2 * (swim ? 1 : .35) - s * 3) * amp + bend * 22 * s * s, 2 + 78 * s]);
    width.push(lerp(28, 7, Math.pow(s, .85)) + 7 * sin(min(1, s * 2.2) * PI));
  }
  const end = spine[n - 1], prev = spine[n - 3], dir = Math.atan2(end[1] - prev[1], end[0] - prev[0]) - PI / 2, flick = sin(t * 4.2 - 3.4) * .22 * (swim ? 1 : .4);
  at(end[0], end[1] - 3, 1, dir + flick, () => {
    for (const s of [-1, 1]) {
      shape(vgrad(0, 34, css(VIOLET), css(mix(VIOLET, STRAWBERRY, .5)), css(MAUVE)), c => { c.moveTo(0, -4); c.bezierCurveTo(s * 13, 0, s * 34, 5, s * 37, 26); c.bezierCurveTo(s * 28, 21, s * 24, 24, s * 21, 31); c.bezierCurveTo(s * 14, 24, s * 5, 22, 0, 11); c.closePath(); });
      g.lineCap = 'round'; shape(null, c => { c.moveTo(s * 3, 4); c.quadraticCurveTo(s * 20, 8, s * 30, 20); c.moveTo(s * 2, 7); c.quadraticCurveTo(s * 13, 13, s * 20, 24); }, css(FG, .35), 1.6);
    }
  });
  tube(spine, width, vgrad(0, 80, css(mix(STRAWBERRY, FG, .4)), css(mix(MAUVE, VIOLET, .35)), css(VIOLET)));
  g.lineCap = 'round';
  for (let r = 1; r < 7; r++) {                                              // scales
    const p = spine[r * 2 - 1], q = width[r * 2 - 1] / 2, m = r % 2 ? 2 : 3;
    for (let k = 0; k < m; k++) { const x = p[0] + (k - (m - 1) / 2) * q * 2 / m * .92, r2 = q / m * .86; shape(null, c => c.arc(x, p[1], r2, .25, PI - .25), css(FG, .42), 1.5); }
  }
  // hip fins
  for (const s of [-1, 1]) at(s * 12, 6, 1, s * (-.12 + sin(t * 3.4 + s) * .1), () => shape(css(mix(MAUVE, FG, .35), .92), c => { c.moveTo(-s * 6, -7); c.bezierCurveTo(s * 10, -8, s * 20, 2, s * 24, 13); c.quadraticCurveTo(s * 14, 10, s * 12, 17); c.quadraticCurveTo(s * 5, 11, -s * 1, 15); c.quadraticCurveTo(-s * 5, 5, -s * 6, -7); }));
  // top: a mauve shell jersey with sleeves
  shape(vgrad(-26, 8, css(mix(MAUVE, FG, .22)), css(mix(STRAWBERRY, VIOLET, .32))), c => { c.moveTo(-14, -25); c.bezierCurveTo(-17, -10, -13, -4, -14, 4); c.quadraticCurveTo(0, 11, 14, 4); c.bezierCurveTo(13, -4, 17, -10, 14, -25); c.closePath(); });
  for (let r = 0; r < 3; r++) for (let k = -1; k <= 1; k++) shape(null, c => c.arc(k * 8.6 + (r % 2 ? 4.3 : 0), -14 + r * 7, 4.2, .2, PI - .2), css(FG, .5), 1.5);
  for (const s of [-1, 1]) {
    const a = o.wave && s > 0 ? 1 : .5 + .5 * sin(t * 2.1 + (s > 0 ? 0 : PI)), up = swim || (o.wave && s > 0) ? a : .15;
    const h = [s * lerp(37, 43, up), lerp(10, -38, up) + (o.wave && s > 0 ? sin(t * 9) * 5 : 0)];
    const arm = curve(s * 14, -17, s * 32, lerp(-6, -16, up), h[0], h[1], 8);
    tube(arm, [10, 10, 9.4, 9, 8.6, 9.6, 8, 7], css(mix(STRAWBERRY, FG, .46)));
    shape(css(skin), oval(h[0], h[1], 5.4));
    const c2 = arm[6]; shape(css(mix(MAUVE, FG, .55)), oval(c2[0], c2[1], 6, 4.4, s * .5));
  }
  for (let i = -3; i <= 3; i++) shape(css(FG), oval(i * 4.6, -25.5 + (9 - i * i) * .42, 2.7));
  // head
  face({ ...o, iris: mix(STRAWBERRY, VIOLET, .55) }, skin);
  [[-20, 9], [-24, 12.5], [21, 9.5], [25, 13]].forEach(p => shape(css(mix(MAUVE, FG, .4), .9), star(p[0], hy + p[1] - 1, 2.2, .9, 4)));
  for (const s of [-1, 1]) strands([{ p: [s * 32, hy - 12, s * 42, hy + 8, s * (33 + sin(t * 2 + s) * 3), hy + 36], w: 12 }], hair);
  shape(css(hair), c => {                                                    // swept fringe
    c.moveTo(-36.5, hy + 3); c.bezierCurveTo(-41, hy - 43, 41, hy - 43, 36.5, hy + 3);
    c.bezierCurveTo(33, hy - 10, 24, hy - 17, 11, hy - 22); c.bezierCurveTo(5, hy - 10, -12, hy - 5, -25, hy - 6); c.quadraticCurveTo(-33, hy - 6, -36.5, hy + 3);
  });
  shape(null, c => { c.moveTo(6, hy - 23); c.bezierCurveTo(0, hy - 15, -12, hy - 12, -24, hy - 13); c.moveTo(20, hy - 23); c.quadraticCurveTo(28, hy - 18, 31, hy - 9); }, css(lite, .75), 2.6);
  if (!look.hat) {                                                           // pearls and a starfish
    for (let i = -4; i <= 4; i++) if (i) shape(css(mix(FG, MAUVE, .15)), oval(i * 7, hy - 33.5 + i * i * .8, 3.5));
    shape(css(TANGERINE), star(0, hy - 36, 11, 5.4)); shape(css(mix(TANGERINE, FG, .5)), oval(0, hy - 36, 2.4));
  } else hat(HATS[look.hat], t);
}

/* ---------- things to catch ---------- */
function clementine() {
  shape(vgrad(-18, 20, css(mix(TANGERINE, FG, .25)), css(TANGERINE), css(mix(TANGERINE, FIRE, .35))), oval(0, 2, 19, 17.5));
  shape(css(FG, .55), oval(-7, -5, 4.6, 3, -.6));
  [[5, 6], [10, 0], [-4, 10], [-11, 5], [2, -3], [8, 11]].forEach(p => shape(css(FIRE, .3), oval(p[0], p[1], 1)));
  shape(css(mix(TANGERINE, INK, .55)), box(-1.5, -20, 3.4, 6, 1.5));
  shape(css(mix(MINT, INK, .2)), c => { c.moveTo(1, -16); c.bezierCurveTo(5, -29, 18, -28, 22, -23); c.bezierCurveTo(17, -13, 7, -12, 1, -16); });
  g.lineCap = 'round'; shape(null, c => { c.moveTo(3, -17); c.quadraticCurveTo(10, -23, 18, -23); }, css(MINT, .8), 1.3);
}
function pearl() {
  shape(css(mix(VIOLET, INK, .1)), blob([[-18, 6], [-23, -6], [-15, -15], [-8, -21], [0, -22], [8, -21], [15, -15], [23, -6], [18, 6]]));
  g.lineCap = 'round'; shape(null, c => [-14, -5, 5, 14].forEach(x => { c.moveTo(x * .3, 2); c.lineTo(x, -14 - (abs(x) < 6 ? 3 : 0)); }), css(mix(VIOLET, FG, .3), .8), 1.5);
  shape(css(mix(MAUVE, VIOLET, .15)), c => { c.moveTo(-23, 1); for (let i = 0; i < 5; i++) c.quadraticCurveTo(-23 + (i + .5) * 9.2, 7.5, -23 + (i + 1) * 9.2, 1); c.bezierCurveTo(19, 21, -19, 21, -23, 1); });
  shape(null, c => { [-12, -4, 4, 12].forEach(x => { c.moveTo(x * 1.1, 6); c.lineTo(x * .35, 16); }); }, css(FG, .45), 1.5);
  const q = g.createRadialGradient(-5, -9, 1, 0, -4, 15); q.addColorStop(0, css(FG)); q.addColorStop(.55, css(mix(FG, MAUVE, .45))); q.addColorStop(1, css(mix(MAUVE, VIOLET, .25)));
  shape(q, oval(0, -4, 13.5)); shape(css(FG, .95), oval(-4.5, -9, 3.4, 2.4, -.5));
}
function cake() {                                                            // Alice's growing cake
  shape(css(mix(TANGERINE, INK, .35)), c => { c.moveTo(-15, 0); c.lineTo(15, 0); c.lineTo(11, 19); c.lineTo(-11, 19); c.closePath(); });
  g.lineCap = 'round'; shape(null, c => [-8, -2.7, 2.7, 8].forEach(x => { c.moveTo(x * 1.3, 2); c.lineTo(x, 18); }), css(TANGERINE, .7), 2);
  shape(css(mix(MAUVE, FG, .5)), blob([[-20, 0], [-17, -9], [-8, -13], [0, -21], [8, -13], [17, -9], [20, 0], [8, 5], [-8, 5]]));
  shape(css(FIRE), oval(0, -20, 5.4)); shape(css(FG, .8), oval(-1.6, -21.6, 1.5));
  [[-9, -5, MINT], [8, -6, AQUA], [0, -2, VIOLET], [-3, -10, TANGERINE]].forEach(p => shape(css(p[2]), box(p[0], p[1], 5, 2, 1)));
}
function conch() {                                                           // Ariel's singing shell
  shape(vgrad(-20, 20, css(mix(TANGERINE, FG, .6)), css(mix(MAUVE, FG, .2)), css(STRAWBERRY)), c => { c.moveTo(18, -16); c.bezierCurveTo(2, -27, -22, -15, -19, 6); c.bezierCurveTo(-17, 19, 4, 22, 20, 19); c.bezierCurveTo(14, 9, 25, -5, 18, -16); });
  g.lineCap = 'round'; shape(null, c => { c.moveTo(14, -15); c.bezierCurveTo(-1, -19, -13, -9, -10, 3); c.bezierCurveTo(-8, 11, 4, 10, 4, 2); c.bezierCurveTo(4, -4, -3, -4, -3, 1); }, css(mix(STRAWBERRY, INK, .25)), 3);
  shape(css(FG, .7), oval(-10, -11, 3.6, 2, -.7));
}
const THING = { clementine, pearl, cake, conch };
const thing = (kind, x, y, k = 1, a = 1) => stamp(sprite(kind, 60, 60, () => THING[kind]()), x, y, k, a);

/* ---------- ornaments for the tree: 0-3 Alice, 4-7 Ariel, 8-11 both ---------- */
const ORNAMENTS = [
  () => { // teapot
    shape(css(TANGERINE), c => { c.ellipse(0, 4, 15, 12, 0, 0, TAU); }); shape(null, c => c.arc(-16, 3, 7, PI * .5, PI * 1.6), css(TANGERINE), 3.6);
    shape(css(TANGERINE), c => { c.moveTo(12, 6); c.quadraticCurveTo(20, 4, 21, -6); c.lineTo(26, -5); c.quadraticCurveTo(24, 9, 12, 13); });
    shape(css(FG), c => c.ellipse(0, -7, 9, 3, 0, 0, TAU)); shape(css(FIRE), oval(0, -11, 3)); shape(css(FG), heart(0, 5, 5));
  },
  () => { // pocket watch
    shape(css(mix(TANGERINE, FG, .35)), oval(0, 3, 16)); shape(css(FG), oval(0, 3, 12.4)); shape(null, c => c.arc(0, -15, 4, 0, TAU), css(mix(TANGERINE, FG, .35)), 3);
    g.lineCap = 'round'; shape(null, c => { c.moveTo(0, 3); c.lineTo(0, -5); c.moveTo(0, 3); c.lineTo(6, 6); }, css(INK), 2.4); [0, 1, 2, 3].forEach(i => shape(css(FIRE), oval(cos(i * PI / 2) * 9.6, 3 + sin(i * PI / 2) * 9.6, 1.2)));
  },
  () => { // playing card
    at(0, 2, 1, .12, () => { shape(css(FG), box(-13, -17, 26, 35, 5)); shape(css(FIRE), heart(0, 0, 8.5)); shape(css(FIRE), heart(-8, -12, 2.6)); shape(css(FIRE), heart(8, 13, 2.6)); });
  },
  () => { // white rabbit
    shape(css(FG), c => { c.ellipse(-6, -13, 4.4, 12, -.18, 0, TAU); c.ellipse(7, -13, 4.4, 12, .22, 0, TAU); }); shape(css(MAUVE), c => { c.ellipse(-6, -13, 2, 8, -.18, 0, TAU); c.ellipse(7, -13, 2, 8, .22, 0, TAU); });
    shape(css(FG), oval(0, 6, 15, 13)); [-6, 6].forEach(x => shape(css(INK), oval(x, 4, 2, 2.8))); shape(css(STRAWBERRY), oval(0, 9, 2.6, 1.9)); shape(css(TANGERINE), c => { c.moveTo(0, 18); c.lineTo(-10, 13); c.lineTo(-10, 22); c.closePath(); c.moveTo(0, 18); c.lineTo(10, 13); c.lineTo(10, 22); c.closePath(); });
  },
  () => at(0, 2, 1.05, 0, pearl),
  () => { shape(vgrad(-18, 18, css(mix(MAUVE, FG, .3)), css(STRAWBERRY)), blob(Array.from({ length: 10 }, (_, i) => { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 9 : 24; return [cos(a) * r, 2 + sin(a) * r]; }))); [-3.6, 3.6].forEach(x => shape(css(INK), oval(x, 0, 1.6, 2.2))); shape(null, c => c.arc(0, 3, 3, .3, PI - .3), css(INK), 1.4); },
  () => { // seahorse
    tube([[2, -10], [-4, 0], [2, 10], [8, 16], [3, 21], [-2, 18]], [13, 16, 12, 7, 4, 2], css(mix(VIOLET, FG, .25))); shape(css(mix(VIOLET, FG, .25)), oval(2, -12, 8.4)); shape(css(mix(VIOLET, FG, .25)), box(7, -13, 11, 5, 2.5));
    shape(css(MAUVE), c => { c.moveTo(-8, 0); c.lineTo(-17, -5); c.lineTo(-15, 7); c.closePath(); }); shape(css(INK), oval(4, -13, 1.9)); shape(css(MAUVE), star(0, -21, 6, 2.6, 5));
  },
  () => { // little whale
    shape(css(AQUA), c => { c.moveTo(-17, 2); c.bezierCurveTo(-17, -13, 9, -15, 14, 0); c.quadraticCurveTo(18, 1, 20, -9); c.quadraticCurveTo(28, -7, 24, 2); c.bezierCurveTo(20, 17, -15, 20, -17, 2); }); shape(css(FG), c => { c.moveTo(-15.5, 6); c.quadraticCurveTo(0, 10, 13, 9); c.bezierCurveTo(5, 16, -12, 16, -15.5, 6); });
    shape(css(INK), oval(-9, 1, 1.9)); g.lineCap = 'round'; shape(null, c => { c.moveTo(-3, -12); c.quadraticCurveTo(-3, -19, -9, -20); c.moveTo(-3, -12); c.quadraticCurveTo(-3, -19, 4, -20); }, css(mix(AQUA, FG, .6)), 2.4);
  },
  () => { // bell
    shape(vgrad(-16, 14, css(mix(TANGERINE, FG, .5)), css(TANGERINE)), c => { c.moveTo(-17, 12); c.quadraticCurveTo(-11, 7, -11, -4); c.bezierCurveTo(-11, -20, 11, -20, 11, -4); c.quadraticCurveTo(11, 7, 17, 12); c.closePath(); }); shape(css(FIRE), oval(0, 14, 4.4)); shape(css(mix(MINT, INK, .15)), c => { c.ellipse(-7, -15, 8, 4, .4, 0, TAU); c.ellipse(7, -15, 8, 4, -.4, 0, TAU); }); shape(css(FIRE), oval(0, -15, 3));
  },
  () => { shape(vgrad(-16, 18, css(TANGERINE), css(MAUVE)), heart(0, 2, 17)); shape(css(FG, .6), oval(-8, -5, 4.4, 2.8, -.7)); },
  () => { // candy cane
    g.lineCap = g.lineJoin = 'round'; const path = c => { c.moveTo(-6, 20); c.lineTo(-6, -8); c.bezierCurveTo(-6, -22, 13, -22, 13, -8); };
    shape(null, path, css(FG), 9); g.setLineDash([5.5, 7]); g.lineCap = 'butt'; shape(null, path, css(FIRE), 9); g.setLineDash([]);
  },
  () => { g.lineCap = 'round'; for (let i = 0; i < 6; i++) at(0, 2, 1, i * PI / 3, () => shape(null, c => { c.moveTo(0, 0); c.lineTo(0, -20); c.moveTo(-5.5, -17); c.lineTo(0, -11.5); c.lineTo(5.5, -17); c.moveTo(-4, -9); c.lineTo(0, -5); c.lineTo(4, -9); }, css(mix(AQUA, FG, .72)), 3)); shape(css(FG), oval(0, 2, 3.4)); },
  () => { // gold star
    shape(css(GOLD), star(0, 2, 24, 10.5, 5)); for (let q = 0; q < 5; q++) { const a = -PI / 2 + q * TAU / 5, b = a + PI / 5; shape(css(mix(TANGERINE, INK, .12)), poly([[0, 2], [cos(a) * 24, 2 + sin(a) * 24], [cos(b) * 10.5, 2 + sin(b) * 10.5]])); shape(css(mix(GOLD, FG, .55)), poly([[0, 2], [cos(a) * 24, 2 + sin(a) * 24], [cos(a - PI / 5) * 10.5, 2 + sin(a - PI / 5) * 10.5]])); }
  },
];
const HUES = [TANGERINE, GOLD, FIRE, FG, MAUVE, STRAWBERRY, VIOLET, AQUA, GOLD, MAUVE, FIRE, AQUA, TANGERINE];
/* decorations come in six grades, and each keeps everything the one before had:
   0 cut from paper, 1 glazed, 2 rimmed in gold, 3 with a bow and drops, 4 inside a glass globe with a necklace of pearls, 5 crowned and shining */
const dressed = (i, lv) => sprite('orn' + i + '.' + lv, 128, 128, () => {
  const plain = sprite('orn' + i, 64, 64, ORNAMENTS[i]), tint = (name, c) => sprite(name + i, 64, 64, () => { ORNAMENTS[i](); g.globalCompositeOperation = 'source-atop'; g.fillStyle = c; g.fillRect(-32, -32, 64, 64); });
  if (!lv) { shape(null, oval(0, -27, 3.2), css(mix(FG, INK, .3)), 1.7); stamp(tint('paper', css(mix(INK, FG, .5), .3)), 0, 0); return; }
  const globe = lv > 3, k = globe ? .8 : 1, R = 28;
  if (lv > 4) for (let q = 0; q < 16; q++) at(0, 0, 1, q * TAU / 16, () => { g.fillStyle = vgrad(-60, -R, css(FG, 0), css(mix(GOLD, FG, .5), .8)); g.beginPath(); poly([[-2.6, -R], [0, q % 2 ? -47 : -60], [2.6, -R]])(g); g.fill(); });
  if (globe) shape(vgrad(-R, R, css(mix(HUES[i], INK, .2), .62), css(mix(HUES[i], INK, .72), .9)), oval(0, 0, R));
  else shape(null, oval(0, -27, 3.2), css(GOLD), 1.7);
  if (lv === 3) for (const [x, y, c] of [[-11, 29, 3], [0, 34, 4], [11, 29, 1]]) { shape(null, c2 => { c2.moveTo(x, 16); c2.lineTo(x, y); }, css(GOLD), 1.2); shape(css(NOTE_COLOURS[c]), oval(x, y + 2, 3.4, 4.4), css(GOLD), 1); shape(css(FG, .85), oval(x - 1, y + .4, 1)); }
  at(0, globe ? 1 : 0, k, 0, () => {
    if (lv >= 2) { const rim = tint('rim', css(mix(TANGERINE, INK, .3))), bright = tint('rim2', css(mix(GOLD, FG, .25))); for (let q = 0; q < 16; q++) stamp(rim, cos(q / 16 * TAU) * 3.1, sin(q / 16 * TAU) * 3.1 + .5); for (let q = 0; q < 16; q++) stamp(bright, cos(q / 16 * TAU) * 2, sin(q / 16 * TAU) * 2); }
    stamp(plain, 0, 0);
    stamp(sprite('gloss' + i, 64, 64, () => { ORNAMENTS[i](); g.globalCompositeOperation = 'source-in'; const q = g.createLinearGradient(-18, -22, 10, 16); q.addColorStop(0, css(FG, .62)); q.addColorStop(.38, css(FG, .12)); q.addColorStop(.4, css(FG, 0)); q.addColorStop(1, css(INK, .22)); g.fillStyle = q; g.fillRect(-32, -32, 64, 64); }), 0, 0);
  });
  if (globe) {
    for (let q = 0; q < 11; q++) shape(css(FG, .8), oval((rand(q + i) - .5) * 40, 8 + rand(q * 3 + i) * 13, 1.1));                                   // a little snow inside
    g.lineCap = 'round'; shape(null, c => c.arc(0, 0, R, 0, TAU), css(GOLD), 1.8); shape(null, c => c.arc(0, 0, R - 4.6, PI * 1.06, PI * 1.42), css(FG, .85), 3); shape(null, c => c.arc(0, 0, R - 4.6, PI * 1.5, PI * 1.55), css(FG, .85), 3); shape(null, c => c.arc(0, 0, R - 3.6, .2, .9), css(FG, .3), 2);
    for (let q = 0; q < 9; q++) { const a = PI * (.12 + .76 * q / 8), r = lv > 4 ? 3.1 : 2.6, c = lv > 4 ? NOTE_COLOURS[q % 7] : mix(FG, HUES[i], .18); shape(css(c), oval(cos(a) * R, sin(a) * R, r), css(GOLD), .9); shape(css(FG, .95), oval(cos(a) * R - .8, sin(a) * R - .9, .9)); }
  }
  if (lv > 4) at(0, -R - 1, 1, 0, () => { shape(vgrad(-15, 3, css(mix(GOLD, FG, .5)), css(TANGERINE)), poly([[-12, 3], [-15, -11], [-7.5, -4], [0, -15], [7.5, -4], [15, -11], [12, 3]]), css(mix(TANGERINE, INK, .4)), 1); [[-15, -11, 1], [0, -15, 4], [15, -11, 0]].forEach(([x, y, c]) => shape(css(NOTE_COLOURS[c]), oval(x, y, 2.6), css(FG), .8)); shape(css(FIRE), oval(0, -2, 2.4)); });
  else if (lv > 2) at(0, globe ? -R : -25, 1, 0, () => {
    const c = i === 2 || i === 10 ? mix(MINT, INK, .12) : FIRE; shape(css(mix(c, INK, .25)), poly([[-1, 0], [-9, 15], [-4, 13.5], [-1, 17], [1, 3]])); shape(css(mix(c, INK, .25)), poly([[1, 0], [9, 15], [4, 13.5], [1, 17], [-1, 3]]));
    shape(css(c), c2 => { c2.moveTo(0, 0); c2.bezierCurveTo(-5, -10, -17, -9, -15, 0); c2.bezierCurveTo(-14, 7, -5, 6, 0, 0); c2.bezierCurveTo(5, -10, 17, -9, 15, 0); c2.bezierCurveTo(14, 7, 5, 6, 0, 0); }, css(GOLD), 1.2); shape(css(GOLD), oval(0, 0, 3.4));
  });
});
/* a shiny one: northern lights caught in the paint. Same drawing, other colours, and it never stops twinkling */
const shiny = (i, lv) => sprite('shiny' + i + '.' + lv, 128, 128, () => { stamp(dressed(i, lv), 0, 0); g.globalCompositeOperation = 'source-atop'; const q = g.createLinearGradient(-26, -34, 24, 34); [[0, MINT, .78], [.34, AQUA, .62], [.62, VIOLET, .72], [1, STRAWBERRY, .66]].forEach(([t, c, a]) => q.addColorStop(t, css(c, a))); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); g.globalAlpha = .55; stamp(sprite('orn' + i, 64, 64, ORNAMENTS[i]), 0, 0, lv > 3 ? .8 : 1, .42); });
/* a kind this page has no drawing for, from a later version of the game or made up: a plain glass ball stands in for it, and the decoration itself stays what it is */
const PLAIN = -1; ORNAMENTS[PLAIN] = () => { shape(vgrad(-24, 26, css(mix(VIOLET, FG, .45)), css(mix(VIOLET, INK, .35))), oval(0, 2, 23)); shape(css(MAGNESIUM), box(-6, -27, 12, 8, 2)); shape(css(FG, .55), oval(-8, -7, 5, 7)); }; HUES[PLAIN] = VIOLET;
const drawn = i => ORNAMENTS[i] ? i : PLAIN;
function ornament(id, x, y, k = 1, rot = 0, lv = 1, s = 0) {
  const i = drawn(id); lv = clamp(floor(lv) || 0, 0, GRADES);
  const gleam = gleamOf(i, s), pair = PAIRS.includes(i), own = pair ? 0 : s; k *= .9 + .035 * lv; if (lv > 1) shine(HUES[i], x, y, (24 + 9 * lv) * k, .12 + .1 * lv);
  shine(mix(HUES[i], FG, .3), x, y, (28 + 92 * gleam / (1 + .35 * gleam)) * k, 1 - Math.exp(-14 * gleam * gleam));                // the harder to come by, the more it gleams
  if (own) { shine(MINT, x, y, (46 + 8 * sin(glint * 2 + i)) * k, .5); shine(VIOLET, x, y, (64 + 8 * sin(glint * 2.6 + i)) * k, .32); }
  at(x, y, k, rot, () => stamp(own ? shiny(i, lv) : dressed(i, lv), 0, 0));
  if (pair) halo2(i, x, y, k);
  if (own) for (let q = 0; q < 5; q++) { const t = (glint * .5 + q * .2) % 1, a = q * TAU / 5 + glint * .4, r = 36 * k, z = sin(t * PI); shape(css(q % 2 ? mix(MINT, FG, .5) : FG, z), star(x + cos(a) * r, y + sin(a) * r, 9 * z * k, 1.8 * z * k, 4, t * 2)); }
  for (let q = 0; q < (lv - 2) * 2; q++) { const t = (glint * .55 + q * .37 + i * .13) % 1, a = q * 2.4 + i, r = (18 + 14 * rand(q + i * 5)) * k, z = sin(t * PI); shape(css(FG, z), star(x + cos(a) * r, y + sin(a) * r, 7.5 * z * k, 1.7 * z * k, 4, 0)); }   // it catches the light
}
let glint = 0;

/* a wrapped gift; open: 0 closed to 1 lid gone */
function gift(colour, ribbon, open = 0) {
  shape(vgrad(-20, 44, css(colour), css(mix(colour, INK, .35))), box(-42, -18, 84, 62, 8));
  shape(css(ribbon), box(-9, -18, 18, 62, 0)); shape(css(FG, .12), box(-42, -18, 84, 9, 0));
  if (open) shine(FG, 0, -18, 70 * open, 1 - open * .5);
  at(open * 46, -26 - open * 120, 1, open * 1.7, () => {
    g.globalAlpha *= 1 - open; shape(css(mix(colour, FG, .14)), box(-47, -10, 94, 21, 6)); shape(css(ribbon), box(-9, -10, 18, 21, 0));
    shape(css(ribbon), c => { c.moveTo(0, -10); c.bezierCurveTo(-13, -38, -42, -32, -34, -13); c.bezierCurveTo(-30, -5, -12, -6, 0, -10); c.bezierCurveTo(13, -38, 42, -32, 34, -13); c.bezierCurveTo(30, -5, 12, -6, 0, -10); });
    shape(css(mix(ribbon, INK, .3)), c => { c.ellipse(-19, -17, 8, 5, .5, 0, TAU); c.ellipse(19, -17, 8, 5, -.5, 0, TAU); }); shape(css(mix(ribbon, FG, .3)), oval(0, -12, 7));
  });
}
