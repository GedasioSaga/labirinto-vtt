/**
 * O KENO, no que a jogadora pode saber (`docs/planos/keno-2026-12-27.md`): 80 números, 20 bolas, marca-se de 1 a 10, e quanto
 * paga cada quantidade de acertos. É a tabela da frente do painel, e a página dela importa só isto. O sorteio, quanto a
 * dourada vale em cada nível e a vantagem da casa são do mestre (`sorteio.ts`, `noites.ts`), que a página nunca importa.
 */
export const NUMEROS = 80
export const BOLAS = 20
export const MARCA_MAX = 10
/** De quantos números para cima acertar tudo é o prêmio grande. */
const GRANDE_DESDE = 7

/** Quantas vezes a aposta paga, por quantos números ela marcou e quantos acertou. Ausente = nada. */
export const TABELA: Readonly<Record<number, Readonly<Record<number, number>>>> = {
  1: { 1: 3 },
  2: { 1: 1, 2: 6 },
  3: { 1: 1, 2: 1, 3: 12 },
  4: { 2: 2, 3: 5, 4: 12 },
  5: { 2: 1, 3: 3, 4: 10, 5: 75 },
  6: { 2: 1, 3: 1, 4: 6, 5: 20, 6: 200 },
  7: { 2: 1, 3: 1, 4: 1, 5: 12, 6: 60, 7: 1000 },
  8: { 3: 1, 4: 3, 5: 6, 6: 20, 7: 200, 8: 2000 },
  9: { 3: 1, 4: 1, 5: 5, 6: 12, 7: 100, 8: 300, 9: 5000 },
  10: { 3: 1, 4: 1, 5: 2, 6: 8, 7: 25, 8: 150, 9: 600, 10: 10_000 },
}

export interface CartelaDoKeno {
  numeros: readonly number[]
  /** Em fichas. */
  valor: number
}

export interface PremioDaCartela {
  acertos: number
  /** Quantas vezes a aposta, já com a dourada. */
  vezes: number
  /** Em fichas. */
  premio: number
  /** A última bola era dela e multiplicou o prêmio. */
  douradaDela: boolean
  /** Acertou tudo com 7 números ou mais. */
  grande: boolean
}

export const ehNumeroDoKeno = (numero: unknown): numero is number => typeof numero === 'number' && Number.isInteger(numero) && numero >= 1 && numero <= NUMEROS

/** Uma cartela que se pode jogar: de 1 a 10 números de 1 a 80, sem repetir. */
export function numerosValem(numeros: readonly number[]): boolean {
  return numeros.length >= 1 && numeros.length <= MARCA_MAX && numeros.every(ehNumeroDoKeno) && new Set(numeros).size === numeros.length
}

/**
 * O que a cartela ganha com estas bolas. A última é a dourada: se for dela, o prêmio sai `dourada` vezes maior. A aposta que
 * só volta (paga 1) não multiplica: receber de volta o que apostou não é prêmio.
 */
export function premioDaCartela({ numeros, valor }: CartelaDoKeno, bolas: readonly number[], dourada: number): PremioDaCartela {
  const acertos = numeros.reduce((soma, numero) => (bolas.includes(numero) ? soma + 1 : soma), 0)
  const paga = TABELA[numeros.length]?.[acertos] ?? 0
  const douradaDela = dourada > 1 && paga > 1 && numeros.includes(bolas[BOLAS - 1] ?? 0)
  const vezes = douradaDela ? paga * dourada : paga
  return { acertos, vezes, premio: vezes * valor, douradaDela, grande: numeros.length >= GRANDE_DESDE && acertos === numeros.length }
}
