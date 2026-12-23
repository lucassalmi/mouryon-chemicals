import { TASKS, resolveTarget } from './tasks.js';
import { judge } from './rules.js';
import { pickTruck, pickNext, pickCorrect } from './lottery.js';
import * as C from './config.js';
import { CHUVEIRO } from './text.js';

export function tierFor(score) {
  return score >= C.MAX_SCORE ? 'gold' : 'note';
}

export function initialWorld(defect = {}) {
  return {
    defect, epi: 0, panelRead: false, docsRead: false, lockerOpen: false, carrying: null, chain: false, sign: false,
    showerTested: false, chockL: false, chockR: false, engineOff: false, keyLocked: false, ground: 'reel',
    pressure: C.TRUCK_PRESSURE, vent: false, sampleTaken: false, labOk: false, tray: false, truckCap: true, pumpCap: true, lacreFundo: true,
    hose: 'rack', hoseTruck: 'none', hosePump: 'none', rec: false, suc: false, bottomOpen: false, pumpOn: false,
    drainOpen: false, truckGone: false, compAberto: false, pressaoOculta: false, protetor: false, level: { TQ01: C.LEVEL_START, TQ02: C.LEVEL_START },
    leak: { active: false, at: null, left: 0 },
  };
}

const clone = o => JSON.parse(JSON.stringify(o));

export function createSession({ rng = Math.random, truck, leak, leakAt, noInvoice, epiDefects = false, defects, manometro } = {}) {
  const rollDefect = () => defects ?? (epiDefects ? C.rollDefects(rng) : {});
  const startTruck = truck || pickTruck(rng);
  const rollNoInvoice = (t, recusas) => !t.wrong && noInvoice === undefined && recusas < C.MAX_RECUSAS && rng() < C.NO_INVOICE_RATE;
  const startNoInvoice = !startTruck.wrong && (noInvoice ?? rng() < C.NO_INVOICE_RATE);
  const handlers = {};
  const emit = (ev, data) => (handlers[ev] || []).forEach(f => f(data));
  const leakPlanned = leak ?? rng() < C.LEAK_CHANCE;
  const leakAtSec = leakAt ?? C.LEAK_WINDOW[0] + rng() * (C.LEAK_WINDOW[1] - C.LEAK_WINDOW[0]);
  const leakWhere = rng() < 0.5 ? 'truck.outlet' : '{LINE}.inlet';

  const s = {
    taskIndex: 0, stepIndex: 0, points: Array(TASKS.length).fill(null), failed: Array(TASKS.length).fill(false),
    tasksDone: new Set(), deaths: 0, gameOvers: 0, goCount: Array(TASKS.length).fill(0), timeUsed: Array(TASKS.length).fill(0), finished: false, halted: false,
    truck: startTruck, line: startTruck.line, world: initialWorld(rollDefect()), elapsed: 0, autoElapsed: 0,
    leakPlanned, leakAtSec, pumpTime: 0, leakDone: false, leakIdx: 0, totalTime: 0,
    noInvoice: startNoInvoice,
    recusas: 0,
    aceita: null,
    voltou: null,
    epiDeaths: 0, penalty: 0, refundLeft: 0, errorAfterDeath: false,
    urgencia: null,
    manometroFalho: undefined,
  };
  let taskSteps = TASKS[0].steps.slice();
  const PUMP = TASKS.findIndex(t => t.id === 19);
  let worldAtStart = clone(s.world);

  s.on = (ev, f) => { (handlers[ev] ||= []).push(f); return () => { handlers[ev] = handlers[ev].filter(g => g !== f); }; };
  s.task = () => TASKS[s.taskIndex];
  s.leakAt = () => resolveTarget(leakWhere, s.line);
  const resolve = st => (st ? {
    ...st, target: resolveTarget(st.target, s.line, leakWhere.replace('{LINE}', s.line)),
    ...(st.alt && s.world[st.alt.se] ? { text: st.alt.text } : {}),
  } : null);
  s.steps = () => taskSteps.map(resolve);
  s.currentStep = () => {
    if (s.finished) return null;
    if (s.world.leak.active) return resolve(TASKS[PUMP].leakSteps[s.leakIdx]);
    return resolve(taskSteps[s.stepIndex]);
  };
  s.effectiveTime = i => {
    const base = i === 0 ? C.TRUCK_ROUND_TIME : TASKS[i].baseTime;
    return base * (1 + C.TIME_BONUS_PER_TASK * s.tasksDone.size);
  };
  s.timeLeft = () => Math.max(0, s.effectiveTime(s.taskIndex) - s.elapsed);
  s.futureTaskOf = target => {
    for (let k = s.stepIndex + 1; k < taskSteps.length; k++) if (resolve(taskSteps[k]).target === target) return s.taskIndex;
    for (let i = s.taskIndex + 1; i < TASKS.length; i++) {
      if (TASKS[i].steps.some(st => resolveTarget(st.target, s.line) === target)) return i;
    }
    return null;
  };

  function gameOver(res) {
    if (s.epiDeaths > 0) s.errorAfterDeath = true;
    if (res.retryTask) {
      const loss = Math.min(C.DEATH_PENALTY, s.score());
      s.penalty += loss;
      s.refundLeft += Math.min(C.EPI_DEATH_REFUND_MAX, loss);
      s.epiDeaths++;
    }
    if (res.fatal) s.deaths++;
    else { s.gameOvers++; s.failed[s.taskIndex] = true; }
    s.goCount[s.taskIndex]++;
    s.halted = true;
    emit('gameOver', { ...res, taskIndex: s.taskIndex });
    return res;
  }

  function applyFx(fx) {
    if (!fx) return;
    for (const [k, v] of Object.entries(fx)) s.world[k] = v;
  }

  function completeTask() {
    const i = s.taskIndex;
    const eff = s.effectiveTime(i);
    const left = s.timeLeft();
    const fast = left / eff >= C.BONUS_THRESHOLD;
    s.points[i] = s.failed[i] ? 0 : (fast ? C.POINTS_FAST : C.POINTS_OK) * (TASKS[i].weight || 1);
    if (fast && s.points[i] && s.refundLeft > 0) { s.refundLeft--; s.penalty--; }
    s.tasksDone.add(i);
    s.timeUsed[i] = eff - left;
    emit('taskComplete', { index: i, points: s.points[i], timeUsed: eff - left });
    s.taskIndex++;
    s.stepIndex = 0;
    s.elapsed = 0;
    s.autoElapsed = 0;
    if (s.taskIndex >= TASKS.length) { s.finished = true; emit('finished', { score: s.score() }); return; }
    taskSteps = TASKS[s.taskIndex].steps.slice();
    worldAtStart = clone(s.world);
    emit('taskStart', { index: s.taskIndex, reset: false });
  }

  function advance(step) {
    applyFx(step.fx);
    if (step.ventila) s.world.pressaoOculta = !!s.manometroFalho;
    s.autoElapsed = 0;
    if (s.world.leak.active) {
      if (step.id === 'lkTight') s.world.leak.tight = true;
      emit('stepDone', { task: s.taskIndex, step: step.id, leak: true });
      s.leakIdx++;
      if (s.leakIdx >= TASKS[PUMP].leakSteps.length) { s.world.leak = { active: false, at: null, left: 0 }; s.leakDone = true; emit('leakFixed', {}); }
      return;
    }
    if (step.id === 'radio') {
      s.elapsed = 0;
      const forcar = !!s.voltou;
      s.truck = forcar ? pickCorrect(rng) : pickNext(rng, s.recusas);
      s.noInvoice = forcar ? false : rollNoInvoice(s.truck, s.recusas);
      s.world.noInvoiceSeen = false;
      s.line = s.truck.line;
      emit('truckSwap', { truck: s.truck, recusa: s.recusas, voltou: s.voltou });
      s.voltou = null;
    }
    s.stepIndex++;
    emit('stepDone', { task: s.taskIndex, step: step.id });
    if (s.stepIndex >= taskSteps.length) completeTask();
  }

  s.act = (targetId, mode, value) => {
    if (s.halted || s.finished) return { kind: 'ignored' };
    const u = s.urgencia;
    if (u) {
      if (targetId !== 'shower.handle' || u.banho) return { kind: 'notYet', message: CHUVEIRO.soChuveiro };
      u.banho = true;
      emit('chuveiro', {});
      return { kind: 'chuveiro' };
    }
    const step = s.currentStep();
    const res = judge({ taskIndex: s.taskIndex, step, world: s.world, line: s.line, truck: s.truck, futureTaskOf: s.futureTaskOf }, targetId, mode, value);
    if (res.kind === 'gameOver') {
      if (C.ACIDENTE_COM_CHUVEIRO.has(res.reason) && s.world.epi >= C.EPI_FULL && !C.wornDefect(s.world)) {
        s.urgencia = { reason: res.reason, left: C.TEMPO_CHUVEIRO, banho: false };
        emit('urgencia', { reason: res.reason });
        return { kind: 'urgencia', reason: res.reason };
      }
      return gameOver(res);
    }
    if (res.kind !== 'ok') return res;
    if (step.piece && value === 'swap') {
      const was = !!s.world.defect?.[step.piece];
      s.world.defect = { ...s.world.defect, [step.piece]: null };
      s.elapsed += C.EPI_SWAP_TIME;
      emit('epiSwap', { piece: step.piece, was });
      return { kind: 'ok', swapped: true, was, piece: step.piece };
    }
    if (step.id === 'comp') {
      const aberto = value !== 'trust';
      const fumaca = aberto && !!s.world.pressaoOculta;
      if (aberto) Object.assign(s.world, { compAberto: true, pressaoOculta: false });
      advance(step);
      return { kind: 'ok', aberto, fumaca };
    }
    if (step.mode === 'choice' && value === 'reject') {
      taskSteps.splice(s.stepIndex + 1, 0, ...TASKS[0].wrongBranch);
      s.world.panelRead = false;
      s.world.docsRead = false;
      const semNota = !!s.world.noInvoiceSeen;
      if (semNota) s.elapsed = 0;
      s.recusas++;
      if (s.voltou) s.aceita = null;
      emit('truckReject', { truck: s.truck, noInvoice: semNota });
      s.stepIndex++;
      emit('stepDone', { task: s.taskIndex, step: step.id });
      return { kind: 'ok', rejected: true };
    }
    if (step.id.startsWith('decide')) {
      if (s.noInvoice) s.world.noInvoiceAccepted = true;
      if (!s.truck.wrong && s.manometroFalho === undefined) s.manometroFalho = manometro === 'falho' || (typeof manometro === 'function' && !!manometro());
      s.aceita = { truck: s.truck, noInvoice: s.noInvoice };
      s.voltou = null;
      emit('truckAccept', { truck: s.truck });
    }
    if (step.id.startsWith('docs')) {
      s.world.docsRead = value === 'ask' && !s.noInvoice;
      s.world.noInvoiceSeen = value === 'ask' && s.noInvoice;
    }
    advance(step);
    return { kind: 'ok' };
  };

  s.tick = dt => {
    if (s.halted || s.finished || dt <= 0) return;
    const u = s.urgencia;
    if (u) {
      if (!u.banho && (u.left -= dt) <= 0) { s.urgencia = null; gameOver({ kind: 'gameOver', fatal: true, full: true, urgencia: true, reason: u.reason }); }
      return;
    }
    const agora = s.currentStep();
    if (!(agora?.mode === 'auto' && agora.waitSec)) s.elapsed += dt;
    s.totalTime += dt;
    const w = s.world;
    if (s.taskIndex === PUMP && s.leakPlanned && !s.leakDone) {
      if (w.pumpOn || w.leak.active) s.pumpTime += dt;
      if (!w.leak.active && s.pumpTime >= s.leakAtSec) {
        w.leak = { active: true, at: s.leakAt(), left: C.LEAK_DEADLINE };
        s.leakIdx = 0;
        emit('leak', { at: w.leak.at });
      } else if (w.leak.active && !w.leak.tight) {
        w.leak.left -= dt;
        if (w.leak.left <= 0) { gameOver({ kind: 'gameOver', fatal: false, reason: 'leakUntreated', full: false }); return; }
      }
    }
    if (w.pumpOn && w.bottomOpen && w.rec && w.suc) {
      let rem = dt, L = w.level[s.line];
      while (rem > 1e-9) {
        if (L < C.LEVEL_TARGET) { const use = Math.min(rem, (C.LEVEL_TARGET - L) / C.LEVEL_RATE); L += use * C.LEVEL_RATE; rem -= use; }
        else { L += rem * C.LEVEL_RATE_HIGH; rem = 0; }
      }
      w.level[s.line] = Math.min(100, L);
      if (L >= C.LEVEL_OVERFLOW) { gameOver({ kind: 'gameOver', fatal: false, reason: 'overflow', full: false }); return; }
    }
    if (s.taskIndex === PUMP && w.level[s.line] >= C.LEVEL_TARGET && !w.leak.active) { completeTask(); return; }
    const st = s.currentStep();
    if (st && st.mode === 'auto' && st.waitSec) {
      s.autoElapsed += dt;
      if (s.autoElapsed >= st.waitSec) { advance(st); return; }
    }
    if (s.timeLeft() <= 0) {
      gameOver(s.taskIndex === 0
        ? { kind: 'gameOver', fatal: false, reason: 'truckLeft', full: true }
        : { kind: 'gameOver', fatal: false, reason: 'timeout', full: false });
    }
  };

  s.fimDoBanho = () => { s.urgencia = null; };
  s.jaEmCima = () => { const st = s.currentStep(); if (st?.id === 'up') s.act(st.target, 'ladder'); };

  s.resetTask = () => {
    s.urgencia = null;
    s.world = clone(worldAtStart);
    const radio = s.taskIndex === 0 ? taskSteps.map(st => st.id).lastIndexOf('radio') : -1;
    const keepBranch = radio >= 0 ? taskSteps : null;
    s.stepIndex = keepBranch ? (s.stepIndex > radio ? radio + 1 : radio) : 0;
    s.elapsed = 0;
    s.autoElapsed = 0;
    s.halted = false;
    taskSteps = keepBranch || TASKS[s.taskIndex].steps.slice();
    if (s.taskIndex === PUMP) { s.pumpTime = 0; s.leakDone = false; s.leakIdx = 0; }
    emit('taskStart', { index: s.taskIndex, reset: true });
  };

  s.restartFull = () => {
    s.urgencia = null;
    s.world = initialWorld(rollDefect());
    s.taskIndex = 0;
    s.stepIndex = 0;
    s.elapsed = 0;
    s.autoElapsed = 0;
    s.points = Array(TASKS.length).fill(null);
    s.failed.fill(false);
    s.tasksDone.clear();
    s.penalty = 0; s.refundLeft = 0;
    if (s.aceita) {
      ({ truck: s.truck, noInvoice: s.noInvoice } = s.aceita);
      s.voltou = s.truck.wrong ? 'errada' : s.noInvoice ? 'semNota' : 'certa';
    } else {
      const esgotou = s.recusas >= C.MAX_RECUSAS;
      s.truck = esgotou ? pickCorrect(rng) : startTruck;
      s.noInvoice = esgotou ? false : startNoInvoice;
      s.voltou = null;
    }
    s.line = s.truck.line;
    s.halted = false;
    s.finished = false;
    s.pumpTime = 0; s.leakDone = false; s.leakIdx = 0;
    taskSteps = TASKS[0].steps.slice();
    worldAtStart = clone(s.world);
    emit('restart', {});
    emit('taskStart', { index: 0, reset: true });
  };

  s.score = () => {
    const sum = s.points.reduce((a, p) => a + (p || 0), 0);
    const raw = s.errorAfterDeath ? sum - C.DEATH_PENALTY * s.deaths : sum - C.DEATH_PENALTY * (s.deaths - s.epiDeaths) - s.penalty;
    return Math.max(0, Math.min(s.deaths ? C.MAX_SCORE_AFTER_DEATH : C.MAX_SCORE, raw));
  };
  s.finalTier = () => tierFor(s.score());
  s.extraCredits = () => s.gameOvers === 0 && s.deaths === 0;
  s.eduardo = () => s.extraCredits() && s.score() === C.MAX_SCORE;
  s.startTruck = startTruck;
  return s;
}
