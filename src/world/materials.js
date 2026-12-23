import * as THREE from 'three';

let rngState = 12345;
const rnd = () => ((rngState = (rngState * 1664525 + 1013904223) >>> 0) / 4294967296);

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function heightToNormal(hc, strength = 2) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h); const ctx = out.getContext('2d');
  const img = ctx.createImageData(w, h); const d = img.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1); const i = (y * w + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

function speckle(ctx, w, h, n, colors, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[(rnd() * colors.length) | 0];
    ctx.globalAlpha = 0.05 + rnd() * 0.25;
    const r = rmin + rnd() * (rmax - rmin);
    ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function tex(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function concreteCanvases(base = '#85827c', stains = true) {
  const S = 512, c = canvas(S), ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  speckle(ctx, S, S, 2600, ['#7f7d78', '#b3b0aa', '#8c8a84', '#a5a39d'], 0.6, 3);
  if (stains) speckle(ctx, S, S, 40, ['#6d6a63', '#857f72'], 20, 70);
  const hc = canvas(S), hx = hc.getContext('2d');
  hx.fillStyle = '#808080'; hx.fillRect(0, 0, S, S);
  speckle(hx, S, S, 3000, ['#5a5a5a', '#a8a8a8'], 0.5, 2.2);
  return { c, hc };
}

const cache = {};
export function concrete(repeat = 6) {
  const k = 'concrete' + repeat;
  if (cache[k]) return cache[k];
  const { c, hc } = concreteCanvases();
  return (cache[k] = new THREE.MeshStandardMaterial({ map: tex(c, repeat), normalMap: tex(heightToNormal(hc, 3), repeat, false), roughness: 0.92, metalness: 0 }));
}

export function cobblestone(repeat = 10) {
  const k = 'cobble' + repeat;
  if (cache[k]) return cache[k];
  const S = 512, c = canvas(S), ctx = c.getContext('2d'), hc = canvas(S), hx = hc.getContext('2d');
  ctx.fillStyle = '#5c5952'; ctx.fillRect(0, 0, S, S);
  hx.fillStyle = '#202020'; hx.fillRect(0, 0, S, S);
  const rows = 8, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -rh * 0.6 : 0;
    while (x < S) {
      const w = rh * (1.2 + rnd() * 0.6), g = 5;
      const tone = 105 + rnd() * 50;
      ctx.fillStyle = `rgb(${tone + 8},${tone + 4},${tone - 4})`;
      const rr = 7;
      const path = () => { ctx.beginPath(); ctx.roundRect(x + g, r * rh + g, w - 2 * g, rh - 2 * g, rr); };
      path(); ctx.fill();
      hx.fillStyle = `rgb(${170 + rnd() * 60 | 0},0,0)`; hx.beginPath(); hx.roundRect(x + g, r * rh + g, w - 2 * g, rh - 2 * g, rr); hx.fill();
      ctx.save(); path(); ctx.clip(); speckle(ctx, S, S, 30, ['#4f4c46', '#8a867c', '#6b675f'], 2, 9); ctx.restore();
      if (x + w > S) {
        ctx.fillStyle = `rgb(${tone + 8},${tone + 4},${tone - 4})`;
        ctx.beginPath(); ctx.roundRect(x + g - S, r * rh + g, w - 2 * g, rh - 2 * g, rr); ctx.fill();
        hx.beginPath(); hx.roundRect(x + g - S, r * rh + g, w - 2 * g, rh - 2 * g, rr); hx.fill();
      }
      x += w;
    }
  }
  return (cache[k] = new THREE.MeshStandardMaterial({ map: tex(c, repeat), normalMap: tex(heightToNormal(hc, 5), repeat, false), roughness: 0.95 }));
}

export function stripes(colorA = '#f2c200', colorB = '#151515', repeat = 1, w = 256, h = 64) {
  const k = `stripes${colorA}${colorB}${repeat}${w}${h}`;
  if (cache[k]) return cache[k];
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = colorA; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = colorB;
  for (let x = -h; x < w + h; x += h) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + h / 2, h); ctx.lineTo(x + h, 0); ctx.lineTo(x + h / 2, 0); ctx.fill(); }
  const t = tex(c, 1); t.repeat.set(repeat, 1);
  return (cache[k] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
}

const paintCache = new Map();
export function paint(color, rough = 0.55, metal = 0.25, extra = null) {
  const key = `${new THREE.Color(color).getHexString()}|${rough}|${metal}|${extra ? JSON.stringify(extra) : ''}`;
  let m = paintCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }); paintCache.set(key, m); }
  return m;
}

export const MAT = {};
export function initMaterials() {
  Object.assign(MAT, {
    concrete: concrete(12),
    concreteWall: concrete(2),
    cobble: cobblestone(180),
    acidOrange: paint('#e8701c', 0.45, 0.2),
    steelGrey: paint('#8d959c', 0.45, 0.6),
    darkSteel: paint('#3a4148', 0.6, 0.5),
    galvanized: paint('#a7adb1', 0.35, 0.85),
    inox: new THREE.MeshStandardMaterial({ color: '#d7dde2', roughness: 0.18, metalness: 1 }),
    safetyYellow: paint('#f2c200', 0.5, 0.1),
    safetyGreen: paint('#1f8f4a', 0.5, 0.15),
    fireRed: paint('#c41e24', 0.45, 0.2),
    white: paint('#e9ecee', 0.5, 0.05),
    tankWhite: paint('#e4e7e9', 0.38, 0.35),
    frp: new THREE.MeshStandardMaterial({ color: '#cfc79f', roughness: 0.4, metalness: 0, transparent: false }),
    rubber: paint('#1c1d1f', 0.85, 0),
    blackPlastic: paint('#26292c', 0.55, 0),
    hoseRubber: paint('#2a2b2e', 0.7, 0),
    roofOrange: new THREE.MeshStandardMaterial({ color: '#aab2b7', roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ color: '#9fc3d6', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 }),
    hazard: stripes('#f2c200', '#151515', 6),
    channel: paint('#d7b000', 0.7, 0.05),
    grate: paint('#4d5258', 0.5, 0.7),
    chainZebra: stripes('#f2c200', '#151515', 10, 256, 32),
    cone: paint('#ff5a14', 0.6, 0),
    wood: paint('#8a6a45', 0.8, 0),
    sampleGreen: new THREE.MeshStandardMaterial({ color: '#4fd860', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 }),
    acidLiquid: new THREE.MeshStandardMaterial({ color: '#b7a36a', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.8 }),
  });
  MAT.roofOrange.userData.detalhe = 'chapa';
  return MAT;
}

export function signTexture(lines, { w = 1024, h = 512, bg = '#f2f4f5', border = '#111', pad = 40, stripe = null, round = false } = {}) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  if (stripe) { ctx.fillStyle = stripe; ctx.fillRect(0, 0, w, h * 0.18); }
  if (border && round) { ctx.strokeStyle = border; ctx.lineWidth = w * 0.11; ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.425, 0, Math.PI * 2); ctx.stroke(); }
  else if (border) { ctx.strokeStyle = border; ctx.lineWidth = 14; ctx.strokeRect(7, 7, w - 14, h - 14); }
  let y = pad + (stripe ? h * 0.18 : 0);
  const total = lines.reduce((a, l) => a + l.size * 1.2, 0);
  y = (stripe ? h * 0.18 : 0) + ((h - (stripe ? h * 0.18 : 0)) - total) / 2;
  for (const l of lines) {
    ctx.fillStyle = l.color || '#111';
    ctx.font = `${l.weight || 800} ${l.size}px ${l.font || 'Anton, RobotoV, Arial Narrow, sans-serif'}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(l.text, w / 2, y + l.size * 0.6, w - pad * 2);
    y += l.size * 1.2;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
}

export function placardTexture(risco, onu) {
  const c = canvas(400, 280), ctx = c.getContext('2d');
  ctx.fillStyle = '#ee8a00'; ctx.fillRect(0, 0, 400, 280);
  ctx.strokeStyle = '#000'; ctx.lineWidth = 16; ctx.strokeRect(8, 8, 384, 264);
  ctx.beginPath(); ctx.moveTo(8, 140); ctx.lineTo(392, 140); ctx.stroke();
  ctx.fillStyle = '#000'; ctx.font = '800 108px RobotoV, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(risco, 200, 78); ctx.fillText(onu, 200, 210);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function nfpaTexture(saude, fogo, reatividade, especial) {
  const c = canvas(256, 256), ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 256, 256);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = '#111'; ctx.lineWidth = 4;
  for (const [x, y, cor, texto] of [[64, 128, '#1f5fbf', saude], [128, 64, '#d7262f', fogo], [192, 128, '#f2c200', reatividade], [128, 192, '#fff', especial]]) {
    ctx.beginPath(); ctx.moveTo(x, y - 62); ctx.lineTo(x + 62, y); ctx.lineTo(x, y + 62); ctx.lineTo(x - 62, y); ctx.closePath();
    ctx.fillStyle = cor; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.font = `800 ${String(texto).length > 1 ? 44 : 64}px RobotoV, Arial`; ctx.fillText(String(texto), x, y + 3);
  }
  return tex(c, 1);
}

export function diamondTexture(kind) {
  const S = 256, c = canvas(S), ctx = c.getContext('2d');
  const colors = { corrosive: ['#fff', '#000'], flammable: ['#d7262f', '#d7262f'], gas: ['#d7262f', '#d7262f'], toxic: ['#fff', '#fff'] };
  const [top, bottom] = colors[kind] || colors.corrosive;
  ctx.save(); ctx.translate(S / 2, S / 2); ctx.rotate(Math.PI / 4);
  const q = S * 0.33;
  ctx.fillStyle = top; ctx.fillRect(-q, -q, q * 2, q * 2);
  if (kind === 'corrosive') { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.moveTo(-q, q); ctx.lineTo(q, -q); ctx.lineTo(q, q); ctx.fill(); }
  ctx.strokeStyle = '#000'; ctx.lineWidth = 6; ctx.strokeRect(-q + 8, -q + 8, q * 2 - 16, q * 2 - 16);
  ctx.restore();
  ctx.fillStyle = kind === 'corrosive' || kind === 'toxic' ? '#000' : '#fff';
  ctx.font = '800 40px RobotoV, Arial'; ctx.textAlign = 'center';
  ctx.fillText({ corrosive: '8', flammable: '3', gas: '2', toxic: '2' }[kind], S / 2, S * 0.86);
  if (kind === 'flammable' || kind === 'gas') {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(S / 2, S * 0.24);
    ctx.bezierCurveTo(S * 0.66, S * 0.36, S * 0.64, S * 0.56, S / 2, S * 0.6);
    ctx.bezierCurveTo(S * 0.36, S * 0.56, S * 0.36, S * 0.4, S * 0.46, S * 0.34);
    ctx.bezierCurveTo(S * 0.46, S * 0.42, S * 0.5, S * 0.44, S * 0.52, S * 0.4);
    ctx.bezierCurveTo(S * 0.54, S * 0.34, S * 0.5, S * 0.3, S / 2, S * 0.24); ctx.fill();
  }
  if (kind === 'toxic') {
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(S / 2, S * 0.4, S * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(S * 0.45, S * 0.46, S * 0.1, S * 0.09);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(S * 0.46, S * 0.39, S * 0.028, 0, 7); ctx.arc(S * 0.54, S * 0.39, S * 0.028, 0, 7); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
