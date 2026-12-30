(function () {
  "use strict";

  var M = window.MusicViz;
  if (!M) return;

  var $ = function (id) { return document.getElementById(id); };

  var els = {
    stageCard: $("stageCard"),
    stageArea: $("stageArea"),
    canvas: $("vizCanvas"),
    hudKicker: $("hudKicker"),
    hudTitle: $("hudTitle"),
    hudScene: $("hudScene"),
    stageRec: $("stageRec"),
    playBtn: $("playBtn"),
    restartBtn: $("restartBtn"),
    curTime: $("curTime"),
    durTime: $("durTime"),
    seekRange: $("seekRange"),
    muteBtn: $("muteBtn"),
    volRange: $("volRange"),
    loopCheck: $("loopCheck"),
    shotBtn: $("shotBtn"),
    recordBtn: $("recordBtn"),
    recordLabel: $("recordLabel"),
    fullscreenBtn: $("fullscreenBtn"),

    sceneStrip: $("sceneStrip"),
    sceneCount: $("sceneCount"),
    addBgBtn: $("addBgBtn"),
    prevSceneBtn: $("prevSceneBtn"),
    nextSceneBtn: $("nextSceneBtn"),
    effectSelect: $("effectSelect"),
    durationRange: $("durationRange"),
    durationOut: $("durationOut"),
    sceneSchedule: $("sceneSchedule"),
    cueHint: $("cueHint"),

    ratioSelect: $("ratioSelect"),
    ratioOut: $("ratioOut"),
    ringColorViolet: $("ringColorViolet"),
    ringColorWarm: $("ringColorWarm"),
    ringColorWhite: $("ringColorWhite"),
    ringColorAccent: $("ringColorAccent"),
    ringColorsReset: $("ringColorsReset"),
    exportResSelect: $("exportResSelect"),
    exportFpsSelect: $("exportFpsSelect"),
    exportInfo: $("exportInfo"),

    sceneModal: $("sceneModal"),
    sceneModalTitle: $("sceneModalTitle"),
    sceneModalClose: $("sceneModalClose"),
    sceneCueInput: $("sceneCueInput"),
    sceneCueHint: $("sceneCueHint"),
    sceneCueNowBtn: $("sceneCueNowBtn"),
    sceneEffectSelect: $("sceneEffectSelect"),
    sceneDurationRange: $("sceneDurationRange"),
    sceneDurationOut: $("sceneDurationOut"),
    sceneDurationInherit: $("sceneDurationInherit"),
    sceneClearBtn: $("sceneClearBtn"),
    sceneCancelBtn: $("sceneCancelBtn"),
    sceneSaveBtn: $("sceneSaveBtn"),
    defaultCenterImg: $("defaultCenterImg"),

    centerName: $("centerName"),
    centerTag: $("centerTag"),
    centerThumb: $("centerThumb"),
    centerPickBtn: $("centerPickBtn"),
    centerResetBtn: $("centerResetBtn"),

    musicTag: $("musicTag"),
    musicDrop: $("musicDrop"),
    trackCard: $("trackCard"),
    trackName: $("trackName"),
    trackInfo: $("trackInfo"),
    changeMusicBtn: $("changeMusicBtn"),

    sensRange: $("sensRange"),
    sensOut: $("sensOut"),
    sizeRange: $("sizeRange"),
    sizeOut: $("sizeOut"),
    spinRange: $("spinRange"),
    spinOut: $("spinOut"),
    ringSpinRange: $("ringSpinRange"),
    ringSpinOut: $("ringSpinOut"),
    dimRange: $("dimRange"),
    dimOut: $("dimOut"),
    waveformToggle: $("waveformToggle"),
    particlesToggle: $("particlesToggle"),
    spectrumToggle: $("spectrumToggle"),
    resetOptionsBtn: $("resetOptionsBtn"),

    audioInput: $("audioInput"),
    centerInput: $("centerInput"),
    bgInput: $("bgInput"),
    audioEl: $("audioEl"),
    dropVeil: $("dropVeil"),
    toast: $("toast")
  };

  var DEFAULT_RING_COLORS = {
    violet: "#b281fd",
    warm: "#ffd268",
    white: "#eefffa",
    accent: "#5eeff4"
  };

  var DEFAULTS = {
    sensitivity: 1,
    centerSize: 1,
    spin: 0.2,
    ringSpin: 0.2,
    bgDim: 0.22,
    waveform: true,
    particles: true,
    spectrum: true,
    ratio: "16:9"
  };

  var state = {
    scenes: [],
    activeSceneId: null,
    effect: "random",
    duration: 1.6,
    exportQuality: "1080p",
    exportFps: 60,
    sensitivity: DEFAULTS.sensitivity,
    centerSize: DEFAULTS.centerSize,
    spin: DEFAULTS.spin,
    ringSpin: DEFAULTS.ringSpin,
    bgDim: DEFAULTS.bgDim,
    waveform: DEFAULTS.waveform,
    particles: DEFAULTS.particles,
    spectrum: DEFAULTS.spectrum,
    ratio: DEFAULTS.ratio,
    ringColors: Object.assign({}, DEFAULT_RING_COLORS),
    centerName: "Rolling Sky 图标",
    centerSource: null,
    audio: { loaded: false, name: "", duration: 0, size: 0, ext: "" },
    volume: 0.85,
    muted: false,
    loop: false,
    isPlaying: false,
    isSeeking: false,
    recording: false,
    lastAutoAt: performance.now(),
    beatsAtLastSwitch: 0,
    cueFired: [],
    lastCueTick: -1,
    replayResetPending: false
  };

  var stage = new M.VisualizerStage(els.canvas, { area: els.stageArea });
  stage.audioEl = els.audioEl;

  (function adoptDefaultCenter() {
    var img = els.defaultCenterImg;
    if (!img) return;
    var use = function (source) {
      if (!source || !source.naturalWidth) return;
      stage.centerDefault = source;
      if (!state.centerSource) {
        stage.setCenter(null);
        updateCenterUI();
      }
    };
    var apply = function () { use(img); };

    if (location.protocol === "file:" && window.ROLLING_SKY_ICON_DATA) {
      var clean = new Image();
      clean.onload = function () { if (clean.naturalWidth) use(clean); else apply(); };
      clean.onerror = function () { if (img.complete) apply(); else img.addEventListener("load", apply); };
      clean.src = window.ROLLING_SKY_ICON_DATA;
      return;
    }
    if (img.complete) apply();
    else img.addEventListener("load", apply);
  })();
  var uid = 0;
  var MAX_BACKGROUNDS = 12;
  var MAX_IMAGE_BYTES = 30 * 1024 * 1024;
  var IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i;
  var AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus)$/i;

  var toastTimer = null;
  var audioCtx = null;
  var audioSource = null;
  var analyser = null;
  var gainNode = null;
  var streamDest = null;
  var audioObjectUrl = null;
  var audioLoadToken = 0;

  var recorder = null;
  var recordChunks = [];
  var recordTimer = null;
  var recordStartedAt = 0;
  var recordStream = null;
  var recordMime = "";
  var exportCanvas = null;
  var exportCtx = null;
  var exportRaf = 0;
  var exportDrawing = false;
  var exportDims = null;
  var exportDirect = false;

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var total = Math.floor(sec);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ":" + pad2(s);
  }

  function formatBytes(n) {
    if (!n || n < 0) return "0 B";
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return Math.round(n / 1024) + " KB";
    return (n / 1048576).toFixed(1) + " MB";
  }

  function cleanName(name) {
    var base = String(name || "").replace(/\.[^.]+$/, "").replace(/\s+/g, " ").trim();
    if (!base) base = "未命名";
    return base.length > 42 ? base.slice(0, 41) + "…" : base;
  }

  function fileExt(name) {
    var m = String(name || "").match(/\.([^.]+)$/);
    return m ? m[1].toUpperCase() : "";
  }

  function isImageFile(file) {
    return !!file && ((file.type && file.type.indexOf("image/") === 0) || IMAGE_EXT.test(file.name || ""));
  }

  function isAudioFile(file) {
    return !!file && ((file.type && file.type.indexOf("audio/") === 0) || AUDIO_EXT.test(file.name || ""));
  }

  function toast(message, ms) {
    els.toast.textContent = message;
    els.toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove("is-show");
    }, ms || 2800);
  }

  function stamp() {
    var d = new Date();
    function p(n) { return pad2(n); }
    return String(d.getFullYear()) + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  function updateRangeFill(el) {
    if (!el) return;
    var min = Number(el.min || 0);
    var max = Number(el.max || 100);
    var val = Number(el.value);
    var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    el.style.setProperty("--fill", clamp(pct, 0, 100).toFixed(2) + "%");
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }

  function makeThumb(source, w, h) {
    var c = M.makeCanvas(w, h);
    var ctx = c.getContext("2d");
    M.drawCover(ctx, source, 0, 0, w, h, 1, 0, 0);
    try {
      return c.toDataURL("image/jpeg", 0.78);
    } catch (e) {
      return "";
    }
  }

  function loadImageElement(file) {
    return new Promise(function (resolve, reject) {
      function start(src, revokeUrl) {
        var img = new Image();
        img.onload = function () {
          resolve({ img: img, url: revokeUrl || "" });
        };
        img.onerror = function () {
          if (revokeUrl) URL.revokeObjectURL(revokeUrl);
          reject(new Error("image decode failed"));
        };
        img.src = src;
      }

      if (location.protocol === "file:" && typeof FileReader !== "undefined") {
        var reader = new FileReader();
        reader.onload = function () { start(String(reader.result || ""), ""); };
        reader.onerror = function () { reject(new Error("image read failed")); };
        reader.readAsDataURL(file);
      } else {
        var url = URL.createObjectURL(file);
        start(url, url);
      }
    });
  }

  function sceneIndexById(id) {
    for (var i = 0; i < state.scenes.length; i++) {
      if (state.scenes[i].id === id) return i;
    }
    return -1;
  }

  function updateSceneNav() {
    var n = state.scenes.length;
    els.sceneCount.textContent = pad2(n);
    var canStep = n > 1;
    if (els.prevSceneBtn) {
      els.prevSceneBtn.disabled = !canStep;
      els.prevSceneBtn.title = canStep ? "上一张背景（←）" : "至少上传两张背景后可左右切换";
    }
    if (els.nextSceneBtn) {
      els.nextSceneBtn.disabled = !canStep;
      els.nextSceneBtn.title = canStep ? "下一张背景（→）" : "至少上传两张背景后可左右切换";
    }
  }

  function renderSceneStrip() {
    var frag = document.createDocumentFragment();
    if (!state.scenes.length) {
      var empty = document.createElement("button");
      empty.type = "button";
      empty.className = "scene-empty";
      empty.title = "上传背景图片";
      var ico = document.createElement("span");
      ico.className = "scene-empty-icon";
      ico.setAttribute("aria-hidden", "true");
      ico.innerHTML = '<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm80-160h400q12 0 18-11t-2-21L586-459q-6-8-16-8t-16 8L450-320l-74-99q-6-8-16-8t-16 8l-80 107q-8 10-2 21t18 11Z"/></svg>';
      var emptyStrong = document.createElement("strong");
      emptyStrong.textContent = "还没有背景图片";
      empty.appendChild(ico);
      empty.appendChild(emptyStrong);
      frag.appendChild(empty);
      els.sceneStrip.replaceChildren(frag);
      updateSceneNav();
      updateAutoHint();
      return;
    }
    for (var i = 0; i < state.scenes.length; i++) {
      var scene = state.scenes[i];
      var item = document.createElement("div");
      item.className = "scene-item" + (scene.id === state.activeSceneId ? " is-active" : "");
      item.dataset.id = scene.id;
      item.setAttribute("role", "listitem");

      var pick = document.createElement("button");
      pick.type = "button";
      pick.className = "scene-pick";
      pick.title = "打开「" + scene.name + "」的场景设置";

      var thumb = document.createElement("span");
      thumb.className = "scene-thumb";
      var img = document.createElement("img");
      img.src = scene.thumb || "";
      img.alt = "";
      img.draggable = false;
      img.loading = "lazy";
      var idx = document.createElement("span");
      idx.className = "scene-index";
      idx.textContent = pad2(i + 1);
      var flag = document.createElement("span");
      flag.className = "scene-flag";
      flag.textContent = "正在显示";
      thumb.appendChild(img);
      thumb.appendChild(idx);
      thumb.appendChild(flag);

      var meta = document.createElement("span");
      meta.className = "scene-meta";
      var strong = document.createElement("strong");
      strong.textContent = scene.name;
      var small = document.createElement("small");
      small.textContent = sceneScheduleText(scene);
      meta.appendChild(strong);
      meta.appendChild(small);

      pick.appendChild(thumb);
      pick.appendChild(meta);
      item.appendChild(pick);

      var setup = document.createElement("button");
      setup.type = "button";
      setup.className = "scene-setup";
      setup.setAttribute("aria-label", "设置背景 " + scene.name + " 的切换时刻、转场效果与时长");
      setup.title = "场景设置：切换时刻 / 转场效果 / 时长";
      setup.innerHTML = '<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M433-80q-27 0-46.5-18T363-142l-9-66q-13-5-24.5-12T307-235l-62 26q-25 11-50 2t-39-32l-47-82q-14-23-8-49t27-43l53-40q-1-7-1-13.5v-27q0-6.5 1-13.5l-53-40q-21-17-27-43t8-49l47-82q14-23 39-32t50 2l62 26q11-8 23-15t24-12l9-66q4-26 23.5-44t46.5-18h94q27 0 46.5 18t23.5 44l9 66q13 5 24.5 12t22.5 15l62-26q25-11 50-2t39 32l47 82q14 23 8 49t-27 43l-53 40q1 7 1 13.5v27q0 6.5-2 13.5l53 40q21 17 27 43t-8 49l-48 82q-14 23-39 32t-50-2l-60-26q-11 8-23 15t-24 12l-9 66q-4 26-23.5 44T527-80h-94Zm49-260q58 0 99-41t41-99q0-58-41-99t-99-41q-59 0-99.5 41T342-480q0 58 40.5 99t99.5 41Z"/></svg>';
      item.appendChild(setup);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "scene-del";
      del.setAttribute("aria-label", "移除背景 " + scene.name);
      del.title = "移除这张背景";
      del.innerHTML = '<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M480-424 284-228q-11 11-28 11t-28-11q-11-11-11-28t11-28l196-196-196-196q-11-11-11-28t11-28q11-11 28-11t28 11l196 196 196-196q11-11 28-11t28 11q11 11 11 28t-11 28L536-480l196 196q11 11 11 28t-11 28q-11 11-28 11t-28-11L480-424Z"/></svg>';
      item.appendChild(del);
      frag.appendChild(item);
    }
    els.sceneStrip.replaceChildren(frag);
    updateSceneNav();
    updateAutoHint();
  }

  function updateActiveSceneUI(scrollIntoView) {
    var items = els.sceneStrip.querySelectorAll(".scene-item");
    var activeItem = null;
    for (var i = 0; i < items.length; i++) {
      var on = items[i].dataset.id === state.activeSceneId;
      items[i].classList.toggle("is-active", on);
      if (on) activeItem = items[i];
    }
    if (activeItem && scrollIntoView) {
      var sr = els.sceneStrip.getBoundingClientRect();
      var ir = activeItem.getBoundingClientRect();
      if (ir.left < sr.left || ir.right > sr.right) {
        var delta = ir.left - sr.left - (sr.width - ir.width) / 2;
        els.sceneStrip.scrollBy({ left: delta, behavior: "smooth" });
      }
    }
    updateHud();
  }

  function updateHud() {
    var idx = sceneIndexById(state.activeSceneId);
    var scene = idx >= 0 ? state.scenes[idx] : null;
    if (state.audio.loaded) {
      els.hudKicker.textContent = state.isPlaying ? "NOW PLAYING" : "READY";
      els.hudTitle.textContent = state.audio.name;
    } else {
      els.hudKicker.textContent = "PREVIEW MODE";
      els.hudTitle.textContent = scene ? scene.name : "音乐可视化";
    }
    els.hudScene.textContent = scene ? pad2(idx + 1) + " / " + pad2(state.scenes.length) + " · " + scene.name : "未添加背景";
    els.canvas.setAttribute(
      "aria-label",
      "音乐可视化画布：背景 " + (scene ? scene.name : "无") + "，中心图案 " + state.centerName + "，" +
        (state.audio.loaded ? "音乐 " + state.audio.name : "预览模式")
    );
    updateSceneNav();
  }

  function resetAutoClock() {
    state.lastAutoAt = performance.now();
    state.beatsAtLastSwitch = stage.beatCount;
  }

  function formatCueTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = sec - m * 60;
    var whole = Math.floor(s);
    var tenths = Math.round((s - whole) * 10);
    if (tenths >= 10) { whole += 1; tenths = 0; }
    if (whole >= 60) { m += 1; whole -= 60; }
    return m + ":" + pad2(whole) + (tenths ? "." + tenths : "");
  }

  function parseCueToken(tok) {
    tok = String(tok || "").trim().replace(/：/g, ":");
    if (!tok) return null;
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      var v = parseFloat(tok);
      return isFinite(v) ? v : null;
    }
    var m = tok.match(/^(\d+):(\d+(?:\.\d+)?)$/);
    if (!m) return null;
    var mm = parseInt(m[1], 10);
    var ss = parseFloat(m[2]);
    if (!isFinite(mm) || !isFinite(ss) || ss >= 60) return null;
    return mm * 60 + ss;
  }

  function effectName(id) {
    var list = M.EFFECTS || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].name;
    return id || "叠化";
  }

  function sceneEffect(scene) {
    return (scene && scene.effect) || state.effect;
  }

  function sceneDuration(scene) {
    if (scene && scene.duration != null && isFinite(scene.duration)) return Number(scene.duration);
    return state.duration;
  }

  function scheduledScenes() {
    var list = [];
    for (var i = 0; i < state.scenes.length; i++) {
      var sc = state.scenes[i];
      if (sc.cueTime != null && isFinite(sc.cueTime)) list.push(sc);
    }
    list.sort(function (a, b) { return a.cueTime - b.cueTime; });
    return list;
  }

  function syncTimelineToTime(t) {
    t = Math.max(0, Number(t) || 0);
    var sched = scheduledScenes();
    var target = null;
    if (sched.length) {
      for (var i = 0; i < sched.length; i++) {
        if (sched[i].cueTime <= t + 0.05) target = sched[i];
        else break;
      }
      if (!target && state.scenes.length) target = state.scenes[0];
    } else if (state.scenes.length) {
      target = state.scenes[0];
    }
    state.cueFired = [];
    for (var j = 0; j < sched.length; j++) {
      if (sched[j].cueTime <= t + 0.05) state.cueFired.push(sched[j].id);
    }
    state.lastCueTick = t;
    state.replayResetPending = false;
    if (target) {
      if (target.id !== state.activeSceneId) stage.setSceneImmediate(target);
      else updateActiveSceneUI(false);
    } else if (state.activeSceneId) {
      state.activeSceneId = null;
      stage.setSceneImmediate(null);
      updateActiveSceneUI(false);
      updateHud();
    }
  }

  function resetTimelineToStart() {
    syncTimelineToTime(0);
  }

  function sceneScheduleText(scene) {
    var parts = [];
    if (scene && scene.cueTime != null) parts.push(formatCueTime(scene.cueTime));
    if (scene && scene.effect) parts.push(effectName(scene.effect));
    if (scene && scene.duration != null) parts.push(Number(scene.duration).toFixed(1) + "s");
    if (!parts.length) return "自定义背景 · 本地图片";
    return (scene && scene.cueTime == null ? "转场：" : "") + parts.join(" · ");
  }

  function renderSceneSchedule() {
    if (!els.sceneSchedule) return;
    var list = scheduledScenes();
    if (!list.length) {
      var empty = document.createElement("span");
      empty.className = "hint";
      empty.textContent = "还没有设置切换时刻";
      els.sceneSchedule.replaceChildren(empty);
      return;
    }
    var frag = document.createDocumentFragment();
    for (var i = 0; i < list.length; i++) {
      (function (scene) {
        var idx = sceneIndexById(scene.id);
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "schedule-chip";
        chip.dataset.id = scene.id;
        chip.title = "编辑这张背景的切换时刻 / 效果 / 时长";
        var b = document.createElement("b");
        b.textContent = formatCueTime(scene.cueTime);
        var sp = document.createElement("span");
        sp.textContent = "第" + (idx + 1) + "张 · " + effectName(sceneEffect(scene)) + " · " + sceneDuration(scene).toFixed(1) + "s";
        chip.appendChild(b);
        chip.appendChild(sp);
        frag.appendChild(chip);
      })(list[i]);
    }
    els.sceneSchedule.replaceChildren(frag);
  }

  var editingSceneId = null;

  function fillSceneEffectSelect() {
    var sel = els.sceneEffectSelect;
    if (!sel) return;
    sel.replaceChildren();
    var inherit = document.createElement("option");
    inherit.value = "";
    inherit.textContent = "跟随全局（" + effectName(state.effect) + "）";
    sel.appendChild(inherit);
    (M.EFFECTS || []).forEach(function (eff) {
      var opt = document.createElement("option");
      opt.value = eff.id;
      opt.textContent = eff.name;
      sel.appendChild(opt);
    });
  }

  function syncSceneDurationUi() {
    var inherit = !!els.sceneDurationInherit.checked;
    els.sceneDurationRange.disabled = inherit;
    els.sceneDurationOut.textContent = Number(els.sceneDurationRange.value).toFixed(1) + "s";
    updateRangeFill(els.sceneDurationRange);
    els.sceneDurationRange.closest(".field").classList.toggle("is-disabled", inherit);
  }

  function showSceneCueError(msg) {
    els.sceneCueHint.textContent = msg;
    els.sceneCueHint.hidden = false;
    els.sceneCueHint.classList.add("is-error");
    els.sceneCueInput.classList.add("is-error");
    els.sceneCueInput.focus();
  }

  function clearSceneCueError() {
    els.sceneCueHint.textContent = "";
    els.sceneCueHint.hidden = true;
    els.sceneCueHint.classList.remove("is-error");
    els.sceneCueInput.classList.remove("is-error");
  }

  function openSceneSettings(id) {
    var scene = state.scenes[sceneIndexById(id)];
    if (!scene) return;
    editingSceneId = id;
    fillSceneEffectSelect();
    els.sceneModalTitle.textContent = "场景设置 · " + scene.name;
    els.sceneCueInput.value = scene.cueTime != null ? formatCueTime(scene.cueTime) : "";
    clearSceneCueError();
    els.sceneEffectSelect.value = scene.effect || "";
    var inherit = scene.duration == null;
    els.sceneDurationInherit.checked = inherit;
    els.sceneDurationRange.value = String(scene.duration == null ? state.duration : scene.duration);
    syncSceneDurationUi();

    if (toastTimer) clearTimeout(toastTimer);
    if (els.toast) els.toast.classList.remove("is-show");
    els.sceneModal.hidden = false;
    window.setTimeout(function () {
      if (!els.sceneModal.hidden) els.sceneCueInput.focus();
    }, 30);
  }

  function closeSceneSettings() {
    els.sceneModal.hidden = true;
    editingSceneId = null;
  }

  function saveSceneSettings() {
    var scene = state.scenes[sceneIndexById(editingSceneId)];
    if (!scene) { closeSceneSettings(); return; }
    var raw = els.sceneCueInput.value.trim();
    var cueTime = null;
    if (raw) {
      var tokens = raw.replace(/：/g, ":").split(/[\s,，;；、]+/).filter(Boolean);
      if (tokens.length !== 1) {
        showSceneCueError("这里只能填一个时间点，例如 0:20.5；多张背景请在各自卡片里分别设置。");
        return;
      }
      var v = parseCueToken(tokens[0]);
      if (v === null) {
        showSceneCueError("时间格式无效，请使用 分:秒，例如 0:20.5（秒数需小于 60）。");
        return;
      }
      cueTime = Math.round(clamp(v, 0, 36000) * 100) / 100;
    }
    scene.cueTime = cueTime;
    scene.effect = els.sceneEffectSelect.value || "";
    scene.duration = els.sceneDurationInherit.checked ? null : clamp(Number(els.sceneDurationRange.value), 0.4, 3.5);
    state.cueFired = [];
    state.lastCueTick = -1;
    closeSceneSettings();
    renderSceneStrip();
    updateAutoHint();
    toast("已保存场景设置：" + scene.name + (cueTime != null ? " · 到点自动切换" : ""), 2200);
  }

  function clearSceneSettings() {
    var scene = state.scenes[sceneIndexById(editingSceneId)];
    if (!scene) { closeSceneSettings(); return; }
    scene.cueTime = null;
    scene.effect = "";
    scene.duration = null;
    state.cueFired = [];
    state.lastCueTick = -1;
    closeSceneSettings();
    renderSceneStrip();
    updateAutoHint();
    toast("已恢复跟随全局：" + scene.name, 2000);
  }

  function updateAutoHint() {
    if (!state.scenes.length) {
      if (els.cueHint) {
        els.cueHint.textContent = "";
        els.cueHint.hidden = true;
        els.cueHint.classList.remove("is-error");
      }
      if (els.sceneSchedule) els.sceneSchedule.innerHTML = '<p class="hint">还没有可安排的背景。</p>';
      return;
    }
    renderSceneSchedule();
    var sched = scheduledScenes();
    if (!sched.length) {
      if (els.cueHint) {
        els.cueHint.textContent = "";
        els.cueHint.hidden = true;
        els.cueHint.classList.remove("is-error");
      }
      return;
    }
    var links = [];
    var over = 0;
    var same = 0;
    for (var si = 0; si < sched.length; si++) {
      links.push(formatCueTime(sched[si].cueTime) + " → 第" + (sceneIndexById(sched[si].id) + 1) + "张");
      if (state.audio.duration > 0 && sched[si].cueTime >= state.audio.duration) over++;
      if (si > 0 && sched[si].cueTime - sched[si - 1].cueTime < 0.05) same++;
    }
    var cinfo = "按时间顺序：" + links.join(" · ");
    if (same) cinfo += "；有 " + same + " 组时间相同，会按列表顺序依次尝试";
    if (over) cinfo += "；有 " + over + " 个超出音乐时长";
    els.cueHint.textContent = cinfo;
    els.cueHint.hidden = false;
    els.cueHint.classList.toggle("is-error", over > 0);
  }

  function handleSceneChange(scene) {
    if (!scene) return;
    state.activeSceneId = scene.id;
    updateActiveSceneUI(true);
  }

  function switchToScene(scene) {
    if (!scene) return false;
    if (scene.id === state.activeSceneId) return false;
    stage.switchTo(scene, sceneEffect(scene), sceneDuration(scene));
    return true;
  }

  function stepScene(dir) {
    var list = state.scenes;
    if (!list.length) {
      toast("还没有背景，请先上传背景图片");
      return;
    }
    if (list.length < 2) {
      toast("只有一张背景，暂时无法左右切换");
      return;
    }
    var idx = sceneIndexById(state.activeSceneId);
    if (idx < 0) idx = 0;
    var step = dir < 0 ? -1 : 1;
    var target = list[(idx + step + list.length) % list.length];
    if (!target || target.id === state.activeSceneId) return;
    stage.switchTo(target, sceneEffect(target), sceneDuration(target));
  }

  function removeScene(id) {
    var idx = sceneIndexById(id);
    if (idx < 0) return;
    var scene = state.scenes[idx];
    var wasActive = scene.id === state.activeSceneId;
    state.scenes.splice(idx, 1);
    stage.setScenes(state.scenes);
    var next = null;
    if (wasActive) {
      state.activeSceneId = null;
      if (state.scenes.length) next = state.scenes[idx % state.scenes.length];
      else stage.setSceneImmediate(null);
    }
    renderSceneStrip();
    if (next) {

      stage.switchTo(next, sceneEffect(next), sceneDuration(next));
      resetAutoClock();
    } else {
      updateActiveSceneUI(false);
    }
    toast("已移除背景：" + scene.name);
  }

  function autoTick() {
    if (!state.audio.loaded || state.isSeeking || document.hidden) return;
    if (!state.scenes.length) return;
    var cur = els.audioEl.currentTime || 0;

    if (state.lastCueTick < 0 || cur + 0.45 < state.lastCueTick) {
      state.cueFired = [];
      if (cur + 0.45 < state.lastCueTick) {
        syncTimelineToTime(cur);
        cur = els.audioEl.currentTime || 0;
      }
    }
    if (!state.isPlaying) {
      state.lastCueTick = cur;
      return;
    }
    var scheduled = scheduledScenes();
    for (var ci = 0; ci < scheduled.length; ci++) {
      var sc = scheduled[ci];
      if (state.cueFired.indexOf(sc.id) !== -1) continue;
      if (cur + 0.03 < sc.cueTime) continue;

      if (cur - sc.cueTime > 1.5) { state.cueFired.push(sc.id); continue; }

      if (stage.transition) break;
      state.cueFired.push(sc.id);
      switchToScene(sc);
      break;
    }
    state.lastCueTick = cur;
  }

  async function addBackgroundFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    var images = files.filter(isImageFile);
    if (!images.length) {
      toast("请选择图片文件作为背景");
      return;
    }
    var room = Math.max(0, MAX_BACKGROUNDS - state.scenes.length);
    if (room <= 0) {
      toast("最多保留 " + MAX_BACKGROUNDS + " 张背景；请先移除一些再添加");
      return;
    }
    var valid = images.slice(0, room);
    if (images.length > room) {
      toast("最多保留 " + MAX_BACKGROUNDS + " 张背景，已忽略多余的 " + (images.length - room) + " 张");
    }
    var added = [];
    for (var i = 0; i < valid.length; i++) {
      var file = valid[i];
      if (file.size > MAX_IMAGE_BYTES) {
        toast("已跳过过大的图片：" + cleanName(file.name) + "（上限 30 MB）");
        continue;
      }
      try {
        var loaded = await loadImageElement(file);
        var source = M.normalizeImage(loaded.img, 1600, 900);
        URL.revokeObjectURL(loaded.url);
        var palette = M.extractPalette(source);
        added.push({
          id: "bg-" + Date.now() + "-" + (++uid),
          name: cleanName(file.name),
          source: source,
          accent: palette.accent,
          warm: palette.warm,
          thumb: makeThumb(source, 480, 270),
          cueTime: null,
          effect: "",
          duration: null
        });
      } catch (e) {
        console.warn("背景读取失败", file.name, e);
        toast("无法读取图片：" + cleanName(file.name));
      }
    }
    if (!added.length) return;

    var wasEmpty = state.scenes.length === 0;
    state.scenes = state.scenes.concat(added);
    if (state.scenes.length > MAX_BACKGROUNDS) state.scenes = state.scenes.slice(0, MAX_BACKGROUNDS);
    stage.setScenes(state.scenes);
    renderSceneStrip();
    if (wasEmpty) {

      state.activeSceneId = null;
      stage.switchTo(added[0], sceneEffect(added[0]), sceneDuration(added[0]));
    } else {

      updateActiveSceneUI(false);
    }
    resetAutoClock();
    updateAutoHint();
    toast(added.length === 1 ? "已添加背景：" + added[0].name : "已添加 " + added.length + " 张背景");
  }

  function drawCenterThumb(source) {
    var c = els.centerThumb;
    var ctx = c.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    M.drawCover(ctx, source, 0, 0, c.width, c.height, 1, 0, 0);
  }

  function updateCenterUI() {
    els.centerName.textContent = state.centerName;
    els.centerTag.textContent = state.centerSource ? "自定义" : "默认";
    drawCenterThumb(state.centerSource || stage.centerDefault);
    updateHud();
  }

  async function loadCenterFile(file) {
    if (!file || !isImageFile(file)) {
      toast("请选择图片文件作为中心图案");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast("图片过大（超过 30 MB），请换一张");
      return;
    }
    try {
      var loaded = await loadImageElement(file);
      var square = M.normalizeImage(loaded.img, 1024, 1024);
      URL.revokeObjectURL(loaded.url);
      state.centerSource = square;
      state.centerName = cleanName(file.name);
      stage.setCenter(square);
      updateCenterUI();
      toast("已更新中心图案：" + state.centerName);
    } catch (e) {
      console.warn("中心图案读取失败", e);
      toast("无法读取这张图片，请换一张试试");
    }
  }

  function resetCenter() {
    state.centerSource = null;
    state.centerName = "Rolling Sky 图标";
    stage.setCenter(null);
    updateCenterUI();
    toast("已恢复默认中心图案", 2000);
  }

  function ensureAudioGraph() {
    if (audioCtx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      toast("当前浏览器不支持 Web Audio API，无法分析音乐");
      return false;
    }
    try {
      audioCtx = new AC();
      audioSource = audioCtx.createMediaElementSource(els.audioEl);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 8192;
      analyser.smoothingTimeConstant = 0.7;
      gainNode = audioCtx.createGain();
      gainNode.gain.value = state.muted ? 0 : state.volume;
      streamDest = audioCtx.createMediaStreamDestination();

      audioSource.connect(analyser);
      analyser.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      gainNode.connect(streamDest);
      stage.setAnalyser(analyser);
      return true;
    } catch (e) {
      console.error(e);
      toast("音频初始化失败：" + (e.message || "未知错误"));
      audioCtx = null;
      return false;
    }
  }

  function applyVolume() {
    var v = state.muted ? 0 : state.volume;
    if (gainNode) gainNode.gain.value = v;
    els.muteBtn.classList.toggle("is-muted", state.muted);
    els.muteBtn.setAttribute("aria-label", state.muted ? "取消静音" : "静音");
    els.muteBtn.title = state.muted ? "取消静音" : "静音";
    els.volRange.value = String(Math.round(v * 100));
    updateRangeFill(els.volRange);
  }

  function updateMusicMeta() {
    if (!state.audio.loaded) return;
    var parts = [];
    if (state.audio.duration > 0) parts.push(formatTime(state.audio.duration));
    if (state.audio.size > 0) parts.push(formatBytes(state.audio.size));
    if (state.audio.ext) parts.push(state.audio.ext);
    els.trackName.textContent = state.audio.name;
    els.trackName.title = state.audio.name;
    els.trackInfo.textContent = parts.join(" · ") || "本地音频";
    els.durTime.textContent = formatTime(state.audio.duration);
  }

  function resetSeekUI() {
    state.isSeeking = false;
    els.seekRange.value = "0";
    updateRangeFill(els.seekRange);
    els.curTime.textContent = "0:00";
  }

  async function playAudio(showError) {
    if (!state.audio.loaded) return;
    if (!ensureAudioGraph()) return;
    try {
      if (audioCtx.state === "suspended") await audioCtx.resume();
      await els.audioEl.play();
    } catch (e) {
      if (showError) toast("播放没有开始，请再点一次播放按钮");
    }
  }

  function loadAudioFile(file) {
    if (!file || !isAudioFile(file)) {
      toast("请选择音频文件");
      return;
    }
    if (!ensureAudioGraph()) return;
    var token = ++audioLoadToken;

    if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
    audioObjectUrl = URL.createObjectURL(file);

    els.audioEl.pause();
    state.audio = {
      loaded: false,
      name: cleanName(file.name),
      duration: 0,
      size: file.size || 0,
      ext: fileExt(file.name)
    };
    state.isPlaying = false;
    resetSeekUI();
    els.trackCard.hidden = false;
    els.musicDrop.hidden = true;
    els.trackName.textContent = state.audio.name;
    els.trackName.title = state.audio.name;
    els.trackInfo.textContent = "读取音频中…";
    els.musicTag.textContent = "读取中";
    els.trackCard.classList.remove("is-playing");
    els.playBtn.classList.remove("is-playing");
    els.durTime.textContent = "0:00";
    updateHud();

    els.audioEl.src = audioObjectUrl;
    els.audioEl.load();

    els.audioEl.onloadedmetadata = function () {
      if (token !== audioLoadToken) return;
      els.audioEl.onloadedmetadata = null;
      els.audioEl.onerror = null;
      state.audio.loaded = true;
      state.audio.duration = isFinite(els.audioEl.duration) ? els.audioEl.duration : 0;
      state.audio.size = file.size || 0;
      els.musicTag.textContent = "已载入";
      if (state.audio.size > 60 * 1024 * 1024) {
        els.trackInfo.title = "文件较大，播放与录制时可能占用更多内存";
      }
      updateMusicMeta();
      updateHud();
      resetTimelineToStart();
      updateAutoHint();
      resetAutoClock();
      toast("已载入音乐：" + state.audio.name + (state.audio.duration ? " · " + formatTime(state.audio.duration) : ""));
      playAudio(false);
    };

    els.audioEl.onerror = function () {
      if (token !== audioLoadToken) return;
      els.audioEl.onloadedmetadata = null;
      els.audioEl.onerror = null;
      state.audio.loaded = false;
      els.trackInfo.textContent = "无法解码这个文件，请更换格式";
      els.musicTag.textContent = "载入失败";
      toast("无法解码音频，请更换格式或文件");
    };
  }

  function togglePlay() {
    if (!state.audio.loaded) {
      els.audioInput.click();
      return;
    }
    if (els.audioEl.paused) {
      playAudio(true);
    } else {
      els.audioEl.pause();
    }
  }

  function recorderMimeCandidates() {
    return [
      "video/mp4;codecs=avc1.640028,mp4a.40.2",
      "video/mp4;codecs=avc1.4D0028,mp4a.40.2",
      "video/mp4;codecs=avc1.42E028,mp4a.40.2",
      "video/mp4;codecs=avc1.640028",
      "video/mp4;codecs=avc1.4D0028",
      "video/mp4;codecs=avc1.42E028",
      "video/mp4",
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm"
    ];
  }

  function pickRecorderMime() {
    var candidates = recorderMimeCandidates();
    var supported = window.MediaRecorder && typeof window.MediaRecorder.isTypeSupported === "function"
      ? window.MediaRecorder.isTypeSupported.bind(window.MediaRecorder)
      : null;
    if (!supported) return "";
    for (var i = 0; i < candidates.length; i++) {
      try {
        if (supported(candidates[i])) return candidates[i];
      } catch (e) {}
    }
    return "";
  }

  function recordCapability() {
    var mime = pickRecorderMime();
    var mp4 = mime.indexOf("mp4") !== -1;
    return { mime: mime, mp4: mp4, ext: mp4 ? "mp4" : "webm" };
  }

  function canRecord() {
    return !!(window.MediaRecorder && (els.canvas.captureStream || els.canvas.mozCaptureStream));
  }

  function exportSize() {
    var r = ratioDims(state.ratio);
    var sw = els.canvas.width || 1280;
    var sh = els.canvas.height || 720;
    if (state.exportQuality === "original") return { w: sw, h: sh };
    var shortEdge = state.exportQuality === "720p" ? 720 : 1080;
    var w, h;
    if (r[0] >= r[1]) {
      h = shortEdge;
      w = Math.round(shortEdge * r[0] / r[1]);
    } else {
      w = shortEdge;
      h = Math.round(shortEdge * r[1] / r[0]);
    }

    if (w % 2) w += 1;
    if (h % 2) h += 1;
    return { w: w, h: h };
  }

  function exportFps() {
    var f = Math.round(Number(state.exportFps) || 60);
    return clamp(f, 24, 60);
  }

  function updateExportInfo() {
    if (!els.exportInfo) return;
    var cap = recordCapability();
    var dims = exportSize();
    var fps = exportFps();
    var fmt;
    if (cap.mp4) fmt = "MP4 · H.264 + AAC";
    else if (cap.mime) fmt = "WebM（此浏览器未提供 MP4 编码）";
    else fmt = "浏览器默认格式";
    els.exportInfo.textContent = dims.w + "×" + dims.h + " · " + fps + " fps · " + fmt;
    if (!state.recording) {
      els.recordLabel.textContent = cap.mp4 ? "导出 MP4" : "导出 WebM";
    }
  }

  function ensureExportCanvas(dims) {
    if (!exportCanvas) {
      exportCanvas = document.createElement("canvas");
      exportCtx = exportCanvas.getContext("2d", { alpha: false });
    }
    if (exportCanvas.width !== dims.w || exportCanvas.height !== dims.h) {
      exportCanvas.width = dims.w;
      exportCanvas.height = dims.h;
    }
    exportCtx.setTransform(1, 0, 0, 1, 0, 0);
    exportCtx.globalAlpha = 1;
    exportCtx.globalCompositeOperation = "source-over";
    exportCtx.filter = "none";
    exportCtx.fillStyle = "#04070a";
    exportCtx.fillRect(0, 0, dims.w, dims.h);
  }

  function drawExportFrame() {
    if (!exportCanvas || !exportCtx) return;
    var w = exportCanvas.width;
    var h = exportCanvas.height;
    var src = els.canvas;
    if (!src.width || !src.height) return;
    exportCtx.save();
    exportCtx.setTransform(1, 0, 0, 1, 0, 0);
    exportCtx.globalAlpha = 1;
    exportCtx.globalCompositeOperation = "source-over";
    exportCtx.filter = "none";
    exportCtx.imageSmoothingEnabled = true;
    exportCtx.imageSmoothingQuality = "high";
    exportCtx.drawImage(src, 0, 0, w, h);
    exportCtx.restore();
  }

  function startExportLoop() {
    stopExportLoop();
    if (exportDrawing) return;
    exportDrawing = true;
    var tick = function () {
      if (!exportDrawing) return;
      drawExportFrame();
      exportRaf = requestAnimationFrame(tick);
    };
    exportRaf = requestAnimationFrame(tick);
  }

  function stopExportLoop() {
    exportDrawing = false;
    if (exportRaf) {
      cancelAnimationFrame(exportRaf);
      exportRaf = 0;
    }
  }

  function updateRecordTimer() {
    if (!state.recording) return;
    var sec = Math.floor((performance.now() - recordStartedAt) / 1000);
    els.recordLabel.textContent = "停止 " + formatTime(sec);
  }

  function cleanupRecording() {
    clearInterval(recordTimer);
    recordTimer = null;
    state.recording = false;
    stopExportLoop();
    exportDirect = false;
    els.recordBtn.classList.remove("is-recording");
    if (els.stageRec) els.stageRec.classList.remove("is-on");
    if (recordStream) {

      recordStream.getVideoTracks().forEach(function (t) { t.stop(); });
      recordStream = null;
    }
    recorder = null;
    recordChunks = [];
    updateExportInfo();
  }

  function stopRecording() {
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch (e) {
        cleanupRecording();
      }
    } else {
      cleanupRecording();
    }
  }

  async function toggleRecording() {
    if (state.recording) {
      stopRecording();
      return;
    }
    if (!canRecord()) {
      toast("此浏览器不支持画布录制，请使用最新版 Chrome / Edge / Safari");
      return;
    }

    var dims = exportSize();
    var fps = exportFps();
    var stream;
    var canvasStream = null;
    exportDirect = false;
    try {
      try {
        ensureExportCanvas(dims);
        drawExportFrame();
        canvasStream = (exportCanvas.captureStream || exportCanvas.mozCaptureStream).call(exportCanvas, fps);
      } catch (capErr) {

        exportCanvas = null;
        exportCtx = null;
        exportDirect = true;
        dims = { w: els.canvas.width || 1280, h: els.canvas.height || 720 };
        canvasStream = (els.canvas.captureStream || els.canvas.mozCaptureStream).call(els.canvas, fps);
      }
      stream = new MediaStream(canvasStream.getVideoTracks());
      if (state.audio.loaded) {
        if (!ensureAudioGraph()) return;
        if (audioCtx.state === "suspended") {
          try { await audioCtx.resume(); } catch (e) {}
        }
        streamDest.stream.getAudioTracks().forEach(function (track) {
          stream.addTrack(track);
        });
      }

      var videoBitrate = Math.round(clamp(dims.w * dims.h * fps * 0.085, 5000000, 18000000));
      var options = { videoBitsPerSecond: videoBitrate, audioBitsPerSecond: 192000 };
      var candidates = recorderMimeCandidates();
      if (pickRecorderMime() === "") candidates = [""].concat(candidates);
      var lastErr = null;
      recorder = null;
      recordMime = "";
      for (var mi = 0; mi < candidates.length; mi++) {
        var opts = Object.assign({}, options);
        if (candidates[mi]) opts.mimeType = candidates[mi];
        try {
          recorder = new MediaRecorder(stream, opts);
          recordMime = candidates[mi] || recorder.mimeType || "";
          break;
        } catch (e) {
          lastErr = e;
          recorder = null;
        }
      }
      if (!recorder) throw (lastErr || new Error("没有可用的编码格式"));
    } catch (e) {
      console.error(e);
      try { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); } catch (err) {}
      toast("无法开始导出：" + (e.message || "浏览器限制"));
      return;
    }

    recordMime = recorder.mimeType || recordMime || "video/webm";
    recordChunks = [];
    recordStream = stream;
    exportDims = dims;
    if (exportDirect) exportDims = dims;
    recorder.ondataavailable = function (ev) {
      if (ev.data && ev.data.size > 0) recordChunks.push(ev.data);
    };
    recorder.onerror = function (ev) {
      console.error("MediaRecorder error", ev);
      stopRecording();
    };
    recorder.onstop = function () {
      var chunks = recordChunks.slice();
      var finalMime = recordMime;
      var blob = null;
      try {
        blob = new Blob(chunks, { type: finalMime.split(";")[0] || "video/webm" });
      } catch (e) {
        blob = null;
      }
      var hadContent = !!(blob && blob.size > 0);
      cleanupRecording();
      if (!hadContent) {
        toast("导出没有生成有效文件，请重试");
        return;
      }
      var ext = finalMime.indexOf("mp4") !== -1 ? "mp4" : "webm";
      downloadBlob(blob, "music-visualizer-" + stamp() + "." + ext);
      toast("导出完成，视频已开始下载（" + formatBytes(blob.size) + "）", 3600);
    };

    try {
      if (!exportDirect) startExportLoop();
      recorder.start(1000);
    } catch (e) {
      console.error(e);
      toast("无法开始导出：" + (e.message || "浏览器限制"));
      cleanupRecording();
      return;
    }

    state.recording = true;
    els.recordBtn.classList.add("is-recording");
    if (els.stageRec) els.stageRec.classList.add("is-on");
    recordStartedAt = performance.now();
    els.recordLabel.textContent = "停止 00:00";
    clearInterval(recordTimer);
    recordTimer = setInterval(updateRecordTimer, 250);

    if (state.audio.loaded) {
      if (!els.audioEl.paused) {

      } else {
        await playAudio(false);
      }
    }
    var fmtLabel = recordMime.indexOf("mp4") !== -1 ? "MP4（H.264 + AAC）" : "WebM";
    if (exportDirect) {
      toast("直接打开文件时按舞台实际尺寸 " + dims.w + "×" + dims.h + " · " + fmtLabel + " 导出，再点一次停止", 3600);
    } else {
      toast("开始导出：" + dims.w + "×" + dims.h + " · " + fps + " fps · " + fmtLabel + "，再点一次停止", 3200);
    }
  }

  var RATIOS = { "16:9": [16, 9], "4:3": [4, 3], "1:1": [1, 1], "9:16": [9, 16], "21:9": [21, 9] };

  function ratioDims(value) {
    return RATIOS[value] || RATIOS[DEFAULTS.ratio];
  }

  function applyRatioLayout() {
    var r = ratioDims(state.ratio);
    if (els.stageArea) {
      els.stageArea.style.aspectRatio = r[0] + " / " + r[1];
      if (r[0] / r[1] > 1.7) {
        els.stageArea.style.maxWidth = "none";
      } else {
        var cap = Math.max(320, (window.innerHeight || 900) - 150);
        els.stageArea.style.maxWidth = "calc(" + cap + "px * " + (r[0] / r[1]).toFixed(4) + ")";
      }
    }
    if (els.ratioOut) els.ratioOut.textContent = state.ratio;
    if (els.ratioSelect) els.ratioSelect.value = state.ratio;
  }

  function setStageRatio(value) {
    state.ratio = RATIOS[value] ? value : DEFAULTS.ratio;
    applyRatioLayout();
    if (stage._resize) stage._resize();
    updateExportInfo();
  }

  function applyRingColorsToInputs() {
    if (els.ringColorViolet) els.ringColorViolet.value = state.ringColors.violet;
    if (els.ringColorWarm) els.ringColorWarm.value = state.ringColors.warm;
    if (els.ringColorWhite) els.ringColorWhite.value = state.ringColors.white;
    if (els.ringColorAccent) els.ringColorAccent.value = state.ringColors.accent;
  }

  function applyOptions() {
    stage.setOptions({
      sensitivity: state.sensitivity,
      centerSize: state.centerSize,
      spin: state.spin,
      ringSpin: state.ringSpin,
      bgDim: state.bgDim,
      waveform: state.waveform,
      particles: state.particles,
      spectrum: state.spectrum,
      ringColors: Object.assign({}, state.ringColors)
    });
  }

  function syncOptionUi() {
    applyRatioLayout();
    applyRingColorsToInputs();
    els.sensRange.value = String(state.sensitivity);
    els.sensOut.textContent = Math.round(state.sensitivity * 100) + "%";
    els.sizeRange.value = String(state.centerSize);
    els.sizeOut.textContent = Math.round(state.centerSize * 100) + "%";
    els.spinRange.value = String(state.spin);
    els.spinOut.textContent = Math.round(state.spin * 100) + "%";
    els.ringSpinRange.value = String(state.ringSpin);
    els.ringSpinOut.textContent = Math.round(state.ringSpin * 100) + "%";
    els.dimRange.value = String(state.bgDim);
    els.dimOut.textContent = Math.round(state.bgDim * 100) + "%";
    els.waveformToggle.checked = state.waveform;
    els.particlesToggle.checked = state.particles;
    els.spectrumToggle.checked = state.spectrum;
    updateRangeFill(els.sensRange);
    updateRangeFill(els.sizeRange);
    updateRangeFill(els.spinRange);
    updateRangeFill(els.ringSpinRange);
    updateRangeFill(els.dimRange);
    applyOptions();
  }

  function resetOptions() {
    state.sensitivity = DEFAULTS.sensitivity;
    state.centerSize = DEFAULTS.centerSize;
    state.spin = DEFAULTS.spin;
    state.ringSpin = DEFAULTS.ringSpin;
    state.bgDim = DEFAULTS.bgDim;
    state.waveform = DEFAULTS.waveform;
    state.particles = DEFAULTS.particles;
    state.spectrum = DEFAULTS.spectrum;
    state.ratio = DEFAULTS.ratio;
    state.ringColors = Object.assign({}, DEFAULT_RING_COLORS);
    syncOptionUi();
  }

  var dragDepth = 0;

  function hasFiles(e) {
    var dt = e.dataTransfer;
    if (!dt) return false;
    var types = dt.types;
    if (!types) return false;
    for (var i = 0; i < types.length; i++) {
      if (types[i] === "Files") return true;
    }
    return false;
  }

  function dropZoneFor(target) {
    if (!target || !target.closest) return "default";
    if (target.closest(".center-panel")) return "center";
    if (target.closest(".music-panel")) return "music";
    if (target.closest(".scenes-panel")) return "bg";
    return "default";
  }

  function setVeilText(zone) {
    var sub = els.dropVeil.querySelector("span");
    if (!sub) return;
    if (zone === "center") sub.textContent = "松手设为居中图案";
    else if (zone === "music") sub.textContent = "松手载入音乐";
    else if (zone === "bg") sub.textContent = "松手加入背景";
    else sub.textContent = "音频加入音乐 · 图片加入背景";
  }

  function handleDroppedFiles(files, zone) {
    if (!files.length) return;
    if (zone === "center") {
      var img = files.filter(isImageFile)[0];
      if (!img) { toast("这里只能放图片，松手后设为居中图案"); return; }
      loadCenterFile(img);
      return;
    }
    if (zone === "music") {
      var aud = files.filter(isAudioFile)[0];
      if (!aud) { toast("这里只能放音频文件"); return; }
      loadAudioFile(aud);
      return;
    }
    if (zone === "bg") {
      addBackgroundFiles(files);
      return;
    }
    var audios = files.filter(isAudioFile);
    var images = files.filter(isImageFile);
    if (audios.length > 1) toast("一次只载入一首音乐，已使用第一首：" + cleanName(audios[0].name));
    if (audios.length) loadAudioFile(audios[0]);
    if (images.length) addBackgroundFiles(images);
    if (!audios.length && !images.length) toast("没有可导入的音频或图片文件");
  }

  function toggleFullscreen() {
    var el = els.stageCard;
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        try { exit.call(document); } catch (e) {}
      }
      return;
    }
    var request = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!request) {
      toast("当前浏览器不支持全屏");
      return;
    }
    try {
      var result = request.call(el);
      if (result && result.catch) result.catch(function () { toast("无法进入全屏"); });
    } catch (e) {
      toast("无法进入全屏");
    }
  }

  function onFullscreenChange() {
    var on = document.fullscreenElement === els.stageCard || document.webkitFullscreenElement === els.stageCard;
    els.fullscreenBtn.setAttribute("aria-label", on ? "退出全屏" : "全屏");
    els.fullscreenBtn.title = on ? "退出全屏（Esc）" : "全屏（F）";
    setTimeout(function () { stage._resize(); }, 60);
  }

  function bindRange(el, onInput) {
    if (!el) return;
    el.addEventListener("input", function () {
      updateRangeFill(el);
      onInput(Number(el.value));
    });
    updateRangeFill(el);
  }

  function bindActivate(el, fn) {
    if (!el) return;
    el.addEventListener("click", fn);
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fn();
      }
    });
  }

  function bindFileInput(input, handler) {
    input.addEventListener("change", function () {
      var files = input.files ? Array.prototype.slice.call(input.files) : [];
      input.value = "";
      if (files.length) handler(files);
    });
  }

  (function populateEffects() {
    M.EFFECTS.forEach(function (eff) {
      var opt = document.createElement("option");
      opt.value = eff.id;
      opt.textContent = eff.name;
      els.effectSelect.appendChild(opt);
    });
    els.effectSelect.value = state.effect;
  })();

  els.playBtn.addEventListener("click", togglePlay);
  els.restartBtn.addEventListener("click", function () {
    if (!state.audio.loaded) {
      toast("还没有载入音乐");
      return;
    }
    try {
      els.audioEl.currentTime = 0;
    } catch (e) {}
    resetSeekUI();
    resetTimelineToStart();
    if (!els.audioEl.paused) playAudio(true);
  });

  els.seekRange.addEventListener("input", function () {
    if (!state.audio.loaded || !state.audio.duration) return;
    var ratio = Number(els.seekRange.value) / 1000;
    var target = ratio * state.audio.duration;
    if (!isFinite(target)) return;
    try {
      els.audioEl.currentTime = clamp(target, 0, Math.max(0, state.audio.duration - 0.02));
    } catch (e) {}
    els.curTime.textContent = formatTime(target);
    updateRangeFill(els.seekRange);
  });
  els.seekRange.addEventListener("pointerdown", function () { state.isSeeking = true; });
  function finishSeek() {
    state.isSeeking = false;
    if (state.audio.loaded) syncTimelineToTime(els.audioEl.currentTime || 0);
  }
  els.seekRange.addEventListener("change", finishSeek);
  window.addEventListener("pointerup", function () {
    if (state.isSeeking) finishSeek();
  });
  window.addEventListener("pointercancel", function () {
    if (state.isSeeking) finishSeek();
  });

  bindRange(els.volRange, function (v) {
    state.volume = clamp(v / 100, 0, 1);
    if (state.volume > 0) state.muted = false;
    applyVolume();
  });
  els.muteBtn.addEventListener("click", function () {
    state.muted = !state.muted;
    if (!state.muted && state.volume === 0) state.volume = 0.85;
    applyVolume();
  });
  els.loopCheck.addEventListener("change", function () {
    state.loop = !!els.loopCheck.checked;
    els.audioEl.loop = state.loop;
  });

  els.shotBtn.addEventListener("click", function () {
    if (!els.canvas.toBlob) {
      toast("当前浏览器不支持导出画面");
      return;
    }
    try {
      els.canvas.toBlob(function (blob) {
        if (!blob) { toast("截图失败，请重试"); return; }
        downloadBlob(blob, "music-visualizer-" + stamp() + ".png");
        toast("当前画面已保存为 PNG");
      }, "image/png");
    } catch (e) {
      toast("截图失败：" + (e.message || "浏览器限制"));
    }
  });
  els.recordBtn.addEventListener("click", toggleRecording);
  els.fullscreenBtn.addEventListener("click", toggleFullscreen);
  document.addEventListener("fullscreenchange", onFullscreenChange);
  document.addEventListener("webkitfullscreenchange", onFullscreenChange);

  els.audioEl.addEventListener("play", function () {
    state.isPlaying = true;
    if (state.replayResetPending && (els.audioEl.currentTime || 0) < 0.2) {
      resetTimelineToStart();
    }
    stage.setPlaying(true);
    els.playBtn.classList.add("is-playing");
    els.playBtn.setAttribute("aria-label", "暂停");
    els.playBtn.title = "暂停（空格）";
    els.trackCard.classList.add("is-playing");
    if (state.audio.loaded) {
      els.musicTag.textContent = "播放中";
    }
    updateHud();
  });

  els.audioEl.addEventListener("pause", function () {
    state.isPlaying = false;
    stage.setPlaying(false);
    els.playBtn.classList.remove("is-playing");
    els.playBtn.setAttribute("aria-label", "播放");
    els.playBtn.title = "播放 / 暂停（空格）";
    els.trackCard.classList.remove("is-playing");
    if (state.audio.loaded) els.musicTag.textContent = "已暂停";
    updateHud();
  });

  els.audioEl.addEventListener("ended", function () {
    state.isPlaying = false;
    stage.setPlaying(false);
    els.playBtn.classList.remove("is-playing");
    els.playBtn.setAttribute("aria-label", "播放");
    els.playBtn.title = "播放 / 暂停（空格）";
    els.trackCard.classList.remove("is-playing");
    if (state.audio.loaded) {
      els.curTime.textContent = formatTime(state.audio.duration);
      els.seekRange.value = "1000";
      updateRangeFill(els.seekRange);
      els.musicTag.textContent = state.loop ? "播放中" : "已载入";
    }
    updateHud();
    state.replayResetPending = true;
    if (state.recording) {
      stopRecording();
    }
  });

  els.audioEl.addEventListener("timeupdate", function () {
    if (state.isSeeking) return;
    var dur = state.audio.duration || 0;
    var cur = els.audioEl.currentTime || 0;
    els.curTime.textContent = formatTime(cur);
    if (dur > 0) {
      els.seekRange.value = String(Math.round(clamp(cur / dur, 0, 1) * 1000));
      updateRangeFill(els.seekRange);
    }
  });

  els.audioEl.addEventListener("loadedmetadata", function () {
    if (state.audio.loaded && isFinite(els.audioEl.duration) && els.audioEl.duration > 0) {
      state.audio.duration = els.audioEl.duration;
      updateMusicMeta();
    }
  });

  bindActivate(els.musicDrop, function () { els.audioInput.click(); });
  els.changeMusicBtn.addEventListener("click", function () { els.audioInput.click(); });
  bindFileInput(els.audioInput, function (files) { loadAudioFile(files[0]); });

  els.addBgBtn.addEventListener("click", function () { els.bgInput.click(); });
  els.prevSceneBtn.addEventListener("click", function () { stepScene(-1); });
  els.nextSceneBtn.addEventListener("click", function () { stepScene(1); });
  bindFileInput(els.bgInput, function (files) { addBackgroundFiles(files); });

  els.sceneStrip.addEventListener("click", function (e) {
    var empty = e.target.closest ? e.target.closest(".scene-empty") : null;
    if (empty) {
      els.bgInput.click();
      return;
    }
    var setup = e.target.closest ? e.target.closest(".scene-setup") : null;
    if (setup) {
      e.preventDefault();
      e.stopPropagation();
      var setupItem = setup.closest(".scene-item");
      if (setupItem) openSceneSettings(setupItem.dataset.id);
      return;
    }
    var chip = e.target.closest ? e.target.closest(".schedule-chip") : null;
    if (chip) {
      e.preventDefault();
      openSceneSettings(chip.dataset.id);
      return;
    }
    var del = e.target.closest ? e.target.closest(".scene-del") : null;
    if (del) {
      e.preventDefault();
      e.stopPropagation();
      var item = del.closest(".scene-item");
      if (item) removeScene(item.dataset.id);
      return;
    }
    var pick = e.target.closest ? e.target.closest(".scene-pick") : null;
    if (pick) {
      var host = pick.closest(".scene-item");
      if (host) openSceneSettings(host.dataset.id);
    }
  });

  bindRange(els.durationRange, function (v) {
    state.duration = clamp(v, 0.4, 3.5);
    els.durationOut.textContent = state.duration.toFixed(1) + "s";
  });
  els.effectSelect.addEventListener("change", function () {
    state.effect = els.effectSelect.value;
  });
  els.sceneModalClose.addEventListener("click", closeSceneSettings);
  els.sceneCancelBtn.addEventListener("click", closeSceneSettings);
  els.sceneSaveBtn.addEventListener("click", saveSceneSettings);
  els.sceneClearBtn.addEventListener("click", clearSceneSettings);
  els.sceneDurationInherit.addEventListener("change", syncSceneDurationUi);
  els.sceneDurationRange.addEventListener("input", syncSceneDurationUi);
  els.sceneCueInput.addEventListener("input", clearSceneCueError);
  els.sceneCueInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      saveSceneSettings();
    }
  });
  els.sceneCueNowBtn.addEventListener("click", function () {
    if (!state.audio.loaded) {
      toast("请先载入音乐，再按播放时间设置切换时刻");
      return;
    }
    els.sceneCueInput.value = formatCueTime(els.audioEl.currentTime || 0);
    clearSceneCueError();
    els.sceneCueInput.focus();
  });
  els.sceneModal.addEventListener("click", function (e) {
    if (e.target === els.sceneModal) closeSceneSettings();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && els.sceneModal && !els.sceneModal.hidden) closeSceneSettings();
  });

  els.ratioSelect.addEventListener("change", function () {
    setStageRatio(els.ratioSelect.value);
  });
  [
    [els.ringColorViolet, "violet"],
    [els.ringColorWarm, "warm"],
    [els.ringColorWhite, "white"],
    [els.ringColorAccent, "accent"]
  ].forEach(function (pair) {
    pair[0].addEventListener("input", function () {
      state.ringColors[pair[1]] = pair[0].value;
      applyOptions();
    });
    pair[0].addEventListener("change", function () {
      state.ringColors[pair[1]] = pair[0].value;
      applyOptions();
    });
  });
  els.ringColorsReset.addEventListener("click", function () {
    state.ringColors = Object.assign({}, DEFAULT_RING_COLORS);
    applyRingColorsToInputs();
    applyOptions();
    toast("已恢复默认弦波颜色", 1800);
  });
  if (els.exportResSelect) {
    els.exportResSelect.addEventListener("change", function () {
      state.exportQuality = els.exportResSelect.value;
      updateExportInfo();
    });
  }
  if (els.exportFpsSelect) {
    els.exportFpsSelect.addEventListener("change", function () {
      state.exportFps = Number(els.exportFpsSelect.value) || 60;
      updateExportInfo();
    });
  }
  window.addEventListener("resize", function () {
    applyRatioLayout();
  });
  els.centerPickBtn.addEventListener("click", function () { els.centerInput.click(); });
  bindFileInput(els.centerInput, function (files) { loadCenterFile(files[0]); });
  els.centerResetBtn.addEventListener("click", resetCenter);

  bindRange(els.sensRange, function (v) {
    state.sensitivity = clamp(v, 0.4, 2);
    els.sensOut.textContent = Math.round(state.sensitivity * 100) + "%";
    applyOptions();
  });
  bindRange(els.sizeRange, function (v) {
    state.centerSize = clamp(v, 0.7, 1.35);
    els.sizeOut.textContent = Math.round(state.centerSize * 100) + "%";
    applyOptions();
  });
  bindRange(els.spinRange, function (v) {
    state.spin = clamp(v, 0, 1);
    els.spinOut.textContent = Math.round(state.spin * 100) + "%";
    applyOptions();
  });
  bindRange(els.ringSpinRange, function (v) {
    state.ringSpin = clamp(v, 0, 1);
    els.ringSpinOut.textContent = Math.round(state.ringSpin * 100) + "%";
    applyOptions();
  });
  bindRange(els.dimRange, function (v) {
    state.bgDim = clamp(v, 0, 0.65);
    els.dimOut.textContent = Math.round(state.bgDim * 100) + "%";
    applyOptions();
  });
  els.waveformToggle.addEventListener("change", function () {
    state.waveform = !!els.waveformToggle.checked;
    applyOptions();
  });
  els.particlesToggle.addEventListener("change", function () {
    state.particles = !!els.particlesToggle.checked;
    applyOptions();
  });
  els.spectrumToggle.addEventListener("change", function () {
    state.spectrum = !!els.spectrumToggle.checked;
    applyOptions();
  });
  els.resetOptionsBtn.addEventListener("click", function () {
    resetOptions();
    toast("画面调节已恢复默认", 1800);
  });

  window.addEventListener("dragenter", function (e) {
    if (!hasFiles(e)) return;
    dragDepth++;
    setVeilText(dropZoneFor(e.target));
    els.dropVeil.classList.add("is-active");
  });
  window.addEventListener("dragover", function (e) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    setVeilText(dropZoneFor(e.target));
    els.dropVeil.classList.add("is-active");
  });
  window.addEventListener("dragleave", function (e) {
    if (!hasFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) els.dropVeil.classList.remove("is-active");
  });
  window.addEventListener("drop", function (e) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    els.dropVeil.classList.remove("is-active");
    var files = e.dataTransfer && e.dataTransfer.files ? Array.prototype.slice.call(e.dataTransfer.files) : [];
    handleDroppedFiles(files, dropZoneFor(e.target));
  });
  window.addEventListener("dragend", function () {
    dragDepth = 0;
    els.dropVeil.classList.remove("is-active");
  });
  window.addEventListener("blur", function () {
    dragDepth = 0;
    els.dropVeil.classList.remove("is-active");
  });

  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    var tag = t && t.tagName ? t.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable)) return;
    if (e.code === "Space" || e.key === " ") {
      if (t && t.closest && t.closest("button, a, [role='button']")) return;
      e.preventDefault();
      togglePlay();
    } else if (e.key === "f" || e.key === "F") {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if (els.sceneModal && !els.sceneModal.hidden) return;
      e.preventDefault();
      stepScene(e.key === "ArrowLeft" ? -1 : 1);
    }
  });

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) resetAutoClock();
  });

  window.addEventListener("beforeunload", function (e) {
    if (state.recording) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  stage.onSceneChange = handleSceneChange;
  applyOptions();
  updateCenterUI();
  syncOptionUi();

  els.durationOut.textContent = state.duration.toFixed(1) + "s";
  els.loopCheck.checked = state.loop;
  if (els.exportResSelect) els.exportResSelect.value = state.exportQuality;
  if (els.exportFpsSelect) els.exportFpsSelect.value = String(state.exportFps);
  updateExportInfo();
  applyVolume();
  els.musicTag.textContent = "未载入";
  els.hudTitle.textContent = "音乐可视化";

  (function initScenes() {
    state.scenes = [];
    state.activeSceneId = null;
    stage.setScenes(state.scenes);
    stage.setSceneImmediate(null);
    renderSceneStrip();
    resetAutoClock();
    updateAutoHint();
  })();
  setInterval(autoTick, 180);

  window.MusicVizApp = {
    state: state,
    stage: stage,
    toast: toast,
    loadAudioFile: loadAudioFile,
    loadCenterFile: loadCenterFile,
    addBackgroundFiles: addBackgroundFiles,
    removeScene: removeScene,
    resetAutoClock: resetAutoClock,
    openSceneSettings: openSceneSettings,
    saveSceneSettings: saveSceneSettings,
    clearSceneSettings: clearSceneSettings,
    setStageRatio: setStageRatio,
    scheduledScenes: scheduledScenes,
    sceneEffect: sceneEffect,
    sceneDuration: sceneDuration,
    formatCueTime: formatCueTime,
    parseCueToken: parseCueToken
  };
})();
