/**
 * Campos do formato 53 do `map.json` (30/12/2026): os enfeites que a festa pôs (`festaNoMapa`), o que a feira e a festa desligadas guardam
 * (`arrumacoesGuardadas`) e a gente só num pedaço da Sala (`AreaDeGente.pedaco`). O app de antes jogaria fora a arrumação guardada, deixaria o
 * palco e as luzes para sempre no mapa e espalharia a gente pela Sala toda; depois gravaria por cima.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato53 = Pick<MapData, 'festaNoMapa' | 'arrumacoesGuardadas' | 'gente'>

export const usaCampoDoFormato53 = ({ festaNoMapa, arrumacoesGuardadas, gente }: MapaDoFormato53): boolean =>
  festaNoMapa !== undefined || arrumacoesGuardadas !== undefined || (gente ?? []).some((area) => area.pedaco !== undefined)
