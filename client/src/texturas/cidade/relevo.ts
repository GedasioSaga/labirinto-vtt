/**
 * A PEÇA PINTADA POR RELEVO, com a conta do protótipo: a altura de cada ponto dá a luz, de cima à esquerda, e a borda leva o tom escuro da
 * própria cor. É assim que nascem as plantas do sul, os pinheiros e o que há na areia em volta da cidade.
 */
import { entre, mistura } from '../../regras/cidade/contas'
import type { Cor } from '../../regras/cidade/estilo'
import { PX } from './medida'

const PASSO = 0.05
/** O sorteio com que as plantas do protótipo aprovado foram desenhadas: com o da cidade sairiam outras. */
export function sorte(...numeros: readonly number[]): number {
  let h = 2166136261
  for (const v of numeros) {
    h = Math.imul(h ^ (v | 0), 16777619)
    h ^= h >>> 13
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}
export const macio = (t: number): number => t * t * (3 - 2 * t)
/** O ruído do desenho de cada planta: `s` é a semente dela. */
export function ruido(x: number, y: number, s: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [macio(x - i), macio(y - j)]
  return mistura(mistura(sorte(i, j, s), sorte(i + 1, j, s), u), mistura(sorte(i, j + 1, s), sorte(i + 1, j + 1, s), u), v) - 0.5
}

export interface PontoDoRelevo {
  readonly z: number
  /** Até a beira: negativa dentro. */
  readonly d: number
  readonly cor: Cor | null
}
export interface Planta {
  readonly lado: number
  /** Ausente = quadrada. */
  readonly alto?: number
  readonly em: (x: number, y: number) => PontoDoRelevo
  /** Quanto o traço da borda avança e quanto a altura marca; ausente = a planta macia do sul. */
  readonly duro?: { readonly traco: number; readonly relevo: number }
}

/** A peça no nível 0, com a cor já vezes a opacidade (0 a 1). O meio dela é o meio da imagem. */
export interface PecaDeRelevo {
  readonly L: number
  readonly A: number
  readonly px: Float32Array
}

export function pintarPorRelevo({ lado: casas, alto = casas, em, duro }: Planta): PecaDeRelevo {
  const [L, A] = [Math.round(casas * PX), Math.round(alto * PX)]
  const { traco, relevo } = duro ?? { traco: 0.05, relevo: 1 }
  const [min, max, naBorda] = duro === undefined ? [-0.4, 0.34, 0.34] : [-0.44, 0.38, 0.42]
  const px = new Float32Array(L * A * 4)
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const [x, y] = [(i + 0.5) / PX - casas / 2, (j + 0.5) / PX - alto / 2]
      const { z, d, cor } = em(x, y)
      if (cor === null) continue
      const desce = (dx: number, dy: number): number => {
        const v = em(x + dx, y + dy)
        return entre((v.cor === null ? 0 : v.z) - z, -0.4, 0.4)
      }
      const luz = 1 + entre((desce(PASSO, 0) * 0.54 + desce(0, PASSO) * 0.84) * 2.6 * relevo, min, max)
      const borda = 1 - naBorda * entre(1 + d / traco, 0, 1)
      const a = entre(-d / 0.03 + 0.4, 0, 1)
      const o = (j * L + i) * 4
      for (let k = 0; k < 3; k += 1) px[o + k] = entre(cor[k] * luz * borda, 0, 255) * a
      px[o + 3] = a
    }
  }
  return { L, A, px }
}
