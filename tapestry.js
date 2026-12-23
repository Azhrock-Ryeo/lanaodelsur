/* =========================================================
   Lanao Tapestry: a tiny, dependency-free langkit weaver.
   Builds Maranao-woven bands (lozenges with nested diamonds,
   zigzags, stepped pyramids, crosses, dots, border stripes)
   on a pixel "thread" grid and renders them as crisp SVG.

   Every cell is one woven thread-crossing. Rows are run-length
   encoded into <rect>s, one tile per band, then repeated with
   <use> so marquee loops are seamless.

   Usage (auto): <div data-tapestry="amber|crimson|footer">
   API: window.LanaoTapestry.{ build, mount, get, palettes, recipes, mix }
   ========================================================= */
(function () {
  'use strict';
  var d = document;
  var NS = 'http://www.w3.org/2000/svg';
  var uid = 0;

  /* ---------- colour helpers (tints/shades of a colour already in place) ---------- */
  function hex2rgb(h) { var n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgb2hex(c) { return '#' + c.map(function (v) { v = Math.round(v); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  function mix(a, b, t) { var x = hex2rgb(a), y = hex2rgb(b); return rgb2hex([0, 1, 2].map(function (i) { return x[i] + (y[i] - x[i]) * t; })); }

  /* ---------- seeded RNG (mulberry32) ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- palettes: ONLY colours already present where each band lives ---------- */
  var AMBER = '#F0A83C', INK = '#0B0B0F';
  var CRIMSON = '#B41830', CREAM = '#FFF6E8';
  var palettes = {
    // Hero ribbon: its amber ground + its ink lettering, and tints/shades of those two.
    amber: { bg: AMBER, ink: INK, deep: mix(AMBER, INK, 0.42), shade: mix(AMBER, INK, 0.2), tint: mix(AMBER, '#FFFFFF', 0.4) },
    // Crimson ribbon: its crimson ground + its cream lettering, and tints/shades of those two.
    crimson: { bg: CRIMSON, ink: CREAM, deep: mix(CRIMSON, INK, 0.38), shade: mix(CRIMSON, INK, 0.18), tint: mix(CRIMSON, CREAM, 0.45) },
    // Footer: the four SOAR wordmark letters exactly as rendered (S is overridden to #2466CC) on the footer's #0B0B0F.
    footer: { bg: INK, s: '#2466CC', o: '#0C789C', a: '#E46024', r: '#B41830' }
  };

  /* ---------- motif painters: write colour keys into a band grid ---------- */
  // g: array of rows (Array of keys or null), W: tile width in cells, h: band height
  function band(W, h) { var g = []; for (var y = 0; y < h; y++) { g.push(new Array(W).fill(null)); } return g; }
  function put(g, x, y, k) { if (k == null || y < 0 || y >= g.length) return; var W = g[0].length; g[y][((x % W) + W) % W] = k; }
  function rel(x, p) { var m = ((x % p) + p) % p; return m - Math.floor(p / 2); } // signed offset to the period centre
  function pick(list, i) { return list[((i % list.length) + list.length) % list.length]; }

  var motifs = {
    // solid border stripe
    stripe: function (g, o) { for (var y = 0; y < g.length; y++) for (var x = 0; x < g[0].length; x++) put(g, x, y, o.c); },

    // thread texture: alternating checker (tabby weave)
    checker: function (g, o) {
      var s = o.size || 1;
      for (var y = 0; y < g.length; y++) for (var x = 0; x < g[0].length; x++) {
        put(g, x, y, ((Math.floor(x / s) + Math.floor(y / s)) % 2) ? o.c2 : o.c);
      }
    },

    // dotted row (single threads floated every p cells)
    dots: function (g, o) {
      var p = o.p || 4, s = o.s || 1, off = o.off || 0, h = g.length, y0 = Math.floor((h - s) / 2);
      for (var x = 0; x < g[0].length; x++) {
        var m = ((x - off) % p + p) % p;
        if (m < s) for (var y = 0; y < s; y++) put(g, x, y0 + y, pick(o.cs || [o.c], Math.floor((x - off) / p)));
      }
    },

    // zigzag / chevron row; slope 1 so it steps like a float weave
    zigzag: function (g, o) {
      var t = o.t || 1, h = g.length, amp = h - t - (o.c2 ? t + 1 : 0), p = o.p || amp * 2;
      for (var x = 0; x < g[0].length; x++) {
        var m = ((x + (o.off || 0)) % p + p) % p, half = p / 2;
        var yv = Math.round((m < half ? m : p - m) * amp / half);
        if (o.flip) yv = amp - yv;
        for (var k = 0; k < t; k++) put(g, x, yv + k, o.c);
        if (o.c2) for (var k2 = 0; k2 < t; k2++) put(g, x, yv + t + 1 + k2, o.c2);
      }
    },

    // stepped triangles (pyramids / tumpal), optionally with a nested inner triangle
    steps: function (g, o) {
      var h = g.length, p = o.p || h * 2, st = o.step || 1, off = o.off || 0, ig = o.innerGap || 2;
      for (var x = 0; x < g[0].length; x++) {
        var m = ((x - off) % p + p) % p, dx = Math.abs(m - (p - 1) / 2); // symmetric about the period centre
        var idx = Math.floor((x - off) / p);
        for (var y = 0; y < h; y++) {
          var row = o.down ? (h - 1 - y) : y;                        // row counted from the apex
          var hw = (Math.floor(row / st) + 1) * st * (p - 2) / (2 * h); // stepped half-width, 2-cell gap at the base
          if (dx <= hw) {
            var inner = o.inner && dx <= hw - ig && row >= ig;
            put(g, x, y, inner ? o.inner : pick(o.cs || [o.c], idx));
          }
        }
      }
    },

    // small crosses (plus) alternating with single dots
    crosses: function (g, o) {
      var h = g.length, cy = Math.floor(h / 2), p = o.p || 8, arm = o.arm || 1;
      for (var x = 0; x < g[0].length; x++) {
        var dx = rel(x, p), i = Math.floor(x / p), k = pick(o.cs || [o.c], i);
        for (var y = 0; y < h; y++) {
          var dy = y - cy;
          if ((dx === 0 && Math.abs(dy) <= arm) || (dy === 0 && Math.abs(dx) <= arm)) put(g, x, y, k);
          else if (o.dot && Math.abs(dx) === Math.floor(p / 2) && dy === 0) put(g, x, y, o.dot);
        }
      }
    },

    // the langkit lozenge: stepped diamonds with nested rings, an interlocking
    // small diamond between each pair, and stepped half-diamonds on the edges
    diamonds: function (g, o) {
      var h = g.length, r = (h - 1) / 2, cy = r, p = o.p || h + 3;
      var sets = o.rings;                   // array of ring arrays (alternated per lozenge)
      for (var x = 0; x < g[0].length; x++) {
        var dx = rel(x, p), i = Math.floor(x / p), rings = pick(sets, i);
        var dx2 = rel(x + Math.floor(p / 2), p);
        for (var y = 0; y < h; y++) {
          var dy = Math.abs(y - cy), dd = Math.abs(dx) + dy;
          if (dd <= r) {
            var ring = Math.floor(r - dd);
            put(g, x, y, ring < rings.length ? rings[ring] : rings[rings.length - 1 - ((ring - rings.length) % 2)]);
          } else if (o.between) {
            var b = o.between, d2 = Math.abs(dx2) + dy;
            if (d2 <= b.r) put(g, x, y, (Math.floor(b.r - d2) % 2) ? (b.c2 || null) : b.c);
            else if (b.edge) {
              var e = Math.min(Math.abs(dx2) + y, Math.abs(dx2) + (h - 1 - y));
              if (e <= b.edge) put(g, x, y, b.ec || b.c);
            }
          }
        }
      }
    }
  };

  /* ---------- recipes: each band gets its own row recipe (seeded variety) ---------- */
  // Each row: [motif, height, options]; options use palette keys, resolved at build.
  var recipes = {
    amber: { W: 96, seed: 1959, rows: [
      ['stripe', 1, { c: 'ink' }],
      ['dots', 1, { p: 4, c: 'deep', off: 1 }],
      ['steps', 3, { p: 8, cs: ['ink', 'deep'] }],
      ['diamonds', 11, { p: 16, rings: [['ink', null, 'deep', 'tint', 'ink', 'tint'], ['ink', null, 'shade', 'ink', 'tint', 'ink']],
        between: { r: 2, c: 'ink', c2: 'tint', edge: 2, ec: 'shade' } }],
      ['steps', 3, { p: 8, cs: ['deep', 'ink'], down: true, off: 4 }],
      ['dots', 1, { p: 4, c: 'deep', off: 3 }],
      ['stripe', 1, { c: 'ink' }]
    ] },
    crimson: { W: 96, seed: 2026, rows: [
      ['stripe', 1, { c: 'ink' }],
      ['checker', 2, { c: 'deep', c2: 'shade' }],
      ['zigzag', 3, { p: 4, c: 'ink' }],
      ['diamonds', 9, { p: 12, rings: [['ink', null, 'tint', 'ink', 'deep'], ['tint', null, 'ink', 'deep', 'ink']],
        between: { r: 1, c: 'ink', edge: 1, ec: 'deep' } }],
      ['zigzag', 3, { p: 4, c: 'ink', flip: true }],
      ['checker', 2, { c: 'shade', c2: 'deep' }],
      ['stripe', 1, { c: 'ink' }]
    ] },
    // Footer: a malong panel. Stacked langkit rows, mirrored around a grand lozenge band.
    footer: { W: 120, seed: 1940, rows: [
      ['stripe', 2, { c: 's' }],
      ['gap', 1],
      ['dots', 1, { p: 4, cs: ['o', 'a', 'r', 'a', 's', 'a'] }],
      ['gap', 1],
      ['steps', 5, { p: 10, cs: ['a', 'r'], inner: 'o', innerGap: 2 }],
      ['stripe', 1, { c: 'r' }],
      ['gap', 1],
      ['zigzag', 7, { p: 8, t: 1, c: 'o', c2: 's' }],
      ['gap', 1],
      ['diamonds', 13, { p: 20, rings: [['s', null, 'o', 'a', null, 'r', 'a'], ['r', null, 'a', 's', null, 'o', 's']],
        between: { r: 3, c: 'a', c2: 'r', edge: 3, ec: 'o' } }],
      ['gap', 1],
      ['crosses', 5, { p: 10, arm: 2, cs: ['a', 'o', 'r', 's', 'o', 'r'], dot: 's' }],
      ['gap', 1],
      ['stripe', 1, { c: 'a' }],
      ['checker', 2, { c: 'r', c2: null }],
      ['stripe', 1, { c: 'a' }],
      ['gap', 1],
      ['diamonds', 21, { p: 30, rings: [['a', null, 'r', 's', null, 'o', 'a', null, 'r', 's', 'a'], ['o', null, 's', 'a', null, 'r', 'o', null, 'a', 'r', 's']],
        between: { r: 6, c: 's', c2: 'o', edge: 5, ec: 'r' } }],
      ['gap', 1],
      ['stripe', 1, { c: 'a' }],
      ['checker', 2, { c: null, c2: 'r' }],
      ['stripe', 1, { c: 'a' }],
      ['gap', 1],
      ['crosses', 5, { p: 10, arm: 2, cs: ['r', 'o', 'a', 'o', 's', 'a'], dot: 's' }],
      ['gap', 1],
      ['diamonds', 13, { p: 20, rings: [['r', null, 'a', 's', null, 'o', 's'], ['s', null, 'o', 'a', null, 'r', 'a']],
        between: { r: 3, c: 'a', c2: 'r', edge: 3, ec: 'o' } }],
      ['gap', 1],
      ['zigzag', 7, { p: 8, t: 1, c: 's', c2: 'o', flip: true }],
      ['gap', 1],
      ['stripe', 1, { c: 'r' }],
      ['steps', 5, { p: 10, cs: ['r', 'a'], inner: 'o', innerGap: 2, down: true, off: 5 }],
      ['gap', 1],
      ['dots', 1, { p: 4, cs: ['a', 'r', 'a', 'o', 'a', 's'], off: 2 }],
      ['gap', 1],
      ['stripe', 2, { c: 's' }]
    ] }
  };

  function resolve(o, pal) {
    var out = {};
    for (var k in o) {
      var v = o[k];
      if (typeof v === 'string' && pal[v]) out[k] = pal[v];
      else if (Array.isArray(v)) out[k] = v.map(function (e) { return Array.isArray(e) ? e.map(function (q) { return q == null ? null : (pal[q] || q); }) : (e == null ? null : (pal[e] || e)); });
      else if (v && typeof v === 'object') out[k] = resolve(v, pal);
      else out[k] = (v === null) ? null : v;
    }
    return out;
  }

  // Seeded variety: rotate each multi-colour list by a seeded amount so
  // every band (and every rebuild) is the same, yet no two bands match.
  function vary(o, rand) {
    if (o.cs) { var n = Math.floor(rand() * o.cs.length), cs = o.cs.slice(); o.cs = cs.slice(n).concat(cs.slice(0, n)); }
    if (o.rings && rand() > 0.5) o.rings = o.rings.slice().reverse();
    return o;
  }

  /* ---------- build: palette + recipe -> bands of RLE rects ---------- */
  function build(name, overrides) {
    var rec = recipes[name], pal = palettes[name];
    if (overrides) { rec = overrides.recipe || rec; pal = overrides.palette || pal; }
    var rand = rng(rec.seed || 1), W = rec.W, y0 = 0, bands = [];
    rec.rows.forEach(function (row, ri) {
      var type = row[0], h = row[1];
      var g = band(W, h);
      if (type !== 'gap') motifs[type](g, vary(resolve(row[2] || {}, pal), rand));
      var rects = [];
      for (var y = 0; y < h; y++) {
        var x = 0;
        while (x < W) {
          var k = g[y][x];
          if (k == null) { x++; continue; }
          var s = x; while (x < W && g[y][x] === k) x++;
          rects.push([s, y0 + y, x - s, k]);
        }
      }
      bands.push({ type: type, y: y0, h: h, rects: rects, i: ri });
      y0 += h;
    });
    return { W: W, H: y0, bg: pal.bg, bands: bands };
  }

  function el(tag, attrs) { var n = d.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function tileGroup(band, id) {
    var gEl = el('g', { id: id });
    band.rects.forEach(function (r) { gEl.appendChild(el('rect', { x: r[0], y: r[1], width: r[2], height: 1, fill: r[3] })); });
    return gEl;
  }

  /* ---------- ribbon: seamless marquee strip ---------- */
  function cellFor(kind) {
    var w = window.innerWidth || 1280;
    if (kind === 'footer') return w < 600 ? 3 : w < 1700 ? 4 : 5;
    return w < 768 ? 3 : 4;
  }

  function mountRibbon(host, name) {
    var t = build(name), cell = cellFor('ribbon'), pre = 'tp' + (++uid);
    var span = t.W * cell;
    var need = Math.max(window.innerWidth || 1280, (window.screen && window.screen.width) || 0) * 1.25;
    var K = Math.max(2, Math.ceil(need / span)); // tiles per half
    var VW = t.W * K * 2;
    var svg = el('svg', { viewBox: '0 0 ' + VW + ' ' + t.H, width: VW * cell, height: t.H * cell,
      'shape-rendering': 'crispEdges', preserveAspectRatio: 'none', focusable: 'false', 'aria-hidden': 'true', class: 'tapestry tapestry--ribbon' });
    var defs = el('defs', {}), tile = el('g', { id: pre + '-t' });
    tile.appendChild(el('rect', { x: 0, y: 0, width: t.W, height: t.H, fill: t.bg }));
    t.bands.forEach(function (b) { b.rects.forEach(function (r) { tile.appendChild(el('rect', { x: r[0], y: r[1], width: r[2], height: 1, fill: r[3] })); }); });
    defs.appendChild(tile); svg.appendChild(defs);
    for (var k = 0; k < K * 2; k++) svg.appendChild(el('use', { href: '#' + pre + '-t', x: k * t.W, y: 0 }));
    host.innerHTML = '';
    host.appendChild(svg);
    host.style.setProperty('--tp-h', (t.H * cell) + 'px');
    return { kind: 'ribbon', host: host, svg: svg, cell: cell, K: K };
  }

  /* ---------- footer: giant malong panel that weaves in row by row ---------- */
  function mountPanel(host, name) {
    var t = build(name), cell = cellFor('footer'), pre = 'tp' + (++uid);
    var cw = host.clientWidth || window.innerWidth || 1280;
    var VW = Math.ceil(cw / cell);
    var svg = el('svg', { viewBox: '0 0 ' + VW + ' ' + t.H, width: '100%', height: t.H * cell,
      'shape-rendering': 'crispEdges', preserveAspectRatio: 'xMidYMid slice', focusable: 'false', 'aria-hidden': 'true', class: 'tapestry tapestry--panel' });
    svg.style.setProperty('--tw', t.W);
    var defs = el('defs', {});
    svg.appendChild(defs);
    // centre one lozenge on the panel, plus a spare tile either side for the drift
    var ox = Math.round(VW / 2 - t.W / 2), first = ox - Math.ceil((ox + t.W) / t.W) * t.W;
    var clips = [], rows = [];
    t.bands.forEach(function (b, i) {
      if (!b.rects.length) return;
      var tid = pre + '-b' + i, cid = pre + '-c' + i;
      defs.appendChild(tileGroup(b, tid));
      var cp = el('clipPath', { id: cid, clipPathUnits: 'objectBoundingBox' });
      var cr = el('rect', { x: 0, y: 0, width: 1, height: 1 });
      cp.appendChild(cr); defs.appendChild(cp);
      var outer = el('g', { 'clip-path': 'url(#' + cid + ')', class: 'tp-row' });
      var inner = el('g', { class: 'tp-drift' + (b.type === 'stripe' || b.type === 'checker' ? '' : (i % 2 ? ' tp-drift--r' : ' tp-drift--l')) });
      inner.style.setProperty('--dur', (90 + (i % 5) * 18) + 's');
      for (var x = first; x < VW + t.W; x += t.W) inner.appendChild(el('use', { href: '#' + tid, x: x, y: 0 }));
      outer.appendChild(inner); svg.appendChild(outer);
      clips.push(cr); rows.push(outer);
    });
    host.innerHTML = '';
    host.appendChild(svg);
    return { kind: 'panel', host: host, svg: svg, cell: cell, clips: clips, rows: rows, VW: VW };
  }

  var registry = [];
  function mount(host) {
    var name = host.getAttribute('data-tapestry');
    if (!palettes[name]) return null;
    var inst = (name === 'footer') ? mountPanel(host, name) : mountRibbon(host, name);
    inst.name = name;
    registry = registry.filter(function (r) { return r.host !== host; });
    registry.push(inst);
    try { host.dispatchEvent(new CustomEvent('tapestry:build', { detail: inst })); } catch (e) {}
    return inst;
  }
  function get(host) { for (var i = 0; i < registry.length; i++) if (registry[i].host === host) return registry[i]; return null; }

  function mountAll() { Array.prototype.forEach.call(d.querySelectorAll('[data-tapestry]'), mount); }

  // Rebuild only when the thread size changes, or a panel/ribbon no longer covers the width.
  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      registry.slice().forEach(function (inst) {
        if (inst.kind === 'ribbon') {
          var span = inst.svg.width.baseVal.value / 2;
          if (cellFor('ribbon') !== inst.cell || span < (window.innerWidth || 0) * 1.15) mount(inst.host);
        } else if (cellFor('footer') !== inst.cell || Math.abs(Math.ceil(inst.host.clientWidth / inst.cell) - inst.VW) > 1) {
          var woven = inst.host.classList.contains('is-woven');
          mount(inst.host);
          if (woven) inst.host.classList.add('is-woven');
        }
      });
    }, 200);
  });


  /* ---------- letter fill: the footer weave recoloured from ONE letter colour ---------- */
  function letterPalette(c) {
    return { bg: c, s: mix(c, INK, 0.55), o: mix(c, '#FFFFFF', 0.45), a: mix(c, INK, 0.8), r: mix(c, INK, 0.28) };
  }
  function fillURL(c) {
    var t = build('footer', { palette: letterPalette(c) });
    var out = ['<svg xmlns="' + NS + '" viewBox="0 0 ' + t.W + ' ' + t.H + '" width="' + t.W + '" height="' + t.H + '" shape-rendering="crispEdges">',
      '<rect width="' + t.W + '" height="' + t.H + '" fill="' + t.bg + '"/>'];
    t.bands.forEach(function (b) { b.rects.forEach(function (r) { out.push('<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="1" fill="' + r[3] + '"/>'); }); });
    out.push('</svg>');
    return { url: 'url("data:image/svg+xml,' + encodeURIComponent(out.join('')) + '")', W: t.W, H: t.H };
  }
  function fillAll() {
    Array.prototype.forEach.call(d.querySelectorAll('[data-tapestry-fill]'), function (n, i) {
      var f = fillURL(n.getAttribute('data-tapestry-fill'));
      var h = 1.2, w = h * f.W / f.H;
      n.style.setProperty('--fill', f.url);
      n.style.setProperty('--tile-h', h + 'em');
      n.style.setProperty('--tile-w', w.toFixed(4) + 'em');
      n.style.setProperty('--steps', f.W);
      n.style.setProperty('--dur', (54 + i * 9) + 's');
      n.classList.add('is-filled');
    });
  }

  window.LanaoTapestry = { build: build, mount: mount, mountAll: mountAll, get: get, palettes: palettes, recipes: recipes, motifs: motifs, mix: mix, fillURL: fillURL, fillAll: fillAll };

  function boot() { mountAll(); fillAll(); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
