export function createDiag(ctx) {
  const painel = document.createElement('pre');
  painel.id = 'diag';
  painel.hidden = !new URLSearchParams(location.search).has('diag');
  painel.style.cssText = 'position:fixed;left:4px;top:4px;z-index:100001;margin:0;padding:6px 8px;max-width:92vw;pointer-events:none;'
    + 'font:11px/1.35 monospace;white-space:pre-wrap;word-break:break-all;color:#fff;background:rgba(0,0,0,.78);border-radius:6px';
  document.body.appendChild(painel);

  const conta = { touchstart: 0, touchend: 0, touchcancel: 0, pointerdown: 0, pointercancel: 0 };
  const erros = [];
  let ultimo = '—', travado = false, caiu = false;
  const OPCOES = { passive: true, capture: true };
  const nome = el => (el?.tagName ? el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') : '?');
  for (const tipo of Object.keys(conta)) addEventListener(tipo, e => {
    conta[tipo]++;
    if (tipo === 'touchstart' || tipo === 'pointerdown') ultimo = nome(e.target);
    if (tipo === 'touchstart' && e.touches.length >= 4 && !travado) { travado = true; painel.hidden = !painel.hidden; mostra(); }
    if ((tipo === 'touchend' || tipo === 'touchcancel') && e.touches.length === 0) travado = false;
  }, OPCOES);

  const anota = texto => { erros.push(texto); if (erros.length > 3) erros.shift(); };
  addEventListener('error', e => anota(`${e.message} (${String(e.filename).split('/').pop()}:${e.lineno})`));
  addEventListener('unhandledrejection', e => anota(String(e.reason?.message ?? e.reason)));
  ctx.gfx.renderer.domElement.addEventListener('webglcontextlost', () => (caiu = true));

  const info = ctx.gfx.renderer.info;
  let quadros = 0, piorAgora = 0, desde = 0, anterior = 0, fps = 0, pior = 0, desenhos = 0, contando = false;
  function conta1(t) {
    if (painel.hidden) { info.autoReset = true; contando = false; return; }
    if (anterior) {
      quadros++; piorAgora = Math.max(piorAgora, t - anterior); desenhos = info.render.calls;
      if (t - desde >= 1000) { fps = quadros * 1000 / (t - desde); pior = piorAgora; quadros = 0; piorAgora = 0; desde = t; }
    } else desde = t;
    anterior = t; info.reset(); requestAnimationFrame(conta1);
  }
  function contar() {
    if (contando || painel.hidden) return;
    contando = true; anterior = 0; quadros = 0; piorAgora = 0; info.autoReset = false; requestAnimationFrame(conta1);
  }

  const gl = ctx.gfx.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'oculto';
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;'
    + 'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.appendChild(sonda);
  const ua = navigator.userAgent;
  const uaCurto = `${/\(([^)]*)\)/.exec(ua)?.[1] ?? '?'} · ${/(CriOS|FxiOS|EdgA|SamsungBrowser|Edg|Firefox|Chrome|Version)\/\d+[\d.]*/.exec(ua)?.[0] ?? '?'}`.slice(0, 86);
  const guarda = () => { try { localStorage.setItem('moruyon.diag', '1'); const ok = localStorage.getItem('moruyon.diag') === '1'; localStorage.removeItem('moruyon.diag'); return ok; } catch { return false; } };

  function mostra() {
    if (painel.hidden) return;
    contar();
    const f = ctx.flow, sn = v => (v ? 'sim' : 'não');
    const midia = q => sn(matchMedia(q).matches), safe = getComputedStyle(sonda), tela = ctx.gfx.renderer.domElement;
    painel.textContent = [
      `UA ${uaCurto}`,
      `fps ${Math.round(fps)} · pior quadro ${Math.round(pior)} ms`,
      `qualidade ${ctx.gfx.auto ? 'Auto → ' : ''}${ctx.gfx.quality} · pixel ratio ${ctx.gfx.renderer.getPixelRatio()} · desenho ${tela.width}×${tela.height} · tela ${innerWidth}×${innerHeight} · dpr ${devicePixelRatio}`,
      `draw calls ${desenhos}`,
      `GPU ${gpu}`,
      `safe-area cima ${safe.paddingTop} · dir ${safe.paddingRight} · baixo ${safe.paddingBottom} · esq ${safe.paddingLeft}`,
      `coarse ${midia('(pointer: coarse)')} · any-fine ${midia('(any-pointer: fine)')} · hover ${midia('(hover: hover)')} · toques ${navigator.maxTouchPoints} · controles de toque ${sn(document.getElementById('t-act'))}`,
      `armazenamento ${sn(guarda())} · tela cheia: disponível ${sn(document.fullscreenEnabled || document.webkitFullscreenEnabled)} · ativa ${sn(document.fullscreenElement || document.webkitFullscreenElement)}`,
      `jogando ${sn(ctx.playing)} · fase ${f?.phase ?? '—'} · pausa ${sn(f?.paused)} · lendo ${sn(f?.reading)}`,
      Object.entries(conta).map(([k, v]) => `${k} ${v}`).join(' · '),
      `último alvo ${ultimo}`,
      `som ${ctx.audio?.ctx?.state ?? '—'} · música ${ctx.music ? (ctx.music.info().paused ? 'parada' : 'tocando') : '—'}${caiu ? ' · 3D caiu' : ''}`,
      ...erros.map(t => `ERRO ${t}`),
    ].join('\n');
  }
  setInterval(mostra, 500);
  mostra();
}
