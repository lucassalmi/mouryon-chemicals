import * as THREE from 'three';
import { ladderLimbs, ladderStartY, ladderEndY } from '../actors/climbPose.js';
import { TOWER, hatchEdge } from '../world/towerLayout.js';
import { stairStep } from '../actors/stairGait.js';

const clamp01 = v => Math.min(1, Math.max(0, v));
const trecho = (t, ini, dur) => clamp01((t - ini) / dur);
const smooth = p => p * p * (3 - 2 * p);
const PE = 0.13;

function saida(l, lado = -1) {
  const frente = new THREE.Vector3(Math.sin(l.yaw), 0, Math.cos(l.yaw)), esq = new THREE.Vector3(frente.z, 0, -frente.x);
  const ponto = (u, y, w) => l.base.clone().addScaledVector(esq, u).addScaledVector(frente, w).setY(y);
  const uw = p => { const d = p.clone().sub(l.base); return { u: d.dot(esq), w: d.dot(frente) }; };
  const C = l.corredor, piso = l.walkY ?? l.top.y, sup = C ? 'walkway' : 'ring';
  const yE = ladderEndY(l), alvo = Object.fromEntries(ladderLimbs(l, yE).map(m => [m.name, m]));
  const R0 = TOWER.RB + l.rungDist, ang = hatchEdge(TOWER.saida.r) + Math.asin(TOWER.saida.folga / TOWER.saida.r);
  const fim = C ? { u: 0, w: C.saida } : { u: lado * TOWER.saida.r * Math.sin(ang), w: R0 - TOWER.saida.r * Math.cos(ang) };
  const dur = 1.45, maiorPe = alvo.footL.at.y >= alvo.footR.at.y ? 'footL' : 'footR', outroPe = maiorPe === 'footL' ? 'footR' : 'footL';
  const ladoDe = n => (n.endsWith('L') ? 1 : -1);
  const primeiro = C ? maiorPe : lado < 0 ? 'footR' : 'footL', segundo = C ? outroPe : lado < 0 ? 'footL' : 'footR';
  const passos = C
    ? [[primeiro, 0.15, 0.3, 0.12 * ladoDe(primeiro), 0.75], [segundo, 0.4, 0.4, 0.12 * ladoDe(segundo), 1.1],
      [primeiro, 0.75, 0.4, 0.12 * ladoDe(primeiro), 1.55], [segundo, 1.1, 0.35, 0.12 * ladoDe(segundo), C.saida]]
    : [[primeiro, 0.1, 0.45, lado * 0.9, 0.2], [segundo, 0.4, 0.45, lado * 0.85, 0.45],
      [primeiro, 0.9, 0.35, fim.u + lado * 0.13, fim.w], [segundo, 1.15, 0.3, fim.u - lado * 0.13, fim.w]];
  function pe(n, t) {
    let de = alvo[n], solto = null;
    for (const [nome, t0, d, u, w] of passos) {
      if (nome !== n || t <= t0) continue;
      const ate = { ...alvo[n], at: ponto(u, piso, w), sup, planted: true, joelho: 0, lift: 0 };
      if (t >= t0 + d - 1e-9) { de = ate; continue; }
      const p = (t - t0) / d, at = de.at.clone().lerp(ate.at, smooth(p));
      at.y = THREE.MathUtils.lerp(de.at.y, piso, smooth(p)) + 0.09 * Math.sin(Math.PI * p);
      solto = { ...ate, at, planted: false };
      break;
    }
    const m = solto ?? { ...de, at: de.at.clone(), land: false };
    return m.sup === sup ? { ...m, hold: 1 - smooth(trecho(t, dur - 0.22, 0.22)) } : m;
  }
  const corpoW = t => fim.w * smooth(clamp01(t / dur));
  function mao(n, t) {
    const m = alvo[n], s = ladoDe(n);
    if (C) {
      const p = smooth(clamp01(t / 0.35)), solta = 1 - trecho(t, 1.0, 0.4), a = uw(m.at);
      const alto = ponto(s * l.rail, C.maoY + 0.008, THREE.MathUtils.clamp(corpoW(t) + 0.18, 0.62, C.w1 - 0.1));
      const at = m.at.clone().lerp(alto, p).addScaledVector(esq, s * 0.03 * Math.sin(Math.PI * p));
      at.y += 0.05 * Math.sin(Math.PI * p);
      return { ...m, at, bar: p >= 1 ? 'h' : p, slide: p >= 1 && solta >= 1, planted: t <= 0, hold: solta, grip: solta, sup: p > 0 ? `handrail:${n.at(-1)}` : m.sup, abre: m.abre, perto: 1 - p };
    }
    const solta = 1 - trecho(t, s === lado ? 0.45 : 0.15, 0.4);
    return { ...m, at: m.at.clone(), planted: solta >= 1, hold: solta, grip: solta, perto: 1 - trecho(t, 0, 0.3) };
  }
  const at = t => {
    const k = clamp01(t / dur);
    const y = THREE.MathUtils.lerp(yE, piso, smooth(clamp01(t / 0.5)));
    const pos = ponto(fim.u * smooth(k), y, corpoW(t));
    return { pos, yaw: l.yaw, limbs: [mao('handL', t), pe('footL', t), mao('handR', t), pe('footR', t)], lean: 0, clip: 'Idle', phase: null };
  };
  return { dur, at, yE, fim: ponto(fim.u, piso, fim.w), ponto, uw, R0 };
}

const TROCA = 0.22, VIRA = 0.5;
function degraus(kind, l, from) {
  const f = l.flight, fim = f.steps + 1, v = r => new THREE.Vector3(r.x, r.y, r.z);
  const quadro = (pos, yaw, limbs = [], clip = 'Idle') => ({ pos, yaw, limbs, lean: 0, clip, phase: null });
  if (kind === 'turn') {
    const a = stairStep(f, from.s, from.facing), b = stairStep(f, from.s, -from.facing);
    const y0 = l.yaw + (from.facing > 0 ? 0 : Math.PI), giro = from.facing > 0 ? Math.PI : -Math.PI;
    const at = t => {
      const k = clamp01(t / VIRA);
      const limbs = a.limbs.map((m, i) => {
        const p = clamp01(k * 2 - i), ate = b.limbs[i], at = m.at.clone().lerp(ate.at, smooth(p)), noAr = p > 0 && p < 1;
        if (noAr) at.y += 0.14 * Math.sin(Math.PI * p);
        return { ...m, at, yaw: m.yaw + (ate.yaw - m.yaw) * smooth(p), planted: !noAr };
      });
      return quadro(v(a.root), y0 + giro * smooth(k), limbs);
    };
    return { kind, dur: VIRA, at, end: { mode: 'ladder', s: from.s, facing: -from.facing } };
  }
  const entra = kind === 'mount' || kind === 'startDown';
  const s = kind === 'mount' || kind === 'stepOff' ? 0 : fim, facing = kind === 'mount' || kind === 'topOut' ? 1 : -1;
  const pose = stairStep(f, s, facing), raiz = v(pose.root), yawDegrau = l.yaw + (facing > 0 ? 0 : Math.PI);
  const frente = new THREE.Vector3(Math.sin(l.yaw), 0, Math.cos(l.yaw));
  const fora = kind === 'topOut' ? l.exit.clone() : l.lower ? l.enter.clone().setY(l.base.y) : l.base.clone().addScaledVector(frente, -0.5);
  const de = entra ? from.pos.clone() : raiz, ate = entra ? raiz : fora;
  const giro = entra ? Math.atan2(Math.sin(yawDegrau - from.yaw), Math.cos(yawDegrau - from.yaw)) : 0;
  const anda = Math.max(0.05, 1.5 * de.distanceTo(ate) / 2, 1.5 * Math.abs(giro) / 8), dur = anda + TROCA;
  const caminha = (u, yaw) => quadro(de.clone().lerp(ate, smooth(u)), yaw, [], anda < 0.25 ? 'Idle' : 'Walk');
  const pes = hold => pose.limbs.map(m => ({ ...m, at: m.at.clone(), hold }));
  const at = t => {
    if (entra) return t < anda ? caminha(t / anda, from.yaw + giro * smooth(t / anda)) : quadro(raiz.clone(), yawDegrau, pes(smooth(trecho(t, anda, TROCA))));
    return t < TROCA ? quadro(raiz.clone(), yawDegrau, pes(1 - smooth(t / TROCA))) : caminha(trecho(t, TROCA, anda), yawDegrau);
  };
  const end = entra ? { mode: 'ladder', s, facing } : kind === 'topOut' ? { mode: 'top', platform: l.upper, event: 'top' }
    : l.lower ? { mode: 'top', platform: l.lower, event: 'bottom' } : { mode: 'walk', event: 'bottom' };
  return { kind, dur, at, end };
}

export function makeMove(kind, l, from) {
  if (l.kind === 'stair') return degraus(kind, l, from);
  if (kind === 'topOut') {
    const s = saida(l);
    return { kind, dur: s.dur, at: s.at, end: { mode: 'top', platform: l.upper, event: 'top' } };
  }
  if (kind === 'startDown') {
    const C = l.corredor, lado = C ? -1 : saida(l).uw(from.pos).u > 0 ? 1 : -1, s = saida(l, lado);
    const piso = l.walkY ?? l.top.y, de = from.pos.clone().setY(piso), ate = s.fim;
    const giro = Math.atan2(Math.sin(l.yaw - from.yaw), Math.cos(l.yaw - from.yaw));
    const centro = s.ponto(0, piso, s.R0), polar = p => ({ a: Math.atan2(p.x - centro.x, p.z - centro.z), r: Math.hypot(p.x - centro.x, p.z - centro.z) });
    const p0 = polar(de), p1 = polar(ate), da = Math.atan2(Math.sin(p1.a - p0.a), Math.cos(p1.a - p0.a));
    const caminho = C ? Math.hypot(ate.x - de.x, ate.z - de.z) : Math.hypot(da * (p0.r + p1.r) / 2, p1.r - p0.r);
    const anda = Math.max(0.05, 1.5 * caminho / 2, 1.5 * Math.abs(giro) / 8), dur = anda + s.dur;
    const at = t => {
      if (t < anda) {
        const k = smooth(t / anda);
        let pos;
        if (C) pos = de.clone().lerp(ate, k);
        else { const a = p0.a + da * k, r = THREE.MathUtils.lerp(p0.r, p1.r, k); pos = new THREE.Vector3(centro.x + r * Math.sin(a), piso, centro.z + r * Math.cos(a)); }
        return { pos, yaw: from.yaw + giro * k, limbs: [], lean: 0, clip: anda < 0.25 ? 'Idle' : 'Walk', phase: null };
      }
      return s.at(Math.max(0, dur - t));
    };
    return { kind, dur, at, end: { mode: 'ladder', y: s.yE } };
  }
  const frente = new THREE.Vector3(Math.sin(l.yaw), 0, Math.cos(l.yaw)), esq = new THREE.Vector3(frente.z, 0, -frente.x);
  const chao = l.lower ? 'ring' : 'ground';
  const yIni = ladderStartY(l), sobe = yIni - l.base.y;
  const alvo = Object.fromEntries(ladderLimbs(l, yIni).map(m => [m.name, m]));
  const noPiso = (lado, centro, w) => centro.clone().addScaledVector(esq, lado * PE).addScaledVector(frente, w).setY(l.base.y);
  const pe = (name, at, planted, sup, hold = 1) => ({ name, at, ref: 'ball', yaw: l.yaw, planted, slide: false, hold, sup, land: false });
  const mao = (name, at, planted, hold) => ({ name, at, bar: 'v', grip: hold, planted, slide: false, hold, sup: alvo[name].sup, land: false });
  function arco(a, b, p) {
    const s = smooth(p), out = a.clone().lerp(b, s);
    const wa = a.dot(frente), wb = b.dot(frente), bojo = Math.sin(Math.PI * p);
    out.addScaledVector(frente, THREE.MathUtils.lerp(wa, wb, s * s) - THREE.MathUtils.lerp(wa, wb, s) - 0.1 * bojo);
    out.y += 0.06 * bojo + (p > 0 && p < 1 ? 0.035 * (1 - s) : 0);
    return out;
  }
  function passo(a, b, p) {
    const out = a.clone().lerp(b, smooth(p));
    if (p > 0 && p < 1) out.y += 0.035 + 0.05 * Math.sin(Math.PI * p);
    return out;
  }
  const dMao = Math.max(0.4, sobe * 0.72);
  const dPe = Math.max(0.3, (alvo.footL.at.y - l.base.y) * 0.6);
  function alcanca(name, lado, ini, t, sobeu) {
    const fim = alvo[name].at, pega = fim.clone().setY(Math.min(fim.y, l.base.y + 1.28));
    const de = l.base.clone().addScaledVector(esq, lado * 0.32).addScaledVector(frente, 0.08).setY(l.base.y + 0.92);
    const p = trecho(t, ini, 0.5), s = smooth(p);
    const out = de.clone().lerp(pega, s).addScaledVector(esq, lado * 0.04 * Math.sin(Math.PI * p));
    if (p >= 1) out.setY(THREE.MathUtils.lerp(pega.y, fim.y, sobeu));
    const m = mao(name, out, p >= 1 && (sobeu <= 0 || sobeu >= 1), smooth(clamp01(t / 0.25)));
    m.grip = smooth(trecho(p, 0.45, 0.45));
    m.abre = alvo[name].abre;
    m.perto = sobeu;
    return m;
  }

  if (kind === 'mount') {
    const de = from.pos.clone(), ate = new THREE.Vector3(l.base.x, l.base.y, l.base.z);
    const giro = Math.atan2(Math.sin(l.yaw - from.yaw), Math.cos(l.yaw - from.yaw));
    const anda = Math.max(0.05, 1.5 * Math.hypot(ate.x - de.x, ate.z - de.z) / 2, 1.5 * Math.abs(giro) / 8);
    const A = 0.25, dur = anda + A + dPe + dMao;
    const gL = noPiso(1, ate, 0.1), gR = noPiso(-1, ate, 0.1);
    const at = t => {
      if (t < anda) {
        const s = smooth(t / anda);
        return { pos: de.clone().lerp(ate, s), yaw: from.yaw + giro * s, limbs: [], lean: 0, clip: anda < 0.25 ? 'Idle' : 'Walk', phase: null };
      }
      const u = t - anda, fim = t >= dur - 1e-9, entra = clamp01(u / A);
      const pL = fim ? 1 : trecho(u, A, dPe), pR = fim ? 1 : trecho(u, A + dPe, dMao);
      const limbs = [
        alcanca('handL', 1, 0, u, smooth(pR)),
        pL <= 0 ? pe('footL', gL.clone(), true, chao, entra) : pL >= 1 ? { ...alvo.footL, at: alvo.footL.at.clone() } : pe('footL', arco(gL, alvo.footL.at, pL), false, alvo.footL.sup),
        alcanca('handR', -1, 0.05, u, smooth(pR)),
        u <= A + dPe ? pe('footR', gR.clone(), true, chao, entra) : pR >= 1 ? { ...alvo.footR, at: alvo.footR.at.clone() } : pe('footR', arco(gR, alvo.footR.at, pR), false, alvo.footR.sup),
      ];
      return { pos: ate.clone().setY(l.base.y + sobe * smooth(pR)), yaw: l.yaw, limbs, lean: 0, clip: 'Idle', phase: null };
    };
    return { kind, dur, at, end: { mode: 'ladder', y: yIni } };
  }

  const base = new THREE.Vector3(l.base.x, l.base.y, l.base.z);
  const fim = l.lower ? l.enter.clone().setY(l.base.y) : base.clone().addScaledVector(frente, -0.5);
  const D = 0.3, dur = dMao + dPe + 2 * D, SOLTA = 0.45;
  const gL1 = noPiso(1, base, 0.05), gR1 = noPiso(-1, base, 0.05), gL2 = noPiso(1, fim, 0.1), gR2 = noPiso(-1, fim, 0.1);
  const desceMao = Math.round(sobe / l.step);
  const at = t => {
    const acabou = t >= dur - 1e-9, T = dMao + dPe;
    const pR = trecho(t, 0, dMao), pL = trecho(t, dMao, dPe), sL = trecho(t, T, D), sR = acabou ? 1 : trecho(t, T + D, D);
    const y = l.base.y + sobe * (1 - smooth(pR));
    const pos = base.clone().lerp(fim, smooth(trecho(t, T, 2 * D))).setY(y);
    const solta = 1 - trecho(t, T, SOLTA);
    const maoDesce = (name, lado) => {
      const at = alvo[name].at.clone(), mexe = pR > 0 && pR < 1;
      at.y -= desceMao * l.step * (pR + smooth(pR)) / 2;
      if (mexe) at.addScaledVector(esq, lado * 0.03).addScaledVector(frente, -0.03);
      const m = mao(name, at, !mexe && solta >= 1, solta);
      Object.assign(m, { abre: alvo[name].abre, perto: alvo[name].perto && alvo[name].perto * (1 - pR) });
      const k = +alvo[name].sup.split(':')[1];
      return { ...m, sup: pR > 0 ? `rung:${k - desceMao}` : alvo[name].sup };
    };
    const limbs = [
      maoDesce('handL', 1),
      sL >= 1 ? pe('footL', gL2.clone(), true, chao) : sL > 0 ? pe('footL', passo(gL1, gL2, sL), false, chao)
        : pL >= 1 ? pe('footL', gL1.clone(), true, chao) : pL > 0 ? pe('footL', arco(gL1, alvo.footL.at, 1 - pL), false, chao) : { ...alvo.footL, at: alvo.footL.at.clone() },
      maoDesce('handR', -1),
      sR >= 1 ? pe('footR', gR2.clone(), true, chao) : sR > 0 ? pe('footR', passo(gR1, gR2, sR), false, chao)
        : pR >= 1 ? pe('footR', gR1.clone(), true, chao) : pR > 0 ? pe('footR', arco(gR1, alvo.footR.at, 1 - pR), false, chao) : { ...alvo.footR, at: alvo.footR.at.clone() },
    ];
    return { pos, yaw: l.yaw, limbs, lean: 0, clip: 'Idle', phase: null };
  };
  return { kind, dur, at, end: l.lower ? { mode: 'top', platform: l.lower, event: 'bottom' } : { mode: 'walk', event: 'bottom' } };
}
