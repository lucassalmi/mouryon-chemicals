import * as THREE from 'three';
import * as P from './props.js';
import { plumeEmitter } from './plumes.js';
import { makePalette, createBuilder, finishLayers, isLowQuality, kbox, kcyl, createBeacons } from './plantKit.js';
import { AREAS, CHIMNEY, LINE } from './backPlantLayout.js';
import { GANTRY } from './eastPlantLayout.js';
import { V, mid, duct } from './plantParts.js';

const AREA = id => AREAS.find(a => a.id === id);

function beam(a, b, w, mat) {
  const A = V(...a), B = V(...b), m = kbox(w, w, A.distanceTo(B), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 0, 1), B.clone().sub(A).normalize());
  return m;
}

function boilers(K) {
  const pal = K.pal, c = AREA('caldeiras'), { x, z, r0, r1, h } = CHIMNEY;
  K.add(kbox(-18 - c.x0, 10, c.z1 - c.z0, pal.wall, { x: mid(c.x0, -18), y: 5, z: mid(c.z0, c.z1) }));
  K.add(kbox(22, 0.2, c.z1 - c.z0, pal.roof, { x: mid(c.x0, -18), y: 10.1, z: mid(c.z0, c.z1) }));
  K.add(kcyl(r1, r0, h, pal.concrete, { x, y: h / 2, z }, 24));
  const rAt = y => r0 + (r1 - r0) * y / h;
  [[40, pal.red], [45, pal.white], [50, pal.red], [55, pal.white]].forEach(([y, mat]) => K.add(kcyl(rAt(y + 5) + 0.02, rAt(y) + 0.02, 5, mat, { x, y: y + 2.5, z }, 24)));
  K.add(kcyl(rAt(50) + 0.8, rAt(50) + 0.8, 0.3, pal.dark, { x, y: 50, z }, 24));
  duct(K, [[-18, 8.6, z], [x, 8.6, z]], 1.2, pal.dark);
  K.add(kcyl(1.35, 1.35, 0.2, pal.dark, { x: -17.9, y: 8.6, z, rz: Math.PI / 2 }));
  K.anchors.beacons.push(V(x, 60.3, z), V(x, 30, z + 2.4));
  K.anchors.vapor.push(V(x, 61, z));
}

function ammonia(K) {
  const pal = K.pal, cx = -112, cz = -94, R = 15, a = 12, th = Math.asin(a / R);
  K.add(kcyl(a, a, 22, pal.concrete, { x: cx, y: 11, z: cz }, 40));
  K.add(P.mesh(new THREE.SphereGeometry(R, 40, 10, 0, Math.PI * 2, 0, th), pal.concrete, { x: cx, y: 22 + 6 - R, z: cz, cast: false, receive: false }));
  K.add(kbox(3, 24, 3, pal.galv, { x: -103.2, y: 12, z: -102.8 }));
  K.add(kbox(6, 5, 4, pal.wall, { x: -101, y: 2.5, z: -82 }));
  K.add(kbox(6, 0.2, 4, pal.roof, { x: -101, y: 5.1, z: -82 }));
}

function prilling(K) {
  const pal = K.pal;
  K.add(kbox(10, 50, 10, pal.concrete, { x: -90, y: 25, z: -100 }));
  K.add(kbox(8, 4.8, 8, pal.wall, { x: -90, y: 52.4, z: -100 }));
  K.add(kbox(8, 0.2, 8, pal.roof, { x: -90, y: 54.9, z: -100 }));
  K.anchors.beacons.push(V(-90, 55.3, -100));
}

function tower(K, x) {
  const g = K.pal.galv, z = LINE.z, hb = LINE.base / 2, hs = 0.6;
  const sx = [-1, 1];
  for (const i of sx) for (const j of sx) K.add(beam([x + i * hb, 0.45, z + j * hb], [x + i * hs, 27, z + j * hs], 0.35, g));
  K.add(kbox(1.2, 8, 1.2, g, { x, y: 31, z }));
  const half = y => hb + (hs - hb) * y / 27;
  for (const y of [9, 18, 27]) for (const [dx, dz, w, d] of [[0, 1, 1, 0], [0, -1, 1, 0], [1, 0, 0, 1], [-1, 0, 0, 1]]) {
    const hh = half(y);
    K.add(kbox(w ? 2 * hh : 0.3, 0.3, d ? 2 * hh : 0.3, g, { x: x + dx * hh, y, z: z + dz * hh }));
  }
  for (const [ax, az] of [[1, 0], [0, 1]]) for (const s of sx) for (let p = 0; p < 3; p++) {
    const y0 = p * 9, y1 = y0 + 9, h0 = half(y0), h1 = half(y1), pt = (y, h, t) => [x + (ax ? s * h : t * h), Math.max(y, 0.4), z + (az ? s * h : t * h)];
    K.add(beam(pt(y0, h0, -1), pt(y1, h1, 1), 0.3, g)); K.add(beam(pt(y0, h0, 1), pt(y1, h1, -1), 0.3, g));
  }
  K.add(kbox(0.4, 0.4, 8, g, { x, y: LINE.arms.y, z }));
}

let cableMat = null;
function cables(K) {
  cableMat = cableMat || new THREE.LineBasicMaterial({ color: '#2b2f33' });
  const pos = [], xs = [LINE.from, ...LINE.towers, GANTRY.x], ys = [LINE.arms.y, ...LINE.towers.map(() => LINE.arms.y), GANTRY.y];
  LINE.arms.dz.forEach(dz => {
    const z = LINE.z + dz;
    for (let s = 0; s < xs.length - 1; s++) for (let k = 0; k < 8; k++) {
      const pt = t => [xs[s] + (xs[s + 1] - xs[s]) * t, ys[s] + (ys[s + 1] - ys[s]) * t - LINE.sag * 4 * t * (1 - t), z];
      pos.push(...pt(k / 8), ...pt((k + 1) / 8));
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const l = new THREE.LineSegments(g, cableMat); l.frustumCulled = false; l.castShadow = l.receiveShadow = false; l.name = 'cabos';
  K.root.add(l);
}

const PARTS = {
  caldeiras: K => boilers(K),
  amonia: K => ammonia(K),
  prilling: K => prilling(K),
  linha: K => { for (const x of LINE.towers) tower(K, x); cables(K); },
};

export function buildBackPlant(scene) {
  const t0 = performance.now();
  const K = createBuilder(makePalette()), report = {};
  for (const [id, fn] of Object.entries(PARTS)) {
    const g = new THREE.Group(); g.name = id;
    const n0 = { base: K.layers.base.children.length, detalhe: K.layers.detalhe.children.length };
    fn(K, o => { g.add(o); return o; });
    const b = new THREE.Box3();
    for (const k of ['base', 'detalhe']) K.layers[k].children.slice(n0[k]).forEach(o => b.expandByObject(o));
    if (g.children.length) { g.updateMatrixWorld(true); b.expandByObject(g); K.add(g); }
    report[id] = { min: b.min.toArray(), max: b.max.toArray() };
  }
  K.root.name = 'fundoDoMapa';
  finishLayers(K, scene);
  scene.add(K.root);
  const buildMs = Math.round(performance.now() - t0);
  const life = buildLife(K, scene);
  function update(dt) {
    const low = isLowQuality();
    K.layers.detalhe.visible = !low; K.layers.vidaLonge.visible = !low;
    life.update(dt, low);
  }
  return { root: K.root, layers: K.layers, report, anchors: K.anchors, life, vehicles: [], smokes: [life.smokeInfo], buildMs, update };
}

function buildLife(K, scene) {
  const an = K.anchors;
  const beacons = createBeacons(an.beacons); K.layers.vidaLonge.add(beacons.mesh);
  const smoke = plumeEmitter(scene, 'lavador', 27);
  let acc = 0;
  return {
    beacons, smoke, smokeInfo: { get count() { return smoke.count; }, max: 27 },
    update(dt, low) {
      beacons.update(dt);
      acc += dt * 1.5;
      for (; acc >= 1; acc -= 1) { const p = an.vapor[0]; smoke.spawn(V(p.x + (Math.random() - 0.5) * 0.4, p.y, p.z + (Math.random() - 0.5) * 0.4), { vel: V(1.2, 1.8, 0.3), life: 15, size: 4, grow: 2.5, opacity: 0.5, color: '#c9ccd0' }); }
    },
  };
}
