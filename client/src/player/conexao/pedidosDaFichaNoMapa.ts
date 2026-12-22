/** Os pedidos do jogador sobre a própria ficha no mapa: teste secreto, troca de vista, ação, notas pessoais, espera, caminho compartilhado, nome, foto, aura e item aceso. Saiu do objeto que `createPlayerConnection` devolve. */
import type { Token } from '../../types/map'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import { carriedItemsOf } from '../../lib/items'
import { fitsTokenPhotoSend } from '../../lib/tokenPhoto'
import { lerAura } from '../../lib/auras'
import { aDonaPodeTrocarPara, mapaComJeito } from '../../regras/movimento/jeito'
import { mochilaComAVagaAcesa } from '../../lib/luzDoItem'
import {
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  type PlayerMessage,
  ROUTE_MIN_POINTS,
  type WaitSetMessage,
  isSecretCheckResult,
  type SomFalhouMessage,
  type CutsceneCarregandoMessage,
  type CutsceneProntaMessage,
  type CutsceneVideoDoJogador,
} from '../../net/protocol'
import { TOKEN_ACTION_TEXT_MAX_LENGTH } from '../../lib/tokenActions'
import { tokenCardName } from '../tokenCard'
import { ESPERA_ONDE_MAX_LENGTH, isWaitMinutes } from '../../lib/encontroMarcado'
import type { PlayerState } from './estado'
import type { SecretCheckNoticeKind } from './prazos'
import type { PlayerConnection } from './contrato'

/** O que criarPedidosDaFichaNoMapa usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDaFichaNoMapa {
  readonly isTable: boolean
  readonly state: PlayerState
  nextReqId: number
  nextNoticeId: number
  readonly closeSecretCheckCard: (kind: SecretCheckNoticeKind) => void
  readonly clearSharedRouteTimer: () => void
  readonly clearTravelTimer: () => void
  myNotesDirty: boolean
  readonly scheduleMyNotes: (atLeastMs: number) => void
  pendingActionReqId: string | null
  readonly clearTokenAction: () => void
  readonly clearWaitEndedTimer: () => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
  readonly forgetSceneLocals: () => void
  readonly editOwnToken: (tokenId: string, message: PlayerMessage, patch: Partial<Token>, fichaDePersonagem?: boolean) => boolean
}

/** Os métodos de `PlayerConnection` que criarPedidosDaFichaNoMapa monta. */
export type PedidosDaFichaNoMapa = Pick<
  PlayerConnection,
  | 'answerSecretCheck'
  | 'switchView'
  | 'requestTokenAction'
  | 'dismissTokenAction'
  | 'dismissActedOn'
  | 'setMyNotes'
  | 'startWait'
  | 'stopWait'
  | 'dismissWaitEnded'
  | 'askRoutePeers'
  | 'showRoute'
  | 'resetRouteShare'
  | 'dismissSharedRoute'
  | 'setOwnTokenName'
  | 'setOwnTokenPhoto'
  | 'setOwnTokenAura'
  | 'setOwnTokenJeito'
  | 'acenderItem'
>

export function criarPedidosDaFichaNoMapa(ctx: ContextoDaFichaNoMapa): PedidosDaFichaNoMapa {
  return {
    answerSecretCheck(result) {
      const check = ctx.state.secretCheck
      if (ctx.state.status !== 'playing' || check === undefined || !isSecretCheckResult(result)) return false
      if (!ctx.send({ type: 'secret.check.answer', id: check.id, result })) return false
      ctx.closeSecretCheckCard('sent')
      return true
    },

    switchView(tokenId) {
      if (ctx.state.status !== 'playing' || !(ctx.state.elsewhere ?? []).some((item) => item.tokenId === tokenId)) return false
      if (!ctx.send({ type: 'view.switch', tokenId })) return false
      ctx.forgetSceneLocals()
      // Pino livre ainda na pausa antes de sair: o pedido era de um pino da
      // cena que ele largou e sairia já na nova. Desiste aqui. O pedido que
      // espera o mestre fica: quem o derruba é o host, que avisa com
      // `pin.travel.cancelled` e tira a linha da fila do mestre.
      if (ctx.state.travel?.phase === 'waiting' && ctx.state.travel.direct) {
        ctx.clearTravelTimer()
        ctx.setState({ travel: undefined })
      }
      return true
    },

    requestTokenAction(tokenId, action, text) {
      if (ctx.state.status !== 'playing' || ctx.state.tokenAction?.phase === 'waiting') return false
      // A própria ficha se arrasta; o cartão de ação é só da alheia (o host recusaria igual).
      if ((ctx.state.ownTokens ?? []).includes(tokenId)) return false
      const token = ctx.state.map?.tokens.find((t) => t.id === tokenId)
      if (token === undefined) return false
      const said = text.trim()
      if (said === '' || said.length > TOKEN_ACTION_TEXT_MAX_LENGTH) return false
      const reqId = `a${ctx.nextReqId++}`
      if (!ctx.send({ type: 'token.action', reqId, tokenId, action, text: said })) return false
      ctx.clearTokenAction()
      ctx.pendingActionReqId = reqId
      // O nome que ELE viu no cartão: é com ele que o aviso fala, e o host nunca manda nome de volta.
      ctx.setState({ tokenAction: { id: ctx.nextNoticeId++, phase: 'waiting', action, targetName: tokenCardName(token) } })
      return true
    },

    dismissTokenAction() {
      const notice = ctx.state.tokenAction
      if (notice === undefined || notice.phase === 'waiting') return
      ctx.clearTokenAction()
      ctx.setState({ tokenAction: undefined })
    },

    dismissActedOn() {
      if (ctx.state.actedOn !== undefined) ctx.setState({ actedOn: undefined })
    },

    setMyNotes(notes) {
      if (ctx.isTable) return
      ctx.myNotesDirty = true
      ctx.setState({ myNotes: [...notes] })
      ctx.scheduleMyNotes(0)
    },

    startWait(minutes, who = '', where = '') {
      if (ctx.state.status !== 'playing' || !isWaitMinutes(minutes)) return false
      const colega = who.trim()
      const lugar = where.trim()
      // Mesmo teto do host: acima dele a mensagem inteira cairia lá.
      if (colega.length > NAME_MAX_LENGTH || lugar.length > ESPERA_ONDE_MAX_LENGTH) return false
      const message: WaitSetMessage = { type: 'wait.set', minutes }
      if (colega !== '') message.who = colega
      if (lugar !== '') message.where = lugar
      return ctx.send(message)
    },

    stopWait() {
      if (!ctx.send({ type: 'wait.clear' })) return false
      // Na hora, sem esperar a volta: quem desiste não quer ver "Esperando…" mais um instante.
      if (ctx.state.wait !== undefined) ctx.setState({ wait: undefined })
      return true
    },

    dismissWaitEnded() {
      if (ctx.state.waitEnded === undefined) return
      ctx.clearWaitEndedTimer()
      ctx.setState({ waitEnded: undefined })
    },

    askRoutePeers() {
      if (ctx.state.status !== 'playing' || !ctx.send({ type: 'clue.peers' })) return false
      ctx.setState({ routePeers: { phase: 'loading' }, routeShow: undefined })
      return true
    },

    showRoute(to, points) {
      if (ctx.state.status !== 'playing' || points.length < ROUTE_MIN_POINTS) return false
      if (!ctx.send({ type: 'route.show', to, points: points.map((p) => ({ x: p.x, y: p.y })) })) return false
      ctx.setState({ routeShow: { to, phase: 'sending' } })
      return true
    },

    resetRouteShare() {
      if (ctx.state.routePeers !== undefined || ctx.state.routeShow !== undefined) ctx.setState({ routePeers: undefined, routeShow: undefined })
    },

    dismissSharedRoute() {
      ctx.clearSharedRouteTimer()
      if (ctx.state.sharedRoute !== undefined) ctx.setState({ sharedRoute: undefined })
    },

    setOwnTokenName(tokenId, name) {
      const limpo = name.trim()
      if (limpo.length < NAME_MIN_LENGTH || limpo.length > NAME_MAX_LENGTH) return false
      return ctx.editOwnToken(tokenId, { type: 'token.edit', tokenId, name: limpo }, { name: limpo })
    },

    setOwnTokenPhoto(tokenId, image) {
      // Forma certa E tamanho que o servidor aceita: acima do teto de envio a
      // foto nem sai — o jogador fica na mesa com a foto de antes.
      if (!fitsTokenPhotoSend(image)) return false
      // `image: null` junto: o caminho do disco do mestre (quando havia um)
      // deixa de valer para este token — a foto agora é a que o jogador
      // escolheu, e é a embutida que viaja. Mesma forma que o host vai gravar.
      return ctx.editOwnToken(tokenId, { type: 'token.edit', tokenId, image }, { image: null, imageData: image })
    },

    setOwnTokenAura(tokenId, ligada) {
      const aura = lerAura(ctx.state.map?.tokens.find((t) => t.id === tokenId)?.aura)
      if (aura === null) return false
      return ctx.editOwnToken(tokenId, { type: 'token.aura', tokenId, ligada }, { aura: { tipo: aura.tipo, ligada } })
    },

    setOwnTokenJeito(tokenId, jeito, altura) {
      const map = ctx.state.map
      const token = map?.tokens.find((t) => t.id === tokenId)
      if (map === undefined || token === undefined || !aDonaPodeTrocarPara(token, jeito)) return false
      const pedido = { jeito, ...(altura === undefined ? {} : { altura }) }
      const trocada = mapaComJeito(map, tokenId, pedido).tokens.find((t) => t.id === tokenId)
      return ctx.editOwnToken(tokenId, { type: 'token.jeito', tokenId, ...pedido }, { movimento: trocada?.movimento })
    },

    acenderItem(tokenId, itemId, acesa) {
      const token = ctx.state.map?.tokens.find((t) => t.id === tokenId)
      const mochila = token === undefined ? null : mochilaComAVagaAcesa(carriedItemsOf(token), itemId, acesa)
      if (mochila === null) return false
      // As fichas de personagem DELE (`fichasDoPersonagem` do host) incluem a peça do acervo marcada NPC
      // que o recorte manda `emprestada`; o `item.acender` do host aceita as mesmas.
      const fichaDePersonagem = ctx.state.personagens?.tokens.some((ficha) => ficha.tokenId === tokenId) === true
      return ctx.editOwnToken(tokenId, { type: 'item.acender', tokenId, itemId, acesa }, { mochila }, fichaDePersonagem)
    }
  }
}
