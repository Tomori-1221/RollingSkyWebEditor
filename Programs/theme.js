 
(function () {
  var KEY = "theme";
  var root = document.documentElement;

  var SUN =
    '<svg viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="M338.5-338.5Q280-397 280-480t58.5-141.5Q397-680 480-680t141.5 58.5Q680-563 680-480t-58.5 141.5Q563-280 480-280t-141.5-58.5ZM80-440q-17 0-28.5-11.5T40-480q0-17 11.5-28.5T80-520h80q17 0 28.5 11.5T200-480q0 17-11.5 28.5T160-440H80Zm720 0q-17 0-28.5-11.5T760-480q0-17 11.5-28.5T800-520h80q17 0 28.5 11.5T920-480q0 17-11.5 28.5T880-440h-80ZM451.5-771.5Q440-783 440-800v-80q0-17 11.5-28.5T480-920q17 0 28.5 11.5T520-880v80q0 17-11.5 28.5T480-760q-17 0-28.5-11.5Zm0 720Q440-63 440-80v-80q0-17 11.5-28.5T480-200q17 0 28.5 11.5T520-160v80q0 17-11.5 28.5T480-40q-17 0-28.5-11.5ZM226-678l-43-42q-12-11-11.5-28t11.5-29q12-12 29-12t28 12l42 43q11 12 11 28t-11 28q-11 12-27.5 11.5T226-678Zm494 495-42-43q-11-12-11-28.5t11-27.5q11-12 27.5-11.5T734-282l43 42q12 11 11.5 28T777-183q-12 12-29 12t-28-12Zm-42-495q-12-11-11.5-27.5T678-734l42-43q11-12 28-11.5t29 11.5q12 12 12 29t-12 28l-43 42q-12 11-28 11t-28-11ZM183-183q-12-12-12-29t12-28l43-42q12-11 28.5-11t27.5 11q12 11 11.5 27.5T282-226l-42 43q-11 12-28 11.5T183-183Z"/></svg>';

  var MOON =
    '<svg viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="M480-120q-151 0-255.5-104.5T120-480q0-138 90-239.5T440-838q13-2 23 3.5t16 14.5q6 9 6.5 21t-7.5 23q-17 26-25.5 55t-8.5 61q0 90 63 153t153 63q31 0 61.5-9t54.5-25q11-7 22.5-6.5T819-479q10 5 15.5 15t3.5 24q-14 138-117.5 229T480-120Z"/></svg>';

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
