/** Os pedidos de leitura do jogador: pino lido, bilhete, cenário, caderno, texto da sala, pistas, mapa compartilhado e chamar o mestre. Saiu do objeto que `createPlayerConnection` devolve. */
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import { isPlayerSafePinImage } from '../../lib/pins'
import {
  type PlayerMessage,
  CALL_TEXT_MAX_LENGTH,
  type CallRaiseMessage,
  type SomFalhouMessage,
  type CutsceneCarregandoMessage,
  type CutsceneProntaMessage,
  type CutsceneVideoDoJogador,
} from '../../net/protocol'
import { hasEnterText } from '../../lib/roomText'
import type { PlayerState } from './estado'
import type { PlayerConnection } from './contrato'

/** O que criarPedidosDeNotasEPistas usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDasNotasEPistas {
  readonly state: PlayerState
  nextNoticeId: number
  readonly clearCallTimer: () => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

/** Os métodos de `PlayerConnection` que criarPedidosDeNotasEPistas monta. */
export type PedidosDeNotasEPistas = Pick<
  PlayerConnection,
  | 'markPinRead'
  | 'dismissNote'
  | 'dismissShownPin'
  | 'cenarioLido'
  | 'mandarPino'
  | 'dismissAwayNotes'
  | 'markNotebookRead'
  | 'openRoomText'
  | 'dismissRoomText'
  | 'readClue'
  | 'askCluePeers'
  | 'showClue'
  | 'resetClueShare'
  | 'askMapPeers'
  | 'shareMap'
  | 'resetMapShare'
  | 'dismissShownClue'
  | 'raiseHand'
  | 'lowerHand'
>

export function criarPedidosDeNotasEPistas(ctx: ContextoDasNotasEPistas): PedidosDeNotasEPistas {
  return {
    markPinRead(pinId) {
      if (ctx.state.status !== 'playing') return false
      const pins = ctx.state.map?.pins
      if (pins === undefined || !pins.some((p) => p.id === pinId)) return false
      return ctx.send({ type: 'pin.read', pinId })
    },


    dismissNote() {
      const open = ctx.state.note
      if (open === undefined) return
      ctx.setState({ note: undefined, unreadNotes: (ctx.state.unreadNotes ?? []).filter((id) => id !== open.id) })
    },

    dismissShownPin() {
      if (ctx.state.shownPin !== undefined) ctx.setState({ shownPin: undefined })
    },

    cenarioLido(pinId) {
      if (ctx.state.cenarioLido?.pinId === pinId) ctx.setState({ cenarioLido: undefined })
      if (ctx.state.status !== 'playing') return false
      return ctx.send({ type: 'cenario.lido', pinId })
    },

    mandarPino(message) {
      if (ctx.state.status !== 'playing' || !(ctx.state.map?.pins ?? []).some(({ id }) => id === message.pinId)) return false
      return ctx.send(message)
    },

    dismissAwayNotes() {
      const shown = ctx.state.awayNotes
      if (shown === undefined) return
      const read = new Set(shown.map((entry) => entry.id))
      ctx.setState({ awayNotes: undefined, unreadNotes: (ctx.state.unreadNotes ?? []).filter((id) => !read.has(id)) })
    },

    markNotebookRead() {
      if ((ctx.state.unreadNotes ?? []).length > 0) ctx.setState({ unreadNotes: undefined })
    },

    openRoomText(regionId) {
      // Só o que JÁ chegou no mapa: o host manda o texto a quem entrou na Sala.
      const room = ctx.state.map?.regions.find((r) => r.id === regionId)?.room
      const text = room?.textoAoEntrar
      if (room === undefined || text === undefined || !hasEnterText(room)) return false
      ctx.setState({ roomText: { id: regionId, title: room.name, text } })
      return true
    },

    dismissRoomText() {
      if (ctx.state.roomText !== undefined) ctx.setState({ roomText: undefined })
    },

    readClue(pinId) {
      if (ctx.state.status !== 'playing') return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      // Cartão vazio ("O mestre ainda não escreveu nada") não é pista: nem pede.
      // "?" FALAS (P5): o "?" com entradas tem o texto nelas, e o `description` vem vazio.
      // Pino novo: quem conta a leitura é o toque (`mandarPino`); o `clue.read` contaria outra vez.
      if (pin === undefined || pin.estilo !== undefined || (pin.description.trim() === '' && !isPlayerSafePinImage(pin.image) && pin.falasVisiveis === undefined)) return false
      return ctx.send({ type: 'clue.read', pinId })
    },

    askCluePeers() {
      if (ctx.state.status !== 'playing' || !ctx.send({ type: 'clue.peers' })) return false
      ctx.setState({ cluePeers: { phase: 'loading' }, clueShow: undefined })
      return true
    },

    showClue(clueId, to) {
      if (ctx.state.status !== 'playing' || !(ctx.state.clues ?? []).some((entry) => entry.id === clueId)) return false
      if (!ctx.send({ type: 'clue.show', clueId, to })) return false
      ctx.setState({ clueShow: { to, phase: 'sending' } })
      return true
    },

    resetClueShare() {
      if (ctx.state.cluePeers !== undefined || ctx.state.clueShow !== undefined) ctx.setState({ cluePeers: undefined, clueShow: undefined })
    },

    askMapPeers() {
      if (ctx.state.status !== 'playing' || !ctx.send({ type: 'clue.peers' })) return false
      ctx.setState({ mapPeers: { phase: 'loading' }, mapShare: undefined })
      return true
    },

    shareMap(to) {
      if (ctx.state.status !== 'playing' || !ctx.send({ type: 'map.share', to })) return false
      ctx.setState({ mapShare: { to, phase: 'sending' } })
      return true
    },

    resetMapShare() {
      if (ctx.state.mapPeers !== undefined || ctx.state.mapShare !== undefined) ctx.setState({ mapPeers: undefined, mapShare: undefined })
    },

    dismissShownClue() {
      if (ctx.state.shownClue !== undefined) ctx.setState({ shownClue: undefined })
    },

    raiseHand(reason, text) {
      // Mão já acesa: o toque repetido não vira outro chamado.
      if (ctx.state.status !== 'playing' || ctx.state.call?.phase === 'waiting') return false
      const limpo = text?.trim() ?? '' // sem texto = só o motivo
      if (limpo.length > CALL_TEXT_MAX_LENGTH) return false
      const message: CallRaiseMessage = limpo === '' ? { type: 'call.raise', reason } : { type: 'call.raise', reason, text: limpo }
      if (!ctx.send(message)) return false
      ctx.clearCallTimer()
      ctx.setState({ call: { id: ctx.nextNoticeId++, phase: 'waiting', reason } })
      return true
    },

    lowerHand() {
      if (ctx.state.call?.phase !== 'waiting') return false
      if (!ctx.send({ type: 'call.lower' })) return false
      ctx.setState({ call: undefined })
      return true
    }
  }
}
