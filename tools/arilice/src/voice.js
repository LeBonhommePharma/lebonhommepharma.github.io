/* ---------- singing along: how well does the voice follow the tune, from 0 to 1 ----------
   The phone's speaker plays that very tune into its own microphone, so all that the game itself sent out is taken away first: not by loudness, but because the game knows what it played.
   Only a few short windows of numbers are held for the sums, each one overwritten by the next, and only the one measure comes out. It works on about 8000 samples a second, in windows of 1/8 s, 31 times a second. */
function listener(rate) {
  const { exp, log, log2, sqrt, tanh } = Math, F = n => new Float64Array(n), sq = (a, b) => a * a + b * b, TINY = 1e-30;
  const EVERY = max(1, round(rate / 8000)), fs = rate / EVERY, N = 1024, HOP = N / 4, BINS = min(N / 2, floor(2700 / fs * N));   // above 2700 Hz a voice says nothing new about its pitch
  const TAPS = 12, TRI = TAPS * (TAPS + 1) / 2, HELD = 192, RING = N * 2;   // the path reaches twelve steps back, 0.36 s; the microphone is held back 24 ms, so even a very short way lies between two steps

  /* ---- waves in, spectra out ---- */
  const co = F(N / 2), si = F(N / 2), rev = new Uint16Array(N), win = F(N), re = F(N), im = F(N), wave = F(N), LONG = EVERY * 12, low = F(LONG), inMic = F(LONG), inOwn = F(LONG), mics = F(RING), owns = F(RING);
  for (let i = 0; i < N / 2; i++) { co[i] = cos(TAU * i / N); si[i] = -sin(TAU * i / N); }
  for (let i = 0, j = 0; i < N; i++) { rev[i] = j; let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j |= b; win[i] = (1 - cos(TAU * (i + .5) / N)) * 2 / N; }   // scaled so that a steady tone reads as its own height
  { let s = 0; for (let i = 0; i < LONG; i++) { const x = (i - (LONG - 1) / 2) / EVERY * .85 * PI; s += low[i] = (x ? sin(x) / x : 1) * (1 - cos(TAU * (i + .5) / LONG)); } for (let i = 0; i < LONG; i++) low[i] /= s; }
  function fft() {   // in place, on numbers laid down in the order of rev
    for (let s = 2, h = 1, st = N >> 1; s <= N; h = s, s <<= 1, st >>= 1) for (let k = 0; k < h; k++) {
      const c = co[k * st], d = si[k * st]; for (let i = k; i < N; i += s) { const j = i + h, a = re[j] * c - im[j] * d, b = re[j] * d + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; }
    }
  }

  /* ---- what is known, band by band ----
     x: the game's own sound in the last windows. w: the path from the speaker to the microphone. P: how unsure w still is (a Kalman filter; the upper half of a matrix, row by row). */
  const xr = F(BINS * TAPS), xi = F(BINS * TAPS), wr = F(BINS * TAPS), wi = F(BINS * TAPS), ur = F(BINS * TAPS), ui = F(BINS * TAPS), Pr = F(BINS * TRI), Pi = F(BINS * TRI), unsure = F(BINS).fill(1e9), aged = F(BINS).fill(-1e3), idle = new Uint8Array(BINS);
  const Dr = F(BINS), Di = F(BINS), Yr = F(BINS), Yi = F(BINS), Ar = F(BINS), Ai = F(BINS), Cr = F(BINS), Ci = F(BINS);          // heard; the echo as foreseen; that echo bent softly, and hard
  const Y = F(BINS), M = F(BINS), Q = F(BINS), E = F(BINS), away = F(BINS), near = F(BINS), quiet = F(BINS).fill(1e-6), noise = F(BINS).fill(1e-6), clear = F(BINS), order = F(32);   // powers: echo, how wrong it may be, its bent part, what is left over...
  const CELLS = 64, USUAL = [.4, .6, .6], tally = [F(CELLS), F(CELLS), F(CELLS)], around = [F(BINS), F(BINS), F(BINS)], [yy, qq, late] = around, left = F(3).fill(.1), S = F(8), bend = F(4);
  let gain = 1, volume = 1, age = 0, agree = 1, size = 1e-3, hops = 0, ip = 0, step = 0, now = 0, fresh = 0;
  const spread = (a, r) => { let v = 0; for (let k = 1; k < BINS; k++) a[k] = v = max(v * r, a[k]); v = 0; for (let k = BINS - 1; k; k--) a[k] = v = max(v * r, a[k]); };   // what a window smears into the bands beside it

  function hop(midi) {
    for (let i = 0; i < N; i++) { const j = (now + N + i) & (RING - 1), r = rev[i]; re[r] = owns[j] * win[i]; im[r] = mics[j] * win[i]; }
    fft(); hops++;

    /* 1. foresee the echo, y = w x, and how wrong that may be, M = x P x* */
    const prior = 8 * gain; let up = 0, all = 0;
    for (let k = 1; k < BINS; k++) {
      const q = N - k, b = k * TAPS, end = b + TAPS, gone = sq(xr[end - 1], xi[end - 1]) * TAPS * gain, f = exp(aged[k] - age); let yr = 0, yi = 0, x2 = 0, m = 0;
      Dr[k] = (im[k] + im[q]) / 2; Di[k] = (re[q] - re[k]) / 2; for (let i = end - 1; i > b; i--) { xr[i] = xr[i - 1]; xi[i] = xi[i - 1]; } xr[b] = (re[k] + re[q]) / 2 * volume; xi[b] = (im[k] - im[q]) / 2 * volume;
      for (let i = b; i < end; i++) x2 += sq(xr[i], xi[i]);
      idle[k] = x2 * (unsure[k] + prior * TAPS * (1 - f)) < noise[k] * 1e-3 ? 1 : 0;            // too faint here to be heard or to teach anything: only saves time
      if (idle[k]) for (let i = b; i < end; i++) { yr += wr[i] * xr[i] - wi[i] * xi[i]; yi += wr[i] * xi[i] + wi[i] * xr[i]; }
      else {
        const old = sqrt(f), add = prior * (1 - f); aged[k] = age;                             // what was learned fades: hands and phones move
        for (let i = b; i < end; i++) { wr[i] *= old; wi[i] *= old; yr += wr[i] * xr[i] - wi[i] * xi[i]; yi += wr[i] * xi[i] + wi[i] * xr[i]; ur[i] = ui[i] = 0; }
        for (let i = b, z = k * TRI; i < end; i++) {
          const a = xr[i], c = xi[i], o = Pr[z] = Pr[z] * f + add; z++; let s = o * a, t = -o * c;
          for (let j = i + 1; j < end; j++, z++) { const p = Pr[z] *= f, q = Pi[z] *= f, x = xr[j], y = xi[j]; s += p * x + q * y; t += q * x - p * y; ur[j] += p * a - q * c; ui[j] -= q * a + p * c; }
          ur[i] += s; ui[i] += t;
        }
        for (let i = b; i < end; i++) m += xr[i] * ur[i] - xi[i] * ui[i];
      }
      Yr[k] = yr; Yi[k] = yi; Y[k] = sq(yr, yi); M[k] = away[k] = max(m, 0); yy[k] = max(yy[k] * .6, Y[k]); late[k] = max(late[k] * .85, gone);   // late: echoes that come after the path has ended
      const e = gain * x2, v = e / (e + 10 * noise[k] + TINY); all += v; up += sq(Dr[k], Di[k]) - 2 * noise[k] > e ? v : -v;
    }
    gain = clamp(gain * exp((.1 + 1 / hops) * up / (all + 1)), 1e-9, 1e3);                     // how loud the game arrives as a rule: the middle one of all the bands it plays in, so a voice in a few of them hardly counts

    /* 2. a small speaker bends a loud wave. So: the foreseen echo as a wave, bent softly and bent hard; how much of each arrives is one number for all bands */
    re.fill(0); im.fill(0); for (let k = 1; k < BINS; k++) { const a = rev[k], b = rev[N - k]; re[a] = re[b] = Yr[k]; im[a] = -Yi[k]; im[b] = Yi[k]; } fft();
    let pw = 0; for (let i = 0; i < N; i++) pw += sq(wave[i] = re[i], 0); pw = sqrt(pw / N / 6); size = max(pw, size + (pw - size) * .002, 1e-9);
    for (let i = 0; i < N; i++) { const y = wave[i] / (win[i] * N + .1), a = abs(y) / size, v = y * win[i] * a, r = rev[i]; re[r] = v / (1 + a); im[r] = v * a / (1 + a * a); } fft();
    for (let k = 1; k < BINS; k++) {
      const q = N - k, a = Ar[k] = (re[k] + re[q]) / 2, b = Ai[k] = (im[k] - im[q]) / 2, c = Cr[k] = (im[k] + im[q]) / 2, d = Ci[k] = (re[q] - re[k]) / 2; Q[k] = sq(bend[0], bend[1]) * sq(a, b) + sq(bend[2], bend[3]) * sq(c, d); qq[k] = max(qq[k] * .6, Q[k]);
      E[k] = sq(Dr[k] - Yr[k] - bend[0] * a + bend[1] * b - bend[2] * c + bend[3] * d, Di[k] - Yi[k] - bend[0] * b - bend[1] * a - bend[2] * d - bend[3] * c);
    }
    spread(away, .7); spread(yy, .7); spread(qq, .7);

    /* 3. the noise in the room: what a band usually holds, or what a third of its neighbours hold right now (breath, a clap), whichever is more. For plain noise both of these know their distance to the mean */
    for (let s = 1; s < BINS; s += 32) {
      const n = min(32, BINS - s); let v = noise[s - 1]; if (n > 16) { for (let i = 0; i < n; i++) { const e = E[s + i]; let j = i; for (; j && order[j - 1] > e; j--) order[j] = order[j - 1]; order[j] = e; } v = order[n * .35 | 0] / .43; }
      for (let i = s; i < s + n; i++) noise[i] = v;
    }
    for (let k = 1; k < BINS; k++) noise[k] = max(noise[k], quiet[k] / .58);

    /* 4. learn from what is left over, and weigh it: clear = how many times more than everything the phone and the room can explain */
    for (const t of tally) for (let j = 0; j < CELLS; j++) t[j] *= .94;
    for (let i = 0; i < 8; i++) S[i] *= .985; age += .001 + left[0] * (1 - agree) ** 4;          // forgets in half a minute, and much sooner when a lot is left over and the echo no longer runs in step with what was foreseen: the phone was moved
    let turn = 0, step1 = 0, own1 = 0, same = 1, own2 = 1;
    for (let k = 1; k < BINS; k++) {
      const m = M[k], n = noise[k], e = E[k], y = Y[k], bent = Q[k], er0 = Dr[k] - Yr[k], ei0 = Di[k] - Yi[k], a1 = Ar[k], a2 = Ai[k], c1 = Cr[k], c2 = Ci[k], er = er0 - bend[0] * a1 + bend[1] * a2 - bend[2] * c1 + bend[3] * c2, ei = ei0 - bend[0] * a2 - bend[1] * a1 - bend[2] * c2 - bend[3] * c1;
      const back = n + left[0] * yy[k] + left[1] * qq[k] + left[2] * late[k], extra = max(e - m - back, 0), R = back + max(extra, .5 * near[k]), wt = 1 / (R + m + e + TINY); near[k] += (extra - near[k]) * .3; clear[k] = e / (back + away[k] + TINY);
      // three kinds of leftover (near the echo, near its bent part, after the path has ended): how much is left for how much there was, counted in steps of 2 dB, each where it is the main thing to hear
      const rest = max(e - .3 * (n + m), 0) + TINY * TINY, base = m + 10 * n + TINY; for (let i = 0; i < 3; i++) {
        const ref = around[i][k] + TINY, own = i ? i > 1 ? ref : bent : y, v = own / ref * own / (own + base + (i ? .03 * (y + yy[k]) + (i > 1 ? bent : 0) : 0)); tally[i][clamp(CELLS - 8 + 2.171 * log(rest / ref) | 0, 0, CELLS - 1)] += v;
      }
      // is the echo in step with what was foreseen, and is it louder or softer everywhere? Bands where something else is louder say little about the path
      const a = y / (y + base); { const d = sq(Dr[k], Di[k]) + TINY, c = max(0, Dr[k] * Yr[k] + Di[k] * Yi[k]) ** 2 / (d * y + 1e-90), v = a * c * c, u = a * min(1, y / d); turn += v * tanh(2.5 * log(d / y)); step1 += v; own1 += a; same += u * c * c; own2 += u; }
      S[0] += wt * sq(a1, a2); S[1] += wt * sq(c1, c2); S[2] += wt * (a1 * c1 + a2 * c2); S[3] += wt * (a1 * c2 - a2 * c1); S[4] += wt * (a1 * er0 + a2 * ei0); S[5] += wt * (a1 * ei0 - a2 * er0); S[6] += wt * (c1 * er0 + c2 * ei0); S[7] += wt * (c1 * ei0 - c2 * er0);
      if (idle[k]) continue;
      const inv = 1 / (m + R + TINY); let sum = 0; for (let i = k * TAPS, end = i + TAPS, z = k * TRI; i < end; i++) {
        const p = ur[i], q = ui[i]; wr[i] += (p * er - q * ei) * inv; wi[i] += (p * ei + q * er) * inv; sum += Pr[z] = max(Pr[z] - sq(p, q) * inv, 0); z++;
        for (let j = i + 1; j < end; j++, z++) { Pr[z] -= (p * ur[j] + q * ui[j]) * inv; Pi[z] -= (q * ur[j] - p * ui[j]) * inv; }
      }
      unsure[k] = sum;
    }
    for (let i = 0; i < 3; i++) { const t = tally[i]; let s = 0, n = 0, j = 0; for (; j < CELLS; j++) s += t[j]; s = (s + 1) * USUAL[i] - 1; if (s <= 0) { left[i] *= .98; continue; } for (j = 0; j < CELLS - 1 && (n += t[j]) < s; j++); left[i] = min(1, exp((j + 8.5 - CELLS) / 2.171)); }
    for (let n = 0; n < 2; n++) { const a = S[0] + 3, c = S[1] + 3; bend[0] = (S[4] - S[2] * bend[2] + S[3] * bend[3]) / a; bend[1] = (S[5] - S[2] * bend[3] - S[3] * bend[2]) / a; bend[2] = (S[6] - S[2] * bend[0] - S[3] * bend[1]) / c; bend[3] = (S[7] - S[2] * bend[1] + S[3] * bend[0]) / c; }
    agree += (same / own2 - agree) * .3; turn /= step1 + 3;
    // the volume was turned: all bands in step, and all of them louder or softer than foreseen. One number in front of the path follows it
    const by = clamp(volume * exp(.5 * turn ** 3 * step1 / (own1 + TINY)), 1e-3, 1e3) / volume; volume *= by; for (let i = 0; i < xr.length; i++) { xr[i] *= by; xi[i] *= by; } for (let k = 1; k < BINS; k++) { late[k] *= by * by; quiet[k] = max(quiet[k] * (E[k] > quiet[k] ? 1.012 : .985), 1e-14); }
    follow(midi);
  }

  /* ---- the voice in what is left, and the tune ---- */
  const DEEP = 60, FINE = 60, GRID = 264, HARM = 8, vote = F(GRID), peakAt = F(64), says = F(64);            // from 60 to 1270 Hz in fifths of a semitone
  const LAGS = 14, WIDE = .8, LUCK = WIDE * sqrt(TAU) / 12, tuneAt = F(LAGS).fill(NaN), score = F(LAGS); let belief = 0, last = 0, out = 0;
  function follow(midi) {
    let np = 0, best = 0, sure = 0, a = 0, w = 0; vote.fill(0);
    // each peak that stands clear votes for every pitch it can be an overtone of. Its say grows only slowly with its height, for a surprise is not yet a voice
    for (let k = 7; k < BINS - 1 && np < 64; k++) if (clear[k] > 1 && E[k] > E[k - 1] && E[k] >= E[k + 1]) {
      const a = log(E[k - 1] + TINY), b = log(E[k] + TINY), c = log(E[k + 1] + TINY), f = (k + .5 * (a - c) / (a - 2 * b + c - 1e-9)) * fs / N, l = 12 * log(1 + (clear[k] - 1) / 12), v = l * l / (l + 5); peakAt[np] = f; says[np++] = l;
      for (let h = 1, g = v; h <= HARM; h++, g *= .84) { const x = log2(f / h / DEEP) * FINE, c = round(x); if (c < -3) break; for (let j = max(0, c - 4), to = min(GRID - 1, c + 4); j <= to; j++) vote[j] += g * exp(-.222 * (j - x) * (j - x)); }
    }
    for (let j = 1; j < GRID; j++) if (vote[j] > vote[best]) best = j;
    const f0 = DEEP * 2 ** (best / FINE); for (let i = 0; i < np; i++) { const h = round(peakAt[i] / f0); if (h < 1 || h > HARM) continue; const d = 12 * log2(peakAt[i] / h / f0), g = exp(-3.125 * d * d), v = g * log(1 + says[i]) * h; sure += g * says[i]; a += v * d; w += v; }
    const note = 69 + 12 * log2(f0 / 440) + (w ? a / w : 0);
    belief = sure + .7 * belief * exp(-(note - last) * (note - last)); last = note; const sung = belief * belief / (belief * belief + 27 * 27);   // a voice stays, chance does not: what one window says is backed by the ones before it at the same pitch
    // how near, in semitones, any octave: 1 on the note, a soft slope down, and on average 0 for a pitch that has nothing to do with it. In a rest nothing is asked
    for (let i = LAGS - 1; i; i--) tuneAt[i] = tuneAt[i - 1]; tuneAt[0] = midi == null ? NaN : +midi; out = 0;
    for (let i = 0; i < LAGS; i++) {   // a singer comes a little after the tune, and so does the sound in the air: the delay, up to 0.4 s, that fits best over the last second or so
      const d = ((note - tuneAt[i]) % 12 + 18) % 12 - 6; if (d === d) score[i] += (sung * (exp(-.5 * d * d / WIDE / WIDE) - LUCK) / (1 - LUCK) - score[i]) / 36; out = max(out, score[i]);
    }
  }

  const tame = v => v > -8 && v < 8 ? v : 0;   // one broken number must not stay in the sums for ever
  return { feed(mic, own, midi) {
    for (let i = 0; i < mic.length; i++) {
      inMic[ip] = tame(mic[i]); inOwn[ip] = tame(own[i]); if (++ip === LONG) ip = 0; if (++step < EVERY) continue; step = 0;
      let a = 0, b = 0; for (let j = 0, z = ip; j < LONG; j++) { a += low[j] * inMic[z]; b += low[j] * inOwn[z]; if (++z === LONG) z = 0; }
      mics[(now + HELD) & (RING - 1)] = a; owns[now] = b; now = (now + 1) & (RING - 1); if (++fresh === HOP) { fresh = 0; hop(midi); }
    }
    return clamp(out);
  } };
}
