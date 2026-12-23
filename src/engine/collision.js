export const HEAD = 1.9;
const low = c => !c.disabled && !((c.y0 || 0) >= HEAD);

function toLocal(c, x, z) {
  const dx = x - c.cx, dz = z - c.cz;
  if (!c.rot) return [dx, dz];
  const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
  return [dx * cs - dz * sn, dx * sn + dz * cs];
}

export function toWorld(c, lx, lz) {
  if (!c.rot) return [c.cx + lx, c.cz + lz];
  const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
  return [c.cx + lx * cs + lz * sn, c.cz - lx * sn + lz * cs];
}

export function footprint(c, segments = 20) {
  if (c.type === 'circle') return Array.from({ length: segments }, (_, i) => { const a = (i / segments) * Math.PI * 2; return [c.cx + Math.cos(a) * c.r, c.cz + Math.sin(a) * c.r]; });
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => toWorld(c, sx * c.hx, sz * c.hz));
}

export function signedDistance(c, x, z) {
  if (c.type === 'circle') {
    const dx = x - c.cx, dz = z - c.cz, d = Math.hypot(dx, dz) || 1e-6;
    return { d: d - c.r, nx: dx / d, nz: dz / d };
  }
  const [lx, lz] = toLocal(c, x, z);
  const qx = Math.abs(lx) - c.hx, qz = Math.abs(lz) - c.hz;
  let nx, nz, d;
  if (qx > 0 || qz > 0) {
    const ox = Math.max(qx, 0), oz = Math.max(qz, 0);
    d = Math.hypot(ox, oz);
    nx = (ox * Math.sign(lx)) / (d || 1); nz = (oz * Math.sign(lz)) / (d || 1);
  } else if (qx > qz) { d = qx; nx = Math.sign(lx); nz = 0; }
  else { d = qz; nx = 0; nz = Math.sign(lz); }
  if (c.rot) {
    const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
    [nx, nz] = [nx * cs + nz * sn, -nx * sn + nz * cs];
  }
  return { d, nx, nz };
}

export function pointBlocked(colliders, x, z, r = 0) {
  return colliders.some(c => low(c) && signedDistance(c, x, z).d < r);
}

export function resolveCircle(colliders, pos, r) {
  let hit = false;
  for (let it = 0; it < 3; it++) {
    let moved = false;
    for (const c of colliders) {
      if (!low(c)) continue;
      const { d, nx, nz } = signedDistance(c, pos.x, pos.z);
      if (d < r) { pos.x += nx * (r - d); pos.z += nz * (r - d); moved = hit = true; }
    }
    if (!moved) break;
  }
  return hit;
}

export function segmentBlocked(colliders, ax, az, bx, bz, { r = 0, skipEnd = 0.4 } = {}) {
  const len = Math.hypot(bx - ax, bz - az);
  const n = Math.max(2, Math.ceil(len / 0.1));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (len * (1 - t) < skipEnd) break;
    if (pointBlocked(colliders, ax + (bx - ax) * t, az + (bz - az) * t, r)) return true;
  }
  return false;
}
