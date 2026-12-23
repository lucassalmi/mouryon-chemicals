import { MAT } from '../world/materials.js';

const texturasDe = m => Object.values(m).filter(v => v?.isTexture);

export function liberar(ctx, raiz) {
  const deFora = new Set();
  const guardar = o => {
    if (o.geometry) deFora.add(o.geometry);
    for (const m of [].concat(o.material || [])) texturasDe(m).forEach(t => deFora.add(t));
  };
  for (const m of Object.values(MAT)) texturasDe(m).forEach(t => deFora.add(t));
  for (const a of Object.values(ctx.assets)) { if (a?.isTexture) deFora.add(a); else a?.scene?.traverse(guardar); }
  ctx.scene.traverse(guardar);
  const solta = x => { if (x && !deFora.has(x)) x.dispose(); };
  raiz.traverse(o => {
    if (o.isSkinnedMesh) o.skeleton.dispose();
    if (o.isSprite) return;
    solta(o.geometry);
    for (const m of [].concat(o.material || [])) texturasDe(m).forEach(solta);
  });
}
