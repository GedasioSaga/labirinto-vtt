/**
 * Campos do formato 43 do `map.json` (29/12/2026): a cidade que nasceu pronta (`cidade.pronta`), a de mais de 3.000 casas e o
 * mapa com lado acima de 500. O app de antes cortaria a cidade nas 3.000 e gravaria por cima do resto.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato43 = Pick<MapData, 'cidade' | 'width' | 'height'>

/** Os tetos do formato 42 para trás. */
const CASAS_DE_ANTES = 3000
const LADO_DE_ANTES = 500

export const usaCampoDoFormato43 = ({ cidade, width, height }: MapaDoFormato43): boolean =>
  width > LADO_DE_ANTES || height > LADO_DE_ANTES || cidade?.pronta !== undefined || (cidade?.casas.length ?? 0) + (cidade?.abertas?.length ?? 0) > CASAS_DE_ANTES
