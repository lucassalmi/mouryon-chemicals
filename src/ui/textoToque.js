export const MEDIDA = ':root { --u: clamp(0.9px, min(calc(100vmax / 900), calc(100vmin / 400)), 1.4px); }';

export function tamanhoToque(valor) {
  if (!valor || /^(inherit|initial|unset|0(px|em)?)$/.test(valor)) return null;
  const px = /^(\d*\.?\d+)px$/.exec(valor);
  return `max(12px, ${px ? `calc(${px[1]} * var(--u))` : valor.replace(/(\d)vw/g, '$1vmax')})`;
}

export function escalaTexto(folha) {
  const regras = folha.cssRules;
  for (let i = regras.length - 1; i >= 0; i--) {
    const r = regras[i];
    if (!r.selectorText) { if (r.media && r.cssRules) escalaTexto(r); continue; }
    const novo = tamanhoToque(r.style.fontSize || /(?:^|; )font: [^;]*?(\d*\.?\d+px)/.exec(r.style.cssText)?.[1]);
    if (novo) folha.insertRule(`${r.selectorText} { font-size: ${novo}${r.style.getPropertyPriority('font-size') && ' !important'}; }`, i + 1);
  }
}
