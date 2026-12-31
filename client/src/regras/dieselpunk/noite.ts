/** A HORA DE UM LUGAR DO DIESELPUNK na cena: de noite, a cena sem hora fixa fica de noite; a que tem, continua com a dela. Pura. */
import { comPeriodoFixo, PERIODO_NA_FRASE } from '../../lib/periodo'
import type { MapData } from '../../types/map'
import type { HoraDoLugar } from '../../types/mapa/lugares'

export interface MapaNaHora {
  readonly map: MapData
  readonly avisos: readonly string[]
}

export function naHoraDoLugar(map: MapData, hora: HoraDoLugar | undefined): MapaNaHora {
  if (hora === undefined || map.periodoFixo === hora) return { map, avisos: [] }
  if (map.periodoFixo !== undefined) return { map, avisos: [`A hora fixa da cena ficou como estava, ${PERIODO_NA_FRASE[map.periodoFixo]}.`] }
  return hora === 'noite' ? { map: comPeriodoFixo(map, 'noite'), avisos: ['A cena agora fica sempre de noite. Você solta a hora na luz da cena.'] } : { map, avisos: [] }
}
