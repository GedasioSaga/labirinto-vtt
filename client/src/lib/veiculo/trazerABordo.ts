import type { MapData, Token } from '../../types/map'
import { setTokenPosition } from '../mapFactory'
import { comPiso, pisoDe } from '../pisos'
import { tokenSizeInSquares } from '../tokenSize'
import { boardVehicle, passengersOf, type BoardResult } from '../vehicle'

/**
 * "TRAZER A BORDO" (veículos, V1, 26/12/2026): a ficha que está longe vem para cima do veículo e embarca, no mesmo passo do
 * Ctrl+Z. Vai para a casa livre do veículo mais perto do meio dele, ou para o meio, com todas tomadas. As recusas são as do
 * embarque comum (cheio, veículo dentro de veículo).
 */
export function trazerABordo(map: MapData, vehicleId: string, tokenId: string): BoardResult {
  const veiculo = map.tokens.find((t) => t.id === vehicleId)
  const quem = map.tokens.find((t) => t.id === tokenId)
  if (veiculo === undefined || quem === undefined) return boardVehicle(map, vehicleId, tokenId)
  const { x, y } = casaLivreNoVeiculo(map, veiculo)
  const movida = setTokenPosition(map, tokenId, x, y)
  return boardVehicle({ ...movida, tokens: movida.tokens.map((t) => (t.id === tokenId ? comPiso(t, pisoDe(veiculo)) : t)) }, vehicleId, tokenId)
}

/** A casa livre do veículo mais perto do meio dele, ou o meio: onde fica quem vem para cima dele. */
export function casaLivreNoVeiculo(map: MapData, veiculo: Token): { x: number; y: number } {
  const lado = Math.max(1, Math.floor(tokenSizeInSquares(veiculo)))
  const aBordo = passengersOf(map, veiculo.id)
  const daBorda = (i: number): number => (i - (lado - 1) / 2) * map.grid
  const casas = Array.from({ length: lado * lado }, (_, i) => ({ x: veiculo.x + daBorda(i % lado), y: veiculo.y + daBorda(Math.floor(i / lado)) }))
  const doMeio = (casa: { x: number; y: number }): number => Math.hypot(casa.x - veiculo.x, casa.y - veiculo.y)
  const livres = casas.filter((casa) => aBordo.every((t) => Math.hypot(t.x - casa.x, t.y - casa.y) >= map.grid / 2))
  return livres.sort((a, b) => doMeio(a) - doMeio(b))[0] ?? veiculo
}
