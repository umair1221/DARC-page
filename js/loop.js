/* DARC project page: the animated method figure, "One sampling run, step by step".
   Data: window.DARC_DATA.loop, precomputed by applying DARC's routing rules exactly
   (darc/controller.py) to a toy 24-step run, so every call, forecast, defect, beta refit and exposure value drawn here
   is what the rules produce for that toy. Plain JavaScript, no dependencies. */
(function () {
  "use strict";
  var L = (window.DARC_DATA || {}).loop, fig = document.getElementById("loop");
  if (!fig || !L || !L.steps) return;
  var NS = "http://www.w3.org/2000/svg";
  var REDUCE = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var S = L.steps, N = L.n, EPS = L.eps, CAP = L.span_cap;
  function byId(id) { return document.getElementById(id); }

  /* ------------------------------------------------------------------ svg helpers */
  function el(tag, a, parent, text) {
    var e = document.createElementNS(NS, tag);
    if (a) for (var k in a) if (a[k] !== null && a[k] !== undefined) e.setAttribute(k, a[k]);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function label(parent, x, y, base, subscript, cls, anchor) {   // text with an optional subscript
    var t = el("text", { x: x, y: y, "class": cls || "lp-lbl", "text-anchor": anchor || "start" }, parent);
    el("tspan", null, t, base);
    if (subscript) el("tspan", { dy: 3.5, "font-size": "78%" }, t, subscript);
    return t;
  }
  function fresh(box, w, hgt, aria) {
    box.innerHTML = "";
    return el("svg", { viewBox: "0 0 " + w + " " + hgt, role: "img", "aria-label": aria }, box);
  }
  function num(x, d) { return (x < 0 ? "-" : "") + Math.abs(x).toFixed(d); }

  /* ------------------------------------------------------------------ derived quantities */
  var lastCall = [], calls = 0;
  (function () {
    var la = -1;
    S.forEach(function (s, k) { lastCall[k] = la; if (s.action === "E") { la = k; calls++; } });
  })();
  function prevExposure(k) { return k > 0 ? S[k - 1].exposure : 0; }
  function lastChecked(k) { for (var j = Math.min(k, N - 1); j >= 0; j--) if (S[j].defect !== undefined) return j; return -1; }

  /* ------------------------------------------------------------------ output plot in the anchor frame (alpha) */
  var A_MIN = -1.35, A_MAX = 2.45;
  function anchorFrame(g, box, pr, extra) {
    var y0 = S[pr.a].y, y1 = S[pr.b].y, slope = y1 - y0;
    var ys = [y0, y1, y1 + A_MAX * slope, y1 + A_MIN * slope].concat(extra || []);
    var lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), pad = (hi - lo) * 0.14 || 0.05;
    lo -= pad; hi += pad;
    var F = {
      X: function (a) { return box.x0 + (a - A_MIN) / (A_MAX - A_MIN) * (box.x1 - box.x0); },
      Y: function (v) { return box.y1 - (v - lo) / (hi - lo) * (box.y1 - box.y0); },
      y0: y0, y1: y1, slope: slope
    };
    el("line", { x1: box.x0, x2: box.x1, y1: box.y1 + 6, y2: box.y1 + 6, "class": "lp-axis" }, g);
    [-1, 0, 1, 2].forEach(function (a) {
      el("line", { x1: F.X(a), x2: F.X(a), y1: box.y1 + 3, y2: box.y1 + 9, "class": "lp-axis" }, g);
      el("text", { x: F.X(a), y: box.y1 + 21, "class": "lp-tick", "text-anchor": "middle" }, g, String(a));
    });
    el("text", { x: box.x1, y: box.y1 + 21, "class": "lp-tick", "text-anchor": "end" }, g, "α →");
    el("polygon", { points: [F.X(0), F.Y(y1), F.X(A_MAX), F.Y(y1), F.X(A_MAX), F.Y(y1 + A_MAX * slope)].join(" "), "class": "lp-wedge" }, g);
    el("line", { x1: F.X(A_MIN), y1: F.Y(y1 + A_MIN * slope), x2: F.X(A_MAX), y2: F.Y(y1 + A_MAX * slope), "class": "lp-ref" }, g);
    el("line", { x1: F.X(0), y1: F.Y(y1), x2: F.X(A_MAX), y2: F.Y(y1), "class": "lp-ref" }, g);
    return F;
  }
  function blendLine(g, F, beta, cls) {
    return el("line", { x1: F.X(0), y1: F.Y(F.y1), x2: F.X(A_MAX), y2: F.Y(F.y1 + beta * A_MAX * F.slope), "class": cls }, g);
  }
  function endLabels(g, F, items) {        // right-hand labels of the lines, pushed apart so they never overlap
    items.forEach(function (it) { it.y = F.Y(it.v); });
    items.sort(function (a, b) { return a.y - b.y; });
    for (var i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < 12) items[i].y = items[i - 1].y + 12;
    items.forEach(function (it) { el("text", { x: F.X(A_MAX) + 5, y: it.y + 4, "class": it.cls }, g, it.text); });
  }
  function anchors(g, F) {
    el("circle", { cx: F.X(-1), cy: F.Y(F.y0), r: 4.5, "class": "lp-anchor" }, g);
    el("circle", { cx: F.X(0), cy: F.Y(F.y1), r: 4.5, "class": "lp-anchor" }, g);
    var up0 = F.y0 >= F.y1;
    label(g, F.X(-1), F.Y(F.y0) + (up0 ? -9 : 17), "Y", "0", "lp-lbl lp-lbl--ink", "middle");
    label(g, F.X(0), F.Y(F.y1) + (up0 ? 17 : -9), "Y", "1", "lp-lbl lp-lbl--ink", "middle");
  }

  /* ------------------------------------------------------------------ 1. predict */
  var PX = function (p) { return 26 + p * 300; }, PY = function (v) { return 88 - v * 300; };
  function drawPredict(k) {
    var svg = fresh(byId("lpPredictFig"), 360, 252, "Forecast of the network output from the last two fresh outputs");
    var s = S[Math.min(k, N - 1)], pr = s.pred;
    el("text", { x: 4, y: 12, "class": "lp-cap" }, svg, "states");
    el("polyline", { points: S.map(function (q) { return PX(q.x[0]) + "," + PY(q.x[1]); }).join(" "), "class": "lp-path" }, svg);
    for (var j = 0; j < Math.min(k, N); j++) el("circle", { cx: PX(S[j].x[0]), cy: PY(S[j].x[1]), r: 2.2, "class": S[j].action === "E" ? "lp-dot-call" : "lp-dot-past" }, svg);
    el("line", { x1: 0, x2: 360, y1: 101, y2: 101, "class": "lp-rule" }, svg);
    el("text", { x: 4, y: 116, "class": "lp-cap" }, svg, "outputs");
    if (!pr) {
      el("circle", { cx: PX(s.x[0]), cy: PY(s.x[1]), r: 5, "class": "lp-cur" }, svg);
      el("text", { x: 180, y: 178, "class": "lp-empty", "text-anchor": "middle" }, svg, "No forecast yet.");
      el("text", { x: 180, y: 198, "class": "lp-empty lp-empty--sub", "text-anchor": "middle" }, svg, "The first calls collect two anchors.");
      return;
    }
    // states: anchors, the line through them, the current state and its drift off that line
    var A = S[pr.a].x, B = S[pr.b].x, cx = B[0] - A[0], cy = B[1] - A[1];
    var ext = Math.max(pr.alpha_x, 0.4) + 0.45;
    el("line", { x1: PX(A[0]), y1: PY(A[1]), x2: PX(B[0]), y2: PY(B[1]), "class": "lp-chord" }, svg);
    el("line", { x1: PX(B[0]), y1: PY(B[1]), x2: PX(B[0] + ext * cx), y2: PY(B[1] + ext * cy), "class": "lp-chord-ext" }, svg);
    var Fx = B[0] + pr.alpha_x * cx, Fy = B[1] + pr.alpha_x * cy, X = s.x;
    el("line", { x1: PX(X[0]), y1: PY(X[1]), x2: PX(Fx), y2: PY(Fy), "class": "lp-drift" }, svg);
    el("circle", { cx: PX(Fx), cy: PY(Fy), r: 2.4, "class": "lp-foot" }, svg);
    el("circle", { cx: PX(A[0]), cy: PY(A[1]), r: 4.2, "class": "lp-anchor" }, svg);
    el("circle", { cx: PX(B[0]), cy: PY(B[1]), r: 4.2, "class": "lp-anchor" }, svg);
    el("circle", { cx: PX(X[0]), cy: PY(X[1]), r: 9, "class": "lp-halo" }, svg);
    el("circle", { cx: PX(X[0]), cy: PY(X[1]), r: 5, "class": "lp-cur" }, svg);
    // labels sit off the anchor line: "anchors" on one side of it, x_k and its drift on the side where x_k is
    var sx = PX(B[0]) - PX(A[0]), sy = PY(B[1]) - PY(A[1]), sl = Math.hypot(sx, sy) || 1, nx = -sy / sl, ny = sx / sl;
    var side = (PX(X[0]) - PX(Fx)) * nx + (PY(X[1]) - PY(Fy)) * ny >= 0 ? 1 : -1;
    var mx = (PX(A[0]) + PX(B[0])) / 2 - side * nx * 13, my = (PY(A[1]) + PY(B[1])) / 2 - side * ny * 13 + 4;
    el("text", { x: mx, y: Math.max(12, Math.min(96, my)), "class": "lp-lbl", "text-anchor": -side * nx > 0.4 ? "start" : -side * nx < -0.4 ? "end" : "middle" }, svg, "anchors");
    var dpx = Math.hypot(PX(X[0]) - PX(Fx), PY(X[1]) - PY(Fy));
    var ux = dpx > 1 ? (PX(X[0]) - PX(Fx)) / dpx : nx * side, uy = dpx > 1 ? (PY(X[1]) - PY(Fy)) / dpx : ny * side;
    var lx = PX(X[0]) + ux * 14, ly = PY(X[1]) + uy * 14 + 4;
    label(svg, lx, Math.max(12, Math.min(98, ly)), "x", "k", "lp-lbl lp-lbl--teal", ux > 0.35 ? "start" : ux < -0.35 ? "end" : "middle");
    if (dpx > 14) {                        // beside the middle of the drift segment, on its right-hand normal
      var px = -uy, py = ux, ddx = (PX(X[0]) + PX(Fx)) / 2 + px * 7, ddy = (PY(X[1]) + PY(Fy)) / 2 + py * 7 + 4;
      el("text", { x: ddx, y: Math.max(13, Math.min(97, ddy)), "class": "lp-lbl lp-lbl--amber", "text-anchor": px >= 0 ? "start" : "end" }, svg, "drift");
    }
    // outputs: hold, extend, the calibrated blend between them, and the forecasts of this run
    var run = [];
    for (var i = lastCall[Math.min(k, N - 1)] + 1; i <= Math.min(k, N - 1); i++) if (S[i].pred) run.push(S[i]);
    var F = anchorFrame(svg, { x0: 30, x1: 300, y0: 124, y1: 222 }, pr, run.map(function (q) { return q.pred.yhat; }));
    blendLine(svg, F, pr.beta, "lp-blend");
    anchors(svg, F);
    run.forEach(function (q, n) {
      var last = n === run.length - 1;
      if (last) {
        el("line", { x1: F.X(q.pred.alpha), x2: F.X(q.pred.alpha), y1: F.Y(q.pred.yhat), y2: 228, "class": "lp-guide" }, svg);
        el("circle", { cx: F.X(q.pred.alpha), cy: F.Y(q.pred.yhat), r: 9, "class": "lp-halo" }, svg);
      }
      el("circle", { cx: F.X(q.pred.alpha), cy: F.Y(q.pred.yhat), r: last ? 5 : 3.4, "class": "lp-fc" + (last ? "" : " lp-fc--past") }, svg);
    });
    var cur = run[run.length - 1];
    if (cur) label(svg, F.X(cur.pred.alpha) - 8, F.Y(cur.pred.yhat) + (F.slope * pr.beta > 0 ? 18 : -10), "Ŷ", "k", "lp-lbl lp-lbl--teal", "end");
    endLabels(svg, F, [
      { v: F.y1, text: "hold", cls: "lp-lbl" },
      { v: F.y1 + A_MAX * F.slope, text: "extend", cls: "lp-lbl" },
      { v: F.y1 + pr.beta * A_MAX * F.slope, text: "β " + pr.beta.toFixed(2), cls: "lp-lbl lp-lbl--teal" }
    ]);
  }

  /* ------------------------------------------------------------------ 2. measure */
  function drawMeasure(k) {
    var svg = fresh(byId("lpMeasureFig"), 360, 252, "The saved forecast checked against the fresh output");
    var j = lastChecked(k);
    if (j < 0) {
      el("text", { x: 180, y: 116, "class": "lp-empty", "text-anchor": "middle" }, svg, "Nothing to check yet.");
      el("text", { x: 180, y: 136, "class": "lp-empty lp-empty--sub", "text-anchor": "middle" }, svg, "The first forecast is checked at step 3.");
      return;
    }
    var s = S[j], pr = s.pred, g = el("g", { "class": j === k ? "" : "lp-dim" }, svg);
    var F = anchorFrame(g, { x0: 30, x1: 300, y0: 26, y1: 136 }, pr, [s.y, pr.yhat]);
    blendLine(g, F, pr.beta, "lp-blend lp-blend--old");
    blendLine(g, F, s.beta_new, "lp-blend");
    anchors(g, F);
    var ax = F.X(pr.alpha), yh = F.Y(pr.yhat), yt = F.Y(s.y);
    el("line", { x1: ax, x2: ax, y1: yh, y2: yt, "class": "lp-defect" }, g);
    el("line", { x1: ax - 4, x2: ax + 4, y1: yh, y2: yh, "class": "lp-defect" }, g);
    el("line", { x1: ax - 4, x2: ax + 4, y1: yt, y2: yt, "class": "lp-defect" }, g);
    el("circle", { cx: ax, cy: yh, r: 5, "class": "lp-fc" }, g);
    el("circle", { cx: ax, cy: yt, r: 5, "class": "lp-truth" }, g);
    // a key row instead of point labels, which would sit on the lines when the forecast was close
    var KY = 177;
    el("circle", { cx: 10, cy: KY - 4, r: 4.5, "class": "lp-truth" }, g);
    label(g, 19, KY, "Y", "k", "lp-lbl lp-lbl--ink");
    el("text", { x: 38, y: KY, "class": "lp-lbl" }, g, "fresh output");
    el("circle", { cx: 128, cy: KY - 4, r: 4.5, "class": "lp-fc" }, g);
    label(g, 137, KY, "Ŷ", "k", "lp-lbl lp-lbl--teal");
    el("text", { x: 156, y: KY, "class": "lp-lbl" }, g, "saved forecast");
    el("line", { x1: 258, x2: 258, y1: KY - 9, y2: KY + 1, "class": "lp-defect" }, g);
    el("text", { x: 266, y: KY, "class": "lp-lbl" }, g, "defect d");
    el("text", { x: 4, y: 12, "class": "lp-cap" }, g, "check at the call");
    el("text", { x: 356, y: 14, "class": "lp-lbl lp-lbl--amber lp-lbl--big", "text-anchor": "end" }, g, "d = " + (100 * s.defect).toFixed(1) + "%");
    endLabels(g, F, [
      { v: F.y1, text: "hold", cls: "lp-lbl" },
      { v: F.y1 + A_MAX * F.slope, text: "extend", cls: "lp-lbl" },
      { v: F.y1 + s.beta_new * A_MAX * F.slope, text: "new β", cls: "lp-lbl lp-lbl--teal" }
    ]);
    // the blend weight, refit to where the true output fell between holding and extending
    var tx0 = 40, tx1 = 300, TY = 222, TX = function (b) { return tx0 + b * (tx1 - tx0); };
    el("line", { x1: 0, x2: 360, y1: 190, y2: 190, "class": "lp-rule" }, g);
    el("text", { x: 4, y: 206, "class": "lp-cap" }, g, "refit β");
    el("text", { x: 356, y: 206, "class": "lp-mono lp-mono--ink", "text-anchor": "end" }, g, s.beta_old.toFixed(2) + " → " + s.beta_new.toFixed(2));
    el("line", { x1: tx0, x2: tx1, y1: TY, y2: TY, "class": "lp-track" }, g);
    el("text", { x: tx0, y: TY + 20, "class": "lp-tick", "text-anchor": "start" }, g, "hold, β = 0");
    el("text", { x: tx1, y: TY + 20, "class": "lp-tick", "text-anchor": "end" }, g, "extend, β = 1");
    if (Math.abs(TX(s.beta_new) - TX(s.beta_old)) > 12) {
      var dir = s.beta_new > s.beta_old ? 1 : -1;
      el("path", { d: "M" + (TX(s.beta_old) + dir * 9) + " " + TY + " L" + (TX(s.beta_new) - dir * 10) + " " + TY, "class": "lp-arrow", "marker-end": "url(#lpArrow)" }, g);
    }
    var defs = el("defs", null, svg);
    var mk = el("marker", { id: "lpArrow", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto" }, defs);
    el("path", { d: "M0 0L10 5L0 10z", "class": "lp-arrowhead" }, mk);
    el("circle", { cx: TX(s.beta_old), cy: TY, r: 5.5, "class": "lp-fc" }, g);
    el("circle", { cx: TX(s.beta_new), cy: TY, r: 6, "class": "lp-beta" }, g);
    if (j !== k) {
      var cap = svg.querySelector(".lp-cap");
      if (cap) cap.textContent = "last check, step " + (j + 1);
    }
  }

  /* ------------------------------------------------------------------ 3. reanchor */
  var REASON_SHORT = { bootstrap: "anchor", calibration: "first check", budget: "would pass ε", "span cap": "span cap m", "last step": "last step" };
  function drawReanchor(k) {
    var svg = fresh(byId("lpReanchorFig"), 360, 252, "Exposure score against the budget epsilon");
    var defs = el("defs", null, svg);
    var pat = el("pattern", { id: "lpHatch", width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    el("rect", { width: 6, height: 6, "class": "lp-hatch-bg" }, pat);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 6, "class": "lp-hatch" }, pat);
    var kk = Math.min(k, N - 1), s = S[kk];
    var VMAX = EPS * 1.5, G0 = 26, G1 = 226, GX = 34, GW = 34, GY = function (v) { return G1 - Math.min(v, VMAX) / VMAX * (G1 - G0); };
    el("text", { x: 4, y: 12, "class": "lp-cap" }, svg, "exposure");
    el("rect", { x: GX, y: G0, width: GW, height: G1 - G0, rx: 8, "class": "lp-gauge" }, svg);
    var start = lastCall[kk] + 1;
    for (var i = start; i <= kk; i++) {
      if (S[i].action !== "T") continue;
      el("rect", { x: GX + 3, y: GY(S[i].exposure), width: GW - 6, height: Math.max(1.2, GY(prevExposure(i)) - GY(S[i].exposure) - 1),
        rx: 2.5, "class": "lp-seg" + (i === kk && k < N ? " lp-seg--new" : "") }, svg);
    }
    if (s.action === "E" && s.reason === "budget") {
      el("rect", { x: GX + 3, y: GY(s.projected), width: GW - 6, height: GY(prevExposure(kk)) - GY(s.projected), rx: 2.5, fill: "url(#lpHatch)", "class": "lp-proj" }, svg);
    }
    el("line", { x1: GX - 6, x2: GX + GW + 6, y1: GY(EPS), y2: GY(EPS), "class": "lp-eps" }, svg);
    el("text", { x: GX + GW + 9, y: GY(EPS) + 4, "class": "lp-lbl lp-lbl--ink" }, svg, "ε");
    el("text", { x: GX + GW / 2, y: G1 + 18, "class": "lp-tick", "text-anchor": "middle" }, svg, "0");

    // the charge of this step, term by term
    var R = 104, y = 34, T = s.action === "T";
    var head = T ? "Prediction, step " + (kk + 1) : "Network call, step " + (kk + 1);
    el("text", { x: R, y: y, "class": "lp-lbl lp-lbl--ink lp-lbl--big" }, svg, head);
    y += 20;
    if (s.increment !== undefined) {
      var rows = [["d", "last check", S[lastChecked(kk - 1)].defect.toFixed(3)], ["Δσ", "step size", s.dsigma.toFixed(4)],
        ["I", "drift", s.inflation.toFixed(2)], ["1/(1-σ)", "signal left", (1 / Math.max(1 - s.sigma, 1e-3)).toFixed(2)]];
      rows.forEach(function (r) {
        el("text", { x: R, y: y, "class": "lp-mono lp-mono--ink" }, svg, r[0]);
        el("text", { x: R + 62, y: y, "class": "lp-lbl" }, svg, r[1]);
        el("text", { x: 352, y: y, "class": "lp-mono", "text-anchor": "end" }, svg, r[2]);
        y += 18;
      });
      el("line", { x1: R, x2: 352, y1: y - 9, y2: y - 9, "class": "lp-rule" }, svg);
      y += 6;
      el("text", { x: R, y: y, "class": "lp-mono lp-mono--ink" }, svg, "+" + s.increment.toFixed(4));
      el("text", { x: 352, y: y, "class": "lp-mono" + (T ? "" : " lp-mono--amber"), "text-anchor": "end" }, svg,
        T ? "= " + s.exposure.toFixed(3) + " of " + EPS.toFixed(2) : s.reason === "budget" ? "→ " + s.projected.toFixed(3) + " ≥ ε" : "→ " + s.projected.toFixed(3));
      y += 22;
    } else {
      var why = { bootstrap: ["The first two steps always call", "the network, to get two anchors."],
        calibration: ["The third call checks the first", "forecast and fits β for the run."],
        "last step": ["The last step is always computed,", "so the output ends on a fresh call."] }[s.reason] || [];
      why.forEach(function (line) { el("text", { x: R, y: y, "class": "lp-lbl lp-lbl--body" }, svg, line); y += 18; });
      y += 8;
    }
    if (!T) {
      el("rect", { x: R, y: y - 14, width: 248, height: 24, rx: 12, "class": "lp-chip" }, svg);
      el("text", { x: R + 12, y: y + 2, "class": "lp-chip__t" }, svg, "call · " + REASON_SHORT[s.reason] + " · exposure → 0");
    }
    // steps since the last call against the span cap m (so at most m - 1 predictions run in a row)
    var span = kk >= 3 ? kk - lastCall[kk] : 0;
    el("text", { x: R, y: 214, "class": "lp-lbl" }, svg, "steps since the last call");
    el("text", { x: 352, y: 214, "class": "lp-mono", "text-anchor": "end" }, svg, span + " / m = " + CAP);
    for (var p = 0; p < CAP; p++) el("circle", { cx: R + 9 + p * 24.4, cy: 232, r: 5, "class": "lp-pip" + (p < span ? (p === CAP - 1 || (!T && p === span - 1) ? " is-on is-call" : " is-on") : "") }, svg);
  }

  /* ------------------------------------------------------------------ timeline */
  function drawTimeline(k) {
    var box = byId("loopTimeline"), w = Math.max(300, Math.round(box.clientWidth || 700));
    var svgBox = box.querySelector(".loop__tl") || box.insertBefore(document.createElement("div"), box.firstChild);
    svgBox.className = "loop__tl";
    var H = 138, PL = w < 480 ? 24 : 30, PR = 6, cw = (w - PL - PR) / N, svg = fresh(svgBox, w, H, "Schedule of the worked example, network calls and predictions");
    var VMAX = EPS * 1.5, P0 = 70, P1 = 128, YP = function (v) { return P1 - Math.min(v, VMAX) / VMAX * (P1 - P0); };
    var CX = function (j) { return PL + (j + 0.5) * cw; };
    if (k < N) el("rect", { x: PL + k * cw, y: 2, width: cw, height: H - 4, rx: 6, "class": "lt-cursor" }, svg);
    if (w >= 480) el("text", { x: PL - 6, y: 30, "class": "lt-side", "text-anchor": "end" }, svg, "step");
    S.forEach(function (s, j) {
      var x = PL + j * cw + 2, done = j <= k, cls = !done ? "lt-future" : s.action === "E" ? "lt-call" : "lt-pred";
      el("rect", { x: x, y: 12, width: cw - 4, height: 28, rx: Math.min(5, (cw - 4) / 3), "class": cls + (j === k ? " is-cur" : "") }, svg);
      if (cw >= 22 || j % 4 === 0 || j === N - 1) el("text", { x: CX(j), y: 56, "class": "lt-num" + (j === k ? " is-cur" : ""), "text-anchor": "middle" }, svg, String(j + 1));
    });
    el("line", { x1: PL, x2: w - PR, y1: YP(EPS), y2: YP(EPS), "class": "lt-eps" }, svg);
    el("text", { x: PL - 6, y: YP(EPS) + 4, "class": "lt-side", "text-anchor": "end" }, svg, "ε");
    el("text", { x: PL - 6, y: P1, "class": "lt-side", "text-anchor": "end" }, svg, "0");
    el("line", { x1: PL, x2: w - PR, y1: P1, y2: P1, "class": "lt-base" }, svg);
    var pts = [];
    for (var j = 0; j <= Math.min(k, N - 1); j++) {
      var s = S[j];
      if (s.action === "E" && s.projected !== undefined && s.reason === "budget" && j > 0)
        el("line", { x1: CX(j - 1), y1: YP(S[j - 1].exposure), x2: CX(j), y2: YP(s.projected), "class": "lt-spike" }, svg);
      pts.push(CX(j).toFixed(1) + "," + YP(s.exposure).toFixed(1));
    }
    el("polyline", { points: pts.join(" "), "class": "lt-line" }, svg);
    for (j = 0; j <= Math.min(k, N - 1); j++) if (S[j].action === "T") el("circle", { cx: CX(j), cy: YP(S[j].exposure), r: 2.6, "class": "lt-pt" }, svg);
    S.forEach(function (s, j) {
      var hit = el("rect", { x: PL + j * cw, y: 0, width: cw, height: H, "class": "lt-hit" }, svg);
      el("title", null, hit, "Step " + (j + 1) + (j <= k ? (s.action === "E" ? ", network call" : ", prediction") : ""));
      hit.addEventListener("click", function () { stop(); go(j); });
    });
  }

  /* ------------------------------------------------------------------ the state: noise level of the latent */
  var canvas = byId("loopCanvas"), ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  var img = new Image(), noise = null, shownSigma = 1, sigmaAnim = 0;
  function makeNoise() {
    var c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
    var x = c.getContext("2d"), d = x.createImageData(c.width, c.height), seed = 7;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 4294967296; }
    function gauss() { return Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()); }
    for (var i = 0; i < d.data.length; i += 4) {
      var shared = gauss();
      for (var ch = 0; ch < 3; ch++) {
        var g = gauss();
        // 0.8 shared + 0.6 own draw is still N(0, 1) per channel but reads as grain rather than confetti (0.55 = contrast)
        d.data[i + ch] = Math.max(0, Math.min(255, 127.5 * (0.55 * (0.8 * shared + 0.6 * g) + 1)));
      }
      d.data[i + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    return c;
  }
  function paint(sigma) {        // x_sigma = (1 - sigma) x_0 + sigma eps, the flow-matching interpolation, in display space
    if (!ctx) return;
    if (!noise) noise = makeNoise();
    ctx.globalAlpha = 1; ctx.drawImage(noise, 0, 0);
    if (img.complete && img.naturalWidth) { ctx.globalAlpha = Math.max(0, Math.min(1, 1 - sigma)); ctx.drawImage(img, 0, 0, canvas.width, canvas.height); }
    ctx.globalAlpha = 1;
    byId("loopSigma").textContent = "σ = " + sigma.toFixed(3);
  }
  function setSigma(target) {
    cancelAnimationFrame(sigmaAnim);
    var from = shownSigma, t0 = null, dur = REDUCE ? 0 : 300;
    function frame(t) {
      if (t0 === null) t0 = t;
      var u = dur ? Math.min(1, (t - t0) / dur) : 1, e = u * (2 - u);
      shownSigma = from + (target - from) * e; paint(shownSigma);
      if (u < 1) sigmaAnim = requestAnimationFrame(frame);
    }
    sigmaAnim = requestAnimationFrame(frame);
  }
  img.onload = function () { paint(shownSigma); };
  img.src = "assets/img/loop_frame.webp";

  /* ------------------------------------------------------------------ status and playback */
  var REASON = {
    bootstrap: "Network call. The first two calls give DARC its two anchors.",
    calibration: "Network call. The third call checks the first forecast and fits β.",
    budget: "Network call. One more prediction would push the exposure past ε.",
    "span cap": "Network call. Ten steps have passed since the last call, the span cap m.",
    "last step": "Network call. The last step is always computed."
  };
  function status(k) {
    var el2 = byId("loopStatus");
    if (k >= N) {
      el2.innerHTML = "<b>Done.</b> " + calls + " of " + N + " steps called the network (" + Math.round(100 * calls / N) + "%), and the other " + (N - calls) + " were predicted.";
      return;
    }
    var s = S[k];
    el2.innerHTML = "<b>Step " + (k + 1) + " of " + N + "</b><span class=\"loop__sep\"></span>σ = " + s.sigma.toFixed(3) + "<span class=\"loop__sep\"></span>" +
      (s.action === "T" ? "Predicted, no network call. Exposure " + s.exposure.toFixed(3) + " of ε = " + EPS.toFixed(2) + "." : REASON[s.reason]);
  }
  var cur = REDUCE ? 11 : 0, playing = !REDUCE, visible = false, timer = 0;
  function render() {
    var k = cur, T = k < N && S[k].action === "T", E = k < N && S[k].action === "E";
    status(k);
    setSigma(k < N ? S[k].sigma : 0);
    drawTimeline(k); drawPredict(k); drawMeasure(k); drawReanchor(k);
    byId("lpPredict").classList.toggle("is-active", T);
    byId("lpMeasure").classList.toggle("is-active", E && S[k].defect !== undefined);
    byId("lpReanchor").classList.toggle("is-active", k < N && k >= 3);
    fig.classList.toggle("is-paused", !playing);
    var pb = byId("loopPlay"); pb.setAttribute("aria-label", playing ? "Pause" : "Play");
  }
  function dur(k) { return k >= N ? 2600 : S[k].action === "E" ? 1400 : 700; }
  function tick() {
    clearTimeout(timer);
    if (!playing || !visible) return;
    timer = setTimeout(function () { cur = cur >= N ? 0 : cur + 1; render(); tick(); }, dur(cur));
  }
  function go(k) { cur = Math.max(0, Math.min(N, k)); render(); }
  function stop() { playing = false; clearTimeout(timer); byId("loopStatus").setAttribute("aria-live", "polite"); }
  byId("loopPlay").addEventListener("click", function () {
    playing = !playing;
    if (playing && cur >= N) cur = 0;
    byId("loopStatus").setAttribute("aria-live", playing ? "off" : "polite");
    render(); tick();
  });
  byId("loopPrev").addEventListener("click", function () { stop(); go(cur - 1); });
  byId("loopNext").addEventListener("click", function () { stop(); go(cur + 1); });
  byId("loopRestart").addEventListener("click", function () { go(0); if (playing) tick(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { es.forEach(function (e) { visible = e.isIntersecting; tick(); }); }, { threshold: 0.25 }).observe(fig);
  } else { visible = true; }
  var rz = 0;
  window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { drawTimeline(cur); }, 150); });
  render(); tick();
})();
