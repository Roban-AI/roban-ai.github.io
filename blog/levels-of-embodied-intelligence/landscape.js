/* Interactive literature-landscape views of the frozen arXiv source data.
   Data is embedded in application/json elements so file:// previews work offline. */
(function () {
  "use strict";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var instances = [];
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

  function reducedMotion() { return Boolean(reduce && reduce.matches); }
  function zh() { return document.documentElement.classList.contains("lang-zh"); }
  function words(en, cn) { return zh() ? cn : en; }
  function number(n) { return Math.round(Number(n)).toLocaleString("en-US"); }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function svg(tag, attrs, text) {
    var node = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (attrs[key] !== undefined && attrs[key] !== null) node.setAttribute(key, attrs[key]);
    });
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function read(id) {
    var node = document.getElementById(id);
    if (!node) return null;
    try { return JSON.parse(node.textContent); } catch (_) { return null; }
  }
  function mount(section, widget) {
    var placeholder = section.querySelector(":scope > .landscape-chart");
    if (placeholder) placeholder.replaceWith(widget);
    else section.appendChild(widget);
  }
  function palette(widget, data) {
    var mode = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    var colors = data.palette && data.palette[mode];
    if (!colors) return;
    ["broad", "narrow", "node", "edge"].forEach(function (name) {
      if (colors[name]) widget.style.setProperty("--landscape-" + name, colors[name]);
    });
  }
  function watchSize(node, draw) {
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(draw).observe(node);
    else window.addEventListener("resize", draw);
  }
  function observeSeen(node, onChange, threshold) {
    if (typeof IntersectionObserver === "undefined") { onChange(true); return; }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { onChange(entry.isIntersecting); });
    }, { threshold: threshold || 0.2 }).observe(node);
  }
  function scopeLabel(key) { return key === "broad" ? words("Broad scope", "广义具身") : words("Narrow scope", "狭义具身"); }
  function easeQuad(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }

  /* ------------------------------------------------------------------
     Annual Trend Chart: Playhead Sweep (2010->2026) + Surge Expansion
     ------------------------------------------------------------------ */
  function annual(section, data) {
    var rows = (data.rows || []).map(function (row) {
      return { year: Number(row.year), broad: Number(row.six_query_union), narrow: Number(row.physical_robot_subset) };
    });
    if (!rows.length) return;

    var LAST = rows.length - 1;
    var SPLIT = Math.max(1, rows.findIndex(function (r) { return r.year === 2023; }));
    if (SPLIT < 0 || SPLIT >= LAST) SPLIT = Math.max(1, LAST - 3);
    var MAX_Y = Math.max(9000, Math.ceil(Math.max.apply(null, rows.map(function (r) { return r.broad; })) / 1000) * 1000);

    var mode = "both";
    var focusIdx = LAST;
    var stretchW = reducedMotion() ? 1 : 0;
    var animPos = LAST;
    var raf = 0, visible = false, hasPlayed = false, isSettled = reducedMotion(), scrubbing = false;
    var t0 = 0;
    var SWEEP_MS = 2200, HOLD_MS = 500, EXPAND_MS = 1000;

    var widget = el("div", "landscape-widget");
    var toolbar = el("div", "landscape-toolbar"), controls = el("div", "landscape-scope-controls");
    var buttons = {};
    ["both", "broad", "narrow"].forEach(function (key) {
      var button = el("button", "btn btn-ghost btn-sm landscape-scope");
      button.type = "button";
      button.dataset.scope = key;
      button.addEventListener("click", function () {
        mode = key;
        syncLabels();
        updateState(focusIdx, stretchW, true);
      });
      buttons[key] = button;
      controls.appendChild(button);
    });
    var replayBtn = el("button", "btn btn-ghost btn-sm landscape-replay");
    replayBtn.type = "button";
    var replayIcon = svg("svg", { viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
    replayIcon.appendChild(svg("path", { d: "M3.5 10a6.5 6.5 0 1 0 1.9-4.6L3.5 7.3" }));
    replayIcon.appendChild(svg("path", { d: "M3.5 3.6v3.7h3.7" }));
    var replayLabel = el("span");
    replayBtn.append(replayIcon, replayLabel);
    replayBtn.addEventListener("click", function () { startSweep(true); });
    toolbar.append(controls, replayBtn);
    widget.appendChild(toolbar);

    var legend = el("div", "landscape-legend");
    ["broad", "narrow"].forEach(function (key) {
      var item = el("span", "landscape-legend-item");
      item.appendChild(el("span", "landscape-line-key " + key));
      item.appendChild(el("span", "landscape-legend-label"));
      item.dataset.scope = key;
      legend.appendChild(item);
    });
    widget.appendChild(legend);

    var chart = el("div", "landscape-chart");
    widget.appendChild(chart);

    var yearControl = el("div", "landscape-year-control"), label = el("label"), slider = el("input"), output = el("output");
    slider.type = "range"; slider.min = "0"; slider.max = String(LAST); slider.step = "1";
    slider.value = String(focusIdx); slider.id = "landscape-year";
    label.htmlFor = slider.id; output.htmlFor = slider.id;
    yearControl.append(label, slider, output);
    widget.appendChild(yearControl);

    var readout = el("div", "landscape-readout");
    readout.setAttribute("aria-live", "polite");
    readout.setAttribute("aria-atomic", "true");
    var values = {};
    ["broad", "narrow"].forEach(function (key) {
      var item = el("span"), text = el("span"), value = el("strong");
      item.append(text, value);
      readout.appendChild(item);
      values[key] = { item: item, text: text, value: value };
    });
    widget.appendChild(readout);

    var note = el("p", "landscape-partial-note");
    widget.appendChild(note);
    mount(section, widget);

    slider.addEventListener("input", function () {
      cancelAnimationFrame(raf);
      focusIdx = Number(slider.value);
      isSettled = true;
      stretchW = 1;
      animPos = focusIdx;
      updateState(focusIdx, 1, false);
    });

    // Cached SVG refs updated in-place without rebuilding DOM
    var scene = null;

    function buildScene() {
      var width = Math.max(240, chart.clientWidth || 700);
      var compact = width < 540;
      var height = width < 480 ? 295 : 340;
      var box = { left: compact ? 42 : 52, right: width - (compact ? 18 : 158), top: 34, bottom: height - 38 };
      var plotW = Math.max(80, box.right - box.left);
      var plotH = Math.max(80, box.bottom - box.top);

      var image = svg("svg", {
        viewBox: "0 0 " + width + " " + height,
        height: height,
        role: "img",
        "aria-labelledby": "annual-chart-title annual-chart-desc",
        class: "is-scrubbing" + (isSettled ? " is-settled" : "")
      });
      image.appendChild(svg("title", { id: "annual-chart-title" }, words("Annual arXiv keyword candidates, 2010–2026", "2010—2026 年 arXiv 关键词候选论文")));
      image.appendChild(svg("desc", { id: "annual-chart-desc" }, words("Broad scope covers 16,898 candidates across six queries; narrow scope covers 11,945 physical-robot candidates. Dashed final segment marks partial-year 2026 through December 1.", "广义样本涵盖六组检索去重后共 16,898 篇；狭义样本涵盖物理机器人子集 11,945 篇。末段虚线表示截至 12 月 1 日尚未满全年的 2026 年。")));

      var defs = svg("defs");
      var clip = svg("clipPath", { id: "annual-trend-clip" });
      var wipeRect = svg("rect", { x: box.left - 3, y: 0, width: plotW + 6, height: height });
      clip.appendChild(wipeRect);
      defs.appendChild(clip);

      [["broad", 0.14], ["narrow", 0.16]].forEach(function (pair) {
        var key = pair[0], op = pair[1];
        var grad = svg("linearGradient", { id: "annual-grad-" + key, x1: "0", y1: "0", x2: "0", y2: "1" });
        var s1 = svg("stop", { offset: "0%", "stop-opacity": String(op) });
        var s2 = svg("stop", { offset: "100%", "stop-opacity": "0" });
        grad.append(s1, s2);
        defs.appendChild(grad);
      });
      image.appendChild(defs);

      var zoomBand = svg("rect", { x: box.left, y: box.top - 4, width: 0, height: plotH + 4, class: "annual-zoom-band", rx: "4", opacity: "0" });
      var zoomLabel = svg("text", { x: box.left, y: box.top + 12, class: "annual-zoom-label", opacity: "0" }, words("2023–2026* surge", "2023–2026* 加速期"));
      image.append(zoomBand, zoomLabel);

      for (var tick = 0; tick <= MAX_Y; tick += 3000) {
        var ty = box.bottom - tick / MAX_Y * plotH;
        image.appendChild(svg("line", { x1: box.left, y1: ty, x2: box.right, y2: ty, class: "landscape-grid" }));
        image.appendChild(svg("text", { x: box.left - 8, y: ty + 4, "text-anchor": "end" }, number(tick)));
      }
      image.appendChild(svg("line", { x1: box.left, y1: box.bottom, x2: box.right, y2: box.bottom, class: "landscape-axis" }));

      // Base and surge-era ticks carefully spaced so they never collide on desktop or mobile
      var tickSpecs = compact
        ? [{ i: 0, kind: "always" }, { i: 8, kind: "always" }, { i: 12, kind: "early" }, { i: 13, kind: "late" }, { i: 15, kind: "late" }, { i: LAST, kind: "always", suffix: "*" }]
        : [{ i: 0, kind: "always" }, { i: 4, kind: "always" }, { i: 8, kind: "always" }, { i: 12, kind: "early" }, { i: 13, kind: "late" }, { i: 14, kind: "late" }, { i: 15, kind: "late" }, { i: LAST, kind: "always", suffix: "*" }];

      var ticks = tickSpecs.filter(function (t) { return t.i >= 0 && t.i <= LAST; }).map(function (t) {
        var line = svg("line", { x1: box.left, y1: box.bottom, x2: box.left, y2: box.bottom + 5, class: "landscape-axis" });
        var txt = svg("text", { x: box.left, y: box.bottom + 21, "text-anchor": "middle" }, String(rows[t.i].year) + (t.suffix || ""));
        image.append(line, txt);
        return { i: t.i, kind: t.kind, line: line, text: txt };
      });

      var clipGroup = svg("g", { "clip-path": "url(#annual-trend-clip)" });
      var seriesEls = {};
      ["broad", "narrow"].forEach(function (key) {
        var area = svg("path", { d: "", class: "annual-area annual-area-" + key });
        var solid = svg("path", { d: "", class: "landscape-line landscape-" + key });
        var partial = svg("path", { d: "", class: "landscape-line landscape-" + key + " landscape-partial" });
        clipGroup.append(area, solid, partial);
        seriesEls[key] = { area: area, solid: solid, partial: partial };
      });
      image.appendChild(clipGroup);

      var playhead = svg("line", { x1: box.left, y1: box.top - 4, x2: box.left, y2: box.bottom, class: "annual-playhead" });
      var playheadYear = svg("text", { x: box.left, y: box.top - 12, "text-anchor": "middle", class: "annual-playhead-year" }, "");
      image.append(playhead, playheadYear);

      var dots = {}, endLabels = {};
      ["broad", "narrow"].forEach(function (key) {
        var halo = svg("circle", { cx: box.left, cy: box.bottom, r: 5, class: "annual-dot-halo " + key });
        var dot = svg("circle", { cx: box.left, cy: box.bottom, r: 4.5, class: "landscape-focus-dot " + key });
        image.append(halo, dot);
        dots[key] = { dot: dot, halo: halo };

        var g = svg("g", { class: "annual-end-label" });
        if (compact) g.setAttribute("display", "none");
        var lead = svg("line", { x1: box.right + 5, y1: box.bottom, x2: box.right + 14, y2: box.bottom, class: "annual-lead-line" });
        var numTxt = svg("text", { x: box.right + 17, y: box.bottom, class: "annual-end-num " + key }, "");
        var subTxt = svg("text", { x: box.right + 17, y: box.bottom + 15, class: "annual-end-sub" }, scopeLabel(key));
        g.append(lead, numTxt, subTxt);
        image.appendChild(g);
        endLabels[key] = { group: g, lead: lead, num: numTxt, sub: subTxt };
      });

      var hitRect = svg("rect", { x: box.left, y: box.top - 10, width: plotW + 12, height: plotH + 14, fill: "transparent" });
      function idxFromPointer(event) {
        var bounds = image.getBoundingClientRect();
        var px = (event.clientX - bounds.left) * width / bounds.width;
        var f = (px - box.left) / plotW;
        var s1 = (1 - stretchW) / LAST + stretchW * 0.44 / SPLIT;
        var s2 = (1 - stretchW) / LAST + stretchW * 0.56 / (LAST - SPLIT);
        var pos = f <= s1 * SPLIT ? f / s1 : SPLIT + (f - s1 * SPLIT) / s2;
        return Math.max(0, Math.min(LAST, Math.round(pos)));
      }
      hitRect.addEventListener("pointerdown", function (e) {
        scrubbing = true; cancelAnimationFrame(raf); isSettled = true; stretchW = 1;
        focusIdx = idxFromPointer(e); animPos = focusIdx;
        syncLabels(); updateState(focusIdx, 1, false);
      });
      hitRect.addEventListener("pointermove", function (e) {
        if (e.pointerType !== "mouse") return;
        scrubbing = true; cancelAnimationFrame(raf); isSettled = true; stretchW = 1;
        var next = idxFromPointer(e);
        if (next !== focusIdx || stretchW !== 1) {
          focusIdx = next; animPos = focusIdx;
          syncLabels(); updateState(focusIdx, 1, false);
        }
      });
      image.addEventListener("pointerleave", function () {
        if (!scrubbing) return;
        scrubbing = false;
        focusIdx = Number(slider.value);
        animPos = focusIdx;
        updateState(focusIdx, stretchW, true);
      });
      image.appendChild(hitRect);
      chart.replaceChildren(image);

      scene = {
        width: width, compact: compact, box: box, plotW: plotW, plotH: plotH,
        svg: image, wipeRect: wipeRect, zoomBand: zoomBand, zoomLabel: zoomLabel,
        ticks: ticks, seriesEls: seriesEls, playhead: playhead, playheadYear: playheadYear,
        dots: dots, endLabels: endLabels
      };
      syncLabels();
      updateState(animPos, stretchW, !hasPlayed && !isSettled ? false : true);
    }

    function xFor(pos, w) {
      var s1 = (1 - w) / LAST + w * 0.44 / SPLIT;
      var s2 = (1 - w) / LAST + w * 0.56 / (LAST - SPLIT);
      var f = pos <= SPLIT ? s1 * pos : s1 * SPLIT + s2 * (pos - SPLIT);
      return scene.box.left + scene.plotW * f;
    }

    function yFor(val) {
      return scene.box.bottom - Math.max(0, val) / MAX_Y * scene.plotH;
    }

    function valAt(key, pos) {
      if (pos <= 0) return rows[0][key];
      if (pos >= LAST) return rows[LAST][key];
      var i = Math.floor(pos), frac = pos - i;
      return rows[i][key] + (rows[i + 1][key] - rows[i][key]) * frac;
    }

    function syncLabels() {
      palette(widget, data);
      controls.setAttribute("role", "group");
      controls.setAttribute("aria-label", words("Visible scope", "显示范围"));
      ["both", "broad", "narrow"].forEach(function (key) {
        buttons[key].textContent = key === "both" ? words("Both scopes", "同时显示") : scopeLabel(key);
        buttons[key].setAttribute("aria-pressed", String(mode === key));
      });
      replayLabel.textContent = words("Replay", "重播");
      replayBtn.setAttribute("aria-label", words("Replay annual growth animation", "重播逐年增长动画"));
      Array.from(legend.children).forEach(function (item) {
        item.querySelector(".landscape-legend-label").textContent = scopeLabel(item.dataset.scope);
        item.hidden = mode !== "both" && mode !== item.dataset.scope;
      });
      label.textContent = words("Focus year", "查看年份");
      note.textContent = words("*2026 partial year through 1 Dec 2026 · arXiv keyword candidates.", "*2026 年数据截至 12 月 1 日 · arXiv 关键词候选集。");
      if (scene) {
        scene.zoomLabel.textContent = words("2023–2026* surge", "2023–2026* 加速期");
        ["broad", "narrow"].forEach(function (key) {
          var fillColor = getComputedStyle(widget).getPropertyValue("--landscape-" + key).trim();
          var grad = scene.svg.querySelector("#annual-grad-" + key);
          if (grad) Array.from(grad.children).forEach(function (stop) { stop.setAttribute("stop-color", fillColor); });
          scene.endLabels[key].sub.textContent = scopeLabel(key);
        });
      }
    }

    function updateState(pos, w, revealFull) {
      if (!scene) return;
      stretchW = w;
      animPos = pos;
      var idx = Math.round(pos);
      var showYear = rows[idx].year + (idx === LAST ? "*" : "");
      output.textContent = String(rows[idx].year) + (idx === LAST ? words(" · partial year", " · 未满全年") : "");
      slider.setAttribute("aria-label", words("Focus year", "查看年份"));
      slider.setAttribute("aria-valuetext", output.textContent);
      slider.value = String(idx);

      var xSplit = xFor(SPLIT, w);
      scene.zoomBand.setAttribute("x", xSplit.toFixed(1));
      scene.zoomBand.setAttribute("width", Math.max(0, scene.box.right - xSplit).toFixed(1));
      scene.zoomBand.setAttribute("opacity", w.toFixed(2));
      scene.zoomLabel.setAttribute("x", (xSplit + 8).toFixed(1));
      scene.zoomLabel.setAttribute("opacity", Math.max(0, (w - 0.35) / 0.65).toFixed(2));

      scene.ticks.forEach(function (t) {
        var tx = xFor(t.i, w).toFixed(1);
        t.line.setAttribute("x1", tx); t.line.setAttribute("x2", tx);
        t.text.setAttribute("x", tx);
        var op = t.kind === "always" ? 1 : t.kind === "late" ? w : Math.max(0, 1 - w * 1.4);
        t.line.setAttribute("opacity", op.toFixed(2));
        t.text.setAttribute("opacity", op.toFixed(2));
      });

      ["broad", "narrow"].forEach(function (key) {
        var visibleSeries = mode === "both" || mode === key;
        var s = scene.seriesEls[key];
        var dObj = scene.dots[key];
        var eLbl = scene.endLabels[key];
        s.area.style.display = s.solid.style.display = s.partial.style.display = visibleSeries ? "" : "none";
        dObj.dot.style.display = dObj.halo.style.display = visibleSeries ? "" : "none";
        eLbl.group.style.display = (!scene.compact && visibleSeries) ? "" : "none";
        values[key].item.hidden = !visibleSeries;
        values[key].text.textContent = scopeLabel(key);
        var curVal = valAt(key, pos);
        values[key].value.textContent = number(curVal);
        if (!visibleSeries) return;

        var solidD = rows.slice(0, -1).map(function (r, i) {
          return (i ? "L" : "M") + xFor(i, w).toFixed(1) + "," + yFor(r[key]).toFixed(1);
        }).join(" ");
        var partD = "M" + xFor(LAST - 1, w).toFixed(1) + "," + yFor(rows[LAST - 1][key]).toFixed(1)
                  + " L" + xFor(LAST, w).toFixed(1) + "," + yFor(rows[LAST][key]).toFixed(1);
        var fullPts = rows.map(function (r, i) {
          return (i ? "L" : "M") + xFor(i, w).toFixed(1) + "," + yFor(r[key]).toFixed(1);
        }).join(" ");
        var areaD = fullPts + " L" + xFor(LAST, w).toFixed(1) + "," + scene.box.bottom + " L" + xFor(0, w).toFixed(1) + "," + scene.box.bottom + " Z";
        s.solid.setAttribute("d", solidD);
        s.partial.setAttribute("d", partD);
        s.area.setAttribute("d", areaD);
        s.area.setAttribute("fill", "url(#annual-grad-" + key + ")");

        var cx = xFor(pos, w);
        var cy = yFor(curVal);
        dObj.dot.setAttribute("cx", cx.toFixed(1));
        dObj.dot.setAttribute("cy", cy.toFixed(1));
        dObj.halo.setAttribute("cx", cx.toFixed(1));
        dObj.halo.setAttribute("cy", cy.toFixed(1));

        eLbl.num.textContent = number(curVal);
        var dotEndY = yFor(rows[LAST][key]);
        eLbl.lead.setAttribute("y1", dotEndY.toFixed(1));
        eLbl.lead.setAttribute("y2", dotEndY.toFixed(1));
        eLbl.num.setAttribute("y", (dotEndY + 2).toFixed(1));
        eLbl.sub.setAttribute("y", (dotEndY + 17).toFixed(1));
      });

      var px = xFor(pos, w);
      scene.wipeRect.setAttribute("width", revealFull ? String(scene.plotW + 8) : String(Math.max(0, px - scene.box.left + 4)));
      scene.playhead.setAttribute("x1", px.toFixed(1));
      scene.playhead.setAttribute("x2", px.toFixed(1));
      var tagX = Math.min(scene.box.right - 14, Math.max(scene.box.left + 16, px));
      scene.playheadYear.setAttribute("x", tagX.toFixed(1));
      scene.playheadYear.textContent = showYear;
      scene.svg.classList.toggle("is-settled", isSettled);
    }

    function finishSweep() {
      cancelAnimationFrame(raf);
      isSettled = true;
      stretchW = 1;
      focusIdx = LAST;
      animPos = LAST;
      updateState(LAST, 1, true);
    }

    function startSweep(forceReplay) {
      if (reducedMotion()) { finishSweep(); return; }
      if (hasPlayed && !forceReplay) return;
      hasPlayed = true;
      scrubbing = false;
      isSettled = false;
      t0 = 0;
      cancelAnimationFrame(raf);
      function tick(now) {
        if (!visible || scrubbing) { finishSweep(); return; }
        if (!t0) t0 = now;
        var elapsed = now - t0;
        if (elapsed >= SWEEP_MS + HOLD_MS + EXPAND_MS) {
          finishSweep();
          return;
        }
        var p = elapsed < SWEEP_MS ? easeQuad(elapsed / SWEEP_MS) : 1;
        var w = elapsed <= SWEEP_MS + HOLD_MS ? 0 : easeQuad(Math.min(1, (elapsed - SWEEP_MS - HOLD_MS) / EXPAND_MS));
        var pos = LAST * p;
        focusIdx = Math.round(pos);
        updateState(pos, w, false);
        raf = requestAnimationFrame(tick);
      }
      updateState(0, 0, false);
      raf = requestAnimationFrame(tick);
    }

    observeSeen(widget, function (on) {
      visible = on;
      if (scene && scene.svg) scene.svg.classList.toggle("is-offscreen", !on);
      if (on && !hasPlayed && !reducedMotion()) startSweep(false);
      else if (!on && hasPlayed && !isSettled) finishSweep();
    }, 0.25);

    instances.push(function () {
      syncLabels();
      updateState(animPos, stretchW, isSettled || reducedMotion());
    });
    watchSize(chart, buildScene);
    buildScene();
  }

  /* ------------------------------------------------------------------
     Keyword Co-mention Graph: Draw-In Animation + Active Flow Pulses
     ------------------------------------------------------------------ */
  function shortLabel(node) {
    return zh() ? node.label_cn.replace(/(?:部分)?用语$/, "") : node.label.replace(/ terms$/, "");
  }

  function topics(section, data) {
    var counts = data.counts || data, nodes = counts.nodes || [], edges = (counts.edges || []).filter(function (edge) { return edge.display; });
    if (!nodes.length) return;
    var left = ["foundation", "vla", "imitation", "world", "reinforcement", "simulation", "planning"];
    var right = ["memory", "interaction", "manipulation", "dexterity", "tactile", "navigation"];
    var byId = new Map(nodes.map(function (node) { return [node.id, node]; }));
    var selected = null, buttons = new Map(), edgePaths = [], flowGroup = null, entered = reducedMotion();

    var widget = el("div", "landscape-widget"), toolbar = el("div", "landscape-toolbar"), reset = el("button", "btn btn-ghost btn-sm");
    reset.type = "button";
    reset.hidden = true;
    toolbar.append(reset);
    widget.appendChild(toolbar);
    var diagram = el("div", "landscape-topic-chart");
    diagram.dataset.stage = entered ? "interactive" : "idle";
    widget.appendChild(diagram);
    var legend = el("div", "landscape-legend");
    ["node", "edge"].forEach(function (key) {
      var item = el("span", "landscape-legend-item");
      item.appendChild(el("span", "landscape-" + key + "-key"));
      item.appendChild(el("span"));
      legend.appendChild(item);
    });
    widget.appendChild(legend);
    var readout = el("div", "landscape-topic-readout");
    readout.setAttribute("aria-live", "polite");
    readout.setAttribute("aria-atomic", "true");
    widget.appendChild(readout);
    mount(section, widget);

    reset.addEventListener("click", function () { selected = null; update(); });

    function update() {
      palette(widget, data);
      reset.textContent = words("Reset view", "重置视图");
      reset.hidden = selected === null;
      reset.disabled = selected === null;
      toolbar.hidden = selected === null;
      legend.children[0].lastChild.textContent = words("Area: matched papers", "面积：命中论文数");
      legend.children[1].lastChild.textContent = words("Width: co-mentions", "线宽：共同命中数");
      var connected = new Set(selected ? [selected] : nodes.map(function (node) { return node.id; }));
      var links = selected ? edges.filter(function (edge) { return edge.source === selected || edge.target === selected; }) : [];
      links.forEach(function (edge) { connected.add(edge.source); connected.add(edge.target); });

      buttons.forEach(function (button, id) {
        var node = byId.get(id);
        button.querySelector(".landscape-node-name").textContent = shortLabel(node);
        button.querySelector(".landscape-node-count").textContent = number(node.count);
        button.setAttribute("aria-pressed", String(id === selected));
        button.setAttribute("aria-label", shortLabel(node) + ": " + number(node.count) + words(" matched candidate papers. Select to inspect shown co-mentions.", " 篇候选论文命中。选择后查看已展示的共现。"));
        button.title = shortLabel(node) + ": " + number(node.count);
        button.classList.toggle("is-dimmed", !connected.has(id));
        button.style.top = Number(button.dataset.centerY) - button.offsetHeight / 2 + "px";
      });

      if (flowGroup) flowGroup.replaceChildren();
      edgePaths.forEach(function (entry) {
        var chosen = entry.edge.source === selected || entry.edge.target === selected;
        entry.path.classList.toggle("is-dimmed", selected !== null && !chosen);
        entry.path.classList.toggle("is-highlighted", chosen);
        entry.path.firstChild.textContent = shortLabel(byId.get(entry.edge.source)) + " + " + shortLabel(byId.get(entry.edge.target)) + ": " + number(entry.edge.count);
        if (chosen && flowGroup && !reducedMotion()) {
          flowGroup.appendChild(svg("path", { d: entry.path.getAttribute("d"), class: "landscape-topic-flow" }));
        }
      });

      readout.replaceChildren();
      if (!selected) {
        readout.appendChild(el("p", "", words(number(counts.sample_size) + " broad candidates · top 2 co-mentions per group.", number(counts.sample_size) + " 篇广义候选论文 · 每组展示最强的两条共现连线。")));
      } else {
        var lead = el("p"), name = el("strong", "", shortLabel(byId.get(selected)) + " · " + number(byId.get(selected).count));
        lead.appendChild(name);
        lead.appendChild(document.createTextNode(words(" matched candidate papers. Shown co-mentions:", " 篇候选论文命中。图中展示的共同命中：")));
        readout.appendChild(lead);
        var list = el("ul", "landscape-co-mentions");
        links.slice().sort(function (a, b) { return b.count - a.count; }).forEach(function (edge) {
          var other = edge.source === selected ? edge.target : edge.source;
          var item = el("li", "", shortLabel(byId.get(other)));
          item.appendChild(el("b", "", number(edge.count)));
          list.appendChild(item);
        });
        readout.appendChild(list);
      }
    }

    function draw() {
      var width = Math.max(240, diagram.clientWidth || 800), small = width < 620;
      var row = small ? 90 : 70, top = 38, height = top * 2 + 6 * row;
      var leftX = width * (small ? .45 : .34), rightX = width * (small ? .55 : .66);
      var maxR = small ? 15 : 22, maxCount = Math.max.apply(null, nodes.map(function (node) { return node.count; }));
      var maxEdge = Math.max.apply(null, edges.map(function (edge) { return edge.count; })), position = new Map();
      left.forEach(function (id, index) { position.set(id, { x: leftX, y: top + index * row, side: "left" }); });
      right.forEach(function (id, index) { position.set(id, { x: rightX, y: top + (index + .5) * row, side: "right" }); });
      diagram.style.height = height + "px";
      diagram.replaceChildren();
      buttons.clear();
      edgePaths = [];

      var paths = svg("svg", { viewBox: "0 0 " + width + " " + height, role: "img", "aria-labelledby": "topics-chart-title topics-chart-desc" });
      paths.appendChild(svg("title", { id: "topics-chart-title" }, words("Keyword co-mentions", "关键词共现")));
      paths.appendChild(svg("desc", { id: "topics-chart-desc" }, words(nodes.length + " keyword groups and " + edges.length + " selected co-mention links across " + number(counts.sample_size) + " candidates.", nodes.length + " 组关键词与 " + edges.length + " 条共现连线（来自 " + number(counts.sample_size) + " 篇候选论文）。")));

      edges.slice().sort(function (a, b) { return b.count - a.count; }).forEach(function (edge, idx) {
        var a = position.get(edge.source), b = position.get(edge.target), d;
        if (a.x > b.x) { var temp = a; a = b; b = temp; }
        var gap = rightX - leftX;
        if (a.side === b.side) {
          var direction = a.side === "left" ? 1 : -1, cx = a.x + direction * Math.min(90, gap * .38 + Math.abs(a.y - b.y) * .04);
          d = "M" + a.x + "," + a.y + " C" + cx + "," + a.y + " " + cx + "," + b.y + " " + b.x + "," + b.y;
        } else {
          d = "M" + a.x + "," + a.y + " C" + (a.x + gap * .43) + "," + a.y + " " + (b.x - gap * .43) + "," + b.y + " " + b.x + "," + b.y;
        }
        var path = svg("path", {
          d: d,
          class: "landscape-topic-edge",
          "stroke-width": .8 + Math.sqrt(edge.count / maxEdge) * 3.6,
          "data-source": edge.source,
          "data-target": edge.target,
          "data-count": edge.count
        });
        path.style.setProperty("--ei", String(idx));
        path.appendChild(svg("title", {}, ""));
        paths.appendChild(path);
        edgePaths.push({ edge: edge, path: path });
      });

      flowGroup = svg("g", { class: "landscape-topic-flows", "aria-hidden": "true" });
      paths.appendChild(flowGroup);
      diagram.appendChild(paths);

      edgePaths.forEach(function (entry) {
        try {
          var len = Math.ceil(entry.path.getTotalLength());
          entry.path.style.setProperty("--edge-len", String(len));
        } catch (_) {}
      });

      left.concat(right).forEach(function (id, idx) {
        var node = byId.get(id), pos = position.get(id), radius = Math.sqrt(node.count / maxCount) * maxR;
        var button = el("button", "landscape-node landscape-node-" + pos.side);
        button.type = "button";
        button.dataset.topic = id;
        button.dataset.centerY = String(pos.y);
        button.style.setProperty("--ni", String(idx));
        button.style.top = pos.y - 24 + "px";
        button.style.left = pos.side === "left" ? "0" : pos.x - radius + "px";
        button.style.width = (pos.side === "left" ? pos.x + radius : width - pos.x + radius) + "px";
        var copy = el("span", "landscape-node-copy");
        copy.append(el("span", "landscape-node-name"), el("span", "landscape-node-count"));
        var dot = el("span", "landscape-node-dot");
        dot.style.width = dot.style.height = radius * 2 + "px";
        dot.setAttribute("aria-hidden", "true");
        if (pos.side === "left") button.append(copy, dot); else button.append(dot, copy);
        button.addEventListener("click", function () {
          if (diagram.dataset.stage !== "interactive") diagram.dataset.stage = "interactive";
          selected = selected === id ? null : id;
          update();
        });
        button.addEventListener("keydown", function (event) {
          if (event.key === "Escape") { selected = null; update(); }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            var order = left.concat(right), index = order.indexOf(id), step = event.key === "ArrowDown" ? 1 : -1;
            buttons.get(order[(index + step + order.length) % order.length]).focus();
          }
        });
        buttons.set(id, button);
        diagram.appendChild(button);
      });
      update();
    }

    observeSeen(diagram, function (on) {
      diagram.classList.toggle("is-offscreen", !on);
      if (on && !entered) {
        entered = true;
        diagram.dataset.stage = "entering";
        setTimeout(function () {
          if (diagram.dataset.stage === "entering") diagram.dataset.stage = "interactive";
        }, 1450);
      }
    }, 0.2);

    instances.push(update);
    watchSize(diagram, draw);
    draw();
  }

  var annualSection = document.getElementById("annual-landscape"), topicSection = document.getElementById("topic-landscape");
  var annualData = read("loei-annual-data"), topicData = read("loei-topics-data");
  if (annualSection && annualData) annual(annualSection, annualData);
  if (topicSection && topicData) topics(topicSection, topicData);
  document.addEventListener("roban:languagechange", function () { instances.forEach(function (render) { render(); }); });
  new MutationObserver(function (records) {
    if (records.some(function (record) { return record.attributeName === "data-theme"; })) instances.forEach(function (render) { render(); });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
