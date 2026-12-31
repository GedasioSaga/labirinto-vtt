import type { MapData } from '../types/map'
import { useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'

/** O mapa aberto e os das outras cenas já carregadas: o grupo dividido também tem tempestade. */
export function mapasDeAgora(): MapData[] {
  const { map } = useMapStore.getState()
  const outros = Object.values(useAdventureStore.getState().cache).flatMap((slot) => (slot.status === 'ok' && slot.map.id !== map.id ? [slot.map] : []))
  return [map, ...outros]
}
