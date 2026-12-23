import * as THREE from 'three';
import { MAT } from './materials.js';
import * as P from './props.js';
import { buildTruck, DIM } from './trucks.js';
import { plumeEmitter } from './plumes.js';
import { createRouteTruck } from './routeTruck.js';
import { makePalette, createBuilder, finishLayers, isLowQuality, kbox, kcyl, signAtlas, placardAtlas, createBeacons } from './plantKit.js';
import { STREETS, AREAS, SIGNS, PLACARDS, QUEUE, QUEUE_Z, PARKED, PARKED_TANKS, GUARITA, TRUCK, GANTRY } from './eastPlantLayout.js';
import { G, V, mid, fine, slab, dome, vessel, hvessel, ringPlatform, duct, dike } from './plantParts.js';

const AREA = id => AREAS.find(a => a.id === id);
const PY = -Math.PI / 2;

function roads(add, pal) {
  const x0 = 48, x1 = STREETS.R5.x1, z0 = STREETS.R5.z0, z1 = STREETS.R5.z1;
  add(P.box(x1 - x0, 0.02, z1 - z0, pal.asphalt, { x: mid(x0, x1), y: 0.01, z: mid(z0, z1), cast: false }));
  for (const z of [z0 + 0.15, z1 - 0.15]) add(P.box(x1 - x0, 0.025, 0.15, MAT.white, { x: mid(x0, x1), y: 0.024, z, cast: false }));
}

function queue(K, assets, ctx) {
  const t0 = performance.now();
  const dir = a => V(Math.sin(a), 0, Math.cos(a)), yaw = PY;
  for (const q of QUEUE) {
    const t = buildTruck(q.product, assets), k = t.kit;
    for (const o of [k?.chocks?.L, k?.chocks?.R, k?.clamp, k?.tray]) if (o) o.visible = false;
    const R = V(q.front + (DIM.front - DIM.rearAxle), 0, QUEUE_Z);
    const kingpin = R.clone().addScaledVector(dir(yaw), DIM.h), ta = kingpin.clone().addScaledVector(dir(yaw), -DIM.L2);
    t.tractor.position.copy(R); t.tractor.rotation.set(0, yaw, 0);
    t.trailer.position.copy(ta); t.trailer.rotation.set(0, yaw, 0);
    K.add(t.root);
    t.root.updateMatrixWorld(true);
    ctx.carretas.expandByObject(t.root);
  }
  ctx.carretas.min.y = 0.06;
  ctx.truckMs = performance.now() - t0;
}

const PX = Math.PI / 2;

function rod(K, a, b, r, mat, seg = 6) {
  const A = V(...a), B = V(...b), m = kcyl(r, r, A.distanceTo(B), mat, {}, seg);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize());
  K.add(m); return m;
}

function faceLadder(K, x, z, y1) {
  const g = new THREE.Group(), steel = K.pal.steel;
  for (const dz of [-0.22, 0.22]) g.add(kbox(0.05, y1, 0.05, steel, { x, y: y1 / 2, z: z + dz }));
  for (let y = 0.4; y < y1; y += 0.4) g.add(kbox(0.03, 0.03, 0.44, steel, { x, y, z }));
  return fine(K, x, z, g);
}

function trailer(K, { x, mat, stripe }) {
  const pal = K.pal, tm = pal[mat], y0 = G + 2.25, zc = 3.0, wy = G + 0.535;
  K.add(kbox(2.5, 0.35, 11, pal.dark, { x, y: G + 0.8, z: 3 }));
  K.add(kcyl(1.25, 1.25, 10.2, tm, { x, y: y0, z: zc, rx: PX }, 20));
  dome(K, x, y0, zc + 5.1, 1.25, tm, 0.3, { rx: PX });
  dome(K, x, y0, zc - 5.1, 1.25, tm, 0.3, { rx: -PX });
  if (stripe) K.add(kcyl(1.26, 1.26, 0.4, pal[stripe], { x, y: y0, z: zc, rx: PX }, 20));
  for (const z of [-1.4, -0.2, 1.0]) for (const dx of [-1.05, -0.75, 0.75, 1.05]) K.add(kcyl(0.535, 0.535, 0.26, pal.rubber, { x: x + dx, y: wy, z, rz: PX }, 12));
  for (const dx of [-0.9, 0.9]) K.add(kbox(0.3, 1.0, 0.3, pal.steel, { x: x + dx, y: G + 0.5, z: 7 }));
  fine(K, x, zc, kbox(0.5, 0.05, 10, pal.grate, { x, y: y0 + 1.3, z: zc }));
}

function yard(K) {
  const pal = K.pal, a = AREA('patio');
  slab(K, a);
  PARKED.forEach((p, i) => trailer(K, { x: mid(p.x0, p.x1), ...PARKED_TANKS[i] }));
  const gx = mid(GUARITA.x0, GUARITA.x1), gz = mid(GUARITA.z0, GUARITA.z1);
  K.add(kbox(3, 3, 3.5, pal.wall, { x: gx, y: G + 1.5, z: gz }));
  K.add(kbox(3.4, 0.2, 3.9, pal.dark, { x: gx, y: G + 3.1, z: gz }));
  K.add(kbox(1.6, 0.9, 0.05, pal.glass, { x: gx, y: G + 1.8, z: GUARITA.z1 + 0.03 }));
  K.add(kbox(0.05, 2, 0.9, pal.dark, { x: GUARITA.x0 - 0.03, y: G + 1, z: gz }));
  for (const z of [-2, 2]) K.add(kbox(0.15, 4.4, 0.15, pal.galv, { x: 90.45, y: 2.2, z }));
}

function acetic(K, ctx) {
  const pal = K.pal;
  slab(K, AREA('acetico'));
  const cols = [[100, 2, 32], [107, 2.2, 38], [114, 1.8, 42], [121, 1.5, 45]], cz = -30;
  for (const [x, r, h] of cols) {
    const cyl = h - r * 0.3;
    K.add(kcyl(r, r, cyl, pal.alu, { x, y: G + cyl / 2, z: cz }, 28));
    dome(K, x, G + cyl, cz, r, pal.alu, 0.3);
    hvessel(K, { x, y: G + h + 0.9, z: cz, r: 0.6, len: 4, mat: pal.plate });
    for (let y = 8; y < cyl; y += 8) ringPlatform(K, { x, y: G + y, z: cz, r, w: 0.8 });
    faceLadder(K, x - r - 0.1, cz, cyl);
  }
  K.anchors.beacons.push(V(121, G + 45 + 1.8, cz));
  vessel(K, { x: 124, z: -44, r: 2.5, h: 18, mat: pal.plate });
  vessel(K, { x: 100, z: -44, r: 1.5, h: 6, mat: pal.plate });
  const x0 = 104, x1 = 120, z0 = -48, z1 = -40;
  for (let x = x0; x <= x1; x += 4) for (const z of [z0, z1]) K.add(kbox(0.4, 24, 0.4, pal.blue, { x, y: G + 12, z }));
  for (const y of [8, 16, 24]) {
    K.add(kbox(16, 0.15, 8, pal.grate, { x: 112, y: G + y, z: -44 }));
    const rail = new THREE.Group();
    for (const h of [0.5, 1.0]) for (const z of [z0, z1]) rail.add(kbox(16, 0.04, 0.04, pal.yellow, { x: 112, y: G + y + h, z }));
    fine(K, 112, -44, rail);
  }
  faceLadder(K, x0 - 0.3, -44, 24);
  const chain = cols.map(c => c[0]);
  duct(K, [[124, G + 19, -44], [124, 12, -44], [100, 12, -44], [100, G + 7.5, -44]], 0.4, pal.dark);
  duct(K, [[100, 9, -44], [100, 9, -33], [100, 12, -33], [100, 12, cz - cols[0][1] + 0.1]], 0.4, pal.dark);
  for (let i = 0; i < 3; i++) duct(K, [[chain[i], 12, -33], [chain[i + 1], 12, -33], [chain[i + 1], 12, cz - cols[i + 1][1] + 0.1]], 0.4, pal.dark);
  const tx = [101, 110, 119];
  tx.forEach((x, i) => {
    K.add(kcyl(3.5, 3.5, 10, i === 2 ? pal.white : pal.tankAcid, { x, y: G + 5, z: -18 }, 28));
    K.add(kcyl(0.4, 3.5, 1.2, i === 2 ? pal.white : pal.tankAcid, { x, y: G + 10.6, z: -18 }, 28));
    faceLadder(K, x - 3.6, -18, 10);
  });
  dike(K, { x0: 96, x1: 124, z0: -22.5, z1: -14 }, 1);
}

let shellMat = null;
function shell() {
  if (shellMat) return shellMat;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#a7a9a4'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) { const x = (i * 97) % 512, h = 120 + (i * 53) % 380, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(70,74,72,0.45)'); gr.addColorStop(1, 'rgba(70,74,72,0)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + (i * 7) % 6, h); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 1); t.colorSpace = THREE.SRGBColorSpace;
  return (shellMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }));
}

function tower(K) {
  const pal = K.pal, cx = 110, cz = -75;
  const pts = [[16, 4], [14.2, 10], [12.2, 20], [10.8, 30], [11, 35], [11.5, 40]].map(([r, y]) => new THREE.Vector2(r, y));
  K.add(P.mesh(new THREE.LatheGeometry(pts, 48), shell(), { x: cx, z: cz, cast: false, receive: false }));
  for (let k = 0; k < 24; k++) {
    const a = k * Math.PI / 12, ux = Math.cos(a), uz = Math.sin(a), tx = -uz, tz = ux;
    for (const s of [-1, 1]) rod(K, [cx + ux * 15 + tx * s * 0.8, 0.2, cz + uz * 15 + tz * s * 0.8], [cx + ux * 15.7, 4, cz + uz * 15.7], 0.22, pal.concrete, 5);
  }
  K.add(P.mesh(new THREE.CylinderGeometry(16, 16, 1, 48, 1, true), pal.roof, { x: cx, y: 0.5, z: cz, cast: false, receive: false }));
  K.add(kcyl(15.8, 15.8, 0.6, pal.water, { x: cx, y: 0.3, z: cz }, 48));
  K.anchors.beacons.push(V(98.5, 40.3, cz), V(121.5, 40.3, cz));
  K.anchors.vapor.push(V(cx, 41, cz));
}

function substation(K) {
  const pal = K.pal;
  K.add(kbox(36, 0.1, 30, pal.roof, { x: 110, y: 0.05, z: -115 }));
  for (const z of [GANTRY.z[0] + 0.1, GANTRY.z[2] - 0.1]) K.add(kbox(0.6, 15, 0.6, pal.galv, { x: GANTRY.x, y: 7.5, z }));
  K.add(kbox(0.6, 0.8, 7.8, pal.galv, { x: GANTRY.x, y: 14.6, z: mid(GANTRY.z[0], GANTRY.z[2]) }));
  for (const x of [104, 113, 122]) {
    K.add(kbox(6, 5, 4, pal.dark, { x, y: 2.6, z: -114 }));
    for (const dz of [-2.5, 2.5]) K.add(kbox(1, 3, 3, pal.dark, { x, y: 2.1, z: -114 + dz }));
    for (const dx of [-1.8, 0, 1.8]) K.add(kcyl(0.3, 0.3, 2, pal.white, { x: x + dx, y: 6.1, z: -114 }, 8));
  }
  for (const z of [-120, -108]) {
    for (let x = 99; x <= 127; x += 7) K.add(kbox(0.5, 10, 0.5, pal.galv, { x, y: 5, z }));
    K.add(kbox(28, 0.6, 0.5, pal.galv, { x: 113, y: 9.7, z }));
  }
  K.add(kbox(12, 4, 6, pal.wall, { x: 118, y: 2.1, z: -103 }));
  K.add(kbox(12.3, 0.2, 6, pal.roof, { x: 118, y: 4.2, z: -103 }));
}

const PARTS = {
  ruas: (K, add) => roads(add, K.pal),
  fila: (K, add, ctx) => queue(K, ctx.assets, ctx),
  patio: K => yard(K),
  acetico: (K, add, ctx) => acetic(K, ctx),
  torre: K => tower(K),
  subestacao: K => substation(K),
};

function addSigns(K) {
  const list = SIGNS.filter(q => PARTS[q.part]);
  if (list.length) K.root.add(signAtlas(list));
}

export function buildEastPlant(scene, assets) {
  const t0 = performance.now();
  const K = createBuilder(makePalette()), ctx = { K, assets, placards: [], carretas: new THREE.Box3() }, report = {};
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
  for (const p of PLACARDS) if (PARTS[p.part]) ctx.placards.push({ risco: p.risco, onu: p.onu, x: p.x, y: p.y, z: p.z, ry: PY });
  if (ctx.placards.length) K.root.add(placardAtlas(ctx.placards));
  K.root.name = 'ladoDireito';
  finishLayers(K, scene);
  scene.add(K.root);
  const truckMs = Math.round(ctx.truckMs || 0), buildMs = Math.round(performance.now() - t0 - truckMs);
  const truck = createRouteTruck(silhouetteTruck(K.pal), { ...TRUCK });
  K.layers.vidaLonge.add(truck.root);
  const life = buildLife(K, scene);
  function update(dt) {
    const low = isLowQuality();
    K.layers.detalhe.visible = !low; K.layers.vidaLonge.visible = !low;
    life.update(dt, low);
    truck.update(dt);
  }
  return { semDetalhe: ctx.carretas, root: K.root, layers: K.layers, report, anchors: K.anchors, life, truck, vehicles: [truck], smokes: [life.smokeInfo], buildMs, truckMs, update };
}

function silhouetteTruck(pal) {
  const root = new THREE.Group(), tractor = new THREE.Group(), tr = new THREE.Group();
  root.add(tractor, tr);
  const wy = 0.535, nosh = o => { o.castShadow = false; o.receiveShadow = false; return o; };
  const wheel = (g, x, z) => g.add(nosh(P.mesh(new THREE.CylinderGeometry(0.535, 0.535, 0.28, 12), pal.rubber, { x, y: wy, z, rz: PX })));
  tractor.add(nosh(P.box(2.4, 0.4, 6, pal.dark, { x: 0, y: 0.8, z: 1.9 })));
  tractor.add(nosh(P.box(2.5, 2.4, 2.2, pal.blue, { x: 0, y: 2.3, z: 3.7 })));
  tractor.add(nosh(P.box(2.5, 1.0, 1.4, pal.blue, { x: 0, y: 1.5, z: 1.7 })));
  for (const dx of [-1.1, 1.1]) { wheel(tractor, dx, 3.57); wheel(tractor, dx, 0); wheel(tractor, dx * 0.7, 0); }
  tr.add(nosh(P.box(2.5, 0.35, 11, pal.dark, { x: 0, y: 0.8, z: 1.6 })));
  tr.add(nosh(P.mesh(new THREE.CylinderGeometry(1.25, 1.25, 10.4, 20), pal.inox, { x: 0, y: 2.25, z: 1.6, rx: PX })));
  for (const z of [-0.65, 0.65]) for (const dx of [-1.05, -0.75, 0.75, 1.05]) wheel(tr, dx, z);
  return { root, tractor, trailer: tr, wheels: { steer: [], drive: [], trailer: [] } };
}

const rnd = (a, b) => a + Math.random() * (b - a);

function buildLife(K, scene) {
  const an = K.anchors, vl = K.layers.vidaLonge;
  const beacons = createBeacons(an.beacons); vl.add(beacons.mesh);
  const smoke = plumeEmitter(scene, 'torre', 58);
  let acc = 0;
  return {
    beacons, smoke, smokeInfo: { get count() { return smoke.count; }, max: 58 },
    update(dt, low) {
      beacons.update(dt);
      acc += dt * 3;
      for (; acc >= 1; acc -= 1) {
        const p = an.vapor[0], a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 9;
        smoke.spawn(V(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r), { vel: V(0.6, 2.5, 0.2), life: 16, size: 9, grow: 2, opacity: 0.7, color: '#dde3ea', entra: 30 });
      }
    },
  };
}
