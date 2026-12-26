/* ---------- the songs: old enough to belong to everyone, and one written for this game ----------
   lower case = octave 4, upper case = octave 5, ' = octave 6, # = sharp, number = beats */
const A1 = 'C.75 C.25 C1 D1 E.75 E.25 E1.5 E.5 D.5 E.5 F1 b1 ', FIR_A = 'g1 ' + A1, FIR_B = 'G.5 G.5 E.5 A1.5 G.5 G.5 F.5 F1.5 F.5 F.5 D.5 G1.5 F.5 F.5 E.5 E2 ';
const DECK_A = 'G1.5 F.5 E1 D1 C1 D1 E1 C1 D.5 E.5 F.5 D.5 E1.5 D.5 C1 b1 C2 ', DECK_B = "D1.5 E.5 F1 D1 E1.5 F.5 G1 D1 E.5 F#.5 G1 A.5 B.5 C'1 B1 A1 G2 G1.5 F.5 E1 D1 C1 D1 E1 C1 A.5 A.5 A.5 A.5 G1.5 F.5 E1 D1 C2 ";
const ODE = 'E1 E1 F1 G1 G1 F1 E1 D1 C1 C1 D1 E1 ', WEN = 'C1 C1 C1 D1 C1 C1 g2 a1 g1 a1 b1 C2 C2 ', ANG = 'E1 E1 E1 G1 G1.5 F.5 E2 E1 D1 E1 G1 E1.5 D.5 C2 ', GLO = 'G2 A.5 G.5 F.5 E.5 F2 G.5 F.5 E.5 D.5 E2 F.5 E.5 D.5 C.5 D1.5 g.5 g2 C1 D1 E1 F1 ';
const WISH = 'C1 C.5 D.5 C.5 b.5 a1 a1 a1 D1 D.5 E.5 D.5 C.5 b1 g1 g1 E1 E.5 F.5 E.5 D.5 C1 a1 g.5 g.5 a1 D1 b1 ', REST = 'a1 E1 E1 D1 C1 b1 a1 g1 a1 b1 C1 D1 ';
const JOY = "C'1 B.75 A.25 G1.5 F.5 E1 D1 C1.5 G.5 A1.5 A.5 B1.5 B.5 C'1.5 C'.5 C'.5 B.5 A.5 G.5 G.75 F.25 E.5 C'.5 C'.5 B.5 A.5 G.5 G.75 F.25 E.5 E.5 E.5 E.5 E.5 E.25 F.25 G1.5 F.25 E.25 D.5 D.5 D.5 D.25 E.25 F1.5 E.25 D.25 C.5 C'1 A.5 G.75 F.25 E.5 F.5 E1 D1 C2 ";
const GRA = 'a1 C2 D1 E1.5 F.5 E1 D2 b1 g1.5 a.5 b1 ', GRB = 'G3 G1.5 F#.5 E1 D2 b1 g1.5 a.5 b1 ', ELI = 'E.5 D#.5 E.5 b.5 D.5 C.5 a1.5 c.5 e.5 a.5 b1.5 e.5 g#.5 b.5 C1.5 e.5 E.5 D#.5 E.5 D#.5 E.5 b.5 D.5 C.5 a1.5 c.5 e.5 a.5 b1.5 e.5 C.5 b.5 a1.5 ';
const TWI = 'C1 C1 G1 G1 A1 A1 G2 F1 F1 E1 E1 D1 D1 C2 ', NAC = 'C1.5 g.5 C1.5 g.5 C.5 g.5 C.5 E.5 G2 F1.5 D.5 F1.5 D.5 F.5 D.5 b.5 D.5 g2 ', TUR = 'C2 D.5 C.5 b.5 C.5 E2 F.5 E.5 D#.5 E.5 B.5 A.5 G#.5 A.5 B.5 A.5 G#.5 A.5 ';
const HOP = 'a1 E.5 E.5 D#1 D1 C.5 D.5 C.5 b.5 a2 f1 C.5 C.5 b1 a1 g#.5 a.5 b.5 g#.5 e2 a1 E.5 E.5 D#1 E1 G.5 F.5 E.5 D.5 C2 D.5 F.5 E.5 D.5 C1 b1 a1 e1 a2 ';
const SONGS = [
  { id: 'jingle', icon: 8, bpm: 120, bar: 4, pickup: 0, per: 4, shift: 0, bells: 1,   // Pierpont, 1857
    notes: 'g1 E1 D1 C1 g3 g.5 g.5 g1 E1 D1 C1 a4 a1 F1 E1 D1 b4 G1 G1 F1 D1 E4 g1 E1 D1 C1 g4 g1 E1 D1 C1 a3 a1 a1 F1 E1 D1 G1 G1 G1 G1 A1 G1 F1 D1 C2 G2 '
      + 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2 E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 G1 G1 F1 D1 C4',
    chords: 'C C C F F G G C C C C F F G G C C C C C F C D G C C C C F C G C' },
  { id: 'silent', icon: 5, bpm: 96, bar: 3, pickup: 0, per: 3, shift: 3,               // Gruber, 1818
    notes: 'g1.5 a.5 g1 e3 g1.5 a.5 g1 e3 D2 D1 b3 C2 C1 g3 a2 a1 C1.5 b.5 a1 g1.5 a.5 g1 e3 a2 a1 C1.5 b.5 a1 g1.5 a.5 g1 e3 D2 D1 F1.5 D.5 b1 C3 E3 C1.5 g.5 e1 g1.5 f.5 d1 c6',
    chords: 'C C C C G G C C F F C C F F C C G G C C C G C C' },
  { id: 'fir', icon: 11, bpm: 92, bar: 3, pickup: 1, per: 3, shift: 0,                 // traditional, words 1824
    notes: FIR_A + 'D1 C1 ' + FIR_A + 'D1 C.5 ' + FIR_B + FIR_A + 'D1 C.5 ' + FIR_B + FIR_A + 'D1 C1',
    chords: 'C C G C C C G C Dm Dm G C C C G C Dm Dm G C C C G C' },
  { id: 'deck', icon: 10, bpm: 126, bar: 4, pickup: 0, per: 2, shift: -5, bells: 1,    // Welsh, 16th century
    notes: DECK_A + DECK_A + DECK_B + DECK_B,
    chords: ('C C C C G C G C ' + 'C C C C G C G C ' + 'G G C G Em C D G C C C C F C G C ' + 'G G C G Em C D G C C C C F C G C').trim() },
  { id: 'ode', icon: 4, bpm: 132, bar: 4, pickup: 0, per: 2, shift: 0, name: ['Ode to Joy', 'Hymne à la joie'],                                  // Beethoven, 1824
    notes: ODE + 'E1.5 D.5 D2 ' + ODE + 'D1.5 C.5 C2 D1 D1 E1 C1 D1 E.5 F.5 E1 C1 D1 E.5 F.5 E1 D1 C1 D1 g2 ' + ODE + 'D1.5 C.5 C2', chords: 'C C G G C C C G C C G G C C G C G C G C G E Am G C C G G C C G C' },
  { id: 'wence', icon: 8, bpm: 138, bar: 4, pickup: 0, per: 2, shift: 0, bells: 1, name: ['Good King Wenceslas', 'Le bon roi Venceslas'],     // Piae Cantiones, 1582
    notes: WEN + WEN + 'G1 F1 E1 D1 E1 D1 C2 a1 g1 a1 b1 C2 C2 g1 g1 a1 b1 C1 C1 D2 G1 F1 E1 D1 C2 F2 C4', chords: 'C C C C F G C C C C C C F G C C C G C C F G C C C G C G C G C F C C' },
  { id: 'gloria', icon: 5, bpm: 126, bar: 4, pickup: 0, per: 2, shift: 0, name: ['Angels We Have Heard', 'Les anges dans nos campagnes'],     // French, 18th century
    notes: ANG + ANG + GLO + 'E2 D2 ' + GLO + 'E2 D2 C4', chords: 'C C G C C C G C C C G C C C G C C C F G C C G G C F C G C C F G C C G G C F C G C C' },
  { id: 'wish', icon: 10, bpm: 152, bar: 3, pickup: 1, per: 3, shift: 0, bells: 1, name: ['We Wish You a Merry Christmas', 'Joyeux Noël à tous'], // English, 16th century
    notes: 'g1 ' + WISH + 'C2 g1 C1 C1 C1 b2 b1 C1 b1 a1 g2 D1 E1 D1 C1 G1 g1 g.5 g.5 a1 D1 b1 C2 g1 ' + WISH + 'C2', chords: 'C F D G E Am G C C G D G C C G C C F D G E Am G C' },
  { id: 'joy', icon: 2, bpm: 88, bar: 2, pickup: 0, per: 2, shift: -3, name: ['Joy to the World', 'Joie au monde'],                          // Mason, 1839
    notes: JOY + JOY, chords: 'C C G C F G C C C C C C C G G F C G C C C G C F G C C C C C C C G G F C G C' },
  { id: 'faithful', icon: 5, bpm: 116, bar: 4, pickup: 1, per: 2, shift: 0, name: ['O Come, All Ye Faithful', 'Peuple fidèle'],               // Wade, 1751
    notes: 'C1 C2 g1 C1 D2 g2 E1 D1 E1 F1 E2 D1 C1 C2 b1 a1 b1 C1 D1 E1 b2 a1.5 g.5 g4 G2 F1 E1 F2 E2 D1 E1 C1 D1 b1.5 a.5 g1 C1 C1 b1 C1 D1 C2 g1 E1 E1 D1 E1 F1 E2 D1 E1 F1 E1 D1 C1 b2 C1 F1 E2 D1.5 C.5 C3',
    chords: 'C C G G C C C G Am D G C G D G G C C F C G C G C C G C C C F C G G Am G C C G C C' },
  { id: 'hark', icon: 4, bpm: 124, bar: 4, pickup: 0, per: 2, shift: -2, name: ['Hark! The Herald Angels Sing', 'Écoutez le chant des anges'],    // Mendelssohn, 1840
    notes: 'g1 C1 C1.5 b.5 C1 E1 E1 D1 G1 G1 G1.5 F.5 E1 D1 E2 g1 C1 C1.5 b.5 C1 E1 E1 D1 G1 D1 D1.5 C.5 b1 a1 g2 G1 G1 G1 C1 F1 E1 E1 D1 G1 G1 G1 C1 F1 E1 E1 D1 A1 A1 A1 G1 F1 E1 F2 D1 E.5 F.5 G1.5 C.5 C1 D1 E2 A1.5 A.5 A1 G1 F1 E1 F2 D1 E.5 F.5 G1.5 C.5 C1 D1 C2',
    chords: 'C C C G C C G C C C C G G G D G C C C G C C C G F F Dm Dm G C G C F F Dm Dm G C G C' },
  { id: 'godrest', icon: 11, bpm: 140, bar: 4, pickup: 1, per: 2, shift: 0, name: ['God Rest Ye Merry', 'Que Dieu vous garde en joie'],         // English, 16th century
    notes: 'a1 ' + REST + 'E3 a1 ' + REST + 'E3 E1 F1 D1 E1 F1 G1 A1 E1 D1 C1 a1 b1 C1 D2 C1 D1 E2 F1 E1 E1 D1 C1 b1 a2 C.5 b.5 a1 D2 C1 D1 E1 F1 G1 A1 E1 D1 C1 b1 a3',
    chords: 'Am Am Am Em F G Em Em Am Am Am Em F G Em Em Dm F G Em Am G G G C C C G Am Am G G C F C G Am Am' },
  { id: 'greens', icon: 11, bpm: 138, bar: 3, pickup: 1, per: 3, shift: 0, name: ['Greensleeves', 'Greensleeves'],                              // English, 1580
    notes: GRA + 'C2 a1 a1.5 g#.5 a1 b2 g#1 e2 ' + GRA + 'C1.5 b.5 a1 g#1.5 f#.5 g#1 a6 ' + GRB + 'C2 a1 a1.5 g#.5 a1 b2 g#1 e3 ' + GRB + 'C1.5 b.5 a1 g#1.5 f#.5 g#1 a5',
    chords: 'Am Am G G Am Am E E Am Am G G Am E Am Am C C G G Am Am E E C C G G Am E Am Am' },
  { id: 'bells', icon: 8, bpm: 168, bar: 3, pickup: 0, per: 3, shift: 0, bells: 1, name: ['Carol of the Bells', 'Le carillon'],                  // Leontovych, 1916: grown here from its own four bells
    notes: 'C1 b.5 C.5 a1 '.repeat(8) + 'E1 D.5 E.5 C1 '.repeat(4) + 'A1 G.5 A.5 F1 '.repeat(2) + 'G1 F.5 G.5 E1 '.repeat(2) + 'E1 D.5 E.5 C1 '.repeat(4) + 'C1 b.5 C.5 a1 '.repeat(5) + 'a3', chords: 'Am G F Em Am G F Em Am G F C F F C C Am G F C Am G F Em Am Am' },
  { id: 'elise', icon: 1, bpm: 142, bar: 3, pickup: 1, per: 3, shift: 0, name: ['Für Elise', 'La lettre à Élise'],                              // Beethoven, 1810
    notes: 'E.5 D#.5 ' + ELI + 'b.5 C.5 D.5 E1.5 g.5 F.5 E.5 D1.5 f.5 E.5 D.5 C1.5 e.5 D.5 C.5 b2 E.5 D#.5 ' + ELI + 'e.5 a.5 C.5 A2', chords: 'Am Am E Am Am Am E Am C G Am E Am Am E Am Am Am E Am Am' },
  { id: 'fifth', icon: 9, bpm: 132, bar: 4, pickup: 1.5, per: 4, shift: 0, name: ['Beethoven’s Fifth', 'La Cinquième de Beethoven'],             // 1808
    notes: "E.5 E.5 E.5 C2.5 D.5 D.5 D.5 b2.5 E.5 E.5 E.5 C.5 F.5 F.5 F.5 E.5 C'.5 C'.5 C'.5 A2.5 E.5 E.5 E.5 b.5 F.5 F.5 F.5 E.5 D'.5 D'.5 D'.5 B2.5 E'.5 E'.5 D'.5 C'1 E'.5 E'.5 D'.5 C'1 A1 B2 F.5 F.5 F.5 D2.5 g.5 g.5 g.5 C2 D2 g4 "
      + 'g1 C1 b1 C1 D1 a1 a1 g1 g1 C1 b1 C1 D1 a1 a.5 E.5 E.5 E.5 C2.5 D.5 D.5 D.5 b2.5 E.5 E.5 E.5 A2.5', chords: 'Am E Am Am E E Am E Dm C G C G C G Am E Am' },
  { id: 'twinkle', icon: 4, bpm: 126, bar: 4, pickup: 0, per: 2, shift: 0, name: ['Mozart’s Twinkle', 'Ah ! vous dirai-je, maman'],              // Mozart, K. 265
    notes: TWI + 'G1 G1 F1 F1 E1 E1 D2 G1 G1 F1 F1 E1 E1 D2 ' + TWI + "D.5 C.5 b.5 C.5 A.5 G.5 F#.5 G.5 B.5 A.5 G#.5 A.5 C'.5 B.5 A.5 G.5 G.5 F.5 E.5 F.5 F.5 E.5 D#.5 E.5 E.5 D.5 C#.5 D.5 C2", chords: 'C C F C F C G C C F C G C F C G C C F C F C G C C C F C F C G C' },
  { id: 'nacht', icon: 9, bpm: 138, bar: 4, pickup: 0, per: 4, shift: 0, name: ['A Little Night Music', 'Petite musique de nuit'],               // Mozart, 1787
    notes: NAC + 'C1 C1.5 E.5 D.5 C.5 C.5 b.5 b1.5 D.5 F.5 b.5 D.5 C.5 C1.5 E.5 D.5 C.5 C.5 b.5 b1.5 D.5 F.5 b.5 C1 E1 D1 F1 E1 D1 C2 ' + NAC + 'C1.5 g.5 C2', chords: 'C C G G C G C G C C C C G G C' },
  { id: 'turca', icon: 3, bpm: 148, bar: 4, pickup: 2, per: 4, shift: 0, name: ['Turkish March', 'Marche turque'],                               // Mozart, 1783
    notes: 'b.5 a.5 g#.5 a.5 ' + TUR + "C'2 A1 C'1 B1 A1 G1 A1 B1 A1 G1 A1 B1 A1 G1 F#1 E2 E1 F1 G1 G1 A.5 G.5 F.5 E.5 D2 E1 F1 G1 G1 A.5 G.5 F.5 E.5 D2 C1 D1 E1 E1 F.5 E.5 D.5 C.5 b2 C1 D1 E1 E1 F.5 E.5 D.5 C.5 b2 b.5 a.5 g#.5 a.5 " + TUR + "C'2 A1 B1 C'1 B1 A1 G#1 A1 E1 F1 D1 C2 b2 a2",
    chords: 'Am Am Am Am Em Em Em Em C G C G Am E Am E Am Am Am F E Dm E Am' },
  { id: 'hop', icon: 0, bpm: 132, bar: 4, pickup: 0, per: 4, shift: 0, bells: 1, name: ['Midnight Hop', 'Bal de minuit'],                         // written for this game
    notes: HOP + "G1 E.5 G.5 C'1 G1 A.5 G.5 F.5 E.5 D2 F1 D.5 F.5 B1 F1 G.5 F.5 E.5 D.5 C2 E.5 E.5 A1 G#1 B1 A.5 B.5 C'.5 B.5 A2 F.5 E.5 D.5 C.5 b1 g#1 a1 E1 A2 " + HOP.trim(), chords: 'Am Am F E Am C Dm Am C G G C E Am E Am Am Am F E Am C Dm Am' },
];
SONGS[0].name = ['Jingle Bells', 'Vive le vent']; SONGS[1].name = ['Silent Night', 'Douce nuit']; SONGS[2].name = ['O Christmas Tree', 'Mon beau sapin']; SONGS[3].name = ['Deck the Halls', 'Décorons la maison'];
const CHORDS = { C: [0, 4, 7], F: [5, 9, 0], G: [7, 11, 2], D: [2, 6, 9], Dm: [2, 5, 9], Em: [4, 7, 11], E: [4, 8, 11], Am: [9, 0, 4] };
const DEGREE = { 0: 0, 1: 0, 2: 1, 3: 1, 4: 2, 5: 3, 6: 3, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6 };
const LEAD = 4; // beats before the first note
SONGS.forEach((song, level) => {
  const names = song.chords.split(' '); let t = LEAD; song.level = level; song.spb = 60 / song.bpm;
  song.chordAt = beat => CHORDS[names[clamp(floor((beat - LEAD - song.pickup) / song.per), 0, names.length - 1)]];
  song.melody = song.notes.trim().split(/\s+/).map(w => {
    const m = /^([a-gA-G])(#?)('?)([\d.]+)$/.exec(w), pc = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()] + (m[2] ? 1 : 0);
    const n = { t, d: +m[4], m: 60 + pc + (m[1] < 'a' ? 12 : 0) + (m[3] ? 12 : 0), deg: DEGREE[pc] }; t += n.d; return n;
  });
  song.end = t;
  // the second voice: the nearest chord note at least a third below
  song.harmony = song.melody.map(n => {
    let h = n.m - 3; const c = song.chordAt(n.t); while (!c.includes(h % 12)) h--;
    return { t: n.t, d: n.d, m: h, deg: DEGREE[h % 12] };
  });
  for (const v of [song.melody, song.harmony]) {
    const lo = min(...v.map(n => n.m)), hi = max(...v.map(n => n.m));
    v.forEach(n => { n.p = (n.m - lo) / (hi - lo); n.m += song.shift; });     // p: 0 low (left) to 1 high (right)
    let next = LEAD + 18; v.forEach(n => { if (n.t >= next && n.d >= 1) { n.gift = true; next = n.t + 34; } });
  }
});
