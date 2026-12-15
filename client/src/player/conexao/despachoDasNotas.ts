/** O leitor das mensagens do mestre sobre notas, pistas, cartas, chat, dados, coleções, ficha, livro, mapa, caminho, alarme, grupo, assentos e chamado. Saiu do switch de `despacharMensagem` em `createPlayerConnection`. */
import { parsePersonagemResultado, parsePersonagensMessage, parseSistemaDeRpgMessage } from '../../net/protocoloDoPersonagem'
import { parseLivroRecusa, type ChegadaDoLivro } from '../../net/protocoloDoLivro'
import {
  AWAY_NOTES_MAX,
  NOTEBOOK_MAX_NOTES,
  parseCallReply,
  parseColecoesMessage,
  parseCondicoesCriadasMessage,
  parseDiceRolled,
  parseNotebook,
  parseNotesAway,
  parsePartyUpdate,
  parseRoomText,
  parseSceneAlarm,
  parseSceneAlarmEnd,
  isSeatClaimState,
  parseSeatOptions,
} from '../../net/protocol'
import { DICE_FEED_MAX } from '../../lib/dice'
import { receberCriadasDasFichas } from '../../lib/condicoes/recebidasDoMestre'
import type { PlayerState } from './estado'
import { pausaPeloCronometro } from './despachoDoCronometro'
import { appendNotes, appendIds } from './ajudantesDoEstado'

/** O que criarDespachoDasNotas usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoDespachoDasNotas {
  readonly isTable: boolean
  readonly state: PlayerState
  readonly handleMapShareMessage: (data: unknown) => void
  readonly handleRouteMessage: (data: unknown) => void
  readonly responderEnvioDePersonagem: (reqId: string, ok: boolean, criado: string | undefined) => void
  readonly responderAjuste: (reqId: string, ok: boolean) => boolean
  chegadaDoLivro: ChegadaDoLivro | null
  readonly clearLivroTimer: () => void
  readonly falharLivro: () => void
  readonly receberParteDoLivro: (data: unknown) => void
  readonly clearCallTimer: () => void
  readonly handleCallState: (data: Record<string, unknown>) => void
  readonly handleMyNotesMessage: (data: unknown) => void
  readonly handleTokenActionMessage: (data: unknown) => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly handleClueMessage: (data: unknown) => void
  readonly handleLetterMessage: (data: unknown) => void
  readonly handleChatMessage: (data: unknown) => void
}

export function criarDespachoDasNotas(ctx: ContextoDoDespachoDasNotas) {
  /** As mensagens do mestre sobre notas, pistas, cartas, chat, dados, coleções, ficha, livro, mapa, caminho, alarme, grupo, assentos e chamado. */
  function despacharNotasEConversa(data: Record<string, unknown>): void {
    switch (data.type) {
      case 'notes.book': {
        // Vale também aguardando: o caderno é do jogador, não da cena.
        const book = parseNotebook(data)
        if (book === null) return
        // Recado que o host já tinha é história, não novidade: só o que ainda estava por ler e continua na lista segue novo.
        const kept = new Set(book.notes.map((entry) => entry.id))
        const stillUnread = (ctx.state.unreadNotes ?? []).filter((id) => kept.has(id))
        // CORREIO: o bilhete que chegou com o jogador fora do ar (ou aguardando) vem marcado, e acende o ponto.
        const arrivedUnseen = (book.unread ?? []).filter((id) => !stillUnread.includes(id))
        ctx.setState({ notebook: book.notes, unreadNotes: [...stillUnread, ...arrivedUnseen].slice(-NOTEBOOK_MAX_NOTES) })
        return
      }
      case 'notes.away': {
        // Vale também aguardando: o cartão espera o mapa, os recados já são dele.
        const away = parseNotesAway(data)
        if (away === null) return
        const ids = away.notes.map((entry) => entry.id)
        ctx.setState({
          // Cartão ainda aberto de uma volta anterior: soma, não troca.
          awayNotes: appendNotes(ctx.state.awayNotes ?? [], away.notes, AWAY_NOTES_MAX),
          // O host já manda no `notes.book`; mestre que não mandasse não perde o recado.
          notebook: appendNotes(ctx.state.notebook ?? [], away.notes, NOTEBOOK_MAX_NOTES),
          unreadNotes: appendIds(ctx.state.unreadNotes ?? [], ids),
        })
        return
      }
      case 'clue.added':
      case 'clues.book':
      case 'clue.shown':
      case 'clue.peers':
      case 'clue.show.result':
        ctx.handleClueMessage(data)
        return
      case 'letter.peers':
      case 'letter.send.result':
        ctx.handleLetterMessage(data)
        return
      case 'mynotes.book':
      case 'mynotes.rejected':
        ctx.handleMyNotesMessage(data)
        return
      case 'chat.history':
      case 'chat.msg':
      case 'chat.send.result':
      case 'chat.delete':
        ctx.handleChatMessage(data)
        return
      case 'dice.rolled': {
        // Vale também aguardando, como o caderno: a rolagem é da mesa, não da cena.
        const rolled = parseDiceRolled(data)
        if (rolled === null) return
        ctx.setState({ diceRolls: [...(ctx.state.diceRolls ?? []), rolled.roll].slice(-DICE_FEED_MAX) })
        return
      }
      case 'colecoes': {
        // Vale também aguardando, como o caderno: a coleção é do jogador, não da cena.
        const msg = parseColecoesMessage(data)
        if (msg !== null) ctx.setState({ colecoes: msg.colecoes })
        return
      }
      case 'condicoes.criadas': {
        // LINHA 6 DO LABORATÓRIO (a (g) da LC-3c fora da batalha): as criadas que as fichas dele nomeiam, com ou sem
        // batalha; a mochila diz o que a criada faz. Vale também aguardando: é das fichas dele, não da cena.
        if (ctx.isTable) return
        const msg = parseCondicoesCriadasMessage(data)
        if (msg !== null) receberCriadasDasFichas(msg.condicoes)
        return
      }
      // FICHA DE PERSONAGEM: valem também aguardando — a ficha é do jogador, não da cena.
      case 'rpg.sistema': {
        const msg = parseSistemaDeRpgMessage(data)
        if (msg === null) return
        // Sistema novo (ou o mesmo de novo, na volta da conexão): o livro de antes pode não ser mais o dele.
        ctx.chegadaDoLivro = null
        ctx.clearLivroTimer()
        ctx.setState({ sistemaDeRpg: msg.sistema, resumoDoLivro: msg.livro, livroDeRegras: undefined })
        return
      }
      case 'livro.parte':
        ctx.receberParteDoLivro(data)
        return
      case 'livro.recusa': {
        const msg = parseLivroRecusa(data)
        if (msg !== null && ctx.chegadaDoLivro !== null && ctx.chegadaDoLivro.reqId === msg.reqId) ctx.falharLivro()
        return
      }
      case 'personagens': {
        const msg = parsePersonagensMessage(data)
        if (msg !== null) ctx.setState({ personagens: { personagens: msg.personagens, tokens: msg.tokens } })
        return
      }
      case 'personagem.resultado': {
        const msg = parsePersonagemResultado(data)
        if (msg !== null && !ctx.responderAjuste(msg.reqId, msg.ok)) ctx.responderEnvioDePersonagem(msg.reqId, msg.ok, msg.personagemId)
        return
      }
      case 'map.shared':
      case 'map.share.result':
      case 'map.given':
        ctx.handleMapShareMessage(data)
        return
      case 'token.action.answer':
      case 'token.action.rejected':
      case 'token.action.notice':
        // Sem mapa na tela não há pedido esperando (a espera do lobby já o apagou).
        if (ctx.state.status === 'playing') ctx.handleTokenActionMessage(data)
        return
      case 'route.shown':
      case 'route.show.result':
        ctx.handleRouteMessage(data)
        return
      case 'room.text': {
        // Mesma regra do recado: só quem joga tem tela de cartão.
        if (ctx.state.status !== 'playing') return
        const roomText = parseRoomText(data)
        if (roomText === null) return
        ctx.setState({ roomText: { id: roomText.id, title: roomText.title, text: roomText.text } })
        return
      }
      case 'scene.alarm': {
        // Mesma regra do recado: fora do jogo não há tela onde o alarme fique.
        if (ctx.state.status !== 'playing') return
        const alarm = parseSceneAlarm(data)
        if (alarm === null) return
        ctx.setState({ alarm: { id: alarm.id, text: alarm.text } })
        return
      }
      case 'scene.alarm.end': {
        const end = parseSceneAlarmEnd(data)
        // Fim de OUTRO alarme (atrasado, já substituído): o aberto fica.
        if (end === null || ctx.state.alarm?.id !== end.id) return
        ctx.setState({ alarm: undefined })
        return
      }
      case 'scene.paused':
        // Aceito em qualquer estado, e o `lobby.waiting` não apaga: o host só
        // manda quando MUDA, então guardar o último é o que mantém os dois
        // lados de acordo (voltar à cena pausada não reenvia `true`).
        if (typeof data.paused !== 'boolean') return
        ctx.setState({
          paused: data.paused ? true : undefined,
          // CRONÔMETRO: a pausa que vem colada num zero é a ação dele, não "o outro grupo".
          pausaDoCronometro: data.paused && pausaPeloCronometro(ctx.state.cronometros, performance.now()) ? true : undefined,
        })
        return
      case 'party.update': {
        // Vale também na espera: é a lista que ele vê assim que ganhar ficha.
        const party = parsePartyUpdate(data)
        if (party === null) return
        ctx.setState({ party: party.members })
        return
      }
      case 'seat.options': {
        // Vale na espera; jogando, fica guardada: o host compara a volta à espera com ela e reenvia se mudou (vazia também).
        const options = parseSeatOptions(data)
        if (options === null) return
        ctx.setState({ seatOptions: options.tokens })
        return
      }
      case 'seat.claim.state': {
        // Só responde a um pedido que esta tela fez: sem pedido, nada a mostrar.
        const claim = ctx.state.seatClaim
        if (claim === undefined || ctx.state.status !== 'waiting' || !isSeatClaimState(data.state)) return
        ctx.setState({ seatClaim: { ...claim, phase: data.state } })
        return
      }
      case 'call.state':
        ctx.handleCallState(data)
        return
      case 'call.reply': {
        // A resposta do mestre ao chamado: o mesmo cartão do recado, e a mão apaga.
        if (ctx.state.status !== 'playing') return
        const reply = parseCallReply(data)
        if (reply === null) return
        ctx.clearCallTimer()
        ctx.setState({ note: { id: reply.id, text: reply.text }, call: undefined })
        return
      }
    }
  }

  return { despacharNotasEConversa }
}
