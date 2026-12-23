import * as THREE from 'three';

export const DURATION = 3;
const COLORS = ['#f59f00', '#e8364f', '#1fa855', '#ff4fa3', '#ff6a13'];
const ROCKETS = [[0, -0.62, 0.55, 0], [0.16, 0.92, 0.72, 1], [0.32, -0.2, 0.74, 2], [0.48, 0.38, 0.3, 4], [0.64, -0.85, 0.28, 3],
  [0.8, 0.88, 0.25, 0], [0.96, -0.4, 0.72, 1], [1.12, -0.55, 0.28, 3], [1.28, 0.84, 0.05, 2], [1.44, -0.7, 0.66, 4], [1.56, -0.05, 0.5, 0]];
const CORES = COLORS.map(c => new THREE.Color(c)), SUBIDA = CORES[0];
const RISE = 0.55, SPARKS = 60, TRAIL = 4, LIFE = 1.0;

export function createFireworks(camera) {
  const max = ROCKETS.length * (SPARKS * TRAIL + 10);
  const geo = new THREE.BufferGeometry();
  const attr = n => new THREE.BufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
  const pos = attr(3), col = attr(3), data = attr(2);
  geo.setAttribute('position', pos); geo.setAttribute('color', col); geo.setAttribute('data', data);
  geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uHeight: { value: 600 } }, transparent: true, depthWrite: false, depthTest: false, vertexColors: true,
    vertexShader: `attribute vec2 data; uniform float uHeight; varying vec3 vColor; varying float vAlpha;
      void main() { vColor = color; vAlpha = data.y; gl_PointSize = data.x * uHeight; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vColor; varying float vAlpha;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
        float a = vAlpha * smoothstep(1.0, 0.2, r);
        gl_FragColor = vec4(mix(vColor, vec3(1.0), smoothstep(0.45, 0.0, r) * 0.7), a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 20; points.userData.noAO = true;
  const medida = new THREE.Vector2();
  points.onBeforeRender = renderer => { mat.uniforms.uHeight.value = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(medida).y; };
  camera.add(points);
  const sparks = ROCKETS.map(() => Array.from({ length: SPARKS }, (_, i) => {
    const a = (i / SPARKS) * Math.PI * 2 + Math.random() * 0.25, s = i % 3 ? 0.8 + Math.random() * 0.3 : 0.35 + Math.random() * 0.25;
    return { x: Math.cos(a) * s, y: Math.sin(a) * s, tw: Math.random() * 6.28 };
  }));
  const Z = -1;

  function update(t) {
    const h = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), w = h * camera.aspect;
    let n = 0;
    const put = (x, y, c, size, alpha) => {
      if (alpha <= 0.01 || n >= max) return;
      pos.setXYZ(n, x, y, Z); col.setXYZ(n, c.r, c.g, c.b); data.setXY(n, size, Math.min(1, alpha)); n++;
    };
    const fadeAll = THREE.MathUtils.clamp((DURATION - t) / 0.35, 0, 1);
    ROCKETS.forEach(([start, rx, ry, ci], r) => {
      const u = t - start;
      if (u < 0) return;
      const x = rx * w, top = ry * h;
      if (u < RISE) {
        for (let k = 0; k < 10; k++) {
          const q = Math.max(0, u - k * 0.025) / RISE, e = 1 - (1 - q) * (1 - q);
          put(x + Math.sin(q * 9 + r) * 0.004, -h + (top + h) * e, SUBIDA, 0.012 * (1 - k * 0.07), (1 - k / 10) * 0.85);
        }
        return;
      }
      const age = u - RISE;
      if (age > LIFE) return;
      const radius = h * 0.3;
      for (const s of sparks[r]) for (let k = 0; k < TRAIL; k++) {
        const a = age - k * 0.045;
        if (a < 0) continue;
        const grow = (1 - Math.exp(-a * 4.5)) * radius, fall = a * a * h * 0.1;
        const twinkle = a > 0.55 ? 0.7 + 0.3 * Math.sin(a * 40 + s.tw) : 1;
        put(x + s.x * grow, top + s.y * grow - fall, CORES[ci], 0.0135 * (1 - k * 0.18), (1 - a / LIFE) * (1 - k * 0.22) * twinkle * fadeAll);
      }
    });
    geo.setDrawRange(0, n);
    for (const a of [pos, col, data]) a.needsUpdate = true;
  }
  const dispose = () => { camera.remove(points); geo.dispose(); mat.dispose(); };
  return { update, dispose };
}
