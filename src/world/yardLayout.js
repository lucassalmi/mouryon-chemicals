export const BAU = { x: 10.4, frente: 35.8, yaw: Math.PI };
export const BAU_FRENTE = 5.0, BAU_TRAS = 2.3, BAU_ENTRE_EIXOS = 3.8;
export const BAU_PISO = 1.1;
export const EIXO_VAGA = BAU.frente + BAU_FRENTE;
export const TRASEIRA = EIXO_VAGA + BAU_TRAS;

export const EMP_EIXO = 0.6, EMP_ENTRE_EIXOS = 1.2, EMP_PONTA = 1.14;
export const PALETE_Z = 1.76;
export const PARA = TRASEIRA + 0.08 + (EMP_PONTA - EMP_EIXO);
export const FAIXA = 44.4;
export const EMP_IDA = [[-7, FAIXA], [1.0, FAIXA], [3.6, 47.0], [10.4, 47.0], [10.4, PARA]];
export const EMP_VAI = [[-7, FAIXA], [1.0, FAIXA], [3.6, 47.0], [13.4, 47.0], [16.0, FAIXA], [23.6, FAIXA]];
export const ZONA_PORTAS = { x0: BAU.x - 1.4, x1: BAU.x + 1.4, z0: TRASEIRA, z1: TRASEIRA + 1.3 };

export const SAIDA = [[BAU.x, EIXO_VAGA], [BAU.x, 23.5], [145, 23.5]];
export const RAIO = { emp: 2.5, saida: 8 };
export const SOME_X = 45, FIM_X = 145, VOLTA_S = 30, LONGE = 15;
export const LIVRE_X = 14, BAIA_Z = 15;
export const VEL = { patio: 2.0, curva: 3.0, pista: 5.5, acel: 1.2, freio: 2.0 };
export const PATIO_Z = 31.5, CANCELA_Z = 33.5;
export const SAIDA_LIVRE = [{ x0: 8.0, x1: 12.8, z0: 23, z1: 36 }, { x0: 8, x1: 50, z0: 21, z1: 26.5 }];
