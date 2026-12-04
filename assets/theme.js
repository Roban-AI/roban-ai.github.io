/* Run in head before styles to avoid a flash of the wrong theme. */
(function () {
  "use strict";
  var root = document.documentElement;
  function apply(theme, persist) {
    theme = theme === "dark" ? "dark" : "light";
    root.dataset.theme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" ? "#0d0d10" : "#ffffff";
    if (persist) { try { localStorage.setItem("roban-theme", theme); } catch (_) {} }
    updateButton();
  }
  function updateButton() {
    var button = document.getElementById("theme-toggle");
    if (!button) return;
    var dark = root.dataset.theme === "dark", zh = root.lang.indexOf("zh") === 0;
    button.setAttribute("aria-pressed", String(dark));
    button.setAttribute("aria-label", zh ? "深色主题" : "Dark theme");
    button.title = zh ? (dark ? "切换为浅色主题" : "切换为深色主题") : (dark ? "Switch to light theme" : "Switch to dark theme");
  }
  var saved;
  try { saved = localStorage.getItem("roban-theme"); } catch (_) {}
  apply(saved, false);
  document.addEventListener("DOMContentLoaded", function () {
    updateButton();
    var button = document.getElementById("theme-toggle");
    if (button) button.addEventListener("click", function () { apply(root.dataset.theme === "dark" ? "light" : "dark", true); });
  });
  document.addEventListener("roban:languagechange", updateButton);
  window.addEventListener("storage", function (event) {
    if (event.key === "roban-theme" || event.key === null) apply(event.newValue, false);
  });
})();
