/* ---------- more ornaments, ids 13 to 27: same rules as the first thirteen, drawn around (0,0) inside 27 units ---------- */
ORNAMENTS.push(
  () => { // tall top hat, a card tucked in its ribbon
    const c = mix(VIOLET, FG, .3), d = mix(VIOLET, INK, .3);
    at(-1, 0, 1, -.09, () => {
      shape(css(d), oval(0, 15, 23, 7)); shape(css(c), oval(0, 13, 23, 6.4)); shape(css(d), oval(0, 12, 14, 3.6));
      shape(vgrad(-20, 14, css(c), css(mix(VIOLET, FG, .08))), p => { p.moveTo(-15, -18); p.quadraticCurveTo(-10, -4, -11.5, 12); p.quadraticCurveTo(0, 17, 11.5, 12); p.quadraticCurveTo(10, -4, 15, -18); p.closePath(); });
      shape(css(mix(VIOLET, FG, .55)), oval(0, -18, 15, 4)); shape(css(FG, .35), box(-9.5, -10, 3, 13, 1.5));
      at(9, -5, 1, .3, () => { shape(css(FG), box(-6.5, -10, 13, 19, 2.4), css(d), .8); shape(css(FIRE), heart(0, -3, 4)); });
      shape(css(TANGERINE), p => { p.moveTo(-11.2, 3); p.quadraticCurveTo(0, 8, 11.2, 3); p.lineTo(11.6, 11); p.quadraticCurveTo(0, 16, -11.6, 11); p.closePath(); });
    });
  },
  () => { // spotted mushroom
    shape(css(mix(MINT, INK, .12)), poly([[-17, 22], [-15, 12], [-10, 18], [-7, 11], [-2, 22]])); shape(css(mix(MINT, INK, .12)), poly([[17, 22], [16, 14], [11, 18], [9, 12], [3, 22]]));
    shape(vgrad(0, 22, css(mix(GOLD, INK, .18)), css(mix(GOLD, FG, .7))), p => { p.moveTo(-6, 0); p.quadraticCurveTo(-5, 12, -9, 20); p.quadraticCurveTo(0, 25, 9, 20); p.quadraticCurveTo(5, 12, 6, 0); });
    shape(css(mix(GOLD, FG, .6)), oval(0, 3, 21, 5)); shape(vgrad(-22, 4, css(mix(FIRE, STRAWBERRY, .3)), css(FIRE)), p => { p.moveTo(-24, 2); p.bezierCurveTo(-21, -14, -9, -22, 1, -22); p.bezierCurveTo(12, -22, 22, -13, 24, 2); p.quadraticCurveTo(0, -4, -24, 2); });
    [[-1, -13, 5, 4], [-13, -6, 3.6, 3], [12, -7, 4.2, 3.4], [-8, -16, 1.8, 1.5], [3, -4.6, 2.4, 1.7], [18.5, -2.6, 1.8, 1.6]].forEach(q => shape(css(FG), oval(...q)));
  },
  () => at(0, 0, 1, .32, () => { // ornate golden key
    const lit = css(mix(GOLD, FG, .5)), dim = css(mix(TANGERINE, INK, .25)), rings = c => [[0, -16.5], [-8, -8], [8, -8]].forEach(([x, y]) => { c.moveTo(x + 5.6, y); c.arc(x, y, 5.6, 0, TAU); });
    const body = c => { box(-2.8, -4, 5.6, 28, 2.4)(c); box(0, 10.5, 12, 4.6, 1.2)(c); box(0, 18, 10, 5, 1.2)(c); box(-6, 0, 12, 4, 2)(c); };
    shape(null, rings, dim, 5.6); shape(css(GOLD), body, dim, 1.4); shape(null, rings, css(GOLD), 3.6); shape(lit, box(-1.6, 5, 1.6, 17, .8));
    shape(css(GOLD), oval(0, -9.5, 7), dim, 1); shape(css(FIRE), heart(0, -9.2, 4.6)); shape(css(FG, .8), oval(-2, -11, 1.3, .9, -.6));
  }),
  () => { // flamingo
    const c = mix(STRAWBERRY, FG, .3), d = mix(STRAWBERRY, FG, .08); g.lineCap = g.lineJoin = 'round';
    shape(null, p => { p.moveTo(3, 7); p.lineTo(3, 25); p.lineTo(-2.4, 25); p.moveTo(9, 7); p.lineTo(14.6, 16); p.lineTo(4, 17); }, css(mix(TANGERINE, FG, .25)), 2.4);
    shape(css(d), p => { p.moveTo(10, -5); p.quadraticCurveTo(20, -7, 25, 0); p.quadraticCurveTo(20, 5, 10, 6); }); shape(css(c), oval(4, 1.4, 14.5, 9.2, .1));
    tube([[0, 3], [-11, 3], [-14.5, -4], [-6, -8.6], [-3, -15], [-8, -20]], [12, 9, 6.4, 5.6, 5.4, 5], css(c)); shape(css(c), oval(-8, -16.5, 5.6));
    shape(css(FG), p => { p.moveTo(-12, -20); p.quadraticCurveTo(-21, -19, -21, -11); p.quadraticCurveTo(-16, -13, -11, -13); }); shape(css(INK), p => { p.moveTo(-20, -15.4); p.quadraticCurveTo(-22, -9, -18.6, -6.5); p.quadraticCurveTo(-17.4, -10, -15.6, -13.2); });
    shape(css(d), p => { p.moveTo(-3, 0); p.quadraticCurveTo(6, -8, 18, 1); p.quadraticCurveTo(8, 12, -3, 0); }); shape(css(FG), oval(-8.2, -17.8, 2.3)); shape(css(INK), oval(-8.6, -17.6, 1.5)); shape(css(FG, .5), oval(1, -4.4, 4, 1.3, -.25));
  },
  () => { // snap-dragon-fly: plum pudding, holly wings, a raisin burning in brandy
    const leaf = [[7, -6.5], [14, -7], [20, -4.5], [25, 0], [20, 4.5], [14, 7], [7, 6.5], [0, 0]], pud = mix(TANGERINE, INK, .52);
    for (const s of [-1, 1]) for (const [y, a, k] of [[-2, -.42, 1], [4, .32, .84]]) { g.save(); g.scale(s, 1); at(3, y, k, a, () => { shape(css(mix(MINT, INK, a < 0 ? .06 : .26)), p => { let o = [0, 0]; p.moveTo(0, 0); for (const q of leaf) { p.quadraticCurveTo((o[0] + q[0]) / 2, (o[1] + q[1]) * .3, q[0], q[1]); o = q; } }); shape(null, p => { p.moveTo(4, 0); p.lineTo(21, 0); }, css(mix(MINT, FG, .6)), 1.3); }); g.restore(); }
    [[24, 1.9], [20.4, 2.5], [15.8, 3.2]].forEach(([y, r]) => { shape(css(mix(VIOLET, FG, .12)), oval(0, y, r), css(mix(VIOLET, FG, .6)), 1); shape(css(FG, .8), oval(-r * .35, y - r * .35, r * .25)); }); shape(css(pud), oval(0, 3, 11.4, 10.4), css(mix(pud, FG, .3)), .8);
    shape(css(FG), p => { p.moveTo(-11, 1); p.bezierCurveTo(-10, -10, 10, -10, 11, 1); p.quadraticCurveTo(8.4, 5, 6, 1); p.quadraticCurveTo(2.6, 7, -1, 2); p.quadraticCurveTo(-6, 6, -11, 1); }); [[-5.4, 8], [2.4, 9.4], [7, 5.4]].forEach(q => shape(css(FIRE), oval(...q, 1.4)));
    shape(css(TANGERINE), p => { p.moveTo(-7.5, -11); p.quadraticCurveTo(-9, -17, -5, -21); p.quadraticCurveTo(-4, -18, -2.6, -18); p.quadraticCurveTo(-2, -23, 1, -26); p.quadraticCurveTo(2, -20, 4, -18.4); p.quadraticCurveTo(5, -20, 5.4, -22); p.quadraticCurveTo(9.4, -16, 7.5, -11); p.bezierCurveTo(6, -4, -6, -4, -7.5, -11); });
    shape(css(mix(GOLD, FG, .5)), oval(0, -11.6, 6.2)); shape(css(mix(VIOLET, INK, .55)), oval(0, -11, 5)); [-2, 2].forEach(x => { shape(css(FG), oval(x, -11.6, 1.5)); shape(css(INK), oval(x, -11.3, .8)); });
  },
  () => { // jellyfish
    const c = mix(VIOLET, FG, .45), w = (x, k, col) => tube([[x, 0], [x - 3 * k, 6], [x + 3 * k, 12], [x - 2 * k, 18], [x + 2 * k, 24]], [4.4, 4, 3.6, 3, 1.4], css(col));
    w(-13, 1, AQUA); w(-4.6, -1, MAUVE); w(4.6, 1, MAUVE); w(13, -1, AQUA);
    shape(vgrad(-22, 6, css(mix(c, FG, .4)), css(mix(VIOLET, STRAWBERRY, .35))), p => { p.moveTo(-20, 3); p.bezierCurveTo(-21, -30, 21, -30, 20, 3); for (let x = 20; x > -20; x -= 8) p.quadraticCurveTo(x - 4, 8, x - 8, 3); });
    shape(css(FG, .75), oval(-9, -14, 4.6, 2.6, -.7)); [-6, 6].forEach(x => { shape(css(INK), oval(x, -5, 2, 2.7)); shape(css(FG), oval(x - .6, -6, .8)); shape(css(STRAWBERRY, .6), oval(x * 1.9, -1, 2.4, 1.5)); }); g.lineCap = 'round'; shape(null, p => p.arc(0, -3, 3, .3, PI - .3), css(INK), 1.5);
  },
  () => at(0, .4, .95, .4, () => { // sea turtle
    const c = mix(MINT, FG, .25), sh = mix(TANGERINE, INK, .3);
    for (const s of [-1, 1]) { shape(css(c), p => { p.moveTo(s * 8, -10); p.bezierCurveTo(s * 18, -17, s * 26, -8, s * 24, 6); p.bezierCurveTo(s * 20, -2, s * 14, -3, s * 10, 0); }); shape(css(mix(c, INK, .14)), oval(s * 12, 17, 4, 7.4, -s * .8)); }
    shape(css(c), poly([[-3, 18], [3, 18], [0, 25]])); shape(css(c), oval(0, -17, 7, 7.6)); shape(css(sh), oval(0, 3, 14.6, 17)); shape(vgrad(-14, 20, css(GOLD), css(TANGERINE)), oval(0, 2.4, 12.6, 14.8));
    shape(null, p => { poly([[0, -6], [6, -2], [6, 6], [0, 10], [-6, 6], [-6, -2]])(p); [[0, -6, 0, -12], [6, -2, 11, -5], [6, 6, 11, 10], [0, 10, 0, 17], [-6, 6, -11, 10], [-6, -2, -11, -5]].forEach(q => { p.moveTo(q[0], q[1]); p.lineTo(q[2], q[3]); }); }, css(sh), 1.8);
    [-3.6, 3.6].forEach(x => { shape(css(INK), oval(x, -18.6, 1.6, 2)); shape(css(FG), oval(x - .5, -19.4, .6)); }); g.lineCap = 'round'; shape(null, p => p.arc(0, -16.6, 2.2, .4, PI - .4), css(INK), 1.2);
  }),
  () => { // narwhal
    const c = mix(mix(AQUA, VIOLET, .35), FG, .3); at(13, -8, 1, .62, () => { shape(css(mix(GOLD, FG, .4)), poly([[-3.2, 0], [0, -20], [3.2, 0]])); g.lineCap = 'round'; shape(null, p => { [[-2.6, -2, 2.4, -4], [-2, -7, 1.8, -9], [-1.3, -12, 1, -13.6]].forEach(q => { p.moveTo(q[0], q[1]); p.lineTo(q[2], q[3]); }); }, css(mix(TANGERINE, INK, .2)), 1.4); });
    shape(css(c), p => { p.moveTo(20, 3); p.bezierCurveTo(20, -14, -4, -15, -13, 0); p.quadraticCurveTo(-17, 4, -18, -3); p.quadraticCurveTo(-27, -4, -26, -14); p.quadraticCurveTo(-20, -13, -17, -9); p.quadraticCurveTo(-14, -15, -8, -15); p.quadraticCurveTo(-8, -7, -13, -3); p.lineTo(-14, 4); p.bezierCurveTo(-10, 22, 19, 22, 20, 3); });
    shape(css(FG), p => { p.moveTo(19.6, 6); p.quadraticCurveTo(4, 12, -11, 10); p.bezierCurveTo(-4, 21, 17, 20, 19.6, 6); }); shape(css(mix(c, INK, .22)), oval(1, 13, 3.4, 6.6, .7)); [[-3, -4], [2, -7], [-7, 2], [0, 1]].forEach(q => shape(css(mix(c, INK, .3)), oval(...q, 1.3)));
    shape(css(INK), oval(12, 1, 2, 2.5)); shape(css(FG), oval(11.4, .1, .8)); shape(css(STRAWBERRY, .6), oval(8, 5, 2.4, 1.5));
  },
  () => { // open treasure chest, full of pearls
    const w = mix(TANGERINE, INK, .42), e = css(GOLD);
    shape(css(mix(w, INK, .3)), p => { p.moveTo(-21, -3); p.lineTo(-23, -12); p.bezierCurveTo(-20, -25, 20, -25, 23, -12); p.lineTo(21, -3); p.closePath(); }, e, 2.6); shape(css(mix(w, INK, .62)), p => { p.moveTo(-18, -2); p.lineTo(-19, -10); p.bezierCurveTo(-15, -18, 15, -18, 19, -10); p.lineTo(18, -2); p.closePath(); });
    [[-13, -3, 5], [13, -3, 5], [-5, -5, 5.6], [5.5, -5.4, 5.4], [0, -11, 4.8], [-9.5, -9, 3.6], [10, -9.4, 3.6]].forEach(([x, y, r], i) => { shape(css(mix(i % 3 ? FG : MAUVE, MAGNESIUM, .2)), oval(x, y, r), css(mix(VIOLET, INK, .4)), .7); shape(css(FG), oval(x - r * .3, y - r * .35, r * .3)); });
    shape(vgrad(0, 20, css(mix(TANGERINE, INK, .28)), css(w)), box(-22, 0, 44, 21, 3), e, 2.6); shape(css(mix(w, INK, .35)), box(-20, 9.4, 40, 1.6, 0)); [-13, 13].forEach(x => shape(e, box(x - 2.4, 0, 4.8, 21, 0)));
    shape(css(mix(GOLD, FG, .4)), box(-5, -2, 10, 11, 3), css(w), 1); shape(css(INK), oval(0, 2.4, 1.7)); shape(css(INK), box(-.8, 2.4, 1.6, 4, .6));
  },
  () => { // a ship in a bottle
    const glass = p => { p.moveTo(14, -7); p.lineTo(20, -6); p.lineTo(20, 6); p.lineTo(14, 7); p.bezierCurveTo(10, 8, 9, 18, -2, 18); p.lineTo(-14, 18); p.bezierCurveTo(-29, 18, -29, -16, -14, -16); p.lineTo(-2, -16); p.bezierCurveTo(9, -16, 10, -8, 14, -7); };
    shape(null, p => { p.moveTo(-14, -16); p.lineTo(0, -25); p.lineTo(15, -7); }, css(GOLD), 1.6); shape(css(mix(TANGERINE, INK, .3)), box(18, -4.6, 8.6, 9.2, 2)); shape(css(mix(AQUA, INK, .55), .92), glass);
    g.save(); g.beginPath(); glass(g); g.clip(); shape(css(AQUA), p => { p.moveTo(-28, 9); for (let x = -28; x < 20; x += 8) p.quadraticCurveTo(x + 4, 5.5, x + 8, 9); p.lineTo(20, 20); p.lineTo(-28, 20); }); g.restore();
    shape(css(FIRE), p => { p.moveTo(-20, 3); p.lineTo(5, 3); p.quadraticCurveTo(3, 11, -2, 11); p.lineTo(-13, 11); p.quadraticCurveTo(-18, 10, -20, 3); }); shape(css(GOLD), box(-8.8, -13, 1.8, 17, 0)); shape(css(TANGERINE), poly([[-7, -13.6], [-1, -11.4], [-7, -9.4]]));
    shape(css(FG), p => { p.moveTo(-6, -8); p.quadraticCurveTo(4, -5, 3, 1); p.lineTo(-6, 1); }); shape(css(mix(FG, MAUVE, .35)), p => { p.moveTo(-10, -10); p.quadraticCurveTo(-18, -6, -18, 1); p.lineTo(-10, 1); });
    shape(null, glass, css(mix(AQUA, FG, .8)), 2); g.lineCap = 'round'; shape(null, p => { p.moveTo(-22, -4); p.quadraticCurveTo(-20, -11.5, -14, -12.4); }, css(FG, .9), 2.4);
  },
  () => { // snowman in a bobble hat
    const sn = css(mix(FG, AQUA, .16)); g.lineCap = 'round'; shape(null, p => { p.moveTo(-12, 7); p.lineTo(-23, -1); p.moveTo(-19, 2); p.lineTo(-24, 4); p.moveTo(12, 7); p.lineTo(23, -1); p.moveTo(19, 2); p.lineTo(24, 4); }, css(mix(mix(TANGERINE, INK, .3), FG, .2)), 2.4);
    shape(sn, oval(0, 13, 15, 12)); shape(css(FG), oval(-1, 12, 13, 10.4)); shape(sn, oval(0, -6, 11)); shape(css(FG), oval(-.8, -6.6, 9.8));
    shape(css(AQUA), p => { p.moveTo(-11, -9); p.bezierCurveTo(-11, -23, 11, -23, 11, -9); }); shape(css(mix(AQUA, FG, .6)), box(-12, -12, 24, 5, 2.5)); shape(css(FG), oval(0, -20, 3.8));
    shape(css(mix(FIRE, INK, .18)), poly([[4, 3], [10, 3], [12, 15], [6, 16]])); shape(css(FIRE), box(-11, 1, 22, 5.6, 2.8)); [11, 17].forEach(y => shape(css(INK), oval(-1, y, 1.5)));
    [-4, 4].forEach(x => shape(css(INK), oval(x, -4.6, 1.6, 2))); shape(css(TANGERINE), p => { p.moveTo(-.6, -4); p.lineTo(10, -.6); p.lineTo(-.6, -.6); p.arc(-.6, -2.3, 1.7, PI / 2, PI * 1.5); });
  },
  () => { // toy drum and its two sticks
    const st = css(mix(TANGERINE, FG, .55)); shape(vgrad(-4, 20, css(FIRE), css(mix(FIRE, INK, .3))), p => { p.moveTo(-20, -4); p.lineTo(-20, 15); p.bezierCurveTo(-16, 25, 16, 25, 20, 15); p.lineTo(20, -4); });
    g.lineJoin = 'round'; shape(null, p => { [[-20, 0], [-14, 18], [-7, 4], [0, 21], [7, 4], [14, 18], [20, 0]].forEach((q, i) => i ? p.lineTo(...q) : p.moveTo(...q)); }, css(FG), 2);
    shape(null, p => { p.moveTo(-20, 15); p.bezierCurveTo(-16, 25, 16, 25, 20, 15); }, css(GOLD), 4); shape(css(GOLD), oval(0, -3, 22, 7.6)); shape(css(mix(TANGERINE, INK, .2)), oval(0, -4, 19.4, 5.6)); shape(css(FG), oval(0, -3.6, 18.6, 4.9));
    g.lineCap = 'round'; for (const s of [-1, 1]) { shape(null, p => { p.moveTo(s * 20, -20); p.lineTo(-s * 5, -5); }, css(mix(TANGERINE, INK, .35)), 4); shape(null, p => { p.moveTo(s * 20, -20); p.lineTo(-s * 5, -5); }, st, 2.6); shape(st, oval(-s * 5.4, -4.8, 3.6, 3)); }
  },
  () => { // gingerbread house
    const b = mix(TANGERINE, INK, .34), roof = c => { c.moveTo(-23, 0); c.lineTo(0, -21); c.lineTo(23, 0); };
    shape(css(mix(b, INK, .2)), box(9, -20, 7, 14, 1)); shape(css(FG), box(8, -22, 9, 5, 2.5)); shape(css(b), poly([[-17, 21], [-17, -4], [0, -19], [17, -4], [17, 21]])); shape(css(FG), box(-20, 18.6, 40, 5, 2.5));
    g.lineCap = g.lineJoin = 'round'; shape(null, roof, css(FG), 7.6); for (let i = 0; i < 6; i++) { const x = -20 + i * 8; shape(css(FG), oval(x, 1.6 - 18 * (1 - abs(x) / 20), 3.2, 4)); }
    [[-19, -3.4], [-12.6, -9.4], [-6.3, -15], [0, -20.6], [6.3, -15], [12.6, -9.4], [19, -3.4]].forEach((q, i) => shape(css([FIRE, MINT, AQUA, STRAWBERRY][i % 4]), oval(...q, 2.3)));
    shape(css(FIRE), p => { p.moveTo(-5, 19); p.lineTo(-5, 9); p.arc(0, 9, 5, PI, 0); p.lineTo(5, 19); }, css(FG), 1.6); shape(css(GOLD), oval(2.4, 12, 1.1)); [-11.4, 11.4].forEach(x => { shape(css(GOLD), box(x - 3.2, 5, 6.4, 7, 1), css(FG), 1.4); shape(css(FG), box(x - .5, 5, 1, 7, 0)); }); shape(css(FG), heart(0, -3.6, 3));
  },
  () => { // reindeer, red nose
    const f = mix(mix(TANGERINE, INK, .3), FG, .12), a = css(mix(GOLD, FG, .3)); g.lineCap = g.lineJoin = 'round';
    for (const s of [-1, 1]) { shape(null, p => { p.moveTo(s * 4, -8); p.quadraticCurveTo(s * 13, -11, s * 24.6, -20); p.moveTo(s * 7.6, -9.6); p.quadraticCurveTo(s * 9.6, -15, s * 8, -22); p.moveTo(s * 15.4, -13.4); p.quadraticCurveTo(s * 17, -17, s * 16.4, -22); }, a, 3.2); shape(css(f), oval(s * 17, 1, 7, 3.8, -s * .35)); shape(css(MAUVE), oval(s * 17, 1, 4.4, 1.9, -s * .35)); }
    shape(css(f), blob([[-13, -10], [0, -14], [13, -10], [14, 4], [12, 18], [0, 25], [-12, 18], [-14, 4]])); shape(css(mix(f, FG, .55)), oval(0, 14, 9.6, 8)); shape(css(mix(f, FG, .3)), oval(0, -8, 3, 2.4));
    [-6, 6].forEach(x => { shape(css(INK), oval(x, 0, 2.3, 3)); shape(css(FG), oval(x - .7, -1.1, .9)); }); shape(null, p => p.arc(0, 15, 4, .3, PI - .3), css(INK), 1.5); shape(css(FIRE), oval(0, 9.6, 5.4, 4.8)); shape(css(FG, .85), oval(-1.8, 7.8, 1.6, 1.1, -.5));
  },
  () => { // comet with a swirling tail
    const t = (o, w, c) => tube([[-9, 10 + o * .5], [2, 9 + o], [13, 2 + o], [16, -9 + o * .4], [8, -17 - o * .2], [0, -13], [3, -8]], [w, w, w * .9, w * .75, w * .55, w * .4, 1], css(c));
    t(5, 10, VIOLET); t(0, 9, AQUA); t(-4, 6, MINT); t(-7, 3, FG);
    shape(css(GOLD), star(-10, 9, 16.5, 9, 7, .3)); shape(css(mix(GOLD, FG, .6)), oval(-10, 9, 8.4)); [-13, -7].forEach(x => shape(css(INK), oval(x, 8, 1.5, 2))); g.lineCap = 'round'; shape(null, p => p.arc(-10, 10.4, 2.6, .3, PI - .3), css(INK), 1.4);
    [[20, 12, 4], [-15, -14, 5], [22, -18, 3.4]].forEach(([x, y, r]) => shape(css(FG), star(x, y, r, r * .3, 4)));
  },
);
/* the colour each one glows, and of its globe: chosen to set it off */
HUES.push(VIOLET, MINT, STRAWBERRY, AQUA, FIRE, VIOLET, AQUA, VIOLET, AQUA, MINT, AQUA, GOLD, MINT, FIRE, VIOLET);
