import * as THREE from 'three';
import { buildBus } from '../world/bus.js';
import { OFFICE } from '../world/office.js';
import { createNPC } from '../actors/npcs.js';
import { INTRO, SUPERVISOR_INTRO } from '../logic/text.js';
import { holdPart } from './cutscene.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export async function playIntro(ctx, flow) {
  const swingDoor = async (door, to) => { const from = door.rotation.y; for (let k = 1; k <= 8; k++) { door.rotation.y = from + (to - from) * k / 8; await flow.wait(0.04); } };
  const { scene, assets, hud, op } = { ...ctx, hud: flow.hud };
  const bus = buildBus(assets.busGltf);
  scene.add(bus.root);
  bus.puff = (p, v) => ctx.fx?.exhaust(p, v);
  flow.actors.add(bus);
  flow.introObjects = [bus.root];
  const crew = [
    createNPC(assets.workerGltf, { Worker_Yellow: '#8a9299', Worker_Vest: '#6f777e', Brown: '#1f2b45', Brown2: '#18223a' }),
    createNPC(assets.casualGltf, { Red_Dark: '#3d5a80', LightBlue: '#1f2b45' }),
    createNPC(assets.workerGltf, { Worker_Yellow: '#8a9299', Worker_Vest: '#ff7a1a', Brown: '#1f2b45', Brown2: '#18223a' }),
    createNPC(assets.casualGltf, { Red_Dark: '#6b6b6b', LightBlue: '#2a2a2a' }),
  ];
  crew.forEach(n => { n.root.visible = false; scene.add(n.root); flow.actors.add({ update: dt => n.tick(dt) }); flow.introObjects.push(n.root); });
  const valdemar = flow.valdemar;
  valdemar.root.visible = false;
  flow.valdemarSeat(false);
  op.root.visible = false;
  ctx.cine = { pos: V(-60, 7, 28), look: V(-48, 2, 66), smooth: 3 };
  hud.show(true, true);
  const skipBtn = document.getElementById('intro-skip');
  skipBtn.onclick = () => flow.onNext?.();
  const pause = async () => {
    await holdPart(ctx, flow, () => (skipBtn.hidden = false), { freeze: false });
    skipBtn.hidden = true;
    hud.caption(null);
    flow.hud.hideSub();
  };
  ctx.world.props.officeDoor.rotation.y = 0;
  const au = ctx.audio, oldAt = au?.engineAt, oldSpeed = au?.engineSpeed;
  if (au) { au.engineAt = () => bus.root.position; au.engineSpeed = () => bus.speed || 0; au.engine(false); au.engineKind = 'bus'; au.engine(true); }
  flow.introEngineOff = () => { if (!au) return; au.engine(false); au.engineKind = 'truck'; au.engineAt = oldAt; au.engineSpeed = oldSpeed; };
  const toBay = () => {
    op.root.visible = true;
    ctx.ctrl.place(ctx.world.spawn.pos, Math.PI);
  };
  let crewOff = false;
  const end = () => {
    crewOff = true;
    ctx.world.props.officeDoor.rotation.y = 0;
    scene.remove(bus.root); flow.actors.delete(bus);
    flow.introEngineOff?.();
    hud.caption(null);
    flow.hud.hideSub();
    crew.forEach(n => scene.remove(n.root));
    ctx.cine = null;
    flow.cineHook = null; flow.onNext = null;
    ctx.rig.yaw = Math.PI; ctx.rig.snap();
  };

  hud.caption(INTRO.bus);
  bus.place(V(-48, 0, 72), Math.PI);
  flow.cineHook = () => { const p = bus.root.position; ctx.cine.look.set(p.x, 1.8, p.z); };
  await bus.drive([V(-48, 0, 72), V(-48, 0, 40)], 11);
  flow.cineHook = null;
  ctx.cine = { pos: V(-39.5, 2.1, 31.5), look: V(-45.5, 1.3, 41.5), smooth: 5 };
  const CREW_PATH = [V(-45.2, 0, 37.0), V(-44.6, 0, 44.5)];
  crew.forEach(async (n, i) => {
    await flow.wait(0.5 + i * 0.7);
    if (crewOff) return;
    bus.doorAt(n.root.position);
    n.root.visible = true;
    await n.walkTo(bus.doorAt(V(0, 0, 0), 0.6), 1.5);
    for (const p of CREW_PATH) await n.walkTo(p, 1.5);
    await n.walkTo(V(OFFICE.x, 0, OFFICE.z - 3.3), 1.5);
    if (i === 0) swingDoor(ctx.world.props.officeDoor, 1.7);
    await n.walkTo(V(OFFICE.x, 0, OFFICE.z - 1.0), 1.3);
    n.root.visible = false;
    if (i === crew.length - 1) swingDoor(ctx.world.props.officeDoor, 0);
  });
  await flow.wait(2.8);
  await pause();
  flow.cineHook = () => { const p = bus.root.position; ctx.cine.pos.set(p.x - 10, 4.5, p.z + 9); ctx.cine.look.set(p.x + 4, 1.5, p.z); };
  const curve = [];
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * (Math.PI / 2); curve.push(V(-40 + Math.cos(a) * 8, 0, 30 + Math.sin(a) * 8)); }
  await bus.drive([V(-48, 0, 40), V(-48, 0, 30), ...curve.slice(1), V(-40, 0, 22), V(-4, 0, 22)], 13);
  flow.cineHook = null;
  await flow.fade(true, 0.35);
  crewOff = true;
  crew.forEach(n => (n.root.visible = false));
  bus.place(V(-4, 0, 22), Math.PI / 2);
  toBay();
  valdemar.root.visible = true;
  valdemar.root.position.set(-2.3, 0, 17.4);
  valdemar.root.rotation.y = -Math.PI / 2;
  ctx.cine = { pos: V(-6.5, 2.0, 13.8), look: V(-3, 1.4, 17.6), smooth: 6 };
  await flow.fade(false, 0.35);
  bus.drive([V(-4, 0, 22), V(130, 0, 22)], 12).then(() => { scene.remove(bus.root); flow.actors.delete(bus); });
  for (const [i, line] of SUPERVISOR_INTRO.entries()) {
    if (i === SUPERVISOR_INTRO.length - 1) hud.caption(INTRO.bay);
    flow.showLine('valdemar', line, 'neutral', { inPerson: true });
    await pause();
  }
  const swing = to => swingDoor(ctx.world.props.boothDoor, to);
  valdemar.walkTo(V(11.0, 0, 17.4), 1.5).then(() => valdemar.walkTo(V(12.25, 0, 16.85), 1.5)).then(async () => {
    swing(1.6);
    await valdemar.walkTo(V(12.25, 0, 15.2), 1.2);
    await valdemar.walkTo(V(12.0, 0, 14.2), 1.2);
    swing(0);
    await valdemar.walkTo(V(11.35, 0, 14.2), 1.0);
    flow.valdemarSeat(true);
  });
  end();
}
