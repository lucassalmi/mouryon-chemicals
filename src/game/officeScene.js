import * as THREE from 'three';
import * as P from '../world/props.js';
import { MAT, paint } from '../world/materials.js';
import { boardTexture, EMBLEMA } from '../world/letreiros.js';
import { createOperator, createSitter } from '../actors/operator.js';
import { createValdemar } from '../actors/npcs.js';
import { createFireworks, DURATION as PARTY } from './fireworks.js';
import { liberar } from '../engine/liberar.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SIGN_FROM = 3.2, SIGN_TO = 6.2, END = 11;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { c, x: c.getContext('2d'), t };
}

export function room(scene) {
  const add = (...o) => scene.add(...o);
  const joint = paint('#b9c0c6', 0.5, 0.2);
  const wall = paint('#d9dde0', 0.9, 0), wood = paint('#7a5232', 0.55, 0.05), dark = MAT.darkSteel;
  add(P.box(7, 0.1, 6, paint('#8a8f94', 0.8, 0.05), { y: -0.05 }), P.box(7, 3.2, 0.1, wall, { y: 1.6, z: -2.2 }),
    P.box(0.1, 3.2, 6, wall, { x: -3.2, y: 1.6, z: 0.8 }), P.box(0.1, 3.2, 6, wall, { x: 3.2, y: 1.6, z: 0.8 }));
  add(P.box(1.25, 0.05, 1.5, wood, { y: 0.75 }), P.box(0.06, 0.725, 1.4, wood, { y: 0.3625, z: 0 }));
  for (const x of [-0.56, 0.56]) for (const z of [-0.69, 0.69]) add(P.box(0.06, 0.725, 0.06, dark, { x, y: 0.3625, z }));
  for (const s of [-1, 1]) {
    add(P.box(0.46, 0.07, 0.48, MAT.blackPlastic, { x: s * 0.98, y: 0.415 }), P.box(0.07, 0.62, 0.46, MAT.blackPlastic, { x: s * 1.24, y: 0.86 }),
      P.box(0.045, 0.1, 0.18, joint, { x: s * 1.215, y: 0.5 }),
      P.cyl(0.028, 0.028, 0.26, joint, { x: s * 1.215, y: 0.462, rx: Math.PI / 2 }, 14), P.cyl(0.028, 0.028, 0.26, joint, { x: s * 1.225, y: 0.548, rx: Math.PI / 2 }, 14),
      P.cyl(0.04, 0.04, 0.38, dark, { x: s * 0.98, y: 0.19 }, 10), P.cyl(0.28, 0.28, 0.04, dark, { x: s * 0.98, y: 0.02 }, 20));
  }
  for (let i = 0; i < 8; i++) add(P.box(0.22, 0.008, 0.3, paint(i % 2 ? '#f4f5f6' : '#e7eaed', 0.9, 0), { x: 0.2 + (i % 3) * 0.006, y: 0.779 + i * 0.008, z: -0.5 }));
  add(P.cyl(0.045, 0.04, 0.11, paint('#12457f', 0.4, 0.2), { x: 0.3, y: 0.83, z: 0.35 }, 16));
  add(P.cyl(0.1, 0.12, 0.03, dark, { x: -0.1, y: 0.79, z: -0.6 }, 20), P.cyl(0.012, 0.012, 0.4, dark, { x: -0.1, y: 0.99, z: -0.6 }, 8),
    P.cyl(0.05, 0.11, 0.12, paint('#2f7d4f', 0.4, 0.3), { x: -0.1, y: 1.22, z: -0.6 }, 20));
  const view = canvasTex(512, 320, x => {
    const g = x.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, '#8fc0e8'); g.addColorStop(1, '#e8f1f8'); x.fillStyle = g; x.fillRect(0, 0, 512, 320);
    x.fillStyle = '#8f9aa4'; for (const [a, w, h] of [[20, 90, 90], [140, 40, 190], [200, 130, 70], [350, 60, 130], [430, 70, 80]]) x.fillRect(a, 320 - h, w, h);
    x.fillStyle = '#c41e24'; for (let i = 0; i < 3; i++) x.fillRect(150, 150 + i * 50, 20, 25);
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), new THREE.MeshBasicMaterial({ map: view.t }));
  pane.position.set(-1.5, 1.75, -2.14); add(pane);
  for (const y of [1.2, 2.3]) add(P.box(1.84, 0.07, 0.08, dark, { x: -1.5, y, z: -2.13 }));
  for (const x of [-2.4, -1.5, -0.6]) add(P.box(0.07, 1.1, 0.08, dark, { x, y: 1.75, z: -2.13 }));
  add(P.box(1.56, 0.62, 0.04, wood, { x: 1.0, y: 1.9, z: -2.13 }));
  const frame = P.makeSign(boardTexture('MOURYON', 'Segurança em primeiro lugar', { w: 1024, h: 380, emblem: EMBLEMA.controle, brand: true }), 1.44, 0.52, { glow: 0.2 });
  frame.position.set(1.0, 1.9, -2.1); add(frame);
  add(P.box(0.55, 1.3, 0.45, paint('#9aa3ab', 0.5, 0.5), { x: 2.5, y: 0.65, z: -1.9 }));
  for (const y of [0.3, 0.7, 1.1]) add(P.box(0.2, 0.025, 0.02, dark, { x: 2.5, y, z: -1.66 }));
  add(new THREE.HemisphereLight('#f4f8ff', '#6a5a4a', 1.5));
  const sun = new THREE.DirectionalLight('#fff2dc', 1.6); sun.position.set(-2, 4, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
  add(sun);
}

export function nudger() {
  const saved = [];
  const axis = V(0, 0, 0), q = new THREE.Quaternion(), w = new THREE.Quaternion(), pw = new THREE.Quaternion(), root = new THREE.Quaternion();
  return {
    undo: () => { while (saved.length) { const [b, old] = saved.pop(); b.quaternion.copy(old); } },
    turn(ch, bone, ax, angle) {
      if (!bone) return;
      saved.push([bone, bone.quaternion.clone()]);
      ch.root.getWorldQuaternion(root);
      q.setFromAxisAngle(axis.set(...ax).applyQuaternion(root), angle);
      bone.getWorldQuaternion(w); bone.parent.getWorldQuaternion(pw);
      bone.quaternion.copy(pw.invert().multiply(q.multiply(w)));
      bone.updateMatrixWorld(true);
    },
  };
}

export async function prepareOffice(ctx, { gold, name }) {
  await Promise.all([document.fonts.load('48px Anton'), document.fonts.load('32px Roboto')]).catch(() => {});
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1c2329');
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.05, 30);
  room(scene);
  scene.add(camera);
  const fireworks = gold ? createFireworks(camera) : null;
  let canSkip = !gold;

  const person = (ch, x, yaw) => { ch.root.position.set(x, -0.4, 0); ch.root.rotation.y = yaw; scene.add(ch.root); ch.playBase('Idle'); return ch; };
  const op = createOperator(ctx.assets.workerGltf, ctx.assets.hazmatGltf, ctx.assets.biohazard, ctx.assets.hazmatAnims);
  op.setOutfit(0);
  op.setCracha({ nome: name, foto: ctx.op.crachaFoto });
  person(op, -0.98, Math.PI / 2);
  const boss = person(createValdemar(ctx.assets.workerGltf), 0.98, -Math.PI / 2);
  boss.root.traverse(o => { if (o.geometry?.parameters?.width === 0.24) o.visible = false; });
  const sitOp = createSitter(op, { arms: 0.95 }), cheer = createSitter(op, { arms: 2.4 }), sitBoss = createSitter(boss, { arms: 0.95 });
  const nudge = nudger();

  const paper = canvasTex(600, 800, () => {});
  const drawPaper = k => {
    const x = paper.x;
    x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, 600, 800);
    x.textAlign = 'center'; x.fillStyle = gold ? '#12457f' : '#b01c22';
    x.font = '64px Anton, sans-serif'; x.fillText(gold ? 'PROMOÇÃO' : 'SUSPENSÃO', 300, 130);
    x.fillStyle = '#222'; x.font = '34px Roboto, sans-serif';
    x.fillText('Mouryon Chemicals', 300, 190);
    x.fillText(gold ? 'Líder de Produção' : 'Dois dias de gancho', 300, 270);
    x.strokeStyle = '#c9c9c9'; x.lineWidth = 8;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(80, 340 + i * 46); x.lineTo(520, 340 + i * 46); x.stroke(); }
    if (gold) {
      x.fillStyle = '#222'; x.font = '28px Roboto, sans-serif'; x.textBaseline = 'middle';
      ['Parabéns pelo seu esforço', 'e trabalho duro. Aqui amamos', 'você o tanto quanto', 'você nos ama.'].forEach((line, i) => x.fillText(line, 300, 363 + i * 46, 420));
      x.textBaseline = 'alphabetic';
    }
    x.strokeStyle = '#333'; x.lineWidth = 3; x.beginPath(); x.moveTo(90, 670); x.lineTo(510, 670); x.stroke();
    x.font = '26px Roboto, sans-serif'; x.fillText('Assinatura', 300, 710);
    x.save(); x.beginPath(); x.rect(90, 560, 420 * k, 130); x.clip();
    x.fillStyle = '#1b2a8a'; x.font = 'italic 56px "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive'; x.fillText(name, 300, 655, 400);
    x.restore();
    paper.t.needsUpdate = true;
  };
  drawPaper(0);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.36), new THREE.MeshStandardMaterial({ map: paper.t, roughness: 0.9 }));
  sheet.rotation.x = -Math.PI / 2; sheet.position.set(-0.36, 0.777, 0); scene.add(sheet);
  const pen = new THREE.Group();
  pen.add(P.cyl(0.006, 0.006, 0.12, paint('#10141c', 0.3, 0.4), { y: 0.075 }, 8), P.cyl(0.006, 0.0005, 0.015, MAT.galvanized, { y: 0.0075 }, 8));
  scene.add(pen);

  let t = 0, done = null, drawn = 0;
  const finished = new Promise(r => (done = r));
  const shot = (pos, look) => { camera.position.set(...pos); camera.lookAt(...look); };
  const skip = document.getElementById('intro-skip');
  const update = dt => {
    t += dt;
    nudge.undo(); sitOp.restore(); cheer.restore(); sitBoss.restore();
    op.update(dt); boss.update(dt);
    const react = t > SIGN_TO + 0.8;
    (react && gold ? cheer : sitOp).apply(1);
    sitBoss.apply(1);
    const k = THREE.MathUtils.clamp((t - SIGN_FROM) / (SIGN_TO - SIGN_FROM), 0, 1);
    if (Math.abs(k - drawn) > 0.01 || (k === 1 && drawn !== 1)) { drawn = k; drawPaper(k); }
    if (k > 0 && k < 1) { pen.position.set(-0.455 + k * 0.19, 0.779, 0.12 + Math.sin(t * 22) * 0.008); pen.rotation.set(0.5, 0, -0.5); }
    else { pen.position.set(-0.36, 0.783, 0.24); pen.rotation.set(0, 0, Math.PI / 2); }
    if (!react) for (const [side, sign] of [['R', -1], ['L', 1]]) nudge.turn(op, op.bones[`UpperArm${side}`], [0, 1, 0], sign * 0.32);
    if (k > 0 && k < 1) nudge.turn(op, op.bones.LowerArmR, [0, 1, 0], Math.sin(t * 14) * 0.08);
    if (react) {
      if (gold) nudge.turn(boss, boss.bones.Neck, [1, 0, 0], Math.max(0, Math.sin(t * 6)) * 0.25);
      else {
        nudge.turn(op, op.bones.Neck, [1, 0, 0], 0.45); nudge.turn(op, op.bones.Head, [1, 0, 0], 0.2);
        nudge.turn(boss, boss.bones.Neck, [0, 1, 0], Math.sin(t * 7) * 0.35);
        nudge.turn(boss, boss.bones.UpperArmR, [1, 0, 0], -0.55 - Math.max(0, Math.sin(t * 8)) * 0.35);
      }
    }
    if (t < SIGN_FROM) { const u = t / SIGN_FROM; shot([0.55 - 0.55 * u, 1.75 - 0.15 * u, 3.5 - 0.6 * u], [0, 0.95, 0]); }
    else if (t < SIGN_TO + 0.8) shot([-0.36, 1.37, 0.34], [-0.36, 0.77, 0.03]);
    else { const u = Math.min(1, (t - SIGN_TO - 0.8) / 4); shot([-0.1, 1.55, 2.9 - 0.35 * u], [0, 1.05, 0]); }
    if (gold) {
      const party = t - SIGN_TO - 0.8;
      if (party >= 0) fireworks.update(party);
      if (!canSkip && party >= PARTY) { canSkip = true; skip.hidden = false; }
    } else if (t > END) done();
  };

  const liberarSala = () => {
    fireworks?.dispose();
    scene.traverse(o => { if (o.isLight) o.shadow?.map?.dispose(); });
    liberar(ctx, scene);
  };
  camera.position.set(0.55, 1.75, 3.5); camera.lookAt(0, 0.95, 0);
  await ctx.gfx.compile(scene, camera).catch(() => {});

  const tocar = async flow => {
  const onKey = e => { if (!e.repeat && canSkip && (e.code === 'Enter' || e.code === 'KeyE')) done(); };
  ctx.gfx.setScene(scene, camera);
  ctx.officeScene = { update, camera, get t() { return t; } };
  update(0);
  flow.hud.show(true, true); flow.hud.caption(null); flow.hud.hideSub();
  skip.hidden = !canSkip; skip.onclick = () => done();
  addEventListener('keydown', onKey);
  const onResize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', onResize);
  onResize();
  await finished;
  removeEventListener('keydown', onKey); removeEventListener('resize', onResize);
  skip.hidden = true; skip.onclick = null;
  flow.hud.show(false);
  ctx.officeScene = null;
  ctx.gfx.setScene(ctx.scene, ctx.camera);
  ctx.gfx.resize();
  liberarSala();
  };
  return { tocar, liberar: liberarSala };
}
