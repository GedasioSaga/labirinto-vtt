/**
 * O RELÓGIO DA CENA (31/12/2026): que hora um mostrador marca e onde os ponteiros ficam nela. A mesma conta no mestre e na página da jogadora. Pura.
 */
import { HORA_DO_PERIODO, type QuandoDoSol } from './sombra/sol'

export type QualPonteiro = 'horas' | 'minutos'

const HORAS_DO_MOSTRADOR = 12
const VOLTA = 360
/** Quanto os ponteiros levam para chegar à hora nova. */
export const VIAGEM_DO_PONTEIRO_MS = 1500

/** A hora que a cena mostra: a do sol, com calendário; sem ele, a do período (9h de dia, 17h à tarde, 0h à noite). */
export const horaQueSeMostra = ({ periodo, hora }: QuandoDoSol): number => hora ?? HORA_DO_PERIODO[periodo]

/** O ângulo do ponteiro, em graus a partir do 12, no sentido do relógio. */
export function anguloDoPonteiro(hora: number, qual: QualPonteiro): number {
  const nesta = qual === 'horas' ? (hora % HORAS_DO_MOSTRADOR) / HORAS_DO_MOSTRADOR : hora % 1
  return ((nesta + 1) % 1) * VOLTA
}

/** A hora no meio da viagem de uma para a outra: pelo lado mais curto do mostrador, saindo depressa e chegando devagar. */
export function horaNaViagem(de: number, para: number, ms: number): number {
  const u = Math.min(1, Math.max(0, ms / VIAGEM_DO_PONTEIRO_MS))
  if (u === 1) return para
  const falta = ((((para - de) % HORAS_DO_MOSTRADOR) + HORAS_DO_MOSTRADOR * 1.5) % HORAS_DO_MOSTRADOR) - HORAS_DO_MOSTRADOR / 2
  return de + falta * (1 - (1 - u) ** 3)
}

/** "15h30". */
export function horaEscrita(hora: number): string {
  const minutos = Math.round(hora * 60) % (24 * 60)
  return `${Math.floor(minutos / 60)}h${String(minutos % 60).padStart(2, '0')}`
}
