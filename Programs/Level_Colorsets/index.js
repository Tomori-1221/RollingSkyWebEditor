console.log('== Hey... Whats up? ==')

function tuneSwatchText() {
document.querySelectorAll('tbody td[style*="background-color"]').forEach((td) => {
  const rgb = getComputedStyle(td).backgroundColor.match(/\d+/g);
  if (!rgb) return;
  const [r, g, b] = rgb.map(Number);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  td.style.color = lum > 0.6 ? '#14171c' : '#f7f9fc';
});
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', tuneSwatchText);
} else {
  tuneSwatchText();
}

var rgbCopy
window.onclick = e => {
    rgbCopy = e.target.style.backgroundColor;
	if (rgbCopy != '') {
		console.log(rgbCopy);
		navigator.clipboard.writeText(rgbCopy)
	}
}