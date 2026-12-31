/** Os limites da atmosfera, sem importar nada: a leitura do arquivo, o painel e a conta usam os mesmos. */
export const RAIOS_POR_MINUTO_MAX = 20

export const LIMITES_DO_JOGO = {
  visao: { minimo: 0.1, maximo: 0.9, padrao: 0.5, passo: 0.1 },
  passo: { minimo: 1.5, maximo: 4, padrao: 2, passo: 0.5 },
  dano: { minimo: 1, maximo: 50, padrao: 6, passo: 1 },
  casas: { minimo: 0, maximo: 6, padrao: 1, passo: 1 },
  /** Em quadrados. Acima disto o espaço fechado por paredes é pátio: 200 são 14 por 14, maior que qualquer sala comum. */
  patio: { minimo: 20, maximo: 1000, padrao: 200, passo: 10 },
} as const
