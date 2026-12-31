function tuneSwatchText() {
  /* 半透明色块先与画布底色合成，再按合成后的亮度选文字色，避免浅色块上出现白字 */
  var canvas = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g);
  var cr = canvas ? Number(canvas[0]) : 255;
  var cg = canvas ? Number(canvas[1]) : 255;
  var cb = canvas ? Number(canvas[2]) : 255;
  document.querySelectorAll('tbody td[style*="background-color"]').forEach(function (td) {
    var parts = getComputedStyle(td).backgroundColor.match(/[\d.]+/g);
    if (!parts) return;
    var r = Number(parts[0]);
    var g = Number(parts[1]);
    var b = Number(parts[2]);
    var a = parts.length > 3 ? Number(parts[3]) : 1;
    var mixR = r * a + cr * (1 - a);
    var mixG = g * a + cg * (1 - a);
    var mixB = b * a + cb * (1 - a);
    /* 在深字与浅字之间取对比度更高者，保证色块上的色值文字始终可读 */
    var rel = function (r, g, b) {
      var f = [r, g, b].map(function (v) {
        v = v / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
    };
    var l = rel(mixR, mixG, mixB);
    var onDark = (l + 0.05) / 0.0577;        /* 深色文字 #14171c */
    var onLight = 1.05 / (l + 0.05);          /* 浅色文字 #f7f9fc */
    td.style.color = onDark >= onLight ? '#14171c' : '#f7f9fc';
  });
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', tuneSwatchText);
} else {
  tuneSwatchText();
}
/* 切换主题后画布底色变化，重新计算一次 */
if (window.MutationObserver) {
  new MutationObserver(tuneSwatchText).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });
}

var rgbCopy
window.onclick = e => {
    rgbCopy = e.target.style.backgroundColor;
	if (rgbCopy != '') {
		navigator.clipboard.writeText(rgbCopy).catch(function () {})
	}
}
