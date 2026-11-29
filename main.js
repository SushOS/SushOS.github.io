/* Sushant Ravva. One IIFE: rig solver, film, court, experience visuals, observers, menu. No dependencies.
   If boot throws, html.motion is removed so the static layout shows everything. */
try { (function () {
  'use strict';
  var d = document, root = d.documentElement, W = window, M = Math;
  function $(s, c) { return (c || d).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || d).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function S(t) { return t * t * (3 - 2 * t); }
  function ramp(x, a, b) { return S(clamp((x - a) / (b - a), 0, 1)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ---------- Rig solver. Units: fractions of figure height; x forward, y up. ---------- */
  var RAD = M.PI / 180, LEG = 0.455;
  /* u, lean, head tilt, R shoulder, R elbow, L shoulder, L elbow (degrees) */
  var KEYS = [
    [0, 0, 0, 2, 8, -2, 8],
    [0.22, 5, 0, -20, 20, 22, 28],
    [0.48, 5, 0, 22, 28, -20, 20],
    [0.68, 0, 0, 2, 8, -2, 8],
    [1, -2, -6, 165, 12, -4, 10]
  ];
  var ch = new Float32Array(7);
  function swing(u, a, b) { return clamp((u - a) / (b - a), 0, 1); }
  function amber(t) { return clamp(6 * t * (1 - t), 0, 1); }
  function arm(o, i, a, e) {
    o[i] = o[2] + 0.15 * M.sin(a); o[i + 1] = o[3] - 0.15 * M.cos(a);
    o[i + 2] = o[i] + 0.14 * M.sin(a + e); o[i + 3] = o[i + 1] - 0.14 * M.cos(a + e);
  }
  /* Two-bone IK, knee always forward. */
  function leg(o, i, ax, ay) {
    var vx = ax - o[0], vy = ay - o[1], len = M.sqrt(vx * vx + vy * vy) || 1;
    var al = M.acos(M.min(len, 0.459) / 0.46), c = M.cos(al), s = M.sin(al);
    vx /= len; vy /= len;
    o[i] = o[0] + 0.23 * (vx * c - vy * s); o[i + 1] = o[1] + 0.23 * (vx * s + vy * c);
    o[i + 2] = ax; o[i + 3] = ay;
  }
  function reach(fx, lift, rootX) { return lift + M.sqrt(M.max(0, LEG * LEG - (fx - rootX) * (fx - rootX))); }
  /* Joints as x,y pairs: 0 pelvis, 2 shoulder, 4 neck, 6 head, 8 R elbow, 10 R wrist, 12 L elbow,
     14 L wrist, 16 R knee, 18 R ankle, 20 L knee, 22 L ankle. [24] head angle,
     [26..28] amber weight for near leg, far leg, right arm. */
  function solve(u, tilt, o) {
    var i = 0, k, a, b, t;
    while (i < 3 && u > KEYS[i + 1][0]) i++;
    a = KEYS[i]; b = KEYS[i + 1];
    t = S(clamp((u - a[0]) / (b[0] - a[0]), 0, 1));
    for (k = 1; k < 7; k++) ch[k] = lerp(a[k], b[k], t) * RAD;
    var rootX = 0.68 * S(clamp(u / 0.68, 0, 1));
    var t1 = swing(u, 0.02, 0.22), t2 = swing(u, 0.24, 0.48), t3 = swing(u, 0.5, 0.68), tr = u < 0.5 ? t1 : t3;
    var rx = u < 0.5 ? 0.34 * S(t1) : lerp(0.34, 0.68, S(t3)), rl = 0.2 * tr * (1 - tr);
    var lx = 0.68 * S(t2), ll = 0.2 * t2 * (1 - t2);
    var hip = M.min(LEG, reach(rx, rl, rootX), reach(lx, ll, rootX));
    var lean = ch[1], ha = lean + ch[2] + tilt;
    o[0] = rootX; o[1] = 0.04 + hip;
    o[2] = o[0] + 0.3 * M.sin(lean); o[3] = o[1] + 0.3 * M.cos(lean);
    o[4] = o[2] + 0.04 * M.sin(lean); o[5] = o[3] + 0.04 * M.cos(lean);
    o[6] = o[4] + 0.065 * M.sin(ha); o[7] = o[5] + 0.065 * M.cos(ha);
    arm(o, 8, ch[3], ch[4]); arm(o, 12, ch[5], ch[6]);
    leg(o, 16, rx, 0.04 + rl); leg(o, 20, lx, 0.04 + ll);
    o[24] = ha; o[26] = amber(tr); o[27] = amber(t2); o[28] = amber(swing(u, 0.68, 1));
    return o;
  }

  /* ---------- Elements and state ---------- */
  var film = $('.film'), track = $('.track'), stage = $('.stage'), canvas = $('.stage-canvas'),
    hero = $('.hero'), cta = $('.hero-cta'), seq = $('.seq'), anchor = $('#motion'), sentence = $('.sentence'),
    words = $$('.w', sentence), tws = $$('.tw', sentence), wts = $$('.wt', sentence), tiles = $$('.unk', sentence),
    gloss = $('.gloss'), sweep = $('.sweep'), caps = $$('.captions li'), foot = $('.footnote'), rail = $('.rail'), railFill = $('.rail-fill'),
    court = $('.court'), cPred = $('.c-pred'), cRing = $('.c-ring'), cPlayer = $('.c-player'), cShut = $('.c-shuttle'),
    head = $('.site-head'), menu = $('.menu'), robot = $('.robot');
  var touched = [hero, sentence, gloss, sweep, foot, rail, railFill].concat(words, wts, tiles, caps), courtEls = [cPred, cRing, cPlayer, cShut];
  /* Height of the small viewport (svh). Unlike innerHeight it does not change when a mobile URL bar collapses. */
  var probe = d.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  d.body.appendChild(probe);
  var mqMotion = W.matchMedia('(prefers-reduced-motion: no-preference)'), mqWide = W.matchMedia('(min-width: 900px)');
  var pinned = false, wide = false, filmOn = false, courtOn = false, heroOff = false, raf = 0, last = 0, queued = 0;
  var sy = W.scrollY, vh = W.innerHeight, filmTop = 0, D = 1, ps = -1, drawn = -1, courtTop = 0, cq = -1;
  var ctx = null, dpr = 1, Wd = 0, Hs = 0, H = 0, x0 = 0, gy = 0, qx = 0, qy = 0;

  var ON = '#F5F5F2', OUT = '#FFA94D', IN = '#7CC4FF', INK = '#0A0A0C', LINE = 'rgba(255,255,255,0.12)';
  var NONE = [], DASH = [5, 7], TAU = M.PI * 2;
  var ARM_R = [2, 8, 10], ARM_L = [2, 12, 14], LEG_R = [0, 16, 18], LEG_L = [0, 20, 22], SPINE = [0, 2, 4], TORSO = [0, 2], RINGS = [0, 2, 8, 16, 18];
  var CAP = [0.07, 0.18, 0.3, 0.42, 0.58, 1], FIRST = [0, 2, 4, 5], STAMP_U = [0, 0.11, 0.22, 0.35, 0.48, 0.58];
  var wg = words.map(function (w) { return w.getAttribute('data-g') - 1; });
  var tIdx = tws.map(function (w) { return words.indexOf(w); });
  var live = new Float32Array(30), k4 = solve(1, 0, new Float32Array(30));
  var stamps = STAMP_U.map(function (u) { return solve(u, 0, new Float32Array(30)); });
  var arc = new Float32Array(48), src = new Float32Array(8), em = new Float32Array(4), dim = new Float32Array(4), uv = [-1, -1, -1, -1];
  var wl = [], wtop = [], ww = [], wh = [], fits = [];
  var DST = new Float32Array([0.3675, -0.02, 0.51, 0, 0.68, -0.035, 0, 0]);
  (function () {
    for (var k = 0; k < 24; k++) { solve(0.68 + 0.32 * k / 23, 0, live); arc[k * 2] = live[10]; arc[k * 2 + 1] = live[11]; }
    DST[6] = arc[24]; DST[7] = arc[25];
  })();

  /* Cached style writers: touch the DOM only when a value changes. */
  function op(el, v) { v = M.round(v * 500) / 500; if (el._o !== v) { el._o = v; el.style.opacity = v; } }
  function ty(el, v) { v = M.round(v * 10) / 10; if (el._y !== v) { el._y = v; el.style.transform = v ? 'translateY(' + v + 'px)' : 'none'; } }
  function tf(el, key, s) { if (el._t !== key) { el._t = key; el.style.transform = s; } }

  /* ---------- Canvas ---------- */
  function trace(o, ix, far, toe) {
    var dx = far ? 0.02 : 0, dy = far ? 0.006 : 0, i, j;
    for (i = 0; i < ix.length; i++) {
      j = ix[i];
      if (i) ctx.lineTo(x0 + (o[j] + dx) * H, gy - (o[j + 1] + dy) * H);
      else ctx.moveTo(x0 + (o[j] + dx) * H, gy - (o[j + 1] + dy) * H);
    }
    if (toe) ctx.lineTo(x0 + (o[j] + dx + 0.075) * H, gy - (o[j + 1] + dy - 0.04) * H);
  }
  function line(xa, ya, xb, yb) { ctx.moveTo(x0 + xa * H, gy - ya * H); ctx.lineTo(x0 + xb * H, gy - yb * H); }
  function stroke(color, alpha, dash) {
    if (alpha < 0.004) return;
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.setLineDash(dash ? DASH : NONE); ctx.stroke();
  }
  function headShape(o, solid) {
    var w = 0.095 * H, h = 0.13 * H, r = w / 2;
    ctx.translate(x0 + o[6] * H, gy - o[7] * H); ctx.rotate(o[24]);
    ctx.beginPath(); ctx.arc(0, r - h / 2, r, M.PI, 0); ctx.arc(0, h / 2 - r, r, 0, M.PI); ctx.closePath();
    if (solid) { ctx.fillStyle = INK; ctx.fill(); }
    ctx.lineWidth = M.max(1.5, 0.012 * H); ctx.stroke();
    if (solid) { ctx.globalAlpha *= 0.6; ctx.beginPath(); ctx.moveTo(0, -0.013 * H); ctx.lineTo(r, -0.013 * H); ctx.stroke(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  /* Ghosts and stamps: one path, so overlapping bones do not stack alpha. */
  function ghost(o, color, alpha) {
    if (alpha < 0.004) return;
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = 0.02 * H;
    ctx.beginPath(); trace(o, ARM_L, 1); trace(o, LEG_L, 1, 1); trace(o, SPINE); trace(o, ARM_R); trace(o, LEG_R, 0, 1); ctx.stroke();
    headShape(o, 0);
  }
  function overlay(o, ix, far, toe, alpha) {
    if (alpha < 0.004) return;
    ctx.globalAlpha = alpha; ctx.strokeStyle = OUT; ctx.beginPath(); trace(o, ix, far, toe); ctx.stroke(); ctx.strokeStyle = ON;
  }
  function figure(o, a) {
    var lw = 0.02 * H, i, j;
    ctx.setLineDash(NONE); ctx.strokeStyle = ON; ctx.lineWidth = lw;
    ctx.globalAlpha = a * 0.45; ctx.beginPath(); trace(o, ARM_L, 1); trace(o, LEG_L, 1, 1); ctx.stroke();
    overlay(o, LEG_L, 1, 1, a * 0.45 * o[27]);
    ctx.globalAlpha = a * 0.14; ctx.lineWidth = 0.07 * H; ctx.beginPath(); trace(o, TORSO); ctx.stroke();
    ctx.globalAlpha = a; ctx.lineWidth = lw; ctx.beginPath(); trace(o, SPINE); trace(o, ARM_R); trace(o, LEG_R, 0, 1); ctx.stroke();
    overlay(o, LEG_R, 0, 1, a * o[26]); overlay(o, ARM_R, 0, 0, a * o[28]);
    ctx.globalAlpha = a; headShape(o, 1);
    ctx.globalAlpha = a; ctx.lineWidth = 1.5; ctx.fillStyle = INK; ctx.beginPath();
    for (i = 0; i < RINGS.length; i++) {
      j = RINGS[i];
      ctx.moveTo(x0 + o[j] * H + 0.016 * H, gy - o[j + 1] * H); ctx.arc(x0 + o[j] * H, gy - o[j + 1] * H, 0.016 * H, 0, TAU);
    }
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = o[28] > 0.5 ? OUT : ON; ctx.beginPath(); ctx.arc(x0 + o[10] * H, gy - o[11] * H, 0.014 * H, 0, TAU); ctx.fill();
  }
  function mark(x, a, e) {
    ctx.beginPath(); line(x, 0, x, -0.02); line(x - 0.02, -0.02, x + 0.075, -0.02);
    stroke(ON, a * 0.4 * (1 - e), 1); stroke(OUT, e, 0);
  }
  function arcPt(f) {
    var i = M.min(22, M.floor(f)), t = f - i;
    qx = x0 + lerp(arc[i * 2], arc[i * 2 + 2], t) * H; qy = gy - lerp(arc[i * 2 + 1], arc[i * 2 + 3], t) * H;
  }
  function arcPath(from, to) {
    var n;
    ctx.beginPath(); arcPt(from); ctx.moveTo(qx, qy);
    for (n = M.floor(from) + 1; n <= M.floor(to); n++) ctx.lineTo(x0 + arc[n * 2] * H, gy - arc[n * 2 + 1] * H);
    arcPt(to); ctx.lineTo(qx, qy);
  }
  function paint(p, u) {
    var i, g, t, a, q, sx, sY, tx, tY;
    var tilt = 8 * RAD * (ramp(p, 0.19, 0.25) - ramp(p, 0.33, 0.4));
    var fa = 1 - 0.65 * (ramp(p, 0.19, 0.25) - ramp(p, 0.33, 0.4));
    var a1 = ramp(p, 0.48, 0.5), a2 = ramp(p, 0.505, 0.525), a3 = ramp(p, 0.53, 0.55), a4 = ramp(p, 0.555, 0.575);
    var e3 = ramp(u, 0.6, 0.7), f = swing(u, 0.68, 1) * 23, px;
    solve(u, tilt, live);
    px = u > 0 ? live[0] + 0.075 * ramp(u, 0.68, 0.76) : -0.02;

    ctx.clearRect(0, 0, Wd, Hs);
    ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(Wd, gy); stroke(LINE, 1, 0);

    /* The plan (dashed, drawn first) and what has been executed (solid amber). */
    ctx.lineWidth = 2;
    ctx.beginPath(); line(px, 0, 0.755, 0); stroke(ON, a2 * 0.4, 1);
    ctx.beginPath(); line(-0.02, 0, px, 0); stroke(OUT, ramp(u, 0, 0.03), 0);
    mark(0.34, a1, ramp(u, 0.2, 0.24)); mark(0.68, a1, ramp(u, 0.46, 0.5));
    ctx.beginPath(); ctx.arc(x0 + 0.68 * H, gy + 0.035 * H, M.max(2, 0.012 * H), 0, TAU);
    stroke(ON, a3 * 0.4 * (1 - e3), 0); stroke(OUT, e3, 0);
    if (f < 23) { arcPath(f, 23); stroke(ON, a4 * 0.4, 1); }
    if (f > 0) { arcPath(0, f); stroke(OUT, 1, 0); }

    /* Planned poses ahead of the figure, then amber stamps behind it. */
    ctx.setLineDash(NONE);
    ghost(stamps[2], ON, 0.14 * ramp(p, 0.5, 0.52) * (1 - ramp(u, 0.2, 0.24)));
    ghost(stamps[4], ON, 0.14 * ramp(p, 0.53, 0.55) * (1 - ramp(u, 0.46, 0.5)));
    ghost(k4, ON, 0.14 * ramp(p, 0.56, 0.58) * (1 - ramp(u, 0.86, 1)));
    for (i = 0; i < 6; i += wide ? 1 : 2) ghost(stamps[i], OUT, 0.22 * ramp(u, STAMP_U[i] + 0.01, STAMP_U[i] + 0.06));

    /* One dot per word group, from its underline to its plan element. */
    ctx.fillStyle = IN;
    for (g = 0; g < 4; g++) {
      t = (p - 0.43 - 0.025 * g) / 0.05;
      if (t <= 0 || t >= 1) continue;
      a = M.min(1, t * 6, (1 - t) * 6); t = S(t); q = 1 - t;
      sx = src[g * 2]; sY = src[g * 2 + 1]; tx = x0 + DST[g * 2] * H; tY = gy - DST[g * 2 + 1] * H;
      ctx.globalAlpha = a; ctx.beginPath();
      ctx.arc(q * q * sx + 2 * q * t * (sx + 0.3 * (tx - sx)) + t * t * tx,
        q * q * sY + 2 * q * t * (sY + 0.3 * (tY - sY) - 0.15 * Hs) + t * t * tY, 4, 0, TAU);
      ctx.fill();
    }
    figure(live, fa);
    ctx.globalAlpha = 1;
  }

  /* ---------- Film: every value is a pure function of display progress ---------- */
  function render(p) {
    var u = clamp((p - 0.58) / 0.34, 0, 1), i, g, t, s, c;
    var k = ramp(p, 0.58, 0.6) * (1 - ramp(p, 0.92, 0.95)), ul = ramp(p, 0.38, 0.41);
    var m3 = ramp(u, 0.58, 0.62), m4 = ramp(u, 0.68, 0.72);

    t = 1 - ramp(p, 0.02, 0.07);
    op(hero, t); s = M.round((0.96 + 0.04 * t) * 1000) / 1000; tf(hero, s, 'scale(' + s + ')');
    /* Only the buttons are disabled once the hero has faded: the h1 stays in the accessibility tree at any scroll position. */
    if ((t === 0) !== heroOff) {
      heroOff = !heroOff; cta.inert = heroOff; cta.style.visibility = heroOff ? 'hidden' : '';
      hero.style.pointerEvents = heroOff ? 'none' : '';
    }

    em[0] = em[1] = 1 - m3; em[2] = m3 * (1 - m4); em[3] = m4;
    for (g = 0; g < 4; g++) {
      dim[g] = 1 - k * (1 - em[g]) * 0.55;
      t = M.round(ul * (1 - k * (1 - em[g])) * 100) / 100;
      if (uv[g] !== t) { uv[g] = t; sentence.style.setProperty('--u' + (g + 1), t); }
    }
    for (i = 0; i < words.length; i++) {
      t = ramp(p, 0.07 + 0.01 * i, 0.1 + 0.01 * i);
      op(words[i], t * dim[wg[i]]); ty(words[i], (1 - t) * 8);
    }
    op(gloss, ramp(p, 0.14, 0.17));
    s = ramp(p, 0.31, 0.38);
    for (i = 0; i < tiles.length; i++) {
      c = (tIdx[i] + 0.5) / 8;
      t = ramp(p, 0.19 + 0.01 * i, 0.215 + 0.01 * i) * (1 - ramp(s, c - 0.05, c + 0.05));
      op(tiles[i], t); op(wts[i], 1 - t);
    }
    s = M.round(s * 1000) / 1000; tf(sweep, s, 'scaleX(' + s + ')'); op(sweep, 1 - ul);
    for (i = 0; i < 5; i++) {
      t = clamp((p - CAP[i]) / 0.012, 0, 1) * (i < 4 ? clamp((CAP[i + 1] - p) / 0.012, 0, 1) : 1);
      op(caps[i], t); ty(caps[i], (1 - t) * 12);
    }
    op(foot, ramp(p, 0.93, 0.96)); op(rail, ramp(p, 0.05, 0.08));
    s = M.round(p * 1000) / 1000; tf(railFill, (wide ? 'y' : 'x') + s, (wide ? 'scaleY(' : 'scaleX(') + s + ')');
    paint(p, u);
  }
  /* Smoothing is time-based (85 ms time constant), so it feels the same at 30, 60 and 120 Hz. */
  function filmTick(now) {
    var p = clamp((sy - filmTop) / D, 0, 1), dl = p - ps, dt = last ? clamp(now - last, 1, 50) : 16.7;
    last = now;
    if (ps < 0 || M.abs(dl) < 0.0005) ps = p; else ps += dl * (1 - M.exp(-dt / 85));
    if (ps !== drawn) { drawn = ps; render(ps); }
    return ps !== p;
  }

  /* ---------- Court: the player arrives before the shuttle ---------- */
  function courtTick() {
    var q = clamp((0.95 * vh - (courtTop - sy)) / (0.8 * vh), 0, 1);
    if (q === cq) return;
    cq = q;
    var a = clamp((q - 0.2) / 0.1, 0, 1), m = ramp(q, 0.3, 0.55), s = clamp((q - 0.15) / 0.7, 0, 1), r = 1 - s;
    op(cPred, a); op(cRing, a); op(cShut, clamp((q - 0.15) / 0.03, 0, 1));
    cRing.style.transform = 'scale(' + (0.6 + 0.4 * a).toFixed(3) + ')';
    cPlayer.style.transform = 'translate(' + lerp(1005, 1100, m).toFixed(1) + 'px,' + lerp(305, 196, m).toFixed(1) + 'px)';
    cShut.style.transform = 'translate(' + (r * r * 250 + 2 * r * s * 700 + s * s * 1130).toFixed(1) + 'px,' +
      (r * r * 420 + 2 * r * s * 250 + s * s * 170).toFixed(1) + 'px) rotate(' +
      (M.atan2(-170 * r - 80 * s, 450 * r + 430 * s) / RAD).toFixed(1) + 'deg) scale(' + (1 + 0.6 * M.sin(M.PI * s)).toFixed(3) + ')';
  }

  /* ---------- Experience visuals: inline SVG, posed from the page's one rAF loop ----------
     The markup is the finished frame, and is what shows with no JS, under reduced motion and in print.
     Each visual keeps its own clock, which advances only while it is on screen, so a loop resumes where it
     paused. Every pose is a pure function of that clock. Writes are transform and opacity, plus one clip
     width (the time series) and two text nodes (the cart counter). */
  function eo(t) { t = 1 - t; return 1 - t * t * t; }
  function eb(t) { t -= 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; }
  function sp(t, a, dur) { return clamp((t - a) / dur, 0, 1); }
  function r2(v) { return M.round(v * 100) / 100; }
  function sc(el, s, ax) { s = M.round(s * 500) / 500; if (el._t !== s) { el._t = s; el.style.transform = 'scale' + (ax || '') + '(' + s + ')'; } }
  function mv(el, x, y, tail) { var k = r2(x) + 'px,' + r2(y) + 'px)' + (tail || ''); tf(el, k, 'translate(' + k); }
  function yAt(p, x) {
    var i = clamp((x - p[0]) / 4, 0, p.length / 2 - 1.001), k = M.floor(i);
    return lerp(p[k * 2 + 1], p[k * 2 + 3], i - k);
  }
  function width(s, key, el, w) { w = M.round(w * 10) / 10; if (s[key] !== w) { s[key] = w; el.setAttribute('width', w); } }
  var LR = [0.62, 0.38, 0.55], LA = [0.3, 0.3, 0.36], LZ = new Float32Array(3), PACE = 408 / 6.2;
  var VIZ = {
    /* Fynd. Items drop in, a box and a track ID snap on, the count rises once per item. Then an item
       slides: its box and ID travel with it, frames keep passing, and the count does not move. */
    cart: {
      T: 8,
      init: function (q) {
        return { trk: q('.trk'), it: q('.it'), bx: q('.bx'), trail: q('.trail')[0], dyn: q('.dyn')[0], cnt: q('.cnt')[0], frm: q('.frm')[0], n: -1, f: -1 };
      },
      draw: function (s, t, tt) {
        var n = 0, pop = 9, m = ramp(t, 4.4, 5.5), i, a, d, b;
        for (i = 0; i < 3; i++) {
          a = 0.5 + i; d = sp(t, a, 0.5); b = sp(t, a + 0.5, 0.25);
          op(s.it[i], clamp(d * 3, 0, 1)); sc(s.it[i], lerp(1.45, 1, eo(d)));
          op(s.bx[i], b); sc(s.bx[i], lerp(1.25, 1, eo(b)));
          if (t >= a + 0.62 && t < 7.4) { n++; pop = t - a - 0.62; }
        }
        mv(s.trk[0], (m - 1) * 92, (1 - m) * 12);
        op(s.trail, 0.6 * ramp(t, 4.5, 4.9) * (1 - ramp(t, 5.8, 6.4)));
        op(s.dyn, 1 - ramp(t, 6.9, 7.4));
        if (s.n !== n) { s.n = n; s.cnt.textContent = n; }
        sc(s.cnt, 1 + 0.16 * (1 - eo(clamp(pop / 0.4, 0, 1))));
        op(s.cnt, 1 - ramp(t, 7.1, 7.4) + ramp(t, 7.4, 7.8));
        i = M.floor(tt * 12) % 10000;
        if (s.f !== i) { s.f = i; s.frm.textContent = 'frame ' + ('000' + i).slice(-4); }
      },
      still: function (s) { s.cnt.textContent = '3'; s.frm.textContent = 'frame 0240'; s.n = s.f = -1; }
    },
    /* Cogniflix AI. A playhead crosses two lanes. Each bar rises as the playhead passes it and settles;
       the latency bracket, the interruption line and the cut on the bot's lane arrive on cue. */
    voice: {
      T: 8,
      init: function (q) {
        var bars = q('.bar'), cues = q('.cue');
        return {
          bars: bars, bt: bars.map(function (b) { return (+b.getAttribute('x') + 2 - 36) / PACE; }),
          cues: cues, ct: cues.map(function (c) { return (+c.getAttribute('data-x') - 36) / PACE; }),
          ph: q('.ph')[0], dyn: q('.dyn')[0]
        };
      },
      draw: function (s, t) {
        var i, a;
        for (i = 0; i < s.bars.length; i++) {
          a = t - s.bt[i];
          if (a > 0.9 && s.bars[i]._t === 1) continue;
          sc(s.bars[i], a <= 0 ? 0 : eb(clamp(a / 0.28, 0, 1)) * (1 + 0.14 * M.sin(a * 15 + i) * clamp(1 - a / 0.9, 0, 1)), 'Y');
        }
        for (i = 0; i < s.cues.length; i++) op(s.cues[i], ramp(t - s.ct[i], 0, 0.3));
        mv(s.ph, PACE * M.min(t, 6.2), 0); op(s.ph, ramp(t, 0, 0.3) * (1 - ramp(t, 6.1, 6.5)));
        op(s.dyn, 1 - ramp(t, 7.1, 7.6));
      }
    },
    /* TurboML. The query chip flies into the field and becomes a point; a radius opens; the nearest
       documents light in order of distance, then travel to the list, nearest first. */
    search: {
      T: 7.6,
      init: function (q) {
        var bul = q('.bul');
        return {
          chip: q('.chip')[0], hint: q('.hint')[0], qd: q('.qd')[0], ring: q('.ring')[0], hit: q('.hit'), lnk: q('.lnk'),
          bul: bul, d: bul.map(function (b) { return [+b.getAttribute('data-dx'), +b.getAttribute('data-dy')]; }),
          row: q('.vr'), hdr: q('.hdr')[0], dyn: q('.dyn')[0]
        };
      },
      draw: function (s, t) {
        var f = S(sp(t, 0.7, 0.9)), g = 1 - f, i, a, b;
        mv(s.chip, 2 * g * f * 94 + f * f * 74, 2 * g * f * 18 + f * f * 162, ' scale(' + r2(1 - 0.72 * f) + ')');
        op(s.chip, ramp(t, 0, 0.35) * (1 - ramp(f, 0.72, 1)));
        op(s.hint, 0.6 * ramp(t, 0.7, 1) * (1 - ramp(t, 1.7, 2.2)));
        a = sp(t, 1.5, 0.35); op(s.qd, clamp(a * 3, 0, 1)); sc(s.qd, lerp(0.3, 1, eb(a)));
        a = eo(sp(t, 1.6, 1)); sc(s.ring, a); op(s.ring, a > 0 ? lerp(0.9, 0.35, a) : 0);
        for (i = 0; i < 4; i++) {
          a = sp(t, 1.95 + 0.2 * i, 0.32);
          op(s.hit[i], clamp(a * 3, 0, 1)); sc(s.hit[i], lerp(0.3, 1, eb(a))); op(s.lnk[i], S(a));
          a = sp(t, 3.3 + 0.16 * i, 0.85); b = 1 - S(a);
          mv(s.bul[i], b * s.d[i][0], b * s.d[i][1] - 26 * M.sin(M.PI * S(a)));
          op(s.bul[i], clamp(a * 8, 0, 1));
          op(s.row[i], ramp(t, 3.85 + 0.16 * i, 4.25 + 0.16 * i));
        }
        op(s.hdr, ramp(t, 3.2, 3.6));
        op(s.dyn, 1 - ramp(t, 6.7, 7.2));
      }
    },
    /* INCOIS. The observed series draws itself to "now"; the 24 month ticks fill in as the dashed
       forecast extends across them. Both lines are revealed by a clip width, so the dashes never crawl. */
    series: {
      T: 7.6,
      init: function (q) {
        function pts(el) { return el.getAttribute('points').trim().split(/[\s,]+/).map(Number); }
        var cr = q('.cr');
        return {
          o: pts(q('.obs')[0]), f: pts(q('.fc')[0]), co: cr[0], cf: cr[1], to: q('.tipo')[0], tf: q('.tipf')[0],
          tk: q('.tk'), now: q('.now')[0], hz: q('.hz')[0], fl: q('.fl')[0], dyn: q('.dyn')[0], wo: -1, wf: -1
        };
      },
      draw: function (s, t) {
        var xo = 44 + 208 * S(sp(t, 0.3, 2.2)), xf = 252 + 192 * S(sp(t, 3, 2.4)), i;
        width(s, 'wo', s.co, xo - 36); width(s, 'wf', s.cf, xf - 252);
        mv(s.to, xo - 252, yAt(s.o, xo) - yAt(s.o, 252)); op(s.to, ramp(t, 0.1, 0.35));
        mv(s.tf, xf - 444, yAt(s.f, xf) - yAt(s.f, 444)); op(s.tf, ramp(t, 3, 3.15));
        for (i = 0; i < s.tk.length; i++) op(s.tk[i], clamp((xf - 254 - 8 * i) / 6, 0, 1));
        op(s.now, ramp(t, 2.4, 2.8)); op(s.fl, ramp(t, 2.5, 2.9)); op(s.hz, ramp(t, 2.6, 3));
        op(s.dyn, 1 - ramp(t, 6.8, 7.3));
      },
      still: function (s) { s.co.setAttribute('width', 216); s.cf.setAttribute('width', 196); s.wo = s.wf = -1; }
    },
    /* IIT Jodhpur. Three sliders move one at a time; each changes one attribute of the output and
       leaves the other two alone. */
    latent: {
      T: 7.2,
      init: function (q) { return { row: q('.vr'), kn: q('.kn'), fill: q('.fill'), gl: q('.gly')[0], gf: q('.gf')[0] }; },
      draw: function (s, t) {
        var i, u, k, r;
        for (i = 0; i < 3; i++) {
          u = sp(t, 0.5 + 2.2 * i, 1.9);
          LZ[i] = LR[i] + LA[i] * M.sin(TAU * S(u));
          op(s.row[i], 0.7 + 0.3 * ramp(u, 0, 0.1) * (1 - ramp(u, 0.9, 1)));
          mv(s.kn[i], (LZ[i] - LR[i]) * 160, 0);
          sc(s.fill[i], LZ[i] / LR[i], 'X');
        }
        k = M.round((1 + (LZ[0] - LR[0]) * 1.1) * 500) / 500; r = r2((LZ[1] - LR[1]) * 150);
        if (s.gk !== k || s.gr !== r) { s.gk = k; s.gr = r; s.gl.style.transform = 'rotate(' + r + 'deg) scale(' + k + ')'; }
        op(s.gf, 0.5 + (LZ[2] - LR[2]) * 1.25);
      },
      still: function (s) { s.gk = s.gr = undefined; }
    }
  };
  var vLast = 0, vHold = false, vPaused = false, vToggle = $('.viz-toggle'), vz = $$('.viz').map(function (fig) {
    var svg = $('svg', fig), def = VIZ[fig.getAttribute('data-viz')], all = [];
    function q(sel) { var l = $$(sel, svg); all.push.apply(all, l); return l; }
    return { svg: svg, def: def, s: def.init(q), all: all, on: false, t: 0 };
  });
  function vizTick(now) {
    var dt = vLast ? M.min(now - vLast, 50) / 1000 : 0, any = false, i, v;
    if (mqMotion.matches && !vHold && !vPaused) for (i = 0; i < vz.length; i++) {
      v = vz[i];
      if (v.on) { any = true; v.t += dt; v.def.draw(v.s, v.t % v.def.T, v.t); }
    }
    vLast = any ? now : 0;
    return any;
  }
  /* Opening pose for every visual, so each is ready before it scrolls into view. */
  function vizPose() { vz.forEach(function (v) { v.def.draw(v.s, v.t % v.def.T, v.t); }); }
  /* Back to the markup's finished frame. */
  function vizStill() {
    vLast = 0;
    vz.forEach(function (v) { v.all.forEach(clear); v.t = 0; if (v.def.still) v.def.still(v.s); });
  }

  /* ---------- One rAF loop for the whole page; idle when nothing is dirty ---------- */
  function frame(now) {
    raf = 0;
    var more = pinned && filmOn && filmTick(now);
    if (!more) last = 0;
    if (courtOn && mqMotion.matches) courtTick();
    if (vizTick(now)) more = true;
    if (more) kick();
  }
  function kick() { if (!raf) raf = W.requestAnimationFrame(frame); }

  /* ---------- Measuring: on load, resize and fonts ready. Never per frame. ---------- */
  function measureWords() {
    var ox = 0, oy = 0, el = sentence, i, n, g, a, b;
    /* Reset, read everything, then write: one layout pass, not one per word. */
    for (i = 0; i < tiles.length; i++) tiles[i].firstElementChild.style.visibility = '';
    while (el && el !== stage) { ox += el.offsetLeft; oy += el.offsetTop; el = el.offsetParent; }
    for (i = 0; i < words.length; i++) {
      wl[i] = words[i].offsetLeft; wtop[i] = words[i].offsetTop; ww[i] = words[i].offsetWidth; wh[i] = words[i].offsetHeight;
    }
    for (i = 0; i < tiles.length; i++) fits[i] = tiles[i].firstElementChild.offsetWidth <= ww[tIdx[i]] + 2;
    for (g = 0; g < 4; g++) {
      a = b = FIRST[g];
      while (wg[b + 1] === g && wtop[b + 1] === wtop[a]) b++;
      src[g * 2] = ox + (wl[a] + wl[b] + ww[b]) / 2;
      src[g * 2 + 1] = oy + wtop[a] + wh[a] + 3;
    }
    for (i = 0; i < words.length; i++) {
      n = i + 1;
      if (words[i].classList.contains('j')) words[i].style.setProperty('--gap', (n < words.length && wtop[n] === wtop[i] ? wl[n] - wl[i] - ww[i] : 0) + 'px');
    }
    for (i = 0; i < tiles.length; i++) if (!fits[i]) tiles[i].firstElementChild.style.visibility = 'hidden';
  }
  function measure() {
    vh = W.innerHeight; sy = W.scrollY; cq = -1;
    courtTop = court.getBoundingClientRect().top + sy;
    if (!pinned) { anchor.style.top = seq.offsetTop + 'px'; kick(); return; }
    anchor.style.top = '';
    wide = mqWide.matches;
    filmTop = film.offsetTop; D = M.max(1, track.offsetHeight - stage.offsetHeight);
    Wd = stage.clientWidth; Hs = stage.clientHeight;
    if (wide) { H = M.min(0.5 * Hs, 0.3 * Wd); gy = 0.82 * Hs; x0 = 0.64 * Wd; }
    else { H = M.min(0.3 * Hs, 0.62 * Wd); gy = 0.7 * Hs; x0 = (Wd - 0.68 * H) / 2; }
    gy = M.round(gy) + 0.5;
    dpr = M.min(W.devicePixelRatio || 1, 2);
    var cw = M.round(Wd * dpr), chh = M.round(Hs * dpr);
    if (!ctx) ctx = canvas.getContext('2d');
    if (canvas.width !== cw || canvas.height !== chh) { canvas.width = cw; canvas.height = chh; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = ctx.lineJoin = 'round';
    measureWords();
    drawn = -1; kick();
  }
  function clear(el) { el.style.opacity = el.style.transform = el.style.visibility = ''; el._o = el._y = el._t = undefined; }
  function setMode() {
    var m = mqMotion.matches && probe.offsetHeight >= 560;
    if (m !== pinned) {
      pinned = m; root.classList.toggle('motion', m); ps = -1;
      if (!m) { touched.forEach(clear); cta.inert = heroOff = false; cta.style.visibility = hero.style.pointerEvents = ''; uv = [-1, -1, -1, -1]; }
    }
    if (!mqMotion.matches) courtEls.forEach(clear);
    vToggle.hidden = !mqMotion.matches;
    /* A print hold or a pause keeps the finished frame: a resize must not re-pose it to the opening one. */
    if (!mqMotion.matches) vizStill(); else if (!vHold && !vPaused) vizPose();
    measure();
  }
  /* Resize, ResizeObserver, fonts and DPR changes all coalesce into one measure per frame. */
  function queueMeasure() { if (!queued) queued = W.requestAnimationFrame(function () { queued = 0; setMode(); }); }

  /* ---------- Observers ---------- */
  var IO = W.IntersectionObserver;
  if (!IO) { root.classList.remove('motion'); return; }
  new IO(function (es) { filmOn = es[0].isIntersecting; film.classList.toggle('live', filmOn); if (filmOn) kick(); }).observe(track);
  new IO(function (es) { courtOn = es[0].isIntersecting; if (courtOn) kick(); }).observe(court);
  new IO(function (es) { head.classList.toggle('scrolled', !es[0].isIntersecting); }).observe($('.sentinel'));
  /* A visual starts once 30% of it is on screen and keeps playing until it has left completely. */
  var vizIO = new IO(function (es) {
    es.forEach(function (e) {
      var v = vz[e.target._v];
      v.on = e.isIntersecting && (v.on || e.intersectionRatio >= 0.3);
    });
    kick();
  }, { threshold: [0, 0.3] });
  vz.forEach(function (v, i) { v.svg._v = i; vizIO.observe(v.svg); });

  /* Reveal on position, not ratio: any block, however tall, shows once its edge is 12% into the viewport.
     Feature rows, bento tiles and spec rows are observed one by one, so each arrives as it is reached. */
  var reveal = new IO(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0 });
  $$('[data-io], .bento > li, .specs > div').forEach(function (el) { reveal.observe(el); });

  var links = $$('.nav-links a, .menu a');
  var current = new IO(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var h = '#' + (e.target.id === 'top' ? 'motion' : e.target.id);
      links.forEach(function (a) {
        if (a.getAttribute('href') === h) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main > section[id]').forEach(function (el) { current.observe(el); });

  robot.setAttribute('data-active', '1');
  var steps = new IO(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) robot.setAttribute('data-active', e.target.getAttribute('data-step')); });
  }, { rootMargin: '-40% 0px -40% 0px' });
  $$('.step').forEach(function (el) { steps.observe(el); });

  /* ---------- Menu ---------- */
  menu.addEventListener('toggle', function () { head.classList.toggle('open', menu.open); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) menu.open = false; });
  d.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); }
  });

  /* ---------- Boot ---------- */
  W.addEventListener('scroll', function () { sy = W.scrollY; kick(); }, { passive: true });
  W.addEventListener('resize', queueMeasure);
  if (mqMotion.addEventListener) mqMotion.addEventListener('change', setMode); else mqMotion.addListener(setMode);
  if (W.ResizeObserver) { var ro = new W.ResizeObserver(queueMeasure); ro.observe(stage); ro.observe(d.body); }
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(queueMeasure);
  /* The visuals are the page's only self-running loops, so they get a pause (WCAG 2.2.2). Paused shows the finished frame. */
  vToggle.addEventListener('click', function () {
    vPaused = !vPaused;
    vToggle.textContent = vPaused ? 'Play animations' : 'Pause animations';
    if (vPaused) vizStill(); else { vizPose(); kick(); }
  });
  /* Paper gets the finished frame of each visual, not whichever moment of the loop was on screen. */
  W.addEventListener('beforeprint', function () { vHold = true; vizStill(); });
  W.addEventListener('afterprint', function () { vHold = false; queueMeasure(); });
  /* Moving between a 1x and a 2x display changes DPR without a resize: re-measure so the canvas stays sharp. */
  (function watchDpr() {
    var m = W.matchMedia('(resolution: ' + (W.devicePixelRatio || 1) + 'dppx)');
    function changed() { m.removeEventListener('change', changed); queueMeasure(); watchDpr(); }
    if (m.addEventListener) m.addEventListener('change', changed);
  })();
  setMode();
})(); } catch (e) { document.documentElement.classList.remove('motion'); }
