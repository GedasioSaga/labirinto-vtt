/** A ROTA COM PARADAS (22/12/2026, item 30): a medida do arrasto e a frase dela, com o custo do terreno (item 22). Pura. */
import type { Point } from '../../lib/curveMath'
import type { StepMap } from '../../lib/movementRules'
import { formatarQuadrados, MINIMO_DE_QUADRADOS_PARA_MOSTRAR } from '../../lib/tokenDragDistance'
import { custoDoTrecho } from './custo'
import { numeroDeCasas } from './rotulo'
import { TERRENO_NEUTRO, type TerrenoDaCena } from './terreno'

export interface Rota {
  readonly pontos: readonly Point[]
  readonly casas: number
  readonly custo: number
}

export const PARADAS_MAX = 20
/** Abaixo disto o custo e as casas são o mesmo número na tela. */
const FOLGA_DO_CUSTO = 0.05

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
  const casas = formatarQuadrados(rota.casas)
  // "6 casas" quando nada pesa: o custo só aparece quando muda a conta.
  return Math.abs(rota.custo - rota.casas) < FOLGA_DO_CUSTO ? casas : `${casas} · custo ${numeroDeCasas(rota.custo)}`
}
