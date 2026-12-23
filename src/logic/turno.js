export const TURNO = {
  INICIO_MIN: 6 * 60 + 45,
  SEG_POR_MIN: 30,
  AVISO_SEG: 390,
  ATRASO_SEG: 450,
};

export const hhmm = seg => {
  const m = TURNO.INICIO_MIN + Math.floor(seg / TURNO.SEG_POR_MIN);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
