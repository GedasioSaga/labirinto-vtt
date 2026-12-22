/** O movimento novo do mapa que nasce agora (22/12/2026, itens 22, 30 e 31). Pura. */
import type { MapData } from '../../types/map'

/** O mapa com "Terreno custa mais" ligado, se ele ainda não tem. Já ligado: o MESMO mapa. */
export function comOMovimentoNovo(map: MapData): MapData {
  if (map.movement?.terreno !== undefined) return map
  return { ...map, movement: { ...map.movement, terreno: {} } }
}
