/**
 * O FORMATO 20 DO MAPA (27/12/2026): a placa do prédio (`RoomMeta.predio.placa`). O app de antes já lê o prédio, mas gravaria o
 * mapa por cima sem a placa, sem aviso. Com o 20 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato20 = Pick<MapData, 'regions'>

export const usaCampoDoFormato20 = (map: MapaDoFormato20): boolean => map.regions.some((r) => r.room?.predio?.placa === true)
