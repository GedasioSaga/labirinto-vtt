/**
 * O RITMO DO SORTEIO, igual para o mestre, que espera por ele, e para a página, que o encena: quando cada bola pousa na
 * bandeja, contado do começo. As quatro antes da última vêm mais devagar, e a última segura a sala.
 */
import { BOLAS } from './cartela'

const PRIMEIRA_MS = 1_200
const VAOS_MS: readonly number[] = [...Array<number>(14).fill(650), ...Array<number>(4).fill(900), 1_900]

/** Quando cada uma das 20 bolas pousa. */
export const QUEDAS_MS: readonly number[] = VAOS_MS.reduce<number[]>((quedas, vao) => [...quedas, (quedas[quedas.length - 1] ?? 0) + vao], [PRIMEIRA_MS])
export const ULTIMA_QUEDA_MS = QUEDAS_MS[BOLAS - 1] ?? 0
/** Da última queda até o resultado escrito. */
export const ASSENTAR_MS = 700
export const DURACAO_DO_SORTEIO_MS = ULTIMA_QUEDA_MS + ASSENTAR_MS

/** Quanto a rodada fica aberta, contado da primeira cartela. */
export const ABERTA_MS = 25_000
/** Todos os que jogam confirmaram: fecha logo, com tempo de o último ver a própria cartela na mesa. */
export const TODOS_PRONTOS_MS = 1_500
/** Todos caíram: o relógio parou, e a volta do primeiro garante ao menos isto. */
export const DE_VOLTA_MS = 10_000

/** Quantas bolas já pousaram neste instante do sorteio. */
export const bolasPousadas = (ms: number): number => QUEDAS_MS.reduce((soma, queda) => (ms >= queda ? soma + 1 : soma), 0)
