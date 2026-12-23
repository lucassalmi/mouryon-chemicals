import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT } from './materials.js';
import * as P from './props.js';
import { VISOR, visorY, visorPx } from './tanqueLayout.js';

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r, h, x, y, z, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg).translate(x, y, z);
const juntar = partes => { const g = mergeGeometries(partes); partes.forEach(p => p.dispose()); return g; };

function escala(g, x0, label, stripe) {
  const { w, h, margem } = VISOR.tex;
  g.save(); g.translate(x0, 0);
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 34px "Roboto Condensed", Roboto, Arial, sans-serif';
  g.fillText(label, w / 2, 24, w - 20);
  g.fillStyle = stripe; g.fillRect(0, 44, w, 7);
  const y0 = visorPx(100), y1 = visorPx(0);
  g.fillStyle = '#d5d9dc'; g.fillRect(154, y0, 26, y1 - y0);
  g.fillStyle = '#d7262f'; g.fillRect(188, y0, 20, visorPx(VISOR.alarme) - y0);
  g.textAlign = 'right';
  g.font = '700 34px "Roboto Condensed", Roboto, Arial, sans-serif';
  for (let p = 0; p <= 100; p += 5) {
    const y = visorPx(p), longo = p % 10 === 0;
    g.fillStyle = '#111'; g.fillRect(86, y - (longo ? 3 : 2), longo ? 56 : 30, longo ? 6 : 4);
    if (p % 20 === 0) g.fillText(String(p), 74, y);
  }
  g.font = '700 26px "Roboto Condensed", Roboto, Arial, sans-serif';
  g.fillText('%', 74, y0 - 28);
  g.fillStyle = '#8d959c'; g.fillRect(0, h - margem, w, margem);
  g.restore();
}

function placaGeo(i, n) {
  const { placa, tex } = VISOR, alt = placa.y1 - placa.y0;
  const g = new THREE.BoxGeometry(placa.w, alt, 0.05).translate(0, placa.y0 + alt / 2, 0.06);
  const uv = g.attributes.uv;
  for (let v = 0; v < uv.count; v++) {
    if (v >= 16 && v < 20) uv.setX(v, (i + uv.getX(v)) / n);
    else uv.setXY(v, (i + 0.5) / n, tex.margem / 2 / tex.h);
  }
  return g;
}

function pintar(geo, cor) {
  const c = new THREE.Color(cor), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

export function makeLevelSights(itens) {
  const n = 2, canvas = document.createElement('canvas');
  canvas.width = VISOR.tex.w * n; canvas.height = VISOR.tex.h;
  const ctx = canvas.getContext('2d');
  itens.forEach((it, i) => escala(ctx, i * VISOR.tex.w, it.label, it.stripe));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const matPlaca = new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0 });
  const matMovel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  const { y0, y1 } = VISOR.placa;

  return itens.map((_, i) => {
    const group = new THREE.Group();
    group.add(P.mesh(juntar([
      cyl(0.04, 2.2, 0, 1.1, 0),
      box(0.25, 0.02, 0.25, 0, 0.01, 0),
      ...[-0.175, 0.175].map(x => box(0.02, y1 - y0, 0.05, x, (y0 + y1) / 2, 0.065)),
      box(0.37, 0.02, 0.05, 0, y1 + 0.01, 0.065), box(0.37, 0.02, 0.05, 0, y0 - 0.01, 0.065),
      box(0.06, VISOR.y0, 0.05, 0.055, VISOR.y0 / 2, 0.095),
      cyl(0.014, 0.07, 0.055, y1 + 0.055, 0.065), cyl(0.022, 0.015, 0.055, y1 + 0.095, 0.065),
    ]), MAT.steelGrey));
    group.add(P.mesh(placaGeo(i, n), matPlaca, { cast: false }));
    const marker = P.mesh(juntar([
      pintar(box(0.028, VISOR.span, 0.012, 0.055, -VISOR.span / 2, 0.095), '#d7262f'),
      pintar(cyl(0.036, 0.06, 0.055, 0, 0.125, 14), '#ee8a00'),
      pintar(box(0.14, 0.014, 0.02, -0.03, 0, 0.1), '#ee8a00'),
    ]), matMovel, { y: visorY(0), cast: false });
    marker.userData.noBatch = true;
    group.add(marker);
    return { group, marker };
  });
}
