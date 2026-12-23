import { anguloVolante, girarVolante } from './volante.js';
import * as THREE from 'three';
import { DIM } from './trucks.js';

const dirOf = yaw => new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const SPEED = { road: 7, maneuver: 2.5, reverse: 1.6 };
const MAX_STEER = THREE.MathUtils.degToRad(35);
const RAZAO_VOLANTE = 3.4, EIXO_VOLANTE = new THREE.Vector3(0, 0, -1);
const STEER_RATE = THREE.MathUtils.degToRad(18) * 2.2;

function makePath(points) {
  const pts = points.map(p => p.clone());
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const len = s[s.length - 1];
  const at = d => {
    d = THREE.MathUtils.clamp(d, 0, len);
    let i = 1; while (i < s.length - 1 && s[i] < d) i++;
    const t = (d - s[i - 1]) / (s[i] - s[i - 1] || 1);
    return pts[i - 1].clone().lerp(pts[i], t);
  };
  const tangent = d => at(Math.min(len, d + 0.25)).sub(at(Math.max(0, d - 0.25))).normalize();
  return { pts, len, at, tangent };
}
function arc(center, r, a0, a1, n = 40) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); out.push(new THREE.Vector3(center.x + Math.cos(a) * r, 0, center.z + Math.sin(a) * r)); }
  return out;
}

export function createTruckDriver(truck, { getPlayer, onHonk = () => {}, onBlocked = () => {}, getYield = () => [] } = {}) {
  const d = {
    R: new THREE.Vector3(), yaw: 0, tyaw: 0, v: 0, steer: 0, wheelRot: 0, dist: 0, route: null, blocked: false,
    gamma: 0, colliders: [], honks: 0,
  };
  const tmp = new THREE.Vector3();

  d.kingpin = () => d.R.clone().addScaledVector(dirOf(d.yaw), DIM.h);
  d.trailerAxle = () => d.kingpin().addScaledVector(dirOf(d.tyaw), -DIM.L2);
  d.setTrailerPose = (axle, yaw) => {
    d.tyaw = d.yaw = yaw;
    const k = axle.clone().addScaledVector(dirOf(yaw), DIM.L2);
    d.R.copy(k).addScaledVector(dirOf(yaw), -DIM.h);
    apply(0);
  };

  const tractorBox = { type: 'box', cx: 0, cz: 0, hx: 1.32, hz: 2.95, rot: 0, truck: true, h: 2.7, kind: 'caminhao' };
  const trailerBox = { type: 'box', cx: 0, cz: 0, hx: 1.45, hz: 6.35, rot: 0, truck: true, h: (truck.top || 3.1) + 0.15, kind: 'caminhao' };
  const rearBox = b => b && { box: { type: 'box', cx: 0, cz: 0, hx: (b.max.x - b.min.x) / 2 + 0.02, hz: (b.max.z - b.min.z) / 2 + 0.02, rot: 0, truck: true, y0: 0, h: b.max.y + 0.02, kind: 'caminhao' },
    lx: (b.min.x + b.max.x) / 2, lz: (b.min.z + b.max.z) / 2 };
  const rear = [rearBox(truck.outletLocal), rearBox(truck.sampleLocal), rearBox(truck.ladderBoxLocal)].filter(Boolean);
  d.colliders = [tractorBox, trailerBox, ...rear.map(r => r.box)];

  function apply(dt) {
    truck.tractor.position.copy(d.R);
    truck.tractor.rotation.set(0, d.yaw, 0);
    const roll = THREE.MathUtils.clamp(-d.steer * d.v * 0.02, -0.026, 0.026);
    truck.tractor.rotation.z = roll;
    const ta = d.trailerAxle();
    truck.trailer.position.copy(ta);
    truck.trailer.rotation.set(0, d.tyaw, 0);
    for (const w of truck.wheels.steer) w.steer.rotation.y = d.steer;
    if (truck.volante) girarVolante(truck.volante.volante, EIXO_VOLANTE, anguloVolante(d.steer, RAZAO_VOLANTE));
    for (const w of [...truck.wheels.steer, ...truck.wheels.drive, ...truck.wheels.trailer]) w.spin.rotation.x = d.wheelRot;
    const fc = d.R.clone().addScaledVector(dirOf(d.yaw), 2.0);
    Object.assign(tractorBox, { cx: fc.x, cz: fc.z, rot: d.yaw });
    const tc = ta.clone().addScaledVector(dirOf(d.tyaw), 2.6);
    Object.assign(trailerBox, { cx: tc.x, cz: tc.z, rot: d.tyaw });
    const cs = Math.cos(d.tyaw), sn = Math.sin(d.tyaw);
    for (const r of rear) Object.assign(r.box, { cx: ta.x + r.lx * cs + r.lz * sn, cz: ta.z - r.lx * sn + r.lz * cs, rot: d.tyaw });
  }

  function playerAhead(reverse) {
    const p = getPlayer?.();
    if (!p || p.y > 2) return false;
    const check = (box, yaw) => {
      const f = dirOf(yaw), r = new THREE.Vector3(f.z, 0, -f.x);
      const dx = p.x - box.cx, dz = p.z - box.cz;
      const lz = dx * f.x + dz * f.z, lx = dx * r.x + dz * r.z;
      const ahead = reverse ? -lz - box.hz : lz - box.hz;
      return Math.abs(lx) < box.hx + 0.6 && ahead > -0.3 && ahead < 1.8;
    };
    return reverse ? check(trailerBox, d.tyaw) : check(tractorBox, d.yaw);
  }

  function yieldAhead() {
    const f = dirOf(d.yaw);
    return getYield().some(b => {
      const bf = dirOf(b.rot), br = new THREE.Vector3(bf.z, 0, -bf.x);
      for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) {
        const dx = b.cx + br.x * b.hx * i + bf.x * b.hz * k - tractorBox.cx, dz = b.cz + br.z * b.hx * i + bf.z * b.hz * k - tractorBox.cz;
        const ahead = dx * f.x + dz * f.z - tractorBox.hz, side = dx * f.z - dz * f.x;
        if (ahead > 0 && ahead < 8 && Math.abs(side) < tractorBox.hx + 0.5) return true;
      }
      return false;
    });
  }

  function integrateForward(dt, steerTarget, speed) {
    const ds = THREE.MathUtils.clamp(steerTarget, -MAX_STEER, MAX_STEER) - d.steer;
    d.steer += THREE.MathUtils.clamp(ds, -STEER_RATE * dt, STEER_RATE * dt);
    d.v = THREE.MathUtils.damp(d.v, speed, 2.2, dt);
    const yawRate = (d.v / DIM.L1) * Math.tan(d.steer);
    const gam = d.yaw - d.tyaw;
    d.tyaw += ((d.v * Math.sin(gam) - DIM.h * yawRate * Math.cos(gam)) / DIM.L2) * dt;
    d.yaw += yawRate * dt;
    d.R.addScaledVector(dirOf(d.yaw), d.v * dt);
    d.dist += Math.abs(d.v * dt);
    d.wheelRot += (d.v * dt) / DIM.wheelR;
  }

  function followForward(path, { speed = SPEED.maneuver, stopAtEnd = true } = {}) {
    let s = 0;
    return dt => {
      for (let k = 0; k < 40; k++) { if (s + 0.25 > path.len) break; if (path.at(s + 0.25).distanceTo(d.R) < path.at(s).distanceTo(d.R)) s += 0.25; else break; }
      const left = path.len - s;
      if (left < 0.3) { d.v = 0; return true; }
      const look = Math.min(path.len, s + Math.max(3, Math.abs(d.v) * 1.2));
      const tgt = path.at(look);
      const toT = tgt.clone().sub(d.R);
      const alpha = wrap(Math.atan2(toT.x, toT.z) - d.yaw);
      const Ld = Math.max(0.5, toT.length());
      const steer = Math.atan2(2 * DIM.L1 * Math.sin(alpha), Ld);
      const v = stopAtEnd ? Math.min(speed, Math.max(0.6, left * 0.8)) : speed;
      if (yieldAhead()) { d.v = THREE.MathUtils.damp(d.v, 0, 6, dt); return false; }
      if (playerAhead(false)) { stop(dt); return false; }
      unblock();
      integrateForward(dt, steer, v);
      return false;
    };
  }

  function followReverse(path) {
    let s = 0;
    const STEP = 0.2, N = Math.max(2, Math.ceil(path.len / STEP)), raw = [];
    let prev = null;
    for (let i = 0; i <= N; i++) { const t = path.tangent(Math.min(path.len, i * STEP)); let h = Math.atan2(t.x, t.z); if (prev !== null) h = prev + wrap(h - prev); raw.push(h); prev = h; }
    const W = 7, head = raw.map((_, i) => { let sum = 0, n = 0; for (let k = -W; k <= W; k++) { const j = Math.min(N, Math.max(0, i + k)); sum += raw[j]; n++; } return sum / n; });
    const headAt = x => { const u = Math.min(N, Math.max(0, x / STEP)), i = Math.min(N - 1, Math.floor(u)); return head[i] + (head[i + 1] - head[i]) * (u - i); };
    return dt => {
      if (s >= path.len - 0.01) { d.v = 0; d.steer = THREE.MathUtils.damp(d.steer, 0, 3, dt); return Math.abs(d.gamma) < 0.01; }
      if (playerAhead(true)) { stop(dt); return false; }
      unblock();
      const left = path.len - s;
      const v = Math.min(SPEED.reverse, Math.max(0.35, left * 0.5));
      d.v = THREE.MathUtils.damp(d.v, -v, 2.5, dt);
      const ds = Math.min(left, -d.v * dt);
      s += ds;
      const p = path.at(s);
      const curv = (headAt(Math.min(path.len, s + 0.8)) - headAt(Math.max(0, s - 0.8))) / (Math.min(path.len, s + 0.8) - Math.max(0, s - 0.8) || 1);
      const tyaw = headAt(s) + Math.PI;
      const gTarget = Math.asin(THREE.MathUtils.clamp(-DIM.L2 * curv, -0.75, 0.75));
      d.gamma = THREE.MathUtils.damp(d.gamma, gTarget, 1.6, dt);
      const prevYaw = d.yaw;
      d.tyaw = tyaw;
      d.yaw = tyaw + d.gamma;
      const k = p.clone().addScaledVector(dirOf(d.tyaw), DIM.L2);
      d.R.copy(k).addScaledVector(dirOf(d.yaw), -DIM.h);
      const yawRate = wrap(d.yaw - prevYaw) / Math.max(dt, 1e-4);
      d.steer = THREE.MathUtils.damp(d.steer, THREE.MathUtils.clamp(Math.atan((DIM.L1 * yawRate) / Math.min(-0.2, d.v)), -MAX_STEER, MAX_STEER), 4, dt);
      d.dist += ds;
      d.wheelRot -= ds / DIM.wheelR;
      return false;
    };
  }

  function stop(dt) {
    d.v = THREE.MathUtils.damp(d.v, 0, 8, dt);
    if (!d.blocked) { d.blocked = true; d.honks++; onHonk(); onBlocked(true); }
  }
  function unblock() { if (d.blocked) { d.blocked = false; onBlocked(false); } }

  const WAIT_AXLE_X = 12, ROAD_Z = 22;
  d.routes = {
    arrive: () => {
      d.setTrailerPose(new THREE.Vector3(-75, 0, ROAD_Z), Math.PI / 2);
      const endR = new THREE.Vector3(WAIT_AXLE_X + DIM.L2 - DIM.h, 0, ROAD_Z);
      return followForward(makePath([d.R.clone(), endR]), { speed: SPEED.road });
    },
    reverseIn: slot => {
      const r = 12;
      const end = slot.pos.clone();
      const pts = [new THREE.Vector3(WAIT_AXLE_X, 0, ROAD_Z), ...arc(new THREE.Vector3(WAIT_AXLE_X, 0, ROAD_Z - r), r, Math.PI / 2, Math.PI, 30).slice(1),
        new THREE.Vector3(end.x, 0, ROAD_Z - r - 2), end];
      return followReverse(makePath(pts));
    },
    leave: () => {
      const start = d.R.clone();
      const pts = [start, new THREE.Vector3(start.x, 0, 12), ...arc(new THREE.Vector3(10, 0, 12), 10, Math.PI, Math.PI / 2, 20), new THREE.Vector3(90, 0, ROAD_Z)];
      return followForward(makePath(pts), { speed: SPEED.maneuver * 1.6 });
    },
    goAway: () => followForward(makePath([d.R.clone(), new THREE.Vector3(145, 0, ROAD_Z)]), { speed: SPEED.road }),
  };

  d.drive = (name, arg) => new Promise(res => { d.route?.res(false); d.route = { step: d.routes[name](arg), res, name }; });
  d.update = dt => {
    if (!d.route) { apply(dt); return; }
    const done = d.route.step(dt);
    apply(dt);
    if (done) { const r = d.route.res; d.route = null; d.v = 0; r(true); }
  };
  d.park = slot => { d.setTrailerPose(slot.pos, slot.yaw); d.gamma = 0; d.steer = 0; };
  d.articulation = () => wrap(d.yaw - d.tyaw);
  return d;
}
