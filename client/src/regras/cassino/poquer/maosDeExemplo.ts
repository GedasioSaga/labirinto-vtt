import type { Carta } from '../../../lib/jogosDeMesa/cartas.ts'
import { NOMES_DAS_MAOS, type NomeDaMao } from './maos.ts'

/** A tabela "Qual mão ganha" da mesa: as dez mãos, da mais forte para a mais fraca, com um exemplo de cada. */

export interface MaoDeExemplo {
  nome: NomeDaMao
  /** Como ela se faz, em poucas palavras. */
  frase: string
  /** Cinco cartas; as que fazem a mão vêm na frente. */
  cartas: readonly Carta[]
  /** Quantas das cinco fazem a mão; as outras só desempatam. */
  contam: number
}

/** A letra do naipe e o valor, como no baralho: `o` ouros, `e` espadas, `c` copas, `p` paus. */
const EXEMPLOS: Readonly<Record<NomeDaMao, readonly [frase: string, cartas: string, contam: number]>> = {
  'Royal flush': ['do 10 ao ás, do mesmo naipe', 'eA eK eQ eJ e10', 5],
  'Straight flush': ['cinco seguidas do mesmo naipe', 'c9 c8 c7 c6 c5', 5],
  Quadra: ['quatro cartas iguais', 'eQ oQ cQ pQ o3', 4],
  'Full house': ['uma trinca e um par', 'eK cK oK p8 o8', 5],
  Flush: ['cinco do mesmo naipe, sem seguir', 'oA oJ o8 o6 o2', 5],
  Sequência: ['cinco seguidas, naipe qualquer', 'p10 o9 e8 c7 p6', 5],
  Trinca: ['três cartas iguais', 'e7 o7 c7 pK o2', 3],
  'Dois pares': ['dois pares diferentes', 'cJ pJ e4 o4 pA', 4],
  'Um par': ['duas cartas iguais', 'o10 e10 cA p7 c3', 2],
  'Carta alta': ['nada disso: vale a maior', 'eA oQ c9 p6 o3', 1],
}

export const MAOS_DE_EXEMPLO: readonly MaoDeExemplo[] = [...NOMES_DAS_MAOS].reverse().map((nome) => {
  const [frase, cartas, contam] = EXEMPLOS[nome]
  return { nome, frase, cartas: cartas.split(' ').map((carta) => `${carta}.1`), contam }
})
