import { CORES_DO_UNO, lerCartaDoUno, type FaceDoUno } from '../../lib/jogosDeMesa/uno'

/**
 * A mão em leque, como conta pura: onde fica cada carta e em que ordem. A
 * largura que sobra manda: com 7 cartas elas se abrem, com 20 cada uma mostra
 * a faixa do canto, onde moram o número e o símbolo da cor.
 */

export interface PostoNoLeque {
  x: number
  y: number
  /** Graus. */
  giro: number
}

/** Quanto da carta aparece quando há espaço de sobra. */
const PASSO_FOLGADO = 0.66
const GRAUS_POR_CARTA = 2.6
const GRAUS_MAX = 22
/** O arco: as pontas descem até aqui. */
const DESCE_POR_CARTA = 1.8
const DESCE_MAX = 16
/** A carta girada da ponta passa um pouco da própria largura. */
const FOLGA_DA_PONTA = 14

export function postosDoLeque(cartas: number, largura: number, larguraDaCarta: number): PostoNoLeque[] {
  if (cartas === 0) return []
  const espaco = Math.max(0, largura - larguraDaCarta - FOLGA_DA_PONTA * 2)
  const passo = cartas === 1 ? 0 : Math.min(larguraDaCarta * PASSO_FOLGADO, espaco / (cartas - 1))
  const inicio = (largura - larguraDaCarta - passo * (cartas - 1)) / 2
  const abertura = Math.min(GRAUS_MAX, GRAUS_POR_CARTA * (cartas - 1))
  const desce = Math.min(DESCE_MAX, DESCE_POR_CARTA * (cartas - 1))
  return Array.from({ length: cartas }, (_, i) => {
    // De -1 (ponta esquerda) a 1 (ponta direita).
    const lado = cartas === 1 ? 0 : (i / (cartas - 1)) * 2 - 1
    return { x: inicio + passo * i, y: desce * lado * lado, giro: (abertura / 2) * lado }
  })
}

const ORDEM_DAS_FACES: readonly FaceDoUno[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'pular', 'inverter', 'mais2', 'coringa', 'mais4']

/** Cores juntas, números em ordem, coringas no fim: achar a carta não pode depender da ordem em que ela veio. */
export function maoArrumada(mao: readonly string[]): string[] {
  const peso = (carta: string): number => {
    const { cor, face } = lerCartaDoUno(carta)
    return (cor === null ? CORES_DO_UNO.length : CORES_DO_UNO.indexOf(cor)) * ORDEM_DAS_FACES.length + ORDEM_DAS_FACES.indexOf(face)
  }
  return [...mao].sort((a, b) => peso(a) - peso(b) || a.localeCompare(b))
}
