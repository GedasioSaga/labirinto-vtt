/**
 * O BINGO, no que a jogadora pode saber (`docs/planos/bingo-2026-12-28.md`): 75 bolas, a cartela de 5 x 5 com o centro livre,
 * as 12 linhas e o que falta em cada cartela. Vale dos dois lados: o mestre confere o grito com isto, e a página desenha com
 * isto. O que é da casa (quanto vira prêmio em cada nível, a chance, os robôs) mora em `casa.ts`, que a página nunca importa.
 */
export const NUMEROS = 75
export const LETRAS = ['B', 'I', 'N', 'G', 'O'] as const
/** Cada letra tem 15 números seguidos: B de 1 a 15, I de 16 a 30, e assim por diante. */
export const POR_LETRA = NUMEROS / LETRAS.length
export const LADO = 5
/** O lugar do centro livre na cartela, onde fica o 0. */
export const CENTRO = 12
export const CARTELAS_MAX = 4

/** Bingo até esta bola: a casa paga a mais, em vezes o preço da cartela. */
export const RELAMPAGO = { ate: 55, paga: 1_500 } as const

/** O que se disputa: primeiro a linha, depois a cartela cheia. */
export const PREMIOS_DO_BINGO = ['linha', 'bingo'] as const
export type PremioDoBingo = (typeof PREMIOS_DO_BINGO)[number]

/** Os 25 números, por coluna, de cima para baixo: o lugar é `coluna * 5 + fila`. O centro é 0. */
export type CartelaDoBingo = readonly number[]

const DE_0_A_4: readonly number[] = [0, 1, 2, 3, 4]
const lugar = (coluna: number, fila: number): number => coluna * LADO + fila

/** As 12 linhas: 5 deitadas, 5 em pé e as 2 diagonais. */
export const LINHAS: readonly (readonly number[])[] = [
  ...DE_0_A_4.map((fila) => DE_0_A_4.map((coluna) => lugar(coluna, fila))),
  ...DE_0_A_4.map((coluna) => DE_0_A_4.map((fila) => lugar(coluna, fila))),
  DE_0_A_4.map((i) => lugar(i, i)),
  DE_0_A_4.map((i) => lugar(LADO - 1 - i, i)),
]

export const letraDo = (numero: number): (typeof LETRAS)[number] => LETRAS[Math.floor((numero - 1) / POR_LETRA)]
export const ehNumeroDoBingo = (numero: unknown): numero is number => typeof numero === 'number' && Number.isInteger(numero) && numero >= 1 && numero <= NUMEROS

/** Uma cartela de verdade: cada coluna com 5 números da letra dela, sem repetir, e o centro livre. */
export function ehCartela(valor: unknown): valor is CartelaDoBingo {
  if (!Array.isArray(valor) || valor.length !== LADO * LADO || new Set(valor).size !== valor.length) return false
  return valor.every((numero, i) => (i === CENTRO ? numero === 0 : ehNumeroDoBingo(numero) && Math.floor((numero - 1) / POR_LETRA) === Math.floor(i / LADO)))
}

/** Quantos números ainda não saíram para esta cartela levar o prêmio. 0 = fechou. */
export function faltam(cartela: CartelaDoBingo, sairam: ReadonlySet<number>, premio: PremioDoBingo): number {
  const falta = cartela.map((numero) => (numero === 0 || sairam.has(numero) ? 0 : 1))
  const naLinha = (linha: readonly number[]): number => linha.reduce<number>((soma, i) => soma + falta[i], 0)
  return premio === 'linha' ? Math.min(...LINHAS.map(naLinha)) : falta.reduce<number>((soma, um) => soma + um, 0)
}

/** Em que bola (a partir de 1) a cartela fechou, na ordem em que saíram; `null` = ainda não fechou. */
export function fechouNa(cartela: CartelaDoBingo, sairam: readonly number[], premio: PremioDoBingo): number | null {
  const quando = new Array<number>(NUMEROS + 1).fill(Infinity)
  quando[0] = 0
  sairam.forEach((numero, i) => (quando[numero] = i + 1))
  const ultimaDe = (lugares: readonly number[]): number => lugares.reduce((maior, i) => Math.max(maior, quando[cartela[i]]), 0)
  const bola = premio === 'linha' ? LINHAS.reduce((menor, linha) => Math.min(menor, ultimaDe(linha)), Infinity) : cartela.reduce((maior, numero) => Math.max(maior, quando[numero]), 0)
  return Number.isFinite(bola) ? bola : null
}

const CHEIA: readonly number[] = Array.from({ length: LADO * LADO }, (_, i) => i)
/** Os lugares que fecharam o prêmio, para a cartela acender: uma linha, ou ela inteira. `null` = esta não fechou. */
export const lugaresPremiados = (cartela: CartelaDoBingo, sairam: ReadonlySet<number>, premio: PremioDoBingo): readonly number[] | null =>
  (premio === 'linha' ? LINHAS : [CHEIA]).find((lugares) => lugares.every((i) => cartela[i] === 0 || sairam.has(cartela[i]))) ?? null

/** O que o cantador diz junto do número. */
export const APELIDOS: Readonly<Record<number, string>> = {
  1: 'o começo de tudo',
  5: 'a mão cheia',
  6: 'meia dúzia',
  9: 'pingo no pé',
  11: 'um atrás do outro',
  12: 'uma dúzia',
  13: 'o do azar',
  22: 'dois patinhos na lagoa',
  44: 'duas cadeirinhas',
  50: 'meio cento',
  66: 'um tapa atrás da orelha',
  75: 'a última do globo',
}
