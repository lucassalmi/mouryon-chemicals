import * as THREE from 'three';
import * as P from './props.js';
import { kbox, kcyl, meterUV } from './plantKit.js';

export const G = 0.15;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const mid = (a, b) => (a + b) / 2;
const nosh = o => { o.castShadow = false; o.receiveShadow = false; return o; };

export function fine(K, x, z, obj) {
  const t = K.tierAt(x, z);
  if (t === 'longe') return null;
  K.add(obj, t === 'perto' ? 'base' : 'detalhe');
  return obj;
}

export function slab(K, a) {
  K.add(kbox(a.x1 - a.x0, G, a.z1 - a.z0, K.pal.concrete, { x: mid(a.x0, a.x1), y: G / 2, z: mid(a.z0, a.z1) }));
}

export function dome(K, x, y, z, r, mat, sy = 0.3, o = {}) {
  const m = nosh(P.mesh(meterUV(new THREE.SphereGeometry(r, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2)), mat, { x, y, z, ...o }));
  m.scale.y = sy; K.add(m); return m;
}

export function vessel(K, { x, z, r, h, mat, y0 = G, top = 'dome', seg = 28 }) {
  K.add(kcyl(r, r, h, mat, { x, y: y0 + h / 2, z }, seg));
  if (top === 'dome') { dome(K, x, y0 + h, z, r, mat, 0.3); return y0 + h + r * 0.3; }
  return y0 + h;
}

export function hvessel(K, { x, y, z, r, len, mat }) {
  K.add(kcyl(r, r, len, mat, { x, y, z, rz: Math.PI / 2 }, 28));
  dome(K, x + len / 2, y, z, r, mat, 0.3, { rz: -Math.PI / 2 });
  dome(K, x - len / 2, y, z, r, mat, 0.3, { rz: Math.PI / 2 });
}

export function saddles(K, xs, z, yTop, r, mat) {
  for (const x of xs) K.add(kbox(1.2, yTop - G, r * 1.6, mat, { x, y: G + (yTop - G) / 2, z }));
}

export function ladder(K, { x, z, y0 = G, y1, cage = true }) {
  const g = new THREE.Group(), steel = K.pal.steel, h = y1 - y0;
  for (const dx of [-0.22, 0.22]) g.add(kbox(0.05, h, 0.05, steel, { x: x + dx, y: y0 + h / 2, z }));
  for (let y = y0 + 0.4; y < y1; y += 0.4) g.add(kbox(0.44, 0.03, 0.03, steel, { x, y, z }));
  if (cage) for (let y = y0 + 2.4; y < y1; y += 1.4) g.add(nosh(P.mesh(new THREE.TorusGeometry(0.46, 0.015, 5, 12, Math.PI), steel, { x, y, z: z - 0.05, rx: -Math.PI / 2 })));
  return fine(K, x, z, g);
}

export function ringPlatform(K, { x, y, z, r, w = 0.9 }) {
  K.add(kcyl(r + w, r + w, 0.06, K.pal.grate, { x, y, z }, 28));
  const g = new THREE.Group(), R = r + w;
  for (const h of [0.5, 1.0]) g.add(nosh(P.mesh(new THREE.TorusGeometry(R, 0.025, 5, 32), K.pal.yellow, { x, y: y + h, z, rx: Math.PI / 2 })));
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; g.add(kbox(0.05, 1.0, 0.05, K.pal.yellow, { x: x + Math.cos(a) * R, y: y + 0.5, z: z + Math.sin(a) * R })); }
  fine(K, x, z, g);
}

export function boxPlatform(K, { x, y, z, w, d }) {
  K.add(kbox(w, 0.06, d, K.pal.grate, { x, y, z }));
  const g = new THREE.Group();
  for (const [px, pz, pw, pd] of [[0, d / 2, w, 0.04], [0, -d / 2, w, 0.04], [w / 2, 0, 0.04, d], [-w / 2, 0, 0.04, d]])
    for (const h of [0.5, 1.0]) g.add(kbox(pw, 0.04, pd, K.pal.yellow, { x: x + px, y: y + h, z: z + pz }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(kbox(0.05, 1.0, 0.05, K.pal.yellow, { x: x + sx * w / 2, y: y + 0.5, z: z + sz * d / 2 }));
  fine(K, x, z, g);
}

export function duct(K, pts, r, mat) { K.add(P.pipe(pts.map(p => V(...p)), r, mat, { seg: 10 })); }

export function dike(K, a, h = 1, t = 0.3) {
  const w = a.x1 - a.x0, d = a.z1 - a.z0, cx = mid(a.x0, a.x1), cz = mid(a.z0, a.z1), m = K.pal.concrete;
  K.add(kbox(w, h, t, m, { x: cx, y: G + h / 2, z: a.z0 + t / 2 }));
  K.add(kbox(w, h, t, m, { x: cx, y: G + h / 2, z: a.z1 - t / 2 }));
  K.add(kbox(t, h, d - 2 * t, m, { x: a.x0 + t / 2, y: G + h / 2, z: cz }));
  K.add(kbox(t, h, d - 2 * t, m, { x: a.x1 - t / 2, y: G + h / 2, z: cz }));
}

export function band(K, x, z, y, r, h, mat) { K.add(kcyl(r + 0.02, r + 0.02, h, mat, { x, y, z }, 28)); }
