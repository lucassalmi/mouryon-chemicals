const M = 'M24,82 V40 A13,13 0 0 1 50,40 V58 M50,40 A13,13 0 0 1 76,40 V82';
const FEET = 'M15,85 H33 M67,85 H85';
const BAR = 'M44,61 H56';
const DROP = 'M50,67 C53,72 56,75 56,79 a6 6 0 0 1 -12,0 C44,75 47,72 50,67 Z';

export function wordmarkSvg(cls = 'wm', { chemicals = false } = {}) {
  return `<svg class="${cls}" viewBox="0 0 340 ${chemicals ? 110 : 86}" role="img" aria-label="Mouryon${chemicals ? ' Chemicals' : ''}">
  <g transform="translate(-10 -22)" fill="none" stroke="currentColor" stroke-linejoin="round">
    <path d="${M}" stroke-width="11"/><path d="${FEET}" stroke-width="6" stroke-linecap="round"/><path d="${BAR}" stroke-width="5" stroke-linecap="round"/>
    <path class="gota" d="${DROP}" fill="currentColor" stroke="none"/>
  </g>
  <text x="84" y="64" font-family="RobotoV, Arial, sans-serif" font-weight="600" font-size="82" fill="currentColor" textLength="250" lengthAdjust="spacingAndGlyphs">ouryon</text>
  ${chemicals ? '<text x="88" y="104" font-family="RobotoV, Arial, sans-serif" font-weight="500" font-size="22" fill="#7fb8f0" textLength="240" lengthAdjust="spacing" letter-spacing="9">CHEMICALS</text>' : ''}
</svg>`;
}

export function mountWordmarks(root = document) {
  root.querySelectorAll('[data-wordmark]').forEach(el => { el.innerHTML = wordmarkSvg('wm'); });
}

export function drawWordmark(x, px, baseY, capH, color = '#fff') {
  const s = capH / 58;
  x.save();
  x.translate(px - 12 * s, baseY - 85 * s);
  x.scale(s, s);
  x.strokeStyle = color; x.fillStyle = color; x.lineJoin = 'round'; x.lineCap = 'butt';
  x.lineWidth = 11; x.stroke(new Path2D(M));
  x.lineCap = 'round'; x.lineWidth = 6; x.stroke(new Path2D(FEET));
  x.lineWidth = 5; x.stroke(new Path2D(BAR));
  x.fill(new Path2D(DROP));
  x.restore();
  x.save();
  x.fillStyle = color; x.font = `600 ${capH / 0.711}px RobotoV, Arial, sans-serif`; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  const tx = px + 76 * s + capH * 0.07;
  x.fillText('ouryon', tx, baseY);
  const w = tx - px + x.measureText('ouryon').width;
  x.restore();
  return w;
}
