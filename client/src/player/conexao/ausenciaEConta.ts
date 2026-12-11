/** O "Volto já" (`away`) e a resposta do mestre ao PIN da conta (`account.*`). Saiu da closure de `createPlayerConnection`. */
import { parseAccountHostMessage } from '../../net/protocol'
import { writeAparelho } from './memoriaDoAparelho'
import type { PlayerState } from './estado'
import type { criarSegredoPassagemEViagem } from './segredoPassagemEViagem'
import type { criarEnvios } from './envios'
import type { PlayerConnectionOptions, StorageLike } from './opcoes'
import type { criarSocketEVoltaDeQueda } from './socketEVoltaDeQueda'
import type { VariaveisDaConexao } from './variaveis'

/** O que criarAusenciaEConta usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDaAusenciaEConta extends Pick<VariaveisDaConexao, 'state' | 'nextNoticeId' | 'wantsBack' | 'chaveDaMidia'> {
  readonly clearTravelTimer: ReturnType<typeof criarSegredoPassagemEViagem>['clearTravelTimer']
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: ReturnType<typeof criarEnvios>['send']
  readonly isTable: boolean
  readonly options: PlayerConnectionOptions
  readonly storage: StorageLike | null
  readonly name: PlayerConnectionOptions['name']
  readonly clearReconnectTimers: ReturnType<typeof criarSocketEVoltaDeQueda>['clearReconnectTimers']
}

export function criarAusenciaEConta(ctx: ContextoDaAusenciaEConta) {
  /**
   * VOLTO JÁ: o estado que o host guarda. `travelPending` devolve o "Aguardando
   * o mestre…" que a retomada tinha apagado — o pedido ficou suspenso lá.
   */
  function handleAway(away: boolean, travelPending: boolean): void {
    if (travelPending && ctx.state.travel?.phase !== 'waiting') {
      ctx.clearTravelTimer()
      ctx.setState({ travel: { id: ctx.nextNoticeId++, phase: 'waiting', direct: false, passe: false } })
    }
    if (!away) {
      ctx.wantsBack = false
      if (ctx.state.away !== undefined) ctx.setState({ away: undefined })
      return
    }
    // Apertou "Voltar" com o socket caído: a retomada ainda o vê fora, e a volta sai agora.
    if (ctx.wantsBack) {
      ctx.send({ type: 'away', away: false })
      return
    }
    if (ctx.state.away !== true) ctx.setState({ away: true })
  }

  /**
   * CONTAS: o segredo do aparelho (guardado para a próxima entrada sem PIN) ou
   * a recusa da entrada com conta. Aparelho recusado sai do storage: o mestre
   * o esqueceu, e insistir com ele só daria a mesma recusa.
   */
  function handleAccountMessage(data: unknown): void {
    if (ctx.isTable || ctx.options.conta === undefined) return
    const msg = parseAccountHostMessage(data)
    if (msg === null) return
    if (msg.type === 'account.device') {
      writeAparelho(ctx.storage, { nome: ctx.name, token: msg.token })
      return
    }
    if (msg.reason === 'device') writeAparelho(ctx.storage, null)
    ctx.clearReconnectTimers()
    // Fim de sessão: a chave da mídia não serve mais, e some antes de quem ouve o estado saber do erro.
    ctx.chaveDaMidia = null
    ctx.setState({ status: 'error', error: `account_${msg.reason}`, reconnecting: undefined })
  }

  return { handleAway, handleAccountMessage }
}
