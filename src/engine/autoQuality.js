export const AUTO = { ALTA_MS: 3, MEDIA_MS: 6, ALVO_MS: 1000 / 60, DESCE: 1.15, SOBE: 0.7, T_DESCE: 1, T_SOBE: 4, PASSO: 0.1 };

export function escolherNivel(ms) {
  if (!ms.length) return 'baixa';
  const o = [...ms].sort((a, b) => a - b), m = o.length >> 1;
  const mediana = o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
  return mediana <= AUTO.ALTA_MS ? 'alta' : mediana <= AUTO.MEDIA_MS ? 'media' : 'baixa';
}

export const tetoRazao = dpr => Math.max(1, Math.min(dpr, 2));

export function createGovernor({ min = 1, max, ratio }) {
  let media = AUTO.ALVO_MS, acima = 0, abaixo = 0;
  const g = {
    ratio,
    update(dtMs) {
      const s = dtMs / 1000;
      media += (dtMs - media) * (1 - Math.exp(-s / 0.25));
      acima = media > AUTO.ALVO_MS * AUTO.DESCE ? acima + s : 0;
      abaixo = media < AUTO.ALVO_MS * AUTO.SOBE ? abaixo + s : 0;
      const passo = acima >= AUTO.T_DESCE ? -AUTO.PASSO : abaixo >= AUTO.T_SOBE ? AUTO.PASSO : 0;
      if (!passo) return null;
      acima = abaixo = 0;
      const novo = Math.min(max, Math.max(min, Math.round((g.ratio + passo) * 100) / 100));
      if (novo === g.ratio) return null;
      return (g.ratio = novo);
    },
  };
  return g;
}
