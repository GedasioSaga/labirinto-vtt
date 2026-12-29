/**
 * Campos do formato 38 do `map.json` (29/12/2026): a casa da cidade que o mestre abriu (`cidade.abertas`). O app que só
 * conhece o 35 gravaria por cima sem ela, e a sala ficaria solta com o lugar dela vazio na cidade.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato38 = Pick<MapData, 'cidade'>

export const usaCampoDoFormato38 = ({ cidade }: MapaDoFormato38): boolean => (cidade?.abertas ?? []).length > 0
