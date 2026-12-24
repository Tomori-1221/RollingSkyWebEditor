/*
 * 全站雪花特效 —— Rolling Sky Toolbox
 * 固定覆盖层 Canvas，不拦截任何鼠标 / 触摸事件；所有引入了本脚本的页面自动生效。
 * 雪片为六角分叉的 ❄ 造型（预渲染成精灵，旋转 + 摆动 + 下落）。
 * 尊重 prefers-reduced-motion（系统要求减少动态效果时不播放）。
 * 深色主题用白色雪片；浅色主题用冷灰蓝，避免白底上看不见。
 */
(function () {
  "use strict";

  var CANVAS_ID = "rs-snow-canvas";
  var TAU = Math.PI * 2;
  var SPRITE = 96; // 精灵基准分辨率（生成后按实际大小缩放，高分屏也清晰）

  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  function start() {
    if (!document.body || document.getElementById(CANVAS_ID)) return;

    var canvas = document.createElement("canvas");
    canvas.id = CANVAS_ID;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90000;";
    document.body.appendChild(canvas);

    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var W = 0;
    var H = 0;
    var flakes = [];
    var sprites = [];
    var rgb = "255,255,255";
    var last = 0;

    function isLight() {
      return document.documentElement.getAttribute("data-theme") === "light";
    }

    function rand(min, max) {
      return min + Math.random() * (max - min);
    }

    // 画一片六角雪花：6 根主轴 + 每根轴上两组 V 形分叉，接近 ❄️ 的形状
    function paintSnowflake(c, size, color) {
      var cx = size / 2;
      var cy = size / 2;
      var R = size * 0.44;

      c.clearRect(0, 0, size, size);
      c.save();
      c.translate(cx, cy);
      c.lineCap = "round";
      c.strokeStyle = color;
      c.shadowColor = color;
      c.shadowBlur = size * 0.075; // 轻微柔光，让雪片在深色底上有质感

      // 先描一层略粗的柔光底，再描清晰主线
      for (var pass = 0; pass < 2; pass++) {
        c.globalAlpha = pass === 0 ? 0.35 : 1;
        c.lineWidth = pass === 0 ? R * 0.16 : R * 0.075;

        for (var i = 0; i < 6; i++) {
          var a = (i * Math.PI) / 3 - Math.PI / 2;
          var ux = Math.cos(a);
          var uy = Math.sin(a);

          // 主轴
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(ux * R, uy * R);
          c.stroke();

          // 两组 V 形分叉
          var spots = [0.5, 0.78];
          for (var k = 0; k < spots.length; k++) {
            var d = R * spots[k];
            var bl = R * (k === 0 ? 0.34 : 0.24);
            var bx = ux * d;
            var by = uy * d;
            for (var s = -1; s <= 1; s += 2) {
              var ba = a + s * (Math.PI / 3); // 与主轴成 60°
              c.beginPath();
              c.moveTo(bx, by);
              c.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl);
              c.stroke();
            }
          }
        }

        // 中心小圆点
        c.beginPath();
        c.arc(0, 0, R * (pass === 0 ? 0.14 : 0.085), 0, TAU);
        c.fillStyle = color;
        c.fill();
      }
      c.restore();
    }

    function buildSprites() {
      var next = [];
      for (var i = 0; i < 3; i++) {
        var sc = document.createElement("canvas");
        sc.width = SPRITE;
        sc.height = SPRITE;
        var c = sc.getContext("2d");
        paintSnowflake(c, SPRITE, "rgb(" + rgb + ")");
        next.push(sc);
      }
      sprites = next;
    }

    function syncColor() {
      // 浅色底：偏冷的灰蓝；深色底：纯白
      rgb = isLight() ? "84,122,172" : "255,255,255";
      buildSprites();
    }

    function makeFlake(initial) {
      var tier = Math.random(); // 大小分层：小 / 中 / 大
      var d;
      if (tier < 0.55) d = rand(6, 12);
      else if (tier < 0.88) d = rand(12, 20);
      else d = rand(20, 32);

      return {
        x: rand(-30, W + 30),
        y: initial ? rand(-H, H) : rand(-H * 0.25, -20),
        d: d, // 绘制直径（CSS px）
        speed: rand(20, 52) * (d > 27 ? 0.8 : 1),
        alpha: d > 27 ? rand(0.45, 0.72) : rand(0.42, 0.85),
        phase: rand(0, TAU),
        swayAmp: rand(10, 34),
        swayFreq: rand(0.35, 0.9),
        rot: rand(0, TAU),
        spin: rand(-0.45, 0.45),
        variant: Math.floor(rand(0, 3))
      };
    }

    function rebuild(keepPositions) {
      var old = flakes;
      var w = window.innerWidth;
      var h = window.innerHeight;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);

      W = w;
      H = h;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var target = Math.round(Math.min(110, Math.max(22, (w * h) / 26000)));
      var next = [];
      for (var i = 0; i < target; i++) {
        if (keepPositions && old[i]) next.push(old[i]);
        else next.push(makeFlake(true));
      }
      flakes = next;
    }

    function frame(now) {
      if (!last) last = now;
      // 切回标签页时避免时间跳变造成雪片瞬移
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      var t = now / 1000;
      var wind = Math.sin(t * 0.35) * 16;

      ctx.clearRect(0, 0, W, H);

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.speed * dt;
        f.rot += f.spin * dt;

        var drift = Math.sin(t * f.swayFreq + f.phase) * f.swayAmp * 0.6;
        var drawX = f.x + drift + wind;
        if (drawX < -40) {
          f.x += W + 80;
          drawX += W + 80;
        } else if (drawX > W + 40) {
          f.x -= W + 80;
          drawX -= W + 80;
        }

        if (f.y > H + 24) {
          f.y = -24;
          f.x = rand(-30, W + 30);
        }

        var sp = sprites[f.variant];
        if (!sp) continue;

        ctx.save();
        ctx.translate(drawX, f.y);
        ctx.rotate(f.rot);
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sp, -f.d / 2, -f.d / 2, f.d, f.d);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    }

    syncColor();
    rebuild(false);
    last = 0;
    requestAnimationFrame(frame);

    // 主题切换时用新颜色重建雪花精灵
    if (window.MutationObserver) {
      new MutationObserver(syncColor).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"]
      });
    }

    // 窗口尺寸变化：保留已有雪片，只补足数量 / 重设画布像素尺寸
    var resizeTimer = 0;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        rebuild(true);
      }, 120);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
