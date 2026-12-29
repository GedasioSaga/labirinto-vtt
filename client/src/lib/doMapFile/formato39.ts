/**
 * Campos do formato 39 do `map.json` (29/12/2026): a muralha da cidade (`cidade.muralhas`), a praça do bairro e de que zona
 * da População são os moradores. O app que só conhece o 38 gravaria por cima sem eles, e os portões ficariam soltos no mapa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato39 = Pick<MapData, 'cidade'>

export const usaCampoDoFormato39 = ({ cidade }: MapaDoFormato39): boolean =>
  (cidade?.muralhas ?? []).length > 0 || (cidade?.bairros ?? []).some((b) => b.quemMora !== undefined || b.praca !== undefined || b.escolhas.praca === true)
