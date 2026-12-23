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
    MINIMAP_KEY = "editorMinimap";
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

    mmBtn = mkButton("sl-btn", icon("map"), "小地图：显示整个关卡的缩略图，点击可跳到对应行");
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
  // 关卡很长，缩略图按列排布：一列就是一段连续的行，方向与画布一致（自下而上，起点在底部），
  // 一列放满后接到右边一列。每列上下两端标出行号，方便直接找「第几行在哪一列」。
  // 高度尽量用满可用空间，格子取能放进面板宽度的最大尺寸。

  var mm = { on: false, wrap: null, base: null, view: null, layout: null, img: null, dirtyAll: true, dirty: new Set(), queued: false, dragging: false },
    mmBtn = null,
    MM_GAP = 6,      // 列间距
    MM_LABEL = 13,   // 列顶 / 列底行号标签的高度
    MM_MAX_W = 236,  // 面板内容区最大宽度
    MM_MIN_H = 160;  // 内容区最小高度
  try {
    mm.on = localStorage.getItem(MINIMAP_KEY) === "1";
  } catch (e) {}

  // 小地图可用的高度：从顶栏下方到底部调色板（或窗口底部）之间
  function mmAvailableH() {
    var bottom = host.innerHeight,
      blockers = [document.getElementById("selmenu"), document.querySelector(".checkcontainer")];
    for (var k = 0; k < blockers.length; k++) {
      var el = blockers[k];
      if (!el) continue;
      var rc = el.getBoundingClientRect();
      // 只考虑横跨整个底部的那种遮挡（调色板在底部时）；左右侧的调色板不算
      if (rc.height > 0 && rc.width > host.innerWidth * 0.6 && rc.left <= 1 && rc.top > 120 && rc.top < bottom) bottom = rc.top;
    }
    // 面板顶部的固定位置：默认在顶栏下方；调色板在左侧时面板让到工具条下面
    var top = document.body.getAttribute("data-palette") === "left" ? 116 : 58;
    // 再扣掉面板自身的标题行、跳转行和内边距，避免压到底部工具栏
    return Math.max(MM_MIN_H, bottom - top - 132);
  }

  function mmLayout() {
    var rows = rowCount(),
      h = mmAvailableH(),
      best = null;
    for (var t = 10; t >= 1; t--) {
      var per = Math.max(1, Math.floor(h / t)),
        cols = Math.max(1, Math.ceil(rows / per)),
        w = cols * COLS * t + (cols - 1) * MM_GAP;
      if (w <= MM_MAX_W) {
        best = { t: t, per: per, cols: cols, w: w };
        break;
      }
    }
    if (!best) {
      var per2 = Math.max(1, Math.floor(h / 1)),
        cols2 = Math.max(1, Math.ceil(rows / per2));
      best = { t: 1, per: per2, cols: cols2, w: cols2 * (COLS + MM_GAP) };
    }
    best.h = Math.min(best.per, rows) * best.t;
    return best;
  }

  function buildMinimap() {
    mm.wrap = document.createElement("div");
    mm.wrap.className = "sl-minimap";
    var title = document.createElement("div");
    title.className = "sl-minimap-title";
    mm.label = document.createElement("span");
    title.appendChild(mm.label);
    mm.wrap.appendChild(title);
    var stack = document.createElement("div");
    stack.className = "sl-minimap-stack";
    mm.base = document.createElement("canvas");
    mm.view = document.createElement("canvas");
    stack.appendChild(mm.base);
    stack.appendChild(mm.view);
    mm.wrap.appendChild(stack);

    // 跳到指定行：比在缩略图上找位置更直接
    var jump = document.createElement("div");
    jump.className = "sl-minimap-jump";
    mm.input = document.createElement("input");
    mm.input.type = "number";
    mm.input.min = "0";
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
    level.appendChild(mm.wrap);

    // 直接取 Tile 图集当缩略图；加载前先只用色块
    var css = getComputedStyle(document.documentElement).getPropertyValue("--tileset01"),
      src = /url\(["']?([^"')]+)["']?\)/.exec(css);
    // tileset.css 里的路径相对于 Programs/，本页在 Programs/Level_Editor/ 下
    var url = src ? "../" + src[1].trim() : "../Level_Tile_LookUP/tileset/TileSet.avif";
    mm.img = new Image();
    mm.img.onload = function () {
      mm.dirtyAll = true;
      mmSchedule();
    };
    mm.img.src = url;

    mm.view.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;
      mm.dragging = true;
      e.preventDefault();
      mmJump(mmRowFromEvent(e));
    });
    document.addEventListener("mousemove", function (e) {
      if (mm.dragging) mmJump(mmRowFromEvent(e));
    });
    document.addEventListener("mouseup", function () {
      mm.dragging = false;
    });
    mm.view.addEventListener("mousemove", function (e) {
      if (!mm.layout) return;
      mm.label.textContent = "点击跳到第 " + mmRowFromEvent(e) + " 行";
    });
    mm.view.addEventListener("mouseleave", function () {
      mmUpdateLabel();
    });

    window.addEventListener("scroll", mmScheduleView, { passive: true });
    window.addEventListener("resize", mmDirtyAll);
    mm.wrap.classList.toggle("show", mm.on);
  }

  function mmJumpInput() {
    var row = parseInt(mm.input.value, 10);
    if (isNaN(row)) return;
    mm.input.blur();
    mmJump(clamp(row, 0, rowCount() - 1));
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

  // 第 index 行在缩略图里的位置
  function mmCellRect(i, L) {
    var c = Math.floor(i / L.per),
      k = i - c * L.per;
    return { c: c, x: c * (COLS * L.t + MM_GAP) + (i % COLS) * L.t, y: MM_LABEL + (L.per - 1 - k) * L.t, s: L.t };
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

  function mmDraw() {
    if (!mm.on || !mm.wrap) return;
    var rows = rowCount(),
      dpr = host.devicePixelRatio || 1;
    if (!rows) {
      mm.wrap.classList.remove("has-level");
      return;
    }
    mm.wrap.classList.add("has-level");
    mm.input.max = String(rows - 1);
    var L = (mm.layout = mmLayout()),
      fullH = L.h + MM_LABEL * 2,
      base = mm.base,
      ctx = base.getContext("2d"),
      pw = Math.round(L.w * dpr),
      ph = Math.round(fullH * dpr);
    if (base.width !== pw || base.height !== ph) {
      base.width = mm.view.width = pw;
      base.height = mm.view.height = ph;
      base.style.width = mm.view.style.width = L.w + "px";
      base.style.height = mm.view.style.height = fullH + "px";
      mm.dirtyAll = true;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

    var kids = canvas.children;
    if (mm.dirtyAll) {
      ctx.clearRect(0, 0, L.w, fullH);
      ctx.fillStyle = cssVar("--flat-surface-alt", "#313843");
      ctx.strokeStyle = cssVar("--flat-line-2", "#4b5462");
      ctx.lineWidth = 1;
      ctx.fillStyle = cssVar("--flat-ink-3", "#97a1b0");
      for (var c = 0; c < L.cols; c++) {
        var x = c * (COLS * L.t + MM_GAP),
          used = Math.min(L.per, rows - c * L.per) * L.t,
          y = MM_LABEL + (L.h - used),
          cw = COLS * L.t;
        ctx.fillStyle = cssVar("--flat-surface-alt", "#313843");
        ctx.fillRect(x, y, cw, used);
        ctx.strokeStyle = cssVar("--flat-line-2", "#4b5462");
        ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, used - 1);
        // 列底 = 这一段的第一行，列顶 = 最后一行
        ctx.fillStyle = cssVar("--flat-ink-2", "#a7b0be");
        ctx.fillText(String(c * L.per), x + cw / 2, MM_LABEL + L.h + MM_LABEL / 2);
        ctx.fillText(String(Math.min((c + 1) * L.per, rows) - 1), x + cw / 2, MM_LABEL / 2);
      }
    }
    var list = mm.dirtyAll ? null : Array.from(mm.dirty);
    if (!list) {
      list = [];
      for (var i = 0; i < kids.length; i++) list.push(i);
    }
    // 已放置的地块先用实心色块打底（很多地编背景是透明的，光靠缩略图几乎看不见），再叠缩略图
    var plate = cssVar("--flat-ink-2", "#a7b0be"),
      bg = cssVar("--flat-surface-alt", "#313843");
    for (var k = 0; k < list.length; k++) {
      var idx = list[k];
      if (idx >= kids.length) continue;
      var r = mmCellRect(idx, L),
        id = parseInt(idOf(kids[idx]), 10);
      ctx.fillStyle = bg;
      ctx.fillRect(r.x, r.y, r.s, r.s);
      if (!(id > 0)) continue;
      ctx.fillStyle = plate;
      ctx.fillRect(r.x, r.y, r.s, r.s);
      if (mm.img && mm.img.complete && mm.img.naturalWidth) {
        var n = id - 1; // 图集按地编号排：32 列 × 64px
        ctx.drawImage(mm.img, (n % 32) * 64, ((n / 32) | 0) * 64, 64, 64, r.x, r.y, r.s, r.s);
      }
    }
    mm.dirty.clear();
    mm.dirtyAll = false;
    mmDrawView();
  }

  var mmViewQueued = false;
  function mmScheduleView() {
    if (mmViewQueued) return;
    mmViewQueued = true;
    requestAnimationFrame(function () {
      mmViewQueued = false;
      if (mm.on) mmDrawView();
    });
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
      header = document.querySelector(".header");
    if (header) top = header.getBoundingClientRect().bottom;
    var blockers = [document.getElementById("selmenu"), document.querySelector(".checkcontainer")];
    for (var k = 0; k < blockers.length; k++) {
      var el = blockers[k];
      if (!el) continue;
      var rc = el.getBoundingClientRect();
      if (rc.height > 0 && rc.width > 0 && rc.top >= cr.top - 1 && rc.top < bottom) bottom = rc.top;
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
    var rows = rowCount(),
      v = mm.on ? visibleRows() : null;
    mm.label.textContent = rows ? "共 " + rows + " 行" + (v ? " · 当前第 " + v.r0 + "–" + v.r1 + " 行" : "") : "";
  }

  function mmDrawView() {
    var L = mm.layout;
    mmUpdateLabel();
    if (!L) return;
    var ctx = mm.view.getContext("2d"),
      dpr = host.devicePixelRatio || 1,
      fullH = L.h + MM_LABEL * 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, L.w, fullH);
    var v = visibleRows(),
      rows = rowCount();
    if (!v || v.r1 < v.r0) return;
    var accent = cssVar("--flat-accent", "#7aa2ff");
    for (var c = 0; c < L.cols; c++) {
      var k0 = Math.max(v.r0 - c * L.per, 0),
        k1 = Math.min(v.r1 - c * L.per, Math.min(L.per, rows - c * L.per) - 1);
      if (k0 > k1) continue;
      var x = c * (COLS * L.t + MM_GAP),
        y = MM_LABEL + (L.per - 1 - k1) * L.t,
        h = (k1 - k0 + 1) * L.t;
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.fillRect(x, y, COLS * L.t, h);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, COLS * L.t - 2, Math.max(h - 2, 2));
    }
  }

  function mmRowFromEvent(e) {
    var L = mm.layout || (mm.layout = mmLayout()),
      rc = mm.view.getBoundingClientRect(),
      x = clamp(e.clientX - rc.left, 0, L.w - 0.01),
      y = clamp(e.clientY - rc.top - MM_LABEL, 0, L.h - 0.01),
      stride = COLS * L.t + MM_GAP,
      c = Math.min(Math.floor(x / stride), L.cols - 1),
      k = clamp(L.per - 1 - Math.floor(y / L.t), 0, L.per - 1);
    return clamp(c * L.per + k, 0, rowCount() - 1);
  }

  function mmJump(row) {
    if (!host.allowscroll || !tileAt(0)) return;
    var cr = canvas.getBoundingClientRect(),
      v = visibleRows();
    var th = v ? v.th : tileAt(0).getBoundingClientRect().height || 64;
    var absCenter = cr.top + host.pageYOffset + row * th + th / 2;
    host.scrollpos(absCenter - (v ? v.mid : host.innerHeight / 2));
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
        mmScheduleView();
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
      for (var k = 0; k < dirty.length; k++) mm.dirty.add(dirty[k]);
      mmSchedule();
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
