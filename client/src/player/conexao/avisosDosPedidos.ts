/** O livro de regras chegando, e os avisos e esperas dos pedidos: compra, troca, chamado, ação no ponto, alavanca e ruído. Saiu da closure de `createPlayerConnection`. */
import type { Token } from '../../types/map'
import { parseHostTradeMessage, isCallReason, type PointActionReply } from '../../net/protocol'
import { lerPacoteDoLivro, parseLivroParte, receberParte, type ChegadaDoLivro } from '../../net/protocoloDoLivro'
import { POINT_NOTICE_TTL_MS, type PointActionKind, type PointNotice } from '../../lib/pointActions'
import { NOISE_CUE_TTL_MS } from '../../lib/noise'
import type { TradeOfferState, CompraPhase, CompraNotice, LeverPhase } from './itensETrocas'
import type { PlayerState } from './estado'
import { COMPRA_NOTICE_TTL_MS, TRADE_CLOSED_TTL_MS, LEVER_NOTICE_TTL_MS, CALL_NOTICE_TTL_MS } from './prazos'

/** O que criarAvisosDosPedidos usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDosAvisosDosPedidos {
  readonly state: PlayerState
  nextNoticeId: number
  readonly clearDoorNotice: () => void
  readonly forgetHideWaiting: () => Partial<PlayerState>
  readonly clearTravelTimer: () => void
  readonly clearTokenAction: () => void
  readonly clearItemTimer: () => void
  chegadaDoLivro: ChegadaDoLivro | null
  livroTimer: ReturnType<typeof setTimeout> | null
  waitingPointActions: PointActionKind[]
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarAvisosDosPedidos(ctx: ContextoDosAvisosDosPedidos) {
  function clearLivroTimer(): void {
    if (ctx.livroTimer !== null) clearTimeout(ctx.livroTimer)
    ctx.livroTimer = null
  }

  /** O pedido no ar acabou sem livro. Sem pedido no ar, nada muda (o livro pronto continua). */
  function falharLivro(): void {
    if (ctx.chegadaDoLivro === null) return
    ctx.chegadaDoLivro = null
    clearLivroTimer()
    ctx.setState({ livroDeRegras: { estado: 'falhou' } })
  }

  /** `livro.parte`: mais uma parte do pedido no ar; com todas, o livro lido pelos leitores do arquivo de sistema. */
  function receberParteDoLivro(data: unknown): void {
    const msg = parseLivroParte(data)
    if (msg === null || ctx.chegadaDoLivro === null) return
    const passo = receberParte(ctx.chegadaDoLivro, msg)
    if (passo.tipo === 'alheia') return
    if (passo.tipo === 'faltando') {
      ctx.chegadaDoLivro = passo.chegada
      return
    }
    if (passo.tipo === 'torto') {
      falharLivro()
      return
    }
    ctx.chegadaDoLivro = null
    clearLivroTimer()
    const sistema = ctx.state.sistemaDeRpg
    const lido = sistema === undefined || sistema === null ? null : lerPacoteDoLivro(passo.texto, sistema)
    ctx.setState({ livroDeRegras: lido === null || sistema === undefined || sistema === null ? { estado: 'falhou' } : { estado: 'pronto', sistemaId: sistema.id, ...lido } })
  }

  let compraTimer: ReturnType<typeof setTimeout> | null = null

  function clearCompraTimer(): void {
    if (compraTimer !== null) clearTimeout(compraTimer)
    compraTimer = null
  }

  /** LOJA: aviso do "Quero". O enviado espera o mestre; a resposta e a recusa somem sozinhas. */
  function showCompra(compra: CompraNotice): void {
    clearCompraTimer()
    ctx.setState({ compra })
    if (compra.phase === 'sent') return
    compraTimer = setTimeout(() => {
      compraTimer = null
      ctx.setState({ compra: undefined })
    }, COMPRA_NOTICE_TTL_MS)
  }

  /** A resposta do host ou do mestre ao "Quero" que está no ar; sem pedido no ar, nada muda. */
  function answerCompra(phase: Exclude<CompraPhase, 'sent'>, nome?: string): void {
    const atual = ctx.state.compra
    if (atual === undefined || atual.phase !== 'sent') return
    showCompra({ ...atual, id: ctx.nextNoticeId++, phase, nome: nome ?? atual.nome })
  }

  let tradeTimer: ReturnType<typeof setTimeout> | null = null

  function clearTradeTimer(): void {
    if (tradeTimer !== null) clearTimeout(tradeTimer)
    tradeTimer = null
  }

  /** MOEDAS E TROCA: o cartão na fase nova. Troca que acabou some sozinha; a aberta espera. */
  function showTrade(troca: TradeOfferState): void {
    clearTradeTimer()
    ctx.setState({ troca })
    if (troca.phase === 'open' || troca.phase === 'answered' || troca.phase === 'countered') return
    tradeTimer = setTimeout(() => {
      tradeTimer = null
      ctx.setState({ troca: undefined })
    }, TRADE_CLOSED_TTL_MS)
  }

  /** O cartão fora da tela (queda, sem ficha, sala fechada): a oferta morreu no host junto. */
  function forgetTrade(): void {
    clearTradeTimer()
    if (ctx.state.troca !== undefined) ctx.setState({ troca: undefined })
  }

  /** A mensagem da troca que chegou do host, já validada. Fim de OUTRA oferta não mexe no cartão. */
  function receiveTrade(data: unknown): void {
    if (ctx.state.status !== 'playing') return
    const msg = parseHostTradeMessage(data)
    if (msg === null) return
    if (msg.type === 'trade.offer') {
      const { type: _type, ...offer } = msg
      showTrade({ ...offer, id: ctx.nextNoticeId++, phase: 'open' })
      return
    }
    const atual = ctx.state.troca
    if (atual === undefined || atual.offerId !== msg.offerId) return
    showTrade({ ...atual, id: ctx.nextNoticeId++, phase: msg.fichaRecusada === true ? 'ficha_recusada' : msg.result })
  }

  /** As fichas dele no mapa que ele tem agora. */
  function ownTokensNow(): Token[] {
    const own = ctx.state.ownTokens ?? []
    return (ctx.state.map?.tokens ?? []).filter((t) => own.includes(t.id))
  }

  let callTimer: ReturnType<typeof setTimeout> | null = null

  function clearCallTimer(): void {
    if (callTimer !== null) clearTimeout(callTimer)
    callTimer = null
  }

  /** "O mestre viu" / "Espere um instante": ficam no lugar da mão e somem sozinhos. */
  function showCallAnswer(phase: 'seen' | 'too_soon'): void {
    clearCallTimer()
    ctx.setState({ call: { id: ctx.nextNoticeId++, phase } })
    callTimer = setTimeout(() => {
      callTimer = null
      ctx.setState({ call: undefined })
    }, CALL_NOTICE_TTL_MS)
  }

  /** `call.state` do mestre. Fora do jogo não há mão na tela. */
  function handleCallState(data: Record<string, unknown>): void {
    if (ctx.state.status !== 'playing') return
    if (data.state === 'waiting' && isCallReason(data.reason)) {
      // O "waiting" só confirma a mão acesa aqui; mesmo `id`, nada reanima na tela.
      // Mão já baixada: é a confirmação atrasada de um chamado que o mestre
      // apagou no `call.lower` — reacender deixaria "Esperando o mestre" para
      // sempre, sem linha nenhuma na fila do mestre.
      if (ctx.state.call?.phase !== 'waiting') return
      clearCallTimer()
      ctx.setState({ call: { id: ctx.state.call.id, phase: 'waiting', reason: data.reason } })
      return
    }
    if (data.state === 'seen' || data.state === 'too_soon') showCallAnswer(data.state)
  }

  let pointNoticeTimer: ReturnType<typeof setTimeout> | null = null

  function clearPointNoticeTimer(): void {
    if (pointNoticeTimer !== null) clearTimeout(pointNoticeTimer)
    pointNoticeTimer = null
  }

  /** Esquece os pedidos junto com o aviso (lobby, sala fechada, reconexão). */
  function forgetPointActions(): void {
    clearPointNoticeTimer()
    ctx.waitingPointActions = []
  }

  /**
   * Tira da tela a espera de todo pedido ainda sem resposta (passagem, porta,
   * ação no ponto, mão, ação na ficha, item, e o que ia a um colega: pista,
   * mapa, caminho, carta). O mestre os esqueceu, e enquanto esperam eles travam
   * o pedido seguinte. Respostas já na tela ficam: elas somem sozinhas.
   */
  function forgetWaitingRequests(): void {
    const travelWaiting = ctx.state.travel?.phase === 'waiting'
    if (travelWaiting) ctx.clearTravelTimer()
    const doorSent = ctx.state.doorRequest?.phase === 'sent'
    if (doorSent) ctx.clearDoorNotice()
    const callWaiting = ctx.state.call?.phase === 'waiting'
    if (callWaiting) clearCallTimer()
    const pointWaiting = ctx.state.pointNotice?.phase === 'waiting'
    ctx.waitingPointActions = []
    const actionWaiting = ctx.state.tokenAction?.phase === 'waiting'
    if (actionWaiting) ctx.clearTokenAction()
    const itemWaiting = ctx.state.item?.phase === 'sent' || ctx.state.item?.phase === 'npc_pedido'
    if (itemWaiting) ctx.clearItemTimer()
    ctx.setState({
      ...ctx.forgetHideWaiting(),
      ...(travelWaiting ? { travel: undefined } : {}),
      ...(doorSent ? { doorRequest: undefined } : {}),
      ...(callWaiting ? { call: undefined } : {}),
      ...(pointWaiting ? { pointNotice: undefined } : {}),
      ...(actionWaiting ? { tokenAction: undefined } : {}),
      ...(itemWaiting ? { item: undefined } : {}),
      ...(ctx.state.cluePeers?.phase === 'loading' ? { cluePeers: undefined } : {}),
      ...(ctx.state.clueShow?.phase === 'sending' ? { clueShow: undefined } : {}),
      ...(ctx.state.mapPeers?.phase === 'loading' ? { mapPeers: undefined } : {}),
      ...(ctx.state.mapShare?.phase === 'sending' ? { mapShare: undefined } : {}),
      ...(ctx.state.routePeers?.phase === 'loading' ? { routePeers: undefined } : {}),
      ...(ctx.state.routeShow?.phase === 'sending' ? { routeShow: undefined } : {}),
      ...(ctx.state.letterPeers?.phase === 'loading' ? { letterPeers: undefined } : {}),
      ...(ctx.state.letterSend?.phase === 'sending' ? { letterSend: undefined } : {}),
    })
  }

  /** A espera de tudo o que sobrou, ou nada quando não sobrou pedido. */
  function waitingPointNotice(): PointNotice | undefined {
    const [first, ...rest] = ctx.waitingPointActions
    return first === undefined ? undefined : { id: ctx.nextNoticeId++, phase: 'waiting', actions: [first, ...rest] }
  }

  /** A espera fica até a resposta; resposta e recusa somem sozinhas e devolvem a espera do que sobrou. */
  function showPointNotice(notice: PointNotice | undefined): void {
    clearPointNoticeTimer()
    ctx.setState({ pointNotice: notice })
    if (notice === undefined || notice.phase === 'waiting') return
    pointNoticeTimer = setTimeout(() => {
      pointNoticeTimer = null
      ctx.setState({ pointNotice: waitingPointNotice() })
    }, POINT_NOTICE_TTL_MS)
  }

  /**
   * Tira da espera o pedido que a mensagem do host fechou. A resposta diz a
   * ação: sai a mais antiga dela (duas iguais não se distinguem na tela). A
   * recusa não diz, mas o host recusa na hora e na ordem em que recebe — é o
   * pedido mais novo ainda sem destino.
   */
  function settlePointAction(reply: PointActionReply): void {
    if (reply.type === 'point.action.rejected') {
      ctx.waitingPointActions = ctx.waitingPointActions.slice(0, -1)
      return
    }
    const index = ctx.waitingPointActions.indexOf(reply.action)
    if (index !== -1) ctx.waitingPointActions = ctx.waitingPointActions.filter((_, i) => i !== index)
  }

  let leverTimer: ReturnType<typeof setTimeout> | null = null

  function clearLeverTimer(): void {
    if (leverTimer !== null) clearTimeout(leverTimer)
    leverTimer = null
  }

  // A resposta do host é a mesma para o pino e para os objetos: quem sabe o que ela acionou por último é a página.
  let acionado: string | null = null

  /** O objeto que ela acaba de acionar; `null` = o pino Alavanca. */
  function lembrarAcionado(propId: string | null): void {
    acionado = propId
  }

  /** Aviso da alavanca: aparece e some sozinho. */
  function showLeverNotice(phase: LeverPhase, frase?: string): void {
    clearLeverTimer()
    const objeto = acionado === null ? undefined : ctx.state.map?.props.find((prop) => prop.id === acionado)?.mobilia
    ctx.setState({ lever: { id: ctx.nextNoticeId++, phase, ...(frase === undefined ? {} : { frase }), ...(objeto === undefined ? {} : { objeto }) } })
    leverTimer = setTimeout(() => {
      leverTimer = null
      ctx.setState({ lever: undefined })
    }, LEVER_NOTICE_TTL_MS)
  }

  let noiseTimer: ReturnType<typeof setTimeout> | null = null

  function clearNoiseTimer(): void {
    if (noiseTimer !== null) clearTimeout(noiseTimer)
    noiseTimer = null
  }

  /** Mostra o ruído e agenda a saída. O prazo é do ruído mais novo: o de antes não apaga este. */
  function showNoise(noise: NonNullable<PlayerState['noise']>): void {
    clearNoiseTimer()
    ctx.setState({ noise })
    noiseTimer = setTimeout(() => {
      noiseTimer = null
      ctx.setState({ noise: undefined })
    }, NOISE_CUE_TTL_MS)
  }

  return {
    clearLivroTimer,
    falharLivro,
    receberParteDoLivro,
    clearCompraTimer,
    showCompra,
    answerCompra,
    showTrade,
    forgetTrade,
    receiveTrade,
    ownTokensNow,
    clearCallTimer,
    handleCallState,
    forgetPointActions,
    forgetWaitingRequests,
    waitingPointNotice,
    showPointNotice,
    settlePointAction,
    clearLeverTimer,
    showLeverNotice,
    lembrarAcionado,
    clearNoiseTimer,
    showNoise,
  }
}
