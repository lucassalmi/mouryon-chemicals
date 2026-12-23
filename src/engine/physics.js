import { subpassos } from './tempo.js';

let loading = null;
const PLAYER_GROUPS = 0x00010001, PROP_GROUPS = 0x0002fffe, PROP_FLOOR_GROUPS = 0x0004ffff, SCENERY_GROUPS = 0x0003ffff, PROP_GHOST_GROUPS = 0x00080004;
export function loadRapier() {
  loading ||= import('../../vendor/rapier/rapier.mjs').then(async m => { const R = m.default; await R.init(); return R; });
  return loading;
}

const quatY = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
const height = d => d.h ?? 3;

function shapeDesc(R, d) {
  const hh = height(d) / 2;
  return d.type === 'circle' ? R.ColliderDesc.cylinder(hh, d.r) : R.ColliderDesc.cuboid(d.hx, hh, d.hz);
}
const centerOf = d => ({ x: d.cx, y: (d.y0 || 0) + height(d) / 2, z: d.cz });

export function createPhysics(R, statics) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  const byHandle = new Map();
  const props = new Set();
  const dynamic = new Map();
  let player = null, stepMs = 0;

  for (const d of statics) {
    const c = world.createCollider(shapeDesc(R, d).setTranslation(d.cx, centerOf(d).y, d.cz).setRotation(quatY(d.rot || 0)).setCollisionGroups(SCENERY_GROUPS));
    if (d.disabled) c.setEnabled(false);
    byHandle.set(c.handle, { collider: c, desc: d });
  }
  const floor = world.createCollider(R.ColliderDesc.cuboid(500, 0.5, 500).setTranslation(0, -0.5, 0).setCollisionGroups(PROP_FLOOR_GROUPS));
  byHandle.set(floor.handle, { collider: floor, desc: { kind: 'chao', prop: true, noCamera: true } });
  world.step();

  function syncDynamic(list) {
    for (const d of list) {
      let collider = dynamic.get(d);
      if (!collider) {
        collider = world.createCollider(shapeDesc(R, d).setCollisionGroups(SCENERY_GROUPS));
        dynamic.set(d, collider);
        byHandle.set(collider.handle, { collider, desc: d });
      }
      collider.setTranslation(centerOf(d));
      collider.setRotation(quatY(d.rot || 0));
    }
    for (const [d, collider] of dynamic) {
      if (list.includes(d)) continue;
      byHandle.delete(collider.handle);
      world.removeCollider(collider, false);
      dynamic.delete(d);
    }
  }

  function step(dt) {
    const t = performance.now();
    const { n, h } = subpassos(dt);
    if (!n) return;
    world.timestep = h;
    for (let i = 0; i < n; i++) world.step();
    stepMs = stepMs * 0.9 + (performance.now() - t) * 0.1;
  }

  const descOf = c => byHandle.get(c.handle)?.desc;
  const notPlayer = c => c.handle !== player?.collider.handle && !descOf(c)?.prop;
  const forCamera = c => notPlayer(c) && !descOf(c)?.noCamera;
  const ROT0 = { x: 0, y: 0, z: 0, w: 1 };

  const ballCache = new Map();
  function castSphere(a, b, r = 0.15, filter = forCamera) {
    let ball = ballCache.get(r);
    if (!ball) ballCache.set(r, (ball = new R.Ball(r)));
    const vel = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const hit = world.castShape(a, ROT0, vel, ball, 0, 1, true, undefined, undefined, undefined, undefined, filter);
    return hit ? Math.max(0, Math.min(1, hit.time_of_impact)) : 1;
  }

  function ray(origin, dir, max = 50, filter = notPlayer) {
    const hit = world.castRay(new R.Ray(origin, dir), max, true, undefined, undefined, undefined, undefined, filter);
    return hit ? { dist: hit.timeOfImpact, desc: descOf(hit.collider) } : null;
  }

  function touching(p, r = 0.1, filter = notPlayer) {
    const out = [];
    let ball = ballCache.get(r);
    if (!ball) ballCache.set(r, (ball = new R.Ball(r)));
    world.intersectionsWithShape(p, ROT0, ball, c => { if (filter(c)) out.push(descOf(c)); return true; });
    return out.filter(Boolean);
  }

  function createPlayer({ radius = 0.35, tall = 1.75, lift = 0.1 } = {}) {
    const half = tall / 2 - radius;
    const cy = lift + tall / 2;
    const collider = world.createCollider(R.ColliderDesc.capsule(half, radius).setTranslation(0, cy, 0).setCollisionGroups(PLAYER_GROUPS));
    const desc = { kind: 'jogador', player: true, type: 'capsule', r: radius, h: tall, y0: lift };
    byHandle.set(collider.handle, { collider, desc });
    const kcc = world.createCharacterController(0.02);
    kcc.setSlideEnabled(true);
    kcc.disableAutostep();
    kcc.disableSnapToGround();
    kcc.setMaxSlopeClimbAngle(0);
    const shape = collider.shape;
    const at = p => ({ x: p.x, y: p.y + cy, z: p.z });
    const exclude = c => c.handle !== collider.handle && !descOf(c)?.prop && !descOf(c)?.soCamera;

    const pl = {
      collider, radius, tall, lift, desc,
      setPos(p) { collider.setTranslation(at(p)); },
      move(p, dx, dz) {
        pl.setPos(p);
        kcc.computeColliderMovement(collider, { x: dx, y: 0, z: dz }, undefined, undefined, exclude);
        const m = kcc.computedMovement();
        return { x: m.x, z: m.z };
      },
      pushOut(p) {
        let pushed = false;
        for (let it = 0; it < 3; it++) {
          const pos = at(p);
          let dx = 0, dz = 0;
          world.intersectionsWithShape(pos, ROT0, shape, c => {
            if (!exclude(c)) return true;
            const ct = shape.contactShape(pos, ROT0, c.shape, c.translation(), c.rotation(), 0);
            if (ct && ct.distance < 0) {
              const nx = ct.normal1.x, nz = ct.normal1.z, l = Math.hypot(nx, nz);
              if (l > 0.2) { const k = Math.min(0.5, (-ct.distance + 0.005) / l); dx -= (nx / l) * k; dz -= (nz / l) * k; }
            }
            return true;
          });
          if (!dx && !dz) break;
          p.x += dx; p.z += dz; pushed = true;
        }
        if (pushed) pl.setPos(p);
        return pushed;
      },
      sweepBlocked(a, b, r = 0.2) {
        const s = new R.Capsule(tall / 2 - r, r);
        const vel = { x: b.x - a.x, y: 0, z: b.z - a.z };
        if (Math.hypot(vel.x, vel.z) < 1e-4) return false;
        const hit = world.castShape(at(a), ROT0, vel, s, 0, 1, true, undefined, undefined, undefined, undefined, exclude);
        return !!hit;
      },
      overlaps(p, r = radius) {
        const s = new R.Capsule(tall / 2 - r, r), out = [];
        world.intersectionsWithShape(at(p), ROT0, s, c => { if (exclude(c)) out.push(descOf(c)); return true; });
        return out.filter(Boolean);
      },
    };
    player = pl;
    return pl;
  }

  function forEach(fn) {
    for (const { collider, desc } of byHandle.values()) {
      if (!collider.isEnabled()) continue;
      const t = collider.translation(), q = collider.rotation();
      const s = collider.shape;
      const shape = s.type === R.ShapeType.Cuboid ? { type: 'box', hx: s.halfExtents.x, hy: s.halfExtents.y, hz: s.halfExtents.z }
        : s.type === R.ShapeType.Cylinder ? { type: 'cylinder', r: s.radius, hy: s.halfHeight }
          : s.type === R.ShapeType.Capsule ? { type: 'capsule', r: s.radius, hy: s.halfHeight } : { type: 'other' };
      fn({ handle: collider.handle, desc, shape, pos: t, quat: q, moving: dynamic.has(desc) || desc.player });
    }
  }

  function createProp({ pos, quat, vel = { x: 0, y: 0, z: 0 }, spin = { x: 0, y: 0, z: 0 }, c, h, mass = 1, ghost = false }) {
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(quat).setLinvel(vel.x, vel.y, vel.z).setAngvel(spin).setLinearDamping(0.2).setAngularDamping(0.8).setCcdEnabled(true));
    const collider = world.createCollider(R.ColliderDesc.cuboid(h.x, h.y, h.z).setTranslation(c.x, c.y, c.z).setRestitution(0.25).setFriction(0.9).setDensity(mass / (8 * h.x * h.y * h.z)).setCollisionGroups(ghost ? PROP_GHOST_GROUPS : PROP_GROUPS), body);
    byHandle.set(collider.handle, { collider, desc: { kind: 'solto', prop: true, noCamera: true } });
    const p = {
      pose: () => ({ pos: body.translation(), quat: body.rotation() }),
      sleeping: () => body.isSleeping(),
      setSolid: on => collider.setCollisionGroups(on ? PROP_GROUPS : PROP_GHOST_GROUPS),
      remove: () => { byHandle.delete(collider.handle); world.removeRigidBody(body); props.delete(p); },
    };
    props.add(p);
    return p;
  }

  return {
    R, world, syncDynamic, step, castSphere, ray, touching, createPlayer, forEach, createProp,
    get player() { return player; },
    info: () => ({ colliders: byHandle.size, moving: dynamic.size, stepMs }),
  };
}
