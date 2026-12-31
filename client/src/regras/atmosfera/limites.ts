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

/** Os raios numa área (`raiosNaArea.ts`). */
export const LIMITES_DA_AREA = {
  porMinuto: { minimo: 1, maximo: 40, padrao: 12, passo: 1 },
  forca: { minimo: 0.2, maximo: 1, padrao: 0.9, passo: 0.1 },
  duraS: { minimo: 5, maximo: 3600, padrao: 60 },
} as const
/** Quantas áreas uma cena guarda. */
export const AREAS_DE_RAIOS_MAX = 12
/** Os pontos do contorno à mão, depois de simplificado. */
export const PONTOS_DA_AREA_MAX = 240
