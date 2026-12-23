import * as THREE from 'three';
import { isLowQuality } from './plantKit.js';

const VERT = `
attribute vec3 iPos;
attribute vec3 iColor;
attribute vec4 iData;
uniform vec2 uNear;
varying vec2 vUv;
varying vec2 vRot;
varying vec3 vColor;
varying vec2 vFade;
varying float vNear;
#include <fog_pars_vertex>
void main() {
  vUv = uv - 0.5; vColor = iColor; vFade = iData.yz;
  float c = cos(iData.w), s = sin(iData.w);
  mat2 giro = mat2(c, s, -s, c);
  vRot = giro * (uv - 0.5);
  vec4 mvPosition = viewMatrix * vec4(iPos, 1.0);
  vNear = smoothstep(uNear.x, uNear.y, -mvPosition.z);
  mvPosition.xy += giro * position.xy * iData.x;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = `
uniform float uTime;
uniform vec3 uSunV;
uniform float uShade;
uniform float uFogK;
varying vec2 vUv;
varying vec2 vRot;
varying vec3 vColor;
varying vec2 vFade;
varying float vNear;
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
  float a = vFade.x * smoothstep(1.0, 0.25, r + (0.5 - n) * 0.7) * (0.45 + n) * vNear;
  if (a < 0.004) discard;
  vec3 N = normalize(vec3(vRot * 2.0, sqrt(max(0.0, 1.0 - r * r))));
  float lam = 0.5 + 0.5 * dot(N, uSunV);
  gl_FragColor = vec4(vColor * mix(uShade, 1.08, lam) * (0.94 + (n - 0.5) * 0.18), min(a, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef USE_FOG
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * uFogK);
  #endif
}`;

const rnd = (a, b) => a + Math.random() * (b - a);
const sunDir = new THREE.Vector3(0, 1, 0);
let sys = null;

export const setPlumeSun = dir => sunDir.copy(dir).normalize();

function createSystem(scene) {
  const max = isLowQuality() ? 300 : 600;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
  const attr = n => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
  const attrs = [attr(3), attr(3), attr(4)], [iPos, iColor, iData] = attrs;
  geo.setAttribute('iPos', iPos); geo.setAttribute('iColor', iColor); geo.setAttribute('iData', iData);
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uShade: { value: 0.62 }, uFogK: { value: 0.45 }, uNear: { value: new THREE.Vector2(2, 9) },
    }]),
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'plumas';
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.userData.noAO = true; mesh.raycast = () => {};
  scene.add(mesh);
  return { max, geo, mat, attrs, list: [], alive: {}, time: 0 };
}

export function plumeEmitter(scene, tag, quota) {
  sys ||= createSystem(scene);
  let vez = 0;
  return {
    max: quota,
    get count() { return sys.alive[tag] || 0; },
    spawn(pos, { vel, life = 2, size = 1, grow = 2, opacity = 0.5, color = '#ffffff', entra = 8 }) {
      if (sys.parado) return;
      const low = isLowQuality();
      if (low && (vez ^= 1) === 0) return;
      const { list, alive } = sys;
      const sai = (alive[tag] || 0) >= quota ? list.findIndex(s => s.tag === tag) : list.length >= sys.max ? 0 : -1;
      if (sai >= 0) { alive[list[sai].tag]--; list.splice(sai, 1); }
      list.push({ tag, p: pos.clone(), v: vel.clone(), c: new THREE.Color(color), life, age: 0, entra, size: low ? size * 1.3 : size, grow, opacity, seed: Math.random(), rot: rnd(0, 6.28), spin: rnd(-0.4, 0.4) });
      alive[tag] = (alive[tag] || 0) + 1;
    },
  };
}

export function updatePlumes(dt, camera) {
  if (!sys) return;
  const { list, alive, attrs: [iPos, iColor, iData], geo, mat } = sys;
  sys.parado = dt === 0;
  sys.time += dt;
  mat.uniforms.uTime.value = sys.time;
  mat.uniforms.uSunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    s.age += dt;
    const k = s.age / s.life;
    if (k >= 1) { alive[s.tag]--; continue; }
    s.p.addScaledVector(s.v, dt); s.rot += s.spin * dt;
    const claro = 0.8 + 0.2 * k;
    iPos.setXYZ(n, s.p.x, s.p.y, s.p.z);
    iColor.setXYZ(n, s.c.r * claro, s.c.g * claro, s.c.b * claro);
    iData.setXYZW(n, s.size * (1 + s.grow * k), s.opacity * Math.pow(1 - k, 0.6) * Math.min(1, k * s.entra + 0.05), s.seed, s.rot);
    list[n++] = s;
  }
  list.length = n;
  geo.instanceCount = n;
  for (const a of [iPos, iColor, iData]) {
    a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = n > 0;
  }
}
