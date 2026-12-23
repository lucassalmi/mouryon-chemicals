import { leaveFullscreen } from '../engine/fullscreen.js';
import { isTouchDevice } from '../engine/device.js';
import { showCredits as rollCredits } from './credits.js';
import { SEM_NOME } from '../textos.js';

const $ = (s, r = document) => r.querySelector(s);

const TIPS = [
  'Nunca jogue água no ácido. Sempre o ácido na água.',
  'Antes de liberar o caminhão, confira o painel laranja: número de risco em cima, número ONU embaixo.',
  'Calça por fora da bota e manga por fora da luva: assim o respingo escorre pra fora.',
  'Alivie a pressão do tanque pelo respiro antes de abrir qualquer tampão.',
  'Chuveiro de emergência a menos de 10 segundos de onde você trabalha. Teste antes de começar.',
  'Ordem das válvulas: recalque, sucção, fundo do caminhão. No fim, ao contrário.',
  'O nível do tanque para em 85%. Passou de 95%, transbordou.',
];

export function showLoading(p) {
  const el = $('#loading');
  el.hidden = false;
  const pct = Math.round(p * 100);
  $('.bar i', el).style.width = pct + '%';
  $('.bar', el).setAttribute('aria-valuenow', pct);
  $('.pct', el).textContent = pct + '%';
  if (!el.dataset.tipTimer) {
    let i = Math.floor(Math.random() * TIPS.length);
    $('.tip', el).textContent = TIPS[i];
    el.dataset.tipTimer = setInterval(() => { i = (i + 1) % TIPS.length; $('.tip', el).textContent = TIPS[i]; }, 4000);
  }
}

export function hideLoading() {
  const el = $('#loading');
  clearInterval(+el.dataset.tipTimer);
  el.hidden = true;
}

export function hideAll() {
  for (const s of document.querySelectorAll('#ui > .screen')) s.hidden = true;
}

export function showMenu(opts = {}) {
  const el = $('#menu');
  el.hidden = false;
  const best = $('.best', el);
  if (opts.best != null) { best.hidden = false; $('b', best).textContent = `${opts.best}/100`; } else best.hidden = true;
  const touch = isTouchDevice();
  const dica = $('.dica-iphone', el);
  dica.textContent = opts.dica || ''; dica.hidden = !opts.dica;
  for (const q of ['auto', 'baixa']) $(`.quality button[data-q="${q}"]`, el).hidden = !touch;
  const name = $('#player-name');
  if (opts.name && opts.name !== 'Operador') name.value = opts.name;
  const aviso = $('#name-warn');
  $('b', aviso).textContent = SEM_NOME.titulo;
  $('span', aviso).textContent = SEM_NOME.texto;
  $('em', aviso).textContent = SEM_NOME.pergunta;
  const avisa = falta => { aviso.hidden = !falta; name.closest('.field').classList.toggle('falta', falta); };
  avisa(false);
  name.oninput = () => avisa(false);
  let quality = opts.quality || 'alta';
  for (const b of el.querySelectorAll('.quality button')) {
    const on = b.dataset.q === quality;
    b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
    b.onclick = () => {
      quality = b.dataset.q;
      for (const o of el.querySelectorAll('.quality button')) { o.classList.toggle('on', o === b); o.setAttribute('aria-checked', o === b); }
      opts.onQuality?.(quality);
    };
  }
  $('#vol-music').oninput = e => opts.onVolume?.('music', +e.target.value);
  $('#vol-sfx').oninput = e => opts.onVolume?.('sfx', +e.target.value);
  return new Promise(resolve => {
    $('#btn-new').onclick = () => {
      const n = name.value.trim() || name.value;
      if (!n) {
        avisa(false); void name.offsetWidth; avisa(true);
        name.focus();
        return;
      }
      el.hidden = true;
      resolve({ name: n.slice(0, 18), quality });
    };
    $('#btn-quit').onclick = () => {
      el.hidden = true;
      $('#bye').hidden = false;
      opts.onQuit?.();
      leaveFullscreen();
      try { window.close(); } catch {}
    };
  });
}

export function showNoWebGL() { hideAll(); $('#nowebgl').hidden = false; }

export function showGameOver({ fatal, reasonText, line, face, title, who = '' }) {
  const el = $('#gameover');
  el.hidden = false;
  el.classList.toggle('fatal', !!fatal);
  $('.go-title', el).textContent = title || 'GAME OVER';
  $('.go-dead', el).hidden = !fatal;
  $('.go-reason', el).textContent = reasonText;
  $('.go-boss .who', el).textContent = who;
  $('.go-boss .who', el).hidden = !who;
  $('.go-boss blockquote', el).textContent = line;
  const cv = $('.go-boss canvas', el), cx = cv.getContext('2d');
  cx.clearRect(0, 0, cv.width, cv.height);
  if (face) cx.drawImage(face, 0, 0, cv.width, cv.height);
  return new Promise(res => { $('.go-retry', el).onclick = () => res(); el._resolve = res; });
}
export function hideGameOver() { const el = $('#gameover'); el.hidden = true; el._resolve = null; }
const OPACAS = ['#report', '#note', '#boss', '#board', '#credits'];
export const opaqueOpen = () => OPACAS.some(id => !$(id).hidden);
export function gameOverVisible() { return !$('#gameover').hidden; }
export function resolveGameOver() { $('#gameover')._resolve?.(); }

const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const once = (btn, extra) => new Promise(res => {
  const t0 = performance.now();
  const done = () => { btn.onclick = null; removeEventListener('keydown', key, true); res(); };
  const key = e => { if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat && performance.now() - t0 > 600) { e.preventDefault(); e.stopPropagation(); done(); } };
  btn.onclick = done;
  addEventListener('keydown', key, true);
  extra?.(done);
});
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function showReport({ rows, score, deaths, lost, name }) {
  const el = $('#report');
  $('tbody', el).innerHTML = rows.map((r, i) => `<tr class="${r.points === 0 ? 'zero' : ''} ${r.gameOvers ? 'go' : ''}">
    <td class="n">${i + 1}</td><td>${esc(r.name)}<br><span class="st">${esc(r.stage || '')}</span></td>
    <td class="n">${r.done ? fmtTime(r.time) : '—'}</td><td class="n gos">${r.gameOvers}</td><td class="n pts">${r.points ?? '—'}</td></tr>`).join('');
  $('.rp-meta', el).textContent = `${name} · Baia 02 · ${new Date().toLocaleDateString('pt-BR')}`;
  $('.rp-deaths', el).textContent = deaths ? `Mortes: ${deaths} (−${lost} pontos)` : '';
  $('.rp-total', el).textContent = `${score}/100`;
  el.hidden = false;
  await once($('.btn', el));
  el.hidden = true;
}

export async function showBoard(canvas) {
  const el = $('#board');
  const frame = $('.board-frame', el);
  frame.replaceChildren(canvas);
  el.hidden = false;
  await once($('.btn', el));
  el.hidden = true;
}

export async function showBoss({ line, face }) {
  const el = $('#boss');
  $('blockquote', el).textContent = line;
  const cv = $('canvas', el), x = cv.getContext('2d');
  x.clearRect(0, 0, cv.width, cv.height);
  if (face) x.drawImage(face, 0, 0, cv.width, cv.height);
  el.hidden = false;
  await once($('.btn', el));
  el.hidden = true;
}

export async function showNote({ title, text, scoreLine = '', stamp = false }) {
  const el = $('#note');
  $('.note-title', el).textContent = title;
  $('.note-text', el).textContent = text;
  $('.note-score', el).textContent = scoreLine;
  $('.note-stamp', el).hidden = !stamp;
  $('.note-date', el).textContent = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  el.hidden = false;
  await once($('.btn', el));
  el.hidden = true;
}

export const showCredits = opts => rollCredits(once, opts);

export function fillHowTo(captions) {
  $('#pause .howto').innerHTML = `<ol>${captions.map(c => `<li>${esc(c)}</li>`).join('')}</ol>`;
}
