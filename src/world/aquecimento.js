import * as THREE from 'three';
import { MAT } from './materials.js';
import { bloodMaterial } from './blood.js';
import { dryShader } from './dryskin.js';
import { cheeseShader } from './fxBody.js';

export function kitAquecimento({ op, assets }) {
  const kit = new THREE.Group(); kit.name = 'aquecimento';
  const caixa = new THREE.BoxGeometry(0.01, 0.01, 0.01);
  const poe = (mat, m = new THREE.Mesh(caixa, mat)) => {
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; kit.add(m); return m;
  };
  const std = o => new THREE.MeshStandardMaterial(o);
  const dupla = m => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };

  poe(std({ color: '#f6f2e6' }));
  poe(new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  poe(new THREE.MeshBasicMaterial({ map: new THREE.Texture(), transparent: true, depthWrite: false }));
  poe(bloodMaterial(0));
  const gotas = new THREE.MeshBasicMaterial({ color: '#4a0206' });
  poe(gotas, new THREE.InstancedMesh(caixa, gotas, 1));

  const doTanque = new Set([MAT.tankWhite, MAT.frp, MAT.inox, MAT.galvanized]);
  assets.fuelSemiGltf.scene.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => doTanque.add(m)); });
  for (const m of doTanque) poe(dupla(m));

  for (const [nome, lista] of Object.entries(op.mats)) {
    for (const { mesh, mat } of lista) {
      poe(std({ color: mat.color, map: mat.map, roughness: mat.roughness, metalness: mat.metalness, transparent: mat.transparent,
        depthWrite: mat.depthWrite, polygonOffset: mat.polygonOffset, polygonOffsetFactor: mat.polygonOffsetFactor, side: THREE.DoubleSide }));
      if (!mesh.isSkinnedMesh) continue;
      const boneco = m => { const s = new THREE.SkinnedMesh(mesh.geometry, m); s.bind(mesh.skeleton, mesh.bindMatrix); return poe(m, s); };
      const cabeca = /Head/.test(mesh.parent?.name || '');
      if (nome === 'Skin' && cabeca) { const m = mat.clone(); dryShader(m, { value: 0 }); boneco(m); }
      if (!cabeca) { const m = mat.clone(); cheeseShader(m, 0.11, { value: 0 }); boneco(m); }
    }
  }
  return kit;
}
