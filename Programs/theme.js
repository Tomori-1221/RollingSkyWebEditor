 
(function () {
  var KEY = "theme";
  var root = document.documentElement;

  var SUN =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0a.996.996 0 0 0 0-1.41l-1.06-1.06zm1.06-10.96a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z"/></svg>';

  var MOON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/></svg>';

  function isLight() {
    return root.getAttribute("data-theme") === "light";
  }

  function savedTheme() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }

  function systemLight() {
    try {
      return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
    } catch (e) {
      return false;
    }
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

  function initScrollElevation() {
    var bar = document.querySelector(".topbar");
    if (!bar || !window.requestAnimationFrame) return;
    var ticking = false;
    function update() {
      ticking = false;
      if (window.scrollY > 4) bar.classList.add("is-scrolled");
      else bar.classList.remove("is-scrolled");
    }
    window.addEventListener(
      "scroll",
      function () {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  function init() {
    var saved = savedTheme();
    if (saved === "light" || (!saved && systemLight())) root.setAttribute("data-theme", "light");
    else if (saved === "dark") root.removeAttribute("data-theme");

    /* Follow the OS scheme until the visitor picks one explicitly */
    if (window.matchMedia) {
      try {
        var mq = window.matchMedia("(prefers-color-scheme: light)");
        var onSchemeChange = function (e) {
          if (savedTheme()) return;
          if (e.matches) root.setAttribute("data-theme", "light");
          else root.removeAttribute("data-theme");
          paint();
        };
        if (mq.addEventListener) mq.addEventListener("change", onSchemeChange);
        else if (mq.addListener) mq.addListener(onSchemeChange);
      } catch (e) {}
    }

    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function (event) {
        event.preventDefault();
        apply(isLight() ? "dark" : "light");
      });
    }
    paint();
    initScrollElevation();
  }

  try {
    var bootSaved = savedTheme();
    if (bootSaved === "light" || (!bootSaved && systemLight())) root.setAttribute("data-theme", "light");
  } catch (e) {}

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.RSTheme = { apply: apply, isLight: isLight, refresh: paint };
})();
