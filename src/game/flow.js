import { createRope } from '../engine/rope.js';
import { isTouchDevice } from '../engine/device.js';
import * as THREE from 'three';
import { createSession } from '../logic/session.js';
import { createBag } from '../logic/lottery.js';
import { PRODUCTS, WRONG, EPI_PIECES } from '../logic/config.js';
import { TASKS } from '../logic/tasks.js';
import * as T from '../logic/text.js';
import { AVISOS } from '../textos.js';
import { createHud } from '../ui/hud.js';
import { readTime } from '../ui/reading.js';
import { createShift } from './shift.js';
import { invoiceHtml } from '../ui/invoice.js';
import * as screens from '../ui/screens.js';
import { createInteraction } from './interaction.js';
import { createSnapshot } from './snapshot.js';
import { installTruckFlow } from './flowTruck.js';
import { installChuveiro } from './flowChuveiro.js';
import { STEP_ANIMS, HOLD_FX, defaultAnim } from './steps.js';
import { createHose } from '../world/hose.js';
import { playIntro } from './intro.js';
import { playTutorial } from './tutorial.js';
import { photoForBadge } from './portrait.js';
import { liberar } from '../engine/liberar.js';
import { createMoveu, createTube } from '../world/tube.js';
import { initialWorld } from '../logic/session.js';
import { portrait, WHO, createValdemar } from '../actors/npcs.js';
import { createSitter } from '../actors/operator.js';
import * as P from '../world/props.js';
import { MAT } from '../world/materials.js';
import { footBus } from '../actors/footsteps.js';

export const PRODUCT_BY_CODE = { ...Object.fromEntries(Object.values(PRODUCTS).map(p => [p.code, p])), ...Object.fromEntries(Object.values(WRONG).map(p => [p.code, p])) };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createFlow(ctx, opts = {}) {
  const { world, op, ctrl, rig, input, scene } = ctx;
  const truckParam = PRODUCT_BY_CODE[ctx.params.get('truck')];
  const leakParam = ctx.params.get('leak');
  const leakAtParam = ctx.params.get('leakAt');
  const invoiceParam = ctx.params.get('semnota');
  const defectParam = ctx.params.get('defeito');
  let partidas = 0;
  try { partidas = +(localStorage.getItem('mouryon.partidas') || 0); if (!ctx.TEST) localStorage.setItem('mouryon.partidas', String(partidas + 1)); } catch {}
  const forcedDefects = defectParam == null ? undefined : defectParam === '0' ? {} : Object.fromEntries(defectParam.split(',').map(x => x.split(':')));
  const sorteiaManometro = () => {
    let estado = null;
    if (!ctx.TEST) try { estado = JSON.parse(localStorage.getItem('mouryon.manometro')); } catch {}
    const salvar = e => { if (!ctx.TEST) try { localStorage.setItem('mouryon.manometro', JSON.stringify(e)); } catch {} };
    return createBag(3, Math.random, { estado, salvar })() === 0;
  };
  const session = createSession({ manometro: ctx.params.get('manometro') || sorteiaManometro, epiDefects: !ctx.TEST && partidas > 0, defects: forcedDefects, truck: opts.truck || truckParam, leak: leakParam == null ? undefined : leakParam === '1', leakAt: leakAtParam ? +leakAtParam : undefined,
    noInvoice: invoiceParam != null ? invoiceParam === '1' : (opts.truck || truckParam ? false : undefined) });
  const hud = createHud();
  const flow = {
    session, hud, paused: false, name: opts.name || 'Operador', phase: 'idle', clockOn: false,
    actors: new Set(), timers: [], tweens: [], props: world.props, fx: ctx.fx || {}, forceChoice: null,
    lateDone: false, honkLineDone: false, goActive: false, cineHook: null,
  };
  ctx.flow = flow;

  flow.wait = sec => new Promise(res => flow.timers.push({ t: sec, res }));
  flow.tween = (fn, dur) => new Promise(res => flow.tweens.push({ fn, dur, t: 0, res }));
  flow.fade = async (on, dur = 0.35) => { document.getElementById('fade').classList.toggle('on', on); await flow.wait(dur); };
  let sayChain = Promise.resolve();
  flow.round = 0;
  const NOMES_MOTORISTAS = ['Seu Edvaldo', 'Seu Valdir', 'Seu Rogério', 'Seu Anselmo', 'Seu Cláudio', 'Seu Nilton', 'Seu Osvaldo', 'Seu Genivaldo'];
  flow.matchNo = 0;
  flow.nomeDe = who => {
    const w = WHO[who] || { name: who };
    const tr = session.truck;
    if ((who === 'jurandir' || who === 'motorista') && tr && tr.visual !== 'semiQuimitek') {
      if (!tr.driverName) {
        const outros = NOMES_MOTORISTAS.map(n => 'Motorista ' + n).filter(n => n !== flow.ultimoMotorista);
        tr.driverName = flow.ultimoMotorista = outros[Math.floor(Math.random() * outros.length)];
      }
      return tr.driverName;
    }
    return w.name;
  };
  flow.showLine = (who, text, mood = 'neutral', { inPerson = false, nome: fixo } = {}) => {
    const w = WHO[who] || { name: who, face: who };
    const nome = fixo ?? flow.nomeDe(who);
    hud.showSub({ who: who === 'operador' ? flow.name : who === 'valdemar' && !inPerson ? w.radio : nome, text: T.fill(text, { nome: flow.name }), face: portrait(w.face, mood) });
    ctx.audio?.play(who === 'valdemar' && !inPerson ? 'radio' : 'blip');
  };
  flow.say = (who, text, mood = 'neutral', { inPerson = false, nome, ritmo = 1 } = {}) => {
    const line = T.fill(text, { nome: flow.name });
    const dur = readTime(line) * ritmo;
    const round = flow.round;
    sayChain = sayChain.then(async () => {
      if (round !== flow.round) return;
      flow.showLine(who, text, mood, { inPerson, nome });
      await flow.wait(dur);
      if (round === flow.round) hud.hideSub();
    });
    return sayChain;
  };
  const loose = [];
  const DROPPABLE = new Set(['bottle', 'key', 'cable', 'chock', 'tray']);
  flow.dropCarried = () => {
    const obj = ctrl.carrying;
    if (!obj || !DROPPABLE.has(carrying) || !ctx.physics?.createProp) return false;
    obj.updateMatrixWorld(true);
    const wp = obj.getWorldPosition(V(0, 0, 0)), wq = obj.getWorldQuaternion(new THREE.Quaternion());
    const t = obj.clone(); t.position.set(0, 0, 0); t.quaternion.identity(); t.scale.set(1, 1, 1); t.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(t, true), c = box.getCenter(V(0, 0, 0)), h = box.getSize(V(0, 0, 0)).multiplyScalar(0.5);
    const fwd = V(Math.sin(ctrl.yaw), 0, Math.cos(ctrl.yaw));
    ctrl.drop(); carrying = null;
    obj.position.copy(wp); obj.quaternion.copy(wq); scene.add(obj);
    const prop = ctx.physics.createProp({ pos: wp, quat: wq, c, h, vel: { x: fwd.x * 1.2, y: 0.8, z: fwd.z * 1.2 }, spin: { x: (Math.random() - 0.5) * 6, y: (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 6 } });
    loose.push({ obj, prop });
    return true;
  };
  const clearLoose = () => { for (const l of loose.splice(0)) { l.prop.remove(); scene.remove(l.obj); } };
  const syncLoose = () => { for (const l of loose) { const p = l.prop.pose(); l.obj.position.set(p.pos.x, p.pos.y, p.pos.z); l.obj.quaternion.set(p.quat.x, p.quat.y, p.quat.z, p.quat.w); } };
  flow.loose = loose;
  flow.cleanRound = () => {
    clearLoose();
    flow.round++;
    sayChain = Promise.resolve();
    hud.hideSub(); hud.alert(null); hud.doc(null); hud.prompt(null);
    flow._docKey?.();
    flow._docKey = null;
    flow.reading = false;
    flow._alarmOn = false;
    hud.cancelChoice();
    flow.interaction?.reset();
    ctx.audio?.stopAll?.();
    flow.engineOn = false;
  };
  flow.toast = (msg, ms) => hud.toast(msg, ms);
  flow.targetPoint = id => world.targets.get(id)?.point.clone() || V(0, 1, 0);
  flow.focus = async (point, dur) => { rig.focus(point); await flow.wait(dur); rig.release(); };
  flow.interact = async dur => { op.playAction('Interact', { speed: 1.5 }); await flow.wait(dur); };
  flow.pickup = async () => { op.playAction('Pickup'); await flow.wait(PICK_GRAB); };
  flow.inspect = async (id, msg) => { await flow.focus(flow.targetPoint(id), 1.2); flow.toast(msg, 2400); };
  flow.dress = async () => { await flow.interact(0.6); };
  flow.epiChoose = async step => {
    if (flow.forceChoice === 'swap') return 'swap';
    if (flow.forceChoice) return 'wear';
    const peca = { macacao: 'o macacão', botas: 'as botas', luvas: 'as luvas', mascara: 'a máscara', capuz: 'o capuz' }[step.piece];
    const i = await hud.choice(T.fill(AVISOS.epiPerguntaPeca, { peca }), [AVISOS.epiVestir, AVISOS.epiTrocar], input);
    return i < 0 ? null : i === 0 ? 'wear' : 'swap';
  };
  flow.epiSwap = async res => {
    await flow.interact(0.6); flow.sfx('clack');
    flow.toast(res.was ? AVISOS.epiTrocouDefeito : AVISOS.epiTrocouSemDefeito);
    sync();
  };
  flow.truck = () => ctx.truck;
  flow.truckKit = () => ctx.truck?.truck.kit;
  flow.lineParts = () => world.lines[session.line]?.parts;
  flow.sfx = name => ctx.audio?.play(name);
  const loopAt = name => {
    if (name === 'alarm') return world.props.panel.group.getWorldPosition(V(0, 0, 0));
    if (name === 'pump') return world.lines[session.line].parts.pump.group.localToWorld(V(-0.3, 0.38, 0));
    if (name === 'valve') return flow.targetPoint(`${session.line}.valveRec`);
    if (name === 'hiss' && ctx.truck) return flow.targetPoint('truck.vent');
    return undefined;
  };
  flow.audioLoop = (name, on) => ctx.audio?.loop?.(name, on, { at: on ? loopAt(name) : undefined });
  flow.audioStop = name => ctx.audio?.loop?.(name, false);
  flow.pump = on => flow.audioLoop('pump', on);
  flow.lineDrainPoint = () => world.lines[session.line].parts.drain.group.getWorldPosition(V(0, 0, 0));
  flow.truckLeave = async () => {
    const tr = ctx.truck;
    if (!tr) return;
    const match = flow.matchNo, round = flow.round;
    await flow.wait(1.2);
    if (match !== flow.matchNo || round !== flow.round || ctx.truck !== tr) return;
    flow.truckEngine(true);
    ctx.audio?.play('honk', { at: ctx.truck?.driver.R, carry: true });
    tr.parked = false;
    await tr.driver.drive('leave');
    if (ctx.truck === tr && !session.finished) return;
  };
  flow.carried = kind => (carrying === kind ? ctrl.carrying : null);
  flow.valveTurn = (which, p, opening) => {
    const v = world.lines[session.line].parts[which];
    const k = opening ? p : 1 - p;
    v.parts.wheel.rotation.y = -k * Math.PI * 4;
    v.parts.stem.position.y = (v.parts.stem.userData.y0 ??= v.parts.stem.position.y) + k * 0.05;
  };
  flow.valveTurnLine = (L, which, k) => {
    const v = world.lines[L].parts[which];
    v.parts.wheel.rotation.y = -k * Math.PI * 4;
    v.parts.stem.position.y = (v.parts.stem.userData.y0 ??= v.parts.stem.position.y) + k * 0.05;
  };
  flow.truckEngine = on => { flow.engineOn = on; ctx.audio?.engine?.(on); };
  flow.truckDriverLook = () => {};
  flow.showDoc = async () => {
    hud.doc(invoiceHtml(session.truck));
    input.take('KeyE');
    flow.reading = true;
    await new Promise(res => { flow._docKey = res; });
    flow._docKey = null;
    flow.reading = false;
    hud.doc(null);
  };

  const carryCache = {};
  function carryObject(kind) {
    if (carryCache[kind]) return carryCache[kind];
    let o;
    if (kind === 'chain') o = new THREE.Group();
    else if (kind === 'chock') o = P.makeChock().group;
    else if (kind === 'key') o = P.group(P.box(0.03, 0.05, 0.01, MAT.blackPlastic), P.box(0.012, 0.05, 0.005, MAT.galvanized, { y: -0.05 }));
    else if (kind === 'cable') o = P.group(P.makeCableClamp());
    else if (kind === 'bottle') { const b = P.makeSampleBottle(); o = b.group; }
    else if (kind === 'hose') o = P.group(P.mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 24), MAT.hoseRubber, { rx: 0.3 }));
    else if (kind === 'hoseEnd') o = new THREE.Group();
    else if (kind === 'tray') o = P.box(0.6, 0.06, 0.4, new THREE.MeshStandardMaterial({ color: '#3f4a52', metalness: 0.6, roughness: 0.5 }));
    else o = new THREE.Group();
    return (carryCache[kind] = o);
  }
  const HAND_HELD = { chain: V(0, -0.1, 0), key: V(0, 0, 0), cable: V(0, -0.05, 0), bottle: V(0.05, -0.14, 0.04), hoseEnd: V(0, 0, 0) };
  const TWO_HANDS = { chock: { at: V(0, 0.88, 0.42), hw: 0.275 }, tray: { at: V(0, 0.9, 0.46), hw: 0.35 },
    hose: { at: V(0, 0.88, 0.46), hw: 0.4 } };
  const bottleHold = { one: { sd: 'Left', x: 0.04, z: 0.03, k: 0.97, w: 0.45 }, at: new THREE.Vector3(), atK: 0 };
  const HAND_BOTTLE_FILL = V(0.05, -0.07, 0.04);
  const corr = new THREE.Vector3(), reachQ = new THREE.Quaternion();
  let carrying = null;
  function sampleReach(dt) {
    const kit = flow.truckKit(), step = session.currentStep(), bottle = carrying === 'bottle' ? carryCache.bottle : null;
    let quer = false;
    if (bottle && session.task()?.id === 10 && (step?.id === 'fill' || step?.id === 'label') && kit?.sampleTip) {
      const a = world.targets.get('truck.sampleValve')?.anchor;
      quer = !!a && Math.hypot(ctrl.pos.x - a.x, ctrl.pos.z - a.z) < 0.3;
    }
    bottleHold.atK = THREE.MathUtils.clamp(bottleHold.atK + (quer ? dt : -dt) / 0.3, 0, 1);
    if (bottle && ctrl.inHand) ctrl.inHand.lerpVectors(HAND_HELD.bottle, HAND_BOTTLE_FILL, bottleHold.atK);
    if (!bottleHold.atK || !bottle || !ctrl.inHand || !kit?.sampleTip) { corr.set(0, 0, 0); return; }
    const B = kit.sampleTip.getWorldPosition(new THREE.Vector3()); B.y -= 0.16;
    corr.addScaledVector(B.clone().sub(bottle.getWorldPosition(new THREE.Vector3())), 0.5).clampLength(0, 0.05);
    const palma = B.sub(ctrl.inHand.clone().applyQuaternion(op.root.getWorldQuaternion(reachQ)));
    const ombro = op.hazmat.bones.mixamorigLeftArm.getWorldPosition(new THREE.Vector3());
    bottleHold.at.copy(palma).addScaledVector(palma.clone().sub(ombro).normalize(), -0.07).add(corr);
  }
  function syncCarry(w) {
    let want = w.carrying === 'hose' && w.hose === 'truck' ? 'hoseEnd' : w.carrying;
    if (tethers.some(t => t.dropped && t.kind === want)) want = null;
    if (want === carrying) return;
    carrying = want;
    if (!carrying) ctrl.drop();
    else if (TWO_HANDS[carrying]) ctrl.carry(carryObject(carrying), TWO_HANDS[carrying].at, false, TWO_HANDS[carrying].hw);
    else if (HAND_HELD[carrying]) { ctrl.carry(carryObject(carrying), HAND_HELD[carrying], true); if (carrying === 'bottle') op.setHold(bottleHold); }
    else ctrl.carry(carryObject(carrying));
  }
  const tethers = [];
  function makeTether({ id, kind, len, mat, radius, markColor, origin, endpoint, held, links = false }) {
    const t = { id, kind, len, dropped: false, mesh: null, at: null, side: 1, stretch: 0 };
    t.mark = P.group(P.box(0.07, 0.16, 0.06, new THREE.MeshStandardMaterial({ color: markColor }), { y: 0.08 }), P.box(0.1, 0.04, 0.08, MAT.galvanized, { y: 0.18 }));
    t.mark.visible = false; t.mark.scale.setScalar(1.8); scene.add(t.mark);
    t.target = world.targets.add(id, t.mark, { point: V(0, 0.12, 0), radius: 1.9 }); t.target.disabled = true;
    t.reset = () => { t.dropped = false; t.at = null; t.mark.visible = false; t.target.disabled = true; };
    const curva = links ? new THREE.CatmullRomCurve3() : new THREE.QuadraticBezierCurve3(), arco = links ? null : Array.from({ length: 25 }, () => new THREE.Vector3());
    t.ensure = () => {
      if (t.mesh) return;
      if (links) { t.mesh = P.makeLinkChain(Math.ceil(len / 0.037) + 20); t.moveu = createMoveu(); }
      else { t.tube = createTube(28, radius, 5); t.mesh = new THREE.Mesh(t.tube.geometry, mat); }
      t.mesh.visible = false; scene.add(t.mesh);
    };
    t.dispose = () => { if (t.mesh) { scene.remove(t.mesh); if (links) t.mesh.dispose(); else t.mesh.geometry.dispose(); t.mesh = null; } };
    t.sync = (w) => {
      const base = origin(), h = held(w);
      let to = null;
      if (h === 'hand') {
        const hand = ctrl.pos.clone().add(V(0, 1.0, 0));
        if (!t.dropped && hand.distanceTo(base) > len) {
          const dx = hand.x - base.x, dz = hand.z - base.z, d = Math.hypot(dx, dz) || 1;
          t.at = V(base.x + dx / d * len * 0.95, 0.04, base.z + dz / d * len * 0.95);
          t.side = Math.random() < 0.5 ? -1 : 1; t.dropped = true;
          t.mark.position.copy(t.at); t.mark.rotation.y = Math.random() * 6.28; t.mark.visible = true;
          t.target.point.set(t.at.x, 0.12, t.at.z); t.target.disabled = false;
          syncCarry(w);
        }
        to = t.dropped ? t.at.clone() : ctrl.handPos();
      } else {
        if (t.dropped) t.reset();
        if (h) to = h;
      }
      if (!to) { if (t.mesh) t.mesh.visible = false; t.rope?.invalidate(); return; }
      const d = base.distanceTo(to);
      t.stretch = Math.min(1, d / len);
      const sag = Math.sqrt(Math.max(0, 3 * d * (len - d) / 8));
      const mid = base.clone().lerp(to, 0.5); mid.y = Math.max(0.03, Math.min(base.y, to.y) - 2 * Math.min(sag, 1.6));
      if (t.dropped) { const px = -(to.z - base.z) / d, pz = (to.x - base.x) / d; mid.x += px * t.side * 1.3; mid.z += pz * t.side * 1.3; mid.y = 0.03; }
      t.ensure();
      if (links) {
        t.rope ||= createRope({ n: 48, radius: 0.02, colliders: world.colliders || [], dynamic: () => ctx.dynamicColliders || [], player: () => ({ type: 'circle', cx: ctrl.pos.x, cz: ctrl.pos.z, r: 0.4, h: 1.75, y0: 0 }) });
        const now = performance.now(), dtRope = Math.min(0.05, (now - (t.lastT || now)) / 1000 || 1 / 60); t.lastT = now;
        const pts = t.rope.step(dtRope, base, to, Math.min(len, d * 1.01 + 0.25));
        if (t.moveu(pts)) { curva.points = pts; curva.needsUpdate = true; t.mesh.setCurve(curva); }
      } else {
        curva.v0.copy(base); curva.v1.copy(mid); curva.v2.copy(to);
        arco.forEach((p, i) => { curva.getPoint(i / 24, p); if (p.y < 0.025) p.y = 0.025; });
        t.tube.set(arco);
      }
      t.mesh.visible = true;
    };
    tethers.push(t);
    return t;
  }
  const cableT = makeTether({
    id: 'ground.cableDrop', kind: 'cable', len: 9, radius: 0.012, markColor: '#c41e24', mat: new THREE.MeshStandardMaterial({ color: '#2e8b45', roughness: 0.6 }),
    origin: () => world.targets.get('ground.reel').point,
    held: w => (w.ground === 'carried' ? 'hand' : w.ground === 'clamped' && ctx.truck ? flow.targetPoint('truck.ground') : null),
  });
  const chainT = makeTether({
    id: 'chain.drop', kind: 'chain', len: 15, radius: 0.018, markColor: '#f2c200', mat: MAT.chainZebra, links: true,
    origin: () => world.targets.get('chain.postA').point,
    held: w => (w.carrying === 'chain' ? 'hand' : null),
  });
  flow.chainPts = () => chainT.rope?.pts || null;
  flow.dropped = id => tethers.some(t => t.dropped && (!id || t.id === id));
  const PICK_GRAB = 0.85;
  let picking = false;
  flow.tetherPick = id => {
    const t = tethers.find(x => x.id === id);
    if (!t || picking) return;
    picking = true; ctrl.busy(true);
    const round = flow.round;
    op.playAction('Pickup');
    flow.wait(PICK_GRAB).then(() => { t.reset(); syncCarry(session.world); return flow.wait(0.9); }).then(() => { if (round === flow.round && !flow.goActive) ctrl.busy(false); picking = false; });
  };
  const syncCable = w => {
    cableT.sync(w); chainT.sync(w);
    world.props.chainCoil.scale.setScalar(w.chain ? 0.4 : w.carrying === 'chain' ? Math.max(0.4, 1 - chainT.stretch) : 1);
  };
  flow.hose = createHose(scene);
  function hoseEnds() {
    const k = flow.truckKit();
    const lp = world.lines[session.line].parts;
    const tOut = k ? k.cam.group.getWorldPosition(V(0, 0, 0)) : null;
    const pIn = lp.inlet.group.getWorldPosition(V(0, 0, 0));
    return { tOut, pIn };
  }
  function syncLineAndHose(w) {
    const ti = session.taskIndex, si = session.stepIndex;
    const k = flow.truckKit();
    if (k) {
      const n = w.hoseTruck === 'none' ? 0 : TASKS[ti]?.id === 15 ? (si >= 2 ? 1 : 0) + (si >= 3 ? 1 : 0) : 2;
      k.cam.parts.levers.forEach((l, i) => (l.rotation.y = i < n ? 0 : (i ? -0.9 : 0.9)));
      k.cap.parts.cap.rotation.z = 0; k.cap.parts.cap.position.z = 0;
    }
    for (const L of ['TQ01', 'TQ02']) {
      const lp = world.lines[L].parts, mine = L === session.line;
      const n = !mine || w.hosePump === 'none' ? 0 : TASKS[ti]?.id === 16 && si < 2 ? 0 : 2;
      lp.inlet.parts.levers.forEach((l, i) => (l.rotation.y = i < n ? 0 : (i ? -0.9 : 0.9)));
      lp.inlet.parts.pin.visible = mine && w.hosePump === 'locked';
      lp.cap.group.visible = !mine || !!w.pumpCap;
      lp.cap.parts.cap.rotation.z = 0; lp.cap.parts.cap.position.z = 0;
      for (const which of ['rec', 'suc']) {
        const v = lp[which], open = mine && !!w[which];
        v.parts.wheel.rotation.y = open ? -Math.PI * 4 : 0;
        v.parts.stem.position.y = (v.parts.stem.userData.y0 ??= v.parts.stem.position.y) + (open ? 0.05 : 0);
      }
      lp.drain.parts.lever.rotation.y = mine && w.drainOpen ? -Math.PI / 2 : 0;
      const pool = lp.pit.pool;
      if (mine && w.drainOpen) pool.userData.seen = true;
      if (!mine || w.rec || !w.sampleTaken) pool.userData.seen = false;
      pool.visible = !!pool.userData.seen;
    }
    const cur = session.currentStep()?.target;
    const T_ = id => world.targets.get(id);
    const pair = (capId, outId, capOn) => {
      const useCap = cur === capId ? true : cur === outId ? false : capOn;
      if (T_(outId)) T_(outId).disabled = useCap;
      if (T_(capId)) T_(capId).disabled = !useCap;
    };
    pair('truck.cap', 'truck.outlet', !!w.truckCap);
    for (const L of ['TQ01', 'TQ02']) pair(`${L}.pumpCap`, `${L}.inlet`, L === session.line ? !!w.pumpCap : true);
    Pp().coil.visible = w.hose === 'rack';
    updateHose(w);
  }
  const Pp = () => world.props;
  function updateHose(w) {
    const { tOut, pIn } = hoseEnds();
    const hands = ctrl.handPos().add(V(0, -0.05, 0));
    const back = ctx.truck ? V(-Math.sin(ctx.truck.driver.tyaw), 0, -Math.cos(ctx.truck.driver.tyaw)) : V(0, 0, 1);
    if (w.hose === 'truck' && tOut) flow.hose.set(tOut, hands, { dirA: back });
    else if (w.hose === 'both' && tOut) flow.hose.set(tOut, pIn, { dirA: back, dirB: V(0, 0, 1) });
    else if (w.hose === 'pump') flow.hose.set(pIn, pIn.clone().add(V(0.6, -0.36, 2.4)), { dirB: V(0, 0, 1), dirA: V(0, 0, 1) });
    else flow.hose.hide();
  }
  function sync(w = session.world) {
    op.setOutfit(w.epi);
    op.setProtetor(!!w.protetor);
    hud.setEPI(w.epi);
    hud.vignette(w.epi >= 4);
    const Pp = world.props;
    Pp.chainLine.visible = !!w.chain;
    Pp.chainCoil.visible = true;
    Pp.cones.forEach(c => (c.visible = !!w.sign));
    Pp.signBoard.material.map = w.sign ? Pp.signTexOn : Pp.signTexOff; Pp.signBoard.material.needsUpdate = true;
    Pp.monitor.setOk(w.ground === 'clamped');
    Pp.reel.parts.clamp.visible = Pp.reel.parts.tail.visible = !(w.ground === 'carried' || w.ground === 'clamped');
    Pp.lockbox.parts.key.visible = !!w.keyLocked;
    Pp.lockbox.parts.lock.visible = !!w.keyLocked;
    if (!w.lockerOpen) Pp.door.rotation.y = 0;
    const ids = ['epi.suit', 'epi.boots', 'epi.gloves', 'epi.mask', 'epi.hood'];
    ids.forEach((id, i) => (Pp.epiParts[id].visible = w.epi <= i));
    const used = (w.chockL ? 1 : 0) + (w.chockR ? 1 : 0) + (w.carrying === 'chock' ? 1 : 0);
    Pp.rackChocks.forEach((c, i) => (c.visible = i >= used));
    Pp.spareBottle.group.visible = w.carrying !== 'bottle' && !w.sampleTaken;
    for (const L of ['TQ01', 'TQ02']) {
      world.setTankLevel(L, w.level[L]);
      const on = L === session.line && w.pumpOn;
      Pp.panel.setLamp(L, on);
      world.lines[L].parts.gauge.setValue(on && w.rec && w.suc ? 2.0 : 0);
    }
    ctx.truck?.sync(w);
    if (!flow.goActive && flow.phase === 'play') {
      const eng = !!ctx.truck && !w.engineOff;
      if (!!flow.engineOn !== eng) flow.truckEngine(eng);
      flow.audioLoop('pump', !!w.pumpOn);
    }
    syncCarry(w);
    if (carryCache.bottle) carryCache.bottle.userData.parts.cap.visible = !(session.task()?.id === 10 && ['fill', 'label'].includes(session.currentStep()?.id));
    const fio = flow.truckKit()?.sampleFio; if (fio) fio.visible = false;
    syncCable(w);
    syncLineAndHose(w);
    flow.onSync?.(w);
  }
  flow.sync = sync;
  flow.snapshot = createSnapshot(session, sync);

  function refreshTask(showHint) {
    if (session.finished) return;
    hud.setTask(TASKS[session.taskIndex], session.taskIndex, TASKS.length, session.steps(), session.stepIndex, { showHint });
  }
  session.on('taskStart', () => { refreshTask(true); sync(); });
  session.on('stepDone', () => { hud.setSteps(session.steps(), session.stepIndex); sync(); });
  session.on('taskComplete', () => hud.setScore(session.score()));

  const { spawnTruck, truckArrive } = installTruckFlow(flow, ctx, { hud, session, sync, world });
  installChuveiro(flow, ctx, { hud, session, sync, world, ctrl, rig });

  session.on('gameOver', res => { flow.goPromise = handleGameOver(res); });
  async function handleGameOver(res) {
    flow.goActive = true;
    flow.dropCarried();
    hud.prompt(null);
    ctrl.lock();
    ctx.audio?.stopAll?.();
    flow.engineOn = false;
    const fatalEpi = res.reason === 'noEPIacid' && res.missing ? T.EPI_EFFECT_PRIORITY.find(p => res.missing.includes(p)) : null;
    const defectLine = res.reason === 'epiDefect' ? T.EPI_DEFECT_LINE[res.missing?.[0]] : null;
    const line = T.fill(defectLine || (fatalEpi ? T.EPI_DEATH_LINE[fatalEpi] : T.SUPERVISOR[res.reason][Math.floor(Math.random() * T.SUPERVISOR[res.reason].length)]), { nome: flow.name, produto: session.truck.nome });
    flow.lastGameOver = { ...res, line, shown: false };
    flow.disasterRunning = true;
    if (res.reason === 'noInvoice') await flow.say('valdemar', T.SUPERVISOR_SEM_NOTA, 'angry');
    if (res.fatal) hud.show(false);
    try { await (flow.disaster?.(res) ?? flow.wait(0.6)); } catch (e) { console.warn('desastre', e); }
    flow.disasterRunning = false;
    ctx.audio?.play(res.fatal ? 'dead' : 'gameover');
    const semTela = !res.fatal && !res.full;
    if (!semTela) {
      const shown = screens.showGameOver({ fatal: res.fatal, reasonText: T.REASON_TEXT[res.reason] + (res.urgencia ? T.CHUVEIRO.naoChegou : ''), line, face: portrait('valdemar', 'angry'), who: WHO.valdemar.name, title: res.retryTask ? AVISOS.tenteDeNovo : null });
      flow.lastGameOver.shown = true;
      await shown;
      screens.hideGameOver();
    }
    flow.fx.stopAll?.();
    if (res.full) session.restartFull();
    else {
      flow.cleanRound(); session.resetTask();
      if (res.fatal) voltarAoSpawn();
    }
    hud.setScore(session.score());
    hud.show(true);
    ctrl.unlock();
    flow.goActive = false;
    if (ctrl.mode === 'top' && ctrl.platform === ctrl.ladders.find(l => l.id === 'truck')?.upper) session.jaEmCima();
    sync();
    if (semTela) {
      hud.toast(T.REASON_TEXT[res.reason], 3500);
      flow.say('valdemar', line, 'angry');
    }
  }
  flow.retry = () => screens.resolveGameOver();
  Object.defineProperty(flow, 'lastActTarget', { get: () => flow.interaction?.lastTarget || null });
  flow.disaster = res => (flow.fx.playDisaster ? flow.fx.playDisaster(res, flow) : flow.wait(0.6));

  function voltarAoSpawn() {
    ctrl.place(world.spawn.pos, world.spawn.yaw);
    rig.yaw = world.spawn.yaw; rig.snap();
  }
  flow.restartWorld = () => {
    hud.hideSub(); hud.alert(null); hud.doc(null);
    flow.clockOn = false;
    clearLoose(); ctrl.drop(); carrying = null;
    voltarAoSpawn();
    spawnTruck(session.truck);
    if (session.voltou) session.truck.driverName = flow.motoristaAceito;
    sync();
    truckArrive({ fast: flow.fastArrive || !!session.voltou });
  };

  async function greetDriver() {
    const round = flow.round;
    await flow.say('operador', T.CONVERSA.bomDia, 'neutral');
    if (round !== flow.round) return null;
    if (flow.driverAngry) {
      await flow.say('jurandir', T.CONVERSA.bravo, 'angry');
      if (round !== flow.round) return null;
      await flow.say('jurandir', T.CONVERSA.portariaBravo, 'angry');
    } else await flow.say('jurandir', T.CONVERSA.portariaBom, 'happy');
    if (round !== flow.round) return null;
    flow.driverAngry = false;
    if (flow.forceChoice) return flow.forceChoice === 'trust' ? 'trust' : 'ask';
    const i = await hud.choice(T.CONVERSA.pergunta, [T.CONVERSA.nao, T.CONVERSA.sim], input);
    return i < 0 ? null : i === 1 ? 'ask' : 'trust';
  }
  const interaction = createInteraction({
    session, targets: world.targets, ctrl, rig, hud, input,
    animate: async (step, target, res) => { if (res?.swapped) await flow.epiSwap(res); else await (stepAnim(step, res) || defaultAnim(flow)); },
    choose: async step => {
      if (step.piece) return flow.epiChoose(step);
      if (step.id.startsWith('docs')) return (flow.lastChoice = await greetDriver());
      if (step.id === 'comp') {
        if (flow.forceChoice) return flow.forceChoice === 'trust' ? 'trust' : 'open';
        const i = await hud.choice(T.COMPARTIMENTO.pergunta, [T.COMPARTIMENTO.abrir, T.COMPARTIMENTO.confiar], input);
        return i < 0 ? null : i === 0 ? 'open' : 'trust';
      }
      if (flow.forceChoice) return flow.forceChoice;
      const i = await hud.choice(AVISOS.perguntaMotorista, [AVISOS.respostaEntrar, session.world.noInvoiceSeen ? AVISOS.respostaSemNota : AVISOS.respostaRecusar], input);
      return i < 0 ? null : i === 0 ? 'accept' : 'reject';
    },
    onGameOver: () => flow.goPromise,
    onNotYet: res => hud.toast(res.message),
    onHoldProgress: (step, f, p) => HOLD_FX[`${session.task().id}.${step.id}`]?.(flow, p),
    onHoldStop: () => { flow.audioStop('hiss'); flow.audioStop('valve'); const fio = flow.truckKit()?.sampleFio; if (fio) fio.visible = false; },
    onMash: () => flow.sfx('wrench'),
    hint: () => tethers.find(t => t.dropped)?.id || null,
    isDrop: id => tethers.some(t => t.id === id),
    blocked: id => (id === 'truck.ground' && cableT.dropped) || (id === 'chain.postB' && chainT.dropped),
    onDropPick: id => flow.tetherPick(id),
  });
  flow.interaction = interaction;
  let lastStepTask = 0;
  session.on('stepDone', e => {
    lastStepTask = e.task;
    const st = TASKS[e.task]?.steps.find(x => x.id === e.step);
    if (st?.mode === 'auto') STEP_ANIMS[`${TASKS[e.task].id}.${e.step}`]?.(flow);
  });
  function stepAnim(step, res) {
    if (!step) return null;
    const f = STEP_ANIMS[`${TASKS[lastStepTask].id}.${step.id}`];
    return f ? f(flow, res) : null;
  }
  interaction.onHoldProgress = null;

  flow.start = async ({ tutorial = false, intro = true, fastArrive = false, clockIn = intro } = {}) => {
    flow.fastArrive = fastArrive;
    shift = createShift(ctx, flow, { onClockedIn: startWork });
    shift.reset();
    flow.shift = shift;
    flow.valdemar = createValdemar(ctx.assets.workerGltf);
    scene.add(flow.valdemar.root);
    flow.valdemar.root.visible = false;
    const vSit = createSitter(flow.valdemar, { arms: 0.45 });
    let vSeated = false;
    flow.actors.add({ update: dt => { vSit.restore(); flow.valdemar.tick(dt); if (vSeated) vSit.apply(1); } });
    flow.valdemarSeat = on => {
      vSeated = on;
      if (!on) return;
      const r = flow.valdemar.root;
      r.position.set(11.35, 0.05 - 0.36, 14.2); r.rotation.y = Math.PI; r.visible = true;
      flow.valdemar.playBase('Idle');
    };
    flow.valdemarSeat(true);
    if (!clockIn) spawnTruck(session.truck);
    for (const k of ['chain', 'chock', 'key', 'cable', 'bottle', 'hose', 'hoseEnd', 'tray']) carryObject(k);
    hud.setScore(0);
    sync();
    ctx.op.setCracha({ nome: flow.name, foto: ctx.op.crachaFoto || photoForBadge(ctx) });
    ctx.op.crachaTex.anisotropy = ctx.gfx.renderer.capabilities.getMaxAnisotropy();
    input.allowLock(!(tutorial || intro));
    if (tutorial) {
      flow.phase = 'tutorial';
      ctx.playing = false;
      hud.show(false);
      const au = ctx.audio, sfxVol = au?.volume;
      au?.stopAll?.(); au?.setVolume?.(0);
      try { await playTutorial(ctx, flow); } finally { au?.setVolume?.(sfxVol ?? 0.9); }
      if (flow.disposed) return;
    }
    ctx.music?.stop(1.5);
    if (intro) {
      flow.phase = 'intro';
      ctx.playing = false;
      await playIntro(ctx, flow);
    } else {
      op.root.visible = true;
    }
    flow.phase = 'play';
    document.getElementById('match-menu').hidden = !(isTouchDevice() || document.getElementById('t-act'));
    input.allowLock(true);
    ctx.playing = true;
    hud.show(true);
    if (clockIn) shift.begin();
    else { flow.workStart = flow.time; refreshTask(true); truckArrive({ fast: fastArrive }); }
  };

  let shift = null;
  function startWork() {
    flow.workStart = flow.time;
    spawnTruck(session.truck);
    refreshTask(true);
    truckArrive({ fast: flow.fastArrive });
  }

  ctrl.onLadderBlocked = () => { if (flow.time - (flow._maosT ?? -9) > 2.5) { flow._maosT = flow.time; flow.toast(AVISOS.maosOcupadas); } };
  ctrl.onLadder = (where, l) => {
    if (l?.id !== 'truck') return;
    const st = session.currentStep();
    if (st?.mode !== 'ladder') return;
    if ((st.id === 'up' && where === 'top') || (st.id === 'down' && where === 'bottom')) session.act('truck.ladder', 'ladder');
  };
  session.on('leak', () => { flow.sfx('alarm'); flow.fx.leak?.(true, flow.targetPoint(session.world.leak.at)); });
  session.on('stepDone', e => { if (e.leak && e.step === 'lkTight') flow.fx.leak?.(false); });
  session.on('leakFixed', () => { hud.alert(null); flow.fx.leak?.(false); flow.toast(AVISOS.vazamentoContido); });

  footBus.on = ({ who, sup }) => {
    if (!ctx.playing || flow.paused) return;
    for (let o = who; o; o = o.parent) if (!o.visible) return;
    const mine = who === ctx.op.root;
    const p = mine ? ctrl.pos : who.getWorldPosition(new THREE.Vector3());
    const inBay = Math.abs(p.x) < 7.6 && p.z > -17 && p.z < 13;
    const sump = world.targets.get('sump')?.point;
    const wet = (sump && Math.hypot(p.x - sump.x, p.z - sump.z) < 1.0) || flow.fx.puddles?.some(q => Math.hypot(p.x - q.m.position.x, p.z - q.m.position.z) < q.m.scale.x);
    const surface = mine && ctrl.mode === 'ladder' && sup !== 'ground' ? 'metal' : wet ? 'puddle' : inBay ? 'concrete' : 'cobble';
    if (mine) ctx.audio?.play('step', { surface, boots: session.world.epi >= 2, vol: 0.55 });
    else ctx.audio?.play('step', { surface, at: p, vol: 0.45 });
  };
  flow.time = 0;
  flow.update = dt => {
    syncLoose();
    if (flow._docKey && !flow.paused && input.take('KeyE')) flow._docKey();
    if (flow.goActive && screens.gameOverVisible() && input.take('KeyE')) screens.resolveGameOver();
    if ((flow.phase === 'intro' || flow.phase === 'tutorial') && input.take('Space')) flow.onNext?.();
    if (flow.paused) return;
    if (!flow.goActive) hud.tick();
    flow.time += dt;
    for (const t of flow.timers.slice()) { t.t -= dt; if (t.t <= 0) { flow.timers.splice(flow.timers.indexOf(t), 1); t.res(); } }
    for (const tw of flow.tweens.slice()) {
      tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(k);
      if (k >= 1) { flow.tweens.splice(flow.tweens.indexOf(tw), 1); tw.res(); }
    }
    for (const a of flow.actors) a.update(dt);
    sampleReach(dt);
    flow.cineHook?.();
    if (flow.phase !== 'play') return;
      if (shift?.free) { shift.update(dt); return; }
    if ((flow.clockOn || session.urgencia) && !flow.goActive && !flow.reading) session.tick(dt);
    interaction.update(dt);
    syncCable(session.world);
    if (!session.finished) hud.setTimer(flow.clockOn ? session.timeLeft() : session.effectiveTime(session.taskIndex), session.effectiveTime(session.taskIndex));
    const L = session.line, w = session.world, lvl = w.level[L];
    hud.setTankLevel(L === 'TQ01' ? 'TQ-01' : 'TQ-02', lvl, session.task()?.id >= 17 && session.task()?.id <= 21);
    if (w.pumpOn) world.setTankLevel(L, lvl);
    if (w.hose === 'truck') updateHose(w);
    flow.hose.flow(w.hose === 'both' && w.bottomOpen && w.suc && w.rec, dt);
    const urg = session.urgencia;
    if (urg) { hud.alert(urg.banho ? T.CHUVEIRO.banho : T.fill(T.CHUVEIRO.alerta, { segundos: Math.ceil(urg.left) })); flow.audioLoop('alarm', true); }
    else if (w.leak.active && w.leak.tight) hud.alert(AVISOS.reabraERelique);
    else if (w.leak.active) hud.alert(T.fill(AVISOS.vazamento, { segundos: Math.ceil(w.leak.left) }));
    else if (lvl >= 85 && w.bottomOpen && !session.halted) { hud.alert(T.fill(AVISOS.nivelAlto, { nivel: Math.round(lvl) })); flow.audioLoop('alarm', true); }
    else if (flow._alarmOn) { hud.alert(null); }
    flow._alarmOn = (lvl >= 85 && w.bottomOpen) || !!urg;
    if (!flow._alarmOn) flow.audioLoop('alarm', false);
    if (flow.clockOn && !flow.lateDone && session.taskIndex === 0 && ctx.truck && !ctx.truck.parked && flow.time - flow.arrivedAt > 15) {
      const cab = flow.targetPoint('truck.cab');
      flow.lateDone = true;
      if (Math.hypot(cab.x - ctrl.pos.x, cab.z - ctrl.pos.z) > 6 && !session.world.panelRead) { ctx.audio?.play('honk', { at: ctx.truck?.driver.R, carry: true }); flow.say('jurandir', T.DRIVER.late, 'angry'); flow.driverAngry = true; }
    }
  };

  const menuBtn = document.getElementById('match-menu');
  menuBtn.onclick = () => flow.pause(true);

  flow.pause = on => {
    if (flow.phase !== 'play' || flow.goActive) on = false;
    flow.paused = on;
    interaction.pause(on);
    if (on) { flow.audioStop('hiss'); flow.audioStop('valve'); }
    ctx.audio?.pause?.(on);
    document.getElementById('pause').hidden = !on;
    if (on) input.releaseLock();
    else input.clearPressed();
  };
  flow.onLockLost = () => { if (ctx.playing && !session.finished && flow.phase === 'play') flow.pause(true); };
  input.on('lockLost', flow.onLockLost);
  document.getElementById('btn-resume').onclick = () => { flow.pause(false); try { ctx.gfx.renderer.domElement.requestPointerLock(); } catch {} };
  screens.fillHowTo(T.TUTORIAL_CAPTIONS);
  const howBtn = document.getElementById('btn-howto'), howBox = document.querySelector('#pause .howto');
  howBox.hidden = true; howBtn.setAttribute('aria-expanded', 'false');
  howBtn.onclick = () => { howBox.hidden = !howBox.hidden; howBtn.setAttribute('aria-expanded', String(!howBox.hidden)); };
  document.getElementById('btn-menu').onclick = () => { flow.pause(false); flow.onMenu?.(); };

  flow.dispose = () => {
    if (flow.disposed) return;
    flow.disposed = true;
    input.allowLock(true);
    shift?.reset();
    hud.cancelChoice();
    flow.matchNo++; flow.round++;
    flow.phase = 'disposed';
    flow.timers.length = 0; flow.tweens.length = 0;
    flow.cineHook = null; flow.onNext = null; flow.frozen = false; ctx.cine = null;
    flow.fx.stopAll?.();
    ctx.audio?.stopAll?.();
    input.off?.('lockLost', flow.onLockLost);
    ctrl.drop(); carrying = null;
    try { sync(initialWorld()); } catch (e) { console.warn('sync inicial', e); }
    ctx.truck?.dispose(); ctx.truck = null;
    const sobra = new THREE.Group();
    for (const o of [flow.valdemar?.root, ...(flow.introObjects || []), ...tethers.map(t => t.mark), ...Object.values(carryCache)]) if (o) sobra.add(o);
    flow.actors.clear();
    flow.hose.dispose();
    for (const t of tethers) { t.dispose(); t.reset(); }
    liberar(ctx, sobra);
    world.targets.setGlow(null);
    hud.show(false); hud.hideSub(); hud.alert(null); hud.doc(null); hud.prompt(null); hud.caption(null);
    screens.hideGameOver();
    for (const id of ['pause', 'tutorial', 'intro-skip', 'match-menu']) document.getElementById(id).hidden = true;
    ctx.audio?.pause?.(false);
    op.setOutfit(0); op.setProtetor(false); op.stopAll(); op.playBase('Idle');
    flow.interaction?.reset();
    rig.release(); world.targets.setFocus(null);
    ctrl.unlock(); ctrl.place(world.spawn.pos, world.spawn.yaw);
    ctx.playing = false;
    if (ctx.flow === flow) ctx.flow = null;
  };

  flow.jumpTo = i => {
    if (shift?.free) { shift.reset(); startWork(); }
    let guard = 0;
    while (session.taskIndex < i && !session.finished && guard++ < 500) {
      const st = session.currentStep();
      if (st.mode === 'auto') session.tick(0.5);
      else session.act(st.target, st.mode, st.mode === 'choice' ? 'accept' : undefined);
    }
    if (session.taskIndex >= 1 && ctx.truck) { ctx.truck.driver.route = null; ctx.truck.park(world.truckSlot); }
    flow.clockOn = true;
    refreshTask(false);
    sync();
  };
  return flow;
}

export { EPI_PIECES };
