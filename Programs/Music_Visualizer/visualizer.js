(function (global) {
  "use strict";

  var TAU = Math.PI * 2;

  var RING_LOOPS = [
    { r: 1.390, amp: 0.32, alpha: 0.88, lw: 0.66, tint: "violet" },
    { r: 1.410, amp: 0.48, alpha: 0.92, lw: 0.78, tint: "warm" },
    { r: 1.430, amp: 0.66, alpha: 0.95, lw: 0.86, tint: "white" },
    { r: 1.450, amp: 0.86, alpha: 1.00, lw: 0.98, tint: "accent" }
  ];
  var RING_NODES = 160;
  var RING_F_MIN = 25;
  var RING_F_MAX = 8000;
  var RING_SPEC_FLOOR = 0.03;
  var RING_SPEC_GAIN = 1.0;

  var SPEC_NODES = 200;
  var SPEC_F_MIN = 32;
  var SPEC_F_MAX = 15000;
  var SPEC_FLOOR = 0.03;
  var SPEC_MAX_AMP = 0.07;

  var EFFECTS = [
    { id: "random", name: "随机转场" },
    { id: "fade", name: "叠化" },
    { id: "blur", name: "柔焦溶接" },
    { id: "zoom", name: "推镜叠化" },
    { id: "charge", name: "蓄力水波" },
    { id: "whip", name: "疾速模糊" },
    { id: "iris", name: "圆环展开" },
    { id: "blinds", name: "百叶窗" },
    { id: "glitch", name: "故障切片" },
    { id: "flash", name: "闪白" }
  ];

  var CONCRETE_EFFECTS = ["fade", "blur", "zoom", "charge", "whip", "iris", "blinds", "glitch", "flash"];

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeInOutCubic(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function hexToRgb(hex) {
    var h = String(hex || "").trim().replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (!isFinite(n)) return [124, 245, 232];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbCss(rgb, alpha) {
    if (alpha === undefined) alpha = 1;
    return "rgba(" + Math.round(rgb[0]) + "," + Math.round(rgb[1]) + "," + Math.round(rgb[2]) + "," + alpha + ")";
  }

  function mixRgb(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var h = 0;
    var s = 0;
    var l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }

  function hueToRgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  function hslToRgb(h, s, l) {
    h = ((h % 1) + 1) % 1;
    if (s === 0) {
      var x = Math.round(l * 255);
      return [x, x, x];
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [
      Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
      Math.round(hueToRgb(p, q, h) * 255),
      Math.round(hueToRgb(p, q, h - 1 / 3) * 255)
    ];
  }

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function drawCover(ctx, source, dx, dy, dw, dh, zoom, ox, oy) {
    var sw = source.width || source.naturalWidth || source.videoWidth;
    var sh = source.height || source.naturalHeight || source.videoHeight;
    if (!sw || !sh || !dw || !dh) return;
    var z = zoom || 1;
    var scale = Math.max(dw / sw, dh / sh) * z;
    var rw = sw * scale;
    var rh = sh * scale;
    ctx.drawImage(source, dx + (dw - rw) / 2 + (ox || 0), dy + (dh - rh) / 2 + (oy || 0), rw, rh);
  }

  function normalizeImage(source, w, h) {
    var c = makeCanvas(w, h);
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#071214";
    ctx.fillRect(0, 0, w, h);
    drawCover(ctx, source, 0, 0, w, h, 1, 0, 0);
    return c;
  }

  function extractPalette(source) {
    var c = makeCanvas(48, 27);
    var x = c.getContext("2d", { willReadFrequently: true });
    drawCover(x, source, 0, 0, 48, 27, 1, 0, 0);
    var data;
    try {
      data = x.getImageData(0, 0, 48, 27).data;
    } catch (e) {
      data = null;
    }
    var bins = [];
    for (var k = 0; k < 12; k++) bins.push({ w: 0, r: 0, g: 0, b: 0 });
    if (data) {
      for (var i = 0; i < data.length; i += 4) {
        var a = data[i + 3];
        if (a < 160) continue;
        var hsl = rgbToHsl(data[i], data[i + 1], data[i + 2]);
        if (hsl[1] < 0.16 || hsl[2] < 0.08 || hsl[2] > 0.93) continue;
        var weight = hsl[1] * (1 - Math.abs(hsl[2] - 0.5) * 1.15);
        var bi = Math.floor(hsl[0] * 12) % 12;
        bins[bi].w += weight;
        bins[bi].r += data[i] * weight;
        bins[bi].g += data[i + 1] * weight;
        bins[bi].b += data[i + 2] * weight;
      }
    }
    var best = null;
    for (var b = 0; b < bins.length; b++) {
      if (bins[b].w > 0 && (!best || bins[b].w > best.w)) best = bins[b];
    }
    if (!best) return { accent: "#7ce9df", warm: "#ffe0a3" };
    var rr = best.r / best.w;
    var gg = best.g / best.w;
    var bb = best.b / best.w;
    var base = rgbToHsl(rr, gg, bb);
    var accent = hslToRgb(base[0], clamp(base[1] * 1.2, 0.56, 0.92), 0.68);
    var warm = hslToRgb(base[0] + 0.095, 0.78, 0.78);
    return {
      accent: "#" + accent.map(function (v) { return clamp(v, 0, 255).toString(16).padStart(2, "0"); }).join(""),
      warm: "#" + warm.map(function (v) { return clamp(v, 0, 255).toString(16).padStart(2, "0"); }).join("")
    };
  }

  function createDemoArtwork(size) {
    size = size || 1024;
    var c = makeCanvas(size, size);
    var ctx = c.getContext("2d");
    var S = size;
    var cx = S * 0.5;
    var cy = S * 0.5;
    var R = S * 0.5;

    var base = ctx.createLinearGradient(0, 0, S, S);
    base.addColorStop(0, "#18b7b6");
    base.addColorStop(0.52, "#0b929c");
    base.addColorStop(1, "#056875");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);

    for (var i = 0; i < 14; i++) {
      var a0 = (i / 14) * TAU - 0.12;
      var a1 = ((i + 1) / 14) * TAU - 0.12;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a0) * R * 1.7, cy + Math.sin(a0) * R * 1.7);
      ctx.lineTo(cx + Math.cos(a1) * R * 1.7, cy + Math.sin(a1) * R * 1.7);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.065)" : "rgba(0,18,24,0.08)";
      ctx.fill();
    }

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (var p = 0; p < 3; p++) {
      var grd = ctx.createRadialGradient(cx + R * 0.42, cy - R * 0.36, 10, cx + R * 0.42, cy - R * 0.36, R * 0.78);
      grd.addColorStop(0, "rgba(125,255,244,0.38)");
      grd.addColorStop(1, "rgba(125,255,244,0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(cx + R * 0.42, cy - R * 0.36, R * 0.78, 0, TAU);
      ctx.fill();
      break;
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.92, Math.PI * 0.43, Math.PI * 1.5);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.clip();
    var gold = ctx.createLinearGradient(cx - R * 0.7, cy - R * 0.4, cx + R * 0.1, cy + R * 0.7);
    gold.addColorStop(0, "#fff0ae");
    gold.addColorStop(0.5, "#ffd067");
    gold.addColorStop(1, "#eaa02f");
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.arc(cx - R * 0.08, cy + R * 0.03, R * 0.62, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "rgba(9,135,147,0.5)";
    ctx.beginPath();
    ctx.arc(cx + R * 0.3, cy - R * 0.17, R * 0.48, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(cx - R * 0.5, cy + R * 0.43);
    ctx.rotate(-0.36);
    roundRectPath(ctx, -R * 0.145, -R * 0.21, R * 0.29, R * 0.42, R * 0.07);
    ctx.fillStyle = "#f1872d";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = R * 0.035;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-R * 0.055, R * 0.09);
    ctx.lineTo(-R * 0.055, -R * 0.075);
    ctx.lineTo(R * 0.06, R * 0.075);
    ctx.lineTo(R * 0.06, -R * 0.09);
    ctx.stroke();
    ctx.restore();

    var orbR = R * 0.37;
    var sphere = ctx.createRadialGradient(cx - orbR * 0.36, cy - orbR * 0.42, orbR * 0.06, cx, cy, orbR * 1.08);
    sphere.addColorStop(0, "#ffd2c8");
    sphere.addColorStop(0.2, "#ff9197");
    sphere.addColorStop(0.58, "#e34865");
    sphere.addColorStop(0.88, "#a42244");
    sphere.addColorStop(1, "#77142f");
    ctx.save();
    ctx.shadowColor = "rgba(26,4,12,0.55)";
    ctx.shadowBlur = R * 0.09;
    ctx.shadowOffsetY = R * 0.025;
    ctx.fillStyle = sphere;
    ctx.beginPath();
    ctx.arc(cx, cy, orbR, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.strokeStyle = "rgba(255,255,255,0.36)";
    ctx.lineWidth = R * 0.013;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.6, Math.PI * 1.03, Math.PI * 1.47);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.8, Math.PI * 1.86, Math.PI * 2.08);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.stroke();
    ctx.restore();

    var dots = [
      [0.26, -0.44, 0.026, "rgba(255,240,190,0.95)"],
      [0.56, 0.42, 0.018, "rgba(180,255,247,0.85)"],
      [-0.6, 0.3, 0.02, "rgba(255,255,255,0.75)"]
    ];
    for (var d = 0; d < dots.length; d++) {
      ctx.beginPath();
      ctx.arc(cx + dots[d][0] * R, cy + dots[d][1] * R, dots[d][2] * R, 0, TAU);
      ctx.fillStyle = dots[d][3];
      ctx.fill();
    }

    var sheen = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R);
    sheen.addColorStop(0, "rgba(255,255,255,0.05)");
    sheen.addColorStop(0.62, "rgba(0,0,0,0)");
    sheen.addColorStop(1, "rgba(0,12,16,0.42)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, S, S);

    return c;
  }

  function createNoiseCanvas() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext("2d");
    var img = ctx.createImageData(128, 128);
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = (Math.random() * 255) | 0;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 70 + ((Math.random() * 90) | 0);
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function VisualizerStage(canvas, options) {
    options = options || {};
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.area = options.area || canvas.parentElement;
    this.vw = 0;
    this.vh = 0;
    this.dpr = 1;

    this.scenes = [];
    this.active = null;
    this.transition = null;
    this.lastConcreteEffect = "fade";

    this.centerDefault = createDemoArtwork(1024);
    this.centerSource = this.centerDefault;

    this.options = {
      sensitivity: 1,
      centerSize: 1,
      spin: 0.2,
      ringSpin: 0.2,
      waveform: true,
      particles: true,
      spectrum: true,
      bgDim: 0.22
    };

    this.playing = false;
    this.analyser = null;
    this.freq = null;

    this.specSmooth = new Float32Array(SPEC_NODES);
    this._specTarget = new Float32Array(SPEC_NODES);
    this._specTmp = new Float32Array(SPEC_NODES);

    this.ringSpec = new Float32Array(RING_NODES);
    this._ringSpecTarget = new Float32Array(RING_NODES);
    this._ringSpecTmp = new Float32Array(RING_NODES);
    var rNode;
    this._ringTheta = new Float32Array(RING_NODES);
    this._ringPx = new Float32Array(RING_NODES);
    this._ringPy = new Float32Array(RING_NODES);
    for (rNode = 0; rNode < RING_NODES; rNode++) {
      this._ringTheta[rNode] = -Math.PI * 0.5 - (rNode / RING_NODES) * TAU;
    }
    this.bassHist = [];
    this.prevFreq = null;
    this.fluxHist = [];
    this.lastBeat = 0;
    this.beatCount = 0;
    this.beatPulse = 0;
    this.level = 0;
    this.bass = 0;
    this.mid = 0;
    this.high = 0;

    this.particles = [];
    this._pal = { accent: [124, 245, 232], warm: [255, 226, 165] };
    this._now = performance.now();

    this.onSceneChange = null;
    this.onBeat = null;

    this._noise = createNoiseCanvas();
    this._noisePattern = null;
    try {
      this._noisePattern = this.ctx.createPattern(this._noise, "repeat");
    } catch (e) {}

    this._filterSupported = "filter" in this.ctx;

    this._onResize = this._resize.bind(this);
    this._ro = null;
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(this._onResize);
      this._ro.observe(this.area);
    }
    global.addEventListener("resize", this._onResize);

    this._resize();
    this._last = performance.now();
    this._loop = this._loop.bind(this);
    this._raf = global.requestAnimationFrame(this._loop);
  }

  VisualizerStage.prototype._resize = function () {
    var w = this.area.clientWidth || 0;
    var h = this.area.clientHeight || 0;
    if (w < 2 || h < 2) return;
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    var maxPixels = 2800000;
    var px = w * h;
    if (px * dpr * dpr > maxPixels) dpr = Math.sqrt(maxPixels / px);
    dpr = Math.max(0.75, dpr);
    this.vw = w;
    this.vh = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this._noisePattern = null;
    try {
      this._noisePattern = this.ctx.createPattern(this._noise, "repeat");
    } catch (e) {}
  };

  VisualizerStage.prototype.setScenes = function (scenes) {
    this.scenes = scenes || [];
  };

  VisualizerStage.prototype.setCenter = function (source) {
    this.centerSource = source || this.centerDefault;
  };

  VisualizerStage.prototype.setOptions = function (patch) {
    if (!patch) return;
    for (var k in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, k)) this.options[k] = patch[k];
    }
  };

  VisualizerStage.prototype.setAnalyser = function (analyser) {
    this.analyser = analyser || null;
    if (analyser) {
      this.freq = new Uint8Array(analyser.frequencyBinCount);
      this.prevFreq = new Float32Array(analyser.frequencyBinCount);
      this.fluxHist = [];
    } else {
      this.freq = null;
      this.prevFreq = null;
      this.fluxHist = [];
    }
  };

  VisualizerStage.prototype.setPlaying = function (playing) {
    this.playing = !!playing;
    if (!playing) {
      this.lastBeat = performance.now();
      this.prevFreq = null;
      this.fluxHist = [];
    }
  };

  VisualizerStage.prototype._emitScene = function () {
    if (typeof this.onSceneChange === "function" && this.active) this.onSceneChange(this.active);
  };

  VisualizerStage.prototype.setSceneImmediate = function (scene) {
    this.active = scene || null;
    this.transition = null;
    this._emitScene();
  };

  VisualizerStage.prototype.switchTo = function (scene, effect, duration) {
    if (!scene) return;
    var now = performance.now();
    var currentTarget = this.transition ? this.transition.to : this.active;
    if (currentTarget && currentTarget.id === scene.id) return;

    var dur = duration === undefined ? 1.6 : Number(duration);
    var type = effect || "fade";
    if (type === "random") {
      var pool = CONCRETE_EFFECTS.filter(function (e) { return e !== this.lastConcreteEffect; }, this);
      type = pool[Math.floor(Math.random() * pool.length)] || "fade";
    }
    if (CONCRETE_EFFECTS.indexOf(type) === -1) type = "fade";
    this.lastConcreteEffect = type;

    var from = this.transition ? this.transition.to : this.active;
    if (!from || !from.source || dur <= 0.05) {
      this.active = scene;
      this.transition = null;
      this._emitScene();
      return;
    }

    this.active = scene;
    this.transition = {
      from: from,
      to: scene,
      type: type,
      start: now,
      duration: Math.max(120, dur * 1000)
    };
    this._emitScene();
  };

  VisualizerStage.prototype._scenePalette = function (scene) {
    if (!scene) return { accent: [124, 245, 232], warm: [255, 226, 165] };
    if (!scene._paletteRgb) {
      scene._paletteRgb = { accent: hexToRgb(scene.accent), warm: hexToRgb(scene.warm) };
    }
    return scene._paletteRgb;
  };

  VisualizerStage.prototype._currentPalette = function (now) {
    if (this.transition) {
      var p = clamp((now - this.transition.start) / this.transition.duration, 0, 1);
      var e = smooth(p);
      var a = this._scenePalette(this.transition.from);
      var b = this._scenePalette(this.transition.to);
      return { accent: mixRgb(a.accent, b.accent, e), warm: mixRgb(a.warm, b.warm, e) };
    }
    return this._scenePalette(this.active);
  };

  VisualizerStage.prototype._baseRadius = function () {

    var aspect = this.vw / Math.max(1, this.vh);
    var widthFactor = aspect < 0.85 ? 0.20 : aspect < 1.25 ? 0.22 : 0.15;
    return Math.min(this.vh * 0.185, this.vw * widthFactor) * this.options.centerSize;
  };

  VisualizerStage.prototype._portalRadius = function () {
    return this._baseRadius() * (1 + Math.min(0.14, Math.max(0, this.bass) * 0.055) + this.beatPulse * 0.03);
  };

  VisualizerStage.prototype._bandAvg = function (lo, hi, binHz) {
    var n = this.freq.length;
    var i0 = clamp(Math.floor(lo / binHz), 1, n - 2);
    var i1 = clamp(Math.ceil(hi / binHz), i0 + 1, n - 1);
    var sum = 0;
    var count = 0;
    for (var i = i0; i <= i1; i++) {
      sum += this.freq[i];
      count++;
    }
    return count ? sum / count / 255 : 0;
  };

  VisualizerStage.prototype._triggerBeat = function (now, strength) {
    this.beatPulse = Math.max(this.beatPulse, strength || 1);
    this.beatCount++;
    if (typeof this.onBeat === "function") this.onBeat(this.beatCount, strength || 1);
  };

  VisualizerStage.prototype._taperSpectrum = function (arr) {
    var n = arr.length;
    for (var i = 0; i < n; i++) {
      var x = i / (n - 1);
      var edge = Math.min(1, x / 0.025, (1 - x) / 0.025);
      if (edge < 1) arr[i] *= edge * edge * (3 - 2 * edge);
    }
  };

  VisualizerStage.prototype._blurSpectrum = function (arr, passes, tmp) {
    var n = arr.length;
    tmp = tmp || this._specTmp;
    var i, p;
    for (p = 0; p < passes; p++) {
      for (i = 0; i < n; i++) {
        var l = arr[i > 0 ? i - 1 : 0];
        var r = arr[i < n - 1 ? i + 1 : n - 1];
        tmp[i] = arr[i] * 0.5 + (l + r) * 0.25;
      }
      for (i = 0; i < n; i++) arr[i] = tmp[i];
    }
  };

  VisualizerStage.prototype._settleSpectrum = function (dt) {
    var smooth = this.specSmooth;
    var target = this._specTarget;
    var n = smooth.length;
    var up = 1 - Math.exp(-dt * 18);
    var down = 1 - Math.exp(-dt * 5.2);
    for (var i = 0; i < n; i++) {
      var t = target[i];
      smooth[i] += (t - smooth[i]) * (t > smooth[i] ? up : down);
      if (smooth[i] < 0.0006) smooth[i] = 0;
    }
  };

  VisualizerStage.prototype._settleRingSpec = function (dt) {
    var smooth = this.ringSpec;
    var target = this._ringSpecTarget;
    var n = smooth.length;
    var up = 1 - Math.exp(-dt * 16);
    var down = 1 - Math.exp(-dt * 4.2);
    for (var i = 0; i < n; i++) {
      var t = target[i];
      smooth[i] += (t - smooth[i]) * (t > smooth[i] ? up : down);
      if (smooth[i] < 0.0005) smooth[i] = 0;
    }
  };

  VisualizerStage.prototype._updateSpectrum = function (dt, sens) {
    var freq = this.freq;
    if (!freq || !freq.length) return;
    var nf = freq.length;
    var sr = (this.analyser && this.analyser.context && this.analyser.context.sampleRate) || 44100;
    var binHz = sr / 2 / nf;
    var n = SPEC_NODES;
    var target = this._specTarget;
    var span = Math.log(SPEC_F_MAX / SPEC_F_MIN);
    var gain = clamp(sens, 0.25, 2.2);
    var i, k;
    for (i = 0; i < n; i++) {
      var x = i / (n - 1);
      var f = SPEC_F_MIN * Math.exp(x * span);
      var sum = 0;
      var wsum = 0;
      for (k = -2; k <= 2; k++) {
        var fk = f * Math.pow(2, k * 0.125);
        var idx = clamp(fk / binHz, 0, nf - 1.001);
        var i0 = Math.floor(idx);
        var frac = idx - i0;
        var mag = (freq[i0] * (1 - frac) + freq[i0 + 1] * frac) / 255;
        var wt = k === 0 ? 0.3 : (Math.abs(k) === 1 ? 0.24 : 0.11);
        sum += mag * wt;
        wsum += wt;
      }
      var v = sum / wsum;

      v = Math.pow(clamp(v, 0, 1), 5.2);
      v = (v - SPEC_FLOOR) / (1 - SPEC_FLOOR);
      if (v < 0) v = 0;

      v *= 1 + 0.32 * Math.pow(1 - x, 1.6);
      target[i] = clamp(v * gain, 0, 1.05);
    }
    this._blurSpectrum(target, 2);
    this._taperSpectrum(target);
    this._settleSpectrum(dt);

    var rn = RING_NODES;
    var rt = this._ringSpecTarget;
    var rspan = Math.log(RING_F_MAX / RING_F_MIN);
    for (i = 0; i < rn; i++) {
      var tt = i / rn;
      var rf = RING_F_MIN * Math.exp(tt * rspan);
      var rsum = 0;
      var rwsum = 0;
      for (k = -2; k <= 2; k++) {
        var rfk = rf * Math.pow(2, k * 0.125);
        var ridx = clamp(rfk / binHz, 0, nf - 1.001);
        var ri0 = Math.floor(ridx);
        var rfrac = ridx - ri0;
        var rmag = (freq[ri0] * (1 - rfrac) + freq[ri0 + 1] * rfrac) / 255;
        var rwt = k === 0 ? 0.3 : (Math.abs(k) === 1 ? 0.24 : 0.11);
        rsum += rmag * rwt;
        rwsum += rwt;
      }
      var rv = Math.pow(clamp(rsum / rwsum, 0, 1), 5.2);
      rv = (rv - RING_SPEC_FLOOR) / (1 - RING_SPEC_FLOOR);
      if (rv < 0) rv = 0;
      rv *= 1 + 0.18 * Math.pow(1 - tt, 1.4);
      rt[i] = clamp(rv * gain * RING_SPEC_GAIN, 0, 1.05);
    }
    this._blurSpectrum(rt, 2, this._ringSpecTmp);
    this._settleRingSpec(dt);
  };

  VisualizerStage.prototype._updateIdleSpectrum = function (t, dt) {
    var hills = [
      { x: 0.062, w: 0.019, a: 0.18, b: 0.14, w1: 1.15, p: 0.3 },
      { x: 0.145, w: 0.023, a: 0.075, b: 0.07, w1: 1.55, p: 1.3 },
      { x: 0.238, w: 0.028, a: 0.045, b: 0.05, w1: 0.93, p: 2.2 },
      { x: 0.39, w: 0.031, a: 0.012, b: 0.026, w1: 1.4, p: 0.7 },
      { x: 0.59, w: 0.036, a: 0.009, b: 0.022, w1: 1.05, p: 3.1 },
      { x: 0.82, w: 0.034, a: 0.007, b: 0.021, w1: 1.7, p: 1.8 }
    ];
    var n = SPEC_NODES;
    var target = this._specTarget;
    var i, k;
    for (i = 0; i < n; i++) {
      var x = i / (n - 1);
      var v = 0;
      for (k = 0; k < hills.length; k++) {
        var h = hills[k];
        var d = (x - h.x) / h.w;
        var env = Math.exp(-0.5 * d * d);
        var wob = 0.5 + 0.5 * Math.sin(t * h.w1 + h.p);
        v += env * (h.a + h.b * wob);
      }
      v *= 0.94 + 0.06 * Math.sin(x * 61 + t * 2.6);
      target[i] = v;
    }
    this._blurSpectrum(target, 2);
    this._taperSpectrum(target);
    this._settleSpectrum(dt);

    for (i = 0; i < RING_NODES; i++) this._ringSpecTarget[i] = 0;
    this._settleRingSpec(dt);
  };

  VisualizerStage.prototype._updateAudio = function (now, dt) {
    var sens = Number(this.options.sensitivity) || 1;
    var rawBass = 0;
    var rawMid = 0;
    var rawHigh = 0;
    var rawLevel = 0;
    var i;

    if (this.playing && this.analyser && this.freq) {
      if (this.freq.length !== this.analyser.frequencyBinCount) {
        this.freq = new Uint8Array(this.analyser.frequencyBinCount);
      }
      this.analyser.getByteFrequencyData(this.freq);
      this._updateSpectrum(dt, sens);
      var sr = (this.analyser.context && this.analyser.context.sampleRate) || 44100;
      var binHz = sr / 2 / this.freq.length;
      rawBass = this._bandAvg(28, 170, binHz);
      rawMid = this._bandAvg(170, 2000, binHz);
      rawHigh = this._bandAvg(2000, 11000, binHz);
      rawLevel = rawBass * 0.52 + rawMid * 0.33 + rawHigh * 0.15;

      var nf = this.freq.length;
      var prev = this.prevFreq;
      var fresh = !prev || prev.length !== nf;
      if (fresh) prev = new Float32Array(nf);
      var flux = 0;
      for (var k = 1; k < nf; k++) {
        var d = this.freq[k] - (fresh ? 0 : prev[k]);
        if (d > 0) {
          var w = k < nf * 0.06 ? 1.2 : k < nf * 0.35 ? 0.9 : 0.55;
          flux += d * w;
        }
        prev[k] = this.freq[k];
      }
      this.prevFreq = prev;

      flux = flux / (nf * 255) * (nf / 1024) * sens;
      var fh = this.fluxHist;
      var favg = 0;
      for (i = 0; i < fh.length; i++) favg += fh[i];
      favg = fh.length ? favg / fh.length : 0;
      var fthr = Math.max(0.032, favg * 1.3 + 0.008);
      if (!fresh && fh.length >= 10 && flux > fthr && now - this.lastBeat > 180) {
        var strength = clamp(0.86 + ((flux - fthr) / Math.max(0.04, fthr)) * 0.3, 0.82, 1.35);
        this.lastBeat = now;
        this._triggerBeat(now, strength);
      }
      fh.push(flux);
      if (fh.length > 46) fh.shift();

      var hist = this.bassHist;
      hist.push(rawBass);
      if (hist.length > 46) hist.shift();
    } else {
      var t = now / 1000;
      rawBass = 0.15 + 0.05 * Math.sin(t * 1.9) + 0.024 * Math.sin(t * 4.3 + 1.1);
      rawMid = 0.1 + 0.034 * Math.sin(t * 2.6 + 0.4);
      rawHigh = 0.07 + 0.022 * Math.sin(t * 3.4 + 2.2);
      rawLevel = 0.12 + 0.035 * Math.sin(t * 1.5);
      this._updateIdleSpectrum(t, dt);
      if (now - this.lastBeat > 3400) {
        this.lastBeat = now;
        this._triggerBeat(now, 0.82);
      }
    }

    rawBass *= sens;
    rawMid *= sens;
    rawHigh *= sens;
    rawLevel *= sens;

    this.bass += (rawBass - this.bass) * (rawBass > this.bass ? 0.38 : 0.1);
    this.mid += (rawMid - this.mid) * (rawMid > this.mid ? 0.34 : 0.1);
    this.high += (rawHigh - this.high) * (rawHigh > this.high ? 0.34 : 0.1);
    this.level += (rawLevel - this.level) * (rawLevel > this.level ? 0.32 : 0.09);
    this.beatPulse *= Math.exp(-dt * 6.2);
    if (this.beatPulse < 0.001) this.beatPulse = 0;

  };

  VisualizerStage.prototype._drawSceneLayer = function (scene, extraZoom, dx, dy) {
    if (!scene || !scene.source) return;
    var src = scene.source;
    var sw = src.width || src.naturalWidth || src.videoWidth;
    var sh = src.height || src.naturalHeight || src.videoHeight;
    if (!sw || !sh) return;
    var zoom = extraZoom || 1;
    zoom *= 1.035 + Math.sin(this._now * 0.00017) * 0.011 + Math.max(0, this.bass) * 0.012;
    var scale = Math.max(this.vw / sw, this.vh / sh) * zoom;
    var dw = sw * scale;
    var dh = sh * scale;
    this.ctx.drawImage(
      src,
      (this.vw - dw) / 2 + (dx || 0) + this._driftX,
      (this.vh - dh) / 2 + (dy || 0) + this._driftY,
      dw,
      dh
    );
  };

  VisualizerStage.prototype._getWarpBuffer = function () {
    if (!this._warpCanvas) {
      this._warpCanvas = document.createElement("canvas");
      this._warpCtx = this._warpCanvas.getContext("2d", { alpha: false });
    }
    if (this._warpCanvas.width !== this.vw || this._warpCanvas.height !== this.vh) {
      this._warpCanvas.width = this.vw;
      this._warpCanvas.height = this.vh;
    }
    return this._warpCtx;
  };

  VisualizerStage.prototype._renderSceneToBuffer = function (scene, zoom) {
    var bctx = this._getWarpBuffer();
    var main = this.ctx;
    bctx.save();
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalAlpha = 1;
    bctx.globalCompositeOperation = "source-over";
    bctx.filter = "none";
    bctx.fillStyle = "#04070a";
    bctx.fillRect(0, 0, this.vw, this.vh);
    this.ctx = bctx;
    try {
      this._drawSceneLayer(scene, zoom || 1.06, 0, 0);
    } finally {
      this.ctx = main;
    }
    bctx.restore();
  };

  VisualizerStage.prototype._drawRippleWarp = function (from, to, rp, opts) {
    opts = opts || {};
    var ctx = this.ctx;
    var w = this.vw;
    var h = this.vh;
    var cx = w * 0.5;
    var cy = h * 0.5;
    var p = clamp(rp, 0, 1);
    if (from) this._drawSceneLayer(from, 1, 0, 0);
    else {
      ctx.fillStyle = "#05080b";
      ctx.fillRect(0, 0, w, h);
    }

    var frontR = Math.hypot(cx, cy) * 1.05 * (1 - Math.pow(1 - p, 4));
    if (frontR < 0.6) return frontR;
    this._renderSceneToBuffer(to, 1.12);
    var buf = this._warpCanvas;
    var energy = opts.energy === undefined ? 1 : opts.energy;
    var env = Math.pow(Math.sin(Math.PI * clamp(p, 0, 1)), 0.7);
    var phaseP = opts.waveP === undefined ? p : opts.waveP;
    var rings = 32;
    var i, r0, r1, u, ph, amp, zoom, tw;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, frontR, 0, TAU);
    ctx.clip();

    ctx.drawImage(buf, 0, 0);
    for (i = 0; i < rings; i++) {
      r0 = frontR * (i / rings);
      r1 = frontR * ((i + 1) / rings) + 0.65;
      u = (i + 0.5) / rings;
      ph = u * 8.6 - phaseP * 15.5;
      amp = env * energy * (0.30 + 0.70 * (1 - u));
      zoom = 1 + 0.185 * Math.sin(ph) * amp;
      tw = (Math.sin(ph * 0.72 + 1.15) * 0.27 + (opts.twist || 0)) * amp * (1 - u * 0.35);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r1, 0, TAU);
      ctx.arc(cx, cy, r0, 0, TAU, true);
      ctx.closePath();
      ctx.clip();
      ctx.translate(cx, cy);
      ctx.rotate(tw);
      ctx.scale(zoom, zoom);
      ctx.translate(-cx, -cy);
      ctx.drawImage(buf, 0, 0);
      ctx.restore();
    }
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    var fade = (1 - p * 0.66) * energy;

    var crest = ctx.createRadialGradient(cx, cy, frontR * 0.72, cx, cy, frontR * 1.02);
    crest.addColorStop(0, "rgba(0,0,0,0)");
    crest.addColorStop(0.78, rgbCss(this._pal.accent, 0.20 * fade));
    crest.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = crest;
    ctx.beginPath();
    ctx.arc(cx, cy, frontR, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255," + (0.30 * fade).toFixed(3) + ")";
    ctx.lineWidth = Math.max(1.5, h * 0.006);
    ctx.beginPath();
    ctx.arc(cx, cy, frontR * 1.04, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgbCss(this._pal.accent, 0.78 * fade);
    ctx.lineWidth = Math.max(2.5, h * 0.013);
    ctx.beginPath();
    ctx.arc(cx, cy, frontR, 0, TAU);
    ctx.stroke();
    if (frontR > h * 0.035) {
      ctx.strokeStyle = rgbCss(this._pal.warm, 0.50 * fade);
      ctx.lineWidth = Math.max(1.6, h * 0.006);
      ctx.beginPath();
      ctx.arc(cx, cy, frontR * 0.91, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,90,150," + (0.36 * fade).toFixed(3) + ")";
      ctx.lineWidth = Math.max(1.4, h * 0.005);
      ctx.beginPath();
      ctx.arc(cx, cy, frontR * 0.83, 0, TAU);
      ctx.stroke();
    }

    for (var wv = 1; wv <= 5; wv++) {
      var rr = frontR * (1 - 0.135 * wv);
      if (rr < h * 0.028) break;
      var wobA = 0.038 * env * energy;
      ctx.strokeStyle = rgbCss(wv % 2 ? this._pal.warm : this._pal.accent, (0.30 / wv) * fade);
      ctx.lineWidth = Math.max(1.2, h * 0.0035);
      ctx.beginPath();
      for (var wi = 0; wi <= 72; wi++) {
        var wa = (wi / 72) * TAU;
        var wr = rr * (1 + wobA * Math.sin(wa * (5 + wv) + phaseP * 20 - wv * 1.1));
        if (wi === 0) ctx.moveTo(cx + Math.cos(wa) * wr, cy + Math.sin(wa) * wr);
        else ctx.lineTo(cx + Math.cos(wa) * wr, cy + Math.sin(wa) * wr);
      }
      ctx.closePath();
      ctx.stroke();
    }
    if (opts.flash && p < 0.5) {
      var f = Math.sin((p / 0.5) * Math.PI);
      var gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * 0.30);
      gr.addColorStop(0, "rgba(255,252,238," + (0.36 * f * energy).toFixed(3) + ")");
      gr.addColorStop(0.5, rgbCss(this._pal.accent, 0.16 * f * energy));
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(cx - w * 0.32, cy - h * 0.42, w * 0.64, h * 0.84);
    }
    ctx.restore();
    return frontR;
  };

  VisualizerStage.prototype._whipBlurAmount = function (now) {
    var tr = this.transition;
    if (!tr || tr.type !== "whip") return 0;
    var p = clamp((now - tr.start) / tr.duration, 0, 1);
    var split = 0.47;
    var maxBlur = Math.max(8, Math.min(36, this.vh * 0.05));
    if (p < split) return Math.pow(p / split, 1.05) * maxBlur;
    var q = (p - split) / (1 - split);
    return Math.pow(1 - q, 1.9) * maxBlur;
  };

  VisualizerStage.prototype._applyWhipBlur = function (blurPx) {
    if (!(blurPx > 0.35)) return;
    var ctx = this.ctx;
    var w = this.vw;
    var h = this.vh;
    var dpr = this.dpr;
    var bctx = this._getWarpBuffer();
    var b = this._warpCanvas;
    bctx.save();
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalAlpha = 1;
    bctx.globalCompositeOperation = "source-over";
    bctx.filter = "none";
    bctx.drawImage(ctx.canvas, 0, 0, w, h);
    bctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();

    var over = 0.14;
    var dx = -w * over * 0.5;
    var dy = -h * over * 0.5;
    var dw = w * (1 + over);
    var dh = h * (1 + over);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (this._filterSupported) {
      ctx.filter = "blur(" + blurPx.toFixed(2) + "px)";
      ctx.drawImage(b, dx, dy, dw, dh);
    } else {
      if (!this._blurSmall) {
        this._blurSmall = document.createElement("canvas");
        this._blurSmallCtx = this._blurSmall.getContext("2d", { alpha: false });
      }
      var sw = Math.max(10, Math.round(w * 0.16));
      var sh = Math.max(10, Math.round(h * 0.16));
      this._blurSmall.width = sw;
      this._blurSmall.height = sh;
      var sctx = this._blurSmallCtx;
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.globalAlpha = 1;
      sctx.globalCompositeOperation = "source-over";
      sctx.drawImage(b, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(this._blurSmall, 0, 0, sw, sh, dx, dy, dw, dh);
    }
    ctx.restore();
  };

  VisualizerStage.prototype._chargeShake = function (now) {
    var tr = this.transition;
    if (!tr || tr.type !== "charge") return null;
    var p = clamp((now - tr.start) / tr.duration, 0, 1);
    var split = 0.52;
    if (p >= split) return null;
    var q = p / split;
    var amp = Math.pow(q, 1.55);
    var wob = Math.sin(q * Math.PI * 2 * 4.6);
    return {
      dx: wob * this.vw * 0.032 * amp,
      dy: Math.cos(q * Math.PI * 2 * 3.4) * this.vh * 0.011 * amp,
      rot: wob * 0.014 * amp,
      scale: 1 + 0.07 * amp
    };
  };

  VisualizerStage.prototype._drawBackdrop = function (now) {
    var ctx = this.ctx;
    var w = this.vw;
    var h = this.vh;
    if (!this.active) {
      var g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#123233");
      g.addColorStop(1, "#071416");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    if (!this.transition) {
      this._drawSceneLayer(this.active, 1, 0, 0);
      return;
    }
    var tr = this.transition;
    var p = clamp((now - tr.start) / tr.duration, 0, 1);
    if (p >= 1) {
      this.transition = null;
      this._drawSceneLayer(this.active, 1, 0, 0);
      return;
    }
    var type = tr.type;
    var from = tr.from;
    var to = tr.to;
    var e = easeInOutCubic(p);
    var k;

    if (type === "blur") {
      this._drawSceneLayer(from, 1, 0, 0);
      ctx.save();
      if (this._filterSupported) ctx.filter = "blur(" + ((1 - e) * 16).toFixed(2) + "px)";
      ctx.globalAlpha = Math.min(1, p * 1.05);
      this._drawSceneLayer(to, 1.09 - 0.09 * e, 0, 0);
      ctx.restore();
    } else if (type === "zoom") {
      this._drawSceneLayer(to, 1.15 - 0.15 * e, 0, 0);
      ctx.save();
      ctx.globalAlpha = Math.pow(1 - e, 1.5);
      this._drawSceneLayer(from, 1 + 0.15 * e, 0, 0);
      ctx.restore();
    } else if (type === "charge") {

      var split = 0.52;
      if (p < split) {
        var q = p / split;
        var amp = Math.pow(q, 1.55);
        var wob = Math.sin(q * Math.PI * 2 * 4.6);
        var dxs = wob * w * 0.030 * amp;
        var dys = Math.cos(q * Math.PI * 2 * 3.4) * h * 0.008 * amp;

        this._drawSceneLayer(from, 1.12 + 0.05 * amp, 0, 0);

        ctx.save();
        ctx.globalCompositeOperation = "screen";
        var cr = Math.min(w, h) * (0.16 + 0.10 * amp);
        var cg = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, cr * 1.8);
        cg.addColorStop(0, rgbCss(this._pal.accent, 0.14 + 0.24 * amp * amp));
        cg.addColorStop(0.45, rgbCss(this._pal.warm, 0.10 * amp));
        cg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = cg;
        ctx.fillRect(0, 0, w, h);
        for (k = 0; k < 3; k++) {
          var rr = cr * (0.72 + k * 0.34) / (0.86 + 0.28 * Math.sin(q * Math.PI * 6 + k));
          ctx.strokeStyle = rgbCss(k === 1 ? this._pal.warm : this._pal.accent, (0.45 * amp) / (k * 0.6 + 1));
          ctx.lineWidth = Math.max(1.5, h * 0.005);
          ctx.beginPath();
          ctx.ellipse(w * 0.5 + dxs * 0.4, h * 0.5 + dys * 0.4, rr * 1.12, rr * 0.74, 0, 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        var rp = (p - split) / (1 - split);
        this._drawRippleWarp(from, to, rp, { waveP: p, flash: true, energy: 1 });
      }
    } else if (type === "whip") {

      var wsplit = 0.47;
      if (p < wsplit) {
        var wq = p / wsplit;
        this._drawSceneLayer(from, 1.06 + 0.10 * wq, 0, 0);
      } else {
        var wq2 = (p - wsplit) / (1 - wsplit);
        this._drawSceneLayer(to, 1.14 - 0.12 * Math.min(1, wq2 * 1.15), 0, 0);
      }
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      var wf = Math.max(0, 1 - Math.abs(p - wsplit) * 16);
      if (wf > 0) {
        ctx.globalAlpha = wf * 0.55;
        ctx.fillStyle = "#f4fffb";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    } else if (type === "iris") {
      this._drawSceneLayer(from, 1, 0, 0);
      var maxR = Math.hypot(w * 0.5, h * 0.5) * 1.04;
      var r = maxR * e;
      if (r > 0.5) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, r, 0, TAU);
        ctx.clip();
        this._drawSceneLayer(to, 1.08 - 0.08 * e, 0, 0);
        ctx.restore();
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, r, 0, TAU);
        ctx.strokeStyle = rgbCss(this._pal.accent, (1 - p) * 0.6);
        ctx.lineWidth = Math.max(1.5, h * 0.006);
        ctx.stroke();
        ctx.restore();
      }
    } else if (type === "blinds") {
      this._drawSceneLayer(from, 1, 0, 0);
      var bands = 20;
      var bandW = w / bands;
      for (k = 0; k < bands; k++) {
        var delay = (k / (bands - 1)) * 0.56;
        var lp = clamp((p - delay) / 0.44, 0, 1);
        if (lp <= 0) continue;
        var le = easeOutCubic(lp);
        ctx.save();
        ctx.beginPath();
        ctx.rect(k * bandW, 0, bandW + 1, h * le);
        ctx.clip();
        this._drawSceneLayer(to, 1.05 - 0.05 * le, 0, 0);
        ctx.restore();
      }
    } else if (type === "glitch") {
      var early = p < 0.5;
      var front = early ? from : to;
      var back = early ? to : from;
      var amount = early ? p * 2 : (1 - p) * 2;
      this._drawSceneLayer(front, 1, 0, 0);
      var slices = 15;
      for (k = 0; k < slices; k++) {
        var sy = Math.random() * h;
        var sh = h * (0.018 + Math.random() * 0.085);
        var offset = (Math.random() - 0.5) * w * 0.22 * amount;
        var sa = clamp(amount * 1.5, 0, 1);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, sy, w, sh);
        ctx.clip();
        ctx.globalAlpha = sa * (0.75 + Math.random() * 0.25);
        this._drawSceneLayer(back, 1, offset, 0);
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = rgbCss(this._pal.accent, 0.1 * amount);
      for (k = 0; k < 4; k++) {
        ctx.fillRect(0, Math.random() * h, w, Math.max(1, h * 0.003));
      }
      ctx.restore();
    } else if (type === "flash") {
      this._drawSceneLayer(from, 1, 0, 0);
      ctx.save();
      ctx.globalAlpha = e;
      this._drawSceneLayer(to, 1.02 - 0.02 * e, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = Math.sin(Math.PI * p) * 0.74;
      ctx.fillStyle = "#f4fffd";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else {
      this._drawSceneLayer(from, 1, 0, 0);
      ctx.save();
      ctx.globalAlpha = e;
      this._drawSceneLayer(to, 1.02 - 0.02 * e, 0, 0);
      ctx.restore();
    }
  };

  VisualizerStage.prototype._drawAtmosphere = function (now, pal, vignette) {
    var ctx = this.ctx;
    var w = this.vw;
    var h = this.vh;
    if (!vignette) {

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      var bloom = ctx.createRadialGradient(w * 0.51, -h * 0.02, 0, w * 0.51, -h * 0.02, h * 0.62);
      bloom.addColorStop(0, "rgba(255,255,246," + (0.34 + Math.min(0.25, this.level * 0.22)).toFixed(3) + ")");
      bloom.addColorStop(0.2, rgbCss(pal.warm, 0.15 + Math.min(0.12, this.level * 0.12)));
      bloom.addColorStop(0.58, rgbCss(pal.accent, 0.055));
      bloom.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bloom;
      ctx.fillRect(w * 0.08, 0, w * 0.84, h * 0.85);

      var shaft = ctx.createLinearGradient(0, 0, 0, h * 0.7);
      shaft.addColorStop(0, "rgba(255,255,244," + (0.15 + Math.min(0.12, this.level * 0.1)).toFixed(3) + ")");
      shaft.addColorStop(0.55, rgbCss(pal.warm, 0.035));
      shaft.addColorStop(1, "rgba(255,255,244,0)");
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(w * 0.458, 0);
      ctx.lineTo(w * 0.542, 0);
      ctx.lineTo(w * 0.675, h * 0.64);
      ctx.lineTo(w * 0.325, h * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {

      ctx.save();
      var vg = ctx.createRadialGradient(w * 0.5, h * 0.47, Math.min(w, h) * 0.24, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(0.64, "rgba(0,0,0,0.13)");
      vg.addColorStop(1, "rgba(0,0,0,0.62)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
      var bottom = ctx.createLinearGradient(0, h * 0.72, 0, h);
      bottom.addColorStop(0, "rgba(0,0,0,0)");
      bottom.addColorStop(1, "rgba(0,0,0,0.4)");
      ctx.fillStyle = bottom;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      if (this._noisePattern) {
        ctx.globalAlpha = 0.04;
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = this._noisePattern;
        ctx.save();
        ctx.translate(-Math.random() * 128, -Math.random() * 128);
        ctx.fillRect(0, 0, w + 128, h + 128);
        ctx.restore();
      }
      ctx.restore();
    }
  };

  VisualizerStage.prototype._drawSpectrum = function (now, pal) {
    var ctx = this.ctx;
    var w = this.vw;
    var h = this.vh;
    var count = 72;
    var x0 = w * 0.085;
    var x1 = w * 0.915;
    var baseY = h * 0.925;
    var maxH = h * 0.07;
    var bw = (x1 - x0) / count;
    var sens = Number(this.options.sensitivity) || 1;
    var hasAudio = this.playing && this.freq && this.freq.length;
    var t = now / 1000;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (var i = 0; i < count; i++) {
      var v;
      if (hasAudio) {
        var n = this.freq.length;
        var idx = Math.min(n - 2, 2 + Math.floor(Math.pow(i / (count - 1), 1.75) * n * 0.56));
        var v2 = this.freq[idx] / 255;
        var v3 = this.freq[Math.min(n - 2, idx + 1)] / 255;
        v = (v2 + v3) * 0.5;
      } else {
        v = 0.22 + 0.13 * Math.sin(t * 2.1 + i * 0.47) + 0.08 * Math.sin(t * 3.3 + i * 0.91);
      }
      v = clamp(v * (0.72 + Math.min(1.1, Math.max(0, this.level)) * 0.62) * (0.65 + sens * 0.35), 0, 1.55);
      var bh = Math.max(h * 0.0025, maxH * Math.pow(v, 1.35));
      var bx = x0 + i * bw + bw * 0.26;
      var barW = Math.max(2, bw * 0.46);
      var grad = ctx.createLinearGradient(0, baseY - bh, 0, baseY);
      grad.addColorStop(0, rgbCss(pal.accent, 0.82));
      grad.addColorStop(1, rgbCss(pal.warm, 0.24));
      ctx.fillStyle = grad;
      ctx.fillRect(bx, baseY - bh, barW, bh);
    }
    ctx.fillStyle = rgbCss(pal.accent, 0.22);
    ctx.fillRect(x0, baseY + 2, x1 - x0, 1);
    ctx.restore();
  };

  VisualizerStage.prototype._drawWaveform = function (now, pal) {
    var ctx = this.ctx;
    var w = this.vw;
    var h = this.vh;
    var cy = h * 0.5;
    var spec = this.specSmooth;
    var n = spec.length;
    var maxAmp = h * SPEC_MAX_AMP;

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    function trace(lw, style, alpha) {
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var x = i / (n - 1);
        var v = clamp(spec[i], 0, 1.08);
        var y = cy - v * maxAmp;
        if (i === 0) ctx.moveTo(x * w, y);
        else ctx.lineTo(x * w, y);
      }
      ctx.lineWidth = lw;
      ctx.strokeStyle = style;
      ctx.globalAlpha = alpha;
      ctx.stroke();
    }

    trace(Math.max(7, h * 0.013), rgbCss(pal.accent), 0.055);
    trace(Math.max(2.6, h * 0.0044), rgbCss(pal.accent), 0.2);
    trace(Math.max(1.15, h * 0.00175), "rgba(238,255,250,1)", 0.9);
    ctx.restore();
  };

  VisualizerStage.prototype._spawnAmbient = function () {
    if (this.particles.length > 130) return;
    var w = Math.max(1, this.vw);
    var h = Math.max(1, this.vh);
    this.particles.push({
      kind: "dust",
      x: Math.random(),
      y: 1.06,
      vx: (Math.random() * 26 - 13) / w,
      vy: -(16 + Math.random() * 34) / h,
      size: 0.85 + Math.random() * 1.9,
      life: 5 + Math.random() * 5,
      maxLife: 1,
      depth: Math.random(),
      phase: Math.random() * TAU,
      tint: Math.random() < 0.35 ? 1 : 0,
      streak: false
    });
    var last = this.particles[this.particles.length - 1];
    last.maxLife = last.life;
  };

  VisualizerStage.prototype._spawnBurst = function (strength) {
    if (!this.options.particles) return;
    var w = Math.max(1, this.vw);
    var h = Math.max(1, this.vh);
    var s = strength || 1;
    var count = Math.round((14 + Math.random() * 10) * clamp(s, 0.4, 1.3));
    var cx = w * 0.5;
    var cy = h * 0.5;
    var baseR = this._portalRadius() * 1.45;
    var pxScale = h / 720;
    for (var i = 0; i < count; i++) {
      if (this.particles.length > 160) break;
      var a = Math.random() * TAU;
      var r = baseR * (0.92 + Math.random() * 0.32);
      var speed = (45 + Math.random() * 135) * pxScale * (0.65 + s * 0.45);
      var life = 0.8 + Math.random() * 1.9;
      this.particles.push({
        kind: "spark",
        x: (cx + Math.cos(a) * r) / w,
        y: (cy + Math.sin(a) * r * 0.88) / h,
        vx: (Math.cos(a) * speed) / w,
        vy: (Math.sin(a) * speed * 0.72 - 22 * pxScale) / h,
        size: 1.1 + Math.random() * 2.6,
        life: life,
        maxLife: life,
        depth: Math.random(),
        phase: Math.random() * TAU,
        tint: Math.random() < 0.4 ? 1 : 0,
        streak: Math.random() < 0.34
      });
    }
  };

  VisualizerStage.prototype._tickParticles = function (now, dt) {
    if (!this.options.particles) {
      this.particles.length = 0;
      return;
    }

    var rate = this.playing ? 7.5 : 3.2;
    if (Math.random() < rate * dt) this._spawnAmbient();

    for (var i = this.particles.length - 1; i >= 0; i--) {
      var p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0 || p.y < -0.08 || p.y > 1.16 || p.x < -0.1 || p.x > 1.1) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === "spark") {
        var drag = Math.exp(-dt * 0.75);
        p.vx *= drag;
        p.vy *= Math.exp(-dt * 0.45);
        p.vx += (Math.random() - 0.5) * 0.01 * dt;
      }
      p.x += (p.vx + Math.sin(p.phase + now * 0.0011) * 0.006) * dt;
      p.y += (p.vy - (p.kind === "spark" ? 0.004 : 0)) * dt;
    }
  };

  VisualizerStage.prototype._drawParticles = function (front, pal) {
    if (!this.options.particles || !this.particles.length) return;
    var ctx = this.ctx;
    var w = this.vw;
    var h = this.vh;
    var scale = h / 720;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      var isFront = p.depth > 0.72;
      if (isFront !== front) continue;
      var ratio = clamp(p.life / p.maxLife, 0, 1);
      var fadeIn = clamp((1 - ratio) * 4.5, 0, 1);
      var fadeOut = clamp(ratio * 2.2, 0, 1);
      var alpha = fadeIn * fadeOut * (p.kind === "spark" ? 0.95 : 0.55);
      if (alpha <= 0.01) continue;
      var x = p.x * w;
      var y = p.y * h;
      var size = Math.max(0.55, p.size * scale * (0.85 + Math.min(0.8, Math.max(0, this.level)) * 0.5));
      var col = p.tint ? pal.warm : pal.accent;
      if (p.streak) {
        ctx.strokeStyle = rgbCss(col, alpha * 0.85);
        ctx.lineWidth = Math.max(0.7, size * 0.72);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - p.vx * w * 0.075, y - p.vy * h * 0.075);
        ctx.stroke();
      } else {

        ctx.fillStyle = rgbCss(col, alpha * 0.16);
        ctx.beginPath();
        ctx.arc(x, y, size * 3.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = rgbCss(col, alpha);
        ctx.beginPath();
        ctx.arc(x, y, size, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  VisualizerStage.prototype._drawPortal = function (now, pal) {
    var ctx = this.ctx;
    var w = this.vw;
    var h = this.vh;
    var cx = w * 0.5;
    var cy = h * 0.5;
    var R = this._portalRadius();
    var t = now / 1000;
    var accent = pal.accent;
    var warm = pal.warm;
    var pulse = this.beatPulse;
    var k;

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    var halo = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 2.55);
    halo.addColorStop(0, rgbCss(accent, 0.18 + Math.min(0.14, Math.max(0, this.level) * 0.11)));
    halo.addColorStop(0.34, rgbCss(accent, 0.085));
    halo.addColorStop(0.72, rgbCss(accent, 0.022));
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 2.55, 0, TAU);
    ctx.fill();
    ctx.restore();

    var rc = this.options.ringColors || {};
    var warmTint = hexToRgb(rc.warm || "#ffd268");
    var cyanTint = hexToRgb(rc.accent || "#5eeff4");
    var violetTint = hexToRgb(rc.violet || "#b281fd");
    var whiteTint = hexToRgb(rc.white || "#eefffa");
    var loops = RING_LOOPS;
    var nPts = RING_NODES;
    var thArr = this._ringTheta;
    var px = this._ringPx;
    var py = this._ringPy;
    var spec = this.ringSpec;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    var breath = 1 + Math.min(0.05, Math.max(0, this.bass) * 0.018);
    var ringMaxR = Math.min(cx, cy) - 6;
    var i, rr, th, sv;
    for (k = 0; k < loops.length; k++) {
      var L = loops[k];
      for (i = 0; i < nPts; i++) {
        sv = spec[i];
        if (sv > 1.08) sv = 1.08;
        rr = R * (L.r * breath + sv * L.amp);
        if (rr > ringMaxR) rr = ringMaxR;
        th = thArr[i];
        px[i] = cx + Math.cos(th) * rr;
        py[i] = cy + Math.sin(th) * rr;
      }

      var path = new Path2D();
      path.moveTo(px[0], py[0]);
      for (i = 1; i < nPts - 1; i++) {
        var qx = (px[i] + px[i + 1]) * 0.5;
        var qy = (py[i] + py[i + 1]) * 0.5;
        path.quadraticCurveTo(px[i], py[i], qx, qy);
      }
      path.lineTo(px[nPts - 1], py[nPts - 1]);

      path.lineTo(px[0], py[0]);
      path.closePath();

      var tint = L.tint === "warm" ? warmTint : L.tint === "accent" ? cyanTint : L.tint === "violet" ? violetTint : whiteTint;
      var core = mixRgb(tint, [255, 255, 255], 0.26);
      ctx.strokeStyle = rgbCss(tint, 0.085 * L.alpha);
      ctx.lineWidth = Math.max(5, R * 0.040);
      ctx.stroke(path);

      ctx.strokeStyle = rgbCss(tint, 0.96 * L.alpha);
      ctx.lineWidth = Math.max(2, R * 0.017 * L.lw);
      ctx.stroke(path);

      ctx.strokeStyle = rgbCss(core, 0.55 * L.alpha);
      ctx.lineWidth = Math.max(1, R * 0.0042 * L.lw);
      ctx.stroke(path);
    }
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.lineCap = "butt";
    var bandGlow = clamp(0.34 + pulse * 0.16, 0, 0.7);
    var ringSpin = this.options.ringSpin == null ? 0.2 : this.options.ringSpin;
    var ringRot = (t * ringSpin * 0.85) % TAU;
    var drawSegmentedBand = function (rIn, rOut, cells, railAlpha, dividerAlpha, pointerEvery, pointerLen, pointerHalf) {
      ctx.beginPath();
      ctx.arc(cx, cy, rIn, 0, TAU);
      ctx.moveTo(cx + rOut, cy);
      ctx.arc(cx, cy, rOut, 0, TAU);
      ctx.strokeStyle = "rgba(232,255,251," + railAlpha + ")";
      ctx.lineWidth = Math.max(1, R * 0.0062);
      ctx.stroke();
      for (var c = 0; c < cells; c++) {
        var a = (c / cells) * TAU - Math.PI * 0.5 + ringRot;
        var ca = Math.cos(a);
        var sa = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(cx + ca * rIn, cy + sa * rIn);
        ctx.lineTo(cx + ca * rOut, cy + sa * rOut);
        ctx.strokeStyle = "rgba(232,255,251," + dividerAlpha + ")";
        ctx.lineWidth = Math.max(1, R * 0.005);
        ctx.stroke();
        if (pointerEvery && c % pointerEvery === 0) {
          var bx = cx + ca * rIn;
          var by = cy + sa * rIn;
          var nx = -sa * pointerHalf;
          var ny = ca * pointerHalf;
          ctx.beginPath();
          ctx.moveTo(cx + ca * (rIn - pointerLen), cy + sa * (rIn - pointerLen));
          ctx.lineTo(bx + nx, by + ny);
          ctx.lineTo(bx - nx, by - ny);
          ctx.closePath();
          ctx.fillStyle = "rgba(232,255,251," + (dividerAlpha + 0.08) + ")";
          ctx.fill();
        }
      }
    };
    drawSegmentedBand(R * 1.255, R * 1.375, 36, 0.38 * (0.8 + bandGlow * 0.6), 0.33 * (0.8 + bandGlow * 0.6), 3, R * 0.032, R * 0.026);

    drawSegmentedBand(R * 1.055, R * 1.155, 24, 0.21 + pulse * 0.08, 0.17 + pulse * 0.06, 0, 0, 0);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.closePath();
    ctx.fillStyle = "#051214";
    ctx.fill();
    ctx.clip();

    var src = this.centerSource || this.centerDefault;
    var sw = src.width || src.naturalWidth || src.videoWidth;
    var sh = src.height || src.naturalHeight || src.videoHeight;
    if (sw && sh) {
      var S = R * 2 * (1.03 + Math.min(0.07, Math.max(0, this.bass) * 0.034) + pulse * 0.012);
      var ratio = sw / sh;
      var dw;
      var dh;
      if (ratio >= 1) {
        dh = S;
        dw = S * ratio;
      } else {
        dw = S;
        dh = S / ratio;
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((t * this.options.spin * 0.85) % TAU);
      ctx.drawImage(src, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }

    var shade = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.3, R * 0.06, cx, cy, R * 1.03);
    shade.addColorStop(0, "rgba(255,255,255,0.07)");
    shade.addColorStop(0.58, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.48)");
    ctx.fillStyle = shade;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.82, Math.PI * 1.04, Math.PI * 1.43);
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = Math.max(2, R * 0.036);
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R + Math.max(2.5, R * 0.025), 0, TAU);
    ctx.strokeStyle = "rgba(2,9,11,0.78)";
    ctx.lineWidth = Math.max(6, R * 0.052);
    ctx.stroke();

    ctx.globalCompositeOperation = "screen";
    ctx.beginPath();
    ctx.arc(cx, cy, R + 1.2, 0, TAU);
    ctx.strokeStyle = rgbCss(accent, 0.62);
    ctx.lineWidth = Math.max(2, R * 0.02);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, R - 1, 0, TAU);
    ctx.strokeStyle = "rgba(240,255,252,0.9)";
    ctx.lineWidth = Math.max(1.2, R * 0.008);
    ctx.stroke();

    for (k = 0; k < 3; k++) {
      var st = t * (0.34 - k * 0.1) + k * (TAU / 3);
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.037, st, st + 0.36 + pulse * 0.06);
      ctx.strokeStyle = rgbCss(k === 1 ? warm : accent, 0.76);
      ctx.lineWidth = Math.max(2, R * 0.017);
      ctx.stroke();
    }

    for (k = 0; k < 2; k++) {
      var sa = -t * (0.15 + k * 0.08) + k * Math.PI + 0.6;
      var sx = cx + Math.cos(sa) * R * 1.36;
      var sy = cy + Math.sin(sa) * R * 1.36;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(2, R * 0.016), 0, TAU);
      ctx.fillStyle = rgbCss(warm, 0.85);
      ctx.fill();
    }

    var audioEl = this.audioEl;
    var hasTrack = false;
    var progress = 0;
    if (audioEl && isFinite(audioEl.duration) && audioEl.duration > 0.08) {
      hasTrack = true;
      progress = clamp((audioEl.currentTime || 0) / audioEl.duration, 0, 1);
    }
    var pr = R * 1.185;
    var pStart = -Math.PI * 0.5;
    var live = this.playing ? 1 : 0.62;
    var boost = 1 + Math.min(0.55, Math.max(0, this.bass) * 0.38 + this.beatPulse * 0.24);
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    ctx.beginPath();
    ctx.arc(cx, cy, pr, 0, TAU);
    ctx.strokeStyle = "rgba(236,255,250,0.17)";
    ctx.lineWidth = Math.max(2, R * 0.015);
    ctx.stroke();

    if (progress > 0.002) {
      var pEnd = pStart + TAU * Math.min(1, progress);
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.arc(cx, cy, pr, pStart, pEnd);
      ctx.strokeStyle = rgbCss(mixRgb(warm, [255, 220, 140], 0.6), 0.23 * live * boost);
      ctx.lineWidth = Math.max(8, R * 0.074);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, pr, pStart, pEnd);
      ctx.strokeStyle = rgbCss([255, 236, 190], 0.93 * live);
      ctx.lineWidth = Math.max(3.2, R * 0.029 * Math.min(1.3, boost));
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, pr, pStart, pEnd);
      ctx.strokeStyle = "rgba(255,255,255," + (0.95 * live).toFixed(3) + ")";
      ctx.lineWidth = Math.max(1.3, R * 0.010);
      ctx.stroke();

      var hx = cx + Math.cos(pEnd) * pr;
      var hy = cy + Math.sin(pEnd) * pr;
      var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, R * 0.165);
      hg.addColorStop(0, "rgba(255,255,255," + (0.96 * live).toFixed(3) + ")");
      hg.addColorStop(0.28, "rgba(255,228,160," + (0.62 * live).toFixed(3) + ")");
      hg.addColorStop(1, "rgba(255,220,150,0)");
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(hx, hy, R * 0.165, 0, TAU);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(hx, hy, Math.max(2.2, R * 0.021), 0, TAU);
      ctx.fillStyle = "rgba(255,255,255," + (0.98 * live).toFixed(3) + ")";
      ctx.fill();
    } else {

      var gx = cx;
      var gy = cy - pr;
      var pg = ctx.createRadialGradient(gx, gy, 0, gx, gy, R * 0.075);
      pg.addColorStop(0, "rgba(255,244,215,0.55)");
      pg.addColorStop(1, "rgba(255,230,170,0)");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(gx, gy, R * 0.075, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  };

  VisualizerStage.prototype._loop = function (now) {
    this._raf = global.requestAnimationFrame(this._loop);
    if (this.vw < 2 || this.vh < 2) {
      this._resize();
      if (this.vw < 2 || this.vh < 2) return;
    }
    var dt = Math.min(0.05, Math.max(0.001, (now - this._last) / 1000));
    this._last = now;
    this._now = now;

    this._updateAudio(now, dt);
    var pal = this._currentPalette(now);
    this._pal = pal;

    var ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (this._filterSupported) ctx.filter = "none";
    ctx.clearRect(0, 0, this.vw, this.vh);

    this._driftX = Math.sin(now * 0.00007) * this.vw * 0.006;
    this._driftY = Math.cos(now * 0.000053) * this.vh * 0.004;

    var shake = this._chargeShake(now);
    if (shake) {
      ctx.save();
      ctx.translate(this.vw * 0.5 + shake.dx, this.vh * 0.5 + shake.dy);
      ctx.rotate(shake.rot);
      ctx.scale(shake.scale, shake.scale);
      ctx.translate(-this.vw * 0.5, -this.vh * 0.5);
    }

    this._drawBackdrop(now);

    if (this.options.bgDim > 0) {
      ctx.fillStyle = "rgba(2,6,8," + clamp(Number(this.options.bgDim), 0, 0.85) + ")";
      ctx.fillRect(0, 0, this.vw, this.vh);
    }

    this._drawAtmosphere(now, pal, false);

    if (this.options.spectrum) this._drawSpectrum(now, pal);
    if (this.options.waveform) this._drawWaveform(now, pal);

    this._tickParticles(now, dt);
    this._drawParticles(false, pal);

    this._drawPortal(now, pal);
    this._drawParticles(true, pal);

    this._drawAtmosphere(now, pal, true);
    if (shake) ctx.restore();
    this._applyWhipBlur(this._whipBlurAmount(now));
  };

  VisualizerStage.prototype.destroy = function () {
    global.cancelAnimationFrame(this._raf);
    if (this._ro) this._ro.disconnect();
    global.removeEventListener("resize", this._onResize);
  };

  global.MusicViz = {
    VisualizerStage: VisualizerStage,
    EFFECTS: EFFECTS,
    CONCRETE_EFFECTS: CONCRETE_EFFECTS,
    createDemoArtwork: createDemoArtwork,
    normalizeImage: normalizeImage,
    extractPalette: extractPalette,
    drawCover: drawCover,
    makeCanvas: makeCanvas
  };
})(window);
