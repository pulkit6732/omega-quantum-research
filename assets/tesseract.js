/* OMEGA Interstellar 4D Tesseract Showcase:
   Hardware 3D WebGL Lattice, Silhouetted Backlit Bookshelf Bays, Parallel Gravity Filaments,
   Live 4D Hypercube Projection & Rust WASM Frontier Verification. */
(function () {
  'use strict';

  var canvas = document.getElementById('tesseract-canvas');
  if (!canvas) return;

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isTouchOnly = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  function isMobileEnv() {
    return isTouchOnly || window.innerWidth <= 820;
  }

  var ui = {
    fps: document.getElementById('t-fps'),
    verdictPill: document.getElementById('t-verdict'),
    verdictText: document.getElementById('t-verdict-text'),
    intro: document.getElementById('tess-intro'),
    dock: document.getElementById('tess-dock'),
    drawer: document.getElementById('lab-drawer'),
    btnLabTop: document.getElementById('btn-lab-top'),
    btnOpenLab: document.getElementById('btn-open-lab'),
    btnLabClose: document.getElementById('btn-lab-close'),
    modePills: document.querySelectorAll('.mode-pill'),
    solverBtns: document.querySelectorAll('.solver-btn'),
    drawerTitle: document.getElementById('drawer-title'),
    drawerEngine: document.getElementById('drawer-engine'),
    eqKicker: document.getElementById('eq-kicker'),
    eqFormula: document.getElementById('eq-formula'),
    eqDesc: document.getElementById('eq-desc'),
    suiteCurve: document.getElementById('suite-curve'),
    suiteQec: document.getElementById('suite-qec'),
    verifyCanvas: document.getElementById('verify-canvas'),
    qecCanvas: document.getElementById('qec-canvas'),
    stat1Lbl: document.getElementById('stat-1-lbl'),
    stat1Val: document.getElementById('stat-1-val'),
    stat2Lbl: document.getElementById('stat-2-lbl'),
    stat2Val: document.getElementById('stat-2-val'),
    stat3Lbl: document.getElementById('stat-3-lbl'),
    stat3Val: document.getElementById('stat-3-val'),
    curveVerdict: document.getElementById('curve-verdict'),
    ctrlsQuantum: document.getElementById('ctrls-quantum'),
    ctrlsNs: document.getElementById('ctrls-ns'),
    vG: document.getElementById('v-g'),
    vGOut: document.getElementById('v-g-out'),
    vTau: document.getElementById('v-tau'),
    vTauOut: document.getElementById('v-tau-out'),
    btnQWeak: document.getElementById('btn-q-weak'),
    btnQHard: document.getElementById('btn-q-hard'),
    nsRe: document.getElementById('ns-re'),
    nsReOut: document.getElementById('ns-re-out'),
    nsGrid: document.getElementById('ns-grid'),
    nsGridOut: document.getElementById('ns-grid-out'),
    btnNsLam: document.getElementById('btn-ns-lam'),
    btnNsTurb: document.getElementById('btn-ns-turb'),
    qNaive: document.getElementById('q-naive-ler'),
    qCorr: document.getElementById('q-corr-ler'),
    qGap: document.getElementById('q-gap'),
    qVerdict: document.getElementById('qec-verdict'),
    qPs: document.getElementById('q-ps'),
    qPsOut: document.getElementById('q-ps-out'),
    qPc: document.getElementById('q-pc'),
    qPcOut: document.getElementById('q-pc-out'),
    btnQecClean: document.getElementById('btn-qec-clean'),
    btnQecBug: document.getElementById('btn-qec-bug'),
    btnFlight: document.getElementById('btn-flight'),
    flightHints: document.getElementById('flight-hints'),
    touchStick: document.getElementById('touch-stick'),
    touchKnob: document.getElementById('touch-knob'),
    btnUp: document.getElementById('btn-up'),
    btnDown: document.getElementById('btn-down')
  };

  var MODE_META = [
    {
      title: 'Quantum Memory: Open Systems',
      kicker: 'NON-MARKOVIAN BATH MEMORY',
      formula: 'dc1/dt = -g b(t), db/dt = g c1(t) - b(t)/tau',
      desc: 'Standard memoryless solvers show smooth exponential decay while real vacuum Rabi oscillations revive. Rust integrates the exact 2-mode pseudomode dynamics to expose silent drift.'
    },
    {
      title: 'Navier-Stokes: Unsolved PDE',
      kicker: 'KOLMOGOROV TURBULENCE & BLOW-UP',
      formula: 'k_kol = Re^(3/4) vs k_nyq = pi * N_grid, E(k) ~ k^(-5/3)',
      desc: 'When Kolmogorov dissipation drops below coarse mesh spacing, unresolved sub-grid vorticity aliases back into low modes and hides impending numerical blow-up.'
    },
    {
      title: 'Compute Energy Wall: QEC & Landauer',
      kicker: 'CROSSTALK BURSTS & LANDAUER FLOOR',
      formula: 'Q >= k_B T ln(2), d=7 Parity LER (Naive MWPM vs Correlated)',
      desc: 'Physical qubits under correlated crosstalk bursts trigger fake error floors when decoded by naive uncorrelated matchers. OMEGA isolates true hardware limits from decoder flaws.'
    }
  ];

  var state = {
    eqMode: 0,
    certified: false,
    certBlend: 0.0,
    stressAmp: 0.85,
    equationBroken: true,
    labOpen: false,
    flightOn: false,
    introFaded: false,
    camX: 0.0,
    camY: 0.05,
    camZ: 0.0,
    yaw: 0.08,
    pitch: -0.04,
    velYaw: 0.0,
    velPitch: 0.0,
    velZ: 0.0,
    mouseX: 0.0,
    mouseY: 0.0,
    joyFwd: 0.0,
    joyStrafe: 0.0,
    joyVert: 0.0,
    dragging: false,
    dragPointerId: null,
    stickPointerId: null,
    lastX: 0,
    lastY: 0,
    pinchDist: 0,
    keys: {},
    avgMs: 16.6,
    renderScale: 1.0
  };

  /* ---------- Dock Height Tracking ---------- */
  function syncDockHeight() {
    if (!ui.dock) return;
    var h = Math.ceil(ui.dock.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--dock-h', h + 'px');
  }
  syncDockHeight();
  if (typeof ResizeObserver === 'function' && ui.dock) {
    new ResizeObserver(syncDockHeight).observe(ui.dock);
  }

  function fadeIntro() {
    if (state.introFaded) return;
    state.introFaded = true;
    if (ui.intro) ui.intro.classList.add('is-faded');
  }

  /* ---------- Rust WASM Verifier Bridge ---------- */
  var wasm = null;
  var wasmMem = null;

  function computeFallbackAudit() {
    if (state.eqMode === 0) {
      var g = ui.vG ? +ui.vG.value : 0.65;
      var tau = ui.vTau ? +ui.vTau.value : 3.5;
      var kubo = g * tau;
      var broken = kubo > 0.25;
      return { proven: broken ? 0 : 1, conv: 0.0023, err: Math.min(0.85, kubo * 0.28), mult: Math.max(1.0, kubo * kubo * 55.0) };
    }
    if (state.eqMode === 1) {
      var re = Math.pow(10, ui.nsRe ? +ui.nsRe.value : 5.2);
      var gn = ui.nsGrid ? +ui.nsGrid.value : 64;
      var ratio = Math.max(1.0, Math.pow(re, 0.75) / (Math.PI * gn));
      return { proven: ratio <= 1.15 ? 1 : 0, conv: 1.0 / gn, err: Math.min(0.95, Math.max(0.01, 1.0 - 1.0 / ratio)), mult: ratio };
    }
    var ps = ui.qPs ? +ui.qPs.value : 0.008;
    var pc = ui.qPc ? +ui.qPc.value : 0.07;
    var gap = pc > 0.015 ? Math.max(1.5, pc / Math.max(0.002, ps)) : 1.0;
    return { hwLim: gap >= 1.45 ? 0 : 1, naive: pc * 0.65 + ps * 0.2, corr: ps * 0.6 + pc * 0.02, gap: gap };
  }

  function loadWasm() {
    if (typeof WebAssembly !== 'object') return;
    var url = 'assets/menger_core.wasm';
    var loader = WebAssembly.instantiateStreaming
      ? WebAssembly.instantiateStreaming(fetch(url), {}).catch(function () {
          return fetch(url).then(function (r) { return r.arrayBuffer(); })
            .then(function (b) { return WebAssembly.instantiate(b, {}); });
        })
      : fetch(url).then(function (r) { return r.arrayBuffer(); })
          .then(function (b) { return WebAssembly.instantiate(b, {}); });

    loader.then(function (res) {
      wasm = res.instance.exports;
      wasmMem = wasm.memory || null;
      if (ui.drawerEngine) ui.drawerEngine.textContent = 'RUST WASM VERIFIER · LIVE CERTIFICATE';
      runActiveAudit();
    }).catch(function () {
      if (ui.drawerEngine) ui.drawerEngine.textContent = 'BROWSER FALLBACK VERIFIER';
    });
  }

  function drawCurvePlot(n, exactArr, approxArr) {
    if (!ui.verifyCanvas) return;
    var ctx = ui.verifyCanvas.getContext('2d');
    var w = ui.verifyCanvas.width;
    var h = ui.verifyCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (var gy = 1; gy <= 3; gy++) {
      var yy = (h * gy) / 4;
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke();
    }
    if (!exactArr || !approxArr || n < 2) return;

    ctx.fillStyle = state.certified ? 'rgba(243, 242, 238, 0.07)' : 'rgba(217, 59, 43, 0.18)';
    ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var x = (i / (n - 1)) * w;
      var y = (1 - exactArr[i]) * (h - 16) + 8;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (var j = n - 1; j >= 0; j--) {
      var x2 = (j / (n - 1)) * w;
      var y2 = (1 - approxArr[j]) * (h - 16) + 8;
      ctx.lineTo(x2, y2);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = state.certified ? 'rgba(163, 166, 176, 0.45)' : '#D93B2B';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (var a = 0; a < n; a++) {
      var ax = (a / (n - 1)) * w;
      var ay = (1 - approxArr[a]) * (h - 16) + 8;
      if (a === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#F3F2EE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var e = 0; e < n; e++) {
      var ex = (e / (n - 1)) * w;
      var ey = (1 - exactArr[e]) * (h - 16) + 8;
      if (e === 0) ctx.moveTo(ex, ey); else ctx.lineTo(ex, ey);
    }
    ctx.stroke();
  }

  function drawQecPlot(packed, naive, corr) {
    if (!ui.qecCanvas) return;
    var ctx = ui.qecCanvas.getContext('2d');
    var w = ui.qecCanvas.width;
    var h = ui.qecCanvas.height;
    ctx.clearRect(0, 0, w, h);

    var syn = packed & 0x3F;
    var qbits = (packed >> 8) & 0x7F;
    ctx.font = '10px "JetBrains Mono", monospace';

    for (var q = 0; q < 7; q++) {
      var qx = 24 + q * ((w - 48) / 6);
      var flipped = (qbits >> q) & 1;
      ctx.fillStyle = flipped ? (state.certified ? '#F3F2EE' : '#D93B2B') : 'rgba(243,242,238,0.18)';
      ctx.beginPath(); ctx.arc(qx, 26, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F3F2EE';
      ctx.fillText('Q' + q, qx - 6, 47);
      if (q < 6) {
        var sx = qx + ((w - 48) / 12);
        var act = (syn >> q) & 1;
        ctx.fillStyle = act ? '#D93B2B' : 'rgba(255,255,255,0.16)';
        ctx.fillRect(sx - 4, 22, 8, 8);
      }
    }

    var barW = w - 118;
    ctx.fillStyle = '#A3A6B0';
    ctx.fillText('Naive MWPM', 12, 82);
    ctx.fillStyle = '#D93B2B';
    ctx.fillRect(96, 72, Math.max(3, Math.min(barW, naive * barW * 8)), 12);

    ctx.fillStyle = '#A3A6B0';
    ctx.fillText('OMEGA Corr', 12, 108);
    ctx.fillStyle = '#F3F2EE';
    ctx.fillRect(96, 98, Math.max(3, Math.min(barW, corr * barW * 8)), 12);
  }

  function updateGlobalVerdictUI() {
    var hasDrift = state.equationBroken && !state.certified;
    if (ui.verdictPill) ui.verdictPill.classList.toggle('drift', hasDrift);
    if (ui.verdictText) {
      if (state.certified) ui.verdictText.textContent = 'CERTIFIED';
      else if (state.equationBroken) ui.verdictText.textContent = 'DRIFT DETECTED';
      else ui.verdictText.textContent = 'WITHIN BOUND';
    }
  }

  function runActiveAudit() {
    var meta = MODE_META[state.eqMode];
    if (ui.drawerTitle) ui.drawerTitle.textContent = meta.title;
    if (ui.eqKicker) ui.eqKicker.textContent = meta.kicker;
    if (ui.eqFormula) ui.eqFormula.textContent = meta.formula;
    if (ui.eqDesc) ui.eqDesc.textContent = meta.desc;

    var isQec = state.eqMode === 2;
    if (ui.suiteCurve) ui.suiteCurve.hidden = isQec;
    if (ui.suiteQec) ui.suiteQec.hidden = !isQec;
    if (ui.ctrlsQuantum) ui.ctrlsQuantum.hidden = state.eqMode !== 0;
    if (ui.ctrlsNs) ui.ctrlsNs.hidden = state.eqMode !== 1;

    if (state.eqMode === 0) {
      var g = ui.vG ? +ui.vG.value : 0.65;
      var tau = ui.vTau ? +ui.vTau.value : 3.5;
      if (ui.vGOut) ui.vGOut.textContent = g.toFixed(2);
      if (ui.vTauOut) ui.vTauOut.textContent = tau.toFixed(2);

      var proven = 0, conv = 0, err = 0, mult = 1;
      if (wasm && wasm.run_garraway_audit) {
        proven = wasm.run_garraway_audit(g, tau);
        conv = wasm.get_audit_conv_delta();
        err = wasm.get_audit_true_err();
        mult = wasm.get_audit_silent_mult();
        if (wasmMem && wasm.get_audit_len) {
          var n = wasm.get_audit_len();
          drawCurvePlot(n,
            new Float32Array(wasmMem.buffer, wasm.get_audit_exact_ptr(), n),
            new Float32Array(wasmMem.buffer, wasm.get_audit_approx_ptr(), n)
          );
        }
      } else {
        var fb = computeFallbackAudit();
        proven = fb.proven; conv = fb.conv; err = fb.err; mult = fb.mult;
      }

      state.equationBroken = proven === 0;
      state.stressAmp = state.equationBroken ? Math.min(1.0, 0.4 + err * 0.9) : 0.06;

      if (ui.stat1Lbl) ui.stat1Lbl.textContent = 'CONV DELTA';
      if (ui.stat2Lbl) ui.stat2Lbl.textContent = 'TRUE DRIFT';
      if (ui.stat3Lbl) ui.stat3Lbl.textContent = 'SILENT GAP';
      if (ui.stat1Val) ui.stat1Val.textContent = conv.toFixed(4);
      if (ui.stat2Val) ui.stat2Val.textContent = err.toFixed(4);
      if (ui.stat3Val) ui.stat3Val.textContent = mult.toFixed(1) + 'x';
      if (ui.curveVerdict) {
        ui.curveVerdict.classList.toggle('killed', !state.certified && state.equationBroken);
        ui.curveVerdict.textContent = state.certified
          ? 'OMEGA CERTIFIED: Exact pseudomode bound holds (<= ' + err.toFixed(4) + ')'
          : (state.equationBroken
              ? 'KILLED: Silent drift ' + mult.toFixed(1) + 'x above standard convergence'
              : 'PROVEN: Weak coupling within Markovian tolerance');
      }
    } else if (state.eqMode === 1) {
      var reLog = ui.nsRe ? +ui.nsRe.value : 5.2;
      var gn = ui.nsGrid ? +ui.nsGrid.value : 64;
      if (ui.nsReOut) ui.nsReOut.textContent = reLog.toFixed(2);
      if (ui.nsGridOut) ui.nsGridOut.textContent = String(gn);

      var nsPass = 0, nsConv = 0, nsErr = 0, nsMult = 1;
      if (wasm && wasm.run_ns_audit) {
        nsPass = wasm.run_ns_audit(reLog, gn);
        nsConv = wasm.get_audit_conv_delta();
        nsErr = wasm.get_audit_true_err();
        nsMult = wasm.get_audit_silent_mult();
        if (wasmMem && wasm.get_audit_len) {
          var n2 = wasm.get_audit_len();
          drawCurvePlot(n2,
            new Float32Array(wasmMem.buffer, wasm.get_audit_exact_ptr(), n2),
            new Float32Array(wasmMem.buffer, wasm.get_audit_approx_ptr(), n2)
          );
        }
      } else {
        var fbNs = computeFallbackAudit();
        nsPass = fbNs.proven; nsConv = fbNs.conv; nsErr = fbNs.err; nsMult = fbNs.mult;
      }

      state.equationBroken = nsPass === 0;
      state.stressAmp = state.equationBroken ? Math.min(1.0, 0.36 + Math.log10(Math.max(1, nsMult)) * 0.42) : 0.06;

      if (ui.stat1Lbl) ui.stat1Lbl.textContent = 'GRID dx';
      if (ui.stat2Lbl) ui.stat2Lbl.textContent = 'ENSTROPHY ERR';
      if (ui.stat3Lbl) ui.stat3Lbl.textContent = 'NYQUIST GAP';
      if (ui.stat1Val) ui.stat1Val.textContent = nsConv.toFixed(4);
      if (ui.stat2Val) ui.stat2Val.textContent = (nsErr * 100).toFixed(1) + '%';
      if (ui.stat3Val) ui.stat3Val.textContent = nsMult.toFixed(1) + 'x';
      if (ui.curveVerdict) {
        ui.curveVerdict.classList.toggle('killed', !state.certified && state.equationBroken);
        ui.curveVerdict.textContent = state.certified
          ? 'OMEGA CERTIFIED: Spectral sub-grid bound active (Enstrophy stabilized)'
          : (state.equationBroken
              ? 'KILLED: Kolmogorov scale ' + nsMult.toFixed(1) + 'x below coarse mesh'
              : 'PROVEN: Laminar viscous scale resolved by mesh');
      }
    } else {
      var ps = ui.qPs ? +ui.qPs.value : 0.008;
      var pc = ui.qPc ? +ui.qPc.value : 0.07;
      if (ui.qPsOut) ui.qPsOut.textContent = ps.toFixed(3);
      if (ui.qPcOut) ui.qPcOut.textContent = pc.toFixed(3);

      var hwLim = 1, naive = 0, corr = 0, gap = 1, packed = 0;
      if (wasm && wasm.run_qec_audit) {
        hwLim = wasm.run_qec_audit(ps, pc);
        naive = wasm.get_qec_naive_ler();
        corr = wasm.get_qec_corr_ler();
        gap = wasm.get_qec_decoder_gap();
        packed = wasm.get_qec_last_syndrome();
      } else {
        var fbQ = computeFallbackAudit();
        hwLim = fbQ.hwLim; naive = fbQ.naive; corr = fbQ.corr; gap = fbQ.gap;
      }
      drawQecPlot(packed, naive, corr);

      state.equationBroken = hwLim === 0;
      state.stressAmp = state.equationBroken ? Math.min(1.0, 0.35 + (gap / 10.0) * 0.65) : 0.06;

      if (ui.qNaive) ui.qNaive.textContent = (naive * 100).toFixed(2) + '%';
      if (ui.qCorr) ui.qCorr.textContent = (corr * 100).toFixed(2) + '%';
      if (ui.qGap) ui.qGap.textContent = gap.toFixed(2) + 'x';
      if (ui.qVerdict) {
        ui.qVerdict.classList.toggle('killed', !state.certified && state.equationBroken);
        ui.qVerdict.textContent = state.certified
          ? 'OMEGA CERTIFIED: Correlated decoder restores ' + (corr * 100).toFixed(2) + '% LER'
          : (state.equationBroken
              ? 'DECODER FLAW: Naive MWPM adds ' + gap.toFixed(2) + 'x fake LER'
              : 'HARDWARE-LIMITED: Decoders match physical floor');
      }
    }

    updateGlobalVerdictUI();
  }

  /* ---------- UI Controls ---------- */
  function setEqMode(idx) {
    fadeIntro();
    state.eqMode = Math.max(0, Math.min(2, idx | 0));
    ui.modePills.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-eq')) === state.eqMode));
    });
    runActiveAudit();
  }

  function setSolverMode(isCertified) {
    fadeIntro();
    state.certified = !!isCertified;
    ui.solverBtns.forEach(function (btn) {
      var want = btn.getAttribute('data-solver') === 'omega';
      btn.setAttribute('aria-pressed', String(want === state.certified));
    });
    runActiveAudit();
  }

  function setLabOpen(open) {
    fadeIntro();
    state.labOpen = !!open;
    if (ui.drawer) ui.drawer.hidden = !state.labOpen;
    if (ui.btnLabTop) ui.btnLabTop.setAttribute('aria-expanded', String(state.labOpen));
    if (ui.btnOpenLab) {
      ui.btnOpenLab.setAttribute('aria-expanded', String(state.labOpen));
      ui.btnOpenLab.textContent = state.labOpen ? 'Hide Prove / Kill Lab' : 'Open Prove / Kill Lab';
    }
    document.body.classList.toggle('lab-open', state.labOpen);
    if (state.labOpen) runActiveAudit();
  }

  function setFlightOn(on) {
    state.flightOn = !!on;
    document.body.classList.toggle('flight-on', state.flightOn);
    if (ui.btnFlight) {
      ui.btnFlight.setAttribute('aria-pressed', String(state.flightOn));
      ui.btnFlight.textContent = state.flightOn ? 'Flight Controls: On' : 'Flight Controls: Off';
    }
    if (ui.flightHints) ui.flightHints.hidden = !state.flightOn;
  }

  ui.modePills.forEach(function (btn) {
    btn.addEventListener('click', function () { setEqMode(Number(btn.getAttribute('data-eq'))); });
  });
  ui.solverBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { setSolverMode(btn.getAttribute('data-solver') === 'omega'); });
  });
  if (ui.btnLabTop) ui.btnLabTop.addEventListener('click', function () { setLabOpen(!state.labOpen); });
  if (ui.btnOpenLab) ui.btnOpenLab.addEventListener('click', function () { setLabOpen(!state.labOpen); });
  if (ui.btnLabClose) ui.btnLabClose.addEventListener('click', function () { setLabOpen(false); });
  if (ui.btnFlight) ui.btnFlight.addEventListener('click', function () { setFlightOn(!state.flightOn); });

  if (ui.vG) ui.vG.addEventListener('input', runActiveAudit);
  if (ui.vTau) ui.vTau.addEventListener('input', runActiveAudit);
  if (ui.btnQWeak) ui.btnQWeak.addEventListener('click', function () {
    if (ui.vG) ui.vG.value = '0.12';
    if (ui.vTau) ui.vTau.value = '0.25';
    runActiveAudit();
  });
  if (ui.btnQHard) ui.btnQHard.addEventListener('click', function () {
    if (ui.vG) ui.vG.value = '0.65';
    if (ui.vTau) ui.vTau.value = '3.50';
    runActiveAudit();
  });

  if (ui.nsRe) ui.nsRe.addEventListener('input', runActiveAudit);
  if (ui.nsGrid) ui.nsGrid.addEventListener('input', runActiveAudit);
  if (ui.btnNsLam) ui.btnNsLam.addEventListener('click', function () {
    if (ui.nsRe) ui.nsRe.value = '2.5';
    if (ui.nsGrid) ui.nsGrid.value = '128';
    runActiveAudit();
  });
  if (ui.btnNsTurb) ui.btnNsTurb.addEventListener('click', function () {
    if (ui.nsRe) ui.nsRe.value = '5.2';
    if (ui.nsGrid) ui.nsGrid.value = '64';
    runActiveAudit();
  });

  if (ui.qPs) ui.qPs.addEventListener('input', runActiveAudit);
  if (ui.qPc) ui.qPc.addEventListener('input', runActiveAudit);
  if (ui.btnQecClean) ui.btnQecClean.addEventListener('click', function () {
    if (ui.qPs) ui.qPs.value = '0.015';
    if (ui.qPc) ui.qPc.value = '0.000';
    runActiveAudit();
  });
  if (ui.btnQecBug) ui.btnQecBug.addEventListener('click', function () {
    if (ui.qPs) ui.qPs.value = '0.008';
    if (ui.qPc) ui.qPc.value = '0.070';
    runActiveAudit();
  });

  /* ---------- Pointer / Touch / Keyboard Controls ---------- */
  canvas.addEventListener('pointerdown', function (e) {
    if (e.button && e.button !== 0) return;
    fadeIntro();
    state.dragging = true;
    state.dragPointerId = e.pointerId;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    canvas.classList.add('grabbing');
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'touch') {
      state.mouseX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      state.mouseY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    }
    if (state.dragging && (state.dragPointerId === null || e.pointerId === state.dragPointerId)) {
      var dx = e.clientX - state.lastX;
      var dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.velYaw -= dx * 0.0024;
      state.velPitch -= dy * 0.0020;
    }
  }, { passive: true });
  function endDrag(e) {
    if (state.dragPointerId === null || e.pointerId === state.dragPointerId) {
      state.dragging = false;
      state.dragPointerId = null;
      canvas.classList.remove('grabbing');
    }
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('touchmove', function (e) {
    if (e.touches.length === 2) {
      fadeIntro();
      var dx = e.touches[0].clientX - e.touches[1].clientX;
      var dy = e.touches[0].clientY - e.touches[1].clientY;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (state.pinchDist > 0) state.velZ += (d - state.pinchDist) * 0.03;
      state.pinchDist = d;
    }
  }, { passive: true });
  canvas.addEventListener('touchend', function () { state.pinchDist = 0; }, { passive: true });

  window.addEventListener('wheel', function (e) {
    if (e.target && e.target.closest && e.target.closest('.lab-drawer')) return;
    fadeIntro();
    state.velZ += -e.deltaY * 0.0038;
  }, { passive: true });

  window.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    var k = e.key.toLowerCase();
    state.keys[k] = true;
    if (k === 'w' || k === 'a' || k === 's' || k === 'd' || k === 'arrowup' || k === 'arrowdown') fadeIntro();
    else if (k === '1') setEqMode(0);
    else if (k === '2') setEqMode(1);
    else if (k === '3') setEqMode(2);
    else if (k === ' ') { e.preventDefault(); setSolverMode(!state.certified); }
    else if (k === 'escape' && state.labOpen) setLabOpen(false);
  });
  window.addEventListener('keyup', function (e) { state.keys[e.key.toLowerCase()] = false; });

  if (ui.touchStick) {
    var moveStick = function (cxIn, cyIn) {
      var rect = ui.touchStick.getBoundingClientRect();
      var cx = rect.left + rect.width * 0.5;
      var cy = rect.top + rect.height * 0.5;
      var maxR = Math.max(14, rect.width * 0.35);
      var dx = cxIn - cx;
      var dy = cyIn - cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      state.joyStrafe = dx / maxR;
      state.joyFwd = -dy / maxR;
      if (ui.touchKnob) ui.touchKnob.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)';
    };
    var resetStick = function () {
      state.stickPointerId = null;
      state.joyFwd = 0; state.joyStrafe = 0;
      if (ui.touchKnob) ui.touchKnob.style.transform = 'translate(0px, 0px)';
    };
    ui.touchStick.addEventListener('pointerdown', function (e) {
      e.stopPropagation(); fadeIntro(); state.stickPointerId = e.pointerId;
      try { ui.touchStick.setPointerCapture(e.pointerId); } catch (err) {}
      moveStick(e.clientX, e.clientY);
    });
    ui.touchStick.addEventListener('pointermove', function (e) {
      if (state.stickPointerId === e.pointerId) { e.stopPropagation(); moveStick(e.clientX, e.clientY); }
    });
    ui.touchStick.addEventListener('pointerup', function (e) { if (state.stickPointerId === e.pointerId) resetStick(); });
    ui.touchStick.addEventListener('pointercancel', resetStick);
  }
  function bindAlt(btn, dir) {
    if (!btn) return;
    btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); fadeIntro(); state.joyVert = dir; });
    var off = function () { state.joyVert = 0; };
    btn.addEventListener('pointerup', off); btn.addEventListener('pointerleave', off); btn.addEventListener('pointercancel', off);
  }
  bindAlt(ui.btnUp, 1); bindAlt(ui.btnDown, -1);

  /* ---------- Hardware 3D WebGL Interstellar Tesseract Renderer ---------- */
  var gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' })
    || canvas.getContext('experimental-webgl');

  if (!gl) return;

  function buildShader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function buildProgram(vsSrc, fsSrc) {
    var vs = buildShader(gl.VERTEX_SHADER, vsSrc);
    var fs = buildShader(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return p;
  }

  /* 1. Backlit Silhouetted Bookshelf Bay Shader (Iconic Interstellar Luminous Slits + Book Rows) */
  var SHELF_VS = [
    'attribute vec3 aPos;',
    'attribute vec2 aUv;',
    'attribute float aSeed;',
    'uniform mat4 uProj;',
    'uniform mat4 uView;',
    'uniform vec3 uGridOrigin;',
    'uniform float uTime;',
    'uniform float uDrift;',
    'uniform int uEqMode;',
    'varying vec2 vUv;',
    'varying float vSeed;',
    'varying float vDist;',
    'varying float vStress;',
    'void main() {',
    '  vec3 wp = aPos + uGridOrigin;',
    '  float wave = abs(sin(wp.z * 0.42 - uTime * 1.15) * cos(wp.x * 0.37 + uTime * 0.45));',
    '  float st = smoothstep(0.32, 0.88, wave) * uDrift;',
    '  if (uDrift > 0.02) {',
    '    if (uEqMode == 0) wp.x += sin(wp.z * 1.3 + uTime * 2.1) * 0.11 * st;',
    '    else if (uEqMode == 1) wp.xy += vec2(sin(wp.y * 1.7 + uTime * 2.4), cos(wp.x * 1.7 - uTime * 2.1)) * 0.09 * st;',
    '    else wp.x += floor(sin(wp.z * 0.9 + uTime * 2.6) * 2.0) * 0.055 * st;',
    '  }',
    '  vec4 vp = uView * vec4(wp, 1.0);',
    '  vDist = length(vp.xyz);',
    '  vUv = aUv;',
    '  vSeed = aSeed;',
    '  vStress = st;',
    '  gl_Position = uProj * vp;',
    '}'
  ].join('\n');

  var SHELF_FS = [
    'precision highp float;',
    'varying vec2 vUv;',
    'varying float vSeed;',
    'varying float vDist;',
    'varying float vStress;',
    'uniform float uDrift;',
    'float hash(float n) { return fract(sin(n) * 43758.5453); }',
    'void main() {',
    // Smooth backlit champagne-bone panel gradient
    '  float edgeX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);',
    '  float edgeY = smoothstep(0.0, 0.10, vUv.y) * smoothstep(1.0, 0.90, vUv.y);',
    '  float panelGlow = edgeX * edgeY;',
    // Sharp horizontal bookshelf divider slats (5 tiers per tall bay)
    '  float tierF = fract(vUv.y * 5.0);',
    '  float tierIdx = floor(vUv.y * 5.0);',
    '  float shelfBar = smoothstep(0.05, 0.09, tierF) * smoothstep(0.95, 0.91, tierF);',
    // Procedural vertical book-spine clusters silhouetted against glowing light slits
    '  float bookSlot = floor(vUv.x * 26.0);',
    '  float rnd = hash(bookSlot * 13.7 + tierIdx * 71.3 + vSeed * 19.1);',
    '  float rndH = 0.56 + 0.36 * hash(bookSlot * 29.3 + tierIdx * 37.9 + vSeed);',
    '  float isBook = step(0.32, rnd) * step(tierF, rndH);',
    '  float lightGap = mix(1.0, 0.10, isBook) * shelfBar;',
    // Warm bone/champagne backlight vs crimson fracture along stressed error shelves
    '  vec3 boneBack = vec3(0.953, 0.942, 0.910);',
    '  vec3 warmMist = vec3(0.76, 0.77, 0.82);',
    '  vec3 crimson = vec3(0.851, 0.231, 0.169);',
    '  vec3 col = mix(warmMist, boneBack, panelGlow * 0.85) * (0.16 + 0.72 * lightGap) * panelGlow;',
    '  col = mix(col, crimson * (0.45 + 0.75 * lightGap), clamp(vStress * 0.82, 0.0, 0.88));',
    '  float fog = exp(-0.045 * vDist - 0.0022 * vDist * vDist);',
    '  float alpha = (0.08 + 0.34 * panelGlow * (0.25 + 0.75 * lightGap)) * fog;',
    '  if (alpha < 0.004) discard;',
    '  gl_FragColor = vec4(col * fog, alpha);',
    '}'
  ].join('\n');

  /* 2. Crisp 3D Orthogonal Beams + Luminous Lattice Trim Shader */
  var LINE_VS = [
    'attribute vec3 aPos;',
    'attribute float aKind;', // 0 = structural frame, 1 = gravity string, 2 = hypercube 4D
    'uniform mat4 uProj;',
    'uniform mat4 uView;',
    'uniform vec3 uGridOrigin;',
    'uniform float uTime;',
    'uniform float uDrift;',
    'uniform int uEqMode;',
    'uniform vec2 uMouse;',
    'varying float vDist;',
    'varying float vStress;',
    'varying float vKind;',
    'void main() {',
    '  vec3 wp = (aKind > 1.5) ? aPos : (aPos + uGridOrigin);',
    '  float wave = abs(sin(wp.z * 0.45 - uTime * 1.25) * cos(wp.x * 0.40 + uTime * 0.55));',
    '  float st = smoothstep(0.28, 0.86, wave) * uDrift;',
    // Cooper gravity-string gentle ripple on pointer + equation drift warp on Standard Solver
    '  if (aKind > 0.5 && aKind < 1.5) {',
    '    float pluck = sin(wp.y * 2.4 + uTime * 2.2 + wp.x * 0.8) * (0.015 + 0.03 * length(uMouse));',
    '    wp.x += pluck;',
    '    wp.z += cos(wp.y * 1.9 - uTime * 1.6) * 0.012;',
    '  }',
    '  if (uDrift > 0.02 && aKind < 1.5) {',
    '    if (uEqMode == 0) wp.x += sin(wp.z * 1.4 + wp.y * 0.8 + uTime * 2.5) * 0.14 * st;',
    '    else if (uEqMode == 1) wp.xy += vec2(sin(wp.y * 1.9 + uTime * 2.7), cos(wp.x * 1.9 - uTime * 2.2)) * 0.12 * st;',
    '    else wp.x += floor(sin(wp.z * 1.1 + uTime * 3.1) * 2.0) * 0.08 * st;',
    '  }',
    '  vec4 vp = uView * vec4(wp, 1.0);',
    '  vDist = length(vp.xyz);',
    '  vStress = st;',
    '  vKind = aKind;',
    '  gl_Position = uProj * vp;',
    '}'
  ].join('\n');

  var LINE_FS = [
    'precision highp float;',
    'varying float vDist;',
    'varying float vStress;',
    'varying float vKind;',
    'void main() {',
    '  vec3 bone = vec3(0.953, 0.946, 0.922);',
    '  vec3 fil = vec3(0.84, 0.85, 0.89);',
    '  vec3 crimson = vec3(0.851, 0.231, 0.169);',
    '  vec3 baseCol = (vKind > 1.5) ? bone : ((vKind > 0.5) ? fil : bone * 0.72);',
    '  vec3 col = mix(baseCol, crimson * 1.15, clamp(vStress * 0.92, 0.0, 0.95));',
    '  float fog = exp(-0.042 * vDist - 0.0020 * vDist * vDist);',
    '  float baseAlpha = (vKind > 1.5) ? 0.85 : ((vKind > 0.5) ? 0.34 : 0.48);',
    '  float a = baseAlpha * fog;',
    '  if (a < 0.008) discard;',
    '  gl_FragColor = vec4(col, a);',
    '}'
  ].join('\n');

  /* 3. Volumetric Dust Motes in Light Shafts */
  var DUST_VS = [
    'attribute vec3 aPos;',
    'uniform mat4 uProj;',
    'uniform mat4 uView;',
    'uniform vec3 uGridOrigin;',
    'uniform float uTime;',
    'uniform float uDrift;',
    'varying float vDist;',
    'varying float vStress;',
    'void main() {',
    '  vec3 wp = aPos + uGridOrigin;',
    '  wp.y += sin(uTime * 0.45 + wp.x * 1.3 + wp.z * 0.9) * 0.25;',
    '  vec4 vp = uView * vec4(wp, 1.0);',
    '  vDist = max(0.5, length(vp.xyz));',
    '  vStress = smoothstep(0.45, 0.92, abs(sin(wp.z * 0.5 - uTime * 1.2))) * uDrift;',
    '  gl_Position = uProj * vp;',
    '  gl_PointSize = clamp(24.0 / vDist, 1.2, 4.2);',
    '}'
  ].join('\n');

  var DUST_FS = [
    'precision highp float;',
    'varying float vDist;',
    'varying float vStress;',
    'void main() {',
    '  vec2 d = gl_PointCoord - 0.5;',
    '  float r = dot(d, d);',
    '  if (r > 0.25) discard;',
    '  float soft = smoothstep(0.25, 0.0, r);',
    '  vec3 col = mix(vec3(0.953, 0.946, 0.922), vec3(0.851, 0.231, 0.169), vStress);',
    '  float fog = exp(-0.045 * vDist - 0.002 * vDist * vDist);',
    '  gl_FragColor = vec4(col, soft * 0.48 * fog);',
    '}'
  ].join('\n');

  var progShelf = buildProgram(SHELF_VS, SHELF_FS);
  var progLine = buildProgram(LINE_VS, LINE_FS);
  var progDust = buildProgram(DUST_VS, DUST_FS);
  if (!progShelf || !progLine || !progDust) return;

  /* ---------- Build Endless Tileable Cathedral Bookshelf & String Geometry ---------- */
  var CELL = 6.0;
  var GRID_RANGE = 2; // 5x5x5 cells of 6.0m => [-15m, +15m] wrapped seamlessly around camera

  var shelfPos = [], shelfUv = [], shelfSeed = [], shelfIdx = [];
  var vCount = 0;

  function addQuad(p0, p1, p2, p3, seed) {
    shelfPos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
    shelfUv.push(0, 0, 1, 0, 1, 1, 0, 1);
    shelfSeed.push(seed, seed, seed, seed);
    shelfIdx.push(vCount, vCount + 1, vCount + 2, vCount, vCount + 2, vCount + 3);
    vCount += 4;
  }

  var linePos = [], lineKind = [];
  function addLine(a, b, kind) {
    linePos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    lineKind.push(kind, kind);
  }

  var bayW = 2.15;
  var halfBay = 1.92;
  for (var ix = -GRID_RANGE; ix <= GRID_RANGE; ix++) {
    for (var iy = -GRID_RANGE; iy <= GRID_RANGE; iy++) {
      for (var iz = -GRID_RANGE; iz <= GRID_RANGE; iz++) {
        var cx = ix * CELL;
        var cy = iy * CELL;
        var cz = iz * CELL;
        var seed = (ix * 7 + iy * 13 + iz * 29) * 0.13;

        // 1. Structural Orthogonal Beams framing each 6m chamber
        var hw = 2.96;
        // Bottom/Top & Left/Right primary corridor frame rails
        addLine([cx - hw, cy - hw, cz - hw], [cx + hw, cy - hw, cz - hw], 0);
        addLine([cx - hw, cy + hw, cz - hw], [cx + hw, cy + hw, cz - hw], 0);
        addLine([cx - hw, cy - hw, cz - hw], [cx - hw, cy + hw, cz - hw], 0);
        addLine([cx + hw, cy - hw, cz - hw], [cx + hw, cy + hw, cz - hw], 0);
        addLine([cx - hw, cy - hw, cz - hw], [cx - hw, cy - hw, cz + hw], 0);
        addLine([cx + hw, cy - hw, cz - hw], [cx + hw, cy - hw, cz + hw], 0);
        addLine([cx - hw, cy + hw, cz - hw], [cx - hw, cy + hw, cz + hw], 0);
        addLine([cx + hw, cy + hw, cz - hw], [cx + hw, cy + hw, cz + hw], 0);

        // 2. Iconic Backlit Bookshelf Panels flanking corridors (left/right & top/bottom bays)
        var s = halfBay;
        // Left & Right side bookshelf walls along corridor
        addQuad([cx - bayW, cy - s, cz - s], [cx - bayW, cy - s, cz + s], [cx - bayW, cy + s, cz + s], [cx - bayW, cy + s, cz - s], seed + 1.1);
        addQuad([cx + bayW, cy - s, cz - s], [cx + bayW, cy - s, cz + s], [cx + bayW, cy + s, cz + s], [cx + bayW, cy + s, cz - s], seed + 2.3);
        // Floor & Ceiling backlit timeline apertures looking upward & downward across chambers
        addQuad([cx - s, cy - bayW, cz - s], [cx + s, cy - bayW, cz - s], [cx + s, cy - bayW, cz + s], [cx - s, cy - bayW, cz + s], seed + 3.7);
        addQuad([cx - s, cy + bayW, cz - s], [cx + s, cy + bayW, cz - s], [cx + s, cy + bayW, cz + s], [cx - s, cy + bayW, cz + s], seed + 4.9);

        // 3. Parallel Vertical & Horizontal "Gravity Strings" spanning the inner bays
        // Keep central 1.1m core unobstructed for clear vistas while denser string curtains frame left/right bays!
        for (var k = 0; k < 5; k++) {
          var oz = cz - s + (k + 0.5) * ((2 * s) / 5);
          // Vertical gravity filaments flanking left and right of corridor
          addLine([cx - 1.55 - (k % 2) * 0.22, cy - hw, oz], [cx - 1.55 - (k % 2) * 0.22, cy + hw, oz], 1);
          addLine([cx + 1.55 + (k % 2) * 0.22, cy - hw, oz], [cx + 1.55 + (k % 2) * 0.22, cy + hw, oz], 1);
          // Upper & lower horizontal spanning threads
          addLine([cx - hw, cy + 1.55, oz], [cx + hw, cy + 1.55, oz], 1);
          addLine([cx - hw, cy - 1.55, oz], [cx + hw, cy - 1.55, oz], 1);
        }
      }
    }
  }

  // Dust motes
  var dustPos = [];
  for (var d = 0; d < 850; d++) {
    var rx = ((Math.sin(d * 12.9898) * 43758.5453) % 1 + 1) % 1;
    var ry = ((Math.sin(d * 78.233) * 19341.123) % 1 + 1) % 1;
    var rz = ((Math.sin(d * 39.425) * 28411.771) % 1 + 1) % 1;
    dustPos.push((rx - 0.5) * 30.0, (ry - 0.5) * 30.0, (rz - 0.5) * 30.0);
  }

  /* Create GPU Buffers */
  var bShelfPos = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bShelfPos);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shelfPos), gl.STATIC_DRAW);

  var bShelfUv = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bShelfUv);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shelfUv), gl.STATIC_DRAW);

  var bShelfSeed = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bShelfSeed);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shelfSeed), gl.STATIC_DRAW);

  var bShelfIdx = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bShelfIdx);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(shelfIdx), gl.STATIC_DRAW);
  var shelfIdxCount = shelfIdx.length;

  var bLinePos = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bLinePos);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(linePos), gl.STATIC_DRAW);

  var bLineKind = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bLineKind);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineKind), gl.STATIC_DRAW);
  var staticLineVerts = linePos.length / 3;

  // Dynamic 4D Tesseract Wireframe (16 hypercube vertices -> 32 edges rotated in XW & ZW!)
  var tVerts4D = [];
  for (var i4 = 0; i4 < 16; i4++) {
    tVerts4D.push([
      (i4 & 1) ? 1 : -1,
      (i4 & 2) ? 1 : -1,
      (i4 & 4) ? 1 : -1,
      (i4 & 8) ? 1 : -1
    ]);
  }
  var tEdges = [];
  for (var a4 = 0; a4 < 16; a4++) {
    for (var bit = 0; bit < 4; bit++) {
      var b4 = a4 ^ (1 << bit);
      if (a4 < b4) tEdges.push([a4, b4]);
    }
  }
  var hyperPosArr = new Float32Array(tEdges.length * 6);
  var hyperKindArr = new Float32Array(tEdges.length * 2);
  hyperKindArr.fill(2.0);
  var bHyperPos = gl.createBuffer();
  var bHyperKind = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bHyperKind);
  gl.bufferData(gl.ARRAY_BUFFER, hyperKindArr, gl.STATIC_DRAW);

  var bDustPos = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bDustPos);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dustPos), gl.STATIC_DRAW);
  var dustCount = dustPos.length / 3;

  /* ---------- Minimal 4x4 Matrix Helpers ---------- */
  function mat4Perspective(fovRad, aspect, near, far) {
    var f = 1.0 / Math.tan(fovRad * 0.5);
    var nf = 1.0 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, (2 * far * near) * nf, 0
    ]);
  }

  function mat4ViewLook(eyeX, eyeY, eyeZ, yaw, pitch) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    // Right (R), Up (U = R x F), Backward (-F)
    var fx = sy * cp, fy = sp, fz = -cy * cp;
    var rx = cy, ry = 0, rz = sy;
    var ux = ry * fz - rz * fy;
    var uy = rz * fx - rx * fz;
    var uz = rx * fy - ry * fx;
    return new Float32Array([
      rx, ux, -fx, 0,
      ry, uy, -fy, 0,
      rz, uz, -fz, 0,
      -(rx * eyeX + ry * eyeY + rz * eyeZ),
      -(ux * eyeX + uy * eyeY + uz * eyeZ),
      (fx * eyeX + fy * eyeY + fz * eyeZ),
      1
    ]);
  }

  function applyResolution() {
    var dpr = Math.min(1.5, window.devicePixelRatio || 1);
    var eff = Math.max(0.65, Math.min(1.5, dpr * state.renderScale));
    var w = Math.max(1, Math.floor(window.innerWidth * eff));
    var h = Math.max(1, Math.floor(window.innerHeight * eff));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }
  window.addEventListener('resize', function () { applyResolution(); syncDockHeight(); });
  applyResolution();

  loadWasm();
  runActiveAudit();

  var lastTime = performance.now();
  var fpsFrames = 0;
  var fpsLast = lastTime;

  function tick(now) {
    var frameMs = now - lastTime;
    var dt = Math.min(0.05, Math.max(0.0001, frameMs * 0.001));
    lastTime = now;

    // Adaptive FPS scaler
    state.avgMs = state.avgMs * 0.9 + Math.min(80, Math.max(4, frameMs)) * 0.1;
    if (state.avgMs > 22 && state.renderScale > 0.72) {
      state.renderScale = Math.max(0.72, state.renderScale - 0.02);
      applyResolution();
    } else if (state.avgMs < 14 && state.renderScale < 1.0) {
      state.renderScale = Math.min(1.0, state.renderScale + 0.015);
      applyResolution();
    }

    var targetCert = state.certified ? 1.0 : 0.0;
    state.certBlend += (targetCert - state.certBlend) * Math.min(1.0, dt * 6.5);
    var driftAmp = (1.0 - state.certBlend) * state.stressAmp;

    // Camera Look & Corridor Glide
    state.yaw += state.velYaw;
    state.pitch = Math.max(-1.18, Math.min(1.18, state.pitch + state.velPitch));
    state.velYaw *= 0.86;
    state.velPitch *= 0.86;

    var lookYaw = state.yaw + state.mouseX * 0.16;
    var lookPitch = Math.max(-1.18, Math.min(1.18, state.pitch - state.mouseY * 0.12));

    var kf = (state.keys['w'] || state.keys['arrowup'] ? 1 : 0)
           - (state.keys['s'] || state.keys['arrowdown'] ? 1 : 0)
           + state.joyFwd;
    var ks = (state.keys['d'] || state.keys['arrowright'] ? 1 : 0)
           - (state.keys['a'] || state.keys['arrowleft'] ? 1 : 0)
           + state.joyStrafe;
    var kv = (state.keys['e'] ? 1 : 0) - (state.keys['q'] ? 1 : 0) + state.joyVert;

    var baseGlide = reduce ? 0.0 : 0.75;
    var spdFwd = baseGlide + state.velZ + kf * 3.0;
    state.velZ *= 0.88;

    var cy = Math.cos(lookYaw), sy = Math.sin(lookYaw);
    state.camX += (sy * spdFwd + cy * ks * 2.0) * dt;
    state.camY += (Math.sin(lookPitch) * spdFwd + kv * 1.8) * dt;
    state.camZ += (-cy * spdFwd + sy * ks * 2.0) * dt;

    // Soft gallery aisle keeping camera away from x = +/-2.15 bookshelf walls unless steered
    var gx = ((state.camX + 3.0) % CELL + CELL) % CELL - 3.0;
    if (Math.abs(gx) > 1.35) state.camX -= (gx > 0 ? 1 : -1) * (Math.abs(gx) - 1.35) * 0.25;

    var aspect = canvas.width / Math.max(1, canvas.height);
    var proj = mat4Perspective(1.12, aspect, 0.08, 42.0);
    var view = mat4ViewLook(state.camX, state.camY, state.camZ, lookYaw, lookPitch);
    var ox = Math.floor(state.camX / CELL) * CELL;
    var oy = Math.floor(state.camY / CELL) * CELL;
    var oz = Math.floor(state.camZ / CELL) * CELL;
    var tSec = now * 0.001;

    gl.clearColor(0.027, 0.027, 0.035, 1.0); // #070709 void
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);

    // Pass 1: Backlit Bookshelf Timeline Bays (Additive Translucent)
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.useProgram(progShelf);
    gl.uniformMatrix4fv(gl.getUniformLocation(progShelf, 'uProj'), false, proj);
    gl.uniformMatrix4fv(gl.getUniformLocation(progShelf, 'uView'), false, view);
    gl.uniform3f(gl.getUniformLocation(progShelf, 'uGridOrigin'), ox, oy, oz);
    gl.uniform1f(gl.getUniformLocation(progShelf, 'uTime'), tSec);
    gl.uniform1f(gl.getUniformLocation(progShelf, 'uDrift'), driftAmp);
    gl.uniform1i(gl.getUniformLocation(progShelf, 'uEqMode'), state.eqMode);

    var aSPos = gl.getAttribLocation(progShelf, 'aPos');
    gl.bindBuffer(gl.ARRAY_BUFFER, bShelfPos);
    gl.enableVertexAttribArray(aSPos);
    gl.vertexAttribPointer(aSPos, 3, gl.FLOAT, false, 0, 0);

    var aSUv = gl.getAttribLocation(progShelf, 'aUv');
    gl.bindBuffer(gl.ARRAY_BUFFER, bShelfUv);
    gl.enableVertexAttribArray(aSUv);
    gl.vertexAttribPointer(aSUv, 2, gl.FLOAT, false, 0, 0);

    var aSSeed = gl.getAttribLocation(progShelf, 'aSeed');
    gl.bindBuffer(gl.ARRAY_BUFFER, bShelfSeed);
    gl.enableVertexAttribArray(aSSeed);
    gl.vertexAttribPointer(aSSeed, 1, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bShelfIdx);
    gl.drawElements(gl.TRIANGLES, shelfIdxCount, gl.UNSIGNED_SHORT, 0);

    // Pass 2: Crisp 3D Orthogonal Beams & Parallel Gravity Strings
    gl.useProgram(progLine);
    gl.uniformMatrix4fv(gl.getUniformLocation(progLine, 'uProj'), false, proj);
    gl.uniformMatrix4fv(gl.getUniformLocation(progLine, 'uView'), false, view);
    gl.uniform3f(gl.getUniformLocation(progLine, 'uGridOrigin'), ox, oy, oz);
    gl.uniform1f(gl.getUniformLocation(progLine, 'uTime'), tSec);
    gl.uniform1f(gl.getUniformLocation(progLine, 'uDrift'), driftAmp);
    gl.uniform1i(gl.getUniformLocation(progLine, 'uEqMode'), state.eqMode);
    gl.uniform2f(gl.getUniformLocation(progLine, 'uMouse'), state.mouseX, state.mouseY);

    var aLPos = gl.getAttribLocation(progLine, 'aPos');
    var aLKind = gl.getAttribLocation(progLine, 'aKind');
    gl.bindBuffer(gl.ARRAY_BUFFER, bLinePos);
    gl.enableVertexAttribArray(aLPos);
    gl.vertexAttribPointer(aLPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bLineKind);
    gl.enableVertexAttribArray(aLKind);
    gl.vertexAttribPointer(aLKind, 1, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.LINES, 0, staticLineVerts);

    // Pass 3: Central 4D Hypercube Anchor Floating Ahead Down the Corridor
    var axw = tSec * 0.32;
    var azw = tSec * 0.21;
    var cxw = Math.cos(axw), sxw = Math.sin(axw);
    var czw = Math.cos(azw), szw = Math.sin(azw);
    var anchorX = state.camX + sy * cp_val(lookPitch) * 5.2;
    var anchorY = state.camY + Math.sin(lookPitch) * 5.2;
    var anchorZ = state.camZ - cy * cp_val(lookPitch) * 5.2;
    function cp_val(p) { return Math.cos(p); }

    var proj3 = [];
    for (var v4 = 0; v4 < 16; v4++) {
      var x = tVerts4D[v4][0], y = tVerts4D[v4][1], z = tVerts4D[v4][2], w4 = tVerts4D[v4][3];
      var x1 = x * cxw - w4 * sxw;
      var w1 = x * sxw + w4 * cxw;
      var z2 = z * czw - w1 * szw;
      var w2 = z * szw + w1 * czw;
      var pScale = 1.45 / (2.6 - w2);
      proj3.push([
        anchorX + x1 * pScale * 0.55,
        anchorY + y * pScale * 0.55,
        anchorZ + z2 * pScale * 0.55
      ]);
    }
    var ptr = 0;
    for (var e4 = 0; e4 < tEdges.length; e4++) {
      var pA = proj3[tEdges[e4][0]];
      var pB = proj3[tEdges[e4][1]];
      hyperPosArr[ptr++] = pA[0]; hyperPosArr[ptr++] = pA[1]; hyperPosArr[ptr++] = pA[2];
      hyperPosArr[ptr++] = pB[0]; hyperPosArr[ptr++] = pB[1]; hyperPosArr[ptr++] = pB[2];
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, bHyperPos);
    gl.bufferData(gl.ARRAY_BUFFER, hyperPosArr, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(aLPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bHyperKind);
    gl.vertexAttribPointer(aLKind, 1, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.LINES, 0, tEdges.length * 2);

    // Pass 4: Volumetric Dust Motes in Light Slits
    gl.useProgram(progDust);
    gl.uniformMatrix4fv(gl.getUniformLocation(progDust, 'uProj'), false, proj);
    gl.uniformMatrix4fv(gl.getUniformLocation(progDust, 'uView'), false, view);
    gl.uniform3f(gl.getUniformLocation(progDust, 'uGridOrigin'), ox, oy, oz);
    gl.uniform1f(gl.getUniformLocation(progDust, 'uTime'), tSec);
    gl.uniform1f(gl.getUniformLocation(progDust, 'uDrift'), driftAmp);

    var aDPos = gl.getAttribLocation(progDust, 'aPos');
    gl.bindBuffer(gl.ARRAY_BUFFER, bDustPos);
    gl.enableVertexAttribArray(aDPos);
    gl.vertexAttribPointer(aDPos, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, dustCount);

    fpsFrames++;
    if (now - fpsLast >= 450) {
      var fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
      if (ui.fps) ui.fps.textContent = fps + ' FPS';
      fpsFrames = 0;
      fpsLast = now;
    }

    if (!reduce) requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
