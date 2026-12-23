/* =========================================================
   Concept 3 · SOAR — Lanao del Sur
   Vanilla JS + GSAP/ScrollTrigger/SplitText + Lenis (all optional).
   Every enhancement is guarded: if a CDN fails, content stays visible.
   ========================================================= */
(function () {
  'use strict';

  var d = document;
  var root = d.documentElement;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var G = window.gsap;
  var ST = window.ScrollTrigger;
  var hasG = !!(G && ST);
  var hasSplit = !!(G && window.SplitText);

  if (hasG) G.registerPlugin(ST);
  if (hasSplit) G.registerPlugin(window.SplitText);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  root.classList.add('js-ready');

  var SOAR = ['#0C489C', '#0C789C', '#E46024', '#F0A83C', '#B41830', '#901824'];
  var lenis = null;
  var particles = null;

  /* -------------------------------------------------------
     Utilities
     ------------------------------------------------------- */
  function debounce(fn, ms) {
    var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); };
  }
  function luminance(hex) {
    var n = parseInt(hex.replace('#', ''), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }
  function fontsReady(timeout) {
    var p = (d.fonts && d.fonts.load)
      ? Promise.all([d.fonts.load('900 100px Montserrat'), d.fonts.ready])
      : Promise.resolve();
    return Promise.race([p, new Promise(function (r) { setTimeout(r, timeout || 2500); })]).catch(function () {});
  }

  /* -------------------------------------------------------
     Live clock + capitol open status (Asia/Manila)
     ------------------------------------------------------- */
  function initClock() {
    var clocks = $$('[data-clock]');
    var statuses = $$('[data-open-status]');
    var tf, pf;
    try {
      tf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      pf = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', weekday: 'short', hour: 'numeric', hour12: false });
    } catch (e) { return; }
    function tick() {
      var now = new Date();
      var t = tf.format(now);
      clocks.forEach(function (c) { c.textContent = t; });
      var parts = pf.formatToParts(now);
      var wd = '', h = 0;
      parts.forEach(function (p) { if (p.type === 'weekday') wd = p.value; if (p.type === 'hour') h = parseInt(p.value, 10) % 24; });
      var open = wd !== 'Sat' && wd !== 'Sun' && h >= 8 && h < 17;
      statuses.forEach(function (s) {
        s.textContent = open ? 'Capitol open now · until 5pm' : 'Capitol closed · opens Mon–Fri 8am';
        var host = s.closest('.status');
        if (host) host.classList.toggle('is-open', open);
      });
    }
    tick();
    setInterval(tick, 1000);
  }

  /* -------------------------------------------------------
     Header: hide GOVPH strip on scroll, mobile menu, progress
     ------------------------------------------------------- */
  function initHeader() {
    var nav = $('.nav');
    var toggle = $('.nav__toggle');
    var bar = $('.progress');
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = window.scrollY || window.pageYOffset;
        var max = d.documentElement.scrollHeight - window.innerHeight;
        root.classList.toggle('is-scrolled', y > 40);
        if (bar) bar.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
        ticking = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    function setOpen(open) {
      if (open) nav.setAttribute('data-open', ''); else nav.removeAttribute('data-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      $('.nav__toggle-label', toggle).textContent = open ? 'Close' : 'Menu';
    }
    if (toggle && nav) {
      toggle.addEventListener('click', function () { setOpen(!nav.hasAttribute('data-open')); });
      $$('.nav__menu a').forEach(function (a) { a.addEventListener('click', function () { setOpen(false); }); });
      d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.hasAttribute('data-open')) { setOpen(false); toggle.focus(); } });
    }
  }

  /* -------------------------------------------------------
     Anchor links (Lenis-aware)
     ------------------------------------------------------- */
  function initAnchors() {
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = a.getAttribute('href');
      if (!id || id.length < 2) return;
      var target = d.getElementById(id.slice(1));
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { duration: 1.4 });
      else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  }

  /* -------------------------------------------------------
     SIGNATURE: particle Sarimanok (canvas 2D)
     SOAR wordmark <-> Sarimanok silhouette, cursor repel,
     click confetti burst, scroll "take-off".
     ------------------------------------------------------- */
  function initParticles() {
    var hero = $('#top');
    var canvas = $('.hero__canvas');
    var stage = $('.hero__stage');
    if (!hero || !canvas || !stage || !canvas.getContext) return null;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    root.classList.add('has-canvas');

    // Palette lifted slightly for a near-black background, plus festival sparks.
    var PAL = ['#2466CC', '#0C8FB8', '#E46024', '#F0A83C', '#D0213D', '#A61F38', '#F0E40C', '#FFF4DC'];
    var W = 0, H = 0, dpr = 1, N = 0;
    var X, Y, VX, VY, AX, AY, BX, BY, S, K, R;
    var groups = [];
    var shape = 'A';
    var built = false, started = false, visible = true, running = false, raf = 0, last = 0;
    var mx = -9999, my = -9999, mActive = false, burst = 0, scrollFx = 0, auto = true;
    var stageRect = { x: 0, y: 0, w: 0, h: 0 };
    var buttons = $$('[data-shape]', hero);

    function isMobile() { return window.innerWidth < 768; }

    function measure() {
      var r = canvas.getBoundingClientRect();
      var s = stage.getBoundingClientRect();
      W = r.width; H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stageRect = { x: s.left - r.left, y: s.top - r.top, w: s.width, h: s.height };
    }

    function sample(draw, w, h) {
      w = Math.max(20, Math.floor(w)); h = Math.max(20, Math.floor(h));
      var c = d.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#fff'; x.strokeStyle = '#fff';
      draw(x, w, h);
      var data = x.getImageData(0, 0, w, h).data;
      var gap = (w * h > 260000) ? 4 : 3;
      var pts = [];
      for (var yy = 0; yy < h; yy += gap) {
        for (var xx = 0; xx < w; xx += gap) {
          if (data[(yy * w + xx) * 4 + 3] > 128) pts.push([xx, yy]);
        }
      }
      return pts;
    }

    function drawWord(x, w, h) {
      var fam = '"Montserrat", "Arial Black", sans-serif';
      var fs = h * 0.9;
      x.font = '900 ' + fs + 'px ' + fam;
      var m = x.measureText('SOAR');
      var maxW = w * 0.94;
      if (m.width > maxW) { fs *= maxW / m.width; x.font = '900 ' + fs + 'px ' + fam; m = x.measureText('SOAR'); }
      var asc = m.actualBoundingBoxAscent || fs * 0.72;
      var desc = m.actualBoundingBoxDescent || 0;
      x.textAlign = 'center';
      x.textBaseline = 'alphabetic';
      x.fillText('SOAR', w / 2, h / 2 + (asc - desc) / 2);
    }

    // Stylised Sarimanok: crested head, fish in beak, raised wing,
    // flame-like okir tail curls, perched on a carved base.
    function drawBird(x, w, h) {
      var s = Math.min(w / 1000, h / 640) * 0.98;
      x.save();
      x.translate((w - 1000 * s) / 2, (h - 640 * s) / 2);
      x.scale(s, s);
      x.lineCap = 'round'; x.lineJoin = 'round';

      function bez(lw, p) {
        x.lineWidth = lw; x.beginPath(); x.moveTo(p[0], p[1]);
        x.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); x.stroke();
      }
      function curl(ex, ey, r, a0, lw, dir) {
        var cx = ex - r * Math.cos(a0), cy = ey - r * Math.sin(a0);
        x.lineWidth = lw; x.beginPath();
        x.arc(cx, cy, r, a0, a0 + dir * Math.PI * 1.55, dir < 0); x.stroke();
      }

      // Tail feathers (flames)
      bez(30, [450, 360, 330, 250, 250, 330, 160, 250]); curl(160, 250, 30, 0, 20, -1);
      bez(28, [450, 400, 320, 380, 250, 470, 140, 420]); curl(140, 420, 28, 0, 18, 1);
      bez(24, [470, 340, 400, 220, 320, 170, 250, 110]); curl(250, 110, 24, 0.4, 16, -1);
      bez(24, [470, 430, 390, 510, 300, 560, 190, 540]); curl(190, 540, 24, 0, 15, 1);
      bez(16, [455, 380, 350, 330, 240, 380, 80, 340]); curl(80, 340, 20, 0, 12, -1);

      // Body
      x.beginPath(); x.ellipse(560, 375, 160, 95, -0.28, 0, Math.PI * 2); x.fill();
      // Neck + head
      x.lineWidth = 78; x.beginPath(); x.moveTo(640, 340); x.quadraticCurveTo(700, 290, 722, 205); x.stroke();
      x.beginPath(); x.arc(728, 180, 50, 0, Math.PI * 2); x.fill();
      // Beak
      x.beginPath(); x.moveTo(768, 160); x.lineTo(852, 190); x.lineTo(770, 210); x.closePath(); x.fill();
      // Fish held in the beak
      x.beginPath(); x.ellipse(872, 232, 42, 15, 0.55, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.moveTo(902, 250); x.lineTo(938, 246); x.lineTo(920, 284); x.closePath(); x.fill();
      // Crest
      bez(20, [712, 138, 690, 90, 700, 50, 745, 40]); curl(745, 40, 16, Math.PI, 12, 1);
      bez(18, [738, 132, 752, 92, 790, 80, 815, 62]); curl(815, 62, 14, Math.PI * 0.8, 10, 1);
      bez(16, [700, 152, 660, 120, 640, 90, 655, 55]); curl(655, 55, 13, 0, 9, -1);
      // Raised wing
      x.beginPath(); x.moveTo(500, 320);
      x.bezierCurveTo(470, 230, 420, 160, 360, 90);
      x.bezierCurveTo(470, 120, 560, 160, 640, 300);
      x.closePath(); x.fill();
      bez(16, [400, 125, 380, 100, 360, 75, 335, 52]);
      bez(15, [450, 150, 440, 120, 425, 95, 410, 68]);
      bez(14, [505, 185, 500, 160, 492, 130, 485, 98]);
      // Legs + carved perch
      x.lineWidth = 16;
      x.beginPath(); x.moveTo(545, 455); x.lineTo(530, 562); x.stroke();
      x.beginPath(); x.moveTo(600, 450); x.lineTo(612, 562); x.stroke();
      x.lineWidth = 18; x.beginPath(); x.moveTo(460, 572); x.lineTo(690, 572); x.stroke();
      curl(460, 572, 18, Math.PI, 12, 1);
      curl(690, 572, 18, 0, 12, -1);

      // Cut-outs for definition (eye, wing feathers)
      x.globalCompositeOperation = 'destination-out';
      x.beginPath(); x.arc(742, 172, 10, 0, Math.PI * 2); x.fill();
      x.lineWidth = 7;
      x.beginPath(); x.moveTo(470, 300); x.lineTo(410, 160); x.stroke();
      x.beginPath(); x.moveTo(525, 300); x.lineTo(470, 175); x.stroke();
      x.beginPath(); x.moveTo(580, 300); x.lineTo(535, 205); x.stroke();
      x.globalCompositeOperation = 'source-over';
      x.restore();
    }

    function resample(pts, n, ox, oy) {
      var out = new Float32Array(n * 2);
      var m = pts.length, i, p;
      if (!m) {
        for (i = 0; i < n; i++) { out[i * 2] = ox + Math.random() * stageRect.w; out[i * 2 + 1] = oy + Math.random() * stageRect.h; }
        return out;
      }
      for (i = 0; i < n; i++) {
        var idx = m >= n ? Math.min(m - 1, Math.floor((i + Math.random()) * m / n)) : Math.floor(i * m / n);
        p = pts[idx];
        out[i * 2] = ox + p[0] + (Math.random() - 0.5) * 1.6;
        out[i * 2 + 1] = oy + p[1] + (Math.random() - 0.5) * 1.6;
      }
      return out;
    }

    function build() {
      measure();
      if (stageRect.w < 20 || stageRect.h < 20) return;
      var area = stageRect.w * stageRect.h;
      var cores = navigator.hardwareConcurrency || 8;
      var cap = (cores >= 8 && window.innerWidth >= 1200) ? 6200 : 4200;
      var n = Math.round(Math.min(cap, Math.max(1100, area / 70)));
      if (cores <= 4) n = Math.round(n * 0.7);

      var a = sample(drawWord, stageRect.w, stageRect.h).sort(function (p, q) { return p[0] - q[0]; });
      var b = sample(drawBird, stageRect.w, stageRect.h).sort(function (p, q) { return q[0] - p[0]; });
      var A = resample(a, n, stageRect.x, stageRect.y);
      var B = resample(b, n, stageRect.x, stageRect.y);

      var old = N ? { X: X, Y: Y, VX: VX, VY: VY, N: N } : null;
      N = n;
      X = new Float32Array(n); Y = new Float32Array(n); VX = new Float32Array(n); VY = new Float32Array(n);
      AX = new Float32Array(n); AY = new Float32Array(n); BX = new Float32Array(n); BY = new Float32Array(n);
      S = new Float32Array(n); K = new Float32Array(n); R = new Float32Array(n);
      var mob = isMobile();
      var g = PAL.map(function () { return []; });
      for (var i = 0; i < n; i++) {
        AX[i] = A[i * 2]; AY[i] = A[i * 2 + 1];
        BX[i] = B[i * 2]; BY[i] = B[i * 2 + 1];
        S[i] = (mob ? 1.5 : 2) + Math.random() * (mob ? 1.1 : 1.5);
        K[i] = 0.018 + Math.random() * 0.03;
        R[i] = Math.random();
        if (old && i < old.N) { X[i] = old.X[i]; Y[i] = old.Y[i]; VX[i] = old.VX[i]; VY[i] = old.VY[i]; }
        else { X[i] = Math.random() * W; Y[i] = H + 20 + Math.random() * H * 0.6; }
        var band = Math.min(5, Math.floor(i / n * 6));
        var ci = Math.random() < 0.06 ? (Math.random() < 0.5 ? 6 : 7) : band;
        g[ci].push(i);
      }
      groups = g.map(function (arr) { return Int32Array.from(arr); });
      built = true;
      if (reduced || !running) { if (reduced || started) snap(); }
      updateRun();
    }

    var rings = [];
    function draw(trail) {
      if (trail) {
        // Fade the previous frame instead of clearing it: short light-trails,
        // longer when the confetti is flying.
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,' + (0.34 - burst * 0.2).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      } else {
        ctx.clearRect(0, 0, W, H);
      }
      for (var gi = 0; gi < PAL.length; gi++) {
        var arr = groups[gi];
        if (!arr || !arr.length) continue;
        ctx.fillStyle = PAL[gi];
        ctx.beginPath();
        for (var j = 0; j < arr.length; j++) {
          var i = arr[j], s = S[i];
          ctx.rect(X[i] - s / 2, Y[i] - s / 2, s, s);
        }
        ctx.fill();
      }
      // Festival shockwaves from clicks/taps
      for (var ri = rings.length - 1; ri >= 0; ri--) {
        var rg = rings[ri];
        rg.t += 0.022;
        if (rg.t >= 1) { rings.splice(ri, 1); continue; }
        if (rg.t <= 0) continue;
        var e = 1 - Math.pow(1 - rg.t, 3);
        ctx.lineWidth = 2 + (1 - rg.t) * 6;
        ctx.strokeStyle = rg.c;
        ctx.globalAlpha = (1 - rg.t) * 0.85;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, 10 + e * rg.r, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    function snap() {
      if (!built) return;
      var TX = shape === 'A' ? AX : BX, TY = shape === 'A' ? AY : BY;
      for (var i = 0; i < N; i++) { X[i] = TX[i]; Y[i] = TY[i]; VX[i] = 0; VY[i] = 0; }
      draw();
    }

    function step(t, dt) {
      var TX = shape === 'A' ? AX : BX, TY = shape === 'A' ? AY : BY;
      var sm = 1 - burst * 0.97;
      var grav = burst * 0.38;
      var fr = Math.pow(0.86, dt);
      var rad = isMobile() ? 80 : 120, rad2 = rad * rad;
      var sf = scrollFx, lift = sf * H * 0.95;
      var time = t * 0.001;
      for (var i = 0; i < N; i++) {
        var tx = TX[i] + Math.sin(time * 1.3 + R[i] * 40) * 0.9;
        var ty = TY[i] + Math.cos(time * 1.1 + R[i] * 30) * 0.9;
        if (sf > 0) { tx += (R[i] - 0.5) * W * 0.8 * sf; ty -= lift * (0.35 + R[i]); }
        var k = K[i] * sm;
        VX[i] += (tx - X[i]) * k * dt;
        VY[i] += (ty - Y[i]) * k * dt + grav * dt;
        if (mActive) {
          var dx = X[i] - mx, dy = Y[i] - my, d2 = dx * dx + dy * dy;
          if (d2 < rad2 && d2 > 0.01) {
            var dd = Math.sqrt(d2);
            var f = (1 - dd / rad) * 2.4 * dt;
            VX[i] += dx / dd * f; VY[i] += dy / dd * f;
          }
        }
        VX[i] *= fr; VY[i] *= fr;
        X[i] += VX[i] * dt; Y[i] += VY[i] * dt;
      }
      burst *= Math.pow(0.978, dt);
      if (burst < 0.002) burst = 0;
    }

    function loop(t) {
      raf = 0;
      if (!running) return;
      var dt = last ? Math.min(2.5, (t - last) / 16.667) : 1;
      last = t;
      step(t, dt);
      draw(true);
      raf = requestAnimationFrame(loop);
    }
    function play() { if (running || reduced || !built) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
    function pause() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function updateRun() { if (started && visible && !d.hidden && built) play(); else pause(); }

    function setShape(s, byUser) {
      if (s === shape && !byUser) return;
      shape = s;
      if (byUser) auto = false;
      buttons.forEach(function (b) {
        var on = b.getAttribute('data-shape') === s;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.classList.toggle('is-on', on);
      });
      if (reduced) { snap(); return; }
      if (!built) return;
      for (var i = 0; i < N; i++) { VX[i] += (Math.random() - 0.5) * 14; VY[i] += (Math.random() - 0.5) * 14; }
    }

    function burstAt(px, py) {
      if (reduced || !built) return;
      burst = 1;
      var reach = Math.max(W, H) * 0.7;
      rings.push({ x: px, y: py, t: 0, r: reach * 0.55, c: '#F0E40C' }, { x: px, y: py, t: -0.12, r: reach * 0.38, c: '#E46024' });
      for (var i = 0; i < N; i++) {
        var dx = X[i] - px, dy = Y[i] - py;
        var dd = Math.sqrt(dx * dx + dy * dy) + 0.001;
        var pw = (12 + Math.random() * 28) * Math.max(0.3, 1 - dd / reach);
        var a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.9;
        VX[i] += Math.cos(a) * pw;
        VY[i] += Math.sin(a) * pw - 6 * Math.random();
      }
    }

    function localPoint(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    if (!reduced) {
      hero.addEventListener('pointermove', function (e) {
        var p = localPoint(e); mx = p.x; my = p.y; mActive = true;
      }, { passive: true });
      hero.addEventListener('pointerleave', function () { mActive = false; });
      hero.addEventListener('pointerdown', function (e) {
        if (e.target.closest('a, button')) return;
        var p = localPoint(e); burstAt(p.x, p.y);
      });
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () { setShape(b.getAttribute('data-shape'), true); });
    });
    var burstBtn = $('[data-burst]', hero);
    if (burstBtn) burstBtn.addEventListener('click', function () {
      burstAt(stageRect.x + stageRect.w / 2, stageRect.y + stageRect.h / 2);
    });

    // Auto-morph SOAR <-> Sarimanok until the visitor picks one.
    setInterval(function () { if (auto && running && scrollFx < 0.05) setShape(shape === 'A' ? 'B' : 'A', false); }, 5200);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting; updateRun();
      }, { threshold: 0 }).observe(hero);
    }
    d.addEventListener('visibilitychange', updateRun);
    window.addEventListener('resize', debounce(function () {
      var r = canvas.getBoundingClientRect();
      // ignore mobile address-bar height jitter
      if (built && Math.abs(r.width - W) < 2 && Math.abs(r.height - H) < 120) return;
      build(); if (!running) snap();
    }, 220));

    fontsReady(2500).then(build);

    return {
      start: function () { started = true; if (reduced) snap(); updateRun(); },
      setScroll: function (v) { scrollFx = v; }
    };
  }

  /* -------------------------------------------------------
     Draggable infinite name rows (40 municipalities)
     ------------------------------------------------------- */
  function initTowns() {
    var rows = $$('.towns__row');
    var visible = !('IntersectionObserver' in window);
    var sec = $('#towns');
    var tickers = [], raf = 0, anyDrag = 0;
    function frame() {
      raf = 0;
      if (!visible && !anyDrag) return;
      tickers.forEach(function (fn) { fn(); });
      raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf) raf = requestAnimationFrame(frame); }
    if (sec && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) wake(); }, { rootMargin: '200px 0px' }).observe(sec);
    }
    rows.forEach(function (row, ri) {
      var track = $('.towns__track', row);
      if (!track) return;
      // duplicate the names for a seamless loop (clones hidden from AT)
      $$('li', track).forEach(function (li) {
        var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.appendChild(c);
      });
      var half = 0, x = ri % 2 ? -1 : 0, v = 0, base = reduced ? 0 : (ri % 2 ? 0.7 : -0.7);
      var dragging = false, lastX = 0, lastT = 0, vel = 0, moved = 0;
      function measure() { half = track.scrollWidth / 2; if (ri % 2 && x === -1) x = -half / 2; }
      measure();
      window.addEventListener('resize', debounce(measure, 200));
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(measure);

      var downLi = null;
      row.addEventListener('pointerdown', function (e) {
        downLi = e.target.closest ? e.target.closest('li') : null;
        if (!dragging) anyDrag++;
        wake();
        dragging = true; moved = 0; lastX = e.clientX; lastT = performance.now(); vel = 0;
        try { row.setPointerCapture(e.pointerId); } catch (err) {}
        row.classList.add('is-drag');
      });
      row.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var now = performance.now();
        var dx = e.clientX - lastX;
        x += dx; moved += Math.abs(dx);
        vel = dx / Math.max(1, now - lastT) * 16.67;
        lastX = e.clientX; lastT = now;
      });
      function up() { if (!dragging) return; dragging = false; anyDrag = Math.max(0, anyDrag - 1); v = Math.max(-60, Math.min(60, vel)); row.classList.remove('is-drag'); }
      row.addEventListener('pointerup', function () {
        // a tap/click (barely moved) on a name selects that town on the map
        var li = downLi; downLi = null;
        var tap = dragging && moved < 6;
        up();
        if (tap && li && atlasApi) { v = base; atlasApi.selectByName(li.textContent, { scroll: true }); }
      });
      row.addEventListener('pointercancel', up);
      row.addEventListener('lostpointercapture', up);
      row.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { v -= 16; e.preventDefault(); wake(); }
        if (e.key === 'ArrowRight') { v += 16; e.preventDefault(); wake(); }
      });

      tickers.push(function () {
        if (!dragging) { v += (base - v) * 0.035; x += v; }
        if (half > 0) x = ((x % half) - half) % half;
        track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
      });
    });
    wake();
  }

  /* -------------------------------------------------------
     Town atlas: every town's own shape on the map is a button.
     Hover lights it, select opens its place card (photo, or a
     Lanao tapestry in this section's colours when there is none).
     ------------------------------------------------------- */
  var atlasApi = null;

  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // Tapestry placeholder: only the towns section's own colours
  // (maroon ground, amber accent, cream type) plus tints/shades of them.
  function townTapestry(slug) {
    var LT = window.LanaoTapestry;
    if (!LT || !LT.build || !LT.mix) return null;
    var M = '#901824', A = '#F0A83C', C = '#FFF6E8', K = '#0B0B0F';
    var pal = { bg: M, amber: A, cream: C, deep: LT.mix(M, K, 0.36), rust: LT.mix(M, A, 0.45), tint: LT.mix(A, C, 0.5) };
    var h = hashStr(slug);
    var rec = { W: 96, seed: (h % 9000) + 7, rows: [
      ['stripe', 1, { c: 'amber' }],
      ['dots', 1, { p: 4, cs: ['cream', 'amber'], off: 1 }],
      ['gap', 1],
      ['steps', 4, { p: 8, cs: ['amber', 'rust'], inner: 'cream', innerGap: 2 }],
      ['stripe', 1, { c: 'deep' }],
      ['diamonds', 15, { p: 24, rings: [['amber', null, 'cream', 'rust', null, 'amber', 'tint', 'deep'], ['cream', null, 'amber', 'deep', null, 'tint', 'amber', 'rust']],
        between: { r: 3, c: 'cream', c2: 'rust', edge: 3, ec: 'amber' } }],
      ['stripe', 1, { c: 'deep' }],
      ['steps', 4, { p: 8, cs: ['rust', 'amber'], inner: 'cream', innerGap: 2, down: true, off: 4 }],
      ['gap', 1],
      ['dots', 1, { p: 4, cs: ['amber', 'cream'], off: 3 }],
      ['stripe', 1, { c: 'amber' }],
      ['checker', 2, { c: 'deep', c2: null }],
      ['zigzag', 5, { p: 8, t: 1, c: 'amber', c2: 'cream', off: h % 8 }],
      ['checker', 2, { c: null, c2: 'deep' }],
      ['crosses', 5, { p: 8, arm: 2, cs: ['cream', 'amber', 'tint'], dot: 'amber' }]
    ] };
    var t;
    try { t = LT.build('towns', { recipe: rec, palette: pal }); } catch (e) { return null; }
    var NS = 'http://www.w3.org/2000/svg', VW = 144, VH = 90, pid = 'tt-' + slug;
    function el(tag, a) { var n = d.createElementNS(NS, tag); for (var k in a) n.setAttribute(k, a[k]); return n; }
    var svg = el('svg', { viewBox: '0 0 ' + VW + ' ' + VH, preserveAspectRatio: 'xMidYMid slice', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true', focusable: 'false' });
    // centre one grand lozenge in the frame (its period is 24 threads, centred at 12)
    var lz = 0; t.bands.forEach(function (b) { if (b.type === 'diamonds') lz = b.y + b.h / 2; });
    var pat = el('pattern', { id: pid, patternUnits: 'userSpaceOnUse', width: t.W, height: t.H,
      x: (VW / 2 - 12) % 24, y: Math.round(VH / 2 - lz) });
    pat.appendChild(el('rect', { x: 0, y: 0, width: t.W, height: t.H, fill: t.bg }));
    t.bands.forEach(function (b) { b.rects.forEach(function (r) { pat.appendChild(el('rect', { x: r[0], y: r[1], width: r[2], height: 1, fill: r[3] })); }); });
    var defs = el('defs', {}); defs.appendChild(pat); svg.appendChild(defs);
    svg.appendChild(el('rect', { x: 0, y: 0, width: VW, height: VH, fill: 'url(#' + pid + ')' }));
    return svg;
  }

  function initAtlas() {
    var atlas = $('#atlas'), dataEl = $('#towns-data');
    if (!atlas || !dataEl) return;
    var DATA;
    try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }
    var map = $('.map', atlas), svg = $('.map__svg', atlas);
    var hl = $('.map__hl', atlas), sel = $('.map__sel', atlas), pin = $('.map__pin', atlas), pinS = $('.map__pin-s', atlas);
    var tip = $('.map__tip', atlas), tipTxt = $('span', tip);
    var media = $('.spot__media', atlas), body = $('.spot__body', atlas);
    var nameEl = $('.spot__name', atlas), titleEl = $('.spot__title', atlas), capEl = $('.spot__cap', atlas), srcEl = $('.spot__src', atlas);
    var countEl = $('.spot__count', atlas), closeBtn = $('.spot__close', atlas);
    var order = DATA.order, towns = DATA.towns, N = order.length;
    var paths = {}, pts = {};
    $$('.map__town', svg).forEach(function (p) {
      var k = p.getAttribute('data-town');
      paths[k] = p; pts[k] = [+p.getAttribute('data-lx'), +p.getAttribute('data-ly')];
    });
    var nameToSlug = {};
    order.forEach(function (k) { nameToSlug[towns[k].name.toLowerCase()] = k; });

    var current = DATA.def, lastSel = DATA.def, hot = null, token = 0;
    var rect = null, scale = 1;
    function measure() { rect = svg.getBoundingClientRect(); scale = rect.width / 1920 || 1; }
    function invalidate() { rect = null; }
    window.addEventListener('scroll', invalidate, { passive: true });
    function sizePin() {
      // keep the diamond marker readable at any map width (about 12px at minimum)
      var w = svg.clientWidth || 600, k = Math.max(1, 0.42 / (w / 1920));
      if (pinS) pinS.setAttribute('transform', 'scale(' + k.toFixed(2) + ')');
    }
    sizePin();
    window.addEventListener('resize', debounce(function () { invalidate(); sizePin(); }, 150));

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function host(u) { var a = d.createElement('a'); a.href = u; return a.hostname.replace(/^www\./, ''); }

    /* ---- hover / focus highlight + floating name ---- */
    function kbFocus(el) { try { return el.matches(':focus-visible'); } catch (e) { return true; } }
    function setHot(k) {
      if (hot === k) return;
      if (hot && paths[hot]) paths[hot].classList.remove('is-hot');
      hot = k;
      if (k && paths[k]) {
        paths[k].classList.add('is-hot');
        hl.setAttribute('d', paths[k].getAttribute('d'));
        tipTxt.textContent = towns[k].name;
        map.classList.add('is-hot');
      } else {
        map.classList.remove('is-hot');
        tip.classList.remove('is-on');
      }
    }
    function tipAt(x, y) {
      tip.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      tip.classList.add('is-on');
    }
    function tipAtTown(k) {
      // label point in viewBox units -> px inside .map (svg sits at 4% inset)
      var w = map.clientWidth, h = map.clientHeight, s = (w * 0.92) / 1920;
      tipAt(w * 0.04 + pts[k][0] * s, h * 0.04 + pts[k][1] * s);
    }
    var tipRaf = 0, tx = 0, ty = 0;
    svg.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var p = e.target.closest ? e.target.closest('.map__town') : null;
      setHot(p ? p.getAttribute('data-town') : null);
      if (!p) return;
      if (!rect) measure();
      tx = e.clientX - rect.left + rect.width * 0.04 / 0.92; ty = e.clientY - rect.top + rect.height * 0.04 / 0.92;
      if (!tipRaf) tipRaf = requestAnimationFrame(function () { tipRaf = 0; if (hot) tipAt(tx, ty); });
    });
    svg.addEventListener('pointerleave', function () {
      var f = d.activeElement && d.activeElement.closest && d.activeElement.closest('.map__town');
      if (f && svg.contains(f) && kbFocus(f)) { var fk = f.getAttribute('data-town'); setHot(fk); tipAtTown(fk); } else setHot(null);
    });
    svg.addEventListener('focusin', function (e) {
      var p = e.target.closest('.map__town'); if (!p || !kbFocus(p)) return;
      var k = p.getAttribute('data-town'); setHot(k); tipAtTown(k);
    });
    svg.addEventListener('focusout', function () {
      setTimeout(function () { if (!svg.contains(d.activeElement)) setHot(null); }, 0);
    });

    /* ---- place card ---- */
    function setLayer(k, dir) {
      var t = towns[k], my = token;
      var layer = d.createElement('div');
      layer.className = 'spot__layer' + (dir < 0 ? ' from-l' : '');
      var ready;
      if (t && t.photo) {
        var img = new Image();
        img.alt = t.spot + ', ' + t.name; img.width = 1280; img.height = 800; img.decoding = 'async';
        img.src = t.photo;
        layer.appendChild(img);
        ready = (img.decode ? img.decode() : Promise.resolve()).catch(function () {});
        ready = Promise.race([ready, new Promise(function (r) { setTimeout(r, 700); })]);
      } else {
        var tp = townTapestry(k || 'atlas');
        if (tp) layer.appendChild(tp);
        else layer.style.background = 'linear-gradient(135deg, #901824, #F0A83C)';
        ready = Promise.resolve();
      }
      ready.then(function () {
        if (my !== token) return;
        media.appendChild(layer);
        var olds = $$('.spot__layer', media).filter(function (l) { return l !== layer; });
        function clean() { olds.forEach(function (l) { if (l.parentNode) l.parentNode.removeChild(l); }); }
        if (reduced) { layer.classList.add('is-in'); clean(); return; }
        requestAnimationFrame(function () { requestAnimationFrame(function () { layer.classList.add('is-in'); }); });
        setTimeout(function () { if (my === token) clean(); }, 1100);
      });
    }

    function fillText(k) {
      var t = towns[k];
      if (!t) {
        nameEl.textContent = 'Choose a town';
        titleEl.textContent = 'Forty towns, one map';
        capEl.textContent = 'Select any town on the map, or tap a name above, to see a place there.';
        srcEl.textContent = '';
        countEl.textContent = '-- / ' + N;
        return;
      }
      nameEl.textContent = t.name;
      titleEl.textContent = t.spot;
      capEl.textContent = t.caption;
      srcEl.textContent = '';
      if (!t.photo) srcEl.appendChild(d.createTextNode('Photo coming soon' + (t.source ? ' · ' : '')));
      if (t.source) {
        srcEl.appendChild(d.createTextNode('Source: '));
        var a = d.createElement('a'); a.href = t.source; a.target = '_blank'; a.rel = 'noopener'; a.textContent = host(t.source);
        srcEl.appendChild(a);
      }
      countEl.textContent = pad(order.indexOf(k) + 1) + ' / ' + N;
    }

    function markRows(k) {
      var nm = k ? towns[k].name : null;
      $$('.towns__track li').forEach(function (li) { li.classList.toggle('is-on', !!nm && li.textContent.trim() === nm); });
    }

    function select(k, opts) {
      opts = opts || {};
      if (k === current && !opts.force) return;
      var prev = current, dir = opts.dir || 0;
      if (!dir && prev && k) dir = order.indexOf(k) >= order.indexOf(prev) ? 1 : -1;
      if (prev && paths[prev]) { paths[prev].classList.remove('is-sel'); paths[prev].setAttribute('aria-pressed', 'false'); }
      current = k; token++;
      atlas.classList.toggle('is-empty', !k);
      if (k) {
        lastSel = k;
        var p = paths[k];
        p.classList.add('is-sel'); p.setAttribute('aria-pressed', 'true');
        sel.setAttribute('d', p.getAttribute('d'));
        if (!reduced && sel.animate) sel.animate([{ strokeDashoffset: 1, strokeDasharray: '1 1' }, { strokeDashoffset: 0, strokeDasharray: '1 1' }], { duration: 950, easing: 'cubic-bezier(.2,.8,.2,1)' });
        pin.style.transform = 'translate(' + pts[k][0] + 'px,' + pts[k][1] + 'px)';
      }
      markRows(k);
      setLayer(k, dir);
      // text: quick fade down, swap, staggered rise
      var my = token;
      if (reduced) { fillText(k); return; }
      body.classList.add('is-out');
      setTimeout(function () {
        if (my !== token) return;
        fillText(k);
        requestAnimationFrame(function () { body.classList.remove('is-out'); });
      }, 190);
    }
    function step(n) {
      var i = order.indexOf(current || lastSel);
      select(order[(i + n + N) % N], { dir: n });
    }
    function close() {
      if (!current) return;
      var back = atlas.querySelector('.spot').contains(d.activeElement);
      select(null);
      if (back && paths[lastSel]) paths[lastSel].focus({ preventScroll: true });
    }

    svg.addEventListener('click', function (e) {
      var p = e.target.closest ? e.target.closest('.map__town') : null;
      if (!p) return;
      var k = p.getAttribute('data-town');
      if (e.pointerType === 'touch' || (!e.pointerType && !finePointer)) k = snapSmall(e, k);
      select(k);
      if (!finePointer) revealCard();
    });

    // On a phone, tiny towns (the numbered 1 to 10) are only a few px wide.
    // A tap near one of their label points picks it instead of the big neighbour.
    var small = null;
    function snapSmall(e, k) {
      if (!small) {
        small = [];
        order.forEach(function (s) { try { var b = paths[s].getBBox(); if (b.width * b.height < 160 * 160) small.push(s); } catch (err) {} });
      }
      measure();
      var x = (e.clientX - rect.left) / scale, y = (e.clientY - rect.top) / scale;
      var best = k, bd = (22 / scale) * (22 / scale);
      small.forEach(function (s) {
        var dx = pts[s][0] - x, dy = pts[s][1] - y, dd = dx * dx + dy * dy;
        if (dd < bd) { bd = dd; best = s; }
      });
      return best;
    }

    // Keyboard: Enter/Space select, arrows hop to the nearest town in that direction.
    var DIRS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
    svg.addEventListener('keydown', function (e) {
      var p = e.target.closest ? e.target.closest('.map__town') : null;
      if (!p) return;
      var k = p.getAttribute('data-town');
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); select(k); return; }
      var v = DIRS[e.key];
      if (!v) return;
      e.preventDefault();
      var best = null, bs = Infinity, o = pts[k];
      order.forEach(function (s) {
        if (s === k) return;
        var dx = pts[s][0] - o[0], dy = pts[s][1] - o[1];
        var along = dx * v[0] + dy * v[1];
        if (along <= 0) return;
        var across = Math.abs(dx * v[1] - dy * v[0]);
        var score = along + across * 2.2;
        if (score < bs) { bs = score; best = s; }
      });
      if (best) paths[best].focus({ preventScroll: true });
    });

    atlas.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Esc') { if (current) { e.preventDefault(); close(); } }
    });
    $$('.spot__btn[data-step]', atlas).forEach(function (b) {
      b.addEventListener('click', function () { step(+b.getAttribute('data-step')); });
    });
    closeBtn.addEventListener('click', close);

    function scrollToEl(el, offset) {
      var r = el.getBoundingClientRect();
      if (r.top >= 60 && r.bottom <= window.innerHeight) return;
      if (lenis) lenis.scrollTo(el, { offset: offset, duration: 1.2 });
      else window.scrollTo({ top: window.pageYOffset + r.top + offset, behavior: reduced ? 'auto' : 'smooth' });
    }
    function revealCard() {
      // stacked layout: bring the card into view if it sits below the fold
      var card = atlas.querySelector('.spot'), r = card.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.72) scrollToEl(card, -Math.max(80, window.innerHeight - r.height - 24));
    }

    // first view: a quick amber wave sweeps across the towns (west to east)
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return;
        io.disconnect();
        map.classList.add('is-wave');
        setTimeout(function () { map.classList.remove('is-wave'); }, 2400);
      }, { threshold: 0.45 });
      io.observe(map);
    }

    markRows(current);

    atlasApi = {
      selectByName: function (name, opts) {
        var k = nameToSlug[String(name).trim().toLowerCase()];
        if (!k) return;
        select(k, { force: !current });
        if (opts && opts.scroll) scrollToEl(window.innerWidth < 900 ? map : atlas, -80);
      }
    };
  }

  /* -------------------------------------------------------
     Awards: tap/click/keyboard flip
     ------------------------------------------------------- */
  function initAwards() {
    $$('.award__inner').forEach(function (btn) {
      btn.addEventListener('click', function () {
        btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      });
    });
  }

  /* -------------------------------------------------------
     Blob cursor, magnetic elements, 3D tilt cards
     ------------------------------------------------------- */
  function initCursor() {
    if (!finePointer || reduced) return;
    var c = $('.cursor');
    if (!c) return;
    c.hidden = false;
    var blob = $('.cursor__blob', c), lab = $('.cursor__label', c);
    var x = window.innerWidth / 2, y = window.innerHeight / 2, tx = x, ty = y, sc = 1, ts = 1;
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY; c.classList.add('is-on');
    }, { passive: true });
    d.documentElement.addEventListener('pointerleave', function () { c.classList.remove('is-on'); });
    d.addEventListener('pointerover', function (e) {
      var el = e.target.closest && e.target.closest('a, button, [data-cursor]');
      var label = el && el.getAttribute('data-cursor');
      if (label) {
        ts = 3.4; lab.textContent = label; c.classList.add('has-label');
      } else if (el) {
        ts = 1.9; lab.textContent = ''; c.classList.remove('has-label');
      } else {
        ts = 1; lab.textContent = ''; c.classList.remove('has-label');
      }
    });
    (function loop() {
      var dx = tx - x, dy = ty - y;
      x += dx * 0.2; y += dy * 0.2;
      sc += (ts - sc) * 0.16;
      var sp = Math.min(Math.sqrt(dx * dx + dy * dy) / 90, 0.45);
      var ang = Math.atan2(dy, dx) * 57.2958;
      c.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      blob.style.transform = 'rotate(' + ang.toFixed(1) + 'deg) scale(' + (sc * (1 + sp)).toFixed(3) + ',' + (sc * (1 - sp * 0.55)).toFixed(3) + ')';
      requestAnimationFrame(loop);
    })();
  }

  function setCursorColor(hex) {
    root.style.setProperty('--cursor', hex);
    root.style.setProperty('--cursor-ink', luminance(hex) > 0.55 ? '#0B0B0F' : '#FFF6E8');
  }

  function initMagnetic() {
    if (!finePointer || reduced) return;
    $$('[data-magnetic]').forEach(function (el) {
      var s = parseFloat(el.getAttribute('data-magnetic')) || 0.35;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = 'translate(' + (dx * s).toFixed(1) + 'px,' + (dy * s).toFixed(1) + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  function initTilt() {
    if (!finePointer || reduced) return;
    $$('[data-tilt]').forEach(function (card) {
      var inner = $('.card__inner', card) || card;
      var raf = 0, px = 0.5, py = 0.5;
      card.addEventListener('pointerenter', function () { card.classList.add('is-tilt'); });
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        px = (e.clientX - r.left) / r.width; py = (e.clientY - r.top) / r.height;
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          inner.style.transform = 'rotateX(' + ((0.5 - py) * 10).toFixed(2) + 'deg) rotateY(' + ((px - 0.5) * 13).toFixed(2) + 'deg) scale(1.015)';
          inner.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
          inner.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
        });
      });
      card.addEventListener('pointerleave', function () {
        card.classList.remove('is-tilt'); inner.style.transform = '';
      });
    });
  }

  /* =======================================================
     GSAP choreography
     ======================================================= */
  function initLenis() {
    if (!hasG || reduced || !window.Lenis) return;
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ST.update);
    G.ticker.add(function (t) { lenis.raf(t * 1000); });
    G.ticker.lagSmoothing(0);
  }

  function heroIntro() {
    if (!hasG || reduced) return;
    var tl = G.timeline({ defaults: { ease: 'expo.out' } });
    var title = $('.hero__title'), tag = $('.hero__tag');
    if (hasSplit) {
      var s1 = window.SplitText.create(title, { type: 'lines,chars', mask: 'lines' });
      var s2 = window.SplitText.create(tag, { type: 'lines', mask: 'lines', aria: 'none' });
      tl.from(s1.chars, { yPercent: 115, rotate: 6, duration: 1.3, stagger: 0.035 }, 0.15)
        .from(s2.lines, { yPercent: 110, duration: 1.1, stagger: 0.08 }, 0.45);
    } else {
      tl.from([title, tag], { y: 40, opacity: 0, duration: 1.1, stagger: 0.1 }, 0.15);
    }
    tl.from('.hero__meta > div', { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.55)
      .from('.site-header', { yPercent: -100, duration: 1.1, clearProps: 'transform' }, 0.3)
      .from('.hero__scroll', { opacity: 0, duration: 1 }, 0.9);
  }

  function runPreloader(done) {
    var pl = $('.preloader');
    function finish() {
      if (pl && pl.parentNode) pl.parentNode.removeChild(pl);
      root.classList.add('is-loaded');
      if (lenis) lenis.start();
      done();
    }
    if (!pl || !hasG || reduced) { finish(); return; }
    if (lenis) lenis.stop();
    window.scrollTo(0, 0);
    var num = $('.preloader__num', pl);
    var stripes = $$('.preloader__stripe', pl);
    var labels = $$('.preloader__label', pl);
    var yr = { v: 1959 };
    var started = false;
    function startHero() { if (started) return; started = true; if (particles) particles.start(); heroIntro(); }
    var tl = G.timeline({ onComplete: finish });
    tl.from(stripes, {
        scaleY: 0, duration: 0.9, ease: 'expo.inOut', stagger: 0.07,
        transformOrigin: function (i) { return i % 2 ? '50% 0%' : '50% 100%'; }
      })
      .from(labels, { opacity: 0, y: 16, duration: 0.5, stagger: 0.1 }, '-=0.45')
      .from(num, { yPercent: 60, opacity: 0, duration: 0.6, ease: 'power3.out' }, '<')
      .to(yr, {
        v: 2026, duration: 1.8, ease: 'power2.inOut',
        onUpdate: function () { num.textContent = Math.round(yr.v); }
      }, '<0.1')
      .to(num, { yPercent: -120, opacity: 0, duration: 0.55, ease: 'power3.in' }, '+=0.2')
      .to(labels, { opacity: 0, duration: 0.3 }, '<')
      .add(startHero)
      .to(stripes, {
        yPercent: function (i) { return i % 2 ? 105 : -105; },
        duration: 1.15, ease: 'expo.inOut', stagger: { each: 0.06, from: 'center' }
      }, '<');
  }

  function splitReveals() {
    if (!hasG || reduced) return;
    $$('[data-split]').forEach(function (el) {
      if (hasSplit) {
        window.SplitText.create(el, {
          type: 'lines', mask: 'lines', autoSplit: true,
          onSplit: function (self) {
            return G.from(self.lines, {
              yPercent: 110, duration: 1.15, ease: 'expo.out', stagger: 0.09,
              scrollTrigger: { trigger: el, start: 'top 88%', once: true }
            });
          }
        });
      } else {
        G.from(el, { y: 40, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
      }
    });
    $$('[data-reveal]').forEach(function (el) {
      G.from(el, { y: 44, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
  }

  function manifesto() {
    var el = $('[data-words]');
    if (!el || !hasG || reduced) return;
    var words;
    if (hasSplit) words = window.SplitText.create(el, { type: 'words', wordsClass: 'word', aria: 'none' }).words;
    else return;
    G.fromTo(words, { opacity: 0.16 }, {
      opacity: 1, ease: 'none', stagger: 0.06,
      scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 42%', scrub: true }
    });
    G.to('.about__seal', { rotate: 220, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true } });
  }

  function heroScroll() {
    if (!particles) return;
    ST.create({
      trigger: '#top', start: 'top top', end: 'bottom top', scrub: true,
      onUpdate: function (self) { particles.setScroll(self.progress); }
    });
    G.to('.hero__copy, .hero__meta', {
      yPercent: -30, opacity: 0, ease: 'none',
      scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom 20%', scrub: true }
    });
  }

  function worksGallery() {
    var sec = $('#works');
    if (!sec) return;
    var track = $('.works__track', sec), vp = $('.works__viewport', sec), bar = $('.works__bar i', sec);
    sec.classList.add('is-h');
    var dist = function () { return Math.max(0, track.scrollWidth - vp.clientWidth); };
    var tween = G.to(track, {
      x: function () { return -dist(); }, ease: 'none',
      scrollTrigger: {
        trigger: sec, pin: true, start: 'top top',
        end: function () { return '+=' + dist(); },
        scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: function (self) { if (bar) bar.style.transform = 'scaleX(' + self.progress.toFixed(4) + ')'; }
      }
    });

    var chips = $$('[data-chap-link]', sec);
    function setChap(name) {
      chips.forEach(function (c) {
        var on = c.getAttribute('data-chap-link') === name;
        c.classList.toggle('is-active', on);
        if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
      });
    }
    $$('.card[data-chapter]', sec).forEach(function (card) {
      ST.create({
        trigger: card, containerAnimation: tween, start: 'left 62%', end: 'right 62%',
        onToggle: function (self) { if (self.isActive) setChap(card.getAttribute('data-chapter')); }
      });
      var img = $('.card__media img', card);
      if (img && !img.closest('.card__media--contain')) {
        G.fromTo(img, { xPercent: -6 }, {
          xPercent: 6, ease: 'none',
          scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true }
        });
      }
    });
    // Cards rise and swing in as the strip moves
    $$('.card', sec).forEach(function (card) {
      G.from(card, {
        rotate: 4, yPercent: 8, ease: 'none',
        scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 105%', end: 'left 55%', scrub: true }
      });
    });
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var card = $('.card[data-chapter="' + chip.getAttribute('data-chap-link') + '"]', sec);
        var st = tween.scrollTrigger;
        if (!card || !st) return;
        var dd = dist() || 1;
        var off = Math.min(dd, Math.max(0, card.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft)));
        var y = st.start + (off / dd) * (st.end - st.start);
        if (lenis) lenis.scrollTo(y, { duration: 1.2 }); else window.scrollTo({ top: y, behavior: 'smooth' });
      });
    });
  }

  function impactScene() {
    var sec = $('#impact');
    if (!sec) return;
    var pin = $('.impact__pin', sec);
    var num = $('.impact__from', sec), yr = $('.impact__year', sec), meter = $('.impact__meter i', sec);
    sec.classList.add('is-morph');
    var col = G.utils.interpolate('#B41830', '#F0A83C');
    var glow = G.utils.interpolate('rgba(180,24,48,0.45)', 'rgba(240,168,60,0.35)');
    var o = { v: 64.2, y: 2018 };
    G.set(meter, { scaleX: 1 });
    var tl = G.timeline({
      scrollTrigger: { trigger: pin, pin: true, start: 'top top', end: '+=170%', scrub: 0.6 }
    });
    tl.to({}, { duration: 0.15 })
      .to(o, {
        v: 3.2, y: 2025, duration: 1, ease: 'power2.inOut',
        onUpdate: function () {
          var p = this.progress();
          num.textContent = o.v.toFixed(1) + '%';
          yr.textContent = Math.round(o.y);
          num.style.color = col(p);
          num.style.textShadow = '0 0 90px ' + glow(p);
          num.style.fontWeight = String(Math.round(900 - 600 * p));
        }
      })
      .to(num, { scale: 0.66, duration: 1, ease: 'power2.inOut' }, '<')
      .to(meter, { scaleX: 3.2 / 64.2, duration: 1, ease: 'power2.inOut' }, '<')
      .to({}, { duration: 0.25 });

    // Counters
    $$('[data-count]').forEach(function (el) {
      var end = parseFloat(el.getAttribute('data-count'));
      var dec = parseInt(el.getAttribute('data-dec') || '0', 10);
      var pre = el.getAttribute('data-pre') || '', suf = el.getAttribute('data-suf') || '';
      var c = { v: 0 };
      var fmt = function (v) { return pre + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf; };
      el.textContent = fmt(0);
      ST.create({
        trigger: el, start: 'top 88%', once: true,
        onEnter: function () {
          G.to(c, { v: end, duration: 2.2, ease: 'power3.out', onUpdate: function () { el.textContent = fmt(c.v); } });
        }
      });
    });
  }

  function awardsFan(mm) {
    var sec = $('#awards');
    if (!sec) return;
    mm.add('(min-width: 900px)', function () {
      var deck = $('.awards__deck', sec), cards = $$('.award', deck);
      var n = cards.length, c = (n - 1) / 2;
      sec.classList.add('is-fan');
      var spread = function () { return Math.min(205, (window.innerWidth - 380) / n); };
      G.set(cards, { x: 0, y: function (i) { return -i * 3; }, rotation: function (i) { return (i - c) * 1.6; } });
      var tl = G.timeline({
        scrollTrigger: { trigger: sec, pin: true, start: 'top top', end: '+=130%', scrub: 0.8, invalidateOnRefresh: true }
      });
      tl.from(deck, { yPercent: 18, scale: 0.86, duration: 0.35, ease: 'power2.out' })
        .to(cards, {
          x: function (i) { return (i - c) * spread(); },
          y: function (i) { return Math.pow(Math.abs(i - c), 2) * 13; },
          rotation: function (i) { return (i - c) * 7.5; },
          duration: 1, ease: 'power3.out'
        }, 0.1)
        .to({}, { duration: 0.3 });
      return function () { sec.classList.remove('is-fan'); };
    });
    mm.add('(max-width: 899px)', function () {
      $$('.award', sec).forEach(function (card, i) {
        G.from(card, {
          y: 60, rotation: i % 2 ? 5 : -5, opacity: 0, duration: 1, ease: 'expo.out',
          scrollTrigger: { trigger: card, start: 'top 92%', once: true }
        });
      });
    });
  }

  function servicesIn() {
    $$('.bento__row').forEach(function (row) {
      G.from($$('.tile', row), {
        y: 70, opacity: 0, rotate: function (i) { return (i % 2 ? 2 : -2); }, duration: 1.1, ease: 'expo.out', stagger: 0.08,
        scrollTrigger: { trigger: row, start: 'top 90%', once: true }
      });
    });
  }

  function cultureScene() {
    $$('.kinetic__row').forEach(function (row) {
      var dir = parseFloat(row.getAttribute('data-dir')) || -1;
      G.fromTo(row, { xPercent: dir < 0 ? 5 : -40 }, {
        xPercent: dir < 0 ? -40 : 5, ease: 'none',
        scrollTrigger: { trigger: row, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
    $$('[data-speed]').forEach(function (el) {
      var sp = parseFloat(el.getAttribute('data-speed')) || 0;
      G.fromTo(el, { y: function () { return sp * 90; } }, {
        y: function () { return -sp * 90; }, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true }
      });
      var img = $('.collage__frame img', el);
      if (img) {
        G.fromTo(img, { yPercent: -5 }, {
          yPercent: 5, ease: 'none',
          scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true }
        });
      }
    });
    G.fromTo('.collage__frame', { clipPath: 'inset(18% 18% 18% 18% round 22px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 22px)', duration: 1.4, ease: 'expo.out',
      stagger: 0.1, scrollTrigger: { trigger: '.collage', start: 'top 80%', once: true }
    });
    var agong = $('.collage__agong');
    if (agong) G.to(agong, { rotate: 160, ease: 'none', scrollTrigger: { trigger: '.collage', start: 'top bottom', end: 'bottom top', scrub: true } });
    var lake = $('.lake');
    if (lake) {
      G.fromTo('.lake__frame', { clipPath: 'inset(12% 8% 12% 8% round 32px)' }, {
        clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
        scrollTrigger: { trigger: lake, start: 'top 90%', end: 'top 10%', scrub: true }
      });
      G.fromTo('.lake__frame img', { yPercent: -6 }, {
        yPercent: 6, ease: 'none', scrollTrigger: { trigger: lake, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
  }

  function townsScene() {
    var map = $('.map');
    if (!map) return;
    G.fromTo(map, { clipPath: 'inset(16% 16% 16% 16% round 32px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
      scrollTrigger: { trigger: map, start: 'top 92%', end: 'top 35%', scrub: true }
    });
    G.from('.spot', {
      y: 60, opacity: 0, duration: 1.1, ease: 'expo.out',
      scrollTrigger: { trigger: '.atlas', start: 'top 75%', once: true }
    });
  }

  function contactScene() {
    G.from('.contact__lead > :not(.burst-btn)', {
      y: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08,
      scrollTrigger: { trigger: '.contact__lead', start: 'top 88%', once: true }
    });
  }

  /* -------------------------------------------------------
     Fit giant footer word to width
     ------------------------------------------------------- */
  function initFit() {
    var els = $$('[data-fit]');
    function fit() {
      els.forEach(function (el) {
        el.style.fontSize = '100px';
        var w = el.getBoundingClientRect().width;
        var target = el.parentElement.clientWidth * 0.96;
        if (w > 0) el.style.fontSize = (100 * target / w).toFixed(2) + 'px';
      });
      if (hasG) ST.refresh();
    }
    fontsReady(3000).then(fit);
    window.addEventListener('resize', debounce(fit, 250));
  }

  // SOAR letters (each filled with Lanao tapestry) rise in one by one.
  function footerScene() {
    var letters = $$('.footer__word > span');
    if (!letters.length) return;
    G.from(letters, {
      yPercent: 105, rotate: function (i) { return (i % 2 ? -8 : 8); }, duration: 1.3, ease: 'expo.out', stagger: 0.09,
      scrollTrigger: { trigger: '.footer__giant', start: 'top 92%', once: true }
    });
  }

  function ribbons() {
    var tracks = $$('.ribbon__track');
    if (!tracks.length) return;
    var tweens = tracks.map(function (tr, i) {
      tr.style.animation = 'none';
      return i % 2
        ? G.fromTo(tr, { xPercent: -50 }, { xPercent: 0, ease: 'none', duration: 34, repeat: -1 })
        : G.to(tr, { xPercent: -50, ease: 'none', duration: 34, repeat: -1 });
    });
    var boost = 1;
    ST.create({
      start: 0, end: 'max',
      onUpdate: function (self) { boost = Math.max(boost, Math.min(7, 1 + Math.abs(self.getVelocity()) / 260)); }
    });
    G.ticker.add(function () {
      boost += (1 - boost) * 0.05;
      tweens.forEach(function (t) { t.timeScale(boost); });
    });
  }

  // Background crossfade + cursor color per section. Created LAST so
  // pin spacers already exist and positions are correct.
  function bgCrossfade() {
    var bg = $('.bgfx');
    var secs = $$('[data-bg]');
    if (!bg || !secs.length) return;
    root.classList.add('js-bg');
    G.set(bg, { backgroundColor: secs[0].getAttribute('data-bg') });
    setCursorColor(secs[0].getAttribute('data-accent') || '#F0A83C');
    secs.forEach(function (s) {
      var trig = (s.parentElement && s.parentElement.classList.contains('pin-spacer')) ? s.parentElement : s;
      ST.create({
        trigger: trig, start: 'top 55%', end: 'bottom 55%',
        onToggle: function (self) {
          if (!self.isActive) return;
          G.to(bg, { backgroundColor: s.getAttribute('data-bg'), duration: reduced ? 0.01 : 0.9, ease: 'power2.out', overwrite: true });
          setCursorColor(s.getAttribute('data-accent') || '#F0A83C');
        }
      });
    });
  }

  /* =======================================================
     Boot
     ======================================================= */
  function boot() {
    initClock();
    initHeader();
    initAnchors();
    particles = initParticles();
    initTowns();
    initAtlas();
    initAwards();
    initCursor();
    initMagnetic();
    initTilt();
    initFit();

    if (!hasG) {
      // No GSAP: show everything immediately.
      var pl = $('.preloader'); if (pl && pl.parentNode) pl.parentNode.removeChild(pl);
      root.classList.add('is-loaded');
      if (particles) particles.start();
      return;
    }

    initLenis();
    var mm = G.matchMedia();

    // The preloader starts right away; scroll scenes are built once the
    // display font is ready (so SplitText measures real lines).
    runPreloader(function () {
      if (particles && reduced) particles.start();
      fontsReady(3000).then(function () { ST.refresh(); });
    });

    fontsReady(1800).then(function () {
      if (!reduced) {
        splitReveals();
        manifesto();
        heroScroll();
        worksGallery();
        impactScene();
        awardsFan(mm);
        servicesIn();
        cultureScene();
        townsScene();
        contactScene();
        footerScene();
        ribbons();
      }
      bgCrossfade();
      ST.refresh();
    });
    // Safety: make sure the particles start even if the timeline is interrupted.
    setTimeout(function () { if (particles) particles.start(); }, 6000);
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
