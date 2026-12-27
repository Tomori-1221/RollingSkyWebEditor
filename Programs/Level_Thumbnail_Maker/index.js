function main() {
  var fontKey = "allo";
  var fontPicker = null;
  var template = "classic";
  var templateFontSeq = 0;
  var cardAssets = window.RSCardAssets || {};
  var rsgdAssets = window.RSGDAssets || {};
  var TEMPLATE_DEFAULT_NAME = {
    classic: "Level Name",
    card: "Massif",
    poster: "Massif",
    plate: "Massif",
    levellist: "Massif",
    alternate: "Massif",
  };
  var COLOR_INPUTS = [
    ["cardtitlecolor", "title", "#1c63b5"],
    ["cardauthorcolor", "author", "#2a78c4"],
    ["cardvaluecolor", "value", "#1c63b5"],
    ["cardgemscolor", "gems", "#2f80d2"],
    ["cardstarscolor", "star", "#2f80d2"],
    ["percentcolor", "percent", "#7f41d7"],
    ["countcolor", "count", "#67c7e5"],
    ["bordergrad1", "border1", "#000000"],
    ["bordergrad2", "border2", "#000000"],
    ["stargrad1", "star1", "#000000"],
    ["stargrad2", "star2", "#000000"],
  ];
  var COLOR_KEYS = COLOR_INPUTS.map(function (c) {
    return c[1];
  });
  var ACCENT_INPUTS = { poster: ["posteraccent", "#5b4bff"], plate: ["plateaccent", "#2f80d2"] };
  function rgba(hex, a) {
    var h = String(hex || "").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) n = 0x2f80d2;
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function makeColors(v) {
    var o = {};
    for (var i = 0; i < COLOR_KEYS.length; i++) o[COLOR_KEYS[i]] = (v && v[i]) || COLOR_INPUTS[i][2];
    return o;
  }
  function makeJointItems() {
    var arr = [];
    for (var i = 0; i < 5; i++) arr.push({ name: "", src: "", img: null });
    return arr;
  }
  var templateState = {
    classic: { cover: "", bg: "", fontKey: "allo", radius: 0 },
    card: {
      cover: "",
      bg: "",
      fontKey: "outfit",
      radius: 5,
      colors: makeColors(["#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff"]),
    },
    poster: {
      cover: "",
      bg: "",
      fontKey: "outfit",
      radius: 12,
      accent: "#5b4bff",
      colors: makeColors(["#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff"]),
    },
    plate: {
      cover: "",
      bg: "",
      fontKey: "outfit",
      radius: 0,
      accent: "#2f80d2",
      colors: makeColors(["#1c63b5", "#2a78c4", "#1c63b5", "#2f80d2", "#2f80d2"]),
      joint: { on: false, count: 3, items: makeJointItems() },
    },
    levellist: {
      cover: "",
      bg: "",
      fontKey: "sen",
      radius: 0,
      colors: makeColors(["#ffffff", "#ffffff", "#b5e7f8", "#ffffff", "#2f80d2", "#7f41d7", "#67c7e5"]),
    },
    alternate: {
      cover: "",
      bg: "",
      frame: "",
      fontKey: "sen",
      radius: 0,
      colors: makeColors(["#000000", "#000000", "#ffffff", "#000000", "#ffffff", "#000000", "#67c7e5", "#000000", "#000000", "#000000", "#000000"]),
    },
  };
  var rsgdImages = {};
  ["levellistbg", "world1", "star", "crownOk", "crownUn", "diamond", "massif", "gameplay", "colevel"].forEach(function (k) {
    var im = new Image();
    im.src = rsgdAssets[k] || "";
    rsgdImages[k] = im;
  });
  var frameImg = new Image();
  frameImg.src = rsgdAssets.gameplay || "";
  
  var cardBadge = "";
   
  var canvasRatio = "169";
  function ratioH() {
    return canvasRatio === "43" ? 768 : 576;
  }
  function applyRatioUI() {
    var btns = document.querySelectorAll(".ratio-btn");
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("active", btns[i].getAttribute("data-ratio") === canvasRatio);
    }
  }
  function syncRatioLabels() {
    var sizeLabel = "1024 × " + ratioH();
    var pv = document.getElementById("previewSize");
    if (pv) pv.textContent = sizeLabel;
    var ps = document.getElementById("pageSize");
    if (ps) ps.textContent = sizeLabel + " / PNG";
  }
  function setCanvasRatio(r) {
    canvasRatio = r === "43" ? "43" : "169";
    applyRatioUI();
    syncRatioLabels();
    e();
  }

  function applyBadgeUI() {
    var map = [
      ["cardbadgeNew", cardBadge === "new"],
      ["cardbadgeLove", cardBadge === "love"],
    ];
    for (var i = 0; i < map.length; i++) {
      var el = document.getElementById(map[i][0]);
      if (!el) continue;
      el.classList.toggle("active", map[i][1]);
      el.setAttribute("aria-pressed", map[i][1] ? "true" : "false");
    }
  }

  function setCardBadge(kind) {
    var next = kind === "new" || kind === "love" ? kind : "";
    cardBadge = cardBadge === next ? "" : next;
    applyBadgeUI();
    e();
  }

  function fontSpec(size, weight) {
    if (window.RSFonts) return window.RSFonts.fontString(fontKey, size, weight);
    return (weight || 700) + " " + size + "px sans-serif";
  }

  function rememberFont() {
    if (templateState[template]) templateState[template].fontKey = fontKey;
  }

  function encodeBase64Utf8(str) {
    var bytes = new TextEncoder().encode(String(str)),
      bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function decodeBase64Utf8(b64) {
    var bin = atob(b64),
      bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  
  function decodeProjectText(dataUrl) {
    var payload = String(dataUrl || "")
      .replace(/^data:[^,]*;base64,/i, "")
      .replace(/\s+/g, "");
    var fileText;
    try {
      fileText = atob(payload);
    } catch (err) {
      return "";
    }
    if (fileText.indexOf("{:}") !== -1) return fileText;
    try {
      return decodeBase64Utf8(fileText.replace(/\s+/g, ""));
    } catch (err) {
      return "";
    }
  }

  function numVal(id, fallback) {
    var el = document.getElementById(id);
    if (!el) return fallback;
    var v = parseFloat(el.value);
    return isNaN(v) ? fallback : v;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function drawCoverFit(g, img, x, y, w, h) {
    var iw = img.naturalWidth || img.width,
      ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    var scale = Math.max(w / iw, h / ih),
      sw = w / scale,
      sh = h / scale;
    g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  }

  function trackedText(g, text, x, baseline, sizePx, trackingEm, align) {
    var chars = Array.from(String(text == null ? "" : text));
    if (!chars.length) return 0;
    var spacing = trackingEm * sizePx,
      widths = [],
      total = 0,
      i;
    for (i = 0; i < chars.length; i++) {
      var cw = g.measureText(chars[i]).width;
      widths.push(cw);
      total += cw;
    }
    total += spacing * (chars.length - 1);
    var cur = x;
    if (align === "right") cur = x - total;
    else if (align === "center") cur = x - total / 2;
    g.textAlign = "left";
    for (i = 0; i < chars.length; i++) {
      g.fillText(chars[i], cur, baseline);
      cur += widths[i] + spacing;
    }
    return total;
  }

  
  function fitTracked(g, text, maxW, basePx, weight, trackingEm, minPx) {
    var str = String(text == null ? "" : text),
      chars = Array.from(str);
    function widthAt(px) {
      g.font = fontSpec(px, weight);
      var sp = trackingEm * px,
        total = sp * Math.max(0, chars.length - 1);
      for (var i = 0; i < chars.length; i++) total += g.measureText(chars[i]).width;
      return total;
    }
    var size = basePx;
    if (!chars.length) return size;
    if (widthAt(basePx) <= maxW) return size;
    while (size > (minPx || 8)) {
      size -= 0.25;
      if (widthAt(size) <= maxW) break;
    }
    return size;
  }

  
  function mixHex(a, b, t) {
    function parse(h) {
      h = String(h || "").replace("#", "");
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      return isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    var ca = parse(a),
      cb = parse(b);
    var r = Math.round(ca[0] + (cb[0] - ca[0]) * t),
      g = Math.round(ca[1] + (cb[1] - ca[1]) * t),
      bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
    return "rgb(" + r + ", " + g + ", " + bl + ")";
  }

  
  function trackedWidth(g, text, sizePx, trackingEm, weight) {
    g.font = fontSpec(sizePx, weight);
    var chars = Array.from(String(text == null ? "" : text)),
      total = 0;
    for (var i = 0; i < chars.length; i++) total += g.measureText(chars[i]).width;
    return total + trackingEm * sizePx * Math.max(0, chars.length - 1);
  }

  function isImgReady(img) {
    return !!(img && img.complete && (img.naturalWidth || img.width));
  }

  function getRectImg(store, key) {
    var img = store[key];
    return isImgReady(img) ? img : null;
  }

  
  function isWhiteImage(img) {
    if (img.__rsWhite !== undefined) return img.__rsWhite;
    var cv = document.createElement("canvas");
    cv.width = 24;
    cv.height = 24;
    var cx = cv.getContext("2d");
    cx.drawImage(img, 0, 0, 24, 24);
    var d = cx.getImageData(0, 0, 24, 24).data;
    var ok = !0;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 110 && (d[i] < 232 || d[i + 1] < 232 || d[i + 2] < 232)) {
        ok = !1;
        break;
      }
    }
    img.__rsWhite = ok;
    return ok;
  }

  function tintedImage(img, color) {
    if (!isImgReady(img)) return null;
    var c = String(color || "#ffffff").toLowerCase();
    if ((c === "#ffffff" || c === "#fff" || c === "white") && isWhiteImage(img)) return img;
    var cache = img.__rsTint || (img.__rsTint = {});
    if (cache[c]) return cache[c];
    var cv = document.createElement("canvas");
    cv.width = img.naturalWidth || img.width;
    cv.height = img.naturalHeight || img.height;
    var cx = cv.getContext("2d");
    cx.drawImage(img, 0, 0);
    cx.globalCompositeOperation = "source-in";
    cx.fillStyle = c;
    cx.fillRect(0, 0, cv.width, cv.height);
    cache[c] = cv;
    return cv;
  }

  
  function renderCard() {
    var Wd = 1024,
      Hd = ratioH();
    if (b.width !== Wd || b.height !== Hd) {
      b.width = Wd;
      b.height = Hd;
    }
    var g = b.getContext("2d");
    var K = Wd / 5464;
    function R(v) {
      return v * K;
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.filter = "none";
    g.clearRect(0, 0, Wd, Hd);

    
    var blur = clamp(numVal("cardblur", 20), 0, 60);
    var bright = clamp(numVal("cardbrightness", 65), 10, 200);
    var bgImg = getRectImg(cardImages, "background");
    if (bgImg) {
      g.save();
      g.filter = "blur(" + blur + "px) brightness(" + bright + "%)";
      var bw = bgImg.naturalWidth || bgImg.width,
        bh = bgImg.naturalHeight || bgImg.height;
      var sc = Math.max(Wd / bw, Hd / bh) * 1.12;
      var dw = bw * sc,
        dh = bh * sc;
      g.drawImage(bgImg, (Wd - dw) / 2, (Hd - dh) / 2, dw, dh);
      g.restore();
    } else {
      g.fillStyle = "#3a2c4a";
      g.fillRect(0, 0, Wd, Hd);
    }
    
    var grad = g.createLinearGradient(0, Hd * 0.32, 0, Hd);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.42)");
    g.fillStyle = grad;
    g.fillRect(0, 0, Wd, Hd);

    
    var coverColor = "#2a1c2d";
    var coverRad = coverRadiusPx();
     
    var cardWpx = clamp(numVal("cardwidth", 322), 220, 380);
    var cardHpx = clamp(numVal("cardheight", 266), 150, 420);
    var coverH = Math.round(Hd * 0.611);
    var coverW = Math.round(coverH * (1592 / 2504));
    var coverGap = Math.round(Hd * 0.105);
    var left0 = Math.round((Wd - (coverW + coverGap + cardWpx)) / 2);
    var coverX = left0,
      coverY = Math.round((Hd - coverH) / 2);
    g.save();
    g.shadowColor = "rgba(8, 3, 12, 0.55)";
    g.shadowBlur = 24;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 7;
    g.fillStyle = coverColor;
    roundRect(g, coverX, coverY, coverW, coverH, coverRad);
    g.fill();
    g.restore();
    var coverImg = p && p.complete && (p.naturalWidth || p.width) ? p : null;
    if (coverImg) {
      g.save();
      roundRect(g, coverX, coverY, coverW, coverH, coverRad);
      g.clip();
      drawCoverFit(g, coverImg, coverX, coverY, coverW, coverH);
      g.restore();
    }

    
    if (cardBadge) {
      var badgeImg = getRectImg(cardImages, cardBadge === "new" ? "newBadge" : "loveBadge");
      if (badgeImg) {
        var badgeW = coverW * (90 / 325);
        var badgeH = badgeW * ((badgeImg.naturalHeight || badgeImg.height) / (badgeImg.naturalWidth || badgeImg.width));
        g.drawImage(badgeImg, coverX - badgeW * 0.26, coverY - badgeW * 0.26, badgeW, badgeH);
      }
    }

    
    var cardColor = document.getElementById("cardbgcolor").value || "#357f86";
    var cardBorder = mixHex(cardColor, "#ffffff", 0.19);
    var ox = left0 + coverW + coverGap,
      oy = Math.round(Hd / 2 - cardHpx / 2),
      ow = cardWpx,
      oh = cardHpx,
      bd = R(8),
      rad = Math.max(4, Math.min(R(103), oh * 0.28));
    g.save();
    g.shadowColor = "rgba(12, 4, 18, 0.45)";
    g.shadowBlur = 18;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 6;
    g.fillStyle = cardBorder;
    roundRect(g, ox, oy, ow, oh, rad);
    g.fill();
    g.restore();
    g.fillStyle = cardColor;
    roundRect(g, ox + bd, oy + bd, ow - bd * 2, oh - bd * 2, Math.max(0, rad - bd));
    g.fill();

    var padL = ow * 0.0847,
      padR = ow * 0.1094;
    var leftX = ox + padL,
      rightX = ox + ow - padR,
      maxTextW = rightX - leftX;

    var outfit = fontKey === "outfit";
    g.textBaseline = "alphabetic";

    var levelName = document.getElementById("levelname").value || "";
    var author = document.getElementById("cardauthor").value || "";
    var showCrown = document.getElementById("cardcrown").checked;
    var crownCount = clamp(Math.round(numVal("cardcrowncount", 3)), 1, 3);
    var crownImg = getRectImg(cardImages, "crown");
    var crownReady = showCrown && !!crownImg;

    var titleW = outfit ? 600 : 700;
    var authorW = outfit ? 300 : 700;
    var labelW = outfit ? 400 : 700;

    
    var titleSize = fitTracked(
      g, levelName, maxTextW,
      R(176) * (clamp(numVal("cardtitlesize", 100), 30, 250) / 100),
      titleW, -0.028, 8
    );
    var authorSize = fitTracked(
      g, author, maxTextW,
      R(69) * (clamp(numVal("cardauthorsize", 129), 30, 250) / 100),
      authorW, -0.02, 6
    );
    var labelSize = R(56.5) * (clamp(numVal("cardlabelsize", 129), 30, 250) / 100);
    var gems = Math.max(0, Math.round(numVal("cardgems", 20)));
    var valueText = gems + " / " + gems;
    var valueMaxW = Math.max(
      maxTextW * 0.35,
      maxTextW - trackedWidth(g, "Diamonds", labelSize, -0.01, labelW) - R(60)
    );
    var valueSize = fitTracked(
      g, valueText, valueMaxW,
      R(76) * (clamp(numVal("cardvaluesize", 100), 30, 250) / 100),
      labelW, -0.015, 6
    );

    
    var crScale = R(142) / 121;
    var cw = 136 * crScale,
      chh = 128 * crScale,
      crPitch = R(204);
    var crownRowW = (crownCount - 1) * crPitch + cw;
    if (crownRowW > maxTextW && crownRowW > 0) {
      var cf = maxTextW / crownRowW;
      cw *= cf;
      chh *= cf;
      crPitch *= cf;
    }

    var gemIconH = R(68),
      gemIconW = R(78);
    var stars = clamp(Math.round(numVal("cardstars", 3)), 1, 10);
    var stH = R(60),
      stW = (stH * 34) / 30,
      stPitch = R(76);
    if (stars > 1) {
      var starsAvail = maxTextW - trackedWidth(g, "Difficulty", labelSize, -0.01, labelW) - R(20);
      var maxPitch = (Math.max(stW * 2, starsAvail) - stW) / (stars - 1);
      if (stPitch > maxPitch) {
        var sfr = Math.max(0.4, maxPitch / stPitch);
        stPitch = Math.max(1, maxPitch);
        stH *= sfr;
        stW *= sfr;
      }
    }

    
    var titleH = titleSize * 0.74,
      authorH = authorSize * 0.74;
    var divH = Math.max(1, R(8));
    var gemsH = Math.max(gemIconH, valueSize * 0.95);

    function elemHeight() {
      return (crownReady ? chh : 0) + titleH + authorH + divH + gemsH + divH + stH;
    }

    
    var gapWeights =
      (crownReady ? 82 * 2 : 82) + 96 + 110 + 140 + 84;
    var gapsBase = gapWeights * K;
    var padY = Math.max(8, oh * 0.1);

    
    var availGap = oh - padY * 2 - elemHeight();
    var gapScale = availGap / gapsBase;
    var elemFit = 1;
    if (gapScale < 0.6) {
      
      gapScale = 0.6;
      var availElem = oh - padY * 2 - gapsBase * gapScale;
      elemFit = Math.max(0.2, availElem / elemHeight());
    }
    if (gapScale > 2.2) gapScale = 2.2;

    if (elemFit < 1) {
      titleSize *= elemFit;
      authorSize *= elemFit;
      labelSize *= elemFit;
      valueSize *= elemFit;
      titleH *= elemFit;
      authorH *= elemFit;
      gemsH *= elemFit;
      gemIconH *= elemFit;
      gemIconW *= elemFit;
      cw *= elemFit;
      chh *= elemFit;
      crPitch *= elemFit;
      stH *= elemFit;
      stW *= elemFit;
      stPitch *= elemFit;
      divH = Math.max(1, divH * elemFit);
    }

    var gapEq = R(82) * gapScale,
      gapAD = R(96) * gapScale,
      gapDG = R(110) * gapScale,
      gapGD = R(140) * gapScale,
      gapDS = R(84) * gapScale;

    
    var blockH = elemHeight() + gapsBase * gapScale;
    var cur = oy + (oh - blockH) / 2;

    
    if (crownReady) {
      var crX = leftX;
      for (var ci = 0; ci < crownCount; ci++) {
        g.drawImage(crownImg, crX + ci * crPitch, cur, cw, chh);
      }
      cur += chh + gapEq;
    }

    var titleTop = cur;
    var titleBaseline = titleTop + titleH;
    cur = titleBaseline + gapEq;
    var authorTop = cur;
    var authorBaseline = authorTop + authorH;
    cur = authorBaseline + gapAD;
    var div1Y = cur;
    cur += divH + gapDG;
    var gemsTop = cur;
    cur += gemsH + gapGD;
    var div2Y = cur;
    cur += divH + gapDS;
    var starsTop = cur;

    
    var dividerColor = document.getElementById("carddividercolor").value || "#ffffff";
    g.fillStyle = dividerColor;
    g.fillRect(leftX, div1Y, maxTextW, divH);
    g.fillRect(leftX, div2Y, maxTextW, divH);

    
    g.font = fontSpec(titleSize, titleW);
    g.fillStyle = document.getElementById("cardtitlecolor").value || "#ffffff";
    trackedText(g, levelName, leftX, titleBaseline, titleSize, -0.028, "left");

    
    g.font = fontSpec(authorSize, authorW);
    g.fillStyle = document.getElementById("cardauthorcolor").value || "#ffffff";
    trackedText(g, author, leftX, authorBaseline, authorSize, -0.02, "left");

    
    var labelColor = document.getElementById("cardlabelcolor").value || "#ffffff";
    var gemsMid = gemsTop + gemsH / 2;
    g.font = fontSpec(labelSize, labelW);
    g.fillStyle = labelColor;
    trackedText(g, "Diamonds", leftX, gemsMid + labelSize * 0.35, labelSize, -0.01, "left");

    g.font = fontSpec(valueSize, labelW);
    g.fillStyle = document.getElementById("cardvaluecolor").value || "#ffffff";
    var valueW = trackedText(g, valueText, rightX, gemsMid + valueSize * 0.35, valueSize, -0.015, "right");
    var diamondImg = tintedImage(
      getRectImg(cardImages, "diamond"),
      document.getElementById("cardgemscolor").value || "#ffffff"
    );
    if (diamondImg) {
      g.drawImage(diamondImg, rightX - valueW - R(13) - gemIconW, gemsMid - gemIconH / 2, gemIconW, gemIconH);
    }

    
    g.font = fontSpec(labelSize, labelW);
    g.fillStyle = labelColor;
    trackedText(g, "Difficulty", leftX, starsTop + stH / 2 + labelSize * 0.35, labelSize, -0.01, "left");

    var starImg = tintedImage(
      getRectImg(cardImages, "star"),
      document.getElementById("cardstarscolor").value || "#ffffff"
    );
    if (starImg) {
      for (var si = 0; si < stars; si++) {
        var sx = rightX - (stars - si) * stPitch + (stPitch - stW);
        g.drawImage(starImg, sx, starsTop, stW, stH);
      }
    }
    g.restore();
    syncCardOutputs();
  }

  function renderPoster() {
    var Wd = 1024,
      Hd = ratioH();
    if (b.width !== Wd || b.height !== Hd) {
      b.width = Wd;
      b.height = Hd;
    }
    var g = b.getContext("2d");
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.shadowBlur = 0;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 0;
    g.shadowColor = "rgba(0,0,0,0)";
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";

    var accent = document.getElementById("posteraccent").value || "#5b4bff";
    var titleColor = document.getElementById("cardtitlecolor").value || "#ffffff";
    var authorColor = document.getElementById("cardauthorcolor").value || "#ffffff";
    var valueColor = document.getElementById("cardvaluecolor").value || "#ffffff";
    var gemsColor = document.getElementById("cardgemscolor").value || "#ffffff";
    var starColor = document.getElementById("cardstarscolor").value || "#ffffff";
    var titleScale = clamp(numVal("cardtitlesize", 100), 30, 250) / 100;
    var authorScale = clamp(numVal("cardauthorsize", 129), 30, 250) / 100;
    var valueScale = clamp(numVal("cardvaluesize", 100), 30, 250) / 100;
    var gems = Math.max(0, Math.min(999, Math.round(numVal("cardgems", 20))));
    var stars = clamp(Math.round(numVal("cardstars", 3)), 1, 10);
    var crowns = clamp(Math.round(numVal("cardcrowncount", 3)), 1, 3);
    var showCrown = document.getElementById("cardcrown").checked;
    var titleText = (document.getElementById("levelname").value || "").trim() || TEMPLATE_DEFAULT_NAME.poster;
    var authorText = (document.getElementById("cardauthor").value || "").trim();

     
    var baseGrad = g.createLinearGradient(0, 0, Wd * 0.4, Hd);
    baseGrad.addColorStop(0, mixHex(accent, "#1c1244", 0.3));
    baseGrad.addColorStop(0.5, mixHex(accent, "#0e0826", 0.66));
    baseGrad.addColorStop(1, mixHex(accent, "#07040f", 0.9));
    g.fillStyle = baseGrad;
    g.fillRect(0, 0, Wd, Hd);

    var glow = g.createRadialGradient(Wd * 0.2, Hd * 0.04, 0, Wd * 0.2, Hd * 0.04, Wd * 0.92);
    glow.addColorStop(0, "rgba(255,255,255,0.30)");
    glow.addColorStop(0.42, "rgba(255,255,255,0.07)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, Wd, Hd);

    g.save();
    g.translate(Wd * 0.55, Hd * 0.5);
    g.rotate(-0.45);
    g.fillStyle = "rgba(255,255,255,0.05)";
    g.fillRect(-Wd * 1.2, -Hd * 0.64, Wd * 2.4, Hd * 0.2);
    g.fillStyle = "rgba(255,255,255,0.035)";
    g.fillRect(-Wd * 1.2, -Hd * 0.27, Wd * 2.4, Hd * 0.08);
    g.fillStyle = "rgba(255,255,255,0.028)";
    g.fillRect(-Wd * 1.2, Hd * 0.2, Wd * 2.4, Hd * 0.14);
    g.restore();

     
    var coverImg = p && p.complete && (p.naturalWidth || p.width) ? p : null;
    var aspect = coverImg
      ? (coverImg.naturalWidth || coverImg.width) / (coverImg.naturalHeight || coverImg.height)
      : 0.635;
    if (!aspect || !isFinite(aspect)) aspect = 0.635;
    var coverH = Math.min(540, Hd * 0.72),
      coverW = coverH * aspect;
    if (coverW > 380) {
      coverW = 380;
      coverH = coverW / aspect;
    }
    if (coverW < 200) {
      coverW = 200;
      coverH = coverW / aspect;
    }
    var maxCoverH = Hd - 48;
    if (coverH > maxCoverH) {
      coverH = maxCoverH;
      coverW = coverH * aspect;
    }
    var framePad = 12;
    var frameW = coverW + framePad * 2;
    var frameH = coverH + framePad * 2;
    var frameX = 84;
    var frameY = (Hd - frameH) / 2;
    var coverX = frameX + framePad;
    var coverY = frameY + framePad;
    var coverR = clamp(coverRadiusPx(), 0, Math.min(coverW, coverH) / 2);
    var frameR = Math.min(coverR + framePad, Math.min(frameW, frameH) / 2);

     
    var ringCx = frameX + frameW / 2,
      ringCy = frameY + frameH / 2;
    g.strokeStyle = "rgba(255,255,255,0.10)";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(ringCx, ringCy, Math.max(frameW, frameH) * 0.64, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.055)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(ringCx, ringCy, Math.max(frameW, frameH) * 0.8, 0, Math.PI * 2);
    g.stroke();

     
    var vig = g.createRadialGradient(Wd * 0.5, Hd * 0.5, Hd * 0.42, Wd * 0.5, Hd * 0.5, Wd * 0.78);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(4,1,12,0.42)");
    g.fillStyle = vig;
    g.fillRect(0, 0, Wd, Hd);
    var bottomShade = g.createLinearGradient(0, Hd * 0.55, 0, Hd);
    bottomShade.addColorStop(0, "rgba(0,0,0,0)");
    bottomShade.addColorStop(1, "rgba(4,1,12,0.34)");
    g.fillStyle = bottomShade;
    g.fillRect(0, 0, Wd, Hd);

     
    g.save();
    g.globalAlpha = 0.92;
    g.fillStyle = mixHex(accent, "#ffffff", 0.42);
    roundRect(g, frameX + 20, frameY + 22, frameW, frameH, frameR);
    g.fill();
    g.restore();

     
    g.save();
    g.shadowColor = "rgba(4,1,12,0.55)";
    g.shadowBlur = 44;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 20;
    g.fillStyle = "#f6f2ff";
    roundRect(g, frameX, frameY, frameW, frameH, frameR);
    g.fill();
    g.restore();

     
    if (coverImg) {
      g.save();
      roundRect(g, coverX, coverY, coverW, coverH, coverR);
      g.clip();
      drawCoverFit(g, coverImg, coverX, coverY, coverW, coverH);
      g.restore();
    } else {
      g.fillStyle = "#20182e";
      roundRect(g, coverX, coverY, coverW, coverH, coverR);
      g.fill();
    }

     
    var badgeImg =
      cardBadge === "new"
        ? getRectImg(cardImages, "newBadge")
        : cardBadge === "love"
        ? getRectImg(cardImages, "loveBadge")
        : null;
    if (badgeImg) {
      var badgeW = Math.min(coverW, 420) * (90 / 325);
      var badgeH = badgeW * ((badgeImg.naturalHeight || badgeImg.height) / (badgeImg.naturalWidth || badgeImg.width));
      g.drawImage(badgeImg, coverX - badgeW * 0.26, coverY - badgeW * 0.26, badgeW, badgeH);
    }

     
    var colX = frameX + frameW + 64;
    var colRight = Wd - 84;
    var colW = Math.max(180, colRight - colX);

    var s = 1,
      mCrownH,
      mCrownGap,
      mTitleSize,
      mAuthorSize,
      mValueSize,
      mGemH,
      mStarH,
      mStarPitch,
      mGapCT,
      mGapTA,
      mGapAS,
      mTileLH,
      mAuthorLH,
      mStatsH,
      mBlockH;

    function measure() {
      mCrownH = 46 * s;
      mCrownGap = 12 * s;
      mGapCT = 20 * s;
      mGapTA = 8 * s;
      mGapAS = 44 * s;
      mTitleSize = fitTracked(g, titleText, colW, 66 * titleScale * s, 700, -0.005, 12);
      mAuthorSize = authorText ? fitTracked(g, authorText, colW, 22 * authorScale * s, 500, 0, 10) : 0;
      mValueSize = 26 * valueScale * s;
      mGemH = 26 * s;
      mStarH = 22 * s;
      mStarPitch = 31 * s;
      mTileLH = mTitleSize * 1.16;
      mAuthorLH = mAuthorSize * 1.42;
      mStatsH = Math.max(mGemH, mStarH, mValueSize * 1.15);
      mBlockH =
        (showCrown ? mCrownH + mGapCT : 0) +
        mTileLH +
        (authorText ? mGapTA + mAuthorLH : 0) +
        mGapAS +
        mStatsH;
    }
    measure();
    if (mBlockH > Hd - 140) {
      s = (Hd - 140) / mBlockH;
      measure();
    }

    var y = (Hd - mBlockH) / 2;

     
    if (showCrown) {
      var crownImg = getRectImg(cardImages, "crown");
      if (crownImg) {
        var crH = mCrownH;
        var crW = crH * ((crownImg.naturalWidth || crownImg.width) / (crownImg.naturalHeight || crownImg.height));
        var crownTotal = crowns * crW + (crowns - 1) * mCrownGap;
        if (crownTotal > colW) {
          var ck = colW / crownTotal;
          crW *= ck;
          crH *= ck;
        }
        for (var ci = 0; ci < crowns; ci++) {
          g.drawImage(crownImg, colX + ci * (crW + mCrownGap), y + (mCrownH - crH) / 2, crW, crH);
        }
      }
      y += mCrownH + mGapCT;
    }

     
    g.textBaseline = "middle";
    g.fillStyle = titleColor;
    g.font = fontSpec(mTitleSize, 700);
    trackedText(g, titleText, colX, y + mTileLH / 2, mTitleSize, -0.005, "left");
    y += mTileLH;

     
    if (authorText) {
      y += mGapTA;
      g.fillStyle = authorColor;
      g.font = fontSpec(mAuthorSize, 500);
      trackedText(g, authorText, colX, y + mAuthorLH / 2, mAuthorSize, 0, "left");
      y += mAuthorLH;
    }

     
    y += mGapAS;
    var rowCenter = y + mStatsH / 2;
    var gemImg = tintedImage(getRectImg(cardImages, "diamond"), gemsColor);
    var gemW = 0;
    if (gemImg) {
      gemW = mGemH * ((gemImg.naturalWidth || gemImg.width) / (gemImg.naturalHeight || gemImg.height));
      g.drawImage(gemImg, colX, rowCenter - mGemH / 2, gemW, mGemH);
    }
    var gemsText = gems + " / " + gems;
    var gemsTextW = trackedWidth(g, gemsText, mValueSize, 0, 700);
    g.fillStyle = valueColor;
    g.font = fontSpec(mValueSize, 700);
    g.textBaseline = "middle";
    trackedText(g, gemsText, colX + gemW + 10 * s, rowCenter + mValueSize * 0.04, mValueSize, 0, "left");

    var starImg = tintedImage(getRectImg(cardImages, "star"), starColor);
    if (starImg) {
      var starW = mStarH * 34 / 30;
      var pitch = mStarPitch;
      if (stars > 1) {
        var avail = colW - (gemW + 10 * s + gemsTextW) - 22 * s;
        pitch = Math.min(pitch, (Math.max(starW * 2, avail) - starW) / (stars - 1));
      }
      pitch = Math.max(pitch, starW * 0.86);
      var starsTotal = (stars - 1) * pitch + starW;
      var starX = colRight - starsTotal;
      for (var si = 0; si < stars; si++) {
        g.drawImage(starImg, starX + si * pitch, rowCenter - mStarH / 2, starW, mStarH);
      }
    }

    g.restore();
    syncCardOutputs();
  }

   

  function chamferPath(g, x, y, w, h, c) {
    c = c || {};
    var tl = c.tl || 0,
      tr = c.tr || 0,
      br = c.br || 0,
      bl = c.bl || 0;
    g.beginPath();
    g.moveTo(x + tl, y);
    g.lineTo(x + w - tr, y);
    if (tr) g.lineTo(x + w, y + tr);
    g.lineTo(x + w, y + h - br);
    if (br) g.lineTo(x + w - br, y + h);
    g.lineTo(x + bl, y + h);
    if (bl) g.lineTo(x, y + h - bl);
    g.lineTo(x, y + tl);
    if (tl) g.lineTo(x + tl, y);
    g.closePath();
  }

  function cornerBracket(g, x, y, w, h, corner, len, color, lw) {
    var o = 5;
    g.save();
    g.strokeStyle = color || "#2f7fd0";
    g.lineWidth = lw || 3;
    g.lineCap = "butt";
    g.lineJoin = "miter";
    g.beginPath();
    if (corner === "tr") {
      g.moveTo(x + w - len, y - o);
      g.lineTo(x + w + o, y - o);
      g.lineTo(x + w + o, y + len);
    } else if (corner === "tl") {
      g.moveTo(x + len, y - o);
      g.lineTo(x - o, y - o);
      g.lineTo(x - o, y + len);
    } else if (corner === "br") {
      g.moveTo(x + w - len, y + h + o);
      g.lineTo(x + w + o, y + h + o);
      g.lineTo(x + w + o, y + h - len);
    } else {
      g.moveTo(x + len, y + h + o);
      g.lineTo(x - o, y + h + o);
      g.lineTo(x - o, y + h - len);
    }
    g.stroke();
    g.restore();
  }

   
  function cornerBracketCut(g, x, y, w, h, corner, cut, len, color, lw, off) {
    var o = off == null ? 4 : off;
    var e = Math.max(4, cut - o * 0.4142);
    var sideLen = Math.max(10, len * 0.55);
    g.save();
    g.strokeStyle = color || "#2f7fd0";
    g.lineWidth = lw || 3;
    g.lineCap = "butt";
    g.lineJoin = "miter";
    g.beginPath();
    if (corner === "tr") {
      g.moveTo(x + w - e - len, y - o);
      g.lineTo(x + w - e, y - o);
      g.lineTo(x + w + o, y + e);
      g.lineTo(x + w + o, y + e + sideLen);
    } else if (corner === "tl") {
      g.moveTo(x + e + len, y - o);
      g.lineTo(x + e, y - o);
      g.lineTo(x - o, y + e);
      g.lineTo(x - o, y + e + sideLen);
    } else if (corner === "br") {
      g.moveTo(x + w - e - len, y + h + o);
      g.lineTo(x + w - e, y + h + o);
      g.lineTo(x + w + o, y + h - e);
      g.lineTo(x + w + o, y + h - e - sideLen);
    } else {
      g.moveTo(x + e + len, y + h + o);
      g.lineTo(x + e, y + h + o);
      g.lineTo(x - o, y + h - e);
      g.lineTo(x - o, y + h - e - sideLen);
    }
    g.stroke();
    g.restore();
  }

  function drawPlate(g, x, y, w, h, cut) {
    var glassOn = !(document.getElementById("plateglass") && !document.getElementById("plateglass").checked);
    var glassK = glassOn ? clamp(numVal("plateglassstrength", 100) / 100, 0, 1) : 0;
    g.save();
    g.shadowColor = "rgba(54,120,192,0.30)";
    g.shadowBlur = 18;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 6;
    var grd = g.createLinearGradient(0, y, 0, y + h);
    grd.addColorStop(0, "rgba(255,255,255,0.98)");
    grd.addColorStop(0.55, "rgba(240,247,255,0.97)");
    grd.addColorStop(1, "rgba(214,229,247,0.97)");
    g.fillStyle = grd;
    chamferPath(g, x, y, w, h, cut);
    g.fill();
    g.restore();
    if (glassK > 0) {
      g.save();
      chamferPath(g, x, y, w, h, cut);
      g.clip();
      var gloss = g.createLinearGradient(x, y, x, y + h);
      gloss.addColorStop(0, "rgba(255,255,255," + 0.6 * glassK + ")");
      gloss.addColorStop(0.42, "rgba(255,255,255,0)");
      gloss.addColorStop(1, "rgba(146,184,228," + 0.26 * glassK + ")");
      g.fillStyle = gloss;
      g.fillRect(x, y, w, h);
      g.fillStyle = "rgba(255,255,255," + 0.95 * glassK + ")";
      g.fillRect(x + 8, y + 1, w - 16, 1.5);
      g.restore();
    }
    g.save();
    g.strokeStyle = "rgba(255,255,255,0.95)";
    g.lineWidth = 1.5;
    chamferPath(g, x + 0.75, y + 0.75, w - 1.5, h - 1.5, cut);
    g.stroke();
    g.strokeStyle = "rgba(122,172,226,0.5)";
    g.lineWidth = 1;
    chamferPath(g, x + 1.75, y + 1.75, w - 3.5, h - 3.5, cut);
    g.stroke();
    g.restore();
  }

  function renderPlate() {
    var Wd = 1024,
      Hd = ratioH();
    if (b.width !== Wd || b.height !== Hd) {
      b.width = Wd;
      b.height = Hd;
    }
    var g = b.getContext("2d");
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.shadowBlur = 0;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 0;
    g.shadowColor = "rgba(0,0,0,0)";
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.textBaseline = "alphabetic";

    var glassOn = !(document.getElementById("plateglass") && !document.getElementById("plateglass").checked);
    var glassK = glassOn ? clamp(numVal("plateglassstrength", 100) / 100, 0, 1) : 0;
    var plateColor = (document.getElementById("plateaccent") && document.getElementById("plateaccent").value) || "#2f80d2";
    var titleColor = document.getElementById("cardtitlecolor").value || "#1c63b5";
    var valueColor = document.getElementById("cardvaluecolor").value || "#1c63b5";
    var gemsColor = document.getElementById("cardgemscolor").value || "#2f80d2";
    var starColor = document.getElementById("cardstarscolor").value || "#2f80d2";
    var titleScale = clamp(numVal("cardtitlesize", 100), 30, 250) / 100;
    var valueScale = clamp(numVal("cardvaluesize", 100), 30, 250) / 100;
    var gems = Math.max(0, Math.min(999, Math.round(numVal("cardgems", 20))));
    var stars = clamp(Math.round(numVal("cardstars", 3)), 1, 10);
    var crowns = clamp(Math.round(numVal("cardcrowncount", 3)), 1, 3);
    var showCrown = document.getElementById("cardcrown").checked;
    var titleText = (document.getElementById("levelname").value || "").trim() || TEMPLATE_DEFAULT_NAME.plate;
    var jointOn = document.getElementById("platejoint").checked;
    var jointN = clamp(Math.round(numVal("platejointcount", 3)), 1, 5);

     
    var bg = g.createLinearGradient(0, 0, Wd, Hd);
    bg.addColorStop(0, "#ffffff");
    bg.addColorStop(0.42, mixHex("#ffffff", plateColor, 0.1));
    bg.addColorStop(1, mixHex("#ffffff", plateColor, 0.34));
    g.fillStyle = bg;
    g.fillRect(0, 0, Wd, Hd);

     
    var plateBlur = clamp(numVal("plateblur", 7), 0, 40);
    var plateBright = clamp(numVal("platebrightness", 100), 30, 130);
    var plateBg = cardImages.background;
    if (plateBg && plateBg.complete && plateBg.naturalWidth && plateBg.naturalHeight) {
      g.save();
      g.filter = "blur(" + plateBlur + "px) brightness(" + plateBright + "%) saturate(1)";
      var bsc = Math.max(Wd / plateBg.naturalWidth, Hd / plateBg.naturalHeight) * 1.05;
      var bdw = plateBg.naturalWidth * bsc,
        bdh = plateBg.naturalHeight * bsc;
      g.drawImage(plateBg, (Wd - bdw) / 2, (Hd - bdh) / 2, bdw, bdh);
      g.restore();
      if (glassK > 0) {
        var wash = g.createLinearGradient(0, 0, Wd, Hd);
        wash.addColorStop(0, "rgba(255,255,255," + 0.8 * glassK + ")");
        wash.addColorStop(0.5, "rgba(255,255,255," + 0.62 * glassK + ")");
        wash.addColorStop(1, "rgba(255,255,255," + 0.4 * glassK + ")");
        g.fillStyle = wash;
        g.fillRect(0, 0, Wd, Hd);
        var tint = g.createLinearGradient(0, 0, Wd, Hd);
        tint.addColorStop(0, "rgba(255,255,255,0)");
        tint.addColorStop(1, rgba(plateColor, 0.24 * glassK));
        g.fillStyle = tint;
        g.fillRect(0, 0, Wd, Hd);
      }
    }

     
    if (glassK > 0) {
      var glow1 = g.createRadialGradient(Wd * 0.16, Hd * 0.04, 0, Wd * 0.16, Hd * 0.04, Wd * 0.72);
      glow1.addColorStop(0, "rgba(255,255,255," + 0.96 * glassK + ")");
      glow1.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = glow1;
      g.fillRect(0, 0, Wd, Hd);

      var glow2 = g.createRadialGradient(Wd * 0.9, Hd * 0.98, 0, Wd * 0.9, Hd * 0.98, Wd * 0.55);
      glow2.addColorStop(0, rgba(plateColor, 0.5 * glassK));
      glow2.addColorStop(1, rgba(plateColor, 0));
      g.fillStyle = glow2;
      g.fillRect(0, 0, Wd, Hd);

      g.save();
      g.translate(Wd * 0.58, Hd * 0.5);
      g.rotate(-0.6);
      g.fillStyle = "rgba(255,255,255," + 0.6 * glassK + ")";
      g.fillRect(-Wd, -Hd * 0.5, Wd * 2, Hd * 0.09);
      g.fillRect(-Wd, -Hd * 0.24, Wd * 2, Hd * 0.035);
      g.fillStyle = "rgba(255,255,255," + 0.36 * glassK + ")";
      g.fillRect(-Wd, Hd * 0.2, Wd * 2, Hd * 0.16);
      g.restore();

      g.fillStyle = rgba(plateColor, 0.18 * glassK);
      for (var dx = Math.round(Wd * 0.47); dx < Wd - 6; dx += 17) {
        for (var dy = Math.round(Hd * 0.48); dy < Hd - 6; dy += 17) {
          g.beginPath();
          g.arc(dx, dy, 1.7, 0, 6.2832);
          g.fill();
        }
      }
    }

     
    var aspect = 0.635;
    if (p && p.naturalWidth && p.naturalHeight) aspect = p.naturalWidth / p.naturalHeight;
    var marginX = 56;
    var coverH = Hd * 0.844;
    var coverW = coverH * aspect;
    if (coverW > 336) {
      coverW = 336;
      coverH = coverW / aspect;
    }
    if (coverW < 212) {
      coverW = 212;
      coverH = coverW / aspect;
    }
    var maxPlateCoverH = Hd - 76;
    if (coverH > maxPlateCoverH) {
      coverH = maxPlateCoverH;
      coverW = coverH * aspect;
    }
    var coverX = marginX,
      coverY = (Hd - coverH) / 2;
    var colX = coverX + coverW + 44;
    var colRight = Wd - marginX;
    if (colRight - colX < 430) colRight = Math.min(Wd - 20, colX + 430);
    var colW = Math.max(320, colRight - colX);

     
    var cut = 42,
      pad = 9;
    var fx = coverX - pad,
      fy = coverY - pad,
      fw = coverW + pad * 2,
      fh = coverH + pad * 2;
    g.save();
    g.shadowColor = rgba(plateColor, 0.38);
    g.shadowBlur = 30;
    g.shadowOffsetY = 12;
    g.fillStyle = "#ffffff";
    chamferPath(g, fx, fy, fw, fh, { tr: cut + 5, bl: cut + 5 });
    g.fill();
    g.restore();
    g.save();
    g.strokeStyle = mixHex(plateColor, "#ffffff", 0.52);
    g.lineWidth = 2;
    chamferPath(g, fx + 1, fy + 1, fw - 2, fh - 2, { tr: cut + 4, bl: cut + 4 });
    g.stroke();
    g.restore();

    g.save();
    chamferPath(g, coverX, coverY, coverW, coverH, { tr: cut, bl: cut });
    g.clip();
    if (p && p.complete && p.naturalWidth) {
      drawCoverFit(g, p, coverX, coverY, coverW, coverH);
    } else {
      g.fillStyle = mixHex(plateColor, "#ffffff", 0.82);
      g.fillRect(coverX, coverY, coverW, coverH);
    }
    var topTint = g.createLinearGradient(0, coverY, 0, coverY + coverH * 0.42);
    topTint.addColorStop(0, rgba(plateColor, 0.3));
    topTint.addColorStop(1, rgba(plateColor, 0));
    g.fillStyle = topTint;
    g.fillRect(coverX, coverY, coverW, coverH * 0.42);
    g.restore();

    cornerBracketCut(g, fx, fy, fw, fh, "tr", cut + 5, 44, plateColor, 3, 4);

     
    var badgeImg =
      cardBadge === "new"
        ? getRectImg(cardImages, "newBadge")
        : cardBadge === "love"
        ? getRectImg(cardImages, "loveBadge")
        : null;
    if (badgeImg) {
      var badgeW = Math.min(coverW, 420) * (90 / 325);
      var badgeH = badgeW * ((badgeImg.naturalHeight || badgeImg.height) / (badgeImg.naturalWidth || badgeImg.width));
      g.drawImage(badgeImg, coverX - badgeW * 0.26, coverY - badgeW * 0.26, badgeW, badgeH);
    }

     
    var titleH = 74,
      row2H = 50,
      crownH = 62,
      gemH = 62,
      cardW0 = 76,
      cardH0 = 104,
      nameGap = 24,
      jointH = cardH0 + nameGap;
    var gapA = 15,
      gapB = 15,
      gapC = 14,
      gapD = 16;

    var stackH = titleH + gapA + row2H;
    stackH += showCrown ? gapB + crownH + gapC : gapB;
    stackH += gemH;
    if (jointOn) stackH += gapD + jointH;
    var curY = (Hd - stackH) / 2;

     
    drawPlate(g, colX, curY, colW, titleH, { tr: 24, bl: 14 });
    cornerBracketCut(g, colX, curY, colW, titleH, "tr", 24, 46, plateColor, 3, 4);
    var titleSize = fitTracked(g, titleText, colW - 96, 44 * titleScale, 800, -0.012, 16);
    g.font = fontSpec(titleSize, 800);
    g.fillStyle = titleColor;
    g.textAlign = "left";
    trackedText(g, titleText, colX + colW / 2, curY + titleH / 2 + titleSize * 0.34, titleSize, -0.012, "center");
    curY += titleH + gapA;

     
    drawPlate(g, colX, curY, colW, row2H, { bl: 12 });
    var starImg = tintedImage(getRectImg(cardImages, "star"), starColor);
    var stH = 22,
      stW = (stH * 34) / 30,
      stPitch = 27;
    if (stars > 1) {
      var maxPitch = (colW - 72 - stW) / (stars - 1);
      stPitch = Math.min(stPitch, Math.max(stW * 0.9, maxPitch));
    }
    var starsTotal = (stars - 1) * stPitch + stW;
    var sx = colX + (colW - starsTotal) / 2;
    if (starImg) {
      for (var si = 0; si < stars; si++) {
        g.drawImage(starImg, sx + si * stPitch, curY + (row2H - stH) / 2, stW, stH);
      }
    }
    curY += row2H + gapB;

     
    if (showCrown) {
      drawPlate(g, colX, curY, colW, crownH, { tr: 20, bl: 12 });
      cornerBracketCut(g, colX, curY, colW, crownH, "tr", 20, 40, plateColor, 3, 4);
      var crownImg = getRectImg(cardImages, "crown");
      if (crownImg) {
        var crH = 32,
          crW = crH * 1.16,
          crGap = 10;
        var cwTotal = crowns * crW + (crowns - 1) * crGap;
        var cx = colX + (colW - cwTotal) / 2;
        for (var ci = 0; ci < crowns; ci++) {
          g.drawImage(crownImg, cx + ci * (crW + crGap), curY + (crownH - crH) / 2, crW, crH);
        }
      }
      curY += crownH + gapC;
    }

     
    drawPlate(g, colX, curY, colW, gemH, { bl: 14 });
    cornerBracket(g, colX, curY, colW, gemH, "tl", 26, plateColor, 3);
    cornerBracket(g, colX, curY, colW, gemH, "tr", 26, plateColor, 3);
    var gemText = gems + " / " + gems;
    var gemIconH = 26,
      gemIconW = 28;
    var gemImg = getRectImg(cardImages, "diamond");
    var gemDraw = tintedImage(gemImg, gemsColor);
    var gemRowW =
      (gemDraw ? gemIconW + 9 : 0) + trackedWidth(g, gemText, 27 * valueScale, -0.01, 800);
    var gx = colX + (colW - gemRowW) / 2;
    if (gemDraw) {
      g.drawImage(gemDraw, gx, curY + (gemH - gemIconH) / 2, gemIconW, gemIconH);
      gx += gemIconW + 9;
    }
    var valueSize = fitTracked(g, gemText, colW - 100, 27 * valueScale, 800, -0.01, 10);
    g.font = fontSpec(valueSize, 800);
    g.fillStyle = valueColor;
    g.textAlign = "left";
    trackedText(g, gemText, gx, curY + gemH / 2 + valueSize * 0.34, valueSize, -0.01, "left");
    curY += gemH;
    if (jointOn) curY += gapD;

     
    if (jointOn) {
      var cw = cardW0,
        ch = cardH0,
        cgap = 14;
      var rowW = jointN * cw + (jointN - 1) * cgap;
      if (rowW > colW) {
        cgap = 10;
        rowW = jointN * cw + (jointN - 1) * cgap;
        if (rowW > colW) {
          cw = Math.max(48, Math.floor((colW - (jointN - 1) * cgap) / jointN));
          rowW = jointN * cw + (jointN - 1) * cgap;
        }
      }
      ch = Math.min(ch, cw * 1.38);
      var rx = colX + (colW - rowW) / 2;
      var items = templateState.plate.joint.items;


      for (var cj = 0; cj < jointN; cj++) {
        var item = items[cj] || { name: "", src: "", img: null };
        var bx = rx + cj * (cw + cgap);
        var bcut = Math.round(cw * 0.17);
        g.save();
        g.shadowColor = rgba(plateColor, 0.42);
        g.shadowBlur = 22;
        g.shadowOffsetY = 8;
        g.fillStyle = "#ffffff";
        chamferPath(g, bx, curY, cw, ch, { tl: bcut, tr: bcut, br: bcut, bl: bcut });
        g.fill();
        g.restore();

        g.save();
        chamferPath(g, bx + 3, curY + 3, cw - 6, ch - 6, { tl: bcut - 1, tr: bcut - 1, br: bcut - 1, bl: bcut - 1 });
        g.clip();
        if (item.img && item.img.complete && item.img.naturalWidth) {
          drawCoverFit(g, item.img, bx + 3, curY + 3, cw - 6, ch - 6);
        } else {
          var ph = g.createLinearGradient(0, curY, 0, curY + ch);
          ph.addColorStop(0, mixHex("#ffffff", plateColor, 0.08));
          ph.addColorStop(1, mixHex("#ffffff", plateColor, 0.4));
          g.fillStyle = ph;
          g.fillRect(bx + 3, curY + 3, cw - 6, ch - 6);
          g.fillStyle = "rgba(255,255,255,0.92)";
          g.beginPath();
          g.arc(bx + cw / 2, curY + ch * 0.4, cw * 0.16, 0, 6.2832);
          g.fill();
          g.beginPath();
          g.ellipse(bx + cw / 2, curY + ch * 0.82, cw * 0.28, ch * 0.22, 0, Math.PI, 0);
          g.fill();
        }
        g.restore();

        g.save();
        g.strokeStyle = "rgba(120,175,230,0.8)";
        g.lineWidth = 1.5;
        chamferPath(g, bx + 0.75, curY + 0.75, cw - 1.5, ch - 1.5, { tl: bcut, tr: bcut, br: bcut, bl: bcut });
        g.stroke();
        g.restore();

        if (item.name) {
          var nSize = 13.5;
          g.font = fontSpec(nSize, 600);
          var nmW = g.measureText(item.name).width;
          if (nmW > cw + 4 && nmW > 0) {
            nSize = Math.max(8, nSize * (cw + 4) / nmW);
            g.font = fontSpec(nSize, 600);
          }
          g.fillStyle = valueColor;
          g.textAlign = "center";
          g.fillText(item.name, bx + cw / 2, curY + ch + 17);
        }
      }

       
      for (var dv = 1; dv < jointN; dv++) {
        var lx = rx + dv * (cw + cgap) - cgap / 2;
        var ly0 = curY - 4,
          ly1 = curY + ch + 6;
        var lg = g.createLinearGradient(0, ly0, 0, ly1);
        lg.addColorStop(0, rgba(plateColor, 0));
        lg.addColorStop(0.14, rgba(plateColor, 0.58));
        lg.addColorStop(0.86, rgba(plateColor, 0.58));
        lg.addColorStop(1, rgba(plateColor, 0));
        g.save();
        g.shadowColor = rgba(plateColor, 0.35);
        g.shadowBlur = 8;
        g.strokeStyle = lg;
        g.lineWidth = 2.5;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(lx, ly0);
        g.lineTo(lx, ly1);
        g.stroke();
        g.restore();
      }
    }

    g.restore();
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el && el.textContent !== text) el.textContent = text;
  }

  function syncCardOutputs() {
    setText("cardstarsValue", Math.round(numVal("cardstars", 3)) + " 星");
    setText("cardbrightnessValue", Math.round(numVal("cardbrightness", 65)) + "%");
    setText("cardblurValue", Math.round(numVal("cardblur", 20)) + "px");
    setText("cardwidthValue", Math.round(numVal("cardwidth", 322)) + "px");
    setText("cardheightValue", Math.round(numVal("cardheight", 266)) + "px");
    setText("cardtitlesizeValue", Math.round(numVal("cardtitlesize", 100)) + "%");
    setText("cardauthorsizeValue", Math.round(numVal("cardauthorsize", 129)) + "%");
    setText("cardlabelsizeValue", Math.round(numVal("cardlabelsize", 129)) + "%");
    setText("cardvaluesizeValue", Math.round(numVal("cardvaluesize", 100)) + "%");
    e();
  }

  function saveColorState(tpl) {
    var st = templateState[tpl];
    if (!st || !st.colors) return;
    for (var i = 0; i < COLOR_INPUTS.length; i++) {
      var el = document.getElementById(COLOR_INPUTS[i][0]);
      if (el) st.colors[COLOR_INPUTS[i][1]] = el.value;
    }
    if (ACCENT_INPUTS[tpl]) {
      var ae = document.getElementById(ACCENT_INPUTS[tpl][0]);
      st.accent = ae ? ae.value : ACCENT_INPUTS[tpl][1];
    }
  }

  function loadColorState(tpl) {
    var st = templateState[tpl];
    if (!st || !st.colors) return;
    for (var i = 0; i < COLOR_INPUTS.length; i++) {
      var el = document.getElementById(COLOR_INPUTS[i][0]);
      if (el) el.value = st.colors[COLOR_INPUTS[i][1]] || COLOR_INPUTS[i][2];
    }
    if (ACCENT_INPUTS[tpl]) {
      var ae = document.getElementById(ACCENT_INPUTS[tpl][0]);
      if (ae) ae.value = st.accent || ACCENT_INPUTS[tpl][1];
    }
  }

  function buildPlateJointRows() {
    var box = document.getElementById("plateJointList");
    if (!box) return;
    var html = "";
    for (var i = 0; i < 5; i++) {
      html +=
        '<div class="joint-row" data-joint="' + i + '">' +
        '<span class="joint-index">' + (i + 1) + "</span>" +
        '<label class="joint-avatar" title="选择头像">' +
        '<span class="joint-avatar-preview" id="jointAvatarPreview' + i + '">头像</span>' +
        '<input type="file" id="jointAvatar' + i + '" accept="image/png, image/jpeg" class="joint-avatar-input">' +
        "</label>" +
        '<input type="text" class="joint-name" id="jointName' + i + '" maxlength="24" placeholder="联合作者名称">' +
        "</div>";
    }
    box.innerHTML = html;
  }

  function loadJointAvatar(idx, src, rerender) {
    var item = templateState.plate.joint.items[idx];
    if (!item) return;
    item.src = src || "";
    item.img = null;
    var pv = document.getElementById("jointAvatarPreview" + idx);
    if (pv) pv.style.backgroundImage = item.src ? 'url("' + item.src + '")' : "";
    if (!item.src) {
      if (rerender) e();
      return;
    }
    var img = new Image();
    img.onload = function () {
      item.img = img;
      if (rerender) e();
    };
    img.src = item.src;
  }

  function syncPlateOutputs() {
    setText("plateglassstrengthValue", Math.round(clamp(numVal("plateglassstrength", 100), 0, 100)) + "%");
    setText("platebrightnessValue", Math.round(numVal("platebrightness", 100)) + "%");
    setText("plateblurValue", Math.round(numVal("plateblur", 7)) + "px");
    e();
  }

  function syncPlateGlass() {
    var cb = document.getElementById("plateglass");
    var on = !cb || cb.checked;
    var tg = document.getElementById("plateglassToggle");
    if (tg) tg.classList.toggle("active", on);
    var ag = document.getElementById("plateaccentGroup");
    if (ag) ag.hidden = !(template === "plate" && on);
    var sg = document.getElementById("plateGlassStrengthGroup");
    if (sg) sg.hidden = !(template === "plate" && on);
    if (template === "plate") e();
  }

  function syncPlateJoint() {
    var cb = document.getElementById("platejoint");
    var cnt = document.getElementById("platejointcount");
    var on = !!(cb && cb.checked);
    var n = clamp(Math.round(cnt ? Number(cnt.value) || 3 : 3), 1, 5);
    if (cnt) cnt.value = n;
    setText("platejointcountValue", n + " 人");
    var cg = document.getElementById("platejointcountGroup");
    var lg = document.getElementById("platejointlistGroup");
    if (cg) cg.hidden = !on;
    if (lg) lg.hidden = !on;
    var rows = document.querySelectorAll("#plateJointList .joint-row");
    for (var i = 0; i < rows.length; i++) rows[i].hidden = i >= n;
    var items = templateState.plate.joint.items;
    for (var j = 0; j < 5; j++) {
      var ne = document.getElementById("jointName" + j);
      if (ne && document.activeElement !== ne) ne.value = items[j].name || "";
      var pv = document.getElementById("jointAvatarPreview" + j);
      if (pv) pv.style.backgroundImage = items[j].src ? 'url("' + items[j].src + '")' : "";
    }
    templateState.plate.joint.on = on;
    templateState.plate.joint.count = n;
    e();
  }

  function coverRadiusPx() {
    var st = templateState[template];
    return clamp(Number(st && st.radius) || 0, 0, 80);
  }

  function syncCoverOutputs() {
    var el = document.getElementById("coverradius");
    if (!el) return;
    var v = clamp(Math.round(Number(el.value) || 0), 0, 80);
    if (templateState[template]) templateState[template].radius = v;
    setText("coverradiusValue", v + "px");
    e();
  }

  function currentCoverSrc(tpl) {
    return (templateState[tpl] && templateState[tpl].cover) || DEFAULT_COVER[tpl];
  }

  function currentBgSrc(tpl) {
    return (templateState[tpl] && templateState[tpl].bg) || DEFAULT_BG[tpl] || "";
  }

  function applyCardImages(tpl) {
    var coverSrc = currentCoverSrc(tpl);
    if (p.src !== coverSrc) p.src = coverSrc;  
    if (tpl === "classic") {
      var bgSrc = currentBgSrc("classic");
      if (W.src !== bgSrc) W.src = bgSrc;
    } else if (cardImages.background) {
      var cardBg = currentBgSrc(tpl);
      if (cardImages.background.src !== cardBg) cardImages.background.src = cardBg;
    }
    if (tpl === "alternate") {
      var fsrc = templateState.alternate.frame || rsgdAssets.gameplay || "";
      if (frameImg.src !== fsrc) frameImg.src = fsrc;
    }
  }

  function selectTemplateFont(tpl) {
    var key = templateState[tpl].fontKey || (tpl === "classic" ? "allo" : tpl === "levellist" || tpl === "alternate" ? "sen" : "outfit");
    if (!window.RSFonts || !fontPicker) {
      fontKey = key;
      return;
    }
    var seq = ++templateFontSeq;
    fontPicker.selectKey(key, false).then(
      function (def) {
        if (seq === templateFontSeq) {
          fontKey = def.key;
          e();
        }
      },
      function () {}
    );
  }

  function applyTemplate(tpl, opts) {
    opts = opts || {};
    var prev = template;
    saveColorState(prev);
    template =
      tpl === "card" || tpl === "poster" || tpl === "plate" || tpl === "levellist" || tpl === "alternate"
        ? tpl
        : "classic";
    var groups = document.querySelectorAll("[data-template]");
    for (var i = 0; i < groups.length; i++) {
      var want = groups[i].getAttribute("data-template");
      groups[i].hidden = !(want === "both" || want.split(/\s+/).indexOf(template) >= 0);
    }
    var radios = document.getElementsByName("template");
    for (var j = 0; j < radios.length; j++) radios[j].checked = radios[j].value === template;
    if (!opts.keepName && prev !== template) {
      var nameEl = document.getElementById("levelname");
      if (nameEl.value === TEMPLATE_DEFAULT_NAME[prev]) {
        nameEl.value = TEMPLATE_DEFAULT_NAME[template];
      }
    }
    applyCardImages(template);
    loadColorState(template);
    var radiusEl = document.getElementById("coverradius");
    if (radiusEl) radiusEl.value = templateState[template].radius;
    syncCoverOutputs();
    if (!opts.skipFont) selectTemplateFont(template);
    syncRatioLabels();
    if (b.height !== ratioH()) b.height = ratioH();
    if (template === "plate") {
      syncPlateJoint();
      syncPlateGlass();
    }
    e();
  }

  function projectImagePart(src) {
    return String(src || "").replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "");
  }

  function projectImageSrc(part) {
    part = String(part || "");
    return /^data:image\//i.test(part) ? part : "data:image/png;base64," + part;
  }

  function restoreFont(savedKey, savedLabel, savedDataUrl) {
    if (!window.RSFonts || !fontPicker) return;
    if (savedDataUrl) {
      try {
        savedLabel = savedLabel ? decodeURIComponent(savedLabel) : "自定义字体";
      } catch (err) {
        savedLabel = "自定义字体";
      }
      fontPicker.addDataUrl(savedDataUrl, savedLabel).then(function (def) {
        return fontPicker.selectKey(def.key, false);
      }).then(function (def) {
        fontKey = def.key;
        rememberFont();
      }).catch(function () {
        fontKey = "allo";
        return fontPicker.selectKey("allo", false);
      }).then(function () {
        e();
      });
    } else if (savedKey) {
      fontPicker.selectKey(savedKey, false).then(function (def) {
        fontKey = def.key;
        rememberFont();
      }).catch(function () {
        fontKey = "allo";
        return fontPicker.selectKey("allo", false);
      }).then(function () {
        e();
      });
    } else {
      fontKey = "allo";
      rememberFont();
      fontPicker.selectKey(fontKey, false);
      e();
    }
  }

   
  function colorVal(id, fb) {
    var el = document.getElementById(id);
    return (el && el.value) || fb || "#ffffff";
  }

  function renderLevelList() {
    var Wd = 1024,
      Hd = ratioH();
    if (b.width !== Wd || b.height !== Hd) {
      b.width = Wd;
      b.height = Hd;
    }
    var g = b.getContext("2d");
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.filter = "none";
    g.shadowBlur = 0;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 0;
    g.shadowColor = "rgba(0,0,0,0)";
    g.imageSmoothingEnabled = !0;
    g.imageSmoothingQuality = "high";
    g.textBaseline = "alphabetic";
    g.lineJoin = "miter";

    g.fillStyle = "#000000";
    g.fillRect(0, 0, Wd, Hd);
    var fullH = Hd;
    Hd = (Wd * 9) / 16;
    g.translate(0, (fullH - Hd) / 2);

    var bgImg = getRectImg(rsgdImages, "levellistbg");
    if (bgImg) g.drawImage(bgImg, Wd * 0.19275, Hd * 0.0625, Wd * 0.6117, Hd * 0.873611);

    var coverH = Hd * 0.873611;
    var coverW = ((Hd * 513) / 800) * 0.873611;
    var coverX = Wd * 0.19275;
    var coverY = Hd * 0.0625;
    if (isImgReady(p)) drawCoverFit(g, p, coverX, coverY, coverW, coverH);
    else {
      g.fillStyle = "#161b26";
      g.fillRect(coverX, coverY, coverW, coverH);
    }

    var titleText = (document.getElementById("levelname").value || "").trim() || TEMPLATE_DEFAULT_NAME.levellist;
    var titleSize = (Hd * 0.9) / Math.max(12, titleText.length);
    var maxTitleW = Wd * 0.29;
    g.textAlign = "center";
    g.font = fontSpec(titleSize, 700);
    var tw = g.measureText(titleText).width;
    if (tw > maxTitleW) titleSize *= maxTitleW / tw;
    g.font = fontSpec(titleSize, 700);
    g.fillStyle = colorVal("cardtitlecolor", "#ffffff");
    g.fillText(titleText, Wd * 0.655, Hd * 0.18);

    var stars = clamp(Math.round(numVal("cardstars", 3)), 1, 10);
    var starImg = tintedImage(getRectImg(rsgdImages, "star"), colorVal("cardstarscolor", "#2f80d2"));
    if (starImg) {
      var starSize = Wd * 0.031;
      var starPitch = Wd * 0.033;
      var starStart = Wd * 0.562;
      var starAvail = Wd * 0.198;
      if (stars > 1 && (stars - 1) * starPitch + starSize > starAvail) {
        starPitch = Math.max(starSize * 0.62, (starAvail - starSize) / (stars - 1));
      }
      for (var j = 0; j < stars; j++) {
        g.drawImage(starImg, starStart + j * starPitch, Hd * 0.328, starSize, starSize);
      }
    }

    var showCrown = document.getElementById("cardcrown").checked;
    var crowns = clamp(Math.round(numVal("cardcrowncount", 3)), 1, 3);
    if (showCrown) {
      var okImg = getRectImg(rsgdImages, "crownOk");
      var unImg = getRectImg(rsgdImages, "crownUn");
      var cSize = Wd * 0.061;
      var cxs = [0.55, 0.62, 0.69];
      for (var ci = 0; ci < 3; ci++) {
        var cimg = ci < crowns ? okImg : unImg;
        if (cimg) g.drawImage(cimg, Wd * cxs[ci], Hd * 0.433, cSize, cSize);
      }
    }

    var gems = clamp(Math.round(numVal("cardgems", 20)), 0, 999);
    var gemsMax = clamp(Math.round(numVal("cardgemsmax", 20)), 0, 999);
    var gemImg = tintedImage(getRectImg(rsgdImages, "diamond"), colorVal("cardgemscolor", "#ffffff"));
    if (gemImg) g.drawImage(gemImg, Wd * 0.564, showCrown ? Hd * 0.557 : Hd * 0.521, Wd * 0.05, Wd * 0.05);

    var diaColor = colorVal("cardvaluecolor", "#ffffff");
    g.textAlign = "left";
    g.font = fontSpec(Hd * 0.076, 700);
    g.fillStyle = diaColor;
    g.fillText(gems + "/" + gemsMax, Wd * 0.621, showCrown ? Hd * 0.629 : Hd * 0.592);

    var pct = clamp(Math.round(numVal("percentv", 100)), 0, 100);
    g.textAlign = "center";
    g.font = fontSpec(Hd * 0.115, 700);
    g.fillStyle = colorVal("percentcolor", "#7f41d7");
    g.fillText(pct + "%", Wd * 0.658, showCrown ? Hd * 0.751 : Hd * 0.714);

    var lvlNow = (document.getElementById("listlevelnow").value || "").trim() || "0";
    var lvlTotal = (document.getElementById("listleveltotal").value || "").trim() || "0";
    g.textAlign = "right";
    g.font = fontSpec(Hd * 0.06, 700);
    g.fillStyle = colorVal("countcolor", "#67c7e5");
    g.fillText(lvlNow + "/" + lvlTotal, Wd * 0.796, Hd * 0.913);

    g.restore();
  }

  function renderAlternate() {
    var Wd = 1024,
      Hd = ratioH();
    if (b.width !== Wd || b.height !== Hd) {
      b.width = Wd;
      b.height = Hd;
    }
    var g = b.getContext("2d");
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.filter = "none";
    g.shadowBlur = 0;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 0;
    g.shadowColor = "rgba(0,0,0,0)";
    g.imageSmoothingEnabled = !0;
    g.imageSmoothingQuality = "high";
    g.textBaseline = "middle";
    g.lineJoin = "miter";

    var border1 = colorVal("bordergrad1", "#000000");
    var border2 = colorVal("bordergrad2", "#000000");
    var titleColor = colorVal("cardtitlecolor", "#000000");
    var pctColor = colorVal("percentcolor", "#000000");
    var gemColor = colorVal("cardgemscolor", "#000000");
    var starColor = colorVal("cardstarscolor", "#ffffff");
    var borderGrad = g.createLinearGradient(0, 0, 0, Hd);
    borderGrad.addColorStop(0, border1);
    borderGrad.addColorStop(1, border2);
    var borderW = Wd * 0.006;
    var Hv = Math.min(Hd, (Wd * 9) / 16);

    g.fillStyle = "#0c0f14";
    g.fillRect(0, 0, Wd, Hd);

    var bg = cardImages.background;
    if (isImgReady(bg)) {
      var ir = bg.naturalWidth / bg.naturalHeight;
      var cr = Wd / Hd;
      var dw, dh;
      if (ir > cr) {
        dh = Hd;
        dw = Hd * ir;
      } else {
        dw = Wd;
        dh = Wd / ir;
      }
      g.save();
      g.filter = "blur(1px)";
      g.drawImage(bg, (Wd - dw) / 5, (Hd - dh) / 5, dw, dh);
      g.restore();
      g.fillStyle = "rgba(0,0,0,0.45)";
      g.fillRect(0, 0, Wd, Hd);
    }

    g.save();
    g.beginPath();
    g.moveTo(Wd * 0.745, 0);
    g.lineTo(Wd, 0);
    g.lineTo(Wd, Hd);
    g.lineTo(Wd * 0.66, Hd);
    g.closePath();
    g.clip();
    if (isImgReady(p)) drawCoverFit(g, p, Wd - Wd * 0.39 * 0.92, 0, Wd * 0.39, Hd);
    g.restore();

    g.beginPath();
    g.moveTo(Wd * 0.745, 0);
    g.lineTo(Wd * 0.752, 0);
    g.lineTo(Wd * 0.662, Hd);
    g.lineTo(Wd * 0.655, Hd);
    g.closePath();
    g.fillStyle = borderGrad;
    g.fill();

    function drawPanelBg(x0, y0, x1, y1, x2, y2, x3, y3, px, py, pw, ph, fromTop) {
      g.save();
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.lineTo(x2, y2);
      g.lineTo(x3, y3);
      g.closePath();
      g.save();
      g.clip();
      if (isImgReady(bg)) {
        var zoom = 4.5;
        var ch = (bg.naturalHeight * 0.5) / zoom;
        var cw = ch * (pw / ph);
        if (cw > bg.naturalWidth) {
          cw = bg.naturalWidth;
          ch = cw / (pw / ph);
        }
        var cx = (bg.naturalWidth - cw) / 2;
        var cy = fromTop ? bg.naturalHeight * 0.05 : bg.naturalHeight - ch;
        g.drawImage(bg, cx, cy, cw, ch, px, py, pw, ph);
      } else {
        g.fillStyle = "#1c222b";
        g.fillRect(px, py, pw, ph);
      }
      g.fillStyle = "rgba(0,0,0,0.45)";
      g.fillRect(px, py, pw, ph);
      g.restore();
      g.lineWidth = borderW;
      g.strokeStyle = borderGrad;
      g.stroke();
      g.restore();
    }

    var lp = [Wd * 0.05, Hd * 0.06, Wd * 0.36, Hd * 0.06, Wd * 0.34, Hd * 0.325, Wd * 0.05, Hd * 0.325];
    drawPanelBg(lp[0], lp[1], lp[2], lp[3], lp[4], lp[5], lp[6], lp[7], lp[0], lp[1], lp[2] - lp[0], lp[5] - lp[1], !0);

    var rp = [Wd * 0.39, Hd * 0.06, Wd * 0.685, Hd * 0.06, Wd * 0.665, Hd * 0.325, Wd * 0.37, Hd * 0.325];
    drawPanelBg(rp[0], rp[1], rp[2], rp[3], rp[4], rp[5], rp[6], rp[7], rp[6], rp[1], rp[2] - rp[6], rp[5] - rp[1], false);

    var titleText = (document.getElementById("levelname").value || "").trim() || TEMPLATE_DEFAULT_NAME.alternate;
    var showCrown = document.getElementById("cardcrown").checked;
    var crowns = clamp(Math.round(numVal("cardcrowncount", 3)), 1, 3);
    var nameLen = Array.from(titleText).length;
    var titleSize = Hv * 0.085;
    var maxW = Wd * 0.3;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = fontSpec(titleSize, 700);
    var lines = [titleText];
    if (g.measureText(titleText).width > maxW) {
      var words = titleText.split(" ");
      if (words.length > 1) {
        var b1 = "",
          b2 = "",
          bd = Infinity;
        for (var wi = 1; wi < words.length; wi++) {
          var l1 = words.slice(0, wi).join(" "),
            l2 = words.slice(wi).join(" ");
          var w1 = g.measureText(l1).width,
            w2 = g.measureText(l2).width;
          var mw = Math.max(w1, w2);
          if (mw < bd) {
            bd = mw;
            b1 = l1;
            b2 = l2;
          }
        }
        if (b1) lines = [b1, b2];
      }
    }
    var minSize = Hv * 0.04;
    var titleY = showCrown ? (lines.length > 1 ? Hd * 0.125 : Hd * 0.135) : Hd * 0.195;
    var topLimit = Hd * 0.075;
    while (titleSize > minSize) {
      g.font = fontSpec(titleSize, 700);
      var wA = g.measureText(lines[0]).width;
      var wB = lines.length > 1 ? g.measureText(lines[1]).width : 0;
      var fitsW = wA <= maxW && wB <= maxW;
      var fitsH = lines.length < 2 || titleY - titleSize * 0.45 - titleSize * 0.37 >= topLimit;
      if (fitsW && fitsH) break;
      titleSize -= Hv * 0.003;
    }
    if (titleSize < minSize) titleSize = minSize;
    g.font = fontSpec(titleSize, 700);
    var lineH = titleSize * 0.9;
    g.save();
    g.shadowColor = titleColor;
    g.shadowBlur = Hv * 0.035;
    g.fillStyle = titleColor;
    if (lines.length === 1) g.fillText(lines[0], Wd * 0.205, titleY, maxW);
    else {
      g.fillText(lines[0], Wd * 0.205, titleY - lineH / 2, maxW);
      g.fillText(lines[1], Wd * 0.205, titleY + lineH / 2, maxW);
    }
    g.restore();

    if (showCrown) {
      var okImg = getRectImg(rsgdImages, "crownOk");
      var unImg = getRectImg(rsgdImages, "crownUn");
      var cSize = Hv * 0.095;
      var cxs = [0.12, 0.177, 0.235];
      for (var ci = 0; ci < 3; ci++) {
        var cimg = ci < crowns ? okImg : unImg;
        if (cimg) g.drawImage(cimg, Wd * cxs[ci], Hd * 0.195, cSize, cSize);
      }
    }

    var pct = clamp(Math.round(numVal("percentv", 100)), 0, 100);
    g.save();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = fontSpec(Hv * 0.122, 700);
    g.globalAlpha = 0.35;
    g.fillStyle = "#000000";
    g.fillText(pct + "%", Wd * 0.527 + Wd * 0.004, Hd * 0.14 + Hd * 0.006);
    g.globalAlpha = 1;
    g.fillStyle = pctColor;
    g.fillText(pct + "%", Wd * 0.527, Hd * 0.14);
    g.restore();

    var gems = clamp(Math.round(numVal("cardgems", 20)), 0, 999);
    var gemsMax = clamp(Math.round(numVal("cardgemsmax", 20)), 0, 999);
    var gemImg = tintedImage(getRectImg(rsgdImages, "diamond"), gemColor);
    if (gemImg) g.drawImage(gemImg, Wd * 0.437, Hd * 0.218, Hv * 0.082, Hv * 0.082);
    g.fillStyle = colorVal("cardvaluecolor", "#ffffff");
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.font = fontSpec(Hv * 0.095, 700);
    var curW = g.measureText(String(gems)).width;
    g.fillText(String(gems), Wd * 0.492, Hd * 0.27);
    g.font = fontSpec(Hv * 0.06, 700);
    g.fillText("/" + gemsMax, Wd * 0.494 + curW, Hd * 0.279);

    var mp = [Wd * 0.05, Hd * 0.385, Wd * 0.66, Hd * 0.385, Wd * 0.62, Hd * 0.94, Wd * 0.05, Hd * 0.94];
    g.save();
    g.beginPath();
    g.moveTo(mp[0], mp[1]);
    g.lineTo(mp[2], mp[3]);
    g.lineTo(mp[4], mp[5]);
    g.lineTo(mp[6], mp[7]);
    g.closePath();
    g.clip();
    if (isImgReady(frameImg)) drawCoverFit(g, frameImg, Wd * 0.055, Hd * 0.385, Wd * 0.605, Hd * 0.555);
    else {
      g.fillStyle = "#151b24";
      g.fillRect(mp[0], mp[1], mp[2] - mp[0], mp[5] - mp[1]);
    }
    g.restore();
    g.beginPath();
    g.moveTo(mp[0], mp[1]);
    g.lineTo(mp[2], mp[3]);
    g.lineTo(mp[4], mp[5]);
    g.lineTo(mp[6], mp[7]);
    g.closePath();
    g.lineWidth = borderW;
    g.strokeStyle = borderGrad;
    g.stroke();

    var gx = Wd * 0.5565,
      gy = Hd * 0.39,
      gw = Wd * 0.1,
      gh = Hd * 0.5446;
    g.save();
    g.beginPath();
    g.moveTo(gx + gw * 0.38, gy);
    g.lineTo(gx + gw, gy);
    g.lineTo(gx + gw * 0.62, gy + gh);
    g.lineTo(gx, gy + gh);
    g.closePath();
    g.clip();
    var sg = g.createLinearGradient(gx, gy + gh, gx, gy);
    sg.addColorStop(0, colorVal("stargrad1", "#000000"));
    sg.addColorStop(1, colorVal("stargrad2", "#000000"));
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.65;
    g.fillStyle = sg;
    g.fillRect(gx, gy, gw, gh);
    g.restore();

    var stars = clamp(Math.round(numVal("cardstars", 3)), 1, 10);
    var starImg = tintedImage(getRectImg(rsgdImages, "star"), starColor);
    if (starImg) {
      g.save();
      g.shadowColor = "rgba(255,255,255,0.9)";
      g.shadowBlur = Hv * 0.018;
      var ss = Hv * 0.075;
      var stepX = Wd * 0.0065;
      var stepY = Hd * 0.087;
      if (stars > 1 && Hd * 0.835 - (stars - 1) * stepY < Hd * 0.4) {
        stepY = (Hd * 0.835 - Hd * 0.4) / (stars - 1);
      }
      for (var si = 0; si < stars; si++) {
        g.drawImage(starImg, Wd * 0.57 + si * stepX, Hd * 0.835 - si * stepY, ss, ss);
      }
      g.restore();
    }

    var lvlX = Wd * 0.075;
    var lvlY = Hd * 0.92;
    var coImg = getRectImg(rsgdImages, "colevel");
    if (coImg && document.getElementById("altcolevel").checked) {
      var ih = Hv * 0.35;
      var iw = (ih * coImg.naturalWidth) / coImg.naturalHeight;
      g.drawImage(coImg, lvlX - Wd * 0.055, lvlY - ih + Hd * 0.085, iw, ih);
    }
    var levelNo = (document.getElementById("levelno").value || "").trim();
    if (document.getElementById("altlevel").checked && levelNo) {
      var lf = Hv * 0.09;
      g.save();
      g.textAlign = "left";
      g.textBaseline = "bottom";
      g.font = fontSpec(lf, 700);
      var lg = g.createLinearGradient(lvlX, lvlY - lf, lvlX, lvlY);
      lg.addColorStop(0, colorVal("stargrad2", "#000000"));
      lg.addColorStop(1, colorVal("stargrad1", "#000000"));
      g.lineWidth = Hv * 0.018;
      g.lineJoin = "round";
      g.lineCap = "round";
      g.strokeStyle = lg;
      g.strokeText("Lv." + levelNo, lvlX, lvlY);
      g.fillStyle = "#ffffff";
      g.fillText("Lv." + levelNo, lvlX, lvlY);
      g.restore();
    }

    if (document.getElementById("altnew").checked) {
      var nx0 = Wd * 0.045,
        nx1 = Wd * 0.185,
        nx2 = Wd * 0.175,
        ny0 = Hd * 0.375,
        ny1 = Hd * 0.48;
      g.beginPath();
      g.moveTo(nx0, ny0);
      g.lineTo(nx1, ny0);
      g.lineTo(nx2, ny1);
      g.lineTo(nx0, ny1);
      g.closePath();
      g.fillStyle = "#ffffff";
      g.fill();
      var ix0 = Wd * 0.052,
        ix1 = Wd * 0.178,
        ix2 = Wd * 0.169,
        iy0 = Hd * 0.385,
        iy1 = Hd * 0.47;
      g.beginPath();
      g.moveTo(ix0, iy0);
      g.lineTo(ix1, iy0);
      g.lineTo(ix2, iy1);
      g.lineTo(ix0, iy1);
      g.closePath();
      g.fillStyle = "rgba(16,36,58,0.82)";
      g.fill();
      g.lineWidth = Wd * 0.003;
      g.strokeStyle = "#7fa6c4";
      g.stroke();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#ffffff";
      g.font = fontSpec(Hv * 0.075, 700);
      g.fillText("NEW", Wd * 0.112, (iy0 + iy1) / 2);
    }

    g.restore();
  }

  var renderPending = !1;
  function e() {
    if (renderPending) return;
    renderPending = !0;
    requestAnimationFrame(function () {
      renderPending = !1;
      renderNow();
    });
  }
  function renderNow() {
    if (template === "alternate") {
      renderAlternate();
      return;
    }
    if (template === "levellist") {
      renderLevelList();
      return;
    }
    if (template === "plate") {
      renderPlate();
      return;
    }
    if (template === "poster") {
      renderPoster();
      return;
    }
    if (template === "card") {
      renderCard();
      return;
    }
     
    if (!isImgReady(W) || !isImgReady(p) || !isImgReady(E) || !isImgReady(o) || !isImgReady(c)) return;
    function e(e, A) {
      if (!0 == h) {
        var t = O.width - e;
        return t - A;
      }
      return e;
    }
     
    var A = 0,
      t = 1024,
      Hd = ratioH();
    if (b.height !== Hd) b.height = Hd;
    (b.width = t),
      G.save(),
      G.scale(2, 2),
      (G.globalAlpha = 1),
      G.drawImage(
        W,
        0,
        0,
        W.width,
        W.height,
        0,
        0,
        t + 2.5 + 0.018035590277777777 * t,
        t + 2.5 + 0.018035590277777777 * t
      ),
      (G.filter = "blur(10px)"),
      G.drawImage(
        W,
        0,
        0,
        W.width,
        W.height,
        0,
        0,
        t + 2.5 + 0.018035590277777777 * t,
        t + 2.5 + 0.018035590277777777 * t
      ),
      (G.filter = "none"),
      G.restore(),
      (G.fillStyle = "#000"),
      (G.globalAlpha = document.getElementById("bgdarkness").value / 100),
      G.fillRect(0, 0, b.width, b.height),
      (G.globalAlpha = 1),
      u.clearRect(0, 0, O.width, O.height),
      (M = document.getElementById("newlabel").checked),
      (h = document.getElementById("flipcanvas").checked),
      (function () {
        var cr = coverRadiusPx(), cx = h ? 33 : 666;
        if (cr > 0) {
          u.save();
          roundRect(u, cx, 32, 325, 512, cr);
          u.clip();
          u.drawImage(p, 0, 0, p.width, p.height, cx, 32, 325, 512);
          u.restore();
        } else {
          u.drawImage(p, 0, 0, p.width, p.height, cx, 32, 325, 512);
        }
      })(),
      u.drawImage(W, 128, 0, 256, 104, e(33, 600), 33, 600, 239),
      (u.fillStyle = "#000"),
      (u.globalAlpha = document.getElementById("topdarkness").value / 100),
      u.fillRect(e(33, 600), 33, 600, 239),
      (u.globalAlpha = 1),
      12 < document.getElementById("levelname").value.length && !s && (s = !0),
      (u.font = fontSpec(
        70 * (document.getElementById("levelnamesize").value / 100)
      )),
      (u.textBaseline = "middle"),
      (u.textAlign = "center"),
      (u.fillStyle = document.getElementById("levelnamecolor").value),
      u.fillText(
        document.getElementById("levelname").value,
        h ? 692 : 333,
        m ? 105 : 160
      ),
      u.drawImage(W, 128, 256, 256, 100, e(33, 600), 305, 600, 239),
      (u.fillStyle = "#000"),
      (u.globalAlpha = document.getElementById("botdarkness").value / 100),
      u.fillRect(e(33, 600), 305, 600, 239),
      (u.globalAlpha = 1);
    var l = h ? 392 : 54;
    (u.font = fontSpec(64)),
      (u.textBaseline = "hanging"),
      (u.textAlign = "center"),
      (u.fillStyle = document.getElementById("levelgemscolor").value),
      u.fillText(document.getElementById("gems").value, 290 + l, 450),
      (u.font = fontSpec(50)),
      u.fillText("/", 340 + l, 460),
      (u.font = fontSpec(48)),
      u.fillText(document.getElementById("gems").value, 380 + l, 460);
       
      var gemTinted = tintedImage(E, document.getElementById("levelgemscolor").value);
      if (gemTinted) D = gemTinted;
    var w = r();
    u.drawImage(
      D,
      0,
      0,
      D.width,
      D.height,
      h ? 571 : 229,
      w ? 463 : 450,
      64,
      56
    ),
      (u.font = fontSpec(110)),
      (u.textBaseline = "hanging"),
      (u.textAlign = "center"),
      (u.globalAlpha = document.getElementById("lpscalpha").value / 100),
      (u.fillStyle = document.getElementById("levelpercentshadowcolor").value),
      u.fillText("100%", e(346, -24), 346),
      (u.globalAlpha = 1),
      (u.fillStyle = document.getElementById("levelpercentcolor").value),
      u.fillText("100%", e(340, -10), 340);
    var a = document.getElementsByName("opt_crown");
    for (i = 0; i < a.length; i++)
      a[i].checked && (0 == i ? (m = !0) : 1 == i && (m = !1));
    m
      ? (u.drawImage(
          o,
          0,
          0,
          o.width,
          o.height,
          h ? 550 : 191,
          145,
          3.408 * 83,
          87
        ),
        (document.getElementById("levelnamesize").max = 105),
        (document.getElementById("levelnamesize").nextElementSibling.value =
          document.getElementById("levelnamesize").value + "%"))
      : ((document.getElementById("levelnamesize").max = 125),
        (document.getElementById("levelnamesize").nextElementSibling.value =
          document.getElementById("levelnamesize").value + "%")),
      M && u.drawImage(c, 0, 0, c.width, c.height, h ? 5 : 641, 10, 90, 90);
     
    G.drawImage(O, 0, 0, O.width, O.height, A / 2, (Hd - O.height) / 2, O.width, O.height);
  }
  function A() {
    const file = document.getElementById("cover").files[0];
    if (file) {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.addEventListener("load", function () {
        var result = this.result,
          img = new Image();
        img.src = result;
        img.onload = function () {
          if (templateState[template]) templateState[template].cover = result;
          p.src = result;
        };
      });
    }
  }
  
  function t(src, w, h, done) {
    const cv = document.createElement("canvas"),
      ctx = cv.getContext("2d");
    cv.width = w;
    cv.height = h;
    var img = new Image();
    img.onload = function () {
      var iw = img.naturalWidth || img.width,
        ih = img.naturalHeight || img.height;
      if (iw && ih) {
        var sc = Math.max(w / iw, h / ih),
          sw = w / sc,
          sh = h / sc;
        ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h);
      }
      if (done) done(cv.toDataURL("image/png"));
    };
    img.onerror = function () {
      if (done) done(src);
    };
    img.src = src;
  }
  function l() {
    const file = document.getElementById("background").files[0];
    if (file) {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.addEventListener("load", function () {
        var result = this.result;
        if (!templateState[template]) {
          return;
        } else if (template === "classic") {
          t(result, 512, 512, function (dataUrl) {
            templateState.classic.bg = dataUrl;
            if (template === "classic") W.src = dataUrl;
          });
        } else {
          templateState[template].bg = result;
          if (cardImages.background) cardImages.background.src = result;
        }
      });
    }
  }
  function w() {
    for (
      var e = document.getElementById("form").getElementsByTagName("INPUT"),
        A = 0,
        t;
      A < e.length;
      A++
    )
      (t = e[A].nextElementSibling),
        t &&
          "OUTPUT" == t.tagName &&
          "coverradius" !== e[A].id &&
          "platejointcount" !== e[A].id &&
          "plateblur" !== e[A].id &&
          "platebrightness" !== e[A].id &&
          "plateglassstrength" !== e[A].id &&
          !/^card/.test(e[A].id || "") &&
          (t.innerHTML = e[A].value);
  }
  function a() {
    saveColorState(template);
    var e = "world1";
    try {
      e = document
        .getElementById("cover")
        .files[0].name.substring(
          0,
          document.getElementById("cover").files[0].name.indexOf(".")
        );
    } catch {}
    var A =
      projectImagePart(p.src) +
      "{:}" +
      projectImagePart(W.src) +
      "{:}" +
      document.getElementById("levelname").value.replaceAll("{:}", "") +
      "{:}" +
      document.getElementById("opt_crown_yes").checked +
      "{:}" +
      document.getElementById("gems").value +
      "{:}" +
      document.getElementById("levelnamecolor").value +
      "{:}" +
      document.getElementById("levelgemscolor").value +
      "{:}" +
      document.getElementById("levelpercentcolor").value +
      "{:}" +
      document.getElementById("levelpercentshadowcolor").value +
      "{:}" +
      document.getElementById("lpscalpha").value +
      "{:}" +
      document.getElementById("topdarkness").value +
      "{:}" +
      document.getElementById("botdarkness").value +
      "{:}" +
      document.getElementById("bgdarkness").value +
      "{:}" +
      document.getElementById("newlabel").checked +
      "{:}" +
      document.getElementById("flipcanvas").checked +
      "{:}" +
      document.getElementById("levelnamesize").value +
      "{:}" +
      document.getElementById("padHoriz").value +
      "{:}" +
      fontKey +
      "{:}" +
      (window.RSFonts ? encodeURIComponent(window.RSFonts.labelOf(fontKey)) : "") +
      "{:}" +
      (window.RSFonts ? window.RSFonts.dataUrlOf(fontKey) : "") +
      "{:}" +
      template +
      "{:}" +
      document.getElementById("cardauthor").value.replaceAll("{:}", "") +
      "{:}" +
      document.getElementById("cardcrown").checked +
      "{:}" +
      document.getElementById("cardcrowncount").value +
      "{:}" +
      document.getElementById("cardgems").value +
      "{:}" +
      document.getElementById("cardstars").value +
      "{:}" +
      document.getElementById("cardbrightness").value +
      "{:}" +
      document.getElementById("cardblur").value +
      "{:}" +
      projectImagePart(templateState.classic.cover) +
      "{:}" +
      projectImagePart(templateState.classic.bg) +
      "{:}" +
      projectImagePart(templateState.card.cover) +
      "{:}" +
      projectImagePart(templateState.card.bg) +
      "{:}" +
      document.getElementById("cardbgcolor").value +
      "{:}" +
      document.getElementById("cardgemscolor").value +
      "{:}" +
      document.getElementById("cardstarscolor").value +
      "{:}" +
      document.getElementById("cardtitlesize").value +
      "{:}" +
      document.getElementById("cardauthorsize").value +
      "{:}" +
      document.getElementById("cardlabelsize").value +
      "{:}" +
      document.getElementById("cardvaluesize").value +
      "{:}" +
      document.getElementById("cardtitlecolor").value +
      "{:}" +
      document.getElementById("cardauthorcolor").value +
      "{:}" +
      document.getElementById("cardlabelcolor").value +
      "{:}" +
      document.getElementById("cardvaluecolor").value +
      "{:}" +
      document.getElementById("carddividercolor").value +
      "{:}" +
      document.getElementById("cardwidth").value +
      "{:}" +
      document.getElementById("cardheight").value +
      "{:}" +
      cardBadge +
      "{:}" +
      templateState.classic.radius +
      "{:}" +
      templateState.card.radius +
      "{:}" +
      templateState.poster.radius +
      "{:}" +
      projectImagePart(templateState.poster.cover) +
      "{:}" +
      projectImagePart(templateState.poster.bg) +
      "{:}" +
      (document.getElementById("posteraccent").value || "#5b4bff") +
      "{:}" +
      encodeBase64Utf8(
        JSON.stringify({
          on: !!document.getElementById("platejoint").checked,
          count: clamp(Math.round(Number(document.getElementById("platejointcount").value) || 3), 1, 5),
          names: (function () {
            var a = [];
            for (var i = 0; i < 5; i++) a.push(templateState.plate.joint.items[i].name || "");
            return a;
          })(),
        })
      ) +
      "{:}" +
      projectImagePart(templateState.plate.joint.items[0].src) +
      "{:}" +
      projectImagePart(templateState.plate.joint.items[1].src) +
      "{:}" +
      projectImagePart(templateState.plate.joint.items[2].src) +
      "{:}" +
      projectImagePart(templateState.plate.joint.items[3].src) +
      "{:}" +
      projectImagePart(templateState.plate.joint.items[4].src) +
      "{:}" +
      COLOR_KEYS.map(function (k) { return templateState.plate.colors[k] || "#000000"; }).join(",") +
      "{:}" +
      COLOR_KEYS.map(function (k) { return templateState.card.colors[k] || "#000000"; }).join(",") +
      "{:}" +
      COLOR_KEYS.map(function (k) { return templateState.poster.colors[k] || "#000000"; }).join(",") +
      "{:}" +
      projectImagePart(templateState.plate.cover) +
      "{:}" +
      projectImagePart(templateState.plate.bg) +
      "{:}" +
      (document.getElementById("plateaccent").value || "#2f80d2") +
      "{:}" +
      canvasRatio +
      "{:}" +
      (document.getElementById("plateglass") && !document.getElementById("plateglass").checked ? "0" : "1") +
      "{:}" +
      (document.getElementById("plateblur") ? document.getElementById("plateblur").value : "7") +
      "{:}" +
      (document.getElementById("platebrightness") ? document.getElementById("platebrightness").value : "100") +
      "{:}" +
      (document.getElementById("plateglassstrength") ? document.getElementById("plateglassstrength").value : "100") +
      "{:}" +
      projectImagePart(templateState.levellist.cover) +
      "{:}" +
      COLOR_KEYS.map(function (k) { return templateState.levellist.colors[k] || "#000000"; }).join(",") +
      "{:}" +
      projectImagePart(templateState.alternate.cover) +
      "{:}" +
      projectImagePart(templateState.alternate.bg) +
      "{:}" +
      projectImagePart(templateState.alternate.frame) +
      "{:}" +
      COLOR_KEYS.map(function (k) { return templateState.alternate.colors[k] || "#000000"; }).join(",") +
      "{:}" +
      (document.getElementById("altnew").checked ? "1" : "0") +
      "{:}" +
      (document.getElementById("altcolevel").checked ? "1" : "0") +
      "{:}" +
      (document.getElementById("altlevel").checked ? "1" : "0") +
      "{:}" +
      document.getElementById("listlevelnow").value +
      "{:}" +
      document.getElementById("listleveltotal").value +
      "{:}" +
      document.getElementById("levelno").value +
      "{:}" +
      document.getElementById("cardgemsmax").value +
      "{:}" +
      document.getElementById("percentv").value;
    g("thumbnailProject-" + e + ".rsthumbnail", encodeBase64Utf8(A));
  }
  function g(e, A) {
    Downloader.text(e, A);  
  }
  function n() {
    const e = document.getElementById("uploadpreset").files[0];
    if (e) {
      const A = new FileReader();
      A.readAsDataURL(e),
        A.addEventListener("load", function () {
          if (0 < document.getElementById("uploadpreset").files.length) {
            function e(e, A, t = !1) {
              var l;
              (l = !("true" != A)), t ? t && (e.checked = !l) : (e.checked = l);
            }
            (H = this.result),
              (z = decodeProjectText(this.result).split("{:}")),
              (L = z),
              (templateState.classic.cover = L[0] ? projectImageSrc(L[0]) : ""),
              (templateState.classic.bg = L[1] ? projectImageSrc(L[1]) : ""),
              (document.getElementById("levelname").value = L[2] || ""),
              console.log("true" == L[3]),
              e(document.getElementById("opt_crown_yes"), L[3]),
              e(document.getElementById("opt_crown_no"), L[3], !0),
              (document.getElementById("gems").value = L[4]),
              (document.getElementById("levelnamecolor").value = L[5]),
              (document.getElementById("levelgemscolor").value = L[6]),
              (document.getElementById("levelpercentcolor").value = L[7]),
              (document.getElementById("levelpercentshadowcolor").value = L[8]),
              (document.getElementById("lpscalpha").value = L[9]),
              (document.getElementById("topdarkness").value = L[10]),
              (document.getElementById("botdarkness").value = L[11]),
              (document.getElementById("bgdarkness").value = L[12]),
              e(document.getElementById("newlabel"), L[13]),
              e(document.getElementById("flipcanvas"), L[14]),
              (document.getElementById("levelnamesize").value = L[15]),
              (document.getElementById("padHoriz").value = L[16]);
            var savedTemplate =
              L[20] === "card" || L[20] === "poster" || L[20] === "plate" || L[20] === "levellist" || L[20] === "alternate"
                ? L[20]
                : "classic";
            if (L.length > 20) {
              document.getElementById("cardauthor").value = L[21] || "";
              document.getElementById("cardcrown").checked = "true" == L[22];
              document
                .getElementById("cardcrownToggle")
                .classList.toggle("active", "true" == L[22]);
              if ("" !== L[23] && undefined !== L[23])
                document.getElementById("cardcrowncount").value = L[23];
              if ("" !== L[24] && undefined !== L[24])
                document.getElementById("cardgems").value = L[24];
              if ("" !== L[25] && undefined !== L[25])
                document.getElementById("cardstars").value = L[25];
              if ("" !== L[26] && undefined !== L[26])
                document.getElementById("cardbrightness").value = L[26];
              if ("" !== L[27] && undefined !== L[27])
                document.getElementById("cardblur").value = L[27];
              templateState.classic.cover = L[28] ? projectImageSrc(L[28]) : "";
              templateState.classic.bg = L[29] ? projectImageSrc(L[29]) : "";
              templateState.card.cover = L[30] ? projectImageSrc(L[30]) : "";
              templateState.card.bg = L[31] ? projectImageSrc(L[31]) : "";
              if (L[32]) document.getElementById("cardbgcolor").value = L[32];
              if (L[33]) document.getElementById("cardgemscolor").value = L[33];
              if (L[34]) document.getElementById("cardstarscolor").value = L[34];
              var sizeMap = [
                [35, "cardtitlesize"],
                [36, "cardauthorsize"],
                [37, "cardlabelsize"],
                [38, "cardvaluesize"],
              ];
              for (var mi = 0; mi < sizeMap.length; mi++) {
                if ("" !== L[sizeMap[mi][0]] && undefined !== L[sizeMap[mi][0]])
                  document.getElementById(sizeMap[mi][1]).value = L[sizeMap[mi][0]];
              }
              if (L[39]) document.getElementById("cardtitlecolor").value = L[39];
              if (L[40]) document.getElementById("cardauthorcolor").value = L[40];
              if (L[41]) document.getElementById("cardlabelcolor").value = L[41];
              if (L[42]) document.getElementById("cardvaluecolor").value = L[42];
              if (L[43]) document.getElementById("carddividercolor").value = L[43];
              if ("" !== L[44] && undefined !== L[44])
                document.getElementById("cardwidth").value = L[44];
              if ("" !== L[45] && undefined !== L[45])
                document.getElementById("cardheight").value = L[45];
              cardBadge = L[46] === "new" || L[46] === "love" ? L[46] : "";
              if ("" !== L[47] && undefined !== L[47])
                templateState.classic.radius = clamp(Number(L[47]) || 0, 0, 80);
              if ("" !== L[48] && undefined !== L[48])
                templateState.card.radius = clamp(Number(L[48]) || 0, 0, 80);
              if ("" !== L[49] && undefined !== L[49])
                templateState.poster.radius = clamp(Number(L[49]) || 0, 0, 80);
              templateState.poster.cover = L[50] ? projectImageSrc(L[50]) : "";
              templateState.poster.bg = L[51] ? projectImageSrc(L[51]) : "";
              if (L[52]) {
                document.getElementById("posteraccent").value = L[52];
                templateState.poster.accent = String(L[52]);
              }
              if (L[53]) {
                try {
                  var jd = JSON.parse(decodeBase64Utf8(L[53]));
                  if (jd) {
                    templateState.plate.joint.on = !!jd.on;
                    templateState.plate.joint.count = clamp(Number(jd.count) || 3, 1, 5);
                    for (var jn = 0; jn < 5; jn++) {
                      templateState.plate.joint.items[jn].name = (jd.names && jd.names[jn]) || "";
                    }
                  }
                } catch (jerr) {}
              }
              for (var ja = 0; ja < 5; ja++) {
                loadJointAvatar(ja, L[54 + ja] ? projectImageSrc(L[54 + ja]) : "", false);
              }
              if (L[59]) {
                var pcol = String(L[59]).split(",");
                var pkeys = ["title", "author", "value", "gems", "star"];
                for (var pk = 0; pk < pkeys.length; pk++) {
                  if (/^#[0-9a-f]{6}$/i.test(pcol[pk] || "")) templateState.plate.colors[pkeys[pk]] = pcol[pk];
                }
              }
              document.getElementById("platejoint").checked = templateState.plate.joint.on;
              document
                .getElementById("platejointToggle")
                .classList.toggle("active", templateState.plate.joint.on);
              document.getElementById("platejointcount").value = templateState.plate.joint.count;
              var legacyColors = [
                document.getElementById("cardtitlecolor").value,
                document.getElementById("cardauthorcolor").value,
                document.getElementById("cardvaluecolor").value,
                document.getElementById("cardgemscolor").value,
                document.getElementById("cardstarscolor").value,
              ];
              templateState.card.colors = makeColors(legacyColors);
              templateState.poster.colors = makeColors(legacyColors);
              var ckeys = ["title", "author", "value", "gems", "star"];
              if (L[62]) templateState.plate.cover = projectImageSrc(L[62]);
              if (L[63]) templateState.plate.bg = projectImageSrc(L[63]);
              if (L[64] && /^#[0-9a-f]{6}$/i.test(String(L[64]))) {
                templateState.plate.accent = String(L[64]);
                document.getElementById("plateaccent").value = String(L[64]);
              }
              if (L[60]) {
                var c60 = String(L[60]).split(",");
                for (var ck = 0; ck < ckeys.length; ck++) {
                  if (/^#[0-9a-f]{6}$/i.test(c60[ck] || "")) templateState.card.colors[ckeys[ck]] = c60[ck];
                }
              }
              if (L[61]) {
                var c61 = String(L[61]).split(",");
                for (var cl = 0; cl < ckeys.length; cl++) {
                  if (/^#[0-9a-f]{6}$/i.test(c61[cl] || "")) templateState.poster.colors[ckeys[cl]] = c61[cl];
                }
              }
            }
            canvasRatio = L[65] === "43" ? "43" : "169";
            if (document.getElementById("plateglass")) {
              document.getElementById("plateglass").checked = L[66] !== "0";
            }
            if (document.getElementById("plateblur") && "" !== L[67] && undefined !== L[67])
              document.getElementById("plateblur").value = L[67];
            if (document.getElementById("platebrightness") && "" !== L[68] && undefined !== L[68])
              document.getElementById("platebrightness").value = L[68];
            if (document.getElementById("plateglassstrength") && "" !== L[69] && undefined !== L[69])
              document.getElementById("plateglassstrength").value = L[69];
            if (undefined !== L[70]) templateState.levellist.cover = L[70] ? projectImageSrc(L[70]) : "";
            if (L[71]) {
              var lc = String(L[71]).split(",");
              for (var li = 0; li < COLOR_KEYS.length; li++) {
                if (/^#[0-9a-f]{6}$/i.test(lc[li] || "")) templateState.levellist.colors[COLOR_KEYS[li]] = lc[li];
              }
            }
            if (undefined !== L[72]) templateState.alternate.cover = L[72] ? projectImageSrc(L[72]) : "";
            if (undefined !== L[73]) templateState.alternate.bg = L[73] ? projectImageSrc(L[73]) : "";
            if (undefined !== L[74]) templateState.alternate.frame = L[74] ? projectImageSrc(L[74]) : "";
            if (L[75]) {
              var ac = String(L[75]).split(",");
              for (var ai = 0; ai < COLOR_KEYS.length; ai++) {
                if (/^#[0-9a-f]{6}$/i.test(ac[ai] || "")) templateState.alternate.colors[COLOR_KEYS[ai]] = ac[ai];
              }
            }
            if (undefined !== L[76]) {
              document.getElementById("altnew").checked = L[76] !== "0";
              document.getElementById("altnewToggle").classList.toggle("active", L[76] !== "0");
            }
            if (undefined !== L[77]) {
              document.getElementById("altcolevel").checked = L[77] !== "0";
              document.getElementById("altcolevelToggle").classList.toggle("active", L[77] !== "0");
            }
            if (undefined !== L[78]) {
              document.getElementById("altlevel").checked = L[78] !== "0";
              document.getElementById("altlevelToggle").classList.toggle("active", L[78] !== "0");
            }
            if (undefined !== L[79]) document.getElementById("listlevelnow").value = L[79];
            if (undefined !== L[80]) document.getElementById("listleveltotal").value = L[80];
            if (undefined !== L[81]) document.getElementById("levelno").value = L[81];
            if (undefined !== L[82] && "" !== L[82]) document.getElementById("cardgemsmax").value = L[82];
            if (undefined !== L[83] && "" !== L[83]) document.getElementById("percentv").value = L[83];
            applyRatioUI();
            applyTemplate(savedTemplate, { keepName: !0, skipFont: !0 });
            restoreFont(L[17], L[18], L[19]);
            applyBadgeUI();
            syncCardOutputs();
            syncPlateJoint();
            syncPlateOutputs();
          }
          w();
        });
    }
  }
  function f() {
    renderNow();  
    var e = b.toDataURL("image/png"),
      A = document.createElement("a"),
      t = "world1";
    if (template !== "classic") {
      t =
        (document.getElementById("levelname").value || "")
          .trim()
          .replace(/[\\/:*?"<>|]+/g, "_") || "level-card";
    } else {
      try {
        t = document
          .getElementById("cover")
          .files[0].name.substring(
            0,
            document.getElementById("cover").files[0].name.indexOf(".")
          );
      } catch {}
    }
    (A.download = "thumbnail-" + t + ".png"), (A.href = e), A.click();
  }
  function r() {
    return (
      [
        "iPad Simulator",
        "iPhone Simulator",
        "iPod Simulator",
        "iPad",
        "iPhone",
        "iPod",
      ].includes(navigator.platform) ||
      (navigator.userAgent.includes("Mac") && "ontouchend" in document)
    );
  }
  var s = !1;
  const b = document.getElementById("canvas"),
    G = b.getContext("2d"),
    O = document.getElementById("canvasAlt"),
    u = O.getContext("2d");
  var y = document.getElementById("form");
  y.addEventListener("input", function () {
    e();
  });
  y.addEventListener("change", function (ev) {
    var tid = ev && ev.target ? ev.target.id : "";
    for (var ci = 0; ci < COLOR_INPUTS.length; ci++) {
      if (COLOR_INPUTS[ci][0] === tid) {
        saveColorState(template);
        break;
      }
    }
    e();
  }),
    document
      .getElementById("canvas")
      .addEventListener("contextmenu", function (A) {
        A.preventDefault();
      });
  var p = new Image();
  p.src =
    "data:image/webp;base64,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";
  var W = new Image(b.width + 20, b.width + 20);
  W.src =
    "data:image/webp;base64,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";
  var E = new Image();
  E.src =
    "data:image/webp;base64,UklGRoADAABXRUJQVlA4WAoAAAAQAAAAPwAANwAAQUxQSBEDAAABoAVr2yFJev7S2J5Z27Zt27Zt27Zt27ZtszI6xlPRyPjjvcg/v/wreyP2NiImgP/S+tdJM9xxHND/t6QZTH6qAxcmzeC/vzznYn0u41jgHhkvBOaV8d1IV8t4NzBM1rQv8IpBF0XZWEbfD3jWpJuBERZtGGGct1wFjJXdDwIetfiZCtUmy5g2gHcL6FFgoDdoer3IB7KeAcyhwiOAmy36usBFsnZWgS+LvQL09RbdZlpH5kOBhRVxJuAik3Y1jPKm6Q74JcYnQK3bpPlyKhNl3gVYWVHnBY6zdfYPvS3zRAc043wPVFom/eEyV8m+EbCjIq8J7GvTmw5GN83JmwBPJ82oyT2A+yRpWicuzf/AsTttZt16NDBym80ibzcUmGXrzazbLQqjZP8JWFzRZwES2VcG1rRpEDA51l/AONnPJnun7TDgqljHARfZviXoEtNvwCyxhgITTd39Q4zxFg0HOuL8Aswm82rk72E6ETgvzkHAdaYbsb5u+QcYHWcAMNXylzPVWgaNAf6J8TUwn4x+BPaFLOcDx8fYFbjTsg1FzzFMBIZF8H3BtQxPUfyHPM0K/FLsE2AJ5U+uRBiY5l0NHFpsa+BRw6zEXDdvMjCwkK9DpTPvMOLel6N5gO+LvA0sr9wPiOw6cm4D9iiyLvB8Tqsei/E+1HLQz9vSKlTTnEWJv19IiwKf214C1lH4fNr5bugBYBvbqsCboR9oa70V6HTQ8JbuCtTTQDqwPSwa0HLAu5YngM0UXIt2XxR4FtjQsgTwUeBO2v9TprsCtTSv5aCPzzRdCQalkrQW8ErePcBOkuRHUcaNMq8Bq+UtAHyd2YlyPiwprUGlOzTdQX8v6XlKWpkoaWPgqdCNwH6SplbLwkySPgCWDs0B/CBpTsp7qOQb4DozE4HBko6lzB9I2wMPZC4FjpY+odSNTn0JLJyZCfhDnY1ysZR8P3DTpQQYKS1F2a/QPsDN0hnAabqc8if/AHNKI4Hp/9ALR6QjgFYHMIcf2hvY9zTgvkuAG3end27lYPRQqO5KL3WOYNW1BQBWUDggSAAAAPADAJ0BKkAAOAA+MRaJQyIhIRYEACADBLSAAC49gtRrgXQXWJfvQsgA/v5V0LX7pD//7h///t73//9v7iv//ky1v//yZUAAAA==";
  var D = new Image(),
    o = new Image();
  o.src =
    "data:image/webp;base64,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";
  var bgCardImg = new Image();
  var cardImages = {
    background: bgCardImg,
    crown: new Image(),
    diamond: new Image(),
    star: new Image(),
    newBadge: new Image(),
    loveBadge: new Image(),
  };
  cardImages.crown.src = cardAssets.crown || "";
  cardImages.diamond.src = cardAssets.diamond || "";
  cardImages.star.src = cardAssets.star || "";
  cardImages.newBadge.src = cardAssets.newBadge || "";
  cardImages.loveBadge.src = cardAssets.loveBadge || "";
  var badgeNewIcon = document.getElementById("cardbadgeNewIcon");
  if (badgeNewIcon && cardAssets.newBadge) badgeNewIcon.src = cardAssets.newBadge;
  var badgeLoveIcon = document.getElementById("cardbadgeLoveIcon");
  if (badgeLoveIcon && cardAssets.loveBadge) badgeLoveIcon.src = cardAssets.loveBadge;
  var DEFAULT_COVER = {
    classic: p.src,
    card: cardAssets.cover || p.src,
    poster: cardAssets.cover || p.src,
    plate: cardAssets.cover || p.src,
    levellist: rsgdAssets.world1 || cardAssets.cover || p.src,
    alternate: rsgdAssets.world1 || cardAssets.cover || p.src,
  };
  var DEFAULT_BG = {
    classic: W.src,
    card: cardAssets.background || "",
    poster: cardAssets.background || "",
    plate: cardAssets.cover || "",
    levellist: "",
    alternate: rsgdAssets.massif || "",
  };
  var c = new Image();
  c.src =
    "data:image/webp;base64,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";
   
  [p, W, E, o, c].forEach(function (img) {
    img.addEventListener("load", e);
    img.addEventListener("error", e);
  });
  Object.keys(cardImages).forEach(function (key) {
    var img = cardImages[key];
    if (img && img.addEventListener) {
      img.addEventListener("load", e);
      img.addEventListener("error", e);
    }
  });
  var m = !1,
    M = !0,
    h = !1,
    L,
    z,
    H;
  document
    .getElementById("buttonDownload")
    .addEventListener("click", function () {
      f();
    }),
    document
      .getElementById("buttonProj")
      .addEventListener("click", function () {
        a();
      }),
    document.getElementById("cover").addEventListener("change", function () {
      A();
    }),
    document
      .getElementById("background")
      .addEventListener("change", function () {
        l();
      }),
    document
      .getElementById("gameplay")
      .addEventListener("change", function () {
        var file = document.getElementById("gameplay").files[0];
        if (!file) return;
        var fr = new FileReader();
        fr.readAsDataURL(file);
        fr.addEventListener("load", function () {
          templateState.alternate.frame = fr.result;
          frameImg.src = fr.result;
          e();
        });
      }),
    document
      .getElementById("uploadpreset")
      .addEventListener("change", function () {
        n();
      }),
    window.RSFonts &&
      (fontPicker = window.RSFonts.attach({
        select: document.getElementById("fontFamily"),
        upload: document.getElementById("fontUpload"),
        status: document.getElementById("fontStatus"),
        defaultKey: fontKey,
        onChange: function (def) {
          fontKey = def.key;
          rememberFont();
          e();
        },
      })),
     
     
    [p, W, E, o, c, bgCardImg, frameImg, cardImages.background, cardImages.crown, cardImages.diamond, cardImages.star, cardImages.newBadge, cardImages.loveBadge]
      .concat(Object.keys(rsgdImages).map(function (k) { return rsgdImages[k]; }))
      .forEach(function (im) {
      var prev = im.onload;
      im.onload = function (ev) {
        if (typeof prev === "function") prev(ev);
        e();
      };
       
       
      if (im.complete && (im.naturalWidth || im.width)) e();
    });
  var tplRadios = document.getElementsByName("template");
  for (var ri = 0; ri < tplRadios.length; ri++) {
    tplRadios[ri].addEventListener("change", function () {
      if (this.checked) applyTemplate(this.value);
    });
  }
  var ratioBtns = document.querySelectorAll(".ratio-btn");
  for (var rb = 0; rb < ratioBtns.length; rb++) {
    ratioBtns[rb].addEventListener("click", function () {
      setCanvasRatio(this.getAttribute("data-ratio"));
    });
  }
  applyRatioUI();
  buildPlateJointRows();
  for (var ji = 0; ji < 5; ji++) {
    (function (idx) {
      var nameEl = document.getElementById("jointName" + idx);
      if (nameEl) {
        nameEl.addEventListener("input", function () {
          templateState.plate.joint.items[idx].name = nameEl.value;
          e();
        });
      }
      var fileEl = document.getElementById("jointAvatar" + idx);
      if (fileEl) {
        fileEl.addEventListener("change", function () {
          var file = fileEl.files[0];
          if (!file) return;
          var fr = new FileReader();
          fr.readAsDataURL(file);
          fr.addEventListener("load", function () {
            loadJointAvatar(idx, fr.result, true);
          });
        });
      }
    })(ji);
  }
  window.__syncCardOutputs = syncCardOutputs;
  window.__setCardBadge = setCardBadge;
  window.__syncCoverOutputs = syncCoverOutputs;
  window.__syncPlateJoint = syncPlateJoint;
  window.__syncPlateGlass = syncPlateGlass;
  window.__syncPlateOutputs = syncPlateOutputs;
  applyBadgeUI();
  applyTemplate(
    /(?:^|[#&])alternate(?:$|[&])/i.test(location.hash)
      ? "alternate"
      : /(?:^|[#&])levellist(?:$|[&])/i.test(location.hash)
      ? "levellist"
      : /(?:^|[#&])plate(?:$|[&])/i.test(location.hash)
      ? "plate"
      : /(?:^|[#&])poster(?:$|[&])/i.test(location.hash)
      ? "poster"
      : /(?:^|[#&])card(?:$|[&])/i.test(location.hash)
      ? "card"
      : "classic"
  );
}
main();
