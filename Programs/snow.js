






(function () {
  "use strict";

  var CANVAS_ID = "rs-snow-canvas";
  var TAU = Math.PI * 2;
  var SPRITE = 96;  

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
      c.shadowBlur = size * 0.075;  

       
      for (var pass = 0; pass < 2; pass++) {
        c.globalAlpha = pass === 0 ? 0.35 : 1;
        c.lineWidth = pass === 0 ? R * 0.16 : R * 0.075;

        for (var i = 0; i < 6; i++) {
          var a = (i * Math.PI) / 3 - Math.PI / 2;
          var ux = Math.cos(a);
          var uy = Math.sin(a);

           
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(ux * R, uy * R);
          c.stroke();

           
          var spots = [0.5, 0.78];
          for (var k = 0; k < spots.length; k++) {
            var d = R * spots[k];
            var bl = R * (k === 0 ? 0.34 : 0.24);
            var bx = ux * d;
            var by = uy * d;
            for (var s = -1; s <= 1; s += 2) {
              var ba = a + s * (Math.PI / 3);  
              c.beginPath();
              c.moveTo(bx, by);
              c.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl);
              c.stroke();
            }
          }
        }

         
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
       
      rgb = isLight() ? "84,122,172" : "255,255,255";
      buildSprites();
    }

    function makeFlake(initial) {
      var tier = Math.random();  
      var d;
      if (tier < 0.55) d = rand(6, 12);
      else if (tier < 0.88) d = rand(12, 20);
      else d = rand(20, 32);

      return {
        x: rand(-30, W + 30),
        y: initial ? rand(-H, H) : rand(-H * 0.25, -20),
        d: d,  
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

     
    if (window.MutationObserver) {
      new MutationObserver(syncColor).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"]
      });
    }

     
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
