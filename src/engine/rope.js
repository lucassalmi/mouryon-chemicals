import * as THREE from 'three';
import { amortece } from './tempo.js';

export function createRope({ n = 48, radius = 0.02, colliders = [], dynamic = () => [], player = null }) {
  const pts = Array.from({ length: n }, () => new THREE.Vector3());
  const prev = pts.map(() => new THREE.Vector3());
  const tmp = new THREE.Vector3();
  let ready = false;

  const CELL = 3, grid = new Map();
  const key = (i, j) => i * 100003 + j;
  const top = d => (d.y0 || 0) + (d.h ?? 3);
  const bound = d => (d.type === 'circle' ? d.r : Math.hypot(d.hx, d.hz));
  for (const d of colliders) {
    if (d.disabled) continue;
    const b = bound(d) + radius;
    for (let i = Math.floor((d.cx - b) / CELL); i <= Math.floor((d.cx + b) / CELL); i++) {
      for (let j = Math.floor((d.cz - b) / CELL); j <= Math.floor((d.cz + b) / CELL); j++) {
        const k = key(i, j);
        (grid.get(k) || grid.set(k, []).get(k)).push(d);
      }
    }
  }

  function push(p, d) {
    const t = top(d), y0 = d.y0 || 0;
    if (p.y > t + radius || p.y < y0 - radius) return;
    const vUp = t + radius - p.y;
    if (d.type === 'circle') {
      const dx = p.x - d.cx, dz = p.z - d.cz, dist = Math.hypot(dx, dz), pen = d.r + radius - dist;
      if (pen <= 0) return;
      if (vUp < pen) p.y = t + radius;
      else { const k = pen / (dist || 1); p.x += (dist ? dx : 1) * k; p.z += (dist ? dz : 0) * k; }
      return;
    }
    const a = d.rot || 0, c = Math.cos(a), s = Math.sin(a), dx = p.x - d.cx, dz = p.z - d.cz;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    const px = d.hx + radius - Math.abs(lx), pz = d.hz + radius - Math.abs(lz);
    if (px <= 0 || pz <= 0) return;
    if (vUp < Math.min(px, pz)) { p.y = t + radius; return; }
    let ox = 0, oz = 0;
    if (px < pz) ox = Math.sign(lx || 1) * px; else oz = Math.sign(lz || 1) * pz;
    p.x += ox * c + oz * s; p.z += -ox * s + oz * c;
  }

  function collide(p) {
    if (p.y < radius) p.y = radius;
    const list = grid.get(key(Math.floor(p.x / CELL), Math.floor(p.z / CELL)));
    if (list) for (const d of list) push(p, d);
    for (const d of dynamic()) push(p, d);
    if (player) push(p, player());
  }

  function reset(a, b) {
    for (let i = 0; i < n; i++) { pts[i].lerpVectors(a, b, i / (n - 1)); prev[i].copy(pts[i]); }
    ready = true;
  }

  function step(dt, a, b, len) {
    if (!ready) reset(a, b || a);
    const seg = Math.max(0.01, len / (n - 1));
    if (!(dt > 0)) return pts;
    const sub = 2, h = Math.min(dt, 1 / 20) / sub;
    const ar = amortece(0.985, h), chao = amortece(0.7, h);
    for (let k = 0; k < sub; k++) {
      for (let i = 1; i < n - 1; i++) {
        const p = pts[i], q = prev[i];
        tmp.copy(p).sub(q).multiplyScalar(p.y <= radius + 0.01 ? chao : ar);
        q.copy(p);
        p.add(tmp); p.y -= 9.8 * h * h;
      }
      pts[0].copy(a); if (b) pts[n - 1].copy(b);
      for (let it = 0; it < 14; it++) {
        for (let i = 0; i < n - 1; i++) {
          const p = pts[i], q = pts[i + 1];
          tmp.copy(q).sub(p);
          const d = tmp.length() || 1e-6, diff = (d - seg) / d;
          const wp = i === 0 ? 0 : 1, wq = i === n - 2 && b ? 0 : 1, w = wp + wq;
          if (!w) continue;
          p.addScaledVector(tmp, diff * wp / w); q.addScaledVector(tmp, -diff * wq / w);
        }
        pts[0].copy(a); if (b) pts[n - 1].copy(b);
        for (let i = 1; i < n - (b ? 1 : 0); i++) collide(pts[i]);
      }
    }
    return pts;
  }

  return { pts, step, reset, invalidate() { ready = false; } };
}
