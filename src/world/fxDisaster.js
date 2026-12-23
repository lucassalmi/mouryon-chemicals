import { AVISOS } from '../textos.js';
import { V, rnd, posOf } from './fxUtil.js';

export function installDisasterFx(fx, ctx, k) {
  const { boneP, launch, loop, op, spawn } = k;
  const corpo = pieces => { fx.bodyEffect(pieces); for (const e of fx.effects) e.halt = true; };

  fx.acidente = (reason, flow) => {
    const kit = ctx.truck?.truck.kit;
    if (reason === 'capPressurized' && kit) {
      const cap = kit.cap.parts.cap;
      const at = posOf(cap);
      launch(cap, at.clone().add(V(0, 0, 1)), { power: 6, up: 6, spin: 10 });
      fx.jet(at, V(0, 0.4, -1), { rate: 80, speed: 6, dur: 2 });
      fx.splash(at, 50, 1.3);
      loop('hiss', true);
      corpo('macacao');
    } else if (reason === 'bottomNoHose' && kit) {
      const at = posOf(kit.cam.group);
      kit.bottom.parts.lever.rotation.y = -Math.PI / 2;
      kit.sealBottom.visible = false;
      if (kit.cap.group.visible) launch(kit.cap.parts.cap, at.clone().add(V(0, 0, 1)), { power: 3, up: 2, spin: 6 });
      fx.jet(at, V(0, -0.3, -1), { rate: 90, speed: 3.5, spread: 0.3 });
      fx.puddle(at.clone().setY(0).add(V(0, 0, -1.2)), 3);
      corpo('botas');
    } else if (reason === 'uncoupleLive') {
      const at = flow.lastActTarget ? flow.targetPoint(flow.lastActTarget) : posOf(kit.cam.group);
      fx.jet(at, V(rnd(-0.3, 0.3), 0.6, 1), { rate: 90, speed: 6, dur: 2.5 });
      fx.splash(at, 60, 1.4);
      fx.puddle(at.clone().setY(0), 2.4);
      corpo(['macacao', 'luvas']);
    }
  };
  const olhar = (reason, flow) => {
    const kit = ctx.truck?.truck.kit;
    if (reason === 'uncoupleLive' && flow.lastActTarget) return flow.targetPoint(flow.lastActTarget);
    return kit ? posOf(reason === 'capPressurized' ? kit.cap.parts.cap : kit.cam.group) : null;
  };

  fx.playDisaster = async (res, flow) => {
    const tr = ctx.truck, kit = tr?.truck.kit;
    const W = flow.wait;
    const bay = ctx.world.props;
    const reason = res.reason;
    const visibleCones = () => bay.cones.filter(x => x.visible);
    if (res.urgencia) {
      corpo(['macacao', 'botas', 'luvas']);
      fx.focusBody('macacao');
      op().stopAll();
      op().playAction('Death', { hold: true, speed: 1.1 });
      await W(4);
    } else if (reason === 'wrongTruckFire' && kit) {
      const at = posOf(kit.sampleV);
      for (let i = 0; i < 30; i++) spawn('spark', at, { vel: V(rnd(-3, 3), rnd(1, 4), rnd(-3, 3)), life: 0.7, size: 0.12, grow: 0, gravity: 9, additive: true });
      const tank = tr.truck.trailer.getWorldPosition(V(0, 0, 0));
      fx.fire(V((at.x + tank.x) / 2, 0, (at.z + tank.z) / 2), 7);
      fx.wideShot(tank, 7, 2.3);
      op().playAction('HitRecieve', { speed: 1.2 });
      flow.hud.alert(AVISOS.fogo);
      await W(6);
      flow.hud.alert(null);
      const c = fx.truckBoom(tr) || tank;
      fx.explosion(c, { destroy: [bay.signStand, bay.postA, bay.postB, bay.chockRack, ...visibleCones(), kit.tray, kit.ladder] });
      fx.throwOperator(c, 7);
      await W(3);
    } else if ((reason === 'wrongTruckBoom' || reason === 'pressaoOculta') && kit) {
      const at = posOf(kit.sampleV);
      if (reason === 'pressaoOculta') loop('hiss', true);
      else fx.gasLeak(at, 0.8);
      fx.wideShot(tr.truck.trailer.getWorldPosition(V(0, 0, 0)), 11, 3.6);
      await W(0.8);
      loop('hiss', false);
      const c = fx.truckBoom(tr, { big: true }) || at;
      const cacos = bay.quebrarTelhado();
      fx.hide(bay.roof); fx.hide(bay.roofBeams);
      fx.explosion(c, { big: true, destroy: [...cacos, bay.tankGroups?.TQ01, bay.tankGroups?.TQ02, bay.signStand, bay.postA, bay.postB, bay.chockRack, bay.hoseRack, bay.sampleBox, bay.radio, ...visibleCones(), kit.tray, kit.ladder] });
      fx.crack(V(8.42, 2.0, -6.5), -Math.PI / 2, 3.6);
      fx.crack(V(-7.55, 1.6, -11), Math.PI / 2, 2.8);
      fx.fire(c, 6);
      fx.throwOperator(c, 9);
      await W(3.5);
    } else if (reason === 'wrongTruckToxic' && kit) {
      const at = posOf(kit.sampleV);
      fx.toxicCloud(at);
      fx.turnAway(at);
      fx.dryFace();
      fx.focusBody('rosto');
      await W(4);
    } else if (reason === 'noEPIacid' || reason === 'epiDefect') {
      const target = flow.lastActTarget ? flow.targetPoint(flow.lastActTarget) : boneP('WristR');
      fx.splash(target, 30, 0.6);
      fx.turnAway(target);
      const worst = fx.bodyEffect(res.missing || []);
      if (fx.effects.length > 1) { fx.focusBody('macacao'); await W(1.9); }
      fx.focusBody(worst || 'mascara');
      await W(fx.effects.length > 1 ? 2.6 : 4);
    } else if (['capPressurized', 'bottomNoHose', 'uncoupleLive'].includes(reason) && (kit || reason === 'uncoupleLive')) {
      const at = olhar(reason, flow), peca = { capPressurized: 'macacao', bottomNoHose: 'botas', uncoupleLive: 'luvas' }[reason];
      if (at) fx.turnAway(at);
      fx.acidente(reason, flow);
      for (const e of fx.effects) e.halt = false;
      fx.focusBody(peca);
      await W(4);
    } else {
      await W(0.6);
    }
  };
}
