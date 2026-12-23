const estilos = new WeakMap();

export function txt(el, v) { const s = String(v); if (el.textContent !== s) el.textContent = s; }
export function hide(el, v) { if (el.hidden !== !!v) el.hidden = !!v; }
export function css(el, prop, v) {
  let m = estilos.get(el);
  if (!m) estilos.set(el, (m = new Map()));
  if (m.get(prop) === v) return;
  m.set(prop, v);
  el.style[prop] = v;
}
