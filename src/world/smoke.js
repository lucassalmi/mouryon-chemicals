import * as THREE from 'three';

const VERT = `
attribute vec3 iPos;
attribute vec3 iColor;
attribute vec4 iData;
varying vec2 vUv;
varying vec3 vColor;
varying vec2 vFade;
#include <fog_pars_vertex>
void main() {
  vUv = uv - 0.5; vColor = iColor; vFade = iData.yz;
  float c = cos(iData.w), s = sin(iData.w);
  vec4 mvPosition = viewMatrix * vec4(iPos, 1.0);
  mvPosition.xy += mat2(c, s, -s, c) * position.xy * iData.x;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = `
uniform float uTime;
varying vec2 vUv;
varying vec3 vColor;
varying vec2 vFade;
#include <fog_pars_fragment>
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float r = length(vUv) * 2.0;
  if (r >= 1.0) discard;
  vec2 q = vUv * 3.5 + vFade.y * 17.0;
  float n = noise(q + uTime * 0.35) * 0.65 + noise(q * 2.3 - uTime * 0.5) * 0.35;
  float a = vFade.x * smoothstep(1.0, 0.25, r + (0.5 - n) * 0.7) * (0.45 + n);
  if (a < 0.004) discard;
#ifdef FOGO
  vec3 col = vColor * mix(0.45, 1.0, smoothstep(0.25, 0.55, n)) + vec3(1.6, 1.1, 0.35) * smoothstep(0.55, 0.8, n);
  gl_FragColor = vec4(col, min(a * 1.5, 1.0));
#else
  float light = 0.88 + 0.2 * (vUv.y + 0.5) + (n - 0.5) * 0.18;
  gl_FragColor = vec4(vColor * light, min(a, 1.0));
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const rnd = (a, b) => a + Math.random() * (b - a);

export function createSmoke(scene, max = 600, { fire = false } = {}) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
  const attr = n => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
  const iPos = attr(3), iColor = attr(3), iData = attr(4);
  geo.setAttribute('iPos', iPos); geo.setAttribute('iColor', iColor); geo.setAttribute('iData', iData);
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true, defines: fire ? { FOGO: '' } : {},
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = fire ? 6 : 5; mesh.userData.noAO = true; mesh.raycast = () => {};
  scene.add(mesh);
  const list = [];
  let time = 0;

  function spawn(pos, { vel, life = 2, size = 1, grow = 2, opacity = 0.5, color = '#ffffff' }) {
    if (list.length >= max) list.shift();
    list.push({ p: pos.clone(), v: vel.clone(), c: new THREE.Color(color), life, age: 0, size, grow, opacity, seed: Math.random(), rot: rnd(0, 6.28), spin: rnd(-0.4, 0.4) });
  }
  function update(dt) {
    time += dt; mat.uniforms.uTime.value = time;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      s.age += dt;
      const k = s.age / s.life;
      if (k >= 1) continue;
      s.p.addScaledVector(s.v, dt); s.rot += s.spin * dt;
      iPos.setXYZ(n, s.p.x, s.p.y, s.p.z);
      iColor.setXYZ(n, s.c.r, s.c.g, s.c.b);
      iData.setXYZW(n, s.size * (1 + s.grow * k), s.opacity * (1 - k) * Math.min(1, k * 8 + 0.05), s.seed, s.rot);
      list[n++] = s;
    }
    list.length = n;
    geo.instanceCount = n;
    for (const a of [iPos, iColor, iData]) {
      a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); if (n) a.needsUpdate = true;
    }
  }
  const clear = () => { list.length = 0; geo.instanceCount = 0; };
  return { mesh, spawn, update, clear, get count() { return list.length; } };
}
