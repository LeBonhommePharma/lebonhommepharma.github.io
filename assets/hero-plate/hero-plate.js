/* Hero plate — the rotatable structure figure for today's Drug of the Day.
   ==========================================================================

   MOUNT
     <link rel="stylesheet" href="/assets/hero-plate/hero-plate.css">
     <script src="/assets/dotd.js"></script>                 (the one picker; optional)
     <figure class="plate" data-hero-plate></figure>
     <script src="/assets/hero-plate/hero-plate.js" defer></script>

     Optional attributes on the figure:
       data-drug="cocaine"   show this Drug of the Day slug instead of today's
       data-reference        show the 1STP reference with the same 3.5 Å pocket as the stills
       data-autoload="off"   never load the 3D view until the visitor asks for it

   WHAT IT SHOWS
     Today's drug comes from window.LBP_DOTD.today() (assets/dotd.js) and nothing else:
     scripts/check-dotd.mjs forbids a second picker. The caption (PDB code, method,
     resolution, ligand, bound vs surrogate) comes from structures.json, which
     scripts/build-hero-structures.py writes from RCSB's data API. If dotd.js is absent
     or the drug has no entry, the plate falls back to 1STP (streptavidin–biotin).

   ENGINE
     3Dmol.js 2.5.5 (BSD-3-Clause), vendored in ./vendor and loaded from this origin only
     when the plate is near the viewport. 157 KB gzipped, against 1.37 MB for Mol*.
     Coordinates are fetched from the RCSB at view time (mmCIF), PDBe as fallback,
     exactly as the site's Mol* viewers do.

   COLOUR
     Every colour is read from /tokens.css at draw time, and again when the theme flips:
       --strawberry  receptor and pocket (its bound meaning in palette 6A)
       --fig-ink     ligand carbons; N, O, S, halogens keep 3Dmol's element colours
       --fg-muted    polymer chains that do not touch the ligand (G proteins, Fabs, fusions)
     No crayon is reassigned, and no colour literal lives in this file.

   ACCESS
     The stage is focusable. Arrow keys rotate (Shift for fine steps), + and − zoom,
     F flips the view 180°, 0 resets. The mouse wheel only zooms once the visitor has
     clicked into the figure, so the page keeps scrolling. On touch screens the figure
     starts locked so a swipe scrolls the page; a tap unlocks it. prefers-reduced-motion
     turns every camera animation into a cut.
*/
(function () {
  'use strict';

  var BUILD = '20261213-cutoff';
  var BASE = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/[^/]*$/, '') : '/assets/hero-plate/';
  })();
  var LIB = BASE + 'vendor/3Dmol-min.js';
  var MANIFEST = BASE + 'structures.json';
  var POCKET_A = 5;        // residues with any atom within 5 Å of the ligand
  var CONTACT_A = 6;       // a chain is "the receptor" if it comes this close
  var FETCH_MS = 25000;

  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var coarse = window.matchMedia && matchMedia('(pointer: coarse)');
  function dur(ms) { return reduceMotion && reduceMotion.matches ? 0 : ms; }

  // ── small helpers ─────────────────────────────────────────────────────────
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function token(name) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return parseInt(h, 16);
    }
    m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(v);
    if (!m) return null;
    return (Math.round(+m[1]) << 16) | (Math.round(+m[2]) << 8) | Math.round(+m[3]);
  }

  function methodLabel(m) {
    if (/X-RAY/.test(m)) return 'X-ray';
    if (/ELECTRON MICROSCOPY/.test(m)) return 'Cryo-EM';
    if (/NMR/.test(m)) return 'NMR';
    if (/NEUTRON/.test(m)) return 'Neutron';
    return m ? m.charAt(0) + m.slice(1).toLowerCase() : 'Structure';
  }

  // A component name fit for prose: the short ones (Paroxetine, COCAINE, baclofen) in
  // sentence case, the IUPAC ones replaced by their three-character code.
  function ligandWords(d) {
    var n = d.ligandName || '';
    if (n && n.length <= 22 && !/[\[\]()0-9]/.test(n)) {
      n = n.toLowerCase();
      return n.charAt(0).toUpperCase() + n.slice(1) + ' (' + d.ligand + ')';
    }
    return 'ligand ' + d.ligand;
  }

  var libPromise = null;
  function loadLib() {
    if (window.$3Dmol) return Promise.resolve(window.$3Dmol);
    if (libPromise) return libPromise;
    libPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = LIB;
      s.async = true;
      s.onload = function () { window.$3Dmol ? resolve(window.$3Dmol) : reject(new Error('3Dmol did not define $3Dmol')); };
      s.onerror = function () { reject(new Error('could not load ' + LIB)); };
      document.head.appendChild(s);
    });
    return libPromise;
  }

  var manifestPromise = null;
  function loadManifest() {
    if (!manifestPromise) {
      manifestPromise = fetch(MANIFEST, { credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) throw new Error('structures.json ' + r.status);
        return r.json();
      });
    }
    return manifestPromise;
  }

  function fetchText(url) {
    var ctl = window.AbortController ? new AbortController() : null;
    var t = ctl ? setTimeout(function () { ctl.abort(); }, FETCH_MS) : 0;
    return fetch(url, ctl ? { signal: ctl.signal } : undefined).then(function (r) {
      clearTimeout(t);
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.text();
    }, function (e) { clearTimeout(t); throw e; });
  }

  function fetchCoordinates(pdb) {
    var id = pdb.toLowerCase();
    return fetchText('https://files.rcsb.org/download/' + id + '.cif').catch(function () {
      return fetchText('https://www.ebi.ac.uk/pdbe/entry-files/download/' + id + '.cif');
    });
  }

  function webglOK() {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) { return false; }
  }

  // ── which complex ─────────────────────────────────────────────────────────
  function resolveEntry(fig, manifest) {
    if (fig.hasAttribute('data-reference')) {
      var ref = manifest.drugs[manifest.fallback];
      if (!ref || ref.pdb !== '1STP') throw new Error('Missing 1STP reference');
      return { slug: null, d: ref, s: manifest.structures[ref.pdb], row: null, fallback: true };
    }
    var slug = fig.getAttribute('data-drug');
    var today = null;
    if (!slug && window.LBP_DOTD && typeof LBP_DOTD.today === 'function') {
      try { today = LBP_DOTD.today(); slug = today && today.slug; } catch (e) { slug = null; }
    }
    var d = slug && manifest.drugs[slug];
    var isFallback = !d;
    if (!d) d = manifest.drugs[manifest.fallback];
    var s = manifest.structures[d.pdb] || {};
    var row = null;
    if (!isFallback && window.LBP_DOTD && LBP_DOTD.rotation) {
      for (var i = 0; i < LBP_DOTD.rotation.length; i++) if (LBP_DOTD.rotation[i].slug === slug) row = LBP_DOTD.rotation[i];
    }
    return { slug: isFallback ? null : slug, d: d, s: s, row: row, fallback: isFallback };
  }

  // ── the figure ────────────────────────────────────────────────────────────
  function Plate(fig) {
    this.fig = fig;
    this.mode = 'ribbon';
    this.viewer = null;
    this.home = null;
    this.engaged = false;
    this.build();
  }

  Plate.prototype.build = function () {
    var fig = this.fig, self = this;
    fig.classList.add('hero-plate');
    fig.setAttribute('data-build', BUILD);
    while (fig.firstChild) fig.removeChild(fig.firstChild);

    var uid = 'hp' + Math.random().toString(36).slice(2, 8);
    this.stage = el('div', 'hpl-stage');
    this.stage.tabIndex = 0;
    this.stage.setAttribute('role', 'application');
    this.stage.setAttribute('aria-roledescription', '3D structure viewer');
    this.stage.setAttribute('aria-describedby', uid + '-keys');
    this.stage.setAttribute('aria-label', 'Molecular structure');
    this.canvas = el('div', 'hpl-canvas');
    this.status = el('p', 'hpl-status', 'Loading structure…');
    this.status.setAttribute('role', 'status');
    this.status.setAttribute('aria-live', 'polite');
    this.touchHint = el('button', 'hpl-touch label', 'Tap to move');
    this.touchHint.type = 'button';
    this.touchHint.hidden = true;
    this.loadBtn = el('button', 'hpl-load label', 'Load 3D structure');
    this.loadBtn.type = 'button';
    this.loadBtn.hidden = true;
    var keys = el('p', 'hpl-keys', 'Drag to rotate. Click inside, then scroll or pinch to zoom. ' +
      'Keys: arrows rotate, Shift for small steps, plus and minus zoom, F flips, 0 resets.');
    keys.id = uid + '-keys';
    this.stage.appendChild(this.canvas);
    this.stage.appendChild(this.status);
    this.stage.appendChild(this.touchHint);
    this.stage.appendChild(this.loadBtn);
    this.stage.appendChild(keys);

    this.tools = el('div', 'hpl-tools');
    this.tools.setAttribute('role', 'toolbar');
    this.tools.setAttribute('aria-label', 'Structure view');
    this.modeBtns = {};
    [['ribbon', 'Ribbon'], ['surface', 'Surface'], ['pocket', 'Pocket']].forEach(function (m) {
      var b = el('button', 'hpl-btn label', m[1]);
      b.type = 'button';
      b.setAttribute('aria-pressed', m[0] === self.mode ? 'true' : 'false');
      b.addEventListener('click', function () { self.setMode(m[0]); });
      self.modeBtns[m[0]] = b;
      self.tools.appendChild(b);
    });
    this.tools.appendChild(el('span', 'hpl-sep'));
    var flip = el('button', 'hpl-btn label', 'Flip');
    flip.type = 'button';
    flip.setAttribute('aria-label', 'Flip the view 180 degrees');
    flip.addEventListener('click', function () { self.turn(180, 'y'); });
    var reset = el('button', 'hpl-btn label', 'Reset');
    reset.type = 'button';
    reset.setAttribute('aria-label', 'Reset the view');
    reset.addEventListener('click', function () { self.reset(); });
    this.lockBtn = el('button', 'hpl-btn label hpl-lock', 'Lock');
    this.lockBtn.type = 'button';
    this.lockBtn.hidden = true;
    this.lockBtn.setAttribute('aria-label', 'Lock the figure so swipes scroll the page');
    this.lockBtn.addEventListener('click', function () { self.lock(true); });
    this.tools.appendChild(flip);
    this.tools.appendChild(reset);
    this.tools.appendChild(this.lockBtn);
    this.setToolsEnabled(false);

    this.cap = el('figcaption', 'hpl-cap');
    fig.appendChild(this.stage);
    fig.appendChild(this.tools);
    fig.appendChild(this.cap);

    this.bindInput();
  };

  Plate.prototype.setToolsEnabled = function (on) {
    var bs = this.tools.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) bs[i].disabled = !on;
    if (on && this.entry && (!this.entry.d.ligand || (this.viewer && !this.lig))) {
      this.modeBtns.pocket.disabled = true;
      this.modeBtns.pocket.title = 'This entry has no ligand to centre a pocket on';
    }
  };

  Plate.prototype.caption = function (e) {
    var d = e.d, s = e.s, cap = this.cap;
    while (cap.firstChild) cap.removeChild(cap.firstChild);
    var eyebrow = el('span', 'hpl-eyebrow label',
      e.fallback ? 'Reference structure' : 'Drug of the Day' + (d.series ? ' · #' + d.series : ''));
    var name = e.fallback ? el('span', 'hpl-drug', 'Streptavidin–biotin') : el('a', 'hpl-drug', d.drug);
    if (!e.fallback) name.href = '/drug-of-the-day/' + e.slug + '/';
    var res = s.resolution != null ? s.resolution.toFixed(2) + ' Å resolution' : 'resolution not reported';
    var meta = el('span', 'hpl-meta label');
    var pdbLink = el('a', null, 'PDB ' + d.pdb);
    pdbLink.href = 'https://www.rcsb.org/structure/' + d.pdb;
    pdbLink.rel = 'noopener';
    meta.appendChild(pdbLink);
    meta.appendChild(document.createTextNode(' · ' + methodLabel(s.method) + ' · ' + res));
    var note;
    if (!d.ligand) note = 'No ligand in this entry: the receptor is shown alone.';
    else if (d.bound) note = (e.fallback ? 'Biotin' : d.drug) + ' is the ligand in this entry (' + d.ligand + ').';
    else note = 'Surrogate: the receptor is right, the ligand is ' + ligandWords(d) + ', not ' + d.drug.toLowerCase() + '.';
    // Two cutoffs are in use on purpose (5 Å here, 3.5 Å on the 1STP reference), so the
    // pocket view says which one it drew instead of leaving the reader to assume.
    if (this.mode === 'pocket' && this.siteSel) {
      note += ' The sticks are receptor residues with an atom within ' + this.cutoff + ' Å of the ligand.';
    }
    cap.appendChild(eyebrow);
    cap.appendChild(name);
    cap.appendChild(meta);
    cap.appendChild(el('span', 'hpl-note', note));
    this.stage.setAttribute('aria-label', (e.fallback ? 'Streptavidin–biotin' : d.drug) + ', PDB ' + d.pdb +
      ', ' + methodLabel(s.method) + ' structure, ' + this.mode + ' view');
  };

  // ── input ─────────────────────────────────────────────────────────────────
  Plate.prototype.bindInput = function () {
    var self = this, stage = this.stage;
    // Wheel zoom only once the visitor is "in" the figure; until then the page scrolls.
    stage.addEventListener('wheel', function (ev) {
      if (!(self.engaged || ev.ctrlKey || ev.metaKey)) ev.stopPropagation();
    }, { capture: true, passive: true });
    // 3Dmol cancels mousedown, which also cancels the browser's own focus-on-click, so the
    // arrow keys would do nothing after a click. Focus the stage by hand.
    stage.addEventListener('pointerdown', function (ev) {
      self.engaged = true;
      if (ev.target !== stage && !(ev.target.closest && ev.target.closest('button'))) {
        try { stage.focus({ preventScroll: true }); } catch (e) { stage.focus(); }
      }
    });
    stage.addEventListener('focusout', function (ev) {
      if (!stage.contains(ev.relatedTarget)) self.engaged = false;
    });
    stage.addEventListener('keydown', function (ev) { self.onKey(ev); });
    this.touchHint.addEventListener('click', function () { self.lock(false); stage.focus(); });
    stage.addEventListener('click', function (ev) {
      if (self.locked && self.viewer && ev.target !== self.touchHint) { self.lock(false); stage.focus(); }
    });
    this.loadBtn.addEventListener('click', function () { self.loadBtn.hidden = true; self.start(); });
    if (coarse && coarse.matches) this.lock(true);
  };

  Plate.prototype.lock = function (on) {
    this.locked = on;
    this.fig.classList.toggle('is-locked', on);
    this.touchHint.hidden = !on || !this.viewer;
    this.lockBtn.hidden = on || !(coarse && coarse.matches);
  };

  Plate.prototype.onKey = function (ev) {
    if (!this.viewer || ev.target !== this.stage) return;
    var step = ev.shiftKey ? 5 : 15, k = ev.key;
    if (k === 'ArrowLeft') this.turn(-step, 'y');
    else if (k === 'ArrowRight') this.turn(step, 'y');
    else if (k === 'ArrowUp') this.turn(-step, 'x');
    else if (k === 'ArrowDown') this.turn(step, 'x');
    else if (k === '+' || k === '=') this.zoom(1.2);
    else if (k === '-' || k === '_') this.zoom(1 / 1.2);
    else if (k === 'f' || k === 'F') this.turn(180, 'y');
    else if (k === '0' || k === 'Home') this.reset();
    else return;
    ev.preventDefault();
  };

  Plate.prototype.turn = function (deg, axis) {
    if (!this.viewer) return;
    this.viewer.rotate(deg, axis, dur(Math.abs(deg) >= 90 ? 600 : 160));
    if (!dur(1)) this.viewer.render();
  };

  Plate.prototype.zoom = function (f) {
    if (!this.viewer) return;
    this.viewer.zoom(f, dur(160));
    if (!dur(1)) this.viewer.render();
  };

  // Back to the view the plate opened on: orientation as well as zoom. 3Dmol's zoomTo keeps
  // the current rotation, so the starting quaternion is restored first.
  Plate.prototype.reset = function () {
    if (!this.viewer) return;
    if (this.home) this.viewer.setView(this.home);
    this.frame();
  };

  // ── loading ───────────────────────────────────────────────────────────────
  Plate.prototype.prepare = function () {
    var self = this;
    return loadManifest().then(function (m) {
      self.entry = resolveEntry(self.fig, m);
      self.caption(self.entry);
      return self.entry;
    });
  };

  Plate.prototype.start = function () {
    var self = this;
    if (this.started) return this.started;
    if (!webglOK()) {
      this.say('This browser cannot draw WebGL, so the 3D view is off. The caption still names the structure.');
      this.fig.classList.add('is-static');
      return (this.started = Promise.resolve(false));
    }
    this.say('Loading structure…');
    this.started = Promise.all([this.prepare(), loadLib()]).then(function (r) {
      var e = r[0], $3D = r[1];
      self.say('Loading PDB ' + e.d.pdb + '…');
      return fetchCoordinates(e.d.pdb).then(function (text) {
        if (self.disposed) return false;
        self.viewer = $3D.createViewer(self.canvas, {
          backgroundColor: 'black', backgroundAlpha: 0,
          antialias: !(coarse && coarse.matches),
          cartoonQuality: coarse && coarse.matches ? 6 : 10,
          disableFog: true,
        });
        self.model = self.viewer.addModel(text, 'cif');
        self.analyse($3D);
        self.draw();
        self.frame();
        self.home = self.viewer.getView();
        self.say('');
        self.fig.classList.add('is-ready');
        self.setToolsEnabled(true);
        self.lock(!!self.locked);
        self.watchTheme();
        self.watchSize();
        return true;
      });
    }).catch(function (err) {
      if (window.console) console.warn('[hero-plate]', err);
      self.fig.classList.add('is-static');
      self.say('The 3D structure could not load. ' +
        (self.entry ? 'PDB ' + self.entry.d.pdb + ' is on the RCSB.' : ''));
      return false;
    });
    return this.started;
  };

  Plate.prototype.say = function (msg) {
    this.status.textContent = msg;
    this.status.hidden = !msg;
  };

  // Which chains are the receptor, which residues line the pocket.
  Plate.prototype.analyse = function ($3D) {
    var v = this.viewer, d = this.entry.d;
    this.$3D = $3D;
    this.lig = d.ligand ? { resn: d.ligand } : null;
    // A manifest ligand the coordinates do not carry is treated as no ligand at all.
    if (this.lig && !v.selectedAtoms(this.lig).length) this.lig = null;
    var chains = {};
    if (this.lig) {
      v.selectedAtoms({ within: { distance: CONTACT_A, sel: this.lig }, hetflag: false }).forEach(function (a) { chains[a.chain] = 1; });
    }
    var all = {};
    v.selectedAtoms({ hetflag: false }).forEach(function (a) { all[a.chain] = 1; });
    this.receptor = Object.keys(chains);
    this.others = Object.keys(all).filter(function (c) { return !chains[c]; });
    if (!this.receptor.length) { this.receptor = Object.keys(all); this.others = []; }
    // Match the home page PyMOL reference while keeping the daily viewer's broader pocket.
    var cutoff = this.cutoff = this.fig.hasAttribute('data-reference') ? 3.5 : POCKET_A;
    this.pocketSel = this.lig ? {
      chain: this.receptor, hetflag: false, byres: true,
      within: { distance: cutoff, sel: this.lig },
    } : null;
    // Frame on the first copy of the ligand (homo-oligomers carry several).
    var first = this.lig ? v.selectedAtoms(this.lig)[0] : null;
    this.ligFocus = first ? { resn: d.ligand, chain: first.chain, resi: first.resi } : null;
    // Pocket view stands next to that one copy: its own lining residues, not every site's.
    this.siteSel = this.ligFocus ? {
      chain: this.receptor, hetflag: false, byres: true,
      within: { distance: cutoff, sel: this.ligFocus },
    } : null;
  };

  Plate.prototype.colours = function () {
    var $3D = this.$3D;
    var ink = token('--fig-ink'), rec = token('--strawberry'), muted = token('--fg-muted');
    var elem = {};
    var base = ($3D.elementColors && ($3D.elementColors.Jmol || $3D.elementColors.defaultColors)) || {};
    for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) elem[k] = base[k];
    if (ink !== null) elem.C = ink;
    var recElem = {};
    for (k in elem) recElem[k] = elem[k];
    if (rec !== null) recElem.C = rec;
    return {
      receptor: rec !== null ? rec : 'gray',
      muted: muted !== null ? muted : 'gray',
      ligand: { prop: 'elem', map: elem },
      pocket: { prop: 'elem', map: recElem },
    };
  };

  Plate.prototype.draw = function () {
    var v = this.viewer, c = this.colours(), mode = this.mode, self = this;
    var seq = this.drawSeq = (this.drawSeq || 0) + 1;
    v.removeAllSurfaces();
    this.say('');
    v.setStyle({}, {});
    var rec = { chain: this.receptor, hetflag: false };
    if (mode === 'ribbon') {
      v.setStyle(rec, { cartoon: { color: c.receptor } });
    } else if (mode === 'surface') {
      v.setStyle(rec, { cartoon: { color: c.receptor, opacity: 0.35 } });
      // Large receptors take a moment to mesh, so say so rather than show an empty stage.
      var pending = v.addSurface(this.$3D.SurfaceType.MS, { color: c.receptor, opacity: 0.8 }, rec, rec);
      if (pending && typeof pending.then === 'function') {
        this.say('Computing the surface…');
        pending.then(function () {
          if (seq !== self.drawSeq) return;
          self.say('');
          v.render();
        });
      }
    } else if (mode === 'pocket') {
      v.setStyle(rec, { cartoon: { color: c.receptor, opacity: 0.22 } });
      if (this.siteSel) v.addStyle(this.siteSel, { stick: { radius: 0.16, colorscheme: c.pocket } });
    }
    if (this.others.length && mode !== 'pocket') {
      v.setStyle({ chain: this.others, hetflag: false }, { cartoon: { color: c.muted, opacity: 0.3 } });
    }
    if (this.lig) {
      v.setStyle(this.lig, { stick: { radius: 0.2, colorscheme: c.ligand } });
      if (mode === 'pocket' && this.ligFocus) v.setStyle(this.ligFocus, { stick: { radius: 0.24, colorscheme: c.ligand } });
    }
    v.render();
  };

  // Ribbon and surface frame the receptor; pocket frames the ligand and its neighbours.
  // 3Dmol's zoomTo fits the vertical field of view only, so on a portrait stage (phones, the
  // narrow hero column) the molecule ran off both sides. Zoom out by the aspect ratio when
  // the stage is taller than wide, and leave a margin either way.
  Plate.prototype.frame = function () {
    var v = this.viewer;
    if (this.mode === 'pocket' && this.ligFocus) {
      v.zoomTo({ or: [this.ligFocus, this.siteSel] }, 0);
    } else {
      v.zoomTo({ chain: this.receptor, hetflag: false }, 0);
    }
    var w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    var aspect = w && h ? w / h : 1;
    v.zoom(0.92 * Math.min(1, aspect), 0);
    v.render();
  };

  Plate.prototype.setMode = function (m) {
    if (!this.viewer || m === this.mode) return;
    var reframe = (m === 'pocket') !== (this.mode === 'pocket');
    this.mode = m;
    for (var k in this.modeBtns) this.modeBtns[k].setAttribute('aria-pressed', k === m ? 'true' : 'false');
    this.fig.setAttribute('data-mode', m);
    this.draw();
    if (reframe) this.frame();
    if (this.entry) this.caption(this.entry);
  };

  Plate.prototype.dispose = function () {
    this.disposed = true;
    if (this.themeObserver) this.themeObserver.disconnect();
    if (this.sizeObserver) this.sizeObserver.disconnect();
    if (this.viewer) {
      this.viewer.removeAllSurfaces();
      this.viewer.clear();
    }
  };

  Plate.prototype.watchTheme = function () {
    var self = this;
    if (!window.MutationObserver) return;
    this.themeObserver = new MutationObserver(function () { self.draw(); });
    this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  };

  Plate.prototype.watchSize = function () {
    var self = this;
    if (!window.ResizeObserver) return;
    var pending = 0;
    this.sizeObserver = new ResizeObserver(function () {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(function () { self.viewer.resize(); self.viewer.render(); });
    });
    this.sizeObserver.observe(this.canvas);
  };

  // ── boot ──────────────────────────────────────────────────────────────────
  function saveData() {
    var c = navigator.connection;
    return !!(c && c.saveData);
  }

  function boot(fig) {
    if (fig.__heroPlate) return fig.__heroPlate;
    var p = new Plate(fig);
    fig.__heroPlate = p;
    p.prepare().catch(function (e) {
      if (window.console) console.warn('[hero-plate]', e);
      p.say('The structure list could not load.');
    });
    if (fig.getAttribute('data-autoload') === 'off' || saveData()) {
      p.say('');
      p.loadBtn.hidden = false;
      return p;
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        for (var i = 0; i < es.length; i++) {
          if (es[i].isIntersecting) { io.disconnect(); p.start(); return; }
        }
      }, { rootMargin: '200px 0px' });
      io.observe(fig);
    } else {
      p.start();
    }
    return p;
  }

  function bootAll() {
    var figs = document.querySelectorAll('[data-hero-plate]');
    for (var i = 0; i < figs.length; i++) boot(figs[i]);
  }

  window.HeroPlate = { BUILD: BUILD, boot: boot };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootAll);
  else bootAll();
})();
