import * as THREE from 'three';
import * as P from '../world/props.js';
import { createCris } from './npcs.js';
import { suave } from '../engine/tempo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FACE = -Math.PI / 2;
const CHAIR = V(9.42, 0.05, -7.8);
const PATH = [CHAIR, V(9.38, 0.05, -6.6), V(8.95, 0.05, -6.0)];
const TRAY = V(8.36, 1.02, -6.0);
const BENCH = V(8.86, 1.012, -7.05);
const T = { stand: 1, atHatch: 3, open: 3.5, take: 4, close: 4.5, leave: 5, atBench: 6.2, put: 6.7, walkBack: 7.0, back: 7.5, sat: 8.5 };
const K_BENCH = 0.36;
const clamp = k => Math.max(0, Math.min(1, k));
const between = (t, a, b) => clamp((t - a) / (b - a));

function along(k, out) {
  const l1 = PATH[0].distanceTo(PATH[1]), l2 = PATH[1].distanceTo(PATH[2]), d = clamp(k) * (l1 + l2);
  return d <= l1 ? out.lerpVectors(PATH[0], PATH[1], d / l1) : out.lerpVectors(PATH[1], PATH[2], (d - l1) / l2);
}

export function createLabScene(ctx, scene, assets, props) {
  const cris = createCris(assets.crisGltf);
  cris.root.position.copy(CHAIR); cris.root.rotation.y = FACE;
  scene.add(cris.root);
  const bottle = P.makeSampleBottle();
  P.setSampleFill(bottle.group, 0.8); bottle.group.visible = false;
  scene.add(bottle.group);

  const b = cris.bones;
  const legs = ['L', 'R'].map(s => ({ up: b[`UpperLeg${s}`], low: b[`LowerLeg${s}`], foot: b[`Foot${s}`] }));
  const qa = new THREE.Quaternion(), qp = new THREE.Quaternion(), qw = new THREE.Quaternion(), rel = new THREE.Matrix4(), m4 = new THREE.Matrix4();
  const axis = V(1, 0, 0), pos = V(0, 0, 0), prev = V(0, 0, 0), wrist = V(0, 0, 0);

  const posed = legs.flatMap(L => [L.up, L.low, L.foot]).map(bone => ({ bone, p: bone.position.clone(), q: bone.quaternion.clone(), s: bone.scale.clone() }));
  let dirty = false;
  const restore = () => { if (dirty) for (const o of posed) { o.bone.position.copy(o.p); o.bone.quaternion.copy(o.q); o.bone.scale.copy(o.s); } dirty = false; };
  const keep = () => { for (const o of posed) { o.p.copy(o.bone.position); o.q.copy(o.bone.quaternion); o.s.copy(o.bone.scale); } dirty = true; };

  function bend(bone, angle) {
    cris.root.getWorldQuaternion(qw);
    qa.setFromAxisAngle(axis.set(1, 0, 0).applyQuaternion(qw), angle);
    bone.getWorldQuaternion(qw); bone.parent.getWorldQuaternion(qp);
    bone.quaternion.copy(qp.invert().multiply(qa.multiply(qw)));
    bone.updateMatrixWorld(true);
  }
  function sit(s) {
    cris.root.position.y = CHAIR.y - 0.36 * s;
    if (s <= 0.001) return;
    keep();
    cris.root.updateMatrixWorld(true);
    for (const L of legs) {
      rel.copy(L.low.matrixWorld).invert().multiply(L.foot.matrixWorld);
      bend(L.up, -s * Math.PI / 2);
      bend(L.low, s * Math.PI / 2);
      m4.copy(L.low.matrixWorld).multiply(rel);
      m4.premultiply(rel.copy(L.foot.parent.matrixWorld).invert());
      m4.decompose(L.foot.position, L.foot.quaternion, L.foot.scale);
      L.foot.updateMatrixWorld(true);
    }
  }

  let approved = -1, wasOk = false, waved = false, took = false, placed = false, clock = 0;
  function update(dt) {
    clock += dt;
    const flow = ctx.flow, session = flow?.session, w = session?.world;
    const step = session && !session.finished ? session.currentStep() : null;
    const analyzing = !!step && step.id === 'lab' && session.task()?.id === 10;
    const ok = !!w?.labOk;
    if (ok && !wasOk) { approved = 0; waved = false; }
    if (!ok) approved = -1;
    wasOk = ok;

    let runP = -1;
    let walk = 0, seated = 1, door = 0, where = null, moving = false, back = false, placing = false, handK = 0;
    if (analyzing) {
      const k = Math.min(1, Math.max(0.2, ((step.waitSec || 20) - 2) / T.sat));
      const t = (session.autoElapsed || 0) / k;
      seated = t < T.back ? 1 - between(t, 0, T.stand) : between(t, T.back, T.sat);
      walk = t < T.leave ? between(t, T.stand, T.atHatch) : t < T.atBench ? 1 + (K_BENCH - 1) * between(t, T.leave, T.atBench) : t < T.walkBack ? K_BENCH : K_BENCH * (1 - between(t, T.walkBack, T.back));
      moving = (t > T.stand && t < T.atHatch) || (t > T.leave && t < T.atBench) || (t > T.walkBack && t < T.back);
      placing = t >= T.atBench && t < T.walkBack;
      back = t >= T.leave;
      door = between(t, T.atHatch, T.open) - between(t, T.close - 0.1, T.leave);
      where = t < T.take ? 'tray' : t < T.put ? 'hand' : 'bench';
      handK = t >= T.put - 0.4 && t < T.put ? between(t, T.put - 0.4, T.put) : 0;
      if (t >= T.atBench && !placed) { placed = true; cris.playAction('Interact', { speed: 1.2 }); }
      if (t < T.atBench) placed = false;
      if (t >= T.open && t < T.take && !took) { took = true; cris.playAction('Interact', { speed: 1.2 }); }
      if (t < T.open) took = false;
      if (t >= T.put) { const from = T.put * k; runP = Math.min(1, Math.max(0, ((session.autoElapsed || 0) - from) / Math.max(0.5, (step.waitSec || 20) - from))); }
    } else if (ok) {
      where = 'bench';
      if (approved >= 0) {
        approved += dt;
        seated = approved < 3 ? 1 - between(approved, 0, 0.8) : between(approved, 3, 4);
        if (approved >= 0.8 && !waved) { waved = true; cris.playAction('Wave'); }
      }
    }

    if (moving) cris.playBase('Walk', 0.9); else cris.playBase('Idle');
    prev.copy(cris.root.position);
    along(walk, pos);
    cris.root.position.set(pos.x, CHAIR.y, pos.z);
    let yaw = FACE;
    if (moving) yaw = back ? Math.PI : 0;
    if (placing) yaw = FACE;
    const diff = Math.atan2(Math.sin(yaw - cris.root.rotation.y), Math.cos(yaw - cris.root.rotation.y));
    cris.root.rotation.y += diff * suave(9, dt);
    restore();
    cris.update(dt);
    sit(seated);

    bottle.group.visible = !!where;
    if (where === 'tray') bottle.group.position.copy(TRAY);
    else if (where === 'bench') bottle.group.position.copy(BENCH);
    else if (where === 'hand') { cris.root.updateMatrixWorld(true); b.WristR.getWorldPosition(wrist); bottle.group.position.set(wrist.x - 0.04, wrist.y - 0.1, wrist.z); if (handK > 0) bottle.group.position.lerp(BENCH, handK); }

    const lb = props.labBench;
    if (lb) { lb.parts.update(runP >= 0, dt, clock, Math.max(0, runP)); }
    if (props.labPane) props.labPane.position.y = door * 0.8;
    const led = props.labLed?.material;
    if (led) {
      led.emissive.set(analyzing ? '#ffb000' : ok ? '#25ff6a' : '#223038');
      led.emissiveIntensity = analyzing ? 1.4 + Math.sin(clock * 6) * 0.8 : ok ? 1.8 : 0.3;
    }
  }
  return { update, cris, bottle: bottle.group };
}
