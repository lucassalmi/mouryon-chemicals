import './ui/touchTexts.js';
import * as THREE from 'three';
import { createRenderer, webgl2Available } from './engine/renderer.js';
import { validQuality } from './engine/device.js';
import { escolherNivel } from './engine/autoQuality.js';
import { loadAssets } from './engine/assets.js';
import { createInput } from './engine/input.js';
import { loadRapier, createPhysics } from './engine/physics.js';
import { keepFullscreen } from './engine/fullscreen.js';
import { buildEnvironment, buildBay } from './world/bay.js';
import { buildFactory } from './world/factory.js';
import { buildDistant } from './world/distant.js';
import { createNeighborTrucks } from './world/neighborTrucks.js';
import { createFx } from './world/fx.js';
import { createAudio } from './engine/audio.js';
import { staticBatch, batchInsideKept, trimSmallShadows, collectObjects } from './world/batch.js';
import { buildSignAtlas } from './world/signAtlas.js';
import { setPlumeSun, updatePlumes } from './world/plumes.js';
import { buildAmbient } from './world/ambient.js';
import { hoseMaterial } from './world/hose.js';
import { kitAquecimento } from './world/aquecimento.js';
import { createDetail } from './world/detailTex.js';
const NEIGHBOR_PUMPS = [new THREE.Vector3(-25.3, 0.44, -14.9), new THREE.Vector3(24.7, 0.44, -14.9)];
import { buildYard } from './world/yard.js';
import { buildAcidPark } from './world/acidPark.js';
import { buildWestPlant } from './world/westPlant.js';
import { buildEastPlant } from './world/eastPlant.js';
import { buildPhosPlant } from './world/phosPlant.js';
import { buildBackPlant } from './world/backPlant.js';
import { createBayWorkers } from './actors/bayWorkers.js';
import { TASKS } from './logic/tasks.js';
import { createLabScene } from './actors/labScene.js';
import { createOperator } from './actors/operator.js';
import { createController } from './game/controller.js';
import { createCameraRig } from './game/camera.js';
import { createApp, aplicarNivel } from './game/app.js';
import * as screens from './ui/screens.js';
import { mountWordmarks } from './ui/brand.js';
import { isTouchDevice } from './engine/device.js';
import { createTouchControls } from './ui/touch.js';
import { createDiag } from './ui/diag.js';

const DEV = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const dev = DEV ? await import('./dev/index.js').catch(() => null) : null;

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const LOAD_HOLD_MS = 5000;
const api = (window.__moruyon = { ready: false, loadProgressMax: 0 });

const animado = sel => TEST ? null : Promise.race([Promise.all(document.querySelector(sel)?.getAnimations().map(a => a.finished.catch(() => {})) ?? []), new Promise(r => setTimeout(r, 9000))]);

async function boot() {
  mountWordmarks();
  await animado('#abertura img');
  if (!webgl2Available()) { screens.showNoWebGL(); api.ready = true; return; }
  const canvas = document.getElementById('view');
  let savedQ = null;
  try { savedQ = JSON.parse(localStorage.getItem('moruyon.quality')); } catch {}
  const gfx = createRenderer(canvas, { quality: params.get('q') === 'auto' ? validQuality('auto') : params.get('q') || validQuality(savedQ) });
  document.documentElement.dataset.quality = gfx.quality;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 600);
  camera.position.set(0, 1.7, 30);
  gfx.setScene(scene, camera);

  screens.showLoading(0);
  const breathe = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 100); });
  gfx.renderer.debug.checkShaderErrors = params.has('shaders');
  const rapierP = params.get('fisica') === '0' ? Promise.resolve(null)
    : loadRapier().catch(err => { console.warn('Física 3D indisponível; usando a colisão 2D.', err); return null; });
  const assets = await loadAssets(p => { api.loadProgressMax = Math.max(api.loadProgressMax, p); screens.showLoading(p * 0.85); });
  await breathe();
  const env = buildEnvironment(scene, assets, gfx.shadowSize());
  setPlumeSun(env.sunDir);
  await breathe();
  const world = buildBay(scene, assets);
  await breathe();
  world.factory = buildFactory(scene);
  world.colliders.push(...world.factory.colliders);
  await breathe();
  world.distant = buildDistant(scene);
  world.colliders.push(...world.distant.colliders);
  await breathe();
  world.neighbors = createNeighborTrucks(scene, assets, world.factory.truckSlots);
  world.colliders.push(...world.neighbors.colliders);
  await breathe();
  world.acidPark = params.get('e18') === '0' ? null : buildAcidPark(scene, assets);
  await breathe();
  world.westPlant = params.get('e19') === '0' ? null : buildWestPlant(scene);
  await breathe();
  world.eastPlant = params.get('e20') === '0' ? null : buildEastPlant(scene, assets);
  await breathe();
  world.phosPlant = params.get('e21') === '0' ? null : buildPhosPlant(scene);
  await breathe();
  world.backPlant = params.get('e22') === '0' ? null : buildBackPlant(scene);
  await breathe();
  const keepBay = collectObjects([world.props, world.lines, [...world.targets.map.values()].map(t => t.object3d)]);
  world.ambient = buildAmbient(scene);
  world.signAtlas = buildSignAtlas([world.root, world.factory.root], keepBay, isTouchDevice() ? 0.5 : 1);
  world.batchInfo = {
    semSombra: trimSmallShadows(world.root) + trimSmallShadows(world.factory.root),
    bay: staticBatch(world.root, { exclude: keepBay }),
    bayInside: batchInsideKept(keepBay, world.targets.map.values()),
    factory: staticBatch(world.factory.root, { exclude: new Set(world.factory.dynamic) }),
  };
  world.yard = buildYard(scene, assets);
  world.detailSkip = new Set([...world.factory.dynamic, ...world.yard.dynamic]);
  world.detailKeep = keepBay;
  world.detail = createDetail(world);
  await world.detail.apply(gfx.quality);
  await breathe();
  const input = createInput(canvas);
  keepFullscreen();
  const RAPIER = await rapierP;
  const ctx = {
    params, TEST, gfx, scene, camera, assets, env, world, input, freeCamera: true, manual: false, playing: false,
    dynamicColliders: [],
    physics: RAPIER ? createPhysics(RAPIER, world.colliders) : null,
    colliders() { return world.colliders.concat(ctx.dynamicColliders); },
    renderOnce() { gfx.render(); },
  };
  await breathe();
  const op = createOperator(assets.workerGltf, assets.hazmatGltf, assets.biohazard, assets.hazmatAnims);
  scene.add(op.root);
  const rig = createCameraRig(camera, () => ctx.colliders(), ctx.physics);
  const ctrl = createController(op, () => ctx.colliders(), input, rig, ctx.physics);
  for (const l of world.factory.climb.ladders) ctrl.addLadder(l);
  ctrl.groundY = (x, z) => (Math.abs(x) < 7.6 && z > -17 && z < 13 ? 0.06 : 0);
  ctrl.place(world.spawn.pos, world.spawn.yaw);
  Object.assign(ctx, { op, rig, ctrl });
  ctx.fx = createFx(ctx);
  const camDir = new THREE.Vector3();
  ctx.audio = createAudio({ getListener: () => { camera.getWorldDirection(camDir); return { position: camera.position, yaw: Math.atan2(camDir.x, camDir.z) }; } });
  ctx.audio.engineAt = () => ctx.truck?.driver.R;
  ctx.audio.engineSpeed = () => ctx.truck?.driver.v || 0;
  ctx.audio.bauSpeed = () => world.yard.bau.v;
  input.on('blur', () => { if (ctx.flow && ctx.playing && !ctx.flow.paused && !TEST) ctx.flow.pause(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && ctx.flow && ctx.playing && !ctx.flow.paused && !TEST) ctx.flow.pause(true); });
  screens.showLoading(0.97);
  await breathe();
  const aquece = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), hoseMaterial());
  aquece.castShadow = aquece.receiveShadow = true; aquece.visible = false; scene.add(aquece);
  ctx.kitAquece = kitAquecimento({ op, assets });
  ctx.kitAquece.position.copy(world.spawn.pos); scene.add(ctx.kitAquece);
  try {
    gfx.renderer.setRenderTarget(gfx.composer ? gfx.composer.renderTarget1 : null);
    const ready = gfx.renderer.compileAsync(scene, camera);
    gfx.renderer.setRenderTarget(null);
    await Promise.race([ready, new Promise(r => setTimeout(r, 8000))]);
  } catch {}
  await animado('#aviso');
  try { gfx.render(); } catch {}
  const antes = camera.position.clone(), giro = camera.quaternion.clone();
  rig.yaw = world.spawn.yaw; rig.snap(); rig.update(0, ctrl.pos);
  const vista = camera.clone();
  camera.position.copy(antes); camera.quaternion.copy(giro); rig.snap();
  ctx.escolherAuto = () => {
    if (!ctx.nivelAuto) {
      aplicarNivel(ctx, 'baixa');
      vista.aspect = Math.max(innerWidth, innerHeight) / Math.min(innerWidth, innerHeight);
      vista.updateProjectionMatrix();
      for (const p of [world.acidPark, world.westPlant, world.eastPlant, world.phosPlant, world.backPlant]) if (p) p.layers.detalhe.visible = p.layers.vidaLonge.visible = true;
      const tempos = gfx.medirDesenho(scene, vista);
      if (tempos.length) ctx.nivelAuto = escolherNivel(tempos);
    }
    return aplicarNivel(ctx, ctx.nivelAuto || 'baixa');
  };
  screens.showLoading(1);
  const inicioFolga = performance.now();
  if (gfx.auto) {
    await breathe();
    try {
      await ctx.escolherAuto();
      if (gfx.quality !== 'baixa') {
        await Promise.race([gfx.compile(scene, camera), new Promise(r => setTimeout(r, 8000))]);
        gfx.render();
      }
    } catch (err) { console.warn('Teste do "Auto" falhou; fica na Baixa.', err); }
  }
  scene.remove(aquece); aquece.geometry.dispose();
  scene.remove(ctx.kitAquece);
  if (!TEST) await new Promise(r => setTimeout(r, Math.max(0, LOAD_HOLD_MS - (performance.now() - inicioFolga))));
  screens.hideLoading();

  gfx.renderer.domElement.addEventListener('webglcontextlost', () => { if (ctx.playing && ctx.flow && !ctx.flow.paused) ctx.flow.pause(true); });
  addEventListener('keydown', e => {
    if (e.code === 'Escape' && ctx.playing && ctx.flow && !ctx.input.isLocked()) ctx.flow.pause(!ctx.flow.paused);
  });
  const lab = createLabScene(ctx, scene, assets, world.props);
  ctx.lab = lab;
  const bayWorkers = createBayWorkers(scene, assets, world.factory.truckSlots);
  world.bayWorkers = bayWorkers;
  ctx.update = realDt => {
    if (ctx.officeScene) { ctx.officeScene.update(ctx.emPe ? 0 : realDt); ctx.audio.update(); return; }
    if (ctx.flow?.paused) {
      rig.enquadrar(!!ctx.playing && !ctx.cine, innerWidth, innerHeight);
      input.takeMouse(); ctx.audio.update(); return;
    }
    const dt = ctx.flow?.frozen || ctx.emPe ? 0 : realDt;
    const [mx, my] = input.takeMouse();
    if (ctx.playing) rig.addMouse(mx, my);
    if (ctx.playing && !ctx.flow?.paused && !ctx.cine) ctrl.update(dt);
    ctx.truck?.update(dt);
    if (ctx.physics) { ctx.physics.syncDynamic(ctx.dynamicColliders); ctx.physics.step(dt); }
    ctx.flow?.update(dt);
    op.update(dt);
    ctrl.followHand();
    lab.update(ctx.flow?.paused ? 0 : dt);
    world.yard.update(ctx.flow?.paused ? 0 : dt, {
      player: ctx.playing ? ctrl.pos : null, fase: ctx.flow?.phase, gameOver: !!ctx.flow?.goActive, carreta: ctx.truck ? { rota: ctx.truck.driver.route?.name ?? null, caixas: ctx.truck.driver.colliders } : null,
      camera, honk: at => ctx.audio.play('honk', { at, carry: true }), cancela: world.acidPark?.barrier || null,
    });
    ctx.dynamicColliders = ctx.dynamicColliders.filter(c => !c.bau);
    for (const c of world.yard.bau.colliders) { c.bau = true; ctx.dynamicColliders.push(c); }
    world.acidPark?.update(ctx.flow?.paused ? 0 : dt);
    world.westPlant?.update(ctx.flow?.paused ? 0 : dt);
    world.eastPlant?.update(ctx.flow?.paused ? 0 : dt);
    world.phosPlant?.update(ctx.flow?.paused ? 0 : dt);
    world.backPlant?.update(ctx.flow?.paused ? 0 : dt);
    updatePlumes(ctx.flow?.paused ? 0 : dt, camera);
    bayWorkers.update(ctx.flow?.paused ? 0 : dt, ctx.playing ? ctrl.pos : null);
    if (ctx.physics) for (const c of bayWorkers.colliders) if (!ctx.dynamicColliders.includes(c)) ctx.dynamicColliders.push(c);
    if (!ctx.flow?.paused) ctx.fx.update(dt);
    ctx.audio.loop('ambient', !!ctx.playing && ctx.flow?.phase === 'play' && !ctx.flow.goActive);
    {
      const live = !!ctx.playing && ctx.flow?.phase === 'play' && !ctx.flow.goActive;
      ctx.audio.loop('pumpN1', live, { at: NEIGHBOR_PUMPS[0], vol: 0.5 });
      ctx.audio.loop('pumpN3', live, { at: NEIGHBOR_PUMPS[1], vol: 0.5 });
      ctx.audio.loop('forklift', live && world.yard.forklift.visible, { at: () => world.yard.forklift.position });
      ctx.audio.loop('bauMotor', live && world.yard.bau.root.visible, { at: () => world.yard.bau.root.position, reach: 40, vol: 0.6 });
      if (live) ctx.audio.setLoopVol('forklift', 0.35 + 0.65 * Math.min(1, (world.yard.speed?.() || 0) / 2.2));
    }
    ctx.audio.update();
    world.factory.update(dt, ctx.playing ? ctrl.pos : null);
    world.ambient.update(dt);
    if (ctx.cine) {
      const k = 1 - Math.exp(-dt * (ctx.cine.smooth || 3));
      ctx.cine._p ||= camera.position.clone(); ctx.cine._l ||= ctx.cine.look.clone();
      ctx.cine._p.lerp(ctx.cine.pos, k); ctx.cine._l.lerp(ctx.cine.look, k);
      camera.position.copy(ctx.cine._p); camera.lookAt(ctx.cine._l);
    } else if (ctx.playing) rig.update(dt, ctrl.pos);
    rig.enquadrar(!!ctx.playing && !ctx.cine, innerWidth, innerHeight);
    ctx.flow?.hud.placePrompt(camera, realDt);
    world.targets.update(realDt, camera);
    op.setFade(ctx.playing && !ctx.cine ? rig.closeFade() : 1);
  };
  if (TEST && dev) dev.installTestApi(api, ctx);
  if (dev) dev.installDebug(ctx);

  const clock = new THREE.Clock();
  let orbit = 0, desenhado = '';
  gfx.renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    if (ctx.manual) return;
    if (!ctx.playing && !ctx.freeCamera) {
      orbit += dt * 0.04;
      camera.position.set(Math.sin(orbit) * 34, 12, Math.cos(orbit) * 34 + 4);
      camera.lookAt(0, 2, -4);
    }
    ctx.update(dt);
    if (ctx.playing && ctx.flow && !ctx.flow.paused && !ctx.flow.frozen && !ctx.flow.goActive && !ctx.cine && !ctx.officeScene && !ctx.emPe) gfx.medirQuadro(dt * 1000);
    const tela = `${canvas.width}x${canvas.height}`;
    if (!screens.opaqueOpen() || tela !== desenhado) { gfx.render(); desenhado = tela; }
  });

  if (isTouchDevice()) createTouchControls(ctx);
  else if (params.get('toque') !== '0') addEventListener('touchstart', () => createTouchControls(ctx), { once: true, passive: true });
  createDiag(ctx);
  const app = createApp(ctx);
  ctx.app = app;
  api.ready = true;
  const sceneParam = params.get('scene');
  if (sceneParam === 'bay') return;
  if (sceneParam === 'play') {
    ctx.freeCamera = false; rig.yaw = world.spawn.yaw; rig.snap();
    const flow = await app.startGame({ name: params.get('name') || 'Operador', tutorial: params.get('tutorial') === '1', intro: params.get('intro') === '1', clockIn: params.get('ponto') === '1' || undefined, fastArrive: params.get('arrive') !== 'drive' });
    if (DEV && params.get('ir') === 'amostra') {
      flow.jumpTo(TASKS.findIndex(t => t.id === 10));
      const alvo = world.targets.get('sample.box'), pe = alvo.anchor, yaw = Math.atan2(alvo.point.x - pe.x, alvo.point.z - pe.z);
      ctrl.place(new THREE.Vector3(pe.x, 0.06, pe.z), yaw); rig.yaw = yaw; rig.snap();
    }
    const fim = DEV && /^final([12])$/.exec(params.get('ir') || '');
    if (fim) {
      const s = flow.session;
      flow.jumpTo(TASKS.length - 1);
      for (let n = 0; n < 40 && s.currentStep()?.id !== 'chain'; n++) {
        const st = s.currentStep();
        if (st.mode === 'auto') s.tick(0.5); else s.act(st.target, st.mode);
      }
      if (fim[1] === '2') { s.failed[0] = true; s.points[0] = 0; }
      const alvo = world.targets.get('chain.postB'), pe = alvo.anchor, yaw = Math.atan2(alvo.point.x - pe.x, alvo.point.z - pe.z);
      ctrl.place(new THREE.Vector3(pe.x, 0.06, pe.z), yaw); rig.yaw = yaw; rig.snap();
    }
    if (DEV && params.get('ir') === 'glp') {
      const tr = ctx.truck;
      tr.placeWaiting(world.truckWait);
      flow.clockOn = false; flow.lateDone = true;
      ctrl.place(new THREE.Vector3(9.5, 0.06, 16), Math.PI * 0.2); rig.yaw = Math.PI * 0.2; rig.snap();
      flow.toast('Clique na tela para começar a ré', 600000);
      addEventListener('pointerdown', async () => {
        flow.toast('Caminhão de GLP dando ré...', 4000);
        flow.truckEngine(true);
        await tr.driver.drive('reverseIn', world.truckSlot);
        tr.parked = true;
        await flow.wait(0.3);
        await flow.fx.playDisaster({ reason: 'wrongTruckBoom' }, flow);
        flow.toast('Fim do teste. Recarregue (F5) para repetir.', 600000);
      }, { once: true });
    }
    return;
  }
  app.menu();
}

boot().catch(err => { console.error(err); });
