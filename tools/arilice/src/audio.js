/* ---------- sound: everything is made here, nothing is downloaded ---------- */
const sound = (() => {
  let ac, out, dry, wet, noise, on = true, clock = -1, seen = 0, asked = 0, tries = 0; const ringing = new Set();   // what is ringing is held here until it has ended
  const LEVEL = .62, hz = m => 440 * Math.pow(2, (m - 69) / 12), quiet = p => { if (p && p.catch) p.catch(() => {}); return p; };
  function build() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    mic.session();
    ac = new AC(); clock = -1; const lim = ac.createDynamicsCompressor();
    // only a safety net for the loudest moments: the stock setting squeezed the whole song each time a new note came in, so the ones still ringing dropped away
    for (const [k, v] of [['threshold', -5], ['knee', 5], ['ratio', 8], ['attack', .003], ['release', .09]]) if (lim[k]) lim[k].value = v;
    lim.connect(ac.destination); out = lim; dry = ac.createGain(); dry.gain.value = on ? LEVEL : 0; dry.connect(lim);
    const len = ac.sampleRate * 1.7 | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const room = ac.createConvolver(); room.buffer = ir; wet = ac.createGain(); wet.gain.value = .22; wet.connect(room); room.connect(dry);
    noise = ac.createBuffer(1, ac.sampleRate * .4 | 0, ac.sampleRate); const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    mic.join(); return true;
  }
  function wake() { if (!ac && !build()) return; if (ac.state !== 'running') quiet(ac.resume()); }   // from any touch, the first one unlocks the sound on an iPhone
  /* every frame: a phone can stop a page's sound at any moment (a call, Siri, a headset, the lock screen), and one finger steering never lifts to start it again.
     So the page looks for itself: is the sound's own clock moving? If not, ask again, a little less often each time. */
  function keep(t) {
    if (!ac) return; if (ac.state === 'running' && ac.currentTime !== clock) { clock = ac.currentTime; seen = t; tries = 0; return; }
    if (t < seen) seen = asked = t; if (t - seen < 300 || t - asked < 300 * Math.min(tries + 1, 8)) return; asked = t; tries++;
    if (ac.state !== 'running') { quiet(ac.resume()); return; }                     // stopped by the phone
    if (tries % 4) { const a = ac; quiet(quiet(a.suspend()).then(() => a === ac && a.resume())); return; }   // says it runs, but the clock stands still
    const old = ac; ringing.forEach(all => all.forEach(n => n.disconnect())); ringing.clear(); if (build()) { quiet(ac.resume()); if (old.close) quiet(old.close()); }   // nothing helped: start a new one
  }
  /* The microphone, only while somebody wants to sing. What it hears goes straight into the one measure of how well the tune is followed, together with what the game itself is playing at that moment, and is gone: nothing is kept,
     nothing is sent, and it is let go when the song is over. The phone's own help (taking away echo and noise, evening out) is asked to stay off: it is made for speech and swallows a hummed note. */
  const mic = (() => {
    let stream = null, want = false, asking = null, away = false, src = null, both = null, ears = null, fed = null, level = 0, note = null; const has = () => !framed && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), session = () => { try { if (navigator.audioSession) navigator.audioSession.type = stream || asking && want && !away ? 'play-and-record' : 'playback'; } catch (e) { /* older iOS */ } };
    const part2 = () => { if (fed) try { fed.disconnect(both); } catch (e) { /* it was never joined */ } for (const n of [src, both, ears]) if (n) try { n.disconnect(); } catch (e) { /* nor this */ } if (ears) ears.onaudioprocess = null; src = both = ears = fed = null; level = 0; };
    const self = {
      session, get asking() { return !!asking && !away; }, get can() { return has(); }, get want() { return want; }, get live() { return !!ears; }, get level() { return level; }, set note(m) { note = m; },
      /* into the sound graph: the voice on one side, the game's own sound on the other, sample beside sample. Again after the phone has taken the sound away and a new one was started */
      join() {
        part2(); if (!stream || !ac) return; try {
          const hear = listener(ac.sampleRate); src = ac.createMediaStreamSource(stream); both = ac.createChannelMerger(2); ears = ac.createScriptProcessor(4096, 2, 1); src.connect(both, 0, 0); out.connect(both, 0, 1); fed = out; both.connect(ears); ears.connect(ac.destination);
          ears.onaudioprocess = e => { level = hear.feed(e.inputBuffer.getChannelData(0), e.inputBuffer.getChannelData(1), note); };
        } catch (e) { part2(); }                              // this phone can't: she plays on without
      },
      ask() {                                                 // only ever from her own tap
        if (!has()) return Promise.resolve(false); want = true; away = false; if (stream) return Promise.resolve(true); if (asking) { session(); return asking; }
        asking = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(s => { asking = null; if (!want || away) { s.getTracks().forEach(t => t.stop()); session(); return false; } stream = s; session(); s.getTracks().forEach(t => t.addEventListener('ended', () => { if (stream === s) self.off(); })); wake(); self.join(); return true; }, () => { asking = null; want = false; session(); return false; }); session(); return asking;   // a no is a no; and whoever has left the song by the time the phone gives it, has no use for it
      },
      rest() { away = true; if (stream) { const s = stream; stream = null; s.getTracks().forEach(t => t.stop()); } session(); part2(); },   // let go, until the next song
      off() { want = false; self.rest(); },
    }; return self;
  })();
  const ready = () => ac && ac.state === 'running' && !tries && on;                 // while its clock stands still nothing is asked of it, or all of it would sound at once when it moves again
  function ring(node, ...rest) { const all = [node, ...rest]; ringing.add(all); node.onended = () => { ringing.delete(all); for (const n of all) n.disconnect(); }; }
  function tone(f, gain, len, { type = 'sine', attack = .004, delay = 0, from, glide = .07, vib = 0, echo = 1 } = {}) {
    if (!ready()) return;
    const t = ac.currentTime + .005 + delay, o = ac.createOscillator(), v = ac.createGain(), more = [v];
    o.type = type; o.frequency.setValueAtTime(from || f, t); if (from) o.frequency.exponentialRampToValueAtTime(f, t + glide);
    v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(gain, t + attack); v.gain.exponentialRampToValueAtTime(.0001, t + len);
    if (vib) { const l = ac.createOscillator(), d = ac.createGain(); l.frequency.value = 5.6; d.gain.value = f * vib; l.connect(d); d.connect(o.frequency); l.start(t + .12); l.stop(t + len); more.push(l, d); }
    o.connect(v); v.connect(dry); if (echo) v.connect(wet); ring(o, ...more); o.start(t); o.stop(t + len + .05);
  }
  function hiss(gain, len, freq, delay = 0) {
    if (!ready()) return;
    const t = ac.currentTime + .005 + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4; v.gain.setValueAtTime(gain, t); v.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f); f.connect(v); v.connect(dry); ring(s, f, v); s.start(t); s.stop(t + len);
  }
  return {
    wake, keep, mic,
    get on() { return on; },
    set on(v) { on = v; if (dry) dry.gain.setTargetAtTime(v ? LEVEL : 0, ac.currentTime, .02); },
    get state() { return ac ? ac.state : 'none'; }, get ringing() { return ringing.size; },
    alice(m, k = 1, delay = 0) { [[1, .34, 1.3], [2, .12, .9], [3.01, .07, .5], [5.42, .03, .2]].forEach(p => tone(hz(m) * p[0], p[1] * k, p[2], { delay })); },
    ariel(m, k = 1, delay = 0) { const f = hz(m); tone(f, .3 * k, 1.25, { attack: .035, from: f * .93, vib: .006, delay }); tone(f * 2, .07 * k, .8, { attack: .05, type: 'triangle', delay }); tone(f * 1.003, .12 * k, 1.1, { attack: .05, type: 'triangle', delay }); },
    /* under each catch, more and more of the depths as the streak grows: the octave below first, then a drop into the one under that. k: 0 to 1 */
    deep(m, k) { tone(hz(m - 12), .17 * k, .5, { type: 'triangle', attack: .006, echo: 0 }); tone(hz(m - 24), .2 * k * k, .42, { from: hz(m - 12), glide: .09, attack: .004, echo: 0 }); },
    twin(m) { [12, 16, 19].forEach((q, i) => tone(hz(m + q), .07, .6, { delay: .02 + i * .03 })); },                                  // both at once
    bass(m) { tone(hz(m), .2, .7, { type: 'triangle', echo: 0 }); tone(hz(m) * 2, .05, .4, { echo: 0 }); },
    chord(list) { list.forEach((m, i) => tone(hz(m), .045, .55, { type: 'triangle', delay: i * .012 })); },
    bells(k = 1) { hiss(.035 * k, .07, 8200); hiss(.02 * k, .05, 6100, .03); },
    tick() { tone(1200, .1, .07); },
    tap() { tone(620, .16, .12, { from: 420 }); },
    boing() { tone(150, .3, .4, { from: 420, type: 'triangle' }); tone(230, .16, .3, { from: 110, delay: .1 }); },
    grow() { [0, 4, 7, 12, 16, 19].forEach((n, i) => tone(hz(67 + n), .13, .5, { delay: i * .055 })); },
    open() { hiss(.12, .22, 2400); [0, 4, 7, 11, 12, 16, 19, 24].forEach((n, i) => tone(hz(72 + n), .13, .9, { delay: .06 + i * .07 })); },
    hang() { tone(hz(84), .16, .9); tone(hz(91), .1, 1.1, { delay: .07 }); },
    /* a decoration rings. Alone: one bell. With others of its kind: they start a little apart, beat against each other, and pull into tune */
    chime(m, n = 1, s = 0, delay = 0) { const f = hz(m); tone(f, .16, 1.1, { delay }); if (s) [12, 19, 24, 31].forEach((q, i) => tone(hz(m + q), .06, 1.4, { delay: delay + .09 * i })); for (let i = 1; i < min(n, 4); i++) { tone(f, .13, 2.6, { from: f * (1 + .035 * i), glide: 1.1, delay: delay + .16 * i, attack: .03 }); tone(hz(m + [7, 12, 16][i - 1]), .07, 2.2, { delay: delay + .7 + .1 * i, attack: .12 }); } },
    power(m = 60) { [0, 7, 12, 16, 19, 24].forEach((q, i) => { tone(hz(m + q), .12, 2.6, { type: 'triangle', attack: .02, delay: i * .035 }); }); tone(hz(m - 24), .5, 1.6, { from: hz(m - 7), attack: .01, echo: 0 }); hiss(.2, .9, 900); hiss(.12, 1.3, 3600, .08); },
    full() { [0, 4, 7, 12].forEach((q, i) => tone(hz(76 + q), .09, .7, { delay: i * .07 })); },
    cat() { tone(520, .16, .5, { from: 760, vib: .02, type: 'triangle' }); tone(700, .1, .45, { from: 420, delay: .32, vib: .02, type: 'triangle' }); },
  };
})();
