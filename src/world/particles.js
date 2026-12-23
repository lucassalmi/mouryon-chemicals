import * as THREE from 'three';

const VERT = `
attribute vec3 iPos;
attribute vec4 iData;
uniform vec2 grade;
varying vec2 vUv;
varying vec2 vFade;
#include <fog_pars_vertex>
void main() {
  float coluna = mod(iData.z, grade.x), linha = floor(iData.z / grade.x);
  vUv = (vec2(coluna, grade.y - 1.0 - linha) + uv) / grade;
  vFade = iData.yw;
  vec4 mvPosition = viewMatrix * vec4(iPos, 1.0);
  mvPosition.xy += position.xy * iData.x;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = `
uniform sampler2D map;
varying vec2 vUv;
varying vec2 vFade;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = texture2D(map, vUv);
  gl_FragColor.a *= vFade.x;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
  gl_FragColor.a *= 1.0 - vFade.y;
}`;

export function atlas(textures, cols = 4) {
  const lado = textures[0].image.width, rows = Math.ceil(textures.length / cols);
  const c = document.createElement('canvas'); c.width = lado * cols; c.height = lado * rows;
  const x = c.getContext('2d');
  textures.forEach((t, i) => x.drawImage(t.image, (i % cols) * lado, Math.floor(i / cols) * lado));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return { map, cols, rows };
}

export function createParticles(scene, { map, cols = 4, rows = 2, max = 1500 }) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
  const attr = n => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
  const iPos = attr(3), iData = attr(4);
  geo.setAttribute('iPos', iPos); geo.setAttribute('iData', iData);
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { grade: { value: new THREE.Vector2(cols, rows) } }]),
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  mat.uniforms.map = { value: map };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'particulas'; mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.userData.noAO = true; mesh.raycast = () => {};
  scene.add(mesh);

  const list = [], ordem = [], frente = new THREE.Vector3();

  function spawn(cell, pos, { vel, life = 1.5, size = 1, grow = 1.5, gravity = 0, opacity = 1, additive = false }) {
    if (list.length >= max) list.shift();
    list.push({ s: { position: pos.clone() }, vel: vel.clone(), life, age: 0, size, grow, gravity, opacity, cell, additive, fundo: 0, escala: size, alfa: opacity });
  }

  function update(dt, camera) {
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) continue;
      p.vel.y -= p.gravity * dt;
      p.s.position.addScaledVector(p.vel, dt);
      if (p.gravity && p.s.position.y < 0.08) { p.s.position.y = 0.08; p.vel.multiplyScalar(0.2); p.vel.y = 0; }
      p.escala = p.size * (1 + p.grow * k);
      p.alfa = p.opacity * (1 - k) * Math.min(1, k * 8 + 0.05);
      list[n++] = p;
    }
    list.length = n;
    ordem.length = 0;
    for (const p of list) ordem.push(p);
    if (camera && n > 1) {
      camera.getWorldDirection(frente);
      for (const p of ordem) p.fundo = (p.s.position.x - camera.position.x) * frente.x + (p.s.position.y - camera.position.y) * frente.y + (p.s.position.z - camera.position.z) * frente.z;
      ordem.sort((a, b) => b.fundo - a.fundo);
    }
    ordem.forEach((p, i) => {
      const at = p.s.position;
      iPos.setXYZ(i, at.x, at.y, at.z);
      iData.setXYZW(i, p.escala, p.alfa, p.cell, p.additive ? 1 : 0);
    });
    geo.instanceCount = n;
    for (const a of [iPos, iData]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); if (n) a.needsUpdate = true; }
  }
  const clear = () => { list.length = 0; ordem.length = 0; geo.instanceCount = 0; };
  return { mesh, list, spawn, update, clear, get count() { return list.length; } };
}
