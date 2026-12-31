/**
 * O MAPA DO MUNDO no recorte: a cena vai como papel vazio, só com as fichas. Os lugares do mundo são pinos de viagem dela, e um pino
 * diria onde há cidade; o que a jogadora vê do mundo chega à parte, já cortado (`net/protocoloDoMundo.ts`). O papel é feito do zero,
 * e não tirando campos: o que a cena ganhar amanhã também fica de fora.
 */
import type { MapData } from '../../types/map'
import { createEmptyMap } from '../mapFactory'

/** A mesma cena devolve sempre o mesmo papel: o recorte compara os mapas por identidade para não refazer. */
const papeis = new WeakMap<MapData, MapData>()

export function semOMundo(map: MapData): MapData {
  if (map.mundo === undefined) return map
  const pronto = papeis.get(map)
  if (pronto) return pronto
  const papel: MapData = { ...createEmptyMap(map.id, map.name, map.width, map.height, map.grid), tokens: map.tokens, visionCells: map.visionCells }
  papeis.set(map, papel)
  return papel
}
