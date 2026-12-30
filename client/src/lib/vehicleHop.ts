import type { EntourageSeat } from '../net/hostSession'
import type { MapData } from '../types/map'
import { travelPinsClearance } from '../net/sessao/mundoDaSessao'
import { passageiroQueChega, vehicleRiderSpots, type SeatHold } from './gatherParty'
import { moveTokenCarryingLights } from './lightAttachment'
import { carryAttachedPins } from './pinAttach'
import { withPlayerVisibleTokens } from './pinTravel'
import { mapaDoPiso, pisoDe } from './pisos'
import { tokenSizeInSquares } from './tokenSize'
import { chaoNoPiso, type ChaoDoPassageiro } from './travessiaDaFicha'
import { hopVehicle, passengersOf } from './vehicle'

/**
 * VEÍCULO no ATALHO NA MESMA CENA: o veículo SALTA para (x, y) com todos a
 * bordo (`hopVehicle`, sem conferir o trajeto — a parede entre os dois pinos
 * não derruba ninguém) e cada passageiro ASSENTA no destino pela regra da
 * travessia entre cenas (`adventureStore.transferToken`, `vehicleRiderSpots`):
 * quem ia em cima do casco, no mesmo lugar dele; quem ia ao lado, no afastamento que tinha, quando a casa serve (no chão, sem parede cortando
 * nem no meio, sem ficha em cima, fora da casa e da cabeça dos pinos de
 * viagem); senão, na casa livre mais perto do veículo. Antes o afastamento ia
 * às cegas e quem estava fora do contorno do veículo podia pousar numa
 * parede. Continua a bordo, e a tocha presa vai com ele.
 *
 * Só a planta do piso do veículo barra (`mapaDoPiso`). Ficha secreta ou
 * escondida pelo mestre não ocupa casa (`withPlayerVisibleTokens`): desviar
 * dela contaria ao jogador que há algo ali. `hold`: as casas já dadas a quem
 * atravessa depois (ajudante, séquito) e o que fica livre; com `hold.aBordo`,
 * a casa de cada passageiro já vem escolhida (`casasNoSalto`).
 *
 * Veículo vazio: só ele salta. Veículo que não existe: o mesmo mapa.
 */
export function hopVehicleSeated(map: MapData, vehicleId: string, x: number, y: number, hold?: SeatHold): MapData {
  const vehicle = map.tokens.find((t) => t.id === vehicleId)
  if (vehicle === undefined) return map
  const riders = passengersOf(map, vehicleId)
  const hopped = hopVehicle(map, vehicleId, x, y)
  if (riders.length === 0) return hopped
  const casas = new Map((hold?.aBordo ?? casasNoSalto(map, vehicleId, x, y, hold)).map((casa) => [casa.tokenId, casa]))
  return riders.reduce((next, rider) => {
    const seat = casas.get(rider.id)
    const now = next.tokens.find((t) => t.id === rider.id)
    if (seat === undefined || now === undefined || (now.x === seat.x && now.y === seat.y)) return next
    return carryAttachedPins(moveTokenCarryingLights(next, rider.id, seat.x, seat.y), rider.id, seat.x - now.x, seat.y - now.y)
  }, hopped)
}

/** Onde cada passageiro assenta no salto do veículo para (x, y), cada um no mapa que a tela da dona tem. */
export function casasNoSalto(map: MapData, vehicleId: string, x: number, y: number, hold?: SeatHold, chaoDe: ChaoDoPassageiro = () => null): EntourageSeat[] {
  const vehicle = map.tokens.find((t) => t.id === vehicleId)
  const riders = passengersOf(map, vehicleId)
  if (vehicle === undefined || riders.length === 0) return []
  const piso = pisoDe(vehicle)
  const going = new Set([vehicleId, ...riders.map((r) => r.id)])
  // Quem salta não ocupa casa no destino: o veículo entra pela casa dele, e cada passageiro pela que achar.
  const semQuemSalta = { ...map, tokens: map.tokens.filter((t) => !going.has(t.id)) }
  const planta = mapaDoPiso(semQuemSalta, piso)
  const seats = vehicleRiderSpots(
    withPlayerVisibleTokens(planta),
    { x, y, piso, size: tokenSizeInSquares(vehicle) },
    riders.map((r) => passageiroQueChega(r, vehicle, map.grid, { casco: tokenSizeInSquares(vehicle), tamanho: tokenSizeInSquares(r), grid: map.grid })),
    [...travelPinsClearance(planta), ...(hold?.keepClear ?? [])],
    hold?.seats ?? [],
    chaoNoPiso(riders, piso, (id) => chaoDe(id, semQuemSalta, { x, y, piso: vehicle.piso })),
  )
  return riders.map((r, index) => ({ tokenId: r.id, x: seats[index].x, y: seats[index].y }))
}
