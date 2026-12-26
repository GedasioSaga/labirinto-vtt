import { tokenRadiusOf } from '../../lib/doorReach'
import { ITEM_REACH_CELLS } from '../../lib/items'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { Token } from '../../types/map'
import { maoAlcancaPeca, type MapaDaMao, type PecaNoMapa } from '../maoNaPeca'

/**
 * DE ONDE SE COLHE (ideia 5 do dono, 25/12/2026): a mesma conta no pedido (o mestre) e no botão (a página). É a régua do
 * item no chão, no mesmo andar, e a mão não atravessa parede.
 */
export function alcancaAColheita(peca: PecaNoMapa, ficha: Pick<Token, 'x' | 'y' | 'size' | 'piso'>, map: MapaDaMao): boolean {
  if (pisoDe(ficha) !== pisoDe(peca)) return false
  return maoAlcancaPeca(peca, ficha, map, tokenRadiusOf(ficha, map.grid) + ITEM_REACH_CELLS * map.grid, peca)
}
