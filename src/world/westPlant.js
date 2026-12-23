import * as THREE from 'three';
import { MAT, diamondTexture } from './materials.js';
import * as P from './props.js';
import { plumeEmitter } from './plumes.js';
import { makePalette, createBuilder, finishLayers, isLowQuality, kbox, kcyl, signAtlas, placardAtlas, buildRack, createBeacons } from './plantKit.js';
import { STREETS, AREAS, SIGNS, RACK } from './westPlantLayout.js';
import { G, V, mid, fine, slab, dome, vessel, hvessel, saddles, ringPlatform, duct, dike, band } from './plantParts.js';

const AREA = id => AREAS.find(a => a.id === id);
const PY = Math.PI / 2;

function placard(ctx, risco, onu, x, y, z) { ctx.placards.push({ risco, onu, x, y, z, ry: PY }); }

function bar(K, a, b, r, mat, seg = 5) {
  const A = V(...a), B = V(...b), m = kcyl(r, r, A.distanceTo(B), mat, {}, seg);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize());
  K.add(m); return m;
}

function sideLadder(K, x, z, y1) {
  const g = new THREE.Group(), steel = K.pal.steel;
  for (const dz of [-0.22, 0.22]) g.add(kbox(0.05, y1, 0.05, steel, { x, y: y1 / 2, z: z + dz }));
  for (let y = 0.4; y < y1; y += 0.4) g.add(kbox(0.03, 0.03, 0.44, steel, { x, y, z }));
  return fine(K, x, z, g);
}

function roads(add, pal) {
  const { R3, R4 } = STREETS;
  add(P.box(R3.x1 - R3.x0, 0.02, R3.z1 - R3.z0, pal.asphalt, { x: mid(R3.x0, R3.x1), y: 0.01, z: mid(R3.z0, R3.z1), cast: false }));
  add(P.box(R4.x1 - R4.x0, 0.02, R4.z1 - R4.z0, pal.asphalt, { x: mid(R4.x0, R4.x1), y: 0.012, z: mid(R4.z0, R4.z1), cast: false }));
  for (let z = -69; z < 17; z += 6) if (z < R4.z0 - 1.5 || z > R4.z1 + 1.5) add(P.box(0.15, 0.025, 3, MAT.white, { x: mid(R3.x0, R3.x1), y: 0.022, z, cast: false }));
  for (let x = -126; x < R3.x0 - 1.5; x += 6) add(P.box(3, 0.025, 0.15, MAT.white, { x, y: 0.024, z: mid(R4.z0, R4.z1), cast: false }));
}

const PARTS = {
  ruas: (K, add) => roads(add, K.pal),
  rack: K => buildRack(K, RACK.runs, [STREETS.R3]),
  cloro: (K, add, ctx) => chlorine(K, ctx),
  eletrolise: (K, add, ctx) => cellHouse(K, ctx),
  nitrico: (K, add, ctx) => nitric(K, ctx),
};

function chlorine(K, ctx) {
  const pal = K.pal;
  slab(K, AREA('cloro'));
  const xs = [-85.2, -81.6, -78, -74.4, -70.8], zc = -13, ay = 2.2;
  const cols = [-86.85, -83.4, -79.8, -76.2, -72.6, -69.15];
  for (const x of cols) for (const z of [-20, -6]) K.add(kbox(0.3, 7, 0.3, pal.steel, { x, y: G + 3.5, z }));
  K.add(kbox(17.9, 0.2, 14.6, pal.roof, { x: -78, y: G + 7.1, z: -13 }));
  for (const z of [-20, -6]) K.add(kbox(17.7, 0.25, 0.3, pal.dark, { x: -78, y: G + 6.85, z }));
  for (const x of xs) {
    K.add(kcyl(1.6, 1.6, 11, pal.white, { x, y: ay, z: zc, rx: PY }, 24));
    dome(K, x, ay, zc + 5.5, 1.6, pal.white, 0.3, { rx: PY });
    dome(K, x, ay, zc - 5.5, 1.6, pal.white, 0.3, { rx: -PY });
    for (const z of [-16.5, -9.5]) K.add(kbox(2.4, 0.5, 1.2, pal.concrete, { x, y: G + 0.25, z }));
    fine(K, x, zc, kcyl(0.4, 0.4, 0.25, pal.galv, { x, y: ay + 1.7, z: zc }, 12));
    for (const dz of [-3, 3]) {
      fine(K, x, zc, kcyl(0.08, 0.08, 0.5, pal.steel, { x, y: ay + 1.8, z: zc + dz }, 8));
      fine(K, x, zc, kbox(0.3, 0.06, 0.06, pal.red, { x, y: ay + 2.1, z: zc + dz }));
    }
  }
  K.add(kbox(17.4, 0.06, 1.2, pal.grate, { x: -78.3, y: 4.45, z: zc }));
  const rail = new THREE.Group();
  for (const dz of [-0.6, 0.6]) for (const h of [0.5, 1.0]) rail.add(kbox(17.4, 0.04, 0.04, pal.yellow, { x: -78.3, y: 4.45 + h, z: zc + dz }));
  fine(K, -78, zc, rail);
  sideLadder(K, -68.7, zc, 4.45);
  placard(ctx, '268', '1017', -68.9, 2.5, -9);
  K.add(kbox(0.2, 0.08, 14.6, pal.dark, { x: -68.85, y: G + 6.7, z: -13 }));
  dike(K, { x0: -86, x1: -70, z0: -1, z1: 9 }, 1);
  for (const x of [-82, -74]) {
    K.add(kcyl(3, 3, 8, pal.white, { x, y: G + 4, z: 4 }, 32));
    K.add(kcyl(0.3, 3, 0.9, pal.white, { x, y: G + 8.45, z: 4 }, 32));
    band(K, x, 4, G + 6, 3, 1, pal.bluePipe);
    sideLadder(K, x + 3.1, 4, 8);
  }
  placard(ctx, '80', '1824', -70.9, 1.8, 4);
  K.add(kcyl(1, 1, 8, pal.frp, { x: -78, y: G + 4, z: -3.5 }, 24));
  dome(K, -78, G + 8, -3.5, 1, pal.frp, 0.3);
  duct(K, [[-78, 4.6, -3.5], [-78, 4.6, -6]], 0.15, pal.bluePipe);
  duct(K, [[-78, G + 0.8, -3.5], [-78, G + 0.8, 4]], 0.12, pal.bluePipe);
  K.add(kcyl(0.05, 0.05, 2, pal.galv, { x: -70, y: G + 8.1, z: -19 }, 8));
  ctx.windsock = V(-70, G + 9.0, -19);
}

function cellHouse(K, ctx) {
  const pal = K.pal;
  slab(K, AREA('eletrolise'));
  const bx = -103, bz = -3, W = 18, D = 34, H = 10;
  K.add(kbox(W, H, D, pal.wall, { x: bx, y: G + H / 2, z: bz }));
  K.add(kbox(W + 0.4, 0.2, D, pal.roof, { x: bx, y: G + H + 0.1, z: bz }));
  K.add(kbox(2, 1.5, 30, pal.dark, { x: bx, y: G + H + 0.95, z: bz }));
  K.add(kbox(2.4, 0.1, 30.4, pal.roof, { x: bx, y: G + H + 1.75, z: bz }));
  const fx = bx + W / 2 + 0.03;
  for (const z of [-13, -3, 7]) {
    K.add(kbox(0.08, 4.5, 4, pal.dark, { x: fx, y: G + 2.25, z }));
    for (let y = 0.5; y < 4.5; y += 0.5) K.add(kbox(0.02, 0.04, 3.9, pal.steel, { x: fx + 0.05, y: G + y, z }));
  }
  K.add(kbox(0.06, 1.5, 30, pal.glass, { x: fx, y: G + 6.25, z: bz }));
  for (let z = bz - 15; z <= bz + 15.01; z += 3) K.add(kbox(0.08, 1.6, 0.1, pal.dark, { x: fx, y: G + 6.25, z }));
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 768;
  const g2 = cv.getContext('2d');
  ['corrosive', 'toxic', 'corrosive'].forEach((k, i) => g2.drawImage(diamondImage(k), 0, i * 256, 256, 256));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const roofMark = new THREE.Mesh(new THREE.PlaneGeometry(7, 21), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7 }));
  roofMark.rotation.x = -PY; roofMark.position.set(-98, G + H + 0.23, bz + 3);
  K.add(roofMark, 'detalhe');
  for (const z of [-17, -11, -5]) {
    K.add(kbox(3, 2.5, 3, pal.dark, { x: -121, y: G + 1.25, z }));
    K.add(kbox(0.4, 2, 2.6, pal.galv, { x: -119.3, y: G + 1.3, z }));
    fine(K, -121, z, kcyl(0.2, 0.2, 0.6, pal.light, { x: -122, y: G + 2.8, z }, 10));
  }
  K.add(kbox(11, 0.1, 0.6, pal.dark, { x: -121, y: G + 0.05, z: -9.6 }));
  for (const z of [3, 10]) {
    K.add(kcyl(3, 3, 6, pal.frp, { x: -121, y: G + 3, z }, 28));
    K.add(kcyl(0.3, 3, 0.7, pal.frp, { x: -121, y: G + 6.35, z }, 28));
  }
  duct(K, [[-118, G + 1.0, 3], [-114, G + 1.0, 3], [-114, G + 1.0, 10], [-118, G + 1.0, 10]], 0.12, pal.bluePipe);
  duct(K, [[-114, G + 1.0, 6.5], [-112.2, G + 1.0, 6.5]], 0.12, pal.bluePipe);
}

const diamondImage = kind => diamondTexture(kind).image;

function nitric(K, ctx) {
  const pal = K.pal;
  slab(K, AREA('nitrico'));
  for (const sx of [-118, -104]) {
    const sz = -60, sy = G + 8, r = 6;
    K.add(P.mesh(new THREE.SphereGeometry(r, 32, 20), pal.white, { x: sx, y: sy, z: sz, cast: false, receive: false }));
    ringPlatform(K, { x: sx, y: sy, z: sz, r, w: 0.7 });
    const legs = [];
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, lx = sx + Math.cos(a) * r, lz = sz + Math.sin(a) * r; legs.push([lx, lz]); K.add(kcyl(0.25, 0.25, sy - G, pal.steel, { x: lx, y: G + (sy - G) / 2, z: lz }, 8)); }
    for (let k = 0; k < 8; k++) { const [ax, az] = legs[k], [bx, bz] = legs[(k + 1) % 8]; bar(K, [ax, G + 0.5, az], [bx, sy - 1.5, bz], 0.05, pal.steel); bar(K, [bx, G + 0.5, bz], [ax, sy - 1.5, az], 0.05, pal.steel); }
    sideLadder(K, sx + r + 0.6, sz, sy + r);
  }
  placard(ctx, '268', '1005', -97.7, 2, -60);
  vessel(K, { x: -90, z: -48, r: 2, h: 8, mat: pal.plate });
  hvessel(K, { x: -80, y: 2.5, z: -48, r: 1.5, len: 7, mat: pal.plate });
  saddles(K, [-83, -77], -48, 1.0, 1.5, pal.dark);
  const tx = -90, tz = -62, th = 32;
  vessel(K, { x: tx, z: tz, r: 2.5, h: th, mat: pal.plate });
  for (const y of [10, 20, 30]) ringPlatform(K, { x: tx, y: G + y, z: tz, r: 2.5, w: 0.9 });
  sideLadder(K, tx + 2.6, tz, th);
  K.add(kcyl(0.8, 0.8, 36, pal.steel, { x: -80, y: G + 18, z: -64 }, 16));
  K.add(kcyl(0.9, 0.9, 0.2, pal.dark, { x: -80, y: G + 36.05, z: -64 }, 16));
  for (const y of [8, 16, 24, 32]) band(K, -80, -64, G + y, 0.8, 0.5, pal.red);
  K.anchors.beacons.push(V(tx, G + th + 1.2, tz), V(-80, G + 36.5, -64));
  K.anchors.vapor.push(V(-80, G + 36.3, -64));
  for (const x of [-112, -104]) {
    K.add(kcyl(3, 3, 7, pal.inox, { x, y: G + 3.5, z: -44 }, 28));
    K.add(kcyl(0.3, 3, 0.7, pal.inox, { x, y: G + 7.35, z: -44 }, 28));
    sideLadder(K, x + 3.1, -44, 7);
  }
  placard(ctx, '80', '2031', -100.9, 1.8, -44);
  duct(K, [[-90, 8.9, -48], [-90, 10, -48], [-80, 10, -48], [-80, 4.1, -48]], 0.5, pal.dark);
  duct(K, [[-76, 2.5, -48], [-74, 2.5, -48], [-74, 2.5, -62], [-87.4, 2.5, -62]], 0.5, pal.dark);
  duct(K, [[tx, 33.2, tz], [tx, 34.5, tz], [-80, 34.5, tz], [-80, 34.5, -64]], 0.5, pal.dark);
  duct(K, [[-108, G + 1.2, -44], [-97, G + 1.2, -44], [-97, G + 1.2, -50], [-92.2, G + 1.2, -50]], 0.15, pal.acid);
}

function addSigns(K) {
  const list = SIGNS.filter(q => PARTS[q.part]);
  if (list.length) K.root.add(signAtlas(list));
}

export function buildWestPlant(scene) {
  const t0 = performance.now();
  const K = createBuilder(makePalette()), ctx = { K, placards: [], updaters: [], windsock: null }, report = {};
  for (const [id, fn] of Object.entries(PARTS)) {
    const g = new THREE.Group(); g.name = id;
    const n0 = { base: K.layers.base.children.length, detalhe: K.layers.detalhe.children.length };
    fn(K, o => { g.add(o); return o; }, ctx);
    const b = new THREE.Box3();
    for (const k of ['base', 'detalhe']) K.layers[k].children.slice(n0[k]).forEach(o => b.expandByObject(o));
    if (g.children.length) { g.updateMatrixWorld(true); b.expandByObject(g); K.add(g); }
    report[id] = { min: b.min.toArray(), max: b.max.toArray() };
  }
  addSigns(K);
  if (ctx.placards.length) K.root.add(placardAtlas(ctx.placards));
  K.root.name = 'ladoEsquerdo';
  finishLayers(K, scene);
  scene.add(K.root);
  const life = buildLife(K, ctx, scene);
  function update(dt) {
    const low = isLowQuality();
    K.layers.detalhe.visible = !low; K.layers.vidaLonge.visible = !low;
    life.update(dt, low);
  }
  return { root: K.root, layers: K.layers, report, anchors: K.anchors, life, buildMs: Math.round(performance.now() - t0), update };
}

const rnd = (a, b) => a + Math.random() * (b - a);

function buildLife(K, ctx, scene) {
  const an = K.anchors, vl = K.layers.vidaLonge;
  const beacons = createBeacons(an.beacons); vl.add(beacons.mesh);
  const smoke = plumeEmitter(scene, 'nitrico', 24);
  const sock = new THREE.Group(); sock.position.copy(ctx.windsock);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.12, 1.6, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#ff5a14', side: THREE.DoubleSide, roughness: 0.7 }));
  cone.rotation.z = PY; cone.position.x = 0.8; sock.add(cone); vl.add(sock);
  let t = 0, acc = 0;
  return {
    beacons, smoke, sock,
    update(dt, low) {
      t += dt; sock.rotation.y = 0.6 + Math.sin(t * 0.3) * 0.35;
      beacons.update(dt);
      acc += dt * 2;
      for (; acc >= 1; acc -= 1) { const p = an.vapor[0]; smoke.spawn(V(p.x + rnd(-0.2, 0.2), p.y, p.z + rnd(-0.2, 0.2)), { vel: V(1.0, 1.6, 0.3), life: 10, size: 1.7, grow: 4, opacity: 0.6, color: '#e9dfb0' }); }
    },
  };
}
