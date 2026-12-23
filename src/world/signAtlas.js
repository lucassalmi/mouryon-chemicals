import * as THREE from 'three';

const LARGURA = 4096, MAX_ALTURA = 4096, MARGEM = 8, CELULA = 20;

export function buildSignAtlas(roots, exclude, escala = 1) {
  const faces = [];
  const fora = o => { for (let p = o; p; p = p.parent) if (exclude.has(p) || !p.visible || p.userData.semAtlas) return true; return false; };
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse(o => { if (o.isMesh && o.userData.placa && !fora(o)) faces.push(o); });
  }
  const slots = [...new Set(faces.map(f => f.material.map))].map(tex => ({ tex, w: tex.image.width, h: tex.image.height }))
    .sort((a, b) => b.h - a.h || b.w - a.w);
  const prateleiras = []; let altura = 0;
  for (const s of slots) {
    const w = s.w + MARGEM * 2, h = s.h + MARGEM * 2;
    let p = prateleiras.find(q => q.x + w <= LARGURA && h <= q.h);
    if (!p) { p = { x: 0, y: altura, h }; prateleiras.push(p); altura += h; }
    s.x = p.x + MARGEM; s.y = p.y + MARGEM; p.x += w;
  }
  const pixelsAntes = slots.reduce((n, s) => n + s.w * s.h, 0);
  const resumo = { placas: faces.length, imagens: slots.length, largura: LARGURA, altura, pixelsAntes };
  if (!faces.length || altura > MAX_ALTURA || slots.some(s => s.w + MARGEM * 2 > LARGURA)) {
    console.warn('atlas das placas não montado', resumo);
    return { ...resumo, placas: 0 };
  }

  const canvas = document.createElement('canvas'); canvas.width = Math.ceil(LARGURA * escala); canvas.height = Math.ceil(altura * escala);
  const c = canvas.getContext('2d');
  c.scale(canvas.width / LARGURA, canvas.height / altura);
  for (const s of slots) {
    const img = s.tex.image, { x, y, w, h } = s, m = MARGEM;
    const faixas = (src, srcLen, dst, len) => [[src, 1, dst - m, m], [src, srcLen, dst, len], [src + srcLen - 1, 1, dst + len, m]];
    for (const [sx, sw, dx, dw] of faixas(0, w, x, w))
      for (const [sy, sh, dy, dh] of faixas(0, h, y, h)) c.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 16;

  const material = brilho => {
    const mat = new THREE.MeshStandardMaterial({ map: atlas, color: '#d4d6d8', roughness: 0.65 });
    if (brilho) { mat.emissive.set('#ffffff'); mat.emissiveMap = atlas; mat.emissiveIntensity = 0.35; }
    mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
    return mat;
  };
  let semBrilho, comBrilho;

  const porTextura = new Map(slots.map(s => [s.tex, s]));
  const pos = new THREE.Vector3(), antigos = new Set();
  for (const face of faces) {
    const velho = face.material, s = porTextura.get(velho.map), uv = face.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (s.x + uv.getX(i) * s.w) / LARGURA, 1 - (s.y + s.h) / altura + uv.getY(i) * s.h / altura);
    face.material = velho.emissiveMap ? (comBrilho ||= material(true)) : (semBrilho ||= material(false));
    face.getWorldPosition(pos);
    face.userData.lote = `${Math.floor(pos.x / CELULA)}|${Math.floor(pos.z / CELULA)}`;
    antigos.add(velho);
  }
  for (const m of antigos) { m.map.dispose(); m.dispose(); }
  return resumo;
}
