/**
 * A JUNÇÃO DOS RIOS DE ÁGUA VIVA (31/12/2026): onde dois se encontram, a mais funda ganhava e o encontro virava um vinco escuro. Aqui a
 * profundidade se soma macia, sem mudar a beira, e cada lugar ganha para onde a água corre, misturado entre os dois. Pura.
 */
import type { CampoDoCorpo } from './campo'

interface PesosDaViva {
  readonly funda: number
  readonly veios: number
}

/** Até quanto as duas profundidades podem diferir (u) e ainda se misturar. */
const MISTURA = 34
/** Um salto maior que este (u) no comprimento é a emenda do anel, e não o rio andando. */
const EMENDA = 64
/** A soma cresce a partir da beira (u): na margem a água acaba onde sempre acabou. */
const LONGE_DA_BEIRA = 16

const degrau = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export interface JuncaoViva {
  readonly f6: Uint8Array
  /** Um texel novo. */
  comecar: () => void
  /** Um rio que passa por ele: `v` é a distância com sinal e `i`, o texel no campo dele. */
  rio: (viva: boolean, v: number, campo: CampoDoCorpo, i: number) => void
  /** Quanto somar à profundidade do maior. */
  semVinco: () => number
  gravar: (p: number, area: PesosDaViva | undefined, rio: PesosDaViva | undefined, pesoDoRio: number) => void
}

export function criarJuncaoViva(n: number): JuncaoViva {
  const f6 = new Uint8Array(n * 4)
  let maior = -1e9
  let segundo = -1e9
  let algumaViva = false
  let [dx, dy] = [0, 0]
  return {
    f6,
    comecar() {
      maior = -1e9
      segundo = -1e9
      algumaViva = false
      dx = 0
      dy = 0
    },
    rio(viva, v, campo, i) {
      algumaViva ||= viva
      segundo = Math.max(segundo, Math.min(maior, v))
      maior = Math.max(maior, v)
      const { s, w } = campo
      if (s === undefined || v < -12) return
      // O rumo é para onde o comprimento cresce. Na borda do campo e na emenda do anel a conta sai torta: ali vale o vizinho.
      const x = i % w
      const gx = x > 0 && x < w - 1 ? s[i + 1] - s[i - 1] : 0
      const gy = i >= w && i + w < s.length ? s[i + w] - s[i - w] : 0
      const tamanho = Math.hypot(gx, gy)
      if (tamanho < 1e-6 || tamanho > EMENDA) return
      const peso = degrau(-12, MISTURA, v)
      dx += (gx / tamanho) * peso
      dy += (gy / tamanho) * peso
    },
    semVinco() {
      if (!algumaViva || segundo <= 0) return 0
      const h = Math.max(0, 1 - (maior - segundo) / MISTURA)
      return h * h * (MISTURA / 4) * degrau(0, LONGE_DA_BEIRA, segundo)
    },
    gravar(p, area, rio, pesoDoRio) {
      const tamanho = Math.max(1e-6, Math.hypot(dx, dy))
      const rumo = (d: number): number => Math.round(127.5 + 127.5 * (d / tamanho) * pesoDoRio)
      f6[p] = rumo(dx)
      f6[p + 1] = rumo(dy)
      const mistura = (qual: keyof PesosDaViva): number => Math.round(255 * ((area?.[qual] ?? 0) + ((rio?.[qual] ?? 0) - (area?.[qual] ?? 0)) * pesoDoRio))
      f6[p + 2] = mistura('funda')
      f6[p + 3] = mistura('veios')
    },
  }
}
