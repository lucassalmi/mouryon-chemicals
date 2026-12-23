import * as THREE from 'three';
import { DIM } from './trucks.js';
import { buildRoute } from './plantGeom.js';
import { mergeStatic } from './mergeStatic.js';
import { suave } from '../engine/tempo.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const pick = w => (Array.isArray(w) ? w[0] + Math.random() * (w[1] - w[0]) : w);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createRouteTruck(vehicle, cfg) {
  const { root, tractor, trailer, wheels } = vehicle, ext = cfg.extend ?? 16, r0 = cfg.route;
  const unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const f = r0[0], l = r0[r0.length - 1], u0 = unit(r0[1], f), u1 = unit(r0[r0.length - 2], l);
  const route = buildRoute([[f[0] + u0[0] * ext, f[1] + u0[1] * ext], ...r0, [l[0] + u1[0] * ext, l[1] + u1[1] * ext]], cfg.radius);
  let sStop = 0, best = 1e9;
  for (let s = 0; s <= route.length; s += 0.05) { const p = route.at(s), d = Math.hypot(p.x - cfg.stop.x, p.z - cfg.stop.z); if (d < best) { best = d; sStop = s; } }
  sStop += DIM.L2 - DIM.h - (cfg.loadAt ?? 2.6);

  for (const k of [vehicle.kit?.chocks?.L, vehicle.kit?.chocks?.R, vehicle.kit?.clamp, vehicle.kit?.tray]) if (k) k.visible = false;
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  mergeStatic(tractor); mergeStatic(trailer);
  const spins = [...wheels.steer, ...wheels.drive, ...wheels.trailer].map(w => w.spin);

  const T = {
    root, cycles: 0, lanes: cfg.lanes || [], phase: 'hidden', pose: { x: 0, z: 0, yaw: 0, visible: false, phase: 'hidden' },
  };
  let timer = cfg.firstDelay ?? 20, s = 0, v = 0, yaw = 0, tyaw = 0, steer = 0, wheelRot = 0, wait = 0, total = 0;
  const R = new THREE.Vector3(), dir = a => new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
  root.visible = false;

  function curvatureAhead() {
    let c = 0;
    for (let d = 0; d <= 9; d += 3) c = Math.max(c, Math.abs(wrap(route.at(s + d + 1).yaw - route.at(s + d).yaw)));
    return c;
  }
  function apply(dt, yawRate) {
    const p = route.at(s);
    yaw = p.yaw; R.set(p.x, 0, p.z);
    if (dt > 0) tyaw += ((v * Math.sin(yaw - tyaw) - DIM.h * yawRate * Math.cos(yaw - tyaw)) / DIM.L2) * dt;
    const k = R.clone().addScaledVector(dir(yaw), DIM.h), ta = k.addScaledVector(dir(tyaw), -DIM.L2);
    tractor.position.copy(R); tractor.rotation.set(0, yaw, 0);
    trailer.position.copy(ta); trailer.rotation.set(0, tyaw, 0);
    for (const w of wheels.steer) w.steer.rotation.y = steer;
    for (const sp of spins) sp.rotation.x = wheelRot;
    Object.assign(T.pose, { x: R.x, z: R.z, yaw, visible: T.phase !== 'hidden', phase: T.phase });
  }
  function start() {
    T.phase = 'in'; s = 0; v = 0; steer = 0; wheelRot = 0;
    const p = route.at(0); yaw = tyaw = p.yaw;
    root.visible = true; apply(0, 0);
  }

  T.update = dt => {
    if (!(dt > 0)) return;
    if (T.phase === 'hidden') { timer -= dt; if (timer <= 0) start(); return; }
    if (T.phase === 'wait') {
      wait += dt; cfg.onWait?.(Math.min(wait, total), total);
      if (wait >= total) { T.phase = 'out'; cfg.onWait?.(total, total); }
      apply(0, 0); return;
    }
    const yawBefore = yaw;
    let target = cfg.vmax;
    if (curvatureAhead() > 0.012) target = Math.min(target, cfg.vturn ?? 3);
    if (T.phase === 'in') target = Math.min(target, Math.sqrt(2 * cfg.accel * Math.max(0, sStop - s)) + 0.15);
    v += clamp(target - v, -cfg.accel * 1.6 * dt, cfg.accel * dt);
    s += v * dt; wheelRot += v * dt / DIM.wheelR;
    if (T.phase === 'in' && s >= sStop - 0.01 && v < 0.2) { s = sStop; v = 0; T.phase = 'wait'; wait = 0; total = pick(cfg.stop.wait); }
    const rate = wrap(route.at(s).yaw - yawBefore) / dt;
    steer += (clamp(Math.atan(DIM.L1 * rate / Math.max(v, 0.5)), -0.6, 0.6) - steer) * suave(4, dt);
    apply(dt, rate);
    if (T.phase === 'out' && s >= route.length - 0.05) { T.phase = 'hidden'; root.visible = false; T.cycles++; timer = pick(cfg.hidden); v = 0; apply(0, 0); }
  };
  T.state = () => [T.phase, +s.toFixed(3), +v.toFixed(3), +wait.toFixed(3)];
  return T;
}
