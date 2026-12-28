/**
 * O RELÓGIO DA RODADA DE MUITA GENTE, igual no keno e no bingo, e igual para o mestre, que fecha a venda, e para a página, que
 * mostra quanto falta. O ritmo das bolas é de cada jogo (`keno/ritmo.ts`, `bingo/ritmo.ts`).
 */

/** Quanto a rodada fica aberta, contado da primeira cartela. */
export const ABERTA_MS = 25_000
/** Todos os que jogam confirmaram: fecha logo, com tempo de o último ver a própria cartela na mesa. */
export const TODOS_PRONTOS_MS = 1_500
/** Todos caíram: o relógio parou, e a volta do primeiro garante ao menos isto. */
export const DE_VOLTA_MS = 10_000
