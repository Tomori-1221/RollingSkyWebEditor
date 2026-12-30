(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  var els = {
    dropzone: $("dropzone"), fileInput: $("fileInput"), pickBtn: $("pickBtn"),
    fileBar: $("fileBar"), fileName: $("fileName"), fileInfo: $("fileInfo"),
    changeBtn: $("changeBtn"), errorLine: $("errorLine"),
    workspace: $("workspace"),
    waveWrap: $("waveWrap"), waveCanvas: $("waveCanvas"), waveTip: $("waveTip"), waveEmpty: $("waveEmpty"),
    playBtn: $("playBtn"), playIcon: $("playIcon"), playLabel: $("playLabel"), restartBtn: $("restartBtn"),
    curTime: $("curTime"), durTime: $("durTime"), rateSelect: $("rateSelect"), loopCheck: $("loopCheck"),
    zoomOutBtn: $("zoomOutBtn"), zoomInBtn: $("zoomInBtn"), zoomFitBtn: $("zoomFitBtn"),
    beatTbody: $("beatTbody"), tableEmpty: $("tableEmpty"), tableScroll: $("tableScroll"),
    tableSummary: $("tableSummary"), copyTableBtn: $("copyTableBtn"), csvBtn: $("csvBtn"), jsonBtn: $("jsonBtn"),
    tempoState: $("tempoState"), bpmValue: $("bpmValue"), beatDots: $("beatDots"),
    tempoHint: $("tempoHint"), halfBtn: $("halfBtn"), doubleBtn: $("doubleBtn"),
    bpmInput: $("bpmInput"), applyBpmBtn: $("applyBpmBtn"), tapBtn: $("tapBtn"), tapHint: $("tapHint"),
    offsetInput: $("offsetInput"), beatsPerBar: $("beatsPerBar"),
    offsetMinus: $("offsetMinus"), offsetPlus: $("offsetPlus"), alignBtn: $("alignBtn"), setFromPosBtn: $("setFromPosBtn"),
    startRowInput: $("startRowInput"), rowsPerSecInput: $("rowsPerSecInput"), rowHint: $("rowHint"),
    ballSpeedInput: $("ballSpeedInput"), applySpeedBtn: $("applySpeedBtn"), speedHint: $("speedHint"),
    pickLevelBtn: $("pickLevelBtn"), levelFileInput: $("levelFileInput"), levelState: $("levelState"),
    levelMeta: $("levelMeta"), clearLevelBtn: $("clearLevelBtn"), levelBody: $("levelBody"),
    onlyOffCheck: $("onlyOffCheck"), syncTolInput: $("syncTolInput"), syncSummary: $("syncSummary"),
    syncTbody: $("syncTbody"), syncEmpty: $("syncEmpty"), syncWrap: $("syncWrap"),
    markEvery: $("markEvery"), skelHint: $("skelHint"),
    exportSkeletonBtn: $("exportSkeletonBtn"), exportSkeletonCsvBtn: $("exportSkeletonCsvBtn"),
    copySkeletonBtn: $("copySkeletonBtn"),
    toast: $("toast"), audioEl: $("audioEl")
  };

  var VIEW_BEATS = "beats";
  var VIEW_BARS = "bars";
  var MAX_ROWS = 4000;
  var MAX_BARS = 2000;
  var MIN_SPAN = 1.5;
  var AUDIO_RE = /\.(mp3|wav|m4a|aac|ogg|flac|webm)$/i;

  var state = {
    file: null, url: null, buffer: null, peaks: null, duration: 0,
    ready: false, analyzing: false, loadToken: 0,
    bpm: 120, detectedBpm: 120, offset: 0, confidence: 0, autoDetected: false,
    beatsPerBar: 4, view: VIEW_BEATS, startRow: 2, rowsPerSec: 7.25625, ballSpeed: 0.825,
    viewStart: 0, viewEnd: 0,
    flux: null, frameRate: 0, frameOffset: 0,
    playing: false, currentRow: null, currentDot: -1,
    dragging: false, cssW: 0, cssH: 0, dpr: 1, palette: {},
    taps: [], tapTimer: 0, toastTimer: 0, rafId: 0,
    level: null, levelToken: 0, syncTol: 0.09, syncOnlyOff: false, markEvery: "1", skeleton: null
  };

  var MAX_SKEL_ROWS = 20000;
  var MAX_SYNC_DISPLAY = 400;
  var tileDataPromise = null;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function period() { return 60 / state.bpm; }

  function rowAt(t) { return Math.round(state.startRow + t * state.rowsPerSec); }

  function rowsPerSecOfSpeed(speed) { return 3.75 + 4.25 * speed; }

  function speedOfRowsPerSec(rps) { return (rps - 3.75) / 4.25; }

  function fmtNum(v) {
    var n = Math.round(v * 100000) / 100000;
    return String(n);
  }

  function fmtSpeed(v) {
    var n = Math.round(v * 1000000) / 1000000;
    return String(n);
  }

  function fmtTime(sec, longForm) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var whole = Math.floor(sec);
    var mm = Math.floor(whole / 60);
    var ss = whole % 60;
    var base = (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
    if (longForm) return base;
    var tenth = Math.floor((sec - whole) * 10 + 1e-6);
    return base + "." + tenth;
  }

  function fmtSize(bytes) {
    if (!isFinite(bytes) || bytes <= 0) return "0 KB";
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(2) + " MB";
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  function showError(msg) {
    els.errorLine.textContent = msg;
    els.errorLine.hidden = false;
  }

  function hideError() {
    els.errorLine.hidden = true;
    els.errorLine.textContent = "";
  }

  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-show");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { els.toast.classList.remove("is-show"); }, 1900);
  }

  function updatePalette() {
    var cs = getComputedStyle(document.documentElement);
    function v(name, fallback) {
      var x = cs.getPropertyValue(name).trim();
      return x || fallback;
    }
    state.palette = {
      accent: v("--accent", "#6f8cff"),
      line: v("--line", "#333"),
      ink2: v("--ink-2", "#a8a8a8"),
      surface: v("--surface", "#1c1c1c"),
      field: v("--field", "#222"),
      ok: v("--ok", "#4caf7d"),
      warn: v("--warn", "#e6b366")
    };
  }

  function beatRows() {
    var rows = [];
    var p = period();
    if (!(p > 0) || !(state.duration > 0)) return { rows: rows, truncated: false };
    var k = 0;
    var t = state.offset;
    var truncated = false;
    while (t <= state.duration + 1e-6) {
      if (k >= MAX_ROWS) { truncated = true; break; }
      var beat = (k % state.beatsPerBar) + 1;
      rows.push({
        k: k, bar: Math.floor(k / state.beatsPerBar) + 1, beat: beat,
        t: t, row: rowAt(t), downbeat: beat === 1
      });
      k++;
      t = state.offset + k * p;
    }
    return { rows: rows, truncated: truncated };
  }

  function barRows() {
    var rows = [];
    var p = period() * state.beatsPerBar;
    if (!(p > 0) || !(state.duration > 0)) return { rows: rows, truncated: false };
    var j = 0;
    var t = state.offset;
    var truncated = false;
    while (t <= state.duration + 1e-6) {
      if (j >= MAX_BARS) { truncated = true; break; }
      rows.push({ k: j, bar: j + 1, beat: 1, t: t, row: rowAt(t), downbeat: true });
      j++;
      t = state.offset + j * p;
    }
    return { rows: rows, truncated: truncated };
  }

  function currentRows() {
    return state.view === VIEW_BARS ? barRows() : beatRows();
  }

  function rebuildDotsIfNeeded() {
    if (els.beatDots.children.length === state.beatsPerBar) return;
    var html = "";
    for (var i = 0; i < state.beatsPerBar; i++) {
      html += '<span class="dot' + (i === 0 ? " is-downbeat" : "") + '"></span>';
    }
    els.beatDots.innerHTML = html;
    state.currentDot = -1;
  }

  function updateCurrentBeat(force) {
    if (!state.ready) {
      var stale = els.beatTbody.querySelector("tr.is-current");
      if (stale) stale.classList.remove("is-current");
      var dots0 = els.beatDots.children;
      for (var d = 0; d < dots0.length; d++) dots0[d].classList.remove("is-active");
      state.currentRow = null;
      state.currentDot = -1;
      return;
    }
    var t = clamp(els.audioEl.currentTime || 0, 0, state.duration || 0);
    var p = period();
    var idx = -1;
    if (t >= state.offset - 1e-4) idx = Math.floor((t - state.offset) / p + 1e-6);
    var rowIdx = idx >= 0 ? (state.view === VIEW_BARS ? Math.floor(idx / state.beatsPerBar) : idx) : -1;
    var activeDot = idx >= 0 ? idx % state.beatsPerBar : -1;
    if (!force && rowIdx === state.currentRow && activeDot === state.currentDot) return;
    state.currentRow = rowIdx;
    state.currentDot = activeDot;
    var prev = els.beatTbody.querySelector("tr.is-current");
    if (prev) prev.classList.remove("is-current");
    if (rowIdx >= 0 && rowIdx < els.beatTbody.children.length) {
      els.beatTbody.children[rowIdx].classList.add("is-current");
    }
    var dots = els.beatDots.children;
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.toggle("is-active", i === activeDot);
    }
  }

  function renderTempo() {
    var p = period();
    els.bpmValue.textContent = state.bpm.toFixed(2);
    els.bpmValue.classList.remove("is-empty");
    if (document.activeElement !== els.bpmInput) els.bpmInput.value = state.bpm.toFixed(2);
    if (document.activeElement !== els.offsetInput) els.offsetInput.value = state.offset.toFixed(3);
    if (document.activeElement !== els.startRowInput) els.startRowInput.value = String(state.startRow);
    if (document.activeElement !== els.rowsPerSecInput) els.rowsPerSecInput.value = String(state.rowsPerSec);
    if (document.activeElement !== els.ballSpeedInput) {
      els.ballSpeedInput.value = state.ballSpeed == null ? "" : fmtSpeed(state.ballSpeed);
    }
    if (els.beatsPerBar.value !== String(state.beatsPerBar)) els.beatsPerBar.value = String(state.beatsPerBar);
    rebuildDotsIfNeeded();
    els.tempoState.textContent = state.autoDetected ? "自动检测" : "手动";
    els.tempoState.className = "state-tag " + (state.autoDetected ? "is-auto" : "is-manual");
    var hint;
    if (state.autoDetected) {
      hint = "置信度 " + Math.round(state.confidence * 100) + "% · 每拍 " + p.toFixed(3) + " s";
      if (state.duration > 180.5) hint += " · 检测取前 180 秒";
    } else {
      hint = "手动设定 · 每拍 " + p.toFixed(3) + " s";
    }
    els.tempoHint.textContent = hint;
    els.rowHint.textContent = "行号 = round(" + fmtNum(state.startRow) + " + 秒 × " + fmtNum(state.rowsPerSec) + ") · 首拍 → 第 " + rowAt(state.offset) + " 行";
    if (state.ballSpeed == null) {
      els.speedHint.textContent = "每秒行数低于原版下限 3.75，无法反推球速。";
    } else {
      els.speedHint.textContent = "3.75 + 4.25 × " + fmtSpeed(state.ballSpeed) + " = " + fmtNum(state.rowsPerSec) +
        " 行/秒 · 每行 " + (1 / state.rowsPerSec).toFixed(3) + " s";
    }
    renderLevel();
  }

  function renderTable() {
    var data = currentRows();
    var rows = data.rows;
    state.currentRow = null;
    if (!rows.length) {
      els.beatTbody.innerHTML = "";
      els.tableEmpty.hidden = false;
      els.tableEmpty.textContent = state.offset > state.duration + 1e-6 ? "首拍偏移超出音频时长。" : "没有可显示的拍点。";
      els.tableSummary.textContent = "—";
      updateCurrentBeat(true);
      return;
    }
    els.tableEmpty.hidden = true;
    var html = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      html.push(
        "<tr" + (r.downbeat ? ' class="is-downbeat"' : "") + ' data-time="' + r.t.toFixed(4) + '">' +
        "<td>" + (r.k + 1) + "</td>" +
        "<td>" + r.bar + "</td>" +
        "<td>" + (state.view === VIEW_BARS ? ("1–" + state.beatsPerBar) : r.beat) + "</td>" +
        "<td>" + r.t.toFixed(3) + "</td>" +
        "<td>" + r.row + "</td>" +
        "</tr>"
      );
    }
    els.beatTbody.innerHTML = html.join("");
    var p = period();
    if (state.view === VIEW_BEATS) {
      var bars = Math.floor(rows[rows.length - 1].k / state.beatsPerBar) + 1;
      els.tableSummary.textContent = "共 " + rows.length + " 拍 · " + bars + " 小节 · 每拍 " + p.toFixed(3) + " s" + (data.truncated ? " · 仅显示前 " + MAX_ROWS + " 拍" : "");
    } else {
      els.tableSummary.textContent = "共 " + rows.length + " 小节 · 每小节 " + state.beatsPerBar + " 拍 · 每小节 " + (p * state.beatsPerBar).toFixed(3) + " s" + (data.truncated ? " · 仅显示前 " + MAX_BARS + " 小节" : "");
    }
    updateCurrentBeat(true);
  }

  function draw() {
    if (!state.cssW || !state.cssH) return;
    var canvas = els.waveCanvas;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    var w = state.cssW;
    var h = state.cssH;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var pal = state.palette;
    var mid = h / 2;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = pal.line || "#333";
    ctx.fillRect(0, mid, w, 1);
    ctx.globalAlpha = 1;
    if (!state.ready || !state.peaks) return;
    var span = state.viewEnd - state.viewStart;
    if (!(span > 0)) return;
    var peaks = state.peaks;
    var buckets = peaks.buckets;
    var amp = h * 0.42;
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = 0.55;
    for (var x = 0; x < w; x++) {
      var t0 = state.viewStart + (x / w) * span;
      var t1 = state.viewStart + ((x + 1) / w) * span;
      var b0 = Math.max(0, Math.floor((t0 / state.duration) * buckets));
      var b1 = Math.min(buckets, Math.max(b0 + 1, Math.ceil((t1 / state.duration) * buckets)));
      var mn = 0;
      var mx = 0;
      var loud = false;
      for (var b = b0; b < b1; b++) {
        var lo = peaks.min[b];
        var hi = peaks.max[b];
        if (lo < mn) mn = lo;
        if (hi > mx) mx = hi;
        if (hi > 1e-4 || lo < -1e-4) loud = true;
      }
      if (!loud) continue;
      var y0 = mid - mx * amp;
      var y1 = mid - mn * amp;
      if (y1 - y0 < 0.8) y1 = y0 + 0.8;
      ctx.fillRect(x, y0, 1, y1 - y0);
    }
    ctx.globalAlpha = 1;
    var p = period();
    if (p > 0) {
      var kStart = Math.max(0, Math.ceil((state.viewStart - state.offset) / p - 1e-6));
      var kEnd = Math.floor((state.viewEnd - state.offset) / p + 1e-6);
      var barPx = ((p * state.beatsPerBar) / span) * w;
      var showLabels = barPx > 36;
      ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textBaseline = "top";
      for (var k = kStart; k <= kEnd; k++) {
        var tb = state.offset + k * p;
        if (tb < 0 || tb > state.duration + 1e-6) continue;
        var xb = ((tb - state.viewStart) / span) * w;
        var down = k % state.beatsPerBar === 0;
        ctx.fillStyle = pal.accent;
        if (down) {
          ctx.globalAlpha = 0.8;
          ctx.fillRect(xb, 0, 1.5, h);
          if (showLabels) {
            var label = String(Math.floor(k / state.beatsPerBar) + 1);
            if (xb + 5 + ctx.measureText(label).width < w) {
              ctx.globalAlpha = 0.85;
              ctx.fillStyle = pal.ink2;
              ctx.fillText(label, xb + 4, 5);
              ctx.fillStyle = pal.accent;
            }
          }
        } else {
          ctx.globalAlpha = 0.34;
          ctx.fillRect(xb, h * 0.3, 1, h * 0.4);
        }
      }
      ctx.globalAlpha = 1;
    }
    drawLevelRows(ctx, w, h, span, pal);
    var pt = els.audioEl.currentTime || 0;
    if (pt >= state.viewStart && pt <= state.viewEnd) {
      var px = ((pt - state.viewStart) / span) * w;
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 1;
      ctx.fillRect(px - 0.5, 0, 1.5, h);
      ctx.beginPath();
      ctx.moveTo(px - 5, 0);
      ctx.lineTo(px + 5, 0);
      ctx.lineTo(px, 7);
      ctx.closePath();
      ctx.fill();
    }
  }

  function resizeCanvas() {
    var rect = els.waveWrap.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    state.cssW = rect.width;
    state.cssH = rect.height;
    state.dpr = dpr;
    var pw = Math.round(rect.width * dpr);
    var ph = Math.round(rect.height * dpr);
    if (els.waveCanvas.width !== pw) els.waveCanvas.width = pw;
    if (els.waveCanvas.height !== ph) els.waveCanvas.height = ph;
    draw();
  }

  function fitView() {
    if (!(state.duration > 0)) return;
    state.viewStart = 0;
    state.viewEnd = state.duration;
    draw();
  }

  function zoom(factor, anchorT) {
    if (!(state.duration > 0)) return;
    var span = state.viewEnd - state.viewStart;
    if (!(span > 0)) return;
    var minSpan = Math.min(MIN_SPAN, state.duration);
    var newSpan = clamp(span * factor, minSpan, state.duration);
    if (newSpan === span) return;
    var anchor = anchorT == null ? ((els.audioEl.currentTime || 0) >= state.viewStart && (els.audioEl.currentTime || 0) <= state.viewEnd ? els.audioEl.currentTime : state.viewStart + span / 2) : anchorT;
    var frac = clamp((anchor - state.viewStart) / span, 0, 1);
    var start = anchor - frac * newSpan;
    start = clamp(start, 0, Math.max(0, state.duration - newSpan));
    state.viewStart = start;
    state.viewEnd = start + newSpan;
    draw();
  }

  function updatePlayheadUI(follow) {
    var t = clamp(els.audioEl.currentTime || 0, 0, state.duration || 0);
    els.curTime.textContent = fmtTime(t);
    if (follow && state.ready) {
      var span = state.viewEnd - state.viewStart;
      if (span > 0 && span < state.duration - 0.01) {
        if (t >= state.viewEnd || t < state.viewStart) {
          var start = clamp(t - span * 0.04, 0, Math.max(0, state.duration - span));
          state.viewStart = start;
          state.viewEnd = start + span;
        }
      }
    }
    updateCurrentBeat(false);
  }

  function tick() {
    state.rafId = 0;
    if (!state.playing) {
      updatePlayheadUI(false);
      draw();
      return;
    }
    updatePlayheadUI(true);
    draw();
    state.rafId = requestAnimationFrame(tick);
  }

  function startTick() {
    if (!state.rafId) state.rafId = requestAnimationFrame(tick);
  }

  function updatePlayButton() {
    els.playIcon.firstElementChild.setAttribute("d", state.playing ? "M640-200q-33 0-56.5-23.5T560-280v-400q0-33 23.5-56.5T640-760q33 0 56.5 23.5T720-680v400q0 33-23.5 56.5T640-200Zm-320 0q-33 0-56.5-23.5T240-280v-400q0-33 23.5-56.5T320-760q33 0 56.5 23.5T400-680v400q0 33-23.5 56.5T320-200Z" : "M320-273v-414q0-17 12-28.5t28-11.5q5 0 10.5 1.5T381-721l326 207q9 6 13.5 15t4.5 19q0 10-4.5 19T707-446L381-239q-5 3-10.5 4.5T360-233q-16 0-28-11.5T320-273Z");
    els.playLabel.textContent = state.playing ? "暂停" : "播放";
  }

  function pauseAudio() {
    try { els.audioEl.pause(); } catch (e) {}
    state.playing = false;
    updatePlayButton();
  }

  function togglePlay() {
    if (!state.ready) return;
    if (els.audioEl.paused) {
      els.audioEl.playbackRate = parseFloat(els.rateSelect.value) || 1;
      els.audioEl.loop = els.loopCheck.checked;
      var ret = els.audioEl.play();
      if (ret && ret.catch) {
        ret.catch(function () { showError("无法开始播放，请再点一次播放按钮。"); });
      }
    } else {
      els.audioEl.pause();
    }
  }

  function seekTo(t) {
    if (!state.ready) return;
    t = clamp(t, 0, state.duration || 0);
    try { els.audioEl.currentTime = t; } catch (e) {}
    updatePlayheadUI(false);
    draw();
  }

  function showTipAtClient(clientX) {
    if (!state.ready) return;
    var rect = els.waveCanvas.getBoundingClientRect();
    var x = clamp(clientX - rect.left, 0, rect.width);
    var span = state.viewEnd - state.viewStart;
    var t = state.viewStart + (x / rect.width) * span;
    var txt = fmtTime(t) + " · 行 " + rowAt(t);
    if (state.level && state.level.info) {
      var lr = rowAt(t);
      if (lr >= 0 && lr < state.level.info.length) {
        var linf = state.level.info[lr];
        if (linf.names.length) txt += " · " + linf.names.slice(0, 2).join("、") + (linf.names.length > 2 ? "…" : "");
        else if (linf.event) txt += " · 关键行";
      }
    }
    var p = period();
    var k = Math.round((t - state.offset) / p);
    if (k >= 0) {
      var bt = state.offset + k * p;
      if (bt <= state.duration + 1e-6) txt += " · 拍 " + (k + 1) + " @ " + bt.toFixed(2) + "s";
    }
    els.waveTip.textContent = txt;
    els.waveTip.hidden = false;
    els.waveTip.style.left = clamp(x, 80, Math.max(80, rect.width - 80)) + "px";
  }

  function applyBpm(value) {
    var bpm = Number(value);
    if (!isFinite(bpm) || bpm < 30 || bpm > 300) {
      showError("BPM 需在 30 到 300 之间。");
      return false;
    }
    if (!state.ready) return false;
    hideError();
    state.bpm = Math.round(bpm * 100) / 100;
    state.autoDetected = false;
    renderTempo();
    renderTable();
    updateCurrentBeat(true);
    draw();
    return true;
  }

  function applyBallSpeed(value) {
    var speed = Number(value);
    if (!isFinite(speed) || speed <= 0 || speed > 3) {
      showError("球速需在 0 到 3 之间（原版速度百分比，如 0.825）。");
      return false;
    }
    hideError();
    state.ballSpeed = Math.round(speed * 1000000) / 1000000;
    state.rowsPerSec = Math.round(rowsPerSecOfSpeed(state.ballSpeed) * 100000) / 100000;
    return true;
  }

  function applyBallSpeedFromInput(announce) {
    if (!applyBallSpeed(els.ballSpeedInput.value)) return false;
    renderTempo();
    if (state.ready) {
      renderTable();
      updateCurrentBeat(true);
    }
    if (announce) toast("球速 " + fmtSpeed(state.ballSpeed) + " → " + fmtNum(state.rowsPerSec) + " 行/秒");
    return true;
  }

  function applyOffsetValue(value) {
    var v = Number(value);
    if (!isFinite(v)) return;
    v = Math.max(0, v);
    state.offset = Math.round(v * 1000) / 1000;
    renderTempo();
    renderTable();
    updateCurrentBeat(true);
    draw();
  }

  function handleTap() {
    if (!state.ready) return;
    var now = performance.now();
    if (state.taps.length && now - state.taps[state.taps.length - 1] > 2500) state.taps = [];
    state.taps.push(now);
    if (state.taps.length > 12) state.taps.shift();
    els.tapBtn.classList.add("is-tapped");
    clearTimeout(state.tapTimer);
    state.tapTimer = setTimeout(function () { els.tapBtn.classList.remove("is-tapped"); }, 130);
    if (state.taps.length < 2) {
      els.tapHint.textContent = "已按 1 次，继续跟着节拍点按…";
      return;
    }
    var iv = [];
    for (var i = 1; i < state.taps.length; i++) iv.push(state.taps[i] - state.taps[i - 1]);
    iv.sort(function (a, b) { return a - b; });
    var mid = iv.length % 2 ? iv[(iv.length - 1) / 2] : (iv[iv.length / 2 - 1] + iv[iv.length / 2]) / 2;
    var bpm = 60000 / mid;
    if (!isFinite(bpm) || bpm < 30 || bpm > 300) {
      els.tapHint.textContent = "节奏过快或过慢，请保持均匀点按。";
      return;
    }
    state.bpm = Math.round(bpm * 100) / 100;
    state.autoDetected = false;
    els.tapHint.textContent = "已按 " + state.taps.length + " 次 · 约 " + state.bpm.toFixed(2) + " BPM";
    hideError();
    renderTempo();
    renderTable();
    updateCurrentBeat(true);
    draw();
  }

  function escHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function rowTimeOf(row) { return (row - state.startRow) / state.rowsPerSec; }

  function nearestBeatInfo(t) {
    var p = period();
    if (!(p > 0)) return null;
    var k = Math.round((t - state.offset) / p);
    if (k < 0) k = 0;
    var bt = state.offset + k * p;
    return { k: k, time: bt, delta: t - bt };
  }

  function getTileData() {
    try {
      if (typeof obstacledat !== "undefined" && obstacledat && obstacledat.obstacles) return obstacledat;
    } catch (e) {}
    return null;
  }

  function ensureTileData() {
    if (getTileData()) return Promise.resolve(true);
    if (tileDataPromise) return tileDataPromise;
    tileDataPromise = new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = "../Level_Editor/rsdata.js";
      s.async = true;
      s.onload = function () { resolve(!!getTileData()); };
      s.onerror = function () { tileDataPromise = null; resolve(false); };
      document.head.appendChild(s);
    });
    return tileDataPromise;
  }

  function tileMeta(id) {
    var data = getTileData();
    if (!id || !data) return null;
    var t = data.obstacles[id];
    return t || null;
  }

  function typeKeyOf(id) {
    if (!id) return null;
    var t = tileMeta(id);
    if (!t) return "other";
    var gt = t.geotype;
    if (gt === 0) return "ground";
    if (gt === 1) return "jump";
    if (gt === 2) return "item";
    if (gt === 4 || gt === 5 || gt === 11 || gt === 13) return "hazard";
    if (gt === 12) return "bean";
    return "other";
  }

  function parseLevelText(text) {
    var src = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    var lines = src.split("\n");
    var rows = [];
    var ignored = 0;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (line.charAt(0) === "[" || line.charAt(0) === "#") continue;
      if (line.indexOf("=") >= 0) continue;
      var parts = line.split(",");
      var nums = [];
      var ok = true;
      for (var j = 0; j < parts.length; j++) {
        var part = parts[j].trim();
        if (part === "") continue;
        if (!/^-?\d+$/.test(part)) { ok = false; break; }
        nums.push(parseInt(part, 10));
      }
      if (!ok || nums.length < 5) { ignored++; continue; }
      rows.push(nums.slice(0, 5));
    }
    if (!rows.length) return { ok: false, reason: "没有找到关卡数据行（每行需要 5 个地编数值，0 表示空）。" };
    return { ok: true, rows: rows, ignored: ignored };
  }

  function readTextFile(file) {
    if (file.text) return file.text();
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(reader.error || new Error("read error")); };
      reader.readAsText(file, "utf-8");
    });
  }

  function buildLevelInfo() {
    var lv = state.level;
    if (!lv) return;
    var hasData = !!getTileData();
    var info = [];
    var total = { jump: 0, hazard: 0, item: 0, bean: 0, ground: 0, other: 0 };
    for (var r = 0; r < lv.rows.length; r++) {
      var row = lv.rows[r];
      var cats = { jump: 0, hazard: 0, item: 0, bean: 0, ground: 0, other: 0 };
      var names = [];
      var seen = {};
      var anyTile = false;
      for (var c = 0; c < row.length; c++) {
        var id = row[c];
        if (!id) continue;
        anyTile = true;
        var key = typeKeyOf(id) || "other";
        cats[key]++;
        total[key]++;
        if (key !== "ground" && key !== "other") {
          var meta = tileMeta(id);
          var nm = meta && meta.name ? meta.name : ("Tile " + id);
          if (!seen[nm]) { seen[nm] = 1; names.push(nm); }
        }
      }
      var isEvent = hasData ? (cats.jump + cats.hazard > 0) : anyTile;
      if (!hasData && anyTile) names.push("未识别物件");
      info.push({ row: r, cats: cats, names: names, event: isEvent });
    }
    lv.info = info;
    lv.total = total;
    lv.hasTileData = hasData;
    lv.ignored = lv.ignored || 0;
  }

  function buildSyncData() {
    var lv = state.level;
    var out = { rows: [], total: 0, on: 0, off: 0, outside: 0, shown: 0, truncated: false };
    if (!lv || !lv.info || !state.ready) return out;
    var dur = state.duration;
    var tol = state.syncTol;
    var html = [];
    for (var r = 0; r < lv.info.length; r++) {
      var inf = lv.info[r];
      if (!inf.event) continue;
      var t = rowTimeOf(r);
      if (t < 0) continue;
      if (t > dur + 0.05) { out.outside++; continue; }
      out.total++;
      var nb = nearestBeatInfo(t);
      var delta = nb ? (t - nb.time) : 0;
      var on = nb ? Math.abs(delta) <= tol + 1e-9 : false;
      if (on) out.on++; else out.off++;
      if (state.syncOnlyOff && on) continue;
      if (out.shown >= MAX_SYNC_DISPLAY) { out.truncated = true; continue; }
      out.shown++;
      out.rows.push({ row: r, t: t, delta: delta, on: on, beat: nb ? nb.k + 1 : 0, beatTime: nb ? nb.time : 0, names: inf.names });
    }
    return out;
  }

  function renderSync() {
    var lv = state.level;
    if (!lv) return;
    if (!state.ready) {
      els.syncSummary.textContent = "载入音频后开始对轴检查。";
      els.syncTbody.innerHTML = "";
      els.syncEmpty.hidden = true;
      return;
    }
    var data = buildSyncData();
    var html = [];
    for (var i = 0; i < data.rows.length; i++) {
      var s = data.rows[i];
      var dev = Math.round(s.delta * 1000);
      var names = s.names.length ? s.names.join("、") : "—";
      html.push(
        '<tr data-time="' + s.t.toFixed(4) + '" data-row="' + s.row + '">' +
        "<td>" + s.row + "</td>" +
        "<td>" + s.t.toFixed(3) + "</td>" +
        "<td>" + escHtml(names) + "</td>" +
        '<td title="拍点 ' + s.beatTime.toFixed(3) + ' s">' + s.beat + "</td>" +
        '<td class="' + (s.on ? "dev-ok" : "dev-warn") + '">' + (dev > 0 ? "+" : "") + dev + " ms</td>" +
        '<td><span class="st ' + (s.on ? "st-ok" : "st-warn") + '">' + (s.on ? "踩点" : "偏离") + "</span></td>" +
        "</tr>"
      );
    }
    els.syncTbody.innerHTML = html.join("");
    if (!data.rows.length) {
      els.syncEmpty.hidden = false;
      if (!data.total) {
        els.syncEmpty.textContent = data.outside ? "关键行都在音频结束之后，没有可检查的行。" : "这个关卡没有障碍 / 跳跃行。";
      } else {
        els.syncEmpty.textContent = "全部踩点，没有偏离的行。";
      }
    } else {
      els.syncEmpty.hidden = true;
    }
    var txt;
    if (!data.total) {
      txt = data.outside
        ? "共 0 个可检查的障碍 / 跳跃行（" + data.outside + " 行在音频结束之后）。"
        : "这个关卡没有障碍 / 跳跃行。";
    } else {
      txt = "共 <strong>" + data.total + "</strong> 个障碍 / 跳跃行：<span class=\"ok\">" + data.on + " 踩点</span> · <span class=\"warn\">" +
        data.off + " 偏离</span>（容差 ±" + Math.round(state.syncTol * 1000) + " ms）";
      if (data.outside) txt += " · " + data.outside + " 行在音频结束之后未计入";
      if (data.truncated) txt += " · 仅显示前 " + MAX_SYNC_DISPLAY + " 行";
    }
    els.syncSummary.innerHTML = txt;
  }

  function buildSkeleton() {
    var out = { rows: [], markers: [], totalRows: 0, truncated: false, ready: false, skipped: 0 };
    if (!state.ready || !state.level) return out;
    var rps = state.rowsPerSec;
    if (!(rps > 0) || !(state.duration > 0)) return out;
    out.ready = true;
    var total = Math.max(1, Math.ceil(state.startRow + state.duration * rps) + 1);
    if (total > MAX_SKEL_ROWS) { total = MAX_SKEL_ROWS; out.truncated = true; }
    out.totalRows = total;
    var step = state.markEvery === "bar" ? state.beatsPerBar : (parseInt(state.markEvery, 10) || 1);
    var data = beatRows();
    var used = {};
    out.skipped = data.rows.length;
    for (var i = 0; i < data.rows.length; i++) {
      var b = data.rows[i];
      if (b.k % step !== 0) continue;
      var row = rowAt(b.t);
      if (row < 0) row = 0;
      if (row >= total) continue;
      var reach = rowTimeOf(row);
      var delta = reach - b.t;
      var m = { beat: b.k + 1, bar: b.bar, beatInBar: b.beat, beatTime: b.t, row: row, reach: reach, delta: delta };
      if (used[row] == null) { used[row] = out.markers.length; out.markers.push(m); }
      else if (Math.abs(delta) < Math.abs(out.markers[used[row]].delta)) out.markers[used[row]] = m;
    }
    out.markers.sort(function (a, b) { return a.row - b.row; });
    return out;
  }

  function renderSkeleton() {
    var lv = state.level;
    if (!lv) return;
    var sk = buildSkeleton();
    state.skeleton = sk;
    if (!sk.ready) {
      els.skelHint.textContent = "载入音频后生成骨架。";
    } else {
      var rowsPreview = sk.markers.slice(0, 8).map(function (m) { return m.row; }).join(", ");
      if (sk.markers.length > 8) rowsPreview += ", …";
      var txt = "共 <strong>" + sk.totalRows + "</strong> 行 · 标记行 <strong>" + sk.markers.length + "</strong> 个";
      if (sk.markers.length) txt += "（" + rowsPreview + "）";
      if (sk.truncated) txt += " · 超过 " + MAX_SKEL_ROWS + " 行，已截断";
      els.skelHint.innerHTML = txt;
    }
    var hasMarkers = sk.ready && sk.markers.length > 0;
    els.exportSkeletonBtn.disabled = !sk.ready;
    els.exportSkeletonCsvBtn.disabled = !hasMarkers;
    els.copySkeletonBtn.disabled = !hasMarkers;
  }

  function levelBase() {
    var name = state.level && state.level.name ? state.level.name : "level";
    return name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 60) || "level";
  }

  function skeletonText(sk) {
    var lines = [];
    lines.push("[header]");
    lines.push("width=5");
    lines.push("height=" + sk.totalRows);
    lines.push("tilewidth=64");
    lines.push("tileheight=64");
    lines.push("orientation=orthogonal");
    lines.push("");
    lines.push("[tilesets]");
    lines.push("tileset=../tileset/tileset01.png,64,64,0,0");
    lines.push("");
    lines.push("[layer]");
    lines.push("type=Level");
    lines.push("data=");
    var markerAt = {};
    for (var i = 0; i < sk.markers.length; i++) markerAt[sk.markers[i].row] = true;
    for (var r = 0; r < sk.totalRows; r++) {
      lines.push(markerAt[r] ? "1,1,2,1,1" : "1,1,1,1,1");
    }
    return lines.join("\n") + "\n";
  }

  function skeletonRows(sk) {
    return sk.markers.map(function (m) {
      return [m.beat, m.bar, m.beatInBar, m.beatTime.toFixed(3), m.row, m.reach.toFixed(3), (m.delta * 1000).toFixed(1)];
    });
  }

  var SKEL_CSV_HEADER = ["拍#", "小节", "拍", "拍点(s)", "标记行", "行起点(s)", "误差(ms)"];

  function renderLevel() {
    var lv = state.level;
    els.clearLevelBtn.hidden = !lv;
    if (!lv) {
      els.levelState.textContent = "未载入关卡";
      els.levelState.className = "state-tag";
      els.levelMeta.innerHTML = "<span>载入关卡文件后，会在波形上标出障碍 / 跳跃所在的行，并生成踩拍骨架。</span>";
      els.levelBody.hidden = true;
      draw();
      return;
    }
    els.levelBody.hidden = false;
    if (!lv.info) {
      els.levelState.textContent = "解析中";
      els.levelState.className = "state-tag is-busy";
      els.levelMeta.innerHTML = "<strong>" + escHtml(lv.name) + "</strong> · 正在识别物件…";
    } else if (!lv.hasTileData) {
      els.levelState.textContent = "未识别物件";
      els.levelState.className = "state-tag";
      els.levelMeta.innerHTML = "<strong>" + escHtml(lv.name) + "</strong> · " + lv.rowCount + " 行 · 未能加载物件数据（rsdata.js），无法区分障碍与装饰，按所有非空行检查。";
    } else {
      els.levelState.textContent = "已载入";
      els.levelState.className = "state-tag is-auto";
      var t = lv.total;
      var parts = [lv.rowCount + " 行", "跳跃 " + t.jump, "障碍 " + t.hazard, "拾取 " + t.item];
      if (t.bean) parts.push("玩法物件 " + t.bean);
      if (lv.ignored) parts.push("忽略 " + lv.ignored + " 行");
      els.levelMeta.innerHTML = "<strong>" + escHtml(lv.name) + "</strong> · " + parts.join(" · ");
    }
    renderSync();
    renderSkeleton();
    draw();
  }

  function loadLevelFile(file) {
    if (!file) return;
    if (!/\.(txt|tmx)$/i.test(file.name || "") && file.type !== "text/plain") {
      showError("请选择关卡文本文件（.txt）。");
      return;
    }
    hideError();
    var token = ++state.levelToken;
    readTextFile(file).then(function (text) {
      if (token !== state.levelToken) return;
      var parsed = parseLevelText(text);
      if (!parsed.ok) {
        showError(parsed.reason);
        return;
      }
      state.level = {
        name: file.name || "level.txt",
        rows: parsed.rows,
        rowCount: parsed.rows.length,
        ignored: parsed.ignored,
        info: null,
        total: null,
        hasTileData: false
      };
      state.skeleton = null;
      renderLevel();
      ensureTileData().then(function () {
        if (token !== state.levelToken || !state.level) return;
        buildLevelInfo();
        renderLevel();
        if (!getTileData()) toast("未加载到物件数据，已按所有非空行检查");
      });
    }).catch(function () {
      if (token === state.levelToken) showError("读取关卡文件失败，请重试。");
    });
  }

  function clearLevel() {
    state.levelToken++;
    state.level = null;
    state.skeleton = null;
    els.levelFileInput.value = "";
    renderLevel();
    toast("已清除关卡");
  }

  function drawLevelRows(ctx, w, h, span, pal) {
    var lv = state.level;
    if (!lv || !lv.info || !state.ready || !(state.rowsPerSec > 0) || !(span > 0)) return;
    var rps = state.rowsPerSec;
    var rowPx = (w * (1 / rps)) / span;
    var rStart = Math.max(0, Math.floor(state.startRow + state.viewStart * rps) - 1);
    var rEnd = Math.min(lv.info.length - 1, Math.ceil(state.startRow + state.viewEnd * rps) + 1);
    if (rEnd < rStart) return;
    var r, rInfo, tr, xr;
    ctx.save();
    var step = rowPx >= 3 ? 1 : Math.max(1, Math.ceil(3 / Math.max(rowPx, 0.01)));
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = pal.ink2 || "#999";
    for (r = rStart; r <= rEnd; r += step) {
      if (lv.info[r].event) continue;
      tr = rowTimeOf(r);
      xr = ((tr - state.viewStart) / span) * w;
      if (xr < 0 || xr > w) continue;
      ctx.fillRect(xr, h - 4, 1, 3);
    }
    var events = 0;
    for (r = rStart; r <= rEnd; r++) if (lv.info[r].event) events++;
    var evStep = 1;
    if (events > 0 && rowPx < 2.4) evStep = Math.max(1, Math.ceil(2.4 / Math.max(rowPx, 0.01)));
    var tol = state.syncTol;
    var shown = 0;
    for (r = rStart; r <= rEnd; r++) {
      rInfo = lv.info[r];
      if (!rInfo.event) continue;
      if (evStep > 1 && (shown++ % evStep) !== 0) continue;
      tr = rowTimeOf(r);
      xr = ((tr - state.viewStart) / span) * w;
      if (xr < -1 || xr > w + 1) continue;
      var nb = nearestBeatInfo(tr);
      var on = nb && Math.abs(tr - nb.time) <= tol + 1e-9;
      ctx.fillStyle = on ? (pal.ok || "#4caf7d") : (pal.warn || "#e6b366");
      ctx.globalAlpha = 0.28;
      ctx.fillRect(xr, 0, 1, h);
      ctx.globalAlpha = 0.95;
      ctx.fillRect(xr - 0.5, h - 7, 2, 6);
    }
    ctx.restore();
  }

  function readArrayBuffer(file) {
    if (file.arrayBuffer) return file.arrayBuffer();
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error || new Error("read error")); };
      reader.readAsArrayBuffer(file);
    });
  }

  function decodeAudio(ctx, data) {
    return new Promise(function (resolve, reject) {
      var done = false;
      function ok(b) { if (!done) { done = true; resolve(b); } }
      function no(e) { if (!done) { done = true; reject(e || new Error("decode error")); } }
      try {
        var ret = ctx.decodeAudioData(data, ok, no);
        if (ret && typeof ret.then === "function") ret.then(ok, no);
      } catch (e) {
        no(e);
      }
    });
  }

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function buildPeaks(buffer, buckets) {
    var ch0 = buffer.getChannelData(0);
    var ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
    var n = ch0.length;
    var mins = new Float32Array(buckets);
    var maxs = new Float32Array(buckets);
    var per = n / buckets;
    for (var b = 0; b < buckets; b++) {
      var start = Math.floor(b * per);
      var end = Math.min(n, Math.max(start + 1, Math.floor((b + 1) * per)));
      var step = Math.max(1, Math.floor((end - start) / 1500));
      var mn = 1;
      var mx = -1;
      for (var i = start; i < end; i += step) {
        var v = ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i];
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      if (mn > mx) { mn = 0; mx = 0; }
      mins[b] = mn;
      maxs[b] = mx;
    }
    return { buckets: buckets, min: mins, max: maxs };
  }

  function failLoad(token, msg) {
    if (token !== state.loadToken) return;
    state.analyzing = false;
    state.ready = false;
    state.buffer = null;
    state.peaks = null;
    pauseAudio();
    if (state.url) {
      URL.revokeObjectURL(state.url);
      state.url = null;
    }
    state.file = null;
    try {
      els.audioEl.removeAttribute("src");
      els.audioEl.load();
    } catch (e) {}
    els.workspace.hidden = true;
    els.fileBar.hidden = true;
    els.waveEmpty.hidden = true;
    els.bpmValue.textContent = "—";
    els.bpmValue.classList.add("is-empty");
    els.tempoState.textContent = "等待音频";
    els.tempoState.className = "state-tag";
    els.tempoHint.textContent = "载入音频后自动分析速度与首拍位置。";
    showError(msg);
  }

  async function loadBytesAndDecode(file, token) {
    var data;
    try {
      data = await readArrayBuffer(file);
    } catch (e) {
      failLoad(token, "读取文件失败，请重试。");
      return;
    }
    if (token !== state.loadToken) return;
    if (!window.RSBeatAnalyzer) {
      failLoad(token, "分析模块未加载，请刷新页面后重试。");
      return;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      failLoad(token, "当前浏览器不支持 Web Audio，无法解码音频。");
      return;
    }
    var ctx = new AC();
    var buffer;
    try {
      buffer = await decodeAudio(ctx, data);
    } catch (e) {
      failLoad(token, "无法解码这个音频文件，请换一个文件或转换为 MP3 / WAV 后再试。");
      return;
    } finally {
      try { if (ctx.close) ctx.close(); } catch (e) {}
    }
    if (token !== state.loadToken) return;
    if (!buffer || !(buffer.duration > 0)) {
      failLoad(token, "音频内容为空，无法分析。");
      return;
    }
    state.buffer = buffer;
    state.duration = buffer.duration;
    state.peaks = buildPeaks(buffer, 4000);
    els.fileInfo.textContent = fmtSize(file.size) + " · " + fmtTime(buffer.duration, true) + " · " + (buffer.sampleRate / 1000).toFixed(1) + " kHz · " + (buffer.numberOfChannels > 1 ? "立体声" : "单声道");
    els.durTime.textContent = fmtTime(buffer.duration, true);
    state.viewStart = 0;
    state.viewEnd = buffer.duration;
    els.waveEmpty.hidden = false;
    els.waveEmpty.textContent = "正在分析速度与拍点…";
    els.tempoState.textContent = "分析中";
    els.tempoState.className = "state-tag is-busy";
    els.tempoHint.textContent = "正在分析速度与拍点…";
    draw();
    await delay(40);
    if (token !== state.loadToken) return;
    var result = null;
    try {
      result = window.RSBeatAnalyzer.analyze(buffer);
    } catch (e) {
      result = { ok: false, reason: "分析出错：" + ((e && e.message) || "未知错误") };
    }
    if (token !== state.loadToken) return;
    state.analyzing = false;
    state.ready = true;
    els.waveEmpty.hidden = true;
    if (result && result.ok) {
      state.detectedBpm = result.bpm;
      state.bpm = result.bpm;
      state.confidence = result.confidence;
      state.offset = result.offset;
      state.flux = result.flux;
      state.frameRate = result.frameRate;
      state.frameOffset = result.frameOffset;
      state.autoDetected = true;
      state.viewStart = 0;
      state.viewEnd = state.duration;
      state.currentRow = null;
      state.currentDot = -1;
      renderTempo();
      renderTable();
      updateCurrentBeat(true);
      draw();
    } else {
      state.detectedBpm = 120;
      state.bpm = 120;
      state.confidence = 0;
      state.offset = 0;
      state.flux = null;
      state.autoDetected = false;
      state.currentRow = null;
      state.currentDot = -1;
      renderTempo();
      renderTable();
      updateCurrentBeat(true);
      draw();
      showError((result && result.reason) || "未能检测到稳定节拍，请手动输入 BPM 或使用 TAP 打拍。");
    }
  }

  function loadFile(file) {
    hideError();
    if (!file) return;
    var okType = (file.type && file.type.indexOf("audio/") === 0) || AUDIO_RE.test(file.name || "");
    if (!okType) {
      showError("请选择音频文件（MP3 / WAV / M4A / AAC / OGG / FLAC / WebM）。");
      return;
    }
    var token = ++state.loadToken;
    pauseAudio();
    if (state.url) {
      URL.revokeObjectURL(state.url);
      state.url = null;
    }
    state.ready = false;
    state.analyzing = true;
    state.buffer = null;
    state.peaks = null;
    state.flux = null;
    state.confidence = 0;
    state.file = file;
    state.duration = 0;
    state.viewStart = 0;
    state.viewEnd = 0;
    state.currentRow = null;
    state.currentDot = -1;
    state.taps = [];
    els.tapHint.textContent = "连续点按 4 次以上即可得出速度。";
    state.url = URL.createObjectURL(file);
    els.audioEl.src = state.url;
    els.audioEl.playbackRate = parseFloat(els.rateSelect.value) || 1;
    els.audioEl.loop = els.loopCheck.checked;
    try { els.audioEl.load(); } catch (e) {}
    els.fileBar.hidden = false;
    els.fileName.textContent = file.name || "未命名音频";
    els.fileInfo.textContent = fmtSize(file.size) + " · 读取中…";
    els.workspace.hidden = false;
    els.waveEmpty.hidden = false;
    els.waveEmpty.textContent = "正在读取音频…";
    els.waveTip.hidden = true;
    els.tableEmpty.hidden = true;
    els.beatTbody.innerHTML = "";
    els.tableSummary.textContent = "—";
    els.tempoState.textContent = "读取中";
    els.tempoState.className = "state-tag is-busy";
    els.tempoHint.textContent = "正在读取音频…";
    els.bpmValue.textContent = "—";
    els.bpmValue.classList.add("is-empty");
    els.curTime.textContent = "00:00.0";
    els.durTime.textContent = "00:00.0";
    var dots = els.beatDots.children;
    for (var i = 0; i < dots.length; i++) dots[i].classList.remove("is-active");
    requestAnimationFrame(function () {
      if (token !== state.loadToken) return;
      resizeCanvas();
      updatePalette();
      draw();
    });
    loadBytesAndDecode(file, token);
  }

  function currentExportRows() {
    var data = currentRows();
    var list = data.rows.map(function (r) {
      return [r.k + 1, r.bar, state.view === VIEW_BARS ? ("1–" + state.beatsPerBar) : r.beat, r.t.toFixed(3), r.row];
    });
    return { header: ["#", "小节", "拍", "时间(s)", "行号"], rows: list, truncated: data.truncated };
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function fileBase() {
    var name = state.file && state.file.name ? state.file.name : "audio";
    return name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 60) || "audio";
  }

  function downloadText(filename, text, mime) {
    var blob = new Blob([text], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportJson() {
    var beats = beatRows();
    var bars = barRows();
    var out = {
      file: state.file ? state.file.name : "",
      duration: Math.round(state.duration * 1000) / 1000,
      bpm: state.bpm,
      offset: state.offset,
      beatsPerBar: state.beatsPerBar,
      startRow: state.startRow,
      rowsPerSec: state.rowsPerSec,
      ballSpeed: state.ballSpeed,
      truncated: beats.truncated || bars.truncated,
      beats: beats.rows.map(function (r) {
        return { index: r.k + 1, bar: r.bar, beat: r.beat, time: Math.round(r.t * 1000) / 1000, row: r.row };
      }),
      bars: bars.rows.map(function (r) {
        return { index: r.k + 1, bar: r.bar, time: Math.round(r.t * 1000) / 1000, row: r.row };
      })
    };
    return JSON.stringify(out, null, 2);
  }

  function bindEvents() {
    els.dropzone.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("#pickBtn")) return;
      els.fileInput.click();
    });
    els.pickBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      els.fileInput.click();
    });
    els.changeBtn.addEventListener("click", function () { els.fileInput.click(); });
    els.dropzone.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        els.fileInput.click();
      }
    });
    els.fileInput.addEventListener("change", function () {
      var f = els.fileInput.files && els.fileInput.files[0];
      els.fileInput.value = "";
      if (f) loadFile(f);
    });

    ["dragenter", "dragover"].forEach(function (ev) {
      els.dropzone.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        els.dropzone.classList.add("is-drag");
      });
    });
    els.dropzone.addEventListener("dragleave", function (e) {
      if (!els.dropzone.contains(e.relatedTarget)) els.dropzone.classList.remove("is-drag");
    });
    els.dropzone.addEventListener("drop", function (e) {
      e.preventDefault();
      e.stopPropagation();
      els.dropzone.classList.remove("is-drag");
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadFile(f);
    });
    document.addEventListener("dragover", function (e) { e.preventDefault(); });
    document.addEventListener("drop", function (e) { e.preventDefault(); });

    els.playBtn.addEventListener("click", togglePlay);
    els.restartBtn.addEventListener("click", function () { seekTo(0); });
    els.rateSelect.addEventListener("change", function () {
      els.audioEl.playbackRate = parseFloat(els.rateSelect.value) || 1;
    });
    els.loopCheck.addEventListener("change", function () {
      els.audioEl.loop = els.loopCheck.checked;
    });
    els.audioEl.addEventListener("play", function () {
      state.playing = true;
      updatePlayButton();
      startTick();
    });
    els.audioEl.addEventListener("pause", function () {
      state.playing = false;
      updatePlayButton();
      updatePlayheadUI(false);
      draw();
    });
    els.audioEl.addEventListener("ended", function () {
      state.playing = false;
      updatePlayButton();
      updatePlayheadUI(false);
      draw();
    });

    els.zoomInBtn.addEventListener("click", function () { zoom(0.65); });
    els.zoomOutBtn.addEventListener("click", function () { zoom(1.5); });
    els.zoomFitBtn.addEventListener("click", fitView);

    els.waveCanvas.addEventListener("pointerdown", function (e) {
      if (!state.ready) return;
      state.dragging = true;
      try { els.waveCanvas.setPointerCapture(e.pointerId); } catch (err) {}
      var rect = els.waveCanvas.getBoundingClientRect();
      var x = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      seekTo(state.viewStart + x * (state.viewEnd - state.viewStart));
      showTipAtClient(e.clientX);
    });
    els.waveCanvas.addEventListener("pointermove", function (e) {
      if (!state.ready) return;
      if (state.dragging) {
        var rect = els.waveCanvas.getBoundingClientRect();
        var x = clamp((e.clientX - rect.left) / rect.width, 0, 1);
        seekTo(state.viewStart + x * (state.viewEnd - state.viewStart));
      }
      showTipAtClient(e.clientX);
    });
    els.waveCanvas.addEventListener("pointerup", function (e) {
      state.dragging = false;
      try { els.waveCanvas.releasePointerCapture(e.pointerId); } catch (err) {}
    });
    els.waveCanvas.addEventListener("pointercancel", function () { state.dragging = false; });
    els.waveCanvas.addEventListener("pointerleave", function () {
      if (!state.dragging) els.waveTip.hidden = true;
    });
    els.waveWrap.addEventListener("wheel", function (e) {
      if (!state.ready) return;
      e.preventDefault();
      var rect = els.waveCanvas.getBoundingClientRect();
      var x = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      var anchor = state.viewStart + x * (state.viewEnd - state.viewStart);
      zoom(e.deltaY > 0 ? 1.25 : 0.8, anchor);
      showTipAtClient(e.clientX);
    }, { passive: false });

    els.beatTbody.addEventListener("click", function (e) {
      var tr = e.target && e.target.closest ? e.target.closest("tr[data-time]") : null;
      if (!tr) return;
      seekTo(parseFloat(tr.getAttribute("data-time")) || 0);
    });

    var segBtns = document.querySelectorAll(".seg-btn");
    Array.prototype.forEach.call(segBtns, function (btn) {
      btn.addEventListener("click", function () {
        var view = btn.getAttribute("data-view");
        if (view !== VIEW_BEATS && view !== VIEW_BARS) return;
        if (state.view === view) return;
        state.view = view;
        Array.prototype.forEach.call(segBtns, function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        renderTable();
        updateCurrentBeat(true);
        els.tableScroll.scrollTop = 0;
      });
    });

    els.copyTableBtn.addEventListener("click", function () {
      if (!state.ready) return;
      var data = currentExportRows();
      if (!data.rows.length) { toast("当前没有可复制的拍点"); return; }
      var lines = [data.header.join("\t")];
      for (var i = 0; i < data.rows.length; i++) lines.push(data.rows[i].join("\t"));
      copyText(lines.join("\n")).then(function (ok) {
        if (ok) toast("已复制 " + data.rows.length + " 行");
        else toast("复制失败，请使用 CSV / JSON 导出");
      });
    });
    els.csvBtn.addEventListener("click", function () {
      if (!state.ready) return;
      var data = currentExportRows();
      if (!data.rows.length) { toast("当前没有可导出的拍点"); return; }
      var lines = [data.header.join(",")];
      for (var i = 0; i < data.rows.length; i++) lines.push(data.rows[i].join(","));
      var suffix = state.view === VIEW_BARS ? "-bars.csv" : "-beats.csv";
      downloadText(fileBase() + suffix, "\ufeff" + lines.join("\r\n") + "\r\n", "text/csv;charset=utf-8");
      toast("已导出 CSV");
    });
    els.jsonBtn.addEventListener("click", function () {
      if (!state.ready) return;
      if (!state.duration || !state.file) { toast("请先载入音频"); return; }
      downloadText(fileBase() + "-beatmap.json", exportJson() + "\n", "application/json");
      toast("已导出 JSON");
    });

    els.halfBtn.addEventListener("click", function () {
      if (!state.ready) return;
      var next = state.bpm / 2;
      if (next < 30) { toast("已低于 30 BPM，无法再减半"); return; }
      if (applyBpm(next)) toast("BPM 已减半为 " + state.bpm.toFixed(2));
    });
    els.doubleBtn.addEventListener("click", function () {
      if (!state.ready) return;
      var next = state.bpm * 2;
      if (next > 300) { toast("已超过 300 BPM，无法再加倍"); return; }
      if (applyBpm(next)) toast("BPM 已加倍为 " + state.bpm.toFixed(2));
    });
    els.applyBpmBtn.addEventListener("click", function () {
      if (applyBpm(els.bpmInput.value)) {
        renderTempo();
        toast("BPM 已设为 " + state.bpm.toFixed(2));
      }
    });
    els.bpmInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        if (applyBpm(els.bpmInput.value)) {
          renderTempo();
          toast("BPM 已设为 " + state.bpm.toFixed(2));
        }
      }
    });
    els.bpmInput.addEventListener("input", hideError);
    els.bpmInput.addEventListener("blur", function () { if (state.ready) renderTempo(); });

    els.tapBtn.addEventListener("click", handleTap);

    els.offsetInput.addEventListener("change", function () { if (state.ready) applyOffsetValue(els.offsetInput.value); });
    els.offsetInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        els.offsetInput.blur();
      }
    });
    els.offsetInput.addEventListener("blur", function () { if (state.ready) renderTempo(); });
    els.offsetMinus.addEventListener("click", function () {
      if (!state.ready) return;
      applyOffsetValue(state.offset - 0.01);
    });
    els.offsetPlus.addEventListener("click", function () {
      if (!state.ready) return;
      applyOffsetValue(state.offset + 0.01);
    });
    els.alignBtn.addEventListener("click", function () {
      if (!state.ready) return;
      if (!state.flux || !state.frameRate || !window.RSBeatAnalyzer) {
        toast("请先载入音频后再对齐");
        return;
      }
      var phase = window.RSBeatAnalyzer.estimateOffset(state.flux, state.frameRate, state.frameOffset, state.bpm);
      if (!phase) { toast("对齐失败，请重试"); return; }
      state.offset = Math.round(phase.offset * 1000) / 1000;
      renderTempo();
      renderTable();
      updateCurrentBeat(true);
      draw();
      toast("已按当前 BPM 重新对齐首拍");
    });
    els.setFromPosBtn.addEventListener("click", function () {
      if (!state.ready) return;
      var t = Math.round((els.audioEl.currentTime || 0) * 1000) / 1000;
      applyOffsetValue(t);
      toast("已把首拍设为 " + fmtTime(t));
    });
    els.beatsPerBar.addEventListener("change", function () {
      if (!state.ready) return;
      state.beatsPerBar = parseInt(els.beatsPerBar.value, 10) || 4;
      state.currentRow = null;
      state.currentDot = -1;
      renderTempo();
      renderTable();
      updateCurrentBeat(true);
      draw();
    });
    els.startRowInput.addEventListener("input", function () {
      var v = Number(els.startRowInput.value);
      if (!isFinite(v)) return;
      state.startRow = v;
      if (state.ready) {
        renderTempo();
        renderTable();
        updateCurrentBeat(true);
      }
    });
    els.startRowInput.addEventListener("blur", function () { if (state.ready) renderTempo(); });
    els.rowsPerSecInput.addEventListener("input", function () {
      var v = Number(els.rowsPerSecInput.value);
      if (!isFinite(v) || v <= 0) return;
      state.rowsPerSec = v;
      var p = Math.round(speedOfRowsPerSec(v) * 1000000) / 1000000;
      state.ballSpeed = p > 0 ? p : null;
      if (document.activeElement !== els.ballSpeedInput) {
        els.ballSpeedInput.value = state.ballSpeed == null ? "" : fmtSpeed(state.ballSpeed);
      }
      if (state.ready) {
        renderTempo();
        renderTable();
        updateCurrentBeat(true);
      }
    });
    els.rowsPerSecInput.addEventListener("blur", function () { if (state.ready) renderTempo(); });

    els.applySpeedBtn.addEventListener("click", function () { applyBallSpeedFromInput(true); });
    els.ballSpeedInput.addEventListener("input", hideError);
    els.ballSpeedInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        applyBallSpeedFromInput(true);
      }
    });
    els.ballSpeedInput.addEventListener("blur", function () {
      if (els.ballSpeedInput.value === "") { renderTempo(); return; }
      if (!applyBallSpeedFromInput(false)) renderTempo();
    });
    var speedPresets = document.querySelectorAll(".speed-preset");
    Array.prototype.forEach.call(speedPresets, function (btn) {
      btn.addEventListener("click", function () {
        els.ballSpeedInput.value = btn.getAttribute("data-speed");
        applyBallSpeedFromInput(true);
      });
    });

    els.pickLevelBtn.addEventListener("click", function () { els.levelFileInput.click(); });
    els.levelFileInput.addEventListener("change", function () {
      var f = els.levelFileInput.files && els.levelFileInput.files[0];
      els.levelFileInput.value = "";
      if (f) loadLevelFile(f);
    });
    els.clearLevelBtn.addEventListener("click", clearLevel);
    els.onlyOffCheck.addEventListener("change", function () {
      state.syncOnlyOff = els.onlyOffCheck.checked;
      renderSync();
    });
    els.syncTolInput.addEventListener("input", function () {
      var v = Number(els.syncTolInput.value);
      if (!isFinite(v)) return;
      state.syncTol = clamp(v, 0, 500) / 1000;
      renderSync();
      draw();
    });
    els.syncTolInput.addEventListener("blur", function () {
      if (els.syncTolInput.value === "") els.syncTolInput.value = "90";
    });
    els.syncTbody.addEventListener("click", function (e) {
      var tr = e.target && e.target.closest ? e.target.closest("tr[data-time]") : null;
      if (!tr) return;
      seekTo(parseFloat(tr.getAttribute("data-time")) || 0);
    });
    els.markEvery.addEventListener("change", function () {
      state.markEvery = els.markEvery.value;
      renderSkeleton();
    });
    els.exportSkeletonBtn.addEventListener("click", function () {
      var sk = buildSkeleton();
      if (!sk.ready) { toast("请先载入音频"); return; }
      var name = levelBase() + "-skeleton-" + Math.round(state.bpm) + "bpm.txt";
      downloadText(name, skeletonText(sk), "text/plain;charset=utf-8");
      toast("已导出骨架（" + sk.totalRows + " 行 · " + sk.markers.length + " 个标记）");
    });
    els.exportSkeletonCsvBtn.addEventListener("click", function () {
      var sk = buildSkeleton();
      if (!sk.ready || !sk.markers.length) { toast("没有可导出的标记行"); return; }
      var rows = skeletonRows(sk);
      var lines = [SKEL_CSV_HEADER.join(",")];
      for (var i = 0; i < rows.length; i++) lines.push(rows[i].join(","));
      downloadText(levelBase() + "-beats.csv", "\ufeff" + lines.join("\r\n") + "\r\n", "text/csv;charset=utf-8");
      toast("已导出标记清单");
    });
    els.copySkeletonBtn.addEventListener("click", function () {
      var sk = buildSkeleton();
      if (!sk.ready || !sk.markers.length) { toast("没有可复制的标记行"); return; }
      var rows = skeletonRows(sk);
      var lines = [SKEL_CSV_HEADER.join("\t")];
      for (var i = 0; i < rows.length; i++) lines.push(rows[i].join("\t"));
      copyText(lines.join("\n")).then(function (ok) {
        if (ok) toast("已复制 " + rows.length + " 个标记行");
        else toast("复制失败，请使用 CSV 导出");
      });
    });

    document.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var target = e.target;
      var tag = target && target.tagName ? target.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (target && target.isContentEditable)) return;
      if (e.key === " " || e.code === "Space") {
        if (tag === "BUTTON" || tag === "A") return;
        e.preventDefault();
        if (state.ready) togglePlay();
        return;
      }
      if (e.key === "t" || e.key === "T") {
        if (state.ready) {
          e.preventDefault();
          handleTap();
        }
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (!state.ready) return;
        e.preventDefault();
        seekTo((els.audioEl.currentTime || 0) + (e.key === "ArrowLeft" ? -5 : 5));
      }
    });

    window.addEventListener("beforeunload", function () {
      if (state.url) URL.revokeObjectURL(state.url);
    });
  }

  function init() {
    bindEvents();
    updatePalette();
    rebuildDotsIfNeeded();
    renderLevel();
    resizeCanvas();
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { resizeCanvas(); });
      ro.observe(els.waveWrap);
    }
    window.addEventListener("resize", function () { resizeCanvas(); });
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () {
        updatePalette();
        draw();
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    }
  }

  init();
})();
