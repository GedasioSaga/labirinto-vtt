/** Os pedidos de conversa do jogador: carta, chat, dados, aviso de chegada e escolha de assento. Saiu do objeto que `createPlayerConnection` devolve. */
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import {
  type PlayerMessage,
  isChatMentionList,
  type SomFalhouMessage,
  type CutsceneCarregandoMessage,
  type CutsceneProntaMessage,
  type CutsceneVideoDoJogador,
} from '../../net/protocol'
import { parseDiceRequest } from '../../lib/dice'
import { LETTER_TEXT_MAX_LENGTH } from '../../lib/correio'
import { CHAT_TEXT_MAX_LENGTH, cleanChatText } from '../../lib/chat'
import { semNarracao } from '../narracao/filaDaNarracao'
import { withUnreadChannel } from './chatECorreio'
import { semAImagem } from './imagemMostrada'
import type { PlayerState } from './estado'
import type { PlayerConnection } from './contrato'

/** O que criarPedidosDeConversa usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDaConversa {
  readonly state: PlayerState
  nextReqId: number
  nextNoticeId: number
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

/** Os métodos de `PlayerConnection` que criarPedidosDeConversa monta. */
export type PedidosDeConversa = Pick<
  PlayerConnection,
  | 'askLetterPeers'
  | 'sendLetter'
  | 'sendChat'
  | 'markChatRead'
  | 'rollDice'
  | 'sendSussurro'
  | 'markSussurrosLidos'
  | 'narracaoApareceu'
  | 'narracaoAcabou'
  | 'largarImagemMostrada'
  | 'dismissArrival'
  | 'claimSeat'
>

export function criarPedidosDeConversa(ctx: ContextoDaConversa): PedidosDeConversa {
  return {
    askLetterPeers() {
      if (ctx.state.status !== 'playing' || !ctx.send({ type: 'letter.peers' })) return false
      ctx.setState({ letterPeers: { phase: 'loading' } })
      return true
    },

    sendLetter(to, via, text) {
      const limpo = text.trim()
      if (ctx.state.status !== 'playing' || to.length === 0 || limpo.length === 0 || limpo.length > LETTER_TEXT_MAX_LENGTH) return false
      if (!ctx.send({ type: 'letter.send', to, via, text: limpo })) return false
      ctx.setState({ letterSend: { to, via, phase: 'sending' } })
      return true
    },

    sendChat(channel, text, mentions) {
      const clean = cleanChatText(text)
      if (clean === '' || clean.length > CHAT_TEXT_MAX_LENGTH || !isChatMentionList(mentions)) return false
      if (ctx.state.chatSend?.phase === 'sending') return false
      // Sem ficha não há chat, em canal nenhum: o host recusaria com `not_seated`.
      if (ctx.state.status !== 'playing') return false
      const reqId = `c${ctx.nextReqId++}`
      if (!ctx.send({ type: 'chat.send', reqId, channel, text: clean, mentions: [...mentions] })) return false
      ctx.setState({ chatSend: { reqId, channel, phase: 'sending' } })
      return true
    },

    markChatRead(channel) {
      const unread = ctx.state.chatUnread
      if (unread === undefined || unread[channel].length === 0) return
      ctx.setState({ chatUnread: withUnreadChannel(unread, channel, []) })
    },

    rollDice(request, soMestre = false) {
      // O mesmo filtro do host: pedido fora da faixa nem sai (ele recusaria a mensagem inteira).
      const valid = parseDiceRequest(request)
      if (valid === null) return false
      // Tipo próprio só para o que o `dice.roll` não sabe dizer: o mestre antigo segue rolando o dado comum.
      if (valid.mais === undefined && !soMestre) return ctx.send({ type: 'dice.roll', ...valid })
      return ctx.send({ type: 'dice.rolar', ...valid, ...(soMestre ? { soMestre: true } : {}) })
    },

    sendSussurro(para, text) {
      const clean = cleanChatText(text)
      if (clean === '' || clean.length > CHAT_TEXT_MAX_LENGTH) return false
      // Um por vez, e só com ficha na mesa: o host recusaria com `not_seated`.
      if (ctx.state.status !== 'playing' || ctx.state.sussurroEnvio?.phase === 'sending') return false
      const reqId = `s${ctx.nextReqId++}`
      if (!ctx.send({ type: 'sussurro.enviar', reqId, para, text: clean })) return false
      ctx.setState({ sussurroEnvio: { reqId, phase: 'sending' } })
      return true
    },

    markSussurrosLidos() {
      if ((ctx.state.sussurrosNaoLidos ?? 0) > 0) ctx.setState({ sussurrosNaoLidos: 0 })
    },

    narracaoApareceu(id) {
      const fila = ctx.state.narracoes ?? []
      if (!fila.some((uma) => uma.id === id && uma.subiu !== true)) return
      ctx.send({ type: 'narracao.subiu', id })
      ctx.setState({ narracoes: fila.map((uma) => (uma.id === id ? { ...uma, subiu: true } : uma)) })
    },

    narracaoAcabou(id) {
      const fila = ctx.state.narracoes ?? []
      const ficam = semNarracao(fila, id)
      if (ficam !== fila) ctx.setState({ narracoes: ficam })
    },

    largarImagemMostrada(id) {
      const sem = semAImagem(ctx.state, id)
      if (sem.imagensMostradas !== undefined) ctx.setState(sem)
    },

    dismissArrival() {
      if (ctx.state.arrival !== undefined) ctx.setState({ arrival: undefined })
    },

    claimSeat(tokenId) {
      if (ctx.state.status !== 'waiting') return false
      // Um pedido por vez: o mestre ainda não respondeu o anterior.
      const phase = ctx.state.seatClaim?.phase
      if (phase === 'sent' || phase === 'pending') return false
      const option = (ctx.state.seatOptions ?? []).find((candidate) => candidate.tokenId === tokenId)
      if (option === undefined || !ctx.send({ type: 'seat.claim', tokenId })) return false
      ctx.setState({ seatClaim: { id: ctx.nextNoticeId++, phase: 'sent', tokenId, name: option.name } })
      return true
    }
  }
}
