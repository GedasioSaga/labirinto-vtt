/** Os pedidos de item do jogador: pegar, comprar, usar, mochila, dar item e moedas, trocas e alavanca. Saiu do objeto que `createPlayerConnection` devolve. */
import type { Token } from '../../types/map'
import type { PlayerMessage, SomFalhouMessage, CutsceneCarregandoMessage, CutsceneProntaMessage, CutsceneVideoDoJogador } from '../../net/protocol'
import { PEDIDO_DA_MOCHILA_ESPERA_MS, type MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { PedidoDeTroca, TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import { carriedItemsOf, quantidadeDe } from '../../lib/items'
import { acharItemNoMapa } from '../../lib/itemNoMapa'
import { canPay, isCoinAmount, ownTradeToken, purseToward, TRADE_ITEMS_MAX } from '../../lib/troca'
import { lojaParaJogador } from '../../lib/loja'
import type { ItemNotice, TradeOfferState, CompraNotice } from './itensETrocas'
import type { PlayerState } from './estado'
import { USAR_ITEM_ESPERA_MS } from './prazos'
import type { PlayerConnection } from './contrato'
import { pedindoNoBalcao } from './balcao'

/** O que criarPedidosDeItens usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDosPedidosDeItens {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly lembrarAcionado: (propId: string | null) => void
  nextReqId: number
  nextNoticeId: number
  readonly usosPendentes: Map<string, (motivo: string | null) => void>
  readonly pedidosDaMochila: Map<string, (motivo: string | null) => void>
  readonly ehNpcNaTela: (tokenId: string) => boolean
  readonly pedirAoNpc: (pedido: PedidoDeTroca) => Promise<string | null>
  readonly showItemNotice: (notice: ItemNotice, depois?: ItemNotice) => void
  readonly showCompra: (compra: CompraNotice) => void
  readonly showTrade: (troca: TradeOfferState) => void
  readonly forgetTrade: () => void
  readonly ownTokensNow: () => Token[]
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

/** Os métodos de `PlayerConnection` que criarPedidosDeItens monta. */
export type PedidosDeItens = Pick<
  PlayerConnection,
  | 'takePin'
  | 'buy'
  | 'falarNoBalcao'
  | 'venderNoBalcao'
  | 'sairDoBalcao'
  | 'usarItemFora'
  | 'pedirNaMochila'
  | 'giveItem'
  | 'giveCoins'
  | 'answerTrade'
  | 'counterTrade'
  | 'dismissTrade'
  | 'pullLever'
>

export function criarPedidosDeItens(ctx: ContextoDosPedidosDeItens): PedidosDeItens {
  return {
    takePin(pinId) {
      if (ctx.state.status !== 'playing' || pinId.length === 0 || ctx.state.map === undefined) return false
      // ITEM NO MAPA: o id é de um pino de item ou de uma imagem de item no chão — o mesmo `pin.take`.
      const alvo = acharItemNoMapa(ctx.state.map, pinId)
      if (alvo === null) return false
      if (!ctx.send({ type: 'pin.take', pinId })) return false
      ctx.showItemNotice({ id: ctx.nextNoticeId++, phase: 'sent', direct: alvo.item.livre === true })
      return true
    },

    buy(pinId, itemId) {
      if (ctx.state.status !== 'playing' || ctx.state.compra?.phase === 'sent') return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      // A mesma leitura do cartão: o mapa da rede não é conferido campo a campo.
      const item = pin === undefined ? undefined : (lojaParaJogador(pin) ?? []).find((i) => i.id === itemId)
      if (item === undefined || item.estoque === 0) return false
      if (!ctx.send({ type: 'pin.buy', pinId, itemId, pedido: crypto.randomUUID() })) return false
      ctx.showCompra({ id: ctx.nextNoticeId++, pinId, itemId, nome: item.nome, phase: 'sent', ...(pin?.balcao === undefined ? {} : { noBalcao: true }) })
      return true
    },

    falarNoBalcao(pinId) {
      if (ctx.state.status !== 'playing' || ctx.state.balcao?.esperando === true) return false
      if (!ctx.send({ type: 'balcao.falar', pinId })) return false
      ctx.setState({ balcao: pedindoNoBalcao(ctx.state.balcao, pinId) })
      return true
    },

    venderNoBalcao(pinId, vagaId) {
      if (ctx.state.status !== 'playing' || ctx.state.balcao?.esperando === true) return false
      const vaga = ctx.ownTokensNow().flatMap(carriedItemsOf).find((item) => item.id === vagaId)
      if (vaga === undefined) return false
      if (!ctx.send({ type: 'balcao.vender', pinId, vagaId, pedido: crypto.randomUUID() })) return false
      ctx.setState({ balcao: pedindoNoBalcao(ctx.state.balcao, pinId, vaga.nome) })
      return true
    },

    sairDoBalcao() {
      if (ctx.state.balcao !== undefined) ctx.setState({ balcao: undefined })
    },

    usarItemFora(tokenId, vagaId, alvoTokenId) {
      if (ctx.state.status !== 'playing') return Promise.resolve('Você ainda não está na mesa')
      const reqId = `u${ctx.nextReqId++}`
      if (!ctx.send({ type: 'item.usar', reqId, tokenId, vagaId, alvoTokenId })) return Promise.resolve('Sem conexão com o mestre')
      return new Promise((resolve) => {
        ctx.usosPendentes.set(reqId, resolve)
        setTimeout(() => {
          if (ctx.usosPendentes.delete(reqId)) resolve('O mestre não respondeu: tente de novo')
        }, USAR_ITEM_ESPERA_MS)
      })
    },

    pedirNaMochila(pedido) {
      if (ctx.state.status !== 'playing') return Promise.resolve('Você ainda não está na mesa')
      // Só a ficha DELE: o host confere de novo, mas a tela não pede pelo que não é dele.
      if (!(ctx.state.ownTokens ?? []).includes(pedido.tokenId)) return Promise.resolve('Essa ficha não é sua')
      // N1 da troca com NPC: dar a um NPC vira pedido ao mestre (`troca.dar`); a espera acaba no `aguarda`.
      if (pedido.type === 'mochila.dar' && ctx.ehNpcNaTela(pedido.paraTokenId)) {
        return ctx.pedirAoNpc({ type: 'troca.dar', tokenId: pedido.tokenId, vagaId: pedido.vagaId, quantidade: pedido.quantidade, paraTokenId: pedido.paraTokenId })
      }
      const reqId = `m${ctx.nextReqId++}`
      if (!ctx.send({ ...pedido, reqId })) return Promise.resolve('Sem conexão com o mestre')
      return new Promise((resolve) => {
        ctx.pedidosDaMochila.set(reqId, resolve)
        setTimeout(() => {
          if (ctx.pedidosDaMochila.delete(reqId)) resolve('O mestre não respondeu: tente de novo')
        }, PEDIDO_DA_MOCHILA_ESPERA_MS)
      })
    },

    giveItem(itemId, toTokenId) {
      if (ctx.state.status !== 'playing' || toTokenId.length === 0) return false
      const own = ctx.state.ownTokens ?? []
      const dono = (ctx.state.map?.tokens ?? []).find((t) => own.includes(t.id) && carriedItemsOf(t).some((item) => item.id === itemId))
      if (dono === undefined) return false
      // N1 da troca com NPC: ao NPC, a vaga inteira vira pedido ao mestre; o aviso diz "Pedido enviado ao mestre".
      if (ctx.ehNpcNaTela(toTokenId)) {
        const vaga = carriedItemsOf(dono).find((item) => item.id === itemId)
        if (vaga === undefined) return false
        const reqId = `t${ctx.nextReqId++}`
        return ctx.send({ type: 'troca.dar', reqId, tokenId: dono.id, vagaId: itemId, quantidade: quantidadeDe(vaga), paraTokenId: toTokenId })
      }
      return ctx.send({ type: 'item.give', itemId, toTokenId })
    },

    giveCoins(toTokenId, moedas) {
      if (ctx.state.status !== 'playing' || toTokenId.length === 0 || !isCoinAmount(moedas) || moedas === 0) return false
      // Uma ficha só paga, e a ENCOSTADA no colega: o host não junta bolsas nem cobra da ficha longe.
      const map = ctx.state.map
      if (map === undefined) return false
      const alvo = map.tokens.find((t) => t.id === toTokenId)
      if (purseToward(ctx.ownTokensNow(), alvo, map.grid) < moedas) return false
      // N1 da troca com NPC: pagar a um NPC também espera o "Aceitar" do mestre.
      if (ctx.ehNpcNaTela(toTokenId)) return ctx.send({ type: 'troca.pagar', reqId: `t${ctx.nextReqId++}`, paraTokenId: toTokenId, moedas })
      return ctx.send({ type: 'coins.give', toTokenId, moedas })
    },

    answerTrade(accept) {
      const troca = ctx.state.troca
      if (ctx.state.status !== 'playing' || troca?.phase !== 'open') return false
      if (!ctx.send({ type: 'trade.answer', offerId: troca.offerId, answer: accept ? 'accept' : 'refuse' })) return false
      ctx.showTrade({ ...troca, id: ctx.nextNoticeId++, phase: 'answered' })
      return true
    },

    counterTrade(itemIds, moedas) {
      const troca = ctx.state.troca
      if (ctx.state.status !== 'playing' || troca?.phase !== 'open' || !isCoinAmount(moedas)) return false
      const ask = { itemIds: [...new Set(itemIds)], moedas }
      if (ask.itemIds.length === 0 && moedas === 0) return false
      // O host recusa (invalid_message) acima do teto, e esse erro some em jogo:
      // o cartão ficaria em 'countered' para sempre. Barra aqui, antes do envio.
      if (ask.itemIds.length > TRADE_ITEMS_MAX) return false
      // Só a ficha da oferta paga: o host não junta mochilas de fichas diferentes.
      const ficha = ownTradeToken(ctx.state.map?.tokens ?? [], ctx.state.ownTokens ?? [], troca.tokenId)
      if (ficha === undefined || !canPay(ficha, ask)) return false
      if (!ctx.send({ type: 'trade.counter', offerId: troca.offerId, itemIds: ask.itemIds, moedas })) return false
      ctx.showTrade({ ...troca, id: ctx.nextNoticeId++, phase: 'countered' })
      return true
    },

    dismissTrade() {
      const phase = ctx.state.troca?.phase
      // A aberta não se fecha sem resposta: o mestre ficaria esperando para sempre.
      if (phase === undefined || phase === 'open' || phase === 'answered' || phase === 'countered') return
      ctx.forgetTrade()
    },

    pullLever(pinId) {
      if (ctx.state.status !== 'playing' || pinId.length === 0) return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'alavanca') return false
      ctx.lembrarAcionado(null)
      return ctx.send({ type: 'pin.lever', pinId })
    }
  }
}
