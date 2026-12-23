import * as THREE from 'three';
import { resolveCircle, segmentBlocked } from '../engine/collision.js';
import { RITMO_ESCADA, ladderSpeed, settleY, limbTargets, ladderLimbs, climbPhase, ladderStartY, ladderEndY } from '../actors/climbPose.js';
import { makeMove } from './ladderMoves.js';
import { stairStep, settleS } from '../actors/stairGait.js';
import { suave } from '../engine/tempo.js';

const DESCENT = { back: -0.35, front: 0.9, stepIn: 0.1, sideStair: 0.45, sideLadder: 0.4, facing: Math.cos(Math.PI * 41 / 180) };
export const SPEED = { walk: 2.2, run: 4.0, carry: 1.6 };
const RADIUS = 0.35;
const LADDER = { back: -0.2, front: 0.3, side: 0.35, facing: Math.cos(Math.PI / 6) };
const FREE_FACING = Math.cos(Math.PI / 4), FREE_BODY = Math.cos(Math.PI * 70 / 180);

export function createController(op, getColliders, input, rig, physics = null) {
  const c = {
    pos: new THREE.Vector3(), yaw: 0, mode: 'walk', carrying: null, ladders: [], ladder: null, platform: null,
    speed: 0, onLadder: () => {}, onLadderBlocked: () => {}, trans: null, groundY: () => 0, events: [],
  };
  const move = new THREE.Vector3(), frente = new THREE.Vector3(), lado = new THREE.Vector3(), nm = new THREE.Vector3(), face = new THREE.Vector3();
  let align = null;
  const body = physics ? physics.createPlayer({ radius: RADIUS }) : null;
  c.body = body;
  const pathBlocked = (a, b) => (body ? body.sweepBlocked(a, b, 0.2) : segmentBlocked(getColliders(), a.x, a.z, b.x, b.z, { r: 0.2, skipEnd: 0 }));

  c.place = (p, yaw = c.yaw) => { align?.res(); align = null; c.platform = null; c.stairS = 0; c.topLock = false; c.topLockAt = null; c.climbDir = 0; c.pos.copy(p); c.yaw = yaw; c.mode = 'walk'; c.prevMode = 'walk'; c.ladder = null; c.presa = null; c.trans = null; semQuadro(); sync(); };
  c.addLadder = l => { l.upper = l.upper || l.platform; c.ladders.push(l); return l; };
  c.removeLadder = id => {
    const l = c.ladders.find(x => x.id === id);
    c.ladders = c.ladders.filter(x => x.id !== id);
    if (!l) return;
    const travado = c.mode === 'locked', m = travado || c.mode === 'busy' ? c.prevMode : c.mode;
    if (!((m === 'ladder' && c.ladder === l) || (m === 'top' && l.upper && c.platform === l.upper))) return;
    const p = l.base.clone().addScaledVector(faceOf(l), -0.5); p.y = c.groundY(p.x, p.z);
    c.place(p, l.yaw); c.platform = null;
    if (travado) c.mode = 'locked';
  };
  c.lock = () => { if (c.mode === 'walk' || c.mode === 'top' || c.mode === 'ladder') { c.prevMode = c.mode; } c.mode = 'locked'; };
  c.unlock = () => { c.mode = c.prevMode || 'walk'; };
  c.busy = on => { if (on) { c.prevMode = c.mode === 'busy' ? c.prevMode : c.mode; c.mode = 'busy'; } else c.mode = c.prevMode || 'walk'; };

  function semQuadro() { c.climb = null; op.setClimb(null); }
  function quadro(l, limbs = ladderLimbs(l, c.pos.y), clip = 'Ladder', phase = climbPhase(l, c.pos.y)) {
    const antes = c.climb?.l === l ? c.climb.limbs : null;
    for (const m of limbs) { const p = antes?.find(q => q.name === m.name); m.land = !!p && m.planted && (!p.planted || p.sup !== m.sup); }
    c.climb = { l, kind: 'ladder', y: c.pos.y, limbs, lean: 0, clip, phase };
    op.setClimb(c.climb);
  }
  function quadroDegraus(l, limbs, clip = 'Walk') {
    const antes = c.climb?.l === l ? c.climb.limbs : null;
    for (const m of limbs) { const p = antes?.find(q => q.name === m.name); m.land = !!p && m.planted && !p.planted; }
    c.climb = { l, kind: 'stair', s: c.stairS, facing: c.stairDir, y: c.pos.y, limbs, lean: 0, clip, phase: null };
    op.setClimb(c.climb);
  }
  function degrau(l) {
    const r = stairStep(l.flight, c.stairS, c.stairDir);
    c.pos.set(r.root.x, r.root.y, r.root.z);
    c.yaw = l.yaw + (c.stairDir > 0 ? 0 : Math.PI);
    quadroDegraus(l, r.limbs);
  }
  function entraDegraus(l, s, dir) { c.stairS = s; c.stairDir = dir; degrau(l); }
  function andaDegraus(l, climb, dt) {
    const fim = l.flight.steps + 1, v = RITMO_ESCADA * dt;
    const volta = climb && climb !== c.stairDir;
    if (climb && !volta) c.stairS = THREE.MathUtils.clamp(c.stairS + climb * v, 0, fim);
    else c.stairS += THREE.MathUtils.clamp(settleS(c.stairS, c.stairDir) - c.stairS, -v * 1.4, v * 1.4);
    degrau(l);
    op.playBase(climb ? 'Walk' : 'Idle', climb ? 0.8 : 1);
    if (volta && Math.abs(c.stairS - Math.round(c.stairS)) < 1e-6) transicao('turn', l, { s: Math.round(c.stairS), facing: c.stairDir });
    else if (!volta && climb > 0 && c.stairS >= fim) transicao('topOut', l);
    else if (!volta && climb < 0 && c.stairS <= 0) transicao('stepOff', l);
    sync();
  }
  function transicao(kind, l, extra) {
    c.trans = { move: makeMove(kind, l, { pos: c.pos.clone(), yaw: c.yaw, ...extra }), t: 0 };
  }
  function andaTransicao(l, dt) {
    const { move: mv } = c.trans;
    c.trans.t = Math.min(mv.dur, c.trans.t + dt);
    const f = mv.at(c.trans.t);
    c.pos.copy(f.pos); c.yaw = f.yaw;
    if (l.kind === 'stair') quadroDegraus(l, f.limbs, f.clip); else quadro(l, f.limbs, f.clip, f.phase);
    op.playBase(f.clip, 1);
    sync();
    if (c.trans.t < mv.dur) return;
    c.trans = null;
    const fim = mv.end;
    if (fim.mode === 'ladder') { if (l.kind === 'stair') entraDegraus(l, fim.s, fim.facing); else ladderPos(l, fim.y); sync(); return; }
    semQuadro();
    if (fim.event === 'top') {
      c.mode = 'top'; c.platform = fim.platform; c.pos.copy(l.exit); c.pos.y = l.walkY ?? l.top.y; c.ladderAt = l;
      c.topLock = true; c.topLockAt = c.pos.clone();
    } else if (fim.mode === 'top') {
      c.mode = 'top'; c.platform = fim.platform; c.ladder = null; c.pos.copy(l.enter); c.pos.y = l.base.y; c.topLock = true; c.topLockAt = c.pos.clone();
    } else { c.mode = 'walk'; c.ladder = null; c.presa = l; }
    sync();
    c.onLadder(fim.event, l);
  }
  function sync() {
    op.root.position.copy(c.pos);
    op.root.rotation.y = c.yaw;
    body?.setPos(c.pos);
  }

  c.alignTo = (anchor, lookAt, dur = 0.35) => new Promise(res => {
    const from = c.pos.clone();
    const to = anchor ? anchor.clone() : c.pos.clone();
    to.y = c.pos.y;
    if (c.mode !== 'top' && c.prevMode !== 'top' && pathBlocked(from, to)) to.copy(from);
    const dx = lookAt.x - to.x, dz = lookAt.z - to.z;
    const yaw = Math.atan2(dx, dz);
    align = { from, to, yaw0: c.yaw, yaw, t: 0, dur, res };
  });

  function nearLadder(plat = null) {
    for (const l of c.ladders) {
      if ((l.lower || null) !== plat) continue;
      const z = l.zone || LADDER;
      const dx = c.pos.x - l.base.x, dz = c.pos.z - l.base.z;
      const ahead = dx * Math.sin(l.yaw) + dz * Math.cos(l.yaw);
      const side = dx * Math.cos(l.yaw) - dz * Math.sin(l.yaw);
      if (ahead > z.back && ahead < z.front && Math.abs(side) < (z.side ?? LADDER.side)) return l;
    }
    return null;
  }
  function ladderPos(l, y) {
    const t = THREE.MathUtils.clamp((y - l.base.y) / ((l.top.y - l.base.y) || 1), 0, 1);
    c.pos.set(l.base.x + (l.top.x - l.base.x) * t, y, l.base.z + (l.top.z - l.base.z) * t);
  }
  function fitPlatform(p, x, z, fx, fz) {
    if (!p.inside) return { x: THREE.MathUtils.clamp(x, p.minX, p.maxX), z: THREE.MathUtils.clamp(z, p.minZ, p.maxZ) };
    if (p.fit) { const f = p.fit(x, z); if (f && p.inside(f.x, f.z)) return f; }
    if (p.inside(x, z)) return { x, z };
    if (p.inside(x, fz)) return { x, z: fz };
    if (p.inside(fx, z)) return { x: fx, z };
    return { x: fx, z: fz };
  }
  const faceOf = l => face.set(Math.sin(l.yaw), 0, Math.cos(l.yaw));
  const startDown = (l, iz) => {
    if (l.kind === 'ladder' && c.carrying) { c.onLadderBlocked(l); return false; }
    c.mode = 'ladder'; c.ladder = l; c.flip = iz > 0;
    transicao('startDown', l);
    sync();
    return true;
  };
  const startUp = (l, iz) => {
    if (c.carrying && l.kind !== 'stair') { c.onLadderBlocked(l); return false; }
    c.mode = 'ladder'; c.ladder = l; c.flip = iz < 0;
    transicao('mount', l);
    return true;
  };

  c.update = dt => {
    if (align) {
      align.t += dt;
      const k = Math.min(1, align.t / align.dur), e = k * k * (3 - 2 * k);
      c.pos.lerpVectors(align.from, align.to, e);
      let dy = align.yaw - align.yaw0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      c.yaw = align.yaw0 + dy * e;
      sync();
      op.playBase(k < 1 && align.from.distanceTo(align.to) > 0.05 ? 'Walk' : 'Idle');
      if (k >= 1) { const r = align.res; align = null; r(); }
      return;
    }
    const f = rig.forward(frente), r = lado.set(-f.z, 0, f.x);
    const ix = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
    const iz = (input.down('KeyW') ? 1 : 0) - (input.down('KeyS') ? 1 : 0);

    if (c.mode === 'ladder') {
      const l = c.ladder;
      if (!iz) c.flip = false;
      if (c.trans) { andaTransicao(l, dt); return; }
      const climb = c.flip ? -iz : iz;
      if (l.kind === 'stair') { andaDegraus(l, climb, dt); return; }
      const passo = ladderSpeed(l) * dt;
      let y = c.pos.y + climb * passo;
      if (climb) c.climbDir = climb;
      else if (limbTargets(l, c.pos.y).some(t => t.lift > 0)) {
        const alvo = settleY(l, c.pos.y, c.climbDir || 1);
        y = Math.abs(alvo - c.pos.y) <= passo ? alvo : c.pos.y + Math.sign(alvo - c.pos.y) * passo;
      }
      const chaoY = ladderStartY(l);
      const teto = ladderEndY(l);
      ladderPos(l, THREE.MathUtils.clamp(y, chaoY, teto));
      c.yaw = l.yaw;
      quadro(l); op.playBase('Ladder', 1);
      if (climb > 0 && c.pos.y >= teto - 1e-3) transicao('topOut', l);
      else if (climb < 0 && c.pos.y <= chaoY + 1e-3) { ladderPos(l, chaoY); transicao('stepOff', l); }
      sync();
      return;
    }
    if (c.mode === 'locked' && c.prevMode === 'ladder') return;
    if (c.mode !== 'walk' && c.mode !== 'top') { op.playBase('Idle'); return; }
    if (c.mode === 'top' && c.platform?.y !== undefined && Math.abs(c.pos.y - c.platform.y) > 0.6) {
      const l = c.ladder;
      if (l && c.pos.y >= l.base.y - 0.05 && c.pos.y <= l.top.y + 0.05) {
        c.mode = 'ladder'; c.flip = false; c.trans = null;
        if (l.kind !== 'stair') { ladderPos(l, THREE.MathUtils.clamp(c.pos.y, ladderStartY(l), l.top.y)); quadro(l); }
        else entraDegraus(l, THREE.MathUtils.clamp(Math.round((c.pos.y - l.flight.y0) * l.flight.steps / l.flight.rise) + 1, 0, l.flight.steps + 1), 1);
        sync();
        return;
      }
      c.mode = 'walk'; c.platform = null; c.pos.y = c.groundY(c.pos.x, c.pos.z); sync();
    }
    if (!iz && !ix) c.topLock = false;
    if (c.presa && ((!iz && !ix) || Math.hypot(c.pos.x - c.presa.base.x, c.pos.z - c.presa.base.z) > 1.2)) c.presa = null;
    if (c.topLock && c.topLockAt && Math.hypot(c.pos.x - c.topLockAt.x, c.pos.z - c.topLockAt.z) > 0.45) c.topLock = false;
    if (body && c.mode === 'walk' && body.pushOut(c.pos)) c.pos.y = c.groundY(c.pos.x, c.pos.z);

    move.set(0, 0, 0).addScaledVector(f, iz).addScaledVector(r, ix);
    const moving = move.lengthSq() > 0;
    const running = input.down('ShiftLeft') || input.down('ShiftRight');
    const speed = c.carrying ? SPEED.carry : running ? SPEED.run : SPEED.walk;
    c.speed = moving ? speed : 0;
    if (moving) {
      move.normalize().multiplyScalar(speed * dt);
      const nx = c.pos.x + move.x, nz = c.pos.z + move.z;
      if (c.mode === 'top') {
        const p = c.platform;
        const fit = fitPlatform(p, nx, nz, c.pos.x, c.pos.z);
        c.pos.x = fit.x; c.pos.z = fit.z;
        if (!c.topLock) {
          nm.copy(move).normalize();
          let towardDown = false;
          for (const l of c.ladders) {
            if (l.upper !== p) continue;
            if (l.hatch) {
              const hx = l.hatch.x - c.pos.x, hz = l.hatch.z - c.pos.z, hd = Math.hypot(hx, hz);
              if (hd < l.hatch.r && hd > 0.01 && (nm.x * hx + nm.z * hz) / hd > 0.75 && startDown(l, iz)) return;
              continue;
            }
            if (l.downDir) {
              const dx = c.pos.x - l.exit.x, dz = c.pos.z - l.exit.z, dd = l.downDir;
              const along = dx * dd.x + dz * dd.z, across = Math.abs(dx * dd.z - dz * dd.x);
              const D = l.descent || DESCENT;
              const inZone = along > D.back && along < D.front && across < (D.side ?? (l.kind === 'stair' ? DESCENT.sideStair : DESCENT.sideLadder));
              const bodyToLadder = Math.sin(c.yaw) * dd.x + Math.cos(c.yaw) * dd.z;
              if (inZone && nm.dot(dd) > D.facing) towardDown = true;
              const stepped = along > D.stepIn;
              if (inZone && ((stepped && (nm.dot(dd) > D.facing || (iz > 0 && bodyToLadder > 0.85))) || (iz < 0 && bodyToLadder < -0.7)) && startDown(l, iz)) return;
            } else if (Math.hypot(c.pos.x - l.exit.x, c.pos.z - l.exit.z) < 0.35 && move.dot(faceOf(l)) < 0 && startDown(l, iz)) return;
          }
          const u = (iz > 0 || ix || iz < 0) && !towardDown ? nearLadder(p) : null;
          if (u && (iz > 0 || u.free) && nm.dot(faceOf(u)) > (u.free ? FREE_FACING : LADDER.facing) && Math.cos(c.yaw - u.yaw) > (u.free ? FREE_BODY : LADDER.facing)) if (startUp(u, iz)) { sync(); return; }
        }
      } else {
        if (body) { const d = body.move(c.pos, move.x, move.z); c.pos.x += d.x; c.pos.z += d.z; }
        else { c.pos.x = nx; c.pos.z = nz; resolveCircle(getColliders(), c.pos, RADIUS); }
        c.pos.y = c.groundY(c.pos.x, c.pos.z);
        const l = nearLadder();
        if (l && (iz > 0 || l.free) && l !== c.presa) {
          const body = Math.cos(c.yaw - l.yaw);
          if (nm.copy(move).normalize().dot(faceOf(l)) > (l.free ? FREE_FACING : LADDER.facing) && body > (l.free ? FREE_BODY : LADDER.facing)) startUp(l, iz);
        }
      }
      const want = Math.atan2(move.x, move.z);
      let d = want - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      c.yaw += d * suave(12, dt);
    }
    op.playBase(!moving ? 'Idle' : speed >= SPEED.run ? 'Run' : 'Walk', moving ? speed / (speed >= SPEED.run ? 4 : 2.2) : 1);
    sync();
  };

  c.carry = (obj, offset = new THREE.Vector3(0, 1.05, 0.38), inHand = false, twoHands = 0) => {
    c.drop();
    if (!obj) return;
    c.carrying = obj;
    c.inHand = inHand ? offset.clone() : null; c.inHandFrame = inHand === 'hand';
    obj.userData.carryParent = obj.parent;
    op.root.add(obj);
    obj.position.copy(offset);
    obj.rotation.set(0, 0, 0);
    if (inHand) c.followHand();
    op.setHold(twoHands ? { c: offset.clone(), hw: twoHands } : null);
  };
  const hA = new THREE.Vector3(), hB = new THREE.Vector3(), hC = new THREE.Vector3(), hQ = new THREE.Quaternion();
  c.handPos = (out = new THREE.Vector3()) => {
    const suit = op.hazmat?.group.visible ? op.hazmat.bones : null;
    const fore = suit ? suit.mixamorigLeftForeArm : op.bones.LowerArmL, hand = suit ? suit.mixamorigLeftHand : op.bones.WristL;
    if (!fore || !hand) return out.copy(c.pos).add(hA.set(0, 1.0, 0));
    hand.getWorldPosition(out); fore.getWorldPosition(hA); hand.getWorldQuaternion(hQ);
    return out.addScaledVector(hB.copy(out).sub(hA).normalize(), 0.07);
  };
  const hQ2 = new THREE.Quaternion();
  c.followHand = () => {
    const o = c.carrying;
    if (!o || !c.inHand) return;
    op.root.updateMatrixWorld(true);
    c.handPos(hC);
    if (c.inHandFrame) hC.add(hB.copy(c.inHand).applyQuaternion(hQ)); else hC.add(hB.copy(c.inHand).applyQuaternion(op.root.getWorldQuaternion(hQ2)));
    o.position.copy(op.root.worldToLocal(hC));
  };
  c.drop = () => {
    const o = c.carrying;
    c.carrying = null; c.inHand = null; op.setHold(null);
    if (o) op.root.remove(o);
    return o;
  };
  sync();
  return c;
}
