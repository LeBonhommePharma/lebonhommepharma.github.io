/* ---------- in the hand: the phone leans, the phone ticks ---------- */
/* Leaning. A phone tells how it lies against the earth, which is the same on every phone, unlike the raw push it feels. From that: by how many degrees the screen's right edge is lower than its left, whichever way
   up the picture is. How she happens to hold it is her middle: learned in the first second, followed slowly after that, and learned again when the screen has turned. */
const tilt = (() => {
  const Kind = window.DeviceOrientationEvent, can = !!Kind && (!!Kind.requestPermission || navigator.maxTouchPoints > 0), FULL2 = 44;   // degrees from one side of her way to the other
  let on = false, want = false, asking = null, now = 0, seen = false, a = 0, rest = 0, age = 0, shake = 1, last = 0, turn = null, letGo = null, took = 1;
  const angle = () => { const o = window.screen && window.screen.orientation; return o && o.angle !== undefined ? o.angle : window.orientation || 0; };
  function read(e) {
    if (e.beta === null || e.beta === undefined || e.gamma === null) return;
    const b = e.beta * PI / 180, c = e.gamma * PI / 180, t = angle() * PI / 180, x = -cos(b) * sin(c) * cos(t) - sin(b) * sin(t); now = -Math.asin(clamp(x, -1, 1)) * 180 / PI; seen = true;   // where up is, seen along the screen's own width
  }
  function listen() { if (!on) { on = true; addEventListener('deviceorientation', read); } }
  return {
    can, get on() { return on; }, get asking() { return !!asking && want; },
    /* must be called from inside a tap: an iPhone asks her, once per visit */
    ask() {
      if (!can) return Promise.resolve(false); want = true; if (on) return Promise.resolve(true); if (asking) return asking;
      const q = asking = (async () => { try { if (Kind.requestPermission && await Kind.requestPermission() !== 'granted') return false; } catch (e) { return false; } if (want) listen(); return want; })().finally(() => { if (asking === q) asking = null; }); return q;   // turned off again before the answer came: off
    },
    off() { on = want = false; seen = false; removeEventListener('deviceorientation', read); },
    begin() { age = 0; turn = null; letGo = null; took = 1; },
    /* where she wants to be, 0 to 1, or null. A finger on the glass comes first; after it, she stays where it left her until the phone leans by more than her hand trembles */
    steer(x, finger, dt) {
      if (!on || !seen || !dt) return null; const way = angle();
      if (turn === null) { a = now; rest = a; turn = way; } else if (way !== turn) { turn = way; rest = now - (x - .5) * FULL2; a = now; age = 0; letGo = null; took = 1; }   // the screen turned: the same place, seen the other way
      const was = a; a += (now - a) * (1 - Math.exp(-dt / .045)); const pace = abs(a - was) / dt; shake += (abs(now - a) - shake) * (1 - Math.exp(-dt / 1.5)); age += dt * Math.exp(-pace * pace / 900);
      rest += (a - rest) * (1 - Math.exp(-dt * (.04 + 5 * Math.exp(-age / .3))));
      if (finger) { letGo = null; took = 0; return null; }
      const to = clamp(.5 + (a - rest) / FULL2, -.04, 1.04); if (took >= 1) return to; if (!letGo) letGo = { a, x };
      const d = (a - letGo.a) / (4 * shake + 1.5); took = max(took, 1 - Math.exp(-d * d)); if (took > .98) took = 1; return lerp(letGo.x, to, took);
    },
  };
})();

/* A tick for every catch, and more of it as the streak grows. Android phones have a way to ask for it. An iPhone has none for a page, but its own switch ticks when it flips, on some versions of iOS and not on others.
   So ask, every time, and let the phone decide; a phone that says no says it in silence. */
const buzz = (() => {
  let knob = null; const flip = () => { if (!knob) { knob = document.createElement('label'); const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); knob.setAttribute('aria-hidden', 'true'); knob.style.display = 'none'; knob.appendChild(i); document.body.appendChild(knob); } knob.click(); };
  return streak => {
    const k = 1 - Math.exp(-streak / 14), far = 1 - Math.exp(-streak / 45);
    try { if (navigator.vibrate && navigator.vibrate([round(9 + 15 * k), round(26 * far), round(24 * far)].filter(v => v))) return; } catch (e) { /* not on this phone */ }
    try { for (let i = 0; i <= floor(far * 2.6); i++) flip(); } catch (e) { /* nor here */ }
  };
})();
