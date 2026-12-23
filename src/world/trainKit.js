import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOCO, WAGON, RODA, TRAIN_ATLAS } from './phosPlantLayout.js';

const PY = Math.PI / 2;
let material = null;
export function trainMaterial() {
  return (material ||= new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, roughness: 0.6, metalness: 0.15, name: 'trem-atlas' }));
}

function atlas() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const g = cv.getContext('2d');
  const em = (nome, fn) => { const r = TRAIN_ATLAS[nome]; g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.translate(r.x, r.y); fn(r.w, r.h); g.restore(); };
  const ret = (cor, x, y, w, h) => { g.fillStyle = cor; g.fillRect(x, y, w, h); };
  const texto = (t, x, y, px, cor = '#111', larg) => { g.fillStyle = cor; g.font = `800 ${px}px "Roboto Condensed", Roboto, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y, larg); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 512);
  em('zebra', (w, h) => { g.fillStyle = '#1a1a1a'; for (let x = -h; x < w; x += 56) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 28, h); g.lineTo(x + 28 + h, 0); g.lineTo(x + h, 0); g.fill(); } });
  em('veneziana', (w, h) => { ret('#9a9a9a', 0, 0, w, h); ret('#fff', 6, 6, w - 12, h - 12); for (let y = 14; y < h - 10; y += 13) { ret('#3a3a3a', 14, y, w - 28, 6); ret('#cfcfcf', 14, y + 6, w - 28, 2); } });
  em('porta', (w, h) => {
    ret('#777', 0, 0, w, h); ret('#f4f4f4', 5, 5, w - 10, h - 10);
    for (const y of [28, h - 56]) ret('#555', 6, y, 12, 28);
    ret('#333', w - 30, h / 2 - 16, 9, 34);
    for (let y = 30; y < 92; y += 11) ret('#666', 30, y, w - 60, 5);
  });
  em('vidro', (w, h) => { ret('#1a1d20', 0, 0, w, h); const v = g.createLinearGradient(0, 0, w, h); v.addColorStop(0, '#9fc3dd'); v.addColorStop(0.45, '#2e4a62'); v.addColorStop(1, '#16283a'); ret(v, 9, 9, w - 18, h - 18); });
  em('grade', (w, h) => { ret('#3a3a3a', 0, 0, w, h); for (let x = 0; x < w; x += 16) ret('#d8d8d8', x, 0, 5, h); for (let y = 0; y < h; y += 32) ret('#f0f0f0', 0, y, w, 6); });
  em('numero', (w, h) => { ret('#fff', 0, 0, w, h); texto('1103', w / 2, h / 2 + 4, 78); });
  em('onu', (w, h) => { ret('#111', 0, 0, w, h); ret('#f08c00', 8, 8, w - 16, h - 16); ret('#111', 8, h / 2 - 4, w - 16, 8); texto('80', w / 2, h * 0.29, 66); texto('1805', w / 2, h * 0.73, 66); });
  em('losango', (w, h) => {
    ret('#f2f2f2', 0, 0, w, h);
    const losango = () => { g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w - 6, h / 2); g.lineTo(w / 2, h - 6); g.lineTo(6, h / 2); g.closePath(); };
    g.save(); losango(); g.clip(); ret('#fff', 0, 0, w, h / 2); ret('#141414', 0, h / 2, w, h / 2); g.restore();
    losango(); g.strokeStyle = '#111'; g.lineWidth = 5; g.stroke();
    for (const x of [w * 0.38, w * 0.62]) { g.save(); g.translate(x, h * 0.24); g.rotate(x < w / 2 ? -0.7 : 0.7); ret('#111', -7, -22, 14, 34); g.restore(); ret('#111', x - 3, h * 0.33, 6, 9); }
    ret('#111', w * 0.27, h * 0.43, w * 0.46, 7);
    texto('8', w / 2, h * 0.74, 52, '#fff');
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function tingir(g, cor) {
  const pos = g.attributes.position, a = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = 0.72 + 0.28 * THREE.MathUtils.smoothstep(pos.getY(i), 0.2, 1.8);
    a.set([cor.r * k, cor.g * k, cor.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const BRANCO = new THREE.Color(1, 1, 1);
const meio = (() => { const r = TRAIN_ATLAS.branco; return [(r.x + r.w / 2) / 1024, 1 - (r.y + r.h / 2) / 512]; })();

function oficina() {
  const partes = [];
  const liso = (g, cor) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, meio[0], meio[1]); partes.push(tingir(g, cor)); };
  const chapa = (nome, w, h, [x, y, z], lado, cor = BRANCO) => {
    const g = new THREE.PlaneGeometry(w, h), r = TRAIN_ATLAS[nome], uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (r.x + 4 + uv.getX(i) * (r.w - 8)) / 1024, 1 - (r.y + 4 + (1 - uv.getY(i)) * (r.h - 8)) / 512);
    if (lado === '+y') g.rotateX(-PY); else g.rotateY({ '+z': 0, '-z': Math.PI, '+x': PY, '-x': -PY }[lado]);
    partes.push(tingir(g.translate(x, y, z), cor));
  };
  const caixa = (w, h, d, x, y, z, cor) => liso(new THREE.BoxGeometry(w, h, d).translate(x, y, z), cor);
  const cil = (r, comp, x, y, z, cor, eixo = 'y', seg = 8, aberto = false) => {
    const g = new THREE.CylinderGeometry(r, r, comp, seg, 1, aberto);
    if (eixo === 'x') g.rotateZ(PY); else if (eixo === 'z') g.rotateX(PY);
    liso(g.translate(x, y, z), cor);
  };
  const fechar = () => { const g = mergeGeometries(partes); partes.forEach(p => p.dispose()); return g; };
  return { liso, chapa, caixa, cil, fechar };
}

const cores = pal => Object.fromEntries(['yellow', 'dark', 'white', 'acid', 'steel'].map(k => [k, pal[k].color]));

function truque(o, c, x) {
  for (const dx of [-0.9, 0.9]) {
    o.cil(0.07, RODA.z * 2 + 0.3, x + dx, RODA.y, 0, c.dark, 'z', 6);
    for (const s of [-1, 1]) {
      o.cil(RODA.r, 0.14, x + dx, RODA.y, s * RODA.z, c.steel, 'z', 16);
      o.cil(0.15, 0.04, x + dx, RODA.y, s * (RODA.z + 0.085), c.dark, 'z', 8);
      o.caixa(0.24, 0.24, 0.12, x + dx, RODA.y, s * 1.03, c.dark);
    }
  }
  for (const s of [-1, 1]) {
    o.caixa(2.6, 0.16, 0.08, x, RODA.y + 0.14, s * 0.98, c.dark);
    o.caixa(0.6, 0.14, 0.08, x, RODA.y - 0.08, s * 0.98, c.dark);
    for (const dx of [-0.2, 0.2]) o.cil(0.08, 0.2, x + dx, RODA.y + 0.3, s * 0.98, c.dark, 'y', 8);
  }
  o.caixa(0.7, 0.2, 2.0, x, RODA.y + 0.38, 0, c.dark);
  o.caixa(0.5, 0.1, 0.5, x, 1.04, 0, c.dark);
}

function engate(o, c, x0, s, comp) {
  o.caixa(comp, 0.12, 0.14, x0 + s * comp / 2, 1.15, 0, c.dark);
  o.caixa(0.1, 0.22, 0.34, x0 + s * (comp - 0.05), 1.15, 0, c.dark);
}

let vagaoGeo = null;
export function wagonGeometry(pal) {
  if (vagaoGeo) return vagaoGeo;
  const o = oficina(), c = cores(pal), W = WAGON, y = W.axisY, r = W.tankR, { y0, y1 } = W.estrado, yE = (y0 + y1) / 2;
  o.caixa(W.frame, y1 - y0, 0.6, 0, yE, 0, c.dark);
  for (const s of [-1, 1]) {
    o.caixa(0.6, 0.08, 2.6, s * 4.7, y1 - 0.04, 0, c.dark);
    o.chapa('grade', 0.56, 2.5, [s * 4.7, y1 + 0.005, 0], '+y', c.steel);
    for (const z of [-1.25, 0, 1.25]) o.cil(0.025, 0.72, s * 4.97, y1 + 0.36, z, c.yellow);
    for (const h of [0.4, 0.72]) o.cil(0.025, 2.5, s * 4.97, y1 + h, 0, c.yellow, 'z', 6);
    o.caixa(0.1, 0.25, 2.6, s * 5.0, yE, 0, c.dark);
    engate(o, c, s * 5.0, s, 0.45);
  }
  for (const x of W.truques) {
    truque(o, c, x);
    o.caixa(0.5, 0.5, 1.7, x, y1 + 0.22, 0, c.dark);
  }
  const tampo = 0.33, casco = W.tankLen - 2 * tampo;
  o.cil(r, casco, 0, y, 0, c.white, 'x', 24, true);
  for (const s of [-1, 1]) o.liso(new THREE.SphereGeometry(r, 24, 4, 0, Math.PI * 2, 0, PY).scale(1, tampo / r, 1).rotateZ(-s * PY).translate(s * casco / 2, y, 0), c.white);
  o.cil(r + 0.008, 0.3, 0, y, 0, c.acid, 'x', 24, true);
  for (const x of [-casco / 2, -2.9, 2.9, casco / 2]) o.cil(r + 0.012, 0.05, x, y, 0, c.steel, 'x', 24, true);
  o.liso(new THREE.SphereGeometry(W.domo, 24, 6, 0, Math.PI * 2, 0, PY).translate(0, y + r, 0), c.white);
  o.cil(W.domo + 0.03, 0.06, 0, y + r, 0, c.steel, 'y', 24);
  for (const s of [-1, 1]) {
    o.caixa(4.1, 0.04, 0.5, s * 2.65, y + r + 0.04, 0, c.steel);
    o.chapa('grade', 4.1, 0.46, [s * 2.65, y + r + 0.065, 0], '+y', c.steel);
  }
  for (const z of [-1.42, 1.42]) {
    for (const dx of [-0.2, 0.2]) o.cil(0.022, 3.0 - y1, 1.2 + dx, (3.0 + y1) / 2, z, c.yellow);
    for (let h = y1 + 0.15; h < 3.0; h += 0.28) o.cil(0.016, 0.4, 1.2, h, z, c.yellow, 'x', 6);
  }
  o.cil(0.09, 0.42, 0, 1.2, 0.45, c.steel);
  o.cil(0.13, 0.09, 0, 1.0, 0.45, c.dark, 'y', 10);
  o.liso(new THREE.TorusGeometry(0.11, 0.018, 6, 12).translate(0, 1.15, 0.6), c.acid);
  o.cil(0.02, 0.16, 0, 1.15, 0.52, c.steel, 'z', 6);
  for (const [lado, s] of [['+z', 1], ['-z', -1]]) {
    o.chapa('onu', 0.8, 0.55, [-2.0 * s, y, s * (r + 0.015)], lado);
    o.chapa('losango', 0.62, 0.62, [2.4 * s, y, s * (r + 0.015)], lado);
  }
  return (vagaoGeo = o.fechar());
}

export function locoGeometry(pal) {
  const o = oficina(), c = cores(pal), L = LOCO, { y0, y1 } = L.estrado, yE = (y0 + y1) / 2;
  o.caixa(L.len, y1 - y0, L.w, -L.len / 2, yE, 0, c.dark);
  o.chapa('zebra', L.w, y1 - y0, [0.005, yE, 0], '+x', c.yellow);
  o.chapa('zebra', L.w, y1 - y0, [-L.len - 0.005, yE, 0], '-x', c.yellow);
  engate(o, c, 0, 1, L.engate); engate(o, c, -L.len, -1, L.engate);
  for (const x of L.truques) truque(o, c, x);

  const capo = (xa, xb, topo) => {
    const rr = 0.25, w = 1.2, len = xb - xa, x = (xa + xb) / 2;
    o.caixa(len, topo - rr - y1, w * 2, x, (y1 + topo - rr) / 2, 0, c.yellow);
    o.caixa(len, rr, (w - rr) * 2, x, topo - rr / 2, 0, c.yellow);
    for (const [s, de] of [[1, 0], [-1, PY]]) o.liso(new THREE.CylinderGeometry(rr, rr, len, 6, 1, false, de, PY).rotateZ(PY).translate(x, topo - rr, s * (w - rr)), c.yellow);
  };
  capo(-1.8, -0.5, 3.2);
  capo(-11.4, -4.4, 4.0);
  o.chapa('veneziana', 1.7, 1.0, [-0.495, 2.0, 0], '+x', c.yellow);
  o.chapa('veneziana', 1.9, 1.7, [-11.405, 2.55, 0], '-x', c.yellow);

  o.caixa(2.6, 4.25 - y1, 3.0, -3.1, (4.25 + y1) / 2, 0, c.yellow);
  o.caixa(2.7, 0.05, 3.0, -3.1, 4.275, 0, c.dark);
  for (const [lado, s] of [['+z', 1], ['-z', -1]]) {
    const z = s * 1.505;
    for (const x of [-2.45, -3.75]) o.chapa('vidro', 1.0, 0.9, [x, 3.45, z], lado);
    o.chapa('numero', 1.2, 0.45, [-3.1, 2.35, z], lado, c.yellow);
  }
  for (const z of [-0.65, 0.65]) o.chapa('vidro', 1.0, 0.65, [-1.795, 3.7, z], '+x');
  for (const z of [-1.36, 1.36]) o.chapa('vidro', 0.24, 0.8, [-4.405, 3.6, z], '-x');
  o.caixa(0.22, 0.1, 0.22, -2.4, 4.34, 0.7, c.dark);
  o.cil(0.05, 0.45, -2.25, 4.39, 0.7, c.steel, 'x', 8);

  for (const [lado, s] of [['+z', 1], ['-z', -1]]) {
    for (const x of [-5.4, -6.55, -7.7]) o.chapa('porta', 0.95, 1.9, [x, 2.55, s * 1.205], lado, c.yellow);
    o.chapa('veneziana', 0.9, 1.3, [-9.1, 2.75, s * 1.205], lado, c.yellow);
    o.chapa('veneziana', 1.0, 1.3, [-10.55, 2.75, s * 1.205], lado, c.yellow);
  }
  for (const x of [-10.0, -10.85]) {
    o.cil(0.4, 0.08, x, 4.03, 0, c.dark, 'y', 16);
    o.chapa('grade', 0.55, 0.55, [x, 4.075, 0], '+y', c.steel);
  }
  const ch = L.chamine;
  o.cil(ch.r, ch.topo - 4.0 - 0.06, ch.x, (4.0 + ch.topo - 0.06) / 2, 0, c.dark, 'y', 10);
  o.cil(ch.r + 0.035, 0.06, ch.x, ch.topo - 0.03, 0, c.dark, 'y', 10);
  o.caixa(3.0, 0.5, 2.2, -6.0, 0.8, 0, c.dark);
  for (const x of [-4.9, -7.1]) o.caixa(0.08, 0.56, 2.26, x, 0.8, 0, c.steel);

  const rail = (xa, xb) => {
    for (const z of [-1.45, 1.45]) {
      o.cil(0.025, xb - xa, (xa + xb) / 2, 2.4, z, c.yellow, 'x', 6);
      const n = Math.max(1, Math.round((xb - xa) / 1.6));
      for (let i = 0; i <= n; i++) o.cil(0.022, 2.4 - y1, xa + (xb - xa) * i / n, (2.4 + y1) / 2, z, c.yellow, 'y', 6);
    }
  };
  rail(-1.7, -0.06); rail(-11.94, -4.6);
  for (const x of [-0.06, -11.94]) {
    o.cil(0.025, 2.9, x, 2.4, 0, c.yellow, 'z', 6);
    for (const z of [-0.5, 0.5]) o.cil(0.022, 2.4 - y1, x, (2.4 + y1) / 2, z, c.yellow, 'y', 6);
  }
  for (const x of [-0.4, -11.6]) for (const z of [-1.4, 1.4]) {
    for (const y of [0.48, 0.78]) o.caixa(0.5, 0.05, 0.18, x, y, z, c.steel);
    for (const dx of [-0.26, 0.26]) o.caixa(0.03, 0.66, 0.16, x + dx, 0.78, z, c.dark);
  }
  for (const [x, dx] of [[-0.5, 0.02], [-11.4, -0.02]]) for (const z of [-0.6, 0.6]) o.cil(0.19, 0.04, x + dx * -0.5, L.farolY, z, c.dark, 'x', 12);
  return o.fechar();
}

export function lampGeometry() {
  const discos = [[-0.49 + 0.022, PY], [-11.41 - 0.022, -PY]].flatMap(([x, ry]) => [-0.6, 0.6].map(z => new THREE.CircleGeometry(0.15, 12).rotateY(ry).translate(x, LOCO.farolY, z)));
  const g = mergeGeometries(discos); discos.forEach(d => d.dispose());
  return g;
}
