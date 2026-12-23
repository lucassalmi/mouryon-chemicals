import * as T from '../logic/text.js';
import { createBag } from '../logic/lottery.js';
import { createTruckActor } from './truckActor.js';
import { createNPC } from '../actors/npcs.js';
import { createSitter } from '../actors/operator.js';

export function installTruckFlow(flow, ctx, k) {
  const { hud, session, sync, world } = k;
  function spawnTruck(product) {
    ctx.truck?.dispose();
    for (const a of flow.actors) if (a.owner) flow.actors.delete(a);
    const tr = createTruckActor(ctx, product);
    ctx.truck = tr;
    if (session.truck) session.truck.driverName = null;
    flow.truckReady = false;
    const drv = createNPC(ctx.assets.workerGltf, { Worker_Yellow: '#3c6ea6', Worker_Vest: '#ff7a1a', Grey: '#141414', Brown: '#2a3550', Brown2: '#1f2a44', LightBrown: '#222' });
    for (const { mesh, mat } of drv.mats.Worker_Yellow || []) if (/Head/.test(mesh.name + mesh.parent?.name)) mat.color.set('#f2c200');
    drv.root.position.set(0.62, 0.8, 3.9);
    drv.root.scale.setScalar(0.95);
    tr.truck.tractor.add(drv.root);
    drv.playBase('Idle');
    tr.driverNpc = drv;
    const vol = tr.truck.volante;
    const sit = createSitter(drv, { wheel: { obj: vol.volante, rim: vol.rim, ang: [0, Math.PI] } });
    flow.actors.add({ update: dt => { sit.restore(); drv.tick(dt); sit.apply(1); }, owner: tr });
    tr.onHonk = () => {
      ctx.audio?.play('honk', { at: tr.driver.R, carry: true });
      if (!flow.honkLineDone && tr.driver.route?.name === 'reverseIn') { flow.honkLineDone = true; flow.say('jurandir', T.DRIVER.honkPlayer, 'angry'); }
    };
    sync();
    return tr;
  }
  async function truckArrive({ fast = false } = {}) {
    const tr = ctx.truck;
    const match = flow.matchNo;
    const stale = () => match !== flow.matchNo || tr !== ctx.truck || tr.recusada;
    flow.truckEngine(true);
    if (fast) tr.placeWaiting(world.truckWait);
    else if (!await tr.driver.drive('arrive')) return;
    if (stale()) return;
    for (let i = 0; i < 4; i++) {
      ctx.audio?.play('honk', { at: tr.driver.R, carry: true }); flow.honks = (flow.honks || 0) + 1;
      await flow.wait(0.55);
      if (stale()) return;
    }
    flow.clockOn = true;
    flow.arrivedAt = flow.time;
    flow.lateDone = false;
    flow.driverAngry = false;
    flow.truckReady = true;
  }
  flow.spawnTruck = spawnTruck;

  session.on('truckAccept', async () => {
    flow.motoristaAceito = session.truck?.driverName || null;
    const tr = ctx.truck;
    const match = flow.matchNo;
    await flow.wait(0.8);
    while (!flow.truckReady && !tr.parked && match === flow.matchNo && tr === ctx.truck) await flow.wait(0.2);
    if (match !== flow.matchNo || tr !== ctx.truck || tr.parked) return;
    flow.honkLineDone = false;
    await tr.driver.drive('reverseIn', world.truckSlot);
    if (match !== flow.matchNo || tr !== ctx.truck) return;
    tr.parked = true;
    flow.say('jurandir', T.DRIVER.parked, 'happy');
  });
  session.on('truckReject', async e => {
    const tr = ctx.truck;
    const match = flow.matchNo;
    tr?.retire();
    if (tr) tr.recusada = true;
    flow.truckReady = false;
    flow.lateDone = true;
    const lines = e?.noInvoice ? [T.DRIVER.semNotaRecusado] : T.DRIVER.wrongBay[(flow.bravoBag ||= createBag(T.DRIVER.wrongBay.length))()];
    const quem = e?.noInvoice ? 'jurandir' : 'motorista';
    const nome = flow.nomeDe(quem);
    flow.truckGone = (async () => {
      ctx.audio?.play('honk', { at: tr.driver.R, carry: true });
      for (const l of lines) flow.say(quem, l, 'angry', { nome, ritmo: 0.8 });
      await tr.driver.drive('goAway');
      if (match === flow.matchNo && ctx.truck === tr) {
        tr.dispose(); ctx.truck = null;
        flow.truckEngine(false);
      }
    })();
    await flow.truckGone;
  });
  session.on('truckSwap', async e => {
    const match = flow.matchNo;
    flow.clockOn = false;
    const fala = e.voltou === 'errada' ? 'voltouErrada' : e.voltou === 'semNota' ? 'voltouSemNota' : e.recusa >= 2 ? 'segunda' : 'primeira';
    flow.say('valdemar', T.RADIO_RECUSA[fala], 'neutral');
    if (flow.truckGone) await Promise.race([flow.truckGone, flow.wait(60)]);
    flow.truckGone = null;
    if (match !== flow.matchNo) return;
    spawnTruck(e.truck);
    await truckArrive({ fast: flow.fastArrive });
  });
  session.on('restart', () => { flow.matchNo++; flow.cleanRound(); flow.restartWorld(); });
  flow.finish = () => {
    if (flow.phase === 'ending') return;
    document.getElementById('match-menu').hidden = true;
    flow.workTime = flow.time - (flow.workStart ?? 0);
    flow.endLine = flow.say('valdemar', T.SUPERVISOR_END, 'happy');
    hud.prompt(null);
    flow.phase = 'ending';
    flow.onFinished?.(session);
  };
  session.on('finished', () => flow.finish());
  return { spawnTruck, truckArrive };
}
