import * as THREE from 'three';
import { createOperator } from '../actors/operator.js';
import { liberar } from '../engine/liberar.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function capturePortrait(ctx, size = 512, op = ctx.op) {
  const { camera, gfx } = ctx;
  const saved = { pos: camera.position.clone(), quat: camera.quaternion.clone(), fov: camera.fov, desloca: camera.view?.enabled };
  const prevOutfit = op.outfit;
  if (prevOutfit >= 4) op.setOutfit(1);
  const hide = [op.pieces.mask, op.pieces.hood, op.pieces.badge, op.pieces.badgeTraje, op.pieces.protetor].filter(Boolean).map(o => [o, o.visible]);
  hide.forEach(([o]) => (o.visible = false));
  op.root.updateMatrixWorld(true);
  const head = op.bones.Head.getWorldPosition(V(0, 0, 0)).add(V(0, 0.06, 0));
  const yaw = op.root.rotation.y;
  const fwd = V(Math.sin(yaw), 0, Math.cos(yaw));
  const ang = ctx.fx?.clearAngle ? ctx.fx.clearAngle(head, fwd, 1.5, 0.05) : 0;
  const dir = fwd.applyAxisAngle(V(0, 1, 0), ang);
  camera.position.copy(head).addScaledVector(dir, 1.5).add(V(0, 0.05, 0));
  camera.lookAt(head);
  if (saved.desloca) camera.view.enabled = false;
  camera.fov = 20; camera.updateProjectionMatrix();
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: '#7fa9d8', fog: false }));
  backdrop.position.copy(head).addScaledVector(dir, -0.55);
  backdrop.lookAt(camera.position);
  ctx.scene.add(backdrop);
  gfx.render();
  const src = gfx.renderer.domElement;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const s = Math.min(src.width, src.height);
  c.getContext('2d').drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, size, size);
  ctx.scene.remove(backdrop); backdrop.geometry.dispose(); backdrop.material.dispose();
  hide.forEach(([o, v]) => (o.visible = v));
  if (prevOutfit >= 4) op.setOutfit(prevOutfit);
  camera.position.copy(saved.pos); camera.quaternion.copy(saved.quat); camera.fov = saved.fov;
  if (saved.desloca) camera.view.enabled = true;
  camera.updateProjectionMatrix();
  return c;
}

export function photoForBadge(ctx) {
  const { op } = ctx, visivel = op.root.visible;
  op.root.visible = true;
  op.stopAll(); op.playBase('Idle'); op.update(0.4);
  const foto = capturePortrait(ctx, 512);
  op.root.visible = visivel;
  ctx.gfx.render();
  return foto;
}

export function captureColleague(ctx) {
  const mate = createOperator(ctx.assets.workerGltf);
  mate.setOutfit(1);
  mate.recolor('Skin', '#7a4a2c', { meshName: 'Head' });
  mate.recolor('Moustache', '#120c08');
  mate.recolor('Eyebrows', '#120c08');
  mate.root.position.copy(ctx.op.root.position);
  mate.root.rotation.y = ctx.op.root.rotation.y;
  mate.playBase('Idle'); mate.update(0.1);
  const wasVisible = ctx.op.root.visible;
  ctx.op.root.visible = false;
  ctx.scene.add(mate.root);
  try { return capturePortrait(ctx, 512, mate); }
  finally {
    ctx.scene.remove(mate.root);
    liberar(ctx, mate.root);
    ctx.op.root.visible = wasVisible;
  }
}
