import { isTouchDevice } from './device.js';

function isTyping(el) {
  if (!el) return false;
  if (el.isContentEditable || el.tagName === 'TEXTAREA') return true;
  return el.tagName === 'INPUT' && ['text', 'search', 'email', 'password', 'url', 'tel', 'number'].includes(el.type);
}

export function createInput(canvas) {
  const keys = new Set(), pressed = new Set(), virtual = new Set();
  let mx = 0, my = 0, dragging = false, enabled = true, lockAllowed = true;
  const listeners = { lockLost: [], blur: [] };
  const isLocked = () => document.pointerLockElement === canvas;

  if (isTouchDevice() && canvas.requestPointerLock) canvas.requestPointerLock = () => {};

  addEventListener('keydown', e => {
    if (!enabled) return;
    if (isTyping(e.target)) return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (!e.repeat) pressed.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); listeners.blur.forEach(f => f()); });
  canvas.addEventListener('mousedown', () => {
    if (!enabled) return;
    dragging = true;
    if (lockAllowed && !isLocked() && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); p?.catch?.(() => {}); } catch {} }
  });
  addEventListener('mouseup', () => (dragging = false));
  addEventListener('mousemove', e => {
    if (!enabled) return;
    if (isLocked() || dragging) { mx += e.movementX || 0; my += e.movementY || 0; }
  });
  let wasLocked = false;
  document.addEventListener('pointerlockchange', () => {
    const l = isLocked();
    if (wasLocked && !l) listeners.lockLost.forEach(f => f());
    wasLocked = l;
  });

  return {
    down: code => keys.has(code) || virtual.has(code),
    take(code) { const p = pressed.has(code); pressed.delete(code); return p; },
    clearPressed() { pressed.clear(); },
    takeMouse() { const r = [mx, my]; mx = my = 0; return r; },
    addMouse(dx, dy) { mx += dx; my += dy; },
    setVirtual(code, on) { if (on) { if (!virtual.has(code)) pressed.add(code); virtual.add(code); } else virtual.delete(code); },
    on(ev, f) { listeners[ev].push(f); },
    off(ev, f) { listeners[ev] = listeners[ev].filter(g => g !== f); },
    isLocked,
    releaseLock() { if (isLocked()) document.exitPointerLock(); },
    allowLock(v) { lockAllowed = v; if (!v) this.releaseLock(); },
    set enabled(v) { enabled = v; if (!v) { keys.clear(); virtual.clear(); pressed.clear(); } },
    get enabled() { return enabled; },
  };
}
