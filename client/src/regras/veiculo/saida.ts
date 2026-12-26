import type { MapData, Pin, Token } from '../../types/map'
import { abismoNoPonto } from '../../lib/abismo'
import { aguaQueBarraNoPonto } from '../../lib/agua/regra'
import { gatherSpots } from '../../lib/gatherParty'
import { withPlayerVisibleTokens } from '../../lib/pinTravel'
import { PIN_HEAD_OFFSET, PIN_HEAD_RADIUS } from '../../lib/pins'
import { pisoDe } from '../../lib/pisos'
import { atravessaAAgua, atravessaOBuraco } from '../movimento/jeito'

/**
 * Onde a ficha pisa ao SAIR do veículo pela porta `porta` (V1, 26/12/2026): a casa livre mais perto, como em `arrivalSpot`,
 * que não seja água que barra nem abismo (quem nada ou voa não liga). `tamanho` = o dela na cena de fora. `null` = não dá
 * para sair aqui agora: o navio em alto-mar. O mestre põe assim mesmo, por `arrivalSpot`.
 */
export function casaDeSaida(map: MapData, porta: Pin, ficha: Token, tamanho: number): { x: number; y: number } | null {
  const piso = pisoDe(porta)
  const aguaEm = aguaQueBarraNoPonto(map, piso)
  const daPe = (p: { x: number; y: number }): boolean => {
    const agua = aguaEm(p)
    if (agua !== null && !atravessaAAgua(ficha, agua)) return false
    return atravessaOBuraco(ficha) || abismoNoPonto(map.abismos, piso, p) === null
  }
  const cabeca = { x: porta.x, y: porta.y - PIN_HEAD_OFFSET, radius: PIN_HEAD_RADIUS }
  return gatherSpots(withPlayerVisibleTokens(map), porta, [tamanho], new Set([ficha.id]), [cabeca], daPe)[0] ?? null
}
