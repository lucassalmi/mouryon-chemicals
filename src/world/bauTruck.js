import * as THREE from 'three';
import { createNPC } from '../actors/npcs.js';
import { createSitter } from '../actors/operator.js';
import { anguloVolante, girarVolante } from './volante.js';

const RAZAO_VOLANTE = 4.7;
import { buildRoute } from './plantGeom.js';
import * as L from './yardLayout.js';
import { pistaLivre, caixaNaFrente } from './yardRules.js';

const PORTA = 1.65, FECHAR_S = 3, R_RODA = 0.42;

export function createBauTruck(assets, parent) {
  const root = new THREE.Group(); root.name = 'bau';
  parent.add(root);
  const model = assets.bauGltf.scene.clone(true);
  model.traverse(o => {
    if (!o.isMesh) return;
    const vidro = o.material.transparent || o.material.name === 'Bau_Adesivo';
    o.castShadow = !vidro; o.receiveShadow = true;
  });
  root.add(model);
  const part = n => model.getObjectByName(n);
  const portaE = part('bau_porta_e'), portaD = part('bau_porta_d');
  const rodas = [0, 1, 2, 3].map(i => part(`bau_roda${i}`));
  const pivos = rodas.slice(0, 2).map(w => {
    const p = new THREE.Group(); p.position.copy(w.position); w.parent.add(p); p.attach(w); return p;
  });

  const man = createNPC(assets.workerGltf, { Worker_Yellow: '#2f3b46', Worker_Vest: '#1f6fd1', Grey: '#141414', Brown: '#2a3550', Brown2: '#1f2a44', LightBrown: '#222' });
  for (const { mesh, mat } of man.mats.Worker_Yellow || []) if (/Head/.test(mesh.name + mesh.parent?.name)) mat.color.set('#f2c200');
  man.root.scale.setScalar(0.95);
  man.playBase('Idle'); man.tick(0);
  man.root.updateMatrixWorld(true);
  const quadril = man.bones.UpperLegL.getWorldPosition(new THREE.Vector3()).y - man.root.position.y;
  man.root.position.copy(part('bau_banco').position).y -= quadril;
  man.root.traverse(o => { if (o.isMesh) o.castShadow = false; });
  model.add(man.root);
  const volante = part('bau_volante'), eixoVol = new THREE.Vector3(0, 0.83, -0.55).normalize();
  const sit = createSitter(man, { wheel: { obj: volante, rim: a => new THREE.Vector3(0.2 * Math.cos(a), 0.2 * Math.sin(a) * 0.55, 0.2 * Math.sin(a) * 0.83), ang: [0, Math.PI] } });

  const saida = buildRoute(L.SAIDA, L.RAIO.saida);
  const colliders = [], caixas = [
    { type: 'box', cx: 0, cz: 0, hx: 1.1, hz: 1.05, rot: 0, h: 2.75, kind: 'caminhao', lz: 3.95 },
    { type: 'box', cx: 0, cz: 0, hx: 1.2, hz: 2.55, rot: 0, h: 3.3, kind: 'caminhao', lz: 0.25 },
  ];
  const pos = new THREE.Vector3(), frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), box = new THREE.Box3();
  let estado = 'ausente', t = L.VOLTA_S - 5, portas = 0, s = 0, v = 0, visita = 0, palete = null;
  let buzinou = false, tBuzina = 10, wasOver = false, cancela = null;

  const frente = () => new THREE.Vector3(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y));
  const zFrente = () => root.position.z + Math.cos(root.rotation.y) * L.BAU_FRENTE;

  function setPortas(f) {
    portas = f;
    portaE.rotation.y = -PORTA * f; portaD.rotation.y = PORTA * f;
  }
  function place(x, z, yaw) {
    root.position.set(x, 0, z); root.rotation.y = yaw; pos.set(x, 1.5, z);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const c of caixas) { c.cx = x + fx * c.lz; c.cz = z + fz * c.lz; c.rot = yaw; }
  }
  function naTela(camera) {
    if (!camera) return false;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    root.updateMatrixWorld(true);
    const f = frente(), a = root.position.clone().addScaledVector(f, -L.BAU_TRAS), b = root.position.clone().addScaledVector(f, L.BAU_FRENTE);
    box.makeEmpty().expandByPoint(a).expandByPoint(b);
    box.min.x -= 1.4; box.max.x += 1.4; box.min.z -= 1.4; box.max.z += 1.4; box.min.y = 0; box.max.y = 3.4;
    return frustum.intersectsBox(box);
  }
  function some() {
    estado = 'ausente'; t = 0; v = 0; root.visible = false; setPortas(0);
    if (cancela) cancela.want = 0;
    if (palete) { palete.visible = false; parent.attach(palete); palete = null; }
  }
  function aparece() {
    estado = 'carregando'; visita++; s = 0; v = 0; setPortas(1); root.visible = true;
    place(L.BAU.x, L.EIXO_VAGA, L.BAU.yaw);
    pivos.forEach(p => (p.rotation.y = 0));
  }
  const dentro = (p, r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1;
  const podeSair = env => env.fase === 'play' && !env.gameOver && pistaLivre(env.carreta) && !(env.player && L.SAIDA_LIVRE.some(r => dentro(env.player, r)));
  function jogadorNaFrente(p) {
    if (!p || p.y > 2) return false;
    const f = frente(), dx = p.x - root.position.x, dz = p.z - root.position.z;
    const ahead = dx * f.x + dz * f.z - L.BAU_FRENTE, side = dx * f.z - dz * f.x;
    return ahead > -0.3 && ahead < 6 && Math.abs(side) < 1.2 + 0.3;
  }

  function anda(dt, env) {
    const yaw = root.rotation.y;
    const naPista = Math.abs(yaw - Math.PI / 2) < 0.05;
    const alvo = root.position.z > L.PATIO_Z ? L.VEL.patio : naPista ? L.VEL.pista : L.VEL.curva;
    if (naPista) estado = 'pista';
    if (jogadorNaFrente(env.player)) {
      v = Math.max(0, v - 4 * dt);
      if (!buzinou && tBuzina >= 3) { buzinou = true; tBuzina = 0; env.honk?.(pos.clone()); }
    } else if (env.carreta && caixaNaFrente(root.position.x, root.position.z, root.rotation.y, env.carreta.caixas)) {
      v = Math.max(0, v - 4 * dt);
    } else {
      buzinou = false;
      v = v < alvo ? Math.min(alvo, v + L.VEL.acel * dt) : Math.max(alvo, v - L.VEL.freio * dt);
    }
    const ds = v * dt;
    s = Math.min(saida.length, s + ds);
    const p = saida.at(s);
    const k = Math.atan2(Math.sin(saida.at(s + 0.1).yaw - saida.at(s - 0.1).yaw), Math.cos(saida.at(s + 0.1).yaw - saida.at(s - 0.1).yaw)) / 0.2;
    for (const pv of pivos) pv.rotation.y = THREE.MathUtils.damp(pv.rotation.y, Math.atan(L.BAU_ENTRE_EIXOS * k), 4, dt);
    for (const w of rodas) w.rotation.x += ds / R_RODA;
    place(p.x, p.z, p.yaw);
    if (cancela && root.position.z - Math.cos(p.yaw) * L.BAU_TRAS < L.CANCELA_Z) cancela.want = 0;
  }

  function update(dt, env) {
    cancela = env.cancela;
    tBuzina += dt;
    const fora = estado === 'saindo' || estado === 'pista';
    if (env.gameOver && !wasOver && fora && zFrente() < 34) some();
    wasOver = !!env.gameOver;

    if (estado === 'ausente') {
      t += dt;
      if (t < L.VOLTA_S) return;
      place(L.BAU.x, L.EIXO_VAGA, L.BAU.yaw);
      const p = env.player;
      if ((!p || Math.hypot(p.x - L.BAU.x, p.z - (L.BAU.frente + 3.6)) > L.LONGE) && !naTela(env.camera)) aparece();
      return;
    }
    if (estado === 'fechando') {
      t += dt;
      const k = Math.min(1, t / FECHAR_S);
      setPortas(1 - k * k * (3 - 2 * k));
      if (k >= 1) { estado = 'espera'; setPortas(0); }
    } else if (estado === 'espera') {
      const ok = podeSair(env);
      if (cancela) cancela.want = ok ? 1 : 0;
      if (ok && (!cancela || cancela.aberta() > 0.9)) { estado = 'saindo'; s = 0; v = 0; }
    } else if (estado === 'saindo' || estado === 'pista') {
      anda(dt, env);
      if (root.position.x >= L.FIM_X || (root.position.x > L.SOME_X && !naTela(env.camera))) { some(); return; }
    }
    man.root.visible = true;
    girarVolante(volante, eixoVol, anguloVolante(pivos[0].rotation.y, RAZAO_VOLANTE));
    if (naTela(env.camera)) { sit.restore(); man.tick(dt); sit.apply(1); }
  }

  place(L.BAU.x, L.EIXO_VAGA, L.BAU.yaw);
  root.visible = false;

  return {
    root, update,
    get colliders() {
      colliders.length = 0;
      if (root.visible && zFrente() < 35.5) colliders.push(...caixas);
      return colliders;
    },
    footprint: () => (estado === 'saindo' || estado === 'pista' ? caixas : []),
    receber(p) { palete = p; root.attach(p); p.visible = true; },
    fecharPortas() { if (estado === 'carregando') { estado = 'fechando'; t = 0; } },
    get pronto() { return estado === 'carregando'; },
    get portas() { return portas; },
    get visita() { return visita; },
    get v() { return v; },
    estado: () => estado,
  };
}
