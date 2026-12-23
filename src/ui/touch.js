import { TOQUE } from '../textos.js';
import { isTouchDevice } from '../engine/device.js';
import { joyKeys, joyEixo, alcanceEm, giroPorPx, CURSO as RADIUS } from './joystick.js';
import { MEDIDA, escalaTexto } from './textoToque.js';

const EM_PE = '(orientation: portrait) and (max-width: 600px)';

export const fechaNota = ({ ms, dist, naNota }) => !naNota && ms <= 300 && dist <= 10;

export function createTouchControls(ctx) {
  const { input } = ctx;
  const semTeclado = isTouchDevice();
  const style = document.createElement('style');
  style.textContent = `#view, #hud, #ui { touch-action: none; }
    html, body { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; overscroll-behavior: none; }
    input { -webkit-user-select: text; user-select: text; }
    #joy { position: fixed; width: ${RADIUS * 2}px; height: ${RADIUS * 2}px; margin: -${RADIUS}px; border-radius: 50%; z-index: 50; pointer-events: none;
      background: rgba(10,25,45,.35); border: 2px solid rgba(255,255,255,.45); }
    #joy i { position: absolute; left: 50%; top: 50%; width: 52px; height: 52px; margin: -26px; border-radius: 50%; background: rgba(255,255,255,.75); }
    #joy.run { border-color: #ffc933; }
    ${semTeclado ? '#prompt kbd, .go-retry kbd, #pause .sub { display: none; }' : ''}
    #doc { pointer-events: auto; touch-action: pan-y; overscroll-behavior: contain; }
    #hud:has(#doc:not([hidden])) > :not(#doc):not(#vignette) { visibility: hidden; }
    .tut-keys.tut-touch { grid-auto-flow: column; align-items: end; gap: 22px; }
    .tut-touch > div { display: grid; justify-items: center; gap: 8px; font-weight: 700; }
    .tut-touch .stick { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; border: 2px solid rgba(255,255,255,.6); }
    .tut-touch .stick i { width: 30px; height: 30px; border-radius: 50%; background: rgba(255,255,255,.8); }
    .tut-touch .swipe { display: grid; place-items: center; width: 64px; height: 64px; font-size: 40px; }
    #t-act { position: fixed; z-index: 40; border: 2px solid rgba(255,255,255,.55); color: #fff; touch-action: none; user-select: none; -webkit-user-select: none; }
    #t-act, .tut-keys kbd.big.touch { display: grid; place-items: center; width: 86px; height: 86px; padding: 0; border-radius: 50%; border: 2px solid #3a8ae6; color: #fff;
      background: radial-gradient(circle at 50% 30%, var(--azul-vivo), var(--azul) 70%); font-family: var(--text); font-stretch: 75%; font-weight: 800; font-size: 15px;
      box-shadow: 0 0 0 6px rgba(8,22,44,.85), 0 0 0 8px rgba(58,138,230,.55), inset 0 6px 10px rgba(255,255,255,.25); }
    #t-act { right: calc(26px + env(safe-area-inset-right)); bottom: calc(var(--acao-base, 70px) + env(safe-area-inset-bottom)); }
    #t-act[hidden] { display: none; }
    #choice li { min-height: 44px; display: grid; align-content: center; }
    .vol input { height: 32px; }
    #ui .screen .vol label { letter-spacing: 0; font-stretch: 75%; }
    #ui #menu .quality { flex-wrap: wrap; } #ui #menu .quality span { flex-basis: 100%; }
    @media (min-height: 501px) { #hud #choice { bottom: calc(var(--m) + 150 * var(--u)); }
      #ui #hud:has(#subtitle:not([hidden])) #epi { bottom: calc(var(--m) + 140 * var(--u)); } }
    @media (max-width: 1100px) { body:has(#subtitle:not([hidden])) #t-act { bottom: calc(var(--m) + 132px + env(safe-area-inset-bottom)); } }
    @media (max-height: 500px) { body:has(#subtitle:not([hidden])) #t-act { bottom: calc(var(--m) + 104px + env(safe-area-inset-bottom)); } }
    @media (max-height: 330px) { body:has(#subtitle:not([hidden])) #t-act { width: 76px; height: 76px; } }
    @media (min-height: 501px) and (max-width: 1100px) { #hud #tank-gauge { right: 130px; } }
    #t-act.on { background: var(--azul); transform: scale(.94); }
    #gire { display: none; }
    @media ${EM_PE} { #gire { display: grid; position: fixed; inset: 0; z-index: 99999; place-content: center; justify-items: center; gap: 14px; padding: 0 30px;
      text-align: center; background: #06101f; color: #fff; font-family: var(--text); font-weight: 800; font-size: 22px; }
      #gire b { font-size: 64px; color: #7fb8f0; } }`;
  document.head.appendChild(style);
  style.textContent += MEDIDA;
  for (const folha of document.styleSheets) escalaTexto(folha);
  const hint = document.querySelector('#choice small');
  if (hint && semTeclado) hint.textContent = TOQUE.escolha;
  const joy = document.createElement('div');
  joy.id = 'joy'; joy.hidden = true; joy.appendChild(document.createElement('i'));
  document.body.appendChild(joy);
  const gire = document.createElement('div');
  gire.id = 'gire'; gire.innerHTML = `<b>⟳</b><span>${TOQUE.gire}</span>`;
  document.body.appendChild(gire);

  const button = (id, label, aria) => {
    const b = document.createElement('button');
    b.id = id; b.type = 'button'; b.textContent = label; b.setAttribute('aria-label', aria); b.hidden = true;
    b.addEventListener('contextmenu', e => e.preventDefault());
    document.body.appendChild(b);
    return b;
  };
  const act = button('t-act', 'INTERAGIR', 'Interagir');
  act.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || actId !== null) return;
    actId = 'mouse'; act.classList.add('on'); input.setVirtual('KeyE', true);
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerType === 'mouse' && actId === 'mouse') actUp(); });
  if (ctx.playing && ctx.flow?.phase === 'play') document.getElementById('match-menu').hidden = false;
  let actId = null;
  const actUp = () => { if (actId === null) return; actId = null; act.classList.remove('on'); input.setVirtual('KeyE', false); };

  const tapKey = code => { input.setVirtual(code, true); setTimeout(() => input.setVirtual(code, false), 90); };
  const prompt = document.getElementById('prompt'), hud = document.getElementById('hud'), menuBtn = document.getElementById('match-menu');
  const refresh = () => {
    if (matchMedia(EM_PE).matches && active()) ctx.flow?.pause?.(true);
    ctx.emPe = !ctx.playing && matchMedia(EM_PE).matches;
    if (ctx.playing && history.state?.jogo !== 1) history.pushState({ jogo: 1 }, '');
    const playing = active() && !hud.hidden;
    const near = playing && !prompt.hidden && !prompt.dataset.semAcao;
    if (!near) actUp();
    act.hidden = !near;
    menuBtn.style.visibility = ctx.flow?.goActive || ctx.flow?.reading ? 'hidden' : '';
  };

  const held = new Set();
  const press = (code, on) => {
    if (on === held.has(code)) return;
    if (on) held.add(code); else held.delete(code);
    input.setVirtual(code, on);
  };
  let move = null, look = null;
  let giro = giroPorPx(innerWidth);
  addEventListener('resize', () => { giro = giroPorPx(innerWidth); });
  const stopMove = () => { move = null; joy.hidden = true; for (const code of [...held]) press(code, false); };
  const active = () => ctx.playing && !ctx.flow?.paused && !ctx.flow?.reading && input.enabled;
  const isGame = t => t?.tagName === 'CANVAS' || (!!t?.closest?.('#hud') && !t.closest('button, input, #choice, #doc'));

  const taps = new Map();
  const OPCOES = { passive: false, capture: true };
  const dedos = (e, fn) => { for (const t of e.changedTouches) fn(t, t.identifier); };

  addEventListener('touchstart', e => dedos(e, (p, id) => {
    const alvo = p.target;
    if (act.contains(alvo)) {
      e.preventDefault();
      if (actId === null) { actId = id; act.classList.add('on'); input.setVirtual('KeyE', true); }
      return;
    }
    const jogo = isGame(alvo);
    if (jogo) e.preventDefault();
    if (!alvo.closest?.('button, input, #choice')) taps.set(id, { x: p.clientX, y: p.clientY, at: performance.now(), doc: !!ctx.flow?.reading, naNota: !!alvo.closest?.('#doc, #gire') });
    if (!jogo || !active()) return;
    if (p.clientX < innerWidth / 2) {
      if (move) return;
      move = { id, x: p.clientX, y: p.clientY, alcance: alcanceEm(p.clientX, p.clientY, innerHeight) };
      joy.style.left = `${p.clientX}px`; joy.style.top = `${p.clientY}px`;
      joy.firstChild.style.transform = ''; joy.classList.remove('run'); joy.hidden = false;
    } else if (!look) look = { id, x: p.clientX, y: p.clientY };
  }), OPCOES);

  addEventListener('touchmove', e => dedos(e, (p, id) => {
    const nosso = id === actId || id === move?.id || id === look?.id;
    if (nosso) e.preventDefault();
    if (look && id === look.id) {
      if (active()) input.addMouse((p.clientX - look.x) * giro, (p.clientY - look.y) * giro);
      look.x = p.clientX; look.y = p.clientY;
      return;
    }
    if (!move || id !== move.id) return;
    if (!active()) return stopMove();
    const { x, y } = joyEixo(p.clientX - move.x, p.clientY - move.y, move.alcance);
    joy.firstChild.style.transform = `translate(${x * RADIUS}px, ${y * RADIUS}px)`;
    const teclas = joyKeys(x, y, held);
    for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) press(code, teclas.has(code));
    joy.classList.toggle('run', teclas.has('ShiftLeft'));
  }), OPCOES);

  const solta = id => {
    if (id === actId) actUp();
    if (move && id === move.id) stopMove();
    if (look && id === look.id) look = null;
  };
  addEventListener('touchend', e => dedos(e, (p, id) => {
    solta(id);
    const t = taps.get(id); taps.delete(id);
    const f = ctx.flow;
    if (!t || !f || f.paused) return;
    const ms = performance.now() - t.at, dist = Math.hypot(p.clientX - t.x, p.clientY - t.y);
    if (f._docKey) { if (t.doc && fechaNota({ ms, dist, naNota: t.naNota })) tapKey('KeyE'); }
    else if ((f.phase === 'intro' || f.phase === 'tutorial') && ms <= 800 && dist <= 30) tapKey('Space');
  }), OPCOES);
  addEventListener('touchcancel', e => dedos(e, (p, id) => { solta(id); taps.delete(id); }), OPCOES);
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
  document.getElementById('doc').addEventListener('click', e => { if (e.target.closest('.nf-fechar')) tapKey('KeyE'); });

  addEventListener('popstate', () => {
    if (!ctx.playing || !ctx.flow) return;
    history.pushState({ jogo: 1 }, '');
    if (!ctx.flow.paused && !ctx.flow.goActive) ctx.flow.pause(true);
  });

  const reset = () => { stopMove(); look = null; actUp(); taps.clear(); };
  addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);
  new MutationObserver(refresh).observe(prompt, { attributes: true, attributeFilter: ['hidden', 'data-sem-acao'] });
  setInterval(() => { if ((move || look) && !active()) { stopMove(); look = null; } refresh(); }, 120);
}
