import * as THREE from 'three';

const N = 48;
const grids = new WeakMap();

function grid(geo, a) {
  let g = grids.get(geo);
  if (!g) grids.set(geo, (g = []));
  if (g[a]) return g[a];
  const pos = geo.attributes.position, index = geo.index?.array;
  const count = (index ? index.length : pos.count) / 3;
  const u = (a + 1) % 3, v = (a + 2) % 3;
  const box = new THREE.Box3().setFromBufferAttribute(pos);
  const u0 = box.min.getComponent(u), v0 = box.min.getComponent(v);
  const su = N / ((box.max.getComponent(u) - u0) || 1), sv = N / ((box.max.getComponent(v) - v0) || 1);
  const cell = (x, x0, s) => Math.min(N - 1, Math.max(0, Math.floor((x - x0) * s)));
  const cells = Array.from({ length: N * N }, () => []);
  for (let t = 0; t < count; t++) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const i = index ? index[t * 3 + k] : t * 3 + k;
      const x = pos.getComponent(i, u), y = pos.getComponent(i, v);
      a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y);
    }
    for (let i = cell(a0, u0, su); i <= cell(a1, u0, su); i++) for (let j = cell(b0, v0, sv); j <= cell(b1, v0, sv); j++) cells[i * N + j].push(t);
  }
  return (g[a] = { cells, u, v, u0, v0, su, sv, box });
}

const ray = new THREE.Ray(), inv = new THREE.Matrix4(), caster = new THREE.Raycaster();
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), hit = new THREE.Vector3();

export function firstHit(meshes, from, dir) {
  let best = null, bestD = Infinity;
  for (const mesh of meshes) {
    inv.copy(mesh.matrixWorld).invert();
    ray.origin.copy(from); ray.direction.copy(dir); ray.applyMatrix4(inv);
    const d = ray.direction;
    const a = Math.abs(d.x) > 0.999999 ? 0 : Math.abs(d.y) > 0.999999 ? 1 : Math.abs(d.z) > 0.999999 ? 2 : -1;
    const geo = mesh.geometry;
    if (a < 0 || Array.isArray(mesh.material) || mesh.isSkinnedMesh) {
      caster.set(from, dir);
      const h = caster.intersectObject(mesh, false)[0];
      if (h && h.distance < bestD) { bestD = h.distance; best = { point: h.point.clone(), normal: h.face.normal.clone(), object: mesh }; }
      continue;
    }
    const g = grid(geo, a);
    const x = ray.origin.getComponent(g.u), y = ray.origin.getComponent(g.v);
    const i = Math.floor((x - g.u0) * g.su), j = Math.floor((y - g.v0) * g.sv);
    if (i < 0 || j < 0 || i > N || j > N) continue;
    const pos = geo.attributes.position, index = geo.index?.array, side = mesh.material.side;
    const draw = geo.drawRange, first = draw.start / 3, last = (draw.start + draw.count) / 3;
    for (const t of g.cells[Math.min(i, N - 1) * N + Math.min(j, N - 1)]) {
      if (t < first || t >= last) continue;
      A.fromBufferAttribute(pos, index ? index[t * 3] : t * 3);
      B.fromBufferAttribute(pos, index ? index[t * 3 + 1] : t * 3 + 1);
      C.fromBufferAttribute(pos, index ? index[t * 3 + 2] : t * 3 + 2);
      const ok = side === THREE.BackSide ? ray.intersectTriangle(C, B, A, true, hit) : ray.intersectTriangle(A, B, C, side === THREE.FrontSide, hit);
      if (!ok) continue;
      hit.applyMatrix4(mesh.matrixWorld);
      const dist = hit.distanceTo(from);
      if (dist < bestD) { bestD = dist; best = { point: hit.clone(), normal: THREE.Triangle.getNormal(A, B, C, new THREE.Vector3()), object: mesh }; }
    }
  }
  return best;
}
