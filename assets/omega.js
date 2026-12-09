/* OMEGA unified site script: stealth gravity + emblem parallax, header, reveal,
   live cavity simulator (Garraway 1997), error-entry pipeline, request modal,
   and subpage modules (audience switcher, research filters, pathway stepper, Research Interface). */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.remove('no-js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var CONTACT = 'pulkitsrivastavae@gmail.com';

  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function tabs(list, onSel) {
    var bs = $all('[role=tab]', list);
    function sel(i, focus) {
      bs.forEach(function (b, k) {
        b.setAttribute('aria-selected', String(k === i));
        b.tabIndex = k === i ? 0 : -1;
      });
      onSel(i);
      if (focus) bs[i].focus();
    }
    bs.forEach(function (b, i) {
      b.addEventListener('click', function () { sel(i); });
      b.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
          : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (n) {
          e.preventDefault();
          sel((i + n + bs.length) % bs.length, true);
        }
      });
    });
    return sel;
  }

  /* ---------- sticky top bar (appears after scrolling past 100svh hero) ---------- */
  var siteBar = $('#site-bar');
  var barMenu = $('.bar-menu', siteBar);
  var barLinks = $('#bar-links', siteBar);
  var heroEl = $('.stealth-stage');

  if (barMenu && barLinks) {
    barMenu.addEventListener('click', function () {
      var o = barLinks.classList.toggle('open');
      barMenu.setAttribute('aria-expanded', String(o));
    });
    $all('a', barLinks).forEach(function (a) {
      a.addEventListener('click', function () {
        barLinks.classList.remove('open');
        barMenu.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && barLinks.classList.contains('open')) {
        barLinks.classList.remove('open');
        barMenu.setAttribute('aria-expanded', 'false');
        barMenu.focus();
      }
    });
  }

  function setBarVisible(show) {
    if (!siteBar) return;
    siteBar.classList.toggle('visible', show);
    siteBar.setAttribute('aria-hidden', String(!show));
    if (!show && barLinks && barMenu) {
      barLinks.classList.remove('open');
      barMenu.setAttribute('aria-expanded', 'false');
    }
  }

  /* ---------- header, menu, scroll progress (legacy/archive pages) ---------- */
  var hdr = $('header.site');
  var btn = $('.menu');
  var nav = $('#navlinks');
  var bar = $('.progress');
  var ticking = false;

  if (btn && nav) {
    btn.addEventListener('click', function () {
      var o = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(o));
    });
    $all('a', nav).forEach(function (a) {
      a.addEventListener('click', function () {
        nav.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        btn.focus();
      }
    });
  }

  function onScroll() {
    ticking = false;
    var h = root.scrollHeight - innerHeight;
    if (bar) bar.style.width = (h > 0 ? scrollY / h * 100 : 0) + '%';
    if (hdr) hdr.classList.toggle('scrolled', scrollY > 8);
  }
  if (hdr || bar) {
    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(onScroll);
      }
    }, { passive: true });
    onScroll();
  }

  /* ---------- reveal ---------- */
  var rv = $all('.reveal');
  if (rv.length) {
    if (!reduce && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
      rv.forEach(function (el) { io.observe(el); });
    } else {
      rv.forEach(function (el) { el.classList.add('in'); });
    }
  }

  /* ---------- stealth hero gravity grid (paused offscreen) + emblem parallax ---------- */
  var stealthStage = $('.stealth-stage');
  var stealthCanvas = stealthStage ? $('canvas.gravity', stealthStage) : null;
  var emblemWrap = $('[data-emblem-parallax]');
  var heroInView = true;
  var stealthRaf = null;
  var resumeStealthLoop = null;
  var pauseStealthLoop = null;

  if (stealthCanvas && !reduce) {
    var sg = stealthCanvas.getContext('2d');
    var sW = 0, sH = 0, sdpr = 1;
    var smx = 0, smy = 0, stx = 0, sty = 0, spx = 0, spy = 0;
    var son = 0, swant = 0.42, spointer = false, slastTouch = 0;
    var sSTEP = 46, sPULL = 30, sR = 230, sVIS = 300;

    function stealthSize() {
      sdpr = Math.min(2, window.devicePixelRatio || 1);
      sW = stealthCanvas.clientWidth || window.innerWidth;
      sH = stealthCanvas.clientHeight || window.innerHeight;
      stealthCanvas.width = Math.round(sW * sdpr);
      stealthCanvas.height = Math.round(sH * sdpr);
      if (!spointer) {
        stx = sW * 0.5;
        sty = sH * 0.42;
        if (!smx && !smy) { smx = stx; smy = sty; }
      }
    }

    function stealthWarp(x, y) {
      var dx = smx - x, dy = smy - y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1;
      var s = sPULL * son * Math.exp(-d2 / (sR * sR)) * Math.min(1, d / 50);
      return [x + dx / d * s, y + dy / d * s];
    }

    function stealthDraw() {
      sg.setTransform(sdpr, 0, 0, sdpr, 0, 0);
      sg.clearRect(0, 0, sW, sH);
      if (son < 0.005) return;
      var grad = sg.createRadialGradient(smx, smy, 0, smx, smy, sVIS);
      grad.addColorStop(0, 'rgba(243,242,238,' + (0.34 * son).toFixed(3) + ')');
      grad.addColorStop(0.55, 'rgba(243,242,238,' + (0.13 * son).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(243,242,238,0)');
      sg.strokeStyle = grad;
      sg.lineWidth = 1;
      sg.beginPath();
      var x0 = Math.floor((smx - sVIS) / sSTEP) * sSTEP, x1 = smx + sVIS;
      var y0 = Math.floor((smy - sVIS) / sSTEP) * sSTEP, y1 = smy + sVIS;
      var p, k;
      for (var x = x0; x <= x1; x += sSTEP) {
        for (k = y0; k <= y1; k += 10) { p = stealthWarp(x, k); k === y0 ? sg.moveTo(p[0], p[1]) : sg.lineTo(p[0], p[1]); }
      }
      for (var y = y0; y <= y1; y += sSTEP) {
        for (k = x0; k <= x1; k += 10) { p = stealthWarp(k, y); k === x0 ? sg.moveTo(p[0], p[1]) : sg.lineTo(p[0], p[1]); }
      }
      sg.stroke();
    }

    function stealthLoop(now) {
      if (!heroInView) {
        stealthRaf = null;
        return;
      }
      var t = (now || performance.now()) * 0.001;
      if (!finePointer && (!spointer || now - slastTouch > 2400)) {
        spointer = false;
        stx = sW * 0.5 + Math.cos(t * 0.55) * Math.min(54, sW * 0.14);
        sty = sH * 0.4 + Math.sin(t * 0.72) * Math.min(34, sH * 0.08);
        swant = 0.42;
      }
      son += (swant - son) * 0.08;
      smx += (stx - smx) * 0.16;
      smy += (sty - smy) * 0.16;
      stealthDraw();

      if (emblemWrap && finePointer) {
        var nx = sW > 0 ? Math.max(-1, Math.min(1, (smx - sW * 0.5) / (sW * 0.5))) : 0;
        var ny = sH > 0 ? Math.max(-1, Math.min(1, (smy - sH * 0.5) / (sH * 0.5))) : 0;
        var targetPx = spointer ? nx * 8 : 0;
        var targetPy = spointer ? ny * 8 : 0;
        spx += (targetPx - spx) * 0.12;
        spy += (targetPy - spy) * 0.12;
        emblemWrap.style.transform = 'translate3d(' + spx.toFixed(2) + 'px,' + spy.toFixed(2) + 'px,0)';
      }
      stealthRaf = requestAnimationFrame(stealthLoop);
    }

    resumeStealthLoop = function () {
      if (!stealthRaf) stealthRaf = requestAnimationFrame(stealthLoop);
    };
    pauseStealthLoop = function () {
      if (stealthRaf) {
        cancelAnimationFrame(stealthRaf);
        stealthRaf = null;
      }
    };

    window.addEventListener('pointermove', function (e) {
      if (!heroInView) return;
      var r = stealthStage.getBoundingClientRect();
      if (e.pointerType === 'touch') slastTouch = performance.now();
      spointer = true;
      stx = e.clientX - r.left;
      sty = e.clientY - r.top;
      swant = 0.95;
    }, { passive: true });
    window.addEventListener('pointerdown', function (e) {
      if (!heroInView) return;
      if (e.pointerType === 'touch') {
        var r = stealthStage.getBoundingClientRect();
        slastTouch = performance.now();
        spointer = true;
        stx = e.clientX - r.left;
        sty = e.clientY - r.top;
        swant = 0.9;
      }
    }, { passive: true });
    document.addEventListener('pointerleave', function () {
      spointer = false;
      stx = sW * 0.5;
      sty = sH * 0.42;
      swant = 0.42;
    });
    var srs;
    window.addEventListener('resize', function () { clearTimeout(srs); srs = setTimeout(stealthSize, 100); });
    stealthSize();
    resumeStealthLoop();
  }

  if (stealthStage && (siteBar || resumeStealthLoop)) {
    if ('IntersectionObserver' in window) {
      var heroIo = new IntersectionObserver(function (entries) {
        var entry = entries[0];
        if (!entry) return;
        heroInView = entry.isIntersecting && entry.intersectionRatio > 0.02;
        setBarVisible(!entry.isIntersecting || entry.intersectionRatio < 0.2);
        if (heroInView && resumeStealthLoop) resumeStealthLoop();
        else if (!heroInView && pauseStealthLoop) pauseStealthLoop();
      }, { threshold: [0.02, 0.2] });
      heroIo.observe(stealthStage);
    } else if (siteBar) {
      window.addEventListener('scroll', function () {
        setBarVisible(window.scrollY > window.innerHeight * 0.8);
      }, { passive: true });
    }
  }

  /* ---------- hero CTA: focus live simulator & trigger breakdown demo ---------- */
  var focusLabBtn = $('[data-focus-lab]');
  if (focusLabBtn) {
    focusLabBtn.addEventListener('click', function (e) {
      var target = $('#live-lab');
      var slider = $('#lab-g');
      var failPreset = target ? $('.presets button[data-g="0.6"]', target) : null;
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      target.classList.add('focused');
      setTimeout(function () { target.classList.remove('focused'); }, 1500);
      if (failPreset) failPreset.click();
      if (slider) {
        setTimeout(function () { slider.focus({ preventScroll: true }); }, reduce ? 0 : 350);
      }
    });
  }

  /* ---------- hero gravity grid (full pitch & subpages) ---------- */
  $all('.hero').forEach(function (hero) {
    var cv = $('.gravity', hero);
    if (!cv || reduce || !finePointer) return;
    var g = cv.getContext('2d');
    var W = 0, H = 0, dpr = 1, mx = 0, my = 0, tx = 0, ty = 0, on = 0, want = 0, raf = null, seen = false;
    var STEP = 46, PULL = 30, R = 230, VIS = 300;

    function size() {
      var r = hero.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }

    function warp(x, y) {
      var dx = mx - x, dy = my - y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1;
      var s = PULL * on * Math.exp(-d2 / (R * R)) * Math.min(1, d / 50);
      return [x + dx / d * s, y + dy / d * s];
    }

    function draw() {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      if (on < 0.005) return;
      var grad = g.createRadialGradient(mx, my, 0, mx, my, VIS);
      grad.addColorStop(0, 'rgba(243,242,238,' + (0.42 * on).toFixed(3) + ')');
      grad.addColorStop(0.55, 'rgba(243,242,238,' + (0.16 * on).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(243,242,238,0)');
      g.strokeStyle = grad; g.lineWidth = 1; g.beginPath();
      var x0 = Math.floor((mx - VIS) / STEP) * STEP, x1 = mx + VIS;
      var y0 = Math.floor((my - VIS) / STEP) * STEP, y1 = my + VIS, p, k;
      for (var x = x0; x <= x1; x += STEP) { for (k = y0; k <= y1; k += 10) { p = warp(x, k); k === y0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); } }
      for (var y = y0; y <= y1; y += STEP) { for (k = x0; k <= x1; k += 10) { p = warp(k, y); k === x0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); } }
      g.stroke();
    }

    function loop() {
      on += (want - on) * 0.1;
      mx += (tx - mx) * 0.22;
      my += (ty - my) * 0.22;
      draw();
      raf = (want || on > 0.005) ? requestAnimationFrame(loop) : null;
      if (!raf) { on = 0; draw(); }
    }

    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      var r = hero.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top;
      if (!seen) { mx = tx; my = ty; seen = true; }
      want = 1;
      if (!raf) raf = requestAnimationFrame(loop);
    });
    hero.addEventListener('pointerleave', function () {
      want = 0;
      if (!raf) raf = requestAnimationFrame(loop);
    });
    var rs;
    window.addEventListener('resize', function () { clearTimeout(rs); rs = setTimeout(function () { size(); draw(); }, 120); });
    size();
  });

  /* ---------- physics lab: atom in a lossy cavity, exact vs Markovian ---------- */
  var lab = $('[data-lab]');
  if (lab) {
    var cv = $('canvas', lab), gIn = $('#lab-g', lab), tIn = $('#lab-tau', lab);
    var gOut = $('#lab-g-out', lab), tOut = $('#lab-tau-out', lab);
    var vbox = $('.verdict', lab), vtxt = $('.verdict span', lab);
    var T = 24, N = 2400, anim = null;

    function solve(g, tau) {
      var k2 = 1 / tau, dt = T / N, er = 1, ei = 0, cr = 0, ci = 0;
      var pe = [1], pm = [1], G = 2 * g * g * tau, dev = 0;
      function f(er, ei, cr, ci) { return [g * ci, -g * cr, g * ei - k2 * cr, -g * er - k2 * ci]; }
      for (var n = 1; n <= N; n++) {
        var a = f(er, ei, cr, ci);
        var b = f(er + dt / 2 * a[0], ei + dt / 2 * a[1], cr + dt / 2 * a[2], ci + dt / 2 * a[3]);
        var c = f(er + dt / 2 * b[0], ei + dt / 2 * b[1], cr + dt / 2 * b[2], ci + dt / 2 * b[3]);
        var d = f(er + dt * c[0], ei + dt * c[1], cr + dt * c[2], ci + dt * c[3]);
        er += dt / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]);
        ei += dt / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);
        cr += dt / 6 * (a[2] + 2 * b[2] + 2 * c[2] + d[2]);
        ci += dt / 6 * (a[3] + 2 * b[3] + 2 * c[3] + d[3]);
        var p = er * er + ei * ei, q = Math.exp(-G * n * dt);
        pe.push(p); pm.push(q); dev = Math.max(dev, Math.abs(p - q));
      }
      return { pe: pe, pm: pm, dev: dev };
    }

    function drawLab(r, frac) {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      }
      var x = cv.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      var L = 44, R = 14, Tp = 16, B = 28, w = W - L - R, h = H - Tp - B;
      x.strokeStyle = 'rgba(255, 255, 255, 0.08)'; x.lineWidth = 1;
      x.font = '10.5px "JetBrains Mono", ui-monospace, monospace'; x.fillStyle = '#6E717B';
      for (var i = 0; i <= 4; i++) {
        var y = Tp + h - i / 4 * h;
        x.beginPath(); x.moveTo(L, y); x.lineTo(L + w, y); x.stroke();
        x.fillText((i / 4).toFixed(2), 8, y + 3.5);
      }
      for (var t = 0; t <= T; t += 6) { x.fillText(String(t), L + t / T * w - 4, H - 9); }
      x.fillText('time →', L + w - 44, Tp + h - 8);
      var upto = Math.max(2, Math.floor(N * frac));
      x.fillStyle = 'rgba(217, 59, 43, 0.14)'; x.beginPath();
      for (var n1 = 0; n1 <= upto; n1 += 4) {
        var x1 = L + n1 / N * w, y1 = Tp + h - r.pe[n1] * h;
        n1 ? x.lineTo(x1, y1) : x.moveTo(x1, y1);
      }
      for (var n2 = upto - (upto % 4); n2 >= 0; n2 -= 4) {
        x.lineTo(L + n2 / N * w, Tp + h - r.pm[n2] * h);
      }
      x.closePath(); x.fill();
      function line(arr, col, dash, lw) {
        x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash); x.beginPath();
        for (var n = 0; n <= upto; n += 4) {
          var px = L + n / N * w, py = Tp + h - arr[n] * h;
          n ? x.lineTo(px, py) : x.moveTo(px, py);
        }
        x.stroke(); x.setLineDash([]);
      }
      line(r.pm, '#D93B2B', [6, 5], 2);
      line(r.pe, '#F3F2EE', [], 2.25);
    }

    function updateLab() {
      var g = +gIn.value, tau = +tIn.value;
      gOut.value = g.toFixed(2); tOut.value = tau.toFixed(2);
      var r = solve(g, tau), m = g * tau;
      var cls = r.dev < 0.02 ? '' : r.dev < 0.1 ? 'warn' : 'fail';
      vbox.className = 'verdict ' + cls;
      vtxt.innerHTML = (cls === '' ? '<b>Model holds here.</b> ' : cls === 'warn' ? '<b>Silent drift detected.</b> ' : '<b>Approximation fails here.</b> ') +
        'Max error: <b>' + r.dev.toFixed(3) + '</b> (g&tau; = ' + m.toFixed(2) + '). ' +
        (cls === 'fail' ? 'Environment memory feeds energy back into the system.' : cls === 'warn' ? 'Memory effects begin to distort predictions.' : 'Environment forgets fast enough for memoryless decay.');
      if (anim) cancelAnimationFrame(anim);
      if (reduce) { drawLab(r, 1); return; }
      var t0 = performance.now();
      (function frame() {
        var fr = Math.min(1, (performance.now() - t0) / 650);
        drawLab(r, fr);
        if (fr < 1) anim = requestAnimationFrame(frame); else anim = null;
      })();
    }

    [gIn, tIn].forEach(function (el) {
      el.addEventListener('input', function () {
        $all('.presets button', lab).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
        updateLab();
      });
    });
    $all('.presets button', lab).forEach(function (b) {
      b.addEventListener('click', function () {
        gIn.value = b.dataset.g; tIn.value = b.dataset.tau;
        $all('.presets button', lab).forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        updateLab();
      });
    });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(updateLab, 150); });
    updateLab();
  }

  /* ---------- pipeline: where a computational result can go wrong ---------- */
  var PIPE = [
    { t: 'Physical system', enters: 'The real system and its environment, including everything we do not know about them.', risk: 'Leaving out a physical effect that matters at the scale of interest.', check: ['Which interactions are included and which are neglected, and why', 'Whether the neglected effects are actually small here'] },
    { t: 'Model', enters: 'A Hamiltonian, a coupling to the environment and a description of the environment itself.', risk: 'Assumptions such as weak coupling or short memory that do not hold in the regime studied.', check: ['The stated assumptions and their range of validity', 'Whether a more complete model changes the answer'] },
    { t: 'Representation', enters: 'A mathematical form chosen for the model, for example a particular decomposition of the environment.', risk: 'Different but equivalent-looking choices leading to different conclusions once approximated.', check: ['Whether an alternative representation gives the same result', 'What the observable data can and cannot distinguish'] },
    { t: 'Truncation & numerics', enters: 'Finite depth, finite basis, finite time step and floating-point arithmetic.', risk: 'A calculation that looks converged but is not, or that is numerically unstable.', check: ['Convergence tested in more than one way', 'Explicit error estimates rather than agreement alone'] },
    { t: 'Implementation', enters: 'Code, libraries and configuration.', risk: 'Bugs, silent defaults and unrecorded settings.', check: ['Independent reimplementation or reproduction', 'Recorded versions, parameters and environment'] },
    { t: 'Result', enters: 'A number, a curve, a conclusion.', risk: 'Claiming more than the steps above can support.', check: ['What the result establishes, what it does not, and what remains open', 'Whether someone else can rerun it'] }
  ];
  var pipe = $('[data-pipe]');
  if (pipe) {
    var steps = $('.pipe-steps', pipe), pp = $('.pipe-panel', pipe);
    steps.setAttribute('role', 'tablist'); steps.setAttribute('aria-label', 'Stages of a computational result');
    PIPE.forEach(function (s, i) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab');
      b.id = 'pipe-' + i; b.setAttribute('aria-controls', 'pipe-panel');
      b.innerHTML = '<small>STAGE 0' + (i + 1) + '</small>' + esc(s.t);
      steps.appendChild(b);
    });
    pp.id = 'pipe-panel'; pp.setAttribute('role', 'tabpanel');
    tabs(steps, function (i) {
      var s = PIPE[i]; pp.setAttribute('aria-labelledby', 'pipe-' + i);
      pp.innerHTML = '<div><h4>What enters here</h4><p>' + esc(s.enters) + '</p></div>' +
        '<div><h4>Where errors enter</h4><p>' + esc(s.risk) + '</p></div>' +
        '<div><h4>What to verify</h4><ul>' + s.check.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></div>';
    })(3);
  }

  /* ---------- request dialog & Google Sheets / Gmail / mailto wiring ---------- */
  var triggers = $all('[data-request-trigger], a[href^="mailto:' + CONTACT + '"]').filter(function (el) {
    return !el.closest('#request-dialog') && !el.closest('[data-ri]');
  });
  var dialog = $('#request-dialog');
  if (!dialog && triggers.length) {
    var dWrap = document.createElement('div');
    dWrap.innerHTML =
      '<dialog id="request-dialog" class="req-dialog" aria-labelledby="req-dialog-title">' +
      '<div class="req-card">' +
      '<div class="req-head"><div>' +
      '<p id="req-eyebrow" class="eyebrow"><span class="status-dot" aria-hidden="true"></span>DIRECT REQUEST · PULKITSRIVASTAVAE@GMAIL.COM</p>' +
      '<h2 id="req-dialog-title" class="req-title">Request Private Brief</h2></div>' +
      '<button type="button" id="req-close-btn" class="req-close" aria-label="Close request dialog">×</button></div>' +
      '<form id="req-form" class="req-form" novalidate>' +
      '<div class="req-field"><span id="req-type-label" class="req-label">Request Type</span>' +
      '<div class="req-types" role="radiogroup" aria-labelledby="req-type-label">' +
      '<button type="button" class="req-type-btn" data-req-choice="Executive Brief" role="radio" aria-checked="true">Executive Brief</button>' +
      '<button type="button" class="req-type-btn" data-req-choice="QuTiP Verification Kit" role="radio" aria-checked="false">QuTiP Verification Kit</button>' +
      '<button type="button" class="req-type-btn" data-req-choice="Audit or Collaboration" role="radio" aria-checked="false">Audit / Collaboration</button>' +
      '</div></div>' +
      '<div class="req-row">' +
      '<div class="req-field"><label for="req-name" class="req-label">Your Name *</label><input id="req-name" name="name" type="text" class="req-input" autocomplete="name" placeholder="Full name" required></div>' +
      '<div class="req-field"><label for="req-email" class="req-label">Work Email *</label><input id="req-email" name="email" type="email" class="req-input" autocomplete="email" placeholder="you@company.com" required></div>' +
      '</div>' +
      '<div class="req-row">' +
      '<div class="req-field"><label for="req-org" class="req-label">Organisation / Role</label><input id="req-org" name="organisation" type="text" class="req-input" autocomplete="organization" placeholder="Company, lab, or fund (optional)"></div>' +
      '<div class="req-field"><label for="req-subject" class="req-label">Subject *</label><input id="req-subject" name="subject" type="text" class="req-input" required></div>' +
      '</div>' +
      '<div class="req-field"><label for="req-message" class="req-label">Context / Message *</label><textarea id="req-message" name="message" rows="4" class="req-input req-textarea" required></textarea></div>' +
      '<p id="req-feedback" class="req-feedback" role="status" aria-live="polite"></p>' +
      '<div class="req-actions">' +
      '<button type="submit" id="req-primary-btn" class="btn primary">Open in Gmail <span class="arr" aria-hidden="true">↗</span></button>' +
      '<button type="button" id="req-gmail-btn" class="btn ghost" hidden>Open in Gmail <span class="arr" aria-hidden="true">↗</span></button>' +
      '<button type="button" id="req-mailto-btn" class="btn ghost">Open Mail App</button>' +
      '<button type="button" id="req-copy-btn" class="btn ghost">Copy Draft</button>' +
      '</div></form></div></dialog>';
    dialog = dWrap.firstChild;
    document.body.appendChild(dialog);
  }
  if (dialog && triggers.length) {
    var formEl = $('#req-form', dialog), closeBtn = $('#req-close-btn', dialog), titleEl = $('#req-dialog-title', dialog);
    var typeBtns = $all('[data-req-choice]', dialog), nameIn = $('#req-name', dialog), emailIn = $('#req-email', dialog);
    var orgIn = $('#req-org', dialog), subjIn = $('#req-subject', dialog), msgIn = $('#req-message', dialog);
    var feedbackEl = $('#req-feedback', dialog), primaryBtn = $('#req-primary-btn', dialog);
    var gmailBtn = $('#req-gmail-btn', dialog), mailtoBtn = $('#req-mailto-btn', dialog), copyBtn = $('#req-copy-btn', dialog);
    var WEBHOOK_URL = String(window.OMEGA_SHEETS_WEBHOOK_URL || '').trim();
    var activeType = 'Executive Brief', lastTrigger = null, submitting = false;

    if (WEBHOOK_URL && primaryBtn && gmailBtn) {
      primaryBtn.innerHTML = 'Send &amp; Log Request <span class="arr" aria-hidden="true">↗</span>';
      gmailBtn.hidden = false;
    }

    function setRequestType(nextType) {
      activeType = nextType || 'Executive Brief';
      typeBtns.forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-req-choice') === activeType)); });
    }
    typeBtns.forEach(function (b) { b.addEventListener('click', function () { setRequestType(b.getAttribute('data-req-choice')); }); });

    function clearInvalid() { [nameIn, emailIn, subjIn, msgIn].forEach(function (f) { if (f) f.removeAttribute('aria-invalid'); }); }

    function validate() {
      clearInvalid();
      var reqs = [nameIn, emailIn, subjIn, msgIn];
      for (var i = 0; i < reqs.length; i++) {
        var f = reqs[i]; if (!f) continue;
        var val = f.value.trim(), bad = !val || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val));
        if (bad) {
          f.setAttribute('aria-invalid', 'true');
          if (feedbackEl) {
            feedbackEl.dataset.state = 'error';
            feedbackEl.textContent = f === emailIn ? 'Please enter a valid reply email address.' : 'Please complete all required fields before sending.';
          }
          f.focus();
          return false;
        }
      }
      return true;
    }

    function buildBody() {
      var lines = ['Request Type: ' + activeType, 'Name: ' + (nameIn ? nameIn.value.trim() : ''), 'Email: ' + (emailIn ? emailIn.value.trim() : '')];
      if (orgIn && orgIn.value.trim()) lines.push('Organisation: ' + orgIn.value.trim());
      lines.push('', msgIn ? msgIn.value.trim() : '');
      return lines.join('\n');
    }

    function openGmail() {
      if (!validate()) return;
      var subj = subjIn ? subjIn.value.trim() : 'OMEGA Private Brief';
      var url = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(CONTACT) + '&su=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(buildBody());
      window.open(url, '_blank', 'noopener,noreferrer');
      if (feedbackEl) {
        feedbackEl.dataset.state = 'ok';
        feedbackEl.textContent = WEBHOOK_URL
          ? 'Opened Gmail compose draft addressed to ' + CONTACT + '.'
          : 'Opened Gmail compose draft. Add your Apps Script URL in assets/omega-config.js to also log directly to Google Sheets.';
      }
    }

    function openDialog(trigger) {
      lastTrigger = trigger;
      setRequestType(trigger.getAttribute('data-request-type') || 'Executive Brief');
      if (titleEl) titleEl.textContent = trigger.getAttribute('data-request-title') || 'Request Private Brief';
      if (subjIn) subjIn.value = trigger.getAttribute('data-request-subject') || 'OMEGA Private Brief';
      if (msgIn) msgIn.value = trigger.getAttribute('data-request-template') || 'Hi Pulkit, I would like to connect regarding OMEGA.';
      if (feedbackEl) { feedbackEl.dataset.state = ''; feedbackEl.textContent = ''; }
      clearInvalid();
      if (typeof dialog.showModal === 'function') { dialog.showModal(); if (nameIn) nameIn.focus(); }
    }

    function closeDialog() {
      if (dialog.open) dialog.close();
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    }

    triggers.forEach(function (t) {
      t.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault(); openDialog(t);
      });
    });
    if (closeBtn) closeBtn.addEventListener('click', closeDialog);
    dialog.addEventListener('click', function (e) { if (e.target === dialog) closeDialog(); });
    if (gmailBtn) gmailBtn.addEventListener('click', openGmail);
    if (mailtoBtn) {
      mailtoBtn.addEventListener('click', function () {
        if (!validate()) return;
        var subj = subjIn ? subjIn.value.trim() : 'OMEGA Private Brief';
        window.location.href = 'mailto:' + CONTACT + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(buildBody());
        if (feedbackEl) { feedbackEl.dataset.state = 'ok'; feedbackEl.textContent = 'Triggered default mail app for ' + CONTACT + '.'; }
      });
    }
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var subj = subjIn ? subjIn.value.trim() : 'OMEGA Private Brief';
        var clip = 'To: ' + CONTACT + '\nSubject: ' + subj + '\n\n' + buildBody();
        function done(ok) {
          if (feedbackEl) {
            feedbackEl.dataset.state = ok ? 'ok' : 'error';
            feedbackEl.textContent = ok ? 'Copied request draft to clipboard.' : 'Clipboard blocked; copy manually from fields above.';
          }
        }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(clip).then(function () { done(true); }, function () { done(false); });
        else done(false);
      });
    }
    if (formEl) {
      formEl.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!WEBHOOK_URL) { openGmail(); return; }
        if (submitting || !validate()) return;
        submitting = true;
        if (primaryBtn) { primaryBtn.disabled = true; primaryBtn.textContent = 'Sending...'; }
        if (feedbackEl) { feedbackEl.dataset.state = ''; feedbackEl.textContent = 'Logging request to Google Sheets...'; }
        var payload = {
          requestType: activeType,
          name: nameIn ? nameIn.value.trim() : '',
          email: emailIn ? emailIn.value.trim() : '',
          organisation: orgIn ? orgIn.value.trim() : '',
          subject: subjIn ? subjIn.value.trim() : '',
          message: msgIn ? msgIn.value.trim() : '',
          source: window.location.href
        };
        fetch(WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })
          .then(function (res) {
            return res.json().catch(function () { return { ok: res.ok }; }).then(function (data) {
              if (!res.ok || data.ok === false) throw new Error(data.error || ('HTTP ' + res.status));
              if (feedbackEl) { feedbackEl.dataset.state = 'ok'; feedbackEl.textContent = 'Request logged to OMEGA Google Sheet and notification sent.'; }
            });
          })
          .catch(function (err) {
            if (feedbackEl) { feedbackEl.dataset.state = 'error'; feedbackEl.textContent = 'Direct sheet log failed (' + err.message + '). Use Open in Gmail or Copy Draft below.'; }
          })
          .finally(function () {
            submitting = false;
            if (primaryBtn) { primaryBtn.disabled = false; primaryBtn.innerHTML = 'Send &amp; Log Request <span class="arr" aria-hidden="true">↗</span>'; }
          });
      });
    }
  }

  /* ---------- subpages: audience switcher ---------- */
  var AUD = [
    { k: 'Researchers', h: 'Independent investigation of quantum-science questions.', p: 'For research groups who want a focused, independent look at a computational question: reproduction of selected results, comparison of methods, or collaboration on open problems.', need: [['Independent computational investigation', 'In development'], ['Reproduction of selected findings', 'In development'], ['Method comparison', 'In use internally'], ['Research collaboration', 'Open for discussion']], a: [['collaborate.html?path=collaborate#interface', 'Discuss collaboration'], ['research.html', 'Explore research']] },
    { k: 'Companies', h: 'Focused computational research on a defined problem.', p: 'For quantum-technology and scientific-software teams with a scoped question about benchmarking, numerical reliability or reproducibility.', need: [['Numerical reliability investigation', 'In development'], ['Computational benchmarking', 'In development'], ['Reproducibility assessment', 'In development'], ['Technical research collaboration', 'Open for discussion']], a: [['collaborate.html?path=problem#interface', 'Discuss a research problem'], ['partners.html#companies', 'Technical capabilities']] },
    { k: 'Universities', h: 'Research capability built through real investigation.', p: 'For departments that want students to do research, not only study it: reproducibility projects, scientific computing and supervised investigations.', need: [['Student research projects', 'Being designed'], ['Reproducibility workshops', 'Being designed'], ['Scientific computing programmes', 'Being designed'], ['Research collaboration', 'Open for discussion']], a: [['partners.html#institutions', 'Institutional programmes'], ['collaborate.html?path=institution#interface', 'Discuss collaboration']] },
    { k: 'Learners', h: 'From learning science to investigating it.', p: 'For students and independent learners who want to reach the point of reading papers critically, reproducing results and running their own documented investigation.', need: [['Mathematical and physical foundations', 'Outlined'], ['Computational skills', 'Outlined'], ['Research-paper literacy', 'Outlined'], ['Reproduction and investigation', 'Outlined']], a: [['pathway.html', 'Explore the research pathway'], ['collaborate.html?path=learn#interface', 'Find a starting point']] },
    { k: 'Funders', h: 'Clearly scoped independent research.', p: 'For foundations and funders who support independent science: defined questions, pre-registered methods, transparent status and outputs that others can check.', need: [['Scoped research programmes', 'Documented'], ['Defined methodology', 'Documented'], ['Transparent status', 'Public on this site'], ['Funding received', 'None yet']], a: [['funding.html', 'Research funding'], ['collaborate.html?path=funder#interface', 'Discuss research funding']] }
  ];
  var aud = $('[data-aud]');
  if (aud) {
    var tl = $('.aud-tabs', aud), ap = $('.aud-panel', aud);
    tl.setAttribute('role', 'tablist'); tl.setAttribute('aria-label', 'Who is OMEGA for');
    AUD.forEach(function (a, i) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'aud-' + i; b.setAttribute('aria-controls', 'aud-panel'); b.textContent = a.k; tl.appendChild(b); });
    ap.id = 'aud-panel'; ap.setAttribute('role', 'tabpanel');
    tabs(tl, function (i) {
      var a = AUD[i]; ap.setAttribute('aria-labelledby', 'aud-' + i);
      ap.innerHTML = '<div><h3>' + esc(a.h) + '</h3><p>' + esc(a.p) + '</p><div class="actions">' + a.a.map(function (x, j) { return '<a class="btn ' + (j ? 'ghost' : 'primary') + '" href="' + x[0] + '">' + esc(x[1]) + ' <span class="arr">→</span></a>'; }).join('') + '</div></div>' +
        '<div><span class="k">What they need, and where OMEGA stands</span><ul>' + a.need.map(function (n) { return '<li><span>' + esc(n[0]) + '</span><span class="muted">' + esc(n[1]) + '</span></li>'; }).join('') + '</ul></div>';
    })(0);
  }

  /* ---------- subpages: research filters ---------- */
  var fl = $('[data-filters]');
  if (fl) {
    var rows = $all('.row');
    $all('button', fl).forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.dataset.f; $all('button', fl).forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        rows.forEach(function (r) { r.hidden = !(f === 'all' || r.dataset.status === f); });
        var live = $('#filter-count'); if (live) live.textContent = rows.filter(function (r) { return !r.hidden; }).length + ' programme(s) shown';
      });
    });
    var hash = location.hash.slice(1), target = hash && document.getElementById(hash);
    if (target && target.tagName === 'DETAILS') target.open = true;
  }

  /* ---------- subpages: pathway stepper ---------- */
  var STAGES = [
    { t: 'Scientific Foundations', s: 'Where everyone starts, whatever their background.', learn: ['Linear algebra, calculus, differential equations and probability', 'Classical mechanics and waves', 'The postulates of quantum mechanics and the density matrix'], show: ['Solve a two-level quantum system by hand', 'Explain a measurement in terms of operators and probabilities'] },
    { t: 'Computational Skills', s: 'Turning equations into reliable calculations.', learn: ['Python and numerical libraries', 'Integrating differential equations numerically', 'Sparse linear algebra, convergence and floating-point error', 'Version control and documented environments'], show: ['Simulate a driven two-level system and show the answer has converged', 'Package a calculation so someone else can rerun it'] },
    { t: 'Research Literacy', s: 'Reading research as a critic, not a spectator.', learn: ['How research papers are structured and argued', 'Reading equations critically and tracing assumptions', 'Finding, checking and citing sources'], show: ['Summarise a paper\'s claim, evidence and assumptions on one page', 'State what result would show the paper is wrong'] },
    { t: 'Reproduction', s: 'Where real understanding of a method begins.', learn: ['Reproducing a published computational result', 'Writing down a plan before running it', 'Recording every deviation and its cause'], show: ['Reproduce a published figure, or explain precisely why it cannot be reproduced', 'Write a reproduction report another person can check'] },
    { t: 'Independent Investigation', s: 'Your own question, tested honestly.', learn: ['Turning curiosity into a precise, testable question', 'Designing a test with a criterion that would refute the idea', 'Blind evaluation and honest treatment of uncertainty'], show: ['A frozen plan, a completed run and a report that includes negative results'] },
    { t: 'Contribution', s: 'Work that others can examine and build on.', learn: ['Writing for peer review', 'Releasing code, data and reproducibility material', 'Responding to critique and collaborating'], show: ['A manuscript, preprint or reproducibility package others can rerun'] }
  ];
  $all('[data-pathway]').forEach(function (rootEl) {
    var track = $('.track', rootEl), panel = $('.stagepanel', rootEl), fill = $('.fill', track);
    track.setAttribute('role', 'tablist'); track.setAttribute('aria-label', 'Pathway stages');
    STAGES.forEach(function (s, i) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'stage-tab-' + i; b.setAttribute('aria-controls', 'stage-panel'); b.innerHTML = '<span class="dot">' + (i + 1) + '</span><span class="t">' + esc(s.t) + '</span>'; track.appendChild(b); });
    panel.id = 'stage-panel'; panel.setAttribute('role', 'tabpanel');
    var bs = $all('button', track);
    function li(a) { return a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join(''); }
    var sel = tabs(track, function (i) {
      bs.forEach(function (b, k) { b.classList.toggle('done', k < i); });
      fill.style.width = 'calc(' + (i / 5) + ' * (100% - 44px) * 5 / 6)';
      var s = STAGES[i]; panel.setAttribute('aria-labelledby', 'stage-tab-' + i);
      panel.innerHTML = '<div><span class="chip none">Stage ' + (i + 1) + ' of 6</span><div class="big">' + esc(s.t) + '</div><p class="muted" style="margin:0">' + esc(s.s) + '</p></div>' +
        '<div><h4>What you learn</h4><ul>' + li(s.learn) + '</ul></div><div><h4>What you should be able to demonstrate</h4><ul>' + li(s.show) + '</ul></div>';
    });
    function fromHash() { var m = /stage-(\d)/.exec(location.hash); return m ? Math.min(5, Math.max(0, +m[1] - 1)) : null; }
    var h0 = fromHash(); sel(h0 === null ? 0 : h0);
    window.addEventListener('hashchange', function () { var h = fromHash(); if (h !== null) sel(h); });
  });

  /* ---------- subpages: OMEGA Research Interface ---------- */
  var RI = $('[data-ri]');
  if (!RI) return;
  var body = $('.ri-body', RI), dots = $all('.ri-top .dotrow i', RI);
  var PATHS = { problem: 'I have a research problem', collaborate: 'I want to collaborate', institution: 'I represent an institution', learn: 'I want to enter scientific research', understand: 'I want to understand OMEGA' };
  var RESEARCH = [['research.html#reliability', 'Reliability of finite hierarchies'], ['research.html#identifiability', 'Identifiability of environments'], ['research.html#representation', 'Representation dependence'], ['research.html#verification', 'Verification and reproducibility']];
  function step(n) { dots.forEach(function (d, k) { d.classList.toggle('on', k < n); }); }
  function navRow(extra) { return '<div class="ri-nav">' + (extra || '') + '<button type="button" class="btn ghost" data-act="restart">Start again</button></div>'; }
  function render(html, n) { body.innerHTML = html; step(n); var h = $('.ri-q', body); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  function start() {
    render('<p class="ri-q">What brings you to OMEGA?</p><p class="ri-sub">Choose the closest description and we will point you to the right information or the right person.</p><div class="ri-paths">' +
      Object.keys(PATHS).map(function (k) { return '<button type="button" data-path="' + k + '">' + esc(PATHS[k]) + '</button>'; }).join('') + '</div>', 1);
  }
  function field(id, lab, type, req, opts, full) {
    var r = req ? ' required' : '', input;
    if (type === 'textarea') input = '<textarea id="' + id + '" name="' + id + '"' + r + '></textarea>';
    else if (type === 'select') input = '<select id="' + id + '" name="' + id + '"' + r + '><option value="">Select…</option>' + opts.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select>';
    else input = '<input id="' + id + '" name="' + id + '" type="' + type + '"' + r + (type === 'email' ? ' autocomplete="email"' : id === 'f-name' ? ' autocomplete="name"' : '') + '>';
    return '<div' + (full ? ' class="full"' : '') + '><label for="' + id + '">' + esc(lab) + (req ? ' *' : ' (optional)') + '</label>' + input + '<div class="err" id="' + id + '-err" aria-live="polite"></div></div>';
  }
  function form(kind, fields) {
    return '<form novalidate data-kind="' + kind + '">' + field('f-name', 'Your name', 'text', true) + field('f-email', 'Email', 'email', true) + fields +
      '<p class="full small" style="margin:0">Nothing is sent from this website. Submitting prepares an email draft in your own email app, which you can edit before sending.</p>' +
      '<div class="full ri-nav" style="margin-top:0"><button type="submit" class="btn primary">Prepare enquiry <span class="arr">→</span></button><button type="button" class="btn ghost" data-act="restart">Start again</button></div></form>';
  }
  var CAPS = '<table class="caps"><thead><tr><th>Capability</th><th>Status</th></tr></thead><tbody>' +
    [['Numerical investigation of open-quantum-system dynamics', 'In use internally, unpublished'], ['Comparison of mathematical representations of the same problem', 'In use internally, unpublished'], ['Computational benchmarking for external problems', 'In development'], ['Reproducibility assessment of a computational result', 'In development'], ['Error-bound documentation (verification prototype)', 'Prototype in internal testing']]
      .map(function (c) { return '<tr><td>' + esc(c[0]) + '</td><td>' + esc(c[1]) + '</td></tr>'; }).join('') + '</tbody></table>';
  var VIEWS = {
    problem: function () {
      render('<p class="ri-q">Tell us about the problem.</p><p class="ri-note">OMEGA does not yet offer established commercial services. Enquiries start as exploratory scientific discussions.</p>' + CAPS +
        form('Research problem', field('f-org', 'Organisation', 'text', false) +
          field('f-type', 'Type of investigation', 'select', true, ['Computational modelling', 'Numerical benchmarking', 'Reliability or reproducibility analysis', 'Not sure yet']) +
          field('f-time', 'Timeline', 'select', false, ['Exploratory, no fixed date', 'Within 3 months', '3 to 12 months']) +
          field('f-problem', 'Describe the scientific or computational problem', 'textarea', true, null, true) +
          field('f-deliv', 'What would a useful outcome look like?', 'text', false, null, true)), 2);
    },
    collaborate: function () {
      render('<p class="ri-q">Research collaboration.</p><p class="ri-sub">Current research directions are below. Discussion, joint work, critical review and independent reproduction are welcome.</p><ul class="ri-list">' +
        RESEARCH.map(function (r) { return '<li><a href="' + r[0] + '">' + esc(r[1]) + '</a></li>'; }).join('') + '</ul>' +
        form('Research collaboration', field('f-aff', 'Affiliation', 'text', false) +
          field('f-kind', 'Kind of collaboration', 'select', true, ['Scientific discussion', 'Joint investigation', 'Independent reproduction', 'Critical review']) +
          field('f-msg', 'Your research area and what you have in mind', 'textarea', true, null, true)), 2);
    },
    institution: function () {
      render('<p class="ri-q">Working with an institution.</p><p class="ri-note">Institutional programmes are being designed. <a href="partners.html#institutions">See the programmes being designed</a>.</p>' +
        form('Institutional collaboration', field('f-inst', 'Institution', 'text', true) +
          '<fieldset class="full"><legend>Areas of interest</legend><div class="opts">' + ['Student research projects', 'Scientific computing programmes', 'Reproducibility workshops', 'Research collaboration'].map(function (o, i) {
            return '<label><input type="checkbox" name="f-areas" value="' + esc(o) + '"' + (i === 0 ? ' id="f-areas"' : '') + '> ' + esc(o) + '</label>'; }).join('') + '</div><div class="err" id="f-areas-err" aria-live="polite"></div></fieldset>' +
          field('f-msg', 'Requirements and context (department, students, timing)', 'textarea', false, null, true)), 2);
    },
    learn: function () {
      var Q = [['maths', 'Mathematics', ['School level', 'Undergraduate calculus and linear algebra', 'Comfortable with operators and differential equations']],
        ['physics', 'Physics', ['School level', 'An introductory quantum mechanics course', 'Density matrices or open quantum systems']],
        ['code', 'Programming', ['Little or none', 'I write small scripts', 'I have built numerical projects']],
        ['research', 'Research experience', ['None yet', 'I read research papers', 'I have reproduced or published work']]];
      render('<p class="ri-q">Where could you start?</p><p class="ri-sub">Four quick questions to suggest a starting point.</p><form novalidate data-kind="learn">' +
        Q.map(function (q) { return '<fieldset class="full"><legend>' + esc(q[1]) + '</legend><div class="opts">' + q[2].map(function (o, i) {
          return '<label><input type="radio" name="' + q[0] + '" value="' + i + '"' + (i === 0 ? ' id="q-' + q[0] + '"' : '') + '> ' + esc(o) + '</label>'; }).join('') + '</div><div class="err" id="q-' + q[0] + '-err" aria-live="polite"></div></fieldset>'; }).join('') +
        '<div class="full ri-nav" style="margin-top:0"><button type="submit" class="btn primary">Suggest a starting stage <span class="arr">→</span></button><button type="button" class="btn ghost" data-act="restart">Start again</button></div></form>', 2);
    },
    understand: function () {
      render('<p class="ri-q">What would you like to understand?</p><div class="ri-paths" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
        '<button type="button" data-path="funder">Research programmes, status and how to discuss funding</button>' +
        '<button type="button" data-path="overview">What OMEGA is, and what it is not</button></div>' + navRow(), 2);
    },
    overview: function () {
      render('<p class="ri-q">OMEGA in brief.</p><ul class="ri-list"><li>An independent deep-tech and quantum-science research initiative in India.</li><li>Its research asks what models and computations of quantum systems can actually establish.</li></ul>' +
        navRow('<a class="btn primary" href="about.html">About OMEGA <span class="arr">→</span></a>'), 3);
    },
    funder: function () {
      render('<p class="ri-q">For funders and foundations.</p><ul class="ri-list">' +
        '<li><b>Programmes.</b> ' + RESEARCH.map(function (r) { return '<a href="' + r[0] + '">' + esc(r[1]) + '</a>'; }).join(', ') + '</li>' +
        '<li><b>Status.</b> Under investigation, pending validation or prototype.</li></ul>' +
        form('Funding discussion', field('f-org', 'Organisation', 'text', false) + field('f-msg', 'What would you like to discuss?', 'textarea', true, null, true)), 3);
    }
  };
  function placement(a) { if (a.maths < 2 || a.physics < 1) return 1; if (a.code < 2) return 2; if (a.research === 0) return 3; if (a.research === 1) return 4; return 5; }
  function setErr(id, msg) { var e = document.getElementById(id + '-err'), f = document.getElementById(id); if (e) e.textContent = msg || ''; if (f) f.setAttribute('aria-invalid', msg ? 'true' : 'false'); return !msg; }
  function submitLearn(f) {
    var a = {}, ok = true, first = null;
    ['maths', 'physics', 'code', 'research'].forEach(function (k) {
      var c = f.querySelector('input[name=' + k + ']:checked');
      if (!c) { ok = setErr('q-' + k, 'Please choose one option.') && ok; first = first || document.getElementById('q-' + k); } else { setErr('q-' + k, ''); a[k] = +c.value; }
    });
    if (!ok) { first.focus(); return; }
    var s = placement(a);
    render('<p class="ri-q">Suggested starting point: Stage ' + s + ', ' + esc(STAGES[s - 1].t) + '.</p><p class="ri-sub">Rough self-placement from four answers.</p>' +
      navRow('<a class="btn primary" href="pathway.html#stage-' + s + '">See stage ' + s + ' <span class="arr">→</span></a>'), 3);
  }
  function submitEnquiry(f) {
    var ok = true, first = null, lines = [], kind = f.getAttribute('data-kind');
    $all('input[required],select[required],textarea[required]', f).forEach(function (el) {
      var v = el.value.trim(), msg = '';
      if (!v) msg = 'This field is required.';
      else if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = 'Please enter a valid email address.';
      else if (el.tagName === 'TEXTAREA' && v.length < 20) msg = 'Please write at least a sentence or two.';
      if (!setErr(el.id, msg)) { ok = false; first = first || el; }
    });
    var boxes = $all('input[name=f-areas]', f);
    if (boxes.length) { var any = boxes.some(function (b) { return b.checked; }); if (!setErr('f-areas', any ? '' : 'Choose at least one area.')) { ok = false; first = first || boxes[0]; } }
    if (!ok) { first.focus(); return; }
    $all('input,select,textarea', f).forEach(function (el) {
      if (el.type === 'checkbox') return; var lab = f.querySelector('label[for="' + el.id + '"]'), v = el.value.trim();
      if (v) lines.push((lab ? lab.textContent.replace(/ \*| \(optional\)/, '') : el.name) + ': ' + v);
    });
    if (boxes.length) lines.push('Areas of interest: ' + boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }).join(', '));
    var subject = '[OMEGA] ' + kind + ': ' + f.querySelector('#f-name').value.trim(), text = lines.join('\n');
    var mailtoHref = 'mailto:' + CONTACT + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text + '\n');
    var gmailHref = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(CONTACT) + '&su=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text + '\n');
    var riWebhook = String(window.OMEGA_SHEETS_WEBHOOK_URL || '').trim();
    var senderName = (f.querySelector('#f-name') && f.querySelector('#f-name').value.trim()) || '';
    var senderEmail = (f.querySelector('#f-email') && f.querySelector('#f-email').value.trim()) || '';
    var senderOrg = (f.querySelector('#f-org') && f.querySelector('#f-org').value.trim()) || (f.querySelector('#f-aff') && f.querySelector('#f-aff').value.trim()) || (f.querySelector('#f-inst') && f.querySelector('#f-inst').value.trim()) || '';

    render('<p class="ri-q">Your enquiry is ready.</p><p class="ri-sub">Send via Gmail, open your mail app, or copy the text below.</p><pre class="ri-out" id="ri-text">' + esc('To: ' + CONTACT + '\nSubject: ' + subject + '\n\n' + text) + '</pre>' +
      navRow('<a class="btn primary" href="' + esc(gmailHref) + '" target="_blank" rel="noopener noreferrer">Open in Gmail <span class="arr">↗</span></a><a class="btn ghost" href="' + esc(mailtoHref) + '">Open email draft</a><button type="button" class="btn ghost" data-act="copy">Copy text</button>') + '<p class="small" id="ri-copied" aria-live="polite"></p>', 3);

    if (riWebhook) {
      var riStatus = $('#ri-copied', body);
      if (riStatus) riStatus.textContent = 'Logging enquiry to OMEGA Google Sheet...';
      fetch(riWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          requestType: kind,
          name: senderName,
          email: senderEmail,
          organisation: senderOrg,
          subject: subject,
          message: text,
          source: window.location.href
        })
      }).then(function (res) {
        return res.json().catch(function () { return { ok: res.ok }; }).then(function (data) {
          if (!res.ok || data.ok === false) throw new Error(data.error || ('HTTP ' + res.status));
          if (riStatus) riStatus.textContent = 'Enquiry logged to OMEGA Google Sheet.';
        });
      }).catch(function () {
        if (riStatus) riStatus.textContent = 'Use Open in Gmail or Copy text above to send directly.';
      });
    }
  }
  body.addEventListener('click', function (e) {
    var t = e.target.closest('button,a'); if (!t) return;
    var p = t.getAttribute('data-path'), act = t.getAttribute('data-act');
    if (p && VIEWS[p]) VIEWS[p]();
    else if (act === 'restart') start();
    else if (act === 'copy') {
      var txt = $('#ri-text', body).textContent, out = $('#ri-copied', body);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { out.textContent = 'Copied.'; }, function () { out.textContent = 'Copy failed; select text above.'; });
      else out.textContent = 'Copy unavailable; select text above.';
    }
  });
  body.addEventListener('submit', function (e) { e.preventDefault(); var f = e.target; if (f.getAttribute('data-kind') === 'learn') submitLearn(f); else submitEnquiry(f); });
  var want = (/[?&]path=(\w+)/.exec(location.search) || [])[1];
  if (want && VIEWS[want]) {
    var sec = RI.closest('section'); $all('.reveal', sec || RI).forEach(function (el) { el.classList.add('in'); });
    VIEWS[want](); setTimeout(function () { RI.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }, 60);
  } else start();
})();
