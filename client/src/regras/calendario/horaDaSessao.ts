/** A HORA DA SESSÃO (22/12/2026, item 44): o que o calendário muda na aventura. Pura: quem grava são as stores. */
import { comPeriodo, type Adventure } from '../../lib/adventure'
import { minutoDoMomento, momentoNoMinuto, novaAgenda, type AgendaDaCampanha } from '../../lib/agendaDaCampanha'
import { PERIODO_PADRAO } from '../../lib/periodo'
import type { Periodo } from '../../types/map'
import { solDoDia } from './data'
import { ceuDaCena, minutoDaHoraSolar, periodoDaHora } from './horaSolar'
import { claroDaLua, comNovaEm } from './luas'
import { calendarioDeFabrica } from './modelos'
import type { CalendarioDaCampanha, HoraDoSol } from './tipos'

/** A hora solar de cada período: os mesmos números que a sombra usa quando não há hora (`regras/sombra/sol.ts`). */
const HORA_DO_PERIODO: Readonly<Record<Periodo, number>> = { dia: 9, tarde: 17, noite: 0 }

/** O relógio da mesa anda de 10 em 10 minutos: "9h00", e não "8h53". */
const PASSO_DO_RELOGIO_MIN = 10

/**
 * O minuto do relógio que põe a cena neste período. A volta de `periodoDaHora`. A tarde fica no minuto exato, porque a luz dela
 * só está inteira ali; o dia e a noite têm folga, e o relógio sobe à dezena seguinte.
 */
export function minutoDoPeriodo(periodo: Periodo, sol: Pick<HoraDoSol, 'nascer' | 'por'>): number {
  const minuto = minutoDaHoraSolar(HORA_DO_PERIODO[periodo], sol)
  return periodo === 'tarde' ? minuto : Math.ceil(minuto / PASSO_DO_RELOGIO_MIN) * PASSO_DO_RELOGIO_MIN
}

function solDaAgenda({ agora }: AgendaDaCampanha, calendario: CalendarioDaCampanha): HoraDoSol {
  return { minuto: minutoDoMomento(agora), ...solDoDia(calendario, agora.dia), lua: claroDaLua(calendario, agora.dia) }
}

/** A conta de uma agenda, guardada pela referência: o editor pergunta a cada quadro, e a agenda só muda quando a mesa mexe nela. */
const guardadas = new WeakMap<AgendaDaCampanha, HoraDoSol>()

export function horaDoSolDaAgenda(agenda: AgendaDaCampanha | undefined): HoraDoSol | null {
  if (agenda?.calendario?.mudaALuz !== true) return null
  const guardada = guardadas.get(agenda)
  if (guardada !== undefined) return guardada
  const sol = solDaAgenda(agenda, agenda.calendario)
  guardadas.set(agenda, sol)
  return sol
}

/** A hora da agenda como o céu a lê. `null` = sem calendário, ou ele não manda na luz. */
export function horaDoSolDaAventura(adventure: Adventure | null): HoraDoSol | null {
  return horaDoSolDaAgenda(adventure?.agenda)
}

/** O período que a hora desta agenda pede; `null` = a hora não manda na luz, e o período é o que o mestre escolheu. */
export function periodoDaAgenda(agenda: AgendaDaCampanha): Periodo | null {
  const sol = horaDoSolDaAgenda(agenda)
  return sol === null ? null : periodoDaHora(sol)
}

/** Uma cena externa que segue a sessão: onde o céu do calendário aparece. */
const CEU_ABERTO = { externa: true } as const

/** A hora mudou o bastante para a tela mudar? Uns 6 minutos de relógio, ou uma lua mais clara. */
export function mudouOCeu(antes: Adventure | null, depois: Adventure | null): boolean {
  const a = ceuDaCena(CEU_ABERTO, horaDoSolDaAventura(antes))
  const b = ceuDaCena(CEU_ABERTO, horaDoSolDaAventura(depois))
  return a?.hora !== b?.hora || a?.lua !== b?.lua
}

/** A aventura com o período que a hora pede. Sem calendário, ou com "muda a luz" desligado, volta a mesma. */
export function comPeriodoDaHora(adventure: Adventure): Adventure {
  const sol = horaDoSolDaAventura(adventure)
  return sol === null ? adventure : comPeriodo(adventure, periodoDaHora(sol))
}

/** O mestre trocou Dia, Tarde ou Noite à mão: a hora vai à daquele período, no mesmo dia, sem disparar evento nenhum. */
export function comHoraDoPeriodo(adventure: Adventure, periodo: Periodo): Adventure {
  const { agenda } = adventure
  const sol = horaDoSolDaAventura(adventure)
  if (agenda === undefined || sol === null) return comPeriodo(adventure, periodo)
  return comPeriodo({ ...adventure, agenda: { ...agenda, agora: momentoNoMinuto(agenda.agora.dia, minutoDoPeriodo(periodo, sol)) } }, periodo)
}

/**
 * A agenda com o calendário de fábrica: a hora do período de agora e a lua nova de hoje. Assim criar o calendário não muda a
 * cara de cena nenhuma; só passar a hora muda.
 */
export function comCalendarioDeFabrica(agenda: AgendaDaCampanha, periodo: Periodo): AgendaDaCampanha {
  const { dia } = agenda.agora
  const pronto = calendarioDeFabrica()
  const calendario = { ...pronto, luas: pronto.luas.map((lua) => comNovaEm(lua, dia)) }
  return { ...agenda, agora: momentoNoMinuto(dia, minutoDoPeriodo(periodo, solDoDia(calendario, dia))), calendario }
}

/** O botão "Ligar o visual novo": a aventura sem calendário ganha o de fábrica, e a que já tem um só passa a mandar na luz. */
export function ligarCalendarioNoVisual(adventure: Adventure): Adventure {
  const agenda = adventure.agenda ?? novaAgenda()
  if (agenda.calendario === undefined) return { ...adventure, agenda: comCalendarioDeFabrica(agenda, adventure.periodo ?? PERIODO_PADRAO) }
  if (agenda.calendario.mudaALuz === true) return adventure
  return { ...adventure, agenda: { ...agenda, calendario: { ...agenda.calendario, mudaALuz: true } } }
}
