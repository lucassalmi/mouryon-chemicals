import * as THREE from 'three';
import { CORPO } from './corpo.js';

export const PE = { gap: 0.10, inset: 0.03, clear: 0.03 };
const RECUA = 0.08, SOBRA = 0.045, SOLTA = 0.035;

export function stairTreads(f) {
  return Array.from({ length: f.steps + 1 }, (_, i) => {
    const zc = f.zb + f.dir * (i - 0.5) * f.tread;
    return { i, y: f.y0 + (i * f.rise) / f.steps, zc, z0: zc - f.tread / 2, z1: zc + f.tread / 2 };
  });
}

function caminho(pts, p) {
  const u = (p + p * p * (3 - 2 * p)) / 2, seg = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]));
  let d = u * seg.reduce((a, b) => a + b, 0), i = 0;
  while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
  const k = seg[i] ? Math.min(1, d / seg[i]) : 1;
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
}

export function stairStep(f, s, facing) {
  const n0 = f.steps, fim = n0 + 1, r = f.rise / f.steps, T = f.tread;
  const zc = i => f.zb + f.dir * (i - 0.5) * T;
  const v = Math.min(fim, Math.max(0, s)), n = Math.floor(v), p = v - n;
  const vira = ((1 - facing) * Math.PI) / 2, yaw = (f.dir > 0 ? 0 : Math.PI) + vira;
  const lado = { footL: -1, footR: 1 }, x = name => f.xc - f.dir * Math.cos(vira) * PE.gap * lado[name];
  const dono = i => (i % 2 ? 'footR' : 'footL');
  const piso = i => Math.min(n0, Math.max(0, i));
  const apoio = name => (n >= fim ? n0 : n === 0 ? 0 : piso(dono(n) === name ? n : n - 1));
  const voa = p > 1e-9 ? dono(n + 1) : null;
  const limbs = ['footL', 'footR'].map(name => {
    const base = { name, ref: 'mid', yaw, slide: false, hold: 1, land: false };
    const i = apoio(name), z = zc(i) + f.dir * PE.inset, y = f.y0 + i * r;
    if (name !== voa) return { ...base, at: new THREE.Vector3(x(name), y, z), planted: true, sup: `tread:${i}` };
    const j = piso(n + 1), frente = (j - i) * T, sobe = (j - i) * r;
    const [a, h] = caminho([[0, SOLTA], [-RECUA, 0.08], [-RECUA, sobe + SOBRA], [frente, sobe + SOBRA], [frente, sobe + SOLTA]], p);
    return { ...base, at: new THREE.Vector3(x(name), y + h, z + f.dir * a), planted: false, sup: `tread:${j}` };
  });
  const z = v <= 1 ? zc(0) + (f.zb - zc(0)) * v : v <= n0 ? f.zb + f.dir * T * (v - 1) : f.zb + f.dir * T * (n0 - 1 + (v - n0) / 2);
  return { root: { x: f.xc, y: f.y0 + r * Math.min(n0, Math.max(0, v - 1)), z }, limbs, swing: voa };
}
export const settleS = (s, dir) => (dir > 0 ? Math.ceil(s - 1e-9) : Math.floor(s + 1e-9));
