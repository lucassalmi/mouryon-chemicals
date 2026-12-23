import * as THREE from 'three';
import { EPI_EFFECT_PRIORITY } from '../logic/text.js';
import { createBlood } from './blood.js';
import { cutLimb, LIMBS } from './limbs.js';
import { dryShader } from './dryskin.js';
import { V, rnd } from './fxUtil.js';

export function cheeseShader(mat, cell, uGrow) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uCell = { value: cell };
    sh.uniforms.uGrow = uGrow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHoleP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHoleP = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHoleP;\nuniform float uCell;\nuniform float uGrow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 hp = vHoleP / uCell; vec3 hc = floor(hp); vec3 hf = fract(hp) - 0.5;
        float hh = fract(sin(dot(hc, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        float hr = (0.2 + 0.18 * fract(hh * 7.31)) * smoothstep(0.0, 1.0, uGrow * 1.4 - fract(hh * 3.7) * 0.4);
        float hd = length(hf);
        if (hh > 0.42 && hd < hr) discard;
        if (hh > 0.42 && hd < hr + 0.1 * uGrow) diffuseColor.rgb *= 0.22;
      }`);
  };
  mat.customProgramCacheKey = () => 'moruyon-cheese';
  mat.needsUpdate = true;
}

export function installBodyFx(fx, ctx, k) {
  const { addBody, emitter, loop, remember, scene, smoke, spawn } = k;
  const op = () => ctx.op;
  const yawOf = () => op().root.rotation.y;
  const fwdV = () => V(Math.sin(yawOf()), 0, Math.cos(yawOf()));
  const rightV = () => V(Math.cos(yawOf()), 0, -Math.sin(yawOf()));
  const boneP = name => { op().root.updateMatrixWorld(true); return op().bones[name].getWorldPosition(V(0, 0, 0)); };
  function tintMats(e, name, color, part) {
    for (const { mesh, mat } of op().mats[name] || []) {
      const isHead = /Head/.test(mesh.parent?.name || '');
      if (part === 'head' && !isHead) continue;
      if (part === 'body' && isHead) continue;
      e.mats.push({ mat, color: mat.color.clone(), map: mat.map });
      mat.color.set(color);
    }
  }
  function cheese(e, mat, cell) {
    e.shaders = e.shaders || [];
    e.shaders.push({ mat, obc: mat.onBeforeCompile, key: mat.customProgramCacheKey });
    cheeseShader(mat, cell, e.uGrow);
  }
  function puffs(getP, rate = 18, kind = 'steam', size = 0.22) {
    return emitter(() => spawn(kind, getP(), { vel: V(rnd(-0.3, 0.3), rnd(0.6, 1.4), rnd(-0.3, 0.3)), life: 1.1, size, grow: 2, opacity: 0.7 }), rate);
  }

  const BODY = {
    mascara(e) {
      e.items.push(puffs(() => boneP('Head').addScaledVector(fwdV(), 0.14).add(V(0, 0.02, 0)), 14, 'smoke', 0.18));
      e.items.push(emitter(() => {
        const h = boneP('Head').add(V(0, 0.08, 0)), r = rightV().multiplyScalar(op().headRadius * 1.05);
        for (const s of [-1, 1]) spawn('steam', h.clone().addScaledVector(r, s), { vel: rightV().multiplyScalar(s * 1.6).add(V(0, 0.8, 0)), life: 0.55, size: 0.1, grow: 2.2, opacity: 0.95 });
      }, 14));
      tintMats(e, 'Skin', '#7cbf4a', 'head');
      e.green = e.mats.slice();
      ctx.audio?.play('cough');
      loop('kettle', true);
      const g = new THREE.Color('#7cbf4a'), p = new THREE.Color('#7a3fa0');
      e.update = t => {
        const k = THREE.MathUtils.clamp((t - 0.6) / 2, 0, 1);
        for (const m of e.green) m.mat.color.lerpColors(g, p, k);
        if (t > 2.4) { const d = Math.min(1, (t - 2.4) / 1.2); op().model.scale.copy(e.s0).multiply(V(1 + d * 0.35, 1 - d * 0.62, 1 + d * 0.35)); }
      };
    },
    luvas(e) {
      for (const s of ['L', 'R']) {
        const wp = op().boneWorld(`Wrist${s}`), la = op().boneWorld(`LowerArm${s}`);
        const dir = wp.clone().sub(la).normalize();
        const hand = new THREE.Group();
        const bone = new THREE.MeshStandardMaterial({ color: '#f6f2e6', roughness: 0.55 });
        const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 0.075), bone); palm.position.z = 0.045; hand.add(palm);
        for (let i = 0; i < 4; i++) {
          const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.085, 6), bone);
          f.rotation.x = Math.PI / 2; f.position.set(-0.03 + i * 0.02, 0, 0.125); hand.add(f);
          const k = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), bone); k.position.set(-0.03 + i * 0.02, 0, 0.085); hand.add(k);
        }
        const th = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.06, 6), bone); th.rotation.set(Math.PI / 2, 0, 0.9); th.position.set(0.05 * (s === 'L' ? -1 : 1), 0, 0.06); hand.add(th);
        hand.position.copy(wp);
        hand.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
        hand.scale.setScalar(1.25);
        hand.visible = false;
        op().attach(`Wrist${s}`, hand);
        e.adds.push(hand);
      }
      e.items.push(puffs(() => boneP('WristR'), 20, 'steam', 0.12), puffs(() => boneP('WristL'), 20, 'steam', 0.12));
      e.items.push(emitter(() => spawn('acid', boneP(Math.random() < 0.5 ? 'WristL' : 'WristR').add(V(rnd(-0.04, 0.04), rnd(-0.02, 0.04), rnd(-0.04, 0.04))), { vel: V(0, rnd(0.2, 0.5), 0), life: 0.4, size: 0.05, grow: 1.2, opacity: 0.9 }), 30));
      e.update = t => {
        if (t > 1.3 && !e.boned) {
          e.boned = true;
          e.adds.forEach(h => (h.visible = true));
          tintMats(e, 'Skin', '#f6f2e6', 'body');
        }
      };
    },
    botas(e) {
      e.items.push(puffs(() => boneP('FootL'), 22, 'steam', 0.16), puffs(() => boneP('FootR'), 12, 'steam', 0.12));
      tintMats(e, 'Grey', '#4d4f2a'); tintMats(e, 'Black', '#3a3d12');
      const boots = op().pieces?.boots || [];
      e.boots = boots.map(b => ({ b, sy: b.scale.y, sx: b.scale.x, sz: b.scale.z }));
      boots.forEach(b => b.traverse(o => { if (o.isMesh && !e.mats.some(m => m.mat === o.material)) e.mats.push({ mat: o.material, color: o.material.color.clone(), map: o.material.map, boot: true }); }));
      const melt = new THREE.Color('#9a9a3a');
      e.update = (t, dt) => {
        const k = Math.min(1, t / 2);
        for (const bb of e.boots) { bb.b.scale.set(bb.sx * (1 + k * 0.35), bb.sy, bb.sz * (1 + k * 0.35)); }
        for (const m of e.mats.filter(x => x.boot)) m.mat.color.lerpColors(m.color, melt, k);
        if (e.halt) return;
        const r = op().root;
        if (t < 2.6) { r.position.y = e.y0 + Math.abs(Math.sin(t * 9)) * 0.28; r.rotation.z = Math.sin(t * 9) * 0.12; }
        else if (t < 3.2) { r.position.y = e.y0; r.rotation.z = 0; r.position.addScaledVector(fwdV(), dt * 2.5); r.rotation.x = Math.min(1.35, (t - 2.6) * 3.2); }
      };
    },
    macacao(e) {
      e.uGrow = { value: 0 };
      for (const n of ['Worker_Yellow', 'Worker_Vest', 'LightBrown', 'Brown', 'Brown2']) for (const { mesh, mat } of op().mats[n] || []) {
        if (/Head/.test(mesh.parent?.name || '')) continue;
        const ws = mesh.getWorldScale(V(0, 0, 0));
        cheese(e, mat, 0.11 / (ws.x || 1));
      }
      e.items.push(puffs(() => op().root.position.clone().add(V(rnd(-0.25, 0.25), rnd(0.6, 1.4), rnd(-0.25, 0.25))), 26));
      e.yaw0 = yawOf();
      e.update = (t, dt) => {
        e.uGrow.value = Math.min(1, t / 1.6);
        if (e.halt) return;
        if (t > 3.4) { op().playBase('Idle'); return; }
        const a = t * 3.4, r = op().root;
        r.rotation.y = e.yaw0 + a;
        r.position.addScaledVector(fwdV(), 2.4 * dt);
        op().playBase('Run', 1.3);
      };
    },
    capuz(e) {
      e.items.push(puffs(() => boneP('Neck'), 18, 'steam', 0.14));
      e.update = (t, dt) => {
        const n = op().bones.Neck; if (n) n.rotation.z = Math.min(0.75, t * 0.6);
        if (e.halt) return;
        if (t < 3) { op().root.position.addScaledVector(rightV(), dt * 0.6); op().playBase('Walk', 0.8); } else op().playBase('Idle');
      };
    },
  };

  fx.bodyEffect = pieces => {
    const list = (Array.isArray(pieces) ? pieces : [pieces]).filter(p => BODY[p]);
    const sorted = EPI_EFFECT_PRIORITY.filter(p => list.includes(p));
    const o = op();
    fx.bodyBase ||= { s0: o.model.scale.clone(), y0: o.root.position.y, yaw: o.root.rotation.y, pos: o.root.position.clone() };
    for (const p of sorted) {
      if (fx.effects.some(e => e.piece === p)) continue;
      const e = { piece: p, t: 0, mats: [], adds: [], items: [], s0: fx.bodyBase.s0, y0: fx.bodyBase.y0, update: null };
      BODY[p](e);
      fx.effects.push(e);
    }
    ctx.audio?.play('sizzle');
    return sorted[0] || null;
  };
  fx.effectPieces = () => fx.effects.map(e => e.piece);

  fx.dryFace = () => {
    const uDry = { value: 0 };
    const e = { piece: 'rosto', t: 0, mats: [], adds: [], shaders: [], update: t => { uDry.value = Math.min(1, t / 2.8); } };
    for (const name of ['Skin', 'Eye']) {
      for (const { mesh, mat } of op().mats[name] || []) {
        if (!/Head/.test(mesh.name + (mesh.parent?.name || ''))) continue;
        if (name === 'Eye') { e.mats.push({ mat, color: mat.color.clone(), map: mat.map }); mat.color.set('#7a1410'); continue; }
        e.shaders.push({ mat, obc: mat.onBeforeCompile, key: mat.customProgramCacheKey });
        dryShader(mat, uDry);
      }
    }
    fx.effects.push(e);
    emitter(() => {
      const side = Math.random() < 0.5 ? -1 : 1;
      const at = boneP('Head').addScaledVector(rightV(), side * rnd(0.16, 0.3)).addScaledVector(fwdV(), rnd(-0.2, 0.05)).add(V(0, rnd(-0.22, 0.12), 0));
      smoke.spawn(at, { vel: rightV().multiplyScalar(side * rnd(0.02, 0.1)).add(V(0, rnd(0.12, 0.3), 0)), life: rnd(1.2, 2), size: 0.11, grow: 2.4, opacity: 0.62, color: Math.random() < 0.6 ? '#9fd23f' : '#d8dc5a' });
    }, 30);
    ctx.audio?.play('cough');
  };

  function clearAngle(spot, base, dist, lift, extra = []) {
    const up = V(0, 1, 0);
    for (const a of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8]) {
      const to = spot.clone().addScaledVector(base.clone().applyAxisAngle(up, a), dist).add(V(0, lift, 0));
      if ([spot, ...extra].every(from => !ctx.physics || ctx.physics.castSphere(from, to, 0.02) >= 1)) return a;
    }
    return 0;
  }
  fx.clearAngle = clearAngle;
  function halt(keep) {
    let any = false;
    for (const e of fx.effects) if (['macacao', 'botas', 'capuz'].includes(e.piece) && e.piece !== keep && !e.halt) { e.halt = true; any = true; }
    if (any && fx.bodyBase) {
      const r = op().root;
      r.rotation.set(0, fx.bodyBase.yaw, 0); r.position.y = fx.bodyBase.y0;
      op().playBase('Idle');
    }
  }
  fx.focusBody = piece => {
    if (piece !== 'macacao') halt(piece);
    const spot = piece === 'luvas' ? () => boneP('WristR').lerp(boneP('WristL'), 0.5)
      : piece === 'botas' ? () => boneP('FootL').lerp(boneP('FootR'), 0.5).add(V(0, 0.2, 0))
      : piece === 'macacao' ? () => op().root.position.clone().add(V(0, 1.0, 0))
      : () => boneP('Head');
    const dist = piece === 'macacao' ? 3.0 : piece === 'botas' ? 2.0 : piece === 'luvas' ? 1.5 : piece === 'rosto' ? 0.8 : 1.35;
    const lift = piece === 'botas' ? 0.45 : piece === 'macacao' ? 0.7 : 0.12;
    const dir0 = fwdV();
    const ang = clearAngle(spot(), dir0, dist, lift);
    const up = V(0, 1, 0);
    const place = () => {
      const s = spot();
      const f = (piece === 'macacao' ? dir0.clone() : fwdV()).applyAxisAngle(up, ang);
      ctx.cine.look.copy(s);
      ctx.cine.pos.copy(s).addScaledVector(f, dist).add(V(0, lift, 0));
    };
    ctx.cine = { pos: V(0, 0, 0), look: V(0, 0, 0), smooth: 5 };
    place();
    ctx.cine._p = ctx.cine.pos.clone(); ctx.cine._l = ctx.cine.look.clone();
    fx.cine = true;
    fx.cineAngle = ang;
    if (ctx.flow) ctx.flow.cineHook = place;
  };
  fx.wideShot = (center, back = 7, up = 3.2) => {
    const p = ctx.ctrl.pos;
    const d = V(p.x - center.x, 0, p.z - center.z);
    if (d.lengthSq() < 0.01) d.set(0, 0, 1);
    d.normalize();
    const head = V(p.x, 1.6, p.z);
    const ang = clearAngle(head, d, back, up - 1.6, [center.clone().setY(4.4), head.clone().lerp(center.clone().setY(4.4), 0.5)]);
    const dir = d.clone().applyAxisAngle(V(0, 1, 0), ang);
    ctx.cine = { pos: head.clone().addScaledVector(dir, back).add(V(0, up - 1.6, 0)), look: center.clone().setY(1.8).lerp(head, 0.35), smooth: 2.5 };
    fx.cine = true;
    if (ctx.flow) ctx.flow.cineHook = null;
  };
  fx.turnAway = point => {
    const r = op().root;
    const a = Math.atan2(r.position.x - point.x, r.position.z - point.z);
    r.rotation.y = a;
    r.position.addScaledVector(V(Math.sin(a), 0, Math.cos(a)), 0.5);
  };
  fx.throwOperator = (from, power = 6) => {
    const r = op().root;
    remember(r);
    const d = r.position.clone().sub(from); d.y = 0;
    if (d.lengthSq() < 0.01) d.set(0, 0, 1);
    d.normalize();
    const side = V(-d.z, 0, d.x);
    for (const [name, push, up] of [['braco', 1.4, 4.2], ['perna', -1.3, 3]]) {
      const limb = cutLimb(scene, r, LIMBS[name]);
      if (!limb) continue;
      const v = d.clone().multiplyScalar(power * rnd(0.2, 0.32)).addScaledVector(side, push);
      addBody(limb.group, v.setY(up), { spin: 4, bounce: 0.2, mass: 6 });
      fx.effects.push({ t: 0, mats: [], adds: [limb.group, ...(limb.stump ? [limb.stump] : [])], undo: limb.undo });
    }
    const a = r.position.clone(), b = a.clone().addScaledVector(d, power * 0.3);
    r.rotation.y = Math.atan2(-d.x, -d.z);
    fx.effects.push({ t: 0, mats: [], adds: [], update(t) { const k = Math.min(1, t / 0.7); r.position.lerpVectors(a, b, k); r.position.y = a.y + Math.sin(Math.PI * k) * 0.7; } });
    op().stopAll();
    op().playAction('Death', { hold: true, speed: 1.1 });
    const bones = op().bones, tmp = V(0, 0, 0);
    const blood = createBlood(scene, {
      from: a, to: b, dir: d,
      ground: (x, z) => (Math.abs(x) < 7.6 && z > -17 && z < 13 ? 0.064 : ctx.ctrl.groundY(x, z)),
      body: () => { r.updateMatrixWorld(true); return (bones.Neck || bones.Head || r).getWorldPosition(tmp).clone(); },
    });
    fx.effects.push({ t: 0, mats: [], adds: [blood.group], update: blood.update });
  };
  return { op, boneP };
}
