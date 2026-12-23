import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, paint } from './materials.js';
import * as P from './props.js';
import { boardTexture, EMBLEMA } from './letreiros.js';
import { flattenStatic } from './mergeStatic.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const wall = () => paint('#b8c0c6', 0.6, 0.35), light = () => paint('#dfe3e6', 0.65, 0.05), roof = () => paint('#8d969d', 0.5, 0.5);
for (const m of [wall(), roof()]) m.userData.detalhe = 'chapa';
const dark = () => paint('#4d565e', 0.6, 0.4), blue = () => paint('#3e6fa3', 0.55, 0.35), glass = () => paint('#1b3550', 0.15, 0.6);

function gable(g, w, d, h, body, mat = roof()) {
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, 1.4)]);
  const end = new THREE.ExtrudeGeometry(tri, { depth: w - 0.02, bevelEnabled: false }).translate(0, 0, -(w - 0.02) / 2).rotateY(Math.PI / 2);
  g.add(P.mesh(end, body, { y: h }));
  const a = Math.atan(1.4 / (d / 2)), len = Math.hypot(1.4, d / 2) + 0.25, co = Math.cos(a), se = Math.sin(a);
  const cz = co * len / 2, cy = h + 1.4 - se * len / 2, trim = dark();
  const ez = co * len, ey = h + 1.4 - se * len;
  for (const s of [-1, 1]) {
    g.add(P.box(w + 0.8, 0.18, len, mat, { y: cy, z: s * cz, rx: s * a }));
    for (const e of [-1, 1]) g.add(P.box(0.08, 0.26, len, trim, { x: e * (w + 0.8) / 2, y: cy, z: s * cz, rx: s * a }));
    g.add(P.box(w + 0.8, 0.16, 0.2, trim, { y: ey - 0.08, z: s * (ez + 0.02) }));
    g.add(P.box(w + 0.84, 0.05, 0.34, trim, { y: h + 1.4 - se * 0.15 + 0.12, z: s * co * 0.15, rx: s * a }));
  }
}

function galpao() {
  const g = new THREE.Group();
  g.add(P.box(16, 6, 11, wall(), { y: 3 }));
  gable(g, 16, 11, 6, wall());
  for (const x of [-5, 0, 5]) g.add(P.box(3, 3.6, 0.1, dark(), { x, y: 1.8, z: 5.52 }));
  g.add(P.box(15, 0.5, 0.1, blue(), { y: 4.1, z: 5.52 }));
  return g;
}

const MODELS = {
  processo() {
    const g = new THREE.Group();
    for (const x of [-7, 0, 7]) for (const z of [-5, 5]) g.add(P.box(0.35, 13, 0.35, blue(), { x, y: 6.5, z }));
    for (const y of [4.5, 9, 13]) g.add(P.box(14.6, 0.2, 10.6, dark(), { y }));
    for (const x of [-4, 3]) g.add(P.cyl(1.5, 1.5, 3.8, MAT.inox, { x, y: 6.5 }, 14));
    g.add(P.cyl(1.0, 1.0, 20, light(), { x: 5.5, y: 10, z: -2 }, 14), P.cyl(0.25, 0.25, 12, MAT.acidOrange, { x: -4, y: 13.2, z: 3, rz: Math.PI / 2 }, 8));
    return g;
  },
  bombas() {
    const g = new THREE.Group();
    g.add(P.box(9, 4, 7, light(), { y: 2 }), P.box(9.5, 0.3, 7.5, dark(), { y: 4.15 }), P.box(1.4, 2.4, 0.1, dark(), { x: -2, y: 1.2, z: 3.52 }));
    for (const x of [0.5, 2.8]) g.add(P.box(1.6, 1, 0.1, glass(), { x, y: 2.4, z: 3.52 }));
    for (const x of [-3, 0, 3]) g.add(P.cyl(0.25, 0.25, 3, MAT.acidOrange, { x, y: 0.9, z: 5, rx: Math.PI / 2 }, 10), P.cyl(0.55, 0.55, 1.1, blue(), { x, y: 0.55, z: 6.6, rz: Math.PI / 2 }, 12));
    return g;
  },
  subestacao() {
    const g = new THREE.Group();
    g.add(P.box(14, 0.2, 12, MAT.concreteWall, { y: 0.1 }));
    for (const x of [-4, 1]) {
      g.add(P.box(3, 2.6, 2.4, paint('#6d7a70', 0.6, 0.4), { x, y: 1.5 }));
      for (const dx of [-0.9, 0, 0.9]) g.add(P.cyl(0.18, 0.12, 1.3, paint('#7a4a2a', 0.4, 0.2), { x: x + dx, y: 3.45 }, 8));
      for (let i = 0; i < 6; i++) g.add(P.box(0.12, 2, 0.5, dark(), { x: x - 1.2 + i * 0.48, y: 1.4, z: 1.45 }));
    }
    for (const x of [-6.5, 6.5]) g.add(P.box(0.25, 9, 0.25, MAT.galvanized, { x, y: 4.5, z: -3 }));
    g.add(P.box(13.2, 0.2, 0.2, MAT.galvanized, { y: 9, z: -3 }), P.box(2.6, 3, 3, light(), { x: 5, y: 1.7, z: 3 }));
    for (let x = -7; x <= 7; x += 2) for (const z of [-6, 6]) g.add(P.box(0.08, 1.8, 0.08, MAT.galvanized, { x, y: 0.9, z }));
    for (const z of [-6, 6]) g.add(P.box(14, 0.06, 0.06, MAT.galvanized, { y: 1.8, z }));
    return g;
  },
  resfriamento() {
    const g = new THREE.Group();
    const pts = [[5.6, 0], [4.6, 3], [3.7, 7], [3.5, 10], [3.8, 13], [4.2, 15]].map(([r, y]) => new THREE.Vector2(r, y));
    g.add(P.mesh(new THREE.LatheGeometry(pts, 24), paint('#c9cbc8', 0.85, 0.05, { side: THREE.DoubleSide })));
    g.add(P.cyl(5.75, 5.75, 0.8, MAT.concreteWall, { y: 0.4 }, 24), P.cyl(4.3, 4.3, 0.3, dark(), { y: 14.2 }, 24));
    return g;
  },
  caldeira() {
    const g = new THREE.Group();
    g.add(P.box(9, 7, 9, wall(), { x: -1.5, y: 3.5 }), P.box(9.5, 0.3, 9.5, dark(), { x: -1.5, y: 7.15 }));
    g.add(P.cyl(1.4, 1.4, 6, MAT.inox, { x: -1.5, y: 8.6, rz: Math.PI / 2 }, 16));
    for (let i = 0; i < 8; i++) g.add(P.cyl(0.9 - i * 0.03, 0.93 - i * 0.03, 3, i % 2 ? MAT.white : MAT.fireRed, { x: 5, y: 1.5 + i * 3 }, 14));
    g.add(P.cyl(0.35, 0.35, 3, MAT.galvanized, { x: 3.6, y: 5, rz: Math.PI / 2 }, 10));
    return g;
  },
  oficina() {
    const g = new THREE.Group();
    g.add(P.box(12, 5, 10, paint('#c7b9a0', 0.75, 0.05), { y: 2.5 }));
    gable(g, 12, 10, 5, paint('#c7b9a0', 0.75, 0.05), paint('#8a4a35', 0.7, 0.1));
    g.add(P.box(4.5, 3.6, 0.1, dark(), { x: -2.5, y: 1.8, z: 5.02 }), P.box(1.2, 2.3, 0.1, dark(), { x: 2, y: 1.15, z: 5.02 }), P.box(2.2, 1.1, 0.1, glass(), { x: 4.3, y: 2.6, z: 5.02 }));
    return g;
  },
  efluentes() {
    const g = new THREE.Group();
    const water = paint('#4f6b57', 0.15, 0.1);
    for (const x of [-4.6, 4.6]) {
      g.add(P.mesh(new THREE.CylinderGeometry(4.2, 4.2, 1.8, 24, 1, true), paint('#b9bdb8', 0.85, 0.05, { side: THREE.DoubleSide }), { x, y: 0.9 }));
      g.add(P.cyl(4.1, 4.1, 0.1, water, { x, y: 1.4 }, 24), P.box(8.6, 0.2, 0.7, MAT.galvanized, { x, y: 2.0 }), P.cyl(0.4, 0.4, 0.9, blue(), { x, y: 2.4 }, 10));
    }
    g.add(P.box(4, 3, 3, light(), { y: 1.5, z: -6 }), P.cyl(0.9, 0.9, 3.4, MAT.white, { x: 3.4, y: 1.7, z: -6 }, 14));
    return g;
  },
};

function shedSigns(spots) {
  const n = spots.length, W = 1024, H = 128;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H * n;
  const x = cv.getContext('2d');
  for (let i = 0; i < n; i++) x.drawImage(boardTexture(`ARMAZÉM ${String(i + 1).padStart(2, '0')}`, null, { w: W, h: H, emblem: EMBLEMA.almoxarifado }).image, 0, i * H);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const geos = spots.map(({ x: px, z, ry }, i) => {
    const g = new THREE.PlaneGeometry(9, 9 * H / W);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / n);
    g.translate(0, 5.1, 5.6); g.rotateY(ry); g.translate(px, 0, z);
    return g;
  });
  return new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map, roughness: 0.65, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 }));
}

const FRONT = 0, LEFT = -Math.PI / 2;
const SHEDS = [
  ...[-72, -52, -32, -12, 8].map(x => ({ x, z: -80, ry: FRONT })),
  ...[-62, -46, -30, -14, 2].map(z => ({ x: 58, z, ry: LEFT, s: 0.82 })),
];
const OTHERS = [
  ['processo', -60, -103], ['caldeira', -37, -103], ['resfriamento', -15, -103], ['efluentes', 9, -103], ['subestacao', 34, -82],
  ['bombas', 79, -60, LEFT], ['oficina', 79, -42, LEFT], ['subestacao', 79, -23, LEFT], ['resfriamento', 79, -5, LEFT], ['processo', 79, -84, LEFT],
];

function pipes(root) {
  const Y = 6.5, mats = [MAT.acidOrange, paint('#1f8f4a', 0.45, 0.25), paint('#2f6fb6', 0.45, 0.25)];
  const colliders = [];
  const run = (pts, inside) => {
    const normal = s => { const [ax, az] = pts[s], [bx, bz] = pts[s + 1], l = Math.hypot(bx - ax, bz - az); return [-(bz - az) / l, (bx - ax) / l]; };
    mats.forEach((m, i) => {
      const o = (i - 1) * 0.45;
      const line = pts.map(([x, z], k) => {
        const a = normal(Math.max(0, k - 1)), b = normal(Math.min(pts.length - 2, k)), d = 1 + a[0] * b[0] + a[1] * b[1];
        return V(x + (a[0] + b[0]) * o / d, Y, z + (a[1] + b[1]) * o / d);
      });
      root.add(P.pipe(line, 0.14, m, { seg: 8 }));
    });
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, az] = pts[s], [bx, bz] = pts[s + 1], len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / 8));
      for (let k = 0; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, ry = Math.atan2(bx - ax, bz - az);
        if (z > -38 && z < -34 && x < 41.5 && x > -41) continue;
        const g = P.group(P.box(0.25, Y - 0.15, 0.25, MAT.steelGrey, { x: -0.75, y: (Y - 0.15) / 2 }), P.box(0.25, Y - 0.15, 0.25, MAT.steelGrey, { x: 0.75, y: (Y - 0.15) / 2 }), P.box(1.9, 0.16, 0.25, MAT.steelGrey, { y: Y - 0.21 }));
        g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
        if (inside && Math.abs(x) < 44 && z > -64) for (const s2 of [-0.75, 0.75]) colliders.push({ type: 'box', cx: x + Math.cos(ry) * s2, cz: z - Math.sin(ry) * s2, hx: 0.16, hz: 0.16, rot: 0, h: Y - 0.15, kind: 'estrutura' });
      }
    }
  };
  const drop = (x, z) => mats.forEach((m, i) => root.add(P.pipe([V(x + (i - 1) * 0.45, Y, z), V(x + (i - 1) * 0.45, 5.4, z)], 0.14, m, { seg: 8 })));
  run([[-72, -91], [34, -91], [34, -89]]);
  run([[-22, -91], [-22, -66], [-14, -66], [-14, -36]], true);
  drop(-14, -36);
  run([[69, -84], [69, 4]]);
  run([[69, -22], [47, -22], [47, -36], [40, -36]]);
  drop(40, -36);
  return colliders;
}

export function buildDistant(scene) {
  const src = new THREE.Group(); src.name = 'paisagem';
  scene.add(src);
  for (const [kind, x, z, ry = FRONT] of OTHERS) {
    const g = MODELS[kind]();
    g.position.set(x, 0, z); g.rotation.y = ry; src.add(g);
  }
  const colliders = pipes(src);
  src.traverse(o => { if (o.isMesh) o.castShadow = false; });
  const { group } = flattenStatic(src, scene);

  const model = galpao(), tmp = new THREE.Group(); tmp.add(model); scene.add(tmp);
  model.traverse(o => { if (o.isMesh) o.castShadow = false; });
  const flat = flattenStatic(tmp, scene).group;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
  for (const part of [...flat.children]) {
    const inst = new THREE.InstancedMesh(part.geometry, part.material, SHEDS.length);
    SHEDS.forEach((s, i) => inst.setMatrixAt(i, m4.compose(V(s.x, 0, s.z), q.setFromAxisAngle(up, s.ry), V(s.s || 1, 1, s.s || 1))));
    inst.computeBoundingSphere();
    inst.receiveShadow = false;
    group.add(inst);
  }
  scene.remove(flat);
  group.add(shedSigns(SHEDS.map(s => ({ ...s, x: s.x - (s.ry === LEFT ? 5.6 * ((s.s || 1) - 1) : 0) }))));
  return { group, colliders };
}
