/**
 * Campos do formato 35 do `map.json` (28/12/2026): a cidade de casas leves (os bairros, as casas e os quintais). O app de antes abriria o mapa só com as
 * ruas e gravaria por cima sem casa nenhuma.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato35 = Pick<MapData, 'cidade'>

export const usaCampoDoFormato35 = ({ cidade }: MapaDoFormato35): boolean => cidade !== undefined
