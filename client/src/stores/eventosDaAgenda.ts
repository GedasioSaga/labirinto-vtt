/** O EVENTO DA AGENDA QUE CHEGOU A HORA: o aviso ao mestre e o alarme na mesa. A Agenda e a viagem pelo mundo disparam por aqui. */
import { avisoDoEvento, type EventoDaAgenda } from '../lib/agendaDaCampanha'
import type { CalendarioDaCampanha } from '../regras/calendario/tipos'
import { useToastStore } from './toastStore'

/** O grupo dos avisos da agenda na Caixa: "Agenda (2)". */
export const GRUPO_DA_AGENDA = 'Agenda'
const AVISO_NA_CAIXA = { grupo: GRUPO_DA_AGENDA, sempreEmCaixa: true } as const // `as const`: trava os nomes da opção, não afrouxa tipo

/** Soa o alarme nas cenas (`hostBridge.sceneAlarm`): quantos receberam, ou `null` se não deu. */
export type SoarAlarme = (sceneIds: string[], text: string) => number | null

/**
 * Cada evento que disparou vira um aviso na Caixa do mestre, no grupo
 * "Agenda", sem prazo: quem decide que já leu é ele. O alarme do evento é a
 * única coisa que sai da janela do mestre, e só aqui, no disparo. Vários
 * alarmes no mesmo avanço soam na ordem da hora: o último fica soando.
 * Devolve os avisos que pôs, para o Desfazer tirá-los.
 */
export function dispararEventos(disparados: readonly EventoDaAgenda[], calendario: CalendarioDaCampanha | undefined, onAlarm: SoarAlarme | undefined): string[] {
  const { push } = useToastStore.getState()
  const avisos: string[] = []
  for (const evento of disparados) {
    avisos.push(push('info', avisoDoEvento(evento, calendario), null, AVISO_NA_CAIXA))
    if (evento.efeito === undefined) continue
    const enviados = onAlarm === undefined ? null : onAlarm([...evento.efeito.cenas], evento.efeito.texto)
    if (enviados === null) avisos.push(push('error', `Alarme de "${evento.titulo}" não soou: a mesa online não está aberta.`, null, AVISO_NA_CAIXA))
  }
  return avisos
}
