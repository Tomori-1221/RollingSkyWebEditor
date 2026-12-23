/*
 * 编辑器扩展工具：撤销 / 重做、矩形 / 直线、选区（复制 / 剪切 / 粘贴）、小地图。
 * 由 analytics.js 末尾动态加载，运行时读取它的全局状态（tileselectval / allowdraw …）。
 * 历史记录靠 MutationObserver 监听画布格子的 class 变化，原有绘制路径不需要逐处埋点。
 */
(function () {
  "use strict";

  var host = window,
    canvas = document.getElementById("canvas"),
    level = document.getElementById("level"),
    COLS = 5,
    MAX_HISTORY = 300,
    ANIM_LIMIT = 400,
    MINIMAP_KEY = "editorMinimap",
    MINIMAP_SIZE_KEY = "editorMinimapSize";
  if (!canvas || !level) return;

  /* ---------- 格子基础 ---------- */

  function tileAt(i) {
    return canvas.children[i] || null;
  }
  function tileCount() {
    return canvas.children.length;
  }
  function rowCount() {
    return Math.floor(tileCount() / COLS);
  }
  // class 首个 token 是地编号，其余是 pop-in / pop-out 之类的动画类
  function idOf(el) {
    var m = el.className.trim().split(/\s+/)[0];
    return m && m !== "undefined" ? m : "0";
  }
  function firstToken(cls) {
    var m = (cls || "").trim().split(/\s+/)[0];
    return m && m !== "undefined" ? m : "0";
  }

  // 元素 → 序号 的缓存；关卡被整体重载后首次访问会自动重建
  var idxMap = null;
  function tileIndex(el) {
    if (idxMap) {
      var i = idxMap.get(el);
      if (i !== undefined && canvas.children[i] === el) return i;
    }
    idxMap = new Map();
    var kids = canvas.children;
    for (var k = 0; k < kids.length; k++) idxMap.set(kids[k], k);
    return idxMap.get(el);
  }
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }
  // 当前笔刷要落下的地编号（与 draw() 的取值保持一致）
  function brushId() {
    if (host.isUsingTempEraser) return "0";
    var v = parseInt(host.tileselectval, 10);
    return isNaN(v) ? "0" : String(v);
  }
  function safe(fn) {
    if (typeof fn === "function") fn();
  }

  /* ---------- 撤销 / 重做 ---------- */
  // 一条历史记录：{ 序号: [之前的地编, 之后的地编] }，一次拖动合并为一条

  var undoStack = [],
    redoStack = [],
    pending = null,
    strokeActive = false,
    ignore = new Map(); // 自己写入的格子：序号 → 写入值，观察器据此跳过

  function setTileRaw(i, id) {
    var el = tileAt(i);
    if (!el) return;
    ignore.set(i, id);
    el.className = id;
  }

  function pushEntry(entry) {
    undoStack.push(entry);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
    updateHistoryUI();
  }

  // 批量落子并合成一条历史记录。changes: [[序号, 新地编], …]
  function commitChanges(changes, animate) {
    commitPending();
    var entry = {},
      n = 0;
    for (var k = 0; k < changes.length; k++) {
      var i = changes[k][0],
        el = tileAt(i);
      if (!el) continue;
      var before = idOf(el);
      if (before === changes[k][1]) continue;
      entry[i] = [before, changes[k][1]];
      setTileRaw(i, changes[k][1]);
      if (animate) host.triggerTileAnimation(el, before, changes[k][1]);
      n++;
    }
    if (!n) return false;
    pushEntry(entry);
    return true;
  }

  function commitPending() {
    if (pending) {
      if (Object.keys(pending).length) pushEntry(pending);
      pending = null;
    }
  }

  function applyEntry(entry, undoing) {
    var keys = Object.keys(entry),
      animate = keys.length <= ANIM_LIMIT;
    for (var k = 0; k < keys.length; k++) {
      var i = +keys[k],
        el = tileAt(i);
      if (!el) continue;
      var v = undoing ? entry[keys[k]][0] : entry[keys[k]][1],
        cur = idOf(el);
      setTileRaw(i, v);
      if (animate && cur !== v) host.triggerTileAnimation(el, cur, v);
    }
  }

  function undo() {
    commitPending();
    var e = undoStack.pop();
    if (!e) return false;
    applyEntry(e, true);
    redoStack.push(e);
    updateHistoryUI();
    return true;
  }
  function redo() {
    commitPending();
    var e = redoStack.pop();
    if (!e) return false;
    applyEntry(e, false);
    undoStack.push(e);
    updateHistoryUI();
    return true;
  }

  function updateHistoryUI() {
    var canUndo = undoStack.length > 0,
      canRedo = redoStack.length > 0;
    if (undoBtn) undoBtn.disabled = !canUndo;
    if (redoBtn) redoBtn.disabled = !canRedo;
    var m = document.getElementById("menuUndo");
    if (m) m.disabled = !canUndo;
    m = document.getElementById("menuRedo");
    if (m) m.disabled = !canRedo;
  }

  // 一次拖动（按下 → 抬起）内的所有改动合并成一条记录
  var strokeId = 0;
  function beginStroke() {
    strokeActive = true;
    strokeId++;
  }
  function endStroke() {
    if (!strokeActive && !shape && !selDrag) return;
    shapeCommit();
    selDrag = null;
    // draw() 由 rAF 节流，抬键后还会补画一两帧；等它们画完再结算，
    // 否则补画的格子会因为「笔画已结束」而各自成一条记录
    var id = strokeId;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (strokeId !== id) return; // 期间已开始新的笔画，由它自己结算
        strokeActive = false;
        commitPending();
      });
    });
  }
  // 必须用捕获阶段：原有画笔的处理先注册、先执行，落子后浏览器会立刻跑微任务，
  // 如果这里还在冒泡阶段监听，首格会在「开始笔画」之前就被观察器提交成单独一条记录
  window.addEventListener(
    "mousedown",
    function (e) {
      if (e.target && e.target.tagName === "C-TILE" && (e.button === 0 || e.button === 2)) beginStroke();
    },
    true
  );
  document.addEventListener("mouseup", endStroke);
  // 只响应窗口自身失焦；格子之间的焦点切换也会冒泡出 blur，不能当成笔画结束
  window.addEventListener("blur", function (e) {
    if (e.target === window) endStroke();
  });
  document.addEventListener("touchstart", function (e) {
    if (e.target && e.target.tagName === "C-TILE") beginStroke();
  }, { passive: true });
  document.addEventListener("touchend", endStroke);
  document.addEventListener("touchcancel", endStroke);

  /* ---------- 工具状态 ---------- */

  var tool = null, // "select" | "rect" | "line"
    shape = null, // 直线 / 矩形的拖拽预览
    undoBtn = null,
    redoBtn = null,
    tray = null,
    selBar = null,
    toolBtns = {};

  function isToolActive() {
    return !!tool;
  }

  function setTool(name) {
    if (tool === name) name = null; // 再点一次退出工具，回到普通笔刷
    if (tool === "select" && name !== "select") clearSelection();
    if (tool && tool !== "select" && name !== tool) shapeCancel();
    tool = name;
    if (name) {
      safe(host.colorpickeroff);
      safe(host.geostartbrushoff);
      safe(host.geoendbrushoff);
    }
    syncTrayUI();
  }

  // 原有笔刷 / 调色板发生变化时回调：
  // "brush" = 吸管、Geo、输入地编等笔刷被启用 → 所有工具退出；
  // "tile" = 选了别的地编 → 只有选区工具退出（矩形 / 直线沿用新地编）。
  function onBrushChange(kind) {
    if (!tool) return;
    if (kind === "brush" || tool === "select") setTool(null);
  }

  // 挂在 draw() 的落子分支前；返回 true 表示这次事件由工具接管，不再走普通笔刷
  function handleDraw(e) {
    if (!tool) return false;
    var t = e.target;
    if (!t || t.tagName !== "C-TILE") return false;
    var type = e.type;
    if (tool === "select") {
      if (type === "mousedown") selectStart(t);
      else if (type === "mousemove") selectMove(t);
      return true;
    }
    if (type === "mousedown") shapeStart(t);
    else if (type === "mousemove") shapeMove(t);
    return true;
  }

  /* ---------- 直线 / 矩形（拖拽实时预览，抬键才写入历史） ---------- */

  function shapeCells(a, b, kind) {
    var c0 = a % COLS,
      r0 = (a / COLS) | 0,
      c1 = b % COLS,
      r1 = (b / COLS) | 0,
      out = [],
      r,
      c;
    if (kind === "rect") {
      for (r = Math.min(r0, r1); r <= Math.max(r0, r1); r++)
        for (c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) out.push(r * COLS + c);
      return out;
    }
    // Bresenham：起点按下、终点跟随指针
    var dx = Math.abs(c1 - c0),
      dy = -Math.abs(r1 - r0),
      sx = c0 < c1 ? 1 : -1,
      sy = r0 < r1 ? 1 : -1,
      err = dx + dy;
    for (;;) {
      out.push(r0 * COLS + c0);
      if (c0 === c1 && r0 === r1) break;
      var e2 = 2 * err;
      if (e2 >= dy) (err += dy), (c0 += sx);
      if (e2 <= dx) (err += dx), (r0 += sy);
    }
    return out;
  }

  function shapeStart(el) {
    var i = tileIndex(el);
    if (i === undefined) return;
    shape = { kind: tool, a: i, b: i, orig: new Map() };
    shapeApply();
  }
  function shapeMove(el) {
    if (!shape) return;
    var b = tileIndex(el);
    if (b === undefined || b === shape.b) return;
    shape.b = b;
    shapeApply();
  }
  // 预览直接改格子，但登记在 ignore 里，不进历史
  function shapeApply() {
    var s = shape,
      to = brushId(),
      cells = shapeCells(s.a, s.b, s.kind),
      keep = new Set(cells);
    s.orig.forEach(function (id, i) {
      if (!keep.has(i)) {
        setTileRaw(i, id);
        s.orig.delete(i);
      }
    });
    for (var k = 0; k < cells.length; k++) {
      var i = cells[k];
      if (s.orig.has(i)) continue;
      var cur = idOf(tileAt(i));
      s.orig.set(i, cur);
      if (cur !== to) setTileRaw(i, to);
    }
  }
  function shapeCommit() {
    var s = shape;
    shape = null;
    if (!s || !s.orig.size) return;
    commitPending();
    var to = brushId(),
      entry = {};
    s.orig.forEach(function (id, i) {
      if (id !== to) entry[i] = [id, to];
    });
    if (Object.keys(entry).length) pushEntry(entry);
  }
  function shapeCancel() {
    var s = shape;
    shape = null;
    if (!s) return;
    s.orig.forEach(function (id, i) {
      setTileRaw(i, id);
    });
  }

  /* ---------- 选区 / 复制 / 粘贴 ---------- */

  var sel = null, // { r0, c0, r1, c1 }，含端点且已归一化
    selDrag = null,
    clip = null, // { w, h, data: [[地编…]] }
    lastAnchor = { r: 0, c: 0 }, // 上次复制的位置；选区被取消后粘贴回到这里
    selBox = null,
    selLabel = null;

  function insideSel(r, c) {
    return !!sel && r >= sel.r0 && r <= sel.r1 && c >= sel.c0 && c <= sel.c1;
  }
  function normalizeSel() {
    var t;
    if (sel.r0 > sel.r1) (t = sel.r0), (sel.r0 = sel.r1), (sel.r1 = t);
    if (sel.c0 > sel.c1) (t = sel.c0), (sel.c0 = sel.c1), (sel.c1 = t);
    var rows = rowCount();
    sel.r1 = Math.min(sel.r1, rows - 1);
  }
  function selCells() {
    var out = [];
    if (!sel) return out;
    for (var r = sel.r0; r <= sel.r1; r++)
      for (var c = sel.c0; c <= sel.c1; c++) out.push(r * COLS + c);
    return out;
  }
  function clearSelection() {
    sel = null;
    selDrag = null;
    selSync();
    syncTrayUI();
  }

  function selectStart(el) {
    var i = tileIndex(el);
    if (i === undefined) return;
    var r = (i / COLS) | 0,
      c = i % COLS;
    if (insideSel(r, c)) {
      // 在选区内部按下：拖动是移动选区框，不动关卡内容
      selDrag = { mode: "move", offR: r - sel.r0, offC: c - sel.c0 };
    } else {
      selDrag = { mode: "new" };
      sel = { r0: r, c0: c, r1: r, c1: c };
      selSync();
      syncTrayUI();
    }
  }
  function selectMove(el) {
    if (!selDrag || !sel) return;
    var i = tileIndex(el);
    if (i === undefined) return;
    var r = (i / COLS) | 0,
      c = i % COLS;
    if (selDrag.mode === "new") {
      sel.r1 = r;
      sel.c1 = c;
    } else {
      var h = sel.r1 - sel.r0 + 1,
        w = sel.c1 - sel.c0 + 1,
        nr = clamp(r - selDrag.offR, 0, rowCount() - h),
        nc = clamp(c - selDrag.offC, 0, COLS - w);
      if (nr === sel.r0 && nc === sel.c0) return;
      sel = { r0: nr, c0: nc, r1: nr + h - 1, c1: nc + w - 1 };
    }
    normalizeSel();
    selSync();
  }

  // 选区框跟随格子位置（画布会缩放 / 显隐，所以每次按 getBoundingClientRect 重算）
  var selSyncQueued = false;
  function selSync() {
    if (!selBox) return;
    if (!sel) {
      selBox.style.display = "none";
      return;
    }
    var a = tileAt(sel.r0 * COLS + sel.c0),
      b = tileAt(sel.r1 * COLS + sel.c1);
    if (!a || !b || !a.offsetWidth) {
      selBox.style.display = "none";
      return;
    }
    var ra = a.getBoundingClientRect(),
      rb = b.getBoundingClientRect();
    selBox.style.display = "block";
    selBox.style.left = ra.left + "px";
    selBox.style.top = ra.top + "px";
    selBox.style.width = rb.right - ra.left + "px";
    selBox.style.height = rb.bottom - ra.top + "px";
    selLabel.textContent = (sel.r1 - sel.r0 + 1) + " 行 × " + (sel.c1 - sel.c0 + 1) + " 列";
  }
  function selSyncSoon() {
    if (selSyncQueued) return;
    selSyncQueued = true;
    requestAnimationFrame(function () {
      selSyncQueued = false;
      selSync();
    });
  }
  window.addEventListener("scroll", selSyncSoon, { passive: true });
  window.addEventListener("resize", selSyncSoon);

  function readSel() {
    var w = sel.c1 - sel.c0 + 1,
      h = sel.r1 - sel.r0 + 1,
      data = [];
    for (var r = 0; r < h; r++) {
      var row = [];
      for (var c = 0; c < w; c++) {
        var el = tileAt((sel.r0 + r) * COLS + sel.c0 + c);
        row.push(el ? idOf(el) : "0");
      }
      data.push(row);
    }
    return { w: w, h: h, data: data };
  }
  function doCopy(isCut) {
    if (!sel) return false;
    clip = readSel();
    if (isCut) {
      var cells = selCells(),
        changes = [];
      for (var k = 0; k < cells.length; k++) changes.push([cells[k], "0"]);
      commitChanges(changes, changes.length <= ANIM_LIMIT);
    }
    toast("已" + (isCut ? "剪切" : "复制") + " " + clip.h + " 行 × " + clip.w + " 列，移动选区后按 Ctrl/⌘ + V 粘贴");
    syncTrayUI();
    return true;
  }
  // 进入选区工具但不走 setTool 的「再点一次退出」切换
  function ensureSelect() {
    if (tool !== "select") setTool("select");
  }
  // 粘贴落点：有选区框就用它的左上角，否则回到复制时的位置
  function pasteOrigin() {
    return sel ? { r: sel.r0, c: sel.c0 } : lastAnchor;
  }
  function doPaste(mirror) {
    if (!clip) {
      toast("剪贴板是空的：先用选区工具框选并复制");
      return false;
    }
    ensureSelect();
    var origin = pasteOrigin(),
      rows = rowCount(),
      ar = clamp(origin.r, 0, Math.max(0, rows - clip.h)),
      ac = clamp(origin.c, 0, COLS - clip.w),
      changes = [];
    for (var r = 0; r < clip.h; r++) {
      if (ar + r >= rows) break;
      for (var c = 0; c < clip.w; c++)
        changes.push([(ar + r) * COLS + ac + c, clip.data[r][mirror ? clip.w - 1 - c : c]]);
    }
    commitChanges(changes, changes.length <= ANIM_LIMIT);
    sel = { r0: ar, c0: ac, r1: Math.min(ar + clip.h, rows) - 1, c1: ac + clip.w - 1 };
    selSync();
    syncTrayUI();
    return true;
  }
  function deleteSel() {
    if (!sel) return false;
    var cells = selCells(),
      changes = [];
    for (var k = 0; k < cells.length; k++) changes.push([cells[k], "0"]);
    return commitChanges(changes, changes.length <= ANIM_LIMIT);
  }
  function selectAll() {
    ensureSelect();
    sel = { r0: 0, c0: 0, r1: rowCount() - 1, c1: COLS - 1 };
    selSync();
    syncTrayUI();
  }

  /* ---------- 快捷键 ---------- */

  function isTextInput(el) {
    if (!el || !el.tagName) return false;
    var t = el.tagName;
    return t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || el.isContentEditable;
  }

  // 直线 / 矩形拖到一半按 Esc：还原预览。用捕获阶段拦截，否则原有的 Esc 处理
  // （弹出「返回首页」确认）会先执行
  window.addEventListener(
    "keydown",
    function (e) {
      if (e.key === "Escape" && shape) {
        e.preventDefault();
        e.stopPropagation();
        shapeCancel();
      }
    },
    true
  );

  document.addEventListener("keydown", function (e) {
    var startmenu = document.getElementById("startmenu");
    if (startmenu && startmenu.style.display !== "none") return;
    if (isTextInput(e.target)) return;
    var mod = e.ctrlKey || e.metaKey,
      k = (e.key || "").toLowerCase();
    if (mod && k === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (mod && k === "y") {
      e.preventDefault();
      redo();
    } else if (mod && k === "c") {
      if (sel) (e.preventDefault(), doCopy(false));
    } else if (mod && k === "x") {
      if (sel) (e.preventDefault(), doCopy(true));
    } else if (mod && k === "v") {
      if (clip) (e.preventDefault(), doPaste(e.shiftKey));
    } else if (mod && k === "a") {
      if (tool === "select") (e.preventDefault(), selectAll());
    } else if ((k === "delete" || k === "backspace") && tool === "select" && sel) {
      e.preventDefault();
      deleteSel();
    }
  });

  /* ---------- 界面：工具条 / 选区操作条 / 选区框 ---------- */

  var ICONS = {
    select:
      '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3.5 3"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="1" fill="currentColor" stroke="none"/>',
    line: '<path d="M6 18 18 6"/><rect x="3" y="15" width="6" height="6" rx="1" fill="currentColor" stroke="none"/><rect x="15" y="3" width="6" height="6" rx="1" fill="currentColor" stroke="none"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15"/><path d="M15 6v15"/>',
  };
  function icon(name) {
    return (
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      ICONS[name] +
      "</svg>"
    );
  }

  var TOOL_DEFS = [
    { id: "select", title: "选区：拖拽框选，拖动选区框可移动；Ctrl/⌘+C 复制、X 剪切、V 粘贴、Shift+V 镜像粘贴、A 全选、Delete 清空" },
    { id: "rect", title: "矩形填充：拖拽出一个矩形，整块填成当前笔刷的地编" },
    { id: "line", title: "直线：从一个格子拖到另一个格子，沿连线摆放当前笔刷的地编" },
  ];

  function mkButton(cls, html, title) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.title = title;
    b.innerHTML = html;
    return b;
  }

  function mkDivider() {
    var d = document.createElement("span");
    d.className = "sl-divider";
    return d;
  }

  function buildUI() {
    tray = document.createElement("div");
    tray.className = "sl-tray";

    // 选区操作条：仅选区工具激活时显示，折在按钮行下方
    selBar = document.createElement("div");
    selBar.className = "sl-selbar";
    var acts = [
      ["复制", "Ctrl/⌘ + C", function () { doCopy(false); }, "canCopy"],
      ["剪切", "Ctrl/⌘ + X", function () { doCopy(true); }, "canCopy"],
      ["粘贴", "Ctrl/⌘ + V", function () { doPaste(false); }, "canPaste"],
      ["镜像粘贴", "Ctrl/⌘ + Shift + V", function () { doPaste(true); }, "canPaste"],
      ["清空", "Delete", deleteSel, "canCopy"],
      ["全选", "Ctrl/⌘ + A", selectAll, ""],
    ];
    selBar._acts = [];
    for (var a = 0; a < acts.length; a++) {
      (function (def) {
        var b = mkButton("sl-act", def[0], def[1]);
        b.addEventListener("click", def[2]);
        selBar.appendChild(b);
        selBar._acts.push([b, def[3]]);
      })(acts[a]);
    }

    var rowEl = document.createElement("div");
    rowEl.className = "sl-row";

    // 原来的笔刷组（擦除 / 随机 / 吸管 / START / END）并入同一条工具栏。
    // 只移动节点、保留 .brushcontainer，analytics.js 里的 .brushcontainer c-sel 选择器继续生效。
    var brushGroup = level.querySelector(".brushcontainer");
    if (brushGroup) {
      brushGroup.classList.add("sl-brushgroup");
      rowEl.appendChild(brushGroup);
      rowEl.appendChild(mkDivider());
    }

    for (var i = 0; i < TOOL_DEFS.length; i++) {
      (function (def) {
        var b = mkButton("sl-btn", icon(def.id), def.title);
        b.addEventListener("click", function () {
          setTool(def.id);
        });
        rowEl.appendChild(b);
        toolBtns[def.id] = b;
      })(TOOL_DEFS[i]);
    }

    rowEl.appendChild(mkDivider());

    undoBtn = mkButton("sl-btn", icon("undo"), "撤销（Ctrl/⌘ + Z）");
    redoBtn = mkButton("sl-btn", icon("redo"), "重做（Ctrl/⌘ + Shift + Z 或 Ctrl/⌘ + Y）");
    undoBtn.addEventListener("click", undo);
    redoBtn.addEventListener("click", redo);
    rowEl.appendChild(undoBtn);
    rowEl.appendChild(redoBtn);

    rowEl.appendChild(mkDivider());

    mmBtn = mkButton("sl-btn", icon("map"), "小地图：局部方形预览与全局轨道，点击或拖动跳转");
    mmBtn.addEventListener("click", mmToggle);
    rowEl.appendChild(mmBtn);
    tray.appendChild(rowEl);
    tray.appendChild(selBar);

    level.appendChild(tray);

    selBox = document.createElement("div");
    selBox.className = "sl-selbox";
    selLabel = document.createElement("span");
    selLabel.className = "sl-selbox-label";
    selBox.appendChild(selLabel);
    level.appendChild(selBox);

    buildMinimap();
    syncTrayUI();
    updateHistoryUI();
  }

  function syncTrayUI() {
    for (var id in toolBtns) toolBtns[id].classList.toggle("on", tool === id);
    selBar.style.display = tool === "select" ? "flex" : "none";
    mmSyncTop();
    if (mm.on) mmSchedule();
    if (tool === "select") {
      var canCopy = !!sel,
        canPaste = !!clip,
        acts = selBar._acts;
      for (var i = 0; i < acts.length; i++)
        acts[i][0].disabled = acts[i][1] === "canCopy" ? !canCopy : acts[i][1] === "canPaste" ? !canPaste : false;
    }
    if (mmBtn) mmBtn.classList.toggle("on", mm.on);
  }

  function toast(msg) {
    if (typeof host.editorToast === "function") host.editorToast(msg);
  }

  /* ---------- 小地图 ---------- */
  // 导航小地图（局部方形预览 + 全局轨道）：
  // - 左侧是当前视野附近的局部预览：每个地块固定为正方形并叠真实图集缩略图，
  //   关卡较短时整关一次显示；关卡很长时只显示视口周围的一段并跟随滚动。
  // - 右侧细轨道显示整关的压缩分布（关键物件优先），点击/拖动可直接跳转任意行。
  // - 局部预览里视口框可拖动；点击空白处居中跳转；滚轮滚动；方向键 / PageUp / PageDown / Home / End 也可用。
  // - 拖右下角把手可以自由调整宽度（格子大小）与高度（可见行数），尺寸记在本地；双击恢复默认。

  var mm = {
      on: false, wrap: null, base: null, view: null, layout: null, img: null,
      info: null, input: null, resize: null,
      dirtyAll: true, queued: false,
      dragging: false, dragOffset: 0,
      resizing: false, resizeStart: null,
      size: null,
      hover: null,
      top: 58,
    },
    mmBtn = null,
    MM_GUTTER = 28,       // 左侧行号栏宽度
    MM_GAP = 5,           // 局部预览与全局轨道之间的间距
    MM_RAIL_W = 12,       // 全局轨道宽度
    MM_DEFAULT_W = 114,   // 默认画布宽（面板 132px）
    MM_MIN_W = 94,        // 画布最小宽度
    MM_MAX_W = 360,       // 画布最大宽度
    MM_MIN_H = 90,        // 画布最小高度
    MM_AUTO_H = 380,      // 自动高度的上限（手动拖大只受窗口可用高度约束）
    MM_MAX_CELL = 32,     // 单格最大边长
    MM_MIN_CELL = 7,      // 单格最小边长
    MM_CHROME_H = 94;     // 面板除画布外的高度 + 底部留白，用于计算可用高度
  // 类别色：0 空；1 地面；2 跳跃；3 加速；4 收集；5 敌人；6 箭头/激光等机关；7 其他
  var MM_COLORS = [null, "rgba(122,137,160,0.9)", "#4aa8ff", "#34d399", "#ffc84a", "#ff5f5f", "#c08bff", "#5fd7e8"],
    MM_PRIO = [0, 1, 3, 2, 4, 5, 4, 2],
    mmColorCache = {},
    mmColorBlocked = false,
    mmSampleCanvas = null;
  try {
    mm.on = localStorage.getItem(MINIMAP_KEY) === "1";
    var savedSize = JSON.parse(localStorage.getItem(MINIMAP_SIZE_KEY) || "null");
    if (savedSize && savedSize.w > 0 && savedSize.h > 0) mm.size = { w: +savedSize.w, h: +savedSize.h };
  } catch (e) {}

  // 小地图面板当前所在的外框（用于判断底部栏是否真的挡住它）
  function mmPanelBox() {
    var leftMode = document.body.getAttribute("data-palette") === "left",
      panelW = (mm.wrap && mm.wrap.offsetWidth) || (MM_DEFAULT_W + 18),
      left = leftMode ? host.innerWidth - 24 - panelW : 24;
    return { left: left, right: left + panelW, top: mm.top || 58 };
  }

  // 工具条已停靠在调色板旁边，小地图统一从顶栏下方开始
  function mmSyncTop() {
    if (!mm.wrap) return;
    mm.top = 58;
    mm.wrap.style.top = "58px";
  }

  // 画布可用的最大宽高：不越过底部工具栏/调色板
  function mmCanvasMax() {
    var box = mmPanelBox(),
      top = box.top,
      bottom = host.innerHeight - 8,
      blockers = [document.getElementById("selmenu"), document.querySelector(".checkcontainer")];
    for (var k = 0; k < blockers.length; k++) {
      var el = blockers[k];
      if (!el) continue;
      var rc = el.getBoundingClientRect();
      if (rc.height > 0 && rc.width > 0 && rc.top > top && rc.top < bottom &&
          rc.left < box.right && rc.right > box.left) bottom = Math.min(bottom, rc.top);
    }
    return {
      w: Math.max(MM_MIN_W, Math.min(MM_MAX_W, host.innerWidth - 48)),
      h: Math.max(MM_MIN_H, bottom - top - MM_CHROME_H),
    };
  }

  function mmLayout() {
    var rows = rowCount(),
      max = mmCanvasMax(),
      fixed = !!(mm.size && mm.size.w > 0 && mm.size.h > 0),
      w = fixed ? clamp(Math.round(mm.size.w), MM_MIN_W, max.w) : clamp(MM_DEFAULT_W, MM_MIN_W, max.w),
      availH = fixed ? clamp(Math.round(mm.size.h), MM_MIN_H, max.h) : Math.min(MM_AUTO_H, max.h),
      // 格子保持正方形：宽度决定格子大小，高度决定一屏能放多少行
      cell = clamp(Math.floor((w - MM_GUTTER - MM_GAP - MM_RAIL_W) / COLS), MM_MIN_CELL, MM_MAX_CELL),
      detailW = COLS * cell,
      detailX = MM_GUTTER,
      railX = w - MM_RAIL_W,
      count = rows, start = 0, h = availH, oy = 0, contentH = 0;
    function alignDetail() {
      detailX = MM_GUTTER + Math.max(0, Math.floor((railX - MM_GAP - MM_GUTTER - detailW) / 2));
    }
    alignDetail();
    if (!rows) {
      return {
        w: w, h: h, rows: 0, cell: cell, count: 0, start: 0, oy: 0, contentH: 0,
        detailX: detailX, detailW: detailW, railX: railX, railW: MM_RAIL_W, fixed: fixed,
      };
    }
    var v = visibleRows();
    if (!fixed && rows * cell > availH && rows <= Math.floor(availH / 5)) {
      // 自动尺寸下的中等关卡：缩小方格，仍然整关一次显示
      cell = Math.max(5, Math.floor(availH / rows));
      detailW = COLS * cell;
      alignDetail();
    }
    if (rows * cell <= availH) {
      count = rows;
      contentH = count * cell;
      h = fixed ? availH : Math.max(contentH, 24); // 极短关卡至少留 24px 画布
    } else {
      count = Math.max(1, Math.floor(availH / cell));
      contentH = count * cell;
      h = fixed ? availH : contentH;
      var center = v ? (v.r0 + v.r1) / 2 : (rows - 1) / 2;
      start = clamp(Math.round(center - (count - 1) / 2), 0, rows - count);
      // 拖拽视口时先冻结底图：视口在窗口内移动，贴到窗口边缘后窗口才跟着走
      if (mm.freezeStart != null && v && v.r1 - v.r0 + 1 <= count) {
        var flo = Math.max(0, v.r1 - count + 1),
          fhi = Math.min(rows - count, v.r0);
        if (flo <= fhi) start = clamp(mm.freezeStart, flo, fhi);
      }
    }
    // 行数填不满画布时上下居中（极短关卡 / 手动拉高）
    oy = Math.max(0, Math.floor((h - contentH) / 2));
    return {
      w: w, h: h, rows: rows, cell: cell, count: count, start: start, oy: oy, contentH: contentH,
      detailX: detailX, detailW: detailW, railX: railX, railW: MM_RAIL_W, fixed: fixed,
    };
  }

  function buildMinimap() {
    mm.wrap = document.createElement("div");
    mm.wrap.className = "sl-minimap";
    var head = document.createElement("div");
    head.className = "sl-minimap-head";
    var title = document.createElement("span");
    title.className = "sl-minimap-title";
    title.textContent = "小地图";
    mm.info = document.createElement("span");
    mm.info.className = "sl-minimap-info";
    head.appendChild(title);
    head.appendChild(mm.info);
    mm.wrap.appendChild(head);

    var stack = document.createElement("div");
    stack.className = "sl-minimap-stack";
    mm.base = document.createElement("canvas");
    mm.base.className = "sl-minimap-base";
    mm.base.setAttribute("aria-hidden", "true");
    mm.view = document.createElement("canvas");
    mm.view.className = "sl-minimap-view";
    mm.view.tabIndex = 0;
    mm.view.setAttribute("role", "img");
    mm.view.setAttribute("aria-label", "关卡小地图：局部方形预览与全局轨道，点击或拖动跳转，方向键滚动");
    stack.appendChild(mm.base);
    stack.appendChild(mm.view);
    mm.wrap.appendChild(stack);

    // 跳到指定行：输入画布上显示的行号（顶部为总行数，底部为 1）
    var jump = document.createElement("div");
    jump.className = "sl-minimap-jump";
    mm.input = document.createElement("input");
    mm.input.type = "number";
    mm.input.min = "1";
    mm.input.placeholder = "行号";
    mm.input.setAttribute("aria-label", "跳到指定行");
    mm.input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        mmJumpInput();
      } else if (e.key === "Escape") {
        mm.input.blur();
      }
      e.stopPropagation(); // 输入框里的按键不触发编辑器快捷键
    });
    var go = document.createElement("button");
    go.type = "button";
    go.className = "sl-minimap-go";
    go.textContent = "跳转";
    go.addEventListener("click", mmJumpInput);
    jump.appendChild(mm.input);
    jump.appendChild(go);
    mm.wrap.appendChild(jump);

    // 右下角缩放把手：宽度改变格子大小，高度改变可见行数；双击恢复默认
    mm.resize = document.createElement("div");
    mm.resize.className = "sl-minimap-resize";
    mm.resize.tabIndex = 0;
    mm.resize.setAttribute("role", "separator");
    mm.resize.setAttribute("aria-label", "调整小地图大小：方向键微调，双击恢复默认");
    mm.resize.title = "拖动调整大小；双击恢复默认";
    function saveSize() {
      try { localStorage.setItem(MINIMAP_SIZE_KEY, JSON.stringify(mm.size)); } catch (err) {}
    }
    function endResize(e) {
      if (!mm.resizing) return;
      mm.resizing = false;
      mm.resizeStart = null;
      try { mm.resize.releasePointerCapture(e.pointerId); } catch (err) {}
      mmDirtyAll();
    }
    mm.resize.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!mm.layout) return;
      e.preventDefault();
      e.stopPropagation();
      mm.resizing = true;
      mm.resizeStart = {
        x: e.clientX, y: e.clientY, w: mm.layout.w, h: mm.layout.h,
        leftDock: document.body.getAttribute("data-palette") === "left",
      };
      try { mm.resize.setPointerCapture(e.pointerId); } catch (err) {}
      mm.resize.focus({ preventScroll: true });
    });
    mm.resize.addEventListener("pointermove", function (e) {
      if (!mm.resizing || !mm.resizeStart) return;
      var max = mmCanvasMax(),
        dx = e.clientX - mm.resizeStart.x,
        // 左侧调色板时小地图贴右停靠（左边缘伸缩），把手的横向方向反过来
        w = clamp(Math.round(mm.resizeStart.w + (mm.resizeStart.leftDock ? -dx : dx)), MM_MIN_W, max.w),
        h = clamp(Math.round(mm.resizeStart.h + e.clientY - mm.resizeStart.y), MM_MIN_H, max.h);
      if (mm.size && mm.size.w === w && mm.size.h === h) return;
      mm.size = { w: w, h: h };
      saveSize();
      mmDirtyAll();
    });
    mm.resize.addEventListener("pointerup", endResize);
    mm.resize.addEventListener("pointercancel", endResize);
    mm.resize.addEventListener("dblclick", function (e) {
      e.preventDefault();
      mm.size = null;
      try { localStorage.removeItem(MINIMAP_SIZE_KEY); } catch (err) {}
      mmDirtyAll();
    });
    mm.resize.addEventListener("keydown", function (e) {
      var L = mm.layout, step = e.shiftKey ? 24 : 8, dw = 0, dh = 0;
      if (!L) return;
      if (e.key === "ArrowLeft") dw = -step;
      else if (e.key === "ArrowRight") dw = step;
      else if (e.key === "ArrowUp") dh = -step;
      else if (e.key === "ArrowDown") dh = step;
      else if (e.key === "Home") {
        e.preventDefault();
        e.stopPropagation();
        mm.size = null;
        try { localStorage.removeItem(MINIMAP_SIZE_KEY); } catch (err) {}
        mmDirtyAll();
        return;
      } else return;
      e.preventDefault();
      e.stopPropagation();
      var max = mmCanvasMax();
      mm.size = {
        w: clamp(L.w + dw, MM_MIN_W, max.w),
        h: clamp(L.h + dh, MM_MIN_H, max.h),
      };
      saveSize();
      mmDirtyAll();
    });
    mm.wrap.appendChild(mm.resize);
    level.appendChild(mm.wrap);

    // 图集：用于局部预览的方形缩略图，以及从地块取平均色供全局轨道使用
    var css = getComputedStyle(document.documentElement).getPropertyValue("--tileset01"),
      src = /url\(["']?([^"')]+)["']?\)/.exec(css);
    // tileset.css 里的路径相对于 Programs/，本页在 Programs/Level_Editor/ 下
    var url = src ? "../" + src[1].trim() : "../Level_Tile_LookUP/tileset/TileSet.avif";
    mm.img = new Image();
    mm.img.onload = function () {
      mmColorCache = {};
      mmColorBlocked = false;
      mmDirtyAll();
    };
    mm.img.src = url;

    mm.view.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!mm.layout || !rowCount()) return;
      e.preventDefault();
      mm.view.focus({ preventScroll: true });
      try { mm.view.setPointerCapture(e.pointerId); } catch (err) {}
      var idx = mmIndexFromEvent(e, true),
        v = visibleRows(),
        inside = mmPointInViewport(e);
      mm.dragging = true;
      mm.freezeStart = inside && mm.layout && mm.layout.rows > mm.layout.count ? mm.layout.start : null;
      mm.dragOffset = inside && v ? idx - (v.r0 + v.r1) / 2 : 0;
      mm.hover = clamp(Math.round(idx), 0, rowCount() - 1);
      if (!inside) {
        mmJumpIndex(idx);
        mmSchedule();
      } else {
        mmDrawView();
      }
    });
    mm.view.addEventListener("pointermove", function (e) {
      if (!mm.layout || !rowCount()) return;
      var idx = mmIndexFromEvent(e, true);
      if (mm.dragging) {
        mm.hover = clamp(Math.round(idx), 0, rowCount() - 1);
        mmJumpIndex(idx - mm.dragOffset);
        mmSchedule();
      } else {
        mm.hover = clamp(Math.floor(idx + 0.5), 0, rowCount() - 1);
        mmDrawView();
      }
    });
    function endDrag(e) {
      if (!mm.dragging) return;
      mm.dragging = false;
      mm.freezeStart = null;
      try { mm.view.releasePointerCapture(e.pointerId); } catch (err) {}
      mmSchedule();
    }
    mm.view.addEventListener("pointerup", endDrag);
    mm.view.addEventListener("pointercancel", endDrag);
    mm.view.addEventListener("pointerleave", function () {
      if (mm.dragging) return;
      mm.hover = null;
      mmDrawView();
    });
    // 不拦截 wheel：小地图是 fixed 覆盖层，滚轮交给浏览器原生滚动，
    // 这样惯性、回弹、高刷新率与画布/页面其他区域完全一致。
    mm.view.addEventListener("keydown", function (e) {
      if (!mm.layout || !rowCount()) return;
      var v = visibleRows();
      if (!v) return;
      var span = Math.max(1, v.r1 - v.r0 + 1),
        center = (v.r0 + v.r1) / 2,
        rows = rowCount();
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        mmJumpIndex(center + (e.key === "ArrowUp" ? -1 : 1) * Math.max(1, Math.round(span * 0.8)));
      } else if (e.key === "PageUp" || e.key === "PageDown") {
        e.preventDefault();
        mmJumpIndex(center + (e.key === "PageUp" ? -1 : 1) * span);
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        mmJumpIndex(e.key === "Home" ? 0 : rows - 1);
      }
    });

    window.addEventListener("scroll", function () {
      // 滚轮/跳转导致视野变化后，旧的悬停行已不再对应鼠标位置
      if (!mm.dragging) mm.hover = null;
      mmSchedule(); // 仅当截取的窗口起点变化时，mmDraw 内部才会重绘底图
    }, { passive: true });
    window.addEventListener("resize", mmDirtyAll);
    // 底部/右侧/左侧调色板切换会改变可用高度
    if (window.MutationObserver) {
      new MutationObserver(mmDirtyAll).observe(document.body, { attributes: true, attributeFilter: ["data-palette"] });
    }
    mm.wrap.classList.toggle("show", mm.on);
  }

  // 输入的是画布行号：N … 1，内部索引则是 0（顶）… N-1（底）
  function mmJumpInput() {
    var rows = rowCount(),
      n = parseInt(mm.input.value, 10);
    if (!rows || isNaN(n)) return;
    n = clamp(n, 1, rows);
    mm.input.value = String(n);
    mm.input.blur();
    mm.hover = null;
    mmJumpIndex(rows - n);
  }

  function mmToggle() {
    mm.on = !mm.on;
    try {
      localStorage.setItem(MINIMAP_KEY, mm.on ? "1" : "0");
    } catch (e) {}
    mm.wrap.classList.toggle("show", mm.on);
    mmDirtyAll();
    syncTrayUI();
  }

  function mmDirtyAll() {
    mm.dirtyAll = true;
    mmSchedule();
  }
  function mmSchedule() {
    if (mm.queued) return;
    mm.queued = true;
    requestAnimationFrame(function () {
      mm.queued = false;
      mmDraw();
    });
  }
  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name);
    return v && v.trim() ? v.trim() : fallback;
  }

  function mmTileClass(id) {
    if (!(id > 0)) return 0;
    var geo = -1;
    try {
      var od = typeof obstacledat !== "undefined" && obstacledat.obstacles ? obstacledat.obstacles[id] : null;
      if (od) geo = od.geotype;
    } catch (e) {}
    switch (geo) {
      case 0: return 1;   // 地面
      case 1: return 2;   // 跳跃
      case 3: return 3;   // 加速
      case 2: return 4;   // 收集物
      case 4: return 5;   // 障碍 / 敌人
      case 5:
      case 11: return 6;  // 箭头 / 激光触发
      default: return 7;
    }
  }

  // 从图集取该地块的平均色（只取不透明像素），供全局轨道和加载前的色块使用。
  // 取样失败（例如 file:// 下画布被跨源污染）时退回类别色。
  function mmTileColor(id) {
    var ci = mmTileClass(id),
      fallback = MM_COLORS[ci] || MM_COLORS[7];
    if (!(id > 0)) return fallback;
    if (mmColorCache[id]) return mmColorCache[id];
    var color = fallback,
      img = mm.img;
    if (!mmColorBlocked && img && img.complete && img.naturalWidth) {
      try {
        if (!mmSampleCanvas) {
          mmSampleCanvas = document.createElement("canvas");
          mmSampleCanvas.width = mmSampleCanvas.height = 4;
        }
        var sctx = mmSampleCanvas.getContext("2d", { willReadFrequently: true }),
          n = id - 1,
          sx = (n % 32) * 64,
          sy = ((n / 32) | 0) * 64;
        if (sx + 64 <= img.naturalWidth && sy + 64 <= img.naturalHeight) {
          sctx.clearRect(0, 0, 4, 4);
          sctx.drawImage(img, sx, sy, 64, 64, 0, 0, 4, 4);
          var d = sctx.getImageData(0, 0, 4, 4).data,
            r = 0, g = 0, b = 0, a = 0;
          for (var i = 0; i < d.length; i += 4) {
            var al = d[i + 3] / 255;
            r += d[i] * al; g += d[i + 1] * al; b += d[i + 2] * al; a += al;
          }
          // 至少 1/4 面积是不透明的才认为平均色可靠
          if (a > 4) color = "rgb(" + Math.round(r / a) + "," + Math.round(g / a) + "," + Math.round(b / a) + ")";
        }
      } catch (e) {
        mmColorBlocked = true;
      }
    }
    mmColorCache[id] = color;
    return color;
  }

  function mmRoundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function mmNiceStep(rows, h) {
    var target = rows * 26 / Math.max(1, h),
      steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
    for (var i = 0; i < steps.length; i++) if (steps[i] >= target) return steps[i];
    return 10000;
  }

  // 局部预览的行号标签：顶部/底部优先，中间按 nice step 取整行号
  function mmDetailLabels(start, count, rows, cell) {
    var list = [],
      top = rows - start,
      bottom = rows - (start + count - 1),
      step = mmNiceStep(count, count * cell);
    function add(r, y) {
      if (r < 1) return;
      for (var i = 0; i < list.length; i++) if (Math.abs(list[i].y - y) < 16) return;
      list.push({ r: r, y: y });
    }
    add(top, cell * 0.5);
    for (var rr = Math.floor((top - 1) / step) * step; rr > bottom; rr -= step) {
      var idx = rows - rr - start;
      if (idx < 0 || idx >= count) continue;
      add(rr, (idx + 0.5) * cell);
    }
    add(bottom, (count - 0.5) * cell);
    return list;
  }

  function mmDraw() {
    if (!mm.on || !mm.wrap) return;
    if (!mm.dragging) mm.freezeStart = null;
    var rows = rowCount(),
      dpr = host.devicePixelRatio || 1;
    if (!rows) {
      mm.wrap.classList.remove("has-level");
      mm.layout = null;
      mmUpdateLabel();
      return;
    }
    mm.wrap.classList.add("has-level");
    mm.wrap.classList.toggle("left-dock", document.body.getAttribute("data-palette") === "left");
    mm.input.max = String(rows);
    mm.input.title = "输入画布行号（1–" + rows + "）";
    mmSyncTop();
    var L = (mm.layout = mmLayout()),
      base = mm.base,
      view = mm.view,
      pw = Math.round(L.w * dpr),
      ph = Math.round(L.h * dpr);
    mm.wrap.style.width = L.w + "px"; // content-box：加内边距/边框后总宽 = 画布宽 + 18
    if (base.width !== pw || base.height !== ph) {
      base.width = view.width = pw;
      base.height = view.height = ph;
      base.style.width = view.style.width = L.w + "px";
      base.style.height = view.style.height = L.h + "px";
      mm.dirtyAll = true;
    }
    var key = [L.w, L.h, L.start, L.count, L.cell, L.rows, L.detailW, L.detailX, L.oy].join(",");
    if (mm.dirtyAll || mm.baseKey !== key) {
      mmDrawBase(L);
      mm.baseKey = key;
    }
    mm.dirtyAll = false;
    mmDrawView();
  }

  function mmDrawBase(L) {
    var ctx = mm.base.getContext("2d"),
      dpr = host.devicePixelRatio || 1,
      rows = L.rows,
      surface = cssVar("--flat-surface-alt", "#313843"),
      empty = cssVar("--flat-surface", "#262c35"),
      line = cssVar("--flat-line-2", "#4b5462"),
      ink3 = cssVar("--flat-ink-3", "#97a1b0");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, L.w, L.h);
    ctx.fillStyle = surface;
    mmRoundRectPath(ctx, 0, 0, L.w, L.h, 6);
    ctx.fill();

    // 局部预览的底色与正方形网格
    ctx.fillStyle = empty;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(L.detailX, L.oy, L.detailW, L.contentH);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.strokeStyle = line;
    ctx.globalAlpha = 0.30;
    for (var gc = 0; gc <= COLS; gc++) {
      var gx = Math.round(L.detailX + gc * L.cell) + 0.5;
      ctx.beginPath();
      ctx.moveTo(gx, L.oy);
      ctx.lineTo(gx, L.oy + L.contentH);
      ctx.stroke();
    }
    for (var gr = 0; gr <= L.count; gr++) {
      var gy = Math.round(L.oy + gr * L.cell) + 0.5;
      ctx.beginPath();
      ctx.moveTo(L.detailX, gy);
      ctx.lineTo(L.detailX + L.detailW, gy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 局部预览：每个非空地块画成正方形色块 + 图集缩略图
    var kids = canvas.children,
      imgReady = !!(mm.img && mm.img.complete && mm.img.naturalWidth),
      box = Math.max(2, L.cell - 1);
    if (imgReady) {
      ctx.imageSmoothingEnabled = true;
      if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";
    }
    for (var ri = 0; ri < L.count; ri++) {
      var rowi = L.start + ri;
      for (var col = 0; col < COLS; col++) {
        var kid = kids[rowi * COLS + col];
        if (!kid) continue;
        var id = parseInt(idOf(kid), 10);
        if (!(id > 0)) continue;
        var x = L.detailX + col * L.cell + 0.5,
          y = L.oy + ri * L.cell + 0.5;
        ctx.fillStyle = mmTileColor(id);
        ctx.fillRect(x, y, box, box);
        if (imgReady) {
          var n = id - 1;
          ctx.drawImage(mm.img, (n % 32) * 64, ((n / 32) | 0) * 64, 64, 64, x, y, box, box);
        }
      }
    }

    // 左侧行号（与画布一致：顶部 N，底部 1）
    ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink3;
    var labels = mmDetailLabels(L.start, L.count, rows, L.cell);
    for (var m = 0; m < labels.length; m++) {
      var ly = L.oy + labels[m].y;
      ctx.fillText(String(labels[m].r), L.detailX - 5, clamp(ly, 7, L.h - 7));
    }

    // 全局轨道：整关按像素行压缩，同一像素里关键物件优先；颜色取自地块平均色
    ctx.fillStyle = empty;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(L.railX, 0, L.railW, L.h);
    ctx.globalAlpha = 1;
    var binsPrio = new Uint8Array(L.h * COLS),
      binsColor = new Array(L.h * COLS),
      railLane = L.railW / COLS;
    for (var ki = 0; ki < kids.length; ki++) {
      var kid2 = kids[ki];
      if (!kid2) continue;
      var id2 = parseInt(idOf(kid2), 10);
      if (!(id2 > 0)) continue;
      var r2 = (ki / COLS) | 0,
        c2 = ki % COLS,
        py = Math.min(L.h - 1, Math.floor((r2 / rows) * L.h)),
        p2 = py * COLS + c2,
        prio = MM_PRIO[mmTileClass(id2)];
      if (prio >= binsPrio[p2]) {
        binsPrio[p2] = prio;
        binsColor[p2] = mmTileColor(id2);
      }
    }
    for (var py2 = 0; py2 < L.h; py2++) {
      for (var pc = 0; pc < COLS; pc++) {
        var col2 = binsColor[py2 * COLS + pc];
        if (!col2) continue;
        ctx.fillStyle = col2;
        ctx.fillRect(L.railX + pc * railLane + 0.2, py2, Math.max(1, railLane - 0.4), 1);
      }
    }
    // 轨道边框
    ctx.strokeStyle = line;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.strokeRect(L.railX + 0.5, 0.5, L.railW - 1, L.h - 1);
    ctx.globalAlpha = 1;

    // 外框
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    mmRoundRectPath(ctx, 0.5, 0.5, L.w - 1, L.h - 1, 6);
    ctx.stroke();
  }

  // 当前视口里能看到的那几行（避开顶栏、调色板和底部工具栏）
  function visibleRows() {
    var first = tileAt(0);
    if (!first || !first.offsetWidth) return null;
    var cr = canvas.getBoundingClientRect(),
      th = first.getBoundingClientRect().height;
    if (!th) return null;
    var top = 0,
      bottom = host.innerHeight,
      box = mmPanelBox(),
      header = document.querySelector(".header");
    if (header) top = header.getBoundingClientRect().bottom;
    var blockers = [document.getElementById("selmenu"), document.querySelector(".checkcontainer")];
    for (var k = 0; k < blockers.length; k++) {
      var el = blockers[k];
      if (!el) continue;
      var rc = el.getBoundingClientRect();
      // 只把横向挡住小地图面板的底部栏/调色板算作可见区域的下边界
      if (rc.height > 0 && rc.width > 0 && rc.top >= cr.top - 1 && rc.top < bottom &&
          rc.left < box.right && rc.right > box.left) bottom = rc.top;
    }
    var rows = rowCount();
    return {
      r0: clamp(Math.floor((top - cr.top) / th), 0, rows - 1),
      r1: clamp(Math.ceil((bottom - cr.top) / th) - 1, 0, rows - 1),
      mid: (top + bottom) / 2,
      th: th,
    };
  }

  function mmUpdateLabel() {
    var rows = rowCount();
    if (!mm.info) return;
    if (!rows) {
      mm.info.textContent = "";
      return;
    }
    if (mm.hover != null && mm.layout) {
      mm.info.textContent = "第 " + (rows - clamp(mm.hover, 0, rows - 1)) + " 行";
      return;
    }
    var v = mm.on ? visibleRows() : null;
    if (v && v.r1 >= v.r0) mm.info.textContent = (rows - v.r1) + "–" + (rows - v.r0);
    else mm.info.textContent = "共 " + rows + " 行";
  }

  // 当前视口在局部预览里的矩形（高度太小时给一个可抓的最小高度）
  function mmViewportRect(v, L) {
    var y0 = L.oy + (v.r0 - L.start) * L.cell,
      y1 = L.oy + (v.r1 + 1 - L.start) * L.cell,
      h = Math.min(L.contentH, Math.max(10, y1 - y0)),
      y = clamp((y0 + y1) / 2 - h / 2, L.oy, L.oy + L.contentH - h);
    return { x: L.detailX, y: y, w: L.detailW, h: h };
  }

  // 当前视口在全局轨道里的位置
  function mmRailRect(v, L) {
    var y0 = (v.r0 / L.rows) * L.h,
      y1 = ((v.r1 + 1) / L.rows) * L.h,
      h = Math.min(L.h, Math.max(4, y1 - y0)),
      y = clamp((y0 + y1) / 2 - h / 2, 0, L.h - h);
    return { x: L.railX, y: y, w: L.railW, h: h };
  }

  function mmPointerPos(e) {
    var rc = mm.view.getBoundingClientRect();
    return {
      x: clamp(e.clientX - rc.left, 0, mm.layout ? mm.layout.w : MM_DEFAULT_W),
      y: clamp(e.clientY - rc.top, 0, mm.layout ? mm.layout.h : 0),
    };
  }

  // cont=true 时返回连续行位置（拖动时保持视角连贯），否则返回整行索引
  function mmIndexFromEvent(e, cont) {
    var L = mm.layout,
      pos = mmPointerPos(e),
      idx;
    if (pos.x >= L.railX - 3) idx = (pos.y / L.h) * L.rows;
    else idx = L.start + (pos.y - L.oy) / L.cell;
    if (cont) idx -= 0.5;
    else idx = Math.floor(idx);
    return clamp(idx, 0, Math.max(0, L.rows - 1));
  }

  function mmPointInViewport(e) {
    var v = visibleRows(),
      L = mm.layout;
    if (!v || !L) return false;
    var p = mmPointerPos(e);
    if (p.x >= L.railX - 3) return false;
    var r = mmViewportRect(v, L);
    return p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 5 && p.y <= r.y + r.h + 5;
  }

  function mmDrawView() {
    var L = mm.layout;
    mmUpdateLabel();
    if (!L) return;
    var ctx = mm.view.getContext("2d"),
      dpr = host.devicePixelRatio || 1,
      rows = L.rows,
      accent = cssVar("--flat-accent", "#7aa2ff");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, L.w, L.h);
    if (!rows) return;

    // 悬停行指示：局部预览内画横线，全局轨道上画短横
    if (mm.hover != null && !mm.dragging) {
      var hoverRow = clamp(mm.hover, 0, rows - 1),
        hi = hoverRow - L.start;
      if (hi >= 0 && hi < L.count) {
        var hy = clamp(L.oy + (hi + 0.5) * L.cell, 0.5, L.h - 0.5);
        ctx.strokeStyle = cssVar("--flat-ink-2", "#a7b0be");
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(L.detailX, hy);
        ctx.lineTo(L.detailX + L.detailW, hy);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      var ry = clamp(((hoverRow + 0.5) / rows) * L.h, 0.5, L.h - 0.5);
      ctx.fillStyle = cssVar("--flat-ink-2", "#a7b0be");
      ctx.globalAlpha = 0.9;
      ctx.fillRect(L.railX, ry - 0.5, L.railW, 1);
      ctx.globalAlpha = 1;
    }

    var v = visibleRows();
    if (!v || v.r1 < v.r0) return;

    // 全局轨道上的视口位置
    var rr = mmRailRect(v, L);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.3;
    ctx.fillRect(rr.x + 0.5, rr.y + 0.75, Math.max(1, rr.w - 1), Math.max(1, rr.h - 1.5));
    ctx.globalAlpha = 1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.strokeRect(rr.x + 0.75, rr.y + 0.75, Math.max(1, rr.w - 1.5), Math.max(1, rr.h - 1.5));

    // 局部预览里的视口框：填充 + 边框
    var r = mmViewportRect(v, L);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.18;
    mmRoundRectPath(ctx, r.x + 0.75, r.y + 0.75, r.w - 1.5, Math.max(1, r.h - 1.5), 3);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    mmRoundRectPath(ctx, r.x + 0.75, r.y + 0.75, r.w - 1.5, Math.max(1, r.h - 1.5), 3);
    ctx.stroke();
    // 高度够时在中间画一条短横，提示视口可拖动
    if (r.h >= 16) {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(r.x + r.w / 2 - 8, r.y + r.h / 2 - 0.75, 16, 1.5);
      ctx.globalAlpha = 1;
    }
  }

  function mmJumpIndex(idx) {
    if (!host.allowscroll || !tileAt(0)) return;
    var rows = rowCount();
    idx = clamp(idx, 0, Math.max(0, rows - 1));
    var cr = canvas.getBoundingClientRect(),
      v = visibleRows();
    var th = v ? v.th : tileAt(0).getBoundingClientRect().height || 64;
    var absCenter = cr.top + host.pageYOffset + idx * th + th / 2;
    host.scrollpos(absCenter - (v ? v.mid : host.innerHeight / 2));
    mmSchedule();
  }

  /* ---------- 画布监听：收集历史记录、刷新选区框与小地图 ---------- */

  var commitQueued = false;
  function commitSoon() {
    if (commitQueued) return;
    commitQueued = true;
    requestAnimationFrame(function () {
      commitQueued = false;
      if (!strokeActive) commitPending();
    });
  }

  function afterStructureChange() {
    idxMap = null;
    undoStack.length = 0;
    redoStack.length = 0;
    pending = null;
    ignore.clear();
    shape = null;
    sel = null;
    selDrag = null;
    lastAnchor = { r: 0, c: 0 };
    mm.hover = null;
    if (mm.input) mm.input.value = "";
    updateHistoryUI();
    syncTrayUI();
    selSync();
    mmDirtyAll();
  }

  var observer = new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++)
      if (records[i].type === "childList") {
        afterStructureChange();
        return;
      }
    var dirty = [];
    for (var j = 0; j < records.length; j++) {
      var r = records[j],
        el = r.target;
      if (el === canvas) {
        selSyncSoon(); // 显隐 / 缩放
        mmDirtyAll();
        continue;
      }
      if (!el.tagName || el.tagName !== "C-TILE" || r.attributeName !== "class") continue;
      var before = firstToken(r.oldValue),
        after = idOf(el);
      if (before === after) continue; // 只是动画类
      var idx = tileIndex(el);
      if (idx === undefined) continue;
      var expected = ignore.get(idx);
      if (expected !== undefined) {
        ignore.delete(idx);
        if (expected === after) {
          dirty.push(idx);
          continue;
        }
      }
      if (!pending) pending = {};
      if (pending[idx]) pending[idx][1] = after;
      else pending[idx] = [before, after];
      dirty.push(idx);
    }
    if (dirty.length) {
      // 小地图关着时 mmDraw 不出图，重新打开时 mmToggle 会整体重画
      mmDirtyAll();
    }
    // 不在观察器里直接提交：延后一帧，给同一轮事件里的「开始笔画」留出机会
    if (pending && !strokeActive) commitSoon();
  });
  // attributeOldValue 必须开：否则拿不到改动前的地编，动画类的增删会被误记成一次修改
  observer.observe(canvas, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["class", "style"] });

  /* ---------- 主题切换后重画小地图 ---------- */
  new MutationObserver(function () {
    mmDirtyAll();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  buildUI();
  observer.takeRecords(); // 丢弃构建界面期间产生的记录
  mmDirtyAll();

  /* ---------- 对外接口 ---------- */
  window.EditorTools = {
    undo: undo,
    redo: redo,
    handleDraw: handleDraw,
    onBrushChange: onBrushChange,
    isToolActive: isToolActive,
    toggleMinimap: mmToggle,
    // 只读调试信息：各条历史记录包含的格子数
    historySizes: function () {
      return { undo: undoStack.map(entryKeys), redo: redoStack.map(entryKeys), pending: entryKeys(pending), stroke: strokeActive };
    },
  };
  function entryKeys(e) {
    return e ? Object.keys(e).join(" ") : "";
  }
})();
