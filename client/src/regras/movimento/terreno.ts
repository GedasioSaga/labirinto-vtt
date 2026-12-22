/**
 * O CUSTO DO TERRENO (22/12/2026, item 22): quantas casas custa cada casa andada (água, barranco, área difícil). Pura.
 * NEUTRO até a frente F1 encher. Para a jogadora a conta é sobre a TELA dela, e ponto desconhecido custa 1: a prévia e o
 * mestre dão o mesmo número, e a água na névoa não se denuncia.
 */
import type { Point } from '../../lib/curveMath'
import type { KnownArea } from '../../lib/knownPath'
import type { MapData } from '../../types/map'
import type { FichaQueAnda } from './jeito'

export interface TerrenoDaCena {
  /** Casas de custo para o passo de 1 casa de `de` a `ate`. Ponto não conhecido = 1. */
  fator(de: Point, ate: Point): number
  /** Nada pesa nesta cena para esta ficha: quem chama segue o caminho de sempre. */
  readonly neutro: boolean
}

export const TERRENO_NEUTRO: TerrenoDaCena = { fator: () => 1, neutro: true }

export function terrenoDaCena(_map: MapData, _ficha: FichaQueAnda, _conhecido?: KnownArea): TerrenoDaCena {
  return TERRENO_NEUTRO
}
