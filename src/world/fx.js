import * as THREE from 'three';
import { AVISOS } from '../textos.js';
import { EPI_EFFECT_PRIORITY } from '../logic/text.js';
import { atlas, createParticles } from './particles.js';
import { createSmoke } from './smoke.js';
import { createBlood } from './blood.js';
import { cutLimb, LIMBS } from './limbs.js';
import { dryShader } from './dryskin.js';
import { V, rnd, worldOf } from './fxUtil.js';
import { installBodyFx } from './fxBody.js';
import { installDisasterFx } from './fxDisaster.js';

function radialTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 63);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function crackTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.strokeStyle = 'rgba(18,16,14,0.92)'; x.lineCap = 'round';
  const branch = (px, py, ang, len, w, depth) => {
    let cx = px, cy = py;
    const n = 6 + Math.floor(Math.random() * 4);
    x.lineWidth = w;
    x.beginPath(); x.moveTo(cx, cy);
    for (let i = 0; i < n; i++) {
      ang += rnd(-0.5, 0.5);
      cx += Math.cos(ang) * len / n; cy += Math.sin(ang) * len / n;
      x.lineTo(cx, cy);
      if (depth > 0 && Math.random() < 0.3) { x.stroke(); branch(cx, cy, ang + rnd(-1.2, 1.2), len * 0.45, w * 0.6, depth - 1); x.lineWidth = w; x.beginPath(); x.moveTo(cx, cy); }
    }
    x.stroke();
  };
  for (let i = 0; i < 9; i++) branch(256, 256, (i / 9) * Math.PI * 2 + rnd(-0.2, 0.2), rnd(150, 250), 5, 2);
  const g = x.createRadialGradient(256, 256, 4, 256, 256, 60);
  g.addColorStop(0, 'rgba(40,34,30,0.95)'); g.addColorStop(1, 'rgba(60,50,40,0)');
  x.fillStyle = g; x.fillRect(180, 180, 152, 152);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createFx(ctx) {
  const { scene } = ctx;
  const T = {
    fire: radialTexture([[0, 'rgba(255,250,210,1)'], [0.25, 'rgba(255,190,60,0.95)'], [0.6, 'rgba(255,80,10,0.55)'], [1, 'rgba(120,10,0,0)']]),
    smoke: radialTexture([[0, 'rgba(40,38,36,0.85)'], [0.6, 'rgba(50,48,46,0.45)'], [1, 'rgba(60,60,60,0)']]),
    steam: radialTexture([[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]),
    drop: radialTexture([[0, 'rgba(255,210,120,1)'], [1, 'rgba(255,170,60,0)']]),
    water: radialTexture([[0, 'rgba(200,230,255,0.9)'], [1, 'rgba(180,220,255,0)']]),
    acid: radialTexture([[0, 'rgba(236,232,150,1)'], [1, 'rgba(210,220,90,0)']]),
    green: radialTexture([[0, 'rgba(110,235,120,1)'], [1, 'rgba(60,200,90,0)']]),
    spark: radialTexture([[0, 'rgba(255,255,230,1)'], [0.3, 'rgba(255,220,120,0.9)'], [1, 'rgba(255,150,40,0)']]),
  };
  const crackTex = crackTexture();
  const fx = { particles: [], debris: [], moved: new Map(), lights: [], meshes: [], loops: new Set(), emitters: [], effects: [], ownMats: [], puddles: [], ring: null, flash: null, cine: false, exploded: 0 };

  const smoke = createSmoke(scene);
  const flames = createSmoke(scene, 220, { fire: true });

  const hot = new THREE.Color('#ff8a30');
  let heat = null;
  function addHeat(kind, v) {
    const h = ctx.env?.hemi;
    if (!h) return;
    heat ||= { base: h.intensity, color: h.color.clone(), flash: 0, fire: 0, t: 0 };
    heat[kind] = Math.max(heat[kind], v);
  }
  function updateHeat(dt) {
    if (!heat) return;
    const h = ctx.env.hemi;
    heat.t += dt; heat.flash *= Math.pow(0.04, dt);
    const k = heat.flash + heat.fire * (0.8 + 0.2 * Math.sin(heat.t * 23) * Math.sin(heat.t * 7));
    h.intensity = heat.base + k;
    h.color.copy(heat.color).lerp(hot, Math.min(1, k));
  }
  function clearHeat() {
    if (!heat) return;
    ctx.env.hemi.intensity = heat.base; ctx.env.hemi.color.copy(heat.color); heat = null;
  }

  const kinds = Object.keys(T);
  const parts = createParticles(scene, atlas(Object.values(T)));
  fx.particles = parts.list;
  function spawn(kind, pos, { vel = V(0, 1, 0), ...o } = {}) { parts.spawn(kinds.indexOf(kind), pos, { vel, ...o }); }
  function emitter(fn, rate, dur = Infinity) { const e = { fn, rate, acc: 0, dur, t: 0 }; fx.emitters.push(e); return e; }
  const dropEmitter = e => { const i = fx.emitters.indexOf(e); if (i >= 0) fx.emitters.splice(i, 1); };
  const addMesh = m => { scene.add(m); fx.meshes.push(m); return m; };
  const loop = (name, on) => { ctx.audio?.loop?.(name, on); if (on) fx.loops.add(name); else fx.loops.delete(name); };

  function remember(obj) {
    if (!obj || fx.moved.has(obj)) return;
    fx.moved.set(obj, { parent: obj.parent, pos: obj.position.clone(), quat: obj.quaternion.clone(), scale: obj.scale.clone(), visible: obj.visible });
  }
  fx.hide = obj => { remember(obj); obj.visible = false; };
  function toWorld(obj) {
    obj.updateWorldMatrix(true, false);
    const wp = obj.getWorldPosition(V(0, 0, 0)), wq = obj.getWorldQuaternion(new THREE.Quaternion()), ws = obj.getWorldScale(V(0, 0, 0));
    scene.add(obj);
    obj.position.copy(wp); obj.quaternion.copy(wq); obj.scale.copy(ws);
    return wp;
  }
  function addBody(obj, v, { spin = 3, bounce = 0.3, ground = 0.08, mass = 4 } = {}) {
    const w = V(rnd(-spin, spin), rnd(-spin, spin), rnd(-spin, spin));
    const d = { obj, v, w, bounce, ground, t: 0, prop: null };
    if (ctx.physics?.createProp) {
      obj.updateMatrixWorld(true);
      const wq = obj.getWorldQuaternion(new THREE.Quaternion()), wp = obj.getWorldPosition(V(0, 0, 0));
      const t = obj.clone(); t.position.set(0, 0, 0); t.quaternion.identity(); t.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(t, true);
      if (!box.isEmpty()) {
        const h = box.getSize(V(0, 0, 0)).multiplyScalar(0.5); h.set(Math.max(h.x, 0.03), Math.max(h.y, 0.03), Math.max(h.z, 0.03));
        d.prop = ctx.physics.createProp({ pos: wp, quat: wq, c: box.getCenter(V(0, 0, 0)), h, vel: v, spin: w, mass, ghost: true });
      }
    }
    fx.debris.push(d);
  }
  function launch(obj, from, { power = 12, up = 8, spin = 3, bounce = 0.3 } = {}) {
    obj = worldOf(obj);
    if (!obj || !obj.parent) return;
    remember(obj);
    const wp = toWorld(obj);
    const dir = wp.clone().sub(from); dir.y = 0;
    const d = Math.max(1.5, dir.length());
    dir.normalize();
    const k = power / Math.sqrt(d);
    obj.visible = true;
    addBody(obj, V(dir.x * k * rnd(0.7, 1.2), up * rnd(0.6, 1.15), dir.z * k * rnd(0.7, 1.2)), { spin, bounce });
  }

  fx.fire = (pos, spread = 7) => {
    const center = pos.clone(); center.y = 0.1;
    addHeat('fire', 0.8);
    const st = { r: 0.6 };
    emitter(dt => {
      st.r = Math.min(spread, st.r + dt * 1.4);
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * st.r;
      const p = center.clone().add(V(Math.cos(a) * d * 0.6, 0.25, Math.sin(a) * d * 1.4));
      spawn('fire', p, { vel: V(rnd(-0.3, 0.3), rnd(1.8, 3.2), rnd(-0.3, 0.3)), life: rnd(0.6, 1.1), size: rnd(1.0, 2.1), grow: 0.5, additive: true });
      if (Math.random() < 0.3) spawn('smoke', p.clone().add(V(0, 2.4, 0)), { vel: V(rnd(0.3, 0.9), rnd(2.2, 3.6), rnd(-0.2, 0.2)), life: rnd(3, 4.5), size: 2.2, grow: 3, opacity: 0.8 });
    }, 55);
    loop('fire', true);
  };
  fx.smokeColumn = pos => emitter(() => spawn('smoke', pos.clone().add(V(rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1))), { vel: V(rnd(0.4, 1), rnd(2.5, 4), rnd(-0.3, 0.3)), life: rnd(4, 6), size: 2.5, grow: 3.5, opacity: 0.75 }), 9);

  fx.exhaust = (pos, vel = V(0, 0.9, 0)) => smoke.spawn(pos, { vel: vel.clone().add(V(rnd(-0.08, 0.08), rnd(0, 0.25), rnd(-0.08, 0.08))), life: rnd(1.2, 1.8), size: 0.26, grow: 3.5, opacity: 0.42, color: '#e8eaec' });

  fx.explosion = (pos, { big = false, destroy = [] } = {}) => {
    addHeat('flash', big ? 5 : 3.5);
    const tones = ['#ffc23a', '#ff8a14', '#f2600a', '#c23c06'];
    for (let i = 0; i < (big ? 130 : 80); i++) {
      const dir = V(rnd(-1, 1), rnd(-0.1, 1), rnd(-1, 1)).normalize(), k = Math.random();
      flames.spawn(pos.clone().add(V(0, 1.7, 0)).addScaledVector(dir, k * (big ? 1.8 : 1.2)), {
        vel: dir.multiplyScalar(rnd(0.6, big ? 2.8 : 2)).add(V(0, rnd(0.4, 1.6), 0)), life: rnd(0.9, 2.6), size: rnd(1.1, big ? 2.4 : 1.8), grow: 0.9, opacity: 0.95, color: tones[i % tones.length] });
    }
    for (let i = 0; i < (big ? 45 : 28); i++) smoke.spawn(pos.clone().add(V(rnd(-1.5, 1.5), rnd(2.5, 4.5), rnd(-1.5, 1.5))), { vel: V(rnd(-0.9, 0.9), rnd(1.2, 3), rnd(-0.9, 0.9)), life: rnd(3, 6), size: rnd(1.6, 2.6), grow: 1.8, opacity: 0.85, color: '#2a2623' });
    const shardMat = new THREE.MeshStandardMaterial({ color: '#33302d', roughness: 0.6, metalness: 0.4 });
    fx.ownMats.push(shardMat);
    for (let i = 0; i < (big ? 14 : 8); i++) {
      const m = addMesh(new THREE.Mesh(new THREE.BoxGeometry(rnd(0.15, 0.7), 0.03, rnd(0.1, 0.4)), shardMat));
      m.position.copy(pos).add(V(rnd(-0.6, 0.6), rnd(1, 2.2), rnd(-1.5, 1.5)));
      addBody(m, V(rnd(-9, 9), rnd(4, 12), rnd(-9, 9)), { spin: 9, mass: 1 });
    }
    for (let i = 0; i < (big ? 30 : 20); i++) {
      const dir = V(rnd(-1, 1), rnd(-0.15, 1), rnd(-1, 1)).normalize();
      spawn('fire', pos.clone().add(V(0, 1.6, 0)), { vel: dir.multiplyScalar(rnd(4, big ? 16 : 11)), life: rnd(0.5, 1.3), size: rnd(1.5, big ? 3.5 : 2.5), grow: 1.5, additive: true });
    }
    for (let i = 0; i < 40; i++) {
      const dir = V(rnd(-1, 1), rnd(0.2, 1), rnd(-1, 1)).normalize();
      spawn('spark', pos.clone().add(V(0, 1.6, 0)), { vel: dir.multiplyScalar(rnd(10, 22)), life: rnd(0.8, 1.6), size: 0.18, grow: 0, gravity: 9.8, additive: true });
    }
    for (let i = 0; i < (big ? 14 : 10); i++) spawn('smoke', pos.clone().add(V(rnd(-2.5, 2.5), rnd(1, 4), rnd(-2.5, 2.5))), { vel: V(rnd(-2.5, 2.5), rnd(3, 7), rnd(-2.5, 2.5)), life: rnd(3.5, 6.5), size: 4, grow: 3, opacity: 0.85 });
    const ring = addMesh(new THREE.Mesh(new THREE.RingGeometry(0.6, 1.3, 48), new THREE.MeshBasicMaterial({ color: '#fff1d0', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(pos).setY(0.15);
    fx.ring = { m: ring, t: 0 };
    const scorch = addMesh(new THREE.Mesh(new THREE.CircleGeometry(big ? 9 : 6, 40), new THREE.MeshBasicMaterial({ map: T.smoke, transparent: true, opacity: 0.9, depthWrite: false })));
    scorch.rotation.x = -Math.PI / 2; scorch.position.copy(pos).setY(0.075);
    const opt = big ? { power: 18, up: 12 } : { power: 12, up: 8 };
    destroy.forEach(o => worldOf(o) && launch(o, pos, opt));
    fx.smokeColumn(pos.clone().setY(1));
    ctx.rig?.doShake(big ? 0.7 : 0.45, big ? 2.4 : 1.7);
    ctx.audio?.play('explosion', { at: pos.clone(), carry: true });
    ctx.audio?.muffle?.(big ? 4.5 : 3);
    fx.exploded++;
  };

  fx.crack = (pos, rotY, size = 3.2) => {
    const m = addMesh(new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: crackTex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })));
    m.position.copy(pos); m.rotation.y = rotY;
    return m;
  };

  fx.truckBoom = (tr, { big = false } = {}) => {
    if (!tr) return null;
    const t = tr.truck;
    let tank = null, vol = 0;
    const box = new THREE.Box3(), size = V(0, 0, 0);
    t.trailer.updateWorldMatrix(true, true);
    t.trailer.traverse(o => {
      if (!o.isMesh) return;
      box.setFromObject(o).getSize(size);
      const v = size.x * size.y * size.z;
      if (o.userData.tank) { vol = Infinity; tank = o; }
      else if (v > vol) { vol = v; tank = o; }
    });
    if (!tank) return null;
    box.setFromObject(tank);
    const c = box.getCenter(V(0, 0, 0)); box.getSize(size);
    const q = t.trailer.getWorldQuaternion(new THREE.Quaternion());
    const along = V(0, 0, 1).applyQuaternion(q);
    const len = Math.abs(along.z) > Math.abs(along.x) ? size.z : size.x;
    const r = Math.min(Math.abs(along.z) > Math.abs(along.x) ? size.x : size.z, size.y) * 0.5;
    remember(tank); tank.visible = false;
    const src = Array.isArray(tank.material) ? tank.material[0] : tank.material;
    const mat = src.clone(); mat.side = THREE.DoubleSide; mat.color = mat.color.clone().multiplyScalar(0.55);
    fx.ownMats.push(mat);
    const n = big ? 8 : 6;
    for (let half = 0; half < 2; half++) for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const geo = new THREE.CylinderGeometry(r, r * rnd(0.85, 1.05), len / 2, 5, 1, true, th, (Math.PI * 2) / n);
      geo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(geo, mat); m.castShadow = true;
      const local = V(0, 0, (half - 0.5) * len / 2);
      m.position.copy(c).add(local.applyQuaternion(q)); m.quaternion.copy(q);
      addMesh(m);
      const mid = th + Math.PI / n;
      const radial = V(Math.sin(mid), -Math.cos(mid), 0).applyQuaternion(q);
      addBody(m, radial.multiplyScalar(rnd(6, big ? 16 : 11)).add(V(0, rnd(5, big ? 13 : 9), 0)).add(along.clone().multiplyScalar((half - 0.5) * rnd(4, 8))), { spin: 5, bounce: 0.25 });
    }
    const fling = (o, up, side) => {
      remember(o);
      const wp = toWorld(o);
      const out = wp.clone().sub(c).setY(0).add(V(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))).normalize().multiplyScalar(rnd(2, side));
      addBody(o, out.add(V(0, rnd(up * 0.5, up), 0)), { spin: 4, bounce: 0.2 });
    };
    const loose = new THREE.Box3();
    for (const o of [...t.trailer.children]) {
      if (!o.visible || o === tank || o === tank.parent) continue;
      loose.setFromObject(o);
      if (!loose.isEmpty() && loose.min.y >= 1.55) fling(o, big ? 10 : 7, 7);
    }
    if (tank.parent !== t.trailer) for (const o of [...tank.parent.children]) {
      const type = o.geometry?.type;
      if (o === tank || !o.visible) continue;
      if (type === 'CylinderGeometry') { remember(o); o.visible = false; }
      else if (type === 'SphereGeometry' || type === 'PlaneGeometry' || o.position.y > 1.5) {
        if (type !== 'BoxGeometry') { const m = o.material.clone(); m.side = THREE.DoubleSide; fx.ownMats.push(m); remember(o); fx.moved.get(o).material = o.material; o.material = m; }
        fling(o, big ? 11 : 8, 8);
      }
    }
    for (const w of [...(t.wheels.trailer || []), ...(t.wheels.drive || [])]) {
      const o = w.spin || w;
      if (!o?.isObject3D || !o.parent) continue;
      remember(o);
      toWorld(o);
      addBody(o, V(rnd(-7, 7), rnd(6, 11), rnd(-7, 7)), { spin: 6, bounce: 0.62 });
    }
    if (t.tractor) { remember(t.tractor); fx.cabKick = { o: t.tractor, t: 0, y0: t.tractor.position.y, rx0: t.tractor.rotation.x }; }
    return c;
  };

  fx.compFumaca = pos => {
    const at = pos.clone();
    let acc = 0, chiando = true;
    loop('hiss', true);
    const e = emitter(() => {
      const k = Math.min(1, Math.max(0, (e.t - 1.5) / 3.5)), f = 1 - k * k * (3 - 2 * k);
      if (chiando) ctx.audio?.setLoopVol?.('hiss', f);
      if (chiando && e.t >= 4.9) { chiando = false; loop('hiss', false); }
      for (acc += f * 37 / 60; acc >= 1; acc -= 1) {
        smoke.spawn(at.clone().add(V(rnd(-0.07, 0.07), 0, rnd(-0.07, 0.07))), {
          vel: V(rnd(-0.25, 0.25), rnd(1.2, 2.6) * (0.35 + 0.65 * f), rnd(-0.25, 0.25)),
          life: rnd(2, 3), size: 0.24 * (0.5 + 0.5 * f), grow: 5, opacity: 0.35 + 0.5 * f, color: '#f4f6f8',
        });
      }
    }, 60, 5);
  };

  fx.gasLeak = (pos, dur = 2.5) => {
    emitter(() => smoke.spawn(pos.clone().add(V(rnd(-0.3, 0.3), 0.3, rnd(-0.3, 0.3))), { vel: V(rnd(-2, 2), rnd(0, 0.8), rnd(-2, 2)), life: rnd(2.8, 3.6), size: 1.4, grow: 3.5, opacity: 0.62, color: '#f4f6f8' }), 30, dur);
    loop('hiss', true);
  };
  const ventAt = V(0, 0, 0);
  let glpOn = false, glpAcc = 0;
  function glpVent(dt) {
    const tr = ctx.truck;
    const on = !!(tr && tr.product?.code === 'GLP' && tr.truck.root.parent && !fx.exploded);
    if (on) {
      tr.truck.kit.vent.group.updateWorldMatrix(true, false);
      tr.truck.kit.vent.group.getWorldPosition(ventAt); ventAt.y += 0.1;
      for (glpAcc += dt * 14; glpAcc >= 1; glpAcc -= 1) smoke.spawn(ventAt, { vel: V(rnd(0, 0.3), rnd(0.7, 1.1), rnd(-0.12, 0.12)), life: rnd(1.1, 1.6), size: 0.18, grow: 3.5, opacity: 0.55, color: '#f4f6f8' });
    }
    if (on !== glpOn) { glpOn = on; ctx.audio?.loop?.('gasHiss', on, { at: ventAt, reach: 7 }); }
  }

  const jetAt = V(0, 0, 0);
  let jetPower = 0, jetLeft = 0, jetAcc = 0;
  fx.ventJet = (group, power) => {
    group.updateWorldMatrix(true, false);
    group.getWorldPosition(jetAt); jetAt.y += 0.1;
    jetPower = Math.max(0, Math.min(1, power)); jetLeft = 0.1;
  };
  function acidVent(dt) {
    if (jetLeft <= 0) return;
    jetLeft -= dt;
    for (jetAcc += dt * (10 + 22 * jetPower); jetAcc >= 1; jetAcc -= 1)
      smoke.spawn(jetAt, { vel: V(-rnd(0.25, 0.55) * (0.5 + jetPower), rnd(0.7, 1.1) * (0.5 + jetPower), rnd(-0.1, 0.1)), life: rnd(0.7, 1.0), size: 0.07, grow: 4.5, opacity: 0.35 + 0.25 * jetPower, color: '#f4f6f8' });
  }

  fx.toxicCloud = pos => {
    emitter(() => {
      const a = Math.random() * Math.PI * 2, d = rnd(0, 3);
      smoke.spawn(pos.clone().add(V(Math.cos(a) * d, rnd(0.3, 1.6), Math.sin(a) * d)), { vel: V(Math.cos(a) * rnd(1.2, 3.2), rnd(0, 0.35), Math.sin(a) * rnd(1.2, 3.2)), life: rnd(4, 6.5), size: 2.6, grow: 2.6, opacity: 0.3, color: '#9ccf52' });
    }, 42);
    if (scene.fog && !fx.fogSaved) fx.fogSaved = { c: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far };
    if (scene.fog) { scene.fog.color.set('#bccaa4'); scene.fog.near = 8; scene.fog.far = 110; }
    const view = document.getElementById('view');
    if (view) view.style.filter = 'saturate(1.08) hue-rotate(6deg)';
    fx.toxicOn = true;
    loop('hiss', true);
  };

  fx.splash = (pos, n = 40, power = 1) => {
    for (let i = 0; i < n; i++) spawn('acid', pos, { vel: V(rnd(-2.5, 2.5) * power, rnd(1, 4) * power, rnd(-2.5, 2.5) * power), life: 1.3, size: 0.14, grow: 0.3, gravity: 9 });
    ctx.audio?.play('splash');
  };
  fx.jet = (pos, dir, { rate = 60, speed = 5, spread = 0.5, dur = Infinity } = {}) => emitter(() => {
    const v = dir.clone().normalize().multiplyScalar(speed * rnd(0.7, 1.2)).add(V(rnd(-spread, spread), rnd(-spread, spread), rnd(-spread, spread)));
    spawn('acid', pos, { vel: v, life: 1.1, size: 0.12, grow: 0.6, gravity: 9, opacity: 0.95 });
  }, rate, dur);
  fx.stream = (from, to, n = 2) => {
    for (let i = 0; i < n; i++) {
      const life = 0.3, g = 9;
      const v = to.clone().sub(from).multiplyScalar(1 / life); v.y += 0.5 * g * life;
      spawn('green', from, { vel: v.add(V(rnd(-0.03, 0.03), 0, rnd(-0.03, 0.03))), life, size: 0.035, grow: 0, gravity: g, opacity: 0.95 });
    }
  };
  fx.puddle = (pos, maxR = 2.6) => {
    const m = addMesh(new THREE.Mesh(new THREE.CircleGeometry(1, 36), new THREE.MeshStandardMaterial({ color: '#c9cf6a', emissive: '#3a4010', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.75, depthWrite: false })));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos).setY(0.07); m.scale.setScalar(0.05);
    fx.puddles.push({ m, maxR });
    emitter(() => spawn('steam', pos.clone().add(V(rnd(-1, 1), 0.1, rnd(-1, 1))), { vel: V(0, rnd(0.4, 0.9), 0), life: 1.6, size: 0.4, grow: 2, opacity: 0.35 }), 8);
    return m;
  };
  fx.drips = pos => { for (let i = 0; i < 10; i++) spawn('acid', pos.clone().add(V(rnd(-0.1, 0.1), 0.3, rnd(-0.1, 0.1))), { vel: V(0, -0.5, 0), life: 0.8, size: 0.06, grow: 0, gravity: 9 }); };
  fx.drain = (on, pos) => {
    dropEmitter(fx._drainE); fx._drainE = null;
    if (on && pos) fx._drainE = emitter(() => spawn('acid', pos.clone().add(V(0, -0.1, 0)), { vel: V(rnd(-0.1, 0.1), -0.3, 0.3), life: 0.6, size: 0.07, grow: 0, gravity: 6 }), 25);
  };
  fx.leak = (on, pos) => {
    dropEmitter(fx._leakE); fx._leakE = null;
    if (on && pos) fx._leakE = emitter(() => spawn('drop', pos.clone().add(V(rnd(-0.05, 0.05), -0.05, rnd(-0.05, 0.05))), { vel: V(rnd(-0.3, 0.3), -0.2, rnd(-0.3, 0.3)), life: 0.7, size: 0.08, grow: 0, gravity: 9 }), 16);
  };
  fx.shower = on => {
    dropEmitter(fx._showerE); fx._showerE = null;
    const head = ctx.world.props.shower.group.localToWorld(V(0, 2.26, 0.5));
    if (on) { fx._showerE = emitter(() => spawn('water', head.clone().add(V(rnd(-0.12, 0.12), 0, rnd(-0.12, 0.12))), { vel: V(rnd(-0.3, 0.3), -1, rnd(-0.3, 0.3)), life: 0.55, size: 0.12, grow: 0.3, gravity: 9 }), 70); loop('water', true); }
    else loop('water', false);
  };
  fx.eyewash = on => {
    dropEmitter(fx._eyeE); fx._eyeE = null;
    const eye = ctx.world.props.shower.parts?.eye;
    if (!eye || !on) return;
    const p = eye.getWorldPosition(V(0, 0, 0)).add(V(0, 0.08, 0));
    fx._eyeE = emitter(() => spawn('water', p.clone().add(V(rnd(-0.06, 0.06), 0, 0)), { vel: V(rnd(-0.1, 0.1), 1.4, 0), life: 0.35, size: 0.05, grow: 0.1, gravity: 6 }), 40);
  };
  fx.cameraShake = (amp, dur) => ctx.rig?.doShake(amp, dur);

  const { op, boneP } = installBodyFx(fx, ctx, { addBody, emitter, loop, remember, scene, smoke, spawn });

  installDisasterFx(fx, ctx, { boneP, launch, loop, op, spawn });

  fx.update = dt => {
    glpVent(dt); acidVent(dt);
    smoke.update(dt); flames.update(dt);
    for (const e of fx.emitters.slice()) {
      e.t += dt; e.acc += dt * e.rate;
      let guard = 0;
      while (e.acc >= 1 && guard++ < 40) { e.acc -= 1; e.fn(dt); }
      if (e.t > e.dur) dropEmitter(e);
    }
    parts.update(dt, ctx.camera);
    for (const bd of fx.debris) {
      if (bd.prop) {
        bd.t += dt;
        if (bd.t > 0.4 && !bd.solid) { bd.solid = true; bd.prop.setSolid(true); }
        const p = bd.prop.pose();
        const vy = dt > 0 ? (p.pos.y - (bd.y ?? p.pos.y)) / dt : 0;
        if (dt > 0) {
          if (bd.vy < -2 && vy - bd.vy > 1.8 && (bd.hits || 0) < 3 && bd.t - (bd.hit || 0) > 0.15) {
            bd.hits = (bd.hits || 0) + 1; bd.hit = bd.t;
            const at = V(p.pos.x, p.pos.y, p.pos.z);
            ctx.audio?.play(bd.hits === 1 && Math.random() < 0.2 ? 'debrisGlass' : 'debrisMetal', { at, carry: true, vol: Math.min(0.8, -bd.vy / 14) / bd.hits });
          }
          bd.vy = vy; bd.y = p.pos.y;
        }
        bd.obj.position.set(p.pos.x, p.pos.y, p.pos.z); bd.obj.quaternion.set(p.quat.x, p.quat.y, p.quat.z, p.quat.w);
        continue;
      }
      bd.v.y -= 9.8 * dt;
      bd.obj.position.addScaledVector(bd.v, dt);
      bd.obj.rotation.x += bd.w.x * dt; bd.obj.rotation.y += bd.w.y * dt; bd.obj.rotation.z += bd.w.z * dt;
      if (bd.obj.position.y < bd.ground) {
        if (bd.v.y < -2) ctx.audio?.play('debrisMetal', { at: bd.obj.position.clone(), carry: true, vol: Math.min(0.8, -bd.v.y / 14) });
        bd.obj.position.y = bd.ground;
        if (Math.abs(bd.v.y) > 1.2) bd.v.y *= -bd.bounce; else bd.v.y = 0;
        bd.v.x *= 0.7; bd.v.z *= 0.7; bd.w.multiplyScalar(0.6);
      }
    }
    updateHeat(dt);
    if (fx.ring) { fx.ring.t += dt; fx.ring.m.scale.setScalar(1 + fx.ring.t * 32); fx.ring.m.material.opacity = Math.max(0, 0.85 - fx.ring.t * 1.3); }
    if (fx.cabKick) { const c = fx.cabKick; c.t += dt; c.o.position.y = c.y0 + Math.max(0, Math.sin(Math.min(1, c.t * 1.8) * Math.PI)) * 1.4; c.o.rotation.x = c.rx0 - Math.min(0.18, c.t * 0.5); }
    for (const pd of fx.puddles) pd.m.scale.setScalar(Math.min(pd.maxR, pd.m.scale.x + dt * 0.9));
    for (const e of fx.effects) { e.t += dt; e.update?.(e.t, dt); }
  };

  fx.stopAll = () => {
    smoke.clear(); flames.clear(); clearHeat(); jetLeft = 0;
    parts.clear();
    fx.emitters = []; fx._drainE = fx._leakE = fx._showerE = fx._eyeE = null;
    for (const l of fx.lights) { scene.remove(l); l.dispose?.(); }
    fx.lights = []; fx.flash = null;
    for (const m of fx.meshes) { scene.remove(m); m.geometry.dispose(); if (!fx.ownMats.includes(m.material)) m.material.dispose?.(); }
    fx.meshes = []; fx.ring = null; fx.puddles = [];
    fx.ownMats.forEach(m => m.dispose()); fx.ownMats = [];
    if (fx.cabKick) { fx.cabKick.o.position.y = fx.cabKick.y0; fx.cabKick.o.rotation.x = fx.cabKick.rx0; fx.cabKick = null; }
    for (const [obj, st] of fx.moved) {
      if (st.parent && obj.parent !== st.parent) st.parent.add(obj);
      obj.position.copy(st.pos); obj.quaternion.copy(st.quat); obj.scale.copy(st.scale); obj.visible = st.visible;
      if (st.material) obj.material = st.material;
    }
    fx.moved.clear(); for (const bd of fx.debris) bd.prop?.remove(); fx.debris = [];
    if (fx.fogSaved && scene.fog) { scene.fog.color.copy(fx.fogSaved.c); scene.fog.near = fx.fogSaved.near; scene.fog.far = fx.fogSaved.far; }
    fx.fogSaved = null; fx.toxicOn = false;
    const view = document.getElementById('view'); if (view) view.style.filter = '';
    for (const l of fx.loops) ctx.audio?.loop?.(l, false);
    fx.loops.clear();
    for (const e of fx.effects.slice().reverse()) {
      for (const m of e.mats.slice().reverse()) { m.mat.color.copy(m.color); m.mat.map = m.map; m.mat.needsUpdate = true; }
      for (const a of e.adds) { a.parent?.remove(a); a.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
      e.undo?.();
      for (const bb of e.boots || []) bb.b.scale.set(bb.sx, bb.sy, bb.sz);
      for (const sh of e.shaders || []) { sh.mat.onBeforeCompile = sh.obc; sh.mat.customProgramCacheKey = sh.key; sh.mat.needsUpdate = true; }
    }
    fx.effects = [];
    const o = op();
    if (o && fx.bodyBase) { o.model.scale.copy(fx.bodyBase.s0); o.root.position.y = fx.bodyBase.y0; }
    fx.bodyBase = null;
    if (o) {
      o.root.rotation.x = 0; o.root.rotation.z = 0;
      if (o.bones.Neck) o.bones.Neck.rotation.z = 0;
      o.stopAll(); o.playBase('Idle');
    }
    if (fx.cine) { ctx.cine = null; if (ctx.flow) ctx.flow.cineHook = null; fx.cine = false; }
    fx.exploded = 0;
  };
  fx.activeCount = () => fx.particles.length + fx.emitters.length + fx.lights.length + fx.meshes.length + fx.debris.length + fx.effects.length + smoke.count + flames.count + (heat ? 1 : 0);
  return fx;
}
