import * as THREE from 'three';
import * as T from '../logic/text.js';

export function installChuveiro(flow, ctx, { hud, session, sync, world, ctrl, rig }) {
  let ativo = false;
  session.on('urgencia', ({ reason }) => {
    ativo = true;
    ctx.op.playAction('HitRecieve', { speed: 1.2 });
    flow.fx.acidente?.(reason, flow);
    flow.say('valdemar', T.fill(T.CHUVEIRO.radio, { nome: flow.name }), 'angry');
  });
  session.on('chuveiro', async () => {
    const round = flow.round;
    const sob = world.props.shower.group.localToWorld(new THREE.Vector3(0, 0, 0.5));
    sob.y = ctrl.groundY(sob.x, sob.z);
    const yaw = Math.PI / 2;
    ctrl.place(sob, yaw);
    rig.yaw = yaw; rig.snap();
    ctrl.lock();
    flow.fx.shower?.(true);
    await flow.wait(4);
    if (round !== flow.round || !session.urgencia?.banho) return;
    flow.fx.shower?.(false);
    flow.fx.stopAll?.();
    ctrl.place(sob, yaw);
    const w = session.world;
    if (w.leak.active && !w.leak.tight) flow.fx.leak?.(true, flow.targetPoint(w.leak.at));
    ativo = false;
    session.fimDoBanho();
    hud.alert(null);
    sync();
    flow.say('valdemar', T.CHUVEIRO.ok, 'neutral');
  });
  const limpa = () => {
    if (!ativo) return;
    ativo = false;
    flow.fx.stopAll?.();
    hud.alert(null);
  };
  session.on('restart', limpa);
  session.on('taskStart', e => { if (e.reset) limpa(); });
}
