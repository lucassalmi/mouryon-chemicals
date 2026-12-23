import * as THREE from 'three';
import { MAT, paint } from './materials.js';
import * as P from './props.js';
import { boardTexture, EMBLEMA } from './letreiros.js';
import { createNPC } from '../actors/npcs.js';
import { createSitter } from '../actors/operator.js';
import { anguloVolante, girarVolante } from './volante.js';

const RAZAO_VOLANTE = -4.7;
import { staticBatch } from './batch.js';
import { mergeStatic } from './mergeStatic.js';
import { buildRoute } from './plantGeom.js';
import { createBauTruck } from './bauTruck.js';
import * as L from './yardLayout.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const GARFO_BAIXO = 0.12, GARFO_BAU = L.BAU_PISO + 0.045;
const PONTA_GARFO = 2.31 - L.EMP_EIXO;

export function buildYard(scene, assets) {
  const root = new THREE.Group(); root.name = 'patio';
  scene.add(root);
  const doorA = warehouse(root, -3, -1, 'ARMAZÉM A');
  const doorB = warehouse(root, 21, 1, 'ARMAZÉM B');
  for (const d of [doorA, doorB]) mergeStatic(d);

  const fk = buildForklift(assets);
  root.add(fk.group);
  const paleteEmp = buildPallet(), paleteBau = buildPallet();
  for (const p of [paleteEmp, paleteBau]) { mergeStatic(p); p.visible = false; root.add(p); }
  const bau = createBauTruck(assets, root);

  const IDA = buildRoute(L.EMP_IDA, L.RAIO.emp), VAI = buildRoute(L.EMP_VAI, L.RAIO.emp);
  let sCurva = 0;
  for (let best = 1e9, q = 0; q <= IDA.length; q += 0.05) { const p = IDA.at(q), d = Math.hypot(p.x - 7.9, p.z - 47); if (d < best) { best = d; sCurva = q; } }

  let rota = IDA, s = 0, v = 0, lift = GARFO_BAIXO, liftAlvo = GARFO_BAIXO, carrying = false, chao = 0, empurra = false, feita = 0, re = false, noB = false;
  const doors = [{ d: doorA, open: 0, want: 0 }, { d: doorB, open: 0, want: 0 }];
  const [A, B] = doors;
  const eixo = new THREE.Vector3(), fwd = new THREE.Vector3();
  const place = dt => {
    const p = rota.at(s);
    fwd.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); eixo.set(p.x, 0, p.z);
    fk.group.position.copy(eixo).addScaledVector(fwd, -L.EMP_EIXO);
    fk.group.rotation.y = p.yaw;
    fk.carriage.position.y = lift;
    const curva = wrap(rota.at(s + 0.1).yaw - rota.at(s - 0.1).yaw) / 0.2;
    fk.steer(-Math.atan(L.EMP_ENTRE_EIXOS * curva), dt);
    if (carrying) {
      paleteEmp.position.copy(fk.group.position).addScaledVector(fwd, L.PALETE_Z);
      paleteEmp.position.y = Math.max(chao, lift - 0.015);
      paleteEmp.rotation.y = p.yaw - Math.PI / 2;
    } else if (empurra) {
      paleteEmp.position.z = Math.min(paleteEmp.position.z, eixo.z + fwd.z * PONTA_GARFO - 0.6);
    }
  };
  const drive = (to, vmax = 2.2) => dt => {
    const alvo = to(), d = alvo - s, dist = Math.abs(d);
    if (dist > 0.001) re = d < 0;
    v = Math.min(vmax, v + 1.1 * dt, Math.sqrt(2 * 0.9 * dist) + 0.08);
    const step = Math.min(dist, v * dt) * Math.sign(d);
    s += step; fk.roll(step);
    if (Math.abs(alvo - s) > 0.001) return false;
    s = alvo; v = 0; return true;
  };
  const em = q => () => q;
  const garfo = to => act(() => (liftAlvo = to));
  const garfoPronto = () => Math.abs(lift - liftAlvo) < 0.001;
  const wait = sec => { let t = 0; return dt => ((t += dt) >= sec ? (t = 0, true) : false); };
  const door = (w, open) => () => { w.want = open; return Math.abs(w.open - open) < 0.001; };
  function act(fn) { return () => (fn(), true); }
  const fim = IDA.length;

  const pronto = () => bau.pronto && bau.visita !== feita;
  const etapas = {
    pegaA: () => {
      rota = IDA; s = 0; v = 0; carrying = true; chao = 0; noB = false; paleteEmp.visible = true; lift = liftAlvo = GARFO_BAIXO;
      return [[wait(0.6), door(A, 1)], () => (pronto() ? 'carrega' : 'vaiB')];
    },
    vaiB: () => {
      rota = VAI;
      return [[drive(em(VAI.length))], () => (pronto() ? 'carrega' : 'deixaB')];
    },
    deixaB: () => [[
      garfo(0), garfoPronto,
      act(() => { carrying = false; noB = true; }),
      drive(em(VAI.length - 1.5), 0.6), garfo(GARFO_BAIXO),
    ], () => 'voltaA'],
    voltaA: () => [[drive(em(0), 2.4), door(A, 0)], () => 'pegaA'],
    carrega: () => {
      const fim = IDA.length, doB = rota === VAI && s > sCurva;
      return [[
        ...(doB ? [drive(em(sCurva), 2.4)] : []),
        act(() => (rota = IDA)),
        drive(em(fim - 2.5)),
        garfo(GARFO_BAU), drive(em(fim), 0.6), garfoPronto,
        act(() => (chao = L.BAU_PISO)), garfo(GARFO_BAU - 0.06), garfoPronto,
        act(() => (carrying = false)), drive(em(fim - 1.25), 0.6),
        garfo(L.BAU_PISO), garfoPronto,
        act(() => (empurra = true)), drive(em(fim), 0.6),
        act(() => {
          empurra = false; paleteBau.position.copy(paleteEmp.position); paleteBau.rotation.copy(paleteEmp.rotation);
          bau.receber(paleteBau); paleteEmp.visible = false;
        }),
        drive(em(fim - 1.3), 0.6),
        garfo(GARFO_BAIXO), drive(em(sCurva), 2.4),
        act(() => { bau.fecharPortas(); feita = bau.visita; }),
        drive(em(0), 2.4), door(A, 0),
      ], () => 'pegaA'];
    },
  };
  let etapa = 'pegaA', i = 0, [passos, proxima] = etapas.pegaA();
  place(0);

  const frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), esfera = new THREE.Sphere(new THREE.Vector3(), 2.5);
  function operadorNaTela(camera) {
    if (!camera) return true;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    esfera.center.copy(fk.group.position).y = 1.4;
    return frustum.intersectsSphere(esfera);
  }

  function update(dt, env = {}) {
    if (!(dt > 0)) return;
    const naTela = operadorNaTela(env.camera);
    for (let t = Math.min(dt, 0.2); t > 0; t -= 0.05) {
      const h = Math.min(t, 0.05);
      bau.update(h, env);
      for (const w of doors) {
        w.open += Math.sign(w.want - w.open) * Math.min(Math.abs(w.want - w.open), 0.7 * h);
        w.d.scale.y = 1 - w.open * 0.97;
      }
      lift += Math.sign(liftAlvo - lift) * Math.min(Math.abs(liftAlvo - lift), 0.45 * h);
      if (passos[i](h) && ++i === passos.length) { etapa = proxima(); [passos, proxima] = etapas[etapa](); i = 0; }
      place(h);
      if (s > 0) {
        if (!re && eixo.x > -1.5 && eixo.x < 3) A.want = 0;
        if (re && eixo.x < 2) A.want = 1;
        if (rota === VAI && !re && eixo.x > 14) B.want = 1;
        if (rota === VAI && re && eixo.x < 19.5) B.want = 0;
      }
      if (noB && B.open < 0.001) { paleteEmp.visible = false; noB = false; }
    }
    fk.animate(Math.min(dt, 0.2), naTela);
  }
  const dynamic = [fk.group, paleteEmp, paleteBau, bau.root, doorA, doorB];
  staticBatch(root, { exclude: new Set(dynamic) });
  return { root, dynamic, update, bau, speed: () => v, forklift: fk.group, pallet: paleteEmp, state: () => ({ etapa, step: i, x: eixo.x, z: eixo.z, yaw: fk.group.rotation.y, lift, carrying, doorA: A.open, doorB: B.open }) };
}

function warehouse(root, face, s, name) {
  const g = new THREE.Group(); g.position.set(face, 0, L.FAIXA - 0.4); root.add(g);
  const wall = paint('#b8c0c6', 0.6, 0.45), dark = paint('#2b3036', 0.9, 0.1);
  const cx = s * 5;
  g.add(P.box(0.15, 4.5, 8, wall, { x: s * 9.92, y: 2.25 }));
  for (const z of [-3.92, 3.92]) g.add(P.box(9.7, 4.5, 0.15, wall, { x: cx, y: 2.25, z }));
  for (const z of [-2.65, 2.65]) g.add(P.box(0.15, 4.5, 2.7, wall, { x: s * 0.08, y: 2.25, z }));
  g.add(P.box(0.15, 1.1, 2.6, wall, { x: s * 0.08, y: 3.95 }));
  const roofMat = paint('#6f7a83', 0.5, 0.6); roofMat.userData.detalhe = 'chapa';
  g.add(P.box(10.4, 0.2, 8.4, roofMat, { x: cx, y: 4.6 }));
  g.add(P.box(9.6, 0.02, 7.6, dark, { x: cx, y: 0.012, cast: false }));
  for (const z of [-1.42, 1.42]) g.add(P.box(0.22, 3.4, 0.16, MAT.safetyYellow, { x: s * 0.06, y: 1.7, z }));
  const sign = P.makeSign(boardTexture(name, null, { w: 1024, h: 200, emblem: EMBLEMA.almoxarifado }), 4.6, 0.9, { glow: 0.35 });
  sign.position.set(cx, 3.4, -4.02); sign.rotation.y = Math.PI; g.add(sign);
  const door = new THREE.Group(); door.position.set(face + s * 0.08, 3.4, L.FAIXA - 0.4); root.add(door);
  for (let k = 0; k < 12; k++) door.add(P.box(0.07, 0.275, 2.68, paint(k % 2 ? '#8b959d' : '#9aa3a9', 0.5, 0.6), { y: -0.142 - k * 0.283 }));
  return door;
}

function buildForklift(assets) {
  const g = new THREE.Group();
  const model = assets.forkliftGltf.scene.clone(true);
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const part = n => model.getObjectByName(n);
  const carriage = part('emp_garfos'), spinner = part('emp_giro'), dome = part('emp_cupula');
  const wheels = [0, 1, 2, 3].map(i => part(`emp_roda${i}`));
  dome.castShadow = false;
  g.add(model);
  const rear = wheels.filter(w => w.position.z < 0).map(w => {
    const p = new THREE.Group(); p.position.copy(w.position); w.parent.add(p); p.attach(w); return p;
  });
  let clock = 0;
  const man = createNPC(assets.workerGltf, { Worker_Yellow: '#6f7f8c', Worker_Vest: '#ff7a1a', Grey: '#141414', Brown: '#2a3550', Brown2: '#1f2a44', LightBrown: '#222' });
  for (const { mesh, mat } of man.mats.Worker_Yellow || []) if (/Head/.test(mesh.name + mesh.parent?.name)) mat.color.set('#f2c200');
  man.root.position.set(0, 0.3, -0.12); man.root.scale.setScalar(0.95);
  g.add(man.root);
  man.playBase('Idle');
  const volante = part('emp_volante'), eixoVol = new THREE.Vector3(0, Math.sin(1.1), -Math.cos(1.1));
  const sit = createSitter(man, { wheel: { obj: volante, rim: a => new THREE.Vector3(0.16 * Math.cos(a), 0.16 * Math.sin(a) * Math.cos(1.1), 0.16 * Math.sin(a) * Math.sin(1.1)), ang: [0, Math.PI] } });
  return {
    group: g, carriage, man,
    roll: d => { for (const w of wheels) w.rotation.x += d / 0.28; },
    steer: (a, dt) => { for (const p of rear) p.rotation.y = THREE.MathUtils.damp(p.rotation.y, a, 4, dt); },
    animate: (dt, vis) => { clock += dt; spinner.rotation.y = clock * 7;
      girarVolante(volante, eixoVol, anguloVolante(rear[0].rotation.y, RAZAO_VOLANTE)); man.root.visible = vis; if (vis) { sit.restore(); man.tick(dt); sit.apply(1); } },
  };
}

function buildPallet() {
  const g = new THREE.Group();
  for (const z of [-0.52, 0, 0.52]) g.add(P.box(1.2, 0.1, 0.1, MAT.wood, { y: 0.05, z }));
  for (let k = 0; k < 5; k++) g.add(P.box(0.18, 0.03, 1.14, MAT.wood, { x: -0.51 + k * 0.255, y: 0.115 }));
  for (const x of [-0.29, 0.29]) for (const z of [-0.29, 0.29]) g.add(P.cyl(0.26, 0.26, 0.8, paint('#1f5fae', 0.5, 0.3), { x, y: 0.53, z }, 18));
  return g;
}
