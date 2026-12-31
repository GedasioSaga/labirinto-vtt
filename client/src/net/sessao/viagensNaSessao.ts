import { type HostWorld, allScenes, travelLookup, sceneKey, type HostScene } from './mundoDaSessao'
import { type TravelCheck, type ValidTravel, type PendingTravel, type PlayerRecord, type Barra } from './registrosDaSessao'
import { isWorldMap } from '../../lib/caravan'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { estaCongelada, semAsCongeladas, congeladaPresaA } from '../../lib/congelar'
import { vaiABordoSemDirigir, marcaABordo } from '../../regras/veiculo'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { type Token, type MapData, type Pin, type TokenContract } from '../../types/map'
import { exitPassageOf, isArrivalOnly, travelExitOf, resolvePinTravel, SAIDA_PRINCIPAL, acceptsLockedExitRequest, exitLabelsOf, sameDestination } from '../../lib/pinTravel'
import { keyForPin } from '../../lib/doorKey'
import { estaTrancado } from '../../regras/pinos/quemVe'
import { cabineNaParada, cabineAposViagem, cabineDaParada } from '../../lib/cabine'
import { leaveVehicle, vehicleDrivenBy, vehicleOf } from '../../lib/vehicle'
import { cenasDeDentro } from '../../lib/veiculo/mapaDeDentro'
import { alcancaAPassagem, ehOVeiculoDaPorta, marcaDaPorta, vaiNoVeiculoDaPorta, veiculoQuePassa } from '../../regras/veiculo/passagem'
import { fichasNoAr } from '../../regras/veiculo/noAr'
import { recusaDaPortaDoVeiculo } from './veiculosNaSessao'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import { carriedBy } from '../../lib/carry'
import { entourageNear } from '../../lib/travelTogether'
import { quemPodeIrAFrente } from '../../regras/ajudante'
import { pinTravelGroupOf, pinTravelChosenWithin, pinTravelChosenReach } from '../../lib/pinTravelers'
import { type PinTravelRequestMessage, type PinTravelRejection, TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS, TRAVEL_REQUEST_MIN_INTERVAL_MS, type CabineCallMessage, type HostMessage } from '../protocol'
import { type HostResult } from './resultadoDaSessao'
import { pinSummary, passageOf } from '../../lib/pins'
import { type PinKeyUse, type TravelRequest, type Outbound, type PlayerStatus } from './tiposDosPedidos'
import { tokenHasPass } from '../../lib/pinPass'
import { CABINE_CALL_MIN_INTERVAL_MS } from './limitesDaSessao'
import { type PlayerMemory } from '../memoriaNoHost'
import { quemPisaNoChao, semQuemVaiNoTunel } from '../../regras/ferrovia/naCena'

// VIAGENS: o pedido de passagem pelo pino e a chamada da cabine
// (quem pode ir, quais fichas vão, o limite e o pedido que espera o mestre).
// Saiu de hostSession.ts (Fase 3).

export interface ContextoDasViagens {
  now: () => number
  randomId: () => string
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  pendingTravels: Map<string, PendingTravel>
  awayPlayers: Set<string>
  lastTravelRequestAt: Map<string, number>
  lastTravelRequestByPlayer: Map<string, number>
  lastCabineCallAt: Map<string, number>
  pinAudiences: Map<string, Set<string>>
  secretReveals: Map<string, Set<string>>
  loansFor: (playerId: string) => Map<string, TokenContract>
  barraAtiva: (map: MapData, pinId: string) => Barra | undefined
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  statusOf: (playerId: string) => PlayerStatus
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  reply: (clientId: string, msg: HostMessage) => HostResult
  doPisoDe: (lead: Token, map: MapData, tokens: readonly Token[]) => Token[]
  onBoardTokens: (map: MapData) => Token[]
  transferResult: (playerId: string, clientId: string, playerName: string, travel: ValidTravel, world: HostWorld) => HostResult
  chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token) => ChaoDaChegada
}

export function criarViagensNaSessao(ctx: ContextoDasViagens) {
  const {
    now, randomId, players, byClient, ownership, pendingTravels, awayPlayers, lastTravelRequestAt,
    lastTravelRequestByPlayer, lastCabineCallAt, pinAudiences, secretReveals, loansFor, barraAtiva, tokenRadiusIn,
    statusOf, memoryFor, sceneFor, inPausedScene, reply, doPisoDe, onBoardTokens, transferResult, chaoDeQuemChega,
  } = ctx

  /**
   * O pedido de passagem vale? Autoridade é aqui, no molde da porta
   * (`handleDoorToggle`): o pino existe NA CENA DO JOGADOR, está VISÍVEL para
   * ele agora (a mesma regra da névoa que decide mandar o pino no recorte —
   * sem isto, um id de pino adivinhado atravessaria o escuro), é de viagem e
   * está ligado em mão dupla a um par que existe numa cena aberta, e o
   * jogador tem token nesta cena. O token que viaja é o dele mais perto do
   * pino. Qualquer falha é `unavailable`: quem chama responde o mesmo motivo
   * genérico para todas — inclusive `exitId` que não é saída DESTE pino
   * (inventado, ou de outro pino): o jogador não descobre que ela existe.
   *
   * SÓ DE PERTO: a ficha precisa encostar no pino (`alcancaAPassagem`, a mesma
   * folga da porta). A distância é conferida logo depois do recorte e ANTES de
   * olhar modo, saída ou destino: o `far` só sai para pino que o jogador já
   * vê, e de longe todo pino responde igual — ligado, sem par ou trancado.
   *
   * ESCOLHER FICHAS NO PINO: com `tokenIds`, passam só as fichas escolhidas, e
   * cada uma tem de estar no grupo do pino (`chosenTravelers`). Uma que não
   * esteja — escondida, de outro jogador, longe, inventada — é o mesmo `unavailable`.
   * No "Deixar ir" (`chosenReach`, a folga medida no pedido), cada escolhida
   * vale se ainda está a até essa distância do pino, e não pelo grupo de agora.
   */
  function validTravel(
    playerId: string,
    pinId: string,
    exitId: string,
    world: HostWorld,
    withKey = false,
    passaCadeado = false,
    tokenIds?: readonly string[],
    chosenReach?: number,
  ): TravelCheck {
    const unavailable: TravelCheck = { ok: false, reason: 'unavailable' }
    const congelado: TravelCheck = { ok: false, reason: 'congelado' }
    const aBordo: TravelCheck = { ok: false, reason: 'a_bordo' }
    const from = sceneFor(playerId, world)
    if (from === null || from.sceneId === null) return unavailable
    const fromSceneId = from.sceneId
    // MAPA-MUNDI: a caravana viaja inteira, e quem a leva é o mestre
    // (`disembarkCaravan`). Um jogador sozinho não sai dela por um pino.
    if (isWorldMap(from.map)) return unavailable
    const pin = from.map.pins.find((p) => p.id === pinId)
    if (pin === undefined) return unavailable
    const memory = memoryFor(playerId, from.map, world)
    const view = filterMapForPlayer(
      from.map,
      playerId,
      ownership,
      tokenRadiusIn(playerId, from.map),
      memory.exp,
      memory.doors,
      pinAudiences,
      undefined,
      loansFor(playerId),
      memory.seenRooms,
      secretReveals,
      undefined,
      undefined,
      // Com a memória da planta, como o recorte que vai ao jogador (`snapshotFor`):
      // a passagem se decide pelo mesmo explorado que a tela dele mostra.
      memory.plan,
    )
    const seen = view.map.pins.find((p) => p.id === pinId)
    if (seen === undefined) return unavailable
    // MARCO visto de longe: o pino chega ao jogador na névoa, mas ele nunca
    // esteve lá. Sem isto, marco + viagem seria teletransporte de qualquer
    // ponto do mapa (e, "livre", sem o mestre saber).
    if (seen.soMarco === true) return unavailable
    const owned = new Set(ownership[playerId] ?? [])
    // Tokens do recorte do jogador: respeita camada oculta e token escondido pelo mestre.
    // PORTA DO VEÍCULO: a mesma marca do cartão dela. O próprio veículo, mesmo sendo ficha dela, não passa pela porta dele.
    const passagem: Pin = { ...pin, doVeiculo: marcaDaPorta(from.map, pin, owned) }
    const mine = view.map.tokens.filter((t) => owned.has(t.id) && !ehOVeiculoDaPorta(passagem, t.id))
    if (mine.length === 0) return unavailable
    // A mesma conta do cartão do jogador: vale QUALQUER ficha que alcança (o
    // alcance cresce com o tamanho, então a de centro mais perto pode não
    // alcançar enquanto uma maior, mais longe, alcança). Entre as que alcançam,
    // atravessa a de centro mais perto. AJUDANTE CONTRATADO: só conta o
    // personagem do jogador (`travelCandidates`) — o ajudante perto do pino
    // não leva a cena do jogador sem ele; só com o ajudante na mão é ele que vai.
    // CONGELAR FICHA: congelada não vai à frente. Lida no mapa do MESTRE, nunca
    // no recorte. Só congeladas encostadas no pino: a recusa diz por quê — a
    // ficha é dele e está no recorte dele, então o motivo não conta nada novo.
    const congelada = (id: string): boolean => from.map.tokens.some((t) => t.id === id && estaCongelada(t))
    // VEÍCULO: passageira que não dirige não atravessa sozinha (sairia do veículo sem descer); a mesma
    // conta do cartão (`regras/veiculo.ts`). A motorista, sim: quem passa é o veículo inteiro (`transferResult`).
    // O alcance é o da FICHA dela, como o cartão do jogador conta (`alcancaPino`) — o veículo não é dele.
    // Pela porta do PRÓPRIO veículo ela passa sem descer, e de qualquer lugar dele (`regras/veiculo/passagem.ts`).
    const semDirigir = (id: string): boolean => !vaiNoVeiculoDaPorta(passagem, id) && vaiABordoSemDirigir(marcaABordo(from.map, id))
    // ALCANCE PELO OBJETO (J9): a passagem ou a escada no meio do objeto que barra, pelo recorte dele
    // (a mesma conta do cartão: botão aceso e "Deixar ir" batem).
    const pelosObjetos = alcancePeloObjeto(view.map)
    const noChao = quemPisaNoChao(from.map, ownership[playerId])
    // NO AR (29/12/2026): de cima ela não alcança pino nenhum, só a porta do veículo em que vai.
    const noAr = fichasNoAr(from.map)
    const alcancam = travelCandidates(playerId, mine).filter((t) => (noChao.has(t.id) || (noAr.has(t.id) && vaiNoVeiculoDaPorta(passagem, t.id))) && alcancaAPassagem(t, passagem, from.map.grid, pelosObjetos))
    const near = alcancam.filter((t) => !congelada(t.id) && !semDirigir(t.id))
    let token: Token | null = null
    for (const t of near) {
      if (token === null || Math.hypot(t.x - pin.x, t.y - pin.y) < Math.hypot(token.x - pin.x, token.y - pin.y)) token = t
    }
    if (token === null) return alcancam.some((t) => congelada(t.id)) ? congelado : alcancam.length > 0 ? aBordo : { ok: false, reason: 'far' }
    // CONGELAR FICHA: escolher no "Quem passa?" uma ficha DELE congelada recusa
    // o pedido inteiro — ele pediu aquela. O grupo do pino se conta sem as
    // congeladas, como as caixas do cartão (`pinTravelChoices`).
    if (tokenIds !== undefined && tokenIds.some((id) => owned.has(id) && congelada(id))) return congelado
    // VEÍCULO: escolher uma passageira que não dirige também recusa o pedido inteiro.
    if (tokenIds !== undefined && tokenIds.some((id) => owned.has(id) && semDirigir(id))) return aBordo
    const soltas = view.map.tokens.filter((t) => !congelada(t.id) && !ehOVeiculoDaPorta(passagem, t.id))
    const chosen = tokenIds === undefined ? undefined : chosenTravelers(playerId, soltas, pin, from.map.grid, tokenIds, chosenReach)
    if (chosen === null) return unavailable
    const chosenIds = new Set((chosen ?? []).map((t) => t.id))
    // Trancada: ninguém passa sozinho. Cai no mesmo `unavailable` de todo o
    // resto, então o jogador lê o motivo genérico de sempre e nada chega ao
    // mestre. Estar aqui, e não só no pedido, faz o "Deixar ir" de um pedido
    // feito antes de trancar recusar também (ele chama sem `withKey`).
    // CHAVE ABRE PORTA: a exceção é o pedido do próprio jogador (`withKey`)
    // com uma ficha DELE encostada no pino carregando o "Abre com" — a
    // mochila é a do MAPA DO MESTRE, e é essa ficha que passa.
    // `passaCadeado`: o pedido É pelo pino trancado que aceita tentativas (ou
    // a resposta do mestre a ele) — o cadeado é justamente o que o mestre vai
    // decidir. Com a chave na mochila, a chave vence: passa sem pedir.
    let keyHolder: { token: Token; nome: string } | null = null
    // MODO POR SAÍDA: vale o modo da saída pedida — a livre de um pino
    // trancado passa, a trancada de um pino livre não.
    if (exitPassageOf(pin, exitId) === 'trancada') {
      if (withKey) {
        // Com escolha, só uma das escolhidas abre: a chave de quem fica não leva ninguém.
        // CONGELAR FICHA: nem a congelada, que não passa.
        const nearIds = new Set(
          mine.filter((t) => !congelada(t.id) && !semDirigir(t.id) && (chosen === undefined || chosenIds.has(t.id)) && alcancaAPassagem(t, passagem, from.map.grid, pelosObjetos)).map((t) => t.id),
        )
        const found = keyForPin(pin, from.map.tokens.filter((t) => nearIds.has(t.id)))
        if (found !== null) keyHolder = { token: found.token, nome: found.item.nome }
      }
      if (keyHolder === null && !passaCadeado) return unavailable
    }
    // Fechadura com segredo ainda fechada, ou o item que o pino pede ainda por mostrar: ninguém passa, pelo mesmo `unavailable`.
    // Quem abre é a combinação certa (`handlePinAnswer`), não o pedido.
    if (estaTrancado(pin)) return unavailable
    // Chegada oculta (mão única) não leva de volta. O recorte já não a manda,
    // mas a recusa não depende da névoa: mesmo motivo genérico.
    if (isArrivalOnly(pin)) return unavailable
    // CABINE DE TRANSPORTE: parada sem a cabine (longe ou só chamada) não leva
    // ninguém, nem a parada com a cabine OCUPADA por outro jogador (uma cabine,
    // um embarque). Mesmo `unavailable`, e também aqui (não só no cartão): o "Deixar
    // ir" de um pedido feito com a cabine ali recusa se ela saiu antes da resposta.
    const naParada = cabineNaParada(world.cabines, fromSceneId, pin.id, ocupadasPorOutros(playerId, world))
    if (naParada !== null && naParada !== 'aqui') return unavailable
    const scenes = allScenes(world)
    if (travelExitOf(pin, exitId) === null) return unavailable
    const travel = resolvePinTravel(pin, fromSceneId, travelLookup(scenes), exitId)
    if (travel.status !== 'ligado') return unavailable
    const to = scenes.find((s) => s.sceneId === travel.sceneId)
    if (to === undefined || to.sceneId === null) return unavailable
    const base = { from: { ...from, sceneId: fromSceneId }, to: { ...to, sceneId: to.sceneId }, pin, partner: travel.partner }
    const cabine = cabineAposViagem(world.cabines, { sceneId: fromSceneId, pinId: pin.id }, { sceneId: to.sceneId, pinId: travel.partner.id })
    const escolha = chosen === undefined ? {} : { chosen }
    // CONGELAR FICHA: por último, quando a viagem já passou em tudo — quem iria
    // PRESO a quem passa (a bordo, levado) e está congelado não fica para trás
    // sozinho: o pedido inteiro não passa.
    // VEÍCULO: o veículo que a da frente dirige vai com ela — segurado pelo
    // mestre (cadeado) não passa, como não anda (`driveVehicleStep`).
    const pronta = (viagem: ValidTravel): TravelCheck => {
      const leva = veiculoQuePassa(from.map, pin, viagem.token.id)
      if (leva?.locked === true) return unavailable
      // Nem por um pino comum o veículo entra no próprio mapa de dentro.
      const veiculo = leva ?? (vehicleOf(viagem.token) === null ? null : viagem.token)
      if (veiculo !== null && cenasDeDentro(scenes, fromSceneId, veiculo).has(viagem.to.sceneId)) return unavailable
      // Pela porta do próprio veículo ela sai dele: ninguém que vai a bordo passa preso a ela.
      const daqui = vaiNoVeiculoDaPorta(passagem, viagem.token.id) ? leaveVehicle(from.map, viagem.token.id) : from.map
      return congeladaPresaNaPassagem(playerId, daqui, viagem.token, viagem.chosen) === null ? { ok: true, travel: viagem } : congelado
    }
    if (keyHolder !== null) return pronta({ ...base, token: keyHolder.token, key: keyHolder.nome, cabine, ...escolha })
    // Com escolha, vai à frente a escolhida mais perto do pino (o grupo já vem
    // nessa ordem) — ou a MOTORISTA escolhida, que leva o veículo.
    const first = chosen?.find((t) => vehicleDrivenBy(from.map, t.id) !== null) ?? chosen?.[0]
    if (first !== undefined) return pronta({ ...base, token: first, cabine, ...escolha })
    return pronta({ ...base, token, cabine })
  }

  /**
   * CONGELAR FICHA — a primeira ficha congelada que a passagem levaria PRESA:
   * a bordo ou levada pela ficha da frente (`lead`), pelo séquito dela (as
   * escolhidas, ou as dele a até 2 casas) ou pelo ajudante emprestado — a
   * mesma gente de `transferResult`. O séquito e o ajudante congelados não
   * entram na conta: eles só ficam (`semAsCongeladas`). `null` = pode passar.
   */
  function congeladaPresaNaPassagem(playerId: string, from: MapData, lead: Token, chosen: readonly Token[] | undefined): Token | null {
    const loaned = loansFor(playerId)
    const soltas = semAsCongeladas(from)
    const owned = new Set((ownership[playerId] ?? []).filter((id) => !loaned.has(id)))
    const sequito = chosen ?? entourageNear(lead, doPisoDe(lead, soltas, onBoardTokens(semQuemVaiNoTunel(soltas))).filter((t) => owned.has(t.id)), soltas.grid)
    const ajudantes = soltas.tokens.filter((t) => t.id !== lead.id && loaned.has(t.id))
    // VEÍCULO: a motorista leva o veículo — ele congelado, ou alguém congelado a bordo, segura a passagem.
    const veiculo = vehicleDrivenBy(from, lead.id)
    if (veiculo !== null && estaCongelada(veiculo)) return veiculo
    return congeladaPresaA(from, [lead.id, ...(veiculo === null ? [] : [veiculo.id]), ...sequito.map((t) => t.id), ...ajudantes.map((t) => t.id)])
  }

  /**
   * As fichas de `playerId` que podem viajar por um pino, entre as do recorte
   * dele (`seen`: respeita camada oculta e ficha escondida pelo mestre).
   * AJUDANTE CONTRATADO: quem atravessa é o personagem do jogador, mesmo com
   * o ajudante mais perto do pino — senão o personagem fica para trás e a
   * cena do jogador vira a do ajudante. Só com o ajudante na mão é ele que vai (`quemPodeIrAFrente`).
   */
  function travelCandidates(playerId: string, seen: readonly Token[]): readonly Token[] {
    const owned = new Set(ownership[playerId] ?? [])
    const loaned = loansFor(playerId)
    return quemPodeIrAFrente(seen.filter((t) => owned.has(t.id)), (t) => loaned.has(t.id))
  }

  /**
   * ESCOLHER FICHAS NO PINO: as fichas de `tokenIds`, na ordem do grupo do
   * pino (`pinTravelGroupOf` — a mesma conta das caixas do cartão do jogador).
   * `null` quando alguma não está no grupo: o pedido inteiro não vale, em vez
   * de passar sem ela — o jogador pediu aquelas, e levar outra conta seria
   * decidir por ele. A lista já chega sem repetição (`protocol.ts`).
   * Só com ajudantes na mão o grupo é só o mais perto: os outros seguem por
   * `loanedFollowers` de qualquer jeito, então pedir para deixar um deles
   * (ou pôr outro à frente) é recusado em vez de ser ignorado em silêncio.
   * Com `reach` (o "Deixar ir"), a conta é a da folga do pedido
   * (`pinTravelChosenWithin`): a ficha que ficou de fora, ou a da frente,
   * chegar mais perto do pino não derruba o pedido.
   */
  function chosenTravelers(
    playerId: string,
    seen: readonly Token[],
    pin: Pin,
    grid: number,
    tokenIds: readonly string[],
    reach: number | undefined,
  ): Token[] | null {
    const wanted = new Set(tokenIds)
    const owned = new Set(ownership[playerId] ?? [])
    const loaned = loansFor(playerId)
    const mine = seen.filter((t) => owned.has(t.id))
    const ehAjudante = (t: Token): boolean => loaned.has(t.id)
    const picked =
      reach === undefined ? pinTravelGroupOf(mine, ehAjudante, pin, grid).filter((t) => wanted.has(t.id)) : pinTravelChosenWithin(mine, ehAjudante, pin, wanted, reach)
    return picked.length === wanted.size ? picked : null
  }

  /** Quem passaria neste pedido: as escolhidas, ou a da frente com as outras dela coladas (a mesma gente de `withEntourage`), e quem elas levam no colo. */
  function quemPassa(playerId: string, { from, token, chosen }: ValidTravel): readonly Token[] {
    const owned = new Set(ownership[playerId] ?? [])
    const soltas = semAsCongeladas(from.map)
    const dela = chosen ?? [token, ...entourageNear(token, doPisoDe(token, soltas, onBoardTokens(semQuemVaiNoTunel(soltas))).filter((t) => owned.has(t.id)), from.map.grid)]
    return [...new Set([...dela, ...dela.flatMap((t) => carriedBy(from.map, t.id))])]
  }

  function handleTravelRequest(clientId: string, msg: PinTravelRequestMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const reject = (reason: PinTravelRejection): HostResult => reply(clientId, { type: 'pin.travel.rejected', reason })
    // Quem está no Volto já não pede nada: a tela dele nem mostra o mapa.
    if (record === undefined || statusOf(playerId) !== 'playing' || awayPlayers.has(playerId)) return reject('unavailable')
    if (pendingTravels.has(playerId)) return reject('pending')
    // Cena pausada: o motivo genérico de sempre, antes dos limites (tentar de
    // novo depois de despausar não pode esbarrar num "cedo demais").
    if (inPausedScene(sceneFor(playerId, world))) return reject('unavailable')
    // PRIMEIRO LIMITE, por jogador e para qualquer pino, ANTES de validar: o
    // recorte da névoa é a parte cara, e o mapa fica do tamanho do número de
    // jogadores — o id do pino vem do cliente e nunca vira chave aqui. Não
    // apaga no disconnect (como o sinal): reconectar não zera o limite.
    const at = now()
    const lastByPlayer = lastTravelRequestByPlayer.get(playerId)
    if (lastByPlayer !== undefined && at - lastByPlayer < TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS) return reject('too_soon')
    lastTravelRequestByPlayer.set(playerId, at)
    // SEGUNDO LIMITE, por pino, só para pino que EXISTE na cena do jogador:
    // o tamanho fica preso aos pinos de verdade, não ao que o cliente inventa.
    const scene = sceneFor(playerId, world)
    const pinHere = scene?.map.pins.find((p) => p.id === msg.pinId) // undefined = pino que não existe na cena dele
    if (scene === null || pinHere === undefined) return reject('unavailable')
    const limitKey = `${playerId}|${sceneKey(scene)}|${msg.pinId}`
    const last = lastTravelRequestAt.get(limitKey)
    if (last !== undefined && at - last < TRAVEL_REQUEST_MIN_INTERVAL_MS) return reject('too_soon')
    lastTravelRequestAt.set(limitKey, at)

    const exitId = msg.exitId ?? SAIDA_PRINCIPAL
    // Pino trancado que aceita tentativas: o pedido passa por todas as outras
    // regras (névoa, ficha de perto, ligação) e vai ao mestre marcado. Trancado
    // MUDO segue recusado no `validTravel`, com o motivo genérico — salvo com
    // a chave na mochila (`withKey`), que passa sem pedir.
    // MODO POR SAÍDA: a saída trancada de uma encruzilhada que não é trancada também.
    const trancada = acceptsLockedExitRequest(pinHere, exitId)
    const check = validTravel(playerId, msg.pinId, exitId, world, true, trancada, msg.tokenIds)
    if (!check.ok) return reject(check.reason)
    const { travel } = check
    // VEÍCULO COM MAPA DE DENTRO: cheio, ou sem chão em volta para sair. Só no pedido dele: o "Deixar ir" passa por cima.
    const recusa = recusaDaPortaDoVeiculo(travel, quemPassa(playerId, travel), world, ownership, ({ to, token, partner }) =>
      chaoDeQuemChega(playerId, to.map, { ...token, x: partner.x, y: partner.y, piso: partner.piso }),
    )
    if (recusa !== null) return reject(recusa)
    // BARRADA do outro lado (um jogador barrou o par): nada vai direto — nem
    // livre, nem passe, nem chave —, vira pedido ao mestre, que decide a
    // disputa. O jogador lê a espera de sempre; quem barrou e a barra ficam só
    // no aviso do mestre.
    const barra = barraAtiva(travel.to.map, travel.partner.id)
    // Livre: passou em tudo que o pedido passaria (névoa, token na cena, pino
    // ligado, limites, nenhum pendente) e vai direto, sem esperar o mestre —
    // ele só lê o aviso de chegada que o integrador mostra com a transferência.
    const passagem = exitPassageOf(travel.pin, exitId)
    if (passagem === 'livre' && barra === undefined) return transferResult(playerId, clientId, record.name, travel, world)
    // Passe: quem carrega o passe vai direto, como no livre; quem não, pede.
    // O passe é conferido na ficha do MAPA DO MESTRE (a mochila de verdade),
    // nunca no que o cliente diz ter. Deixar alguém ir depois não muda o
    // modo do pino: a catraca segue fechada para os outros.
    const semPasse = passagem === 'passe' && !travelTokenHasPass(travel)
    if (passagem === 'passe' && !semPasse && barra === undefined) return transferResult(playerId, clientId, record.name, travel, world)
    // O jogador esperava passar sem o mestre (livre, passe ou chave) e caiu em
    // pedido só por causa da barra.
    const iaDireto = passagem === 'livre' || (passagem === 'passe' && !semPasse) || travel.key !== undefined
    const requestId = randomId()
    // CABINE DE TRANSPORTE: `validTravel` já garantiu a cabine AQUI (e livre).
    // Quem pede embarca: é o ocupante até o mestre responder.
    const parada = { sceneId: travel.from.sceneId, pinId: travel.pin.id }
    const cabine = cabineDaParada(world.cabines, parada.sceneId, parada.pinId)
    const embarque = cabine === null ? {} : { embarque: { cabineId: cabine.id, parada } }
    // Encruzilhada: o mestre lê a SAÍDA ("Escada da torre → Torre Alta"), o
    // mesmo rótulo que a jogadora tocou; pino de uma saída continua nomeado
    // pela descrição, como sempre.
    const description = travel.pin.description.trim()
    const saidas = exitLabelsOf(travel.pin)
    const saida = saidas.length > 1 ? saidas.find((s) => s.id === exitId) : undefined
    const pinLabel = saida !== undefined ? saida.rotulo : description === '' ? pinSummary(travel.pin) : description
    // CHAVE ABRE PORTA: trancado, mas a ficha encostada carrega o "Abre com".
    // Passa como no livre, e o mestre recebe o aviso de quem abriu e com quê.
    if (travel.key !== undefined && barra === undefined) {
      const used: PinKeyUse = { playerId, playerName: record.name, itemName: travel.key, pinLabel }
      // `travel.from` é cópia (sceneId garantido): a cena de fundo se reconhece pelo id, não pela identidade.
      if (travel.from.sceneId !== world.open.sceneId) used.sceneName = travel.from.name
      return { ...transferResult(playerId, clientId, record.name, travel, world), pinKeyUsed: used }
    }
    // O destino que o mestre LEU vai junto: é com ele que o "Deixar ir" confere.
    // Pedido do mestre: nada disto vai ao jogador (`outbound` vazio).
    const travelRequest: TravelRequest = {
      requestId,
      playerId,
      playerName: record.name,
      pinLabel,
      toSceneId: travel.to.sceneId,
      toSceneName: travel.to.name,
      ...(cabine === null ? {} : { cabine: cabine.nome }),
    }
    if (trancada) travelRequest.trancada = true
    // Só no modo passe: o pedido de sempre continua sem o campo.
    if (semPasse) travelRequest.motivo = 'sem-passe'
    // ESCOLHER FICHAS NO PINO: o mestre lê o nome de verdade (o do mapa dele), não o do recorte.
    if (travel.chosen !== undefined) {
      travelRequest.tokenNames = travel.chosen.map((t) => travel.from.map.tokens.find((own) => own.id === t.id)?.name ?? t.name)
    }
    // Barrada do outro lado: o mestre lê quem barrou, e o "Deixar ir" dele quebra a barra.
    if (barra !== undefined) travelRequest.barradaPor = barra.playerName
    // `fromSceneId` e `requestedAt`: a idade e a distância AGORA que a Caixa de Pedidos relê.
    // `request`: o aviso que o mestre leu, que volta a ele se o "Deixar ir" esperar o Volto já.
    const pending: PendingTravel = {
      requestId,
      playerId,
      pinId: msg.pinId,
      exitId,
      toSceneId: travel.to.sceneId,
      partnerId: travel.partner.id,
      fromSceneId: travel.from.sceneId,
      requestedAt: at,
      request: travelRequest,
      ...embarque,
    }
    if (trancada) pending.trancada = true
    if (msg.tokenIds !== undefined && travel.chosen !== undefined) {
      pending.tokenIds = [...msg.tokenIds]
      pending.chosenReach = pinTravelChosenReach(travel.chosen, travel.pin, travel.from.map.grid)
    }
    if (barra !== undefined) pending.barradaPorId = barra.playerId
    pendingTravels.set(playerId, pending)
    // Caiu em pedido só por causa da barra: o jogador leu "Passando…" (ninguém
    // decide) e agora espera o mestre. Avisa só isso — nem quem barrou, nem que
    // há barra — para a tela trocar para "Aguardando o mestre…".
    const outbound: Outbound[] = barra !== undefined && iaDireto ? [{ clientId, msg: { type: 'pin.travel.pending' } }] : []
    return { outbound, travelRequest: { ...travelRequest } }
  }

  /** A ficha que viaja carrega o passe do pino? Lida no mapa do mestre, não no recorte. */
  function travelTokenHasPass(travel: ValidTravel): boolean {
    const doMestre = travel.from.map.tokens.find((t) => t.id === travel.token.id)
    return doMestre !== undefined && tokenHasPass(travel.pin.passe, doMestre)
  }

  /**
   * CABINE DE TRANSPORTE — as cabines em que OUTRO jogador embarcou: um pedido
   * pendente que saiu da parada onde a cabine ainda está. Para `playerId`, a
   * parada dessas cabines diz "ocupada" e não leva. O próprio embarque não
   * conta (ele é quem está dentro). A cabine que saiu da parada do embarque (o
   * mestre a levou) não está mais ocupada: o "Deixar ir" dele recusaria.
   */
  function ocupadasPorOutros(playerId: string, world: HostWorld): Set<string> {
    const ocupadas = new Set<string>()
    if (world.cabines === undefined || world.cabines.length === 0) return ocupadas
    for (const pending of pendingTravels.values()) {
      if (pending.playerId === playerId || pending.embarque === undefined) continue
      const { cabineId, parada } = pending.embarque
      const cabine = world.cabines.find((c) => c.id === cabineId)
      if (cabine !== undefined && sameDestination(cabine.atual, parada)) ocupadas.add(cabineId)
    }
    return ocupadas
  }

  /**
   * CABINE DE TRANSPORTE — "Chamar a cabine". Vale só pela parada de uma
   * cabine, na cena do jogador, VISÍVEL para ele agora (a mesma regra da névoa
   * do recorte: id adivinhado não chama nada), não trancada, sem a cabine ali
   * e que ainda não chamou; e o jogador precisa ter ficha na cena (é ela que
   * entra na fila). Qualquer falha morre em silêncio, como o sinal: o jogador
   * não descobre por que, e o recorte continua dizendo "longe".
   */
  function handleCabineCall(clientId: string, msg: CabineCallMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const at = now()
    const last = lastCabineCallAt.get(playerId)
    if (last !== undefined && at - last < CABINE_CALL_MIN_INTERVAL_MS) return { outbound: [] }
    const scene = sceneFor(playerId, world)
    // Cena pausada: a cabine não é chamada, e o silêncio é o das outras recusas (o aviso da pausa já está na tela).
    if (scene === null || scene.sceneId === null || inPausedScene(scene)) return { outbound: [] }
    const pin = scene.map.pins.find((p) => p.id === msg.pinId)
    const cabine = pin === undefined || pin.kind !== 'viagem' ? null : cabineDaParada(world.cabines, scene.sceneId, pin.id)
    if (pin === undefined || cabine === null || passageOf(pin) === 'trancada') return { outbound: [] }
    const memory = memoryFor(playerId, scene.map, world)
    const view = filterMapForPlayer(scene.map, playerId, ownership, tokenRadiusIn(playerId, scene.map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return { outbound: [] }
    // O limite conta a partir daqui: só a parada que o jogador VÊ gasta a vez.
    // Antes do recorte, um id adivinhado de parada escondida (névoa, "Quem vê")
    // gastaria a vez, e a chamada seguinte, morta no limite, diria a ele que
    // aquela parada existe — o id inexistente não gasta.
    lastCabineCallAt.set(playerId, at)
    if (cabineNaParada(world.cabines, scene.sceneId, pin.id) !== 'longe') return { outbound: [] }
    const owned = new Set(ownership[playerId] ?? [])
    let token: Token | null = null
    for (const t of view.map.tokens) {
      if (!owned.has(t.id)) continue
      if (token === null || Math.hypot(t.x - pin.x, t.y - pin.y) < Math.hypot(token.x - pin.x, token.y - pin.y)) token = t
    }
    if (token === null) return { outbound: [] }
    return {
      outbound: [],
      chamadaDeCabine: {
        cabineId: cabine.id,
        chamada: { parada: { sceneId: scene.sceneId, pinId: pin.id }, tokenId: token.id, nome: token.name },
        jogador: record.name,
        cabine: cabine.nome,
        cena: scene.name,
      },
    }
  }

  return {
    ocupadasPorOutros, validTravel, handleTravelRequest, handleCabineCall,
  }
}
