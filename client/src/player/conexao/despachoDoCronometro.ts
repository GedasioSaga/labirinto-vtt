/**
 * CRONÔMETRO: o leitor do `cronometro` do mestre (plano das mecânicas novas,
 * seção 5). Guarda a lista e o instante em que chegou; a tela
 * (`pagina/Cronometro.tsx`) conta sozinha a partir dele.
 */
import { parseCronometroHostMessage } from '../../net/protocoloDoCronometro'
import type { PlayerState } from './estado'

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
    ctx.setState({ cronometros: { lista: msg.lista, recebidoEm: performance.now() } })
  }
  return { despacharCronometro }
}
