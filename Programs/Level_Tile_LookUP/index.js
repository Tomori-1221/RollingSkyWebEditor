/* ==========================================================
   Tile 查询 — 逻辑（保持原有查询行为）
   ========================================================== */

function program() {
  const input = document.getElementById("lookup");
  const preview = document.getElementById("previewicon");
  const info = document.getElementById("innerdata");
  const geo = document.getElementById("geoexp");
  const slug = document.getElementById("tileSlug");
  const state = document.getElementById("resultState");

  function render() {
    let raw = parseInt(input.value, 10);
    if (isNaN(raw)) raw = 0;
    if (raw > RollingSky.maxtile) raw = RollingSky.maxtile;
    if (raw < 0) raw = 0;
    if (String(raw) !== input.value) input.value = raw;

    const tileNum = raw;
    preview.className = "tile-preview " + tileNum;
    slug.textContent = "tile " + tileNum;

    const data = obstacledat.obstacles[tileNum];
    if (!data) {
      info.innerHTML = "<c-lb>结果</c-lb>: 该数值没有对应的 tile 数据。";
      geo.textContent = "—";
      state.textContent = "无数据";
      state.dataset.state = "empty";
      return;
    }

    let buffers = "No Geobuffers";
    let rawOut = "";
    if (data.geobuffers.all.length > 0) {
      buffers = "";
      rawOut = "";
      for (let i = 0; i < data.geobuffers.all.length; i++) {
        const line = data.geobuffers.all[i] + "," + data.geotype + ",#";
        buffers += (i ? ", " : "") + data.geobuffers.all[i];
        rawOut += line + "\n";
      }
    }

    info.innerHTML =
      "<c-lb>Name</c-lb>: " + (data.name || "—") +
      "<br><c-lb>GeoBuffers</c-lb>: " + buffers +
      "<br><c-lb>GeoType</c-lb>: " + data.geotype + " (" + PrefabType[data.geotype] + ")";

    geo.textContent = rawOut || "No Geobuffers";
    state.textContent = "tile " + tileNum;
    state.dataset.state = "ok";
  }

  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get("t");
  if (fromQuery !== null && fromQuery !== "") input.value = fromQuery;

  input.addEventListener("input", render);
  input.addEventListener("change", render);

  render();
}

program();

/* ==========================================================
   主题切换（默认浅色，可切换深色）
   ========================================================== */

(function setupTheme() {
  const toggle = document.getElementById("themeToggle");
  const root = document.documentElement;

  if (localStorage.getItem("theme") === "dark") {
    root.setAttribute("data-theme", "dark");
  }

  toggle.addEventListener("click", () => {
    const isDark = root.getAttribute("data-theme") === "dark";
    if (isDark) {
      root.removeAttribute("data-theme");
      localStorage.setItem("theme", "light");
    } else {
      root.setAttribute("data-theme", "dark");
      localStorage.setItem("theme", "dark");
    }
  });
})();
