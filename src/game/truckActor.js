import { ESCADA } from '../world/truckTop.js';
import * as THREE from 'three';
import { buildTruck } from '../world/trucks.js';
import { createTruckDriver } from '../world/truckDriver.js';
import { COR_DESTAQUE } from '../world/targets.js';
import { liberar } from '../engine/liberar.js';
import { suave } from '../engine/tempo.js';

const TRUCK_TARGET_GLOW = {
  'truck.panel': k => k.sideL, 'truck.cab': (k, t) => t.cabMarker, 'truck.chockL': (k, t) => t.rearWheel.L, 'truck.chockR': (k, t) => t.rearWheel.R,
  'truck.ground': k => k.groundPt, 'truck.sealBottom': k => k.sealBottom, 'truck.sealSample': k => k.sealSample, 'truck.sampleValve': k => k.sampleV.group,
  'truck.ladder': k => k.ladder, 'truck.gauge': k => k.gauge.group, 'truck.vent': k => k.vent.group, 'truck.comp': k => k.comp.casco, 'truck.tray': k => k.outlet, 'truck.cap': k => k.cap.group,
  'truck.outlet': k => k.cam.group, 'truck.bottomValve': k => k.bottom.group,
};

const ARROW_Y = 3.75;
function makeCabArrow() {
  const mat = new THREE.MeshBasicMaterial({ color: COR_DESTAQUE, toneMapped: false, fog: false });
  const g = new THREE.Group();
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.46, 20), mat);
  tip.rotation.x = Math.PI;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 16), mat);
  stem.position.y = 0.44;
  g.add(tip, stem);
  g.position.set(0.55, ARROW_Y, 3.95);
  g.visible = false;
  g.userData.noAO = true;
  return g;
}

export function createTruckActor(ctx, product) {
  const { scene, world, ctrl } = ctx;
  const t = buildTruck(product, ctx.assets, { detalhado: true });
  scene.add(t.root);
  t.cabMarker = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.9), new THREE.MeshBasicMaterial({ visible: false }));
  t.cabMarker.position.set(1.15, 2.05, 3.95);
  t.tractor.add(t.cabMarker);
  const arrow = makeCabArrow();
  t.tractor.add(arrow);
  t.cabMarker.userData.seta = arrow;
  const byX = s => { const g = new THREE.Group(); t.wheels.trailer.filter(w => Math.sign(w.spin.position.x) === s && w.spin.position.z < -0.3).forEach(w => g.add(w.spin.clone())); return g; };
  t.rearWheel = { L: t.wheels.trailer.find(w => w.spin.position.x > 0.5 && w.spin.position.z < -0.3)?.spin, R: t.wheels.trailer.find(w => w.spin.position.x < -0.5 && w.spin.position.z < -0.3)?.spin };

  const driver = createTruckDriver(t, {
    getPlayer: () => ctrl.pos,
    onHonk: () => actor.onHonk?.(),
    onBlocked: b => actor.onBlocked?.(b),
    getYield: () => world.yard?.bau.footprint() || [],
  });
  ctx.dynamicColliders = ctx.dynamicColliders.filter(c => !c.truck).concat(driver.colliders);

  for (const [id, [part]] of Object.entries(t.localAnchors)) {
    const glowObj = TRUCK_TARGET_GLOW[id](t.kit, t) || t[part];
    const tg = world.targets.add(id, glowObj, { point: new THREE.Vector3(), anchor: new THREE.Vector3(), radius: id === 'truck.panel' ? 2.4 : 1.6 });
    tg.truckPart = part;
  }
  let retired = false;
  function refreshTargets() {
    if (retired) return;
    for (const [id, [part, pt, an]] of Object.entries(t.localAnchors)) {
      const tg = world.targets.get(id);
      const obj = t[part];
      obj.updateMatrixWorld(true);
      tg.point.copy(pt).applyMatrix4(obj.matrixWorld);
      tg.anchor.copy(an).applyMatrix4(obj.matrixWorld);
      tg.anchor.y = 0;
    }
  }

  const exOut = new THREE.Vector3(), exVel = new THREE.Vector3(), exQuat = new THREE.Quaternion();
  let ladderOn = false, arrowTime = 0, exAcc = 0, reversing = false;
  function setReversing(on) {
    if (on === reversing) return;
    reversing = on;
    t.reverseLamp.emissiveIntensity = on ? 2.2 : 0.05;
    if (on) ctx.audio?.play('siren', { at: driver.R, carry: true });
    ctx.audio?.loop?.('backBeep', on, { at: () => driver.R, reach: 14 });
  }
  function setLadder(on) {
    if (on === ladderOn) return;
    ladderOn = on;
    ctrl.removeLadder('truck');
    if (!on) return;
    const L = t.ladderLocal, tr = t.trailer;
    tr.updateMatrixWorld(true);
    const w = v => v.clone().applyMatrix4(tr.matrixWorld);
    const base = w(L.base); base.y = ctrl.groundY(base.x, base.z);
    const exit = w(L.exit); exit.y = L.walkY;
    const pmin = w(new THREE.Vector3(L.platform.minX, 0, L.platform.minZ)), pmax = w(new THREE.Vector3(L.platform.maxX, 0, L.platform.maxZ));
    const paraLocal = tr.matrixWorld.clone().invert(), p = new THREE.Vector3();
    const inside = (x, z) => { p.set(x, L.walkY, z).applyMatrix4(paraLocal); return L.walk.some(f => p.x >= f.minX - 1e-6 && p.x <= f.maxX + 1e-6 && p.z >= f.minZ - 1e-6 && p.z <= f.maxZ + 1e-6); };
    const downDir = new THREE.Vector3(-Math.sin(driver.tyaw), 0, -Math.cos(driver.tyaw));
    const descent = { back: -0.35, front: 0.06, side: 0.3, stepIn: -Infinity, facing: Math.cos(Math.PI * 41 / 180) };
    ctrl.addLadder({ downDir, descent, corredor: L.corredor, id: 'truck', kind: 'ladder', rung0: ESCADA.pe, step: 0.3, rungTop: L.top + 0.1, rungDist: 0.44, rail: ESCADA.meia, secao: ESCADA.secao, raioDegrau: ESCADA.raioDegrau, walkY: L.walkY, handTop: L.handTop, base, top: new THREE.Vector3(base.x, L.top, base.z), yaw: driver.tyaw, exit,
      platform: { y: L.walkY, inside, minX: Math.min(pmin.x, pmax.x), maxX: Math.max(pmin.x, pmax.x), minZ: Math.min(pmin.z, pmax.z), maxZ: Math.max(pmin.z, pmax.z) } });
  }

  const actor = {
    truck: t, driver, product, arrow,
    retire() {
      retired = true;
      for (const id of Object.keys(t.localAnchors)) world.targets.remove(id);
    },
    update(dt) {
      driver.update(dt);
      setReversing(!!driver.route && (driver.v < -0.05 || (reversing && driver.v <= 0.05)));
      arrow.visible = world.targets.get('truck.cab')?.glowing === 'current' && !driver.route;
      if (t.driverWindow) {
        const want = arrow.visible ? 0.04 : 1, cur = t.driverWindow.scale.y;
        t.driverWindow.scale.y = cur + (want - cur) * suave(4, dt);
      }
      if (arrow.visible) { arrowTime += dt; arrow.position.y = ARROW_Y + Math.sin(arrowTime * 2.4) * 0.18; arrow.rotation.y += dt * 0.8; }
      if (ctx.flow?.engineOn && ctx.fx?.exhaust) {
        exAcc += dt * (driver.route ? 14 : 7);
        while (exAcc >= 1) { exAcc -= 1; t.tractor.updateMatrixWorld(true); t.tractor.getWorldQuaternion(exQuat); ctx.fx.exhaust(exOut.copy(t.exhaustLocal).applyMatrix4(t.tractor.matrixWorld), exVel.set(0.12, -0.05, -0.5).applyQuaternion(exQuat)); }
      } else exAcc = 0;
      refreshTargets();
      setLadder(actor.parked && !driver.route);
    },
    parked: false,
    park(slot) { driver.park(slot); actor.parked = true; driver.update(0); refreshTargets(); },
    placeWaiting(wait) { driver.setTrailerPose(wait.pos, wait.yaw); actor.parked = false; refreshTargets(); },
    sync(w) {
      const k = t.kit;
      k.chocks.L.visible = !!w.chockL; k.chocks.R.visible = !!w.chockR;
      k.clamp.visible = w.ground === 'clamped';
      k.tray.visible = !!w.tray;
      k.cap.group.visible = !!w.truckCap;
      k.cam.parts.levers.forEach((l, i) => (l.rotation.y = w.hoseTruck !== 'none' ? 0 : (i ? -0.9 : 0.9)));
      k.cam.parts.pin.visible = w.hoseTruck === 'locked';
      k.bottom.parts.lever.rotation.y = w.bottomOpen ? -Math.PI / 2 : 0;
      k.vent.parts.wheel.rotation.y = w.vent ? 5 : 0;
      k.comp.pivo.rotation.z = w.compAberto ? k.comp.ABERTA : 0;
      k.gauge.setValue(w.pressure);
      k.sealBottom.visible = !!w.lacreFundo;
      k.sealSample.visible = !w.sampleTaken;
    },
    dispose() {
      setReversing(false);
      scene.remove(t.root);
      for (const id of Object.keys(t.localAnchors)) world.targets.map.delete(id);
      ctx.dynamicColliders = ctx.dynamicColliders.filter(c => !c.truck);
      ctrl.removeLadder('truck');
      liberar(ctx, t.root);
    },
  };
  return actor;
}
