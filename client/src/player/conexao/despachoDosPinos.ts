/** O leitor das mensagens do mestre sobre espiar, viajar, cadeado, marca, pino mostrado, cenário, nota da cena e abalo. Saiu do switch de `despacharMensagem` em `createPlayerConnection`. */
import {
  NOTEBOOK_MAX_NOTES,
  parseAbalo,
  parseMarkPlaceResult,
  parsePinShow,
  parseCenarioLer,
  parseSceneNote,
  parseNotesRecolher,
  parseTravelDenyText,
  type NoteEntry,
} from '../../net/protocol'
import { comVerbetesRevelados, parseVerbetesRevelados } from '../../net/protocolo/verbetesRevelados'
import { parsePinoAcontece } from '../../net/protocoloDosPinos'
import type { TravelNotice, LockAnswerPhase, OpenNote } from './avisos'
import type { PlayerState } from './estado'

/** O que criarDespachoDosPinos usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoDespachoDosPinos {
  readonly state: PlayerState
  nextNoticeId: number
  readonly handlePeekMessage: (data: Record<string, unknown>) => void
  readonly showTravelAnswer: (notice: TravelNotice) => void
  readonly clearLockTimer: () => void
  readonly clearMarkTimer: () => void
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarDespachoDosPinos(ctx: ContextoDoDespachoDosPinos) {
  /** As mensagens do mestre sobre espiar, viajar, cadeado, marca, pino mostrado, cenário, nota da cena e abalo. */
  function despacharPinosEViagem(data: Record<string, unknown>): void {
    switch (data.type) {
      case 'pin.peek.view':
      case 'pin.peek.rejected':
        ctx.handlePeekMessage(data)
        return
      case 'pin.travel.pending':
        // A passagem livre virou pedido ao mestre (barrada do outro lado):
        // "Passando…" mentiria. Só vale com o pedido no ar — aviso atrasado,
        // depois da resposta, não reabre a espera.
        if (ctx.state.status !== 'playing' || ctx.state.travel?.phase !== 'waiting') return
        // Sem `clearTravelTimer`: a espera não tem prazo, e o único timer possível
        // aqui seria o da batida da passagem livre, que já disparou (é ele que manda o pedido).
        // Nem "Passando…" nem "Conferindo o passe…": o host já disse que é pedido ao
        // mestre. `cancelling` segue o do pedido no ar (o "Desistir" já tocado continua valendo).
        ctx.setState({ travel: { ...ctx.state.travel, id: ctx.nextNoticeId++, direct: false, passe: false } })
        return
      case 'pin.travel.denied': {
        if (ctx.state.status !== 'playing') return
        // Motivo estragado não segura a recusa: ele não passou, e lê o "não deixou" de sempre.
        const text = parseTravelDenyText(data.text)
        ctx.showTravelAnswer(text === undefined ? { id: ctx.nextNoticeId++, phase: 'denied' } : { id: ctx.nextNoticeId++, phase: 'denied', text })
        return
      }
      case 'pin.travel.rejected': {
        if (ctx.state.status !== 'playing') return
        const { reason } = data
        if (reason !== 'unavailable' && reason !== 'pending' && reason !== 'too_soon' && reason !== 'far' && reason !== 'congelado' && reason !== 'a_bordo' && reason !== 'cheio' && reason !== 'sem_saida') return
        ctx.showTravelAnswer({ id: ctx.nextNoticeId++, phase: 'rejected', reason })
        return
      }
      case 'pin.travel.cancelled': {
        if (ctx.state.status !== 'playing') return
        const { reason } = data
        if (reason !== 'player' && reason !== 'far') return
        ctx.showTravelAnswer({ id: ctx.nextNoticeId++, phase: 'cancelled', reason })
        return
      }
      case 'pin.answer.result': {
        // Só a resposta da tentativa que está no ar, no pino dela: resposta
        // atrasada de um cartão já fechado não reabre nada.
        const waiting = ctx.state.lockAnswer
        if (waiting?.phase !== 'sending' || data.pinId !== waiting.pinId || typeof data.ok !== 'boolean') return
        ctx.clearLockTimer()
        const phase: LockAnswerPhase = data.ok ? 'open' : data.reason === 'too_soon' ? 'too_soon' : 'wrong'
        ctx.setState({ lockAnswer: { pinId: waiting.pinId, phase } })
        return
      }
      case 'mark.place.result': {
        // Só a resposta da marca que está no ar: resposta atrasada de um
        // formulário já fechado não reabre nada.
        if (ctx.state.markPlace?.phase !== 'sending') return
        const result = parseMarkPlaceResult(data)
        if (result === null) return
        ctx.clearMarkTimer()
        ctx.setState({ markPlace: result.ok ? { phase: 'ok' } : { phase: 'refused', reason: result.reason } })
        return
      }
      case 'pin.show': {
        // Mesma regra do recado: só quem joga tem tela de cartão.
        if (ctx.state.status !== 'playing') return
        const shown = parsePinShow(data)
        if (shown === null) return
        ctx.setState({ shownPin: { id: ctx.nextNoticeId++, pin: shown.pin } })
        return
      }
      case 'pino.acontece': {
        if (ctx.state.status !== 'playing') return
        const aconteceu = parsePinoAcontece(data)
        if (aconteceu === null) return
        const { type: _type, ...dados } = aconteceu
        const vez = ctx.nextNoticeId++
        ctx.setState({ pinoAconteceu: { vez, dados } })
        // Ela não tem o pino na tela (a cena que o mestre mandou para todos): o cartão vem inteiro, sem lugar.
        if (dados.cartao !== undefined) ctx.setState({ shownPin: { id: vez, pin: { id: dados.pinId, kind: 'exclamacao', ...dados.cartao, estilo: { intencao: 'algo', ...dados.cartao.estilo } } } })
        return
      }
      case 'cenario.ler': {
        if (ctx.state.status !== 'playing') return
        const lido = parseCenarioLer(data)
        if (lido === null) return
        ctx.setState({ cenarioLido: { id: ctx.nextNoticeId++, pinId: lido.pinId, nome: lido.nome, texto: lido.texto } })
        return
      }
      case 'verbetes.revelados': {
        // Vale também aguardando: o que ela já sabe é dela, não da cena, como as pistas.
        const revelados = parseVerbetesRevelados(data)
        if (revelados === null) return
        const verbetes = comVerbetesRevelados(ctx.state.verbetes ?? [], revelados)
        ctx.setState({
          verbetes,
          // As da conta são as últimas a chegar.
          ...(revelados.novas === undefined ? {} : { pistasNovas: { id: ctx.nextNoticeId++, verbetes: verbetes.slice(-revelados.novas).map((um) => um.id) } }),
          // Já avisado: a tela tira da conta o que saiu da lista.
          ...(revelados.sairam.length > 0 || revelados.zera === true ? { pistasNovas: undefined } : {}),
          ...(revelados.fechar.length > 0 ? { ocultados: { id: ctx.nextNoticeId++, pinIds: revelados.fechar } } : {}),
        })
        return
      }
      case 'scene.note': {
        // O host só manda a quem joga; fora do jogo não há tela de cartão.
        if (ctx.state.status !== 'playing') return
        const note = parseSceneNote(data)
        if (note === null) return
        const book = ctx.state.notebook ?? []
        // CORREIO: o bilhete de um colega leva quem escreveu e por onde; recado do mestre, só id e texto.
        const sender = note.from !== undefined && note.via !== undefined ? { from: note.from, via: note.via } : {}
        // Recado só para ele leva a marca: a tela diz "Só para você".
        const onlyYou = note.onlyYou === true ? { onlyYou: true as const } : {}
        const open: OpenNote = { id: note.id, text: note.text, ...sender, ...onlyYou }
        // Já guardado (o host reenvia o último recado da cena na volta): reabre o cartão, sem repetir nem virar "novo".
        if (book.some((entry) => entry.id === note.id)) {
          ctx.setState({ note: open })
          return
        }
        // Mestre antigo não manda a hora: vale a da chegada.
        const entry: NoteEntry = { id: note.id, text: note.text, at: note.at ?? Date.now(), ...sender }
        ctx.setState({
          note: open,
          notebook: [...book, entry].slice(-NOTEBOOK_MAX_NOTES),
          unreadNotes: [...(ctx.state.unreadNotes ?? []), note.id].slice(-NOTEBOOK_MAX_NOTES),
        })
        return
      }
      case 'notes.recolher': {
        // O MUNDO QUE MUDA: o mestre desfez a mudança; os recados dela saem do cartão aberto e do caderno.
        const recolher = parseNotesRecolher(data)
        if (recolher === null) return
        const fora = new Set(recolher.ids)
        const aberto = ctx.state.note
        ctx.setState({
          ...(aberto !== undefined && fora.has(aberto.id) ? { note: undefined } : {}),
          notebook: (ctx.state.notebook ?? []).filter((entry) => !fora.has(entry.id)),
          unreadNotes: (ctx.state.unreadNotes ?? []).filter((id) => !fora.has(id)),
        })
        return
      }
      case 'abalo': {
        // Mesma regra do recado: só quem joga tem tela de cartão.
        if (ctx.state.status !== 'playing') return
        const abalo = parseAbalo(data)
        if (abalo === null) return
        const card: NonNullable<PlayerState['note']> = { id: abalo.id, text: abalo.text }
        if (abalo.seta !== undefined) card.seta = abalo.seta
        if (abalo.forte) card.forte = true
        const book = ctx.state.notebook ?? []
        if (book.some((entry) => entry.id === abalo.id)) {
          ctx.setState({ note: card })
          return
        }
        ctx.setState({
          note: card,
          notebook: [...book, { id: abalo.id, text: abalo.text, at: abalo.at }].slice(-NOTEBOOK_MAX_NOTES),
          unreadNotes: [...(ctx.state.unreadNotes ?? []), abalo.id].slice(-NOTEBOOK_MAX_NOTES),
        })
        return
      }
    }
  }

  return { despacharPinosEViagem }
}
