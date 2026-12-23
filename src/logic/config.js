export const PRODUCTS = {
  H2SO4: { code: 'H2SO4', risco: '80', onu: '1830', nome: 'Ácido Sulfúrico 98%', line: 'TQ01', visual: 'semiQuimitek', wrong: false },
  HCl: { code: 'HCl', risco: '80', onu: '1789', nome: 'Ácido Clorídrico 33%', line: 'TQ02', visual: 'rigidFiber', wrong: false },
};

export const WRONG = {
  GASOLINA: { code: 'GASOLINA', risco: '33', onu: '1203', nome: 'Gasolina', line: 'TQ01', visual: 'semiFuel', wrong: true, outcome: 'fire' },
  GLP: { code: 'GLP', risco: '23', onu: '1075', nome: 'GLP (gás liquefeito de petróleo)', line: 'TQ01', visual: 'rigidGas', wrong: true, outcome: 'explosion' },
  AMONIA: { code: 'AMONIA', risco: '268', onu: '1005', nome: 'Amônia anidra', line: 'TQ01', visual: 'rigidAmmonia', wrong: true, outcome: 'toxic' },
};

export const OUTCOME_REASON = { fire: 'wrongTruckFire', explosion: 'wrongTruckBoom', toxic: 'wrongTruckToxic' };

export const LINES = {
  TQ01: { nome: 'TQ-01 · Ácido Sulfúrico 98%', product: 'H2SO4' },
  TQ02: { nome: 'TQ-02 · Ácido Clorídrico 33%', product: 'HCl' },
};

export const EPI_PIECES = ['macacao', 'botas', 'luvas', 'mascara', 'capuz'];
export const EPI_FULL = EPI_PIECES.length;
export const EPI_TARGET = { 'epi.suit': 'macacao', 'epi.boots': 'botas', 'epi.gloves': 'luvas', 'epi.mask': 'mascara', 'epi.hood': 'capuz' };
export const EPI_DEFECTS = { macacao: ['hole', 'zip'], botas: ['sole'], luvas: ['leak'], mascara: ['expired', 'color'], capuz: ['visor'] };
export const TEMPO_CHUVEIRO = 10;
export const ACIDENTE_COM_CHUVEIRO = new Set(['bottomNoHose', 'capPressurized', 'uncoupleLive']);
export const EPI_SWAP_TIME = 8;
export function rollDefects(rng = Math.random) {
  const r = rng(), n = r < 0.35 ? 0 : r < 0.88 ? 1 : 2, pool = [...EPI_PIECES], out = {};
  for (let i = 0; i < n; i++) {
    const p = pool.splice(Math.floor(rng() * pool.length), 1)[0], kinds = EPI_DEFECTS[p];
    out[p] = kinds[Math.floor(rng() * kinds.length)];
  }
  return out;
}
export const wornDefect = w => EPI_PIECES.slice(0, w.epi).find(p => w.defect?.[p]) || null;
export const EPI_LABELS = { macacao: 'Macacão', botas: 'Botas', luvas: 'Luvas', mascara: 'Máscara', capuz: 'Capuz' };

export const WRONG_RATE = 0.5;
export const MAX_RECUSAS = 2;
export const NO_INVOICE_RATE = 0.25;
export const TIME_BONUS_PER_TASK = 0.03;
export const BONUS_THRESHOLD = 0.2;
export const POINTS_FAST = 4;
export const POINTS_OK = 2;
export const DEATH_PENALTY = 15;
export const EPI_DEATH_REFUND_MAX = 10;
export const MAX_SCORE_AFTER_DEATH = 95;
export const MAX_SCORE = 100;
export const TRUCK_ROUND_TIME = 150;

export const LEVEL_START = 20;
export const LEVEL_TARGET = 85;
export const LEVEL_OVERFLOW = 95;
export const LEVEL_RATE = (LEVEL_TARGET - LEVEL_START) / 40;
export const LEVEL_RATE_HIGH = 0.6;
export const TRUCK_PRESSURE = 0.8;
export const LEAK_CHANCE = 0.5;
export const LEAK_WINDOW = [10, 25];
export const LEAK_DEADLINE = 30;
