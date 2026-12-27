import type { MapData, Pin, Token } from '../../types/map'
import { gatherSpots } from '../../lib/gatherParty'
import { withPlayerVisibleTokens } from '../../lib/pinTravel'
import { PIN_HEAD_OFFSET, PIN_HEAD_RADIUS } from '../../lib/pins'
import { pisoDe } from '../../lib/pisos'
import { ondeDaPe } from './daPe'

/**
 * Onde a ficha pisa ao SAIR do veículo pela porta `porta` (V1, 26/12/2026): a casa livre mais perto, como em `arrivalSpot`,
 * em que ela dá pé (`ondeDaPe`). `tamanho` = o dela na cena de fora. `null` = não dá
 * para sair aqui agora: o navio em alto-mar. O mestre põe assim mesmo, por `arrivalSpot`.
 */
export function casaDeSaida(map: MapData, porta: Pin, ficha: Token, tamanho: number): { x: number; y: number } | null {
  const cabeca = { x: porta.x, y: porta.y - PIN_HEAD_OFFSET, radius: PIN_HEAD_RADIUS }
  return gatherSpots(withPlayerVisibleTokens(map), porta, [tamanho], new Set([ficha.id]), [cabeca], ondeDaPe(map, pisoDe(porta), ficha))[0] ?? null
}
