import * as THREE from 'three';
import { MAT } from './materials.js';
import * as P from './props.js';
import { STAIR, FLIGHTS, PLAYER_R, PATAMARES, equipShapes, LANDINGS, LANDING_T } from './cloratoLayout.js';
import { TOWER, gratingPieces, inHatch, towerExit, ringColliders } from './towerLayout.js';

const STEPS = STAIR.steps, TREAD = STAIR.tread;
const RUN = (STEPS - 1) * TREAD;

export function makePlatform(y, { rects = [], rings = [], blocks = [] } = {}) {
  const plat = {
    y,
    inside(x, z) {
      for (const b of blocks) {
        if (b.test ? b.test(x, z) : b.r != null ? Math.hypot(x - b.x, z - b.z) < b.r : (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)) return false;
      }
      for (const r of rects) if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
      for (const g of rings) { const d = Math.hypot(x - g.cx, z - g.cz); if (d >= g.r0 && d <= g.r1) return true; }
      return false;
    },
  };
  if (rings.length === 1 && !rects.length) {
    const g = rings[0];
    plat.fit = (x, z) => {
      const dx = x - g.cx, dz = z - g.cz, d = Math.hypot(dx, dz) || 1e-6, k = THREE.MathUtils.clamp(d, g.r0, g.r1) / d;
      return { x: g.cx + dx * k, z: g.cz + dz * k };
    };
  }
  return plat;
}

const RAIL_R = 0.025;
const rail = (len, mat, o) => P.cyl(RAIL_R, RAIL_R, len, mat, o, 8);

function flight(unit, { xc, dir, y0, rise, zb }) {
  const riser = rise / STEPS;
  for (let i = 1; i <= STEPS - 1; i++) {
    unit.add(P.box(1.1, 0.05, TREAD + 0.01, MAT.grate, { x: xc, y: y0 + i * riser - 0.025, z: zb + dir * (i - 0.5) * TREAD }));
  }
  const th = Math.atan2(riser, TREAD), rx = dir > 0 ? -th : th;
  const nose = t => ({ z: zb + dir * 24 * TREAD * t, y: y0 + riser + 24 * riser * t });
  const a = nose(0), b = nose(1), mz = (a.z + b.z) / 2, my = (a.y + b.y) / 2, len = Math.hypot(24 * TREAD, 24 * riser);
  for (const s of [-1, 1]) {
    const x = xc + s * 0.58;
    unit.add(P.box(0.07, 0.24, len + 0.5, MAT.darkSteel, { x, y: my - 0.2, z: mz, rx }));
    unit.add(rail(len + 0.5, MAT.safetyYellow, { x, y: my + 0.95, z: mz, rx: rx + Math.PI / 2 }));
    unit.add(rail(len + 0.5, MAT.safetyYellow, { x, y: my + 0.5, z: mz, rx: rx + Math.PI / 2 }));
    for (let k = 0; k <= 5; k++) {
      const p = nose(k / 5);
      unit.add(rail(1.0, MAT.safetyYellow, { x, y: p.y + 0.45, z: p.z }));
    }
  }
}

function landing(unit, { x0, x1, z0, z1, y, farZ, posts }) {
  unit.add(P.box(x1 - x0, LANDING_T, z1 - z0, MAT.grate, { x: (x0 + x1) / 2, y: y - LANDING_T / 2, z: (z0 + z1) / 2 }));
  const yel = MAT.safetyYellow, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const h of [1.05, 0.55]) {
    unit.add(rail(z1 - z0, yel, { x: x1 - 0.03, y: y + h, z: cz, rx: Math.PI / 2 }));
    unit.add(rail(x1 - x0, yel, { x: cx, y: y + h, z: farZ, rz: Math.PI / 2 }));
  }
  unit.add(P.box(0.02, 0.1, z1 - z0, yel, { x: x1 - 0.01, y: y + 0.05, z: cz }), P.box(x1 - x0, 0.1, 0.02, yel, { x: cx, y: y + 0.05, z: farZ }));
  for (const [px, pz] of [[x1 - 0.03, z0 + 0.03], [x1 - 0.03, z1 - 0.03], [x0 + 0.05, farZ]]) unit.add(rail(1.08, yel, { x: px, y: y + 0.54, z: pz }));
  for (const [px, pz] of posts) unit.add(P.box(0.15, y - 0.1, 0.15, MAT.steelGrey, { x: px, y: (y - 0.1) / 2, z: pz }));
}

export function buildUnitClimb(unit, ox, oz, { W, D }) {
  const defs = FLIGHTS;
  for (const d of defs) flight(unit, d);
  for (const l of LANDINGS) landing(unit, { ...l, posts: [[l.x1 - 0.1, Math.sign(l.farZ) * 4.35]] });

  const R = PLAYER_R;
  const blocks = andar => equipShapes(andar).map(({ circle: c, rect: r }) => (c
    ? { x: ox + c.x, z: oz + c.z, r: c.r + R }
    : { minX: ox + r.x0 - R, maxX: ox + r.x1 + R, minZ: oz + r.z0 - R, maxZ: oz + r.z1 + R }));
  const rects = andar => PATAMARES[andar].map(r => ({ minX: ox + r.minX, maxX: ox + r.maxX, minZ: oz + r.minZ, maxZ: oz + r.maxZ }));
  const [p5, p10, p15] = [[5.06, 5], [10.06, 10], [15.06, 15]].map(([y, k]) => makePlatform(y, { rects: rects(k), blocks: blocks(k) }));
  const plats = [null, p5, p10, p15];
  const zone = { back: -0.65, front: 0.3, side: 0.4 }, zoneLanding = { back: -0.65, front: 0.3, side: 1.4 };
  const ladders = defs.map((d, i) => {
    const zt = d.zb + d.dir * RUN, yaw = d.dir > 0 ? 0 : Math.PI;
    const base = new THREE.Vector3(ox + d.xc, d.y0, oz + d.zb), top = new THREE.Vector3(ox + d.xc, d.y0 + d.rise, oz + zt);
    return {
      id: `unit${i}`, kind: 'stair', free: true, base, top, yaw, zone: i ? zoneLanding : zone,
      exit: new THREE.Vector3(ox + d.xc, top.y, oz + zt + d.dir * STAIR.saida),
      enter: new THREE.Vector3(ox + d.xc, base.y, oz + d.zb - d.dir * STAIR.saida),
      downDir: new THREE.Vector3(0, 0, -d.dir),
      flight: { xc: ox + d.xc, zb: oz + d.zb, dir: d.dir, y0: d.y0, rise: d.rise, steps: STEPS, tread: TREAD },
      lower: plats[i], upper: plats[i + 1],
    };
  });

  const colliders = [];
  const colBox = (cx, cz, w, d, h, extra = {}) => colliders.push({ type: 'box', cx, cz, hx: w / 2, hz: d / 2, rot: 0, y0: 0, h, kind: 'estrutura', ...extra });
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) for (const z of [-D / 2, D / 2]) colBox(ox + x, oz + z, 0.42, 0.42, 15.5);
  for (const s of [-1, 1]) colBox(ox + s * (W / 3), oz + D / 2, W / 3 - 0.4, 0.16, 6);
  const f0 = defs[0];
  for (let j = 0; j < 5; j++) {
    const za = f0.zb + f0.dir * j * 1.3, zb2 = f0.zb + f0.dir * (j + 1) * 1.3;
    colBox(ox + f0.xc, oz + (za + zb2) / 2, 1.22, 1.3, (f0.rise * (j + 1)) / 5 + 0.1);
  }
  for (const s of [-1, 1]) colBox(ox + f0.xc + s * 0.58, oz + f0.zb - f0.dir * 0.06, 0.1, 0.24, 1.1);
  return { ladders, colliders };
}

const CAGE = { y0: 2.2, passo: 0.9, r: 0.02, cz: 0.38, abertura: 45, barras: [-102, -50, 50, 102] };
function cage(lad, rise) {
  const { y0, passo, r, cz, abertura, barras } = CAGE, R = Math.hypot(0.25, cz), a0 = Math.atan2(-cz, 0.25), vao = THREE.MathUtils.degToRad(abertura);
  const n = Math.floor((rise - 0.15 - y0) / passo), y1 = y0 + n * passo;
  const add = o => { o.castShadow = false; o.raycast = () => {}; lad.add(o); };
  for (let i = 0; i <= n; i++) {
    for (const de of [a0, Math.PI / 2 + vao]) {
      const hoop = new THREE.TorusGeometry(R, r, 5, 12, Math.PI / 2 - vao - a0).rotateZ(de).rotateX(Math.PI / 2);
      add(P.mesh(hoop, MAT.galvanized, { y: y0 + i * passo, z: cz }));
    }
  }
  for (const g of barras) {
    const t = THREE.MathUtils.degToRad(90 + g);
    add(P.cyl(r, r, y1 - y0, MAT.galvanized, { x: R * Math.cos(t), y: (y0 + y1) / 2, z: cz + R * Math.sin(t) }, 6));
  }
}

export function buildTowerClimb(tower, tx, tz) {
  const { RB, LEVELS, STAND, piso, ring, grade } = TOWER, ANG = TOWER.ANG.map(a => THREE.MathUtils.degToRad(a));
  const rings = LEVELS.map((y, k) => makePlatform(y + piso, {
    rings: [{ cx: tx, cz: tz, r0: ring.r0, r1: ring.r1 }],
    blocks: [{ test: (x, z) => inHatch(k, x - tx, z - tz) }],
  }));
  const yel = MAT.safetyYellow;
  LEVELS.forEach((y, k) => {
    const meio = (grade.r0 + grade.r1) / 2;
    for (const { ang: th } of gratingPieces(k))
      tower.add(P.box(grade.meia * 2, grade.esp, grade.r1 - grade.r0, MAT.grate, { x: meio * Math.sin(th), y, z: meio * Math.cos(th), ry: th }));
    for (let a = 0; a < 360; a += 30) {
      const th = THREE.MathUtils.degToRad(a);
      tower.add(P.box(0.05, 1.08, 0.05, yel, { x: 2.8 * Math.sin(th), y: y + 0.59, z: 2.8 * Math.cos(th) }));
    }
    tower.add(P.mesh(new THREE.TorusGeometry(2.8, 0.025, 6, 48), yel, { y: y + 1.1, rx: Math.PI / 2 }), P.mesh(new THREE.TorusGeometry(2.8, 0.02, 6, 48), yel, { y: y + 0.55, rx: Math.PI / 2 }));
  });
  const ladders = ANG.map((th, k) => {
    const y0 = k ? LEVELS[k - 1] + piso : 0, y1 = LEVELS[k] + piso;
    const s = Math.sin(th), c = Math.cos(th);
    const lad = P.makeLadder(y1 - y0 + 1.1, TOWER.varao * 2).group;
    lad.position.set(RB * s, y0, RB * c); lad.rotation.y = th;
    for (let yy = 0.6; yy < y1 - y0; yy += 1.6) for (const sx of [-0.25, 0.25]) lad.add(P.box(0.04, 0.04, 0.34, MAT.galvanized, { x: sx, y: yy, z: -0.17 }));
    cage(lad, y1 - y0);
    tower.add(lad);
    const base = new THREE.Vector3(tx + (RB + STAND) * s, y0, tz + (RB + STAND) * c), top = new THREE.Vector3(base.x, y1, base.z);
    const ex = towerExit(k), exit = new THREE.Vector3(tx + ex.x, y1, tz + ex.z);
    return {
      id: `tower${k}`, kind: 'ladder', free: true, rung0: y0 + 0.3, step: 0.3, rungTop: y1 + 1.0, rungDist: STAND, rail: TOWER.varao, secao: TOWER.secao, raioDegrau: TOWER.raioDegrau, base, top, yaw: th + Math.PI, zone: { back: -1.0, front: 0.6, side: 0.8 },
     
      exit, enter: new THREE.Vector3(tx + 2.2 * s, y0, tz + 2.2 * c),
      hatch: { x: tx + RB * s, z: tz + RB * c, r: 1.25 },
      downDir: new THREE.Vector3(base.x - exit.x, 0, base.z - exit.z).normalize(),
      lower: k ? rings[k - 1] : null, upper: rings[k],
    };
  });
  const colliders = [-1, 1].map(s => ({ type: 'box', cx: tx + s * 0.25, cz: tz + RB, hx: 0.05, hz: 0.14, rot: 0, y0: 0, h: 2.1, kind: 'estrutura' }));
  colliders.push(...ringColliders(tx, tz));
  return { ladders, colliders };
}
