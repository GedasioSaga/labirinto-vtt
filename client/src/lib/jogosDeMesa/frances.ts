/**
 * O baralho francês, comum ao Truco, ao Blackjack e ao Buraco: 52 caras e o
 * curinga, em quantas cópias o jogo pedir. O texto é a letra do naipe, o valor
 * e a cópia: `p7.1` é o 7 de paus, `o10.2` o 10 de ouros do segundo baralho,
 * `x.1` um curinga.
 */

import { caraDe, type Carta } from './cartas.ts'

export type Naipe = 'ouros' | 'espadas' | 'copas' | 'paus'
export type ValorDaCarta = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K'

/** Na ordem de força das manilhas do Truco paulista, da menor à maior. */
export const NAIPES: readonly Naipe[] = ['ouros', 'espadas', 'copas', 'paus']
export const VALORES: readonly ValorDaCarta[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

/** Os dois nulos = curinga. */
export type CaraFrancesa = { naipe: Naipe; valor: ValorDaCarta } | { naipe: null; valor: null }

const LETRA: Record<Naipe, string> = { ouros: 'o', espadas: 'e', copas: 'c', paus: 'p' }
const CURINGA = 'x'
/** O Blackjack usa até 6 baralhos e o Buraco leva 4 curingas. */
const COPIAS_MAX = 6

const textoDaCara = (naipe: Naipe, valor: ValorDaCarta): string => `${LETRA[naipe]}${valor}`

const CARAS: ReadonlyMap<string, CaraFrancesa> = new Map<string, CaraFrancesa>([
  ...NAIPES.flatMap((naipe) => VALORES.map((valor): [string, CaraFrancesa] => [textoDaCara(naipe, valor), { naipe, valor }])),
  [CURINGA, { naipe: null, valor: null }],
])

const TODAS: ReadonlySet<string> = new Set([...CARAS.keys()].flatMap((cara) => Array.from({ length: COPIAS_MAX }, (_, i) => `${cara}.${i + 1}`)))

export interface PedidoDeBaralho {
  /** Só estes valores (o Truco tira 8, 9 e 10). Ausente = os treze. */
  valores?: readonly ValorDaCarta[]
  /** Quantos baralhos juntos. */
  copias?: number
  /** Quantos curingas no total. */
  curingas?: number
}

/** As cartas do jogo, cada uma com o seu texto único. */
export function baralhoFrances({ valores = VALORES, copias = 1, curingas = 0 }: PedidoDeBaralho = {}): Carta[] {
  if (copias > COPIAS_MAX || curingas > COPIAS_MAX) throw new RangeError(`O baralho francês vai até ${COPIAS_MAX} cópias.`)
  const cartas = Array.from({ length: copias }, (_, i) => NAIPES.flatMap((naipe) => valores.map((valor) => `${textoDaCara(naipe, valor)}.${i + 1}`)))
  return [...cartas.flat(), ...Array.from({ length: curingas }, (_, i) => `${CURINGA}.${i + 1}`)]
}

/** O texto é de uma carta francesa. Protege contra lixo vindo da rede. */
export function ehCartaFrancesa(valor: unknown): valor is Carta {
  return typeof valor === 'string' && TODAS.has(valor)
}

/** Naipe e valor da carta. Só para carta do baralho (confira com `ehCartaFrancesa` o que vem de fora). */
export function lerCartaFrancesa(carta: Carta): CaraFrancesa {
  const cara = CARAS.get(caraDe(carta))
  if (cara === undefined) throw new RangeError(`Carta desconhecida: ${carta}`)
  return cara
}
