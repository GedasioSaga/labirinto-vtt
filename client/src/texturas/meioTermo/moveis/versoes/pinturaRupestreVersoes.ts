/** As outras PINTURAS RUPESTRES: as mãos sopradas e as espirais. */
import { ESPIRAIS, lajePintada, MAOS } from '../pinturaRupestre'
import type { VersoesDesenhadas } from '.'

export const versoesDaPinturaRupestre = { maos: lajePintada(MAOS), espirais: lajePintada(ESPIRAIS) } as const satisfies VersoesDesenhadas
