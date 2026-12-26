/* A player who sees what is in the way. bot.mjs only ever goes for the next note, so nothing with an obstacle in it could be tested by playing. This one keeps to the notes and, whenever a grumpy one comes by, is somewhere else at that
   moment: it steps to the nearer free side just before, and is back for the next note. It knows only what is on the screen: where the next notes are, where the grumpy ones are now, and how wide they are.
   `patience`: how much time to spare, in seconds, she wants for getting past one; with less than that she waits on her side until it has gone by. */
export const nimble = (e, { speed = 1600, patience = .14 } = {}) => () => {
  const s = e.api.scene; if (s.name !== 'play' || s.run.paused) return; const W = e.api.W, u = e.api.u, beat = s.song.spb / s.pace(), way = W - 116 * u, wide = 40 * u / way, t = s.run.t; let near = 0;
  s.lanes.forEach(l => {
    const n = l.notes.find((q, i) => i >= l.i && !l.res[i]); if (!n) return; let to = s.spot(n);
    const b = s.bumps.find(q => q.t > t - .02 / beat && (q.t - t) * beat < .5); if (b && n.t > b.t - 1e-6) {
      const at = s.drift(b), gap = wide * 1.12, here = l.x >= at ? 1 : -1, there = to >= at ? 1 : -1, late = (Math.abs(l.x - at) + gap) * way / speed + patience > (b.t - t) * beat;   // too late to get past it: wait on this side until it has gone by
      if (here !== there && late) { to = Math.abs(l.x - at) >= gap ? l.x : at + here * gap; near = 1; } else if (Math.abs(to - at) < gap) { to = at + ((to >= at && at + gap <= 1) || at - gap < 0 ? 1 : -1) * gap; near = 1; }
    }
    const m = speed / 60 / way; l.to += Math.max(-m, Math.min(m, to - l.to)); l.moved = 9;
  }); return near;
};
