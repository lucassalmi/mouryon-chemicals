import * as THREE from 'three';
import { cartaoCracha } from '../actors/decal.js';
import { AVISOS, PONTO, SUPERVISOR_PONTO } from '../textos.js';
import { TURNO, hhmm } from '../logic/turno.js';

const REACH = 1.5;

export function createShift(ctx, flow, { onClockedIn }) {
  const { world, ctrl, op, rig, input } = ctx;
  const hud = flow.hud;
  const clock = world.props.timeclock;
  const target = () => world.targets.get('timeclock');
  const shift = { free: false, punching: false, seconds: 0, warned: false, late: false };
  let badge = null;

  const removeBadge = () => { if (badge) { ctx.scene.remove(badge); badge.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); badge = null; } };

  shift.reset = () => {
    removeBadge();
    shift.free = false; shift.punching = false; shift.seconds = 0; shift.warned = false; shift.late = false;
    clock.show([PONTO.visorTitulo, PONTO.visorEspera]);
    clock.paper.visible = false;
    target().disabled = true;
  };

  shift.begin = () => {
    shift.free = true;
    target().disabled = false;
    hud.setCard({ stage: PONTO.etapa, title: PONTO.titulo, hint: PONTO.dica, step: PONTO.passo });
  };

  function near() {
    const t = target(), p = ctrl.pos;
    const dx = t.point.x - p.x, dz = t.point.z - p.z, d = Math.hypot(dx, dz);
    if (d > REACH || p.z < t.point.z) return false;
    return d < 0.4 || (dx * Math.sin(rig.yaw) + dz * Math.cos(rig.yaw)) / d > 0.5;
  }

  shift.animate = async (time = hhmm(0), stale = () => !!flow.disposed, late = false) => {
    const t = target();
    op.playAction('Interact', { speed: 0.8 });
    ctx.cine = { pos: t.point.clone().add(new THREE.Vector3(0.75, 0.12, 0.55)), look: t.point.clone().add(new THREE.Vector3(0, -0.05, 0)), smooth: 7 };
    badge = cartaoCracha(op.crachaTex);
    ctx.scene.add(badge);
    const from = op.root.position.clone().add(new THREE.Vector3(0, 1.05, -0.2)), to = clock.reader.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, 0.03));
    badge.position.copy(from);
    await flow.tween(k => badge?.position.lerpVectors(from, to, k), 0.6);
    if (stale()) return;
    flow.sfx('beep');
    clock.show([PONTO.visorOk, flow.name, PONTO.visorCargo, time], late ? PONTO.visorAtraso : null);
    await flow.wait(0.6);
    removeBadge();
    clock.paper.visible = true;
    flow.sfx('printer');
    await flow.tween(k => { clock.paper.scale.y = 0.05 + 0.95 * k; }, 0.8);
    await flow.wait(0.8);
  };

  async function punch() {
    const t = target(), match = flow.matchNo;
    const stale = () => match !== flow.matchNo || flow.disposed;
    shift.punching = true;
    hud.prompt(null);
    world.targets.setGlow(null);
    ctrl.busy(true);
    await ctrl.alignTo(t.anchor, t.point);
    if (stale()) return;
    const time = hhmm(shift.seconds);
    await shift.animate(time, stale, shift.seconds >= TURNO.ATRASO_SEG);
    if (stale()) return;
    ctx.cine = null;
    rig.snap();
    ctrl.busy(false);
    flow.toast(AVISOS.pontoBatido.replace('{hora}', time));
    shift.free = false; shift.punching = false;
    target().disabled = true;
    input.take('KeyE');
    flow.say('valdemar', SUPERVISOR_PONTO.entrando, 'neutral');
    onClockedIn();
  }

  shift.update = dt => {
    if (!shift.punching) {
      shift.seconds += dt;
      if (!shift.warned && shift.seconds >= TURNO.AVISO_SEG) { shift.warned = true; flow.say('valdemar', SUPERVISOR_PONTO.lembrete, 'neutral'); }
      if (!shift.late && shift.seconds >= TURNO.ATRASO_SEG) { shift.late = true; flow.say('valdemar', SUPERVISOR_PONTO.atrasado, 'angry'); }
    }
    hud.setShiftClock(hhmm(shift.seconds), Math.max(0, 1 - shift.seconds / TURNO.ATRASO_SEG));
    if (shift.punching) { input.take('KeyE'); return; }
    world.targets.setGlow('timeclock', 'current');
    const can = ctrl.mode === 'walk' && near();
    hud.prompt(can ? { text: PONTO.acao, kind: 'current', at: world.targets.get('timeclock').point } : null);
    if (input.take('KeyE') && can) punch();
  };

  return shift;
}
