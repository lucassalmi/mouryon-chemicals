import * as THREE from 'three';
import { segmentBlocked } from '../engine/collision.js';
import { isTouchDevice, enquadramento } from '../engine/device.js';

const PROBE = 0.15;
const MIN_BOOM = 0.05;
const FADE = { hidden: 0.15, solid: 0.4 };
const NEAR = 0.95;

export function createCameraRig(camera, getColliders, physics = null) {
  const rig = {
    yaw: Math.PI, pitch: -0.12, dist: 3.0, side: 0.45, height: 1.6, sens: 0.0024, sensMul: 1,
    focusPoint: null, focusT: 0, shake: 0, shakeAmp: 0,
    arm: { from: new THREE.Vector3(), pivot: new THREE.Vector3(), to: new THREE.Vector3(), hit: false },
  };
  const target = new THREE.Vector3(), desired = new THREE.Vector3(), look = new THREE.Vector3();
  const curPos = new THREE.Vector3(), curLook = new THREE.Vector3();
  const end = new THREE.Vector3();
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), dir = new THREE.Vector3(), back = new THREE.Vector3(), pivot = new THREE.Vector3(), tremor = new THREE.Vector3();
  let first = true, boom = rig.dist;

  rig.addMouse = (dx, dy) => {
    rig.yaw -= dx * rig.sens * rig.sensMul;
    const ab = rig.miraAbaixo || 0;
    rig.pitch = THREE.MathUtils.clamp(rig.pitch - dy * rig.sens * rig.sensMul, -0.9 + ab, 0.55 + ab);
  };
  rig.forward = (out = new THREE.Vector3()) => out.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw));
  rig.focus = (point, dur = 0.4) => { rig.focusPoint = point.clone(); rig.focusDur = dur; };
  rig.release = () => { rig.focusPoint = null; };
  rig.doShake = (amp, dur) => { rig.shakeAmp = Math.max(rig.shakeAmp, amp); rig.shake = Math.max(rig.shake, dur); };
  rig.snap = () => { first = true; };
  const toque = isTouchDevice();
  let enqLigado = false, enqW = 0, enqH = 0;
  rig.enquadrar = (seguindo, w, h) => {
    const ligado = toque && seguindo;
    if (ligado === enqLigado && (!ligado || (w === enqW && h === enqH))) return;
    enqLigado = ligado; enqW = w; enqH = h;
    const { fov, desce } = enquadramento(ligado ? w / h : 1);
    camera.fov = fov;
    if (desce) camera.setViewOffset(w, h, 0, desce * h, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    rig.miraAbaixo = Math.atan(2 * desce * Math.tan(fov * Math.PI / 360));
  };
  rig.closeFade = () => THREE.MathUtils.clamp((camera.position.distanceTo(target) - FADE.hidden) / (FADE.solid - FADE.hidden), 0, 1);

  rig.update = (dt, playerPos, opts = {}) => {
    const k = 1 - Math.exp(-dt * 12);
    rig.focusT = THREE.MathUtils.damp(rig.focusT, rig.focusPoint ? 1 : 0, 6, dt);
    target.copy(playerPos).y += rig.height;
    rig.forward(fwd);
    right.set(-fwd.z, 0, fwd.x);
    const cp = Math.cos(rig.pitch), sp = Math.sin(rig.pitch);
    dir.set(fwd.x * cp, sp, fwd.z * cp);
    let want = rig.dist * (1 - 0.45 * rig.focusT);
    back.copy(dir).negate();
    pivot.copy(target).addScaledVector(right, rig.side);
    if (physics) {
      pivot.lerpVectors(target, pivot, physics.castSphere(target, pivot, PROBE));
      end.copy(pivot).addScaledVector(back, want);
      const free = physics.castSphere(pivot, end, PROBE);
      want = Math.max(MIN_BOOM, want * free);
      rig.arm.hit = free < 1;
    } else {
      const cols = getColliders().filter(c => !c.noCamera);
      while (want > 0.6 && segmentBlocked(cols, target.x, target.z, pivot.x + back.x * want, pivot.z + back.z * want, { r: 0.15, skipEnd: 0 })) want -= 0.25;
    }
    boom = want < boom ? want : THREE.MathUtils.damp(boom, want, 4, dt);
    rig.braco = boom;
    desired.copy(pivot).addScaledVector(back, boom);
    if (desired.y < playerPos.y + 0.3) desired.y = playerPos.y + 0.3;
    const gap = NEAR - desired.distanceTo(target);
    if (physics && gap > 0) {
      end.copy(desired).y += gap;
      desired.lerp(end, physics.castSphere(desired, end, PROBE));
    }
    rig.arm.from.copy(target); rig.arm.pivot.copy(pivot); rig.arm.to.copy(desired);
    look.copy(target).addScaledVector(right, rig.side).addScaledVector(dir, 4);
    if (rig.focusPoint) look.lerp(rig.focusPoint, rig.focusT);
    if (first) { curPos.copy(desired); curLook.copy(look); first = false; }
    curPos.lerp(desired, opts.instant ? 1 : k);
    curLook.lerp(look, opts.instant ? 1 : k);
    if (physics) { const f = physics.castSphere(pivot, curPos, PROBE); if (f < 1) curPos.lerpVectors(pivot, curPos, f); }
    camera.position.copy(curPos);
    if (rig.shake > 0) {
      rig.shake -= dt;
      const a = rig.shakeAmp * Math.min(1, rig.shake * 2);
      camera.position.add(tremor.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a));
      if (rig.shake <= 0) rig.shakeAmp = 0;
    }
    camera.lookAt(curLook);
  };
  return rig;
}
