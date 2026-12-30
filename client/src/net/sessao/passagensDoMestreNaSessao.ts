import { toWorld, noLadoDeChegada, sceneKey, allScenes, sceneChangedFor, travelPinsClearance, travelLookup, type HostScene, type HostWorld } from './mundoDaSessao'
import { type TravelRequest, type AppliedPinPassage, type AppliedTransfer, type Outbound, type AppliedMove, type CaravanStop, type CaravanArrival, type PlayerStatus, type CallTarget, type TransferCompanion, type EntourageSeat, type LugarDeAntes } from './tiposDosPedidos'
import { SAIDA_PRINCIPAL, isExitPassage, freeSeatNear, withPlayerVisibleTokens } from '../../lib/pinTravel'
import { clampTravelDenyText, type HostMessage, type DoorRequestAnswer } from '../protocol'
import { casasJuntoDe, chaoInteiro, type ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import { type Token, type MapData, type Pin, type RegionPoint, type TokenContract, type Wall } from '../../types/map'
import { passengerIdsOf, vehicleDrivenBy } from '../../lib/vehicle'
import { type Seat, companionSpots, entourageNear, entourageSeats, type Companion } from '../../lib/travelTogether'
import { type HostResult } from './resultadoDaSessao'
import { podeAcompanhar } from '../../lib/congelar'
import { mapaDoPiso, pisoDe, type LugarNoPiso } from '../../lib/pisos'
import { seatIsTaken } from '../../lib/gatherParty'
import { allPlayerTokens } from '../../lib/fogFilter'
import { isWorldMap, caravanMembers, caravanRegroup, caravanStep, caravanCity, caravanSize, landingSpots, type CaravanMemory } from '../../lib/caravan'
import { carrierIdOf, carriedBy } from '../../lib/carry'
import { companionArrivals } from '../../lib/carryArrival'
import { type HostSession } from '../contratoDaSessao'
import { type PendingTravel, type PendingDoor, type PendingHide, type Ferrolho, type Barra, type PendingBarDispute, type ValidTravel, type PlayerRecord, type TravelCheck } from './registrosDaSessao'

// PASSAGENS DO MESTRE NA SESSÃO: o que o mestre responde e manda nas passagens.
// A viagem pedida (approveTravel, approveTravelTogether, denyTravel), a porta pedida,
// a disputa da barra, o esconder-se, e o que ele manda sem pedido: sendPlayer,
// returnPlayer, bringToken e a caravana (followCaravans, disembarkCaravan). A casa de cada ficha é procurada
// na cena como a dona a tem na tela (`seenOnArrival`, em chegadasNaSessao.ts), como na passagem por um pino.
// Saiu do objeto da sessão em hostSession.ts (Fase 3).

export interface ContextoDasPassagensDoMestre {
  findPendingTravel: (requestId: string) => PendingTravel | undefined
  awayPlayers: Set<string>
  pendingTravels: Map<string, PendingTravel>
  players: Map<string, PlayerRecord>
  statusOf: (playerId: string) => PlayerStatus
  validTravel: (playerId: string, pinId: string, exitId: string, world: HostWorld, withKey?: boolean, passaCadeado?: boolean, tokenIds?: readonly string[] | undefined, chosenReach?: number | undefined) => TravelCheck
  reply: (clientId: string, msg: HostMessage) => HostResult
  barraAtiva: (map: MapData, pinId: string) => Barra | undefined
  randomId: () => string
  transferResult: (playerId: string, clientId: string, playerName: string, travel: ValidTravel, world: HostWorld) => HostResult
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  lerApi: () => HostSession
  tokenTargetOf: (playerId: string, world: HostWorld) => CallTarget | null
  lastTravelRequestByPlayer: Map<string, number>
  lastTravelRequestAt: Map<string, number>
  companionsOf: (pending: PendingTravel, world: HostWorld) => { travel: ValidTravel; near: Companion[] } | null
  currentScene: Map<string, string>
  tellScene: (playerId: string, scene: HostScene) => void
  withEntourage: (transfer: AppliedTransfer, from: MapData, lead: Token, to: MapData, taken: readonly Seat[], pin: Pin | null, chosen?: readonly Token[] | undefined) => Seat[]
  findPendingDoor: (requestId: string) => PendingDoor | undefined
  pendingDoors: Map<string, PendingDoor>
  doorAnswer: (answer: DoorRequestAnswer, text: string) => HostMessage
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  findPendingBarDispute: (requestId: string) => PendingBarDispute | undefined
  pendingBarDisputes: Map<string, PendingBarDispute>
  ferrolhoAtivo: (map: MapData, wall: Wall) => Ferrolho | undefined
  tirarFerrolho: (mapId: string, wallId: string) => void
  distanceToPinNow: (pending: PendingTravel, world: HostWorld) => number | null
  findPendingHide: (requestId: string) => PendingHide | undefined
  pendingHides: Map<string, PendingHide>
  ownership: Record<string, string[]>
  hideableTokenOf: (playerId: string, tokenId: string, world: HostWorld) => { scene: HostScene; token: Token } | null
  loansFor: (playerId: string) => Map<string, TokenContract>
  forgetSentView: (playerId: string) => void
  loanedFollowers: (playerId: string, fromMap: MapData, chegada: ChaoDaChegada, traveler: Token, spot: LugarNoPiso, mudaDeCena: boolean) => TransferCompanion[]
  carriedAlong: (carrierPlayerId: string, carrierId: string, from: HostScene, to: HostScene, spot: LugarNoPiso, world: HostWorld, by: "master" | "gather", chegada: ChaoDaChegada) => { transfer: Pick<AppliedTransfer, "junto">; outbound: Outbound[]; lost: Pick<HostResult, "lostTravels"> }
  cenaDasDonas: (carrierPlayerId: string, levadas: readonly Token[], saem: ReadonlySet<string>, from: HostScene, to: HostScene, world: HostWorld, by: "master" | "gather") => { outbound: Outbound[]; lost: Pick<HostResult, "lostTravels"> }
  carriedSeats: (transfer: AppliedTransfer, from: MapData, to: MapData) => Seat[]
  withPlannedEntourage: (transfer: AppliedTransfer, from: MapData, lead: Token, planned: readonly EntourageSeat[]) => void
  withoutCarriedInEntourage: (transfer: AppliedTransfer) => void
  caravanAt: Map<string, CaravanMemory>
  onBoardTokens: (map: MapData) => Token[]
  seenOnArrival: (playerId: string, to: MapData, lead: Token, at: { x: number; y: number; piso?: number }, going: ReadonlySet<string>) => ChaoDaChegada
  casaNoPino: (chegada: ChaoDaChegada, pino: Pin, ficha: Token) => RegionPoint
  casaSemPino: (playerId: string, to: MapData, ficha: Token) => RegionPoint
}

/** Uma ficha de volta no "Desfazer"; `desviada` = o lugar dela estava tomado, e ela ficou ao lado. */
interface FichaQueVoltou {
  nela: Token
  desviada: boolean
}

export function criarPassagensDoMestreNaSessao(ctx: ContextoDasPassagensDoMestre) {
  const {
    findPendingTravel, awayPlayers, pendingTravels, players, statusOf, validTravel, reply, barraAtiva, randomId, transferResult,
    sceneFor, lerApi, tokenTargetOf, lastTravelRequestByPlayer, lastTravelRequestAt, companionsOf, currentScene, tellScene,
    withEntourage, findPendingDoor, pendingDoors, doorAnswer, backgroundSceneId, findPendingBarDispute, pendingBarDisputes,
    ferrolhoAtivo, tirarFerrolho, distanceToPinNow, findPendingHide, pendingHides, ownership, hideableTokenOf, loansFor,
    forgetSentView, loanedFollowers, carriedAlong, cenaDasDonas, carriedSeats, withPlannedEntourage, withoutCarriedInEntourage, caravanAt,
    onBoardTokens, seenOnArrival, casaNoPino, casaSemPino,
  } = ctx

  /** O lado que ela tinha, se quem desfaz o sabe. */
  const ladoDeAntes = ({ size }: Pick<LugarDeAntes, 'size'>): number | undefined => (size !== undefined && Number.isFinite(size) && size > 0 ? size : undefined)

  /**
   * DESFAZER: a `ficha` de volta em `antes`, o lugar de onde saiu, com o piso e o lado de lá. Alguém parou nele enquanto isso: volta ao
   * lado, sem empilhar (a de baixo sumia). TAMANHO AO ENTRAR: a volta também é entrar na cena de origem (o padrão dela, se tiver), a não
   * ser que quem desfaz saiba o lado de antes da ida: aí volta com ele. `sentadas`: as que já voltaram nesta mesma volta. A que voltou ao
   * próprio lugar já dividia este com a `ficha` (a coruja no ombro, a caravana), e não o ocupa; a `desviada`, sim. Quem está parado ali
   * ela vê com os olhos de todas as que já voltaram: a sem dona (o ferido) não tem os seus, e sozinha não veria ninguém.
   */
  function casaDeAntes(playerId: string, to: MapData, ficha: Token, antes: Omit<LugarDeAntes, 'tokenId'>, saem: ReadonlySet<string>, sentadas: readonly FichaQueVoltou[]): FichaQueVoltou {
    const onde = { x: antes.x, y: antes.y, piso: antes.piso }
    const size = ladoDeAntes(antes) ?? noLadoDeChegada(ficha, to, true).size
    const moradoras = to.tokens.filter((t) => !saem.has(t.id))
    const chegada = seenOnArrival(playerId, { ...to, tokens: [...moradoras, ...sentadas.map(({ nela }) => nela)] }, ficha, onde, new Set([ficha.id]))
    const paradas = chegada.mapa.tokens.filter((t) => !saem.has(t.id))
    const comAsQueVoltaram = (outras: readonly FichaQueVoltou[]): MapData => mapaDoPiso({ ...chegada.mapa, tokens: [...paradas, ...outras.map(({ nela }) => nela)] }, onde.piso ?? 0)
    const tomado = seatIsTaken(withPlayerVisibleTokens(comAsQueVoltaram(sentadas.filter((outra) => outra.desviada))), onde, size)
    const { x, y } = tomado ? freeSeatNear(comAsQueVoltaram(sentadas), onde, size, ficha.id, (p) => !chegada.cortada(onde, p)) : onde
    return { nela: { ...ficha, ...onde, size, x, y }, desviada: x !== onde.x || y !== onde.y }
  }

  const metodosDasPassagens: Pick<HostSession, 'approveTravel' | 'approveLockedTravelAsAsk' | 'denyTravel' | 'travelTarget' | 'travelLimitEntries' | 'isTravelPending' | 'travelCompanions' | 'approveTravelTogether' | 'approveDoorRequest' | 'denyDoorRequest' | 'isDoorRequestPending' | 'answerBarDispute' | 'isBarDisputePending' | 'travelRequestStatus' | 'approveHide' | 'denyHide' | 'isHidePending' | 'sendPlayer' | 'chaoDaDona' | 'returnPlayer' | 'bringToken' | 'followCaravans' | 'disembarkCaravan'> = {
    approveTravel(requestId, source) {
      const pending = findPendingTravel(requestId)
      if (pending === undefined) return { outbound: [] }
      // VOLTO JÁ: ninguém olha a tela dele. O pedido fica suspenso e a
      // pergunta volta ao mestre quando o jogador voltar (`handleAway`).
      if (awayPlayers.has(pending.playerId)) {
        pending.heldApproval = true
        return { outbound: [], travelHeld: { ...pending.request } }
      }
      pendingTravels.delete(pending.playerId)
      const record = players.get(pending.playerId)
      // Saiu da sala enquanto o mestre decidia: não há a quem mandar, e mover
      // o token de quem não está olhando seria uma surpresa na volta.
      if (record === undefined || record.clientId === null || statusOf(pending.playerId) !== 'playing') return { outbound: [] }
      const world = toWorld(source)
      // Pedido pelo pino trancado: o "Liberar uma vez" do mestre passa pelo
      // cadeado; o pedido comum de um pino trancado depois continua recusado.
      const check = validTravel(pending.playerId, pending.pinId, pending.exitId, world, false, pending.trancada === true, pending.tokenIds, pending.chosenReach)
      // A ficha saiu de perto do pino enquanto o mestre decidia: ninguém é
      // levado de longe; o jogador lê que precisa chegar mais perto.
      if (!check.ok) return reply(record.clientId, { type: 'pin.travel.rejected', reason: check.reason })
      const { travel } = check
      // O mestre deixou ir para o lugar que o aviso DIZIA. Se a saída foi
      // religada depois (Torre no lugar da Cripta), ou desligada e outra subiu
      // no lugar dela, o consentimento não cobre o destino novo: recusa, e o
      // jogador pede de novo.
      const sameDestination = travel.to.sceneId === pending.toSceneId && travel.partner.id === pending.partnerId
      if (!sameDestination) return reply(record.clientId, { type: 'pin.travel.rejected', reason: 'unavailable' })
      // Barrada do outro lado por alguém que o aviso NÃO nomeava (a barra veio
      // depois do pedido, ou quem barrou trocou): o "Deixar ir" não cobre
      // quebrá-la. O pedido volta à Caixa como disputa, com id novo — o
      // consentimento velho morre — e a idade de antes. O jogador segue
      // esperando, sem ler barra nem nome.
      const barra = barraAtiva(travel.to.map, travel.partner.id)
      if (barra !== undefined && barra.playerId !== pending.barradaPorId) {
        const request: TravelRequest = { ...pending.request, requestId: randomId(), barradaPor: barra.playerName }
        pendingTravels.set(pending.playerId, { ...pending, requestId: request.requestId, request, barradaPorId: barra.playerId })
        return { outbound: [], travelRequest: { ...request } }
      }
      return transferResult(pending.playerId, record.clientId, record.name, travel, world)
    },

    approveLockedTravelAsAsk(requestId, source) {
      const pending = findPendingTravel(requestId)
      if (pending === undefined) return { outbound: [] }
      // A cena do pino é a de quem pediu, lida ANTES da aprovação: passar
      // muda a cena dele para a de destino.
      const world = toWorld(source)
      const from = pending.trancada === true ? sceneFor(pending.playerId, world) : null
      // MODO POR SAÍDA: só a extra trancada POR CONTA PRÓPRIA passa a pedir
      // sozinha. A que herdava o cadeado do pino abre o pino inteiro, como
      // antes das saídas terem modo.
      const pin = from?.map.pins.find((p) => p.id === pending.pinId)
      const saida = pending.exitId === SAIDA_PRINCIPAL ? undefined : pin?.saidas?.find((s) => s.id === pending.exitId)
      const result = lerApi().approveTravel(requestId, source)
      if (from === null || from.sceneId === null || result.applyTransfer === undefined) return result
      const passage: AppliedPinPassage = { pinId: pending.pinId, passagem: 'pede' }
      if (saida !== undefined && isExitPassage(saida.passagem)) passage.exitId = saida.id
      if (from.sceneId !== world.open.sceneId) passage.sceneId = from.sceneId
      return { ...result, applyPinPassage: passage }
    },

    denyTravel(requestId, text) {
      const pending = findPendingTravel(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingTravels.delete(pending.playerId)
      const clientId = players.get(pending.playerId)?.clientId ?? null // null = saiu: não há a quem avisar
      if (clientId === null) return { outbound: [] }
      const motivo = clampTravelDenyText((text ?? '').trim()) // sem `text` = o "Não" de sempre, igual a motivo em branco
      return reply(clientId, motivo.length === 0 ? { type: 'pin.travel.denied' } : { type: 'pin.travel.denied', text: motivo })
    },

    travelTarget(requestId, source) {
      const pending = findPendingTravel(requestId)
      if (pending === undefined) return null
      return tokenTargetOf(pending.playerId, toWorld(source))
    },

    travelLimitEntries() {
      return lastTravelRequestByPlayer.size + lastTravelRequestAt.size
    },

    isTravelPending(requestId) {
      return findPendingTravel(requestId) !== undefined
    },

    travelCompanions(requestId, source) {
      const pending = findPendingTravel(requestId)
      if (pending === undefined) return []
      return companionsOf(pending, toWorld(source))?.near.map((c) => c.playerId) ?? []
    },

    approveTravelTogether(requestId, source) {
      const pending = findPendingTravel(requestId)
      if (pending === undefined) return []
      // Conta ANTES de aprovar, com o mundo do clique: a aprovação muda a cena
      // de quem pediu, e a ficha dele é o centro da conta.
      const group = companionsOf(pending, toWorld(source))
      const lead = lerApi().approveTravel(requestId, source)
      const arrival = lead.applyTransfer
      // Quem pediu não passou: ninguém vai "junto" de quem ficou.
      if (group === null || arrival === undefined) return [lead]
      const { travel, near } = group
      // TAMANHO AO ENTRAR: todo mundo desta viagem no lado com que entra (no atalho, o de sempre).
      const lado = (t: Token): number => noLadoDeChegada(t, travel.to.map, travel.from.sceneId !== travel.to.sceneId).size
      // VEÍCULO: a motorista chegou de veículo — é ele que ocupa a casa de chegada.
      const leader = { x: arrival.x, y: arrival.y, size: lado(vehicleDrivenBy(travel.from.map, travel.token.id) ?? travel.token) }
      // O séquito de quem pediu já tem casa: ninguém senta em cima do pônei dele.
      const leadEntourage: Seat[] = (arrival.entourage ?? []).flatMap((seat) => {
        const token = travel.from.map.tokens.find((t) => t.id === seat.tokenId)
        return token === undefined ? [] : [{ x: seat.x, y: seat.y, size: lado(token) }]
      })
      // Todas as casas já dadas nesta viagem: o séquito de cada companheiro desvia delas.
      const taken: Seat[] = [leader, ...leadEntourage]
      const piso = pisoDe(travel.partner)
      const noPino: LugarNoPiso = { x: travel.partner.x, y: travel.partner.y, piso }
      // Um por vez, na cena como ELE a vê ao chegar: a parede que a tela dele não mostra não o deixa para trás.
      const spots = near.map(({ playerId, token }) => {
        const { mapa, cortada } = seenOnArrival(playerId, travel.to.map, token, noPino, new Set([token.id]))
        const spot = companionSpots(mapa, noPino, leader, [lado(token)], taken.slice(1), (casa) => !cortada(travel.partner, casa))[0] ?? null
        if (spot !== null) taken.push({ x: spot.x, y: spot.y, size: lado(token) })
        return spot
      })
      const results: HostResult[] = [lead]
      // CONGELAR FICHA: o séquito de cada companheiro sai de quem pode ir junto
      // (`podeAcompanhar`): a coruja congelada da Bia fica, e a montaria que
      // leva uma congelada a bordo também.
      const acompanham: MapData = { ...travel.from.map, tokens: travel.from.map.tokens.filter((t) => podeAcompanhar(travel.from.map, t)) }
      near.forEach((companion, index) => {
        const spot = spots[index] ?? null
        const record = players.get(companion.playerId)
        // Não coube em volta do pino: fica onde está, com o pedido dele se tinha.
        if (spot === null || record === undefined || record.clientId === null) return
        currentScene.set(companion.playerId, sceneKey(travel.to))
        // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
        tellScene(companion.playerId, travel.to)
        // O pedido que ele tinha (para esta escada ou outra) se resolve aqui: ele já foi.
        pendingTravels.delete(companion.playerId)
        const applyTransfer: AppliedTransfer = {
          tokenId: companion.token.id,
          playerId: companion.playerId,
          playerName: record.name,
          fromSceneId: travel.from.sceneId,
          toSceneId: travel.to.sceneId,
          toSceneName: travel.to.name,
          x: spot.x,
          y: spot.y,
          // No andar do pino, com quem pediu.
          ...(piso === 0 ? {} : { piso }),
        }
        taken.push(...withEntourage(applyTransfer, acompanham, companion.token, travel.to.map, taken, travel.partner))
        // Sem `by`: para ele é a mesma chegada de quem pediu, "Você chegou".
        results.push({ outbound: [{ clientId: record.clientId, msg: { type: 'scene.changed' } }], applyTransfer })
      })
      return results
    },

    approveDoorRequest(requestId, source, text = '') {
      const pending = findPendingDoor(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingDoors.delete(pending.playerId)
      const record = players.get(pending.playerId)
      const clientId = record?.clientId ?? null
      const world = toWorld(source)
      // A cena da PORTA, não a do jogador agora nem a aberta no editor.
      const scene = allScenes(world).find((s) => sceneKey(s) === pending.mapId)
      const door = scene?.map.walls.find((w) => w.id === pending.wallId)?.door ?? null
      if (scene === undefined || door === null || record === undefined) return { outbound: [] }
      return {
        outbound: clientId === null ? [] : [{ clientId, msg: doorAnswer('opened', text) }],
        applyDoor: { wallId: pending.wallId, open: true, unlock: true, ...backgroundSceneId(scene, world), playerId: pending.playerId, playerName: record.name },
      }
    },

    denyDoorRequest(requestId, text = '') {
      const pending = findPendingDoor(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingDoors.delete(pending.playerId)
      const clientId = players.get(pending.playerId)?.clientId ?? null // null = saiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, doorAnswer('denied', text))
    },

    isDoorRequestPending(requestId) {
      return findPendingDoor(requestId) !== undefined
    },

    answerBarDispute(requestId, force, source) {
      const pending = findPendingBarDispute(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingBarDisputes.delete(pending.playerId)
      const record = players.get(pending.playerId)
      const clientId = record?.clientId ?? null // null = saiu: não há a quem avisar
      // A resposta volta a quem PEDIU, com a mesma mensagem da porta do
      // mestre (sem nome de ninguém). Só o toque não é pedido: lá o toque
      // nunca recebe resposta, e aqui também não.
      const avisar = (answer: 'opened' | 'denied'): Outbound[] =>
        pending.pedido && clientId !== null ? [{ clientId, msg: { type: 'door.request.answer', answer } }] : []
      if (!force) return { outbound: avisar('denied') }
      const world = toWorld(source)
      // A cena da PORTA, não a do jogador agora nem a aberta no editor.
      const scene = allScenes(world).find((s) => sceneKey(s) === pending.mapId)
      const wall = scene?.map.walls.find((w) => w.id === pending.wallId)
      // Quem trancou já abriu, o mestre abriu ou trancou, a porta sumiu, quem forçava saiu: não há o que arrombar.
      if (scene === undefined || wall === undefined || record === undefined || ferrolhoAtivo(scene.map, wall) === undefined) return { outbound: [] }
      tirarFerrolho(sceneKey(scene), wall.id)
      return { outbound: avisar('opened'), applyDoor: { wallId: wall.id, open: true, ...backgroundSceneId(scene, world), playerId: pending.playerId, playerName: record.name } }
    },

    isBarDisputePending(requestId) {
      return findPendingBarDispute(requestId) !== undefined
    },

    travelRequestStatus(requestId, source) {
      const pending = findPendingTravel(requestId)
      if (pending === undefined) return null
      return { requestedAt: pending.requestedAt, distanceCells: distanceToPinNow(pending, toWorld(source)) }
    },

    approveHide(requestId, source) {
      const pending = findPendingHide(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingHides.delete(pending.playerId)
      const clientId = players.get(pending.playerId)?.clientId ?? null
      // Caiu enquanto o mestre decidia (o disconnect já apaga; defesa): não há a quem esconder.
      if (clientId === null) return { outbound: [] }
      const world = toWorld(source)
      // Mudou de dono entre o pedido e o "Deixar": a ficha é de outro agora, e ninguém pediu por ela.
      // Quem pediu ainda espera a resposta; a recusa genérica não vaza nada, porque o `ownTokens`
      // dela já contou que perdeu a ficha. Sem a recusa, o "Aguardando o mestre…" nunca sairia.
      if (!(ownership[pending.playerId] ?? []).includes(pending.tokenId)) {
        return reply(clientId, { type: 'token.hide.rejected', reason: 'unavailable' })
      }
      const found = hideableTokenOf(pending.playerId, pending.tokenId, world)
      if (found === null) return reply(clientId, { type: 'token.hide.rejected', reason: 'unavailable' })
      return { outbound: [], applyHide: { tokenId: pending.tokenId, ...backgroundSceneId(found.scene, world) } }
    },

    denyHide(requestId) {
      const pending = findPendingHide(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingHides.delete(pending.playerId)
      const clientId = players.get(pending.playerId)?.clientId ?? null // null = saiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'token.hide.rejected', reason: 'denied' })
    },

    isHidePending(requestId) {
      return findPendingHide(requestId) !== undefined
    },
    sendPlayer(playerId, toSceneId, pinId, source, gatherAt, tokenId) {
      const record = players.get(playerId)
      if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
      const owned = ownership[playerId] ?? []
      // A ficha exata (a cabine leva quem está nela): só se for dele.
      if (tokenId !== undefined && !owned.includes(tokenId)) return { outbound: [] }
      const world = toWorld(source)
      const from =
        tokenId === undefined ? sceneFor(playerId, world) : (allScenes(world).find((scene) => scene.map.tokens.some((t) => t.id === tokenId)) ?? null)
      if (from === null || from.sceneId === null || from.sceneId === toSceneId) return { outbound: [] }
      const to = allScenes(world).find((scene) => scene.sceneId === toSceneId)
      if (to === undefined || to.sceneId === null) return { outbound: [] }
      // Sem `tokenId`, a primeira ficha dele NESTA cena, na ordem em que o
      // mestre as deu: quem tem duas fichas espalhadas não arrasta a outra cena junto.
      // Com `tokenId` (cabine ao par), só ela.
      const here = (tokenId === undefined ? owned : [tokenId])
        .map((id) => from.map.tokens.find((t) => t.id === id))
        .filter((t): t is Token => t !== undefined)
      // AJUDANTE CONTRATADO: vai o personagem, não o ajudante emprestado (a mesma
      // regra do pino em `validTravel`) — o ajudante emprestado antes do personagem
      // fica primeiro na lista de posse. Só com o ajudante na mão é ele que vai.
      const loaned = loansFor(playerId)
      const token = here.find((t) => !loaned.has(t.id)) ?? here[0]
      if (token === undefined) return { outbound: [] }
      const pin = gatherAt !== undefined || pinId === null ? null : to.map.pins.find((p) => p.id === pinId && p.kind === 'viagem')
      // Pino que sumiu entre abrir o painel e confirmar: não chega em outro lugar calado.
      if (pin === undefined) return { outbound: [] }
      // TAMANHO AO ENTRAR: sempre outra cena aqui; a casa no lado com que ela entra (a da reunião já vem nele).
      const naChegada = noLadoDeChegada(token, to.map, true)
      const onde: LugarNoPiso = gatherAt ?? pin ?? casaSemPino(playerId, to.map, naChegada)
      const chegada = seenOnArrival(playerId, to.map, naChegada, { x: onde.x, y: onde.y, piso: pin?.piso }, new Set([token.id]))
      const spot: LugarNoPiso = pin === null ? onde : { ...casaNoPino(chegada, pin, naChegada), piso: pin.piso }
      currentScene.set(playerId, sceneKey(to))
      forgetSentView(playerId)
      // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
      tellScene(playerId, to)
      // O pedido que ele tinha na cena de antes perde o sentido: o pino ficou lá.
      pendingTravels.delete(playerId)
      const by = gatherAt === undefined ? 'master' : 'gather'
      // O ajudante emprestado vai junto, como no pino (`loanedFollowers`).
      const companions = loanedFollowers(playerId, from.map, chegada, naChegada, spot, true)
      const along = carriedAlong(playerId, token.id, from, to, spot, world, by, chegada)
      const applyTransfer: AppliedTransfer = {
        ...along.transfer,
        tokenId: token.id,
        playerId,
        playerName: record.name,
        fromSceneId: from.sceneId,
        toSceneId: to.sceneId,
        toSceneName: to.name,
        x: spot.x,
        y: spot.y,
        // PISOS: no piso do pino escolhido; centro da cena e "Reunir", térreo.
        ...(pin === null || pisoDe(pin) === 0 ? {} : { piso: pisoDe(pin) }),
        ...(companions.length > 0 ? { companions } : {}),
        ...(gatherAt?.hold === undefined ? {} : { hold: gatherAt.hold }),
      }
      // "Reunir o grupo aqui" já escolheu a casa de cada ficha do grupo inteiro,
      // séquito incluído (`lib/gatherParty.ts`): sentar o séquito agora tomaria
      // a casa de quem vem depois, então as casas vêm do plano.
      if (gatherAt === undefined) withEntourage(applyTransfer, from.map, token, to.map, carriedSeats(applyTransfer, from.map, to.map), pin)
      else withPlannedEntourage(applyTransfer, from.map, token, gatherAt.entourage ?? [])
      withoutCarriedInEntourage(applyTransfer)
      return {
        outbound: [...(record.clientId === null ? [] : [{ clientId: record.clientId, msg: sceneChangedFor(to.map, by) } satisfies Outbound]), ...along.outbound],
        ...along.lost,
        applyTransfer,
      }
    },

    chaoDaDona(tokenId, to, onde) {
      const dona = Object.keys(ownership).find((playerId) => ownership[playerId]?.includes(tokenId))
      if (dona === undefined) return null
      // Da ficha só o lugar conta: a sala secreta em que ela já está dentro é a que está aberta para ela.
      const ficha: Token = { id: tokenId, characterId: null, name: '', size: 1, image: null, ...onde }
      return seenOnArrival(dona, to, ficha, onde, new Set([tokenId]))
    },

    returnPlayer(playerId, tokenId, back, source) {
      const record = players.get(playerId)
      if (record === undefined || statusOf(playerId) !== 'playing' || !(ownership[playerId] ?? []).includes(tokenId)) return { outbound: [] }
      const world = toWorld(source)
      const from = sceneFor(playerId, world)
      if (from === null || from.sceneId === null || from.sceneId === back.sceneId) return { outbound: [] }
      // A ficha tem de estar AGORA na cena dele: se saiu por outro caminho, o "Desfazer" é de uma viagem velha.
      const token = from.map.tokens.find((t) => t.id === tokenId)
      if (token === undefined) return { outbound: [] }
      const to = allScenes(world).find((scene) => scene.sceneId === back.sceneId)
      if (to === undefined || to.sceneId === null) return { outbound: [] }
      // Quem foi junto na ida e ainda está com ela volta ao lugar exato de antes; a escondida pelo mestre fica, como em toda viagem.
      const outras = onBoardTokens(from.map).filter((t) => t.id !== tokenId && (ownership[playerId] ?? []).includes(t.id))
      const aoLado = new Set(entourageNear(token, outras, from.map.grid).map((t) => t.id))
      const [juntasNaIda, sePerto] = [back.juntas ?? [], back.sePerto ?? []]
      const porFicha = (lugares: readonly LugarDeAntes[]): ReadonlyMap<string, LugarDeAntes> => new Map(lugares.map((lugar) => [lugar.tokenId, lugar]))
      const antesDasJuntas = porFicha([...sePerto.filter((lugar) => aoLado.has(lugar.tokenId)), ...juntasNaIda])
      const delaDeVolta = outras.filter((t) => antesDasJuntas.has(t.id))
      // LEVAR FICHA JUNTO: a que não é dela (o ferido, o NPC escoltado, a ficha de outra jogadora) foi com quem a leva e volta com ela,
      // também a escondida. Vai depois, para o vínculo seguir. A que o mestre soltou lá, ou prendeu a outra ficha, fica.
      const quemVolta = new Set([tokenId, ...delaDeVolta.map((t) => t.id), ...passengerIdsOf(from.map, tokenId)])
      const antesDasLevadas = porFicha([...sePerto, ...juntasNaIda])
      const dela = new Set(ownership[playerId] ?? [])
      const levadas = from.map.tokens.filter((t) => antesDasLevadas.has(t.id) && !dela.has(t.id) && !quemVolta.has(t.id) && quemVolta.has(carrierIdOf(t) ?? ''))
      const juntas = [...delaDeVolta, ...levadas]
      const saem = new Set([tokenId, ...juntas.map((t) => t.id)])
      const daFrente = casaDeAntes(playerId, to.map, token, back, saem, [])
      const spot = daFrente.nela
      const deVolta = [daFrente]
      const casasDasJuntas = juntas.map((junta): EntourageSeat => {
        const antes = antesDasJuntas.get(junta.id) ?? antesDasLevadas.get(junta.id) ?? junta
        // A de outra jogadora senta pela tela da dona: é nela que a casa pulada contaria algo.
        const dona = Object.keys(ownership).find((id) => ownership[id]?.includes(junta.id)) ?? playerId
        const voltou = casaDeAntes(dona, to.map, junta, antes, saem, deVolta)
        const { nela } = voltou
        deVolta.push(voltou)
        return { tokenId: junta.id, x: nela.x, y: nela.y, piso: pisoDe(nela), tamanho: nela.size }
      })
      currentScene.set(playerId, sceneKey(to))
      // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
      tellScene(playerId, to)
      // O pedido que ele tinha na cena de antes perde o sentido: o pino ficou lá.
      pendingTravels.delete(playerId)
      const donas = cenaDasDonas(playerId, levadas, saem, from, to, world, 'master')
      const applyTransfer: AppliedTransfer = {
        tokenId,
        playerId,
        playerName: record.name,
        fromSceneId: from.sceneId,
        toSceneId: to.sceneId,
        toSceneName: to.name,
        x: spot.x,
        y: spot.y,
        ...(pisoDe(spot) === 0 ? {} : { piso: pisoDe(spot) }),
        ...(ladoDeAntes(back) === undefined ? {} : { tamanho: spot.size }),
        ...(casasDasJuntas.length === 0 ? {} : { entourage: casasDasJuntas }),
      }
      // Quem está perto e a linha não conta volta junto também: o "Desfazer" não deixa o pônei na cena errada.
      const naPlanta = deVolta.flatMap(({ nela }) => (nela === spot || nela.hidden === true || pisoDe(nela) !== pisoDe(spot) ? [] : [{ x: nela.x, y: nela.y, size: nela.size }]))
      withEntourage(applyTransfer, from.map, token, to.map, naPlanta, null)
      const aviso: Outbound[] = record.clientId === null ? [] : [{ clientId: record.clientId, msg: { type: 'scene.changed', by: 'master' } }]
      return { outbound: [...aviso, ...donas.outbound], ...donas.lost, applyTransfer }
    },

    bringToken(playerId, tokenId, source) {
      const record = players.get(playerId)
      if (record === undefined || statusOf(playerId) !== 'playing' || !(ownership[playerId] ?? []).includes(tokenId)) return { outbound: [] }
      const world = toWorld(source)
      const here = sceneFor(playerId, world)
      if (here === null || here.sceneId === null || here.map.tokens.some((t) => t.id === tokenId)) return { outbound: [] }
      const from = allScenes(world).find((scene) => scene.sceneId !== null && scene.map.tokens.some((t) => t.id === tokenId))
      const token = from?.map.tokens.find((t) => t.id === tokenId)
      if (from === undefined || from.sceneId === null || token === undefined) return { outbound: [] }
      // Ao lado da ficha dele nesta cena: a mesma que o "Ir lá" do Grupo procura.
      const owned = new Set(ownership[playerId] ?? [])
      const owner = here.map.tokens.find((t) => owned.has(t.id))
      if (owner === undefined) return { outbound: [] }
      // TAMANHO AO ENTRAR: a trazida vem de outra cena, no lado com que entra nesta.
      const chegada = seenOnArrival(playerId, here.map, owner, owner, new Set([owner.id, tokenId]))
      const lado = noLadoDeChegada(token, here.map, true).size
      const [seat = null] = casasJuntoDe(chegada, owner, (serve) => entourageSeats(chegada.mapa, owner, [{ x: owner.x, y: owner.y, size: owner.size }], [lado], travelPinsClearance(here.map), serve))
      if (seat === null) return { outbound: [] }
      return {
        outbound: [],
        applyTransfer: {
          tokenId,
          playerId,
          playerName: record.name,
          fromSceneId: from.sceneId,
          toSceneId: here.sceneId,
          toSceneName: here.name,
          x: seat.x,
          y: seat.y,
          // PISOS: ao lado do dono, no piso dele.
          ...(pisoDe(owner) === 0 ? {} : { piso: pisoDe(owner) }),
        },
      }
    },

    followCaravans(source, cause = 'edit') {
      const world = toWorld(source)
      const scenes = allScenes(world)
      const party = allPlayerTokens(ownership)
      const moves: AppliedMove[] = []
      const stops: CaravanStop[] = []
      const alive = new Set<string>()
      for (const scene of scenes) {
        if (!isWorldMap(scene.map)) continue
        const key = sceneKey(scene)
        const members = caravanMembers(scene.map, party)
        // O desfazer só mexe na cena aberta: as de fundo seguem a regra de sempre.
        const fromHistory = cause === 'history' && scene === world.open
        const step = fromHistory ? caravanRegroup(members) : caravanStep(members, caravanAt.get(key) ?? null)
        if (step === null) continue
        alive.add(key)
        caravanAt.set(key, step.memory)
        for (const move of step.moves) moves.push({ ...move, ...backgroundSceneId(scene, world) })
        // Mapa solto não tem cidade: pino de viagem só liga cenas de aventura.
        if (scene.sceneId === null) continue
        const city = caravanCity(scene.map, step.at, caravanSize(members), scene.sceneId, travelLookup(scenes))
        if (city !== null) stops.push({ sceneId: scene.sceneId, sceneName: scene.name, pinId: city.pinId, toSceneId: city.toSceneId, toSceneName: city.toSceneName })
      }
      for (const key of [...caravanAt.keys()]) if (!alive.has(key)) caravanAt.delete(key)
      return { moves, stops }
    },

    disembarkCaravan(sceneId, source) {
      const world = toWorld(source)
      const scenes = allScenes(world)
      const from = scenes.find((scene) => scene.sceneId === sceneId)
      if (from === undefined || from.sceneId === null || !isWorldMap(from.map)) return []
      const fromSceneId = from.sceneId
      const members = caravanMembers(from.map, allPlayerTokens(ownership))
      const step = caravanStep(members, caravanAt.get(sceneKey(from)) ?? null)
      if (step === null) return []
      // LEVAR FICHA JUNTO: quem é levado por outra ficha da caravana desce
      // DEPOIS dela — chegando antes, acharia a cidade sem quem o leva e a
      // travessia soltaria o vínculo (`adventureStore.transferToken`).
      const memberIds = new Set(members.map((t) => t.id))
      const carriedByMember = (t: Token): number => {
        const carrierId = carrierIdOf(t)
        return carrierId !== null && memberIds.has(carrierId) ? 1 : 0
      }
      const landing = [...members].sort((a, b) => carriedByMember(a) - carriedByMember(b))
      const city = caravanCity(from.map, step.at, caravanSize(members), fromSceneId, travelLookup(scenes))
      const to = city === null ? undefined : scenes.find((scene) => scene.sceneId === city.toSceneId)
      if (city === null || to === undefined || to.sceneId === null) return []
      const toSceneId = to.sceneId
      const ownerOf = new Map<string, string>()
      for (const [playerId, ids] of Object.entries(ownership)) for (const id of ids) ownerOf.set(id, playerId)
      // TAMANHO AO ENTRAR: cada um desce na cidade no lado com que entra nela.
      const chegando = (t: Token): Token => noLadoDeChegada(t, to.map, fromSceneId !== toSceneId)
      const piso = pisoDe(city.partner)
      /** A cidade como a dona da ficha a vê ao chegar em `at`, no andar do pino. */
      const chegadaDe = (token: Token, at: RegionPoint): ChaoDaChegada => {
        const playerId = ownerOf.get(token.id)
        return playerId === undefined ? chaoInteiro(to.map) : seenOnArrival(playerId, to.map, token, { x: at.x, y: at.y, piso }, new Set([token.id]))
      }
      const spots = landingSpots(to.map, city.partner, landing.map(chegando), (token) => chegadaDe(token, city.partner))
      const told = new Set<string>()
      const arrivals: CaravanArrival[] = []
      landing.forEach((token, i) => {
        const playerId = ownerOf.get(token.id)
        const record = playerId === undefined ? undefined : players.get(playerId)
        const spot = spots[i]
        if (playerId === undefined || record === undefined || spot === undefined) return
        // A cena dele passa a ser a cidade; o pedido que ele tinha ficou no mapa-mundi.
        currentScene.set(playerId, sceneKey(to))
        // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
        tellScene(playerId, to)
        pendingTravels.delete(playerId)
        const first = !told.has(playerId)
        told.add(playerId)
        // O "Desembarcar" é uma travessia de pino como as outras: a ficha que
        // ela leva e que não é da caravana (o ferido, o NPC escoltado) desce
        // junto. Ficando no mapa-mundi com o vínculo gravado, voltaria a ser
        // puxada quando quem a leva voltasse para lá.
        const companions = carriedBy(from.map, token.id).filter((t) => !memberIds.has(t.id))
        const chegada = chegadaDe(token, spot)
        const junto = companionArrivals(chegada.mapa, chegando(token), { ...spot, piso }, companions.map(chegando), (casa) => !chegada.cortada(spot, casa))
        arrivals.push({
          transfer: {
            tokenId: token.id,
            playerId,
            playerName: record.name,
            fromSceneId,
            toSceneId,
            toSceneName: to.name,
            x: spot.x,
            y: spot.y,
            ...(piso === 0 ? {} : { piso }),
            ...(junto.length === 0 ? {} : { junto }),
          },
          outbound: first && record.clientId !== null ? [{ clientId: record.clientId, msg: sceneChangedFor(to.map, 'master') }] : [],
        })
      })
      caravanAt.delete(sceneKey(from))
      return arrivals
    },
  }

  return { metodosDasPassagens }
}
