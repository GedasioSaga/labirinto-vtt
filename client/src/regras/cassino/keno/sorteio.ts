/**
 * O SORTEIO DO KENO, só do mestre: as 20 bolas, quanto a dourada vale em cada nível e quanto o painel devolve. As bolas saem
 * iguais em todo nível; o que muda é só a dourada, e a página recebe o número dela, nunca o nível. A página não importa isto.
 */
import { sortearInteiro, type Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import type { NivelDoCassino } from '../niveis'
import { BOLAS, NUMEROS, TABELA } from './cartela'

/** Quantas vezes o prêmio a última bola paga. No Impiedoso ela é uma bola comum. */
export const VEZES_DA_DOURADA: Readonly<Record<NivelDoCassino, number>> = { impiedoso: 1, cassino: 2, normal: 3, amigavel: 4 }

const GLOBO_CHEIO: readonly number[] = Array.from({ length: NUMEROS }, (_, i) => i + 1)

/** As 20 bolas na ordem em que caem; a última é a dourada. */
export function sortearBolas(sorteio: Sorteio): number[] {
  const globo = GLOBO_CHEIO.slice()
  for (let i = 0; i < BOLAS; i++) {
    const j = i + sortearInteiro(sorteio, NUMEROS - i)
    const bola = globo[i] ?? 0
    globo[i] = globo[j] ?? 0
    globo[j] = bola
  }
  return globo.slice(0, BOLAS)
}

function combinacoes(n: number, k: number): number {
  if (k < 0 || k > n) return 0
  let total = 1
  for (let i = 1; i <= k; i++) total = (total * (n - k + i)) / i
  return total
}

/** A chance de acertar `acertos` dos `marcados` números. */
export const chanceDeAcertar = (marcados: number, acertos: number): number =>
  (combinacoes(marcados, acertos) * combinacoes(NUMEROS - marcados, BOLAS - acertos)) / combinacoes(NUMEROS, BOLAS)

/** Tudo o que uma rodada pode pagar, em vezes a aposta, e a chance de cada prêmio. A conta é exata. */
export function premiosPossiveis(marcados: number, nivel: NivelDoCassino): ReadonlyMap<number, number> {
  const dourada = VEZES_DA_DOURADA[nivel]
  const chances = new Map<number, number>()
  const somar = (vezes: number, chance: number) => chances.set(vezes, (chances.get(vezes) ?? 0) + chance)
  for (let acertos = 0; acertos <= marcados; acertos++) {
    const paga = TABELA[marcados]?.[acertos] ?? 0
    const chance = chanceDeAcertar(marcados, acertos)
    // A última bola é uma das que ela acertou com esta chance; o que só devolve a aposta não multiplica.
    const comADourada = paga > 1 ? acertos / BOLAS : 0
    somar(paga * dourada, chance * comADourada)
    somar(paga, chance * (1 - comADourada))
  }
  return chances
}

/** De tudo o que se aposta, quanto o painel devolve com esta quantidade de números marcada (0 a 1). */
export function devolucaoExata(marcados: number, nivel: NivelDoCassino): number {
  let soma = 0
  for (const [vezes, chance] of premiosPossiveis(marcados, nivel)) soma += vezes * chance
  return soma
}
