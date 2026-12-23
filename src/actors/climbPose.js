import * as THREE from 'three';

const SWING = 0.35;
export const RITMO_ESCADA = 2.5;
export const ladderSpeed = l => (l.kind === 'stair' ? RITMO_ESCADA * l.flight.rise / l.flight.steps : RITMO_ESCADA * l.step);
const LIMBS = [
  { name: 'handL', side: 1, off: 0, rel: 1.33 },
  { name: 'footR', side: -1, off: 0, rel: 0.2, foot: true },
  { name: 'handR', side: -1, off: 0.5, rel: 1.33 },
  { name: 'footL', side: 1, off: 0.5, rel: 0.2, foot: true },
];
const smooth = t => t * t * (3 - 2 * t);
const MAO_PERTO = 1.28;
const COTOVELO_BAIXO = 0.15, JOELHO_ABERTO = 1;

export const ladderStartY = l => l.rung0;

export function ladderEndY(l) {
  const chave = `${l.rung0}|${l.step}|${l.top.y}`;
  if (l._endY?.chave !== chave) l._endY = { chave, y: acharFim(l) };
  return l._endY.y;
}
function acharFim(l) {
  const ok = y => limbTargets(l, y).every(t => t.lift === 0 && !(t.foot && t.h > l.top.y));
  let y = l.top.y;
  if (ok(y)) return y;
  while (y > l.rung0 && !ok(y)) y -= 0.005;
  let a = y, b = y + 0.005;
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; }
  return a;
}

export const climbPhase = (l, y) => { const u = (y - l.rung0) / (2 * l.step); return u - Math.floor(u); };

export function limbTargets(l, y) {
  const u = (y - l.rung0) / (2 * l.step);
  const kTop = top => Math.floor((top - l.rung0) / l.step + 1e-6);
  const kFoot = kTop(l.rungTop), kHand = kTop(l.handTop ?? l.rungTop);
  return LIMBS.map(m => {
    const v = u - m.off, n = Math.floor(v), f = v - n;
    const kOf = i => {
      const mid = l.rung0 + (i + m.off + (1 - SWING) / 2) * 2 * l.step;
      return THREE.MathUtils.clamp(Math.round((mid + m.rel - l.rung0) / l.step), m.foot ? -1 : 0, m.foot ? kFoot : kHand);
    };
    const hOf = k => (k < 0 ? l.base.y : l.rung0 + k * l.step);
    const noVarao = !m.foot;
    const altura = i => (noVarao ? THREE.MathUtils.clamp(l.rung0 + (i + m.off + (1 - SWING) / 2) * 2 * l.step + MAO_PERTO, l.rung0, l.handTop ?? l.rungTop) : hOf(kOf(i)));
    const a = kOf(n), ha = altura(n);
    if (f <= 1 - SWING) return { ...m, k: a, h: ha, hFrom: ha, hTo: ha, from: a, s: 0, fase: 0, lift: 0 };
    const b = kOf(n + 1), hb = altura(n + 1), t = (f - (1 - SWING)) / SWING, s = (t + smooth(t)) / 2;
    return { ...m, k: b, h: THREE.MathUtils.lerp(ha, hb, s), hFrom: ha, hTo: hb, from: a, s, fase: t, lift: Math.abs(hb - ha) < 1e-9 ? 0 : Math.sin(Math.PI * t) };
  });
}

const noAr = (l, y) => limbTargets(l, y).filter(t => t.lift > 0);
export function settleY(l, y, dir) {
  const soltos = noAr(l, y);
  if (!soltos.length) return y;
  let du = 0;
  for (const m of soltos) {
    const v = (y - l.rung0) / (2 * l.step) - m.off, f = v - Math.floor(v);
    du = Math.max(du, dir > 0 ? 1 - f : f - (1 - SWING));
  }
  let y2 = y + dir * du * 2 * l.step;
  while (noAr(l, y2).length) y2 += dir * 1e-12;
  return y2;
}

export function ladderLimbs(l, y) {
  const sn = Math.sin(l.yaw), cs = Math.cos(l.yaw);
  const ponto = (u, h, w) => new THREE.Vector3(l.base.x + cs * u + sn * w, h, l.base.z - sn * u + cs * w);
  const barra = l.rail + l.secao / 2 + 0.01;
  return limbTargets(l, y).map(t => {
    const hOf = k => (k < 0 ? l.base.y : l.rung0 + k * l.step);
    const chao = k => t.foot && k < 0;
    const altura = k => (t.foot && !chao(k) ? hOf(k) + l.raioDegrau : hOf(k));
    const fundo = k => (chao(k) ? l.rungDist - 0.1 : l.rungDist);
    const u = t.side * (t.foot ? 0.13 : barra);
    const mexe = t.lift > 0 && (t.foot || Math.abs(t.hTo - t.hFrom) >= 0.1);
    const solta = mexe ? 1 : 0;
    const rampa = e => (mexe ? Math.min(1, t.fase / e, (1 - t.fase) / e) : 0);
    const arco = rampa(0.2);
    let h, w;
    if (!mexe) { h = t.foot ? altura(t.k) : t.h; w = fundo(t.k); }
    else if (t.foot) {
      const q01 = THREE.MathUtils.clamp((t.fase - 0.05) / 0.9, 0, 1), sv = (q01 + q01 * q01 * (3 - 2 * q01)) / 2;
      h = THREE.MathUtils.lerp(altura(t.from), altura(t.k), sv) + 0.045 * rampa(0.12);
      w = THREE.MathUtils.lerp(fundo(t.from), fundo(t.k), sv) - 0.128 * arco;
    } else {
      h = THREE.MathUtils.lerp(t.hFrom, t.hTo, t.s) + 0.02 * arco;
      w = THREE.MathUtils.lerp(fundo(t.from), fundo(t.k), t.s) - 0.04 * arco;
    }
    const fora = t.foot ? 0 : t.side * solta * (0.025 + 0.015 * arco);
    const limb = { name: t.name, at: ponto(u + fora, h, w), planted: !mexe, slide: false, hold: 1, sup: chao(t.k) ? 'ground' : `rung:${t.k}`, land: false };
    Object.assign(limb, t.foot ? { joelho: JOELHO_ABERTO, lift: t.lift } : { abre: COTOVELO_BAIXO, perto: 1 });
    return t.foot ? { ...limb, ref: 'ball', yaw: l.yaw } : { ...limb, bar: 'v', grip: mexe ? 1 - 0.6 * t.lift : 1 };
  });
}

const q = new THREE.Quaternion(), pq = new THREE.Quaternion(), aq = new THREE.Quaternion();
function aim(bone, from, to) {
  aq.setFromUnitVectors(from.normalize(), to.normalize());
  bone.getWorldQuaternion(q).premultiply(aq);
  bone.parent.getWorldQuaternion(pq);
  bone.quaternion.copy(pq.invert().multiply(q));
  bone.updateWorldMatrix(false, true);
}

function reach(up, lo, end, target, pole) {
  up.updateWorldMatrix(true, true);
  const S = up.getWorldPosition(new THREE.Vector3()), E = lo.getWorldPosition(new THREE.Vector3()), H = end();
  const L1 = E.distanceTo(S), L2 = H.distanceTo(E);
  const dir = target.clone().sub(S);
  const d = THREE.MathUtils.clamp(dir.length(), Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.004);
  dir.normalize();
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const E2 = S.clone().addScaledVector(dir, x).addScaledVector(side, h);
  aim(up, E.clone().sub(S), E2.clone().sub(S));
  const E1 = lo.getWorldPosition(new THREE.Vector3()), H1 = end();
  aim(lo, H1.sub(E1), S.addScaledVector(dir, d).sub(E1));
}

const flat = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export function limbIK(root, rigs, limbs, ends, peso = 1) {
  root.updateMatrixWorld(true);
  const rq = root.getWorldQuaternion(new THREE.Quaternion());
  for (const m of limbs) {
    const rig = rigs[m.name], end = ends[m.name], w = m.hold * peso;
    if (!rig || !end || w <= 0) continue;
    const foot = m.name.startsWith('foot'), side = m.name.endsWith('L') ? 1 : -1;
    const abre = m.abre ?? 1;
    const pole = (foot ? new THREE.Vector3(side * (0.15 + 0.45 * (m.joelho ?? 0)), 0, 1) : new THREE.Vector3(side * (0.25 + 0.55 * abre), -1 + 0.3 * abre, -0.3)).applyQuaternion(rq);
    const de = rig.end();
    const leva = alvo => reach(rig.up, rig.lo, rig.end, w < 1 ? de.clone().lerp(alvo, w) : alvo, pole);
    const off = () => end.bone.localToWorld((foot ? end[m.ref] : end.palm).clone()).sub(end.bone.getWorldPosition(new THREE.Vector3()));
    if (foot) {
      const want = flat.setFromAxisAngle(UP, m.yaw).multiply(rig.rest).clone();
      const vira = () => {
        const now = rig.bone.getWorldQuaternion(new THREE.Quaternion()).slerp(want, w);
        rig.bone.quaternion.copy(rig.bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(now));
        rig.bone.updateWorldMatrix(false, true);
      };
      vira();
      leva(m.at.clone().sub(off()));
      rig.after?.(root, w);
      vira();
      leva(m.at.clone().sub(off()));
      rig.after?.(root, w);
      vira();
    } else {
      rig.turn?.(root, w, m.bar);
      leva(m.at.clone().sub(off()));
      rig.turn?.(root, w, m.bar);
      leva(m.at.clone().sub(off()));
      rig.after?.(root, w, m.bar);
    }
  }
}
