/**
 * O FORMATO 29 DO MAPA (28/12/2026): os trens (`MapData.trens`). O app de antes leria o mapa e o gravaria por cima sem eles, sem aviso.
 * Com o 29 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato29 = Pick<MapData, 'trens'>

export const usaCampoDoFormato29 = (map: MapaDoFormato29): boolean => map.trens !== undefined
