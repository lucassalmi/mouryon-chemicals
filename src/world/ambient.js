import * as THREE from 'three';

export function buildAmbient(scene) {
  const root = new THREE.Group(); root.name = 'ambiente';
  const N = 420, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 15; pos[i * 3 + 1] = 0.3 + Math.random() * 5.5; pos[i * 3 + 2] = -16 + Math.random() * 30;
    seed[i] = Math.random() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,244,220,1)'); g.addColorStop(1, 'rgba(255,244,220,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.035, map: tex, transparent: true, opacity: 0.55, depthWrite: false, color: '#fff3dc', sizeAttenuation: true }));
  dust.frustumCulled = false;
  root.add(dust);
  scene.add(root);
  let t = 0;
  function update(dt) {
    t += dt;
    const p = geo.attributes.position.array;
    for (let i = 0; i < N; i++) {
      const k = seed[i];
      p[i * 3] += Math.sin(t * 0.3 + k) * 0.004;
      p[i * 3 + 1] += Math.sin(t * 0.21 + k * 1.7) * 0.002 + 0.0006;
      p[i * 3 + 2] += Math.cos(t * 0.25 + k) * 0.004;
      if (p[i * 3 + 1] > 6) p[i * 3 + 1] = 0.3;
    }
    geo.attributes.position.needsUpdate = true;
  }
  return { root, update };
}
