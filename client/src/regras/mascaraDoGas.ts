/**
 * A MÁSCARA DO GÁS PINTADO (19/12/2026): o gás vira fumaça ("Névoa tóxica
 * densa", aprovada pelo dono no protótipo `docs/design/mecanicas/gas-fumaca/`).
 * Um texel RGBA por casa, na caixa das casas de UM gás num andar, mais
 * `FOLGA_DA_MASCARA` casas de cada lado (a fumaça vaza um pouco para fora da
 * casa pintada):
 * - R: a casa é pintada (255) ou não (0);
 * - G: as casas pintadas borradas (gaussiano de raio 2 casas): o campo cuja
 *   beira o ruído desloca e rasga;
 * - B: o miolo (quão longe da beira a casa pintada está), borrado: as áreas
 *   grandes ficam mais densas no meio;
 * - A: a distância até a casa pintada mais perto, de 0 a 3 casas: o teto do
 *   vazamento.
 * O shader de fumaça (`pixi/gasDoPerigo.ts`) amostra com filtro linear.
 *
 * Cópia fiel do `mascaraDaCor` do protótipo (mesmo borrão, mesmo chanfro, os
 * mesmos números). Pura: o mestre e a jogadora montam a mesma máscara das
 * mesmas casas (a jogadora, das casas do recorte dela).
 */
import type { GasDaCena, GasPintado } from '../types/mapa/gas'
import { casasDoPiso, lerBits, temBit } from './gas'

/** Casas de folga em volta da caixa: o vazamento e o borrão (raio 2) cabem nela. */
export const FOLGA_DA_MASCARA = 3
/** A distância de fora satura aqui (casas): o canal A vai de 0 a 255 nesse trecho. */
const TETO_DA_DISTANCIA = 3
/** O borrão do protótipo: gaussiano de 5 casas com este desvio. */
const DESVIO_DO_BORRAO = 0.7
const RAIO_DO_BORRAO = 2
/** "Sem casa por perto" antes do chanfro (qualquer valor acima do teto serve). */
const LONGE = 99

export interface MascaraDoGas {
  /** A coluna e a linha da grade do gás onde a caixa começa (a folga entra; pode ser negativa). */
  coluna: number
  linha: number
  /** Casas de largura e de altura, com a folga. */
  largura: number
  altura: number
  /** RGBA, 1 texel por casa, linha a linha de cima para baixo. */
  bytes: Uint8Array
}

const NUCLEO: readonly number[] = (() => {
  const pesos: number[] = []
  for (let k = -RAIO_DO_BORRAO; k <= RAIO_DO_BORRAO; k += 1) pesos.push(Math.exp(-(k * k) / (2 * DESVIO_DO_BORRAO * DESVIO_DO_BORRAO)))
  const soma = pesos.reduce((a, b) => a + b, 0)
  return pesos.map((p) => p / soma)
})()

/** Gaussiano separável, com a beira repetida (a borda da caixa é folga vazia). */
function borrar(entrada: Float32Array, w: number, h: number): Float32Array {
  const meio = new Float32Array(w * h)
  const saida = new Float32Array(w * h)
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let s = 0
      for (let k = -RAIO_DO_BORRAO; k <= RAIO_DO_BORRAO; k += 1) s += (entrada[y * w + Math.min(w - 1, Math.max(0, x + k))] ?? 0) * (NUCLEO[k + RAIO_DO_BORRAO] ?? 0)
      meio[y * w + x] = s
    }
  }
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let s = 0
      for (let k = -RAIO_DO_BORRAO; k <= RAIO_DO_BORRAO; k += 1) s += (meio[Math.min(h - 1, Math.max(0, y + k)) * w + x] ?? 0) * (NUCLEO[k + RAIO_DO_BORRAO] ?? 0)
      saida[y * w + x] = s
    }
  }
  return saida
}

/** A distância (1 de lado, raiz de 2 na diagonal) até a casa mais perto em que `fonte` é 1: duas passadas. */
function chanfro(fonte: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h)
  for (let i = 0; i < d.length; i += 1) d[i] = fonte[i] === 1 ? 0 : LONGE
  const diagonal = Math.SQRT2
  const em = (i: number): number => d[i] ?? LONGE
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x
      let v = em(i)
      if (x > 0) v = Math.min(v, em(i - 1) + 1)
      if (y > 0) {
        v = Math.min(v, em(i - w) + 1)
        if (x > 0) v = Math.min(v, em(i - w - 1) + diagonal)
        if (x < w - 1) v = Math.min(v, em(i - w + 1) + diagonal)
      }
      d[i] = v
    }
  }
  for (let y = h - 1; y >= 0; y -= 1) {
    for (let x = w - 1; x >= 0; x -= 1) {
      const i = y * w + x
      let v = em(i)
      if (x < w - 1) v = Math.min(v, em(i + 1) + 1)
      if (y < h - 1) {
        v = Math.min(v, em(i + w) + 1)
        if (x < w - 1) v = Math.min(v, em(i + w + 1) + diagonal)
        if (x > 0) v = Math.min(v, em(i + w - 1) + diagonal)
      }
      d[i] = v
    }
  }
  return d
}

const paraByte = (v: number): number => Math.round(Math.min(1, v) * 255)

/** A máscara das casas ligadas na grade de bits (`colunas` x `linhas`); nenhuma casa = `null`. */
export function mascaraDosBits(bits: Uint8Array, colunas: number, linhas: number): MascaraDoGas | null {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let y = 0; y < linhas; y += 1) {
    for (let x = 0; x < colunas; x += 1) {
      if (!temBit(bits, y * colunas + x)) continue
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  }
  if (x0 === Infinity) return null
  const coluna = x0 - FOLGA_DA_MASCARA
  const linha = y0 - FOLGA_DA_MASCARA
  const w = x1 - x0 + 1 + FOLGA_DA_MASCARA * 2
  const h = y1 - y0 + 1 + FOLGA_DA_MASCARA * 2
  const ocupa = new Float32Array(w * h)
  const vazia = new Uint8Array(w * h).fill(1)
  const cheia = new Uint8Array(w * h)
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (!temBit(bits, y * colunas + x)) continue
      const i = (y - linha) * w + (x - coluna)
      ocupa[i] = 1
      vazia[i] = 0
      cheia[i] = 1
    }
  }
  const borrada = borrar(ocupa, w, h)
  // Até a casa vazia mais perto: 1 na casa da beira, 2 na de dentro...
  const dentro = chanfro(vazia, w, h)
  const miolo = new Float32Array(w * h)
  for (let i = 0; i < miolo.length; i += 1) miolo[i] = ocupa[i] === 1 ? Math.min(1, Math.max(0, ((dentro[i] ?? 0) - 1) / 2)) : 0
  const mioloBorrado = borrar(miolo, w, h)
  // Até a casa pintada mais perto: 0 na pintada, 1 na vizinha...
  const fora = chanfro(cheia, w, h)
  const bytes = new Uint8Array(w * h * 4)
  for (let i = 0; i < w * h; i += 1) {
    bytes[i * 4] = ocupa[i] === 1 ? 255 : 0
    bytes[i * 4 + 1] = paraByte(borrada[i] ?? 0)
    bytes[i * 4 + 2] = paraByte(mioloBorrado[i] ?? 0)
    bytes[i * 4 + 3] = paraByte(Math.min(TETO_DA_DISTANCIA, fora[i] ?? LONGE) / TETO_DA_DISTANCIA)
  }
  return { coluna, linha, largura: w, altura: h, bytes }
}

/** A máscara de um gás num andar (o térreo é `piso` 0); sem casa no andar = `null`. */
export function mascaraDoGas(gas: GasDaCena, g: GasPintado, piso: number): MascaraDoGas | null {
  const doPiso = casasDoPiso(g, piso)
  if (doPiso === undefined) return null
  return mascaraDosBits(lerBits(doPiso.bits, gas.colunas * gas.linhas), gas.colunas, gas.linhas)
}

/** A casa (coluna e linha da grade do gás) é pintada nesta máscara? Fora da caixa = não. */
export function casaPintadaNaMascara(mascara: MascaraDoGas, coluna: number, linha: number): boolean {
  const x = coluna - mascara.coluna
  const y = linha - mascara.linha
  if (x < 0 || y < 0 || x >= mascara.largura || y >= mascara.altura) return false
  return (mascara.bytes[(y * mascara.largura + x) * 4] ?? 0) > 0
}
