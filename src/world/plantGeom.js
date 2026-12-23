export const PLAYER = { x0: -38, x1: 38, z0: -61, z1: 34.5 };

export function distToPlayer(x, z) {
  const dx = Math.max(PLAYER.x0 - x, 0, x - PLAYER.x1), dz = Math.max(PLAYER.z0 - z, 0, z - PLAYER.z1);
  return Math.hypot(dx, dz);
}

export function tierAt(x, z) {
  const d = distToPlayer(x, z);
  return d < 40 ? 'perto' : d < 80 ? 'medio' : 'longe';
}

const isCircle = s => s.r !== undefined;
function rectCircle(r, c) {
  const nx = Math.min(Math.max(c.cx, r.x0), r.x1), nz = Math.min(Math.max(c.cz, r.z0), r.z1);
  return Math.hypot(nx - c.cx, nz - c.cz) < c.r;
}

export function overlaps(a, b) {
  if (isCircle(a) && isCircle(b)) return Math.hypot(a.cx - b.cx, a.cz - b.cz) < a.r + b.r;
  if (isCircle(a)) return rectCircle(b, a);
  if (isCircle(b)) return rectCircle(a, b);
  return a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
}

export function inside(r, x, z, tol = 0) {
  return x >= r.x0 - tol && x <= r.x1 + tol && z >= r.z0 - tol && z <= r.z1 + tol;
}

export function rackSupports(run, avoid, step = 8) {
  const out = [];
  for (let i = 1; i < run.length; i++) {
    const [ax, az] = run[i - 1], [bx, bz] = run[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  return out.filter(([x, z]) => !avoid.some(r => inside(r, x, z, 0.5)));
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function buildRoute(points, radius) {
  const n = points.length, dirs = [], lens = [];
  for (let i = 1; i < n; i++) {
    const dx = points[i][0] - points[i - 1][0], dz = points[i][1] - points[i - 1][1], l = Math.hypot(dx, dz);
    dirs.push([dx / l, dz / l]); lens.push(l);
  }
  const cut = new Array(n).fill(0), turn = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const d = wrap(Math.atan2(dirs[i][0], dirs[i][1]) - Math.atan2(dirs[i - 1][0], dirs[i - 1][1]));
    turn[i] = d; cut[i] = Math.abs(d) < 1e-6 ? 0 : radius * Math.tan(Math.abs(d) / 2);
  }
  const segs = []; let s = 0;
  for (let i = 1; i < n; i++) {
    const [dx, dz] = dirs[i - 1], yaw = Math.atan2(dx, dz);
    const a = [points[i - 1][0] + dx * cut[i - 1], points[i - 1][1] + dz * cut[i - 1]];
    const len = lens[i - 1] - cut[i - 1] - cut[i];
    if (len > 1e-9) { segs.push({ arc: false, s0: s, len, x: a[0], z: a[1], yaw }); s += len; }
    if (i < n - 1 && cut[i] > 0) {
      const p = [points[i][0] - dx * cut[i], points[i][1] - dz * cut[i]], k = Math.sign(turn[i]) / radius, alen = radius * Math.abs(turn[i]);
      segs.push({ arc: true, s0: s, len: alen, x: p[0], z: p[1], yaw, k }); s += alen;
    }
  }
  const length = s;
  function at(q) {
    const u = Math.min(Math.max(q, 0), length);
    let g = segs[segs.length - 1];
    for (const c of segs) if (u <= c.s0 + c.len) { g = c; break; }
    const t = u - g.s0;
    if (!g.arc) return { x: g.x + Math.sin(g.yaw) * t, z: g.z + Math.cos(g.yaw) * t, yaw: g.yaw };
    const y = g.yaw + g.k * t;
    return { x: g.x + (Math.cos(g.yaw) - Math.cos(y)) / g.k, z: g.z + (Math.sin(y) - Math.sin(g.yaw)) / g.k, yaw: wrap(y) };
  }
  return { length, at };
}
