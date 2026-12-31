// a player with a slow hand: sees the next note, reacts late, moves at a limited speed, and misjudges the place a little
// the same bell-shaped error for the same note every time, so runs can be compared
const r = q => { const x = Math.sin(q * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }, bell = i => Math.sqrt(-2 * Math.log(r(i) + 1e-9)) * Math.cos(6.2832 * r(i + .5));
export const player = (e, { speed = 500, lag = .2, miss = 0 } = {}) => () => {
  const s = e.api.scene; if (s.name !== 'play' || s.run.paused) return; const W = e.api.W, beat = s.song.spb / s.pace();
  s.lanes.forEach(l => {
    const ahead = l.notes.findIndex((n, i) => i >= l.i && n.t > s.run.t - .02 / beat), i = ahead < 0 ? l.i : ahead, n = l.notes[i]; if (!n) return;
    const prev = l.notes[ahead - 1]; if (prev && (s.run.t - prev.t) * beat < lag * Math.min(1, (n.t - prev.t) * beat / .6)) return;
    const m = speed / 60 / (W - 116 * e.api.u), aim = s.spot(n) + miss * bell(i + (l.girl === 'ariel' ? 500 : 0)) / (W - 116 * e.api.u); l.to += Math.max(-m, Math.min(m, aim - l.to)); l.moved = 9;
  });
};
/* A hand as Fitts measured hands: what limits it is not a speed but the bits it can bring in a second. To be D away after a time MT it lands within We = D / (2^(TP * MT) - 1), which is 4.133 times the spread of its misses. So the less time a leap leaves, the further off it is, and with time enough it is as good as sure.
   `bits`: a finger on glass brings 7.5 a second along a line when it is a very good one (MacKenzie 2015), and between 3.5 and 4.5 when it isn't. It leaves for the next note as soon as the last one is due, and is there just before the next. */
export const hand = (e, { bits = 6 } = {}) => { let now = -1, from = .5, left = 0, off = 0; return () => {
  const s = e.api.scene; if (s.name !== 'play' || s.run.paused) return; const l = s.lanes[0], way = e.api.W - 116 * e.api.u, beat = s.song.spb / s.pace(), t = s.run.t, i = l.notes.findIndex((n, j) => j >= l.i && n.t > t - .02 / beat); if (i < 0) return; const n = l.notes[i];
  if (i !== now) { now = i; from = l.to; left = t; const time = Math.max(.02, (n.t - t) * beat); off = Math.abs(s.spot(n) - from) / (Math.pow(2, bits * time) - 1) / 4.133 * bell(i + 1); }
  const f = Math.min(1, (t - left) / Math.max(.01, (n.t - left) * .85)); l.to = from + (s.spot(n) + off - from) * f * f * (3 - 2 * f); l.moved = 9;
}; };
