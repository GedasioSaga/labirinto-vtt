/**
 * Os pedidos do jogador que esperam o mestre e mexem em ficha, item ou moeda:
 * o assento (a ficha pedida), o item pedido, o pedido ao NPC, a compra e a
 * troca entre jogadores. Cada um vira uma linha na caixa "Pedidos" com os
 * botões; a resposta revalida na sessão. Saiu do `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type {
  AppliedItems,
  HostResult,
  HostSession,
  HostWorld,
  ItemRequest,
  PartesDoBroadcast,
  PedidoAoNpc,
  PurchaseRequest,
  SeatClaim,
  TradeUpdate,
} from '../hostSession'
import { TROCA_MOTIVO_MAX } from '../protocoloDaTroca'
import type { HostBridgeDeps } from './tiposDaPonte'
import { itemRequestLine, linhaDoPedidoAoNpc, purchaseRequestLine, tradeUpdateLine } from './textosDaPonte'

/** O que os pedidos de assento, item e troca leem da ponte. A sessão (`let` do `createHostBridge`) entra como `lerSessao`. */
export interface ContextoDosItensETrocas {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  itemToasts: Map<string, string>
  pedidoAoNpcToasts: Map<string, string>
  purchaseToasts: Map<string, string>
  tradeToasts: Map<string, string>
  seatClaimToasts: Map<string, string>
  world: () => HostWorld
  notifyPlayersIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
  pruneTravelToasts: () => void
}

export function criarItensETrocasNaPonte(ctx: ContextoDosItensETrocas) {
  const {
    deps,
    toastSink,
    lerSessao,
    itemToasts,
    pedidoAoNpcToasts,
    purchaseToasts,
    tradeToasts,
    seatClaimToasts,
    world,
    notifyPlayersIfChanged,
    dispatch,
    broadcastNow,
    pruneTravelToasts,
  } = ctx

  /**
   * "Aceitar" ou "Não" do pedido de ficha. Aceitar revalida na sessão e dá a
   * ficha; o mapa sai na hora para quem pediu, e quem pedia a mesma ficha lê
   * que ela não está mais livre (a linha dele sai da caixa junto).
   */
  const answerSeatClaim = (requestId: string, allow: boolean) => {
    const session = lerSessao()
    const toastId = seatClaimToasts.get(requestId)
    seatClaimToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!allow) {
      void dispatch(session.denySeatClaim(requestId))
      return
    }
    void dispatch(session.approveSeatClaim(requestId, world()))
    broadcastNow()
    notifyPlayersIfChanged()
    pruneTravelToasts()
  }

  /**
   * Quem chegou sem personagem pediu uma ficha: "Hugo quer jogar com Kael" na
   * caixa "Pedidos", sozinho já em caixa (o mestre pode estar noutra cena, e
   * o jogador está parado esperando). O × vale "Não": a pergunta nunca some
   * sem resposta.
   */
  const askSeatClaim = (claim: SeatClaim) => {
    const toastId = toastSink.push('instrucao', `${claim.playerName} quer jogar com ${claim.tokenName}`, null, {
      actions: [
        { label: 'Aceitar', run: () => answerSeatClaim(claim.requestId, true) },
        { label: 'Não', run: () => answerSeatClaim(claim.requestId, false) },
      ],
      onDismiss: () => answerSeatClaim(claim.requestId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    seatClaimToasts.set(claim.requestId, toastId)
  }

  /**
   * Item que troca de lugar: grava pela store (a cena de fundo quando é lá)
   * ANTES de mandar o "está com você", e o snapshot sai na hora — o pino
   * some para todos que o viam. Sem quem grave, a resposta vira "disse não":
   * "está com você" com a mochila vazia seria mentira. Devolve se gravou.
   *
   * A FICHA RECUSADA PELO LOBBY: o mapa e as mochilas não mudaram, então o
   * gesto não aconteceu. Sai só a recusa (`seNaoGravar`, `naoGravou`), e a
   * troca diz ao mestre que não fechou. Gesto novo de item traz um dos dois.
   */
  const completeItems = (result: HostResult, change: AppliedItems): boolean => {
    const { seNaoGravar, naoGravou } = result
    if (deps.applyItems === undefined) {
      void dispatch({ outbound: seNaoGravar?.() ?? result.outbound.map(({ clientId }) => ({ clientId, msg: { type: 'pin.take.answer', answer: 'denied' } })) })
      return false
    }
    if (deps.applyItems(change) === false && (seNaoGravar !== undefined || naoGravou !== undefined)) {
      void dispatch({ ...naoGravou, outbound: seNaoGravar?.() ?? [] })
      if (naoGravou?.tradeUpdate !== undefined) announceTrade(naoGravou.tradeUpdate)
      return false
    }
    const depois = result.depoisDeGravar?.() ?? []
    void dispatch(depois.length === 0 ? result : { ...result, outbound: [...result.outbound, ...depois] })
    broadcastNow()
    return true
  }

  /** Resposta ao pedido de item: "Deixar" revalida na sessão e grava; "Não" avisa o jogador. */
  const answerItem = (requestId: string, allow: boolean) => {
    const session = lerSessao()
    const toastId = itemToasts.get(requestId)
    itemToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!allow) {
      void dispatch(session.denyItemRequest(requestId))
      return
    }
    const result = session.approveItemRequest(requestId, world())
    if (result.applyItems === undefined) void dispatch(result)
    else completeItems(result, result.applyItems)
  }

  /**
   * "Pegar": uma linha no grupo "Pedidos", a mesma caixa da porta e da
   * passagem. Espera o mestre (o × vale "Não"); "Deixar todos" responde
   * "Deixar" (`emLote`). Sozinho já abre a caixa, como o pedido da porta.
   */
  const askItem = (request: ItemRequest) => {
    const toastId = toastSink.push('instrucao', itemRequestLine(request), null, {
      actions: [
        { label: 'Deixar', run: () => answerItem(request.requestId, true), emLote: true },
        { label: 'Não', run: () => answerItem(request.requestId, false) },
      ],
      onDismiss: () => answerItem(request.requestId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    itemToasts.set(request.requestId, toastId)
  }

  /**
   * TROCA COM NPC (N1, 02/12): "Aceitar" revalida na sessão e grava (o item entra na mochila do NPC: a da cópia
   * com ficha, ou `Token.mochila` sem ficha); "Recusar" leva o motivo escrito no campo (vazio = a frase padrão).
   * Nada sai da mochila do jogador antes do "Aceitar".
   */
  const answerPedidoAoNpc = (requestId: string, aceitar: boolean, motivo: string) => {
    const session = lerSessao()
    const toastId = pedidoAoNpcToasts.get(requestId)
    pedidoAoNpcToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!aceitar) {
      void dispatch(session.recusarPedidoAoNpc(requestId, motivo))
      return
    }
    const result = session.aprovarPedidoAoNpc(requestId, world())
    if (result.applyItems === undefined) void dispatch(result)
    else completeItems(result, result.applyItems)
  }

  /**
   * O pedido ao NPC: uma linha no grupo "Pedidos", sozinha já em caixa (o jogador espera). "Aceitar" e "Recusar"
   * com o campo do motivo (opcional, vai com o "Recusar"); o × vale "Recusar" sem motivo. Sem "Deixar todos":
   * dar item a um NPC é decisão de um em um.
   */
  const askPedidoAoNpc = (pedido: PedidoAoNpc) => {
    const toastId = toastSink.push('instrucao', linhaDoPedidoAoNpc(pedido), null, {
      actions: [
        { label: 'Aceitar', run: () => answerPedidoAoNpc(pedido.requestId, true, '') },
        { label: 'Recusar', run: (motivo) => answerPedidoAoNpc(pedido.requestId, false, motivo ?? '') },
      ],
      onDismiss: () => answerPedidoAoNpc(pedido.requestId, false, ''),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
      resposta: { rotulo: `Motivo, se recusar (opcional; ${pedido.playerName} lê)`, maxLength: TROCA_MOTIVO_MAX },
      ...(pedido.imagem !== undefined ? { imagem: pedido.imagem } : {}),
    })
    pedidoAoNpcToasts.set(pedido.requestId, toastId)
  }

  /**
   * LOJA — resposta ao "Quero": "Vender" revalida na sessão e grava pela
   * store (o estoque cai e a mercadoria vai à mochila, na cena da banca) ANTES
   * de mandar o "está com você", e o snapshot sai na hora: quem vê a banca lê
   * o estoque novo. "Não" só avisa o jogador.
   */
  const answerPurchase = (requestId: string, vender: boolean) => {
    const session = lerSessao()
    const toastId = purchaseToasts.get(requestId)
    purchaseToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!vender || deps.applyItems === undefined) {
      void dispatch(session.denyPurchase(requestId))
      return
    }
    const result = session.approvePurchase(requestId, world())
    if (result.applyItems === undefined) void dispatch(result)
    else completeItems(result, result.applyItems)
  }

  /**
   * LOJA: o "Quero" vira uma linha no grupo "Pedidos", a mesma caixa do
   * "Pegar" e da passagem. Espera o mestre (o × vale "Não"). Sem `emLote`:
   * vender é decisão de uma mercadoria por vez, e "Deixar todos" não vende.
   */
  const askPurchase = (request: PurchaseRequest) => {
    const toastId = toastSink.push('instrucao', purchaseRequestLine(request), null, {
      actions: [
        { label: 'Vender', run: () => answerPurchase(request.requestId, true) },
        { label: 'Não', run: () => answerPurchase(request.requestId, false) },
      ],
      onDismiss: () => answerPurchase(request.requestId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    purchaseToasts.set(request.requestId, toastId)
  }

  /** Tira da tela a linha da oferta `offerId`, se ainda há uma. */
  const dropTradeToast = (offerId: string) => {
    const toastId = tradeToasts.get(offerId)
    tradeToasts.delete(offerId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
  }

  /**
   * MOEDAS E TROCA — "Aceitar" a contraproposta revalida na sessão e grava
   * pela store (mochila e bolsa juntas, na cena da ficha) ANTES de mandar o
   * "Troca feita"; o snapshot sai na hora. "Recusar" só avisa o jogador.
   */
  const answerTradeCounter = (offerId: string, accept: boolean) => {
    const session = lerSessao()
    dropTradeToast(offerId)
    if (session === null) return
    if (!accept || deps.applyItems === undefined) {
      void dispatch(session.refuseTradeCounter(offerId))
      return
    }
    const result = session.acceptTradeCounter(offerId, world())
    if (result.applyItems === undefined) void dispatch(result)
    else if (!completeItems(result, result.applyItems)) return
    if (result.tradeUpdate !== undefined) announceTrade(result.tradeUpdate)
  }

  /** O mestre desiste da oferta que ainda espera o jogador. */
  const cancelTrade = (offerId: string) => {
    const session = lerSessao()
    dropTradeToast(offerId)
    if (session !== null) void dispatch(session.cancelTrade(offerId))
  }

  /**
   * A linha da oferta aberta, no grupo "Pedidos": espera o jogador, e
   * "Desfazer" (ou o ×) a tira dele. Some sozinha quando a troca acaba.
   */
  const showOpenTrade = (offerId: string, line: string) => {
    const toastId = toastSink.push('instrucao', line, null, {
      actions: [{ label: 'Desfazer', run: () => cancelTrade(offerId) }],
      onDismiss: () => cancelTrade(offerId),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    tradeToasts.set(offerId, toastId)
  }

  /**
   * O que o jogador fez com a oferta. A contraproposta espera o mestre
   * ("Aceitar"/"Recusar"; o × vale "Recusar"); o resto é aviso.
   */
  const announceTrade = (update: TradeUpdate) => {
    dropTradeToast(update.offerId)
    if (update.kind !== 'countered') {
      toastSink.push('info', tradeUpdateLine(update))
      return
    }
    const toastId = toastSink.push('instrucao', tradeUpdateLine(update), null, {
      actions: [
        { label: 'Aceitar', run: () => answerTradeCounter(update.offerId, true) },
        { label: 'Recusar', run: () => answerTradeCounter(update.offerId, false) },
      ],
      onDismiss: () => answerTradeCounter(update.offerId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    tradeToasts.set(update.offerId, toastId)
  }

  return { completeItems, askSeatClaim, askItem, askPedidoAoNpc, askPurchase, announceTrade, showOpenTrade }
}
