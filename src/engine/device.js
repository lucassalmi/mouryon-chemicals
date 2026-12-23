export function detectTouch({ coarse, hover, maxTouchPoints, override }) {
  if (override === '1') return true;
  if (override === '0') return false;
  return coarse || (maxTouchPoints > 0 && !hover);
}

export function isTouchDevice() {
  try {
    const media = q => matchMedia(q).matches;
    return detectTouch({ coarse: media('(pointer: coarse)'), hover: media('(hover: hover)'), maxTouchPoints: navigator.maxTouchPoints,
      override: new URLSearchParams(location.search).get('toque') });
  } catch {
    return false;
  }
}

export function safariDoIPhone(ua) {
  return /iPhone|iPod/.test(ua) && /Version\/[\d.]+.*Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
}

export function defaultQuality() {
  return isTouchDevice() ? 'auto' : 'alta';
}

export function validQuality(q) {
  if (q === 'alta' || q === 'media') return q;
  if (q === 'baixa') return isTouchDevice() ? 'baixa' : 'media';
  return defaultQuality();
}

export function enquadramento(aspecto, vertical = 60) {
  const meio = Math.tan(vertical * Math.PI / 360), novo = meio * Math.min(1, (16 / 9) / aspecto);
  return { fov: Math.atan(novo) * 360 / Math.PI, desce: (meio - novo) / (2 * novo) };
}
