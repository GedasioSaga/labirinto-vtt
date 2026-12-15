/**
 * CRONÔMETRO: o leitor do `cronometro` do mestre (plano das mecânicas novas,
 * seção 5). Guarda a lista e o instante em que chegou; a tela
 * (`pagina/Cronometro.tsx`) conta sozinha a partir dele.
 */
import { parseCronometroHostMessage } from '../../net/protocoloDoCronometro'
import type { PlayerState } from './estado'

/** A pausa que chega até este tempo depois de um zero é a do cronômetro (o mestre manda as duas juntas). */
export const PAUSA_DO_ZERO_MS = 3_000

/** A pausa de agora veio do zero de um cronômetro? */
export function pausaPeloCronometro(cronometros: PlayerState['cronometros'], agora: number): boolean {
  const zero = cronometros?.ultimoZeroEm
  return zero !== undefined && agora - zero <= PAUSA_DO_ZERO_MS
}

export interface ContextoDoDespachoDoCronometro {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarDespachoDoCronometro(ctx: ContextoDoDespachoDoCronometro) {
  function despacharCronometro(data: Record<string, unknown>): void {
    // Só quem joga tem a tela da mesa; o host também só manda a quem joga.
    if (ctx.state.status !== 'playing') return
    const msg = parseCronometroHostMessage(data)
    if (msg === null) return
    const agora = performance.now()
    const antes = ctx.state.cronometros
    const jaZerados = new Set((antes?.lista ?? []).filter((cronometro) => cronometro.zerado === true).map((cronometro) => cronometro.id))
    const zerouAgora = msg.lista.some((cronometro) => cronometro.zerado === true && !jaZerados.has(cronometro.id))
    const ultimoZeroEm = zerouAgora ? agora : antes?.ultimoZeroEm
    ctx.setState({ cronometros: { lista: msg.lista, recebidoEm: agora, ...(ultimoZeroEm === undefined ? {} : { ultimoZeroEm }) } })
  }
  return { despacharCronometro }
}
