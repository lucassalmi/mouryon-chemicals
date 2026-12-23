import * as THREE from 'three';
import * as P from '../world/props.js';
import { paint } from '../world/materials.js';
import { room, nudger } from './officeScene.js';
import { createOperator } from '../actors/operator.js';
import { createCris, portrait } from '../actors/npcs.js';
import { suave } from '../engine/tempo.js';
import { liberar } from '../engine/liberar.js';
import { FINAL } from '../textos.js';
import { FOV_BASE, PALCO, SOMBRA, VEL, distClose, fovFor, tempos } from './carona.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CLOSE = V(Math.cos(35 * Math.PI / 180), 0, Math.sin(35 * Math.PI / 180));
const PARA_ELE = -Math.PI / 2;
const ASSENTIR = 4 * Math.PI / 9;

let montada = null;

function completar(scene) {
  const piso = paint('#8a8f94', 0.8, 0.05), parede = paint('#d9dde0', 0.9, 0), cast = false;
  const topo = 10, alto = topo - 3.2, y = 3.2 + alto / 2;
  scene.add(P.box(7, 0.1, 2, piso, { y: -0.05, z: 4, cast }), P.box(7, alto, 0.1, parede, { y, z: -2.2, cast }),
    ...[-3.2, 3.2].flatMap(x => [P.box(0.1, alto, 6, parede, { x, y, z: 0.8, cast }), P.box(0.1, topo, 1.2, parede, { x, y: topo / 2, z: 4.4, cast })]));
}

async function montar(ctx, { name }) {
  await new Promise(r => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 100); });
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1c2329');
  const aspecto = innerWidth / innerHeight;
  const camera = new THREE.PerspectiveCamera(fovFor(aspecto), aspecto, 0.05, 30);
  room(scene);
  completar(scene);
  scene.traverse(o => {
    if (o.isDirectionalLight) { Object.assign(o.shadow.camera, SOMBRA); o.shadow.camera.updateProjectionMatrix(); }
  });

  const op = createOperator(ctx.assets.workerGltf, ctx.assets.hazmatGltf, ctx.assets.biohazard, ctx.assets.hazmatAnims);
  op.setOutfit(0);
  op.setCracha({ nome: name, foto: ctx.op.crachaFoto });
  op.root.position.set(...PALCO.op); op.root.rotation.y = Math.PI / 2; op.playBase('Idle');
  op.model.traverse(o => {
    if (o.isSkinnedMesh) for (const m of [].concat(o.material)) { m.emissive.copy(m.color); m.emissiveIntensity = 0.15; }
  });
  scene.add(op.root);

  const de = V(...PALCO.crisDe), ate = V(...PALCO.crisAte), anda = de.distanceTo(ate) / VEL;
  const cris = createCris(ctx.assets.crisGltf);
  cris.root.position.copy(de); cris.root.rotation.y = Math.atan2(ate.x - de.x, ate.z - de.z);
  cris.model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    for (const m of [].concat(o.material)) m.emissiveIntensity = 0.06;
  });
  scene.add(cris.root);

  const T = tempos();
  const falas = [
    [T.CHEGA, FINAL.caronaNome, FINAL.carona[0], portrait('cris', 'happy')],
    [T.FALA2, FINAL.caronaNome, FINAL.carona[1], portrait('cris', 'happy')],
    [T.RESPOSTA, name, FINAL.caronaGagueja, portrait('operador', 'happy')],
    [T.CHEIA, name, FINAL.caronaResposta, portrait('operador', 'happy')],
  ];
  const nudge = nudger(), fade = document.getElementById('fade');
  let t = 0, hud = null, fala = -1, acenou = false, revelado = false, olhoB = null, close = null, done;
  const finished = new Promise(r => (done = r));

  const enquadrar = () => {
    const fov = t < T.RESPOSTA ? fovFor(camera.aspect) : FOV_BASE;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (t < T.CHEGA) {
      const u = t / T.CHEGA;
      camera.position.set(-1.2 + 0.1 * u, 1.55 - 0.03 * u, 4.3 - 0.15 * u);
      camera.lookAt(0.2, 0.8, 1.6);
    } else if (t < T.RESPOSTA) {
      if (!olhoB) { olhoB = cris.bones.Head.getWorldPosition(V()); olhoB.y -= 0.05; }
      camera.position.set(-1.35, 1.62, 2.1).lerp(olhoB, 0.12 * (t - T.CHEGA) / (T.RESPOSTA - T.CHEGA));
      camera.lookAt(olhoB);
    } else {
      if (!close) {
        op.root.updateWorldMatrix(true, false);
        const cabeca = op.root.localToWorld(op.headCenter.clone());
        const topo = cabeca.y + op.headRadius * 1.05, base = op.bones.Chest.getWorldPosition(V()).y - 0.1;
        const H = (topo - base) / 0.72;
        close = { H, alvo: V(cabeca.x, topo + 0.06 * H - H / 2, cabeca.z) };
      }
      const D = distClose(close.H, camera.aspect);
      const u = Math.min(1, (t - T.RESPOSTA) / (T.FIM - T.RESPOSTA));
      camera.position.copy(close.alvo).addScaledVector(CLOSE, D * (1.12 - 0.12 * u));
      camera.lookAt(close.alvo);
    }
  };

  const update = dt => {
    t += dt;
    nudge.undo();
    const k = THREE.MathUtils.clamp((t - T.ANDA) / anda, 0, 1);
    cris.root.position.lerpVectors(de, ate, k);
    if (k > 0 && k < 1) cris.playBase('Walk', VEL / 1.4);
    else {
      cris.playBase('Idle');
      if (k === 1) cris.root.rotation.y += Math.atan2(Math.sin(PARA_ELE - cris.root.rotation.y), Math.cos(PARA_ELE - cris.root.rotation.y)) * suave(9, dt);
    }
    if (!acenou && t >= T.CHEGA) { acenou = true; cris.playAction('Wave'); }
    op.update(dt); cris.update(dt);
    if (t >= T.FALA2 && t < T.RESPOSTA) nudge.turn(cris, cris.bones.Neck, [0, 0, 1], 0.12 * Math.min(1, (t - T.FALA2) / 0.4));
    const r = t - T.RESPOSTA, sim = t - T.CHEIA;
    if (r >= 0 && sim < 0) nudge.turn(op, op.bones.Neck, [1, 0, 0], -0.12 * Math.min(1, r / 0.15, -sim / 0.15));
    else if (sim >= 0 && sim < ASSENTIR) nudge.turn(op, op.bones.Neck, [1, 0, 0], 0.16 * Math.max(0, Math.sin(sim * 9)));
    enquadrar();
    let i = fala;
    while (i + 1 < falas.length && t >= falas[i + 1][0]) i++;
    if (i !== fala) { fala = i; const [, who, text, face] = falas[i]; hud.showSub({ who, text, face }); }
    if (!revelado && t >= T.REVELA) { revelado = true; fade.classList.remove('on'); }
    if (t >= T.FIM) done();
  };

  const soltar = () => {
    montada = null;
    scene.traverse(o => { if (o.isLight) o.shadow?.map?.dispose(); });
    liberar(ctx, scene);
  };
  try { await Promise.race([ctx.gfx.compile(scene, camera), new Promise(r => setTimeout(r, 3000))]); } catch {}

  const tocar = async flow => {
    hud = flow.hud;
    const onResize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
    ctx.gfx.setScene(scene, camera);
    ctx.officeScene = { update, camera, op, cris, T, get t() { return t; } };
    hud.show(true, true); hud.caption(null); hud.hideSub();
    addEventListener('resize', onResize);
    onResize();
    update(0);
    await finished;
    removeEventListener('resize', onResize);
    hud.hideSub(); hud.show(false);
    ctx.officeScene = null;
    ctx.gfx.setScene(ctx.scene, ctx.camera);
    ctx.gfx.resize();
    soltar();
  };
  return { tocar, liberar: soltar };
}

export const prepareCarona = (ctx, opts) => (montada ||= montar(ctx, opts));

export async function playCarona(ctx, flow, { name }) {
  const fade = document.getElementById('fade');
  fade.style.transition = 'none'; fade.classList.add('on'); void fade.offsetHeight; fade.style.transition = '';
  document.getElementById('match-menu').hidden = true;
  ctx.input.allowLock(false);
  const cena = await prepareCarona(ctx, { name });
  await cena.tocar(flow);
  ctx.input.allowLock(true);
}
