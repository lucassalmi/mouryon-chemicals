import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { suitDecals, badgeTexture, cartaoCracha } from './decal.js';
import { createFootTrigger, footBus } from './footsteps.js';
import { limbIK } from './climbPose.js';
import { createSpring } from './bodySpring.js';
import { addGripShape, createHandTurner, createFingerCurl } from './grip.js';

const HEIGHT = 1.75;

export function createCharacter(gltf, { height = HEIGHT, colors = {} } = {}) {
  const model = SkeletonUtils.clone(gltf.scene);
  const root = new THREE.Group();
  root.add(model);
  model.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
    }
  });
  root.updateMatrixWorld(true);
  model.traverse(o => { if (o.isSkinnedMesh) o.skeleton.update(); });
  const box = new THREE.Box3().setFromObject(model, true);
  const s = height / (box.max.y - box.min.y);
  model.scale.multiplyScalar(s);
  model.position.y = -box.min.y * s;
  root.updateMatrixWorld(true);

  const mats = {};
  model.traverse(o => {
    if (!o.isMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) { (mats[m.name] ||= []).push({ mesh: o, mat: m }); m.userData.orig = m.color.clone(); m.userData.origRough = m.roughness; }
  });
  const recolor = (name, color, { rough, meshName, metal } = {}) => {
    for (const { mesh, mat } of mats[name] || []) {
      if (meshName && !mesh.name.includes(meshName) && !mesh.parent?.name?.includes(meshName)) continue;
      mat.color.set(color);
      if (rough != null) mat.roughness = rough;
      if (metal != null) mat.metalness = metal;
    }
  };
  for (const [k, v] of Object.entries(colors)) recolor(k, v);

  const bones = {};
  model.traverse(o => { if (o.isBone) bones[o.name] = o; });

  const mixer = new THREE.AnimationMixer(model);
  const clips = Object.fromEntries(gltf.animations.map(c => [c.name, c]));
  const actions = {};
  const action = name => (actions[name] ||= mixer.clipAction(clips[name]));
  let base = null, baseName = '';
  function playBase(name, speed = 1) {
    if (!clips[name]) return;
    const a = action(name);
    a.timeScale = speed;
    if (baseName === name) return;
    a.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.2).play();
    if (base) base.fadeOut(0.2);
    base = a; baseName = name;
  }
  function playAction(name, { speed = 1, hold = false } = {}) {
    if (!clips[name]) return Promise.resolve();
    const a = action(name);
    a.reset(); a.timeScale = speed; a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    a.fadeIn(0.15).play();
    if (base && !hold) base.fadeOut(0.15);
    return new Promise(res => {
      const done = e => {
        if (e.action !== a) return;
        mixer.removeEventListener('finished', done);
        if (!hold) { a.fadeOut(0.2); if (base) base.reset().fadeIn(0.2).play(); }
        res();
      };
      mixer.addEventListener('finished', done);
    });
  }
  function stopAll() { mixer.stopAllAction(); base = null; baseName = ''; }

  function attach(boneName, obj) {
    const bone = bones[boneName];
    root.updateMatrixWorld(true);
    obj.applyMatrix4(root.matrixWorld);
    obj.applyMatrix4(bone.matrixWorld.clone().invert());
    bone.add(obj);
    obj.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    return obj;
  }
  const boneWorld = name => { root.updateMatrixWorld(true); return bones[name].getWorldPosition(new THREE.Vector3()).applyMatrix4(root.matrixWorld.clone().invert()); };

  const steps = createFootTrigger(root, gltf.scene, ['FootL', 'FootR'], Object.values(clips));
  const update = dt => { mixer.update(dt); steps(base); };

  return { root, model, mixer, bones, mats, recolor, playBase, playAction, stopAll, attach, boneWorld, clips, update, footStep: () => steps(base), get baseName() { return baseName; } };
}


const HAZ_MAP = [
  ['Hips', 'mixamorigHips'], ['Abdomen', 'mixamorigSpine'], ['Torso', 'mixamorigSpine1'], ['Chest', 'mixamorigSpine2'],
  ['Neck', 'mixamorigNeck'], ['Head', 'mixamorigHead'],
  ['ShoulderL', 'mixamorigLeftShoulder'], ['UpperArmL', 'mixamorigLeftArm'], ['LowerArmL', 'mixamorigLeftForeArm'], ['WristL', 'mixamorigLeftHand'],
  ['ShoulderR', 'mixamorigRightShoulder'], ['UpperArmR', 'mixamorigRightArm'], ['LowerArmR', 'mixamorigRightForeArm'], ['WristR', 'mixamorigRightHand'],
  ['UpperLegL', 'mixamorigLeftUpLeg'], ['LowerLegL', 'mixamorigLeftLeg'], ['FootL', 'mixamorigLeftFoot'],
  ['UpperLegR', 'mixamorigRightUpLeg'], ['LowerLegR', 'mixamorigRightLeg'], ['FootR', 'mixamorigRightFoot'],
];

function turnAround(clip, scene, hipsName) {
  const hips = scene.getObjectByName(hipsName);
  if (!hips) return clip;
  scene.updateMatrixWorld(true);
  const parent = hips.parent.getWorldQuaternion(new THREE.Quaternion());
  const turn = parent.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)).multiply(parent);
  const out = clip.clone(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  for (const t of out.tracks) {
    if (t.name === `${hipsName}.quaternion`) for (let i = 0; i < t.values.length; i += 4) q.fromArray(t.values, i).premultiply(turn).toArray(t.values, i);
    if (t.name === `${hipsName}.position`) for (let i = 0; i < t.values.length; i += 3) v.fromArray(t.values, i).applyQuaternion(turn).toArray(t.values, i);
  }
  return out;
}

function createHazmat(ch, gltf, height, animGltf) {
  const model = SkeletonUtils.clone(gltf.scene);
  const group = new THREE.Group();
  group.add(model);
  ch.root.add(group);
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  ch.root.updateMatrixWorld(true);
  model.traverse(o => { if (o.isSkinnedMesh) o.skeleton.update(); });
  const box = new THREE.Box3().setFromObject(model, true);
  const sc = height / (box.max.y - box.min.y);
  model.scale.multiplyScalar(sc);
  model.position.y = -box.min.y * sc;
  const parts = splitSuit(model);
  group.visible = false;
  ch.root.updateMatrixWorld(true);
  const tb = {};
  model.traverse(o => { if (o.isBone) tb[o.name] = o; });
  const rq = new THREE.Quaternion(), rqi = new THREE.Quaternion(), qa = new THREE.Quaternion(), qp = new THREE.Quaternion(), v = new THREE.Vector3();
  const relQ = (bone, out) => (ch.root.getWorldQuaternion(rq), bone.getWorldQuaternion(out), out.premultiply(rqi.copy(rq).invert()));
  const relP = (bone, out) => ch.root.worldToLocal(bone.getWorldPosition(out));
  const pairs = HAZ_MAP.filter(([a, b]) => ch.bones[a] && tb[b]).map(([a, b]) => {
    const s = ch.bones[a], t = tb[b];
    return { s, t, sInv: relQ(s, new THREE.Quaternion()).invert(), tRest: relQ(t, new THREE.Quaternion()), q: new THREE.Quaternion(), d: new THREE.Quaternion() };
  });
  const hips = pairs[0];
  for (const p of pairs) {
    if (!/Foot[LR]$/.test(HAZ_MAP.find(([, b]) => b === p.t.name)?.[0] || '')) continue;
    p.low = pairs.find(q => q.t.name === p.t.name.replace('Foot', 'Leg'));
  }
  const ground = ['Left', 'Right'].map(sd => ({ foot: tb[`mixamorig${sd}Foot`], toe: tb[`mixamorig${sd}Toe_End`] })).filter(g => g.foot && g.toe)
    .map(g => ({ ...g, f0: relP(g.foot, new THREE.Vector3()).y, t0: relP(g.toe, new THREE.Vector3()).y }));

  function run(list, hipsP, sHip0, tHip0, hipK) {
    ch.root.updateMatrixWorld(true);
    ch.root.getWorldQuaternion(rq);
    for (const p of list) {
      if (p === hipsP) {
        relP(p.s, v).sub(sHip0).multiplyScalar(hipK).add(tHip0);
        p.t.parent.updateWorldMatrix(true, false);
        p.t.position.copy(p.t.parent.worldToLocal(ch.root.localToWorld(v)));
      }
      relQ(p.s, p.q).multiply(p.sInv);
      if (p.low) p.q.identity();
      p.q.multiply(p.tRest);
      p.q.premultiply(rq);
      p.t.parent.getWorldQuaternion(qp);
      p.t.quaternion.copy(p.fixed || qp.invert().multiply(p.q));
      p.t.updateWorldMatrix(false, true);
    }
    let lift = 0;
    for (const g of ground) lift = Math.max(lift, g.f0 - relP(g.foot, v).y, g.t0 - relP(g.toe, v).y);
    if (lift > 0.001) {
      relP(hipsP.t, v); v.y += lift;
      hipsP.t.parent.updateWorldMatrix(true, false);
      hipsP.t.position.copy(hipsP.t.parent.worldToLocal(ch.root.localToWorld(v)));
      hipsP.t.updateWorldMatrix(false, true);
    }
  }
  const sHip0 = relP(hips.s, new THREE.Vector3()), tHip0 = relP(hips.t, new THREE.Vector3());
  const hipK = tHip0.y / Math.max(0.01, sHip0.y);
  const syncQ = () => run(pairs, hips, sHip0, tHip0, hipK);

  let mx = null;
  if (animGltf) {
    const src = SkeletonUtils.clone(animGltf.scene);
    const sg = new THREE.Group(); sg.add(src); ch.root.add(sg);
    ch.root.updateMatrixWorld(true);
    const list = [];
    model.traverse(o => {
      if (!o.isBone) return;
      const s = src.getObjectByName(o.name);
      if (s) list.push({ s, t: o, sInv: relQ(s, new THREE.Quaternion()).invert(), tRest: relQ(o, new THREE.Quaternion()), q: new THREE.Quaternion() });
    });
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), rcs = {};
    for (const p of list) {
      if (/Hand(Index|Middle|Ring|Pinky|Thumb)\d$/.test(p.t.name)) { const rf = rcs[p.t.parent?.name]; if (rf) { rcs[p.t.name] = rf; p.tRest.premultiply(rf); } continue; }
      if (!/(Shoulder|Arm|ForeArm|Hand)$/.test(p.t.name)) continue;
      const kid = list.find(k => k.t.parent === p.t);
      if (kid) {
        relP(kid.t, va).sub(relP(p.t, vb)); relP(kid.s, vb).sub(relP(p.s, new THREE.Vector3()));
        if (va.lengthSq() > 1e-8 && vb.lengthSq() > 1e-8) rcs[p.t.name] = new THREE.Quaternion().setFromUnitVectors(va.normalize(), vb.normalize());
      }
      const rc = rcs[p.t.name] || rcs[p.t.parent?.name];
      if (rc) p.tRest.premultiply(rc);
    }
    for (const p of list) {
      if (!/Hand(Index|Middle|Ring|Pinky|Thumb)?\d?$/.test(p.t.name) || !/Hand/.test(p.t.name)) continue;
      const par = list.find(k => k.t === p.t.parent);
      if (par) p.fixed = par.tRest.clone().invert().multiply(p.tRest);
    }
    const hipsM = list.find(p => p.t === tb.mixamorigHips);
    if (hipsM) {
      const sH = relP(hipsM.s, new THREE.Vector3()), tH = relP(hipsM.t, new THREE.Vector3());
      const mixer = new THREE.AnimationMixer(src);
      const clips = {};
      for (const c of animGltf.animations) clips[c.name] = c;
      if (clips.Ladder) clips.Ladder = turnAround(clips.Ladder, src, 'mixamorigHips');
      const mt = new THREE.Matrix4(), mp = new THREE.Matrix4();
      const links = [['Neck', 'mixamorigNeck'], ['Head', 'mixamorigHead']].filter(([q, h]) => ch.bones[q] && tb[h]).map(([q, h]) => {
        const qb = ch.bones[q], hb = tb[h];
        return { qb, hb, p0: qb.position.clone(), s0: qb.scale.clone(), m0: new THREE.Matrix4().copy(ch.root.matrixWorld).invert().multiply(hb.matrixWorld).invert().multiply(new THREE.Matrix4().copy(ch.root.matrixWorld).invert().multiply(qb.matrixWorld)) };
      });
      const follow = () => {
        ch.root.updateMatrixWorld(true);
        for (const { qb, hb, m0 } of links) {
          hb.updateWorldMatrix(true, false);
          mt.copy(hb.matrixWorld).multiply(m0);
          qb.parent.updateWorldMatrix(true, false);
          mt.premultiply(mp.copy(qb.parent.matrixWorld).invert());
          mt.decompose(qb.position, qb.quaternion, qb.scale);
          qb.updateWorldMatrix(false, true);
        }
      };
      const repousa = () => { for (const { qb, p0, s0 } of links) { qb.position.copy(p0); qb.scale.copy(s0); } };
      mx = { mixer, clips, repousa, follow, sync: () => { run(list, hipsM, sH, tH, tH.y / Math.max(0.01, sH.y)); follow(); } };
    }
  }
  const sync = () => { if (group.visible && !(mx && mx.active)) syncQ(); };

  const arms = ['Left', 'Right'].map(sd => ({ sd, up: tb[`mixamorig${sd}Arm`], lo: tb[`mixamorig${sd}ForeArm`], hd: tb[`mixamorig${sd}Hand`], k: sd === 'Left' ? 1 : -1 }))
    .filter(a => a.up && a.lo && a.hd);
  const wq = new THREE.Quaternion(), pq = new THREE.Quaternion(), aq = new THREE.Quaternion();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), PL = new THREE.Vector3();
  const aimBone = (bone, from, to) => {
    aq.setFromUnitVectors(from, to);
    bone.getWorldQuaternion(wq).premultiply(aq);
    bone.parent.getWorldQuaternion(pq);
    bone.quaternion.copy(pq.invert().multiply(wq));
    bone.updateWorldMatrix(false, true);
  };
  const holdIK = hold => {
    ch.root.updateMatrixWorld(true);
    for (const a of arms) {
      if (hold.one && hold.one.sd !== a.sd) continue;
      a.up.updateWorldMatrix(true, true);
      const S = a.up.getWorldPosition(A.set(0, 0, 0)).clone();
      const E0 = a.lo.getWorldPosition(B.set(0, 0, 0)).clone(), H0 = a.hd.getWorldPosition(C.set(0, 0, 0)).clone();
      const L1 = E0.distanceTo(S), L2 = H0.distanceTo(E0);
      const T = hold.one ? S.clone().add(D.set(a.k * hold.one.x, -(L1 + L2) * hold.one.k, hold.one.z).applyQuaternion(ch.root.getWorldQuaternion(pq)).lerp(H0.clone().sub(S), hold.one.w))
        : ch.root.localToWorld(D.set(hold.c.x + a.k * hold.hw, hold.c.y + 0.12, hold.c.z)).clone();
      if (hold.at && hold.atK > 0) T.lerp(hold.at, hold.atK);
      const dir = T.clone().sub(S); let d = dir.length(); dir.divideScalar(d || 1);
      d = Math.min(Math.max(d, Math.abs(L1 - L2) + 0.01), L1 + L2 - 0.005);
      PL.set(a.k * 0.6, -0.8, -0.25); PL.applyQuaternion(ch.root.getWorldQuaternion(pq));
      PL.addScaledVector(dir, -PL.dot(dir)).normalize();
      const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
      E.copy(S).addScaledVector(dir, x).addScaledVector(PL, h);
      aimBone(a.up, E0.clone().sub(S).normalize(), E.clone().sub(S).normalize());
      a.lo.updateWorldMatrix(true, true);
      const E1 = a.lo.getWorldPosition(A.set(0, 0, 0)).clone(), H1 = a.hd.getWorldPosition(B.set(0, 0, 0)).clone();
      aimBone(a.lo, H1.sub(E1).normalize(), S.clone().addScaledVector(dir, d).sub(E1).normalize());
    }
  };
  return { group, model, parts, sync, syncQ, bones: tb, pairs, mx, holdIK };
}

const NECK_Y = 1.50, NECK_TOP = 1.60, NECK_R = 0.1, NECK_Z0 = -0.015, COLLAR_TUBE = 0.034, COLLAR_LIFT = 0.025;
const inHood = (x, y, z) => y > NECK_Y && (y > NECK_TOP || Math.hypot(x, z - NECK_Z0) < NECK_R);

function neckCut(material, keepHood) {
  const n = v => v.toFixed(3);
  material.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = position;');
    s.fragmentShader = 'varying vec3 vRest;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>\n  bool hoodPart = vRest.y > ${n(NECK_Y)} && (vRest.y > ${n(NECK_TOP)} || length(vec2(vRest.x, vRest.z - (${n(NECK_Z0)}))) < ${n(NECK_R)});
  if (hoodPart != ${keepHood}) discard;`);
  };
  material.customProgramCacheKey = () => `neck-${keepHood}`;
}

function makeCollar(o) {
  const tube = collarGeometry(o.geometry);
  if (!tube) return null;
  const m = o.clone();
  m.geometry = tube; m.material = o.material.clone();
  m.material.normalMap = null;
  o.parent.add(m);
  m.bind(o.skeleton, o.bindMatrix);
  return m;
}

function collarGeometry(geo) {
  const pos = geo.attributes.position, near = [];
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 1.44 && pos.getY(i) < 1.68 && Math.hypot(pos.getX(i), pos.getZ(i) - NECK_Z0) < 0.2) near.push(i);
  if (near.length < 10) return null;
  const N = 28, ys = [];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2, px = Math.cos(a) * NECK_R, pz = NECK_Z0 + Math.sin(a) * NECK_R;
    const best = near.map(i => [Math.hypot(pos.getX(i) - px, pos.getZ(i) - pz), i]).sort((u, w) => u[0] - w[0]).slice(0, 6);
    ys.push(Math.min(NECK_TOP, best.reduce((s, [, i]) => s + pos.getY(i), 0) / best.length));
  }
  const smooth = ys.map((_, k) => (ys[(k + N - 2) % N] + ys[(k + N - 1) % N] + ys[k] + ys[(k + 1) % N] + ys[(k + 2) % N]) / 5);
  const ring = smooth.map((y, k) => new THREE.Vector3(Math.cos((k / N) * Math.PI * 2) * NECK_R, y + COLLAR_LIFT, NECK_Z0 + Math.sin((k / N) * Math.PI * 2) * NECK_R));
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 56, COLLAR_TUBE, 12, true);
  const tp = tube.attributes.position, count = tp.count, v = new THREE.Vector3();
  const copy = name => ({ src: geo.attributes[name], out: [] });
  const attrs = ['skinIndex', 'skinWeight', 'uv'].filter(n => geo.attributes[n]).map(n => [n, copy(n)]);
  for (let j = 0; j < count; j++) {
    v.fromBufferAttribute(tp, j);
    let bi = near[0], bd = Infinity;
    for (const i of near) { const d = (pos.getX(i) - v.x) ** 2 + (pos.getY(i) - v.y) ** 2 + (pos.getZ(i) - v.z) ** 2; if (d < bd) { bd = d; bi = i; } }
    for (const [n, a] of attrs) { const from = n === 'uv' ? near[0] : bi; for (let c = 0; c < a.src.itemSize; c++) a.out.push(a.src.getComponent(from, c)); }
  }
  tube.deleteAttribute('uv');
  for (const [n, a] of attrs) tube.setAttribute(n, new THREE.BufferAttribute(new a.src.array.constructor(a.out), a.src.itemSize, a.src.normalized));
  return tube;
}

export function buildHangingSuit(hazGltf) {
  const group = new THREE.Group();
  hazGltf.scene.traverse(o => {
    if (!o.isMesh || o.material.name !== 'HazSuit') return;
    const geo = o.geometry, pos = geo.attributes.position;
    const idx = geo.index ? geo.index.array : Array.from({ length: pos.count }, (_, i) => i);
    const body = [];
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]];
      if (t.some(k => !inHood(pos.getX(k), pos.getY(k), pos.getZ(k)))) body.push(...t);
    }
    const bodyGeo = geo.clone(); bodyGeo.setIndex(body);
    bodyGeo.deleteAttribute('skinIndex'); bodyGeo.deleteAttribute('skinWeight');
    bodyGeo.boundingBox = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const k of body) bodyGeo.boundingBox.expandByPoint(v.fromBufferAttribute(pos, k));
    const mat = o.material.clone(); neckCut(mat, false);
    group.add(new THREE.Mesh(bodyGeo, mat));
    const collar = collarGeometry(geo);
    if (collar) {
      collar.deleteAttribute('skinIndex'); collar.deleteAttribute('skinWeight');
      const cm = o.material.clone(); cm.normalMap = null;
      group.add(new THREE.Mesh(collar, cm));
    }
  });
  return group.children.length ? group : null;
}

function splitSuit(model) {
  const parts = {};
  const meshes = [];
  model.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    o.material = o.material.clone();
    const name = o.material.name.replace('Haz', '');
    (parts[name] ||= []).push(o);
    if (name === 'Gloves') { o.geometry = addGripShape(o.geometry); o.updateMorphTargets(); }
  }
  for (const o of parts.Suit || []) {
    const geo = o.geometry, pos = geo.attributes.position;
    const idx = geo.index ? geo.index.array : Array.from({ length: pos.count }, (_, i) => i);
    const body = [], hood = [];
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]];
      const n = t.filter(k => inHood(pos.getX(k), pos.getY(k), pos.getZ(k))).length;
      if (n > 0) hood.push(...t);
      if (n < 3) body.push(...t);
    }
    const bodyGeo = geo.clone(); bodyGeo.setIndex(body);
    const hoodGeo = geo.clone(); hoodGeo.setIndex(hood);
    const h = o.clone();
    h.geometry = hoodGeo; h.material = o.material.clone();
    o.geometry = bodyGeo;
    o.parent.add(h);
    h.bind(o.skeleton, o.bindMatrix);
    (parts.Hood ||= []).push(h);
    const collar = makeCollar(o);
    if (collar) (parts.Collar ||= []).push(collar);
    neckCut(o.material, false); neckCut(h.material, true);
  }
  return parts;
}

function fitHeadInHazmat(ch, haz, opts = {}) {
  const heads = [];
  ch.model.traverse(o => { if (o.isSkinnedMesh && (/_Head$/.test(o.name) || /_Head$/.test(o.parent?.name || ''))) heads.push(o); });
  if (!heads.length || !haz.bones.mixamorigHead || !haz.bones.mixamorigHeadTop_End) return null;
  ch.root.updateMatrixWorld(true);
  const fits = [], box = new THREE.Box3();
  for (const h of heads) box.union(new THREE.Box3().setFromObject(h, true));
  const c = box.getCenter(new THREE.Vector3());
  const a = haz.bones.mixamorigHead.getWorldPosition(new THREE.Vector3()), b = haz.bones.mixamorigHeadTop_End.getWorldPosition(new THREE.Vector3());
  const mid = a.add(b).multiplyScalar(0.5);
  for (const h of heads) fits.push({ h, orig: h.geometry, geo: h.geometry.clone(), inv: new THREE.Matrix4().copy(h.matrixWorld).invert() });
  for (const f of fits) {
    const bone = f.h.skeleton.bones.findIndex(b => b.name === 'Head'), si = f.geo.attributes.skinIndex, sw = f.geo.attributes.skinWeight;
    if (bone < 0) continue;
    for (let i = 0; i < si.count; i++) { si.setXYZW(i, bone, 0, 0, 0); sw.setXYZW(i, 1, 0, 0, 0); }
  }
  let neck = null;
  const skinMat = heads.map(h => h.material).find(m => m.name === 'Skin');
  if (skinMat && haz.bones.mixamorigNeck) {
    const from = haz.bones.mixamorigNeck.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.02, 0));
    const to = mid.clone().add(new THREE.Vector3(0, -0.035, -0.035)), dir = to.clone().sub(from);
    neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, dir.length(), 10), skinMat.clone());
    neck.position.copy(from).addScaledVector(dir, 0.5);
    neck.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    neck.castShadow = true; neck.visible = false;
    ch.root.add(neck); neck.updateMatrixWorld(true);
    haz.bones.mixamorigNeck.attach(neck);
  }
  let on = false;
  const set = ({ scale = 0.7, shift = [0, -0.03, -0.035] } = {}) => {
    const target = mid.clone().add(new THREE.Vector3(...shift));
    for (const f of fits) {
      const cl = c.clone().applyMatrix4(f.inv), tl = target.clone().applyMatrix4(f.inv);
      const src = f.orig.attributes.position, pos = f.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v3.fromBufferAttribute(src, i).sub(cl).multiplyScalar(scale).add(tl);
        pos.setXYZ(i, v3.x, v3.y, v3.z);
      }
      pos.needsUpdate = true; f.geo.computeBoundingSphere(); f.geo.computeBoundingBox();
    }
  };
  set(opts);
  return { set, neck, use: v => { on = v; for (const f of fits) f.h.geometry = on ? f.geo : f.orig; }, size: box.getSize(new THREE.Vector3()), center: c, mid };
}
const v3 = new THREE.Vector3();

const MX_MAP = { Idle: 'Idle', Walk: 'Walk', Run: 'Run', Interact: 'Lever', Ladder: 'Ladder', Pickup: 'Pickup', Crouch: 'Crouch' };
const MX_RATE = { Walk: 2.2 / 1.65, Run: 4 / 4.3, Ladder: 1 / 0.6 };
const MX_ACT_SPEED = { Interact: 2.4, Pickup: 2.0 };
const MX_Q = { Ladder: 'Walk', Pickup: 'Interact', Crouch: 'Idle', Lever: 'Interact' };

function createMixamoPlayer(mx) {
  const { mixer, clips } = mx;
  const acts = {};
  const act = n => (acts[n] ||= mixer.clipAction(clips[n]));
  let base = null, baseName = '';
  const has = name => !!clips[MX_MAP[name]];
  function playBase(name, speed = 1) {
    const cn = MX_MAP[name];
    if (!clips[cn]) return false;
    const a = act(cn);
    a.timeScale = speed * (MX_RATE[name] || 1);
    if (baseName === cn) return true;
    a.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.2).play();
    if (base) base.fadeOut(0.2);
    base = a; baseName = cn;
    return true;
  }
  function playAction(name, { speed = 1, hold = false } = {}) {
    const cn = MX_MAP[name];
    if (!clips[cn]) return Promise.resolve();
    const a = act(cn);
    a.reset(); a.timeScale = speed * (MX_ACT_SPEED[name] || 1); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    a.fadeIn(0.15).play();
    if (base && !hold) base.fadeOut(0.15);
    return new Promise(res => {
      const done = e => {
        if (e.action !== a) return;
        mixer.removeEventListener('finished', done);
        if (!hold) { a.fadeOut(0.2); if (base) base.reset().fadeIn(0.2).play(); }
        res();
      };
      mixer.addEventListener('finished', done);
    });
  }
  function stopAll() { mixer.stopAllAction(); base = null; baseName = ''; }
  return { playBase, playAction, stopAll, has, mixer, get base() { return base; } };
}

const C = {
  shirt: '#8a9299', shirtDark: '#6f777e', pants: '#1f2b45', boots: '#141414',
  suit: '#f2c200', pvcWhite: '#ecece6', glove: '#1d7a3e', mask: '#2a2f34', cartridge: '#d9a300',
};

function criarProtetor(ch, hc) {
  const malhas = []; ch.model.traverse(o => { if (o.isSkinnedMesh) malhas.push(o); });
  ch.root.updateMatrixWorld(true);
  for (const m of malhas) { m.skeleton.update(); m.computeBoundingSphere(); m.computeBoundingBox(); }
  const rc = new THREE.Raycaster();
  const bate = (de, para) => { rc.set(de, para.clone().sub(de).normalize()); return rc.intersectObjects(malhas, false)[0]?.point; };
  const Y = 1.578, Z = hc.z + 0.012, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const orelha = s => bate(V(hc.x + s * 0.5, Y, Z), V(hc.x, Y, Z))?.x ?? hc.x + s * 0.1;
  const eixoZ = hc.z - 0.035;
  const volta = (graus, y, minimo) => {
    const a = THREE.MathUtils.degToRad(graus), dir = V(Math.sin(a), 0, Math.cos(a)), eixo = V(hc.x, y, eixoZ);
    const pele = bate(eixo.clone().addScaledVector(dir, 0.4), eixo);
    return eixo.addScaledVector(dir, Math.max(minimo, pele ? Math.hypot(pele.x - hc.x, pele.z - eixoZ) + 0.0065 : minimo));
  };

  const grupo = new THREE.Group(), fit = new THREE.Group(); grupo.add(fit);
  const espuma = new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: 0.55, metalness: 0 });
  const fio = new THREE.MeshStandardMaterial({ color: '#ff6a00', roughness: 0.4, metalness: 0 });
  const perfil = [[0, 0], [0.0028, 0.0008], [0.0042, 0.0025], [0.0048, 0.005], [0.0055, 0.012], [0.0055, 0.0145], [0.0048, 0.016], [0.0018, 0.016], [0.0018, 0.019], [0, 0.019]];
  const bala = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const pontas = [1, -1].map(s => {
    const x = orelha(s);
    const plugue = new THREE.Mesh(bala, espuma);
    plugue.position.set(x - s * 0.004, Y, Z);
    plugue.rotation.z = -s * Math.PI / 2;
    fit.add(plugue);
    return V(x + s * 0.0145, Y, Z);
  });
  const curva = new THREE.CatmullRomCurve3([
    pontas[0], volta(95, 1.545, 0.09), volta(125, 1.5, 0.06), volta(150, 1.472, 0.06), volta(180, 1.462, 0.06),
    volta(210, 1.472, 0.06), volta(235, 1.5, 0.06), volta(265, 1.545, 0.09), pontas[1],
  ], false, 'centripetal');
  const cordao = new THREE.Mesh(new THREE.TubeGeometry(curva, 80, 0.0022, 8), fio);
  fit.add(cordao);

  ch.attach('Head', grupo);
  cordao.castShadow = false;
  grupo.visible = false;
  const encaixar = (cabeca, { scale = 0.7, shift = [0, -0.03, -0.035] } = {}) => {
    if (!cabeca) { fit.scale.setScalar(1); fit.position.set(0, 0, 0); return; }
    fit.scale.setScalar(scale);
    fit.position.copy(cabeca.mid).add(V(...shift)).addScaledVector(cabeca.center, -scale);
  };
  return { grupo, encaixar, cordao };
}

function matrizFabrica(model, bone) {
  let mesh = null, i = -1;
  model.traverse(o => { if (!mesh && o.isSkinnedMesh && (i = o.skeleton.bones.indexOf(bone)) >= 0) mesh = o; });
  if (!mesh) return null;
  mesh.updateWorldMatrix(true, false);
  return mesh.matrixWorld.clone().multiply(mesh.bindMatrix.clone().invert()).multiply(mesh.skeleton.boneInverses[i].clone().invert());
}

function medirPontas(root, model, nomes, fabrica = false) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), v = new THREE.Vector3(), out = {};
  const bones = {};
  model.traverse(o => { if (o.isBone) bones[o.name] = o; });
  model.traverse(o => { if (o.isSkinnedMesh) o.skeleton.update(); });
  for (const [ponta, lista] of Object.entries(nomes)) {
    const bone = bones[lista[0]];
    if (!bone) continue;
    const box = new THREE.Box3();
    model.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const idx = new Set(o.skeleton.bones.map((b, i) => (lista.includes(b.name) ? i : -1)).filter(i => i >= 0));
      const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
      for (let i = 0; i < si.count; i++) {
        let w = 0;
        for (let k = 0; k < 4; k++) if (idx.has(si.getComponent(i, k))) w += sw.getComponent(i, k);
        if (w >= 0.5) box.expandByPoint(o.localToWorld(fabrica ? v.fromBufferAttribute(o.geometry.attributes.position, i) : o.getVertexPosition(i, v)).applyMatrix4(inv));
      }
    });
    if (box.isEmpty()) continue;
    const invFab = fabrica ? matrizFabrica(model, bone)?.invert() : null;
    const local = p => (invFab ? root.localToWorld(p).applyMatrix4(invFab) : bone.worldToLocal(root.localToWorld(p)));
    if (ponta.startsWith('hand')) { out[ponta] = { bone, palm: local(box.getCenter(new THREE.Vector3())) }; continue; }
    const c = box.getCenter(new THREE.Vector3());
    const heel = new THREE.Vector3(c.x, box.min.y, box.min.z), toe = new THREE.Vector3(c.x, box.min.y, box.max.z);
    const ball = heel.clone().lerp(toe, 0.7), mid = heel.clone().lerp(toe, 0.5);
    out[ponta] = { bone, heel: local(heel), ball: local(ball), toe: local(toe), mid: local(mid) };
  }
  return out;
}

export function createOperator(gltf, hazGltf, bioTex, animGltf) {
  const ch = createCharacter(gltf);
  const mat = (color, rough = 0.45) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });
  let headObj = null;
  ch.model.traverse(o => { if (!headObj && /_Head$/.test(o.name)) headObj = o; });
  ch.root.updateMatrixWorld(true);
  const hb = new THREE.Box3().setFromObject(headObj, true).applyMatrix4(ch.root.matrixWorld.clone().invert());
  const hsize = hb.getSize(new THREE.Vector3());
  const hc = hb.getCenter(new THREE.Vector3());
  const R = Math.max(hsize.x, hsize.z) * 0.5;

  const pieces = {};
  pieces.boots = ['L', 'R'].map(s => {
    const foot = ch.boneWorld(`Foot${s}`), knee = ch.boneWorld(`LowerLeg${s}`);
    const h = (knee.y - foot.y) * 0.75;
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.092, h, 14), mat('#141414', 0.45));
    g.position.set(foot.x, foot.y + h / 2, foot.z);
    return ch.attach(`LowerLeg${s}`, g);
  });
  pieces.gloves = ['L', 'R'].flatMap(s => {
    const wrist = ch.boneWorld(`Wrist${s}`), elbow = ch.boneWorld(`LowerArm${s}`);
    const dir = wrist.clone().sub(elbow); const len = dir.length() * 0.7;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, len, 12), mat(C.glove, 0.6));
    cuff.position.copy(wrist).addScaledVector(dir.normalize(), -len / 2 + 0.02);
    cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), mat(C.glove, 0.6));
    hand.scale.set(1, 1.25, 0.8);
    hand.position.copy(wrist).addScaledVector(dir, 0.07);
    return [ch.attach(`LowerArm${s}`, cuff), ch.attach(`Wrist${s}`, hand)];
  });
  const mask = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 20, 14, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.22, Math.PI * 0.62), mat(C.mask, 0.35));
  shell.rotation.y = 0; mask.add(shell);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 20, 10, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.27, Math.PI * 0.23),
    new THREE.MeshStandardMaterial({ color: '#9fc6dc', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55 }));
  mask.add(visor);
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.28, R * 0.28, R * 0.22, 16), mat(C.cartridge, 0.5));
    c.rotation.x = Math.PI / 2;
    const cg = new THREE.Group(); cg.add(c);
    cg.position.set(s * R * 0.55, -R * 0.45, R * 0.82); cg.rotation.y = s * 0.55;
    mask.add(cg);
  }
  mask.position.copy(hc).add(new THREE.Vector3(0, -R * 0.05, R * 0.06));
  pieces.mask = ch.attach('Head', mask);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 22, 16, Math.PI * 0.85, Math.PI * 1.3, 0, Math.PI * 0.8), mat(C.suit, 0.45));
  hood.position.copy(hc).add(new THREE.Vector3(0, 0, -R * 0.06));
  pieces.hood = ch.attach('Head', hood);
  const crachaTex = badgeTexture();
  let crachaFoto = null;
  const setCracha = ({ nome, foto } = {}) => { crachaFoto = foto || null; crachaTex.redesenhar({ nome, foto }); };
  const badge = cartaoCracha(crachaTex);
  const chest = ch.boneWorld('Chest');
  const bx = chest.x + 0.08, by = chest.y + 0.05;
  let badgeZ = chest.z + 0.17;
  {
    const bodies = []; ch.model.traverse(o => { if (o.isSkinnedMesh && !/Head/.test(o.name)) bodies.push(o); });
    const rc = new THREE.Raycaster();
    const zs = [[0, 0], [-0.027, -0.036], [0.027, -0.036], [-0.027, 0.036], [0.027, 0.036]].map(([dx, dy]) => {
      rc.set(new THREE.Vector3(bx + dx, by + dy, chest.z + 1), new THREE.Vector3(0, 0, -1));
      return rc.intersectObjects(bodies, false)[0]?.point.z;
    }).filter(z => z !== undefined);
    if (zs.length) badgeZ = Math.max(...zs) + 0.0025;
  }
  badge.position.set(bx, by, badgeZ);
  pieces.badge = ch.attach('Chest', badge);
  const protetor = criarProtetor(ch, hc);
  pieces.protetor = protetor.grupo;
  let comProtetor = false;

  const haz = hazGltf ? createHazmat(ch, hazGltf, HEIGHT, animGltf) : null;
  const mxp = haz?.mx ? createMixamoPlayer(haz.mx) : null;
  let qOnly = 0;
  if (haz && bioTex) {
    ch.root.updateMatrixWorld(true);
    const wp = n => ch.root.worldToLocal(haz.bones[n].getWorldPosition(new THREE.Vector3()));
    const chest = wp('mixamorigSpine2'), aL = wp('mixamorigLeftArm'), aR = wp('mixamorigRightArm');
    const marcas = suitDecals({ frame: ch.root, target: haz.model, bio: bioTex, badgeTex: crachaTex, chestY: chest.y + 0.03, shoulderL: aL.clone().add(new THREE.Vector3(0.06, 0.03, 0)), shoulderR: aR.clone().add(new THREE.Vector3(-0.06, 0.03, 0)),
      parent: { chest: haz.bones.mixamorigSpine2, shoulderL: haz.bones.mixamorigLeftArm, shoulderR: haz.bones.mixamorigRightArm } });
    pieces.badgeTraje = marcas.badge;
  }
  const headFit = haz ? fitHeadInHazmat(ch, haz) : null;
  const ends = {
    base: {
      ...medirPontas(ch.root, ch.model, { footL: ['FootL'], footR: ['FootR'] }, true),
      ...medirPontas(ch.root, ch.model, { handL: ['WristL', 'Index1L', 'Middle1L', 'Ring1L', 'Pinky1L'], handR: ['WristR', 'Index1R', 'Middle1R', 'Ring1R', 'Pinky1R'] }),
    },
    haz: haz ? medirPontas(ch.root, haz.model, {
      footL: ['mixamorigLeftFoot', 'mixamorigLeftToeBase', 'mixamorigLeftToe_End'], footR: ['mixamorigRightFoot', 'mixamorigRightToeBase', 'mixamorigRightToe_End'],
      handL: ['mixamorigLeftHand'], handR: ['mixamorigRightHand'],
    }) : null,
  };
  const bodyMeshes = [];
  ch.model.traverse(o => { if (o.isSkinnedMesh && !/_Head$/.test(o.name) && !/_Head$/.test(o.parent?.name || '')) bodyMeshes.push(o); });

  const show = (part, on) => { for (const o of haz.parts[part] || []) o.visible = on; };
  const tint = (part, color) => {
    for (const o of haz.parts[part] || []) {
      const orig = (o.material.userData.color ||= o.material.color.clone());
      o.material.color.copy(orig);
      if (color) o.material.color.set(color);
    }
  };
  let stage = -1;
  function verProtetor() {
    pieces.protetor.visible = comProtetor && stage < 5;
    const no = stage >= 1 && headFit;
    protetor.encaixar(no ? headFit : null, stage >= 4 ? { scale: 0.7 } : { scale: 0.8, shift: [0, -0.065, -0.035] });
  }
  const setProtetor = on => { comProtetor = on; verProtetor(); };
  function setOutfit(n) {
    stage = n;
    const suit = n >= 1;
    ch.recolor('Skin', suit ? C.suit : '#9e6b3d', { meshName: 'Body', rough: suit ? 0.45 : 0.6 });
    ch.recolor('Worker_Yellow', suit ? C.suit : C.shirt, { meshName: 'Body', rough: suit ? 0.42 : 0.8 });
    ch.recolor('Worker_Vest', suit ? C.suit : C.shirtDark, { meshName: 'Body', rough: suit ? 0.42 : 0.8 });
    ch.recolor('LightBrown', suit ? C.suit : '#2b2b2b', { meshName: 'Body' });
    ch.recolor('Brown', suit ? C.suit : C.pants, { rough: suit ? 0.42 : 0.85 });
    ch.recolor('Brown2', suit ? '#d9ae00' : '#18223a', { rough: suit ? 0.42 : 0.85 });
    ch.recolor('Grey', C.boots, { rough: n >= 2 ? 0.45 : 0.7 });
    ch.recolor('Black', '#0d0d0d');
    for (const { mesh, mat: m } of ch.mats.Worker_Yellow || []) if (/Head/.test(mesh.name + mesh.parent?.name)) m.visible = false;
    for (const b of pieces.boots) b.visible = n >= 2;
    for (const g of pieces.gloves) g.visible = n >= 3;
    pieces.mask.visible = n >= 4;
    pieces.hood.visible = n >= 5;
    pieces.badge.visible = n < 1;
    if (headFit?.neck && !suit) headFit.neck.visible = false;
    if (haz) {
      haz.group.visible = suit;
      headFit?.set(n >= 4 ? { scale: 0.7 } : { scale: 0.8, shift: [0, -0.065, -0.035] });
      headFit?.use(suit);
      if (headFit?.neck) headFit.neck.visible = suit && n < 5;
      for (const m of bodyMeshes) m.visible = !suit;
      if (suit) {
        for (const k of ['boots', 'gloves']) for (const o of pieces[k]) o.visible = false;
        pieces.mask.visible = false; pieces.hood.visible = false;
        tint('Boots', n >= 2 ? null : '#6a6e73');
        tint('Gloves', n >= 3 ? null : '#9e6b3d');
        show('Mask', n >= 4); show('Filter', n >= 4); show('Hood', n >= 5); show('Collar', n < 5);
      }
    }
    verProtetor();
  }
  setOutfit(0);

  let fade = 1;
  function setFade(a) {
    a = THREE.MathUtils.clamp(a, 0, 1);
    if (a === fade) return;
    fade = a;
    for (const m of [ch.model, haz?.model]) m?.traverse(o => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const orig = (m.userData.fadeOrig ||= { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite });
        const t = a < 1 || orig.transparent;
        if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; }
        m.opacity = orig.opacity * a;
        m.depthWrite = a < 1 ? false : orig.depthWrite;
      }
    });
    ch.model.visible = a > 0.02;
    if (haz) haz.model.visible = a > 0.02;
  }

  let frame = null, held = null, lastFrame = null, peso = 0;
  const playBase = (name, speed = 1) => {
    if (name === 'Ladder') ch.playBase('Idle');
    else ch.playBase(MX_Q[name] || name, speed);
    mxp?.playBase(name, speed);
  };
  const playAction = (name, opts = {}) => {
    semEscada();
    const q = ch.playAction(MX_Q[name] || name, opts);
    if (mxp?.has(name)) return Promise.all([q, mxp.playAction(name, opts)]).then(() => {});
    if (mxp) { qOnly++; if (!opts.hold) q.then(() => { qOnly = Math.max(0, qOnly - 1); }); }
    return q;
  };
  const semEscada = () => { frame = held = lastFrame = null; peso = 0; };
  const stopAll = () => { semEscada(); ch.stopAll(); mxp?.stopAll(); haz?.mx?.repousa?.(); qOnly = 0; };
  let hold = null;
  const mxSteps = mxp ? createFootTrigger(ch.root, animGltf.scene, ['mixamorigLeftFoot', 'mixamorigRightFoot'], Object.values(haz.mx.clips)) : null;
  const at = bone => () => bone.getWorldPosition(new THREE.Vector3());
  const repouso = (bone, mundo = bone.getWorldQuaternion(new THREE.Quaternion())) => ch.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(mundo);
  const dirTo = (a, c) => c.getWorldPosition(new THREE.Vector3()).sub(a.getWorldPosition(new THREE.Vector3())).normalize();
  const inRoot = v => v.applyQuaternion(ch.root.getWorldQuaternion(new THREE.Quaternion()));
  const hazRig = haz && (() => {
    ch.root.updateMatrixWorld(true);
    const b = n => haz.bones[`mixamorig${n}`], limb = (a, c, d) => ({ up: b(a), lo: b(c), end: at(b(d)) });
    const arm = (sd, k) => ({ ...limb(`${sd}Arm`, `${sd}ForeArm`, `${sd}Hand`),
      turn: createHandTurner(b(`${sd}Hand`), dirTo(b(`${sd}Hand`), b(`${sd}HandIndex1`) || b('LeftHandIndex1')), inRoot(new THREE.Vector3(-k, 0, 0)), k) });
    const pe = s => { const bone = b(`${s}Foot`); return { ...limb(`${s}UpLeg`, `${s}Leg`, `${s}Foot`), bone, rest: repouso(bone) }; };
    return { hips: b('Hips'), handL: arm('Left', 1), handR: arm('Right', -1), footL: pe('Left'), footR: pe('Right') };
  })();
  const fingerCurls = [];
  const baseRig = (() => {
    const b = ch.bones;
    ch.root.updateMatrixWorld(true);
    const arm = s => {
      const hand = b[`Wrist${s}`];
      const fingers = dirTo(hand, b[`Middle1${s}`]), palm = inRoot(new THREE.Vector3(0, -1, 0));
      const turn = createHandTurner(hand, fingers, palm, s === 'L' ? 1 : -1);
      const curl = createFingerCurl(['Index', 'Middle', 'Ring', 'Pinky'].map(f => [1, 2, 3].map(n => b[`${f}${n}${s}`])), hand, fingers, palm);
      fingerCurls.push(curl);
      return { up: b[`UpperArm${s}`], lo: b[`LowerArm${s}`], end: at(hand), turn, after: (root, w, bar) => { turn(root, w, bar); curl.curl(w); } };
    };
    const leg = s => {
      const lo = b[`LowerLeg${s}`], foot = b[`Foot${s}`];
      const tip = lo.worldToLocal(foot.getWorldPosition(new THREE.Vector3()));
      const end = () => lo.localToWorld(tip.clone());
      const fab = new THREE.Quaternion();
      matrizFabrica(ch.model, foot).decompose(new THREE.Vector3(), fab, new THREE.Vector3());
      return { up: b[`UpperLeg${s}`], lo, end, bone: foot, rest: repouso(foot, fab), after: (root, w = 1) => { foot.position.copy(foot.parent.worldToLocal(foot.getWorldPosition(new THREE.Vector3()).lerp(end(), w))); foot.updateMatrixWorld(true); } };
    };
    return { hips: b.Body, handL: arm('L'), handR: arm('R'), footL: leg('L'), footR: leg('R') };
  })();
  const grip = (l, r) => { for (const o of haz?.parts.Gloves || []) o.morphTargetInfluences[0] = Math.max(l, r); };
  const mexidos = new Map();
  const guarda = rig => {
    for (const o of Object.values(rig)) for (const bone of o.isBone ? [o] : [o.up, o.lo, o.bone]) if (bone && !mexidos.has(bone)) mexidos.set(bone, { p: bone.position.clone(), q: bone.quaternion.clone() });
  };
  const devolve = () => { for (const [bone, v] of mexidos) { bone.position.copy(v.p); bone.quaternion.copy(v.q); } mexidos.clear(); };
  const quadril = createSpring();
  const QUADRIL_FRENTE = 0.12, QUADRIL_LADO = 0.045;
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  function falta(rig, limbs, ends, perna = 0.97, braco = 0.98) {
    let d = 0;
    for (const m of limbs) {
      const r = rig[m.name], e = ends[m.name];
      if (m.hold < 1 || !m.name.startsWith('foot') || !r || !e) continue;
      const hip = r.up.getWorldPosition(va), knee = r.lo.getWorldPosition(vb), ankle = r.end();
      const alcance = (hip.distanceTo(knee) + knee.distanceTo(ankle)) * perna;
      const solaTornozelo = e.bone.localToWorld(e[m.ref].clone()).sub(e.bone.getWorldPosition(vc));
      const alvo = m.at.clone().sub(solaTornozelo);
      const h = Math.hypot(hip.x - alvo.x, hip.z - alvo.z);
      d = Math.max(d, hip.y - alvo.y - Math.sqrt(Math.max(0, alcance * alcance - h * h)));
    }
    const frente = va.set(0, 0, 0.08).applyQuaternion(ch.root.getWorldQuaternion(new THREE.Quaternion())).clone();
    for (const m of limbs) {
      const r = rig[m.name];
      if (!(m.planted || m.slide) || !m.name.startsWith('hand') || !r) continue;
      const sh = r.up.getWorldPosition(va), el = r.lo.getWorldPosition(vb), wr = r.end();
      const alcance = (sh.distanceTo(el) + el.distanceTo(wr)) * braco;
      const alvo = m.at.clone().sub(frente);
      const h = Math.hypot(sh.x - alvo.x, sh.z - alvo.z), queda = sh.y - alvo.y;
      if (queda > 0) d = Math.max(d, queda - Math.sqrt(Math.max(0, alcance * alcance - h * h)));
    }
    return Math.min(d, 0.35);
  }
  function climbPose(rig, ends, dt) {
    ch.root.updateMatrixWorld(true);
    guarda(rig);
    const junto = Math.max(0, ...held.limbs.map(m => m.perto ?? 0)) * peso;
    if (junto > 0) {
      const lift = n => held.limbs.find(m => m.name === n)?.lift ?? 0;
      rig.hips.getWorldPosition(va).add(vb.set((lift('footR') - lift('footL')) * QUADRIL_LADO, 0, QUADRIL_FRENTE).multiplyScalar(junto).applyQuaternion(ch.root.getWorldQuaternion(new THREE.Quaternion())));
      rig.hips.position.copy(rig.hips.parent.worldToLocal(va));
      rig.hips.updateWorldMatrix(false, true);
    }
    const d = Math.max(quadril.step(falta(rig, held.limbs, ends) * peso, dt), falta(rig, held.limbs, ends, 0.993, 0.99) * peso);
    const hips = rig.hips;
    hips.getWorldPosition(va); va.y -= d;
    hips.position.copy(hips.parent.worldToLocal(va));
    hips.updateWorldMatrix(false, true);
    limbIK(ch.root, rig, held.limbs, ends, peso);
    const hands = held.limbs.filter(m => m.name.startsWith('hand'));
    grip(...(hands.length ? hands.map(m => m.grip * peso) : [0, 0]));
  }
  const ultimo = new THREE.Vector3();
  const update = dt => {
    devolve();
    if (ultimo.distanceTo(ch.root.position) > 0.3) { if (!frame) peso = 0; quadril.reset(); }
    ultimo.copy(ch.root.position);
    peso = THREE.MathUtils.clamp(peso + (frame ? dt : -dt) / 0.15, 0, 1);
    if (frame) held = frame;
    if (!peso) { held = null; quadril.reset(); grip(0, 0); }
    for (const f of fingerCurls) f.open();
    const travado = frame && frame.phase !== null;
    const clipNow = travado && mxp?.base;
    if (clipNow) { clipNow.timeScale = 0; clipNow.time = ((frame.phase + 0.92) % 1) * clipNow.getClip().duration; }
    const parado = (travado || frame?.kind === 'stair') && ch.mixer.clipAction(ch.clips.Idle);
    if (parado) parado.timeScale = 0;
    if (frame?.kind === 'stair' && ch.baseName === 'Idle' && mxp?.base) mxp.base.timeScale = 0;
    if (frame && frame !== lastFrame) for (const m of frame.limbs) if (m.land && m.name.startsWith('foot')) footBus.on?.({ who: ch.root, side: m.name === 'footL' ? 0 : 1, clip: 'Ladder', sup: m.sup });
    lastFrame = frame;
    ch.mixer.update(dt);
    if (!haz || !haz.group.visible) {
      mxSteps?.(null);
      if (held) climbPose(baseRig, ends.base, dt);
      if (!frame) ch.footStep();
      return;
    }
    if (mxp && qOnly === 0) { mxp.mixer.update(dt); haz.mx.active = true; haz.mx.sync(); mxSteps(frame ? null : mxp.base); }
    else { ch.footStep(); if (haz.mx) haz.mx.active = false; haz.syncQ(); }
    if (held) { climbPose(hazRig, ends.haz, dt); haz.mx?.follow(); }
    if (hold) haz.holdIK(hold);
  };
  return { ...ch, hazmat: haz, ends, headFit, setHold: h => { hold = h; }, setClimb: f => { frame = f; }, playBase, playAction, stopAll, update, pieces, setOutfit, setProtetor, setCracha, crachaTex, get crachaFoto() { return crachaFoto; }, setFade, get fade() { return fade; }, get outfit() { return stage; }, headCenter: hc, headRadius: R };
}

export function createSitter(ch, { arms = 0, armsR = arms, wheel = null } = {}) {
  const b = ch.bones;
  const legs = ['L', 'R'].map(s => ({ up: b[`UpperLeg${s}`], low: b[`LowerLeg${s}`], foot: b[`Foot${s}`] }));
  const hands = ['L', 'R'].map(s => ({ up: b[`UpperArm${s}`], low: b[`LowerArm${s}`], k: s === 'R' ? armsR : arms })).filter(h => h.up && h.low);
  const qa = new THREE.Quaternion(), qp = new THREE.Quaternion(), qw = new THREE.Quaternion(), rel = new THREE.Matrix4(), m4 = new THREE.Matrix4();
  const axis = new THREE.Vector3();
  const wrists = wheel ? ['L', 'R'].map((s, i) => ({ up: b[`UpperArm${s}`], lo: b[`LowerArm${s}`], hd: b[`Wrist${s}`], k: i ? -1 : 1, ang: wheel.ang[i] })).filter(h => h.up && h.lo && h.hd) : [];
  const all = [...legs.flatMap(L => [L.up, L.low, L.foot]), ...hands.flatMap(h => [h.up, h.low]), ...wrists.map(h => h.hd)];
  const posed = all.map(bone => ({ bone, p: bone.position.clone(), q: bone.quaternion.clone(), s: bone.scale.clone() }));
  let dirty = false;
  const restore = () => { if (dirty) for (const o of posed) { o.bone.position.copy(o.p); o.bone.quaternion.copy(o.q); o.bone.scale.copy(o.s); } dirty = false; };
  const keep = () => { for (const o of posed) { o.p.copy(o.bone.position); o.q.copy(o.bone.quaternion); o.s.copy(o.bone.scale); } dirty = true; };
  function bend(bone, angle) {
    ch.root.getWorldQuaternion(qw);
    qa.setFromAxisAngle(axis.set(1, 0, 0).applyQuaternion(qw), angle);
    bone.getWorldQuaternion(qw); bone.parent.getWorldQuaternion(qp);
    bone.quaternion.copy(qp.invert().multiply(qa.multiply(qw)));
    bone.updateMatrixWorld(true);
  }
  function apply(s = 1) {
    if (s <= 0.001) return;
    keep();
    ch.root.updateMatrixWorld(true);
    for (const L of legs) {
      rel.copy(L.low.matrixWorld).invert().multiply(L.foot.matrixWorld);
      bend(L.up, -s * Math.PI / 2);
      bend(L.low, s * Math.PI / 2);
      m4.copy(L.low.matrixWorld).multiply(rel);
      m4.premultiply(rel.copy(L.foot.parent.matrixWorld).invert());
      m4.decompose(L.foot.position, L.foot.quaternion, L.foot.scale);
      L.foot.updateMatrixWorld(true);
    }
    if (!wrists.length) for (const h of hands) { bend(h.up, -h.k * 1.0 * s); bend(h.low, -h.k * 0.5 * s); }
    else holdWheel();
  }
  const S = new THREE.Vector3(), E0 = new THREE.Vector3(), H0 = new THREE.Vector3(), T = new THREE.Vector3(), dir = new THREE.Vector3(), pole = new THREE.Vector3(), E = new THREE.Vector3();
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), aq = new THREE.Quaternion();
  function aim(bone, from, to) {
    aq.setFromUnitVectors(from.normalize(), to.normalize());
    bone.getWorldQuaternion(qw).premultiply(aq);
    bone.parent.getWorldQuaternion(qp);
    bone.quaternion.copy(qp.invert().multiply(qw));
    bone.updateWorldMatrix(false, true);
  }
  const giro = new THREE.Quaternion(), parado = new THREE.Quaternion();
  const MAOS_GIRO = 0.8;
  function holdWheel() {
    wheel.obj.updateWorldMatrix(true, false);
    const virou = wheel.obj.quaternion.angleTo(parado);
    giro.identity().slerp(wheel.obj.quaternion, virou > MAOS_GIRO ? MAOS_GIRO / virou : 1);
    for (const h of wrists) {
      h.up.updateWorldMatrix(true, true);
      h.up.getWorldPosition(S); h.lo.getWorldPosition(E0); h.hd.getWorldPosition(H0);
      const L1 = E0.distanceTo(S), L2 = H0.distanceTo(E0);
      wheel.obj.parent.localToWorld(T.copy(wheel.rim(h.ang)).applyQuaternion(giro).add(wheel.obj.position));
      T.addScaledVector(va.copy(S).sub(T).normalize(), 0.06);
      dir.copy(T).sub(S);
      let d = dir.length(); dir.normalize();
      d = Math.min(Math.max(d, Math.abs(L1 - L2) + 0.01), L1 + L2 - 0.005);
      pole.set(h.k * 0.6, -0.8, -0.25).applyQuaternion(ch.root.getWorldQuaternion(qa));
      pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
      E.copy(S).addScaledVector(dir, x).addScaledVector(pole, Math.sqrt(Math.max(0, L1 * L1 - x * x)));
      aim(h.up, va.copy(E0).sub(S), vb.copy(E).sub(S));
      h.lo.getWorldPosition(E0); h.hd.getWorldPosition(H0);
      aim(h.lo, va.copy(H0).sub(E0), vb.copy(S).addScaledVector(dir, d).sub(E0));
    }
  }
  return { restore, apply };
}
