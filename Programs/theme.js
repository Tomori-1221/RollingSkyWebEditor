/* 全站深浅色切换：读取 localStorage.theme，切换 <html data-theme="light"> */
(function () {
  var KEY = "theme";
  var root = document.documentElement;

  var SUN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">' +
    '<circle cx="12" cy="12" r="4.2"/>' +
    '<path d="M12 2.6v2.4M12 19v2.4M2.6 12h2.4M19 12h2.4M5.4 5.4l1.7 1.7M16.9 16.9l1.7 1.7M18.6 5.4l-1.7 1.7M7.1 16.9l-1.7 1.7"/>' +
    "</svg>";

  var MOON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M20.5 14.6A8.4 8.4 0 0 1 9.4 3.5a8.7 8.7 0 1 0 11.1 11.1z"/>' +
    "</svg>";

  function isLight() {
    return root.getAttribute("data-theme") === "light";
  }

  function paint() {
    var light = isLight();
    var label = light ? "切换到深色模式" : "切换到浅色模式";
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      if (btn.getAttribute("data-theme-painted") !== (light ? "light" : "dark")) {
        btn.innerHTML = light ? MOON : SUN;
        btn.setAttribute("data-theme-painted", light ? "light" : "dark");
      }
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
      btn.setAttribute("aria-pressed", String(light));
    }
  }

  function apply(mode) {
    if (mode === "light") root.setAttribute("data-theme", "light");
    else root.removeAttribute("data-theme");
    try {
      localStorage.setItem(KEY, mode);
    } catch (e) {}
    paint();
  }

  function init() {
    var saved = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch (e) {}
    if (saved === "light") root.setAttribute("data-theme", "light");
    else if (saved === "dark") root.removeAttribute("data-theme");

    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function (event) {
        event.preventDefault();
        apply(isLight() ? "dark" : "light");
      });
    }
    paint();
  }

  /* 尽早应用主题，避免首屏闪一下浅色 */
  try {
    if (localStorage.getItem(KEY) === "light") root.setAttribute("data-theme", "light");
  } catch (e) {}

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.RSTheme = { apply: apply, isLight: isLight, refresh: paint };
})();
