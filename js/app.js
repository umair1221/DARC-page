/* DARC project page. Plain JavaScript, no dependencies.
   Data: assets/data/data.js (window.DARC_DATA). Every number shown on the page comes from the paper (DARC_DATA.paper),
   except the logged schedule of one SANA-WM video (DARC_DATA.site) and the worked example of the method figure. */
(function () {
  "use strict";
  var D = window.DARC_DATA || { site: {}, clips: {}, paper: {} };
  var S = D.site || {}, C = D.clips || {}, P = D.paper || {};
  // matched-speed results (paper Table 9) and DARC's end-to-end speed on each benchmark (paper Tables 1 and 2)
  var MATCHED = (P.table9 && P.table9.benchmarks) || [];
  var BENCH = {}; MATCHED.forEach(function (b) { BENCH[b.key] = b; });
  function benchOf(c) { return c && BENCH[c.bench_name || c.bench]; }
  function rowOf(b, m) { return b ? b.rows.filter(function (r) { return r.method === m; })[0] : null; }
  var NS = "http://www.w3.org/2000/svg";
  var REDUCE = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var COLOR = { DARC: "--m-darc", RACER: "--m-racer", NaviCache: "--m-navi", EasyCache: "--m-easy", WorldCache: "--m-world",
    FlowCache: "--m-flow", Unaccelerated: "--m-full" };
  var ORDER = ["DARC", "RACER", "NaviCache", "EasyCache", "WorldCache", "FlowCache"];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function col(m) { return "var(" + (COLOR[m] || "--muted") + ")"; }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function s(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, str, attrs) { attrs = attrs || {}; attrs.x = x; attrs.y = y; var t = s("text", attrs, parent); t.textContent = str; return t; }
  function speedLabel(x) { return x.toFixed(2) + "× faster"; }
  // b: the benchmark (paper.table9), so that LPIPS gets four decimals in every row where the paper prints them (DROID)
  function fmtMetric(m, v, b) {
    if (m === "psnr") return v.toFixed(2);
    if (m === "ssim") return v.toFixed(3);
    var small = b ? b.rows.some(function (r) { return r.lpips < 0.01; }) : v < 0.01;
    return v.toFixed(small ? 4 : 3);
  }
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }

  /* ------------------------------------------------------------------ theme + nav */
  function initTheme() {
    var btn = $("#themeToggle"); if (!btn) return;
    btn.addEventListener("click", function () {
      var root = document.documentElement, cur = root.getAttribute("data-theme") || "light";   // light unless chosen
      var next = cur === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next); lsSet("darc-theme-v2", next);
    });
  }
  function initNav() {
    var nav = $(".nav");
    function onScroll() { nav.classList.toggle("is-scrolled", window.scrollY > 8); }
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    var links = $$(".nav__links a"); if (!("IntersectionObserver" in window)) return;
    var map = {}; links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { links.forEach(function (a) { a.classList.remove("is-active"); }); if (map[e.target.id]) map[e.target.id].classList.add("is-active"); }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(map).forEach(function (id) { var t = document.getElementById(id); if (t) io.observe(t); });
  }

  /* ------------------------------------------------------------------ videos: lazy load, play only when visible */
  var playIO = null;
  function setPaused(v, paused) {
    $$('.play-toggle').forEach(function (b) {
      var t = b.getAttribute("data-target"), node = document.getElementById(t);
      var vid = node && node.tagName === "VIDEO" ? node : node && $("video", node);
      if (vid === v) { b.classList.toggle("is-paused", paused); b.setAttribute("aria-label", paused ? "Play video" : "Pause video"); }
    });
  }
  function tryPlay(v) {
    if (v.dataset.userPaused === "1" || (REDUCE && v.dataset.userPlayed !== "1")) { setPaused(v, true); return; }
    var p = v.play(); if (p && p.catch) p.catch(function () { setPaused(v, true); });
    setPaused(v, false);
  }
  function load(v) { if (v.dataset.src && !v.getAttribute("src")) { v.src = v.dataset.src; v.load(); } }
  function watch(v) {
    if (!playIO) {
      playIO = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var vid = e.target;
          if (e.isIntersecting) { load(vid); tryPlay(vid); } else if (!vid.paused) { vid.pause(); }
        });
      }, { rootMargin: "200px 0px", threshold: 0.01 }) : null;
    }
    if (playIO) playIO.observe(v); else { load(v); tryPlay(v); }
  }
  function initPlayToggles() {
    $$(".play-toggle").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var node = document.getElementById(b.getAttribute("data-target"));
        var v = node && (node.tagName === "VIDEO" ? node : $("video", node)); if (!v) return;
        load(v);
        if (v.paused) { v.dataset.userPaused = "0"; v.dataset.userPlayed = "1"; tryPlay(v); }
        else { v.dataset.userPaused = "1"; v.pause(); setPaused(v, true); }
      });
    });
  }

  /* ------------------------------------------------------------------ hero */
  function initHero() { var v = $("#heroVideo"); if (v) watch(v); }

  /* ------------------------------------------------------------------ compare slider */
  function initSlider() {
    var root = $("#slider"); if (!root) return;
    var clip = C[root.getAttribute("data-clip")];
    var canvas = $("canvas", root), ctx = canvas.getContext("2d"), v = $("video", root);
    var range = $(".slider__range", root), handle = $(".slider__handle", root);
    var W = canvas.width, H = canvas.height, pos = 0.5, touched = false;
    var poster = new Image(); poster.src = v.getAttribute("poster");
    function draw() {
      var src = v.readyState >= 2 ? v : (poster.complete && poster.naturalWidth ? poster : null);
      if (!src) return;
      var sw = src === v ? v.videoWidth : poster.naturalWidth, sh = (src === v ? v.videoHeight : poster.naturalHeight) / 2;
      var x = Math.round(pos * W), sx = Math.round(pos * sw);
      if (x > 0) ctx.drawImage(src, 0, 0, sx, sh, 0, 0, x, H);
      if (x < W) ctx.drawImage(src, sx, sh, sw - sx, sh, x, 0, W - x, H);
    }
    function setPos(p) { pos = Math.max(0, Math.min(1, p)); handle.style.left = (pos * 100) + "%"; range.value = pos * 100; draw(); }
    poster.onload = draw;
    range.addEventListener("input", function () { touched = true; setPos(range.value / 100); });
    function loop() { draw(); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loop); else requestAnimationFrame(loop); }
    v.addEventListener("loadeddata", function () { draw(); loop(); }, { once: true });
    v.addEventListener("seeked", draw);
    watch(v);
    // a short sweep once, so readers see that the divider moves
    if (!REDUCE && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return; io.disconnect();
        var t0 = performance.now();
        (function anim(t) {
          if (touched) return;
          var u = Math.min(1, (t - t0) / 2200), p = 0.5 + 0.17 * Math.sin(u * Math.PI * 2) * (1 - u);
          setPos(p); if (u < 1) requestAnimationFrame(anim);
        })(t0);
      }, { threshold: 0.6 });
      io.observe(root);
    }
    var b = benchOf(clip), sc = S.schedule;
    if (clip && b) {
      $("#sliderNote").textContent = (sc && sc.scene === clip.sid ? "On this clip DARC calls the network at " + sc.fresh_calls + " of the " +
        sc.num_steps + " denoising steps. " : "") + "Across " + b.name + " it runs " + b.speed.toFixed(2) +
        "× faster end to end on an H200. Video played at " + clip.playback + "× speed.";
    }
    setPos(0.5);
  }

  /* ------------------------------------------------------------------ logged schedule */
  function initSchedule() {
    var box = $("#schedPlot"), tip = $("#schedTip"), sc = S.schedule; if (!box || !sc) return;
    var st = sc.steps, n = st.length, eps = sc.error_budget;
    $("#schedSummary").textContent = sc.fresh_calls + " of " + sc.num_steps + " steps call the network · ε = " + eps + " · span cap " + sc.max_transport_span;
    var VW = 1000, L = 56, R = 54, top = 8, cell = (VW - L - R) / n, yC = top, cH = 18;
    var pT = 64, pB = 236, VH = 292;
    var svg = s("svg", { viewBox: "0 0 " + VW + " " + VH, role: "img", "aria-label": "Logged DARC schedule and exposure score for one SANA-WM video" }, box);
    var maxR = 0; st.forEach(function (d) { maxR = Math.max(maxR, d.risk); });
    var yMax = Math.max(eps * 1.25, Math.ceil(maxR * 50) / 50);
    function X(k) { return L + (k + 0.5) * cell; }
    function Y(r) { return pB - (r / yMax) * (pB - pT); }
    function YS(sg) { return pB - sg * (pB - pT); }
    // grid + axes
    var ticks = [0, eps / 2, eps, yMax].filter(function (v, i, a) { return a.indexOf(v) === i; });
    [0, 0.05, 0.1].concat([]).forEach(function (v) { if (v <= yMax + 1e-9) { s("line", { x1: L, x2: VW - R, y1: Y(v), y2: Y(v), "class": "s-grid" }, svg); txt(svg, L - 8, Y(v) + 4, v.toFixed(2), { "class": "s-tick", "text-anchor": "end" }); } });
    s("line", { x1: L, x2: VW - R, y1: pB, y2: pB, "class": "s-axis" }, svg);
    [0, 0.5, 1].forEach(function (v) { txt(svg, VW - R + 8, YS(v) + 4, v.toFixed(1), { "class": "s-tick" }); });
    txt(svg, 4, pT - 14, "exposure", { "class": "s-lab" });
    txt(svg, VW - 2, pT - 14, "noise σ", { "class": "s-lab", "text-anchor": "end" });
    for (var k = 0; k < n - 5; k += 10) txt(svg, X(k), pB + 18, String(k), { "class": "s-tick", "text-anchor": "middle" });
    txt(svg, X(n - 1), pB + 18, String(n - 1), { "class": "s-tick", "text-anchor": "middle" });
    txt(svg, (L + VW - R) / 2, pB + 44, "denoising step", { "class": "s-tick", "text-anchor": "middle" });
    // noise level
    var dS = st.map(function (d, i) { return (i ? "L" : "M") + X(d.k).toFixed(1) + " " + YS(d.sigma).toFixed(1); }).join(" ");
    s("path", { d: dS, "class": "s-sigma" }, svg);
    // budget
    s("line", { x1: L, x2: VW - R, y1: Y(eps), y2: Y(eps), "class": "s-budget" }, svg);
    txt(svg, L + 6, Y(eps) - 6, "budget ε = " + eps, { "class": "s-tick", fill: "var(--amber)" });
    // exposure sawtooth: rises over predictions, back to zero at each call
    var pts = [], area = "";
    st.forEach(function (d) { pts.push([X(d.k), Y(d.fresh ? 0 : d.risk)]); });
    var dE = pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
    area = dE + " L" + pts[pts.length - 1][0].toFixed(1) + " " + pB + " L" + pts[0][0].toFixed(1) + " " + pB + " Z";
    s("path", { d: area, "class": "s-area" }, svg);
    s("path", { d: dE, "class": "s-exp" }, svg);
    // triggers: projected exposure that made DARC call the model
    st.forEach(function (d) {
      if (d.fresh && d.reason === "error_budget") {
        s("line", { x1: X(d.k), x2: X(d.k), y1: pB, y2: Y(d.risk), stroke: "var(--amber)", "stroke-width": 1, "stroke-dasharray": "2 3", opacity: 0.8 }, svg);
        s("circle", { cx: X(d.k), cy: Y(d.risk), r: 3.6, "class": "s-trigger" }, svg);
      }
    });
    // cells + hover columns
    var cells = [];
    st.forEach(function (d) {
      var g = s("g", { "class": "s-cell" }, svg);
      s("rect", { x: X(d.k) - cell * 0.36, y: yC, width: cell * 0.72, height: cH, rx: 3, "class": d.fresh ? "s-call" : "s-pred" }, g);
      cells.push(g);
    });
    var WHY = { bootstrap: "warm-up call", bootstrap_calibration: "warm-up call", error_budget: "exposure would pass ε",
      maximum_span: "ten steps since the last call, the span cap", terminal: "last step always calls the network", missing_defect_calibration: "no defect measured yet" };
    st.forEach(function (d, i) {
      var r = s("rect", { x: X(d.k) - cell / 2, y: 0, width: cell, height: pB + 4, "class": "s-hit" }, svg);
      function on() {
        cells.forEach(function (c, j) { c.classList.toggle("is-hover", j === i); });
        var lines = ["<b>Step " + d.k + "</b> · " + (d.fresh ? "network call" : "prediction"), "noise level σ = " + d.sigma.toFixed(3)];
        if (d.fresh) { lines.push(WHY[d.reason] || d.reason); if (d.defect != null) lines.push("measured forecast error " + (d.defect * 100).toFixed(1) + "%"); }
        else lines.push("exposure " + d.risk.toFixed(3) + " of " + eps);
        tip.innerHTML = lines.join("<br>");
        var bb = box.getBoundingClientRect(), fig = box.parentNode.getBoundingClientRect();
        var px = (X(d.k) / VW) * box.scrollWidth - box.scrollLeft + bb.left - fig.left;
        tip.style.left = Math.max(80, Math.min(fig.width - 80, px)) + "px";
        tip.style.top = (bb.top - fig.top + 6) + "px";
        tip.classList.add("is-on");
      }
      r.addEventListener("mouseenter", on); r.addEventListener("touchstart", on, { passive: true });
      r.addEventListener("mouseleave", function () { tip.classList.remove("is-on"); cells[i].classList.remove("is-hover"); });
    });
  }

  /* ------------------------------------------------------------------ results at matched speed (paper Table 9) */
  function shortModel(m) { return m.replace(/-[0-9.]+B$/, ""); }
  function dots(card, rows, key, fmt, lowerBetter, aria) {
    rows = rows.slice().sort(function (x, y) { return lowerBetter ? x[key] - y[key] : y[key] - x[key]; });
    var VW = 340, L = 84, R = 52, rh = 25, top = 4, VH = top + rows.length * rh + 22;
    var svg = s("svg", { viewBox: "0 0 " + VW + " " + VH, role: "img", "aria-label": aria }, card);
    var vals = rows.map(function (r) { return r[key]; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.05 || 0.01; lo -= pad; hi += pad;
    function X(val) { return L + (val - lo) / (hi - lo) * (VW - L - R); }
    rows.forEach(function (r, i) {
      var y = top + i * rh + rh / 2, isD = r.method === "DARC";
      if (isD) s("rect", { x: 0, y: y - rh / 2 + 1, width: VW, height: rh - 2, rx: 7, "class": "r-hi" }, svg);
      txt(svg, 8, y + 4, r.method, { "class": "r-name" + (isD ? " r-name--darc" : "") });
      s("line", { x1: L, x2: VW - R, y1: y, y2: y, "class": "r-track" }, svg);
      s("circle", { cx: X(r[key]), cy: y, r: isD ? 6.5 : 5, fill: col(r.method), stroke: isD ? "var(--card)" : "none", "stroke-width": isD ? 2 : 0 }, svg);
      txt(svg, VW - 4, y + 4, fmt(r[key]), { "class": "r-val" + (isD ? " r-val--darc" : ""), "text-anchor": "end" });
    });
    var ay = top + rows.length * rh + 4;
    s("line", { x1: L, x2: VW - R, y1: ay, y2: ay, "class": "r-axis" }, svg);
    [lo + pad, (lo + hi) / 2, hi - pad].forEach(function (t, i) {
      txt(svg, X(t), ay + 14, fmt(t), { "class": "r-tick", "text-anchor": i === 0 ? "start" : i === 2 ? "end" : "middle" });
    });
  }
  function drawResults(metric) {
    var grid = $("#resultsGrid"); if (!grid) return; grid.innerHTML = "";
    MATCHED.forEach(function (v) {
      var rows = v.rows.slice().sort(function (x, y) { return metric === "lpips" ? x[metric] - y[metric] : y[metric] - x[metric]; });
      var card = h("article", "rcard reveal");
      card.innerHTML = '<div class="rcard__head"><h3 class="rcard__title">' + v.name + '</h3><span class="rcard__speed">' + v.speed.toFixed(2) +
        '×</span></div><p class="rcard__sub">' + shortModel(v.model) + " · " + v.task + "</p>";
      dots(card, rows, metric, function (x) { return fmtMetric(metric, x, v); }, metric === "lpips", v.name + " " + metric.toUpperCase() + " at " + v.speed.toFixed(2) + "× for every method");
      grid.appendChild(card);
    });
    reveal($$(".rcard", grid));
  }
  function initResults() {
    var tabs = $$("#metricTabs button");
    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        tabs.forEach(function (x) { x.setAttribute("aria-selected", x === t ? "true" : "false"); });
        drawResults(t.getAttribute("data-metric"));
      });
    });
    drawResults("psnr");
  }

  /* ------------------------------------------------------------------ explorer */
  var EXPLORER = ["cmp_sana_cafe", "cmp_vbi2v_birds", "cmp_t2v_panda", "cmp_pai_sky", "cmp_droid", "cmp_re10k", "cmp_sekai"];
  // under each video, the method's average over the whole benchmark at matched speed (paper Table 9)
  function panelMeta(c, p) {
    if (p.method === "Unaccelerated") return "every network call · the reference";
    var b = benchOf(c), r = rowOf(b, p.method);
    if (!r) return "same target speed as every other cache";
    return (p.method === "DARC" ? "<b>" + speedLabel(b.speed) + "</b>" : "tuned to the same " + b.speed.toFixed(2) + "×") +
      "<br>" + b.name + " average · PSNR <b>" + r.psnr.toFixed(2) + " dB</b> · LPIPS <b>" + fmtMetric("lpips", r.lpips, b) + "</b>";
  }
  function initExplorer() {
    var tabsBox = $("#explorerTabs"), v = $("#triVideo"), over = $("#triOver"), labels = $("#triLabels"), cap = $("#triCaption");
    if (!tabsBox || !v) return;
    var items = EXPLORER.filter(function (k) { return C[k]; }), btns = [];
    function stat(name, val) { return '<span class="pstat"><small>' + name + "</small>" + val + "</span>"; }
    function select(k) {
      btns.forEach(function (b) { var on = b.dataset.k === k; b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
      var c = C[k], bm = benchOf(c), n = c.panels.length, sep = 6, pw = (c.width - sep * (n - 1)) / n;   // panels are joined by 6 px bars
      v.setAttribute("poster", "assets/posters/" + k + ".webp");
      v.dataset.src = "assets/videos/" + k + ".mp4"; v.removeAttribute("src"); v.load();
      v.style.aspectRatio = c.width + " / " + c.height;
      over.innerHTML = ""; labels.innerHTML = "";
      labels.style.gridTemplateColumns = "repeat(" + n + ", 1fr)";
      c.panels.forEach(function (p, i) {
        var isD = p.method === "DARC", isRef = p.method === "Unaccelerated", r = rowOf(bm, p.method);
        var pane = h("div", "tri__pane" + (isD ? " tri__pane--darc" : ""));
        pane.style.left = (i * (pw + sep) / c.width * 100) + "%"; pane.style.width = (pw / c.width * 100) + "%";
        pane.innerHTML = '<span class="gl' + (isD ? " gl--darc" : "") + '">' + (isD || isRef ? "" : '<i style="background:' + col(p.method) + '"></i>') + p.label + "</span>";
        over.appendChild(pane);
        var head = isRef ? "Reference" : !bm ? "" : isD ? speedLabel(bm.speed) : "Same " + bm.speed.toFixed(2) + "× speed";
        var meta = isRef ? "every network call" : r ? stat("PSNR", r.psnr.toFixed(2) + " dB") + stat("LPIPS", fmtMetric("lpips", r.lpips, bm)) : "";
        labels.appendChild(h("div", "plab" + (isD ? " plab--darc" : isRef ? " plab--ref" : ""),
          '<span class="sr-only">' + p.label + '. </span><div class="plab__head">' + head + '</div><div class="plab__meta">' + meta + "</div>"));
      });
      cap.innerHTML = "<b>" + c.model + " on " + c.bench_name + ".</b> " + c.caption;
      var r = v.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) { load(v); tryPlay(v); }
    }
    // one pill per world model, its benchmarks inside
    var groups = [];
    items.forEach(function (k) {
      var g = groups[groups.length - 1];
      if (!g || g.model !== C[k].model) groups.push(g = { model: C[k].model, keys: [] });
      g.keys.push(k);
    });
    groups.forEach(function (g) {
      var box = h("div", "xgroup", '<span class="xgroup__model" aria-hidden="true">' + g.model + '</span>'), pill = h("div", "xgroup__pill");
      g.keys.forEach(function (k) {
        var b = h("button", null, C[k].bench_name); b.type = "button"; b.dataset.k = k;
        b.setAttribute("role", "tab"); b.setAttribute("aria-label", g.model + ", " + C[k].bench_name);
        b.addEventListener("click", function () { select(k); });
        pill.appendChild(b); btns.push(b);
      });
      box.appendChild(pill); tabsBox.appendChild(box);
    });
    tabsBox.addEventListener("keydown", function (e) {
      var i = btns.indexOf(document.activeElement); if (i < 0 || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      e.preventDefault(); var j = (i + (e.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length; btns[j].focus(); select(btns[j].dataset.k);
    });
    if (items.length) select(items[0]);
    watch(v);
  }

  /* ------------------------------------------------------------------ grid */
  function initGrid() {
    var root = $("#gridVideo"); if (!root) return;
    var c = C[root.getAttribute("data-clip")], v = $("video", root), box = $("#gridLabels");
    watch(v);
    if (!c) return;
    var W = (c.width - 3 * 6) / 4, Hh = (c.height - 6) / 2;
    c.panels.forEach(function (p, i) {
      var cx = (i % 4) * (W + 6), cy = Math.floor(i / 4) * (Hh + 6);
      var g = h("div", "gl" + (p.method === "DARC" ? " gl--darc" : ""));
      g.style.left = (cx / c.width * 100) + "%"; g.style.top = (cy / c.height * 100) + "%";
      g.innerHTML = (p.method === "DARC" || p.method === "Unaccelerated" ? "" : '<i style="background:' + col(p.method) + '"></i>') + p.label;
      box.appendChild(g);
    });
    var lg = h("div", "gl-legend", "Same input image, same seed, same target speed for every cache.");
    lg.style.left = (3 * (W + 6) / c.width * 100) + "%"; lg.style.top = ((Hh + 6) / c.height * 100) + "%";
    lg.style.width = (W / c.width * 100) + "%"; lg.style.height = (Hh / c.height * 100) + "%";
    box.appendChild(lg);
  }

  /* ------------------------------------------------------------------ gallery */
  // SANA-WM on the first row, the other three world models on the second. Each card is as wide as its clip's aspect
  // ratio asks, so all videos of a row share one height, no frame is cropped and no card ends early
  var GALLERY = ["gal_kitchen", "gal_street", "gal_reading", "gal_eagle", "gal_cat", "gal_sekai_dusk", "gal_droid_room", "gal_re10k_house"];
  function initGallery() {
    var box = $("#gallery"); if (!box) return;
    var cards = [];
    GALLERY.filter(function (k) { return C[k]; }).forEach(function (k) {
      var c = C[k], b = benchOf(c), ph = c.height / 2;
      var play = c.playback && c.playback !== 1 ? (c.bench === "SANA-Bench" ? "60 s, played at " : "played at ") + c.playback + "×" : "";
      var card = h("article", "gcard reveal"); card.dataset.ar = c.width / ph;
      card.innerHTML = '<div class="gcard__view" style="aspect-ratio:' + c.width + " / " + ph + '"><video muted loop playsinline preload="none" data-src="assets/videos/' + k +
        '.mp4" poster="assets/posters/' + k + '.webp" aria-label="' + c.caption + ', DARC and full model"></video><span class="gcard__tag">DARC</span>' +
        (play ? '<span class="gcard__play">' + play + "</span>" : "") + "</div>" +
        '<div class="gcard__body"><h3 class="gcard__title">' + c.caption + '</h3><p class="gcard__meta">' + c.model + " · " + c.bench_name +
        (b ? '<br>DARC runs ' + b.name + ' <span class="nw"><b>' + b.speed.toFixed(2) + "×</b> faster</span>" : "") + "</p>" +
        '<div class="gcard__switch" role="group" aria-label="Choose output"><button type="button" aria-pressed="true" data-v="darc">DARC</button><button type="button" aria-pressed="false" data-v="full">Full model</button></div></div>';
      box.appendChild(card); cards.push(card);
      var view = $(".gcard__view", card), tag = $(".gcard__tag", card), btns = $$("button", card), pinned = false;
      function show(full) { card.classList.toggle("is-full", full); tag.textContent = full ? "Full model" : "DARC"; }
      btns.forEach(function (bt) {
        bt.addEventListener("click", function () {
          pinned = bt.getAttribute("data-v") === "full"; btns.forEach(function (x) { x.setAttribute("aria-pressed", x === bt ? "true" : "false"); }); show(pinned);
        });
      });
      view.addEventListener("pointerdown", function () { show(!pinned); });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (e) { view.addEventListener(e, function () { show(pinned); }); });
      view.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      watch($("video", card));
    });
    var perRow = 0;
    function layout() {
      var W = box.clientWidth, n = W >= 900 ? 4 : W >= 520 ? 2 : 1;
      if (n === perRow) return; perRow = n;
      var gap = parseFloat(getComputedStyle(box).columnGap) || 0;
      for (var i = 0; i < cards.length; i += n) {
        var row = cards.slice(i, i + n), sum = 0;
        row.forEach(function (c) { sum += +c.dataset.ar; });
        if (row.length < n) sum *= n / row.length;              // a short last row keeps the height of a full one
        row.forEach(function (c) {
          // shares are rounded down a little so that a row never adds up to more than its width
          c.style.width = n === 1 ? "" : "calc((100% - " + gap * (n - 1) + "px) * " + (Math.floor(c.dataset.ar / sum * 99990) / 1e5) + ")";
        });
      }
    }
    layout();
    if (window.ResizeObserver) new ResizeObserver(layout).observe(box); else window.addEventListener("resize", layout);
    reveal(cards);
  }

  /* ------------------------------------------------------------------ deviation along the rollout (paper Table 20) */
  // rows in the paper's order, DARC last as in the other tables; the paper bolds the lowest value of each column
  var ROLL_ORDER = ["EasyCache", "WorldCache", "FlowCache", "NaviCache", "RACER", "DARC"];
  function initRollout() {
    var tb = $("#rolloutTable"), T = P.table20; if (!tb || !T) return;
    var nCol = T.rows[0].v.length, best = [], digits = [], sep = {}, k = 0;
    for (var i = 0; i < nCol; i++) {
      best.push(Math.min.apply(null, T.rows.map(function (r) { return r.v[i]; })));
      digits.push(best[i] < 0.01 ? 4 : 3);                 // one precision per column, as in the paper
    }
    var h1 = '<tr><th rowspan="2" scope="col" class="t-method t-corner">Method</th>', h2 = "<tr>", cg = '<colgroup><col class="c-method">';
    T.groups.forEach(function (g, gi) {
      if (gi) sep[k] = true; k += g.cols.length;
      cg += '<col span="' + g.cols.length + '">';
      h1 += '<th colspan="' + g.cols.length + '" scope="colgroup" class="t-group' + (gi ? " t-sep" : "") + '"><span class="t-group__name">' + g.name +
        '</span><span class="t-group__task">' + g.model + "</span></th>";
      g.cols.forEach(function (c, ci) {
        h2 += '<th scope="col" class="t-col' + (ci === 0 && gi ? " t-sep" : "") + '">' + c.charAt(0).toUpperCase() + c.slice(1) + " " + dirArrow("down") + "</th>";
      });
    });
    var body = "";
    ROLL_ORDER.forEach(function (m) {
      var r = T.rows.filter(function (x) { return x.method === m; })[0]; if (!r) return;
      body += '<tr class="' + (m === "DARC" ? "is-darc" : "") + '">' + methodCell(m, "");
      r.v.forEach(function (x, j) { body += numCell(x.toFixed(digits[j]), "", x === best[j] ? "b" : "", "", sep[j] ? "t-sep" : ""); });
      body += "</tr>";
    });
    tb.innerHTML = cg + "</colgroup><thead>" + h1 + "</tr>" + h2 + "</tr></thead><tbody>" + body + "</tbody>";
    tb.setAttribute("aria-label", "Paired LPIPS to the full model at the start and the end of the rollout");
  }

  /* ------------------------------------------------------------------ paper Tables 1 and 3 as tables */
  var ROW_LABEL = { Unaccelerated: "Full model", DARC: "DARC (ours)" };
  function markCls(m) { return m === "b" ? " is-best" : m === "u" ? " is-second" : ""; }
  function methodCell(m, sub) {
    return '<th scope="row" class="t-method"><span class="t-dot" style="background:' + col(m) + '"></span><span class="t-name">' +
      (ROW_LABEL[m] || m) + "</span>" + (sub ? '<span class="t-mrow">' + sub + "</span>" : "") + "</th>";
  }
  function numCell(v, sub, mark, extra, cls) {
    return '<td class="t-num' + markCls(mark) + (cls ? " " + cls : "") + '"><span class="t-v">' + v + "</span>" +
      (sub ? '<span class="t-s">' + sub + "</span>" : "") + (extra || "") + "</td>";
  }
  function bar(x, max, isD) {
    return '<span class="t-bar' + (isD ? " t-bar--darc" : "") + '" aria-hidden="true"><i style="width:' +
      Math.max(4, Math.min(100, 100 * x / max)).toFixed(1) + '%"></i></span>';
  }
  function dirArrow(d) { return '<span class="t-dir" aria-label="' + (d === "up" ? "higher is better" : "lower is better") + '">' + (d === "up" ? "↑" : "↓") + "</span>"; }
  function tabsFor(box, labels, onPick, initial) {
    box.innerHTML = "";
    var btns = labels.map(function (lab, i) {
      var b = h("button", null, lab); b.type = "button"; b.setAttribute("role", "tab");
      b.addEventListener("click", function () { pick(i); });
      box.appendChild(b); return b;
    });
    function pick(i) { btns.forEach(function (b, j) { b.setAttribute("aria-selected", i === j ? "true" : "false"); b.tabIndex = i === j ? 0 : -1; }); onPick(i); }
    box.addEventListener("keydown", function (e) {
      var i = btns.indexOf(document.activeElement); if (i < 0) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault(); var j = (i + (e.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length; btns[j].focus(); pick(j);
      }
    });
    pick(initial || 0);
  }
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + Math.abs(x).toFixed(d); }

  /* Table 1: every value, grey line and bold/underline mark as printed in the paper (data.js, paper.table1_full) */
  function initTable1() {
    var tbl = $("#t1Table"), tabs = $("#t1Tabs"), T = P.table1_full; if (!tbl || !tabs || !T) return;
    function draw(bi) {
      var blk = T.blocks[bi], methods = T.methods;
      var h1 = '<tr><th rowspan="2" scope="col" class="t-method t-corner">Method<span class="t-mrow">' + blk.model + "</span></th>";
      var h2 = "<tr>", cg = '<colgroup><col class="c-method">';
      blk.benches.forEach(function (b, k) {
        var n = b.cols.length + 2;
        cg += '<col span="' + n + '">';
        h1 += '<th colspan="' + n + '" scope="colgroup" class="t-group' + (k ? " t-sep" : "") + '"><span class="t-group__name">' + b.name +
          '</span><span class="t-group__task">' + b.task + "</span></th>";
        b.cols.forEach(function (c, i) {
          h2 += '<th scope="col" class="t-col' + (i === 0 && k ? " t-sep" : "") + '">' + c.name.replace("Revisit ", "Revisit<br>") + " " + dirArrow(c.dir) + "</th>";
        });
        h2 += '<th scope="col" class="t-col t-col--key">Speed-up ' + dirArrow("up") + '</th><th scope="col" class="t-col">Energy (Wh) ' + dirArrow("down") + "</th>";
      });
      var body = "";
      methods.forEach(function (m, r) {
        var isD = m === "DARC", isRef = r === 0;
        body += '<tr class="' + (isD ? "is-darc" : isRef ? "is-ref" : "") + '">' + methodCell(m, isRef ? "no cache" : "");
        blk.benches.forEach(function (b, k) {
          var row = b.rows[r], nq = b.cols.length, base = parseFloat(b.rows[0][nq].v);
          var maxSp = Math.max.apply(null, b.rows.map(function (x) { return base / parseFloat(x[nq].v); }));
          for (var i = 0; i < nq; i++) body += numCell(row[i].v, row[i].s, row[i].m, "", i === 0 && k ? "t-sep" : "");
          var sp = base / parseFloat(row[nq].v);
          body += numCell(sp.toFixed(2) + "×", row[nq].v + " s", row[nq].m, bar(sp, maxSp, isD), "t-key");
          var save = parseFloat(row[nq + 1].s);
          body += numCell(row[nq + 1].v, isRef ? "" : signed(-save, 1) + "%", row[nq + 1].m);
        });
        body += "</tr>";
      });
      tbl.innerHTML = cg + "</colgroup><thead>" + h1 + "</tr>" + h2 + "</tr></thead><tbody>" + body + "</tbody>";
      tbl.setAttribute("aria-label", "Quality and efficiency on an H200, " + blk.model + ": " + blk.benches.map(function (b) { return b.name; }).join(" and "));
    }
    tabsFor(tabs, T.blocks.map(function (b) { return b.model.replace(/-[0-9.]+B$/, ""); }), draw, 0);
  }

  /* Table 3: values from data.js paper.table3, marks from paper.table3_marks (DARC is bold in every cell of the paper) */
  var TIER = { "Jetson AGX Thor": "Edge", "RTX 3090 Ti": "Consumer", "RTX A6000": "Workstation", "A100 40 GB": "Data center" };
  var T3_MODEL = { "Cosmos-Predict2.5": "Cosmos-Predict2.5-2B", "MiniWorld": "MiniWorld-1B" };
  function initTable3() {
    var tbl = $("#t3Table"), tabs = $("#t3Tabs"), T = P.table3, MK = P.table3_marks || {}; if (!tbl || !tabs || !T) return;
    var models = Object.keys(T.models), methods = ["Unaccelerated", "EasyCache", "WorldCache", "FlowCache", "NaviCache", "DARC"];
    function draw(mi) {
      var name = models[mi], rows = T.models[name], marks = MK[name] || {};
      var h1 = '<tr><th rowspan="2" scope="col" class="t-method t-corner">Method<span class="t-mrow">' + (T3_MODEL[name] || name) + "</span></th>";
      var h2 = "<tr>", cg = '<colgroup><col class="c-method">';
      T.devices.forEach(function (d, k) {
        cg += '<col span="2">';
        h1 += '<th colspan="2" scope="colgroup" class="t-group' + (k ? " t-sep" : "") + '"><span class="t-group__name">' + d +
          '</span><span class="t-group__task">' + (TIER[d] || "") + "</span></th>";
        h2 += '<th scope="col" class="t-col' + (k ? " t-sep" : "") + '">Energy (Wh) ' + dirArrow("down") + '</th><th scope="col" class="t-col t-col--key">Speed-up ' + dirArrow("up") + "</th>";
      });
      var maxSp = T.devices.map(function (d, k) { return Math.max.apply(null, methods.map(function (m) { var c = rows[m][k]; return c ? c.speedup : 0; })); });
      var body = "";
      methods.forEach(function (m, r) {
        var isD = m === "DARC", isRef = r === 0;
        body += '<tr class="' + (isD ? "is-darc" : isRef ? "is-ref" : "") + '">' + methodCell(m, isRef ? "no cache" : "");
        T.devices.forEach(function (d, k) {
          var c = rows[m][k], mk = isD ? ["b", "b"] : ((marks[m] || [])[k] || ["", ""]);
          if (!c) { body += '<td colspan="2" class="t-oom' + (k ? " t-sep" : "") + '"><span>out of memory</span></td>'; return; }
          body += numCell(c.wh.toFixed(1), isRef ? "" : signed(c.change, 1) + "%", mk[0], "", k ? "t-sep" : "");
          body += numCell(c.speedup.toFixed(1) + "×", "", mk[1], bar(c.speedup, maxSp[k], isD), "t-key");
        });
        body += "</tr>";
      });
      tbl.innerHTML = cg + "</colgroup><thead>" + h1 + "</tr>" + h2 + "</tr></thead><tbody>" + body + "</tbody>";
      tbl.setAttribute("aria-label", "Efficiency of " + (T3_MODEL[name] || name) + " on four GPUs");
    }
    tabsFor(tabs, models.map(function (m) { return T3_MODEL[m] ? T3_MODEL[m].replace(/-[0-9.]+B$/, "") : m; }), draw, 0);
  }

  /* Table 9: every cache at DARC's end-to-end speed (data.js paper.table9), grouped by world model as in the paper.
     The paper bolds the best value of each column and underlines the second best, which best2() reproduces */
  var T9_METHODS = ["Unaccelerated", "EasyCache", "WorldCache", "FlowCache", "NaviCache", "RACER", "DARC"];
  var T9_COLS = [["psnr", "PSNR (dB)", "up"], ["ssim", "SSIM", "up"], ["lpips", "LPIPS", "down"]];
  function best2(b, m) {
    var vals = b.rows.map(function (r) { return r[m]; }).sort(function (x, y) { return m === "lpips" ? x - y : y - x; });
    return [vals[0], vals.filter(function (x) { return x !== vals[0]; })[0]];
  }
  function initTable9() {
    var tbl = $("#t9Table"), tabs = $("#t9Tabs"); if (!tbl || !tabs || !MATCHED.length) return;
    var blocks = [];                                    // world models and benchmark order of Table 1
    ((P.table1_full && P.table1_full.blocks) || []).forEach(function (blk) {
      var bs = blk.benches.map(function (x) { return BENCH[x.name]; }).filter(Boolean);
      if (bs.length) blocks.push({ model: blk.model, benches: bs });
    });
    if (!blocks.length) MATCHED.forEach(function (b) {
      var last = blocks[blocks.length - 1];
      if (last && last.model === b.model) last.benches.push(b); else blocks.push({ model: b.model, benches: [b] });
    });
    function draw(bi) {
      var blk = blocks[bi];
      var h1 = '<tr><th rowspan="2" scope="col" class="t-method t-corner">Method<span class="t-mrow">' + blk.model + "</span></th>";
      var h2 = "<tr>", cg = '<colgroup><col class="c-method">';
      blk.benches.forEach(function (b, k) {
        cg += '<col span="3">';
        h1 += '<th colspan="3" scope="colgroup" class="t-group' + (k ? " t-sep" : "") + '"><span class="t-group__name">' + b.name +
          '</span><span class="t-group__task">every method at ' + b.speed.toFixed(2) + "×</span></th>";
        T9_COLS.forEach(function (c, i) {
          h2 += '<th scope="col" class="t-col' + (i === 0 && k ? " t-sep" : "") + '">' + c[1] + " " + dirArrow(c[2]) + "</th>";
        });
      });
      var body = "";
      T9_METHODS.forEach(function (m) {
        var isD = m === "DARC", isRef = m === "Unaccelerated";
        body += '<tr class="' + (isD ? "is-darc" : isRef ? "is-ref" : "") + '">' + methodCell(m, isRef ? "no cache" : "");
        blk.benches.forEach(function (b, k) {
          if (isRef) { body += '<td colspan="3" class="t-refcell' + (k ? " t-sep" : "") + '">the reference for every value</td>'; return; }
          var r = rowOf(b, m);
          T9_COLS.forEach(function (c, i) {
            var cls = i === 0 && k ? "t-sep" : "";
            if (!r) { body += '<td class="t-num ' + cls + '">-</td>'; return; }
            var top = best2(b, c[0]), mark = r[c[0]] === top[0] ? "b" : r[c[0]] === top[1] ? "u" : "", sub = "";
            if (isD && c[0] === "psnr") {                // DARC's gain over the best other cache, the ΔPSNR of paper Table 2
              var other = Math.max.apply(null, b.rows.filter(function (x) { return x.method !== "DARC"; }).map(function (x) { return x.psnr; }));
              sub = signed(r.psnr - other, 2) + " dB";
            }
            body += numCell(fmtMetric(c[0], r[c[0]], b), sub, mark, "", cls);
          });
        });
        body += "</tr>";
      });
      tbl.innerHTML = cg + "</colgroup><thead>" + h1 + "</tr>" + h2 + "</tr></thead><tbody>" + body + "</tbody>";
      tbl.setAttribute("aria-label", "Fidelity at matched speed, " + blk.model + ", " + blk.benches.map(function (b) { return b.name; }).join(" and "));
    }
    tabsFor(tabs, blocks.map(function (b) { return shortModel(b.model); }), draw, 0);
  }

  /* ------------------------------------------------------------------ routing correlation + ablation */
  function initRouting() {
    var box = $("#routingPlot"), R = P.routing; if (!box || !R) return;
    var groups = [["Own error", R.own], ["Common target", R.common]];
    var VW = 320, L = 106, Rm = 40, rh = 22, gap = 30, y = 8, VH = 0;
    groups.forEach(function (g) { VH += gap + Object.keys(g[1]).length * rh; }); VH += 26;
    var svg = s("svg", { viewBox: "0 0 " + VW + " " + VH, role: "img", "aria-label": "Spearman correlation between routing signal and reuse error" }, box);
    function X(v) { return L + (v + 0.8) / 1.8 * (VW - L - Rm); }
    groups.forEach(function (g) {
      txt(svg, 0, y + 14, g[0], { "class": "rt-grp" }); y += gap - 6;
      Object.keys(g[1]).sort(function (a, b) { return g[1][b] - g[1][a]; }).forEach(function (m) {
        var v = g[1][m], cy = y + rh / 2, isD = m === "DARC";
        txt(svg, 8, cy + 4, m, { "class": "rt-name" + (isD ? " rt-name--darc" : "") });
        s("rect", { x: Math.min(X(0), X(v)), y: cy - 7, width: Math.abs(X(v) - X(0)), height: 14, rx: 4, fill: col(m), opacity: isD ? 1 : 0.75 }, svg);
        txt(svg, v >= 0 ? X(v) + 6 : X(v) - 6, cy + 4, (v >= 0 ? "+" : "-") + Math.abs(v).toFixed(2), { "class": "rt-val", "text-anchor": v >= 0 ? "start" : "end" });
        y += rh;
      });
      y += 6;
    });
    s("line", { x1: X(0), x2: X(0), y1: 26, y2: y, "class": "rt-zero" }, svg);
    [-0.5, 0, 0.5, 1].forEach(function (t) { txt(svg, X(t), y + 16, (t > 0 ? "+" : t < 0 ? "-" : "") + Math.abs(t).toFixed(1), { "class": "r-tick", "text-anchor": "middle" }); });
  }
  function initAblation() {
    var tb = $("#ablTable"), T = P.table4; if (!tb || !T) return;
    var best = { cammc: Math.min.apply(null, T.map(function (r) { return r.cammc; })), psnr: Math.max.apply(null, T.map(function (r) { return r.psnr; })),
      ssim: Math.max.apply(null, T.map(function (r) { return r.ssim; })), lpips: Math.min.apply(null, T.map(function (r) { return r.lpips; })) };
    var html = '<thead><tr><th>Variant</th><th class="c" title="output transport">Out.</th><th class="c" title="online calibration">Cal.</th><th class="c" title="defect routing">Def.</th><th class="c" title="geometry risk">Geo.</th>' +
      "<th>CamMC ↓</th><th>PSNR ↑</th><th>SSIM ↑</th><th>LPIPS ↓</th></tr></thead><tbody>";
    T.forEach(function (r) {
      var full = r.variant === "Full DARC";
      html += '<tr class="' + (full ? "is-darc" : "") + '"><td>' + r.variant + "</td>" + r.parts.map(function (x) { return x ? '<td class="chk">✓</td>' : '<td class="dash">-</td>'; }).join("") +
        ["cammc", "psnr", "ssim", "lpips"].map(function (k) {
          var v = r[k], f = k === "psnr" ? v.toFixed(2) : v.toFixed(3);
          return '<td class="' + (v === best[k] ? "best" : "") + '">' + f + "</td>";
        }).join("") + "</tr>";
    });
    tb.innerHTML = html + "</tbody>";
  }
  // the paper bolds DARC's PSNR, SSIM and LPIPS, the best of every row
  function initAether() {
    var tb = $("#aetherTable"), T = P.table12; if (!tb || !T) return;
    var cols = [["ratio", "Call share", "down", 3, ""], ["speedup", "Speed-up", "up", 2, "×"], ["psnr", "PSNR (dB)", "up", 2, ""],
                ["ssim", "SSIM", "up", 3, ""], ["lpips", "LPIPS", "down", 3, ""]];
    var head = '<tr><th scope="col" class="t-method t-corner">Method<span class="t-mrow">Aether-5B</span></th>' +
      cols.map(function (c) { return '<th scope="col" class="t-col">' + c[1] + " " + dirArrow(c[2]) + "</th>"; }).join("") + "</tr>";
    var body = "";
    T.forEach(function (r) {
      var d = r.method === "DARC";
      body += '<tr class="' + (d ? "is-darc" : "") + '">' + methodCell(r.method, r.published ? "published" : "our run");
      cols.forEach(function (c, i) { body += numCell(r[c[0]].toFixed(c[3]) + c[4], "", d && i >= 2 ? "b" : ""); });
      body += "</tr>";
    });
    tb.innerHTML = '<colgroup><col class="c-method"></colgroup><thead>' + head + "</thead><tbody>" + body + "</tbody>";
    tb.setAttribute("aria-label", "DARC and published caches on Aether-5B with WorldScore");
  }

  /* ------------------------------------------------------------------ bibtex + reveal */
  function initBib() {
    var b = $("#bibCopy"); if (!b) return;
    b.addEventListener("click", function () {
      var t = $("#bibText").innerText;
      function done() { b.textContent = "Copied"; b.classList.add("is-done"); setTimeout(function () { b.textContent = "Copy"; b.classList.remove("is-done"); }, 1600); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () {});
      else { var r = document.createRange(); r.selectNodeContents($("#bibText")); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); try { document.execCommand("copy"); done(); } catch (e) {} }
    });
  }
  var revIO = null;
  function reveal(nodes) {
    if (REDUCE || !("IntersectionObserver" in window)) { nodes.forEach(function (n) { n.classList.add("is-in"); }); return; }
    if (!revIO) revIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); revIO.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
    var vh = window.innerHeight || 800;
    nodes.forEach(function (n) {
      var r = n.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) { n.classList.add("is-in"); return; }      // already on screen: no animation
      if (!n.classList.contains("reveal")) n.classList.add("reveal"); revIO.observe(n);
    });
  }

  function init() {
    initTheme(); initNav(); initPlayToggles(); initHero(); initSlider(); initSchedule(); initRouting(); initAblation(); initTable1(); initTable3(); initTable9();
    initResults(); initExplorer(); initGrid(); initGallery(); initRollout(); initAether(); initBib();
    reveal($$(".section__head, .card, .stat, .loop, .schedule, .prose, .panel, .paperfig, .tpanel"));
  }
  window.addEventListener("beforeprint", function () { $$(".reveal").forEach(function (n) { n.classList.add("is-in"); }); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
