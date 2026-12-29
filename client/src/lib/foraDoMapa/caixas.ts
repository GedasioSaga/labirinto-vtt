import type { Bounds } from '../../pixi/world'
import type { SelectionKind } from '../../types/tools'
import { caixaDoAbismo } from '../abismo'
import { boundsOfDrawing, boundsOfRegion, boundsOfWall } from '../areaSelection'
import { caixaDoCarimbo } from '../carimbos'
import { pieceBounds } from '../floorSdf'
import { propBoundingBox, tokenBoundingBox } from '../objectTransform'
import { stairCenterlineSamples } from '../stairCurve'
import { caixaDaAguaNaSelecao, caixaDosPontos } from '../terrenoNaSelecao'
import type { EntidadePorTipo } from '../tiposDoEditor'
import { caixaDoTrilho } from '../trilhosNaSelecao'

/**
 * A caixa de cada peça do mapa, para saber de que lado da borda ela está. Uma linha por tipo, como em `TIPOS_DO_EDITOR`:
 * tipo novo sem linha aqui não compila. Recebe o ITEM, e não o id: `areaSelectionBounds` procura cada id na lista
 * inteira, e com milhares de móveis fora do mapa isso travava a tela.
 */
const CAIXAS: { readonly [K in SelectionKind]: (item: EntidadePorTipo[K], grid: number) => Bounds | null } = {
  wall: boundsOfWall,
  region: boundsOfRegion,
  light: ponto,
  token: tokenBoundingBox,
  prop: propBoundingBox,
  stair: (escada) => caixaDosPontos(stairCenterlineSamples(escada)),
  drawing: boundsOfDrawing,
  carimbo: caixaDoCarimbo,
  pin: ponto,
  zone: (zona) => caixaDosPontos(zona.points),
  agua: caixaDaAguaNaSelecao,
  barranco: (risco) => caixaDosPontos(risco.pontos),
  abismo: caixaDoAbismo,
  trilho: caixaDoTrilho,
  floor: pieceBounds,
}

function ponto({ x, y }: { readonly x: number; readonly y: number }): Bounds {
  return { minX: x, minY: y, maxX: x, maxY: y }
}

/** A caixa da peça, em px do mundo. `null`: sem forma nenhuma (polígono sem ponto, número estragado no arquivo). */
export function caixaDaPeca<K extends SelectionKind>(tipo: K, item: EntidadePorTipo[K], grid: number): Bounds | null {
  const medir: (item: EntidadePorTipo[K], grid: number) => Bounds | null = CAIXAS[tipo]
  const caixa = medir(item, grid)
  if (caixa === null) return null
  return Number.isFinite(caixa.minX + caixa.minY + caixa.maxX + caixa.maxY) ? caixa : null
}

/** A caixa que envolve as duas. */
export function juntarCaixas(a: Bounds, b: Bounds): Bounds {
  return { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) }
}

/** A caixa que envolve todas; `null` sem nenhuma. */
export function caixaDeTodas(caixas: readonly Bounds[]): Bounds | null {
  const [primeira, ...resto] = caixas
  return primeira === undefined ? null : resto.reduce(juntarCaixas, primeira)
}
