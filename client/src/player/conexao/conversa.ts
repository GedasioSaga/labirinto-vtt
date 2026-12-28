/** A conversa do jogador: o chat (com o `invalid_message` do mestre antigo), as pistas mostradas e as cartas. Saiu da closure de `createPlayerConnection`. */
import { parseClueMessage, parseLetterMessage, parseChatMessage } from '../../net/protocol'
import { withClue, EMPTY_CHAT_LOG, withUnreadChannel, withChatChannel, unreadAfterHistory, unreadKeptIn, NO_CHAT_UNREAD } from './chatECorreio'
import type { CluePeers } from './avisos'
import type { PlayerState } from './estado'
import { CHAT_HISTORY_MAX } from '../../lib/chat'
import { semNarracao } from '../narracao/filaDaNarracao'
import { aImagemAbre, semAImagem } from './imagemMostrada'
import { aFraseSobe } from './narracaoNaConexao'
import type { VariaveisDaConexao } from './variaveis'

/** O que criarConversa usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDaConversa extends Pick<VariaveisDaConexao, 'chatInvalidReqId' | 'state' | 'nextNoticeId' | 'chatUnreadBeforeWelcome' | 'pending'> {
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarConversa(ctx: ContextoDaConversa) {
  /**
   * O `invalid_message` guardado em `chatInvalidReqId` ganha dono quando
   * nenhum outro pedido está mais no ar (respondeu, com ok ou erro; venceu o
   * prazo; ou o jogador desistiu): era do chat, e o mestre antigo não manda
   * outra resposta ao `chat.send`. Sem isto o envio ficaria "Enviando…" para
   * sempre, e `sendChat` recusaria todo envio seguinte. Chamada só por
   * `setState` (toda mudança passa por ele), antes de avisar quem escuta.
   */
  function failChatLeftAlone(): void {
    if (ctx.chatInvalidReqId === null) return
    const sending = ctx.state.chatSend
    if (sending?.phase === 'sending' && sending.reqId === ctx.chatInvalidReqId) {
      if (hasOtherRequestInFlight()) return
      ctx.state = { ...ctx.state, chatSend: { ...sending, phase: 'failed' } }
    }
    ctx.chatInvalidReqId = null
  }

  /**
   * MINHAS PISTAS. O caderno vale também aguardando (é do jogador, não da
   * cena); cartão de colega, lista e resultado só com o mapa na tela.
   */
  function handleClueMessage(data: unknown): void {
    const msg = parseClueMessage(data)
    if (msg === null) return
    switch (msg.type) {
      case 'clues.book': {
        // O mestre ocultou um texto do Prelúdio: a pista saiu do caderno, e o cartão que o colega mostrou fecha junto.
        const mostrada = ctx.state.shownClue
        const saiu = mostrada !== undefined && !msg.clues.some((clue) => clue.id === mostrada.clue.id)
        ctx.setState({ clues: msg.clues, ...(saiu ? { shownClue: undefined } : {}) })
        return
      }
      case 'clue.added':
        ctx.setState({ clues: withClue(ctx.state.clues ?? [], msg.clue) })
        return
      case 'clue.shown': {
        // A pista fica no caderno de qualquer jeito; o cartão só abre com o mapa na tela.
        const clues = withClue(ctx.state.clues ?? [], msg.clue)
        ctx.setState(ctx.state.status === 'playing' ? { clues, shownClue: { id: ctx.nextNoticeId++, from: msg.from, clue: msg.clue } } : { clues })
        return
      }
      case 'clue.peers': {
        // Só quem pediu espera a lista: resposta atrasada de um cartão já fechado não reabre nada.
        // A mesma pergunta serve ao cartão da pista, ao "Mostrar meu mapa a…" e à
        // régua: cada um só recebe a sua se estava esperando.
        const ready: CluePeers = { phase: 'ready', names: msg.names }
        const patch: Partial<PlayerState> = {}
        if (ctx.state.cluePeers?.phase === 'loading') patch.cluePeers = ready
        if (ctx.state.mapPeers?.phase === 'loading') patch.mapPeers = ready
        if (ctx.state.routePeers?.phase === 'loading') patch.routePeers = ready
        if (patch.cluePeers !== undefined || patch.mapPeers !== undefined || patch.routePeers !== undefined) ctx.setState(patch)
        return
      }
      case 'clue.show.result':
        if (ctx.state.clueShow?.phase !== 'sending' || ctx.state.clueShow.to !== msg.to) return
        ctx.setState({ clueShow: { to: msg.to, phase: msg.ok ? 'ok' : msg.reason === 'too_soon' ? 'too_soon' : 'failed' } })
        return
    }
  }

  /** CORREIO: só quem pediu espera a resposta; a atrasada de um pedido que já acabou não muda nada. */
  function handleLetterMessage(data: unknown): void {
    const msg = parseLetterMessage(data)
    if (msg === null) return
    if (msg.type === 'letter.peers') {
      if (ctx.state.letterPeers?.phase === 'loading') ctx.setState({ letterPeers: { phase: 'ready', names: msg.names } })
      return
    }
    const sending = ctx.state.letterSend
    if (sending?.phase !== 'sending' || sending.to !== msg.to) return
    ctx.setState({ letterSend: { ...sending, phase: msg.ok ? 'ok' : (msg.reason ?? 'failed') } })
  }

  /**
   * CHAT: `chat.history` troca a lista inteira do canal (entrou, voltou ou
   * trocou de cena); `chat.msg` soma uma linha, e só ela acende a menção (a
   * história é o que ele já teve a chance de ver; ela só devolve a marca que
   * ele tinha antes do `welcome`). A resposta de um envio que não é o que
   * espera não muda nada.
   */
  function handleChatMessage(data: unknown): void {
    const msg = parseChatMessage(data)
    if (msg === null) return
    if (msg.type === 'chat.send.result') {
      const sending = ctx.state.chatSend
      if (sending?.phase !== 'sending' || sending.reqId !== msg.reqId) return
      ctx.setState({ chatSend: { ...sending, phase: msg.ok ? 'ok' : (msg.reason ?? 'failed') } })
      return
    }
    const log = ctx.state.chat ?? EMPTY_CHAT_LOG
    if (msg.type === 'chat.history') {
      const before = ctx.chatUnreadBeforeWelcome[msg.channel]
      ctx.chatUnreadBeforeWelcome = withUnreadChannel(ctx.chatUnreadBeforeWelcome, msg.channel, [])
      ctx.setState({ chat: withChatChannel(log, msg.channel, msg.messages), chatUnread: unreadAfterHistory(ctx.state.chatUnread, before, msg.channel, msg.messages) })
      return
    }
    if (msg.type === 'chat.delete') {
      // O mestre apagou: a linha sai da lista, e a marca de menção dela junto.
      const list = log[msg.channel]
      if (!list.some((known) => known.id === msg.id)) return
      const next = list.filter((known) => known.id !== msg.id)
      ctx.setState({ chat: withChatChannel(log, msg.channel, next), chatUnread: unreadKeptIn(ctx.state.chatUnread, msg.channel, next), narracoes: ctx.state.narracoes && semNarracao(ctx.state.narracoes, msg.id), ...semAImagem(ctx.state, msg.id) })
      return
    }
    const entry = msg.msg
    const list = log[msg.channel]
    // A mesma linha duas vezes (a história e a mensagem se cruzaram) aparece uma vez só.
    if (list.some((known) => known.id === entry.id)) return
    const next = [...list, entry].slice(-CHAT_HISTORY_MAX)
    const kept = unreadKeptIn(ctx.state.chatUnread, msg.channel, next)
    const mentionsMe = ctx.state.selfName !== undefined && entry.mentions.includes(ctx.state.selfName)
    const naTela = { ...aFraseSobe(ctx.state, msg.tela, { id: entry.id, texto: entry.text }), ...aImagemAbre(ctx.state, msg.abrir, { id: entry.id, imagem: entry.imagem, de: entry.from }) }
    if (!mentionsMe) {
      ctx.setState({ chat: withChatChannel(log, msg.channel, next), chatUnread: kept, ...naTela })
      return
    }
    const base = kept ?? NO_CHAT_UNREAD
    ctx.setState({ chat: withChatChannel(log, msg.channel, next), chatUnread: withUnreadChannel(base, msg.channel, [...base[msg.channel], entry.id]), ...naTela })
  }

  /**
   * Algum pedido além do chat espera a resposta do host: passo no ar, carta,
   * pista, mapa, rota, cadeado, marca ou espiada. Um `invalid_message` que
   * chega agora pode ser dele. Espera por decisão do mestre (chamada, viagem,
   * ação, esconder) não conta: o erro de um pedido torto vem logo depois dele.
   * Pedido sem resposta (porta, sinal, nota) não dá para saber.
   */
  function hasOtherRequestInFlight(): boolean {
    return (
      ctx.pending.size > 0 ||
      ctx.state.letterSend?.phase === 'sending' ||
      ctx.state.clueShow?.phase === 'sending' ||
      ctx.state.mapShare?.phase === 'sending' ||
      ctx.state.routeShow?.phase === 'sending' ||
      ctx.state.lockAnswer?.phase === 'sending' ||
      ctx.state.markPlace?.phase === 'sending' ||
      ctx.state.pinPeek?.phase === 'waiting'
    )
  }

  return { failChatLeftAlone, handleClueMessage, handleLetterMessage, handleChatMessage, hasOtherRequestInFlight }
}
