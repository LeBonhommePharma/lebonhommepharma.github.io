/* Figures and terminal guard for the homepage's binding coordinate.
   Carried over from binding.html's page script (the binding lab keeps its own copy, which is
   the source these were taken from): figs 1, 4, 5, 6 and 7, and the background-tab guard that
   rebuilds the tui.js panel through the component's own repair path. The homepage drives the
   ledger from its existing temperature slider (#kelvin); everything else is unchanged in
   behaviour. Colour is read from tokens.css through var() at paint time, never written here. */
(function(){
'use strict';
var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var $ = function(id){ return document.getElementById(id); };
var NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs){
  var n = document.createElementNS(NS, tag);
  for (var k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}
/* Run a figure's reveal only when it is first seen, and only once. Under
   reduced motion the callback fires immediately with `false`, which every
   caller reads as "go straight to the final state". */
function onSeen(el, fn){
  if (REDUCED || !('IntersectionObserver' in window)) { fn(false); return; }
  var io = new IntersectionObserver(function(es){
    es.forEach(function(e){ if (e.isIntersecting){ io.disconnect(); fn(true); } });
  }, { threshold: 0.25 });
  io.observe(el);
}
/* mulberry32 — tui.js's own generator, so a seeded figure on this page can be
   re-derived by anyone who cares to. */
function rng(seed){
  var a = seed >>> 0;
  return function(){
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ══════════════════════════════════════════════════════════════════════════
   THE BACKGROUND-TAB GUARD — the regression LP reported, and the fix
   ──────────────────────────────────────────────────────────────────────────
   SYMPTOM: "the TUI ain't visible nor displaying any typing animations."
   CAUSE, measured rather than guessed: tui.js types one character per
   `setTimeout(11)`. Chrome clamps timers in a HIDDEN tab to roughly one per
   minute, so a panel that loads in a background tab types about forty
   characters in twenty-five seconds and renders ZERO stage rows — an empty
   box that never animates. Opening a file with `open -a "Google Chrome"`,
   or cmd-clicking a link, lands the tab in the background routinely.
   Measured on this page, Chrome 153:
       background  t=3s  chars 181  rows 0
       background  t=25s chars 220  rows 0      ← what LP saw
       foreground  t=3s  chars 552  rows 3
       foreground  t=10s chars 601  rows 6
   Re-focusing does NOT heal it: the queue resumes minutes behind and the
   supervisor leaves it alone, because the instance is "healthy" by its own
   test — mounted, with a connected window.

   THE FIX, and why it does not touch tui.js: the component already ships the
   repair mechanism. sweep() runs every ~900 ms and rebuilds any mount whose
   instance is missing or whose window has been detached. So when the tab
   comes back to the front in a degraded state, this replaces the mount node
   with a fresh empty clone. The old instance is stopped first so its async
   run unwinds and its timers clear; the new node has no __tui, so the next
   sweep builds a clean panel on it and the run starts from the top — in the
   foreground, typing properly, for the person who is actually looking.
   Nothing here reaches inside the component.
   ══════════════════════════════════════════════════════════════════════════ */
(function(){
  var SEL = '[data-flexaidds-tui]';
  var hiddenSince = document.hidden ? Date.now() : 0;

  function visibleChars(el){
    if (!el) return 0;
    var t = '';
    [].forEach.call(el.childNodes, function(n){
      if (n.nodeType === 3) { t += n.textContent; return; }
      if (n.nodeType !== 1) return;
      if (n.classList && n.classList.contains('tui-sr')) return;   /* the SR
            summary is 1x1px clipped — counting it is what let a "the panel
            has text" check pass on a panel with nothing on screen. */
      t += n.textContent;
    });
    return t.replace(/\s+/g, ' ').trim().length;
  }

  /* Degraded means: the run has produced no stage rows at all, or has typed
     less than a third of a session. A healthy foreground panel clears both
     within about a second. */
  function degraded(mount){
    var body = mount.querySelector('.tui-body');
    if (!body) return true;
    if (mount.querySelectorAll('.tui-row').length === 0) return true;
    return visibleChars(body) < 300;
  }

  /* The component's own repair path. The old instance is stopped first so its
     async run unwinds and its timers clear; cloneNode(false) keeps the
     attributes — including data-flexaidds-tui="bare" — and drops the stale
     subtree; replaceWith detaches the old window, which is precisely the
     condition sweep() watches for, so the next sweep builds a clean panel. */
  function rebuild(mount){
    try { if (mount.__tui) mount.__tui.stop(); } catch (e) { /* non-fatal */ }
    mount.replaceWith(mount.cloneNode(false));
  }

  /* force=true is the watchdog's: it has already watched the output stand
     still for ~7.5 s, and a panel wedged at 600 typed characters is not
     "degraded" by any static measure.
     Without force, a static snapshot is NOT evidence of a stall. The first
     second or two of EVERY session has no stage rows while its command types,
     so a focus or pageshow there used to reset the queue to session 1. So a
     degraded panel must also stand still: visibleChars is sampled again 400 ms
     later and once more 400 ms after that, and any movement cancels. Two
     samples, not one, because the gap before a session's first row is 460 ms
     and a single 400 ms sample can fall inside it.
     A mount without __tui is left alone either way: tui.js has not built it
     yet (or has not loaded), and sweep() owns it. Replacing it would do
     nothing but churn the node. */
  function restart(force){
    var mount = document.querySelector(SEL);
    if (!mount || !mount.__tui) return;
    if (force === true) { rebuild(mount); return; }
    if (!degraded(mount)) return;
    var body = mount.querySelector('.tui-body'), c0 = visibleChars(body), n = 0;
    (function sample(){
      setTimeout(function(){
        if (document.hidden || !mount.isConnected || document.querySelector(SEL) !== mount) return;
        var b = mount.querySelector('.tui-body');
        if (b !== body || visibleChars(b) !== c0) return;      /* it moved: not stalled */
        if (++n < 2) { sample(); return; }
        if (degraded(mount)) rebuild(mount);
      }, 400);
    })();
  }

  document.addEventListener('visibilitychange', function(){
    if (document.hidden) { hiddenSince = Date.now(); return; }
    /* Only act on a real background spell. A flick to another tab and back
       inside a second is not what broke it. */
    if (hiddenSince && Date.now() - hiddenSince > 1000) setTimeout(restart, 60);
    hiddenSince = 0;
  });
  /* bfcache restore and window focus are the other two ways a throttled tab
     comes back. Both are cheap: restart() no-ops on a healthy panel, on an
     unbuilt one, and on one that is still moving. */
  window.addEventListener('pageshow', function(e){ if (e.persisted) setTimeout(restart, 60); });
  window.addEventListener('focus', function(){ setTimeout(restart, 60); });

  /* Arm what remains only once the panel EXISTS. Armed at parse time, the
     watchdog would replace an empty mount forever when tui.js is blocked or
     404s, and the one-shot below would restart a panel that tui.js built late.
     Polls for mount.__tui for up to 15 s — the same ceiling flexaid-ds uses. */
  function whenTui(cb){
    var n = 0;
    (function poll(){
      var m = document.querySelector(SEL);
      if (m && m.__tui) { cb(); return; }
      if (++n < 150) setTimeout(poll, 100);
    })();
  }

  whenTui(function(){
    /* ── THE STALL WATCHDOG ─────────────────────────────────────────────
       The visibility handler above fixes the cause that could be reproduced.
       This covers the ones that could not: it watches the OUTPUT — if the
       panel is on screen and has not advanced a character in ~7.5 s while
       not converged, it is wedged for some reason and gets rebuilt through
       the component's own repair path.

       It cannot fight the panel's legitimate still moments. With motion, the
       longest is the 2.6 s CONVERGED hold, well inside the ~5–7.5 s this
       takes to fire, so a converged frame is NOT exempt there: CONVERGED is
       on screen for the hold and the 1.1 s next-in-queue gap, about 40% of
       every cycle, and a panel wedged in that window must heal like any
       other. Under prefers-reduced-motion tui.js prints one session and stops
       on purpose, so there, and only there, a converged session is exempt.
       A mount with no body is not built yet, and sweep() owns it. */
    var lastChars = -1, stalls = 0;
    setInterval(function(){
      if (document.hidden) { stalls = 0; return; }        /* throttling is expected */
      var mount = document.querySelector(SEL);
      if (!mount) return;
      var body = mount.querySelector('.tui-body');
      if (!body) return;
      var c = visibleChars(body);
      if (REDUCED && /CONVERGED/.test(body.textContent)) { stalls = 0; lastChars = c; return; }
      stalls = (c === lastChars) ? stalls + 1 : 0;
      lastChars = c;
      if (stalls >= 3) { stalls = 0; lastChars = -1; restart(true); }
    }, 2500);
    /* And the case that started this: the tab was ALREADY hidden when the
       page loaded, so no visibilitychange ever fires until the person looks
       at it. One late check after the panel is built covers a load that
       happened in front. */
    if (document.hidden) {
      document.addEventListener('visibilitychange', function once(){
        if (!document.hidden) { document.removeEventListener('visibilitychange', once); setTimeout(restart, 120); }
      });
    } else {
      setTimeout(restart, 4000);
    }
  });

  /* REDUCED MOTION IS NOT A BUG, BUT IT LOOKS LIKE ONE.
     With the preference set, tui.js prints each session whole and does not
     loop — correct behaviour, and indistinguishable from "it froze" unless
     the page says so. It says so, in the frame this page draws, and only
     when the preference is actually set. The component is untouched. */
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var bar = document.querySelector('.consoleBar .mono');
    if (bar) bar.textContent = 'Terminal · reduced motion — each session prints at once, no loop';
  }
})();

/* ══════════════════════════════════════════════════════════════════════════
   FIG 6 + 7 · the ledger and ΔG(T)          STAGE 06 · converged · ΔG
   ΔG = ΔH − TΔS, with ΔS = ΔS_conf + ΔS_vib. tui.js's `decomp` form — the
   identity the panel actually satisfies. ΔS_vib is a COMPONENT of ΔS and
   never a third subtraction.
   ══════════════════════════════════════════════════════════════════════════ */
var DH = -16.0, DS = -22.0;                  /* kcal·mol⁻¹ ; cal·mol⁻¹·K⁻¹ */
var DSVIB = 0.75 + 0.45 * DH;                /* tui.js V_B0 + V_B1·ΔH = −6.45 */
var DSCONF = DS - DSVIB;                     /* the remainder, exact = −15.55 */
(function(){
  if (!$('kelvin') || !$('bDG')) return;
  var FULL = Math.abs(DH);

  /* THE UNIT TRAP. ΔS is tabulated in cal·mol⁻¹·K⁻¹; T·ΔS lands in cal·mol⁻¹
     and must be divided by 1000 before it can be subtracted from a kcal
     enthalpy. Nothing below multiplies T by ΔS inline. */
  function tds(dS_cal, T){ return T * dS_cal / 1000; }
  var f = function(v){ return (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2); };
  var g = function(v){ return (v < 0 ? '−' : '')  + Math.abs(v).toFixed(2); };

  /* The temperature ramp's own stops, so T never borrows an equation hue —
     through the -fg layer, because the readout is text. All five --t-*-fg
     live in tokens.css beside --t-ramp: the stops themselves in dark, and in
     light the values derive-light.mjs solves at the same target as the key
     colours. */
  function tStop(T){
    if (T < 160)  return ['var(--t-cryo-fg)',    'cryogenic'];
    if (T < 250)  return ['var(--t-cold-fg)',    'cold · non-physiological'];
    if (T < 303)  return ['var(--t-ambient-fg)', 'ambient'];
    if (T <= 320) return ['var(--t-physio-fg)',  'physiological'];
    return ['var(--t-denature-fg)', 'denaturing'];
  }

  var X0 = 46, X1 = 506, T0 = 200, T1 = 350;
  var Y0 = 18, Y1 = 266, E_HI = 9, E_LO = -17;
  function X(T){ return X0 + (T - T0) / (T1 - T0) * (X1 - X0); }
  function Y(e){ return Y0 + (E_HI - e) / (E_HI - E_LO) * (Y1 - Y0); }

  /* draw the two lines and the penalty region from the constants, not from
     hand-typed path data */
  (function(){
    var gH = Y(DH), gA = Y(DH - tds(DS, T0)), gB = Y(DH - tds(DS, T1));
    $('gapPoly').setAttribute('points',
      X0+','+gH.toFixed(1)+' '+X1+','+gH.toFixed(1)+' '+X1+','+gB.toFixed(1)+' '+X0+','+gA.toFixed(1));
    var lines = $('gapPoly').parentNode.querySelectorAll('line');
    lines[0].setAttribute('y1', gH.toFixed(1)); lines[0].setAttribute('y2', gH.toFixed(1));
    lines[1].setAttribute('y1', gA.toFixed(1)); lines[1].setAttribute('y2', gB.toFixed(1));
    $('tDotH').setAttribute('cy', gH.toFixed(1));
  })();

  function paint(){
    var T = +$('kelvin').value;
    var mTdS = -tds(DS, T);
    var dG   = DH + mTdS;

    $('oDS').firstChild.nodeValue = f(mTdS);
    $('oDG').firstChild.nodeValue = g(dG);
    $('oDSc').textContent = g(DSCONF);
    $('oDSv').textContent = g(DSVIB);

    var pct = mTdS / FULL * 100;
    $('bDSc').style.width = (pct * (Math.abs(DSCONF) / Math.abs(DS))).toFixed(2) + '%';
    $('bDSv').style.width = (pct * (Math.abs(DSVIB)  / Math.abs(DS))).toFixed(2) + '%';
    $('bDG').style.width  = (Math.abs(dG) / FULL * 100).toFixed(2) + '%';

    var st = tStop(T);
    $('tCtx').textContent = st[1];

    var x = X(T);
    $('tLine').setAttribute('x1', x); $('tLine').setAttribute('x2', x);
    $('tDotG').setAttribute('cx', x); $('tDotG').setAttribute('cy', Y(dG).toFixed(1));
    $('tDotH').setAttribute('cx', x);
    var lbl = $('tGapLbl');
    lbl.textContent = '−TΔS ' + f(mTdS);
    lbl.setAttribute('y', ((Y(dG) + Y(DH)) / 2 + 4).toFixed(1));
    if (x > 330){ lbl.setAttribute('x', (x - 8).toFixed(1)); lbl.setAttribute('text-anchor','end'); }
    else        { lbl.setAttribute('x', (x + 8).toFixed(1)); lbl.setAttribute('text-anchor','start'); }

    /* the argument, computed — never written */
    var over = Math.abs((DH - dG) / dG) * 100;
    $('claimNum').textContent = over.toFixed(0) + '%';
    $('claimTxt').textContent = 'Drop the entropy term and ΔG reads ' + g(DH) + ' instead of ' +
      g(dG) + ' — an overstatement of |ΔG| by ' + over.toFixed(0) + '% at ' + T +
      ' K. This percentage compares free-energy magnitudes. That is not a faster answer.' +
      ' It is a wrong one that runs faster.';
  }

  $('kelvin').addEventListener('input', paint);
  paint();

  var rect = $('revealRect');
  /* the curve ships drawn, so it reads without JS; with JS it is swept in when first seen */
  if (!REDUCED && 'IntersectionObserver' in window) rect.setAttribute('width', 0);
  onSeen($('gapPoly').ownerSVGElement, function(animate){
    if (!animate){ rect.setAttribute('width', X1 - X0); return; }
    var t0 = null, DUR = 900;
    (function step(ts){
      if (t0 === null) t0 = ts;
      var p = Math.max(0, Math.min(1, (ts - t0) / DUR));   /* clamped — see fig. 1 */
      rect.setAttribute('width', ((1 - Math.pow(1 - p, 3)) * (X1 - X0)).toFixed(1));
      if (p < 1) requestAnimationFrame(step);
      else { $('curveState').textContent = '● TRACKING'; }
    })(performance.now());
  });
})();

/* ══════════════════════════════════════════════════════════════════════════
   FIG 4 · enthalpy–entropy compensation     STAGE 04 · rigidification ΔS_vib
   Not decorative dots: draws from tui.js's own generator, replayed with its
   own mulberry32 and its own constants, so the cloud IS the distribution the
   terminal is sampling from.
   ══════════════════════════════════════════════════════════════════════════ */
(function(){
  var cloud = $('cloud'); if (!cloud) return;

  /* verbatim from assets/tui.js */
  var DH_MIN = -15, DH_MAX = -5;
  var S_B0 = 14.832, S_B1 = 1.8056, S_SCATTER = 1.6;
  var V_B0 = 0.75, V_B1 = 0.45;
  var T_K = 310.15, k = T_K / 1000;

  var X0 = 46, X1 = 506, H_LO = -17, H_HI = -4;
  var Y0 = 18, Y1 = 266, S_HI = 8, S_LO = -24;
  function X(dH){ return X0 + (dH - H_LO) / (H_HI - H_LO) * (X1 - X0); }
  function Y(dS){ return Y0 + (S_HI - dS) / (S_HI - S_LO) * (Y1 - Y0); }

  /* iso-ΔG contours: ΔG = ΔH − T·ΔS/1000 ⇒ ΔH = ΔG + k·ΔS */
  var iso = $('isoG');
  [-11, -9, -7].forEach(function(G0){
    var a = { s:S_LO, h:G0 + k*S_LO }, b = { s:S_HI, h:G0 + k*S_HI };
    function clampH(p){
      if (p.h < H_LO){ p.h = H_LO; p.s = (H_LO - G0) / k; }
      if (p.h > H_HI){ p.h = H_HI; p.s = (H_HI - G0) / k; }
      return p;
    }
    a = clampH(a); b = clampH(b);
    iso.appendChild(svg('line', { class:'isoG',
      x1:X(a.h).toFixed(1), y1:Y(a.s).toFixed(1), x2:X(b.h).toFixed(1), y2:Y(b.s).toFixed(1) }));
    var t = svg('text', { class:'axnum', x:(X(b.h) - 4).toFixed(1), y:(Y(b.s) + 12).toFixed(1),
      'text-anchor':'end', fill:'var(--tangerine-fg)' });
    t.textContent = 'ΔG ' + G0;
    iso.appendChild(t);
  });

  /* ΔS_vib = V_B0 + V_B1·ΔH — the component of ΔS the complex pays for
     stiffening, drawn as its own aqua line under the cloud */
  (function(){
    var l = $('vibLine');
    l.setAttribute('x1', X(DH_MIN).toFixed(1)); l.setAttribute('y1', Y(V_B0 + V_B1*DH_MIN).toFixed(1));
    l.setAttribute('x2', X(DH_MAX).toFixed(1)); l.setAttribute('y2', Y(V_B0 + V_B1*DH_MAX).toFixed(1));
  })();

  var rand = rng(7), pts = [];
  for (var i = 0; i < 64; i++){
    var dH = DH_MIN + rand() * (DH_MAX - DH_MIN);
    var dS = S_B0 + S_B1 * dH + (rand() * 2 - 1) * S_SCATTER;
    pts.push({ dH:dH, dS:dS });
  }
  pts.forEach(function(p){
    cloud.appendChild(svg('circle', { class:'pt', cx:X(p.dH).toFixed(1), cy:Y(p.dS).toFixed(1), r:3.2 }));
  });

  function G(dH){ return dH - k * (S_B0 + S_B1 * dH); }
  $('rSpanH').textContent = Math.abs(DH_MAX - DH_MIN).toFixed(2);
  $('rSpanG').textContent = Math.abs(G(DH_MAX) - G(DH_MIN)).toFixed(2);
  $('rSlope').textContent = (k * S_B1).toFixed(3);
  $('rVib').textContent   = (DSVIB < 0 ? '−' : '') + Math.abs(DSVIB).toFixed(2);

  onSeen(cloud.ownerSVGElement, function(animate){
    var kids = cloud.children;
    function done(){ $('compState').textContent = '● SAMPLED'; $('compState').setAttribute('data-done','1'); }
    if (!animate){ for (var i = 0; i < kids.length; i++) kids[i].classList.add('on'); done(); return; }
    var n = 0;
    (function tick(){
      for (var b = 0; b < 3 && n < kids.length; b++, n++) kids[n].classList.add('on');
      if (n < kids.length) setTimeout(tick, 26); else done();
    })();
  });
})();

/* ══════════════════════════════════════════════════════════════════════════
   FIG 5 · the Voronoi contact function      STAGE 05 · contacts formed · ΔH
   A real tessellation. Each cell is the frame clipped by one half-plane per
   neighbouring centre (Sutherland–Hodgman). Every number reported is measured
   off the polygon edges the figure draws.
   ══════════════════════════════════════════════════════════════════════════ */
(function(){
  var gCells = $('vCells'); if (!gCells) return;
  var gIf = $('vIface'), gAt = $('vAtoms'), slider = $('vSpread');
  var FR = [[30,20],[490,20],[490,290],[30,290]];   /* the frame polygon */
  var CX = 260, CY = 155;

  /* clip a polygon by the half-plane of points at least as close to A as to B */
  function clip(poly, A, B){
    var mx = (A[0]+B[0])/2, my = (A[1]+B[1])/2, dx = B[0]-A[0], dy = B[1]-A[1];
    function side(p){ return (p[0]-mx)*dx + (p[1]-my)*dy; }
    var out = [];
    for (var i = 0; i < poly.length; i++){
      var P = poly[i], Q = poly[(i+1)%poly.length], sp = side(P), sq = side(Q);
      if (sp <= 0) out.push(P);
      if ((sp <= 0) !== (sq <= 0)){
        var t = sp / (sp - sq);
        out.push([P[0] + t*(Q[0]-P[0]), P[1] + t*(Q[1]-P[1])]);
      }
    }
    return out;
  }
  function cellOf(i, sites){
    var poly = FR;
    for (var j = 0; j < sites.length && poly.length; j++){
      if (j !== i) poly = clip(poly, sites[i].p, sites[j].p);
    }
    return poly;
  }
  function d2(a,b){ var x=a[0]-b[0], y=a[1]-b[1]; return x*x+y*y; }

  /* sites: 6 ligand atoms in the middle, 16 receptor atoms around them.
     Seeded, so the figure is the same figure for everyone. */
  function build(tight){
    var r = rng(11), sites = [], i;
    for (i = 0; i < 6; i++){
      var a = i / 6 * Math.PI * 2 + 0.4, rad = (i === 0 ? 0 : 34 + r()*10);
      sites.push({ lig:true, p:[CX + Math.cos(a)*rad, CY + Math.sin(a)*rad*0.8] });
    }
    var RX = 215 - 78*tight, RY = 126 - 44*tight;
    for (i = 0; i < 16; i++){
      var t = i / 16 * Math.PI * 2 + 0.18;
      var jx = (r()*2-1)*16, jy = (r()*2-1)*11;
      sites.push({ lig:false, p:[CX + Math.cos(t)*RX + jx, CY + Math.sin(t)*RY + jy] });
    }
    return sites;
  }

  function render(tight, animate){
    var sites = build(tight);
    gCells.textContent = ''; gIf.textContent = ''; gAt.textContent = '';
    var cells = sites.map(function(_, i){ return cellOf(i, sites); });

    /* the ligand's own share of space — shoelace over its cells. It shrinks
       as the pocket tightens, which is the thing the slider is actually
       changing, so it is the honest second readout. */
    function area(poly){
      var a = 0;
      for (var i = 0; i < poly.length; i++){
        var P = poly[i], Q = poly[(i+1) % poly.length];
        a += P[0]*Q[1] - Q[0]*P[1];
      }
      return Math.abs(a) / 2;
    }
    var ligArea = 0;
    sites.forEach(function(s, i){ if (s.lig) ligArea += area(cells[i]); });

    /* measure: for each ligand-cell edge, the neighbour it is equidistant to */
    var ifaces = [], perLig = {}, ligOuter = 0, total = 0, pairs = {};
    sites.forEach(function(s, i){
      if (!s.lig) return;
      var poly = cells[i];
      for (var e = 0; e < poly.length; e++){
        var P = poly[e], Q = poly[(e+1)%poly.length];
        var m = [(P[0]+Q[0])/2, (P[1]+Q[1])/2];
        var best = -1, bd = Infinity;
        for (var j = 0; j < sites.length; j++){
          if (j === i) continue;
          var dd = d2(m, sites[j].p);
          if (dd < bd){ bd = dd; best = j; }
        }
        /* an edge on the frame is not shared with anybody */
        var onFrame = Math.abs(bd - d2(m, s.p)) > 1.2;
        var len = Math.hypot(Q[0]-P[0], Q[1]-P[1]);
        if (sites[best] && sites[best].lig && !onFrame) continue;   /* ligand–ligand: internal */
        ligOuter += len;
        if (!onFrame && sites[best] && !sites[best].lig){
          ifaces.push({ P:P, Q:Q, len:len });
          total += len;
          perLig[i] = (perLig[i] || 0) + len;
          pairs[i + '-' + best] = 1;
        }
      }
    });

    /* draw — receptor cells outlined, ligand cells filled by their share */
    sites.forEach(function(s, i){
      var poly = cells[i]; if (!poly.length) return;
      var d = poly.map(function(p){ return p[0].toFixed(1)+','+p[1].toFixed(1); }).join(' ');
      if (s.lig){
        var share = (perLig[i] || 0) / (total || 1);
        gCells.appendChild(svg('polygon', { class:'cellL', points:d,
          'fill-opacity':(0.10 + 0.45*share).toFixed(3) }));
      } else {
        gCells.appendChild(svg('polygon', { class:'cellR', points:d }));
      }
    });
    ifaces.forEach(function(f){
      gIf.appendChild(svg('line', { class:'iface' + (animate ? '' : ' on'),
        x1:f.P[0].toFixed(1), y1:f.P[1].toFixed(1), x2:f.Q[0].toFixed(1), y2:f.Q[1].toFixed(1),
        'stroke-width':(0.8 + f.len/14).toFixed(2) }));
    });
    sites.forEach(function(s){
      gAt.appendChild(svg('circle', { class: s.lig ? 'atomL' : 'atomR',
        cx:s.p[0].toFixed(1), cy:s.p[1].toFixed(1), r: s.lig ? 3.6 : 3 }));
    });

    $('rIface').textContent  = total.toFixed(1);
    $('rPairs').textContent  = Object.keys(pairs).length;
    $('rBuried').textContent = Math.round(ligArea).toLocaleString('en');

    if (animate){
      var kids = gIf.children, n = 0;
      (function tick(){
        for (var b = 0; b < 2 && n < kids.length; b++, n++) kids[n].classList.add('on');
        if (n < kids.length) setTimeout(tick, 34);
        else { $('voroState').textContent = '● PARTITIONED'; $('voroState').setAttribute('data-done','1'); }
      })();
    } else {
      $('voroState').textContent = '● PARTITIONED'; $('voroState').setAttribute('data-done','1');
    }
  }

  var seen = false;
  render(+slider.value / 100, false);
  onSeen(gCells.ownerSVGElement, function(animate){
    seen = true;
    render(+slider.value / 100, animate);
  });
  slider.addEventListener('input', function(){
    slider.style.setProperty('--pct', slider.value + '%');
    render(+slider.value / 100, false);
  });
})();

/* ══════════════════════════════════════════════════════════════════════════
   FIG 1 · Shannon energy collapse           STAGE 02 · unbound · ΔS
   H is computed from the drawn distribution on every frame with the same
   kernel the engine uses. If the readout disagrees with the bars, the bars
   are right and this code is wrong.
   ══════════════════════════════════════════════════════════════════════════ */
(function(){
  var gBins = $('bins'); if (!gBins) return;
  var NBINS = 20, GENS = 500, BASE = 222, TOP = 26, W = 460, X0 = 46;
  var bw = W / NBINS, gap = 3;

  function dist(gen){
    /* occupancy sharpens toward the best-CF bin as the search converges.
       λ = 0 is uniform — the apo baseline — and λ grows with generation. */
    var lam = 1.0 * Math.pow(gen / GENS, 1.4), p = [], s = 0, i;
    for (i = 0; i < NBINS; i++){ p[i] = Math.exp(-lam * i); s += p[i]; }
    for (i = 0; i < NBINS; i++) p[i] /= s;
    return p;
  }
  function H(p){                       /* −Σ pᵢ ln pᵢ, in nats, over the BINS */
    var h = 0;
    for (var i = 0; i < p.length; i++) if (p[i] > 0) h -= p[i] * Math.log(p[i]);
    return h;
  }
  var SCALE = (BASE - TOP) / 0.70;

  var rects = [];
  for (var i = 0; i < NBINS; i++){
    var r = svg('rect', { class:'bin', x:(X0 + i*bw).toFixed(1), width:(bw - gap).toFixed(1),
      y:BASE, height:0, rx:1, 'fill-opacity':(0.35 + 0.55 * (1 - i/NBINS)).toFixed(2) });
    gBins.appendChild(r); rects.push(r);
  }
  (function(){                          /* the apo baseline, kept on screen */
    var p0 = dist(0), gh = $('ghost');
    for (var i = 0; i < NBINS; i++){
      var h = p0[i] * SCALE;
      gh.appendChild(svg('rect', { class:'bin-ghost', x:(X0 + i*bw).toFixed(1),
        width:(bw - gap).toFixed(1), y:(BASE - h).toFixed(1), height:h.toFixed(1) }));
    }
  })();

  function render(gen){
    var p = dist(gen), h = H(p);
    for (var i = 0; i < NBINS; i++){
      var px = Math.min(BASE - TOP, p[i] * SCALE);
      rects[i].setAttribute('y', (BASE - px).toFixed(1));
      rects[i].setAttribute('height', px.toFixed(1));
    }
    $('rH').textContent   = h.toFixed(3);
    $('rEff').textContent = Math.exp(h).toFixed(1);
    $('rGen').textContent = Math.round(gen) + ' / ' + GENS;
    /* the instrument's own meter is the reaction path: generation IS the
       binding coordinate for this figure */
  }

  var raf = null;
  function run(){
    cancelAnimationFrame(raf);
    var st = $('collapseState');
    st.textContent = '● RUNNING'; st.removeAttribute('data-done');
    var t0 = null, DUR = 6000;
    (function step(ts){
      if (t0 === null) t0 = ts;
      /* CLAMP AT BOTH ENDS. A rAF timestamp is the frame's start time and can
         legitimately PRECEDE the performance.now() that seeded this loop, so
         (ts − t0) can be negative for one frame. λ = Math.pow(gen/GENS, 1.4)
         on a negative base is NaN, which propagates into every bar height and
         paints "NaN" into the rect geometry. Caught in a headless run. */
      var p = Math.max(0, Math.min(1, (ts - t0) / DUR));
      render(p * GENS);
      if (p < 1) raf = requestAnimationFrame(step);
      else { st.textContent = '● CONVERGED'; st.setAttribute('data-done','1'); }
    })(performance.now());
  }

  render(GENS);                         /* the honest static state: converged */
  onSeen(gBins.ownerSVGElement, function(animate){ if (animate) run(); });
  $('collapseBtn').addEventListener('click', run);
})();
})();
