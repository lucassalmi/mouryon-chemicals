import * as THREE from 'three';
import { TUTORIAL_CAPTIONS } from '../logic/text.js';
import { PRODUCTS, WRONG } from '../logic/config.js';
import { TELA_TUTORIAL, TAREFAS } from '../textos.js';
import { TASKS } from '../logic/tasks.js';
import { holdPart } from './cutscene.js';
import { TOQUE } from '../textos.js';
import { isTouchDevice } from '../engine/device.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const $ = s => document.querySelector(s);

export const TUTORIAL_SCENES = [3, 7, 7.5, 6, 6, 11, 3, 3];

const EPI_SHOTS = [[2.6, 1.0], [2.3, 1.0], [1.5, 0.3], [1.4, 0.9], [1.1, 1.55], [1.2, 1.6]];

const plate = (p, ok) => `<div class="tut-plate ${ok ? 'ok' : 'no'}"><b>${p.risco}</b><b>${p.onu}</b><small>${p.short}</small><i>${ok ? TELA_TUTORIAL.aceita : TELA_TUTORIAL.proibida}</i></div>`;
const SHORT = TELA_TUTORIAL.produtos;
const EPI_STEPS = TELA_TUTORIAL.passosEPI;

function quadro() {
  const t = TAREFAS[4];
  return `<div class="tut-quadro"><div class="tc-head"><span class="tc-stage">${t.etapa.toUpperCase()}</span><span class="tc-count">TAREFA ${TASKS.findIndex(x => x.id === 4) + 1}/${TASKS.length}</span></div><h2 class="tc-title">${t.titulo}</h2><ol class="tc-steps"><li class="done">${t.passos.chainA}</li><li class="now">${t.passos.chainB}</li><li>${t.passos.sign}</li></ol></div>`;
}

function panel(scene) {
  const i = scene - 1;
  if (i < 0) return '';
  if (i === 0 && isTouchDevice()) return `<div class="tut-keys tut-touch"><div><span class="stick"><i></i></span>${TOQUE.andar}</div><div><span class="swipe">↔</span>${TOQUE.olhar}</div></div>`;
  if (i === 0) return `<div class="tut-keys"><div class="kb"><kbd class="w">W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div><kbd class="wide">Shift</kbd><span class="mouse"><i></i></span></div>`;
  if (i === 1) return `<div class="tut-keys">${isTouchDevice() ? `<kbd class="big touch">${TOQUE.botao}</kbd>` : '<kbd class="big">E</kbd>'}<div class="tut-hold"><span>${TELA_TUTORIAL.segure}</span><div class="bar"><i></i></div></div><span class="glow-dot"></span></div>`;
  if (i === 2) return quadro();
  if (i === 3) return `<div class="tut-plates">${Object.values(PRODUCTS).map(p => plate({ ...p, short: SHORT[p.code] }, true)).join('')}${Object.values(WRONG).map(p => plate({ ...p, short: SHORT[p.code] }, false)).join('')}</div>`;
  if (i === 4) return `<ol class="tut-epi">${EPI_STEPS.map(s => `<li>${s}</li>`).join('')}</ol>`;
  if (i === 5) return `<div class="tut-rules"><p><b>${TELA_TUTORIAL.gameOver}</b> ${TELA_TUTORIAL.gameOverTexto}</p><p><b>${TELA_TUTORIAL.erroGrave}</b> ${TELA_TUTORIAL.erroGraveTexto}</p></div>`;
  return `<div class="tut-points"><p><b>2</b> ${TELA_TUTORIAL.noTempo}</p><p><b>4</b> ${TELA_TUTORIAL.comFolga}</p><p><b>100</b> ${TELA_TUTORIAL.maximo}</p></div>`;
}

export async function playTutorial(ctx, flow) {
  const { world, op, ctrl } = ctx;
  const el = $('#tutorial');
  const skipBtn = $('#tut-skip');
  skipBtn.onclick = () => flow.onNext?.();
  const ready = on => (skipBtn.style.visibility = on ? 'visible' : 'hidden');
  flow.tutorial = { scene: -1, text: '' };
  el.hidden = false;
  ctx.playing = false;
  op.root.visible = true;
  const truckRoot = ctx.truck?.truck.root;
  if (truckRoot) truckRoot.visible = false;
  const follow = (back = 3.2, up = 1.9, side = 0.6) => () => {
    const r = op.root, f = V(Math.sin(r.rotation.y), 0, Math.cos(r.rotation.y)), rt = V(Math.cos(r.rotation.y), 0, -Math.sin(r.rotation.y));
    ctx.cine.pos.copy(r.position).addScaledVector(f, -back).addScaledVector(rt, -side).add(V(0, up, 0));
    ctx.cine.look.copy(r.position).addScaledVector(f, 2).add(V(0, 1.3, 0));
  };
  const setOp = (p, yaw) => { op.root.position.copy(p); op.root.rotation.set(0, yaw, 0); };
  const show = i => {
    flow.tutorial = { scene: i, text: TUTORIAL_CAPTIONS[i] };
    $('#tutorial .tut-step').textContent = `${i + 1}/${TUTORIAL_CAPTIONS.length}`;
    $('#tutorial .tut-cap').textContent = TUTORIAL_CAPTIONS[i];
    ready(false);
    $('#tutorial .tut-panel').innerHTML = panel(i);
  };
  const clear = () => {
    flow.cineHook = null;
    world.targets.setGlow(null);
    flow.shift?.reset();
    flow.valveTurnLine?.('TQ01', 'rec', 0);
    op.stopAll(); op.playBase('Idle');
  };
  const scenes = [
    async () => {
      const t = world.targets.get('timeclock');
      const stop = t.anchor.clone().setY(0.08), start = stop.clone().add(V(1.9, 0, 0.2));
      setOp(start, -Math.PI / 2);
      ctx.cine = { pos: V(stop.x + 2.9, 1.9, stop.z + 1.4), look: V(stop.x + 0.3, 1.2, stop.z - 0.4), smooth: 4 };
      world.targets.setGlow('timeclock', 'current');
      op.playBase('Walk');
      await flow.tween(k => op.root.position.lerpVectors(start, stop, k), TUTORIAL_SCENES[0]);
      setOp(stop, Math.PI);
      op.playBase('Idle');
      world.targets.setGlow(null);
      await flow.shift?.animate();
    },
    async () => {
      setOp(V(-4.2, 0.06, 9), Math.PI);
      ctx.cine = { pos: V(-4, 2, 13), look: V(-4, 1.2, 8), smooth: 4 };
      flow.cineHook = follow();
      op.playBase('Walk');
      await flow.tween(k => { op.root.position.z = 9 - k * 5; if (k > 0.55) op.playBase('Run'); }, TUTORIAL_SCENES[1]);
      op.playBase('Idle');
    },
    async () => {
      const t = world.targets.get('TQ01.valveRec');
      const anchor = t.anchor.clone().setY(0.06), pt = t.point;
      setOp(anchor, Math.atan2(pt.x - anchor.x, pt.z - anchor.z));
      const side = V(Math.cos(op.root.rotation.y), 0, -Math.sin(op.root.rotation.y));
      ctx.cine = { pos: pt.clone().addScaledVector(side, 1.6).add(V(0, 0.4, 0)).addScaledVector(V(Math.sin(op.root.rotation.y), 0, Math.cos(op.root.rotation.y)), -1.2), look: pt.clone(), smooth: 4 };
      world.targets.setGlow('TQ01.valveRec', 'current');
      await flow.wait(1.5);
      op.playAction('Interact', { speed: 0.6 });
      const bar = $('#tutorial .tut-hold .bar i');
      await flow.tween(k => { flow.valveTurnLine?.('TQ01', 'rec', k); if (bar) bar.style.width = `${k * 100}%`; }, TUTORIAL_SCENES[2] - 1.5);
    },
    async () => {
      const t = world.targets.get('chain.postB');
      const anchor = t.anchor.clone().setY(0.06), pt = t.point;
      setOp(anchor, Math.atan2(pt.x - anchor.x, pt.z - anchor.z));
      const f = V(Math.sin(op.root.rotation.y), 0, Math.cos(op.root.rotation.y)), side = V(f.z, 0, -f.x);
      ctx.cine = { pos: pt.clone().addScaledVector(side, 3).addScaledVector(f, -1.6).add(V(0, 1, 0)), look: pt.clone().addScaledVector(f, -0.5), smooth: 4 };
      world.targets.setGlow('chain.postB', 'current');
      await flow.wait(TUTORIAL_SCENES[3]);
    },
    async () => {
      ctx.cine = { pos: V(2.5, 2.2, 28), look: V(1.8, 4.7, 13.15), smooth: 4 };
      await flow.tween(k => ctx.cine.pos.set(2.5 - k * 1.2, 2.2 + k * 0.6, 28 - k * 5), TUTORIAL_SCENES[4]);
    },
    async () => {
      const t = world.targets.get('locker');
      const a = t.anchor.clone().setY(0.06);
      setOp(a, Math.atan2(a.x - t.point.x, a.z - t.point.z));
      const f = V(Math.sin(op.root.rotation.y), 0, Math.cos(op.root.rotation.y));
      const frame = i => {
        const [d, h] = EPI_SHOTS[i];
        const pos = a.clone().addScaledVector(f, d).add(V(i ? 0.25 : 0.4, h + 0.4, 0)), look = a.clone().add(V(0, h, 0));
        if (i) { ctx.cine.pos.copy(pos); ctx.cine.look.copy(look); }
        else ctx.cine = { pos, look, smooth: 4 };
      };
      const items = [...document.querySelectorAll('#tutorial .tut-epi li')];
      op.setOutfit(0);
      for (let i = 0; i < EPI_SHOTS.length; i++) {
        items.forEach((li, k) => li.classList.toggle('on', k <= i));
        frame(i);
        op.setOutfit(i);
        if (i) op.playAction('Interact', { speed: 1.6 });
        await flow.wait(TUTORIAL_SCENES[5] / EPI_SHOTS.length);
      }
      frame(0);
    },
    async () => {
      op.setOutfit(0);
      ctx.cine = { pos: V(-6, 7, 18), look: V(0, 0.5, -4), smooth: 1.5 };
      await flow.wait(TUTORIAL_SCENES[6]);
    },
    async () => {
      setOp(V(-3.8, 0.06, 12), Math.PI);
      ctx.cine = { pos: V(-3.5, 1.7, 9.4), look: V(-3.8, 1.3, 12), smooth: 4 };
      op.playAction('Wave');
      await flow.wait(TUTORIAL_SCENES[7]);
    },
  ];
  try {
    for (let i = 0; i < scenes.length && !flow.disposed; i++) {
      clear();
      show(i);
      await scenes[i]();
      await holdPart(ctx, flow, () => ready(true));
    }
  } finally {
    clear();
    if (truckRoot) truckRoot.visible = true;
    op.setOutfit(0);
    ctrl.place(world.spawn.pos, world.spawn.yaw);
    ctx.cine = null;
    el.hidden = true;
    flow.onNext = null; flow.frozen = false;
    flow.tutorial = { scene: scenes.length, text: '', done: true };
  }
}
