/** Campos do formato 42 do `map.json` (29/12/2026): o relevo com altura (`MapData.alturas`) e a ficha em cima da ponte (`Token.naPonte`). O app que só conhece o anterior os apagaria ao gravar. */
import type { MapData } from '../../types/map'

export type MapaDoFormato42 = Pick<MapData, 'alturas' | 'tokens'>

export const usaCampoDoFormato42 = ({ alturas, tokens }: MapaDoFormato42): boolean => (alturas ?? []).length > 0 || tokens.some((t) => t.naPonte !== undefined)
