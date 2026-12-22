/**
 * AS CONTAS DO PASSO COM CUSTO (22/12/2026, item 22): quanto custa um trecho, até onde o passo máximo deixa ir e o contorno
 * do alcance. Pura. Hoje são as contas de sempre (`lib/movementRules.ts`): a frente F1 enche. Terreno neutro devolve
 * exatamente o de antes.
 */
import type { Point } from '../../lib/curveMath'
import { measureCells } from '../../lib/measurement'
import { clampToMaxStep, reachOutline, type StepMap } from '../../lib/movementRules'
import type { CustoDaCasa } from './caminhoComCusto'
import type { TerrenoDaCena } from './terreno'

export function custoDoTrecho(map: StepMap, _terreno: TerrenoDaCena, de: Point, ate: Point): number {
  return measureCells(de, ate, map.grid, map.gridShape, map.measurementMode)
}

export function ateOndeOCustoDeixa(map: StepMap, _terreno: TerrenoDaCena, de: Point, para: Point, max: number | null): Point {
  return clampToMaxStep(map, de, para, max)
}

export function contornoDoAlcance(map: StepMap, _terreno: TerrenoDaCena, de: Point, max: number | null): Point[] | null {
  return reachOutline(map, de, max)
}

/** O custo de casa a casa na batalha, medido no centro da ficha de `tamanho` casas. `undefined` = nada pesa. */
export function custoEntreCasas(terreno: TerrenoDaCena, grid: number, tamanho: number): CustoDaCasa | undefined {
  if (terreno.neutro) return undefined
  const meio = Math.max(1, Math.round(tamanho)) / 2
  const centro = (casa: { readonly col: number; readonly row: number }): Point => ({ x: (casa.col + meio) * grid, y: (casa.row + meio) * grid })
  return (de, para) => terreno.fator(centro(de), centro(para))
}
