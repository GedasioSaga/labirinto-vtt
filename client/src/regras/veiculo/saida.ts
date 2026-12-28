import type { MapData, Pin, Token } from '../../types/map'
import { gatherSpots } from '../../lib/gatherParty'
import { withPlayerVisibleTokens } from '../../lib/pinTravel'
import { PIN_HEAD_OFFSET, PIN_HEAD_RADIUS } from '../../lib/pins'
import { pisoDe } from '../../lib/pisos'
import { ondeDaPe, ondeETerra } from './daPe'
import type { EscondidosDoVeiculo } from './naAgua'

/**
 * Onde a ficha pisa ao SAIR do veículo pela porta `porta` (V1, 26/12/2026): a casa livre mais perto, como em `arrivalSpot`,
 * em terra firme (`ondeETerra`) ou, sem terra por perto, em que ela dá pé (`ondeDaPe`). `tamanho` = o dela na cena de fora.
 * `null` = não dá para sair aqui agora: o navio em alto-mar. O mestre põe assim mesmo, por `arrivalSpot`.
 * `escondidos`: o que não conta, na resposta a quem joga (a recusa por uma água que ela não conhece contaria que há água ali).
 * `podeFicar`, de quem chama, recusa casas: a recusada é pulada.
 */
export function casaDeSaida(map: MapData, porta: Pin, ficha: Token, tamanho: number, escondidos: EscondidosDoVeiculo = {}, podeFicar: (casa: { x: number; y: number }) => boolean = () => true): { x: number; y: number } | null {
  const cabeca = { x: porta.x, y: porta.y - PIN_HEAD_OFFSET, radius: PIN_HEAD_RADIUS }
  const visto = withPlayerVisibleTokens(map)
  const maisPerto = (serve: ReturnType<typeof ondeDaPe>) => gatherSpots(visto, porta, [tamanho], new Set([ficha.id]), [cabeca], (casa) => podeFicar(casa) && serve(casa))[0]
  return maisPerto(ondeETerra(map, pisoDe(porta), ficha, escondidos)) ?? maisPerto(ondeDaPe(map, pisoDe(porta), ficha, escondidos)) ?? null
}
