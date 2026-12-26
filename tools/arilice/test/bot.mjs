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
