import * as THREE from 'three';

const VERT = `
varying vec2 vUv;
#include <fog_pars_vertex>
void main() {
  vUv = uv * 2.0 - 1.0;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = `
uniform float uSeed;
uniform float uOpacity;
varying vec2 vUv;
#include <fog_pars_fragment>
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float height(vec2 p) {
  float a = atan(p.y, p.x);
  vec2 ring = vec2(cos(a), sin(a));
  float edge = 0.62 + 0.3 * (noise(ring * 2.2 + uSeed) - 0.5) + 0.22 * (noise(ring * 6.0 + uSeed * 3.1) - 0.5);
  float h = edge - length(p);
  float d = noise(p * 9.0 + uSeed * 7.0);
  if (length(p) < 0.98) h = max(h, (d - 0.83) * 0.8);
  return h;
}
void main() {
  float h = height(vUv);
  float a = smoothstep(0.0, 0.025, h);
  if (a < 0.01) discard;
  float e = 0.03;
  vec2 slope = vec2(height(vUv + vec2(e, 0.0)) - h, height(vUv + vec2(0.0, e)) - h) / e;
  float rim = 1.0 - smoothstep(0.0, 0.16, h);
  vec3 col = mix(vec3(0.23, 0.003, 0.006), vec3(0.09, 0.0, 0.002), rim);
  col *= 0.85 + 0.3 * noise(vUv * 3.0 + uSeed);
  float glint = pow(max(0.0, dot(slope * rim, vec2(0.6, 0.8))), 3.0) + smoothstep(0.72, 0.95, noise(vUv * 4.0 + uSeed * 2.0)) * 0.35;
  col += vec3(0.55, 0.3, 0.3) * min(glint, 0.6) * 0.5;
  gl_FragColor = vec4(col, a * uOpacity);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const rnd = (a, b) => a + Math.random() * (b - a);

export const bloodMaterial = seed => new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uSeed: { value: seed }, uOpacity: { value: 0.96 } }]),
  vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true,
  polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
});

function stain(group, x, y, z, rx, rz, turn) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bloodMaterial(rnd(0, 50)));
  m.rotation.set(-Math.PI / 2, 0, turn);
  m.position.set(x, y, z);
  m.scale.set(rx, rz, 1);
  m.renderOrder = 2; m.userData.noAO = true; m.raycast = () => {};
  group.add(m);
  return m;
}

export function createBlood(scene, { from, to, dir, ground, body, land = 0.7 }) {
  const group = new THREE.Group(); group.name = 'sangue';
  scene.add(group);

  const N = 110;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: '#4a0206' }), N);
  drops.frustumCulled = false; drops.userData.noAO = true; drops.raycast = () => {};
  drops.count = 0;
  group.add(drops);
  const list = [];
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), s = new THREE.Vector3(), m4 = new THREE.Matrix4(), way = new THREE.Vector3();
  function burst(at, n, power) {
    for (let i = 0; i < n && list.length < N; i++) {
      const v = new THREE.Vector3(rnd(-1, 1), rnd(0.2, 1.4), rnd(-1, 1)).addScaledVector(dir, rnd(0.2, 1.4)).multiplyScalar(rnd(0.5, power));
      list.push({ p: at.clone().add(new THREE.Vector3(rnd(-0.12, 0.12), rnd(-0.1, 0.1), rnd(-0.12, 0.12))), v, r: rnd(0.012, 0.038), flat: false });
    }
  }

  let hit = false, landed = false, pool = null, age = 0;
  const side = Math.atan2(dir.x, dir.z);
  function update(t, dt) {
    if (!hit) { hit = true; burst(from.clone().setY(from.y + 1.25), 45, 3.2); }
    if (!landed && t >= land) {
      landed = true;
      burst(to.clone().setY(to.y + 0.35), 65, 2.6);
      for (let i = 0; i < 9; i++) {
        const k = i / 9, x = from.x + (to.x - from.x) * k + rnd(-0.5, 0.5), z = from.z + (to.z - from.z) * k + rnd(-0.5, 0.5);
        stain(group, x, ground(x, z) + 0.014 + i * 0.0002, z, rnd(0.1, 0.26), rnd(0.16, 0.45), side + rnd(-0.4, 0.4));
      }
    }
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      if (!d.flat) {
        d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt);
        const gy = ground(d.p.x, d.p.z) + 0.016;
        if (d.p.y <= gy) { d.p.y = gy; d.flat = true; }
      }
      if (d.flat) { q.identity(); s.set(d.r * 1.9, 0.003, d.r * 1.9); }
      else { q.setFromUnitVectors(up, way.copy(d.v).normalize()); s.set(d.r, d.r * (1 + Math.min(2.5, d.v.length() * 0.5)), d.r); }
      drops.setMatrixAt(i, m4.compose(d.p, q, s));
    }
    drops.count = list.length;
    drops.instanceMatrix.needsUpdate = true;
    if (t >= land + 0.6) {
      if (!pool) {
        const c = body();
        pool = stain(group, c.x, ground(c.x, c.z) + 0.018, c.z, 0.01, 0.01, side);
      }
      age += dt;
      const k = 1 - Math.exp(-age * 0.45);
      pool.scale.set(0.15 + 0.85 * k, 0.15 + 1.05 * k, 1);
    }
  }
  return { group, update };
}
