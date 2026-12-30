/** Campos do formato 41 do `map.json` (29/12/2026): a caverna cavada na rocha (`MapData.cavernas`). O app que só conhece o anterior a apagaria ao gravar. */
import type { MapData } from '../../types/map'

export type MapaDoFormato41 = Pick<MapData, 'cavernas'>

export const usaCampoDoFormato41 = ({ cavernas }: MapaDoFormato41): boolean => (cavernas ?? []).length > 0
