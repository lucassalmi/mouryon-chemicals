import { CREDITOS as C } from '../textos.js';
import { wordmarkSvg } from './brand.js';

const LOGO_SECONDS = 5.5;
const QUOTE_SECONDS = 9;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const DROP = `<svg class="gota-dedicatoria" viewBox="0 0 26 34" aria-hidden="true"><path d="M13,1 C19,10 25,16 25,22 a12 12 0 0 1 -24,0 C1,16 7,10 13,1 Z" fill="#7fb8f0"/></svg>`;
const LOGO = wordmarkSvg('logo-final', { chemicals: true });
const quoteHtml = () => `<blockquote class="citacao"><p>“${esc(C.citacao)}”</p><footer>- ${esc(C.autorCitacao)}</footer></blockquote>`;

const role = label => `<p class="papel">${esc(label)}</p>`;
const rollHtml = () => [
  ...C.equipe.map(([label, name]) => `<div class="grupo">${role(label)}<p class="nome">${esc(name)}</p></div>`),
  `<div class="grupo secao">${role(C.caminhao.funcao)}<p class="faixa">${esc(C.caminhao.nome)}</p><p class="detalhe">${esc(C.caminhao.licenca)}</p></div>`,
  `<div class="grupo secao">${role(C.traje.funcao)}<p class="faixa">${esc(C.traje.nome)}</p><p class="detalhe">${esc(C.traje.licenca)}</p></div>`,
  `<div class="grupo secao">${role(C.motores.funcao)}${C.motores.lista.map(([title, artist]) => `<p class="faixa">${esc(title)}</p><p class="detalhe">${esc(artist)}</p>`).join('')}</div>`,
  `<div class="grupo secao">${role(C.musicas.funcao)}${C.musicas.lista.map(([title, artist]) => `<p class="faixa">${esc(title)}</p><p class="detalhe">${esc(artist)}</p>`).join('')}</div>`,
  `<p class="dedicatoria secao">${DROP}${esc(C.dedicatoria)}</p>`,
  `<p class="obrigado secao">${esc(C.obrigado)}<em>${esc(C.amor)}</em></p>`,
].join('');

export async function showCredits(waitSkip, { citacao = false } = {}) {
  const el = document.querySelector('#credits');
  const roll = el.querySelector('.roll'), logo = el.querySelector('.extra');
  roll.innerHTML = rollHtml();
  logo.hidden = true;
  logo.classList.remove('frase');
  roll.style.animation = 'none'; void roll.offsetHeight; roll.style.animation = '';
  const btn = el.querySelector('.btn');
  btn.style.visibility = '';
  el.hidden = false;
  let timer = 0;
  await waitSkip(el.querySelector('.btn'), done => {
    const showLogo = () => {
      logo.hidden = true; logo.classList.remove('frase'); logo.innerHTML = LOGO;
      void logo.offsetHeight; logo.hidden = false;
      timer = setTimeout(done, LOGO_SECONDS * 1000);
    };
    roll.onanimationend = e => {
      if (e.target !== roll) return;
      btn.style.visibility = 'hidden';
      if (!citacao) return showLogo();
      logo.innerHTML = quoteHtml();
      logo.classList.add('frase');
      logo.hidden = false;
      timer = setTimeout(showLogo, QUOTE_SECONDS * 1000);
    };
  });
  clearTimeout(timer);
  roll.onanimationend = null;
  el.hidden = true;
}
