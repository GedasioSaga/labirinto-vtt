/** A ROTA COM PARADAS (22/12/2026, item 30): a medida do arrasto e a frase dela. Pura. A frente F1 acrescenta o custo à frase. */
import type { Point } from '../../lib/curveMath'
import type { StepMap } from '../../lib/movementRules'
import { formatarQuadrados, MINIMO_DE_QUADRADOS_PARA_MOSTRAR } from '../../lib/tokenDragDistance'
import { custoDoTrecho } from './custo'
import { TERRENO_NEUTRO, type TerrenoDaCena } from './terreno'

export interface Rota {
  readonly pontos: readonly Point[]
  readonly casas: number
  readonly custo: number
}

export const PARADAS_MAX = 20

export function medirRota(map: StepMap, terreno: TerrenoDaCena, pontos: readonly Point[]): Rota {
  let casas = 0
  let custo = 0
  pontos.forEach((ponto, i) => {
    const anterior = pontos[i - 1]
    if (anterior === undefined) return
    casas += custoDoTrecho(map, TERRENO_NEUTRO, anterior, ponto)
    custo += custoDoTrecho(map, terreno, anterior, ponto)
  })
  return { pontos, casas, custo }
}

/** `null` enquanto a ficha não andou o bastante para mostrar número. */
export function rotuloDaRota(rota: Rota): string | null {
  if (!Number.isFinite(rota.casas) || rota.casas < MINIMO_DE_QUADRADOS_PARA_MOSTRAR) return null
  return formatarQuadrados(rota.casas)
}
