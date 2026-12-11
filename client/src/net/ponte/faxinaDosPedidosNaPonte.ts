/**
 * A faxina da Caixa do mestre: tira da tela o aviso de todo pedido que já não
 * espera o mestre (passagem, Volto já, bilhete, porta, esconder-se, item,
 * loja, troca, ação no ponto e pedido de ficha) e solta a cabine do embarque
 * que morreu. Saiu do `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type { HostSession } from '../hostSession'

/**
 * O que a faxina lê da ponte. A sessão (`let` do `createHostBridge`) entra
 * como `lerSessao`; os Maps de avisos (`requestId` -> id do toast) são os do
 * `createHostBridge`, que os outros módulos também escrevem.
 */
export interface ContextoDaFaxinaDosPedidos {
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  travelToasts: Map<string, string>
  heldToasts: Map<string, string>
  letterToasts: Map<string, string>
  doorRequestToasts: Map<string, string>
  hideToasts: Map<string, string>
  itemToasts: Map<string, string>
  purchaseToasts: Map<string, string>
  tradeToasts: Map<string, string>
  pointActionToasts: Map<string, string>
  seatClaimToasts: Map<string, string>
  releaseCabine: (requestId: string) => void
}

export function criarFaxinaDosPedidosNaPonte(ctx: ContextoDaFaxinaDosPedidos) {
  const {
    toastSink,
    lerSessao,
    travelToasts,
    heldToasts,
    letterToasts,
    doorRequestToasts,
    hideToasts,
    itemToasts,
    purchaseToasts,
    tradeToasts,
    pointActionToasts,
    seatClaimToasts,
    releaseCabine,
  } = ctx

  /**
   * Tira da tela o aviso de todo pedido que já não espera o mestre: o
   * jogador saiu, foi expulso, a sala fechou. O aviso que sobrasse seria um
   * "Deixar ir" que não leva ninguém a lugar nenhum.
   */
  const pruneTravelToasts = () => {
    const session = lerSessao()
    for (const toasts of [travelToasts, heldToasts]) {
      for (const [requestId, toastId] of toasts) {
        if (session !== null && session.isTravelPending(requestId)) continue
        toasts.delete(requestId)
        toastSink.dismiss(toastId)
        // O pedido morreu: a cabine do embarque (se era) volta a ficar livre.
        releaseCabine(requestId)
      }
    }
    // CORREIO: mesma regra para o bilhete cujo destinatário foi expulso, ou com a sala fechada.
    for (const [letterId, toastId] of letterToasts) {
      if (session !== null && session.isLetterPending(letterId)) continue
      letterToasts.delete(letterId)
      toastSink.dismiss(toastId)
    }
    // Mesma regra para a porta: "Destrancar e abrir" de quem saiu não abre nada.
    for (const [requestId, toastId] of doorRequestToasts) {
      if (session !== null && session.isDoorRequestPending(requestId)) continue
      doorRequestToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para o esconder-se: "Deixar" de quem saiu não esconde nada.
    for (const [requestId, toastId] of hideToasts) {
      if (session !== null && session.isHidePending(requestId)) continue
      hideToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para o item: "Deixar" de quem saiu não entrega nada.
    for (const [requestId, toastId] of itemToasts) {
      if (session !== null && session.isItemRequestPending(requestId)) continue
      itemToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para a loja: "Vender" de quem saiu não vende nada.
    for (const [requestId, toastId] of purchaseToasts) {
      if (session !== null && session.isPurchasePending(requestId)) continue
      purchaseToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para a troca: a oferta de quem caiu ou saiu morreu na sessão.
    for (const [offerId, toastId] of tradeToasts) {
      if (session !== null && session.isTradePending(offerId)) continue
      tradeToasts.delete(offerId)
      toastSink.dismiss(toastId)
    }
    // Mesma regra para a ação no ponto: jogador expulso ou sala fechada não
    // deixa um "Nada aqui" que não chega a ninguém.
    for (const [requestId, toastId] of pointActionToasts) {
      if (session !== null && session.isPointActionPending(requestId)) continue
      pointActionToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // Mesma regra para o pedido de ficha: quem pediu caiu, ganhou ficha pelo
    // painel, ou a ficha foi para outro — o "Aceitar" não daria nada a ninguém.
    for (const [requestId, toastId] of seatClaimToasts) {
      if (session !== null && session.isSeatClaimPending(requestId)) continue
      seatClaimToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
  }

  return { pruneTravelToasts }
}
