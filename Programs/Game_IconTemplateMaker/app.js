(function () {
  "use strict";

  const D = window.ICON_DATA;
  const SIZE = D.canvas[0];
  const TB = D.textboard;

  const els = {
    previewPane: document.getElementById("previewPane"),
    stageWrap: document.getElementById("stageWrap"),
    stage: document.getElementById("stage"),
    bgLayer: document.getElementById("bgLayer"),
    groundLayer: document.getElementById("groundLayer"),
    textBoard: document.getElementById("textBoard"),
    tbPanel: document.getElementById("tbPanel"),
    tbInner: document.getElementById("tbInner"),
    tbText: document.getElementById("tbText"),
    ballShadow: document.getElementById("ballShadow"),
    ballLayer: document.getElementById("ballLayer"),
    logoLayer: document.getElementById("logoLayer"),
    popLayer: document.getElementById("popLayer"),
    ballGrid: document.getElementById("ballGrid"),
    ballCount: document.getElementById("ballCount"),
    ballToggle: document.getElementById("ballToggle"),
    ballX: document.getElementById("ballX"),
    ballY: document.getElementById("ballY"),
    ballScale: document.getElementById("ballScale"),
    ballScaleValue: document.getElementById("ballScaleValue"),
    ballReset: document.getElementById("ballReset"),
    popToggle: document.getElementById("popToggle"),
    logoToggle: document.getElementById("logoToggle"),
    textToggle: document.getElementById("textToggle"),
    textboardControls: document.getElementById("textboardControls"),
    textboardOffHint: document.getElementById("textboardOffHint"),
    textInput: document.getElementById("textInput"),
    fontSelect: document.getElementById("fontSelect"),
    fontUpload: document.getElementById("fontUpload"),
    fontStatus: document.getElementById("fontStatus"),
    fontSize: document.getElementById("fontSize"),
    fontSizeValue: document.getElementById("fontSizeValue"),
    panelW: document.getElementById("panelW"),
    panelWValue: document.getElementById("panelWValue"),
    panelH: document.getElementById("panelH"),
    panelHValue: document.getElementById("panelHValue"),
    strokeWidth: document.getElementById("strokeWidth"),
    strokeWidthValue: document.getElementById("strokeWidthValue"),
    bgInput: document.getElementById("bgInput"),
    bgReset: document.getElementById("bgReset"),
    bgHint: document.getElementById("bgHint"),
    resetBtn: document.getElementById("resetBtn"),
    downloadBtn: document.getElementById("downloadBtn"),
    shadowScale: document.getElementById("shadowScale"),
    shadowScaleValue: document.getElementById("shadowScaleValue"),
    shadowX: document.getElementById("shadowX"),
    shadowY: document.getElementById("shadowY"),
    shadowReset: document.getElementById("shadowReset"),
    shadowBlur: document.getElementById("shadowBlur"),
    shadowBlurValue: document.getElementById("shadowBlurValue"),
    groundX: document.getElementById("groundX"),
    groundY: document.getElementById("groundY"),
    groundScale: document.getElementById("groundScale"),
    groundScaleValue: document.getElementById("groundScaleValue"),
    groundReset: document.getElementById("groundReset"),
    exportCanvas: document.getElementById("exportCanvas")
  };

  const groundCtx = els.groundLayer.getContext("2d");
  const shadowCtx = els.ballShadow.getContext("2d");
  const exportCtx = els.exportCanvas.getContext("2d");

  function defaultState() {
    const ground = {};
    D.grounds.forEach(function (g) {
      ground[g.id] = {};
      g.pieces.forEach(function (p) {
        ground[g.id][p.id] = p.color;
      });
    });
    return {
      background: D.background.default,
      ball: D.defaultBall,
      pop: D.popEffect.visible === true,
      logo: D.logo.visible !== false,
      textBoard: TB.visible === true,
      text: TB.text,
      font: TB.fontKey || (window.RSFonts ? window.RSFonts.defaultKey : "allo"),
      textColor: TB.color,
      fontSize: TB.fontSize,
      panelW: TB.w,
      panelH: TB.h,
      fillColor: TB.fillColor,
      strokeColor: TB.strokeColor,
      strokeWidth: TB.strokeWidth,
      shadowColor: D.ballShadow.color,
      shadowBlur: 0,
      shadowScale: 100,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      ballOffsetX: 0,
      ballOffsetY: 0,
      ballScale: 100,
      groundOffsetX: 0,
      groundOffsetY: 0,
      groundScale: 100,
      ground: ground
    };
  }

  let state = defaultState();
  let fontPicker = null;
  let backgroundObjectUrl = null;
  let bgImage = null;

  const images = {};
  const tintCache = {};
  let groundFrame = 0;

  function groundById(id) {
    return D.grounds.filter(function (g) { return g.id === id; })[0];
  }

  function ballById(id) {
    return D.balls.filter(function (b) { return b.id === id; })[0] || D.balls[0];
  }

  function setRect(el, x, y, w, h) {
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.style.width = w + "px";
    el.style.height = h + "px";
  }

  function tintCanvas(piece, color) {
    const key = piece.file;
    const img = images[piece.file];
    let entry = tintCache[key];
    if (!entry) {
      const canvas = document.createElement("canvas");
      entry = { canvas: canvas, color: null };
      tintCache[key] = entry;
    }
    if (!img || !img.naturalWidth) return entry.canvas;
    if (entry.canvas.width !== img.naturalWidth || entry.canvas.height !== img.naturalHeight) {
      entry.canvas.width = img.naturalWidth;
      entry.canvas.height = img.naturalHeight;
      entry.color = null;
    }
    if (entry.color !== color) {
      const ctx = entry.canvas.getContext("2d");
      const img = images[piece.file];
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
      ctx.drawImage(img, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, entry.canvas.width, entry.canvas.height);
      entry.color = color;
    }
    return entry.canvas;
  }

  const GROUND_ORDER = ["ground2", "ground1"];

  function drawGrounds(ctx, clear) {
    if (!ctx) return false;
    let ready = true;
    if (clear !== false) ctx.clearRect(0, 0, SIZE, SIZE);
    const t = groundTransform();
    ctx.save();
    ctx.translate(t.cx, t.cy);
    ctx.scale(t.scale, t.scale);
    ctx.translate(-groundBase.x, -groundBase.y);
    GROUND_ORDER.forEach(function (gid) {
      const g = groundById(gid);
      g.pieces.forEach(function (p) {
        const img = images[p.file];
        if (!img || !img.naturalWidth) {
          ready = false;
          return;
        }
        ctx.drawImage(tintCanvas(p, state.ground[gid][p.id]), p.x, p.y);
      });
    });
    ctx.restore();
    return ready;
  }

  function scheduleGrounds() {
    if (groundFrame) return;
    groundFrame = requestAnimationFrame(function () {
      groundFrame = 0;
      drawGrounds(groundCtx);
    });
  }


  let ballGridOpen = false;

  function setBallGridOpen(open) {
    ballGridOpen = !!open;
    els.ballGrid.classList.toggle("collapsed", !ballGridOpen);
    els.ballToggle.textContent = ballGridOpen ? "收起" : "展开";
    els.ballToggle.setAttribute("aria-expanded", ballGridOpen ? "true" : "false");
  }

  function buildBallGrid() {
    els.ballCount.textContent = D.balls.length + " 款";
    setBallGridOpen(false);
    D.balls.forEach(function (ball) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ball-btn";
      btn.dataset.ball = ball.id;
      btn.title = ball.name;
      const img = document.createElement("img");
      img.src = ball.file;
      img.alt = ball.name;
      const label = document.createElement("span");
      label.textContent = ball.name;
      btn.appendChild(img);
      btn.appendChild(label);
      btn.addEventListener("click", function () {
        // 折叠状态下展示的当前皮肤本身就是「展开」入口
        if (!ballGridOpen) {
          setBallGridOpen(true);
          return;
        }
        state.ball = ball.id;
        renderStage();
        syncControls();
        // 换好皮肤后自动收起，只保留当前皮肤
        setBallGridOpen(false);
      });
      els.ballGrid.appendChild(btn);
    });
  }

  const groundFields = {};
  const textFields = {};
  let colorFieldPopover = null;
  let activeColorField = null;
  let activeColorAnchor = null;

  function clampByte(value) {
    const n = Number(value);
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.min(255, Math.round(n)));
  }

  function parseHex(value) {
    let s = String(value == null ? "" : value).trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(s)) {
      s = s.split("").map(function (c) { return c + c; }).join("");
    }
    if (!/^[0-9a-f]{6}$/i.test(s)) return null;
    const n = parseInt(s, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(rgb) {
    return "#" + [rgb.r, rgb.g, rgb.b].map(function (v) {
      const part = clampByte(v).toString(16).toUpperCase();
      return part.length === 1 ? "0" + part : part;
    }).join("");
  }

  function buildColorPopover() {
    const pop = document.createElement("div");
    pop.className = "color-popover";
    pop.hidden = true;
    pop.innerHTML =
      '<input type="color" class="cp-native" aria-label="系统取色器">' +
      '<div class="cp-body">' +
        '<label class="cp-row"><span>Hex</span><input type="text" class="cp-hex" maxlength="7" spellcheck="false" autocomplete="off"></label>' +
        '<div class="cp-row cp-rgb"><span>RGB</span>' +
          '<input type="text" class="cp-r" inputmode="numeric" maxlength="3" aria-label="红">' +
          '<input type="text" class="cp-g" inputmode="numeric" maxlength="3" aria-label="绿">' +
          '<input type="text" class="cp-b" inputmode="numeric" maxlength="3" aria-label="蓝">' +
        "</div>" +
      "</div>";
    document.body.appendChild(pop);

    const native = pop.querySelector(".cp-native");
    const hexInput = pop.querySelector(".cp-hex");
    const rInput = pop.querySelector(".cp-r");
    const gInput = pop.querySelector(".cp-g");
    const bInput = pop.querySelector(".cp-b");

    function applyRgb(rgb) {
      if (!activeColorField) return;
      activeColorField.set(rgbToHex(rgb));
      hexInput.value = activeColorField.value;
      native.value = activeColorField.value;
    }

    hexInput.addEventListener("input", function () {
      const rgb = parseHex(hexInput.value);
      if (!rgb) return;
      applyRgb(rgb);
      rInput.value = rgb.r;
      gInput.value = rgb.g;
      bInput.value = rgb.b;
    });

    [rInput, gInput, bInput].forEach(function (input) {
      input.addEventListener("input", function () {
        if (rInput.value === "" || gInput.value === "" || bInput.value === "") return;
        const rgb = {
          r: clampByte(rInput.value),
          g: clampByte(gInput.value),
          b: clampByte(bInput.value)
        };
        applyRgb(rgb);
      });
      input.addEventListener("blur", function () {
        if (!activeColorField) return;
        const rgb = parseHex(activeColorField.value) || { r: 0, g: 0, b: 0 };
        rInput.value = rgb.r;
        gInput.value = rgb.g;
        bInput.value = rgb.b;
      });
    });

    native.addEventListener("input", function () {
      const rgb = parseHex(native.value);
      if (!rgb) return;
      applyRgb(rgb);
      hexInput.value = native.value;
      rInput.value = rgb.r;
      gInput.value = rgb.g;
      bInput.value = rgb.b;
    });

    pop.addEventListener("keydown", function (event) {
      if (event.key === "Escape" || event.key === "Enter") {
        event.preventDefault();
        const anchor = activeColorAnchor;
        closeColorPopover();
        if (anchor) anchor.focus();
      }
    });

    document.addEventListener("pointerdown", function (event) {
      if (pop.hidden) return;
      if (pop.contains(event.target)) return;
      if (event.target.closest && event.target.closest(".color-field")) return;
      closeColorPopover();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeColorPopover();
    });

    window.addEventListener("scroll", function () {
      if (activeColorAnchor) positionColorPopover(activeColorAnchor);
    }, true);

    window.addEventListener("resize", function () {
      if (activeColorAnchor) positionColorPopover(activeColorAnchor);
    });

    colorFieldPopover = {
      el: pop,
      native: native,
      hex: hexInput,
      r: rInput,
      g: gInput,
      b: bInput
    };
  }

  function positionColorPopover(anchor) {
    const rect = anchor.getBoundingClientRect();
    const pop = colorFieldPopover.el;
    const size = pop.getBoundingClientRect();
    let top = rect.bottom + 8;
    if (top + size.height > window.innerHeight - 8) top = rect.top - size.height - 8;
    if (top < 8) top = 8;
    let left = rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - size.width - 8));
    pop.style.top = top + "px";
    pop.style.left = left + "px";
  }

  function openColorPopover(field, anchor) {
    if (!colorFieldPopover) return;
    const pop = colorFieldPopover;
    const rgb = parseHex(field.value) || { r: 0, g: 0, b: 0 };
    activeColorField = field;
    activeColorAnchor = anchor;
    pop.el.hidden = false;
    pop.hex.value = field.value;
    pop.r.value = rgb.r;
    pop.g.value = rgb.g;
    pop.b.value = rgb.b;
    pop.native.value = field.value;
    positionColorPopover(anchor);
    pop.hex.focus();
    pop.hex.select();
    anchor.setAttribute("aria-expanded", "true");
  }

  function closeColorPopover() {
    if (!colorFieldPopover || colorFieldPopover.el.hidden) return;
    colorFieldPopover.el.hidden = true;
    if (activeColorAnchor) activeColorAnchor.setAttribute("aria-expanded", "false");
    activeColorField = null;
    activeColorAnchor = null;
  }

  function createColorField(host, initial, onChange) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "color-field";
    el.setAttribute("aria-haspopup", "true");
    el.setAttribute("aria-expanded", "false");

    const swatch = document.createElement("span");
    swatch.className = "swatch";
    const hex = document.createElement("span");
    hex.className = "hex";
    el.appendChild(swatch);
    el.appendChild(hex);

    let value = rgbToHex(parseHex(initial) || { r: 0, g: 0, b: 0 });

    function paint() {
      swatch.style.backgroundColor = value;
      hex.textContent = value;
      el.setAttribute("aria-label", "颜色 " + value);
    }

    paint();

    const field = {
      el: el,
      get value() { return value; },
      set: function (next, silent) {
        const rgb = parseHex(next);
        if (!rgb) return;
        value = rgbToHex(rgb);
        paint();
        if (!silent) onChange(value);
      }
    };

    el.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      openColorPopover(field, el);
    });

    host.appendChild(el);
    return field;
  }

  function buildColorFields() {
    D.grounds.forEach(function (g) {
      groundFields[g.id] = {};
    });

    textFields.textColor = createColorField(document.getElementById("textColorField"), state.textColor, function (hex) {
      state.textColor = hex;
      showTextBoard();
      renderTextBoard();
    });
    textFields.fillColor = createColorField(document.getElementById("fillColorField"), state.fillColor, function (hex) {
      state.fillColor = hex;
      showTextBoard();
      renderTextBoard();
    });
    textFields.strokeColor = createColorField(document.getElementById("strokeColorField"), state.strokeColor, function (hex) {
      state.strokeColor = hex;
      showTextBoard();
      renderTextBoard();
    });
    textFields.shadowColor = createColorField(document.getElementById("shadowColorField"), state.shadowColor, function (hex) {
      state.shadowColor = hex;
      renderShadow();
    });
  }

  function buildGroundControls() {
    D.grounds.forEach(function (g) {
      const host = document.querySelector('.color-grid[data-ground="' + g.id + '"]');
      g.pieces.forEach(function (p) {
        const item = document.createElement("div");
        item.className = "color-item";
        const name = document.createElement("span");
        name.textContent = p.label;
        name.title = g.name + " " + p.label;
        const slot = document.createElement("span");
        slot.className = "color-field-slot";
        item.appendChild(name);
        item.appendChild(slot);
        host.appendChild(item);
        groundFields[g.id][p.id] = createColorField(slot, p.color, function (hex) {
          state.ground[g.id][p.id] = hex;
          drawGrounds(groundCtx);
        });
      });
    });
  }

  function preload() {
    const urls = {};
    D.balls.forEach(function (b) { urls[b.file] = true; });
    urls[D.ballShadow.mask] = true;
    urls[D.logo.file] = true;
    urls[D.popEffect.file] = true;
    urls[D.background.default] = true;
    D.grounds.forEach(function (g) {
      g.pieces.forEach(function (p) { urls[p.file] = true; });
    });
    Object.keys(urls).forEach(function (url) {
      const img = new Image();
      img.src = url;
      images[url] = img;
      img.addEventListener("load", function () {
        scheduleGrounds();
        renderShadow();
      });
    });
  }

  function ensureLoaded(img) {
    if (!img) return Promise.resolve();
    if (img.complete && img.naturalWidth) return Promise.resolve();
    if (img.decode) return img.decode().catch(function () {});
    return new Promise(function (resolve) {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
    });
  }

  function waitForImages() {
    const list = Object.keys(images).map(function (key) { return images[key]; });
    if (bgImage && list.indexOf(bgImage) === -1) list.push(bgImage);
    return Promise.all(list.map(ensureLoaded));
  }

  function ballBaseCenter(ball) {
    const b = ball || ballById(state.ball);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }

  function ballRect() {
    const ball = ballById(state.ball);
    const scale = state.ballScale / 100;
    const w = ball.w * scale;
    const h = ball.h * scale;
    const base = ballBaseCenter(ball);
    const cx = base.x + state.ballOffsetX;
    const cy = base.y + state.ballOffsetY;
    return { x: cx - w / 2, y: cy - h / 2, w: w, h: h, cx: cx, cy: cy };
  }

  function shadowBaseCenter() {
    return {
      x: D.ballShadow.x + D.ballShadow.w / 2,
      y: D.ballShadow.y + D.ballShadow.h / 2
    };
  }

  function shadowRect() {
    const scale = state.shadowScale / 100;
    const w = D.ballShadow.w * scale;
    const h = D.ballShadow.h * scale;
    const base = shadowBaseCenter();
    const cx = base.x + state.shadowOffsetX;
    const cy = base.y + state.shadowOffsetY;
    return { x: cx - w / 2, y: cy - h / 2, w: w, h: h, cx: cx, cy: cy };
  }

  const groundBase = (function () {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    D.grounds.forEach(function (g) {
      g.pieces.forEach(function (p) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x + p.w);
        maxY = Math.max(maxY, p.y + p.h);
      });
    });
    return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  })();

  function groundTransform() {
    return {
      cx: groundBase.x + state.groundOffsetX,
      cy: groundBase.y + state.groundOffsetY,
      scale: state.groundScale / 100
    };
  }

  // 文字板与地面共用同一套变换，保持其相对地面的左侧锚定
  function applyGroundTransformToLayer(layer) {
    const t = groundTransform();
    const tx = t.cx - groundBase.x * t.scale;
    const ty = t.cy - groundBase.y * t.scale;
    layer.style.transformOrigin = "0 0";
    layer.style.transform = "translate(" + tx + "px, " + ty + "px) scale(" + t.scale + ")";
  }

  function renderShadow() {
    shadowCtx.clearRect(0, 0, SIZE, SIZE);
    drawShadow(shadowCtx);
  }

  function boxBlurH(src, dst, w, h, r) {
    const win = r * 2 + 1;
    for (let y = 0; y < h; y += 1) {
      const row = y * w;
      let sum = 0;
      for (let x = -r; x <= r; x += 1) sum += src[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x += 1) {
        dst[row + x] = sum / win;
        sum += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
      }
    }
  }

  function boxBlurV(src, dst, w, h, r) {
    const win = r * 2 + 1;
    for (let x = 0; x < w; x += 1) {
      let sum = 0;
      for (let y = -r; y <= r; y += 1) sum += src[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y += 1) {
        dst[y * w + x] = sum / win;
        sum += src[Math.min(h - 1, y + r + 1) * w + x] - src[Math.max(0, y - r) * w + x];
      }
    }
  }

  function blurredAlphaCanvas(canvas, radius) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext("2d");
    const img = ctx.getImageData(0, 0, w, h);
    const a = new Float32Array(w * h);
    const b = new Float32Array(w * h);
    let peak = 0;
    for (let i = 0; i < w * h; i += 1) {
      a[i] = img.data[i * 4 + 3];
      if (a[i] > peak) peak = a[i];
    }
    const r = Math.max(1, Math.round(radius));
    for (let pass = 0; pass < 3; pass += 1) {
      boxBlurH(a, b, w, h, r);
      boxBlurV(b, a, w, h, r);
    }
    let blurredPeak = 0;
    for (let i = 0; i < w * h; i += 1) if (a[i] > blurredPeak) blurredPeak = a[i];
    const gain = blurredPeak > 0 ? Math.min(8, peak / blurredPeak) : 1;
    for (let i = 0; i < w * h; i += 1) {
      img.data[i * 4] = 255;
      img.data[i * 4 + 1] = 255;
      img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = Math.min(255, a[i] * gain);
    }
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    out.getContext("2d").putImageData(img, 0, 0);
    return out;
  }

  const shadowBlurCache = [];
  let shadowTintCanvas = null;

  function shadowBlurSource(radius) {
    const key = Math.max(1, Math.round(radius));
    for (let i = 0; i < shadowBlurCache.length; i += 1) {
      if (shadowBlurCache[i].radius === key) {
        const hit = shadowBlurCache.splice(i, 1)[0];
        shadowBlurCache.push(hit);
        return hit;
      }
    }
    const maskImg = images[D.ballShadow.mask];
    if (!maskImg || !maskImg.naturalWidth) return null;
    const pad = Math.ceil(key * 3);
    const base = document.createElement("canvas");
    base.width = maskImg.naturalWidth + pad * 2;
    base.height = maskImg.naturalHeight + pad * 2;
    const grow = 1 + (key * 2.2) / D.ballShadow.w;
    const dw = maskImg.naturalWidth * grow;
    const dh = maskImg.naturalHeight * grow;
    base.getContext("2d", { willReadFrequently: true }).drawImage(
      maskImg,
      pad + (maskImg.naturalWidth - dw) / 2,
      pad + (maskImg.naturalHeight - dh) / 2,
      dw,
      dh
    );
    const blurred = blurredAlphaCanvas(base, key);
    const entry = { radius: key, canvas: blurred, pad: pad };
    shadowBlurCache.push(entry);
    while (shadowBlurCache.length > 4) shadowBlurCache.shift();
    return entry;
  }

  function tintShadowSource(source) {
    const w = source.width || source.naturalWidth;
    const h = source.height || source.naturalHeight;
    if (!shadowTintCanvas) shadowTintCanvas = document.createElement("canvas");
    if (shadowTintCanvas.width !== w || shadowTintCanvas.height !== h) {
      shadowTintCanvas.width = w;
      shadowTintCanvas.height = h;
    }
    const tctx = shadowTintCanvas.getContext("2d");
    tctx.globalCompositeOperation = "source-over";
    tctx.clearRect(0, 0, w, h);
    tctx.drawImage(source, 0, 0);
    tctx.globalCompositeOperation = "source-in";
    tctx.fillStyle = state.shadowColor;
    tctx.fillRect(0, 0, w, h);
    return shadowTintCanvas;
  }

  function drawShadow(ctx) {
    const maskImg = images[D.ballShadow.mask];
    if (!maskImg || !maskImg.naturalWidth) return;
    const rect = shadowRect();
    const radius = Math.round(state.shadowBlur);
    const scale = rect.w / D.ballShadow.w;
    if (radius > 0) {
      const entry = shadowBlurSource(radius);
      if (!entry) return;
      const pad = entry.pad;
      const tinted = tintShadowSource(entry.canvas);
      ctx.drawImage(
        tinted,
        rect.x - pad * scale,
        rect.y - pad * scale,
        (D.ballShadow.w + pad * 2) * scale,
        (D.ballShadow.h + pad * 2) * scale
      );
      return;
    }
    const tinted = tintShadowSource(maskImg);
    ctx.drawImage(tinted, rect.x, rect.y, rect.w, rect.h);
  }

  function renderBall() {
    const ball = ballById(state.ball);
    const rect = ballRect();
    setRect(els.ballLayer, rect.x, rect.y, rect.w, rect.h);
    els.ballLayer.src = ball.file;
  }

  function renderStage() {
    els.bgLayer.src = state.background;

    renderBall();

    renderShadow();

    setRect(els.logoLayer, D.logo.x, D.logo.y, D.logo.w, D.logo.h);
    els.logoLayer.src = D.logo.file;
    els.logoLayer.hidden = !state.logo;

    setRect(els.popLayer, D.popEffect.x, D.popEffect.y, D.popEffect.w, D.popEffect.h);
    els.popLayer.src = D.popEffect.file;
    els.popLayer.hidden = !state.pop;

    updateTextBoardVisibility();
    renderTextBoard();
    drawGrounds(groundCtx);
  }

  function textBoardTop(h) {
    return TB.y + TB.h - h;
  }

  function renderTextBoard() {
    const sw = state.strokeWidth;
    const w = state.panelW;
    const h = state.panelH;
    const r = TB.radius;
    const top = textBoardTop(h);

    applyGroundTransformToLayer(els.textBoard);

    setRect(els.tbPanel, TB.x, top, w, h);
    els.tbPanel.style.backgroundColor = state.strokeColor;
    els.tbPanel.style.borderRadius = r + "px " + r + "px 0 0";

    els.tbInner.style.left = sw + "px";
    els.tbInner.style.top = sw + "px";
    els.tbInner.style.width = Math.max(0, w - sw * 2) + "px";
    els.tbInner.style.height = Math.max(0, h - sw * 2) + "px";
    els.tbInner.style.backgroundColor = state.fillColor;
    const ir = Math.max(0, r - sw);
    els.tbInner.style.borderRadius = ir + "px " + ir + "px 0 0";
    els.tbInner.style.display = sw > 0 ? "block" : "none";
    if (sw <= 0) {
      els.tbPanel.style.backgroundColor = state.fillColor;
    }

    const textX = TB.align === "left" ? TB.x + TB.paddingLeft : TB.x + w / 2;
    const textY = top + h / 2 + state.fontSize * 0.35;
    els.tbText.setAttribute("text-anchor", TB.align === "left" ? "start" : "middle");
    els.tbText.setAttribute("x", textX);
    els.tbText.setAttribute("y", textY);
    els.tbText.style.fontSize = state.fontSize + "px";
    els.tbText.style.fontFamily = window.RSFonts
      ? window.RSFonts.familyOf(state.font)
      : '"Urbanist", "PingFang SC", sans-serif';
    els.tbText.style.fontWeight = "700";
    els.tbText.setAttribute("fill", state.textColor);
    els.tbText.textContent = state.text || " ";
  }

  function updateTextBoardVisibility() {
    const on = state.textBoard;
    els.textToggle.checked = on;
    els.textBoard.hidden = !on;
    els.textboardControls.hidden = !on;
    els.textboardOffHint.hidden = on;
  }

  function syncTransformControls() {
    const ball = ballRect();
    els.ballX.value = Math.round(ball.cx);
    els.ballY.value = Math.round(ball.cy);
    els.ballScale.value = state.ballScale;
    els.ballScaleValue.textContent = state.ballScale + "%";

    const shadow = shadowRect();
    els.shadowX.value = Math.round(shadow.cx);
    els.shadowY.value = Math.round(shadow.cy);
    els.shadowScale.value = state.shadowScale;
    els.shadowScaleValue.textContent = state.shadowScale + "%";

    const ground = groundTransform();
    els.groundX.value = Math.round(ground.cx);
    els.groundY.value = Math.round(ground.cy);
    els.groundScale.value = state.groundScale;
    els.groundScaleValue.textContent = state.groundScale + "%";
  }

  function syncControls() {
    els.popToggle.checked = state.pop;
    els.logoToggle.checked = state.logo;
    updateTextBoardVisibility();

    els.textInput.value = state.text;
    if (els.fontSelect) els.fontSelect.value = state.font;
    els.fontSize.value = state.fontSize;
    els.fontSizeValue.textContent = state.fontSize + "px";
    els.panelW.value = state.panelW;
    els.panelWValue.textContent = state.panelW + "px";
    els.panelH.value = state.panelH;
    els.panelHValue.textContent = state.panelH + "px";
    els.strokeWidth.value = state.strokeWidth;
    els.strokeWidthValue.textContent = state.strokeWidth + "px";
    els.shadowBlur.value = state.shadowBlur;
    els.shadowBlurValue.textContent = state.shadowBlur + "px";
    syncTransformControls();

    const buttons = els.ballGrid.querySelectorAll(".ball-btn");
    for (let i = 0; i < buttons.length; i += 1) {
      buttons[i].classList.toggle("selected", buttons[i].dataset.ball === state.ball);
    }

    D.grounds.forEach(function (g) {
      g.pieces.forEach(function (p) {
        const field = groundFields[g.id] && groundFields[g.id][p.id];
        if (field) field.set(state.ground[g.id][p.id], true);
      });
    });

    if (textFields.textColor) {
      textFields.textColor.set(state.textColor, true);
      textFields.fillColor.set(state.fillColor, true);
      textFields.strokeColor.set(state.strokeColor, true);
      textFields.shadowColor.set(state.shadowColor, true);
    }
  }

  function applyAll() {
    renderStage();
    syncControls();
  }

  function showTextBoard() {
    if (!state.textBoard) {
      state.textBoard = true;
      updateTextBoardVisibility();
    }
  }

  function fitStage() {
    const style = getComputedStyle(els.previewPane);
    const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const hint = els.previewPane.querySelector(".preview-hint");
    const hintH = hint ? hint.offsetHeight + 14 : 0;
    const narrow = window.matchMedia("(max-width: 1080px)").matches;
    const availW = Math.max(120, els.previewPane.clientWidth - padX);
    const viewportH = window.innerHeight - padY - hintH;
    const availH = narrow
      ? viewportH * 0.62
      : Math.min(els.previewPane.clientHeight - padY - hintH, viewportH);
    const scale = Math.max(0.08, Math.min(availW, availH) / SIZE);
    els.stage.style.transform = "scale(" + scale + ")";
    els.stageWrap.style.width = SIZE * scale + "px";
    els.stageWrap.style.height = SIZE * scale + "px";
  }

  function roundRectPath(context, x, y, w, h, radii) {
    const tl = radii[0] || 0;
    const tr = radii[1] || 0;
    const br = radii[2] || 0;
    const bl = radii[3] || 0;
    context.beginPath();
    context.moveTo(x + tl, y);
    context.lineTo(x + w - tr, y);
    context.arcTo(x + w, y, x + w, y + tr, tr);
    context.lineTo(x + w, y + h - br);
    context.arcTo(x + w, y + h, x + w - br, y + h, br);
    context.lineTo(x + bl, y + h);
    context.arcTo(x, y + h, x, y + h - bl, bl);
    context.lineTo(x, y + tl);
    context.arcTo(x, y, x + tl, y, tl);
    context.closePath();
  }

  function drawCover(context, img, w, h) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    context.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function drawTextBoard(context) {
    const w = state.panelW;
    const h = state.panelH;
    const sw = state.strokeWidth;
    const r = TB.radius;
    const top = textBoardTop(h);

    // 与地面共用同一套平移 + 缩放，文字板始终锚定在地面左侧
    const t = groundTransform();
    context.save();
    context.translate(t.cx - groundBase.x * t.scale, t.cy - groundBase.y * t.scale);
    context.scale(t.scale, t.scale);

    if (sw > 0) {
      roundRectPath(context, TB.x, top, w, h, [r, r, 0, 0]);
      context.fillStyle = state.strokeColor;
      context.fill();
      const ir = Math.max(0, r - sw);
      roundRectPath(context, TB.x + sw, top + sw, Math.max(0, w - sw * 2), Math.max(0, h - sw * 2), [ir, ir, 0, 0]);
      context.fillStyle = state.fillColor;
      context.fill();
    } else {
      roundRectPath(context, TB.x, top, w, h, [r, r, 0, 0]);
      context.fillStyle = state.fillColor;
      context.fill();
    }

    context.font = window.RSFonts
      ? window.RSFonts.fontString(state.font, state.fontSize)
      : "700 " + state.fontSize + "px Urbanist, 'PingFang SC', sans-serif";
    context.textBaseline = "alphabetic";
    context.textAlign = TB.align === "left" ? "left" : "center";
    context.fillStyle = state.textColor;
    context.fillText(
      state.text,
      TB.align === "left" ? TB.x + TB.paddingLeft : TB.x + w / 2,
      top + h / 2 + state.fontSize * 0.35
    );
    context.textAlign = "start";
    context.restore();
  }

  async function drawExport() {
    if (window.RSFonts) {
      try {
        await window.RSFonts.ensure(state.font);
      } catch (err) {
      }
    } else if (document.fonts && document.fonts.load) {
      try {
        await document.fonts.load("700 " + state.fontSize + "px Urbanist");
      } catch (err) {
      }
    }

    await waitForImages();

    const ctx = exportCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);

    const bgImg = bgImage || images[state.background] || els.bgLayer;
    if (bgImg && (bgImg.naturalWidth || bgImg.width)) {
      drawCover(ctx, bgImg, SIZE, SIZE);
    }

    drawGrounds(ctx, false);

    if (state.textBoard) drawTextBoard(ctx);

    drawShadow(ctx);

    const ball = ballById(state.ball);
    const ballBox = ballRect();
    const ballImg = images[ball.file];
    if (ballImg) ctx.drawImage(ballImg, ballBox.x, ballBox.y, ballBox.w, ballBox.h);

    if (state.logo) {
      const logoImg = images[D.logo.file];
      if (logoImg) ctx.drawImage(logoImg, D.logo.x, D.logo.y, D.logo.w, D.logo.h);
    }

    if (state.pop) {
      const popImg = images[D.popEffect.file];
      if (popImg) ctx.drawImage(popImg, D.popEffect.x, D.popEffect.y, D.popEffect.w, D.popEffect.h);
    }
  }

  function download() {
    drawExport().then(function () {
      els.exportCanvas.toBlob(function (blob) {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "rolling-sky-icon.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      }, "image/png");

      const label = els.downloadBtn.textContent;
      els.downloadBtn.textContent = "已导出 ✓";
      els.downloadBtn.disabled = true;
      setTimeout(function () {
        els.downloadBtn.textContent = label;
        els.downloadBtn.disabled = false;
      }, 1200);
    });
  }

  function setBackground(url, label) {
    if (backgroundObjectUrl && backgroundObjectUrl !== url) {
      URL.revokeObjectURL(backgroundObjectUrl);
      backgroundObjectUrl = null;
    }
    state.background = url;
    bgImage = new Image();
    bgImage.src = url;
    els.bgLayer.src = url;
    els.bgHint.textContent = label || "自动缩放裁切为 1024 × 1024 居中，不拉伸变形。";
  }

  function applyBackgroundFile(file) {
    if (!file || !/^image\//.test(file.type)) return;
    const url = URL.createObjectURL(file);
    if (backgroundObjectUrl) URL.revokeObjectURL(backgroundObjectUrl);
    backgroundObjectUrl = url;
    setBackground(url, "已应用：" + file.name + " · 自动居中裁切");
  }

  function bindControls() {
    els.bgInput.addEventListener("change", function () {
      applyBackgroundFile(els.bgInput.files && els.bgInput.files[0]);
      els.bgInput.value = "";
    });

    els.bgReset.addEventListener("click", function () {
      if (backgroundObjectUrl) {
        URL.revokeObjectURL(backgroundObjectUrl);
        backgroundObjectUrl = null;
      }
      setBackground(D.background.default, null);
    });

    els.popToggle.addEventListener("change", function () {
      state.pop = els.popToggle.checked;
      els.popLayer.hidden = !state.pop;
    });

    els.logoToggle.addEventListener("change", function () {
      state.logo = els.logoToggle.checked;
      els.logoLayer.hidden = !state.logo;
    });

    els.textToggle.addEventListener("change", function () {
      state.textBoard = els.textToggle.checked;
      updateTextBoardVisibility();
      renderTextBoard();
    });

    els.textInput.addEventListener("input", function () {
      state.text = els.textInput.value;
      showTextBoard();
      renderTextBoard();
    });

    els.fontSize.addEventListener("input", function () {
      state.fontSize = Number(els.fontSize.value);
      els.fontSizeValue.textContent = state.fontSize + "px";
      showTextBoard();
      renderTextBoard();
    });

    els.panelW.addEventListener("input", function () {
      state.panelW = Number(els.panelW.value);
      els.panelWValue.textContent = state.panelW + "px";
      showTextBoard();
      renderTextBoard();
    });

    els.panelH.addEventListener("input", function () {
      state.panelH = Number(els.panelH.value);
      els.panelHValue.textContent = state.panelH + "px";
      showTextBoard();
      renderTextBoard();
    });

    els.shadowBlur.addEventListener("input", function () {
      state.shadowBlur = Number(els.shadowBlur.value);
      els.shadowBlurValue.textContent = state.shadowBlur + "px";
      renderShadow();
    });

    els.shadowScale.addEventListener("input", function () {
      state.shadowScale = Number(els.shadowScale.value);
      els.shadowScaleValue.textContent = state.shadowScale + "%";
      renderShadow();
    });

    function bindOffsetInputs(xInput, yInput, baseCenter, setX, setY, onChange) {
      function handle(input, axis, setter) {
        if (input.value === "") return;
        const value = Number(input.value);
        if (!isFinite(value)) return;
        setter(value - baseCenter()[axis]);
        onChange();
      }
      xInput.addEventListener("input", function () {
        handle(xInput, "x", setX);
      });
      yInput.addEventListener("input", function () {
        handle(yInput, "y", setY);
      });
      xInput.addEventListener("blur", syncTransformControls);
      yInput.addEventListener("blur", syncTransformControls);
    }

    bindOffsetInputs(
      els.ballX,
      els.ballY,
      function () {
        return ballBaseCenter();
      },
      function (value) {
        state.ballOffsetX = value;
      },
      function (value) {
        state.ballOffsetY = value;
      },
      renderBall
    );

    els.ballScale.addEventListener("input", function () {
      state.ballScale = Number(els.ballScale.value);
      els.ballScaleValue.textContent = state.ballScale + "%";
      renderBall();
    });

    els.ballToggle.addEventListener("click", function () {
      setBallGridOpen(!ballGridOpen);
    });

    els.ballReset.addEventListener("click", function () {
      state.ballOffsetX = 0;
      state.ballOffsetY = 0;
      state.ballScale = 100;
      renderBall();
      syncTransformControls();
    });

    bindOffsetInputs(
      els.shadowX,
      els.shadowY,
      shadowBaseCenter,
      function (value) {
        state.shadowOffsetX = value;
      },
      function (value) {
        state.shadowOffsetY = value;
      },
      renderShadow
    );

    els.shadowReset.addEventListener("click", function () {
      state.shadowOffsetX = 0;
      state.shadowOffsetY = 0;
      state.shadowScale = 100;
      renderShadow();
      syncTransformControls();
    });

    bindOffsetInputs(
      els.groundX,
      els.groundY,
      function () {
        return groundBase;
      },
      function (value) {
        state.groundOffsetX = value;
      },
      function (value) {
        state.groundOffsetY = value;
      },
      function () {
        drawGrounds(groundCtx);
        renderTextBoard();
      }
    );

    els.groundScale.addEventListener("input", function () {
      state.groundScale = Number(els.groundScale.value);
      els.groundScaleValue.textContent = state.groundScale + "%";
      drawGrounds(groundCtx);
      renderTextBoard();
    });

    els.groundReset.addEventListener("click", function () {
      state.groundOffsetX = 0;
      state.groundOffsetY = 0;
      state.groundScale = 100;
      drawGrounds(groundCtx);
      renderTextBoard();
      syncTransformControls();
    });

    els.strokeWidth.addEventListener("input", function () {
      state.strokeWidth = Number(els.strokeWidth.value);
      els.strokeWidthValue.textContent = state.strokeWidth + "px";
      showTextBoard();
      renderTextBoard();
    });

    if (window.RSFonts) {
      fontPicker = window.RSFonts.attach({
        select: els.fontSelect,
        upload: els.fontUpload,
        status: els.fontStatus,
        defaultKey: state.font,
        notifyInitial: true,
        onChange: function (def) {
          state.font = def.key;
          renderTextBoard();
        }
      });
    }

    els.resetBtn.addEventListener("click", function () {
      if (backgroundObjectUrl) {
        URL.revokeObjectURL(backgroundObjectUrl);
        backgroundObjectUrl = null;
      }
      state = defaultState();
      if (fontPicker) fontPicker.selectKey(state.font, false);
      setBackground(D.background.default, null);
      applyAll();
    });

    els.downloadBtn.addEventListener("click", download);

    document.addEventListener("dragover", function (event) {
      if (!event.dataTransfer) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      const inside = els.previewPane.contains(event.target);
      els.previewPane.classList.toggle("dragging", inside);
    });

    document.addEventListener("dragleave", function (event) {
      if (!event.relatedTarget || !els.previewPane.contains(event.relatedTarget)) {
        els.previewPane.classList.remove("dragging");
      }
    });

    document.addEventListener("drop", function (event) {
      if (!event.dataTransfer) return;
      event.preventDefault();
      els.previewPane.classList.remove("dragging");
      const file = event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) applyBackgroundFile(file);
    });

    window.addEventListener("resize", fitStage);
    if (window.ResizeObserver) {
      
      
      let raf = 0;
      new ResizeObserver(function () {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(fitStage);
      }).observe(els.previewPane);
    }
  }

  function setupRenderMode() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("render") !== "1") return false;

    if (params.get("textboard") === "1") state.textBoard = true;
    if (params.get("pop") === "1") state.pop = true;
    if (params.get("logo") === "0") state.logo = false;
    if (params.get("ball")) state.ball = params.get("ball");
    if (params.get("ballscale")) state.ballScale = Number(params.get("ballscale"));
    if (params.get("ballx")) state.ballOffsetX = Number(params.get("ballx")) - ballBaseCenter().x;
    if (params.get("bally")) state.ballOffsetY = Number(params.get("bally")) - ballBaseCenter().y;
    if (params.get("shadowscale")) state.shadowScale = Number(params.get("shadowscale"));
    if (params.get("shadowx")) state.shadowOffsetX = Number(params.get("shadowx")) - shadowBaseCenter().x;
    if (params.get("shadowy")) state.shadowOffsetY = Number(params.get("shadowy")) - shadowBaseCenter().y;
    if (params.get("groundscale")) state.groundScale = Number(params.get("groundscale"));
    if (params.get("groundx")) state.groundOffsetX = Number(params.get("groundx")) - groundBase.x;
    if (params.get("groundy")) state.groundOffsetY = Number(params.get("groundy")) - groundBase.y;
    if (params.get("text")) state.text = params.get("text");
    if (params.get("font")) state.font = params.get("font");
    if (params.get("textcolor")) state.textColor = "#" + params.get("textcolor");
    if (params.get("panelw")) state.panelW = Number(params.get("panelw"));
    if (params.get("panelh")) state.panelH = Number(params.get("panelh"));

    document.body.innerHTML = "";
    document.body.style.margin = "0";
    document.body.style.background = "#000";
    document.body.style.overflow = "hidden";
    document.body.appendChild(els.exportCanvas);
    els.exportCanvas.style.position = "fixed";
    els.exportCanvas.style.left = "0";
    els.exportCanvas.style.top = "0";
    els.exportCanvas.style.width = SIZE + "px";
    els.exportCanvas.style.height = SIZE + "px";
    return true;
  }

  async function init() {
    buildBallGrid();
    buildColorPopover();
    buildColorFields();
    buildGroundControls();
    preload();
    bindControls();
    setBackground(state.background, null);
    applyAll();
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    } catch (err) {
    }
    const renderMode = setupRenderMode();
    if (renderMode) {
      await drawExport();
      document.body.dataset.ready = "1";
    } else {
      fitStage();
    }
  }

  window.iconStudio = {
    drawExport: drawExport,
    getState: function () { return state; }
  };

  init();
})();
