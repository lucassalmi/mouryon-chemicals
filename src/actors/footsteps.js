import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const footBus = { on: null };

const SAMPLES = 120;
const PASSO = /walk|run|ladder/i;
const cache = new WeakMap();

export function contactTimes(clip, scene, feet) {
  let hit = cache.get(clip);
  if (hit) return hit;
  const model = SkeletonUtils.clone(scene);
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(clip).play();
  const bones = feet.map(n => model.getObjectByName(n));
  const v = new THREE.Vector3();
  const h = bones.map(() => []);
  for (let i = 0; i < SAMPLES; i++) {
    mixer.setTime(clip.duration * i / SAMPLES);
    model.updateMatrixWorld(true);
    bones.forEach((b, k) => h[k].push(b ? b.getWorldPosition(v).y : 0));
  }
  const flip = /ladder/i.test(clip.name) ? -1 : 1;
  hit = [];
  h.forEach((raw, side) => {
    const y = raw.map(a => a * flip);
    const min = Math.min(...y), range = Math.max(...y) - min;
    if (range < 1e-5) return;
    let armed = false;
    for (let i = 0; i < SAMPLES * 2; i++) {
      const a = y[i % SAMPLES];
      if (a > min + range * 0.5) armed = true;
      else if (armed && a <= min + range * 0.15) {
        armed = false;
        if (i >= SAMPLES) hit.push({ time: clip.duration * (i % SAMPLES) / SAMPLES, side });
        else if (!y.slice(0, i).some(b => b > min + range * 0.5)) hit.push({ time: clip.duration * i / SAMPLES, side });
      }
    }
  });
  hit = hit.filter((c, i) => hit.findIndex(d => d.side === c.side && Math.abs(d.time - c.time) < 1e-6) === i);
  cache.set(clip, hit);
  return hit;
}

export function createFootTrigger(who, scene, feet, clips = []) {
  for (const c of clips) if (PASSO.test(c.name)) contactTimes(c, scene, feet);
  let action = null, prev = 0;
  return base => {
    const clip = base?.getClip();
    if (!clip || !PASSO.test(clip.name)) { action = null; return; }
    const t = base.time;
    if (base !== action) { action = base; prev = t; return; }
    const from = prev; prev = t;
    if (t === from || base.getEffectiveWeight() < 0.5 || !footBus.on) return;
    const fwd = base.getEffectiveTimeScale() >= 0;
    for (const c of contactTimes(clip, scene, feet)) {
      const passed = fwd
        ? (t > from ? c.time > from && c.time <= t : c.time > from || c.time <= t)
        : (t < from ? c.time < from && c.time >= t : c.time < from || c.time >= t);
      if (passed) footBus.on({ who, side: c.side, clip: clip.name });
    }
  };
}
