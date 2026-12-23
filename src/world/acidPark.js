import * as THREE from 'three';
import { MAT, paint } from './materials.js';
import * as P from './props.js';
import { boardTexture, EMBLEMA } from './letreiros.js';
import { chainLinkMaterial } from './factory.js';
import { buildTruck } from './trucks.js';
import { plumeEmitter } from './plumes.js';
import { createRouteTruck } from './routeTruck.js';
import { makePalette, createBuilder, finishLayers, isLowQuality, kbox, kcyl, signAtlas, placardAtlas, createBeltMaterial, buildRack, createBeacons, createFlame } from './plantKit.js';
import { STREETS, FENCE, ITEMS, POSTS, AREAS, SIGNS, CONVEYOR, RACK, FARM, BAYS, TRUCK } from './acidParkLayout.js';
import { G, V, mid, fine, slab, dome, vessel, hvessel, saddles, ladder, ringPlatform, boxPlatform, duct, dike, band } from './plantParts.js';
import { suave } from '../engine/tempo.js';

const AREA = id => AREAS.find(a => a.id === id);

const FENCE_Z = FENCE.z;
const GATE = FENCE.gate;

const PARTS = {
  ruas: (K, add) => roads(add, K.pal),
  armazens: (K, add, ctx) => {
    const net = chainLinkMaterial();
    yardFence(add, net);
    ctx.barrier = gate(add, ctx.K.root);
    guardHouse(add, mid(ITEMS.A.x0, ITEMS.A.x1), mid(ITEMS.A.z0, ITEMS.A.z1));
    ibcBund(add, mid(ITEMS.C.x0, ITEMS.C.x1), mid(ITEMS.C.z0, ITEMS.C.z1));
    containerAndPallets(add, ITEMS.D.x0);
    cylinderShelter(add, mid(ITEMS.E.x0, ITEMS.E.x1), mid(ITEMS.E.z0, ITEMS.E.z1), net);
    skip(add, mid(ITEMS.F.x0, ITEMS.F.x1), mid(ITEMS.F.z0, ITEMS.F.z1));
    eyeWash(add, mid(ITEMS.G.x0, ITEMS.G.x1), mid(ITEMS.G.z0, ITEMS.G.z1));
    yardMarkings(add, K.pal);
    for (const [x, z] of POSTS) lamp(add, x, z);
  },
  sulfurico: (K, add, ctx) => sulfuricPlant(K, ctx),
  enxofre: K => sulfurShed(K),
  esteira: (K, add, ctx) => conveyor(K, ctx),
  hcl: (K, add, ctx) => hclUnit(K, ctx),
  rack: K => rackPart(K),
  esquina: K => K.add(kbox(3.8, 0.02, 3.8, K.pal.asphalt, { x: 51.4, y: 0.016, z: 69.2 })),
  tanques: (K, add, ctx) => tankFarm(K, ctx),
  carga: (K, add, ctx) => loadingStation(K, ctx),
  lavador: (K, add, ctx) => scrubberFlare(K, ctx),
  ete: (K, add, ctx) => wwtp(K, ctx),
  lab: (K, add, ctx) => labFire(K, ctx),
};

export function buildAcidPark(scene, assets) {
  const t0 = performance.now();
  const K = createBuilder(makePalette()), ctx = { K, barrier: null, placards: [], updaters: [] }, report = {};
  for (const [id, fn] of Object.entries(PARTS)) {
    const g = new THREE.Group(); g.name = id;
    const n0 = { base: K.layers.base.children.length, detalhe: K.layers.detalhe.children.length };
    fn(K, o => { g.add(o); return o; }, ctx);
    const b = new THREE.Box3();
    for (const k of ['base', 'detalhe']) K.layers[k].children.slice(n0[k]).forEach(o => b.expandByObject(o));
    if (g.children.length) { g.updateMatrixWorld(true); b.expandByObject(g); K.add(g); }
    report[id] = { min: b.min.toArray(), max: b.max.toArray() };
  }
  ctx.barrier.arm.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  addSigns(K);
  if (ctx.placards.length) K.root.add(placardAtlas(ctx.placards));
  K.root.name = 'parqueQuimico';
  finishLayers(K, scene);
  scene.add(K.root);
  const life = buildLife(K, ctx, scene);
  const barrier = ctx.barrier;
  barrier.want = 0; barrier.aberta = () => barrier.arm.rotation.z / 1.35;
  const tStatic = performance.now(), arm = ctx.arm, UP = -0.4, DOWN_S = 8;
  const truck = createRouteTruck(buildTruck({ code: 'H2SO4', risco: '80', onu: '1830', nome: 'Ácido sulfúrico 98%', visual: 'semiQuimitek' }, assets), {
    route: TRUCK.route, radius: TRUCK.radius, vmax: TRUCK.vmax, accel: TRUCK.accel, stop: TRUCK.stop, hidden: TRUCK.hidden,
    lanes: [STREETS.R1, { ...STREETS.R2, x1: 131 }, AREA('carga'), { x0: 49.5, x1: 53.7, z0: 66.8, z1: 71.2 }],
    onWait: (t, total) => { const k = Math.min(1, t / DOWN_S, (total - t) / DOWN_S), e = k * k * (3 - 2 * k); arm.rotation.x = UP * (1 - e); },
  });
  K.root.add(truck.root);

  function update(dt) {
    const low = isLowQuality();
    K.layers.detalhe.visible = !low; K.layers.vidaLonge.visible = !low;
    barrier.arm.rotation.z += ((barrier.want ? 1.35 : 0) - barrier.arm.rotation.z) * suave(1.5, dt);
    for (const u of ctx.updaters) u(dt, low);
    life.update(dt, low);
    truck.update(dt);
  }
  return { root: K.root, layers: K.layers, report, anchors: K.anchors, life, truck, vehicles: [truck], barrier, buildMs: Math.round(tStatic - t0), truckMs: Math.round(performance.now() - tStatic), update };
}

function roads(add, pal) {
  const { R1, R2 } = STREETS, asphalt = pal.asphalt;
  add(P.box(R1.x1 - R1.x0, 0.02, R1.z1 - R1.z0, asphalt, { x: mid(R1.x0, R1.x1), y: 0.01, z: mid(R1.z0, R1.z1), cast: false }));
  add(P.box(R2.x1 - R2.x0, 0.02, R2.z1 - R2.z0, asphalt, { x: mid(R2.x0, R2.x1), y: 0.012, z: mid(R2.z0, R2.z1), cast: false }));
  for (let z = 30; z < 124; z += 6) if (z < 69 || z > 82) add(P.box(0.15, 0.025, 3, MAT.white, { x: 45, y: 0.022, z, cast: false }));
  for (let x = -40; x < 126; x += 6) if (x < 39 || x > 51) add(P.box(3, 0.025, 0.15, MAT.white, { x, y: 0.024, z: 75.5, cast: false }));
}

function yardFence(add, mat) {
  for (const [a, b] of [[FENCE.x0, GATE[0]], [GATE[1], FENCE.x1]]) {
    const w = b - a, cx = (a + b) / 2;
    const net = new THREE.PlaneGeometry(w, 3.05);
    net.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v * (i % 2 ? 3.05 : w) / 0.6; });
    add(P.mesh(net, mat, { x: cx, y: 1.555, z: FENCE_Z, cast: false }));
    for (const y of [0.06, 3.1]) add(P.box(w, 0.06, 0.06, MAT.galvanized, { x: cx, y, z: FENCE_Z, cast: false }));
    for (let x = a; x <= b + 0.01; x += 3) add(P.cyl(0.04, 0.04, 3.3, MAT.galvanized, { x: Math.min(x, b), y: 1.65, z: FENCE_Z }, 8));
  }
  for (const x of GATE) add(P.cyl(0.08, 0.08, 3.4, MAT.galvanized, { x, y: 1.7, z: FENCE_Z }, 10));
}

function gate(add, root) {
  add(P.box(0.4, 1.05, 0.4, MAT.safetyYellow, { x: ITEMS.B.x, y: 0.525, z: FENCE_Z + 0.5 }));
  const arm = new THREE.Group(); arm.position.set(ITEMS.B.x, 0.95, FENCE_Z + 0.5); root.add(arm);
  arm.add(P.box(7.4, 0.1, 0.1, MAT.chainZebra, { x: 3.8 }));
  add(P.box(0.15, 0.9, 0.15, MAT.galvanized, { x: 13.7, y: 0.45, z: FENCE_Z + 0.5 }));
  return { arm };
}

function flatRoofTrim(add, x, z, w, d, top) {
  for (const s of [-1, 1]) {
    add(P.box(w + 0.04, 0.12, 0.04, MAT.galvanized, { x, y: top - 0.04, z: z + s * d / 2, cast: false }));
    add(P.box(0.04, 0.12, d - 0.04, MAT.galvanized, { x: x + s * w / 2, y: top - 0.04, z, cast: false }));
  }
  add(P.box(w, 0.12, 0.16, MAT.galvanized, { x, y: top - 0.17, z: z + d / 2 + 0.09, cast: false }));
}

function guardHouse(add, x, z) {
  const wall = paint('#e3e6e8', 0.6, 0), glass = paint('#bcd8ea', 0.15, 0.3, { emissive: '#8fb4d0', emissiveIntensity: 0.35 });
  const g = P.group(P.box(3, 2.8, 3, wall, { y: 1.4 }), P.box(3.4, 0.15, 3.4, MAT.darkSteel, { y: 2.875 }),
    P.box(0.03, 1.0, 2.0, glass, { x: 1.52, y: 1.6 }), P.box(2.0, 1.0, 0.03, glass, { y: 1.6, z: -1.52 }),
    P.box(0.9, 2.1, 0.03, MAT.darkSteel, { x: -0.7, y: 1.05, z: 1.52 }));
  const sign = P.makeSign(boardTexture('PORTARIA 2', null, { w: 1024, h: 200, emblem: EMBLEMA.guarita }), 2.4, 0.47, { glow: 0.35 });
  sign.position.set(0, 2.45, -1.53); sign.rotation.y = Math.PI; g.add(sign);
  flatRoofTrim(o => g.add(o), 0, 0, 3.4, 3.4, 2.95);
  g.position.set(x, 0, z); add(g);
}

function ibcBund(add, cx, cz) {
  const W = 11, D = 3.4;
  add(P.box(W, 0.04, D, MAT.concrete, { x: cx, y: 0.02, z: cz, cast: false }));
  for (const s of [-1, 1]) {
    add(P.box(W, 0.3, 0.15, MAT.concreteWall, { x: cx, y: 0.15, z: cz + s * (D / 2 - 0.075) }));
    add(P.box(0.15, 0.3, D - 0.3, MAT.concreteWall, { x: cx + s * (W / 2 - 0.075), y: 0.15, z: cz }));
  }
  const tote = paint('#e9ead8', 0.35, 0);
  for (let i = 0; i < 6; i++) {
    const x = cx - W / 2 + 1.0 + i * 1.4, y0 = 0.04;
    add(P.box(1.2, 0.15, 1.0, MAT.darkSteel, { x, y: y0 + 0.075, z: cz }));
    add(P.box(1.1, 0.98, 0.9, tote, { x, y: y0 + 0.15 + 0.49, z: cz }));
    for (const dx of [-0.58, 0.58]) for (const dz of [-0.48, 0.48]) add(P.box(0.04, 1.0, 0.04, MAT.galvanized, { x: x + dx, y: y0 + 0.15 + 0.5, z: cz + dz }));
    for (const yy of [0.5, 1.0]) for (const dz of [-0.48, 0.48]) add(P.box(1.2, 0.03, 0.03, MAT.galvanized, { x, y: y0 + 0.15 + yy, z: cz + dz }));
    add(P.cyl(0.08, 0.08, 0.05, MAT.blackPlastic, { x, y: y0 + 1.155, z: cz }, 10));
  }
  const px = cx + W / 2 - 1.3, drum = new THREE.CylinderGeometry(0.29, 0.29, 0.88, 16), mats = [paint('#1f5fae', 0.5, 0.3), paint('#2b2d30', 0.5, 0.3)];
  add(P.box(1.2, 0.135, 1.2, MAT.wood, { x: px, y: 0.04 + 0.0675, z: cz }));
  [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].forEach(([dx, dz], i) => add(P.mesh(drum, mats[i % 2], { x: px + dx, y: 0.175 + 0.44, z: cz + dz })));
}

function containerAndPallets(add, x0) {
  const red = paint('#9b3426', 0.6, 0.4);
  add(P.box(6.06, 2.59, 2.44, red, { x: x0 + 3.1, y: 1.295, z: 37.6 }));
  for (let x = -2.8; x <= 2.81; x += 0.4) for (const s of [-1, 1]) add(P.box(0.12, 2.4, 0.04, red, { x: x0 + 3.1 + x, y: 1.295, z: 37.6 + s * 1.235 }));
  for (const [dx, n] of [[8.3, 8], [9.9, 5], [11.5, 10], [13.1, 3]]) for (let i = 0; i < n; i++)
    add(P.box(1.2, 0.135, 1.0, MAT.wood, { x: x0 + dx, y: 0.0675 + i * 0.14, z: 37.2 }));
}

function cylinderShelter(add, cx, cz, net) {
  const W = 5, D = 7, H = 2.6;
  add(P.box(W, 0.12, D, MAT.concrete, { x: cx, y: 0.06, z: cz, cast: false }));
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) add(P.box(0.1, H, 0.1, MAT.galvanized, { x: cx + dx * (W / 2 - 0.05), y: H / 2, z: cz + dz * (D / 2 - 0.05) }));
  add(P.box(W + 0.4, 0.08, D + 0.4, MAT.steelGrey, { x: cx, y: H + 0.04, z: cz }));
  flatRoofTrim(add, cx, cz, W + 0.4, D + 0.4, H + 0.1);
  for (const s of [-1, 1]) add(P.mesh(new THREE.PlaneGeometry(D - 0.1, H - 0.2), net, { x: cx + s * (W / 2 - 0.05), y: 0.12 + (H - 0.2) / 2, z: cz, ry: Math.PI / 2, cast: false }));
  const cols = [paint('#2f7d4f', 0.5, 0.3), paint('#7a7f84', 0.5, 0.3), paint('#c41e24', 0.5, 0.3)];
  const top = new THREE.SphereGeometry(0.115, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const x = cx + W / 2 - 0.4, z = cz - D / 2 + 0.75 + i * 0.5, m = cols[i % 3];
    add(P.cyl(0.115, 0.115, 1.38, m, { x, y: 0.12 + 0.69, z }, 12));
    add(P.mesh(top, m, { x, y: 1.5, z }));
    add(P.cyl(0.03, 0.03, 0.12, MAT.darkSteel, { x, y: 1.66, z }, 8));
  }
  add(P.box(0.03, 0.03, D - 0.6, MAT.darkSteel, { x: cx + W / 2 - 0.27, y: 1.1, z: cz }));
  const sign = P.makeSign(boardTexture('GASES', null, { w: 1024, h: 200, emblem: EMBLEMA.almoxarifado }), 2.2, 0.43, { glow: 0.3 });
  sign.position.set(cx, H - 0.35, cz - D / 2 - 0.02); sign.rotation.y = Math.PI; add(sign);
}

function skip(add, cx, cz) {
  const m = paint('#e0a400', 0.6, 0.3);
  add(P.box(1.7, 0.08, 2.0, m, { x: cx, y: 0.1, z: cz }));
  for (const k of [-1, 1]) add(P.box(0.14, 0.07, 2.4, paint('#2b2d30', 0.9, 0), { x: cx + k * 0.6, y: 0.035, z: cz }));
  for (const s of [-1, 1]) add(P.box(0.06, 1.2, 2.6, m, { x: cx + s * 0.9, y: 0.66, z: cz, rz: -s * 0.12 }));
  for (const s of [-1, 1]) add(P.box(1.9, 1.2, 0.06, m, { x: cx, y: 0.66, z: cz + s * 1.15, rx: s * 0.28 }));
  add(P.box(1.6, 0.3, 1.9, paint('#2b2d30', 0.9, 0), { x: cx, y: 0.3, z: cz }));
}

function eyeWash(add, x, z) {
  const s = P.makeShower(); s.group.position.set(x, 0, z); s.group.rotation.y = Math.PI; add(s.group);
}

function yardMarkings(add, pal) {
  const y = pal.stripe, H = ITEMS.H;
  for (const z of [H.z0, H.z1]) add(P.box(H.x1 - H.x0, 0.004, 0.15, y, { x: mid(H.x0, H.x1), y: 0.004, z, cast: false }));
  for (const x of [H.x0, H.x1]) add(P.box(0.15, 0.004, H.z1 - H.z0, y, { x, y: 0.004, z: mid(H.z0, H.z1), cast: false }));
  for (let i = 0; i < 6; i++) add(P.box(0.5, 0.004, 3.2, MAT.white, { x: GATE[0] + 1.2 + i * 1.1, y: 0.006, z: 37.45, cast: false }));
}

function lamp(add, x, z) {
  add(P.group(P.cyl(0.08, 0.12, 8, MAT.galvanized, { y: 4 }), P.box(1.2, 0.08, 0.08, MAT.galvanized, { y: 7.9, x: 0.5 }),
    P.box(0.5, 0.12, 0.25, MAT.darkSteel, { y: 7.85, x: 1.05 }), P.box(0.44, 0.02, 0.2, paint('#ffffff', 0.5, 0, { emissive: '#fff6e2', emissiveIntensity: 1.2 }), { y: 7.78, x: 1.05, cast: false })).translateX(x).translateZ(z));
}


function addSigns(K) {
  const list = SIGNS.filter(q => PARTS[q.part]);
  if (!list.length) return;
  K.root.add(signAtlas(list));
  for (const q of list) if (q.y < 5) for (const dx of [-q.w / 2 + 0.4, q.w / 2 - 0.4]) K.add(kbox(0.15, q.y - q.w / 16, 0.15, K.pal.galv, { x: q.x + dx, y: (q.y - q.w / 16) / 2, z: q.z + 0.15 }));
}

function placard(ctx, risco, onu, x, y, z) { ctx.placards.push({ risco, onu, x, y, z, ry: Math.PI }); }

function sulfuricPlant(K, ctx) {
  const pal = K.pal, a = AREA('sulfurico');
  slab(K, a);
  K.add(kbox(10, 1.5, 6, pal.concrete, { x: -4, y: G + 0.75, z: 87 }));
  K.add(kbox(9.4, 0.08, 5.4, pal.grate, { x: -4, y: G + 1.54, z: 87 }));
  vessel(K, { x: -5, z: 95, r: 2.5, h: 5, mat: pal.dark });
  band(K, -5, 95, G + 2.5, 2.5, 0.6, pal.sulfur);
  ladder(K, { x: -5, z: 92.3, y1: G + 5, cage: false });
  hvessel(K, { x: 10, y: 3.15, z: 88, r: 2, len: 12, mat: pal.dark });
  saddles(K, [5, 10, 15], 88, 1.4, 2, pal.concrete);
  for (const dz of [-0.9, 0, 0.9]) fine(K, 3.5, 88, kcyl(0.3, 0.3, 0.8, pal.steel, { x: 3.2, y: 3.15, z: 88 + dz, rz: Math.PI / 2 }, 10));
  hvessel(K, { x: 24, y: 3.0, z: 88, r: 1.8, len: 8, mat: pal.plate });
  saddles(K, [21, 27], 88, 1.3, 1.8, pal.concrete);
  hvessel(K, { x: 24, y: 5.4, z: 88, r: 0.8, len: 6, mat: pal.plate });
  for (const x of [22.5, 25.5]) K.add(kbox(0.5, 0.5, 0.7, pal.steel, { x, y: 4.85, z: 88 }));
  fine(K, 26.5, 88, kcyl(0.1, 0.1, 0.8, pal.red, { x: 26.5, y: 6.7, z: 88 }, 8));
  duct(K, [[16, 3.15, 88], [20, 3.15, 88]], 0.9, pal.dark);
  K.add(kbox(8, 5, 6, pal.wall, { x: -5, y: G + 2.5, z: 113 }));
  K.add(kbox(8.4, 0.2, 6.4, pal.roof, { x: -5, y: G + 5.1, z: 113 }));
  fine(K, -5, 110, kbox(2, 3, 0.1, pal.dark, { x: -5, y: G + 1.5, z: 109.95 }));
  duct(K, [[-1, 4, 113], [2, 4, 113], [2, 4, 88], [3.2, 3.15, 88]], 0.6, pal.dark);
  vessel(K, { x: 10, z: 104, r: 3.5, h: 14, mat: pal.plate });
  for (const y of [3.5, 6.5, 9.5, 12.5]) K.add(kcyl(3.6, 3.6, 0.5, pal.dark, { x: 10, y: G + y, z: 104 }, 28));
  ladder(K, { x: 10, z: 100.1, y1: G + 14 });
  for (const y of [7, 13.9]) ringPlatform(K, { x: 10, y: G + y, z: 104, r: 3.5 });
  for (const z of [100, 108]) { vessel(K, { x: 18, z, r: 1.5, h: 8, mat: pal.plate }); ladder(K, { x: 18, z: z - 1.7, y1: G + 8, cage: false }); }
  for (const x of [26, 32]) { vessel(K, { x, z: 104, r: 2.2, h: 20, mat: pal.light }); ladder(K, { x, z: 104 - 2.4, y1: G + 20 }); ringPlatform(K, { x, y: G + 19.5, z: 104, r: 2.2 }); }
  duct(K, [[13.5, 6, 104], [23.8, 6, 104]], 0.6, pal.dark);
  for (const z of [101.4, 106.6]) duct(K, [[18, 6, 104], [18, 6, z]], 0.4, pal.dark);
  duct(K, [[28.2, 12, 104], [29.8, 12, 104]], 0.6, pal.dark);
  duct(K, [[32, 18, 106.2], [32, 18, 117]], 0.6, pal.dark);
  K.add(kcyl(0.9, 1.1, 34.85, pal.steel, { x: 32, y: G + 34.85 / 2, z: 118 }, 20));
  K.add(kcyl(1.2, 0.9, 0.4, pal.steel, { x: 32, y: 35.2, z: 118 }, 20));
  ringPlatform(K, { x: 32, y: 30, z: 118, r: 1.0, w: 0.8 });
  ladder(K, { x: 32, z: 116.8, y1: 30 });
  K.anchors.vapor.push(V(32, 35.4, 118)); K.anchors.beacons.push(V(32, 36, 118));
  dike(K, { x0: 2, x1: 20, z0: 116, z1: 125 });
  for (const x of [6, 16]) {
    vessel(K, { x, z: 120, r: 3, h: 6, mat: pal.tankAcid });
    band(K, x, 120, G + 3, 3, 0.5, pal.acid);
    ladder(K, { x, z: 116.7, y1: G + 6, cage: false });
    placard(ctx, '80', '1830', x, 2.4, 116.96);
  }
}

function sulfurShed(K) {
  const pal = K.pal, a = AREA('enxofre');
  slab(K, a);
  const x0 = -40, x1 = -16, zF = 82.2, zM = 97, zB = 111.7, ridge = 9.8, ew = 8;
  for (let x = x0; x <= x1 + 0.1; x += 6) {
    for (const [z, h] of [[zF, ew], [zM, ridge], [zB, ew]]) K.add(kbox(0.35, h - G, 0.35, pal.blue, { x, y: G + (h - G) / 2, z }));
  }
  for (const [z, h] of [[zF, ew], [zM, ridge], [zB, ew]]) K.add(kbox(x1 - x0 + 0.4, 0.35, 0.3, pal.blue, { x: mid(x0, x1), y: h - 0.2, z }));
  K.add(kbox(x1 - x0, ew, 0.3, pal.wall, { x: mid(x0, x1), y: G + ew / 2, z: 111.85 }));
  const run = zM - zF, ang = Math.atan2(ridge - ew, run), len = Math.hypot(run, ridge - ew) + 0.2;
  for (const [s, z] of [[-1, mid(zF, zM)], [1, mid(zM, zB)]]) {
    const roof = P.makeCorrugatedRoof(x1 - x0 + 0.8, len, 20); roof.material = pal.roof;
    const g = new THREE.Group(); g.add(roof); g.position.set(mid(x0, x1), mid(ew, ridge) + 0.1 - 0.1 * Math.sin(ang), z + s * 0.1 * Math.cos(ang)); g.rotation.x = s * ang; K.add(g);
    K.add(kbox(x1 - x0 + 0.9, 0.06, 0.5, pal.dark, { x: mid(x0, x1), y: ridge + 0.1 - 0.23 * Math.sin(ang) + 0.07, z: zM + s * 0.23 * Math.cos(ang), rx: s * ang }));
  }
  const prof = [[0, 6], [1.5, 5.6], [3, 4.6], [5, 2.9], [7, 1.2], [8, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(prof, 32); geo.scale(1, 1, 11 / 8);
  const pile = P.mesh(geo, pal.sulfur, { x: -28, y: G, z: 97, cast: false, receive: false }); K.add(pile);
}

function conveyor(K, ctx) {
  const pal = K.pal, [ax, ay, az] = CONVEYOR.a, [bx, by, bz] = CONVEYOR.b, dx = bx - ax, dy = by - ay, dz = bz - az;
  const hor = Math.hypot(dx, dz), L = Math.hypot(hor, dy), yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, hor);
  const place = (g, t = 0.5) => { g.rotation.order = 'YXZ'; g.rotation.set(pitch, yaw, 0); g.position.set(ax + dx * t, ay + dy * t, az + dz * t); return g; };
  const truss = place(new THREE.Group());
  truss.add(kbox(1.2, 0.15, L, pal.galv, { y: -0.45 }), ...[-0.55, 0.55].map(x => kbox(0.1, 0.5, L, pal.galv, { x, y: -0.15 })));
  K.add(truss);
  for (const t of [0.3, 0.7]) { const yy = ay + dy * t - 0.5; for (const sx of [-0.5, 0.5]) K.add(kbox(0.15, yy, 0.15, pal.galv, { x: ax + dx * t + sx * Math.cos(yaw), y: yy / 2, z: az + dz * t - sx * Math.sin(yaw) })); }
  K.add(kbox(2, 1.5, 2, pal.dark, { x: bx, y: by - 0.1, z: bz }));
  K.add(kbox(1, 2.5, 1, pal.dark, { x: bx, y: 2.9, z: bz }));
  K.add(kbox(2.4, 0.9, 1.6, pal.dark, { x: ax - 1.6, y: 0.6, z: az }));
  const beltMat = createBeltMaterial(), beltG = place(new THREE.Group());
  const belt = kbox(0.9, 0.06, L, beltMat, { y: -0.3 }); beltG.add(belt); K.root.add(beltG);
  const n = Math.floor(L / CONVEYOR.rollerStep), rollers = new THREE.InstancedMesh(new THREE.CylinderGeometry(CONVEYOR.rollerR, CONVEYOR.rollerR, 0.9, 8), pal.steel, n);
  rollers.castShadow = rollers.receiveShadow = false; rollers.frustumCulled = false;
  const rollG = place(new THREE.Group()); rollG.add(rollers); K.layers.vidaLonge.add(rollG);
  const m = new THREE.Matrix4(), qa = new THREE.Quaternion(), qz = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2), ax3 = V(1, 0, 0);
  let ang = 0;
  const spin = () => { for (let i = 0; i < n; i++) rollers.setMatrixAt(i, m.compose(V(0, -0.4, -L / 2 + CONVEYOR.rollerStep * (i + 0.5)), qa.setFromAxisAngle(ax3, ang).multiply(qz), V(1, 1, 1))); rollers.instanceMatrix.needsUpdate = true; };
  spin();
  ctx.updaters.push((dt, low) => {
    if (dt <= 0) return;
    beltMat.map.offset.y -= CONVEYOR.speed * dt / 2;
    if (!low) { ang += CONVEYOR.speed / CONVEYOR.rollerR * dt; spin(); }
  });
}

function stair(K, { x0, z0, x1, z1, y0, y1, w = 0.9 }) {
  const dx = x1 - x0, dz = z1 - z0, run = Math.hypot(dx, dz), rise = y1 - y0, n = Math.round(rise / 0.2), sl = Math.hypot(run, rise), th = -Math.atan2(rise, run);
  const g = new THREE.Group(); g.position.set(x0, y0, z0); g.rotation.y = Math.atan2(dx, dz);
  const pal = K.pal, m = Math.ceil(run / 2.5);
  for (let i = 0; i < n; i++) g.add(kbox(w, 0.04, 0.28, pal.grate, { y: (i + 1) * rise / n - 0.02, z: (i + 0.5) * run / n }));
  for (const s of [-1, 1]) {
    g.add(kbox(0.06, 0.25, sl, pal.steel, { x: s * w / 2, y: rise / 2, z: run / 2, rx: th }));
    g.add(kbox(0.04, 0.04, sl, pal.yellow, { x: s * w / 2, y: rise / 2 + 1.0, z: run / 2, rx: th }));
    for (let k = 0; k <= m; k++) g.add(kbox(0.04, 1.0, 0.04, pal.yellow, { x: s * w / 2, y: k / m * rise + 0.5, z: k / m * run }));
  }
  return fine(K, x0, z0, g);
}

function hclUnit(K, ctx) {
  const pal = K.pal, a = AREA('hcl'), X0 = 18, X1 = 34, XM = 26, Z0 = 53.2, Z1 = 62.8, ZC = 58;
  slab(K, a);
  for (const x of [X0, XM, X1]) for (const z of [Z0, Z1]) K.add(kbox(0.35, 19 - G, 0.35, pal.blue, { x, y: G + (19 - G) / 2, z }));
  for (const y of [6, 12, 18]) {
    boxPlatform(K, { x: XM, y, z: ZC, w: 16, d: 10 });
    for (const z of [Z0, Z1]) K.add(kbox(16, 0.3, 0.25, pal.blue, { x: XM, y: y - 0.2, z }));
    for (const x of [X0, XM, X1]) K.add(kbox(0.25, 0.3, 9.6, pal.blue, { x, y: y - 0.2, z: ZC }));
  }
  for (const [ya, yb] of [[G, 6], [6, 12], [12, 18]]) for (const [xa, xb] of [[X0, XM], [XM, X1]]) {
    const len = Math.hypot(xb - xa, yb - ya), ang = Math.atan2(yb - ya, xb - xa);
    for (const s of [1, -1]) K.add(kbox(len, 0.12, 0.12, pal.blue, { x: mid(xa, xb), y: mid(ya, yb), z: Z0, rz: s * ang }));
  }
  K.add(kbox(9.4, 1.3, 0.08, pal.dark, { x: XM, y: 14, z: 53.0 }));
  stair(K, { x0: 18.4, z0: 52.55, x1: 26.2, z1: 52.55, y0: G, y1: 6 });
  stair(K, { x0: 26.2, z0: 52.55, x1: 34, z1: 52.55, y0: 6, y1: 12 });
  stair(K, { x0: 34.6, z0: 53.4, x1: 34.6, z1: 61.4, y0: 12, y1: 18 });
  for (const x of [22, 27]) { vessel(K, { x, z: ZC, r: 1.2, h: 7, mat: pal.dark }); fine(K, x, ZC, kcyl(0.4, 0.4, 0.1, pal.steel, { x, y: G + 7.45, z: ZC }, 12)); }
  duct(K, [[22, 7.8, ZC], [27, 7.8, ZC]], 0.2, pal.steel);
  duct(K, [[27, 7.8, ZC], [27, 7.8, 54], [15, 7.8, 54], [15, 6.2, 54]], 0.2, pal.steel);
  for (const [tx, r, h] of [[0, 1.4, 30], [6, 1.2, 26], [11, 1.0, 24]]) {
    vessel(K, { x: tx, z: ZC, r, h, mat: pal.alu });
    const lv = []; for (let y = 6; y < h - 2.5; y += 6) lv.push(y); lv.push(h - 1);
    for (const y of lv) ringPlatform(K, { x: tx, y: G + y, z: ZC, r, w: 1 });
    ladder(K, { x: tx, z: ZC - r - 0.25, y1: G + h - 1 });
    for (const y of [4, 10]) fine(K, tx, ZC, kcyl(0.4, 0.4, 0.25, pal.steel, { x: tx - 0.7, y: G + y, z: ZC - Math.sqrt(r * r - 0.49) - 0.1, rx: Math.PI / 2 }, 14));
    const zr = ZC - r - 2.6;
    hvessel(K, { x: tx, y: 1.7, z: zr, r: 0.8, len: 2.5, mat: pal.plate });
    saddles(K, [tx - 0.8, tx + 0.8], zr, 0.95, 0.8, pal.concrete);
    duct(K, [[tx + 0.7, 1.7, ZC - r + 0.3], [tx + 0.7, 1.7, zr + 0.4]], 0.15, pal.acid);
    const zc = ZC + r + 1.9, yc = G + h - 0.8, yt = G + h + 0.55;
    hvessel(K, { x: tx, y: yc, z: zc, r: 0.6, len: 3, mat: pal.inox });
    for (const s of [-1, 1]) K.add(kbox(0.15, 0.15, zc - ZC, pal.steel, { x: tx + s, y: yc - 0.7, z: mid(ZC, zc) }));
    duct(K, [[tx, G + h + 0.2, ZC], [tx, yt, ZC], [tx, yt, zc], [tx, yc, zc]], 0.18, pal.steel);
    fine(K, tx, zc, kcyl(0.3, 0.3, 0.1, pal.steel, { x: tx, y: yt - 0.3, z: ZC + r + 0.4 }, 12));
    K.anchors.beacons.push(V(tx + 0.9, G + h + 0.7, ZC));
  }
  vessel(K, { x: 15, z: 54, r: 0.8, h: 6, mat: pal.frp });
  ladder(K, { x: 15, z: 54 - 0.8 - 0.25, y1: G + 6, cage: false });
  vessel(K, { x: 34, z: 64.5, r: 1, h: 10, mat: pal.frp });
  K.add(kcyl(0.3, 0.3, 3.8, pal.frp, { x: 34, y: 12.1, z: 64.5 }, 12));
  ladder(K, { x: 34, z: 64.5 - 1 - 0.25, y1: G + 10, cage: false });
  dike(K, { x0: -16, x1: -3, z0: 51, z1: 65 });
  for (const [x, z] of [[-12.5, 54.5], [-12.5, 61.5], [-6.5, 58]]) {
    vessel(K, { x, z, r: 2.5, h: 6, mat: pal.frp });
    ladder(K, { x: x + 1.5, z: z - 2.2, y1: G + 6, cage: false });
  }
  for (const [x, z] of [[-12.5, 54.5], [-6.5, 58]]) placard(ctx, '80', '1789', x, 2.4, z - 2.54);
}

function rackPart(K) {
  buildRack(K, RACK.runs, [STREETS.R1, STREETS.R2, { x0: 50, x1: 52, z0: 67, z1: 70 }]);
  for (const z of [67.75, 69.25]) K.add(kbox(0.25, 6.35, 0.25, K.pal.steel, { x: 55.5, y: 3.175, z }));
  K.add(kbox(0.25, 0.16, 1.9, K.pal.steel, { x: 55.5, y: 6.29, z: 68.5 }));
  duct(K, [[-6.5, 4, 60.4], [-6.5, 4, 68.05], [-6.5, 6.5, 68.05]], 0.14, K.pal.acid);
  duct(K, [[28, 4, 58], [30.45, 4, 58], [30.45, 4, 66], [30.45, 6.5, 66]], 0.14, K.pal.acid);
}

function helix(r, y0, y1, w = 0.8) {
  const n = 48, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * Math.PI * 2, y = y0 + (y1 - y0) * t; for (const rr of [r + 0.05, r + 0.05 + w]) { pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr); uv.push(0, 0); } }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function tankFarm(K, ctx) {
  const pal = K.pal, a = AREA('tanques'), { r, h } = FARM, D = FARM.dike;
  slab(K, a);
  dike(K, D, 1.2);
  K.add(kbox(20, 0.04, 0.5, pal.dark, { x: 64, y: G + 0.02, z: 88.7 }));
  K.add(kbox(1.5, 0.04, 1.5, pal.dark, { x: 54.2, y: G + 0.02, z: 89.6 }));
  for (const [zc, hh, d] of [[87.1, 0.4, 0.8], [87.75, 0.8, 0.5], [88.55, 0.8, 0.5], [89.2, 0.4, 0.8]]) K.add(kbox(2, hh, d, pal.concrete, { x: 76, y: G + hh / 2, z: zc }));
  FARM.zs.forEach((z, zi) => FARM.xs.forEach((x, xi) => {
    const kind = FARM.kinds[zi][xi], mat = kind === 'H2SO4' ? pal.tankAcid : kind === 'HCl' ? pal.frp : pal.white;
    K.add(kcyl(r, r, h, mat, { x, y: G + h / 2, z }, 36));
    K.add(kcyl(0.2, r, 0.8, mat, { x, y: G + h + 0.4, z }, 36));
    if (kind !== 'HCl') band(K, x, z, G + 8, r, 1, kind === 'H2SO4' ? pal.acid : pal.bluePipe);
    fine(K, x, z, P.mesh(helix(r, G, G + h), pal.galv, { x, z, cast: false, receive: false }));
    fine(K, x, z, P.mesh(new THREE.TorusGeometry(r - 0.1, 0.03, 5, 40), pal.yellow, { x, y: G + h + 1.0, z, rx: Math.PI / 2, cast: false, receive: false }));
    fine(K, x, z, kcyl(0.12, 0.12, 0.5, pal.steel, { x, y: G + h + 1.05, z }, 8));
    fine(K, x, z, kbox(0.1, 8, 0.04, pal.dark, { x: x - 2, y: G + 5, z: z - Math.sqrt(r * r - 4) - 0.02 }));
    fine(K, x, z, kcyl(0.2, 0.2, 0.7, pal.steel, { x: x + 1.5, y: G + 0.8, z: z - Math.sqrt(r * r - 2.25) - 0.3, rx: Math.PI / 2 }, 10));
    fine(K, x, z, kbox(0.12, 0.5, 0.12, pal.red, { x: x + 1.5, y: G + 1.15, z: z - Math.sqrt(r * r - 2.25) - 0.35 }));
    placard(ctx, ...FARM.onu[kind], x, 2.4, z - r - 0.03);
  }));
  const hx = 76, hz = 84;
  K.add(kbox(6, 3.5, 0.2, pal.wall, { x: hx, y: G + 1.75, z: 85.9 }));
  for (const s of [-1, 1]) K.add(kbox(0.2, 3.5, 4, pal.wall, { x: hx + s * 2.9, y: G + 1.75, z: hz }));
  K.add(kbox(6.4, 0.2, 4.4, pal.dark, { x: hx, y: G + 3.6, z: hz }));
  for (const px of [74.2, 75.4, 76.6, 77.8]) {
    fine(K, px, hz, kbox(0.55, 0.2, 1.2, pal.dark, { x: px, y: G + 0.06, z: 83.6 }));
    fine(K, px, hz, kcyl(0.22, 0.22, 0.7, pal.blue, { x: px, y: G + 0.5, z: 83.9, rx: Math.PI / 2 }, 12));
    fine(K, px, hz, kcyl(0.3, 0.3, 0.25, pal.blue, { x: px, y: G + 0.5, z: 83.3, rx: Math.PI / 2 }, 12));
    fine(K, px, hz, kcyl(0.07, 0.07, 0.8, pal.steel, { x: px, y: G + 0.95, z: 83.3 }, 8));
  }
  duct(K, [[74.2, G + 1.35, 83.3], [77.8, G + 1.35, 83.3]], 0.08, pal.acid);
  duct(K, [[76.45, 6.5, 81.14], [76.45, G + 1.35, 81.14], [76.45, G + 1.35, 83.3]], 0.14, pal.acid);
  duct(K, [[77.2, G + 1.35, 83.3], [77.2, G + 1.35, 85.5], [77.2, 2.2, 85.5], [77.2, 2.2, 90.5]], 0.1, pal.acid);
}

function loadingStation(K, ctx) {
  const pal = K.pal, a = AREA('carga'), R = BAYS.roof, bx = BAYS.x, cx = mid(R.x0, R.x1), cz = mid(R.z0, R.z1);
  K.add(kbox(a.x1 - a.x0, 0.02, a.z1 - a.z0, pal.concrete, { x: mid(a.x0, a.x1), y: 0.01, z: mid(a.z0, a.z1) }));
  for (const z of [...BAYS.lanes, 34]) {
    K.add(kbox(45.5, 0.02, 3.8, pal.asphalt, { x: 72.25, y: 0.016, z }));
    for (const s of [-1, 1]) K.add(kbox(45.5, 0.004, 0.12, pal.stripe, { x: 72.25, y: 0.03, z: z + s * 1.8 }));
  }
  K.add(kbox(4, 0.02, 16, pal.asphalt, { x: 92, y: 0.016, z: 41 }));
  for (const x of [R.x0 + 0.5, bx, R.x1 - 0.5]) K.add(kbox(0.2, 0.25, R.z1 - R.z0, pal.blue, { x, y: 6.3, z: cz }));
  for (const z of [38.3, 44.1, 49.1, 53.7]) {
    K.add(kbox(R.x1 - R.x0, 0.25, 0.2, pal.blue, { x: cx, y: 6.3, z }));
    for (const x of [R.x0 + 0.5, z === 38.3 ? 80 : R.x1 - 0.5]) if (!(x > bx && z === 44.1)) K.add(kbox(0.28, 6.4, 0.28, pal.steel, { x, y: 3.2, z }));
  }
  for (const z of [38.3, 53.7]) K.add(kbox(0.28, 6.4, 0.28, pal.steel, { x: bx, y: 3.2, z }));
  const roof = P.makeCorrugatedRoof(R.x1 - R.x0 + 1, R.z1 - R.z0, 20); roof.material = pal.roof; roof.position.set(cx, R.y - 0.02, cz); K.add(roof);
  K.add(kbox(R.x1 - R.x0 + 1, 1.0, 0.15, pal.blue, { x: cx, y: 6.0, z: 38.1 }));
  BAYS.plats.forEach((zp, i) => {
    boxPlatform(K, { x: bx, y: 3.5, z: zp, w: 8, d: 1.2 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(kbox(0.15, 3.5, 0.15, pal.steel, { x: bx + sx * 3.8, y: 1.75, z: zp + sz * 0.5 }));
    stair(K, { x0: 63.5, z0: zp, x1: 69, z1: zp, y0: 0.14, y1: 3.5 });
    K.add(kbox(3.2, 0.45, 0.06, pal.dark, { x: bx, y: 5.4, z: zp + 0.09 }));
    for (const s of [-1, 1]) K.add(kbox(0.05, 1.1, 0.05, pal.steel, { x: bx + s * 1.4, y: 5.95, z: zp + 0.09 }));
    const sh = P.makeShower(); sh.group.position.set(80.5, 0.02, zp); fine(K, 80.5, zp, sh.group);
    fine(K, 82.5, zp, P.group(kbox(0.08, 1.0, 0.08, pal.steel, { y: 0.5 }), kbox(0.25, 0.3, 0.15, pal.red, { y: 1.1 })).translateX(82.5).translateZ(zp));
    K.add(kbox(0.2, 0.9, 0.2, pal.dark, { x: bx, y: 3.95, z: zp + 0.6 }));
    const arm = new THREE.Group(); arm.position.set(bx, 4.4, zp + 0.6);
    arm.add(kbox(0.14, 0.14, 1.9, pal.acid, { z: 0.95 }), kbox(0.1, 0.9, 0.1, pal.acid, { z: 1.9, y: -0.45 }), kbox(0.16, 0.16, 0.16, pal.steel, { z: 1.9, y: -0.95 }));
    if (i === 1) { arm.rotation.x = -0.4; arm.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); K.root.add(arm); ctx.arm = arm; } else K.add(arm);
  });
  K.add(kbox(18, 0.15, 3, pal.concrete, { x: 67, y: 0.075, z: 34 }));
  K.add(kbox(17, 0.06, 2.6, pal.plate, { x: 67, y: 0.18, z: 34 }));
  K.add(kbox(2.5, 2.6, 2.5, pal.light, { x: 55, y: 1.3, z: 30.6 }));
  K.add(kbox(2.9, 0.15, 2.9, pal.dark, { x: 55, y: 2.675, z: 30.6 }));
  K.add(kbox(0.05, 0.9, 2.0, pal.glass, { x: 56.27, y: 1.5, z: 30.6 }));
  K.add(kbox(2.0, 0.9, 0.05, pal.glass, { x: 55, y: 1.5, z: 31.87 }));
}

function bar(K, a, b, r, mat, seg = 5) {
  const A = V(...a), B = V(...b), m = kcyl(r, r, A.distanceTo(B), mat, {}, seg);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize());
  K.add(m); return m;
}

function scrubberFlare(K, ctx) {
  const pal = K.pal, a = AREA('lavador'), tx = 108, tz = 46, tr = 1.8, th = 15;
  slab(K, a);
  dike(K, { x0: 99.5, x1: 111.5, z0: 38, z1: 58 }, 0.6);
  K.add(kcyl(tr, tr, th, pal.frp, { x: tx, y: G + th / 2, z: tz }, 32));
  dome(K, tx, G + th, tz, tr, pal.frp, 0.3);
  K.add(kcyl(0.5, 0.5, 2, pal.frp, { x: tx, y: G + th + 1.4, z: tz }, 16));
  K.add(kcyl(0.6, 0.6, 0.15, pal.galv, { x: tx, y: G + th + 2.45, z: tz }, 16));
  K.anchors.vapor.push(V(tx, G + th + 2.8, tz));
  for (const y of [3, 6, 9, 12]) band(K, tx, tz, G + y, tr, 0.25, pal.galv);
  const man = new THREE.Group();
  man.add(P.mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 20), pal.galv, { x: tx, y: 3, z: tz - tr - 0.03 }), kcyl(0.45, 0.45, 0.05, pal.dark, { x: tx, y: 3, z: tz - tr - 0.02, rx: Math.PI / 2 }, 20), kcyl(0.3, 0.3, 0.06, pal.refractory, { x: tx, y: 3, z: tz - tr - 0.04, rx: Math.PI / 2 }, 14));
  fine(K, tx, tz, man);
  ladder(K, { x: tx + 0.9, z: tz - tr - 0.4, y1: G + th - 0.5 });
  ringPlatform(K, { x: tx, y: 13.5, z: tz, r: tr, w: 0.8 });
  duct(K, [[110, 6.6, 66], [110, 6.6, 56], [tx, 6.6, 56], [tx, 3.8, 56], [tx, 3.8, tz + tr - 0.1]], 0.6, pal.frp);
  const sx = 102.5, sz = 50;
  K.add(kcyl(2, 2, 4, pal.white, { x: sx, y: G + 2, z: sz }, 28));
  K.add(kcyl(0.25, 2, 0.7, pal.white, { x: sx, y: G + 4.35, z: sz }, 28));
  band(K, sx, sz, G + 2.4, 2, 0.5, pal.bluePipe);
  placard(ctx, '80', '1824', sx, 2.2, sz - 2.03);
  ladder(K, { x: sx + 1, z: sz - 2.5, y1: G + 4 });
  K.add(kbox(2.4, 0.15, 1.0, pal.dark, { x: 105, y: G + 0.075, z: 54 }));
  fine(K, 105, 54, kcyl(0.3, 0.3, 1.0, pal.blue, { x: 104.6, y: G + 0.6, z: 54, rz: Math.PI / 2 }, 14));
  fine(K, 105, 54, kcyl(0.38, 0.38, 0.3, pal.blue, { x: 105.4, y: G + 0.6, z: 54, rz: Math.PI / 2 }, 14));
  duct(K, [[sx, G + 0.9, sz + 1.9], [sx, G + 0.9, 54], [104.2, G + 0.9, 54]], 0.1, pal.bluePipe);
  duct(K, [[105.9, G + 0.9, 54], [110.3, G + 0.9, 54], [110.3, G + 0.9, tz], [110.3, 13, tz], [tx + 1.7, 13, tz]], 0.1, pal.bluePipe);
  const fx = 120, fz = 50, N = 9, H = 28, ang = [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6];
  const lv = k => ({ y: G + H * k / N, r: 1.6 - 0.7 * k / N });
  const P3 = (i, k) => { const l = lv(k); return [fx + Math.cos(ang[i]) * l.r, l.y, fz + Math.sin(ang[i]) * l.r]; };
  for (let k = 0; k < N; k++) for (let i = 0; i < 3; i++) bar(K, P3(i, k), P3(i, k + 1), 0.09, pal.galv, 6);
  for (let k = 0; k <= N; k++) for (let i = 0; i < 3; i++) bar(K, P3(i, k), P3((i + 1) % 3, k), 0.05, pal.galv);
  for (let k = 0; k < N; k++) for (let i = 0; i < 3; i++) bar(K, P3(i, k), P3((i + 1) % 3, k + 1), 0.04, pal.galv);
  K.add(kbox(4.6, 0.4, 4.6, pal.concrete, { x: fx, y: G + 0.2, z: fz }));
  ringPlatform(K, { x: fx, y: G + H, z: fz, r: 0.9, w: 0.9 });
  K.add(kcyl(0.3, 0.3, G + H + 1.6, pal.steel, { x: fx, y: (G + H + 1.6) / 2, z: fz }, 12));
  K.add(kcyl(0.5, 0.3, 0.8, pal.dark, { x: fx, y: G + H + 2.0, z: fz }, 12));
  K.anchors.fire.push(V(fx, G + H + 2.4, fz));
  K.anchors.beacons.push(V(fx + 0.4, G + H + 2.45, fz));
  for (let i = 0; i < 3; i++) { const t = P3(i, 7), c = Math.cos(ang[i]), sn = Math.sin(ang[i]); bar(K, t, [fx + c * 8.5, G + 0.05, fz + sn * 8.5], 0.025, pal.steel, 4); K.add(kbox(0.5, 0.3, 0.5, pal.concrete, { x: fx + c * 8.5, y: G + 0.15, z: fz + sn * 8.5 })); }
  hvessel(K, { x: 120, y: G + 1.4, z: 40, r: 0.9, len: 5, mat: pal.white });
  saddles(K, [118.5, 121.5], 40, G + 0.5, 0.9, pal.dark);
  duct(K, [[120, G + 2.3, 40], [120, 4, 40], [120, 4, fz]], 0.15, pal.steel);
}

function wwtp(K, ctx) {
  const pal = K.pal, a = AREA('ete'), nx = 113, nz = [89.8, 96.4], nr = 3, nh = 3;
  slab(K, a);
  for (const z of nz) {
    K.add(kcyl(nr, nr, nh, pal.concrete, { x: nx, y: G + nh / 2, z }, 32));
    K.add(kcyl(nr - 0.2, nr - 0.2, 0.02, pal.water, { x: nx, y: G + nh + 0.01, z }, 32));
    K.add(P.mesh(new THREE.TorusGeometry(nr, 0.06, 5, 40), pal.galv, { x: nx, y: G + nh + 0.05, z, rx: Math.PI / 2, cast: false, receive: false }));
  }
  const wz0 = 86.6, wz1 = 99.6, wy = G + nh + 0.4;
  K.add(kbox(1.4, 0.06, wz1 - wz0, pal.grate, { x: nx, y: wy, z: (wz0 + wz1) / 2 }));
  const rails = new THREE.Group();
  for (const sx of [-0.7, 0.7]) for (const h of [0.5, 1.0]) rails.add(kbox(0.04, 0.04, wz1 - wz0, pal.yellow, { x: nx + sx, y: wy + h, z: (wz0 + wz1) / 2 }));
  for (const sx of [-0.7, 0.7]) for (let z = wz0; z <= wz1 + 0.01; z += 2.6) rails.add(kbox(0.05, 1.0, 0.05, pal.yellow, { x: nx + sx, y: wy + 0.5, z }));
  fine(K, nx, 92, rails);
  stair(K, { x0: nx, z0: 82.6, x1: nx, z1: wz0, y0: G, y1: wy, w: 0.9 });
  const cx = 122, cz = 92, cr = 5;
  K.add(kcyl(cr, cr, 2, pal.concrete, { x: cx, y: G + 1, z: cz }, 40));
  K.add(kcyl(cr - 0.2, cr - 0.2, 0.02, pal.water, { x: cx, y: G + 2.01, z: cz }, 40));
  K.add(P.mesh(new THREE.TorusGeometry(cr, 0.06, 5, 48), pal.galv, { x: cx, y: G + 2.05, z: cz, rx: Math.PI / 2, cast: false, receive: false }));
  K.add(kbox(cr * 2 + 0.4, 0.3, 0.5, pal.galv, { x: cx, y: G + 2.5, z: cz }));
  K.add(kbox(cr * 2 + 0.4, 0.04, 0.04, pal.yellow, { x: cx, y: G + 3.4, z: cz - 0.2 }));
  K.add(kbox(0.7, 0.7, 0.7, pal.blue, { x: cx, y: G + 2.95, z: cz }));
  K.add(kcyl(0.25, 0.25, 0.8, pal.steel, { x: cx, y: G + 2.2, z: cz }, 10));
  fine(K, cx, cz, kbox(0.9, 0.08, cr, pal.grate, { x: cx, y: G + 2.5, z: cz - cr / 2 - 0.3 }));
  for (const [pz, pz2] of [[nz[0], cz], [nz[1], cz]]) duct(K, [[nx + nr + 0.1, G + 1.4, pz], [116, G + 1.4, pz], [116, G + 1.4, pz2], [cx - cr - 0.1, G + 1.4, pz2]], 0.12, pal.bluePipe);
  const hx = 122, hz = 84.3;
  K.add(kbox(6, 3.2, 4, pal.wall, { x: hx, y: G + 1.6, z: hz }));
  K.add(kbox(6.4, 0.2, 4.4, pal.dark, { x: hx, y: G + 3.3, z: hz }));
  K.add(kbox(1.2, 2.2, 0.06, pal.dark, { x: hx - 1.5, y: G + 1.1, z: hz - 2.03 }));
  K.add(kbox(2.4, 0.9, 0.05, pal.glass, { x: hx + 1.2, y: G + 1.8, z: hz - 2.03 }));
  const sx = 106.5, sz = 84.5, legH = 1.5;
  for (const dx of [-1.1, 1.1]) for (const dz of [-1.1, 1.1]) K.add(kbox(0.18, legH, 0.18, pal.steel, { x: sx + dx, y: G + legH / 2, z: sz + dz }));
  K.add(kcyl(1.5, 0.25, 1.4, pal.white, { x: sx, y: G + legH + 0.7, z: sz }, 24));
  K.add(kcyl(1.5, 1.5, 4.2, pal.white, { x: sx, y: G + legH + 1.4 + 2.1, z: sz }, 24));
  K.add(kcyl(0.2, 1.5, 0.7, pal.white, { x: sx, y: G + legH + 5.6 + 0.35, z: sz }, 24));
  band(K, sx, sz, G + legH + 4.0, 1.5, 0.5, pal.bluePipe);
  ladder(K, { x: sx + 1.2, z: sz - 1.9, y0: G + 1.0, y1: G + legH + 5.6 });
  placard(ctx, '80', '1305', sx, 3.2, sz - 1.6);
  duct(K, [[sx, G + 1.3, sz], [sx, G + 1.3, 89.8], [nx - nr - 0.1, G + 1.3, 89.8]], 0.1, pal.bluePipe);
  duct(K, [[hx - 3, G + 1.0, hz + 1], [116, G + 1.0, hz + 1], [116, G + 1.0, 89.2], [nx + nr + 0.1, G + 1.0, 89.2]], 0.07, pal.acid);
  const px = 122;
  K.add(kbox(1.4, 0.1, 3, pal.concrete, { x: px, y: G + 0.05, z: 98.3 }));
  K.add(kbox(0.2, 0.9, 2.8, pal.concrete, { x: px - 0.8, y: G + 0.45, z: 98.4 }));
  K.add(kbox(0.2, 0.9, 2.8, pal.concrete, { x: px + 0.8, y: G + 0.45, z: 98.4 }));
  K.add(kbox(0.7, 0.04, 2.8, pal.water, { x: px, y: G + 0.12, z: 98.4 }));
  K.add(kbox(0.28, 0.5, 0.2, pal.concrete, { x: px - 0.45, y: G + 0.3, z: 98.3 }));
  K.add(kbox(0.28, 0.5, 0.2, pal.concrete, { x: px + 0.45, y: G + 0.3, z: 98.3 }));
}

function labFire(K, ctx) {
  const pal = K.pal, a = AREA('lab');
  slab(K, a);
  K.add(kbox(12, 4, 8, pal.wall, { x: 110, y: G + 2, z: 108 }));
  K.add(kbox(12.4, 0.2, 8.4, pal.dark, { x: 110, y: G + 4.1, z: 108 }));
  K.add(kbox(8, 1.2, 0.05, pal.glass, { x: 111.5, y: G + 1.9, z: 103.96 }));
  for (const dx of [-4, -2, 0, 2, 4]) K.add(kbox(0.08, 1.3, 0.06, pal.dark, { x: 111.5 + dx, y: G + 1.9, z: 103.95 }));
  K.add(kbox(1.2, 2.2, 0.08, pal.blue, { x: 105.6, y: G + 1.1, z: 103.97 }));
  K.add(kbox(1.4, 0.9, 1.4, pal.galv, { x: 113, y: G + 4.65, z: 108 }));
  K.add(kcyl(0.3, 0.3, 0.6, pal.galv, { x: 113, y: G + 5.4, z: 108 }, 12));
  K.add(kcyl(0.45, 0.45, 0.06, pal.dark, { x: 113, y: G + 5.72, z: 108 }, 12));
  for (const x of [106, 109.5]) K.add(kbox(1.2, 0.7, 1.0, pal.light, { x, y: G + 4.55, z: 110 }));
  K.add(kbox(0.5, 0.3, 0.5, pal.concrete, { x: 105.6, y: G + 0.15, z: 103.4 }));
  const gx = 122, g0 = 113, g1 = 123.4;
  K.add(kbox(10, 0.3, g1 - g0, pal.light, { x: gx, y: G + 5.15, z: (g0 + g1) / 2 }));
  K.add(kbox(0.3, 5, g1 - g0, pal.wall, { x: 117.15, y: G + 2.5, z: (g0 + g1) / 2 }));
  K.add(kbox(0.3, 5, g1 - g0, pal.wall, { x: 126.85, y: G + 2.5, z: (g0 + g1) / 2 }));
  K.add(kbox(10, 5, 0.3, pal.wall, { x: gx, y: G + 2.5, z: g1 - 0.15 }));
  K.add(kbox(2, 5, 0.3, pal.wall, { x: 118, y: G + 2.5, z: g0 + 0.15 }));
  K.add(kbox(2, 5, 0.3, pal.wall, { x: 126, y: G + 2.5, z: g0 + 0.15 }));
  K.add(kbox(6, 1.2, 0.3, pal.wall, { x: gx, y: G + 4.4, z: g0 + 0.15 }));
  K.add(kbox(6.2, 0.12, 0.4, pal.red, { x: gx, y: G + 3.84, z: g0 + 0.12 }));
  K.add(kcyl(0.22, 0.22, 5.8, pal.galv, { x: gx, y: G + 3.55, z: g0 + 0.55, rz: Math.PI / 2 }, 14));
  for (const sx of [-3.05, 3.05]) K.add(kbox(0.08, 3.7, 0.12, pal.steel, { x: gx + sx, y: G + 1.85, z: g0 + 0.5 }));
  for (const z of [117, 120.2]) {
    fine(K, 117, z, kbox(0.25, 0.9, 0.7, pal.red, { x: 116.88, y: G + 1.3, z }));
    fine(K, 117, z, P.mesh(new THREE.TorusGeometry(0.28, 0.07, 6, 14), pal.yellow, { x: 116.7, y: G + 1.3, z, ry: Math.PI / 2, cast: false, receive: false }));
  }
  for (const hx of [116.4, 127.6]) {
    fine(K, hx, 112.5, kcyl(0.12, 0.12, 0.9, pal.red, { x: hx, y: G + 0.45, z: 112.5 }, 10));
    fine(K, hx, 112.5, kcyl(0.07, 0.07, 0.3, pal.red, { x: hx, y: G + 0.65, z: 112.5, rz: Math.PI / 2 }, 8));
  }
}

const rnd = (a, b) => a + Math.random() * (b - a);

function buildLife(K, ctx, scene) {
  const an = K.anchors, vl = K.layers.vidaLonge;
  const wrap = new THREE.Group(); wrap.position.copy(an.fire[0]); wrap.scale.setScalar(1.6);
  const flame = createFlame(V(0, 0, 0)); wrap.add(flame.group); vl.add(wrap);
  const beacons = createBeacons(an.beacons); vl.add(beacons.mesh);
  const smoke = plumeEmitter(scene, 'vapor', 48), fumo = plumeEmitter(scene, 'fumo', 14);
  let tv = 0, tf = 0;
  return {
    flame, beacons, smoke, fumo,
    update(dt, low) {
      flame.update(dt); beacons.update(dt);
      tv += dt; tf += dt;
      if (tv > 0.35) { tv = 0; for (const p of an.vapor) smoke.spawn(V(p.x + rnd(-0.2, 0.2), p.y, p.z + rnd(-0.2, 0.2)), { vel: V(0.5, 1.0, 0.15), life: 7, size: 1.3, grow: 3.5, opacity: 0.45 }); }
      if (tf > 0.6) { tf = 0; const f = an.fire[0]; fumo.spawn(V(f.x, f.y + 3, f.z), { vel: V(0.9, 1.2, 0.2), life: 7, size: 1.3, grow: 3, opacity: 0.30, color: '#6b6b6b' }); }
    },
  };
}
