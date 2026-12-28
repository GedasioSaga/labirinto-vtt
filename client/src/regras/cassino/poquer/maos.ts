/**
 * A força da mão no pôquer: as cinco melhores cartas entre cinco, seis ou sete. O resultado é um número só, e o maior
 * ganha; iguais, empatam. O robô pesa milhares de finais por decisão, então por dentro a carta é um número de 0 a 51 e
 * a conta é feita em bits, sem criar lista nenhuma.
 */

import type { Carta } from '../../../lib/jogosDeMesa/cartas.ts'
import { baralhoFrances, lerCartaFrancesa, NAIPES, VALORES } from '../../../lib/jogosDeMesa/frances.ts'

export const NOMES_DAS_MAOS = ['Carta alta', 'Um par', 'Dois pares', 'Trinca', 'Sequência', 'Flush', 'Full house', 'Quadra', 'Straight flush', 'Royal flush'] as const
export type NomeDaMao = (typeof NOMES_DAS_MAOS)[number]

export interface ForcaDaMao {
  /** Só para comparar: o maior ganha. */
  valor: number
  nome: NomeDaMao
  /** As cinco que contam. */
  cartas: Carta[]
}

export const CARTAS_DO_BARALHO = 52
const NA_MAO = 5
/** Um bit por valor da carta, do 2 (bit 0) ao ás (bit 12). */
const VALORES_NA_MASCARA = 13
const MASCARAS = 1 << VALORES_NA_MASCARA
const BIT_DO_AS = 1 << 12
/** Ás, 2, 3, 4 e 5: a sequência em que o ás vale 1. */
const A_MENOR_SEQUENCIA = BIT_DO_AS | 0b1111
const POSICAO_DA_CATEGORIA = 20

/** Do 2 (0) ao ás (12). */
export const postoDoNumero = (numero: number): number => numero >> 2
export const naipeDoNumero = (numero: number): number => numero & 3

const NUMERO_DA_CARTA: ReadonlyMap<Carta, number> = new Map(
  baralhoFrances().map((carta): [Carta, number] => {
    const { naipe, valor } = lerCartaFrancesa(carta)
    // O baralho pedido aqui não tem curinga.
    const posto = valor === null ? 0 : (VALORES.indexOf(valor) + VALORES.length - 1) % VALORES.length
    return [carta, posto * NAIPES.length + (naipe === null ? 0 : NAIPES.indexOf(naipe))]
  }),
)

/** A carta como número, de 0 a 51: `posto * 4 + naipe`. */
export function numeroDaCarta(carta: Carta): number {
  const numero = NUMERO_DA_CARTA.get(carta)
  if (numero === undefined) throw new RangeError(`Carta de fora do baralho do pôquer: ${carta}`)
  return numero
}

const QUANTOS_BITS = new Uint8Array(MASCARAS)
/** O valor mais alto da máscara; a vazia fica em 0 e nunca é lida. */
const MAIS_ALTO = new Uint8Array(MASCARAS)
/** Os cinco mais altos, quatro bits cada, o maior na frente. */
const CINCO_MAIS_ALTOS = new Int32Array(MASCARAS)
/** O topo da sequência mais um; 0 = não há. */
const SEQUENCIA = new Uint8Array(MASCARAS)

for (let mascara = 1; mascara < MASCARAS; mascara += 1) {
  let postos = 0
  let quantos = 0
  for (let posto = VALORES_NA_MASCARA - 1; posto >= 0; posto -= 1) {
    if ((mascara & (1 << posto)) === 0) continue
    if (quantos < NA_MAO) postos = (postos << 4) | posto
    quantos += 1
  }
  QUANTOS_BITS[mascara] = quantos
  MAIS_ALTO[mascara] = 31 - Math.clz32(mascara)
  CINCO_MAIS_ALTOS[mascara] = postos << (4 * Math.max(0, NA_MAO - quantos))
  if ((mascara & A_MENOR_SEQUENCIA) === A_MENOR_SEQUENCIA) SEQUENCIA[mascara] = 4
  for (let topo = VALORES_NA_MASCARA - 1; topo >= NA_MAO - 1; topo -= 1) {
    const cinco = 0b11111 << (topo - NA_MAO + 1)
    if ((mascara & cinco) !== cinco) continue
    SEQUENCIA[mascara] = topo + 1
    break
  }
}

/** Os `quantos` mais altos da máscara, no fim do número. */
const osMaisAltos = (mascara: number, quantos: number): number => CINCO_MAIS_ALTOS[mascara] >> (4 * (NA_MAO - quantos))
const pontos = (categoria: number, resto: number): number => (categoria << POSICAO_DA_CATEGORIA) | resto

/** A categoria dentro do valor: a posição em `NOMES_DAS_MAOS`. */
export const categoriaDoValor = (valor: number): number => valor >> POSICAO_DA_CATEGORIA

/** A força das primeiras `quantas` cartas da lista, em números de carta. */
export function valorDosNumeros(cartas: ArrayLike<number>, quantas: number): number {
  let um = 0
  let dois = 0
  let tres = 0
  let quatro = 0
  let n0 = 0
  let n1 = 0
  let n2 = 0
  let n3 = 0
  for (let i = 0; i < quantas; i += 1) {
    const carta = cartas[i]
    const bit = 1 << (carta >> 2)
    quatro |= tres & bit
    tres |= dois & bit
    dois |= um & bit
    um |= bit
    const naipe = carta & 3
    if (naipe === 0) n0 |= bit
    else if (naipe === 1) n1 |= bit
    else if (naipe === 2) n2 |= bit
    else n3 |= bit
  }
  const doNaipe = QUANTOS_BITS[n0] >= NA_MAO ? n0 : QUANTOS_BITS[n1] >= NA_MAO ? n1 : QUANTOS_BITS[n2] >= NA_MAO ? n2 : QUANTOS_BITS[n3] >= NA_MAO ? n3 : 0
  if (doNaipe !== 0 && SEQUENCIA[doNaipe] !== 0) return pontos(SEQUENCIA[doNaipe] === VALORES_NA_MASCARA ? 9 : 8, SEQUENCIA[doNaipe])
  if (quatro !== 0) {
    const posto = MAIS_ALTO[quatro]
    return pontos(7, (posto << 4) | osMaisAltos(um & ~(1 << posto), 1))
  }
  if (tres !== 0) {
    const posto = MAIS_ALTO[tres]
    const outroPar = dois & ~(1 << posto)
    if (outroPar !== 0) return pontos(6, (posto << 4) | MAIS_ALTO[outroPar])
  }
  if (doNaipe !== 0) return pontos(5, CINCO_MAIS_ALTOS[doNaipe])
  if (SEQUENCIA[um] !== 0) return pontos(4, SEQUENCIA[um])
  if (tres !== 0) {
    const posto = MAIS_ALTO[tres]
    return pontos(3, (posto << 8) | osMaisAltos(um & ~(1 << posto), 2))
  }
  if (dois !== 0) {
    const maior = MAIS_ALTO[dois]
    const resto = dois & ~(1 << maior)
    if (resto === 0) return pontos(1, (maior << 12) | osMaisAltos(um & ~(1 << maior), 3))
    const menor = MAIS_ALTO[resto]
    return pontos(2, (maior << 8) | (menor << 4) | osMaisAltos(um & ~(1 << maior) & ~(1 << menor), 1))
  }
  return pontos(0, CINCO_MAIS_ALTOS[um])
}

/** Todas as escolhas de cinco, na ordem das cartas. */
function* deCincoEmCinco(total: number, desde = 0, ja: readonly number[] = []): Generator<readonly number[]> {
  if (ja.length === NA_MAO) {
    yield ja
    return
  }
  for (let i = desde; i <= total - (NA_MAO - ja.length); i += 1) yield* deCincoEmCinco(total, i + 1, [...ja, i])
}

/** A melhor mão entre cinco e sete cartas. */
export function forcaDaMao(cartas: readonly Carta[]): ForcaDaMao {
  if (cartas.length < NA_MAO || cartas.length > 7) throw new RangeError(`A mão do pôquer sai de 5 a 7 cartas (vieram ${cartas.length}).`)
  const numeros = cartas.map(numeroDaCarta)
  const valor = valorDosNumeros(numeros, numeros.length)
  let melhores: Carta[] = cartas.slice(0, NA_MAO)
  for (const quais of deCincoEmCinco(cartas.length)) {
    if (valorDosNumeros(quais.map((i) => numeros[i]), NA_MAO) !== valor) continue
    melhores = quais.map((i) => cartas[i])
    break
  }
  return { valor, nome: NOMES_DAS_MAOS[categoriaDoValor(valor)], cartas: melhores }
}
