/* Shared Roban AI behavior. Load with defer on every page. */
(function () {
  "use strict";
  // Static links include index.html so double-click/file previews work without JS.
  // On a web server, use the same directory routes as the public canonical URLs.
  if (/^https?:$/.test(window.location.protocol)) {
    document.querySelectorAll("a[data-site-page]").forEach(function (link) {
      link.setAttribute("href", link.getAttribute("href").replace(/index\.html(?=[?#]|$)/, ""));
    });
  }
  var root = document.documentElement;
  root.classList.add("js-enabled");
  var toggle = document.getElementById("lang-toggle");
  function applyLang(language, persist) {
    var lang = language === "zh" ? "zh" : "en";
    root.classList.toggle("lang-zh", lang === "zh");
    root.classList.toggle("lang-en", lang === "en");
    root.setAttribute("lang", lang === "zh" ? "zh-CN" : "en");
    ["alt", "aria-label", "title"].forEach(function (attribute) {
      document.querySelectorAll("[data-" + attribute + "-en]").forEach(function (node) {
        var value = node.getAttribute("data-" + attribute + "-" + lang);
        if (value !== null) {
          if (node.tagName === "TITLE" && attribute === "title") document.title = value;
          else node.setAttribute(attribute, value);
        }
      });
    });
    var description = document.querySelector('meta[name="description"][data-description-en]');
    if (description) description.content = description.getAttribute("data-description-" + lang);
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(lang === "zh"));
      toggle.setAttribute("aria-label", lang === "zh" ? "Switch to English / 切换为英文" : "Switch to Chinese / 切换为中文");
    }
    if (persist !== false) {
      try { localStorage.setItem("roban-lang", lang); } catch (_) {}
    }
    document.dispatchEvent(new CustomEvent("roban:languagechange", { detail: { language: lang } }));
  }
  var saved;
  try { saved = localStorage.getItem("roban-lang"); } catch (_) {}
  applyLang(saved, false);
  if (toggle) toggle.addEventListener("click", function () {
    applyLang(root.classList.contains("lang-zh") ? "en" : "zh");
  });
  window.addEventListener("storage", function (event) {
    if (event.key === "roban-lang") applyLang(event.newValue, false);
  });
  window.RobanSite = { setLanguage: applyLang };
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // Shared disclosure menu: cancel pending transitions during rapid toggles.
  document.querySelectorAll("[data-menu]").forEach(function (menu) {
    var trigger = menu.querySelector(".menu-trigger");
    var panel = menu.querySelector(".menu-panel");
    if (!trigger || !panel) return;
    var closeTimer, frame;
    function open(focusFirst) {
      clearTimeout(closeTimer);
      cancelAnimationFrame(frame);
      panel.hidden = false;
      panel.inert = false;
      trigger.setAttribute("aria-expanded", "true");
      frame = requestAnimationFrame(function () {
        panel.classList.add("open");
        if (focusFirst) panel.querySelector("a").focus();
      });
    }
    function close(returnFocus) {
      clearTimeout(closeTimer);
      cancelAnimationFrame(frame);
      panel.classList.remove("open");
      panel.inert = true;
      trigger.setAttribute("aria-expanded", "false");
      closeTimer = setTimeout(function () { panel.hidden = true; }, 140);
      if (returnFocus) trigger.focus();
    }
    panel.inert = true;
    trigger.addEventListener("click", function () {
      trigger.getAttribute("aria-expanded") === "true" ? close(false) : open(false);
    });
    trigger.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") { event.preventDefault(); open(true); }
    });
    panel.addEventListener("click", function (event) {
      if (event.target.closest("a")) close(false);
    });
    menu.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && trigger.getAttribute("aria-expanded") === "true") {
        event.preventDefault(); close(true);
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || event.target === trigger) return;
      var items = Array.from(panel.querySelectorAll("a"));
      var index = items.indexOf(document.activeElement);
      if (index < 0) return;
      event.preventDefault();
      if (event.key === "Home") index = 0;
      else if (event.key === "End") index = items.length - 1;
      else index = (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[index].focus();
    });
    document.addEventListener("click", function (event) {
      if (!menu.contains(event.target)) close(false);
    });
    menu.addEventListener("focusout", function (event) {
      if (event.relatedTarget && !menu.contains(event.relatedTarget)) close(false);
    });
  });

  // Content remains readable without JavaScript or with reduced motion enabled.
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var reveal = document.querySelectorAll("[data-reveal]");
  if (!reduce && "IntersectionObserver" in window) {
    root.classList.add("js-reveal");
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add("in-view"); observer.unobserve(entry.target); }
      });
    }, { threshold: 0.08 });
    reveal.forEach(function (node) { observer.observe(node); });
  }
})();

      // Hero parallax (desktop pointers only)
      (function () {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        if (!window.matchMedia("(pointer: fine)").matches) return;
        var hero = document.querySelector(".hero");
        if (!hero) return;
        hero.addEventListener("mousemove", function (e) {
          var r = hero.getBoundingClientRect();
          hero.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
          hero.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
        });
        hero.addEventListener("mouseleave", function () {
          hero.style.setProperty("--px", "0");
          hero.style.setProperty("--py", "0");
        });
      })();
