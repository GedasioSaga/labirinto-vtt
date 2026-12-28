/**
 * O FORMATO 24 DO MAPA (28/12/2026): os trilhos (`MapData.trilhos`). O app de antes leria o mapa e o gravaria por cima sem as linhas,
 * sem aviso. Com o 24 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato24 = Pick<MapData, 'trilhos'>

export const usaCampoDoFormato24 = (map: MapaDoFormato24): boolean => map.trilhos !== undefined
