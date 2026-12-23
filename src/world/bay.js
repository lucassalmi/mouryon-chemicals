import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { suitDecals } from '../actors/decal.js';
import { buildHangingSuit } from '../actors/operator.js';
import { MAT, initMaterials, signTexture, paint } from './materials.js';
import * as P from './props.js';
import { buildOffice, buildBusStop, tankTop } from './office.js';
import { boardTexture, EMBLEMA, emailTexture } from './letreiros.js';
import { PONTO } from '../textos.js';
import { Targets } from './targets.js';
import { makeLevelSights } from './visor.js';
import { visorY, bundLayout } from './tanqueLayout.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LINE_X = { TQ01: -2.3, TQ02: 2.3 };
let blueLine = null;
const lineMat = L => (L === 'TQ01' ? MAT.acidOrange : (blueLine ||= paint('#2f6fb6', 0.45, 0.25)));
const LINE_INFO = {
  TQ01: { tag: 'TQ-01', name: 'ÁCIDO SULFÚRICO 98%', onu: '80 / 1830', stripe: '#e8701c' },
  TQ02: { tag: 'TQ-02', name: 'ÁCIDO CLORÍDRICO 33%', onu: '80 / 1789', stripe: '#2f6fb6' },
};

const roundPost = (h, tampa = true) => P.lathe([[0, 0], [0.035, 0], [0.035, h], ...(tampa ? [[0.045, h], [0.045, h + 0.02], [0, h + 0.02]] : [[0, h]])], MAT.steelGrey, 14);

export function sunFromHDR(tex) {
  const { data, width, height } = tex.image;
  const toF = tex.type === THREE.HalfFloatType ? THREE.DataUtils.fromHalfFloat : v => v;
  let best = -1, bx = 0, by = 0;
  const step = 2;
  for (let y = 0; y < height / 2; y += step) for (let x = 0; x < width; x += step) {
    const i = (y * width + x) * 4;
    const l = toF(data[i]) * 0.2126 + toF(data[i + 1]) * 0.7152 + toF(data[i + 2]) * 0.0722;
    if (l > best) { best = l; bx = x; by = y; }
  }
  const u = bx / width, v = by / height;
  const phi = u * Math.PI * 2 - Math.PI / 2, theta = v * Math.PI;
  const dir = V(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta)).normalize();
  if (dir.y < 0.35) { dir.y = 0.35; dir.normalize(); }
  return dir;
}

export function buildEnvironment(scene, assets, shadowSize = 2048) {
  scene.environment = assets.sky;
  scene.background = assets.sky;
  scene.backgroundIntensity = 0.8;
  scene.environmentIntensity = 0.55;
  scene.fog = new THREE.Fog('#c9d3da', 90, 320);
  const hemi = new THREE.HemisphereLight('#dfe9f2', '#5d554a', 0.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1dc', 2.1);
  const dir = sunFromHDR(assets.sky);
  sun.position.copy(dir).multiplyScalar(60).add(V(0, 0, -6));
  sun.target.position.set(0, 0, -6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const S = 34;
  Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 160 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  return { sun, hemi, sunDir: dir };
}

export function buildBay(scene, assets) {
  initMaterials();
  const root = new THREE.Group(); root.name = 'planta';
  scene.add(root);
  const colliders = [];
  const targets = new Targets();
  targets.montarDestaque(scene);
  const add = (o, parent = root) => { parent.add(o); return o; };
  const colBox = (cx, cz, w, d, extra = {}) => colliders.push({ type: 'box', cx, cz, hx: w / 2, hz: d / 2, rot: 0, ...extra });
  const colCircle = (cx, cz, r, extra = {}) => colliders.push({ type: 'circle', cx, cz, r, ...extra });

  const ground = P.mesh(new THREE.PlaneGeometry(260, 260), MAT.cobble, { rx: -Math.PI / 2, cast: false });
  add(ground);
  const asphalt = paint('#45484b', 0.92, 0);
  add(P.box(260, 0.02, 9, asphalt, { y: 0.01, z: 22, cast: false }));
  add(P.box(9, 0.02, 120, asphalt, { x: -48, y: 0.01, z: 60, cast: false }));
  for (let x = -120; x < 120; x += 6) add(P.box(3, 0.025, 0.15, MAT.white, { x, y: 0.02, z: 22, cast: false }));

  add(P.box(15.2, 0.06, 30, MAT.concrete, { y: 0.03, z: -2, cast: false }));
  for (const s of [-1, 1]) {
    add(P.box(0.2, 0.18, 30, MAT.concreteWall, { x: s * 7.6, y: 0.09, z: -2 }));
    add(P.box(0.35, 0.03, 26, MAT.channel, { x: s * 6.95, y: 0.065, z: -1, cast: false }));
    for (let z = -13; z < 12; z += 1.2) add(P.box(0.33, 0.02, 0.05, MAT.grate, { x: s * 6.95, y: 0.08, z, cast: false }));
  }
  add(P.box(15.2, 0.18, 0.2, MAT.concreteWall, { y: 0.09, z: -17 }));
  add(P.box(14, 0.03, 0.35, MAT.channel, { y: 0.065, z: -16.6, cast: false }));
  const sump = P.group(P.box(1.3, 0.04, 1.3, MAT.grate, { y: 0.07 }), P.box(1.4, 0.1, 0.06, MAT.safetyYellow, { y: 0.05, z: 0.68 }),
    P.box(1.4, 0.1, 0.06, MAT.safetyYellow, { y: 0.05, z: -0.68 }));
  for (let i = -0.5; i <= 0.5; i += 0.12) sump.add(P.box(1.25, 0.02, 0.03, MAT.darkSteel, { y: 0.095, z: i }));
  sump.position.set(-6.4, 0, -15.8);
  add(sump);
  targets.add('sump', sump, { point: V(-6.4, 0.2, -15.8), anchor: V(-5.4, 0, -15.0), radius: 1.9 });
  add(P.box(0.12, 0.012, 22, MAT.safetyYellow, { x: -3.2, y: 0.065, z: 0, cast: false }));
  add(P.box(0.12, 0.012, 22, MAT.safetyYellow, { x: 3.2, y: 0.065, z: 0, cast: false }));
  add(P.box(6.5, 0.012, 0.12, MAT.safetyYellow, { y: 0.065, z: -11.1, cast: false }));

  const roofH = 6.5;
  for (const x of [-7.6, 7.6]) for (const z of [-13, -4.3, 4.3, 13]) {
    add(P.makeColumn(roofH, MAT.steelGrey, 0.3).translateX(x).translateZ(z));
    colBox(x, z, 0.42, 0.42, { h: roofH, kind: 'estrutura' });
  }
  for (const x of [-7.6, 7.6]) add(P.box(0.25, 0.4, 26.4, MAT.steelGrey, { x, y: roofH - 0.2, z: 0 }));
  for (const z of [-13, -4.3, 4.3, 13]) add(P.box(15.5, 0.4, 0.25, MAT.steelGrey, { y: roofH - 0.2, z }));
  const { roof, frame: roofFrame, estrutura: roofBeams, quebrar: quebrarTelhado } = P.makeBayRoof({ steel: MAT.steelGrey, trim: MAT.steelGrey });
  add(roof); add(roofFrame); add(roofBeams);
  const bayTex = boardTexture('BAIA 02 · ÁCIDOS', '80/1830 Ácido Sulfúrico 98%   ·   80/1789 Ácido Clorídrico 33%', { w: 2048, h: 420, stripe: null });
  const bayBoard = P.makeSign(bayTex, 9, 1.85); bayBoard.position.set(0, roofH - 1.35, 13.15); add(bayBoard);
  for (const s of [-1, 1]) add(P.box(0.08, 0.14, 0.05, MAT.darkSteel, { x: s * 3.5, y: roofH - 0.37, z: 13.12 }));
  add(P.box(0.12, 0.12, 26.4, MAT.steelGrey, { y: roofH - 0.3, z: 0, cast: false }));
  const lampada = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff6e2', emissiveIntensity: 1.2 });
  for (const z of [-9, 0, 9]) {
    add(P.box(0.06, 0.08, 0.06, MAT.darkSteel, { y: roofH - 0.38, z, cast: false }));
    add(P.box(1.2, 0.08, 0.25, MAT.darkSteel, { y: roofH - 0.45, z }));
    add(P.box(1.1, 0.02, 0.2, lampada, { y: roofH - 0.5, z, cast: false }));
  }

  const lines = {};
  const panel = P.makeControlPanel({ detalhado: true });
  panel.group.position.set(0, 0, -16.1);
  add(panel.group);
  colBox(0, -16.1, 1.0, 0.4, { h: 1.6, kind: 'equipamento' });
  for (const L of ['TQ01', 'TQ02']) {
    const x = LINE_X[L], info = LINE_INFO[L];
    const line = { id: L, x, parts: {} };
    const pump = P.makePump(L === 'TQ01' ? '#2f5f9e' : '#3f6f5a', { detalhado: true });
    pump.group.position.set(x - 0.25, 0.06, -14.9);
    add(pump.group);
    colBox(x - 0.25, -14.9, 1.5, 0.75, { h: 0.9, kind: 'equipamento' });
    targets.add(`${L}.pump`, pump.group, { point: V(x, 0.5, -14.6), anchor: V(x + (L === 'TQ01' ? 1.1 : -1.1), 0, -13.6) });
    const y0 = 0.44;
    const sucPipe = add(P.pipe([V(x, y0, -12.2), V(x, y0, -14.55)], 0.055, lineMat(L)));
    const inlet = P.makeCamlock(0.06, { detalhado: true });
    inlet.group.position.set(x, y0, -12.18);
    add(inlet.group);
    const cap = P.makeCap(0.07, MAT.darkSteel, { detalhado: true });
    cap.group.position.set(x, y0, -12.06);
    add(cap.group);
    const inletT = targets.add(`${L}.inlet`, inlet.group, { point: V(x, y0, -12.1), anchor: V(x, 0, -11.2) });
    const capT = targets.add(`${L}.pumpCap`, cap.group, { point: V(x, y0, -12.06), anchor: V(x, 0, -11.2) });
    const drain = P.makeValve({ size: 0.04, kind: 'lever', wheelMat: MAT.fireRed, detalhado: true });
    drain.group.position.set(x, y0 - 0.17, -12.8);
    drain.group.rotation.x = Math.PI;
    drain.group.rotation.y = Math.atan2(L === 'TQ01' ? -0.91 : 0.91, -0.41);
    add(drain.group);
    const drainPipe = add(P.pipe([V(x, y0, -12.8), V(x, y0 - 0.14, -12.8)], 0.025, lineMat(L)));
    const drainT = targets.add(`${L}.drain`, drain.group, { point: V(x, y0 - 0.2, -12.8), anchor: V(x + (L === 'TQ01' ? -0.9 : 0.9), 0, -12.4) });
    const pit = P.group(
      P.box(0.64, 0.035, 0.07, MAT.concreteWall, { y: 0.0175, z: 0.215 }), P.box(0.64, 0.035, 0.07, MAT.concreteWall, { y: 0.0175, z: -0.215 }),
      P.box(0.07, 0.035, 0.36, MAT.concreteWall, { y: 0.0175, x: 0.285 }), P.box(0.07, 0.035, 0.36, MAT.concreteWall, { y: 0.0175, x: -0.285 }),
      P.box(0.5, 0.006, 0.36, MAT.darkSteel, { y: 0.004, cast: false }));
    for (let i = -0.21; i <= 0.211; i += 0.07) pit.add(P.box(0.5, 0.012, 0.02, MAT.grate, { y: 0.03, z: i, cast: false }));
    const pool = P.mesh(new THREE.CircleGeometry(1, 28), MAT.acidLiquid, { y: 0.012, rx: -Math.PI / 2, cast: false, receive: false });
    pool.scale.set(0.2, 0.15, 1); pool.visible = false; pit.add(pool);
    pit.position.set(x, 0.06, -12.68);
    add(pit);
    const suc = P.makeValve({ size: 0.07, kind: 'wheel', detalhado: true, etiqueta: true });
    suc.group.position.set(x, y0, -13.6);
    suc.group.rotation.y = Math.PI / 2;
    add(suc.group);
    const sucT = targets.add(`${L}.valveSuc`, suc.group, { point: V(x, y0 + 0.2, -13.6), anchor: V(x + (L === 'TQ01' ? -0.95 : 0.95), 0, -13.3) });
    colliders.push(P.colliderFrom([sucPipe, inlet.group, cap.group, drain.group, drainPipe, suc.group], { kind: 'equipamento' }));
    const xr = x, zr = -14.9;
    add(P.pipe([V(x, 0.83, zr), V(xr, 3.4, zr), V(xr, 3.4, -24.8)], 0.05, lineMat(L)));
    const rec = P.makeValve({ size: 0.07, kind: 'wheel', detalhado: true });
    rec.group.position.set(xr, 1.35, zr);
    rec.group.rotation.z = Math.PI / 2;
    rec.group.rotation.y = -Math.PI / 2;
    add(rec.group);
    const recT = targets.add(`${L}.valveRec`, rec.group, { point: V(xr, 1.35, zr - 0.2), anchor: V(xr + (L === 'TQ01' ? -0.5 : 0.5), 0, -15.7), side: V(0, 0, -1) });
    const gauge = P.makeGauge(4, 'bar', 1.35, { detalhado: true, tomada: 0.074 });
    gauge.group.position.set(xr, 1.9, zr - 0.1);
    gauge.group.rotation.y = Math.PI;
    add(gauge.group);
    const pressT = targets.add(`${L}.pressure`, gauge.group, { point: V(xr, 1.9, zr - 0.1), anchor: V(xr + (L === 'TQ01' ? 0.4 : -0.4), 0, -15.75) });
    colliders.push(P.colliderFrom([rec.group, gauge.group, new THREE.Box3(V(xr - 0.05, 0, zr - 0.05), V(xr + 0.05, 3.45, zr + 0.05))], { kind: 'equipamento' }));
    const lt = signTexture([{ text: `${info.tag}`, size: 150 }, { text: info.name, size: 70, weight: 700 }, { text: `ONU ${info.onu}`, size: 60, weight: 600 }], { w: 1024, h: 512, stripe: info.stripe });
    const lineBoard = P.makeSign(lt, 1.1, 0.55); lineBoard.position.set(0, 2.3, 0.045);
    const sign = P.group(roundPost(2.4), lineBoard);
    sign.position.set(x + (L === 'TQ01' ? -1.7 : 1.7), 0, -12.9);
    add(sign);
    colCircle(sign.position.x, sign.position.z, 0.12, { h: 2.4, kind: 'placa' });
    colBox(sign.position.x, sign.position.z, 1.14, 0.14, { y0: 2.0, h: 0.62, kind: 'placa' });
    const btn = panel.parts.buttons[L];
    const btnGroup = P.group(); btnGroup.add(btn.on.clone(), btn.off.clone());
    targets.add(`${L}.pumpBtn`, panel.group, { point: V(L === 'TQ01' ? -0.22 : 0.22, 1.28, -15.95), anchor: V(L === 'TQ01' ? -0.3 : 0.3, 0, -15.1) });
    Object.assign(line.parts, { pump, inlet, cap, drain, pit: { group: pit, pool }, suc, rec, gauge, inletT, capT, drainT, sucT, recT, pressT });
    lines[L] = line;
  }
  for (const L of ['TQ01', 'TQ02']) {
    const t = targets.get(`${L}.pumpBtn`);
    const b = panel.parts.buttons[L];
    t.meshes = [b.on, b.off].map(m => { m.material = m.material.clone(); m.userData.baseEmissive = m.material.emissive.clone(); m.userData.baseEmissiveI = 1; return m; });
  }
  for (let z = -18; z >= -24; z -= 3) {
    add(P.group(P.box(0.15, 3.5, 0.15, MAT.steelGrey, { x: -3.0, y: 1.75 }), P.box(0.15, 3.5, 0.15, MAT.steelGrey, { x: 3.0, y: 1.75 }), P.box(6.3, 0.15, 0.2, MAT.steelGrey, { y: 3.28 })).translateZ(z));
    colBox(-3.0, z, 0.3, 0.3, { h: 3.5, kind: 'estrutura' }); colBox(3.0, z, 0.3, 0.3, { h: 3.5, kind: 'estrutura' });
  }

  const tankDefs = {
    TQ01: { x: -5.5, r: 2.0, h: 8, mat: MAT.tankWhite, label: 'TQ-01', sub: 'ÁCIDO SULFÚRICO 98% · aço carbono', stripe: '#e8701c' },
    TQ02: { x: 5.5, r: 1.75, h: 7, mat: MAT.frp, label: 'TQ-02', sub: 'ÁCIDO CLORÍDRICO 33% · PRFV', stripe: '#2f6fb6' },
  };
  const sights = {};
  const visores = makeLevelSights(Object.values(tankDefs).map(d => ({ label: `VISOR ${d.label}`, stripe: d.stripe })));
  const tankGroups = {};
  for (const [L, d] of Object.entries(tankDefs)) {
    const zt = -28.5;
    const tank = P.makeStorageTank({ r: d.r, h: d.h, mat: d.mat, label: d.label, sub: d.sub, lineColor: d.stripe, detalhado: true });
    tankGroups[L] = tank.group;
    tank.parts.sign.rotation.y = L === 'TQ01' ? 0.72 : -0.8;
    tank.group.position.set(d.x, 0, zt);
    add(tank.group);
    colCircle(d.x, zt, d.r + 0.05, { h: d.h + 1.0, kind: 'estrutura' });
    const zs = zt + d.r + 0.3;
    add(P.pipe([V(LINE_X[L], 3.4, -24.8), V(d.x, 3.4, -24.8), V(d.x, 3.4, zs), V(d.x, d.h + 0.35, zs), V(d.x, d.h + 0.35, zt + d.r * 0.5)], 0.05, lineMat(L)));
    const bw = 7.4, bz = zt;
    const bacia = bundLayout({ cx: d.x, cz: bz, size: bw });
    for (const p of bacia.walls) add(P.box(p.w, 1.0, p.d, MAT.concreteWall, { x: p.x, y: 0.5, z: p.z }));
    for (const k of bacia.colliders) colBox(k.cx, k.cz, k.w, k.d, { h: k.h, kind: 'estrutura' });
    const comporta = P.makeBundGate(); comporta.position.set(bacia.gate.x, 0, bacia.gate.z); add(comporta);
    add(P.box(bw, 0.02, bw, paint('#8a857a', 0.9, 0), { x: d.x, y: 0.01, z: bz, cast: false }));
    const { group: sight, marker } = visores[Object.keys(tankDefs).indexOf(L)];
    sight.position.set(d.x + (L === 'TQ01' ? 1.3 : -1.3), 0, bz + bw / 2 + 0.6);
    add(sight);
    colCircle(sight.position.x, sight.position.z, 0.15, { h: 2.2, kind: 'equipamento' });
    targets.add(`${L}.sight`, sight, { point: V(sight.position.x, 1.4, sight.position.z + 0.1), anchor: V(sight.position.x, 0, sight.position.z + 1.1) });
    sights[L] = marker;
  }

  const postA = P.makeChainPost(); postA.group.position.set(-6.4, 0, 13.8); add(postA.group); colCircle(-6.4, 13.8, 0.2, { h: 1.03, kind: 'placa' });
  const postB = P.makeChainPost(); postB.group.position.set(6.4, 0, 13.8); add(postB.group); colCircle(6.4, 13.8, 0.2, { h: 1.03, kind: 'placa' });
  targets.add('chain.postA', postA.group, { point: V(-6.4, 0.9, 13.8), anchor: V(-5.6, 0, 14.4) });
  targets.add('chain.postB', postB.group, { point: V(6.4, 0.9, 13.8), anchor: V(5.6, 0, 14.4) });
  postA.group.add(P.cyl(0.2, 0.2, 0.025, MAT.blackPlastic, { y: 0.9 }, 18));
  const chainCoil = P.makeChainCoil(0.13, 3.2, 0.09);
  postA.group.add(chainCoil); chainCoil.position.set(0, 0.915, 0);
  const lineCurve = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const t = i / 24; return V(-6.4 + 12.8 * t, 0.95 - Math.sin(t * Math.PI) * 0.35, 13.8); }));
  const chainLine = P.makeLinkChain(Math.ceil(lineCurve.getLength() / 0.037) + 4).setCurve(lineCurve);
  chainLine.visible = false;
  add(chainLine);
  const signTexOn = signTexture([{ text: 'DESCARGA EM', size: 130, color: '#fff' }, { text: 'ANDAMENTO', size: 130, color: '#fff' }, { text: 'PROIBIDA A ENTRADA', size: 70, color: '#ffd400' }], { w: 1024, h: 640, bg: '#c41e24', border: '#fff' });
  const signTexOff = signTexture([{ text: 'BAIA 02', size: 160 }, { text: 'LIVRE', size: 120 }], { w: 1024, h: 640, bg: '#f2f4f5' });
  const entryBoard = P.makeSign(signTexOff, 1.0, 0.62, { verso: true }); entryBoard.position.set(0, 1.5, 0.0467);
  const signBoard = entryBoard.userData.face;
  entryBoard.userData.semAtlas = true;
  const signStand = P.group(roundPost(1.21, false), P.box(0.5, 0.05, 0.5, MAT.darkSteel, { y: 0.025 }), entryBoard);
  signStand.position.set(7.4, 0, 15.4);
  add(signStand); colCircle(7.4, 15.4, 0.3, { h: 1.86, kind: 'placa' });
  colliders.push(P.colliderFrom(entryBoard, { ground: false, kind: 'placa' }));
  targets.add('sign', signStand, { point: V(7.4, 1.4, 15.4), anchor: V(7.4, 0, 16.4) });
  const cones = [];
  for (const [x, z] of [[-3.5, 14.4], [-1.2, 14.4], [1.2, 14.4], [3.5, 14.4]]) {
    const c = P.makeCone({ detalhado: true }); c.position.set(x, 0, z); c.visible = false; add(c); cones.push(c);
  }

  const shower = P.makeShower({ detalhado: true });
  shower.group.position.set(6.7, 0, -11.6);
  shower.group.rotation.y = -Math.PI / 2;
  add(shower.group); colCircle(6.7, -11.6, 0.3, { h: 3.2, kind: 'equipamento' });
  colliders.push(P.colliderFrom(shower.parts.eye, { ground: false, kind: 'equipamento' }));
  targets.add('shower.handle', shower.parts.handle, { point: V(6.5, 1.6, -11.6), anchor: V(5.8, 0, -11.6) });
  targets.add('eyewash', shower.parts.eye, { point: V(6.5, 1.0, -11.6), anchor: V(5.8, 0, -11.6) });
  targets.add('shower.tag', shower.parts.tag, { point: V(6.66, 1.5, -11.6), anchor: V(5.9, 0, -11.9) });

  const chockRack = P.group(P.box(0.69, 0.05, 0.03, MAT.darkSteel, { y: 0.435, z: -0.205 }));
  for (const x of [-0.32, 0.32]) chockRack.add(P.box(0.05, 0.62, 0.05, MAT.darkSteel, { x, y: 0.31, z: -0.205 }), P.box(0.07, 0.02, 0.42, MAT.darkSteel, { x, y: 0.07, z: -0.01 }));
  chockRack.add(P.box(0.69, 0.04, 0.03, MAT.darkSteel, { y: 0.2, z: -0.205 }));
  for (const x of [-0.17, 0.17]) chockRack.add(P.box(0.2, 0.025, 0.43, MAT.darkSteel, { x, y: 0.4675, z: 0.005 }), P.box(0.2, 0.07, 0.025, MAT.darkSteel, { x, y: 0.49, z: 0.2325 }));
  const rackChocks = [];
  for (const x of [-0.17, 0.17]) { const c = P.makeChock().group; c.position.set(x, 0.48, 0); c.rotation.y = Math.PI / 2; chockRack.add(c); rackChocks.push(c); }
  chockRack.position.set(-6.9, 0, -2.5);
  add(chockRack); colBox(-6.9, -2.5, 0.8, 0.5, { h: 0.75, kind: 'equipamento' });
  targets.add('chock.rack', chockRack, { point: V(-6.9, 0.6, -2.5), anchor: V(-6.0, 0, -2.5) });

  const reelCol = P.makeColumn(2.2, MAT.steelGrey, 0.16); reelCol.position.set(-7.25, 0, -6.6); add(reelCol);
  const reel = P.makeGroundReel(); reel.group.position.set(-7.18, 0, -6.6); reel.group.rotation.y = Math.PI / 2; add(reel.group);
  const monitorCol = P.makeColumn(2.2, MAT.steelGrey, 0.16); monitorCol.position.set(-7.25, 0, -7.4); add(monitorCol);
  const monitor = P.makeGroundMonitor(); monitor.group.position.set(-7.18, 0, -7.4); monitor.group.rotation.y = Math.PI / 2; add(monitor.group);
  add(P.pipePath([V(-7.18, 1.36, -7.4), V(-7.18, 0.95, -7.37), V(-7.18, 0.7, -7.1), V(-7.18, 0.72, -6.9), V(-7.18, 0.9, -6.8)], 0.01, MAT.blackPlastic, { bend: 0.15, radial: 6 }));
  colliders.push(P.colliderFrom([reelCol, reel.group, monitorCol, monitor.group], { kind: 'equipamento' }));
  targets.add('ground.reel', reel.group, { point: V(-7.0, 1.1, -6.6), anchor: V(-6.1, 0, -6.6) });
  targets.add('ground.monitor', monitor.group, { point: V(-7.0, 1.55, -7.4), anchor: V(-6.1, 0, -7.4) });

  const lockbox = P.makeLockbox({ detalhado: true }); lockbox.group.position.set(7.42, 0, 3.0); lockbox.group.rotation.y = -Math.PI / 2; add(lockbox.group);
  add(P.group(P.cyl(0.08, 0.08, 2.0, MAT.steelGrey, { y: 1.0 }), P.cyl(0.14, 0.14, 0.04, MAT.darkSteel, { y: 0.02 })).translateX(7.55).translateZ(3.0));
  colBox(7.5, 3.0, 0.4, 0.6, { h: 2.0, kind: 'equipamento' });
  targets.add('lockbox', lockbox.group, { point: V(7.3, 1.45, 3.0), anchor: V(6.4, 0, 3.0) });

  const radio = P.makeRadio({ detalhado: true }); radio.group.position.set(-7.4, 0, 13.0); radio.group.rotation.y = Math.PI / 2; add(radio.group);
  colliders.push(P.colliderFrom(radio.group, { ground: false, kind: 'equipamento' }));
  targets.add('radio', radio.group, { point: V(-7.3, 1.45, 13.0), anchor: V(-6.4, 0, 13.0) });

  const sampleBox = P.group(P.rbox(0.5, 0.35, 0.3, 0.02, paint('#e9ecee', 0.5, 0), { y: 1.1 }), P.cyl(0.035, 0.035, 1.0, MAT.steelGrey, { y: 0.5 }));
  sampleBox.add(P.rbox(0.52, 0.02, 0.32, 0.008, paint('#e9ecee', 0.5, 0), { y: 1.282 }));
  const ferragens = [new THREE.BoxGeometry(0.05, 0.05, 0.016).translate(0, 1.258, 0.162),
    ...[-0.16, 0.16].map(x => new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8).rotateZ(Math.PI / 2).translate(x, 1.277, -0.16))];
  sampleBox.add(P.mesh(mergeGeometries(ferragens), MAT.steelGrey));
  ferragens.forEach(g => g.dispose());
  const tex = boardTexture('FRASCOS', 'amostra', { w: 512, h: 256, frame: true });
  sampleBox.add(P.mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshBasicMaterial({ map: tex }), { y: 1.12, z: 0.151, cast: false }));
  const spareBottle = P.makeSampleBottle(); spareBottle.group.position.set(0.12, 1.292, 0); sampleBox.add(spareBottle.group);
  sampleBox.position.set(7.2, 0, -8.6); sampleBox.rotation.y = -Math.PI / 2;
  add(sampleBox); colBox(7.2, -8.6, 0.4, 0.6, { h: 1.45, kind: 'equipamento' });
  targets.add('sample.box', sampleBox, { point: V(7.05, 1.15, -8.6), anchor: V(6.2, 0, -8.6) });

  const hoseRack = new THREE.Group();
  for (const z of [-0.8, 0.8]) hoseRack.add(P.box(0.08, 1.0, 0.08, MAT.steelGrey, { y: 0.5, z }), P.box(0.5, 0.06, 0.12, MAT.steelGrey, { y: 0.98, z }));
  hoseRack.add(P.box(0.08, 0.06, 1.6, MAT.steelGrey, { y: 0.98 }));
  const coil = new THREE.Group();
  const VOLTA = { R: 0.3, pitch: 0.036, turns: 6, r: 0.03 };
  const rolo = P.helix({ ...VOLTA, mat: MAT.hoseRubber, segs: 240 }); rolo.position.y = 1.04;
  coil.add(rolo);
  for (const [y, ry] of [[1.04, 0], [1.04 + VOLTA.pitch * VOLTA.turns, Math.PI]]) {
    const eng = P.makeCamlock(0.032).group;
    eng.traverse(o => { if (o.isMesh) { o.material = MAT.galvanized; o.castShadow = false; } });
    eng.position.set(VOLTA.R, y, ry ? 0.07 : -0.07); eng.rotation.y = ry;
    coil.add(eng);
  }
  const hoseTag = P.mesh(new THREE.PlaneGeometry(0.14, 0.08), new THREE.MeshStandardMaterial({ map: boardTexture('TESTE HIDROSTÁTICO', 'válido até 03/2027', { w: 512, h: 292, stripe: '#2f7d4f', frame: true }), side: THREE.DoubleSide }), { x: 0.335, y: 1.1, z: 0.0, ry: Math.PI / 2, cast: false });
  coil.add(hoseTag);
  hoseRack.add(coil);
  hoseRack.position.set(6.6, 0, -14.4);
  add(hoseRack); colliders.push(P.colliderFrom(hoseRack, { kind: 'equipamento' }));
  targets.add('hose.rack', coil, { point: V(6.3, 1.0, -14.4), anchor: V(5.4, 0, -14.4) });

  const brilha = (hex, r, m) => { const mm = paint(hex, r, m).clone(); mm.emissive.set(hex); mm.emissiveIntensity = 0.3; return mm; };
  const acesos = new Map();
  const lit = (hex, r = 0.6, m = 0) => { const k = `${hex}|${r}|${m}`; if (!acesos.has(k)) acesos.set(k, brilha(hex, r, m)); return acesos.get(k); };
  const laje = paint('#9aa5ad', 0.7, 0.1);
  const pingadeira = (g, w, d, y) => {
    for (const s of [-1, 1]) g.add(P.box(w + 0.06, 0.03, 0.05, MAT.darkSteel, { y: y - 0.015, z: s * (d / 2 + 0.005), cast: false }),
      P.box(0.05, 0.03, d - 0.04, MAT.darkSteel, { x: s * (w / 2 + 0.005), y: y - 0.015, cast: false }));
  };

  const locker = new THREE.Group();
  const lx = -11.5, lz = 9;
  locker.add(P.box(4.2, 0.08, 5, MAT.concrete, { y: 0.04, cast: false }));
  locker.add(P.box(0.15, 3.0, 5, MAT.white, { x: -2.1, y: 1.5 }));
  locker.add(P.box(4.2, 3.0, 0.15, MAT.white, { y: 1.5, z: -2.5 }));
  locker.add(P.box(4.2, 3.0, 0.15, MAT.white, { y: 1.5, z: 2.5 }));
  locker.add(P.box(4.6, 0.12, 5.4, laje, { y: 3.06 }), P.box(4.05, 0.04, 4.85, lit('#eef0f1'), { x: 0.02, y: 2.98, cast: false }));
  pingadeira(locker, 4.6, 5.4, 3.0);
  const vtex = boardTexture('VESTIÁRIO · EPI', null, { w: 1024, h: 200, emblem: EMBLEMA.vestiario });
  const vBoard = P.makeSign(vtex, 2.2, 0.43, { glow: 0.35 }); vBoard.position.set(0.3, 2.6, 2.605); locker.add(vBoard);
  const { group: cab, door } = P.makeLockers({ bodyMat: paint('#6e7f8c', 0.45, 0.6), doorMat: paint('#7e909d', 0.4, 0.6) });
  cab.position.set(-1.65, 0, 0.6); cab.rotation.y = Math.PI / 2;
  locker.add(cab);
  const bench = P.makeSlatBench(); bench.position.set(-1.6, 0, -1.45);
  locker.add(bench, P.makeHangerRod({ x: -1.95, y: 1.85, z0: -2.1, z1: -0.2, parede: -2.025, ganchos: [-1.6, -1.04, -0.55] }));
  locker.position.set(lx, 0, lz);
  add(locker);
  const wall = { h: 3.12, kind: 'estrutura' };
  colBox(lx - 2.1, lz, 0.3, 5.2, wall); colBox(lx, lz - 2.5, 4.4, 0.3, wall); colBox(lx, lz + 2.5, 4.4, 0.3, wall);
  colBox(lx - 1.6, lz + 0.6, 0.6, 1.9, { h: 1.9, kind: 'equipamento' });
  colBox(lx - 1.6, lz - 1.45, 0.5, 1.6, { h: 0.51, kind: 'equipamento' });
  colBox(lx, lz, 4.6, 5.4, { y0: 3.0, h: 0.12, kind: 'estrutura' });
  targets.add('locker', door, { point: V(lx - 1.3, 1.2, lz + 0.6), anchor: V(lx - 0.5, 0, lz + 0.6) });
  const epiYellow = paint('#e4de50', 0.5, 0);
  const epiParts = {
    'epi.suit': P.group(P.box(0.5, 0.75, 0.12, epiYellow, { y: 1.42 }), P.box(0.16, 0.6, 0.1, epiYellow, { x: -0.13, y: 0.8 }), P.box(0.16, 0.6, 0.1, epiYellow, { x: 0.13, y: 0.8 })),
    'epi.boots': P.group(P.box(0.12, 0.38, 0.3, paint('#141414', 0.45, 0), { x: -0.08, y: 0.7 }), P.box(0.12, 0.38, 0.3, paint('#141414', 0.45, 0), { x: 0.08, y: 0.7 })),
    'epi.gloves': P.group(P.box(0.08, 0.32, 0.05, paint('#2e9b4e', 0.6, 0), { x: -0.06, y: 1.68 }), P.box(0.08, 0.32, 0.05, paint('#2e9b4e', 0.6, 0), { x: 0.06, y: 1.68 })),
    'epi.mask': P.group(P.rbox(0.16, 0.14, 0.12, 0.05, paint('#202428', 0.4, 0), { y: 0.64 }), P.cyl(0.042, 0.042, 0.05, paint('#0b0b0c', 0.6, 0), { x: -0.095, y: 0.6, z: 0.04, rz: Math.PI / 2 }), P.cyl(0.042, 0.042, 0.05, paint('#0b0b0c', 0.6, 0), { x: 0.095, y: 0.6, z: 0.04, rz: Math.PI / 2 }), P.cyl(0.03, 0.03, 0.04, paint('#0b0b0c', 0.6, 0), { y: 0.58, z: 0.075, rx: Math.PI / 2 })),
    'epi.hood': P.group(P.mesh(new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), epiYellow, { y: 1.62 })),
  };
  const epiPos = { 'epi.suit': [-1.88, -1.6], 'epi.boots': [-1.6, -1.65], 'epi.gloves': [-1.91, -1.04], 'epi.mask': [-1.6, -1.05], 'epi.hood': [-1.88, -0.55] };
  const EPI_GLB = { 'epi.suit': ['epi_suit', 0.75, 'topo'], 'epi.boots': ['epi_boots', 0.9, 'banco'], 'epi.gloves': [['epi_gloveL', 'epi_gloveR'], 0.9, 'topo'], 'epi.mask': ['epi_mask', 1.1, 'banco'], 'epi.hood': ['epi_hood', 0.8, 'topo'] };
  if (assets?.hazmatProps) {
    for (const [id, [name, sc, how]] of Object.entries(EPI_GLB)) {
      const one = nm => {
        let src; assets.hazmatProps.scene.traverse(o => { if (!src && o.name === nm) src = o; });
        if (!src) return null;
        const hanging = nm === 'epi_suit' && assets.hazmatGltf && buildHangingSuit(assets.hazmatGltf);
        const m = hanging || src.clone();
        m.traverse(o => { if (o.isMesh) { if (!hanging) o.material = Array.isArray(o.material) ? o.material.map(x => x.clone()) : o.material.clone(); o.castShadow = true; o.receiveShadow = true; } });
        m.updateMatrixWorld(true);
        return m;
      };
      const names = Array.isArray(name) ? name : [name];
      const ms = names.map(one).filter(Boolean);
      if (!ms.length) continue;
      const parts = ms.map((m, i) => {
        const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3());
        m.scale.setScalar(sc);
        const dx = ms.length > 1 ? (i - (ms.length - 1) / 2) * 0.14 : 0;
        m.position.set(-c.x * sc + dx, (how === 'topo' ? 1.82 - bb.max.y * sc : 0.51 - bb.min.y * sc), -c.z * sc);
        if (id === 'epi.suit' && assets.biohazard) {
          m.updateMatrixWorld(true);
          const V = (x, y, z) => new THREE.Vector3(x, y, z), top = bb.max.y - 0.1;
          suitDecals({ frame: m, target: m, bio: assets.biohazard, chestY: top - 0.28, chestX: 0.09 / sc, cx: c.x, k: 1 / sc, shoulderL: V(c.x + 0.185, top - 0.11, 0), shoulderR: V(c.x - 0.185, top - 0.11, 0), parent: { chest: m, shoulderL: m, shoulderR: m } });
        }
        return m;
      });
      epiParts[id] = P.group(...parts);
    }
  }
  for (const [id, g] of Object.entries(epiParts)) {
    const [ex, ez] = epiPos[id];
    g.position.set(lx + ex, 0, lz + ez); g.rotation.y = Math.PI / 2;
    add(g);
    targets.add(id, g, { anchor: V(lx - 0.6, 0, lz + ez), radius: 1.8 });
  }

  const timeclock = P.makeTimeClock();
  timeclock.group.position.set(lx + 1.2, 1.3, lz - 2.375);
  add(timeclock.group); colBox(lx + 1.2, lz - 2.35, 0.4, 0.14, { y0: 1.05, h: 0.6, kind: 'equipamento' });
  timeclock.show([PONTO.visorTitulo, PONTO.visorEspera]);
  targets.add('timeclock', timeclock.group, { point: V(lx + 1.2, 1.3, lz - 2.32), anchor: V(lx + 1.2, 0, lz - 1.75) }).disabled = true;

  const acWhite = paint('#eceff0', 0.55, 0.05);
  const splitIndoor = (w = 0.9) => P.group(
    P.rbox(w, 0.28, 0.2, 0.04, acWhite, { y: 0 }),
    P.box(w * 0.86, 0.025, 0.04, MAT.darkSteel, { y: -0.1, z: 0.09 }),
    P.box(0.04, 0.02, 0.01, paint('#3fb96b', 0.4, 0), { x: w * 0.36, y: 0.06, z: 0.101, cast: false }));
  const condenser = () => P.group(
    P.box(0.8, 0.55, 0.3, acWhite, { y: 0.34 }),
    P.cyl(0.19, 0.19, 0.012, MAT.darkSteel, { y: 0.36, z: 0.152, rx: Math.PI / 2 }, 20),
    P.box(0.06, 0.06, 0.32, MAT.darkSteel, { x: -0.3, y: 0.03 }), P.box(0.06, 0.06, 0.32, MAT.darkSteel, { x: 0.3, y: 0.03 }));
  const condenserWall = () => P.group(
    P.box(0.8, 0.55, 0.3, acWhite, { y: 0 }),
    P.cyl(0.19, 0.19, 0.012, MAT.darkSteel, { y: 0.02, z: 0.152, rx: Math.PI / 2 }, 20),
    P.box(0.05, 0.05, 0.22, MAT.darkSteel, { x: -0.28, y: -0.31, z: -0.26 }), P.box(0.05, 0.05, 0.22, MAT.darkSteel, { x: 0.28, y: -0.31, z: -0.26 }),
    P.box(0.04, 0.04, 0.3, MAT.darkSteel, { x: -0.28, y: -0.36, z: -0.2, rx: -0.6 }), P.box(0.04, 0.04, 0.3, MAT.darkSteel, { x: 0.28, y: -0.36, z: -0.2, rx: -0.6 }));
  const lab = new THREE.Group();
  const labWall = paint('#e3e6e8', 0.6, 0);
  const holes = [{ z0: -2.1, z1: -0.5, y0: 0.95, y1: 2.22 }, { z0: 0.15, z1: 0.85, y0: 0.98, y1: 1.78 }];
  const ys = [0, 0.95, 0.98, 1.78, 2.22, 3.2];
  for (let i = 0; i < ys.length - 1; i++) {
    let z = -3;
    for (const h of holes.filter(h => h.y0 <= ys[i] && h.y1 >= ys[i + 1]).concat({ z0: 3, z1: 3 })) {
      if (h.z0 > z) lab.add(P.box(0.12, ys[i + 1] - ys[i], h.z0 - z, labWall, { x: -1.94, y: (ys[i] + ys[i + 1]) / 2, z: (z + h.z0) / 2 }));
      z = h.z1;
    }
  }
  lab.add(P.box(0.12, 3.2, 6, labWall, { x: 1.94, y: 1.6 }), P.box(3.76, 3.2, 0.12, labWall, { y: 1.6, z: -2.94 }), P.box(3.76, 3.2, 0.12, labWall, { y: 1.6, z: 2.94 }),
    P.box(3.76, 0.05, 5.76, paint('#9aa5ad', 0.7, 0.1), { y: 0.025 }));
  const labGlow = new THREE.MeshStandardMaterial({ color: '#c4dced', emissive: '#a9cbe6', emissiveIntensity: 0.4, roughness: 0.9 });
  lab.add(P.box(0.02, 3.0, 5.7, labGlow, { x: 1.86, y: 1.6, cast: false }));
  lab.add(P.box(1.4, 0.04, 0.3, new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff6e2', emissiveIntensity: 1.1 }), { x: -0.8, y: 3.18, z: -1.3, ry: Math.PI / 2, cast: false }));
  lab.add(P.box(0.34, 0.04, 2.2, MAT.galvanized, { x: 1.72, y: 1.75, z: -1.3, cast: false }));
  const benchMat = paint('#d7dde2', 0.35, 0.4);
  lab.add(P.box(0.64, 0.05, 1.9, benchMat, { x: -1.58, y: 0.78, z: -1.3, cast: false }));
  for (const z of [-2.2, -0.4]) lab.add(P.box(0.05, 0.72, 0.05, MAT.galvanized, { x: -1.3, y: 0.405, z, cast: false }));
  const chair = paint('#2b343c', 0.6, 0.3);
  lab.add(P.box(0.42, 0.06, 0.42, chair, { x: -1.0, y: 0.46, z: -1.3, cast: false }), P.box(0.06, 0.5, 0.4, chair, { x: -0.77, y: 0.74, z: -1.3, cast: false }),
    P.cyl(0.03, 0.03, 0.42, MAT.galvanized, { x: -1.0, y: 0.23, z: -1.3, cast: false }, 8), P.cyl(0.22, 0.22, 0.04, chair, { x: -1.0, y: 0.05, z: -1.3, cast: false }, 12));
  const flask = ['#2f9be8', '#f2a32c', '#3fbf6f', '#2f9be8'];
  flask.forEach((c, i) => {
    const liquid = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.3 });
    if (i < 3) lab.add(P.cyl(0.03, 0.065, 0.13, liquid, { x: -1.62, y: 0.87, z: -2.15 + i * 0.12, cast: false }, 12));
    lab.add(P.cyl(0.04, 0.04, 0.16, liquid, { x: 1.68, y: 1.845, z: -2.0 + i * 0.45, cast: false }, 10));
  });
  for (const [w, h, y, z] of [[1.72, 0.06, 2.24, -1.3], [1.72, 0.07, 0.93, -1.3], [0.06, 1.32, 1.585, -2.13], [0.06, 1.32, 1.585, -0.47]]) {
    lab.add(P.box(0.08, h, w, MAT.darkSteel, { x: -2.02, y, z, cast: false }));
  }
  lab.add(P.box(4.4, 0.15, 6.4, laje, { y: 3.27 }), P.box(3.76, 0.012, 5.76, lit('#eef0f1'), { y: 3.19, cast: false }));
  pingadeira(lab, 4.4, 6.4, 3.195);
  const labTex = boardTexture('LABORATÓRIO', 'controle de qualidade', { w: 1024, h: 300, emblem: EMBLEMA.laboratorio });
  const labBoard = P.makeSign(labTex, 2.4, 0.7, { glow: 0.35 }); labBoard.position.set(-2.028, 2.7, 0); labBoard.rotation.y = -Math.PI / 2; lab.add(labBoard);
  const labGlass = MAT.glass.clone(); labGlass.opacity = 0.14; labGlass.depthWrite = false;
  const hatch = new THREE.Group();
  const alu = paint('#9aa5ad', 0.35, 0.7);
  for (const [h, w, y, z] of [[0.05, 0.8, 1.805, 0], [0.05, 0.8, 0.955, 0], [0.85, 0.05, 1.38, -0.375], [0.85, 0.05, 1.38, 0.375]]) hatch.add(P.box(0.07, h, w, alu, { y, z }));
  const counter = P.box(0.28, 0.04, 0.8, alu, { x: -0.1, y: 0.935 }), tray = P.box(0.2, 0.025, 0.34, MAT.inox, { x: -0.13, y: 0.965 });
  hatch.add(counter, tray);
  const labPane = new THREE.Group();
  labPane.add(P.box(0.015, 0.8, 0.7, labGlass, { y: 1.38, cast: false }), P.box(0.035, 0.04, 0.7, alu, { y: 0.995, cast: false }), P.box(0.05, 0.035, 0.16, MAT.darkSteel, { x: -0.025, y: 1.05, cast: false }));
  labPane.position.x = 0.04;
  hatch.add(labPane);
  const plateTex = boardTexture('AMOSTRAS', null, { w: 512, h: 128, frame: true });
  hatch.add(P.mesh(new THREE.PlaneGeometry(0.5, 0.125), new THREE.MeshStandardMaterial({ map: plateTex, emissive: '#ffffff', emissiveMap: plateTex, emissiveIntensity: 0.3 }), { x: 0.027, y: 1.95, ry: -Math.PI / 2, cast: false }));
  const labLed = P.mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({ color: '#1b242c', emissive: '#223038', emissiveIntensity: 0.3 }), { x: -0.04, y: 1.62, z: 0.48, cast: false });
  labLed.userData.noGlow = true;
  hatch.add(P.box(0.03, 0.12, 0.12, MAT.darkSteel, { x: -0.015, y: 1.62, z: 0.48 }), labLed);
  hatch.position.set(-2.03, 0, 0.5);
  lab.add(hatch);
  lab.add(P.box(0.02, 1.27, 1.6, labGlass, { x: -1.99, y: 1.585, z: -1.3, cast: false }));
  const labBench = P.makeLabBench();
  labBench.pc.position.set(-1.78, 0.805, -1.3); labBench.analyzer.position.set(-1.58, 0.805, -0.62); lab.add(labBench.pc, labBench.analyzer);
  const labAc = splitIndoor(1.0); labAc.position.set(1.78, 2.6, -1.3); labAc.rotation.y = -Math.PI / 2; lab.add(labAc);
  const labCond = condenserWall(); labCond.position.set(2.0 + 0.35, 1.7, 1.4); labCond.rotation.y = Math.PI / 2; lab.add(labCond);
  lab.position.set(10.5, 0, -6.5);
  add(lab); colBox(10.5, -6.5, 4.1, 6.1, { h: 3.35, kind: 'estrutura' });
  colBox(10.5 + 2.35, -6.5 + 1.4, 0.45, 0.84, { y0: 1.3, h: 0.7, kind: 'equipamento' });
  colliders.push(P.colliderFrom([counter, tray], { ground: false, kind: 'equipamento' }));
  targets.add('lab.hatch', hatch, { point: V(8.4, 1.2, -6.0), anchor: V(7.6, 0, -6.0) });

  const frame = (w, h, d, x, y, z, ry = 0, mid = true) => {
    const g = new THREE.Group(), t = 0.05;
    g.add(P.box(w + t * 2, t, d, MAT.darkSteel, { y: h / 2 + t / 2 - 0.004 }), P.box(w + t * 2, t, d, MAT.darkSteel, { y: -h / 2 - t / 2 + 0.004 }),
      P.box(t, h, d, MAT.darkSteel, { x: -w / 2 - t / 2 + 0.004 }), P.box(t, h, d, MAT.darkSteel, { x: w / 2 + t / 2 - 0.004 }));
    if (mid) g.add(P.box(0.015, h, d, MAT.darkSteel));
    g.position.set(x, y, z); g.rotation.y = ry; return g;
  };
  const booth = new THREE.Group();
  const bodyMat = brilha('#d7dbdd', 0.6, 0); bodyMat.emissiveIntensity = 0.12;
  const boothGlass = MAT.glass.clone(); boothGlass.depthWrite = false;
  const T = 0.12, H = 2.8;
  const wallWith = (len, holes) => {
    const g = new THREE.Group();
    const ys = [...new Set([0, H, ...holes.flatMap(h => [h.y0, h.y1])])].sort((p, q) => p - q);
    for (let i = 0; i < ys.length - 1; i++) {
      let x = -len / 2;
      for (const h of holes.filter(h => h.y0 <= ys[i] && h.y1 >= ys[i + 1]).sort((p, q) => p.x0 - q.x0).concat({ x0: len / 2, x1: len / 2 })) {
        if (h.x0 > x + 1e-4) g.add(P.box(h.x0 - x, ys[i + 1] - ys[i], T, bodyMat, { x: (x + h.x0) / 2, y: (ys[i] + ys[i + 1]) / 2 }));
        x = Math.max(x, h.x1);
      }
    }
    return g;
  };
  const front = wallWith(3, [{ x0: -1.2, x1: 0, y0: 1.15, y1: 2.05 }, { x0: 0.3, x1: 1.2, y0: 0, y1: 2.0 }]); front.position.z = 1.44;
  const west = wallWith(3 - 2 * T, [{ x0: -1.0, x1: 1.0, y0: 1.15, y1: 2.05 }]); west.rotation.y = Math.PI / 2; west.position.x = -1.44;
  const east = wallWith(3 - 2 * T, []); east.rotation.y = Math.PI / 2; east.position.x = 1.44;
  const back = wallWith(3, []); back.position.z = -1.44;
  booth.add(front, west, east, back, P.box(3, 0.05, 3, lit('#9aa5ad', 0.7, 0.1), { y: 0.025, cast: false }), P.box(3.4, 0.12, 3.4, laje, { y: 2.86 }));
  pingadeira(booth, 3.4, 3.4, 2.8);
  booth.add(P.box(2.9, 0.04, 2.9, lit('#eef0f1'), { y: 2.78, cast: false }));
  for (const [gx, gz, ry, w] of [[-0.6, 1.505, 0, 1.2], [-1.505, 0, -Math.PI / 2, 2.0]]) {
    const gp = new THREE.Group(); gp.position.set(gx, 1.6, gz); gp.rotation.y = ry;
    gp.add(P.box(w, 0.9, 0.012, boothGlass, { z: 0.012, cast: false }), frame(w, 0.9, 0.06, 0, 0, 0.005));
    booth.add(gp);
  }
  const boothDoor = new THREE.Group(); boothDoor.position.set(1.2, 0, 1.52);
  boothDoor.add(P.box(0.9, 2.0, 0.05, paint('#3c4a55', 0.5, 0.3), { x: -0.45, y: 1.0 }), P.box(0.5, 0.6, 0.06, boothGlass, { x: -0.45, y: 1.55, cast: false }),
    P.box(0.04, 0.16, 0.05, MAT.galvanized, { x: -0.82, y: 1.0, z: 0.05 }));
  booth.add(boothDoor, frame(0.9, 2.0, 0.07, 0.75, 1.0, 1.51, 0, false));
  booth.add(P.box(1.2, 0.04, 0.5, MAT.concrete, { x: 0.75, y: 0.02, z: 1.75, cast: false }));
  const gtex = boardTexture('GUARITA · SUPERVISÃO', null, { w: 1024, h: 160, emblem: EMBLEMA.guarita });
  const gBoard = P.makeSign(gtex, 2.6, 0.4, { glow: 0.35 }); gBoard.position.set(0, 2.55, 1.53); booth.add(gBoard);
  const wood = lit('#8a6a45', 0.7, 0), dark = lit('#2b3035', 0.5, 0.3);
  booth.add(P.box(1.5, 0.05, 0.6, wood, { x: -0.1, y: 0.74, z: -1.1 }), P.box(0.05, 0.72, 0.55, dark, { x: -0.8, y: 0.37, z: -1.1 }), P.box(0.05, 0.72, 0.55, dark, { x: 0.6, y: 0.37, z: -1.1 }), P.box(1.4, 0.4, 0.02, dark, { x: -0.1, y: 0.5, z: -1.36 }));
  const mailTex = emailTexture();
  const monScreen = P.box(0.46, 0.27, 0.01, new THREE.MeshStandardMaterial({ color: '#cfd8e0', map: mailTex, emissive: '#ffffff', emissiveMap: mailTex, emissiveIntensity: 0.85 }), { x: -0.15, y: 1.04, z: -1.185, cast: false });
  booth.add(P.box(0.52, 0.32, 0.03, dark, { x: -0.15, y: 1.04, z: -1.2 }), monScreen, P.box(0.05, 0.16, 0.05, dark, { x: -0.15, y: 0.85, z: -1.2 }), P.box(0.2, 0.015, 0.14, dark, { x: -0.15, y: 0.77, z: -1.2 }),
    P.box(0.4, 0.02, 0.14, lit('#cfd3d6'), { x: -0.15, y: 0.775, z: -0.95 }), P.box(0.06, 0.02, 0.1, dark, { x: 0.12, y: 0.775, z: -0.95 }),
    P.box(0.2, 0.42, 0.45, dark, { x: 0.45, y: 0.21 + 0.05, z: -1.1 }));
  for (const [bx, by, bz, c] of [[0.3, 0.78, -1.18, '#f2f2ef'], [0.3, 0.795, -1.18, '#c9a64a']]) booth.add(P.box(0.22, 0.015, 0.3, lit(c), { x: bx, y: by, z: bz }));
  booth.add(P.box(1.3, 0.04, 0.22, wood, { x: -0.1, y: 1.65, z: -1.3 }));
  let bx = -0.7; for (const [w, h, c] of [[0.05, 0.26, '#a33'], [0.04, 0.22, '#2d5f9e'], [0.06, 0.28, '#e8c44b'], [0.05, 0.24, '#3b7a4b'], [0.04, 0.27, '#7a3b7a'], [0.07, 0.25, '#d8d8d4'], [0.05, 0.23, '#a33'], [0.04, 0.26, '#2d5f9e'], [0.06, 0.24, '#e07b2a']]) { booth.add(P.box(w, h, 0.18, lit(c), { x: bx + w / 2, y: 1.67 + h / 2, z: -1.3 })); bx += w + 0.01; }
  booth.add(P.box(0.46, 0.05, 0.46, dark, { x: -0.15, y: 0.5, z: -0.3 }), P.box(0.46, 0.5, 0.05, dark, { x: -0.15, y: 0.78, z: -0.08 }), P.cyl(0.03, 0.03, 0.45, MAT.darkSteel, { x: -0.15, y: 0.25, z: -0.3 }, 8),
    P.box(0.5, 0.04, 0.05, MAT.darkSteel, { x: -0.15, y: 0.03, z: -0.3 }), P.box(0.05, 0.04, 0.5, MAT.darkSteel, { x: -0.15, y: 0.03, z: -0.3 }));
  const gRadio = P.makeRadio(); gRadio.group.position.set(1.31, 0, -0.55); gRadio.group.rotation.y = -Math.PI / 2; booth.add(gRadio.group);
  const hookRail = P.box(0.04, 0.04, 1.2, MAT.galvanized, { x: 1.4, y: 1.85, z: 0.3 });
  booth.add(hookRail, P.group(P.mesh(new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), lit('#f4f4f2'), { y: 0 })).translateX(1.3).translateY(1.7).translateZ(0.0), P.box(0.02, 0.14, 0.02, MAT.galvanized, { x: 1.37, y: 1.78, z: 0.0 }),
    P.box(0.1, 0.6, 0.45, lit('#ff7a1a'), { x: 1.34, y: 1.5, z: 0.5 }), P.box(0.06, 0.3, 0.2, lit('#2c3136'), { x: 1.36, y: 1.5, z: 0.85 }));
  const bAc = splitIndoor(); bAc.position.set(1.32, 2.4, -0.2); bAc.rotation.y = -Math.PI / 2; booth.add(bAc);
  const bCond = condenserWall(); bCond.position.set(1.5 + 0.35, 1.3, -0.2); bCond.rotation.y = Math.PI / 2; booth.add(bCond);
  booth.position.set(11.5, 0, 14.5);
  add(booth); colBox(11.5, 14.5, 3.1, 3.1, { h: 2.92, kind: 'estrutura' });
  colBox(11.5 + 1.75, 14.5 - 0.2, 0.5, 0.9, { y0: 0.85, h: 0.9, kind: 'equipamento' });

  for (const [x, z] of [[-10, 18], [10, 18], [-14, -10], [14, -14], [-20, 26], [20, 26]]) {
    const pole = P.group(P.cyl(0.08, 0.12, 8, MAT.galvanized, { y: 4 }), P.box(1.2, 0.08, 0.08, MAT.galvanized, { y: 7.9, x: 0.5 }),
      P.box(0.5, 0.12, 0.25, MAT.darkSteel, { y: 7.85, x: 1.05 }));
    const lente = P.box(0.44, 0.02, 0.2, paint('#ffffff', 0.5, 0, { emissive: '#fff6e2', emissiveIntensity: 1.2 }), { y: 7.78, x: 1.05, cast: false });
    lente.userData.lote = 'postes'; pole.add(lente);
    pole.position.set(x, 0, z); add(pole); colCircle(x, z, 0.2, { h: 8, kind: 'placa' });
  }
  const giantMat = paint('#cfd6db', 0.5, 0.35);
  const logoTex = boardTexture('MOURYON', null, { w: 1536, h: 400, brand: true });
  for (const [x, z, r, h] of [[-67, 50, 11, 16], [-29, 60, 10, 15], [-66, 78, 9, 14]]) {
    const t = P.group(P.cyl(r, r, h, giantMat, { y: h / 2 }, 64), tankTop(r, h));
    const logo = P.mesh(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 3.2, 64, 1, true, -0.55, 1.1), new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.5, transparent: true }), { y: h * 0.62, cast: false });
    logo.rotation.y = Math.atan2(-48 - x, 0);
    t.add(logo);
    t.position.set(x, 0, z); add(t); colCircle(x, z, r + 0.3, { h: h + 2.2, kind: 'estrutura' });
  }
  const stop = buildBusStop();
  stop.position.set(-42.0, 0, 40); stop.rotation.y = -Math.PI / 2; add(stop);
  const office = buildOffice(); add(office.group);

  const levels = { TQ01: 20, TQ02: 20 };
  function setTankLevel(L, pct) {
    levels[L] = pct;
    sights[L].position.y = visorY(pct);
  }
  setTankLevel('TQ01', 20); setTankLevel('TQ02', 20);

  return {
    root, colliders, targets, lines, levels, setTankLevel,
    props: { labBench, boothDoor, officeDoor: office.door, timeclock, panel, shower, reel, monitor, lockbox, radio, chainLine, chainCoil, signBoard, signTexOn, signTexOff, cones, rackChocks, coil, hoseRack, door, epiParts, spareBottle, sampleBox, hatch, labPane, labLed, roof, roofBeams, quebrarTelhado, tankGroups, postA: postA.group, postB: postB.group, signStand, chockRack },
    spawn: { pos: V(-3.8, 0, 17.5), yaw: Math.PI },
    truckSlot: { pos: V(0, 0, -7.24), yaw: 0 },
    truckWait: { pos: V(12, 0, 22), yaw: Math.PI / 2 },
    busStops: { tanks: V(-48, 0, 40), bay: V(-4, 0, 22) },
  };
}
