import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createGovernor, tetoRazao } from './autoQuality.js';

export function webgl2Available() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch { return false; }
}

export function createRenderer(canvas, { quality = 'alta' } = {}) {
  let auto = quality === 'auto', regulador = null;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: auto || quality === 'baixa', powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.shadowMap.enabled = true;

  let composer = null, scene = null, camera = null, q = auto ? 'baixa' : quality;
  const size = new THREE.Vector2();
  const shadowType = () => (q === 'baixa' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap);
  renderer.shadowMap.type = shadowType();

  const novoRegulador = () => createGovernor({ min: 1, max: tetoRazao(devicePixelRatio), ratio: 1 });
  if (auto) regulador = novoRegulador();
  const razao = () => (regulador ? regulador.ratio : q === 'alta' ? Math.min(devicePixelRatio, 1.5) : 1);

  function build() {
    if (composer) { for (const p of composer.passes) p.dispose?.(); composer.dispose(); composer = null; }
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(razao());
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(size);
    if (q === 'baixa') return;
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType }));
    composer.addPass(new RenderPass(scene, camera));
    if (q === 'alta') {
      const ao = new GTAOPass(scene, camera, size.x, size.y);
      ao.output = GTAOPass.OUTPUT.Default;
      ao.blendIntensity = 0.85;
      ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.6, thickness: 1.2, scale: 1 });
      ao.overrideVisibility = function () {
        const cache = this._visibilityCache;
        this.scene.traverse(o => {
          cache.set(o, o.visible);
          const m = o.material;
          if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO || (m && !Array.isArray(m) && m.transparent && m.opacity < 0.95)) o.visible = false;
        });
      };
      const aoSize = ao.setSize.bind(ao);
      ao.setSize = (w, h) => aoSize(Math.ceil(w / 2), Math.ceil(h / 2));
      composer.addPass(ao);
    }
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.x, size.y), q === 'alta' ? 0.35 : 0.25, 0.5, 0.92));
    composer.addPass(new OutputPass());
    composer.addPass(new SMAAPass(size.x, size.y));
    composer.setSize(w, h);
  }

  function setScene(s, c) {
    scene = s; camera = c;
    if (!composer) return build();
    for (const p of composer.passes) { if ('scene' in p) p.scene = s; if ('camera' in p) p.camera = c; }
  }
  function compile(s, c) {
    const antes = renderer.getRenderTarget();
    if (composer) renderer.setRenderTarget(composer.readBuffer);
    const pronto = renderer.compileAsync(s, c);
    renderer.setRenderTarget(antes);
    return pronto;
  }
  function setQuality(nq) {
    q = nq;
    const type = shadowType();
    if (renderer.shadowMap.type !== type) {
      renderer.shadowMap.type = type;
      scene?.traverse(o => { const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => (x.needsUpdate = true)); });
    }
    if (scene) build();
    return shadowSize();
  }
  function shadowSize() { return q === 'alta' ? 2048 : 1024; }
  function setPixelRatio(r) {
    renderer.setPixelRatio(r);
    renderer.getDrawingBufferSize(size);
    composer?.setPixelRatio(r);
  }
  function setAuto(on) {
    if (on === auto) return;
    auto = on;
    regulador = on ? novoRegulador() : null;
    setPixelRatio(razao());
  }
  function medirQuadro(dtMs) {
    const r = regulador?.update(dtMs);
    if (r) setPixelRatio(r);
  }
  function medirDesenho(s, c, vezes = 40, prazoMs = 4000) {
    const gl = renderer.getContext(), ponto = new Uint8Array(4), tempos = [];
    const desenha = () => { renderer.render(s, c); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, ponto); };
    renderer.setRenderTarget(null);
    desenha();
    const inicio = performance.now();
    for (let i = 0; i < vezes && performance.now() - inicio < prazoMs; i++) {
      const t = performance.now();
      desenha();
      tempos.push(performance.now() - t);
    }
    return gl.isContextLost() ? [] : tempos;
  }
  function resize() {
    if (!camera) return;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.getDrawingBufferSize(size);
    composer?.setSize(innerWidth, innerHeight);
  }
  function render() {
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
  const remede = () => { resize(); setTimeout(resize, 300); };
  addEventListener('resize', remede);
  addEventListener('orientationchange', remede);
  let semVolta = 0;
  const avisa3D = (titulo, texto) => {
    const tela = document.getElementById('nowebgl');
    tela.querySelector('h2').textContent = titulo;
    tela.querySelector('p').textContent = texto;
    tela.hidden = false;
  };
  renderer.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    avisa3D('Recuperando a imagem…', 'Aguarde um instante.');
    semVolta = setTimeout(() => {
      avisa3D('A imagem do jogo caiu', 'O celular liberou a memória do 3D (app em segundo plano ou memória cheia). Toque para recarregar.');
      for (const t of ['click', 'touchend']) addEventListener(t, () => location.reload(), true);
    }, 5000);
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    clearTimeout(semVolta);
    scene?.traverse(o => { if (o.isLight && o.shadow?.map) { o.shadow.map.dispose(); o.shadow.map = null; } });
    if (scene) build();
    document.getElementById('nowebgl').hidden = true;
  });
  return { renderer, get composer() { return composer; }, get quality() { return q; }, get auto() { return auto; },
    setScene, compile, setQuality, setPixelRatio, setAuto, medirQuadro, medirDesenho, shadowSize, resize, render };
}
