import { EPI_PIECES, EPI_LABELS } from '../logic/config.js';
import { readTime } from './reading.js';
import { txt, hide, css } from './dom.js';

const $ = (s, r = document) => r.querySelector(s);
const fmt = s => { s = Math.max(0, Math.ceil(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

export function createHud() {
  const el = $('#hud');
  const card = $('#task-card'), hint = $('.tc-hint', card), stepsEl = $('.tc-steps', card);
  const prompt = $('#prompt'), sub = $('#subtitle'), alertEl = $('#alert'), choiceEl = $('#choice');
  let hintTimer = 0, toastTimer = 0, subQueue = Promise.resolve();
  let promptAt = null, px = 0, py = 0, novo = true;
  const falas = [sub, $('#caption')], medidor = $('#tank-gauge'), menu = $('#match-menu');
  let caixaMedidor = null, caixaMenu = null;
  const soltaPrompt = () => { novo = true; prompt.classList.remove('segue', 'esq', 'solto'); css(prompt, 'transform', ''); };
  let sujo = true, area = null, caixas = [];
  const suja = () => { sujo = true; };
  const vigia = new MutationObserver(suja);
  for (const f of falas) if (f) {
    vigia.observe(f, { attributes: true, childList: true, characterData: true, subtree: true });
    for (const ev of ['animationend', 'transitionend']) f.addEventListener(ev, suja);
  }
  for (const e of [medidor, menu]) if (e) vigia.observe(e, { attributes: true, attributeFilter: ['hidden'] });
  for (const ev of ['resize', 'orientationchange']) addEventListener(ev, suja);
  function medir() {
    if (vigia.takeRecords().length) sujo = true;
    if (!sujo && area?.width) return;
    sujo = false;
    area = prompt.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0, width: innerWidth, height: innerHeight };
    caixas = falas.filter(f => f && !f.hidden).map(f => f.getBoundingClientRect());
    caixaMedidor = medidor && !medidor.hidden ? medidor.getBoundingClientRect() : null;
    caixaMenu = menu && !menu.hidden ? menu.getBoundingClientRect() : null;
  }
  const epi = $('#epi');
  epi.innerHTML = EPI_PIECES.map(p => `<i title="${EPI_LABELS[p]}">${EPI_LABELS[p].slice(0, 4)}</i>`).join('');

  const hud = {
    show(on = true, cinema = false) { hide(el, !on); el.classList.toggle('cinema', cinema); suja(); },
    setTask(task, index, total, steps, stepIndex, { showHint = true } = {}) {
      $('.tc-stage', card).textContent = task.stage.toUpperCase();
      $('.tc-count', card).textContent = `TAREFA ${index + 1}/${total}`;
      $('.tc-title', card).textContent = task.title;
      hint.textContent = task.hint;
      clearTimeout(hintTimer);
      hint.classList.toggle('gone', !showHint);
      if (showHint) hintTimer = setTimeout(() => hint.classList.add('gone'), readTime(task.hint) * 1000);
      card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
      hud.setSteps(steps, stepIndex);
    },
    setCard({ stage, title, hint, step }) {
      hud.setTask({ stage, title, hint }, 0, 1, [{ text: step }], 0);
      $('.tc-count', card).textContent = '';
    },
    setShiftClock(time, frac) {
      const t = $('.clk-time'); txt(t, time); t.classList.toggle('low', false);
      const bar = $('.clk-bar i'); css(bar, 'transform', `scaleX(${(+frac).toFixed(3)})`); bar.classList.toggle('bonus-lost', false);
    },
    hintVisible: () => !hint.classList.contains('gone'),
    setSteps(steps, stepIndex) {
      stepsEl.innerHTML = '';
      steps.forEach((s, i) => {
        if (s.mode === 'auto' && i > stepIndex) return;
        const li = document.createElement('li');
        li.textContent = s.text;
        li.className = i < stepIndex ? 'done' : i === stepIndex ? 'now' : '';
        stepsEl.appendChild(li);
      });
    },
    setTimer(left, total, bonusFrac = 0.2) {
      const t = $('.clk-time'); txt(t, fmt(left));
      t.classList.toggle('low', left < 10);
      const bar = $('.clk-bar i'); css(bar, 'transform', `scaleX(${(total ? Math.max(0, left / total) : 0).toFixed(3)})`);
      bar.classList.toggle('bonus-lost', !!total && left / total < bonusFrac);
    },
    setScore(n) { txt($('.clk-score b'), n); },
    setEPI(stage) { [...epi.children].forEach((i, k) => i.classList.toggle('on', k < stage)); },
    setTankLevel(name, pct, show = true) {
      const g = $('#tank-gauge');
      hide(g, !show);
      if (!show) return;
      txt($('.tg-name', g), name);
      css($('.tg-tube i', g), 'height', `${Math.min(100, pct).toFixed(1)}%`);
      txt($('.tg-pct', g), `${Math.round(pct)}%`);
      g.classList.toggle('alarm', pct >= 85);
    },
    prompt(p) {
      promptAt = p?.at || null;
      if (!p) { hide(prompt, true); return; }
      hide(prompt, false);
      if (p.semAcao) prompt.dataset.semAcao = '1'; else delete prompt.dataset.semAcao;
      txt($('.pr-text', prompt), p.text);
      css(prompt, 'borderColor', p.kind === 'current' ? 'rgba(127,184,240,.95)' : 'rgba(255,255,255,.2)');
      css($('kbd', prompt), 'background', p.kind === 'current' ? '' : '#c9d1d7');
      hide($('.pr-bar', prompt), p.progress == null);
      css($('.pr-bar i', prompt), 'width', `${Math.round((p.progress || 0) * 100)}%`);
    },
    placePrompt(camera, dt) {
      if (prompt.hidden || !promptAt) { soltaPrompt(); return; }
      camera.updateMatrixWorld();
      const n = promptAt.clone().project(camera);
      if (n.z > 1 || Math.abs(n.x) > 1.05 || Math.abs(n.y) > 1.05) { soltaPrompt(); return; }
      prompt.classList.toggle('segue', true);
      medir();
      const W = area.width, H = area.height, w = prompt.offsetWidth, h = prompt.offsetHeight;
      const ox = (n.x + 1) / 2 * innerWidth - area.left, oy = (1 - n.y) / 2 * innerHeight - area.top;
      const esq = ox + 28 + w > W - 12;
      prompt.classList.toggle('esq', esq);
      let x = Math.min(W - 12 - w, Math.max(12, esq ? ox - 28 - w : ox + 28));
      let y = Math.min(H - 12 - h, Math.max(12, oy - h / 2));
      for (const b of caixas) {
        const r = { left: b.left - area.left, right: b.right - area.left, top: b.top - area.top, bottom: b.bottom - area.top, height: b.height };
        if (!r.height || x + w < r.left || x > r.right || y + h < r.top - 8 || y > r.bottom + 8) continue;
        y = r.top > H / 2 ? r.top - h - 10 : r.bottom + 10;
      }
      const m = caixaMedidor;
      if (m && x < m.right - area.left + 8 && x + w > m.left - area.left - 8 && y < m.bottom - area.top + 8 && y + h > m.top - area.top - 8) x = Math.max(12, m.left - area.left - w - 10);
      const tampa = ox > x - 8 && ox < x + w + 8 && oy > y - 8 && oy < y + h + 8;
      if (tampa) {
        const b = caixaMenu, noMenu = b && x + w > b.left - area.left - 8 && x < b.right - area.left + 8;
        y = oy - h - 36 >= (noMenu ? b.bottom - area.top + 8 : 12) ? oy - h - 36 : Math.min(H - 12 - h, oy + 36);
      }
      prompt.classList.toggle('solto', tampa);
      if (novo) { px = x; py = y; novo = false; }
      else { const k = 1 - Math.exp(-14 * dt); px += (x - px) * k; py += (y - py) * k; }
      css(prompt, 'transform', `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`);
    },
    toast(text, ms = 0) {
      hide(alertEl, false); txt(alertEl, text); css(alertEl, 'background', 'rgba(8,20,38,.94)'); css(alertEl, 'animation', 'none');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => hide(alertEl, true), Math.max(ms, readTime(text) * 1000));
    },
    alert(text) {
      clearTimeout(toastTimer);
      if (!text) { hide(alertEl, true); return; }
      hide(alertEl, false); txt(alertEl, text); css(alertEl, 'background', ''); css(alertEl, 'animation', '');
    },
    subtitle({ who, text, face, ms }) {
      subQueue = subQueue.then(() => new Promise(res => {
        sub.hidden = false;
        $('.who', sub).textContent = who;
        $('.line', sub).textContent = text;
        const cv = $('canvas', sub), cx = cv.getContext('2d');
        cx.clearRect(0, 0, cv.width, cv.height);
        if (face) cx.drawImage(face, 0, 0, cv.width, cv.height);
        const dur = ms ?? readTime(text) * 1000;
        setTimeout(() => { sub.hidden = true; res(); }, dur);
      }));
      return subQueue;
    },
    clearSubtitles() { sub.hidden = true; subQueue = Promise.resolve(); },
    showSub({ who, text, face }) {
      sub.hidden = false;
      $('.who', sub).textContent = who;
      $('.line', sub).textContent = text;
      const cv = $('canvas', sub), cx = cv.getContext('2d');
      cx.clearRect(0, 0, cv.width, cv.height);
      if (face) cx.drawImage(face, 0, 0, cv.width, cv.height);
    },
    hideSub() { sub.hidden = true; },
    subVisible: () => !sub.hidden,
    subText: () => (sub.hidden ? '' : $('.line', sub).textContent),
    vignette(on) { $('#vignette').classList.toggle('mask', on); },
    doc(html) { const d = $('#doc'); d.hidden = !html; if (html) d.innerHTML = html; },
    caption(text) { const c = $('#caption'); c.hidden = !text; if (text) c.innerHTML = text; },
    choice(question, options, input) {
      return new Promise(res => {
        let sel = 0;
        choiceEl.hidden = false;
        $('.ch-q', choiceEl).textContent = question;
        const ul = $('ul', choiceEl);
        const draw = () => { ul.innerHTML = options.map((o, i) => `<li data-i="${i}" class="${i === sel ? 'sel' : ''}">${o}</li>`).join(''); };
        const finish = i => { ul.onclick = null; choiceEl.hidden = true; hud._choiceTick = null; hud._choiceEnd = null; res(i); };
        hud._choiceEnd = finish;
        draw();
        for (const k of ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown', 'KeyE', 'Enter']) input.take(k);
        ul.onclick = e => { const li = e.target.closest('li'); if (li) finish(+li.dataset.i); };
        hud._choiceTick = () => {
          if (input.take('KeyW') || input.take('ArrowUp')) { sel = (sel + options.length - 1) % options.length; draw(); }
          if (input.take('KeyS') || input.take('ArrowDown')) { sel = (sel + 1) % options.length; draw(); }
          if (input.take('KeyE') || input.take('Enter')) finish(sel);
        };
      });
    },
    tick() { hud._choiceTick?.(); },
    cancelChoice() { hud._choiceEnd?.(-1); },
  };
  return hud;
}
