/* ---------- the pairs, ids 28 to 32: won only when both girls catch the same note together. Half Wonderland, half sea, joined into one ---------- */
ORNAMENTS.push(...(() => {
  const RIM = mix(TANGERINE, INK, .38), LIT = mix(GOLD, FG, .5), HOT = mix(TANGERINE, FIRE, .22), DEEP = mix(VIOLET, INK, .34), CORAL = mix(STRAWBERRY, FG, .22), CREAM = mix(GOLD, FG, .8);
  const bead = (x, y, r, c = MAUVE) => {                                       // a pearl with some depth to it
    const q = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); q.addColorStop(0, css(FG)); q.addColorStop(.5, css(mix(FG, c, .32))); q.addColorStop(1, css(mix(c, VIOLET, .4)));
    shape(q, oval(x, y, r)); shape(css(FG), oval(x - r * .36, y - r * .4, r * .26));
  };
  const line = (path, c, w) => { g.lineCap = g.lineJoin = 'round'; shape(null, path, c, w); };
  return [
    () => { // the hour and the pearl: half a clock, half a scallop, a pearl where they meet
      const n = 6, p = i => { const a = -PI / 2 + i * PI * .75 / n; return [cos(a), sin(a)]; }, edge = (i, k = 1) => [p(i)[0] * 24 * k, 1 + p(i)[1] * 23 * k];
      shape(css(GOLD), box(-4, -25, 8, 7, 2), css(RIM), 1); shape(css(mix(STRAWBERRY, VIOLET, .5)), poly([[0, 14], [12, 16], [11, 25], [0, 25]]));
      for (let i = 0; i < n; i++) {
        const q = g.createRadialGradient(0, 24, 8, 0, 24, 47); q.addColorStop(0, css(mix(MAUVE, FG, .55))); q.addColorStop(.6, css(i % 2 ? mix(MAUVE, FG, .12) : mix(MAUVE, STRAWBERRY, .5))); q.addColorStop(1, css(mix(STRAWBERRY, VIOLET, i % 2 ? .45 : .7)));
        shape(q, c => { c.moveTo(0, 24); c.lineTo(...edge(i)); c.bezierCurveTo(...edge(i + .15, 1.14), ...edge(i + .85, 1.14), ...edge(i + 1)); c.closePath(); }); if (i) line(c => { c.moveTo(1, 22); c.lineTo(...edge(i, .97)); }, css(FG, .75), 1.3);
      }
      const half = r => c => { c.arc(0, 2, r, PI / 2, PI * 1.5); c.closePath(); };
      shape(vgrad(-22, 25, css(LIT), css(TANGERINE), css(HOT)), half(24)); shape(css(RIM), half(19.6)); shape(css(CREAM), half(18.6));
      for (const i of [0, 1, 3, 4]) { const a = PI * (.6 + i * .2); line(c => { c.moveTo(cos(a) * 16.6, 2 + sin(a) * 16.6); c.lineTo(cos(a) * 14.4, 2 + sin(a) * 14.4); }, css(HOT), 2.2); }
      line(c => { c.moveTo(0, 2); c.lineTo(-13, 2); c.moveTo(0, 2); c.lineTo(-7.4, -8.4); }, css(DEEP), 2.4); shape(css(FIRE), heart(-13.6, 1.8, 3.4));
      shape(vgrad(-22, 26, css(LIT), css(GOLD), css(TANGERINE)), box(-1.6, -22, 3.2, 48, 1.6)); shape(css(GOLD), oval(0, 2, 7.6), css(RIM), 1); bead(0, 2, 6.2);
    },
    () => { // the sea in a teacup
      shape(css(RIM), oval(-3, 21.4, 21, 4.6)); shape(vgrad(16, 25, css(LIT), css(TANGERINE)), oval(-3, 20.2, 21, 4.4)); shape(css(HOT), oval(-3, 19.8, 12, 2.2));
      line(c => { c.moveTo(12, 5); c.bezierCurveTo(27, 0, 25, 16, 7, 15); }, css(RIM), 5.4); line(c => { c.moveTo(12, 5); c.bezierCurveTo(27, 0, 25, 16, 7, 15); }, css(GOLD), 3.4);
      shape(css(RIM), oval(-3, 3, 19, 5)); shape(css(DEEP), oval(-3, 3, 17, 3.6));
      shape(vgrad(-25, 6, css(mix(MAUVE, FG, .15)), css(mix(VIOLET, STRAWBERRY, .3)), css(mix(VIOLET, INK, .15))), c => { c.moveTo(-21, 4); c.bezierCurveTo(-14, 0, -15, -24, 6, -25); c.bezierCurveTo(18, -25.5, 26, -16, 22, -7); c.bezierCurveTo(20.5, -2, 15, -.6, 12, -4); c.bezierCurveTo(17, -5, 18.6, -11, 14.5, -14.6); c.bezierCurveTo(8, -19, -2, -12, 3, -3); c.quadraticCurveTo(5, 2, 14, 4); c.quadraticCurveTo(-3, 9, -21, 4); });
      line(c => { c.moveTo(-14.6, 4); c.bezierCurveTo(-10, -4, -10, -17, 3, -20.4); c.moveTo(-9.4, 5); c.bezierCurveTo(-6, -4, -7, -13, 3, -17); c.moveTo(-4, 5.4); c.bezierCurveTo(-3, -1, -5, -8, 0, -12.6); }, css(mix(MAUVE, FG, .5)), 1.6);
      tube([[-8, -18], [-2, -23], [6, -25], [14, -23.4], [20.4, -18], [22.6, -11], [20.4, -5], [12.4, -3.6]], [.6, 3.4, 4.6, 5.2, 5.2, 4.6, 3.6, .6], css(FG)); [[3, -23, 2.8], [10.4, -22, 3.2], [16.4, -18.2, 2.9], [19.8, -12.6, 2.6], [18.6, -6.8, 2]].forEach(q => shape(css(FG), oval(...q))); bead(8.6, -7.4, 5);
      shape(vgrad(3, 20, css(mix(TANGERINE, FG, .2)), css(TANGERINE), css(HOT)), c => { c.moveTo(-22, 3); c.bezierCurveTo(-21, 14, -14, 18, -11, 20); c.lineTo(5, 20); c.bezierCurveTo(8, 18, 15, 14, 16, 3); c.quadraticCurveTo(-3, 11, -22, 3); });
      line(c => { c.moveTo(-21.4, 3.4); c.quadraticCurveTo(-3, 11, 15.4, 3.4); }, css(LIT), 2.4); shape(css(FG), heart(-3, 13.4, 4)); shape(css(FG, .5), oval(-15.6, 10, 1.4, 3.4, -.5));
    },
    () => at(0, 0, .97, 0, () => { // a butterfly with one painted wing and one of sea-fan
      const fore = c => { c.moveTo(1, -3); c.bezierCurveTo(7, -22, 22, -27, 26, -20); c.bezierCurveTo(28, -10, 20, 1, 2, 3); c.closePath(); }, hind = c => { c.moveTo(1, 1); c.bezierCurveTo(16, -2, 25, 6, 21, 15); c.bezierCurveTo(18, 25, 8, 24, 1, 8); c.closePath(); };
      g.save(); g.scale(-1, 1);
      for (const w of [hind, fore]) shape(css(mix(TANGERINE, INK, .58)), w, css(GOLD), 1.5);
      shape(vgrad(-24, 1, css(mix(TANGERINE, FG, .28)), css(TANGERINE)), c => { c.moveTo(3, -4); c.bezierCurveTo(8, -20, 20, -24, 23.6, -19); c.bezierCurveTo(25.4, -10, 18, -1, 3, 1); c.closePath(); });
      shape(vgrad(2, 21, css(TANGERINE), css(HOT)), c => { c.moveTo(3, 3); c.bezierCurveTo(15, .6, 22, 7, 19, 14); c.bezierCurveTo(16, 21.6, 9, 20, 3, 7); c.closePath(); });
      line(c => { c.moveTo(3, -2); c.quadraticCurveTo(10, -6.6, 22, -8); c.moveTo(3, -3); c.quadraticCurveTo(7, -12, 14, -21); c.moveTo(3, 5); c.lineTo(11, 19); }, css(mix(TANGERINE, INK, .58)), 1.6);
      g.restore(); shape(css(FG), heart(-16.6, -14.6, 4.2)); shape(css(FG), poly([[-13.8, 5.4], [-10.6, 9.6], [-13.8, 13.8], [-17, 9.6]]));
      const fan = vgrad(-24, 22, css(mix(MAUVE, FG, .3)), css(mix(MAUVE, STRAWBERRY, .3)), css(VIOLET)); for (const w of [hind, fore]) shape(fan, w, css(DEEP), 1.4);
      line(c => { [[24, -19], [23.6, -13], [19, -6]].forEach(q => { c.moveTo(3, -2); c.quadraticCurveTo(10, -8 + (q[1] + 13) * .4, ...q); }); [[20, 8], [17.4, 16], [11, 18]].forEach(q => { c.moveTo(2, 4); c.lineTo(...q); }); }, css(FG, .7), 1.4);
      [[16, -23.4], [22.6, -22.6], [25.4, -16.6], [23.4, -9], [22, 6.4], [21.4, 13.4], [16.6, 19.4]].forEach(([x, y]) => bead(x, y, 2.3));
      line(c => { c.moveTo(-1, -11); c.quadraticCurveTo(-3, -19, -7.4, -21); c.moveTo(1, -11); c.quadraticCurveTo(3, -19, 7.4, -21); }, css(GOLD), 1.6);
      shape(vgrad(-10, 20, css(LIT), css(GOLD), css(HOT)), c => { c.moveTo(-3, -8); c.quadraticCurveTo(-4.4, 6, 0, 20); c.quadraticCurveTo(4.4, 6, 3, -8); c.closePath(); }, css(RIM), 1); bead(0, -9.6, 4.2);
    }),
    () => { // an hourglass: gold sand above, and it lands as pearls in the sea
      const top = c => { c.moveTo(-14, -18); c.lineTo(14, -18); c.bezierCurveTo(15, -6, 4, -4, 2, 1); c.lineTo(-2, 1); c.bezierCurveTo(-4, -4, -15, -6, -14, -18); }, low = c => { c.moveTo(-14, 20); c.lineTo(14, 20); c.bezierCurveTo(15, 8, 4, 6, 2, 1); c.lineTo(-2, 1); c.bezierCurveTo(-4, 6, -15, 8, -14, 20); };
      line(c => { c.moveTo(-18, -18); c.lineTo(-18, 20); }, css(RIM), 4.6); line(c => { c.moveTo(-18, -18); c.lineTo(-18, 20); }, css(GOLD), 2.8);
      line(c => { c.moveTo(18, 20); c.bezierCurveTo(16, 10, 20, 0, 18, -18); c.moveTo(18, 9); c.lineTo(23, 4); c.moveTo(18.6, -2); c.lineTo(13.6, -6); c.moveTo(18.4, -6); c.lineTo(23, -11); }, css(CORAL), 3.6);
      shape(css(mix(TANGERINE, INK, .62)), top); shape(css(mix(VIOLET, INK, .3)), low);
      g.save(); g.beginPath(); top(g); g.clip(); shape(vgrad(-12, 2, css(LIT), css(TANGERINE)), c => { c.moveTo(-16, -14); c.quadraticCurveTo(0, -9, 16, -14); c.lineTo(16, 3); c.lineTo(-16, 3); }); g.restore();
      g.save(); g.beginPath(); low(g); g.clip(); shape(vgrad(8, 21, css(mix(VIOLET, FG, .15)), css(MAUVE)), c => { c.moveTo(-16, 12); c.quadraticCurveTo(-12, 9, -8, 12); c.quadraticCurveTo(-4, 15, 0, 12); c.quadraticCurveTo(4, 9, 8, 12); c.quadraticCurveTo(12, 15, 16, 12); c.lineTo(16, 21); c.lineTo(-16, 21); }); g.restore();
      line(c => { c.moveTo(0, 0); c.lineTo(0, 7); }, css(GOLD), 1.8); [[-8, 17.4], [8, 17.4], [0, 17.4], [-4, 12.6], [4, 12.6]].forEach(q => bead(...q, 3.4)); bead(0, 7.8, 2.6);
      for (const p of [top, low]) shape(null, p, css(mix(AQUA, FG, .82)), 1.8); line(c => { c.moveTo(-10, -14); c.quadraticCurveTo(-9.6, -9, -6.6, -6.6); }, css(FG, .9), 2);
      [-21, 22].forEach(y => { shape(vgrad(y - 3, y + 3, css(LIT), css(TANGERINE)), box(-22, y - 2.8, 44, 5.6, 2.6), css(RIM), 1); [-13, 0, 13].forEach((x, i) => shape(css(i === 1 ? FIRE : y < 0 ? HOT : VIOLET), oval(x, y, 1.7))); });
    },
    () => { // a wreath, roses on one side and coral on the other
      const on = (a, r = 17) => [cos(a) * r, 1 + sin(a) * r], bend = c => c.arc(0, 1, 17, -PI / 2, PI / 2);
      line(bend, css(mix(STRAWBERRY, VIOLET, .45)), 6);
      for (let i = 0; i < 6; i++) { const a = -PI / 2 + .3 + i * .51; line(c => { for (const [r, d] of [[24.4, .2], [23.8, -.17], [10.6, .16]]) { c.moveTo(...on(a)); c.lineTo(...on(a + d, r)); } }, css(i % 2 ? MAUVE : CORAL), 3.6); }
      line(bend, css(CORAL), 4); for (let i = 0; i < 5; i++) bead(...on(-PI / 2 + .45 + i * .56), 3.1);
      for (let i = 0; i < 5; i++) { const a = PI / 2 + .2 + i * .68; shape(css(mix(MINT, INK, .22)), oval(...on(a, 21.6), 4.8, 2.4, a)); }
      for (let i = 0; i < 4; i++) {
        const a = PI / 2 + .36 + i * .8, [x, y] = on(a, 17), c0 = i % 2 ? mix(FIRE, TANGERINE, .35) : TANGERINE, turn = a + i, petal = (r, d, R, c) => { for (let j = 0; j < 5; j++) shape(c, oval(x + cos(turn + d + j * TAU / 5) * r, y + sin(turn + d + j * TAU / 5) * r, R)); };
        petal(4, 0, 4.2, css(mix(c0, INK, .34))); petal(3.6, 0, 3.6, css(c0)); petal(2.2, .6, 2.6, css(mix(c0, FG, .38))); shape(css(c0), oval(x, y, 2.6)); shape(css(mix(c0, INK, .4)), oval(x, y, 1.2));
      }
      shape(css(GOLD), oval(0, -16.6, 3.8), css(RIM), 1); shape(css(GOLD), oval(0, 18.4, 6), css(RIM), 1); shape(vgrad(14, 23, css(mix(FIRE, FG, .12)), css(FIRE)), heart(0, 18.4, 3.8));
    },
  ];
})());
HUES.push(AQUA, AQUA, VIOLET, mix(AQUA, VIOLET, .5), VIOLET);
/* the light only a pair carries, drawn over ornament() at the same x, y and k: it is hollow, so only the flash touches the drawing. One light for each girl;
   they run round it opposite ways, meet below, then above, and flash. At most 35 canvas calls a frame, once its sprites are made */
function halo2(id, x, y, k) {
  const w = glint * 1.5 + id * 1.9, R = 39 * k, up = sin(w), meet = Math.pow(abs(up), 26), since = (((w / PI - .5) % 1) + 1) % 1, lit = max(meet, Math.exp(-since * 6)), sea = mix(MAUVE, VIOLET, .22), was = g.globalCompositeOperation;
  const ring = sprite('pair-ring', 160, 160, () => {                            // tangerine on one side, mauve on the other
    const c = g.createLinearGradient(-50, 0, 50, 0), a = g.createRadialGradient(0, 0, 26, 0, 0, 74); c.addColorStop(.2, css(TANGERINE)); c.addColorStop(.8, css(sea));
    [[0, 0], [.2, .7], [.34, .3], [.6, .1], [1, 0]].forEach(q => a.addColorStop(q[0], css(FG, q[1]))); g.fillStyle = c; g.fillRect(-80, -80, 160, 160); g.globalCompositeOperation = 'destination-in'; g.fillStyle = a; g.fillRect(-80, -80, 160, 160);
  });
  const rays = sprite('pair-rays', 160, 160, () => { for (let q = 0; q < 10; q++) at(0, 0, 1, q * TAU / 10, () => { const c = q % 2 ? TANGERINE : sea, l = q % 2 ? 72 : 60; shape(vgrad(-l, -31, css(c, 0), css(mix(c, FG, .25), .85), css(c, 0)), poly([[0, -l], [3.2, -42], [0, -31], [-3.2, -42]])); }); });
  const flash = sprite('pair-flash', 80, 80, () => { stamp(glow(FG), 0, 0, .5, .8); shape(css(FG), star(0, 0, 38, 2.6, 4)); shape(css(FG, .8), star(0, 0, 19, 2.4, 4, -PI / 4)); });
  at(x, y, k, glint * .7 + id, () => stamp(ring, 0, 0, 1, .6 + .4 * lit));
  for (const s of [-1, 1]) at(x, y, k * (1 + .07 * lit), s * glint * .3 + id, () => stamp(rays, 0, 0, 1, .5 + .5 * lit));
  for (const s of [1, -1]) {
    const c = s > 0 ? TANGERINE : sea;
    for (let q = 4; q; q--) shine(c, x + s * cos(w - q * .17) * R, y + sin(w - q * .17) * R, (15 - q * 2) * k, .95 - q * .16);
    shine(c, x + s * cos(w) * R, y + up * R, 21 * k, 1); shine(FG, x + s * cos(w) * R, y + up * R, 7 * k, 1);
  }
  g.globalCompositeOperation = 'lighter'; stamp(ring, x, y, k * (.8 + since * 1.5), clamp(.9 - since * 2.4));   // the wave their meeting sends out
  if (meet > .03) at(x, y + (up > 0 ? R : -R), k * (.35 + .5 * meet), 0, () => stamp(flash, 0, 0, 1, meet));
  g.globalCompositeOperation = was;
}
