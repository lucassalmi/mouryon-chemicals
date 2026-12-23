import * as THREE from 'three';

import { ROTULOS as LABELS, ROTULOS_DA_LINHA as LINE_LABELS, AVISOS } from '../textos.js';
export { LABELS };
export function labelOf(id) {
  if (LABELS[id]) return LABELS[id];
  const [l, p] = id.split('.');
  return `${LINE_LABELS[p] || p} ${l === 'TQ01' ? 'TQ-01' : 'TQ-02'}`;
}

const MAX_ANGLE = THREE.MathUtils.degToRad(60);
const TOUCH_BONUS = 0.045;
const STEP_BONUS = 0.02;
const STEP_VIEW = 0.52;
const STEP_MARGIN = 0.087;
const PITCH_MIN = -0.9, PITCH_MAX = 0.55;
const ON_TARGET = 0.03;
const KEEP_MARGIN = 0.025;
const NAO_TOMA_A_VEZ = new Set(['truck.bottomValve', 'truck.sealBottom', 'truck.cap', 'truck.outlet']);
const PAUSA_MASH = 1;

export function createInteraction(deps) {
  const { session, targets, ctrl, rig, hud, input } = deps;
  const it = { busy: false, active: true, focus: null, hold: { key: null, progress: 0, holding: false }, mash: { count: 0, t0: 0 }, sobraAte: 0, time: 0, stepsDone: 0, paused: false, epoch: 0 };

  const stepKey = () => `${session.taskIndex}/${session.stepIndex}/${session.world.leak.active ? 'L' + session.leakIdx : ''}`;

  const ray = new THREE.Raycaster();
  const pivot = new THREE.Vector3(), to = new THREE.Vector3(), rumoAlvo = new THREE.Vector3(), origem = new THREE.Vector3();
  const eixo = new THREE.Vector3(), olhoEixo = new THREE.Vector3(), dir = new THREE.Vector3(), olho = new THREE.Vector3();
  const shown = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
  const rumo = (inclina, v) => v.set(Math.sin(rig.yaw) * Math.cos(inclina), Math.sin(inclina), Math.cos(rig.yaw) * Math.cos(inclina));
  const desvio = (ponto, de, linha) => Math.acos(THREE.MathUtils.clamp(rumoAlvo.copy(ponto).sub(de).normalize().dot(linha), -1, 1));

  function pickFocus(curId) {
    const p = ctrl.pos, abaixo = rig.miraAbaixo || 0, braco = rig.braco ?? rig.dist;
    pivot.set(p.x - Math.cos(rig.yaw) * rig.side, p.y + rig.height, p.z + Math.sin(rig.yaw) * rig.side);
    olhoEixo.copy(pivot).addScaledVector(rumo(rig.pitch, eixo), -rig.dist);
    rumo(rig.pitch - abaixo, dir);
    if (abaixo) olho.copy(pivot).addScaledVector(eixo, -braco).addScaledVector(dir, braco - rig.dist);
    else olho.copy(olhoEixo);

    let near = [], vezAVista = false;
    for (const t of targets.map.values()) {
      if (t.disabled || deps.blocked?.(t.id)) continue;
      const dx = t.point.x - p.x, dz = t.point.z - p.z;
      const d = Math.hypot(dx, dz);
      const alcanca = d <= t.radius && Math.abs(t.point.y - (p.y + 1.0)) <= 1.9
        && !(t.side && (p.x - t.point.x) * t.side.x + (p.z - t.point.z) * t.side.z < 0.1);
      if (!alcanca && t.id !== curId) continue;
      if (t.id !== curId && !shown(t.object3d)) continue;
      const hAng = d < 0.4 ? 0 : Math.acos(THREE.MathUtils.clamp((dx * Math.sin(rig.yaw) + dz * Math.cos(rig.yaw)) / d, -1, 1));
      const deLado = hAng > MAX_ANGLE;
      if (deLado && t.id !== curId) continue;
      const flat = Math.hypot(t.point.x - pivot.x, t.point.z - pivot.z);
      to.copy(t.point);
      to.y = THREE.MathUtils.clamp(to.y, pivot.y + Math.tan(PITCH_MIN) * flat, pivot.y + Math.tan(PITCH_MAX) * flat);
      let ang = desvio(to, olho, dir);
      if (abaixo && t.id === curId) ang = Math.min(ang, desvio(to, olhoEixo, eixo));
      if (t.id === curId) vezAVista = ang < STEP_VIEW;
      if (alcanca && !deLado) near.push({ t, d, ang });
    }
    if (vezAVista) near = near.filter(c => c.t.id === curId || !NAO_TOMA_A_VEZ.has(c.t.id));
    if (!near.length) return null;

    ray.set(origem.copy(olho).addScaledVector(dir, rig.dist - 0.3), dir);
    ray.far = 4;
    let touched = null, touchedAt = Infinity;
    for (const c of near) {
      const hit = ray.intersectObjects(c.t.meshes.filter(shown), false)[0];
      if (hit && hit.distance < touchedAt) { touchedAt = hit.distance; touched = c.t; }
    }

    const step = near.find(c => c.t.id === curId);
    if (step && step.ang < STEP_VIEW) {
      if (step.ang < ON_TARGET) return step.t;
      let outro = null;
      for (const c of near) {
        if (c === step || c.t.id === it.lastDone || step.ang - c.ang <= STEP_MARGIN) continue;
        if (c.t === touched) return c.t;
        if (c.ang < ON_TARGET && (!outro || c.ang < outro.ang)) outro = c;
      }
      return outro ? outro.t : step.t;
    }

    let best = null, bestScore = Infinity, prev = null, prevScore = Infinity;
    for (const c of near) {
      const score = c.ang + c.d * 0.02 - (c.t === touched ? TOUCH_BONUS : 0) - (c.t.id === curId ? STEP_BONUS : 0);
      if (score < bestScore) { bestScore = score; best = c.t; }
      if (c.t === it.focus) { prev = c.t; prevScore = score; }
    }
    if (step && best === step.t) return step.t;
    return prev && prevScore - bestScore < KEEP_MARGIN ? prev : best;
  }

  async function doAct(target, mode, step) {
    const ep = it.epoch;
    it.busy = true;
    ctrl.busy(true);
    hud.prompt(null);
    try {
      if (target.anchor || target.point) await ctrl.alignTo(target.anchor && target.anchor.distanceTo(ctrl.pos) < 2.5 ? target.anchor : null, target.point);
      if (ep !== it.epoch) return { kind: 'stale' };
      let value;
      const isCur = step && step.target === target.id && step.mode === mode;
      if (isCur && mode === 'choice') {
        value = await deps.choose(step, target);
        if (ep !== it.epoch || value == null) return { kind: 'stale' };
      }
      const before = stepKey();
      it.lastTarget = target.id;
      const res = session.act(target.id, mode, value);
      if (res.kind === 'ok') {
        it.stepsDone++;
        it.lastDone = target.id;
        await deps.animate?.(step, target, res, before);
      } else if (res.kind === 'notYet') deps.onNotYet?.(res, target);
      else if (res.kind === 'gameOver') await deps.onGameOver?.(res, target);
      return res;
    } finally {
      if (ep === it.epoch) {
        it.hold = { key: null, progress: 0, holding: false };
        it.mash = { count: 0, t0: 0 };
        if (mode === 'mash') it.sobraAte = it.time + PAUSA_MASH;
        input.take('KeyE');
        if (ctrl.mode === 'busy') ctrl.busy(false);
        it.busy = false;
      }
    }
  }

  it.update = dt => {
    it.time += dt;
    const step = session.urgencia ? { target: 'shower.handle', mode: 'tap', text: labelOf('shower.handle') } : session.currentStep();
    const curId = step && step.mode !== 'auto' ? step.target : null;
    targets.setGlow(!session.urgencia && it.active && deps.hint?.() || (curId && it.active ? curId : null), 'current');
    targets.setFocus(null);
    if (!it.active || it.paused || session.halted) { hud.prompt(null); input.take('KeyE'); return; }
    if (it.busy) { input.take('KeyE'); return; }
    if (it.time < it.sobraAte && input.take('KeyE')) it.sobraAte = it.time + PAUSA_MASH;
    if (step && step.mode === 'near') {
      const t = targets.get(step.target);
      if (t && Math.hypot(t.point.x - ctrl.pos.x, t.point.z - ctrl.pos.z) < 2.2) { it.lastTarget = it.lastDone = step.target; session.act(step.target, 'near'); it.stepsDone++; deps.animate?.(step, t, { kind: 'ok' }); return; }
    }
    if (ctrl.mode !== 'walk' && ctrl.mode !== 'top' && ctrl.mode !== 'busy') { hud.prompt(null); return; }
    const f = (it.focus = pickFocus(curId));
    const isCur = !!f && f.id === curId;
    if (it.hold.holding && !(isCur && step.mode === 'hold')) {
      it.hold.holding = false;
      if (ctrl.mode === 'busy') ctrl.busy(false);
      deps.onHoldStop?.(step, f);
    }
    if (!f) { hud.prompt(null); input.take('KeyE'); return; }
    if (deps.isDrop?.(f.id)) { hud.prompt({ at: f.point, text: labelOf(f.id), kind: 'current' }); if (input.take('KeyE')) deps.onDropPick?.(f.id); return; }
    if (!isCur) targets.setFocus(f.id);
    const mode = isCur ? step.mode : 'tap';
    const text = isCur ? step.text : labelOf(f.id);
    if (isCur && mode === 'ladder') { hud.prompt({ at: f.point, text: ctrl.mode === 'top' ? AVISOS.descerEscada : AVISOS.subirEscada, kind: 'current', semAcao: true }); input.take('KeyE'); return; }
    if (isCur && mode === 'hold') {
      const key = stepKey();
      if (it.hold.key !== key) it.hold = { key, progress: 0, holding: false };
      if (input.down('KeyE')) {
        if (!it.hold.holding) {
          it.hold.holding = true;
          ctrl.busy(true);
          ctrl.alignTo(f.anchor && f.anchor.distanceTo(ctrl.pos) < 2.5 ? f.anchor : null, f.point, 0.25);
          deps.onHoldStart?.(step, f);
        }
        it.hold.progress = Math.min(1, it.hold.progress + dt / (step.holdSec || 1.5));
        deps.onHoldProgress?.(step, f, it.hold.progress);
        if (it.hold.progress >= 1) { it.hold.holding = false; doAct(f, 'hold', step); }
      } else if (it.hold.holding) {
        it.hold.holding = false;
        if (ctrl.mode === 'busy') ctrl.busy(false);
        deps.onHoldStop?.(step, f);
      }
      hud.prompt({ at: f.point, text: AVISOS.segure.replace('{acao}', text), kind: 'current', progress: it.hold.progress });
      input.take('KeyE');
      return;
    }
    if (isCur && mode === 'mash') {
      if (input.take('KeyE')) {
        if (!it.mash.count || it.time - it.mash.t0 > 3) it.mash = { count: 0, t0: it.time };
        it.mash.count++;
        deps.onMash?.(step, f, it.mash.count);
        if (it.mash.count >= 8) { doAct(f, 'mash', step); return; }
      }
      if (it.mash.count && it.time - it.mash.t0 > 3) it.mash = { count: 0, t0: 0 };
      hud.prompt({ at: f.point, text: AVISOS.aperteRapido.replace('{acao}', text), kind: 'current', progress: it.mash.count / 8 });
      return;
    }
    hud.prompt({ at: f.point, text, kind: isCur ? 'current' : 'other' });
    if (input.take('KeyE')) doAct(f, isCur ? mode : 'tap', step);
  };

  it.reset = () => {
    it.epoch++;
    it.busy = false;
    it.lastDone = null;
    if (ctrl.mode === 'busy') ctrl.busy(false);
    it.hold = { key: null, progress: 0, holding: false };
    it.mash = { count: 0, t0: 0 };
    it.sobraAte = 0;
  };

  it.pause = on => {
    it.paused = on;
    if (on && it.hold.holding) { it.hold.holding = false; if (ctrl.mode === 'busy') ctrl.busy(false); }
  };
  it.actOn = (id, mode) => { const t = targets.get(id); return doAct(t, mode || session.currentStep()?.mode || 'tap', session.currentStep()); };
  return it;
}
