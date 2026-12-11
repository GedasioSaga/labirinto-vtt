import { type PendingTravel, type PendingTokenAction, type PendingBarDispute, type ValidTravel, type OpenCall, type PlayerRecord, type TravelCheck } from './registrosDaSessao'
import { type HostWorld, allScenes, type HostScene } from './mundoDaSessao'
import { type CallTarget, type TokenActionRequest, type Outbound, type MasterCall, type PlayerStatus } from './tiposDosPedidos'
import { type TokenActionRequestMessage, type CallRaiseMessage, type SeatClaimMessage, chatSendReqIdOf, type HostMessage, type SeatClaimState, type SeatOption } from '../protocol'
import { type HostResult } from './resultadoDaSessao'
import { type TokenActionRejection, distanceInCells } from '../../lib/tokenActions'
import { TOKEN_ACTION_MIN_INTERVAL_MS, CALL_MIN_INTERVAL_MS, SEAT_CLAIM_MIN_INTERVAL_MS } from './limitesDaSessao'
import { filterMapForPlayer, fichasNaCamadaDoJogador } from '../../lib/fogFilter'
import { type Companion, companionsNear } from '../../lib/travelTogether'
import { podeAcompanhar } from '../../lib/congelar'
import { vehicleCarrying } from '../../lib/vehicle'
import { type PlayerMemory } from '../memoriaNoHost'
import { type MapData, type Token } from '../../types/map'

// CHAMADAS E PEDIDOS NA SESSÃO: os pedidos no ar e a chamada ao mestre.
// Achar o pedido de viagem, de ação na ficha e de barra (findPending*), a ação sobre a
// ficha (token.action), quem vai junto na viagem (companionsOf), a chamada ao mestre
// (call.raise, call.lower), o pedido de assento e a recusa da mensagem torta.
// Saiu do closure de hostSession.ts (Fase 3).

export interface ContextoDasChamadasEPedidos {
  pendingTravels: Map<string, PendingTravel>
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  ownership: Record<string, string[]>
  byClient: Map<string, string>
  reply: (clientId: string, msg: HostMessage) => HostResult
  players: Map<string, PlayerRecord>
  statusOf: (playerId: string) => PlayerStatus
  now: () => number
  lastTokenActionAt: Map<string, number>
  pendingTokenActions: Map<string, PendingTokenAction>
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  pinAudiences: Map<string, Set<string>>
  randomId: () => string
  pendingBarDisputes: Map<string, PendingBarDispute>
  lastTravelRequestByPlayer: Map<string, number>
  lastPeekAt: Map<string, number>
  lastTravelRequestAt: Map<string, number>
  validTravel: (playerId: string, pinId: string, exitId: string, world: HostWorld, withKey?: boolean, passaCadeado?: boolean, tokenIds?: readonly string[] | undefined, chosenReach?: number | undefined) => TravelCheck
  doPisoDe: (lead: Token, map: MapData, tokens: readonly Token[]) => Token[]
  openCalls: Map<string, OpenCall>
  lastCallAt: Map<string, number>
  avancarCallSeq: () => void
  lerCallSeq: () => number
  seatClaimReply: (clientId: string, state: SeatClaimState) => HostResult
  pendingSeatClaims: Map<string, { requestId: string; tokenId: string }>
  lastSeatClaimDeniedAt: Map<string, number>
  seatOptionsFor: (world: HostWorld) => SeatOption[]
}

export function criarChamadasEPedidosNaSessao(ctx: ContextoDasChamadasEPedidos) {
  const {
    pendingTravels, sceneFor, ownership, byClient, reply, players, statusOf, now, lastTokenActionAt, pendingTokenActions,
    memoryFor, tokenRadiusIn, pinAudiences, randomId, pendingBarDisputes, lastTravelRequestByPlayer, lastPeekAt,
    lastTravelRequestAt, validTravel, doPisoDe, openCalls, lastCallAt, avancarCallSeq, lerCallSeq, seatClaimReply,
    pendingSeatClaims, lastSeatClaimDeniedAt, seatOptionsFor,
  } = ctx

  const findPendingTravel = (requestId: string): PendingTravel | undefined =>
    [...pendingTravels.values()].find((pending) => pending.requestId === requestId)

  /** A cena e a ficha de `playerId` agora: aonde o "Ir lá" do chamado e o "Ver" do pedido levam o editor. */
  const tokenTargetOf = (playerId: string, world: HostWorld): CallTarget | null => {
    const scene = sceneFor(playerId, world)
    if (scene === null) return null
    const owned = new Set(ownership[playerId] ?? [])
    const token = scene.map.tokens.find((t) => owned.has(t.id))
    return token === undefined ? null : { sceneId: scene.sceneId, x: token.x, y: token.y }
  }

  /**
   * AGIR SOBRE UMA FICHA. Autoridade é aqui, no molde do pedido de passagem:
   * a ficha precisa estar no recorte que o jogador vê AGORA na cena dele
   * (`filterMapForPlayer`: névoa, parede, zona oculta, ficha escondida pelo
   * mestre, outra cena) e não ser dele, e ele precisa ter ficha nesta cena.
   * Qualquer falha responde o mesmo `unavailable` — um id adivinhado não
   * descobre o que existe no escuro. O limite de tempo vem ANTES da validação
   * (o recorte é a parte cara) e conta todo toque, até o recusado.
   */
  function handleTokenAction(clientId: string, msg: TokenActionRequestMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const reject = (reason: TokenActionRejection): HostResult => reply(clientId, { type: 'token.action.rejected', reqId: msg.reqId, reason })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return reject('unavailable')
    const at = now()
    const last = lastTokenActionAt.get(playerId)
    if (last !== undefined && at - last < TOKEN_ACTION_MIN_INTERVAL_MS) return reject('too_soon')
    lastTokenActionAt.set(playerId, at)
    if (pendingTokenActions.has(playerId)) return reject('pending')
    const scene = sceneFor(playerId, world)
    const owned = new Set(ownership[playerId] ?? [])
    if (scene === null || owned.has(msg.tokenId)) return reject('unavailable')
    const memory = memoryFor(playerId, scene.map, world)
    // Luz L3: o raio do período da cena, o mesmo do snapshot (`tokenRadiusIn`).
    const view = filterMapForPlayer(scene.map, playerId, ownership, tokenRadiusIn(playerId, scene.map), memory.exp, memory.doors, pinAudiences)
    const seen = view.map.tokens.find((t) => t.id === msg.tokenId)
    const target = scene.map.tokens.find((t) => t.id === msg.tokenId)
    if (seen === undefined || target === undefined) return reject('unavailable')
    let nearest: number | null = null
    for (const t of view.map.tokens) {
      if (!owned.has(t.id)) continue
      const cells = distanceInCells(t, seen, scene.map.grid)
      if (nearest === null || cells < nearest) nearest = cells
    }
    if (nearest === null) return reject('unavailable')
    const requestId = randomId()
    pendingTokenActions.set(playerId, { requestId, playerId, reqId: msg.reqId, tokenId: target.id, action: msg.action, text: msg.text })
    const request: TokenActionRequest = {
      requestId,
      playerId,
      playerName: record.name,
      tokenId: target.id,
      targetName: target.name,
      action: msg.action,
      text: msg.text,
      distanceCells: nearest,
    }
    // Mesma regra de `backgroundSceneId`: a cena aberta e o mapa solto não levam o nome.
    if (scene !== world.open && scene.sceneId !== null) request.sceneName = scene.name
    return { outbound: [], actionRequest: request }
  }

  const findPendingTokenAction = (requestId: string): PendingTokenAction | undefined =>
    [...pendingTokenActions.values()].find((pending) => pending.requestId === requestId)

  /**
   * "Deixar" num pedido sobre ficha de JOGADOR: o aviso vai ao dono dela, e só
   * a ele — nem a quem pediu (já tem a resposta), nem a quem está fora do ar ou
   * esperando ficha. Ficha de NPC não tem dono: lista vazia.
   */
  const tokenActionNotices = (pending: PendingTokenAction, actorName: string): Outbound[] =>
    Object.entries(ownership).flatMap(([ownerId, ids]): Outbound[] => {
      if (ownerId === pending.playerId || !ids.includes(pending.tokenId) || statusOf(ownerId) !== 'playing') return []
      const ownerClient = players.get(ownerId)?.clientId ?? null
      if (ownerClient === null) return []
      return [{ clientId: ownerClient, msg: { type: 'token.action.notice', from: actorName, action: pending.action, tokenId: pending.tokenId, text: pending.text } }]
    })

  const findPendingBarDispute = (requestId: string): PendingBarDispute | undefined =>
    [...pendingBarDisputes.values()].find((pending) => pending.requestId === requestId)

  /**
   * Casas entre a ficha do jogador mais perto e o pino do pedido, no mapa de
   * AGORA da cena onde ele pediu. Lê o mapa do mestre (não o recorte da
   * névoa): quem lê é o mestre, que vê tudo. `null` sem ficha dele ou sem o
   * pino nessa cena.
   */
  const distanceToPinNow = (pending: PendingTravel, world: HostWorld): number | null => {
    const scene = allScenes(world).find((s) => s.sceneId === pending.fromSceneId)
    const pin = scene?.map.pins.find((p) => p.id === pending.pinId)
    if (scene === undefined || pin === undefined) return null
    const owned = new Set(ownership[pending.playerId] ?? [])
    let nearest: number | null = null
    for (const t of scene.map.tokens) {
      if (!owned.has(t.id)) continue
      const cells = distanceInCells(t, pin, scene.map.grid)
      if (nearest === null || cells < nearest) nearest = cells
    }
    return nearest
  }

  /** Apaga o que só vale enquanto o jogador está na sala: pedido pendente e limites do pedido. */
  const forgetTravelsOf = (playerId: string): void => {
    pendingTravels.delete(playerId)
    lastTravelRequestByPlayer.delete(playerId)
    lastPeekAt.delete(playerId)
    for (const key of [...lastTravelRequestAt.keys()]) {
      if (key.startsWith(`${playerId}|`)) lastTravelRequestAt.delete(key)
    }
  }

  /**
   * Quem está perto da ficha que viajaria no pedido `pending`, contra o mundo
   * de agora. `null` quando o pedido em si não passa mais.
   */
  const companionsOf = (pending: PendingTravel, world: HostWorld): { travel: ValidTravel; near: Companion[] } | null => {
    const check = validTravel(pending.playerId, pending.pinId, pending.exitId, world, false, pending.trancada === true, pending.tokenIds, pending.chosenReach)
    if (!check.ok) return null
    const { travel } = check
    const fromMap = travel.from.map
    // A mesma regra da ficha de quem pediu (`validTravel`, pelo recorte): ficha
    // que o mestre escondeu, ou de camada oculta, não está no tabuleiro para
    // ninguém — não conta no "(N)" e não é levada para a outra cena.
    // PISOS: só quem está no piso de quem pediu; a colada no andar de cima fica.
    // CONGELAR FICHA: ficha congelada nunca atravessa por pino — nem a do
    // colega que iria junto, nem quem leva uma congelada presa. Não conta no "(N)".
    // VEÍCULO: quem vai a bordo de um veículo (o da motorista, que já leva a
    // pessoa, ou outro) não é levado por fora dele: fica de fora do "(N)".
    const onBoard = doPisoDe(
      travel.token,
      fromMap,
      fichasNaCamadaDoJogador(fromMap).filter((t) => t.hidden !== true && podeAcompanhar(fromMap, t) && vehicleCarrying(fromMap, t.id) === null),
    )
    const candidates = [...players.values()].flatMap((record) => {
      if (record.playerId === pending.playerId || record.clientId === null || statusOf(record.playerId) !== 'playing') return []
      // A cena DELE, pela mesma regra do broadcast: ficha esquecida no Salão
      // de quem já está na Cripta não o faz viajar.
      if (sceneFor(record.playerId, world)?.sceneId !== travel.from.sceneId) return []
      const owned = new Set(ownership[record.playerId] ?? [])
      return [{ playerId: record.playerId, tokens: onBoard.filter((t) => owned.has(t.id)) }]
    })
    return { travel, near: companionsNear(travel.token, fromMap.grid, candidates) }
  }

  /** O chamado como o mestre lê: com o nome ATUAL do jogador. Registro ausente = já saiu. */
  const masterCallOf = (call: OpenCall): MasterCall | null => {
    const record = players.get(call.playerId)
    if (record === undefined) return null
    const result: MasterCall = { callId: call.callId, playerId: call.playerId, playerName: record.name, reason: call.reason }
    if (call.text !== undefined) result.text = call.text
    return result
  }

  const findOpenCall = (callId: string): OpenCall | undefined => [...openCalls.values()].find((call) => call.callId === callId)

  /**
   * Mão levantada. A resposta vai SÓ a quem chamou — é o estado da mão dele,
   * nada da fila. Com um chamado aberto, levantar de novo só confirma o que
   * já está na fila (mesmo motivo, mesma posição, sem bipe): cinco toques
   * não viram cinco linhas. Chamado novo antes de `CALL_MIN_INTERVAL_MS`
   * não entra, e o jogador lê que precisa esperar.
   */
  function handleCallRaise(clientId: string, msg: CallRaiseMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const open = openCalls.get(playerId)
    if (open !== undefined) return reply(clientId, { type: 'call.state', state: 'waiting', reason: open.reason })
    const at = now()
    const last = lastCallAt.get(playerId)
    if (last !== undefined && at - last < CALL_MIN_INTERVAL_MS) return reply(clientId, { type: 'call.state', state: 'too_soon' })
    lastCallAt.set(playerId, at)
    avancarCallSeq()
    const call: OpenCall = { callId: randomId(), playerId, reason: msg.reason, seq: lerCallSeq() }
    if (msg.text !== undefined) call.text = msg.text
    openCalls.set(playerId, call)
    const master = masterCallOf(call)
    const result = reply(clientId, { type: 'call.state', state: 'waiting', reason: call.reason })
    return master === null ? result : { ...result, call: master }
  }

  /** Mão baixada: sai da fila. Nada volta ao jogador — a tela dele já apagou a mão. */
  function handleCallLower(clientId: string): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    openCalls.delete(playerId)
    return { outbound: [] }
  }

  /**
   * QUEM CHEGA ESCOLHE A FICHA: o pedido vale só de quem está sem personagem e
   * só por ficha da lista de AGORA (`seatOptionsFor`) — ficha de outro, de
   * NPC, secreta ou inventada responde `unavailable`, igual para todas, sem
   * dizer qual é o caso. Um pedido por vez; depois de um "Não", um intervalo.
   */
  function handleSeatClaim(clientId: string, msg: SeatClaimMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'waiting') return seatClaimReply(clientId, 'unavailable')
    if (pendingSeatClaims.has(playerId)) return seatClaimReply(clientId, 'pending')
    const deniedAt = lastSeatClaimDeniedAt.get(playerId)
    if (deniedAt !== undefined && now() - deniedAt < SEAT_CLAIM_MIN_INTERVAL_MS) return seatClaimReply(clientId, 'too_soon')
    const option = seatOptionsFor(world).find((candidate) => candidate.tokenId === msg.tokenId)
    if (option === undefined) return seatClaimReply(clientId, 'unavailable')
    const requestId = randomId()
    pendingSeatClaims.set(playerId, { requestId, tokenId: option.tokenId })
    return {
      ...seatClaimReply(clientId, 'pending'),
      seatClaim: { requestId, playerId, playerName: record.name, tokenId: option.tokenId, tokenName: option.name },
    }
  }

  /**
   * Mensagem que não passou na validação. `chat.send` torto de quem já entrou,
   * com `reqId` legível, ganha `chat.send.result` recusado: o chat dele sabe
   * que foi aquele envio, e o erro não cai em outro pedido no ar. O resto é
   * `invalid_message`, que a ponte usa para derrubar quem nem entrou.
   */
  function refuseMalformed(clientId: string, raw: unknown): HostResult {
    const reqId = byClient.has(clientId) ? chatSendReqIdOf(raw) : null
    if (reqId === null) return reply(clientId, { type: 'error', reason: 'invalid_message' })
    return reply(clientId, { type: 'chat.send.result', reqId, ok: false })
  }

  return {
    forgetTravelsOf, handleCallRaise, handleCallLower, handleSeatClaim, handleTokenAction, masterCallOf, findOpenCall,
    tokenTargetOf, findPendingTokenAction, tokenActionNotices, findPendingTravel, companionsOf, findPendingBarDispute,
    distanceToPinNow, refuseMalformed,
  }
}
