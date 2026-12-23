import { isTouchDevice } from './device.js';

function lockLandscape() {
  if (!isTouchDevice()) return;
  try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch {}
}
export function leaveFullscreen() {
  try { screen.orientation?.unlock?.(); } catch {}
  if (!document.fullscreenElement && !document.webkitFullscreenElement) return;
  try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch {}
}

export function keepFullscreen() {
  const el = document.documentElement;
  if (!el.requestFullscreen && !el.webkitRequestFullscreen) return;
  const go = e => {
    if (e.type === 'keydown' && (e.code === 'Escape' || /^F\d+$/.test(e.code))) return;
    if (document.fullscreenElement || document.webkitFullscreenElement) { lockLandscape(); return; }
    if (e.target?.closest?.('#btn-quit') || document.getElementById('bye')?.hidden === false) return;
    try { (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' })?.then?.(lockLandscape)?.catch?.(() => {}); } catch {}
  };
  addEventListener('click', go, true);
  addEventListener('touchend', go, true);
  addEventListener('keydown', go, true);
}
