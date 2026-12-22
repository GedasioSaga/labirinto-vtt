/**
 * O CÉU DE UMA CENA (22/12/2026, item 44): a hora do relógio vira hora SOLAR (6 = nascer, 12 = meio do dia, 18 = pôr, seja
 * qual for a estação), e ela diz quanto a cena tem de dia, de tarde e de noite. Pura.
 */
import { lerPeriodo } from '../../lib/periodo'
import type { MapData, Periodo } from '../../types/map'
import { MINUTOS_DO_DIA } from './limitesDaAgenda'
import type { CeuDaHora, HoraDoSol, PesosDoPeriodo } from './tipos'

/** O último minuto que "a noite deste dia" aceita: mais dez e já é o dia seguinte. */
const FIM_DO_DIA = MINUTOS_DO_DIA - 10
const HORAS_DO_DIA = 24
const HORA_DO_NASCER = 6
const HORA_DO_POR = 18
const MEIA_VOLTA = 12

/** Uma casa decimal: a mudança menor que isso (uns 6 minutos) não se vê e não refaz a tela de ninguém. */
const comUmaCasa = (hora: number): number => Math.round(hora * 10) / 10

/** A hora solar deste minuto, 0 a 24, em linha reta entre o nascer e o pôr. */
export function horaSolarDe({ minuto, nascer, por }: Pick<HoraDoSol, 'minuto' | 'nascer' | 'por'>): number {
  if (minuto >= nascer && minuto < por) return HORA_DO_NASCER + (MEIA_VOLTA * (minuto - nascer)) / (por - nascer)
  const desdeOPor = (minuto - por + MINUTOS_DO_DIA) % MINUTOS_DO_DIA
  return (HORA_DO_POR + (MEIA_VOLTA * desdeOPor) / (MINUTOS_DO_DIA - (por - nascer))) % HORAS_DO_DIA
}

/** O minuto do relógio em que o sol está nesta hora, sem virar o dia: a madrugada (0 a 6) conta como a noite que começou hoje. */
export function minutoDaHoraSolar(hora: number, { nascer, por }: Pick<HoraDoSol, 'nascer' | 'por'>): number {
  if (hora >= HORA_DO_NASCER && hora < HORA_DO_POR) return Math.round(nascer + ((hora - HORA_DO_NASCER) * (por - nascer)) / MEIA_VOLTA)
  const depoisDoPor = (hora - HORA_DO_POR + HORAS_DO_DIA) % HORAS_DO_DIA
  return Math.min(FIM_DO_DIA, Math.round(por + (depoisDoPor * (MINUTOS_DO_DIA - (por - nascer))) / MEIA_VOLTA))
}

/** O quanto já virou entre duas horas, 0 a 1. */
const virada = (hora: number, de: number, ate: number): number => Math.min(1, Math.max(0, (hora - de) / (ate - de)))

/** Quanto a hora tem de cada período; somam 1. O amanhecer vai das 5h às 9h e o anoitecer das 15h às 19h, sempre passando pela luz baixa. */
export function pesosDaHora(hora: number): PesosDoPeriodo {
  const clareando = hora < MEIA_VOLTA
  const saiuDaNoite = clareando ? virada(hora, 5, 7) : 1 - virada(hora, 17, 19)
  const dia = clareando ? virada(hora, 7, 9) : 1 - virada(hora, 15, 17)
  return { dia, tarde: saiuDaNoite - dia, noite: 1 - saiuDaNoite }
}

/** O período em degraus, para as regras que só conhecem os três (visão, luz que acende sozinha, rotina de NPC). De manhã nunca é "tarde". */
export function periodoDaHora(sol: HoraDoSol): Periodo {
  const hora = comUmaCasa(horaSolarDe(sol))
  if (hora >= HORA_DO_NASCER && hora < 16) return 'dia'
  return hora >= 16 && hora < HORA_DO_POR ? 'tarde' : 'noite'
}

/** `null` = a hora não manda nesta cena (interior, período fixo, sem calendário), e vale o período, como antes. */
export function ceuDaCena(map: Pick<MapData, 'externa' | 'periodoFixo'>, sol: HoraDoSol | null): CeuDaHora | null {
  if (sol === null || map.externa !== true || lerPeriodo(map.periodoFixo) !== undefined) return null
  const hora = comUmaCasa(horaSolarDe(sol)) % HORAS_DO_DIA
  const pesos = pesosDaHora(hora)
  // De dia a lua não muda nada: zerada, a virada do dia não refaz a tela de ninguém.
  return { hora, pesos, lua: pesos.noite === 0 ? 0 : Math.round(sol.lua * 100) / 100 }
}
