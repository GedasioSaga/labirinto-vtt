/** O leitor das mensagens do mestre sobre veículo, ausência, expulsão, sala fechada, sessão trocada, conta e erro. Saiu do switch de `despacharMensagem` em `createPlayerConnection`. */
import type { SomTocarMessage } from '../../net/protocol'
import type { PlayerState } from './estado'
import { type MoveNoticeReason, isMoveRejection, NO_ROUTE } from './prazos'
import type { StorageLike } from './opcoes'
import { writeResume } from './memoriaDoAparelho'
import type { PendingMove } from './ajudantesDoEstado'

/** O que criarDespachoDoFimDaSessao usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoDespachoDoFimDaSessao {
  readonly storage: StorageLike | null
  readonly loopsVivos: Map<string, { msg: SomTocarMessage; recebidoEm: number }>
  chaveDaMidia: string | null
  readonly pending: Map<string, PendingMove>
  chatInvalidReqId: string | null
  readonly state: PlayerState
  wantsBack: boolean
  readonly clearSignalTimers: () => void
  readonly clearMapSharedTimer: () => void
  readonly clearDoorNotice: () => void
  readonly clearMoveNotice: () => void
  readonly showMoveNotice: (reason: MoveNoticeReason) => void
  readonly clearHazardNotice: () => void
  readonly clearHideTimer: () => void
  readonly clearSecretCheckNotice: () => void
  readonly dropQueuedSecretChecks: () => void
  readonly clearPassageOpenedTimer: () => void
  readonly NO_PASSAGE_WATCH: Pick<PlayerState, 'passageWatch' | 'passageOpened'>
  readonly clearSharedRouteTimer: () => void
  readonly clearPeekTimer: () => void
  readonly clearTravelTimer: () => void
  readonly clearItemTimer: () => void
  readonly clearCompraTimer: () => void
  readonly forgetTrade: () => void
  readonly clearCallTimer: () => void
  readonly forgetPointActions: () => void
  readonly clearLeverTimer: () => void
  readonly clearNoiseTimer: () => void
  readonly clearMyNotesTimer: () => void
  readonly clearTokenAction: () => void
  readonly clearWaitEndedTimer: () => void
  readonly clearLaserTimer: () => void
  readonly clearPlayerLasers: () => void
  readonly resetOwnLaser: () => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly clearReconnectTimers: () => void
  readonly soltarCutsceneVideo: () => void
  readonly stopPing: () => void
  readonly dropSocket: () => void
  readonly handleAway: (away: boolean, travelPending: boolean) => void
  readonly hasOtherRequestInFlight: () => boolean
  readonly handleAccountMessage: (data: unknown) => void
}

export function criarDespachoDoFimDaSessao(ctx: ContextoDoDespachoDoFimDaSessao) {
  /** As mensagens do mestre sobre veículo, ausência, expulsão, sala fechada, sessão trocada, conta e erro. */
  function despacharFimDaSessao(data: Record<string, unknown>): void {
    switch (data.type) {
      case 'vehicle.rejected':
        // VEÍCULO: o "Subir"/"Descer" não valeu. Pausa já tem a faixa dela; motivo desconhecido não vira frase.
        if (ctx.state.status !== 'playing') return
        if (data.reason === 'cheio') ctx.showMoveNotice('veiculo_cheio')
        else if (data.reason === 'longe') ctx.showMoveNotice('veiculo_longe')
        else if (data.reason === 'sem_saida') ctx.showMoveNotice('veiculo_sem_saida')
        else if (data.reason === 'no_ar') ctx.showMoveNotice('veiculo_no_ar')
        else if (isMoveRejection(data.reason)) ctx.showMoveNotice(data.reason)
        return
      case 'away':
        if (typeof data.away !== 'boolean') return
        ctx.handleAway(data.away, data.travelPending === true)
        return
      case 'kicked':
        writeResume(ctx.storage, null)
        ctx.loopsVivos.clear()
        ctx.chaveDaMidia = null
        ctx.clearReconnectTimers()
        ctx.setState({ status: 'kicked', danca: undefined, alquimia: undefined, alquimiaRecusada: undefined, cassino: undefined, avisoDoCassino: undefined, festasDoCassino: undefined, pesca: undefined, jogoDeMesa: undefined, jogoDeMesaRecusada: undefined, objeto: undefined, puzzle: undefined, puzzleRecusado: undefined, documento: undefined, documentoRecusado: undefined, tiro: undefined, fogo: undefined, bolha: undefined, alavanca: undefined, reconnecting: undefined })
        return
      case 'room.closed':
        // Sala encerrada: o resume não serve para mais nada, e sinal/laser não têm onde aparecer.
        writeResume(ctx.storage, null)
        ctx.soltarCutsceneVideo()
        ctx.loopsVivos.clear()
        ctx.chaveDaMidia = null
        ctx.clearSignalTimers()
        ctx.clearLaserTimer()
        ctx.clearPlayerLasers()
        ctx.resetOwnLaser()
        ctx.clearDoorNotice()
        ctx.clearMoveNotice()
        ctx.clearTravelTimer()
        ctx.clearItemTimer()
        ctx.clearCompraTimer()
        ctx.forgetTrade()
        ctx.clearLeverTimer()
        ctx.clearHazardNotice()
        ctx.clearCallTimer()
        ctx.clearReconnectTimers()
        ctx.clearHideTimer()
        ctx.forgetPointActions()
        ctx.clearNoiseTimer()
        ctx.clearSecretCheckNotice()
        ctx.dropQueuedSecretChecks()
        ctx.clearMapSharedTimer()
        ctx.clearTokenAction()
        ctx.clearMyNotesTimer()
        ctx.clearWaitEndedTimer()
        ctx.clearPassageOpenedTimer()
        ctx.clearSharedRouteTimer()
        ctx.clearPeekTimer()
        ctx.wantsBack = false
        ctx.setState({ status: 'closed', danca: undefined, alquimia: undefined, alquimiaRecusada: undefined, cassino: undefined, avisoDoCassino: undefined, festasDoCassino: undefined, pesca: undefined, jogoDeMesa: undefined, jogoDeMesaRecusada: undefined, objeto: undefined, puzzle: undefined, puzzleRecusado: undefined, documento: undefined, documentoRecusado: undefined, tiro: undefined, fogo: undefined, bolha: undefined, alavanca: undefined, away: undefined, hide: undefined, playerLasers: undefined, doorNotice: undefined, doorRequest: undefined, moveNotice: undefined, travel: undefined, item: undefined, compra: undefined, balcao: undefined, lever: undefined, hazardNotice: undefined, call: undefined, reconnecting: undefined, pointNotice: undefined, noise: undefined, ecos: undefined, secretCheck: undefined, secretCheckNotice: undefined, mapShared: undefined, tokenAction: undefined, actedOn: undefined, doorReply: undefined, wait: undefined, waitEnded: undefined, pinPeek: undefined, ...ctx.NO_PASSAGE_WATCH, ...NO_ROUTE })
        return
      case 'session.replaced':
        // A sessão foi para outra aba (ou aparelho). O resume FICA: é o mesmo
        // da aba nova, e apagar aqui tiraria a volta das duas. Sem reconexão
        // automática — voltar sozinha tomaria a sessão de volta, e a outra aba
        // faria o mesmo. Só o "Usar aqui" (`reconnect`) traz de volta.
        ctx.pending.clear()
        ctx.loopsVivos.clear()
        ctx.chaveDaMidia = null
        ctx.clearSignalTimers()
        ctx.clearLaserTimer()
        ctx.clearDoorNotice()
        ctx.clearTravelTimer()
        ctx.clearCallTimer()
        ctx.clearHideTimer()
        ctx.clearReconnectTimers()
        ctx.stopPing()
        ctx.clearPeekTimer()
        ctx.setState({ status: 'replaced', danca: undefined, alquimia: undefined, alquimiaRecusada: undefined, cassino: undefined, avisoDoCassino: undefined, festasDoCassino: undefined, pesca: undefined, jogoDeMesa: undefined, jogoDeMesaRecusada: undefined, objeto: undefined, puzzle: undefined, puzzleRecusado: undefined, documento: undefined, documentoRecusado: undefined, tiro: undefined, fogo: undefined, bolha: undefined, alavanca: undefined, hide: undefined, doorNotice: undefined, doorRequest: undefined, travel: undefined, call: undefined, reconnecting: undefined, pinPeek: undefined })
        return
      case 'account.device':
      case 'account.refused':
        ctx.handleAccountMessage(data)
        return
      case 'error': {
        const reason = typeof data.reason === 'string' ? data.reason : 'unknown'
        // O transporte pode avisar a expulsão como erro: mesmo efeito de `kicked`.
        if (reason === 'kicked') {
          writeResume(ctx.storage, null)
          ctx.clearReconnectTimers()
          ctx.chaveDaMidia = null
          ctx.setState({ status: 'kicked', danca: undefined, alquimia: undefined, alquimiaRecusada: undefined, cassino: undefined, avisoDoCassino: undefined, festasDoCassino: undefined, pesca: undefined, jogoDeMesa: undefined, jogoDeMesaRecusada: undefined, objeto: undefined, puzzle: undefined, puzzleRecusado: undefined, documento: undefined, documentoRecusado: undefined, tiro: undefined, fogo: undefined, bolha: undefined, alavanca: undefined, reconnecting: undefined })
          return
        }
        // CHAT: o host de hoje recusa um `chat.send` torto com `chat.send.result`
        // recusado; o de antes, com `invalid_message`, sem dizer de qual pedido.
        // Só com o chat sozinho no ar o erro é dele: falhou o envio, não a sessão.
        // Com outro pedido junto, o chat espera o outro sair do ar (`failChatLeftAlone`).
        if (reason === 'invalid_message' && ctx.state.chatSend?.phase === 'sending') {
          if (!ctx.hasOtherRequestInFlight()) {
            ctx.setState({ chatSend: { ...ctx.state.chatSend, phase: 'failed' } })
            return
          }
          ctx.chatInvalidReqId = ctx.state.chatSend.reqId
        }
        // Mensagem inválida durante o jogo não derruba a sessão.
        if (reason === 'invalid_message' && ctx.state.status === 'playing') return
        // Já estava na sala e o host não a conhece mais: ele a deu como caída
        // (a varredura de conexão muda) e este socket é um zumbi. Volta pelo
        // resume, como numa queda — não é caso de tela de erro.
        if (reason === 'not_joined' && ctx.state.playerId !== undefined) {
          ctx.dropSocket()
          return
        }
        if (reason === 'bad_code') writeResume(ctx.storage, null)
        // Erro do mestre na volta (a sala acabou): não há para onde tentar de novo.
        ctx.clearReconnectTimers()
        // Fim de sessão: a chave da mídia some antes de quem ouve o estado saber do erro.
        ctx.chaveDaMidia = null
        ctx.setState({ status: 'error', error: reason, reconnecting: undefined })
        return
      }
    }
  }

  return { despacharFimDaSessao }
}
