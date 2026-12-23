import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, paint, signTexture, stripes } from './materials.js';
import * as P from './props.js';
import { bundLayout } from './tanqueLayout.js';
import { createLabelAtlas } from './labelAtlas.js';
import { boardTexture, EMBLEMA } from './letreiros.js';
import { plumeEmitter } from './plumes.js';
import { buildTowerClimb } from './climb.js';
import { buildClorato } from './clorato.js';
import { buildPipeBridge } from './pipeBridge.js';

export function buildFactory(scene) {
  const root = new THREE.Group(); root.name = 'fabrica';
  scene.add(root);
  const colliders = [];
  const add = o => { root.add(o); return o; };
  const colBox = (cx, cz, w, d, extra = {}) => colliders.push({ type: 'box', cx, cz, hx: w / 2, hz: d / 2, rot: 0, ...extra });
  const colCircle = (cx, cz, r, extra = {}) => colliders.push({ type: 'circle', cx, cz, r, ...extra });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const plate = (tex, w, h, o) => P.mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), { cast: false, ...o });
  const steel = MAT.steelGrey, grate = MAT.grate, yellow = MAT.safetyYellow;

  const truckSlots = [];
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff6e2', emissiveIntensity: 1.2 });
  function bayShell(cx, label, sub, onu, stripe, tankLabel, tankMat, acidLine, side) {
    add(P.box(15.2, 0.06, 30, MAT.concrete, { x: cx, y: 0.03, z: -2, cast: false }));
    for (const s of [-1, 1]) add(P.box(0.2, 0.18, 30, MAT.concreteWall, { x: cx + s * 7.6, y: 0.09, z: -2 }));
    for (const x of [-7.6, 7.6]) for (const z of [-13, -4.3, 4.3, 13]) {
      add(P.makeColumn(6.5, steel, 0.3).translateX(cx + x).translateZ(z));
      colBox(cx + x, z, 0.42, 0.42, { h: 6.5, kind: 'estrutura' });
    }
    for (const x of [-7.6, 7.6]) add(P.box(0.25, 0.4, 26.4, steel, { x: cx + x, y: 6.3, z: 0 }));
    for (const z of [-13, -4.3, 4.3, 13]) add(P.box(15.5, 0.4, 0.25, steel, { x: cx, y: 6.3, z }));
    const { roof, frame: roofFrame, estrutura: roofBeams } = P.makeBayRoof({ cx, steel, trim: steel });
    add(roof); add(roofFrame); add(roofBeams);
    const tex = boardTexture(label, `${sub}   ·   ONU ${onu}`, { w: 2048, h: 420, stripe: null });
    const board = P.makeSign(tex, 9, 1.85); board.position.set(cx, 5.15, 13.15); add(board);
    for (const s of [-1, 1]) add(P.box(0.08, 0.14, 0.05, MAT.darkSteel, { x: cx + s * 3.5, y: 6.13, z: 13.12 }));
    add(P.box(0.12, 0.12, 26.4, steel, { x: cx, y: 6.2, z: 0, cast: false }));
    for (const z of [-9, 0, 9]) {
      add(P.box(0.06, 0.08, 0.06, MAT.darkSteel, { x: cx, y: 6.12, z, cast: false }));
      add(P.box(1.2, 0.08, 0.25, MAT.darkSteel, { x: cx, y: 6.05, z }));
      add(P.box(1.1, 0.02, 0.2, lampMat, { x: cx, y: 6.0, z, cast: false }));
    }
    const pump = P.makePump('#5a6f84', { detalhado: true }); pump.group.position.set(cx, 0.06, -14.9); add(pump.group);
    colBox(cx, -14.9, 1.5, 0.75, { h: 0.9, kind: 'equipamento' });
    const sucPipe = add(P.pipe([V(cx + 0.25, 0.44, -12.3), V(cx + 0.25, 0.44, -14.55)], 0.055, paint(stripe, 0.45, 0.2)));
    for (const sz of [-12.9, -14.0]) add(P.box(0.16, 0.385, 0.12, MAT.darkSteel, { x: cx + 0.25, y: 0.1925, z: sz }));
    colliders.push(P.colliderFrom(sucPipe, { kind: 'equipamento' }));
    const tzt = -28.5, tr = 2.2, th = 9, zs = tzt + tr + 0.3;
    const bend = (pts, rad) => {
      const out = [pts[0]];
      for (let i = 1; i < pts.length - 1; i++) {
        const a = pts[i - 1], b = pts[i], c = pts[i + 1];
        const d1 = b.clone().sub(a), d2 = c.clone().sub(b), r = Math.min(rad, d1.length() / 2, d2.length() / 2);
        const p0 = b.clone().addScaledVector(d1.normalize(), -r), p1 = b.clone().addScaledVector(d2.normalize(), r);
        for (let k = 0; k <= 5; k++) { const u = k / 5; out.push(p0.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(p1, u * u)); }
      }
      out.push(pts[pts.length - 1]);
      return out;
    };
    const px = cx + 3.0, pzs = -25.4;
    add(P.pipe(bend([V(cx + 0.25, 0.83, -14.9), V(cx + 0.25, 3.4, -14.9), V(cx + 0.25, 3.4, pzs), V(px, 3.4, pzs), V(px, th + 0.35, pzs), V(px, th + 0.35, tzt), V(cx, th + 0.35, tzt)], 0.35), 0.05, paint(stripe, 0.45, 0.2)));
    colBox(px, pzs, 0.14, 0.14, { h: th + 0.4, kind: 'equipamento' });
    for (let z = -18; z >= -24; z -= 3) {
      add(P.group(P.box(0.15, 3.5, 0.15, MAT.steelGrey, { x: -3.0, y: 1.75 }), P.box(0.15, 3.5, 0.15, MAT.steelGrey, { x: 3.0, y: 1.75 }), P.box(6.3, 0.15, 0.2, MAT.steelGrey, { y: 3.28 })).translateX(cx).translateZ(z));
      colBox(cx - 3.0, z, 0.3, 0.3, { h: 3.5, kind: 'estrutura' }); colBox(cx + 3.0, z, 0.3, 0.3, { h: 3.5, kind: 'estrutura' });
    }
    colliders.push(P.colliderFrom(new THREE.Box3(V(cx + 0.2, 0, -14.95), V(cx + 0.3, 3.45, -14.85)), { kind: 'equipamento' }));
    const t = P.makeStorageTank({ r: 2.2, h: 9, mat: tankMat, label: tankLabel, sub, lineColor: stripe });
    t.group.position.set(cx, 0, -28.5); add(t.group);
    colCircle(cx, -28.5, 2.25, { h: 10, kind: 'estrutura' });
    const bacia = bundLayout({ cx, cz: -28.5, size: 8 });
    for (const p of bacia.walls) add(P.box(p.w, 1.0, p.d, MAT.concreteWall, { x: p.x, y: 0.5, z: p.z }));
    for (const k of bacia.colliders) colBox(k.cx, k.cz, k.w, k.d, { h: k.h, kind: 'estrutura' });
    const comporta = P.makeBundGate(); comporta.position.set(bacia.gate.x, 0, bacia.gate.z); add(comporta);
    truckSlots.push({ pos: V(cx, 0, -7.24), yaw: 0 });
    extinguisher(cx + 7.35, -4.3, -Math.PI / 2, { detalhado: true });
    const mk = P.makeChainPost;
    for (const x of [-6.4, 6.4]) { const post = mk(); post.group.position.set(cx + x, 0, 13.8); add(post.group); colCircle(cx + x, 13.8, 0.2, { h: 1.03, kind: 'placa' }); }
    add(P.makeChain(V(cx - 6.4, 0.95, 13.8), V(cx + 6.4, 0.95, 13.8), 0.35));
    colBox(cx, 13.8, 12.8, 0.1, { h: 1.0, kind: 'placa' });
    for (const x of [-3.5, -1.2, 1.2, 3.5]) { const c = P.makeCone(); c.position.set(cx + x, 0, 14.4); add(c); colCircle(cx + x, 14.4, 0.17, { h: 0.65, kind: 'placa' }); }
    const redTex = signTexture([{ text: 'DESCARGA EM', size: 130, color: '#fff' }, { text: 'ANDAMENTO', size: 130, color: '#fff' }, { text: 'PROIBIDA A ENTRADA', size: 70, color: '#ffd400' }], { w: 1024, h: 640, bg: '#c41e24', border: '#fff' });
    const yelTex = signTexture([{ text: 'CUIDADO', size: 130 }, { text: 'ÁREA DE ÁCIDOS', size: 80, weight: 700 }, { text: acidLine, size: 62, weight: 700 }], { w: 1024, h: 560, bg: '#f2c200', border: '#111' });
    for (const [dx, tex, w, h] of [[7.4 * side, redTex, 1.0, 0.62], [8.6 * side, yelTex, 1.1, 0.6]]) {
      const sp = signPost(cx + dx, 15.4, tex, w, h); add(sp);
      colCircle(cx + dx, 15.4, 0.12, { h: 1.84, kind: 'placa' });
      colliders.push(P.colliderFrom(sp.userData.board, { ground: false, kind: 'placa' }));
    }
  }

  let extintorTex = null;
  function extinguisher(x, z, ry, { detalhado = false } = {}) {
    const body = [P.cyl(0.09, 0.09, 0.5, MAT.fireRed, { y: 0.95 }, 14), P.cyl(0.03, 0.05, 0.08, MAT.blackPlastic, { y: 1.24 }, 8),
      P.box(0.1, 0.04, 0.03, MAT.blackPlastic, { y: 1.3, z: 0.04 })];
    if (detalhado) {
      body.splice(0, 3, P.lathe([[0, 0.7], [0.082, 0.7], [0.09, 0.715], [0.09, 1.12], [0.082, 1.165], [0.06, 1.195], [0.03, 1.21], [0, 1.21]], MAT.fireRed, 20),
        P.cyl(0.026, 0.032, 0.07, MAT.blackPlastic, { y: 1.24 }, 10), P.box(0.1, 0.018, 0.028, MAT.blackPlastic, { y: 1.3, z: 0.035 }),
        P.box(0.09, 0.016, 0.028, MAT.blackPlastic, { y: 1.268, z: 0.045, rx: 0.2 }));
    }
    const g = P.group(...body);
    if (detalhado) {
      g.add(P.cyl(0.022, 0.022, 0.018, MAT.galvanized, { y: 1.235, z: 0.04, rx: Math.PI / 2 }, 14), P.cyl(0.017, 0.017, 0.004, MAT.white, { y: 1.235, z: 0.05, rx: Math.PI / 2 }, 14));
      g.add(P.pipePath([V(0.025, 1.24, 0), V(0.11, 1.23, 0), V(0.112, 0.93, 0.015)], 0.012, MAT.blackPlastic, { bend: 0.05, radial: 8 }),
        P.cyl(0.013, 0.022, 0.09, MAT.blackPlastic, { x: 0.112, y: 0.885, z: 0.015 }, 10));
      g.add(P.mesh(new THREE.TorusGeometry(0.093, 0.007, 6, 24), MAT.darkSteel, { y: 1.08, rx: Math.PI / 2 }), P.box(0.07, 0.05, 0.012, MAT.darkSteel, { y: 1.08, z: -0.095 }));
      const etiqueta = rotuloCurvo('extintor', 0.0912, 0.1, 0.14, { y: 0.93 });
      g.add(etiqueta);
      for (const s of [-1, 1]) g.add(P.box(0.54, 0.005, 0.04, yellow, { y: 0.0645, z: s * 0.25, cast: false }), P.box(0.04, 0.005, 0.46, yellow, { x: s * 0.25, y: 0.0645, cast: false }));
    }
    extintorTex ||= signTexture([{ text: 'EXTINTOR', size: 110, color: '#fff' }], { w: 512, h: 200, bg: '#c41e24', border: '#fff' });
    const board = P.makeSign(extintorTex, 0.4, 0.16); board.position.set(0, 1.75, -0.085); g.add(board);
    g.add(P.box(0.5, 0.5, 0.02, paint('#c41e24', 0.6, 0), { y: detalhado ? 0.052 : 0.02, z: 0.0, rx: -Math.PI / 2, cast: false }));
    g.position.set(x, 0, z); g.rotation.y = ry;
    add(g);
    colliders.push(P.colliderFrom(body, { ground: false, kind: 'equipamento' }));
    return g;
  }

  bayShell(-25, 'BAIA 01 · SODA CÁUSTICA', 'SODA CÁUSTICA 50%', '80/1824', '#c41e24', 'TQ-11', MAT.tankWhite, 'SODA CÁUSTICA', -1);
  bayShell(25, 'BAIA 03 · HIPOCLORITO', 'HIPOCLORITO DE SÓDIO 12%', '80/1791', '#2f7d4f', 'TQ-31', paint('#d6dde2', 0.4, 0.3), 'HIPOCLORITO DE SÓDIO', 1);
  extinguisher(-7.35, 4.3, Math.PI / 2, { detalhado: true });
  extinguisher(7.35, -4.3, -Math.PI / 2, { detalhado: true });

  const pipeColors = ['#e8701c', '#1f8f4a', '#2f6fb6', '#c41e24', '#e2b100', '#8d959c'];
  const pipeMats = pipeColors.map(c => paint(c, 0.45, 0.25));
  for (let x = -40; x <= 40; x += 8) {
    add(P.group(P.box(0.3, 5.4, 0.3, steel, { y: 2.7, z: -1.2 }), P.box(0.3, 5.4, 0.3, steel, { y: 2.7, z: 1.2 }), P.box(0.25, 0.25, 3, steel, { y: 5.2 }), P.box(0.25, 0.25, 3, steel, { y: 3.9 })).translateX(x).translateZ(-36));
    colBox(x, -36 - 1.2, 0.4, 0.4, { h: 5.6, kind: 'estrutura' }); colBox(x, -36 + 1.2, 0.4, 0.4, { h: 5.6, kind: 'estrutura' });
  }
  pipeMats.forEach((m, i) => {
    const r = 0.12 - (i % 3) * 0.02, z = -36 - 0.9 + (i % 3) * 0.9;
    const y = (i < 3 ? 5.325 : 4.025) + r - 0.01;
    add(P.pipe([V(-41, y, z), V(41, y, z)], r, m));
  });
  const BX = -15.5;
  for (const z of [11.5, 31]) {
    add(P.group(P.box(0.35, 7.2, 0.35, steel, { x: -1.1, y: 3.6 }), P.box(0.35, 7.2, 0.35, steel, { x: 1.1, y: 3.6 }), P.box(2.6, 0.3, 0.3, steel, { y: 7.0 })).translateX(BX).translateZ(z));
    colBox(BX - 1.1, z, 0.5, 0.5, { h: 7.4, kind: 'estrutura' }); colBox(BX + 1.1, z, 0.5, 0.5, { h: 7.4, kind: 'estrutura' });
  }
  add(P.box(2.4, 0.3, 19.5, steel, { x: BX, y: 7.25, z: 21.25 }));
  buildPipeBridge({ add, colBox, pipeMats, steel, darkSteel: MAT.darkSteel, galvanized: MAT.galvanized });
  for (const s of [-1, 1]) add(P.box(0.12, 0.25, 19.5, steel, { x: BX + s, y: 6.98, z: 21.25 }));
  for (let i = 0; i <= 10; i++) add(P.box(2.4, 0.08, 0.08, steel, { x: BX, y: 6.86, z: 11.5 + i * 1.95 }));
  const bridgeTex = signTexture([{ text: 'ALTURA MÁXIMA 5,8 m', size: 110 }], { w: 1024, h: 180, bg: '#f2c200' });
  for (const s of [-1, 1]) {
    const board = P.makeSign(bridgeTex, 3.2, 0.56, { glow: 0.35 });
    board.position.set(BX + s * 1.225, 7.08, 22); board.rotation.y = s * Math.PI / 2;
    add(board);
  }

  const clorato = buildClorato({ add, colliders, extinguisher, luz: lampMat });
  const tower = P.group(P.cyl(1.4, 1.6, 26, paint('#e4e7e9', 0.35, 0.4), { y: 13 }, 32), P.mesh(new THREE.SphereGeometry(1.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), paint('#e4e7e9', 0.35, 0.4), { y: 26 }));
  const towerClimb = buildTowerClimb(tower, 13, -47);
  tower.position.set(13, 0, -47); add(tower); colCircle(13, -47, 1.65, { h: 27.4, kind: 'estrutura' }); colliders.push(...towerClimb.colliders);
  const chim = new THREE.Group();
  for (let i = 0; i < 10; i++) chim.add(P.cyl(1.0 - i * 0.03, 1.03 - i * 0.03, 3.6, i % 2 ? MAT.white : MAT.fireRed, { y: 1.8 + i * 3.6 }, 24));
  chim.position.set(-17, 0, -50); add(chim); colliders.push(P.circleFrom(chim, { kind: 'estrutura' }));
  const chimTop = V(-17, 36.5, -50);

  const shed = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: '#b8c0c6', roughness: 0.55, metalness: 0.55, side: THREE.DoubleSide });
  wallMat.userData.detalhe = 'chapa';
  const corr = (w, h) => { const g = new THREE.PlaneGeometry(w, h, Math.round(w * 6), 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * 0.04); g.computeVertexNormals(); return g; };
  shed.add(P.mesh(corr(22, 9), wallMat, { z: 9 }), P.mesh(corr(22, 9), wallMat, { z: -9, ry: Math.PI }), P.mesh(corr(18, 9), wallMat, { x: -11, ry: -Math.PI / 2 }), P.mesh(corr(18, 9), wallMat, { x: 11, ry: Math.PI / 2 }));
  shed.children.forEach(c => (c.position.y = 4.5));
  const sroof = P.makeCorrugatedRoof(23, 19.5, 70, 0.04); sroof.material = paint('#8d969d', 0.5, 0.6, { side: THREE.DoubleSide }); sroof.position.y = 9.03;
  sroof.material.userData.detalhe = 'chapa'; shed.add(sroof);
  const lamina = [paint('#9aa3a9', 0.7, 0), paint('#7d868c', 0.7, 0)];
  for (const x of [-6, 0, 6]) {
    for (let i = 0; i < 30; i++) shed.add(P.box(3.6, 0.09, 0.03, lamina[i % 2], { x, y: 1.25 + i * 0.1, z: 9.065, cast: false }));
    for (const s of [-1, 1]) shed.add(P.box(0.02, 3.0, 0.1, MAT.darkSteel, { x: x + s * 1.86, y: 2.7, z: 9.08 }),
      P.box(0.1, 3.0, 0.015, MAT.darkSteel, { x: x + s * 1.82, y: 2.7, z: 9.12 }));
    shed.add(P.box(3.9, 0.4, 0.3, MAT.darkSteel, { x, y: 4.4, z: 9.17 }), P.box(3.6, 0.08, 0.06, MAT.darkSteel, { x, y: 1.25, z: 9.08 }));
  }
  const dock = P.box(22, 1.2, 3, MAT.concreteWall, { y: 0.6, z: 10.6 }); shed.add(dock);
  const shedTex = boardTexture('ALMOXARIFADO · EXPEDIÇÃO', null, { w: 1600, h: 200, emblem: EMBLEMA.almoxarifado });
  const shedBoard = P.makeSign(shedTex, 10, 1.25, { glow: 0.35 }); shedBoard.position.set(0, 7.4, 9.02); shed.add(shedBoard);
  for (const s of [-1, 1]) {
    shed.add(P.box(0.03, 0.14, 19.5, steel, { x: s * 11.5, y: 9.02 }), P.box(23, 0.14, 0.03, steel, { y: 9.02, z: s * 9.75 }),
      P.box(22.12, 0.12, 0.02, steel, { y: 8.92, z: s * 9.06 }), P.box(0.02, 0.12, 18.12, steel, { x: s * 11.06, y: 8.92 }),
      P.pipePath([V(s * 10.8, 8.85, 9.86), V(s * 10.8, 8.62, 9.86), V(s * 10.8, 8.15, 9.11), V(s * 10.8, 1.4, 9.11), V(s * 10.8, 1.27, 9.26)], 0.06, MAT.galvanized, { bend: 0.12, radial: 8 }));
  }
  shed.add(P.box(23.2, 0.16, 0.22, MAT.galvanized, { y: 8.87, z: 9.86 }), P.box(23, 0.05, 0.25, MAT.galvanized, { y: 9.09 }));
  for (const x of [-6, 0, 6]) shed.add(P.box(1.2, 0.03, 14, MAT.tankWhite, { x, y: 9.075 }));
  for (const x of [-8.8, 3, 8.8]) {
    const eol = P.group(P.lathe([[0.3, 0], [0.22, 0.06], [0.2, 0.3], [0.34, 0.34]], MAT.galvanized, 16),
      P.lathe([[0.4, 0.72], [0.3, 0.84], [0.12, 0.92], [0, 0.93]], MAT.galvanized, 16));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      eol.add(P.box(0.16, 0.4, 0.012, MAT.galvanized, { x: Math.cos(a) * 0.34, y: 0.53, z: Math.sin(a) * 0.34, ry: -a - 0.9 }));
    }
    eol.position.set(x, 9.04, -5); shed.add(eol);
  }
  shed.position.set(27, 0, -52); add(shed);
  colBox(27, -52, 22.4, 18.4, { h: 9.2, kind: 'estrutura' });
  colliders.push(P.colliderFrom(dock, { kind: 'estrutura' }));

  const adm = new THREE.Group();
  adm.add(P.box(20, 8, 13, paint('#dfe3e6', 0.6, 0.05), { y: 4 }), P.box(20.6, 0.4, 13.6, paint('#9aa5ad', 0.7, 0.1), { y: 8.2 }));
  const admWall = paint('#dfe3e6', 0.6, 0.05);
  for (const s of [-1, 1]) adm.add(P.box(20.6, 0.6, 0.2, admWall, { y: 8.7, z: s * 6.7 }), P.box(0.2, 0.6, 13.2, admWall, { x: s * 10.2, y: 8.7 }),
    P.box(20.7, 0.06, 0.26, MAT.darkSteel, { y: 9.03, z: s * 6.7 }), P.box(0.26, 0.06, 13.14, MAT.darkSteel, { x: s * 10.2, y: 9.03 }));
  for (const x of [-6, -2.5]) {
    adm.add(P.box(1.5, 0.85, 1.2, MAT.white, { x, y: 8.945, z: -2 }), P.box(0.12, 0.12, 1.3, MAT.darkSteel, { x: x - 0.55, y: 8.46, z: -2 }), P.box(0.12, 0.12, 1.3, MAT.darkSteel, { x: x + 0.55, y: 8.46, z: -2 }),
      P.cyl(0.46, 0.46, 0.02, MAT.darkSteel, { x, y: 9.38, z: -2 }, 20), P.box(0.94, 0.02, 0.04, MAT.galvanized, { x, y: 9.41, z: -2 }), P.box(0.04, 0.02, 0.94, MAT.galvanized, { x, y: 9.41, z: -2 }));
    for (const r of [0.18, 0.32, 0.46]) adm.add(P.mesh(new THREE.TorusGeometry(r, 0.012, 4, 24), MAT.galvanized, { x, y: 9.4, z: -2, rx: Math.PI / 2 }));
  }
  adm.add(P.box(1.0, 0.22, 1.0, steel, { x: 3, y: 8.51, z: 1.5 }), P.box(1.12, 0.05, 1.12, MAT.darkSteel, { x: 3, y: 8.645, z: 1.5 }), P.box(0.3, 0.05, 0.05, MAT.galvanized, { x: 3, y: 8.69, z: 1.9 }));
  for (const x of [4.5, 5.4, 6.3]) adm.add(P.cyl(0.1, 0.1, 0.5, MAT.galvanized, { x, y: 8.65, z: -3.5 }, 10), P.cyl(0.03, 0.22, 0.14, MAT.galvanized, { x, y: 8.97, z: -3.5 }, 10));

  const vidro = paint('#1b3550', 0.15, 0.05);
  for (const y of [2.2, 6.0]) {
    adm.add(P.box(18, 1.3, 0.05, vidro, { y, z: 6.53 }), P.box(18.2, 0.07, 0.14, MAT.darkSteel, { y: y - 0.685, z: 6.57 }));
    for (let x = -9; x <= 9; x += 1.5) adm.add(P.box(0.06, 1.3, 0.04, MAT.darkSteel, { x, y, z: 6.56, cast: false }));
  }
  const admTex = boardTexture('MOURYON', 'Sala de controle · Administrativo', { w: 1600, h: 420, emblem: EMBLEMA.controle, brand: true });
  const admBoard = P.makeSign(admTex, 7, 1.85, { glow: 0.35 }); admBoard.position.set(0, 10.0, 6.3); adm.add(admBoard);
  for (const s of [-1, 1]) adm.add(P.box(0.12, 1.7, 0.12, MAT.darkSteel, { x: s * 2.8, y: 9.25, z: 6.23 }));
  adm.add(P.cyl(0.06, 0.06, 6, MAT.galvanized, { x: 8, y: 11.2, z: -3 }, 8));
  adm.position.set(-29, 0, -50); add(adm); colBox(-29, -50, 20.4, 13.4, { h: 8.4, kind: 'estrutura' });

  const drumGeo = juntar([new THREE.CylinderGeometry(0.29, 0.29, 0.88, 16),
    ...[-0.17, 0.17].map(y => new THREE.TorusGeometry(0.29, 0.012, 3, 14).rotateX(Math.PI / 2).translate(0, y, 0)),
    new THREE.TorusGeometry(0.28, 0.01, 3, 14).rotateX(Math.PI / 2).translate(0, 0.438, 0)]);
  const bujaoGeo = juntar([-0.05, 0.05].map((x, i) => new THREE.CylinderGeometry(i ? 0.025 : 0.035, i ? 0.025 : 0.035, 0.016, 6).translate(x, 0.448, 0.15)));
  const drumMats = [paint('#1f5fae', 0.5, 0.3), paint('#2b2d30', 0.5, 0.3), paint('#e2e5e7', 0.5, 0.2)];
  const drumSpots = [[13.6, -1.6], [14.2, -1.6], [13.6, -1.0], [14.2, -1.0], [13.9, -1.3, 1], [-19.6, 9.8], [-19.0, 9.8], [-19.6, 10.4], [19.4, -16], [20.0, -16], [19.4, -15.4]];
  drumSpots.forEach(([x, z, up], i) => {
    const [cx, cz, produto] = x < 0 ? [-19.3, 10.1, 'soda'] : x > 17 ? [19.7, -15.7, 'hipoclorito'] : [13.9, -1.3, i % 2 ? 'hcl' : 'h2so4'];
    const dx = Math.sign(+(x - cx).toFixed(2)), dz = Math.sign(+(z - cz).toFixed(2));
    const g = new THREE.Group();
    g.position.set(x + dx * (0.004 + (i % 3) * 0.006), up ? 1.32 + 0.14 : 0.44 + 0.14, z + dz * (0.004 + (i % 3) * 0.006));
    g.rotation.y = Math.atan2(dx, dz) + ((i * 37) % 17) / 17 * 0.6 - (dx || dz ? 0.3 : 0);
    const m = new THREE.Mesh(drumGeo, drumMats[i % 3]); m.castShadow = m.receiveShadow = true;
    const rotulo = rotuloCurvo('tambor_' + produto, 0.2915, 0.3, 0.3);
    g.add(m, P.mesh(bujaoGeo, MAT.galvanized, { cast: false }), rotulo);
    add(g);
  });
  for (const [x, z, h] of [[13.9, -1.3, 1.9], [-19.3, 10.1, 1.02], [19.7, -15.7, 1.02]]) { add(pallet(x, z)); colBox(x, z, 1.4, 1.4, { h, kind: 'solto' }); }
  const ibcs = [];
  for (const [x, z, produto, face] of [[14.4, 3.2, 'h2so4', -Math.PI / 2], [14.4, 4.6, 'hcl', -Math.PI / 2], [-20, 0.8, 'soda', 0], [33.5, -36.8, 'hipoclorito', 0]]) { const b = ibc(x, z, produto, face); ibcs.push(b.userData.slosh); add(b); colBox(x, z, 1.2, 1.1, { h: 1.16, kind: 'solto' }); }
  for (const [x, z, stacked = 0] of [[17.5, -38], [19, -38], [17.5, -38, 1]]) colliders.push(P.colliderFrom(add(pallet(x, z, 0.0, stacked)), { kind: 'solto' }));
  for (const [x, z] of [[-11, 16.4], [9.2, 16.4], [30, 16.4], [-30, 16.4]]) { add(hydrant(x, z)); colCircle(x, z, 0.3, { h: 0.94, kind: 'equipamento' }); }
  for (const [x, z] of [[8.2, -2.9], [8.2, -10.1], [9.6, 12.6], [13.4, 12.6]]) { add(balizador(x, z)); colCircle(x, z, 0.12, { h: 1.0, kind: 'placa' }); }
  const epiTex = signTexture([{ text: 'USO OBRIGATÓRIO', size: 96, color: '#fff' }, { text: 'macacão · botas · luvas', size: 60, color: '#fff', weight: 600 }, { text: 'máscara · capuz', size: 60, color: '#fff', weight: 600 }], { w: 1024, h: 560, bg: '#1d5fb0', border: '#fff' });
  const boardCol = sp => colliders.push(P.colliderFrom(sp.userData.board, { ground: false, kind: 'placa' }));
  boardCol(add(signPost(-8.6, 15.4, epiTex, 1.3, 0.72))); colCircle(-8.6, 15.4, 0.12, { h: 1.96, kind: 'placa' });
  const meetTex = signTexture([{ text: 'PONTO DE', size: 120, color: '#fff' }, { text: 'ENCONTRO', size: 120, color: '#fff' }], { w: 1024, h: 560, bg: '#1f8f4a', border: '#fff' });
  boardCol(add(signPost(-17.2, 15.8, meetTex, 1.1, 0.6))); colCircle(-17.2, 15.8, 0.12, { h: 1.84, kind: 'placa' });
  const spdTex = signTexture([{ text: '10', size: 190, color: '#111' }, { text: 'km/h', size: 70 }], { w: 512, h: 512, bg: '#fff', border: '#c41e24', round: true });
  boardCol(add(signPost(20, 17, spdTex, 0.6, 0.6, -Math.PI / 2, { round: true })));
  colCircle(20, 17, 0.12, { h: 1.84, kind: 'placa' });
  const acidTex = signTexture([{ text: 'CUIDADO', size: 130 }, { text: 'ÁREA DE ÁCIDOS', size: 80, weight: 700 }, { text: 'SULFÚRICO E CLORÍDRICO', size: 62, weight: 700 }], { w: 1024, h: 560, bg: '#f2c200', border: '#111' });
  boardCol(add(signPost(8.6, 15.4, acidTex, 1.1, 0.6))); colCircle(8.6, 15.4, 0.12, { h: 1.84, kind: 'placa' });
  const sock = new THREE.Group();
  sock.add(P.cyl(0.06, 0.08, 9, MAT.galvanized, { y: 4.5 }, 10));
  const cone = new THREE.Group(); cone.position.y = 8.9;
  const sockMat = stripes('#ff5a14', '#f2f2f2', 5, 256, 64);
  const sc = P.mesh(new THREE.CylinderGeometry(0.28, 0.12, 1.6, 16, 1, true), sockMat, { rz: Math.PI / 2, x: 0.8 });
  sc.material = sc.material.clone(); sc.material.side = THREE.DoubleSide;
  cone.add(sc); sock.add(cone);
  const ferragem = juntar([new THREE.TorusGeometry(0.28, 0.014, 8, 20).rotateY(Math.PI / 2),
    new THREE.BoxGeometry(0.016, 0.56, 0.016), new THREE.CylinderGeometry(0.075, 0.075, 0.14, 12)]);
  cone.add(P.mesh(ferragem, MAT.galvanized, { cast: false }));
  sock.position.set(-16, 0, -15); add(sock); colCircle(-16, -15, 0.15, { h: 9.7, kind: 'placa' });

  const meshM = chainLinkMaterial();
  for (const [x, z, w, ry] of [[0, -64, 90, 0], [-44, -24.5, 79, Math.PI / 2], [44, -24.5, 79, Math.PI / 2]]) {
    const wg = new THREE.Group(); wg.position.set(x, 0, z); wg.rotation.y = ry; add(wg);
    const net = new THREE.PlaneGeometry(w, 3.05);
    net.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 3.05 : w) / 0.6; });
    wg.add(P.mesh(net, meshM, { y: 1.555, cast: false }));
    for (const y of [0.06, 3.1]) wg.add(P.box(w, 0.06, 0.06, MAT.galvanized, { y, cast: false }));
    for (let t = -w / 2; t <= w / 2 + 0.01; t += 3) wg.add(P.cyl(0.04, 0.04, 3.3, MAT.galvanized, { x: Math.min(t, w / 2), y: 1.65, cast: false }, 8));
  }
  const limit = { h: 4, kind: 'limite', noCamera: true };
  colBox(0, 34, 90, 1, limit); colBox(-38, -14, 1, 100, limit); colBox(38, -14, 1, 100, limit); colBox(0, -61, 90, 1, limit);

  const smoke = plumeEmitter(scene, 'chamine', 125);
  let smokeAcc = 0;
  let wind = 0;
  const lastP = new THREE.Vector3(); let hasLast = false;
  function update(dt, playerPos) {
    wind += dt;
    if (playerPos && dt > 0) {
      const vx = hasLast ? (playerPos.x - lastP.x) / dt : 0, vz = hasLast ? (playerPos.z - lastP.z) / dt : 0;
      lastP.copy(playerPos); hasLast = true;
      for (const s of ibcs) s.hit(playerPos, vx, vz, dt);
    }
    for (const s of ibcs) s.step(dt);
    for (smokeAcc += dt * 8; smokeAcc >= 1; smokeAcc -= 1) {
      smoke.spawn(chimTop, { vel: V(1.1 + Math.random() * 0.4, 1.7 + Math.random() * 0.4, 0.35 + Math.random() * 0.2), life: 13, size: 1.8, grow: 5, opacity: 0.95, color: '#f2f3f4', entra: 40 });
    }
    cone.rotation.y = 0.6 + Math.sin(wind * 0.3) * 0.35;
  }

  root.updateMatrixWorld(true);
  const etiquetas = createLabelAtlas().material, onde = new THREE.Vector3();
  root.traverse(o => { if (o.isMesh && o.material === etiquetas) o.userData.lote = 'rotulos' + Math.round(o.getWorldPosition(onde).x / 30); });

  return { root, colliders, truckSlots, update, dynamic: [sock], climb: { ladders: [...clorato.ladders, ...towerClimb.ladders] } };
}

function juntar(geos) {
  const g = mergeGeometries(geos);
  geos.forEach(a => a.dispose());
  return g;
}

function rotuloCurvo(id, r, w, h, o = {}) {
  const atlas = createLabelAtlas(), a = w / r, geo = new THREE.CylinderGeometry(r, r, h, 10, 1, true, -a / 2, a);
  const uv = geo.attributes.uv, q = atlas.rect(id);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, q.u0 + uv.getX(i) * (q.u1 - q.u0), q.v0 + uv.getY(i) * (q.v1 - q.v0));
  return P.mesh(geo, atlas.material, { cast: false, ...o });
}

let paleteGeo = null;
function pallet(x, z, ry = 0, stacked = 0) {
  paleteGeo ||= juntar([
    ...[-0.5, 0, 0.5].flatMap(zz => [new THREE.BoxGeometry(1.2, 0.022, 0.12).translate(0, 0.011, zz), new THREE.BoxGeometry(1.2, 0.022, 0.12).translate(0, 0.094, zz),
      ...[-0.54, 0, 0.54].map(xx => new THREE.BoxGeometry(0.12, 0.061, 0.12).translate(xx, 0.0525, zz))]),
    ...[0, 1, 2, 3, 4].map(i => new THREE.BoxGeometry(0.12, 0.03, 1.2).translate(-0.5 + i * 0.25, 0.12, 0))]);
  const g = P.group(P.mesh(paleteGeo, MAT.wood));
  g.position.set(x, stacked * 0.13, z);
  g.rotation.y = ry;
  return g;
}

function makeSlosh(liquid, cx, cz) {
  const geo = liquid.geometry, pos = geo.attributes.position, base = Float32Array.from(pos.array);
  const st = { x: 0, z: 0, vx: 0, vz: 0, t: 0, on: false };
  const HX = 0.6, HZ = 0.55, REACH = 0.55;
  let run = 0, lastAx = null;
  const hit = (p, vx, vz, dt) => {
    const dx = cx - p.x, dz = cz - p.z;
    const ax = Math.abs(dx) / (HX + REACH) > Math.abs(dz) / (HZ + REACH);
    const toward = ax ? vx * Math.sign(dx) : vz * Math.sign(dz);
    const gap = ax ? Math.abs(dx) - HX : Math.abs(dz) - HZ;
    const near = Math.abs(dx) <= HX + 4 && Math.abs(dz) <= HZ + 4 && gap < 4;
    if (!near || toward < 0.4 || lastAx !== null && lastAx !== ax) run = 0;
    lastAx = ax;
    if (near && toward >= 0.4) run += toward * dt;
    if (Math.abs(dx) > HX + REACH || Math.abs(dz) > HZ + REACH || toward < 0.4) return;
    const dist = Math.min(1, Math.max(0, (run - 0.7) / 2.3));
    const speed = Math.min(1, Math.max(0, (toward - 1.5) / 2.5));
    const k = 0.2 * dist * dist * (0.1 + 0.9 * speed * speed);
    if (k < 0.01) return;
    if (ax) st.vx += Math.sign(dx) * k; else st.vz += Math.sign(dz) * k;
    st.on = true;
  };
  const step = (dt) => {
    if (!st.on) return;
    st.t += dt;
    const h = Math.min(dt, 0.05);
    for (const a of ['x', 'z']) {
      st['v' + a] += (-34 * st[a] - 2.2 * st['v' + a]) * h;
      st[a] += st['v' + a] * h;
      st[a] = Math.max(-0.12, Math.min(0.12, st[a]));
    }
    const amp = Math.hypot(st.x, st.z);
    const dirx = amp > 1e-4 ? st.x / amp : 0, dirz = amp > 1e-4 ? st.z / amp : 0;
    for (let i = 0; i < pos.count; i++) {
      const by = base[i * 3 + 1];
      if (by <= 0) continue;
      const px = base[i * 3], pz = base[i * 3 + 2], d = px * dirx + pz * dirz;
      pos.array[i * 3 + 1] = by + (px * st.x + pz * st.z) * 0.9 + amp * 0.55 * Math.sin(9 * d - 11 * st.t);
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
    if (amp < 0.0015 && Math.hypot(st.vx, st.vz) < 0.01) {
      st.on = false; st.x = st.z = st.vx = st.vz = 0;
      pos.array.set(base); pos.needsUpdate = true; geo.computeVertexNormals();
    }
  };
  return { hit, step };
}

function ibc(x, z, produto, face) {
  const g = new THREE.Group();
  const base = juntar([new THREE.BoxGeometry(1.1, 0.04, 1.0).translate(0, 0.12, 0),
    ...[-0.45, 0, 0.45].flatMap(xx => [-0.4, 0, 0.4].map(zz => new THREE.BoxGeometry(0.2, 0.1, 0.2).translate(xx, 0.05, zz)))]);
  g.add(P.mesh(base, MAT.blackPlastic));
  const shell = P.box(1.0, 0.95, 0.9, new THREE.MeshStandardMaterial({ color: '#e4eef0', roughness: 0.15, transparent: true, opacity: 0.32, depthWrite: false }), { y: 0.62, cast: false });
  shell.renderOrder = 2; g.add(shell);
  const liquid = P.box(0.94, 0.62, 0.84, new THREE.MeshStandardMaterial({ color: '#4cc418', emissive: '#1f6a08', emissiveIntensity: 0.5, roughness: 0.08, transparent: true, opacity: 0.94 }), { y: 0.45, cast: false });
  liquid.renderOrder = 1; g.add(liquid);
  liquid.geometry = new THREE.BoxGeometry(0.94, 0.62, 0.84, 10, 1, 10);
  g.userData.slosh = makeSlosh(liquid, x, z);
  const tubo = (len, px, py, pz, eixo) => {
    const t = new THREE.CylinderGeometry(0.012, 0.012, len, 4, 1, true);
    if (eixo === 'x') t.rotateZ(Math.PI / 2);
    if (eixo === 'z') t.rotateX(Math.PI / 2);
    return t.translate(px, py, pz);
  };
  const grade = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 4; i++) grade.push(tubo(0.98, -0.52 + i * 0.26, 0.62, s * 0.47));
    for (let i = 1; i < 4; i++) grade.push(tubo(0.98, s * 0.52, 0.62, -0.47 + i * 0.235));
    for (const y of [0.15, 0.45, 0.78, 1.1]) grade.push(tubo(1.06, 0, y, s * 0.47, 'x'), tubo(0.96, s * 0.52, y, 0, 'z'));
  }
  grade.push(tubo(1.06, 0, 1.1, 0, 'x'), tubo(0.96, 0, 1.1, 0, 'z'));
  g.add(P.mesh(juntar(grade), MAT.galvanized));
  g.add(P.cyl(0.12, 0.12, 0.06, MAT.blackPlastic, { y: 1.13 }, 12));
  const frente = new THREE.Group(); frente.rotation.y = face; g.add(frente);
  const deLado = face !== 0, d = deLado ? 0.55 : 0.5;
  const valvula = P.makeValve({ size: 0.04, kind: 'wheel' }).group; valvula.position.set(0, 0.23, d);
  valvula.traverse(o => { if (o.isMesh) { o.castShadow = false; if (!o.geometry.index) o.geometry = mergeVertices(o.geometry); } });
  frente.add(P.cyl(0.03, 0.03, d - 0.42, MAT.blackPlastic, { y: 0.23, z: (d + 0.42) / 2, rx: Math.PI / 2 }, 10), valvula);
  const zp = (deLado ? 0.52 : 0.47) + 0.014;
  frente.add(P.box(0.44, 0.29, 0.006, MAT.galvanized, { y: 0.66, z: zp, cast: false }));
  const placa = createLabelAtlas().plane('ibc_' + produto, 0.42, 0.27, { y: 0.66, z: zp + 0.006 });
  frente.add(placa);
  g.position.set(x, 0, z);
  return g;
}

function hydrant(x, z) {
  const red = MAT.fireRed, V = (a, b, c) => new THREE.Vector3(a, b, c);
  const vermelho = juntar([
    new THREE.CylinderGeometry(0.19, 0.19, 0.04, 12).translate(0, 0.02, 0),
    new THREE.CylinderGeometry(0.13, 0.15, 0.8, 12).translate(0, 0.4, 0),
    new THREE.SphereGeometry(0.14, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.8, 0),
    new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8).rotateZ(Math.PI / 2).translate(0, 0.55, 0),
    ...[-1, 1].map(s => new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10).rotateZ(Math.PI / 2).translate(s * 0.215, 0.55, 0)),
    ...[-1, 1].map(s => new THREE.CylinderGeometry(0.065, 0.065, 0.045, 10).rotateX(Math.PI / 2).translate(0, 0.55, s * 0.165)),
    new THREE.CylinderGeometry(0.04, 0.04, 0.05, 5).translate(0, 0.955, 0)]);
  const g = P.group(P.mesh(vermelho, red), P.cyl(0.05, 0.05, 0.3, MAT.galvanized, { y: 0.55, rx: Math.PI / 2 }, 10));
  const parafusos = P.boltRing(8, 0.17, { r: 0.012, h: 0.016 }); parafusos.position.y = 0.046; g.add(parafusos);
  for (const s of [-1, 1]) g.add(P.pipePath([V(s * 0.215, 0.49, 0.05), V(s * 0.19, 0.36, 0.13), V(s * 0.1, 0.43, 0.095)], 0.005, MAT.galvanized, { bend: 0.06, radial: 3 }));
  return g.translateX(x).translateZ(z);
}

function balizador(x, z) {
  const yellow = MAT.safetyYellow;
  const g = P.group(P.cyl(0.08, 0.08, 0.92, yellow, { y: 0.46 }, 10),
    P.mesh(new THREE.SphereGeometry(0.08, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), yellow, { y: 0.92 }),
    ...[0.72, 0.85].map(y => P.cyl(0.0825, 0.0825, 0.055, MAT.white, { y, cast: false }, 10)),
    P.box(0.18, 0.012, 0.18, MAT.darkSteel, { y: 0.006, cast: false }));
  const parafusos = P.boltRing(4, 0.095, { r: 0.012, h: 0.012 }); parafusos.position.y = 0.017; parafusos.rotation.y = Math.PI / 4; g.add(parafusos);
  g.position.set(x, 0, z);
  return g;
}

function signPost(x, z, tex, w, h, ry = 0, opts = {}) {
  const g = new THREE.Group();
  const topo = 1.2 + h;
  g.add(P.lathe([[0, 0], [0.035, 0], [0.035, topo], [0.045, topo], [0.045, topo + 0.02], [0, topo + 0.02]], MAT.galvanized, 8));
  const board = P.makeSign(tex, w, h, opts); board.position.set(0, 1.2 + h / 2, 0.052); g.add(board);
  g.userData.board = board;
  g.position.set(x, 0, z); g.rotation.y = ry;
  return g;
}

export function chainLinkMaterial() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  x.strokeStyle = '#b9c0c4'; x.lineWidth = 7;
  x.beginPath(); x.moveTo(0, 0); x.lineTo(S, S); x.moveTo(S, 0); x.lineTo(0, S); x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 });
}
