const params = new URLSearchParams(window.location.search);
var maxtile = RollingSky.maxtile,
  allowdraw = !1,
  allowscroll = !0,
  canvas = document.getElementById("canvas"),
  canvasAlt = document.getElementById("canvasAlt"),
  line = canvas.innerHTML,
  levellengthinput = document.getElementById("length"),
  isUsingTempEraser = !1;

// 底部 tile 面板：滚轮直接滚动面板，不把页面滚走
(function setupSelmenuWheel() {
  var selmenu = document.getElementById("selmenu");
  if (!selmenu) return;
  selmenu.addEventListener(
    "wheel",
    function (e) {
      e.preventDefault();
      e.stopPropagation();
      selmenu.scrollTop += e.deltaY;
    },
    { passive: false }
  );
  selmenu.addEventListener(
    "touchmove",
    function (e) {
      e.stopPropagation();
    },
    { capture: true, passive: true }
  );
})();

// 地编栏位置：底部（默认）/ 右侧 / 左侧。选择写入 localStorage: editorPalettePos
(function setupPalettePosition() {
  var KEY = "editorPalettePos";
  var buttons = [].slice.call(document.querySelectorAll(".palfrom .palpos"));
  if (!buttons.length) return;

  function mark(pos) {
    buttons.forEach(function (b) {
      var on = b.getAttribute("data-pos") === pos;
      if (on) b.classList.add("on");
      else b.classList.remove("on");
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function apply(pos, persist) {
    if (["bottom", "right", "left"].indexOf(pos) < 0) pos = "bottom";
    document.body.setAttribute("data-palette", pos);
    mark(pos);
    if (!persist) return;
    try {
      localStorage.setItem(KEY, pos);
    } catch (e) { }
  }

  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      apply(b.getAttribute("data-pos"), true);
    });
  });

  var saved = "bottom";
  try {
    saved = localStorage.getItem(KEY) || "bottom";
  } catch (e) { }
  apply(saved, false);
})();

function autostart() {
  askToLoadOverwrite() &&
    (loadnumber(parseInt(levellengthinput.value) + 1),
      start(levellengthinput.value));
}
function loadDebugLevel() {
  start(128);
}
function scrollpos(e) {
  (document.documentElement.style.scrollBehavior = "revert !important"),
    (document.body.scrollTop = e),
    (document.documentElement.scrollTop = e),
    window.scrollTo(0, e),
    (document.documentElement.style.scrollBehavior = "smooth !important");
}
function askToLoadOverwrite() {
  return (
    !loadlevelcollection("lastleveldata", !0, !0) ||
    (!!confirm(Lang.resolve("webeditor.alerts.overwritesessionlevel.one")) &&
      (!!confirm(Lang.resolve("webeditor.alerts.overwritesessionlevel.two")) ||
        void 0))
  );
}
function start(t) {
  console.log("Creating a new level with " + t + " rows...");
  try {
    if (1 <= t) {
      var l = (canvas.innerHTML = line);
      for (let e = 1; e < t; e++) l += line;
      (canvas.innerHTML = l),
        scrollpos(document.body.scrollHeight),
        (document.getElementById("startmenu").style.display = "none"),
        (document.getElementById("level").style.visibility = "visible");
    }
  } catch {
    console.error("Creating new level with " + t + " rows failed.");
  }
}
var firstselectobj,
  a,
  tileselectinput = document.getElementById("input"),
  tileselectval = 0;
function changeval() {
  tileselectval = parseInt(tileselectinput.value);
}
function detectLeftButton(e) {
  return "buttons" in (e = e || window.event)
    ? 1 == e.buttons
    : 1 == (e.which || e.button);
}
function detectRightButton(e) {
  return "buttons" in (e = e || window.event)
    ? 2 == e.buttons
    : 1 == (e.which || e.button);
}
(document.onmousemove = function (e) {
  (e = e || window.event),
    // 只在按住左键时绘制；滚动页面时的 mousemove 不再触发 draw() 与随之而来的样式重算
    (evt = e),
    1 == (e.buttons !== undefined ? e.buttons : e.which || e.button) && draw(e);
}),
  (document.onmousedown = function (e) {
    (e = e || window.event), draw((evt = e));
  }),
  (document.onmouseup = function (e) {
    (e = e || window.event), (evt = e);
  });
const queryString = window.location.search,
  urlParams = new URLSearchParams(queryString),
  leveldata = urlParams.get("l");
function tryloadfromurl() {
  null != leveldata &&
    ((a = leveldata.replaceAll("-", "\n")), delay(10).then(() => load001(a)));
}
function load001(e) {
  load(e), window.history.replaceState(null, null, window.location.pathname);
}
function delay(t) {
  return new Promise((e) => setTimeout(e, t));
}
function loadtourl() {
  document.getElementById("copyout");
  var e =
    window.location.href.split("?")[0] +
    "?l=" +
    generate(!0).replaceAll("\n", "-");
  (copyout.value = e),
    copyout.select(),
    copyout.setSelectionRange(0, 99999),
    navigator.clipboard.writeText(copyout.value);
}
var touchHasMoved = !1;

// 统一的 Tile 动画触发函数
function triggerTileAnimation(tile, oldId, newId) {
  if (oldId === newId) return;

  // 原来用 `void tile.offsetWidth` 强制同步重排来重启动画：
  // 在 6000 格的画布里，每画一格都要让 Safari 重算一遍整页样式，
  // 拖动笔刷时就是「越画越卡」。改成 rAF + classList 切换，
  // 并且只有当前没有在播放同一动画时才重新触发。
  requestAnimationFrame(function () {
    var nextClass = newId === "0" ? "pop-out" : "pop-in";
    var prevClass = newId === "0" ? "pop-in" : "pop-out";

    if (tile.classList.contains(prevClass)) tile.classList.remove(prevClass);
    if (tile.classList.contains(nextClass)) return; // 正在播，别打断

    tile.classList.add(nextClass);
    var handleAnimationEnd = function () {
      tile.classList.remove(nextClass);
      tile.removeEventListener("animationend", handleAnimationEnd);
    };
    tile.addEventListener("animationend", handleAnimationEnd);
  });
}

// 橡皮擦动画触发函数
// 注意：原来用 `void el.offsetWidth` 强制同步重排来重启 CSS 动画。
// 在 6000 格的关卡里，每擦一格都让浏览器重算一次布局（Safari 上单次 10ms+），
// 连续拖动时帧率直接塌掉。改成下一帧切换 class，不再读取布局。
var eraserAnimFrame = 0;
function triggerEraserAnimation() {
  if (eraserAnimFrame) return;
  eraserAnimFrame = requestAnimationFrame(function () {
    eraserAnimFrame = 0;
    var eraser = document.querySelector('c-sel.\\30');
    if (eraser) {
      eraser.classList.remove('erasing');
      eraser.classList.add('erasing');
    }
    var tprev = document.getElementById('tprev');
    if (tprev && tprev.classList.contains('erase')) {
      tprev.classList.remove('erasing');
      tprev.classList.add('erasing');
    }
  });
}

function mobiledraw(e) {
  if ((preventNaNval(), 1 == detectLeftButton(e)))
    return "C-TILEPREV" == e.target.tagName
      ? ((tileselectval = parseInt(e.target.classList[0])),
        void Obstacle.hideCounter())
      : void 0;
  if (allowdraw && "C-TILE" == e.target.tagName && !iscolorpicking) {
    var oldId = e.target.className.trim().split(" ")[0];

    if (isGeoStartBrush) {
      switch (elem.className) {
        case "0":
          elem.className = "181";
          break;
        case "1":
          elem.className = "182";
          break;
        case "2":
          elem.className = "184";
          break;
        case "3":
        case "4":
        case "5":
        case "6":
        case "7":
        case "8":
          elem.className = "183";
          break;
        case "586":
          elem.className = "589";
      }
      return;
    }
    if (isGeoEndBrush) {
      switch (elem.className) {
        case "0":
          elem.className = "185";
          break;
        case "1":
          elem.className = "186";
          break;
        case "2":
          elem.className = "188";
          break;
        case "3":
        case "4":
        case "5":
        case "6":
        case "7":
        case "8":
          elem.className = "187";
      }
      return;
    }
    isUsingRandomizer && updaterandomizer(e),
      isGeoStartBrush ||
      isUsingRandomizer ||
      (e.target.className = tileselectval.toString());

    var newId = e.target.className.trim().split(" ")[0];
    triggerTileAnimation(e.target, oldId, newId);
  }
  "C-SEL" == e.target.tagName &&
    ((tileselectval = parseInt(e.target.className)),
      geostartbrushoff(),
      geoendbrushoff(),
      (document.getElementById("brushRandom").checked = !1)),
    checkcolorpicker(e),
    checkgeostartbrush(e);
}
function mobiledrawsv(e) {
  mobiledraw(e);
}
document.addEventListener(
  "touchstart",
  (e) => {
    touchHasMoved = !1;
  },
  !1
),
  document.addEventListener(
    "touchmove",
    (e) => {
      (touchHasMoved = !0), "C-TILE" == e.target.tagName && mobiledragdraw(e);
    },
    !1
  ),
  document.addEventListener(
    "touchend",
    (e) => {
      touchHasMoved || mobiledrawsv(e);
    },
    !1
  ),
  document.addEventListener("touchmove", function (e) {
    1 !== e.scale && e.preventDefault();
  });
var isGeoStartBrush = !1,
  isGeoEndBrush = !1;
function mobiledragdraw(e) {
  e.preventDefault(), preventNaNval();
  try {
    var t = document.elementsFromPoint(
      e.touches[0].clientX,
      e.touches[0].clientY
    )[0];
    if ("C-TILEPREV" == t.tagName)
      return (
        (tileselectval = parseInt(e.target.classList[0])),
        void Obstacle.hideCounter()
      );
    if (allowdraw && "C-TILE" == t.tagName && !iscolorpicking) {
      if (isGeoStartBrush) {
        switch (t.className) {
          case "0":
            t.className = "181";
            break;
          case "1":
            t.className = "182";
            break;
          case "2":
            t.className = "184";
            break;
          case "3":
          case "4":
          case "5":
          case "6":
          case "7":
          case "8":
            t.className = "183";
            break;
          case "586":
            t.className = "589";
        }
        return;
      }
      if (isGeoEndBrush) {
        switch (t.className) {
          case "0":
            t.className = "185";
            break;
          case "1":
            t.className = "186";
            break;
          case "2":
            t.className = "188";
            break;
          case "3":
          case "4":
          case "5":
          case "6":
          case "7":
          case "8":
            t.className = "187";
        }
        return;
      }
      isUsingRandomizer && updaterandomizermobile(t),
        isGeoStartBrush ||
        isUsingRandomizer ||
        (function () {
          var oldId = t.className.trim().split(" ")[0];
          t.className = tileselectval.toString();
          var newId = t.className.trim().split(" ")[0];
          triggerTileAnimation(t, oldId, newId);
          if (tileselectval === 0) {
            triggerEraserAnimation();
          }
        })();
    }
    "C-SEL" == t.tagName &&
      ((tileselectval = parseInt(t.className)),
        geostartbrushoff(),
        geoendbrushoff(),
        (document.getElementById("brushRandom").checked = !1)),
      checkcolorpicker(e),
      checkgeostartbrush(e);
  } catch { }
}
function draw(e) {
  if (
    (preventNaNval(),
      1 == detectLeftButton(e) && "C-TILEPREV" == e.target.tagName)
  )
    return (
      (tileselectval = parseInt(e.target.classList[0])),
      void Obstacle.hideCounter()
    );
  if (allowdraw) {
    if (
      1 == detectLeftButton(e) &&
      "C-TILE" == e.target.tagName &&
      !iscolorpicking
    ) {
      // 记录修改前的 Tile ID
      var oldId = e.target.className.trim().split(" ")[0];

      if (isGeoStartBrush) {
        switch (e.target.className.split(" ")[0]) {
          case "0":
            e.target.className = "181";
            break;
          case "1":
            e.target.className = "182";
            break;
          case "2":
            e.target.className = "184";
            break;
          case "3":
          case "4":
          case "5":
          case "6":
          case "7":
          case "8":
            e.target.className = "183";
            break;
          case "586":
            e.target.className = "589";
        }
      } else if (isGeoEndBrush) {
        switch (e.target.className.split(" ")[0]) {
          case "0":
            e.target.className = "185";
            break;
          case "1":
            e.target.className = "186";
            break;
          case "2":
            e.target.className = "188";
            break;
          case "3":
          case "4":
          case "5":
          case "6":
          case "7":
          case "8":
            e.target.className = "187";
        }
      } else {
        isUsingRandomizer && updaterandomizer(e);
        if (!isGeoStartBrush && !isUsingRandomizer) {
          e.target.className = isUsingTempEraser
            ? "0"
            : tileselectval.toString();
        }
      }

      // 使用统一的动画函数
      var newId = e.target.className.trim().split(" ")[0];
      triggerTileAnimation(e.target, oldId, newId);

      // 如果使用的是橡皮擦，触发动画
      if (isUsingTempEraser || tileselectval === 0) {
        triggerEraserAnimation();
      }
    }
    if (1 == detectRightButton(e) && "C-TILE" == e.target.tagName) {
      e.preventDefault();
      var oldId = e.target.className.trim().split(" ")[0];
      e.target.className = "0";
      var newId = "0";
      triggerTileAnimation(e.target, oldId, newId);
      triggerEraserAnimation();
    }
  }
  1 == detectLeftButton(e) &&
    ("C-SEL" == e.target.tagName &&
      "clp" != e.target.className &&
      "georepl" != e.target.className &&
      "georeplAlt" != e.target.className &&
      "idb" != e.target.className &&
      "rnd" != e.target.className &&
      ((tileselectval = parseInt(e.target.className)),
        geostartbrushoff(),
        geoendbrushoff(),
        (document.getElementById("brushRandom").checked = !1)),
      checkcolorpicker(e),
      checkgeostartbrush(e));
}
var iscolorpicking = !1,
  colorpickerbutton = document.getElementById("cpb");
function checkcolorpicker(e) {
  preventNaNval(),
    iscolorpicking &&
    "C-TILE" == e.target.tagName &&
    (isNaN(parseInt(e.target.className)) ||
      ((tileselectval = parseInt(e.target.className)), colorpickeroff())),
    "clp" == e.target.className && colorpickeron();
}
function preventNaNval() {
  isNaN(tileselectval) && (tileselectval = 0);
}
function colorpickeron() {
  (iscolorpicking = !0),
    geostartbrushoff(),
    geoendbrushoff(),
    colorpickerbutton.classList.add("selected");
}
function colorpickeroff() {
  (iscolorpicking = !1), colorpickerbutton.classList.remove("selected");
}
var geostartbrushbutton = document.getElementById("geobrush"),
  geoendbrushbutton = document.getElementById("geobrushAlt");
function checkgeostartbrush(e) {
  "georepl" == e.target.className && geostartbrushon(),
    "georeplAlt" == e.target.className && geoendbrushon();
}
function geostartbrushon() {
  (isGeoStartBrush = !0),
    colorpickeroff(),
    geostartbrushbutton.classList.add("selected"),
    geoendbrushoff();
}
function geostartbrushoff() {
  (isGeoStartBrush = !1), geostartbrushbutton.classList.remove("selected");
}
function geoendbrushon() {
  (isGeoEndBrush = !0),
    colorpickeroff(),
    geoendbrushbutton.classList.add("selected"),
    geostartbrushoff();
}
function geoendbrushoff() {
  (isGeoEndBrush = !1), geoendbrushbutton.classList.remove("selected");
}
var trgt,
  CMath = {
    percent: function (e, t) {
      return e / t;
    },
    intRandom: function (e, t) {
      return Math.floor(Math.random() * t) + e;
    },
  },
  randomizerChoices = [0],
  isUsingRandomizer = !1;
function updaterandomizer(e) {
  if (
    0 <
    (randomizerChoices = splitNewline(
      document.getElementById("askrandomin").value
    )).length &&
    "" != randomizerChoices[0]
  ) {
    for (var t = 0; t < randomizerChoices.length; t++)
      randomizerChoices[t] > maxtile && (randomizerChoices[t] = 0);
    var l = randomizerChoices[CMath.intRandom(0, randomizerChoices.length)];
    e.target.className = l;
  }
}
function updaterandomizermobile(e) {
  if (
    0 <
    (randomizerChoices = splitNewline(
      document.getElementById("askrandomin").value
    )).length &&
    "" != randomizerChoices[0]
  ) {
    for (var t = 0; t < randomizerChoices.length; t++)
      randomizerChoices[t] > maxtile && (randomizerChoices[t] = 0);
    var l = randomizerChoices[CMath.intRandom(0, randomizerChoices.length)];
    e.className = l;
  }
}
// 调色板里的地编按 class 名定位。
// 旧实现拼的是 `#selmenu > c-sel.\\3x y`，但调色板早就被分组成
// #selmenu > #selmenuContent > .tileGroup > .tilesContainer > c-sel，
// 选择器永远匹配不到，所以「查找 Tile」一直是空的。
function findPaletteTileById(id) {
  var items = document.querySelectorAll("#selmenu c-sel"),
    want = String(id);
  for (var i = 0; i < items.length; i++)
    if (items[i].className.trim().split(/\s+/)[0] === want) return items[i];
  return null;
}

function tryScrollToTile() {
  var raw = prompt(Lang.resolve("webeditor.prompts.findtile"), "0");
  if (null == raw) return;
  var id = parseInt(raw, 10);
  if (isNaN(id) || id < 0) {
    editorToast("请输入 0 - 2840 之间的地编编号");
    return;
  }
  scrollToTile(id);
}

function scrollToTile(id) {
  var tile = findPaletteTileById(id);
  if (!tile) {
    editorToast("调色板里没有 " + id + " 号地编");
    return false;
  }
  tile.scrollIntoView({ block: "nearest", inline: "nearest" });
  tile.classList.remove("focused");
  // 不读 offsetWidth（会强制重排），下一帧再加 class 让动画重新触发
  requestAnimationFrame(function () {
    tile.classList.add("focused");
  });
  setTimeout(function () {
    tile.classList.remove("focused");
  }, 1200);
  return true;
}

// 轻量提示条（不打断操作，也不依赖 alert）
function editorToast(message) {
  var el = document.getElementById("editor-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "editor-toast";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(editorToast._timer);
  editorToast._timer = setTimeout(function () {
    el.classList.remove("show");
  }, 2200);
}
// 「输入地编值」笔刷：点按钮 → 输入 ID → 之后在画布上点击/拖动就是摆这个地编
(function setupTypedTileBrush() {
  var dialog = document.getElementById("asktile"),
    input = document.getElementById("asktilein"),
    okBtn = document.getElementById("asktileok"),
    cancelBtn = document.getElementById("asktilecancel"),
    rnd = document.getElementById("rnd"),
    err = document.getElementById("asktileerr");
  if (!dialog || !input || !rnd) return;

  rnd.title = "输入地编值";

  function close() {
    dialog.style.display = "none";
  }

  function open() {
    dialog.style.display = "flex";
    input.value = 0 < tileselectval ? String(tileselectval) : "";
    input.classList.remove("invalid");
    if (err) err.hidden = true;
    setTimeout(function () {
      input.focus();
      input.select();
    }, 0);
  }

  function apply() {
    var v = parseInt(input.value, 10),
      max = 2840,
      min = 1;
    if (isNaN(v) || v < min || v > max) {
      input.classList.add("invalid");
      if (err) err.hidden = false;
      input.focus();
      return;
    }
    input.classList.remove("invalid");
    tileselectval = v;
    var tp = document.getElementById("tprev");
    if (tp) tp.className = String(v);
    var all = document.querySelectorAll(".brushcontainer c-sel");
    for (var i = 0; i < all.length; i++) all[i].classList.remove("selected");
    rnd.classList.add("selected");
    close();
  }

  rnd.addEventListener("click", open);
  okBtn.addEventListener("click", apply);
  cancelBtn.addEventListener("click", close);
  input.addEventListener("keydown", function (e) {
    if ("Enter" === e.key) {
      e.preventDefault();
      apply();
    } else if ("Escape" === e.key) {
      e.preventDefault();
      close();
    }
  });
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog) close();
  });

  // 笔刷只能单选：任何一个笔刷获得 .selected 时，自动摘掉其余的。
  // 用 MutationObserver 而不是拦截点击 —— 原来是 mousedown 时选中的，
  // 在 click 阶段清理会把刚选中的那个也清掉（START 点了却不高亮）。
  var tray = document.querySelector(".brushcontainer");
  if (tray && window.MutationObserver) {
    var brushCells = tray.querySelectorAll("c-sel"),
      mo = new MutationObserver(function (muts) {
        var on = null;
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (
            m.type === "attributes" &&
            m.target.classList &&
            m.target.classList.contains("selected")
          )
            on = m.target;
        }
        if (!on) return;
        for (var j = 0; j < brushCells.length; j++)
          if (brushCells[j] !== on) brushCells[j].classList.remove("selected");
      });
    for (var bi = 0; bi < brushCells.length; bi++)
      mo.observe(brushCells[bi], { attributes: !0, attributeFilter: ["class"] });

    // 橡皮擦原本没有高亮逻辑，这里补上（其余笔刷由原代码加 .selected）
    tray.addEventListener("click", function (e) {
      var t = e.target;
      while (t && t !== tray && "C-SEL" !== t.tagName) t = t.parentElement;
      if (t && "C-SEL" === t.tagName && "0" === t.getAttribute("class"))
        t.classList.add("selected");
    });
  }

  // 从调色板里重新挑一个地编时，取消这里的选中态
  var pal = document.getElementById("selmenuContent");
  if (pal)
    pal.addEventListener("click", function (e) {
      if ("C-SEL" === e.target.tagName)
        for (var i = 0, a = document.querySelectorAll(".brushcontainer c-sel"); i < a.length; i++)
          a[i].classList.remove("selected");
    });
})();
const body = document.body;
let scrollPosition = 0;
var check = document.getElementById("check"),
  check2 = document.getElementById("check2");
function oncheck() {
  (check.checked ? enable : disable)();
}
function ontoggleedit() {
  check2.checked
    ? ((allowdraw = !0), canvas.classList.add("notouchaction"))
    : ((allowdraw = !1), canvas.classList.remove("notouchaction"));
}

// 编辑模式默认开启（index.html 里 #check2 带 checked），
// 但 allowdraw / canvas 的 touch-action 需要主动同步一次。
check2.checked && ontoggleedit();
function enable() {
  (allowscroll = !1),
    (scrollPosition = window.pageYOffset),
    (body.style.overflow = "hidden"),
    (body.style.position = "fixed"),
    (body.style.top = "-" + scrollPosition - 8 + "px"),
    (body.style.left = "-6pt"),
    (body.style.width = "100%");
}
function disable() {
  (allowscroll = !0),
    body.style.removeProperty("overflow"),
    body.style.removeProperty("position"),
    body.style.removeProperty("top"),
    body.style.removeProperty("left"),
    body.style.removeProperty("width"),
    scrollpos(scrollPosition);
}
var m_lastGenerateDataLength = 0;
function generate(e = !1) {
  var t = canvas.children,
    l = [],
    n = [],
    a = "",
    o = ",";
  for (let e = 0; e < t.length; e++) l.push(t[e].classList[0]);
  function r(e) {
    e = e.replace(/\D/g, "");
    return e.length < 1 && (e = "0"), e;
  }
  for (let e = 0; e < l.length; e += 5) {
    var s = r(l[e]),
      i = r(l[e + 1]),
      c = r(l[e + 2]),
      d = r(l[e + 3]),
      u = r(l[e + 4]);
    n.push(s + o + i + o + c + o + d + o + u + o + "\n");
  }
  a = (a = n.join("").toString().replace("NaN", "0")).substring(
    0,
    a.length - 2
  );
  var m =
    "[header]\nwidth=5\nheight=" +
    n.length.toString() +
    "\ntilewidth=64\ntileheight=64\norientation=orthogonal\n\n[tilesets]\ntileset=../tileset/tileset01.png,64,64,0,0\n\n[layer]\ntype=Level\ndata=\n" +
    a +
    "\n\n";
  return (m_lastGenerateDataLength = n.length), e ? (e ? a : void 0) : m;
}
window.addEventListener("beforeunload", function (e) {
  e.preventDefault(),
    setlevelcollection("lastleveldata", generate(!0)),
    (e.returnValue = "");
});
var tbi,
  uploadfile = document.getElementById("upload"),
  uploadtxt = "",
  uploadtxtarr = [],
  htmtxt = [],
  leveldetectlength = 0;
function changefile() {
  var e = new FileReader();
  (e.onload = function () {
    (uploadtxt = e.result).startsWith("rh733FEzge") &&
      (uploadtxt = LevelEncryptor.decrypt(uploadtxt)),
      (uploadtxtarr = splitNewline(uploadtxt));
  }),
    e.readAsText(uploadfile.files[0]);
}




function upload() {
  var t = [];
  for (let e = uploadtxtarr.indexOf("data=") + 1; e < uploadtxtarr.length; e++)
    t.push(
      (horiz = uploadtxtarr[e]
        .replace("\r", "")
        .replace("\n", "")
        .split(",")
        .filter((e) => e))
    );
  uploadtxt.startsWith("[header]")
    ? load(t.filter((e) => e).join(",\n"))
    : uploadtxt.startsWith("<?")
      ? loadTiled(uploadtxt)
      : alert(Lang.resolve(""));
}








function load(e, t = !1) {
  if (t || askToLoadOverwrite())
    try {
      (htmtxt = []), (canvas.innerHTML = ""), (leveldetectlength = 0);
      var l = splitNewline(e);
      for (let e = 0; e < l.length; e++) {
        var n,
          a = l[e].replace("\r", "").replace("\n", "").split(",");
        function o(e) {
          return e.replace("<", "").replace(">", "");
        }
        5 <= (a = a.filter((e) => e)).length &&
          ((n = '<c-tile class="{#}"></c-tile>'),
            htmtxt.push(
              n.replace("{#}", o(a[0])) +
              n.replace("{#}", o(a[1])) +
              n.replace("{#}", o(a[2])) +
              n.replace("{#}", o(a[3])) +
              n.replace("{#}", o(a[4]))
            ),
            leveldetectlength++);
      }
      loadnumber(leveldetectlength + 1),
        (canvas.innerHTML = htmtxt.join("")),
        scrollpos(document.body.scrollHeight),
        (document.getElementById("startmenu").style.display = "none"),
        (document.getElementById("level").style.visibility = "visible");
    } catch {
      console.error("Load Level Failed."),
        window.alert(Lang.resolve("webeditor.alerts.loadinvalidlevel"));
    }
}
function exportlevel() {
  try {
    console.log('Exporting level with name "' + levelnamein.value + "..."),
      setlevelcollection("lastleveldata", exportmenu_leveldefault_noheader),
      download(levelnamein.value + ".txt", exportmenu_leveldefault);
  } catch {
    console.error('Exporting level "' + levelnamein.value + '" failed.');
  }
}
function exportlevelencrypted() {
  try {
    console.log(
      'Exporting encrypted level with name "' + levelnamein.value + "..."
    ),
      setlevelcollection("lastleveldata", exportmenu_leveldefault),
      download(levelnamein.value + "-Encrypted.txt", exportmenu_levelenc);
  } catch {
    console.error(
      'Exporting encrypted level "' + levelnamein.value + '" failed.'
    );
  }
}
function loadTiled(e) {
  console.log("Loading Tiled TMX level...");
  try {
    var t = e;
    (xmlDoc = new DOMParser().parseFromString(t, "text/xml")),
      load(
        xmlDoc.children[0].children[1].children[0].innerHTML.replace(
          /\r\n|\n\r|\n|\r/,
          ""
        )
      );
  } catch {
    console.error("Invalid Tiled TMX!");
  }
}
function saveTiled() {
  console.log("Exporting Tiled TMX...");
  try {
    var e = generate(!0),
      e =
        '<?xml version="1.0" encoding="UTF-8"?>\n<map version="0" tiledversion="0" orientation="orthogonal" renderorder="right-down" width="5" height="' +
        m_lastGenerateDataLength +
        '" tilewidth="64" tileheight="64" infinite="0" nextlayerid="2" nextobjectid="1">\n <tileset firstgid="1" source="RollingSky.tsx"/>\n <layer id="1" name="' +
        levelnamein.value +
        '" width="5" height="' +
        m_lastGenerateDataLength +
        '">\n  <data encoding="csv">\n' +
        e +
        "\n</data>\n </layer>\n</map>\n";
    download(levelnamein.value + ".tmx", e);
  } catch {
    console.error("Export Tiled TMX Failed!");
  }
}
LevelEncryptor.setup();
var loadedlength = 0;
function loadnumber(e) {
  console.log("Setting Internal Level Length: " + e + "."),
    document.querySelector(":root").style.setProperty("--rows-number-start", e),
    (loadedlength = e);
}
var startmenuhtm = document.getElementById("startmenu").innerHTML,
  prevlevel = "";
function back() {
  confirm(Lang.resolve("webeditor.prompts.backtohome")) &&
    ((prevlevel = canvas.innerHTML),
      setlevelcollection("lastleveldata", generate(!0)),
      (canvas.innerHTML = ""),
      scrollpos(0),
      (document.getElementById("startmenu").style.display = "block"),
      (document.getElementById("level").style.visibility = "hidden"));
}
function loadprevlevel() {
  loadlevelcollection("lastleveldata", !1, !1, !0)
    ? (scrollpos(document.body.scrollHeight),
      (document.getElementById("startmenu").style.display = "none"),
      (document.getElementById("level").style.visibility = "visible"))
    : alert(Lang.resolve("webeditor.alerts.previouslevelnone"));
}
function setlevelcollection(e, t) {
  console.log("Saving Level: " + e), localStorage.setItem(e, t);
}
function isLocalStorageAvailable() {
  var e = "testitem";
  try {
    return localStorage.setItem(e, e), localStorage.removeItem(e), !0;
  } catch (e) {
    return !1;
  }
}
function loadlevelcollection(e, t = !1, l = !1, n = !1) {
  if ((console.log("Loading Level: " + e), isLocalStorageAvailable())) {
    try {
      var a = localStorage.getItem(e).replaceAll("'", "");
      if (
        l
          ? 0 <
          a
            .replaceAll(",", "")
            .replaceAll("0", "")
            .replaceAll("\r", "")
            .replaceAll("\n", "").length
          : 5 < a.length
      )
        return t || load(a, n), !0;
    } catch {
      return !1;
    }
    return !1;
  }
  return !1;
}
isLocalStorageAvailable() ||
  (document.getElementById("sessionlevelload").innerHTML = Lang.resolve(
    "webeditor.alerts.localstorageunusable"
  ));
var themecss = document.getElementById("theme");
function setcookie(e = 0, t = "") {
  var l = ["", "", "", "", ""];
  (l[e] = t), (document.cookie = "mode=" + l[0]);
}
function getcookie(e) {
  for (
    var t = e + "=", l = document.cookie.split(";"), n = 0;
    n < l.length;
    n++
  ) {
    for (var a = l[n]; " " == a.charAt(0);) a = a.substring(1, a.length);
    if (0 == a.indexOf(t)) return a.substring(t.length, a.length);
  }
  return null;
}
var exportmenu = document.getElementById("exportmenu"),
  selmenu = document.getElementById("selmenu"),
  checkcontainer = document.getElementsByClassName("checkcontainer")[0],
  levelnamein = document.getElementById("levelname");
let exportscrollpos = 0;
function openexport() {
  (exportscrollpos = window.pageYOffset),
    (canvas.style.display = "none"),
    (exportmenu.style.display = "block"),
    (selmenu.style.display = "none"),
    (checkcontainer.style.display = "none"),
    scrollpos(0),
    (exportmenu_leveldefault = generate()),
    (exportmenu_leveldefault_noheader = generate(!0)),
    (exportmenu_levelenc = LevelEncryptor.encrypt(generate())),
    (document.getElementById("backuptxtdownload").value =
      exportmenu_leveldefault),
    (document.getElementById("backupencryptdownload").value =
      exportmenu_levelenc);
}
function closeexport() {
  (canvas.style.display = "flex"),
    (exportmenu.style.display = "none"),
    (selmenu.style.display = "flex"),
    (checkcontainer.style.display = "block"),
    scrollpos(exportscrollpos);
}
function download(e, t) {
  console.log("Downloading File: " + e);
  try {
    var l = document.createElement("a");
    l.setAttribute(
      "href",
      "data:text/plain;charset=utf-8," + encodeURIComponent(t)
    ),
      l.setAttribute("download", e),
      (l.style.display = "none"),
      document.body.appendChild(l),
      l.click(),
      document.body.removeChild(l);
  } catch {
    console.error("Download Failed! (" + e + ")");
  }
}
(exportmenu_leveldefault = ""), (exportmenu_leveldefault_noheader = "");
const levels = [(exportmenu_levelenc = "")].concat(levelsdata.names),
  levelsLower = levels.map((e) => e.toLowerCase());
function getlevel(e, t = !1) {
  !(function (e) {
    if (null != e)
      !(async function (e) {
        let t = await fetch(e),
          l = await t.text();
        load(l.split("data=\n")[1]);
      })("levels/" + e);
    else
      t && alert(Lang.resolve("webeditor.alerts.invalidname")),
        console.warn("Invalid level name. Please check your spelling.");
  })(levelsdata.namestofiles[e.toLowerCase()]);
}
var ln,
  spl,
  author,
  levelname,
  loadexistinginput = document.getElementById("loadexisting");
function getexistlevel() {
  getlevel(loadexistinginput.value);
}
function autocomplete(o, r) {
  var s;
  function l(e) {
    e &&
      ((function (e) {
        for (var t = 0; t < e.length; t++)
          e[t].classList.remove("autocomplete-active");
      })(e),
        s >= e.length && (s = 0),
        s < 0 && (s = e.length - 1),
        e[s].classList.add("autocomplete-active"));
  }
  function i(e) {
    for (
      var t = document.getElementsByClassName("autocomplete-items"), l = 0;
      l < t.length;
      l++
    )
      e != t[l] && e != o && t[l].parentNode.removeChild(t[l]);
  }
  o.addEventListener("input", function (e) {
    var t,
      l,
      n,
      a = this.value;
    if ((i(), !a)) return !1;
    for (
      s = -1,
      (t = document.createElement("DIV")).setAttribute(
        "id",
        this.id + "autocomplete-list"
      ),
      t.setAttribute("class", "autocomplete-items"),
      this.parentNode.appendChild(t),
      n = 0;
      n < r.length;
      n++
    )
      r[n].toLowerCase().includes(a.toLowerCase()) &&
        (((l = document.createElement("DIV")).innerHTML = r[n]),
          (l.innerHTML += "<input type='hidden' value='" + r[n] + "'>"),
          l.addEventListener("click", function (e) {
            (o.value = this.getElementsByTagName("input")[0].value), i();
          }),
          t.appendChild(l));
  }),
    o.addEventListener("keydown", function (e) {
      var t =
        (t = document.getElementById(this.id + "autocomplete-list")) &&
        t.getElementsByTagName("div");
      40 == e.keyCode
        ? (s++, l(t))
        : 38 == e.keyCode
          ? (s--, l(t))
          : 13 == e.keyCode && (e.preventDefault(), -1 < s && t && t[s].click());
    }),
    document.addEventListener("click", function (e) {
      i(e.target);
    });
}
function checkInput(e) {
  var t = /[^0-9\n\r]/gi;
  t.test(e.value) && (e.value = e.value.replace(t, ""));
}
params.get("load") &&
  ("rollingsky" == (spl = (ln = params.get("load")).split("."))[0]
    ? getlevel(spl[1].replaceAll("_", " "))
    : "fanmade" == spl[0]
      ? ((author = spl[1]), (levelname = spl[2]))
      : alert(Lang.resolve("webeditor.alerts.invalidname"))),
  loadexistinginput && autocomplete(loadexistinginput, levels);
var tprev = document.getElementById("tprev"),
  brushrandom = document.getElementById("brushRandom"),
  inputrandomin = document.getElementById("askrandomin"),
  isShownTranslationWarning = !(tprev.onclick = function () {
    getTileToBrush();
  }),
  isShownStencilsWarning = !1;
function isNumberBetween(e, t, l) {
  return t <= e && e <= l;
}
setInterval(function () {
  var e;
  checkInput(inputrandomin),
    (isUsingRandomizer = brushrandom.checked),
    isShownTranslationWarning ||
    ((document.documentElement.classList.contains("translated-ltr") ||
      document.documentElement.classList.contains("translated-rtl")) &&
      ((isShownTranslationWarning = !0),
        alert(Lang.resolve("webeditor.alerts.translationwarning")))),
    isShownStencilsWarning ||
    ((isNumberBetween((e = tileselectval), 250, 253) ||
      isNumberBetween(e, 461, 468) ||
      isNumberBetween(e, 828, 835) ||
      isNumberBetween(e, 791, 795)) &&
      (showStencilWarning(), (isShownStencilsWarning = !0))),
    (function () {
      // 只在值变化时写 DOM：原来每 100ms 无条件写 opacity/className，
      // 会让 Safari 周期性地做样式重算 + 重绘（滚动时的「时不时卡一下」）
      var nextOpacity = allowdraw ? "1" : "0.5";
      if (tprev.style.opacity !== nextOpacity) tprev.style.opacity = nextOpacity;

      var nextClass = iscolorpicking
        ? "colorpicker"
        : isGeoStartBrush
          ? "startGeo"
          : isGeoEndBrush
            ? "endGeo"
            : 0 == tileselectval
              ? "erase"
              : tileselectval;

      if (tprev.className !== String(nextClass)) tprev.className = nextClass;
    })();
}, 100),
  PopupManager.setupPopup();
var isAlwaysHideStencilWarning =
  "1" == localStorage.getItem("isAlwaysHideStencilWarning");
function showStencilWarning() {
  isAlwaysHideStencilWarning ||
    PopupManager.showMessage(
      '<img src="stencils/stencil-tutorial.webp">',
      Lang.resolve("webeditor.stencilWarn.title"),
      [
        Lang.resolve("webeditor.stencilWarn.hide") + ">hideStencilWarning()",
        Lang.resolve("webeditor.stencilWarn.hideForever") +
        ">foreverHideStencilWarning()~red",
      ],
      !1
    );
}
function hideStencilWarning() {
  PopupManager.hideMessage();
}
function foreverHideStencilWarning() {
  PopupManager.hideMessage(),
    localStorage.setItem("isAlwaysHideStencilWarning", "1");
}
function togglePortalOpacity() {
  document.body.classList.toggle("portalHalfOpacity");
}
function getTileToBrush() {
  var e = prompt(Lang.resolve("webeditor.prompts.tiletobrush"), "0"),
    e = parseInt(e);
  console.log(e),
    null == e ||
    null == e ||
    isNaN(e) ||
    (e && e <= maxtile && 0 <= e
      ? (tileselectval = e)
      : alert(Lang.resolve("webeditor.prompts.tiletobrusherror")));
}
const editor = {
  help: function () {
    console.log(
      "Commands:\n\n" +
      [
        "editor.setCustomTiles(tilesIntArray)",
        "editor.setCurrentTileDialog()",
        "editor.blacklistTiles(tilearray)",
        "editor.loadExistingLevel(levelname)",
      ].join("\n")
    );
  },
  setCustomTiles: function (e) {
    try {
      for (var t = [], l = [], n = 0; n < e.length; n++) {
        t.push("<c-sel class=" + e[n].split(":")[0] + "></c-sel>");
        var a =
          ".\\3" +
          e[n].split(":")[0].substring(0, 1) +
          " " +
          e[n].split(":")[0].substring(1, e[n].split(":")[0].length) +
          " {background: url('" +
          e[n].split(":")[1] +
          "'); opacity: 1;}";
        l.push(a.toString());
      }
      var o = document.getElementById("customPallet");
      (o.innerHTML = t.join("\n")),
        o.innerHTML.length < 2
          ? (o.style.display = "none")
          : (o.style.display = "flex");
    } catch {
      console.log(
        "Usage:\n\neditor.setCustomTiles(<string[] ID:base64_tile_PNG>);\n\nExample:\n\nvar customTile = ['1115:data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAABiSURBVChTY/wTEfGfAQe49vgxA1jBhyNnoEKoYA/zbwYWKBsMhJMToCwGhrdzF4BpJjAJBJy62gzfTp2G8hCK4Qq4zEzBGB3AFcCMhAEMK2AAXSHjJWvr/9eePIFy0QEDAwATSh9LKkGaRgAAAABJRU5ErkJggg=='];\neditor.setCustomTiles(customTile);"
      );
    }
  },
  setCurrentTileDialog: function () {
    getTileToBrush();
  },
  blacklistTiles: function (e) {
    try {
      blacklist = document.getElementById("blacklist");
      for (var t = [], l = 0; l < e.length; l++) {
        var n =
          ".\\3" +
          e[l].toString().substring(0, 1) +
          " " +
          e[l].toString().substring(1, e[l].toString().length) +
          "{opacity: 0.2;}";
        t.push(n.toString());
      }
      blacklist.innerHTML = t.join("\n");
    } catch {
      console.log(
        "Usage:\n\neditor.blacklistTiles(<int[] BlacklistedTiles>);\n\nExample:\n\nvar toBlacklist = [31,482,583,721,802];\neditor.blacklistTiles(toBlacklist);"
      );
    }
  },
  loadExistingLevel: function (e) {
    try {
      getlevel(e);
    } catch {
      console.log(
        "Usage:\n\neditor.loadExistingLevel(<string LevelName>);\n\nExample:\n\neditor.loadExistingLevel('mAsSiF');\n\n// *Capitalization doesn't matter"
      );
    }
  },
  selcont: function (e) {
    e = e.nextElementSibling;
    console.log(e),
      "hide" === e.className ? (e.className = "show") : (e.className = "hide");
  },
  DisplayOptionsMenu: {
    MainMenu: document.getElementById("displayOptions"),
    Offset: 2,
    showDisplayOptions: function () {
      editor.DisplayOptionsMenu.MainMenu.style.display = "block";
    },
    updateDisplayOptions: function () {
      var e = editor.DisplayOptionsMenu.MainMenu.children[0],
        t = document.getElementById("doc");
      function l(e) {
        t.classList.add("displayOptions" + e);
      }
      function n(e) {
        t.classList.remove("displayOptions" + e);
      }
      (e.children[editor.DisplayOptionsMenu.Offset + 0].children[0].checked
        ? l
        : n)("0"),
        (e.children[editor.DisplayOptionsMenu.Offset + 1].children[0].checked
          ? l
          : n)("1"),
        (e.children[editor.DisplayOptionsMenu.Offset + 2].children[0].checked
          ? l
          : n)("2"),
        (e.children[editor.DisplayOptionsMenu.Offset + 3].children[0].checked
          ? l
          : n)("3"),
        (e.children[editor.DisplayOptionsMenu.Offset + 4].children[0].checked
          ? l
          : n)("4"),
        (e.children[editor.DisplayOptionsMenu.Offset + 5].children[0].checked
          ? l
          : n)("5"),
        (e.children[editor.DisplayOptionsMenu.Offset + 6].children[0].checked
          ? l
          : n)("6"),
        (editor.DisplayOptionsMenu.MainMenu.style.display = "none");
    },
  },
  Zoom: {
    toggleZoom: function () {
      canvas.classList.toggle("isSmall"), canvasAlt.classList.toggle("isSmall");
    },
  },
  TilePallet: {
    Elements: { content: document.getElementById("selmenuContent") },
    Data: {
      excludedTiles: [
        48, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 221, 222, 223,
        224, 225, 226, 227, 228, 229, 230, 231, 232, 334, 538, 707, 749, 761,
        767, 901, 1090,
      ],
      // 分组默认展开状态：false = 默认折叠，true = 默认全部展开。
      // 单个分组可用 expanded: true / false 单独覆盖（例如 { name: "Diamond", expanded: true, tiles: [...] }）。
      defaultGroupExpanded: false,
      // 地编分组：可在此处自行新增/修改分组。
      // 格式：{ name: "显示名称", expanded: true, tiles: [地编数值, 地编数值, ...] }
      // expanded 可省略，省略时使用上面的 defaultGroupExpanded。
      tileGroups: [
        {
          name: "Ground",
          expanded: true,
          tiles: [
            1, 13, 14, 15, 16, 17, 18, 19, 20, 27, 28, 37, 38, 39, 40, 59, 60, 117, 153, 281, 395, 396, 417, 418, 419, 420, 421, 422, 423, 433, 504, 505, 510, 511, 512, 513, 546, 547, 548, 549, 586, 621, 625, 739, 740, 741, 742, 743, 791, 792, 793, 794, 795, 828, 829, 830, 831, 832, 833, 834, 835, 877, 878, 886, 887, 888, 889, 890, 891, 892, 893, 894, 895, 896, 897, 939, 940,
          ],
        },
        {
          name: "Fragile",
          expanded: true,
          tiles: [
            3, 4, 5, 6, 7, 8, 246, 434, 620, 624
          ],
        },
        {
          name: "JumpPad",
          expanded: true,
          tiles: [
            2, 219, 220, 315, 197, 671, 738
          ],
        },
        {
          name: "Mover",
          expanded: true,
          tiles: [
            61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 435, 436, 437, 618, 619
          ],
        },
        {
          name: "Diamond",
          expanded: true,
          tiles: [
            81, 82, 83, 84, 85, 86, 87, 88, 473, 520, 614, 672, 673, 859, 860, 1090
          ],
        },
        {
          name: "Crown",
          expanded: true,
          tiles: [
            261, 262, 263, 264, 265, 266, 438, 439, 584, 615, 861, 862
          ],
        },
        {
          name: "Old Enemiy",
          tiles: [
            9, 10, 11, 12, 21, 22, 23, 24, 25, 26, 29, 30, 31, 32, 33, 34, 35,
            36, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56,
            57, 58, 77, 78, 79, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103,
            104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116,
            118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130,
            131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 149, 157, 158,
            161, 162, 163, 164, 165, 166, 167, 168,
          ],
        },
        {
          name: "Block",
          expanded: true,
          tiles: [
            80, 89, 90, 91, 92, 141, 142, 143, 144, 145, 146, 147, 148, 150, 151,
            152, 153, 154, 155, 156, 159, 160, 169, 380, 381
          ],
        },
        {
          name: "Level10",
          tiles: [
            170, 171, 172, 173, 174, 175, 176,
          ],
        },
        {
          name: "Level11",
          tiles: [
            177, 178, 179, 180, 189, 190, 191, 192, 193, 194, 195, 196, 197,
            198, 199, 200,
          ],
        },
        {
          name: "Level14",
          tiles: [
            211, 212, 213, 214, 215, 216, 217, 218, 233, 234, 235, 236, 237,
            238, 239, 240,
          ],
        },
        {
          name: "Level17",
          tiles: [
            241, 242, 243, 244, 245,
          ],
        },
        {
          name: "Level19",
          tiles: [
            247, 248, 249, 250, 251, 252, 253, 254, 255, 256, 257, 267, 270,
            271,
          ],
        },
        {
          name: "Level20",
          tiles: [
            268, 272, 273, 274, 275, 276, 277, 280, 282, 283, 284, 285, 286,
            287, 288,
          ],
        },
        {
          name: "Level23",
          tiles: [
            289, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299, 300, 301,
            302, 303, 304, 305, 306,
          ],
        },
        {
          name: "Level25",
          tiles: [
            307, 308, 309, 310, 311, 312, 313, 314, 315, 316, 317, 318, 319,
            320, 321, 322, 323, 324, 325, 326, 327, 329, 330, 331, 332,
          ],
        },
        {
          name: "Level26",
          tiles: [
            328, 333, 337, 338, 339, 340, 341, 342, 343, 344, 345, 346, 347,
            348, 349,
          ],
        },
        {
          name: "Level28",
          tiles: [
            350, 351, 352, 353, 354, 355, 356, 357, 358, 359, 360, 361, 362,
            363, 364, 365, 366, 367,
          ],
        },
        {
          name: "Level30",
          tiles: [
            368, 369, 370, 371, 372, 373, 374, 375, 376, 377, 378, 379, 380, 381, 382, 383, 384, 385
          ],
        },
        {
          name: "Level32",
          tiles: [
            386, 387, 388, 389, 390, 391, 392, 393, 394, 395, 396
          ],
        },
        {
          name: "Level34",
          tiles: [
            397, 398, 399, 400, 401, 402, 403, 404, 405, 406, 407, 408, 409, 410, 411, 412, 413, 414, 415, 416
          ],
        },
        {
          name: "Level37",
          tiles: [
            424, 425, 426, 427, 428, 429, 430, 431, 432
          ],
        },
        {
          name: "Level40",
          tiles: [
            430, 431, 432, 433, 434, 435, 436, 437, 438, 439, 440, 441, 442, 443, 444, 445, 446, 447, 448, 449, 450, 451, 452, 453, 454, 455, 456, 457, 458, 459, 460, 461, 462, 463, 464, 465, 466, 467, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477, 478
          ],
        },
        {
          name: "Level42",
          tiles: [
            479, 480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493
          ],
        },
        {
          name: "Level44",
          tiles: [
            494, 495, 496, 497, 498, 499, 500, 501, 502, 503, 504, 505, 506, 507, 508, 509, 510, 511, 512, 513, 514, 515, 516, 517, 518, 519, 520, 521
          ],
        },
        {
          name: "Level46",
          tiles: [
            522, 523, 524, 525, 526, 527, 528, 529, 530, 531, 532, 533, 534, 535, 536, 537, 539, 540, 541, 542, 543, 544, 545, 546, 547, 548, 549
          ],
        },
        {
          name: "Level48",
          tiles: [
            550, 551, 552, 553, 554, 555, 556, 557, 558, 559, 560, 561, 562, 563, 564, 565, 566, 567, 568, 569, 570, 571, 572, 573, 574, 575, 576, 577, 578, 579, 580, 581, 582, 583, 584
          ],
        },
        {
          name: "Level50",
          tiles: [
            585, 586, 587, 588, 589, 590, 591, 592, 593, 594, 595, 596, 597, 598, 599, 600, 601, 602, 603, 604, 605, 606, 607, 608, 609, 610, 611, 612, 613, 614, 615, 616, 617, 618, 619, 620, 621, 622, 623, 624, 625
          ],
        },
        {
          name: "Level52",
          tiles: [
            626, 627, 628, 629, 630, 631, 632, 633, 634, 635, 636, 637, 638, 639, 640, 641, 642, 643, 644, 645, 646, 647, 648, 649, 650, 651, 652, 653, 654, 655, 656, 657, 658, 659, 660, 661, 662, 663, 664, 665, 666, 667, 668, 669, 670
          ],
        },
        {
          name: "Level55",
          tiles: [
            672, 673, 674, 675, 676, 677, 678, 679, 680, 681, 682, 683, 684, 685, 686, 687, 688, 689, 690, 691, 692, 693, 694, 695, 696, 697, 698, 699, 700, 701, 702, 703
          ],
        },
        {
          name: "Level57",
          tiles: [
            704, 705, 706, 708, 709, 710, 711, 712, 713, 714, 715, 716, 717, 718, 719, 720, 721, 722, 723, 724, 725
          ],
        },
        {
          name: "Level58",
          tiles: [
            726, 727, 728, 729, 730, 731, 732, 733, 734, 735, 736, 737
          ],
        },
        {
          name: "Level60",
          tiles: [
            744, 745, 746, 747, 748, 750, 751, 752, 753, 754, 755, 756, 757, 758
          ],
        },
        {
          name: "Level63",
          tiles: [
            759, 760, 762, 763, 764, 765, 766, 768, 769, 770, 771, 772
          ],
        },
        {
          name: "Level65",
          tiles: [
            773, 774, 775, 776, 777, 778, 779, 780, 781, 782, 783, 784, 785, 786, 787, 788, 789, 790
          ],
        },
        {
          name: "Level67",
          tiles: [
            791, 792, 793, 794, 795, 796, 797, 798, 799, 800, 801, 802, 803, 804, 805, 806, 807
          ],
        },
        {
          name: "Level69",
          tiles: [
            808, 809, 810, 811, 812, 813, 814, 815, 816, 817, 818, 819, 820, 821, 822, 823, 824, 825, 826, 827
          ],
        },
        {
          name: "Level71",
          tiles: [
            828, 829, 830, 831, 832, 833, 834, 835, 836, 837, 838, 839, 840, 841, 842, 843, 844, 845, 846, 847, 848, 849, 850, 851, 852, 853, 854, 855, 856, 857, 858
          ],
        },
        {
          name: "Level73",
          tiles: [
            863, 864, 865, 866, 867, 868, 869, 870, 871, 872, 873, 874, 875, 876, 879, 880, 881, 882, 883, 884, 885
          ],
        },
        {
          name: "Level75",
          tiles: [
            898, 899, 900, 902, 903, 904, 905, 906, 907, 908, 909, 910, 911, 912, 913
          ],
        },
        {
          name: "Level77",
          tiles: [
            914, 915, 916, 917, 918, 919, 920, 921, 922, 923, 924, 925, 926, 927, 928, 929, 930, 931, 932, 933, 934, 935, 936, 937, 938, 939, 940
          ],
        },
        {
          name: "Level79",
          tiles: [
            941, 942, 943, 944, 945, 946, 947, 948, 949, 950, 951, 952, 953, 954, 955, 956, 957, 958, 959, 960
          ],
        },
        {
          name: "Level81",
          tiles: [
            961, 962, 963, 964, 965, 966, 967, 968, 969, 970, 971, 972, 973, 974, 975, 976, 977, 978, 979, 980, 981
          ],
        },
        {
          name: "Level83",
          tiles: [
            982, 983, 984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995, 996, 997, 998, 999, 1000, 1001, 1002
          ],
        },
        {
          name: "Level85",
          tiles: [
            1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016, 1017, 1018, 1019, 1020
          ],
        },
        {
          name: "Level87",
          tiles: [
            1021, 1022, 1023, 1024, 1025, 1026, 1027, 1028, 1029, 1030, 1031, 1032, 1033, 1034, 1035, 1036, 1037, 1038, 1039, 1040, 1041, 1042, 1043
          ],
        },
        {
          name: "Level89",
          tiles: [
            1044, 1045, 1046, 1047, 1048, 1049, 1050, 1051, 1052, 1053, 1054, 1055, 1056, 1057, 1058, 1059, 1060, 1061, 1062, 1063, 1064, 1065, 1066, 1067, 1068, 1069, 1070, 1071, 1072
          ],
        },
        {
          name: "Level91",
          tiles: [
            1073, 1074, 1075, 1076, 1077, 1078, 1079, 1080, 1081, 1082, 1083, 1084, 1085, 1086, 1087, 1088, 1089, 1091
          ],
        },
        {
          name: "Level93",
          tiles: [
            1092, 1093, 1094, 1095, 1096, 1097, 1098, 1099, 1100, 1101, 1102, 1103, 1104, 1105, 1106, 1107, 1108, 1109, 1110
          ],
        },
        {
          name: "Level95",
          tiles: [
            1114, 1115, 1116, 1117, 1118, 1119, 1120, 1121, 1122, 1123, 1124, 1125, 1126, 1127, 1128, 1129, 1130, 1131, 1132, 1133, 1134, 1135, 1136, 1137, 1138, 1139, 1140, 1141, 1142, 1143, 1144
          ],
        },
        {
          name: "Level101",
          tiles: [
            1145, 1146, 1147, 1148, 1149, 1150, 1151, 1152, 1153, 1154, 1155, 1156, 1157, 1158, 1159, 1160, 1161, 1162, 1163, 1164, 1165, 1166, 1167, 1168, 1169, 1170, 1171, 1172, 1173
          ],
        },
        {
          name: "Level102",
          tiles: [
            1174, 1175, 1176, 1177, 1178, 1179, 1180, 1181, 1182, 1183, 1184, 1185, 1186, 1187, 1188, 1189, 1190, 1191, 1192, 1193, 1194, 1221
          ],
        },
        {
          name: "Level106",
          tiles: [
            1195, 1196, 1197, 1198, 1199, 1200, 1201, 1202, 1203, 1204, 1205, 1206, 1207, 1208, 1209, 1210, 1211, 1212, 1213, 1214, 1215, 1216, 1217
          ],
        },
        {
          name: "Level108",
          tiles: [
            1292, 1293, 1294, 1295, 1296, 1297, 1298, 1299, 1300, 1301, 1302, 1303, 1304, 1305, 1306, 1307, 1308, 1309, 1310, 1311, 1312, 1313, 1314, 1315, 1316, 1317, 1318, 1319, 1320, 1321, 1322, 1323, 1324, 1325, 1326, 1327, 1328
          ],
        },
        {
          name: "Level109",
          tiles: [
            1339, 1340, 1341, 1342, 1343, 1344, 1345, 1346, 1347, 1348, 1349, 1350, 1351, 1352, 1353, 1354, 1355, 1356, 1357, 1358, 1359, 1360, 1361, 1362, 1363, 1364, 1365, 1366, 1367, 1368, 1369, 1370, 1371, 1372
          ],
        },
        {
          name: "Level116",
          tiles: [
            1373, 1374, 1375, 1376, 1377, 1378, 1379, 1380, 1381, 1382, 1383, 1384, 1385, 1386, 1387, 1388, 1389, 1390, 1391, 1392, 1393, 1394, 1395, 1396, 1397, 1398, 1399, 1400, 1401, 1402, 1403, 1404, 1405, 1406, 1407
          ],
        },
        {
          name: "Level118",
          tiles: [
            1257, 1258, 1259, 1260, 1261, 1262, 1263, 1264, 1265, 1266, 1267, 1268, 1269, 1270, 1271, 1272, 1273, 1274, 1275, 1276, 1277, 1278, 1279, 1280, 1281, 1282, 1283, 1284, 1285, 1286, 1287, 1288, 1289, 1290, 1291
          ],
        },
        {
          name: "Level124",
          tiles: [
            1408,1409,1410,1411,1412,1413,1414,1415,1416,1417,1418,1419,1420,1421,1422,1423,1424,1425,1426,1427,1428,1429,1430,1431,1432,1433,1434,1435,1436
          ],
        },
        {
          name: "Level127",
          tiles: [
            1437, 1438, 1439, 1440, 1441, 1442, 1443, 1444, 1445, 1446, 1447, 1448, 1449, 1450, 1451, 1452, 1453, 1454, 1455, 1456, 1457, 1458, 1459, 1460, 1461, 1462, 1463, 1464
          ],
        },
        
      ],
      favorites: [{ name: "", tiles: [] }],
    },
    Functions: {
      GroupedSegment: function (e = []) {
        this._groups = e;
        for (var t = e, l = [], n = 0; n < t.length; n++) {
          for (var a = [], o = t[n].tiles, r = 0; r < o.length; r++)
            "NaN" != parseInt(o[r]).toString() &&
              a.push('<c-sel class="' + o[r] + '"></c-sel>');
          var expanded =
            "boolean" == typeof t[n]._expanded
              ? t[n]._expanded
              : "boolean" == typeof t[n].expanded
                ? t[n].expanded
                : editor.TilePallet.Data.defaultGroupExpanded;
          l.push(
            '<div class="tileGroup ' +
            (expanded ? "expanded" : "collapsed") +
            '"><div class="tileGroupTitle" onclick="editor.TilePallet.Functions.ToggleGroup(this, event)">' +
            '<span class="tileGroupArrow">' +
            (expanded ? "▾" : "▸") +
            "</span>" +
            t[n].name +
            '</div><div class="tilesContainer">' +
            a.join("") +
            "</div></div>"
          );
        }
        editor.TilePallet.Elements.content.innerHTML = l.join("");
      },
      ToggleGroup: function (e, t) {
        if (t && t.target && t.target.closest && t.target.closest("button"))
          return;
        var l = e.parentNode,
          n = [].indexOf.call(l.parentNode.children, l),
          a = this._groups && this._groups[n],
          o = l.classList.toggle("expanded");
        l.classList.toggle("collapsed", !o),
          a && (a._expanded = o),
          e.querySelector(".tileGroupArrow") &&
          (e.querySelector(".tileGroupArrow").textContent = o ? "▾" : "▸");
      },
      ReloadFavorites: function () {
        (editor.TilePallet.Data.favorites[0].name =
          '<span data-lang="webeditor.tilepallet.favorites.title">' +
          Lang.resolve("webeditor.tilepallet.favorites.title") +
          '</span><button onclick="editor.TilePallet.Favorites.add()" style="margin-left: 10pt;position: relative;" data-lang="webeditor.tilepallet.favorites.edit">' +
          Lang.resolve("webeditor.tilepallet.favorites.edit") +
          "</button>"),
          editor.TilePallet.Functions.GroupedSegment(
            editor.TilePallet.Data.favorites
          );
      },
    },
    set: function (e) {
      switch (e) {
        case 0:
          for (var t = [], l = 1; l <= RollingSky.maxtile; l++)
            this.Data.excludedTiles.includes(l) ||
              t.push('<c-sel class="' + l + '"></c-sel>');
          this.Elements.content.innerHTML = t.join("");
          break;
        case 1:
          this.Functions.GroupedSegment(this.Data.tileGroups);
          break;
        case 2:
          this.Functions.ReloadFavorites();
      }
    },
    Favorites: {
      get: function () {
        try {
          var e = localStorage.getItem("webeditorTilePalletFavorites");
          return "[object Array]" === Object.prototype.toString.call(e)
            ? e
            : JSON.parse(e);
        } catch {
          return [];
        }
      },
      set: function (e) {
        try {
          return (
            localStorage.setItem(
              "webeditorTilePalletFavorites",
              JSON.stringify(e)
            ),
            !0
          );
        } catch {
          return !1;
        }
      },
      add: function () {
        PopupManager.showMessage(
          '<textarea id="editorFavoritesInput"></textarea>',
          Lang.resolve("webeditor.tilepallet.favorites.set.title"),
          [
            Lang.resolve("webeditor.tilepallet.favorites.set.enter") +
            ">editor.TilePallet.Favorites.setFromInput(document.getElementById('editorFavoritesInput').value)",
          ],
          !1
        ),
          (document.getElementById("editorFavoritesInput").value =
            editor.TilePallet.Data.favorites[0].tiles.join(",\n"));
      },
      remove: function () { },
      setFromInput: function (e) {
        for (
          var t = e.replaceAll("\r", "").replaceAll("\n", "").split(","),
          l = [],
          n = 0;
          n < t.length;
          n++
        ) {
          var a = parseInt(t[n]);
          "NaN" != a.toString() && l.push(a);
        }
        (editor.TilePallet.Data.favorites[0].tiles = l),
          PopupManager.hideMessage(),
          editor.TilePallet.Functions.GroupedSegment(
            editor.TilePallet.Data.favorites
          ),
          editor.TilePallet.Favorites.set(editor.TilePallet.Data.favorites);
      },
    },
  },
};
function onChangeLangFunc() {
  editor.TilePallet.Functions.ReloadFavorites();
}
(Lang.events.onchange = function () {
  onChangeLangFunc();
}),
  editor.TilePallet.set(1);
var palletGet = editor.TilePallet.Favorites.get();
//editor.TilePallet.Data.favorites[0].tiles =
//  palletGet == [] || null == palletGet || null == palletGet
//    ? (
//        Lang.resolve("webeditor.tilepallet.favorites.tutorial") +
//        "1,27,28,2,6,7,8,3,4,5,21,25,26,9,10,41,42,81,82,83,86,87,88,261,263,264,262,265,266,161,163,164,165,167,168,101,102,103,104,105,106,107,108,201,202,203,204,205,206"
//      ).split(",")
//    : palletGet[0].tiles;
var GeoBuffer = {
  create: function (e) {
    for (var t = splitNewline(e), l = t, n = 0; n < t.length; n++)
      for (var a = t[n].split(","), o = 0; o < a.length; o++) {
        var r = parseInt(a[o]);
        if (
          181 == r ||
          182 == r ||
          183 == r ||
          184 == r ||
          185 == r ||
          186 == r ||
          187 == r ||
          188 == r
        ) {
          console.log(n + ": " + t[n]), (l[n] = "geoline");
          break;
        }
      }
    for (var s = l.join("").split("geoline"), n = 0; n < s.length; n++) {
      var i = s[n].split(",").join("").split(""),
        c = removeDuplicates(i);
      console.log(i);
      for (o = 0; o < c.length; o++)
        for (
          var d = obstacledat.obstacles[parseInt(c[o])], u = 0;
          u < d.geobuffers.all.length;
          u++
        )
          console.log(d.geobuffers.all[u] + "," + d.geotype + ",");
    }
  },
};
const Obstacle = {
  showCounter: function () {
    exportscrollpos = window.pageYOffset;
    for (
      var e = generate(!0)
        .replaceAll("\n", "")
        .replaceAll("\r", "")
        .replaceAll("\\n", "")
        .replaceAll("\\r", "")
        .split(",")
        .reduce(function (e, t) {
          return e[t] ? ++e[t] : (e[t] = 1), e;
        }, {}),
      t = [],
      l = 0;
      l <= maxtile;
      l++
    )
      e[l] &&
        t.push(
          '<c-tilecont><c-tileprev class="' +
          l +
          '"></c-tileprev>Name: ' +
          obstacledat.obstacles[l].name +
          "<br>GeoBuffers: " +
          obstacledat.obstacles[l].geobuffers.all.join(", ") +
          "<br>Count: " +
          e[l] +
          "</c-tilecont>"
        );
    scrollpos(0),
      (document.getElementById("obstaclecount").innerHTML =
        '<button onclick="Obstacle.hideCounter();" class="exitobjcount">Exit</button><h1 style="margin-top: 5pt;">' +
        Lang.resolve("webeditor.main.objectcount.title") +
        "</h1><p>" +
        Lang.resolve("webeditor.main.objectcount.tutorial") +
        "</p>" +
        t.join("") +
        "<br>"),
      (document.getElementById("level").style.display = "none"),
      (document.getElementById("obstaclecount").style.display = "block");
  },
  hideCounter: function () {
    (document.getElementById("level").style.display = "block"),
      (document.getElementById("obstaclecount").style.display = "none"),
      scrollpos(exportscrollpos);
  },
  generateGeobuffers: function (e = "z") {
    for (
      var t = generate(!0)
        .replaceAll("\n", "")
        .replaceAll("\r", "")
        .replaceAll("\\n", "")
        .replaceAll("\\r", "")
        .split(",")
        .reduce(function (e, t) {
          return e[t] ? ++e[t] : (e[t] = 1), e;
        }, {}),
      l = [],
      n = 0;
      n < maxtile + 1;
      n++
    )
      if (t[n]) {
        var a = obstacledat.obstacles[n].geobuffers.all;
        if (obstacledat.obstacles[n].include)
          for (var o = 0; o < a.length; o++)
            l.push(a[o] + "," + obstacledat.obstacles[n].geotype + "," + e);
      }
    return l.filter(function (e, t, l) {
      return l.indexOf(e) == t;
    });
  },
  // 生成并展示（附带 z 值校验与空结果提示）
  renderGeoBuffers: function () {
    var zInput = document.getElementById("gbZv"),
      out = document.getElementById("gbOut"),
      status = document.getElementById("gbStatus"),
      raw = zInput ? zInput.value.trim() : "",
      z = raw === "" ? "0" : raw;
    if (!/^-?\d+$/.test(z)) {
      Obstacle.setGeoStatus("Z 值需要是整数，例如 0 或 2", true);
      return null;
    }
    var lines = Obstacle.generateGeobuffers(z);
    if (out) out.value = lines.join("\n");
    if (!lines.length) {
      Obstacle.setGeoStatus("当前关卡没有可导出的 GeoBuffer——先在画布上放置带 GeoBuffer 的地编", true);
      return [];
    }
    Obstacle.setGeoStatus("共 " + lines.length + " 条 GeoBuffer（z = " + z + "）", false);
    return lines;
  },

  setGeoStatus: function (message, isError) {
    var status = document.getElementById("gbStatus");
    if (!status) return;
    status.textContent = message;
    status.hidden = false;
    status.className = "geo-status" + (isError ? " is-error" : "");
  },

  copyGeobuffers: function () {
    var out = document.getElementById("gbOut"),
      lines = out && out.value.trim() ? out.value.trim().split("\n") : [];
    if (!lines.length) lines = Obstacle.renderGeoBuffers() || [];
    if (!lines.length) return; // 状态条已经给出原因
    copyTextToClipboard(lines.join("\n")).then(function (ok) {
      ok
        ? Obstacle.setGeoStatus("已复制 " + lines.length + " 行到剪贴板", false)
        : Obstacle.setGeoStatus("浏览器拒绝了剪贴板访问，请在下方文本框里全选复制", true);
    });
  },
};
// 兜底方案：textarea 必须是「可见但透明」的，
// 原来设了 display:none，execCommand('copy') 在 Chrome/Safari 上必然失败。
function fallbackCopyTextToClipboard(e) {
  var t = document.createElement("textarea");
  t.value = e;
  t.setAttribute("readonly", "");
  t.style.position = "fixed";
  t.style.top = "0";
  t.style.left = "0";
  t.style.width = "1px";
  t.style.height = "1px";
  t.style.padding = "0";
  t.style.border = "0";
  t.style.opacity = "0";
  t.style.pointerEvents = "none";
  document.body.appendChild(t);
  t.focus();
  t.select();
  var ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (err) {
    ok = false;
  }
  document.body.removeChild(t);
  return ok;
}

function copyTextToClipboard(e) {
  if (navigator.clipboard && navigator.clipboard.writeText)
    return navigator.clipboard.writeText(e).then(
      function () {
        return true;
      },
      function () {
        return fallbackCopyTextToClipboard(e);
      }
    );
  return Promise.resolve(fallbackCopyTextToClipboard(e));
}
const Level = {
  getEndRow: function () {
    for (var e = canvas.children, t = e.length / 5, l = 0; l < t - 1; l++)
      for (var n = 0; n < 5; n++)
        if ("0" != e[5 * l + n].className) return t - l;
  },
  getScrollPercent: function () { },
  getSpeedAtRow: function (e, t, l, n = null) {
    return lerp(e, t, percentage(l / 100, null == n ? loadedlength : n));
  },



  switchDisplaySide: function () {
    650 < window.innerWidth
      ? localStorage.setItem(
        "editorSide",
        canvas.parentElement.classList.toggle("side")
      )
      : (canvas.parentElement.classList.remove("side"),
        alert(Lang.resolve("webeditor.alerts.widescreenlevelwarn")));
  },



};
function removeDuplicates(l) {
  return l.filter((e, t) => l.indexOf(e) === t);
}
function percentage(e, t) {
  return (100 * e) / t;
}
function tween(e, t, l) {
  return e + (l / 99) * (t - e);
}
function lerp(e, t, l) {
  return (1 - l) * e + l * t;
}
function savelevelastemp() {
  alert(Lang.resolve("webeditor.alerts.saveinsession")),
    setlevelcollection("lastleveldata", generate(!0));
}
function splitNewline(e) {
  return e.split(/\r\n|\n\r|\n|\r/);
}
if (
  ("true" == localStorage.getItem("editorSide") &&
    canvas.parentElement.classList.add("side"),
    !window.matchMedia("(any-pointer: coarse)").matches)
) {
  document.body.classList.add("desktop");
  let tprevX = 0,
    tprevY = 0,
    tprevScheduled = !1;
  const Cd = (e) => {
    // 每帧最多写一次，并且用 transform 而不是 left/top：合成阶段即可完成，不触发布局
    (tprevX = e.clientX), (tprevY = e.clientY);
    if (tprevScheduled) return;
    tprevScheduled = !0;
    requestAnimationFrame(function () {
      tprevScheduled = !1;
      tprev.style.transform =
        "translate3d(" + tprevX + "px," + tprevY + "px,0) scale(0.45)";
    });
  };
  document.addEventListener("mousemove", Cd),
    (tprev.style.position = "fixed"),
    // 预览默认放到屏幕外，等第一次 mousemove 再进入视口
    (tprev.style.transform = "translate3d(-200px,-200px,0) scale(0.45)"),
    document.body.appendChild(tprev);
}
document.addEventListener("keydown", (e) => {
  "block" != document.getElementById("startmenu").style.display &&
    (e.ctrlKey && "s" === e.key && (e.preventDefault(), openexport()),
      e.ctrlKey && "o" === e.key && (e.preventDefault(), Obstacle.showCounter()),
      e.ctrlKey && "b" === e.key && (e.preventDefault(), togglePortalOpacity()),
      e.ctrlKey && "f" === e.key && (e.preventDefault(), tryScrollToTile()),
      e.ctrlKey && "g" === e.key && (e.preventDefault(), getTileToBrush()),
      "Escape" == e.key &&
      ("block" == exportmenu.style.display && closeexport(),
        "block" == displayOptions.style.display
          ? editor.DisplayOptionsMenu.updateDisplayOptions()
          : "block" == document.getElementById("obstaclecount").style.display
            ? Obstacle.hideCounter()
            : "none" == document.getElementById("startmenu").style.display &&
            back()));
}),
  (window.onmousedown = (e) => {
    (1 != e.button && 4 != e.buttons) ||
      ("C-TILE" == e.target.tagName &&
        (e.preventDefault(), (tileselectval = e.target.className)));
  }),
  (window.onmouseup = (e) => {
    "C-TILE" == e.target.tagName && e.preventDefault();
  }),
  (window.oncontextmenu = (e) => {
    if ("C-TILE" == e.target.tagName) return !1;
  });
