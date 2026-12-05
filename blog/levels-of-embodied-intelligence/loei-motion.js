/* Editorial motion and interactive diagrams for the LoEI project page.
   Honors prefers-reduced-motion, switches seamlessly with EN/ZH and Light/Dark,
   and pauses all offscreen loops via IntersectionObserver. */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  function calm() { return Boolean(reduce && reduce.matches); }
  function zh() { return document.documentElement.classList.contains("lang-zh"); }
  function words(en, cn) { return zh() ? cn : en; }
  function observeSeen(el, cb, threshold) {
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { cb(true); return; }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { cb(entry.isIntersecting); });
    }, { threshold: threshold != null ? threshold : 0.18 }).observe(el);
  }

  /* 1. Top reading progress hairline & sticky .paper-nav scroll spy */
  (function initNavigationAndProgress() {
    var bar = document.querySelector(".read-progress > span");
    var header = document.querySelector(".site-header");
    var nav = document.querySelector(".paper-nav");
    var links = nav ? Array.from(nav.querySelectorAll('a[href^="#"]')) : [];
    var clickLockId = null;
    var clickLockTimer = 0;

    function getItems() {
      var list = links.map(function (a) {
        var id = a.getAttribute("href").slice(1);
        var el = document.getElementById(id);
        return el ? { id: id, link: a, el: el, top: el.getBoundingClientRect().top + window.scrollY } : null;
      }).filter(Boolean);
      list.sort(function (a, b) { return a.top - b.top; });
      return list;
    }

    function setActiveLink(activeId) {
      links.forEach(function (a) {
        var isOn = a.getAttribute("href").slice(1) === activeId;
        a.classList.toggle("is-active", isOn);
        if (isOn) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    }

    var ticking = false;
    var scrollIdleTimer = 0;
    function update() {
      ticking = false;
      var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (bar && !calm()) {
        var progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        bar.style.transform = "scaleX(" + progress.toFixed(4) + ")";
      }
      var items = getItems();
      if (!items.length) return;
      if (clickLockId) {
        setActiveLink(clickLockId);
        return;
      }
      var headerH = header ? header.offsetHeight : 64;
      var navH = nav ? nav.offsetHeight : 48;
      var probeY = window.scrollY + headerH + navH + 40;
      var active = items[0];
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 6) {
        active = items[items.length - 1];
      } else {
        for (var i = 0; i < items.length; i++) {
          if (items[i].top <= probeY) active = items[i];
        }
      }
      setActiveLink(active.id);
    }

    function releaseLock() {
      if (!clickLockId) return;
      clickLockId = null;
      clearTimeout(clickLockTimer);
      clearTimeout(scrollIdleTimer);
      update();
    }

    links.forEach(function (a) {
      a.addEventListener("click", function () {
        var id = a.getAttribute("href").slice(1);
        clickLockId = id;
        setActiveLink(id);
        clearTimeout(clickLockTimer);
        clearTimeout(scrollIdleTimer);
        clickLockTimer = setTimeout(releaseLock, 1500);
        scrollIdleTimer = setTimeout(releaseLock, 260);
      });
    });

    function schedule() {
      if (clickLockId) {
        clearTimeout(scrollIdleTimer);
        scrollIdleTimer = setTimeout(releaseLock, 140);
      }
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("scrollend", releaseLock, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("load", schedule);
    update();
  })();

  /* 2. Hero metric count-up animation (non-destructive on static HTML) */
  (function initHeroCounts() {
    if (calm()) return;
    var wrap = document.querySelector(".survey-hero .badges[data-count-badges]");
    if (!wrap) return;
    var items = [];
    wrap.querySelectorAll(".badge [data-lang]").forEach(function (span) {
      var text = span.textContent;
      var parts = [];
      var re = /(\b(?:85|17|44|24)\b)/g;
      var last = 0, match;
      while ((match = re.exec(text)) !== null) {
        if (match.index > last) parts.push(document.createTextNode(text.slice(last, match.index)));
        var numSpan = document.createElement("span");
        var target = Number(match[1]);
        numSpan.textContent = "0";
        parts.push(numSpan);
        items.push({ el: numSpan, target: target });
        last = re.lastIndex;
      }
      if (parts.length) {
        if (last < text.length) parts.push(document.createTextNode(text.slice(last)));
        span.replaceChildren.apply(span, parts);
      }
    });
    if (!items.length) return;
    var t0 = 0, DUR = 920;
    function tick(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / DUR);
      var eased = 1 - Math.pow(1 - k, 3);
      items.forEach(function (it) {
        it.el.textContent = String(Math.round(it.target * eased));
      });
      if (k < 1) requestAnimationFrame(tick);
      else items.forEach(function (it) { it.el.textContent = String(it.target); });
    }
    observeSeen(wrap, function (on) {
      if (on && !t0) requestAnimationFrame(tick);
    }, 0.2);
  })();

  /* 3. Interactive Six-Level Rail <-> Table Sync */
  (function initLevelRail() {
    var rail = document.querySelector(".level-rail");
    var table = document.querySelector(".level-table");
    if (!rail || !table) return;
    var pills = Array.from(rail.querySelectorAll(".rail-pill[data-level]"));
    var rows = Array.from(table.querySelectorAll("tbody tr[data-level]"));
    var locked = null;

    function highlight(levelId) {
      pills.forEach(function (pill) {
        var match = pill.dataset.level === levelId;
        pill.classList.toggle("is-active", match);
        pill.setAttribute("aria-pressed", String(locked === pill.dataset.level));
      });
      rows.forEach(function (row) {
        row.classList.toggle("is-highlighted", Boolean(levelId && row.dataset.level === levelId));
      });
    }

    pills.forEach(function (pill) {
      var id = pill.dataset.level;
      pill.addEventListener("mouseenter", function () { if (!locked) highlight(id); });
      pill.addEventListener("mouseleave", function () { highlight(locked); });
      pill.addEventListener("click", function () {
        locked = locked === id ? null : id;
        highlight(locked);
        if (locked) {
          var row = table.querySelector('tbody tr[data-level="' + locked + '"]');
          if (row) row.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "nearest" });
        }
      });
    });

    rows.forEach(function (row) {
      var id = row.dataset.level;
      row.addEventListener("mouseenter", function () { if (!locked) highlight(id); });
      row.addEventListener("mouseleave", function () { highlight(locked); });
      row.addEventListener("click", function () {
        locked = locked === id ? null : id;
        highlight(locked);
      });
    });
  })();

  /* 4. Audit Evidence Proportion Bars */
  (function initAuditBars() {
    var wrap = document.querySelector("#framework .audit-bars");
    if (!wrap) return;
    var fills = Array.from(wrap.querySelectorAll(".audit-bar-fill[data-width]"));
    if (!fills.length) return;
    function animateBars() {
      if (calm()) {
        fills.forEach(function (f) { f.style.width = f.dataset.width; });
        return;
      }
      fills.forEach(function (f) { f.style.transition = "none"; f.style.width = "0%"; });
      void wrap.offsetWidth;
      fills.forEach(function (f) { f.style.transition = ""; f.style.width = f.dataset.width; });
    }
    var seenOnce = false;
    observeSeen(wrap, function (on) {
      if (on && !seenOnce) { seenOnce = true; animateBars(); }
    }, 0.15);
  })();

  /* 5. Sequential Flow & Signal Animator for inline .loei-fx SVGs */
  (function initFlowDiagrams() {
    document.querySelectorAll(".loei-fx[data-seq]").forEach(function (svg) {
      var container = svg.closest(".fx-card") || svg.parentElement;
      var seq = svg.dataset.seq.trim().split(/\s+/).map(function (tok) { return tok.split("+"); });
      var byStep = {};
      svg.querySelectorAll("[data-s]").forEach(function (el) {
        el.dataset.s.trim().split(/\s+/).forEach(function (key) {
          (byStep[key] = byStep[key] || []).push(el);
        });
      });

      svg.querySelectorAll("path.fx-flow").forEach(function (p) {
        try {
          p.style.setProperty("--plen", String(Math.ceil(p.getTotalLength())));
        } catch (_) {}
      });

      var playBtn = container ? container.querySelector(".fx-play-toggle") : null;
      var stepBtns = container ? Array.from(container.querySelectorAll("[data-fx-step]")) : [];
      var captionEl = container ? container.querySelector("[data-fx-caption]") : null;

      var idx = 0, timer = 0, visible = false, userPaused = false, lit = [];

      function updateStatusUI(stepIdx) {
        var stepId = seq[stepIdx] ? seq[stepIdx][0] : "";
        stepBtns.forEach(function (btn) {
          var targets = btn.dataset.fxStep.split("+");
          var active = targets.indexOf(stepId) !== -1;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-pressed", String(active));
        });
        if (captionEl && stepBtns.length) {
          var matchBtn = stepBtns.find(function (b) { return b.dataset.fxStep.split("+").indexOf(stepId) !== -1; });
          if (matchBtn && matchBtn.dataset.noteEn) {
            captionEl.textContent = words(matchBtn.dataset.noteEn, matchBtn.dataset.noteZh || matchBtn.dataset.noteEn);
          }
        }
      }

      function lightStep(stepIdx) {
        lit.forEach(function (el) { el.classList.remove("is-lit"); });
        var ids = seq[stepIdx] || [];
        lit = [];
        ids.forEach(function (id) {
          (byStep[id] || []).forEach(function (el) { if (lit.indexOf(el) === -1) lit.push(el); });
        });
        void svg.getBoundingClientRect();
        lit.forEach(function (el) { el.classList.add("is-lit"); });
        updateStatusUI(stepIdx);
      }

      function clearLit() {
        lit.forEach(function (el) { el.classList.remove("is-lit"); });
        lit = [];
      }

      function scheduleNext() {
        clearTimeout(timer);
        if (calm() || !visible || userPaused) return;
        timer = setTimeout(function () {
          idx = (idx + 1) % seq.length;
          lightStep(idx);
          scheduleNext();
        }, 950);
      }

      function syncPlayButton() {
        if (!playBtn) return;
        playBtn.setAttribute("aria-pressed", String(!userPaused));
        var en = playBtn.querySelector('[data-lang="en"]');
        var zhEl = playBtn.querySelector('[data-lang="zh"]');
        if (en) en.textContent = userPaused ? "Play loop" : "Pause loop";
        if (zhEl) zhEl.textContent = userPaused ? "继续播放" : "暂停演示";
      }

      if (playBtn) {
        if (calm()) playBtn.hidden = true;
        playBtn.addEventListener("click", function () {
          userPaused = !userPaused;
          syncPlayButton();
          if (userPaused) clearTimeout(timer);
          else { lightStep(idx); scheduleNext(); }
        });
        syncPlayButton();
      }

      stepBtns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var firstId = btn.dataset.fxStep.split("+")[0];
          var found = seq.findIndex(function (group) { return group.indexOf(firstId) !== -1; });
          if (found >= 0) {
            idx = found;
            lightStep(idx);
            if (!userPaused && visible && !calm()) scheduleNext();
          }
        });
      });

      if (calm()) {
        svg.classList.add("is-static");
        clearLit();
        return;
      }

      observeSeen(svg, function (on) {
        visible = on;
        svg.classList.toggle("is-offscreen", !on);
        clearTimeout(timer);
        if (on && !userPaused) {
          lightStep(idx);
          scheduleNext();
        }
      }, 0.2);

      document.addEventListener("roban:languagechange", function () { updateStatusUI(idx); });
    });
  })();

  /* 6. 4-Module Learning Loop Diagram <-> Route Card Filter (#technical-map) */
  (function initTechnicalMapFilter() {
    var section = document.getElementById("technical-map");
    if (!section) return;
    var svg = document.getElementById("tech-loop-svg");
    var filterBtns = Array.from(section.querySelectorAll(".route-filter button[data-filter-group]"));
    var svgNodes = svg ? Array.from(svg.querySelectorAll("[data-filter-group]")) : [];
    var cards = Array.from(section.querySelectorAll(".route-grid details.route[data-group]"));
    var countEl = section.querySelector(".route-filter-count");
    var current = "all";

    function applyFilter(group, animate) {
      current = group;
      var shown = 0;
      cards.forEach(function (card) {
        var match = group === "all" || card.dataset.group === group;
        card.hidden = !match;
        if (match) {
          shown++;
          if (animate && !calm()) {
            card.classList.remove("is-entering");
            void card.offsetWidth;
            card.style.setProperty("--fi", String(shown - 1));
            card.classList.add("is-entering");
          }
        }
      });
      filterBtns.forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(btn.dataset.filterGroup === group));
      });
      svgNodes.forEach(function (node) {
        var isMatch = group !== "all" && node.dataset.filterGroup === group;
        node.classList.toggle("is-selected", isMatch);
        node.classList.toggle("is-muted", group !== "all" && !isMatch);
      });
      if (countEl) {
        countEl.textContent = words("Showing " + shown + " of " + cards.length + " routes", "当前显示 " + shown + " / " + cards.length + " 条路线");
      }
    }

    filterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyFilter(btn.dataset.filterGroup, true);
      });
    });

    svgNodes.forEach(function (node) {
      function toggleNode() {
        var target = node.dataset.filterGroup;
        applyFilter(current === target ? "all" : target, true);
      }
      node.addEventListener("click", toggleNode);
      node.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleNode(); }
      });
    });

    document.addEventListener("roban:languagechange", function () { applyFilter(current, false); });
    applyFilter("all", false);
  })();

  /* 7. Three-Loop Roadmap SVG <-> Workbench Case Steps Sync (#workbench) */
  (function initRoadmapSync() {
    var section = document.getElementById("workbench");
    if (!section) return;
    var svg = document.getElementById("roadmap-svg");
    var steps = Array.from(section.querySelectorAll('.case-flow details[data-loop]'));
    var loopNodes = svg ? Array.from(svg.querySelectorAll('[data-roadmap-loop]')) : [];
    if (!svg || !steps.length) return;

    function highlightLoop(loopId) {
      loopNodes.forEach(function (node) {
        node.classList.toggle("is-selected", Boolean(loopId && node.dataset.roadmapLoop === loopId));
      });
    }

    steps.forEach(function (details) {
      details.addEventListener("toggle", function () {
        if (details.open) highlightLoop(details.dataset.loop);
      });
    });

    var caseDetails = section.querySelector(".workbench-case-details");

    loopNodes.forEach(function (node) {
      function openMatch() {
        var target = steps.find(function (d) { return d.dataset.loop === node.dataset.roadmapLoop; });
        if (caseDetails && !caseDetails.open) caseDetails.open = true;
        if (target) {
          target.open = true;
          highlightLoop(target.dataset.loop);
          target.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "nearest" });
        }
      }
      node.addEventListener("click", openMatch);
      node.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openMatch(); }
      });
    });

    var initial = steps.find(function (d) { return d.open; });
    if (initial) highlightLoop(initial.dataset.loop);
  })();

  /* 8. One-click BibTeX Copier (#cite) */
  (function initBibtexCopy() {
    var btn = document.getElementById("copy-bibtex-btn");
    var pre = document.getElementById("loei-bibtex");
    if (!btn || !pre) return;
    var timer = 0;

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
      }
      return Promise.resolve(false);
    }

    function fallbackCopy(text) {
      var box = document.createElement("textarea");
      box.value = text;
      box.setAttribute("readonly", "");
      box.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(box);
      box.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (_) { ok = false; }
      box.remove();
      return ok;
    }

    btn.addEventListener("click", function () {
      var raw = pre.textContent || "";
      copyText(raw).then(function (ok) {
        if (!ok) ok = fallbackCopy(raw);
        clearTimeout(timer);
        btn.classList.toggle("is-copied", ok);
        var en = btn.querySelector('[data-lang="en"]');
        var zhEl = btn.querySelector('[data-lang="zh"]');
        if (en) en.textContent = ok ? "Copied BibTeX" : "Press Ctrl/Cmd+C";
        if (zhEl) zhEl.textContent = ok ? "已复制 BibTeX" : "请按 Ctrl/Cmd+C";
        timer = setTimeout(function () {
          btn.classList.remove("is-copied");
          if (en) en.textContent = "Copy BibTeX";
          if (zhEl) zhEl.textContent = "复制 BibTeX";
        }, 2000);
      });
    });
  })();

  /* 9. Bespoke Overview Video Player (#video) */
  (function initOverviewVideoPlayer() {
    var shell = document.querySelector("[data-video-player]");
    if (!shell) return;
    var video = shell.querySelector("video");
    if (!video) return;

    var DEFAULT_DUR = 238.4;
    var centerPlay = shell.querySelector(".vp-center-play");
    var playBtn = shell.querySelector(".vp-btn-play");
    var backBtn = shell.querySelector(".vp-btn-back");
    var fwdBtn = shell.querySelector(".vp-btn-fwd");
    var muteBtn = shell.querySelector(".vp-btn-mute");
    var volSlider = shell.querySelector(".vp-vol");
    var progressEl = shell.querySelector(".vp-progress");
    var bufEl = shell.querySelector(".vp-buf");
    var fillEl = shell.querySelector(".vp-fill");
    var tooltipEl = shell.querySelector(".vp-tooltip");
    var curEl = shell.querySelector(".vp-cur");
    var durEl = shell.querySelector(".vp-dur");
    var dock = shell.querySelector(".vp-dock");
    var badgeLabel = shell.querySelector(".vp-badge-label");
    var qualityWrap = shell.querySelector(".vp-quality-wrap");
    var qualityBtn = shell.querySelector(".vp-quality-btn");
    var qualityLabel = shell.querySelector(".vp-q-label");
    var qualityMenu = shell.querySelector(".vp-quality-menu");
    var speedWrap = shell.querySelector(".vp-speed-wrap");
    var speedBtn = shell.querySelector(".vp-speed-btn");
    var speedMenu = shell.querySelector(".vp-speed-menu");
    var pipBtn = shell.querySelector(".vp-btn-pip");
    var fsBtn = shell.querySelector(".vp-btn-fs");
    var hlsMasterUrl = shell.getAttribute("data-hls-master") || "";
    var hls4kUrl = shell.getAttribute("data-hls-4k") || "";
    var hls1080Url = shell.getAttribute("data-hls-1080") || "";

    video.controls = false;
    shell.classList.add("is-enhanced");

    if (pipBtn && (!document.pictureInPictureEnabled || video.disablePictureInPicture)) {
      pipBtn.style.display = "none";
    }

    var idleTimer = 0;
    var lastVol = 1;
    var selectedRate = 1;
    var isScrubbing = false;
    var dockHovered = false;
    var lastMoveX = -1;
    var lastMoveY = -1;
    var qualityMode = "auto";
    var activeTier = "";
    var hls = null;
    var streamAttached = false;
    var manifestReady = false;
    var pendingPlay = false;
    var usingNativeHls = false;
    var fellBackMp4 = false;
    var levelIdx1080 = -1;
    var levelIdx4k = -1;
    var netRecovered = false;
    var mediaRecovered = false;

    function fmt(sec) {
      if (!isFinite(sec) || sec < 0) sec = 0;
      var total = Math.floor(sec);
      var h = Math.floor(total / 3600);
      var m = Math.floor((total % 3600) / 60);
      var s = total % 60;
      var sStr = s < 10 ? "0" + s : String(s);
      if (h > 0) return h + ":" + (m < 10 ? "0" + m : m) + ":" + sStr;
      return m + ":" + sStr;
    }

    function totalDur() {
      return video.duration && isFinite(video.duration) && video.duration > 0 ? video.duration : DEFAULT_DUR;
    }

    function syncAria() {
      var isZ = zh();
      var playing = !video.paused && !video.ended;
      shell.querySelectorAll("[data-aria-label-en]").forEach(function (el) {
        el.setAttribute("aria-label", isZ ? el.getAttribute("data-aria-label-zh") : el.getAttribute("data-aria-label-en"));
      });
      if (playBtn) {
        playBtn.setAttribute("aria-label", playing ? (isZ ? "暂停" : "Pause") : (isZ ? "播放" : "Play"));
      }
      if (fsBtn) {
        var inFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        fsBtn.setAttribute("aria-label", inFs ? (isZ ? "退出全屏" : "Exit fullscreen") : (isZ ? "全屏" : "Fullscreen"));
      }
    }

    function syncVolumeUI() {
      var muted = video.muted || video.volume === 0;
      shell.dataset.vol = muted ? "mute" : (video.volume < 0.5 ? "low" : "high");
      if (volSlider) volSlider.value = muted ? "0" : String(video.volume);
      if (muteBtn) {
        muteBtn.setAttribute("aria-label", muted ? words("Unmute", "取消静音") : words("Mute", "静音"));
      }
    }

    function syncProgress() {
      var dur = totalDur();
      var cur = Math.min(dur, Math.max(0, video.currentTime || 0));
      var pct = dur > 0 ? (cur / dur) * 100 : 0;
      if (fillEl) fillEl.style.width = pct.toFixed(3) + "%";
      if (curEl) curEl.textContent = fmt(cur);
      if (durEl) durEl.textContent = fmt(dur);
      if (progressEl) {
        progressEl.setAttribute("aria-valuemax", String(Math.round(dur)));
        progressEl.setAttribute("aria-valuenow", String(Math.round(cur)));
      }
    }

    function syncBuffered() {
      if (!bufEl || !video.buffered || !video.buffered.length) return;
      var dur = totalDur();
      var end = video.buffered.end(video.buffered.length - 1);
      var pct = dur > 0 ? Math.min(100, (end / dur) * 100) : 0;
      bufEl.style.width = pct.toFixed(2) + "%";
    }

    function dockHasKeyboardFocus() {
      var active = document.activeElement;
      if (!dock || !active || !dock.contains(active)) return false;
      try {
        return active.matches(":focus-visible");
      } catch (err) {
        return false;
      }
    }

    function releaseMouseFocus(e) {
      if (e && e.detail > 0 && shell.focus) {
        try {
          shell.focus({ preventScroll: true });
        } catch (err) {
          shell.focus();
        }
      }
    }

    function isMenuBusy() {
      return shell.classList.contains("is-menu-open") || shell.classList.contains("is-quality-open");
    }

    function scheduleHide(delayMs) {
      clearTimeout(idleTimer);
      if (video.paused || video.ended || isScrubbing || isMenuBusy()) return;
      if (dockHovered && !shell.classList.contains("is-fullscreen")) return;
      var ms = typeof delayMs === "number" ? delayMs : (dockHovered ? 2200 : 850);
      idleTimer = setTimeout(function () {
        if (
          !video.paused &&
          !video.ended &&
          !isScrubbing &&
          !isMenuBusy() &&
          !dockHasKeyboardFocus() &&
          !(dockHovered && !shell.classList.contains("is-fullscreen"))
        ) {
          shell.classList.add("is-idle");
        }
      }, ms);
    }

    function pokeIdle(delayMs) {
      shell.classList.remove("is-idle");
      scheduleHide(delayMs);
    }

    function syncQualityUI() {
      var isZ = zh();
      var btnText;
      var badgeText;
      if (qualityMode === "4k") {
        btnText = "4K";
        badgeText = "4K · 60 FPS";
      } else if (qualityMode === "1080p") {
        btnText = "1080p";
        badgeText = "1080P · 60 FPS";
      } else {
        var autoWord = isZ ? "自动" : "Auto";
        btnText = activeTier ? autoWord + " · " + activeTier : autoWord;
        badgeText = activeTier ? "AUTO · " + activeTier.toUpperCase() : "4K · 60 FPS";
      }
      if (qualityLabel) qualityLabel.textContent = btnText;
      if (badgeLabel) badgeLabel.textContent = badgeText;
      if (qualityMenu) {
        qualityMenu.querySelectorAll("button[data-quality]").forEach(function (btn) {
          var active = btn.dataset.quality === qualityMode;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-checked", String(active));
        });
      }
    }

    function applyHlsQuality() {
      if (!hls || !manifestReady) return;
      if (qualityMode === "auto") {
        hls.currentLevel = -1;
        hls.nextLevel = -1;
      } else if (qualityMode === "4k" && levelIdx4k >= 0) {
        hls.nextLevel = levelIdx4k;
        hls.currentLevel = levelIdx4k;
        activeTier = "4K";
      } else if (qualityMode === "1080p" && levelIdx1080 >= 0) {
        hls.nextLevel = levelIdx1080;
        hls.currentLevel = levelIdx1080;
        activeTier = "1080p";
      }
      syncQualityUI();
    }

    function nativeUrlForMode() {
      if (qualityMode === "4k" && hls4kUrl) return hls4kUrl;
      if (qualityMode === "1080p" && hls1080Url) return hls1080Url;
      return hlsMasterUrl;
    }

    function fallbackToStaticMp4(resumePlay) {
      if (fellBackMp4) return;
      fellBackMp4 = true;
      var savedTime = video.currentTime || 0;
      if (hls) {
        try { hls.destroy(); } catch (err) {}
        hls = null;
      }
      manifestReady = false;
      pendingPlay = false;
      usingNativeHls = false;
      video.removeAttribute("src");
      video.load();
      video.playbackRate = selectedRate;
      if (savedTime > 0) {
        video.addEventListener("loadedmetadata", function restore() {
          video.removeEventListener("loadedmetadata", restore);
          try { video.currentTime = savedTime; } catch (err) {}
        });
      }
      if (resumePlay) {
        var pr = video.play();
        if (pr && typeof pr.catch === "function") pr.catch(function () {});
      }
    }

    function attachStreamIfNeeded(onReady) {
      if (fellBackMp4 || !hlsMasterUrl) {
        if (onReady) onReady();
        return;
      }
      if (streamAttached) {
        if (hls && !manifestReady) {
          if (onReady) pendingPlay = true;
        } else if (onReady) {
          onReady();
        }
        return;
      }

      if (window.Hls && window.Hls.isSupported()) {
        streamAttached = true;
        if (onReady) pendingPlay = true;
        var HlsCtor = window.Hls;
        hls = new HlsCtor({
          startLevel: qualityMode === "4k" ? 1 : 0,
          capLevelToPlayerSize: false,
          maxBufferLength: 24,
          maxMaxBufferLength: 48,
          abrEwmaDefaultEstimate: 2500000
        });
        hls.on(HlsCtor.Events.MANIFEST_PARSED, function (_evt, data) {
          manifestReady = true;
          var levels = (data && data.levels) || hls.levels || [];
          var bestHighIdx = -1;
          var bestHighH = -1;
          var bestLowIdx = -1;
          var bestLowH = Infinity;
          for (var i = 0; i < levels.length; i++) {
            var h = levels[i].height || 0;
            if (h > bestHighH) { bestHighH = h; bestHighIdx = i; }
            if (h > 0 && h < bestLowH) { bestLowH = h; bestLowIdx = i; }
          }
          levelIdx4k = bestHighIdx;
          levelIdx1080 = bestLowIdx >= 0 ? bestLowIdx : 0;
          applyHlsQuality();
          video.playbackRate = selectedRate;
          if (pendingPlay) {
            pendingPlay = false;
            var p = video.play();
            if (p && typeof p.catch === "function") p.catch(function () {});
          }
        });
        hls.on(HlsCtor.Events.LEVEL_SWITCHED, function (_evt, data) {
          var lvl = hls && hls.levels && hls.levels[data.level];
          if (lvl && lvl.height) {
            activeTier = lvl.height >= 2000 ? "4K" : "1080p";
            syncQualityUI();
          }
        });
        hls.on(HlsCtor.Events.ERROR, function (_evt, data) {
          if (!data || !data.fatal) return;
          if (data.type === HlsCtor.ErrorTypes.NETWORK_ERROR && !netRecovered) {
            netRecovered = true;
            hls.startLoad();
            return;
          }
          if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR && !mediaRecovered) {
            mediaRecovered = true;
            hls.recoverMediaError();
            return;
          }
          fallbackToStaticMp4(pendingPlay || !video.paused);
        });
        hls.loadSource(hlsMasterUrl);
        hls.attachMedia(video);
        return;
      }

      if (video.canPlayType && video.canPlayType("application/vnd.apple.mpegurl")) {
        streamAttached = true;
        usingNativeHls = true;
        video.src = nativeUrlForMode();
        video.load();
        video.playbackRate = selectedRate;
        if (onReady) onReady();
        return;
      }

      if (onReady) onReady();
    }

    function setQualityMode(mode) {
      if (mode !== "auto" && mode !== "4k" && mode !== "1080p") return;
      qualityMode = mode;
      if (mode === "4k") activeTier = "4K";
      else if (mode === "1080p") activeTier = "1080p";
      syncQualityUI();
      if (streamAttached && hls && manifestReady) {
        applyHlsQuality();
      } else if (streamAttached && usingNativeHls) {
        var nextSrc = nativeUrlForMode();
        if (nextSrc && video.src !== nextSrc) {
          var wasPlaying = !video.paused && !video.ended;
          var savedTime = video.currentTime || 0;
          video.src = nextSrc;
          video.load();
          video.playbackRate = selectedRate;
          video.addEventListener("loadedmetadata", function onMeta() {
            video.removeEventListener("loadedmetadata", onMeta);
            if (savedTime > 0) {
              try { video.currentTime = savedTime; } catch (err) {}
            }
            if (wasPlaying) {
              var pr = video.play();
              if (pr && typeof pr.catch === "function") pr.catch(function () {});
            }
          });
        }
      }
    }

    function togglePlay() {
      if (video.paused || video.ended) {
        attachStreamIfNeeded(function () {
          var p = video.play();
          if (p && typeof p.catch === "function") p.catch(function () {});
        });
      } else {
        video.pause();
      }
    }

    function seekToClientX(clientX, commit) {
      if (!progressEl) return;
      var rect = progressEl.getBoundingClientRect();
      if (rect.width <= 0) return;
      var ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      var target = ratio * totalDur();
      if (tooltipEl) {
        tooltipEl.textContent = fmt(target);
        var px = Math.min(rect.width - 22, Math.max(22, ratio * rect.width));
        tooltipEl.style.left = px + "px";
      }
      if (commit) {
        video.currentTime = target;
        syncProgress();
      }
    }

    function setQualityOpen(open) {
      if (open && shell.classList.contains("is-menu-open")) setSpeedOpen(false);
      shell.classList.toggle("is-quality-open", open);
      if (qualityBtn) qualityBtn.setAttribute("aria-expanded", String(open));
      if (!open) pokeIdle();
    }

    function setSpeedOpen(open) {
      if (open && shell.classList.contains("is-quality-open")) setQualityOpen(false);
      shell.classList.toggle("is-menu-open", open);
      if (speedBtn) speedBtn.setAttribute("aria-expanded", String(open));
      if (!open) pokeIdle();
    }

    function toggleFs() {
      var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        if (document.exitFullscreen) document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else if (shell.requestFullscreen) {
        shell.requestFullscreen();
      } else if (shell.webkitRequestFullscreen) {
        shell.webkitRequestFullscreen();
      } else if (video.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    }

    if (centerPlay) centerPlay.addEventListener("click", function (e) { e.stopPropagation(); releaseMouseFocus(e); togglePlay(); });
    if (playBtn) playBtn.addEventListener("click", function (e) { releaseMouseFocus(e); togglePlay(); });
    video.addEventListener("click", function () { togglePlay(); pokeIdle(); });
    video.addEventListener("dblclick", function () { toggleFs(); });

    if (backBtn) backBtn.addEventListener("click", function (e) { releaseMouseFocus(e); video.currentTime = Math.max(0, (video.currentTime || 0) - 10); syncProgress(); pokeIdle(); });
    if (fwdBtn) fwdBtn.addEventListener("click", function (e) { releaseMouseFocus(e); video.currentTime = Math.min(totalDur(), (video.currentTime || 0) + 10); syncProgress(); pokeIdle(); });

    if (muteBtn) {
      muteBtn.addEventListener("click", function (e) {
        releaseMouseFocus(e);
        if (video.muted || video.volume === 0) {
          video.muted = false;
          video.volume = lastVol > 0.05 ? lastVol : 1;
        } else {
          lastVol = video.volume;
          video.muted = true;
        }
        syncVolumeUI();
        pokeIdle();
      });
    }

    if (volSlider) {
      volSlider.addEventListener("input", function () {
        var v = parseFloat(volSlider.value);
        if (!isFinite(v)) v = 1;
        video.volume = v;
        video.muted = v === 0;
        if (v > 0.05) lastVol = v;
        syncVolumeUI();
        pokeIdle();
      });
    }

    if (progressEl) {
      progressEl.addEventListener("pointerdown", function (e) {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        isScrubbing = true;
        shell.classList.add("is-scrubbing");
        if (progressEl.setPointerCapture) progressEl.setPointerCapture(e.pointerId);
        seekToClientX(e.clientX, true);
        pokeIdle();
      });
      progressEl.addEventListener("pointermove", function (e) {
        seekToClientX(e.clientX, isScrubbing);
      });
      function stopScrub(e) {
        if (!isScrubbing) return;
        seekToClientX(e.clientX, true);
        isScrubbing = false;
        shell.classList.remove("is-scrubbing");
        pokeIdle();
      }
      progressEl.addEventListener("pointerup", stopScrub);
      progressEl.addEventListener("pointercancel", stopScrub);
      progressEl.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); video.currentTime = Math.max(0, (video.currentTime || 0) - 5); syncProgress(); }
        else if (e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); video.currentTime = Math.min(totalDur(), (video.currentTime || 0) + 5); syncProgress(); }
      });
    }

    if (qualityBtn && qualityMenu) {
      qualityBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        setQualityOpen(!shell.classList.contains("is-quality-open"));
      });
      qualityMenu.querySelectorAll("button[data-quality]").forEach(function (opt) {
        opt.addEventListener("click", function (e) {
          e.stopPropagation();
          setQualityMode(opt.dataset.quality || "auto");
          setQualityOpen(false);
          releaseMouseFocus(e);
        });
      });
    }

    if (speedBtn && speedMenu) {
      speedBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        setSpeedOpen(!shell.classList.contains("is-menu-open"));
      });
      speedMenu.querySelectorAll("button[data-rate]").forEach(function (opt) {
        opt.addEventListener("click", function (e) {
          e.stopPropagation();
          var rate = parseFloat(opt.dataset.rate) || 1;
          selectedRate = rate;
          video.playbackRate = rate;
          speedBtn.textContent = rate + "×";
          speedMenu.querySelectorAll("button[data-rate]").forEach(function (b) {
            var active = b === opt;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-checked", String(active));
          });
          setSpeedOpen(false);
          releaseMouseFocus(e);
        });
      });
    }

    document.addEventListener("click", function (e) {
      if (shell.classList.contains("is-menu-open") && (!speedWrap || !speedWrap.contains(e.target))) {
        setSpeedOpen(false);
      }
      if (shell.classList.contains("is-quality-open") && (!qualityWrap || !qualityWrap.contains(e.target))) {
        setQualityOpen(false);
      }
    });

    if (pipBtn) {
      pipBtn.addEventListener("click", function (e) {
        releaseMouseFocus(e);
        if (document.pictureInPictureElement) {
          document.exitPictureInPicture().catch(function () {});
        } else if (video.requestPictureInPicture) {
          video.requestPictureInPicture().catch(function () {});
        }
      });
    }

    if (fsBtn) fsBtn.addEventListener("click", function (e) { releaseMouseFocus(e); toggleFs(); });

    shell.addEventListener("mousemove", function (e) {
      if (e.clientX === lastMoveX && e.clientY === lastMoveY) return;
      lastMoveX = e.clientX;
      lastMoveY = e.clientY;
      var overDock = Boolean(dock && dock.contains(e.target));
      dockHovered = overDock;
      pokeIdle(overDock ? 2200 : 850);
    });
    shell.addEventListener("touchstart", function () { pokeIdle(); }, { passive: true });
    if (dock) {
      dock.addEventListener("mouseleave", function () {
        dockHovered = false;
        if (!video.paused && !isScrubbing && !isMenuBusy()) {
          scheduleHide(420);
        }
      });
      dock.addEventListener("focusout", function () {
        setTimeout(function () {
          if (!dockHasKeyboardFocus() && !dockHovered && !video.paused && !video.ended) {
            scheduleHide(420);
          }
        }, 0);
      });
    }
    shell.addEventListener("mouseleave", function () {
      dockHovered = false;
      lastMoveX = -1;
      lastMoveY = -1;
      if (!video.paused && !isScrubbing && !isMenuBusy()) {
        scheduleHide(220);
      }
    });

    shell.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var key = e.key.toLowerCase();
      if (e.key === "Escape" && shell.classList.contains("is-quality-open")) {
        e.preventDefault();
        setQualityOpen(false);
        if (qualityBtn) qualityBtn.focus();
        return;
      }
      if (e.key === "Escape" && shell.classList.contains("is-menu-open")) {
        e.preventDefault();
        setSpeedOpen(false);
        if (speedBtn) speedBtn.focus();
        return;
      }
      if (key === "k" || (e.key === " " && e.target.tagName !== "BUTTON")) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        video.currentTime = Math.max(0, (video.currentTime || 0) - 5);
        syncProgress();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        video.currentTime = Math.min(totalDur(), (video.currentTime || 0) + 5);
        syncProgress();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        video.muted = false;
        video.volume = Math.min(1, +(video.volume + 0.1).toFixed(2));
        syncVolumeUI();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        video.volume = Math.max(0, +(video.volume - 0.1).toFixed(2));
        video.muted = video.volume === 0;
        syncVolumeUI();
      } else if (key === "m") {
        e.preventDefault();
        if (muteBtn) muteBtn.click();
      } else if (key === "f") {
        e.preventDefault();
        toggleFs();
      }
      pokeIdle();
    });

    video.addEventListener("play", function () {
      shell.classList.add("is-playing");
      syncAria();
      pokeIdle(dockHovered ? 2200 : 850);
    });
    video.addEventListener("pause", function () {
      shell.classList.remove("is-playing", "is-buffering", "is-idle");
      clearTimeout(idleTimer);
      syncAria();
    });
    video.addEventListener("ended", function () {
      shell.classList.remove("is-playing", "is-buffering", "is-idle");
      syncAria();
    });
    video.addEventListener("waiting", function () { shell.classList.add("is-buffering"); });
    video.addEventListener("seeking", function () { shell.classList.add("is-buffering"); });
    video.addEventListener("playing", function () { shell.classList.remove("is-buffering"); });
    video.addEventListener("canplay", function () { shell.classList.remove("is-buffering"); });
    video.addEventListener("seeked", function () { shell.classList.remove("is-buffering"); });
    video.addEventListener("timeupdate", syncProgress);
    video.addEventListener("loadedmetadata", function () { syncProgress(); syncBuffered(); });
    video.addEventListener("progress", syncBuffered);
    video.addEventListener("volumechange", syncVolumeUI);

    function onFsChange() {
      var inFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      dockHovered = false;
      lastMoveX = -1;
      lastMoveY = -1;
      shell.classList.toggle("is-fullscreen", inFs);
      syncAria();
      if (!video.paused && !video.ended) {
        pokeIdle(850);
      }
    }
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);

    var langBtn = document.getElementById("lang-toggle");
    if (langBtn) langBtn.addEventListener("click", function () { setTimeout(function () { syncAria(); syncVolumeUI(); syncQualityUI(); }, 0); });

    syncQualityUI();
    syncVolumeUI();
    syncProgress();
    syncAria();
  })();
})();
