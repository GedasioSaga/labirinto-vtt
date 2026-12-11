import { giftableRoomsOf } from '../../lib/fogFilter'
import type { MapData, Region } from '../../types/map'

/** Uma cena no "Dar um mapa a…": o nome que o MESTRE lê e as Salas que podem ir no papel. */
export interface GiftScene {
  sceneId: string | null
  name: string
  /** Somente leitura: o mesmo array volta do cache em renders seguidos (`giftRoomsOf`). */
  rooms: readonly { id: string; name: string }[]
}

const UNNAMED_ROOM = 'Sala sem nome'

/**
 * As Salas de cada `regions` já vista. O App chama `giftScenesOf` a cada render
 * (cada quadro de arrasto), para a cena aberta e para todas as de fundo, que não
 * mudam. A store troca o array a cada edição e nunca o muta, então a referência
 * basta como chave, e o WeakMap solta a entrada quando o mapa sai de cena.
 * `giftableRoomsOf` só lê `map.regions`; se passar a ler outro campo, a chave muda junto.
 */
const giftRoomsByRegions = new WeakMap<readonly Region[], GiftScene['rooms']>()

export function giftRoomsOf(map: MapData): GiftScene['rooms'] {
  const cached = giftRoomsByRegions.get(map.regions)
  if (cached !== undefined) return cached
  const rooms = giftableRoomsOf(map).map((region) => ({ id: region.id, name: region.room?.name.trim() || UNNAMED_ROOM }))
  giftRoomsByRegions.set(map.regions, rooms)
  return rooms
}
