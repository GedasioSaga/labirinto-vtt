import { toWorld, allScenes, sceneKey, type HostScene, type HostWorld, type HostMapSource } from './mundoDaSessao'
import { type Outbound, type MasterCall, type PlayerStatus, type CallTarget, type AlvoDaEntrega, type AppliedItems, type MasterChatState } from './tiposDosPedidos'
import { acharItemNoMapa, type ItemNoMapa } from '../../lib/itemNoMapa'
import { MOTIVO_PADRAO_DA_RECUSA, type TrocaPlayerMessage, type EstadoDaTroca, type TrocaResultadoMessage, type TrocaEntregueMessage } from '../protocoloDaTroca'
import { TEXTO_DA_FICHA_RECUSADA } from '../protocolo/fichaRecusada'
import { nomeOuAlguem } from './utilidadesDaSessao'
import { mercadoriaParaEntregar } from '../../lib/loja'
import { pinoComPrecosDeHoje } from '../../regras/loja/precosDeHoje'
import { carriedItemsOf, type ItemChange, type ItemParaDar } from '../../lib/items'
import type { criarBalcaoNaSessao } from './balcaoNaSessao'
import { entregaDaVenda } from './vendaDaBanca'
import { tradeTooBig, cleanTradeTerms, canPay, type TradeAsk } from '../../lib/troca'
import { type TradeProposeRefusal, type HostResult, type TradeUpdate } from './resultadoDaSessao'
import { clampNoteText, type HostMessage, type SeatOption, type SeatClaimState } from '../protocol'
import { MASTER_ROLLER_NAME, type HostDiceRoll, type DiceRequest } from '../../lib/dice'
import { type FimDaEspera } from '../../lib/encontroMarcado'
import { clampTokenActionReply } from '../../lib/tokenActions'
import { type HostSession } from '../contratoDaSessao'
import { type Token } from '../../types/map'
import { type PointActionKind } from '../../lib/pointActions'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import { type OpenCall, type PlayerWait, type PendingItem, type PendingTokenAction, type PendingPurchase, type PendingTrade, type PlayerRecord } from './registrosDaSessao'

// RESPOSTAS DO MESTRE NA SESSÃO: o que o mestre responde aos pedidos dos jogadores.
// Os assentos (seatOptionsUpdates, approveSeatClaim), o item pedido, o pedido ao NPC e a
// entrega dele, a compra, a troca, a chamada, a ação no ponto, o dado do mestre, o
// encontro marcado (expireWaits) e a ação sobre a ficha. Saiu do objeto da sessão em
// hostSession.ts (Fase 3).

export interface ContextoDasRespostasDoMestre {
  /** O item como as jogadoras podem lê-lo agora (`estadoNaSessao.ts`). */
  itemParaElas: ItemParaElas
  lastSeatOptionsSent: Map<string, string>
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  seatOptionsIfChanged: (clientId: string, world: HostWorld) => Outbound[]
  findSeatClaim: (requestId: string) => { playerId: string; tokenId: string } | undefined
  pendingSeatClaims: Map<string, { requestId: string; tokenId: string }>
  players: Map<string, PlayerRecord>
  seatOptionsFor: (world: HostWorld) => SeatOption[]
  seatClaimReply: (clientId: string, state: SeatClaimState) => HostResult
  lerApi: () => HostSession
  lastSeatClaimDeniedAt: Map<string, number>
  now: () => number
  findPendingItem: (requestId: string) => PendingItem | undefined
  pendingItems: Map<string, PendingItem>
  ownership: Record<string, string[]>
  reply: (clientId: string, msg: HostMessage) => HostResult
  takeResult: (clientId: string | null, scene: HostScene, world: HostWorld, alvo: ItemNoMapa, token: Token) => HostResult
  pedidosAoNpc: Map<string, { playerId: string; msg: TrocaPlayerMessage }>
  conferirTrocaComNpc: (playerId: string, msg: TrocaPlayerMessage, world: HostWorld) => string | { scene: HostScene; change: ItemChange; deNome: string; paraNome: string; quem: string; oQue: string; imagem?: string | undefined }
  respostaDaTroca: (clientId: string, reqId: string, estado: EstadoDaTroca, extra: Pick<TrocaResultadoMessage, "oQue" | "quem" | "motivo">) => HostResult
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  autoriaDosItens: (playerId: string) => Pick<AppliedItems, "autoria">
  npcNaCena: (npcTokenId: string, world: HostWorld) => { scene: HostScene; npc: Token } | null
  alvosDaEntrega: (scene: HostScene, npc: Token) => AlvoDaEntrega[]
  mudancaDaEntrega: (npc: Token, para: Token, origem: { de: "mochila"; vagaId: string; quantidade: number } | { de: "acervo"; item: ItemParaDar; quantidade: number } | { de: "moedas"; moedas: number }) => string | { change: ItemChange; verbo: "entregou" | "pagou"; oQue: string; imagem?: string | undefined }
  avisosDaEntrega: (tokenId: string, de: Token | null, verbo: "entregou" | "pagou", oQue: string, imagem: string | undefined) => { clientId: string; msg: TrocaEntregueMessage }[]
  findPendingPurchase: (requestId: string) => PendingPurchase | undefined
  pendingPurchases: Map<string, PendingPurchase>
  randomId: () => string
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  pendingTrades: Map<string, PendingTrade>
  hiddenFromPlayer: (scene: HostScene, tokenId: string) => boolean
  askText: (token: Token | undefined, ask: TradeAsk) => string
  tradeTokenNow: (trade: PendingTrade, world: HostWorld) => { token: Token; scene: HostScene } | null
  closeTradeWith: (trade: PendingTrade, ask: TradeAsk, clientId: string, world: HostWorld) => HostResult & { failed: boolean }
  tradeUpdateOf: (trade: PendingTrade, kind: TradeUpdate['kind'], pedido: string) => TradeUpdate
  openCalls: Map<string, OpenCall>
  masterCallOf: (call: OpenCall) => MasterCall | null
  findOpenCall: (callId: string) => OpenCall | undefined
  tokenTargetOf: (playerId: string, world: HostWorld) => CallTarget | null
  pendingPointActions: Map<string, { playerId: string; action: PointActionKind }>
  newDiceRoll: (request: DiceRequest, from: string) => HostDiceRoll
  diceOutbound: (roll: HostDiceRoll) => Outbound[]
  masterChat: (source: HostMapSource) => MasterChatState
  masterChatSend: HostSession['masterChatSend']
  masterChatDelete: HostSession['masterChatDelete']
  waits: Map<string, PlayerWait>
  findPendingTokenAction: (requestId: string) => PendingTokenAction | undefined
  pendingTokenActions: Map<string, PendingTokenAction>
  tokenActionNotices: (pending: PendingTokenAction, actorName: string) => Outbound[]
  /** O lojista diz de novo o que compra, da mochila de depois da compra (`balcaoNaSessao.ts`). */
  ofertasDeNovo: ReturnType<typeof criarBalcaoNaSessao>['ofertasDeNovo']
  /** O que ela paga entra no caixa da loja, na mesma gravação. */
  noCaixaDaLoja: ReturnType<typeof criarBalcaoNaSessao>['noCaixaDaLoja']
  avancarViewEpoch: () => void
}

export function criarRespostasDoMestreNaSessao(ctx: ContextoDasRespostasDoMestre) {
  const {
    itemParaElas, lastSeatOptionsSent, byClient, statusOf, seatOptionsIfChanged, findSeatClaim, pendingSeatClaims, players, seatOptionsFor,
    seatClaimReply, lerApi, lastSeatClaimDeniedAt, now, findPendingItem, pendingItems, ownership, reply, takeResult, pedidosAoNpc,
    conferirTrocaComNpc, respostaDaTroca, backgroundSceneId, autoriaDosItens, npcNaCena, alvosDaEntrega, mudancaDaEntrega,
    avisosDaEntrega, findPendingPurchase, pendingPurchases, randomId, sceneFor, pendingTrades, hiddenFromPlayer, askText,
    tradeTokenNow, closeTradeWith, tradeUpdateOf, openCalls, masterCallOf, findOpenCall, tokenTargetOf, pendingPointActions,
    newDiceRoll, diceOutbound, masterChat, masterChatSend, masterChatDelete, waits, findPendingTokenAction, pendingTokenActions,
    tokenActionNotices, ofertasDeNovo, noCaixaDaLoja, avancarViewEpoch,
  } = ctx

  const metodosDasRespostas: Pick<HostSession, 'seatOptionsUpdates' | 'approveSeatClaim' | 'denySeatClaim' | 'isSeatClaimPending' | 'approveItemRequest' | 'denyItemRequest' | 'isItemRequestPending' | 'aprovarPedidoAoNpc' | 'recusarPedidoAoNpc' | 'isPedidoAoNpcPending' | 'alvosDaEntregaDoNpc' | 'entregarDoNpc' | 'avisarEntregaDaFicha' | 'approvePurchase' | 'denyPurchase' | 'isPurchasePending' | 'proposeTrade' | 'acceptTradeCounter' | 'refuseTradeCounter' | 'cancelTrade' | 'isTradePending' | 'listCalls' | 'isCallOpen' | 'seeCall' | 'replyCall' | 'callTarget' | 'answerPointAction' | 'isPointActionPending' | 'masterRoll' | 'masterChat' | 'masterChatSend' | 'masterChatDelete' | 'expireWaits' | 'nextWaitDeadline' | 'answerTokenAction' | 'isTokenActionPending'> = {
    seatOptionsUpdates(source) {
      const world = toWorld(source)
      // Conexão que já caiu não recebe mais nada: a chave dela só ocuparia memória.
      for (const clientId of lastSeatOptionsSent.keys()) {
        if (!byClient.has(clientId)) lastSeatOptionsSent.delete(clientId)
      }
      const outbound: Outbound[] = []
      // Jogando, a lista não vale, mas a chave FICA: o jogador guarda a última
      // lista, e é contra ela que a volta à espera compara. Esquecer a chave
      // valia "ele tem a vazia", e quem voltava com a lista vazia ficava com a
      // velha na tela, fichas já de outros inclusive.
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) === 'waiting') outbound.push(...seatOptionsIfChanged(clientId, world))
      }
      return { outbound }
    },

    approveSeatClaim(requestId, source) {
      const claim = findSeatClaim(requestId)
      if (claim === undefined) return { outbound: [] }
      pendingSeatClaims.delete(claim.playerId)
      const clientId = players.get(claim.playerId)?.clientId ?? null // null = saiu: não há a quem dar
      if (clientId === null) return { outbound: [] }
      // Revalida contra AGORA: o mestre pode ter desmarcado a ficha, dado a outro ou apagado.
      const stillFree = statusOf(claim.playerId) === 'waiting' && seatOptionsFor(toWorld(source)).some((option) => option.tokenId === claim.tokenId)
      if (!stillFree) return seatClaimReply(clientId, 'unavailable')
      return lerApi().assignToken(claim.playerId, claim.tokenId)
    },

    denySeatClaim(requestId) {
      const claim = findSeatClaim(requestId)
      if (claim === undefined) return { outbound: [] }
      pendingSeatClaims.delete(claim.playerId)
      lastSeatClaimDeniedAt.set(claim.playerId, now())
      const clientId = players.get(claim.playerId)?.clientId ?? null // null = saiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : seatClaimReply(clientId, 'denied')
    },

    isSeatClaimPending(requestId) {
      return findSeatClaim(requestId) !== undefined
    },

    approveItemRequest(requestId, source) {
      const pending = findPendingItem(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingItems.delete(pending.playerId)
      const record = players.get(pending.playerId)
      // Saiu da sala enquanto o mestre decidia: a chave fica no chão.
      if (record === undefined || record.clientId === null) return { outbound: [] }
      const world = toWorld(source)
      const scene = allScenes(world).find((s) => sceneKey(s) === pending.mapId)
      // O item de AGORA no mapa do mestre (pino ou chão): o mestre pode tê-lo
      // mudado, trocado de forma ou tirado enquanto decidia.
      const alvo = scene === undefined ? null : acharItemNoMapa(scene.map, pending.pinId)
      const token = scene?.map.tokens.find((t) => t.id === pending.tokenId)
      // A ficha tem de continuar sendo dele: o mestre pode tê-la dado a outro.
      const stillHis = (ownership[pending.playerId] ?? []).includes(pending.tokenId)
      if (scene === undefined || alvo === null || token === undefined || !stillHis) {
        return reply(record.clientId, { type: 'pin.take.rejected', reason: 'unavailable' })
      }
      return takeResult(record.clientId, scene, world, alvo, token)
    },

    denyItemRequest(requestId) {
      const pending = findPendingItem(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingItems.delete(pending.playerId)
      const clientId = players.get(pending.playerId)?.clientId ?? null // null = saiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'pin.take.answer', answer: 'denied' })
    },

    isItemRequestPending(requestId) {
      return findPendingItem(requestId) !== undefined
    },

    aprovarPedidoAoNpc(requestId, source) {
      const pendente = pedidosAoNpc.get(requestId)
      if (pendente === undefined) return { outbound: [] }
      pedidosAoNpc.delete(requestId)
      const clientId = players.get(pendente.playerId)?.clientId ?? null
      // Saiu da sala enquanto o mestre decidia: nada sai da mochila dele.
      if (clientId === null || statusOf(pendente.playerId) !== 'playing') return { outbound: [] }
      const world = toWorld(source)
      // O mundo de AGORA: ele pode ter se afastado, o item pode ter saído, a batalha pode ter ligado.
      const conferido = conferirTrocaComNpc(pendente.playerId, pendente.msg, world)
      if (typeof conferido === 'string') return respostaDaTroca(clientId, pendente.msg.reqId, 'invalido', { motivo: `Não deu: ${conferido}` })
      return {
        ...respostaDaTroca(clientId, pendente.msg.reqId, 'aceito', { oQue: conferido.oQue, quem: conferido.quem }),
        applyItems: { ...backgroundSceneId(conferido.scene, world), ...conferido.change, ...autoriaDosItens(pendente.playerId) },
        naoGravou: respostaDaTroca(clientId, pendente.msg.reqId, 'invalido', { motivo: TEXTO_DA_FICHA_RECUSADA }),
      }
    },

    recusarPedidoAoNpc(requestId, motivo) {
      const pendente = pedidosAoNpc.get(requestId)
      if (pendente === undefined) return { outbound: [] }
      pedidosAoNpc.delete(requestId)
      const clientId = players.get(pendente.playerId)?.clientId ?? null
      if (clientId === null) return { outbound: [] }
      return respostaDaTroca(clientId, pendente.msg.reqId, 'recusado', { motivo: motivo.trim() || MOTIVO_PADRAO_DA_RECUSA })
    },

    isPedidoAoNpcPending(requestId) {
      return pedidosAoNpc.has(requestId)
    },

    alvosDaEntregaDoNpc(npcTokenId, source) {
      const achado = npcNaCena(npcTokenId, toWorld(source))
      return achado === null ? [] : alvosDaEntrega(achado.scene, achado.npc)
    },

    entregarDoNpc(entrega, source) {
      const world = toWorld(source)
      const achado = npcNaCena(entrega.npcTokenId, world)
      if (achado === null) return { outbound: [], recusa: 'Este token já não é um NPC no mapa.' }
      const { scene, npc } = achado
      const para = scene.map.tokens.find((t) => t.id === entrega.paraTokenId)
      if (para === undefined || !alvosDaEntrega(scene, npc).some((alvo) => alvo.tokenId === para.id)) {
        return { outbound: [], recusa: `Encoste a ficha do jogador em ${nomeOuAlguem(npc.name)} para entregar.` }
      }
      const feito = mudancaDaEntrega(npc, para, entrega.origem)
      if (typeof feito === 'string') return { outbound: [], recusa: feito }
      return {
        outbound: [],
        applyItems: { ...backgroundSceneId(scene, world), ...feito.change },
        avisosDaEntrega: avisosDaEntrega(para.id, npc, feito.verbo, feito.oQue, feito.imagem),
      }
    },

    avisarEntregaDaFicha(aviso, source) {
      const cenas = allScenes(toWorld(source))
      const de = cenas.flatMap((scene) => scene.map.tokens).find((t) => t.characterId === aviso.dePersonagemId) ?? null
      const fichas = cenas.flatMap((scene) => scene.map.tokens).filter((t) => t.characterId === aviso.paraPersonagemId)
      // A mesma ficha em duas cenas, ou dois tokens do mesmo personagem: um aviso só por conexão.
      const porConexao = new Map(fichas.flatMap((t) => avisosDaEntrega(t.id, de, 'entregou', aviso.oQue, aviso.imagem)).map((envio) => [envio.clientId, envio]))
      return { outbound: [], avisosDaEntrega: [...porConexao.values()] }
    },

    approvePurchase(requestId, source) {
      const pending = findPendingPurchase(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingPurchases.delete(pending.playerId)
      const record = players.get(pending.playerId)
      // Saiu da sala enquanto o mestre decidia: nada é vendido.
      if (record === undefined || record.clientId === null) return { outbound: [] }
      const world = toWorld(source)
      const scene = allScenes(world).find((s) => sceneKey(s) === pending.mapId)
      const pin = scene?.map.pins.find((p) => p.id === pending.pinId)
      // O que o MESTRE tem agora: ele pode ter mexido no estoque ou tirado a mercadoria.
      const item = pin === undefined ? null : mercadoriaParaEntregar(pinoComPrecosDeHoje(pin), pending.itemId)
      const token = scene?.map.tokens.find((t) => t.id === pending.tokenId)
      // A ficha tem de continuar sendo dele: o mestre pode tê-la dado a outro.
      const stillHis = (ownership[pending.playerId] ?? []).includes(pending.tokenId)
      if (scene === undefined || pin === undefined || item === null || token === undefined || !stillHis) {
        return reply(record.clientId, { type: 'pin.buy.rejected', reason: 'unavailable' })
      }
      // Fase 5: a do Acervo chega inteira e o preço sai da bolsa NA MESMA mudança; a conta é a do lojista que vende sozinho.
      const entrega = entregaDaVenda(pin.id, item, token, randomId(), itemParaElas)
      if (typeof entrega === 'string') return reply(record.clientId, { type: 'pin.buy.rejected', reason: entrega })
      const { clientId } = record
      return {
        outbound: [{ clientId, msg: { type: 'pin.buy.answer', answer: 'sold', nome: entrega.nome } }, ...ofertasDeNovo(scene.map, pin, token, entrega.change).map((msg) => ({ clientId, msg }))],
        applyItems: { ...backgroundSceneId(scene, world), ...(noCaixaDaLoja(scene.map, pin, entrega.pagou, entrega.change) ?? entrega.change) },
        seNaoGravar: () => [{ clientId, msg: { type: 'pin.buy.rejected', reason: 'unavailable', fichaRecusada: true } }],
      }
    },

    denyPurchase(requestId) {
      const pending = findPendingPurchase(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingPurchases.delete(pending.playerId)
      const clientId = players.get(pending.playerId)?.clientId ?? null // null = saiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'pin.buy.answer', answer: 'denied' })
    },

    isPurchasePending(requestId) {
      return findPendingPurchase(requestId) !== undefined
    },

    proposeTrade(playerId, tokenId, proposal, source) {
      const refuse = (refusal: TradeProposeRefusal): HostResult & { offerId: null; refusal: TradeProposeRefusal } => ({ outbound: [], offerId: null, refusal })
      if (!(ownership[playerId] ?? []).includes(tokenId)) return refuse('unavailable')
      // Grande demais tem motivo próprio: "a ficha mudou" mandaria o mestre tentar de novo à toa.
      if (tradeTooBig(proposal)) return refuse('too_many')
      const terms = cleanTradeTerms(proposal)
      if (terms === null) return refuse('unavailable')
      const record = players.get(playerId)
      const world = toWorld(source)
      // Fora do ar ou sem mapa, a tela dele não teria onde abrir o cartão.
      if (record === undefined || record.clientId === null || statusOf(playerId) !== 'playing' || sceneFor(playerId, world) === null) return refuse('offline')
      if ([...pendingTrades.values()].some((trade) => trade.playerId === playerId)) return refuse('pending')
      const scene = allScenes(world).find((s) => s.map.tokens.some((t) => t.id === tokenId))
      const token = scene?.map.tokens.find((t) => t.id === tokenId)
      if (scene === undefined || token === undefined) return refuse('unavailable')
      if (hiddenFromPlayer(scene, tokenId)) return refuse('hidden')
      if (!canPay(token, terms.peco)) return refuse('short')
      const offerId = randomId()
      pendingTrades.set(offerId, { offerId, playerId, tokenId, mapId: sceneKey(scene), terms })
      // O que se pede vai com o NOME que ele lê na própria mochila; o resto da mochila, não.
      const mochila = carriedItemsOf(token)
      const itens = terms.peco.itemIds.flatMap((id) => mochila.filter((item) => item.id === id).map((item) => ({ id: item.id, nome: item.nome })))
      return {
        outbound: [
          {
            clientId: record.clientId,
            msg: { type: 'trade.offer', offerId, tokenId, de: terms.de, dou: { itens: [...terms.dou.itens], moedas: terms.dou.moedas }, peco: { itens, moedas: terms.peco.moedas } },
          },
        ],
        offerId,
      }
    },

    acceptTradeCounter(offerId, source) {
      const trade = pendingTrades.get(offerId)
      if (trade === undefined || trade.counter === undefined) return { outbound: [] }
      const clientId = players.get(trade.playerId)?.clientId ?? null
      // Caiu enquanto o mestre decidia: a oferta morre, nada troca de mão.
      if (clientId === null) {
        pendingTrades.delete(offerId)
        return { outbound: [] }
      }
      const world = toWorld(source)
      const pedido = askText(tradeTokenNow(trade, world)?.token, trade.counter)
      const { failed, ...result } = closeTradeWith(trade, trade.counter, clientId, world)
      return failed ? { ...result, tradeUpdate: tradeUpdateOf(trade, 'failed', pedido) } : result
    },

    refuseTradeCounter(offerId) {
      const trade = pendingTrades.get(offerId)
      if (trade === undefined || trade.counter === undefined) return { outbound: [] }
      pendingTrades.delete(offerId)
      const clientId = players.get(trade.playerId)?.clientId ?? null
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'trade.closed', offerId, result: 'refused' })
    },

    cancelTrade(offerId) {
      const trade = pendingTrades.get(offerId)
      if (trade === undefined) return { outbound: [] }
      pendingTrades.delete(offerId)
      const clientId = players.get(trade.playerId)?.clientId ?? null
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'trade.closed', offerId, result: 'cancelled' })
    },

    isTradePending(offerId) {
      return pendingTrades.has(offerId)
    },

    listCalls() {
      // Urgente no topo; dentro de cada faixa, quem chamou primeiro vem primeiro.
      const ordered = [...openCalls.values()].sort((a, b) => Number(b.reason === 'urgente') - Number(a.reason === 'urgente') || a.seq - b.seq)
      return ordered.map(masterCallOf).filter((call): call is MasterCall => call !== null)
    },

    isCallOpen(callId) {
      return findOpenCall(callId) !== undefined
    },

    seeCall(callId) {
      const call = findOpenCall(callId)
      if (call === undefined) return { outbound: [] }
      openCalls.delete(call.playerId)
      const clientId = players.get(call.playerId)?.clientId ?? null // null = caiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'call.state', state: 'seen' })
    },

    replyCall(callId, text) {
      const call = findOpenCall(callId)
      if (call === undefined) return { outbound: [] }
      const clamped = clampNoteText(text.trim())
      if (clamped.length === 0) return { outbound: [] }
      openCalls.delete(call.playerId)
      const clientId = players.get(call.playerId)?.clientId ?? null // null = caiu: a resposta não tem para onde ir
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'call.reply', id: randomId(), text: clamped })
    },

    callTarget(callId, source) {
      const call = findOpenCall(callId)
      if (call === undefined) return null
      return tokenTargetOf(call.playerId, toWorld(source))
    },

    answerPointAction(requestId, answer) {
      const pending = pendingPointActions.get(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingPointActions.delete(requestId)
      const clientId = players.get(pending.playerId)?.clientId ?? null // null = sem conexão agora: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'point.action.answer', action: pending.action, answer })
    },

    isPointActionPending(requestId) {
      return pendingPointActions.has(requestId)
    },

    masterRoll(request, hidden) {
      const rolled = newDiceRoll(request, MASTER_ROLLER_NAME)
      const roll: HostDiceRoll = hidden ? { ...rolled, master: true, hidden: true } : { ...rolled, master: true }
      return { outbound: diceOutbound(roll), diceRoll: roll }
    },

    masterChat,
    masterChatSend,
    masterChatDelete,

    expireWaits() {
      const at = now()
      const outbound: Outbound[] = []
      let ended = false
      for (const [playerId, wait] of waits) {
        if (at < wait.until) continue
        waits.delete(playerId)
        ended = true
        const clientId = players.get(playerId)?.clientId ?? null // null = caiu: ao voltar, a espera já não está lá
        const fim: FimDaEspera = wait.who === undefined ? { reason: 'expired' } : { reason: 'expired', who: wait.who }
        if (clientId !== null) outbound.push({ clientId, msg: { type: 'wait.ended', ...fim } })
      }
      if (!ended) return { outbound }
      // A marca sai do recorte de TODOS: o broadcast que o integrador refaz não pode pular ninguém.
      avancarViewEpoch()
      return { outbound, waitsChanged: true }
    },

    nextWaitDeadline() {
      let next: number | null = null
      for (const wait of waits.values()) {
        if (next === null || wait.until < next) next = wait.until
      }
      return next
    },

    answerTokenAction(requestId, accepted, text = '') {
      const pending = findPendingTokenAction(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingTokenActions.delete(pending.playerId)
      const actor = players.get(pending.playerId)
      // O aviso ao dono da ficha-alvo sai mesmo com quem pediu fora do ar: o mestre deixou, a ação aconteceu.
      const notices = accepted && actor !== undefined ? tokenActionNotices(pending, actor.name) : []
      const clientId = actor?.clientId ?? null // null = saiu: não há a quem responder
      if (clientId === null) return { outbound: notices }
      const said = clampTokenActionReply(text)
      const answer: HostMessage =
        said === '' ? { type: 'token.action.answer', reqId: pending.reqId, accepted } : { type: 'token.action.answer', reqId: pending.reqId, accepted, reply: said }
      return { outbound: [{ clientId, msg: answer }, ...notices] }
    },

    isTokenActionPending(requestId) {
      return findPendingTokenAction(requestId) !== undefined
    },
  }

  return { metodosDasRespostas }
}
