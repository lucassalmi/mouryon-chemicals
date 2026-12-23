import * as THREE from 'three';
import * as P from './props.js';
import { createSmoke } from './smoke.js';
import { makePalette, createBuilder, finishLayers, isLowQuality, kbox, kcyl, meterUV, signAtlas, createBeacons } from './plantKit.js';
import { AREAS, SIGNS, TRACKS, GAUGE, STOP_X, WAGON, LOCO, WAGONS_B, PLATFORM, BOMBAS, SHUNT, TRACK_Y } from './phosPlantLayout.js';
import { trainMaterial, locoGeometry, wagonGeometry, lampGeometry } from './trainKit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, V, mid, fine, slab, dome, vessel, duct, dike } from './plantParts.js';

const AREA = id => AREAS.find(a => a.id === id);
const PY = Math.PI / 2;
const nosh = o => { o.castShadow = false; o.receiveShadow = false; return o; };

function rodMesh(a, b, r, mat, seg = 6) {
  const A = V(...a), B = V(...b), m = kcyl(r, r, A.distanceTo(B), mat, {}, seg);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}
function beamMesh(a, b, w, h, mat) {
  const A = V(...a), B = V(...b), m = kbox(w, h, A.distanceTo(B), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 0, 1), B.clone().sub(A).normalize());
  return m;
}

let trackMat = null;
function track() {
  if (trackMat) return trackMat;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#7d766c'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3000; i++) { g.fillStyle = i % 2 ? '#625c54' : '#948d82'; g.fillRect((i * 73) % 512, (i * 191) % 512, 2, 2); }
  g.fillStyle = '#4b3a2c'; for (let k = 0; k < 4; k++) g.fillRect(k * 128 + 40, 51, 48, 410);
  g.fillStyle = '#8a8f94'; for (const f of [0.5 - GAUGE / 6, 0.5 + GAUGE / 6]) g.fillRect(0, f * 512 - 6, 512, 12);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (trackMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, metalness: 0 }));
}

let gypsumMat = null;
function gypsum() {
  if (gypsumMat) return gypsumMat;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#d8d5cb'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) { g.fillStyle = i % 2 ? '#b9b6ab' : '#ece9df'; g.globalAlpha = 0.35; g.fillRect((i * 97) % 512, (i * 53) % 512, 3, 2); }
  g.globalAlpha = 0.25; g.fillStyle = '#9d9a8f'; for (let y = 20; y < 512; y += 64) g.fillRect(0, y, 512, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (gypsumMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, metalness: 0 }));
}

export function wagon(K, x, z) {
  K.add(P.mesh(wagonGeometry(K.pal), trainMaterial(), { x, z, cast: false, receive: false }));
}

function ferrovia(K) {
  const pal = K.pal, x0 = -130, x1 = STOP_X, len = x1 - x0;
  const geo = new THREE.PlaneGeometry(len, 3).rotateX(-PY), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 2.4);
  for (const t of Object.values(TRACKS)) K.add(nosh(P.mesh(geo.clone(), track(), { x: mid(x0, x1), y: TRACK_Y, z: t.z, cast: false, receive: false })));
  for (const t of Object.values(TRACKS)) {
    K.add(kbox(1, 1.2, 2.4, pal.red, { x: STOP_X + 0.5, y: 0.7, z: t.z }));
    for (const dz of [-0.7, 0.7]) fine(K, STOP_X, t.z, kcyl(0.2, 0.2, 0.4, pal.dark, { x: STOP_X - 0.2, y: 0.8, z: t.z + dz, rz: PY }, 10));
  }
  for (const x of WAGONS_B) wagon(K, x, TRACKS.B.z);
  const p = PLATFORM, pz = mid(p.z0, p.z1);
  K.add(kbox(p.x1 - p.x0, 0.15, p.z1 - p.z0, pal.grate, { x: mid(p.x0, p.x1), y: p.y, z: pz }));
  for (let x = p.x0; x <= p.x1 + 0.01; x += 5) for (const z of [p.z0 + 0.15, p.z1 - 0.15]) K.add(kbox(0.3, p.y, 0.3, pal.steel, { x, y: p.y / 2, z }));
  for (const [sx, dir] of [[p.x0, -1], [p.x1, 1]]) K.add(beamMesh([sx + dir * 0.2, 0.25, pz], [sx + dir * 2.6, p.y, pz], 0.9, 0.12, pal.steel));
  const rail = new THREE.Group();
  for (const z of [p.z0 + 0.05, p.z1 - 0.05]) {
    for (const h of [0.55, 1.1]) rail.add(kbox(p.x1 - p.x0, 0.04, 0.04, pal.yellow, { x: mid(p.x0, p.x1), y: p.y + h, z }));
    for (let x = p.x0; x <= p.x1 + 0.01; x += 5) rail.add(kbox(0.05, 1.1, 0.05, pal.yellow, { x, y: p.y + 0.55, z }));
  }
  fine(K, mid(p.x0, p.x1), pz, rail);
  for (const x of WAGONS_B) {
    const arm = new THREE.Group();
    arm.add(kbox(0.3, 1.2, 0.3, pal.acid, { x, y: p.y + 0.6, z: p.z1 - 0.3 }));
    arm.add(rodMesh([x, p.y + 1.2, p.z1 - 0.3], [x, WAGON.axisY + WAGON.tankR + 0.45, TRACKS.B.z], 0.1, pal.acid, 8));
    fine(K, x, pz, arm);
  }
  const b = BOMBAS, bx = mid(b.x0, b.x1), bz = mid(b.z0, b.z1);
  K.add(kbox(b.x1 - b.x0, 3.5, b.z1 - b.z0, pal.wall, { x: bx, y: 1.75, z: bz }));
  K.add(kbox(b.x1 - b.x0 + 0.4, 0.2, b.z1 - b.z0, pal.roof, { x: bx, y: 3.6, z: bz }));
}

function fosforico(K, ctx) {
  const pal = K.pal;
  slab(K, AREA('fosforico'));
  for (const z of [56, 68]) {
    K.add(kcyl(5, 5, 25, pal.concrete, { x: -120, y: G + 12.5, z }, 32));
    K.add(kcyl(0.3, 5, 1.5, pal.roof, { x: -120, y: G + 25.75, z }, 32));
    const l = new THREE.Group();
    for (const dz of [-0.22, 0.22]) l.add(kbox(0.05, 25, 0.05, pal.steel, { x: -114.8, y: G + 12.5, z: z + dz }));
    for (let y = 0.4; y < 25; y += 0.4) l.add(kbox(0.03, 0.03, 0.44, pal.steel, { x: -114.8, y: G + y, z }));
    fine(K, -120, z, l);
  }
  K.anchors.beacons.push(V(-120, 26.8, 56), V(-120, 26.8, 68));
  const a = [-114, 23, 62], b = [-104, 10, 60];
  K.add(beamMesh(a, b, 2.5, 2.5, pal.light));
  for (const t of [0.3, 0.7]) { const px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t, pz = a[2] + (b[2] - a[2]) * t; K.add(kbox(0.5, py - 1.3, 0.5, pal.steel, { x: px, y: (py - 1.3) / 2, z: pz })); }
  vessel(K, { x: -102, z: 60, r: 7, h: 9, mat: pal.plate, top: 'flat' });
  for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) fine(K, -102, 60, kbox(1, 1.5, 1, pal.blue, { x: -102 + dx, y: G + 9.75, z: 60 + dz }));
  const bx0 = -110, bx1 = -86, bz0 = 70, bz1 = 84, bz = mid(bz0, bz1);
  K.add(kbox(bx1 - bx0, 16, bz1 - bz0, pal.wall, { x: mid(bx0, bx1), y: G + 8, z: bz }));
  K.add(kbox(bx1 - bx0 + 0.4, 0.2, bz1 - bz0 + 0.2, pal.roof, { x: mid(bx0, bx1), y: G + 16.1, z: bz }));
  for (const z of [73, 81]) K.add(kbox(0.1, 5, 4, pal.dark, { x: bx1 + 0.03, y: G + 2.5, z }));
  K.add(kbox(0.06, 2, 12, pal.glass, { x: bx1 + 0.03, y: G + 10, z: bz }));
  for (const z of [54, 62]) {
    K.add(kcyl(2, 2, 14, pal.alu, { x: -90, y: G + 7, z }, 24));
    dome(K, -90, G + 14, z, 2, pal.alu, 0.3);
  }
  for (const x of [-124, -117]) {
    K.add(kcyl(3, 3, 8, pal.frp, { x, y: G + 4, z: 80 }, 24));
    dome(K, x, G + 8, 80, 3, pal.frp, 0.25);
  }
  dike(K, { x0: -128, x1: -113, z0: 76, z1: 84 }, 1);
  duct(K, [[-95, 8, 60], [-93.5, 8, 60], [-93.5, 8, 54], [-92, 8, 54]], 0.4, pal.dark);
  duct(K, [[-93.5, 8, 60], [-93.5, 8, 62], [-92, 8, 62]], 0.4, pal.dark);
  duct(K, [[-90, 14.9, 62], [-90, 16, 62], [-90, 16, 70]], 0.4, pal.dark);
}

function gesso(K) {
  const g = gypsum();
  const tier = (x0, x1, z0, z1, y0, y1) => {
    const w = x1 - x0, d = z1 - z0, geo = new THREE.BoxGeometry(w, y1 - y0, d), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * (w - 6) / w, p.getY(i), p.getZ(i) * (d - 6) / d);
    geo.computeVertexNormals(); meterUV(geo, 4);
    K.add(nosh(P.mesh(geo, g, { x: mid(x0, x1), y: mid(y0, y1), z: mid(z0, z1), cast: false, receive: false })));
  };
  tier(-128, -86, 92, 128, 0, 7.33);
  tier(-123, -91, 97, 123, 7.33, 14.67);
  tier(-118, -96, 102, 118, 14.67, 22);
  K.add(P.box(12, 0.02, 6, K.pal.water, { x: -107, y: 22.04, z: 110, cast: false }));
  duct(K, [[-86.3, 0.3, 110], [-89, 7.6, 110], [-91, 7.6, 110], [-94, 14.9, 110], [-96, 14.9, 110], [-99, 22.25, 110], [-101, 22.25, 110]], 0.25, K.pal.dark);
}

const PARTS = { ferrovia: K => ferrovia(K), fosforico: (K, add, ctx) => fosforico(K, ctx), gesso: K => gesso(K) };

function addSigns(K) {
  const list = SIGNS.filter(q => PARTS[q.part]);
  if (list.length) K.root.add(signAtlas(list));
}

function trainGroup(pal) {
  const vagao = wagonGeometry(pal);
  const partes = [locoGeometry(pal), ...[0.5, 1.5].map(n => vagao.clone().translate(-LOCO.len - WAGON.len * n, 0, 0))];
  const corpo = new THREE.Mesh(mergeGeometries(partes), trainMaterial()); corpo.name = 'trem-corpo';
  partes.forEach(g => g.dispose());
  const farois = new THREE.Mesh(lampGeometry(), new THREE.MeshBasicMaterial({ color: '#fff6d0', toneMapped: false })); farois.name = 'trem-farois';
  const group = new THREE.Group();
  for (const m of [corpo, farois]) { m.castShadow = m.receiveShadow = false; group.add(m); }
  return group;
}

const pick = w => w[0] + Math.random() * (w[1] - w[0]);

function createShunter(group, cfg, z) {
  const T = { lanes: cfg.lanes, cycles: 0, phase: 'wait', pose: { x: cfg.east[0], z, yaw: PY, visible: true, phase: 'wait' } };
  let x = cfg.east[0], v = 0, wait = pick(cfg.wait), leg = 0, moving = false;
  group.position.set(x, 0, z);
  const sync = () => { group.position.x = x; Object.assign(T.pose, { x, z, yaw: PY, phase: T.phase }); };
  T.update = dt => {
    if (!(dt > 0)) return;
    if (!moving) {
      wait -= dt;
      if (wait <= 0) { moving = true; T.phase = 'move'; }
      sync(); return;
    }
    const goal = cfg.east[leg ? 0 : 1], dir = Math.sign(goal - x), rem = Math.abs(goal - x);
    const target = Math.min(cfg.vmax, Math.sqrt(2 * cfg.accel * rem) + 0.05);
    v += Math.max(-cfg.accel * 1.6 * dt, Math.min(cfg.accel * dt, target - v));
    x += dir * v * dt;
    if (Math.abs(goal - x) < 0.02 || (goal - x) * dir < 0) { x = goal; v = 0; moving = false; T.phase = 'wait'; wait = pick(cfg.wait); if (leg) T.cycles++; leg ^= 1; }
    T.speed = v; sync();
  };
  T.speed = 0;
  return T;
}

export function buildPhosPlant(scene) {
  const t0 = performance.now();
  const K = createBuilder(makePalette()), ctx = { K }, report = {};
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
  K.root.name = 'ramalFosforico';
  finishLayers(K, scene);
  scene.add(K.root);
  const buildMs = Math.round(performance.now() - t0);
  const train = trainGroup(K.pal);
  K.layers.vidaLonge.add(train);
  const shunter = createShunter(train, SHUNT, TRACKS.A.z);
  const life = buildLife(K, scene, shunter);
  function update(dt) {
    const low = isLowQuality();
    K.layers.detalhe.visible = !low; K.layers.vidaLonge.visible = !low;
    shunter.update(dt);
    life.update(dt, low);
  }
  return { root: K.root, layers: K.layers, report, anchors: K.anchors, life, train: shunter, vehicles: [shunter], smokes: [life.smokeInfo], buildMs, update };
}

function buildLife(K, scene, shunter) {
  const vl = K.layers.vidaLonge;
  const beacons = createBeacons(K.anchors.beacons); vl.add(beacons.mesh);
  const smoke = createSmoke(scene, 20);
  let acc = 0;
  return {
    beacons, smoke, smokeInfo: { get count() { return smoke.count; }, max: 20 },
    update(dt, low) {
      smoke.mesh.visible = !low;
      beacons.update(dt);
      if (!low && dt > 0) {
        acc += dt * (shunter.speed > 0.05 ? 4 : 0.5);
        for (; acc >= 1; acc -= 1) smoke.spawn(V(shunter.pose.x + LOCO.chamine.x, LOCO.chamine.topo + 0.1, shunter.pose.z), { vel: V(0.2, 1.1, 0.1), life: 3, size: 0.8, grow: 3, opacity: 0.35, color: '#4a4a4a' });
      }
      smoke.update(dt);
    },
  };
}
