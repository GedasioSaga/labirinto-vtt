import type { MapData } from '../../types/map'
import { disembarkSpotDoMestre } from '../gatherParty'
import { setTokenPosition } from '../mapFactory'
import { mapaDoPiso, pisoDe } from '../pisos'
import { leaveVehicle } from '../vehicle'

/**
 * O MESTRE TIRA A FICHA DO VEÍCULO. No que tem corpo (o bote, o carro, V3 de 26/12/2026) ela vai para a casa livre ao lado, como
 * no "Descer" de quem joga: parada em cima do banco, ela pareceria ainda a bordo. Sem terra firme por perto, vai para a água
 * assim mesmo: quem manda é ele. No veículo de disco, fica onde está, como antes.
 */
export function descerDoVeiculo(map: MapData, vehicleId: string, tokenId: string): MapData {
  const veiculo = map.tokens.find((t) => t.id === vehicleId)
  const quem = map.tokens.find((t) => t.id === tokenId)
  const fora = leaveVehicle(map, tokenId)
  if (fora === map || veiculo?.corpo === undefined || quem === undefined) return fora
  const { x, y } = disembarkSpotDoMestre(mapaDoPiso(map, pisoDe(quem)), veiculo, quem)
  return setTokenPosition(fora, tokenId, x, y)
}
