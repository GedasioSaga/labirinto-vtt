import { type MapData, type RegionPoint, type Token, type TokenContract } from '../../types/map'
import { pointInRing } from '../../lib/floorContour'
import { isPointExplored } from '../../lib/exploration'
import { signalAsToken, nearestTokenTo, inAnyRing, tokensTheTableSees } from './utilidadesDaSessao'
import { type HostScene, type HostWorld, sceneKey } from './mundoDaSessao'
import { type Outbound, type HostSignal, PEEK_DURATION_MS, type PointActionRequest, type PlayerStatus } from './tiposDosPedidos'
import { aneisQueNaoPassam, comAsSalasDela, playerEyeTokens, salasSecretasPara, type QuemVe, filterMapForPlayer, diceRollForPlayer, fichasNaCamadaDoJogador, zonaAbertaA } from '../../lib/fogFilter'
import { hazardsOf } from '../../lib/hazards'
import { type SignalMessage, type HostMessage, type DoorPeekMessage, type DiceRollMessage, type DestinationMessage, type PlayerLaserMessage, type PointActionMessage } from '../protocol'
import { type HostResult } from './resultadoDaSessao'
import { SIGNAL_MIN_INTERVAL_MS, signalColor, type DestinationMark, DESTINATION_MIN_INTERVAL_MS } from '../../lib/signals'
import { type HostDiceRoll, type DiceRequest, type RollDie, rollDice } from '../../lib/dice'
import { DOOR_TOGGLE_MIN_INTERVAL_MS, DICE_ROLL_MIN_INTERVAL_MS, MEDIDA_JANELA_MS, MEDIDA_MAX_POR_JANELA, PLAYER_LASER_WINDOW_MS, PLAYER_LASER_MAX_PER_WINDOW } from './limitesDaSessao'
import { tokenReachesDoor } from '../../lib/doorReach'
import { selectedTokenColor } from '../../lib/tokenColor'
import { tokenPublicNameMode } from '../../lib/tokenPublicName'
import { type PlayerRecord } from './registrosDaSessao'
import { type MedidaCompartilharMessage } from '../protocoloDaMedida'
import type { DiceRolarMessage } from '../protocoloDosDados'
import { medidaCabeNoMapa } from '../../lib/batalha/ferramentasDoJogador'
import { isPointInsideMap, POINT_ACTION_MIN_INTERVAL_MS, MAX_PENDING_POINT_ACTIONS_PER_PLAYER, roomNameAt, hiddenCluesAt, type PointActionKind } from '../../lib/pointActions'
import { type PlayerMemory } from '../memoriaNoHost'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'

// SINAIS NA SESSÃO: o que o jogador aponta na mesa. O sinal (e o eco aos colegas), a espiada
// pela porta, o dado, o destino marcado, o laser, a medida mandada ao mestre e a ação no ponto.
// Saiu de hostSession.ts (Fase 3).

export interface ContextoDosSinais {
  now: () => number
  randomId: () => string
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  lastSignal: Map<string, { at: number; x: number; y: number; relayed: boolean }>
  lastDoorToggleAt: Map<string, number>
  lastDiceRollAt: Map<string, number>
  rollDie: RollDie
  laserWindows: Map<string, { start: number; count: number }>
  medidaWindows: Map<string, { start: number; count: number }>
  medidasNoMestre: Set<string>
  laserRecipients: Map<string, { scene: string; clients: Set<string> }>
  laserTableOrigins: Map<string, { key: string; byClient: Map<string, { from: string; color: string }> }>
  peeks: Map<string, { sceneKey: string; wallId: string; until: number }>
  pinAudiences: Map<string, Set<string>>
  pendingPointActions: Map<string, { playerId: string; action: PointActionKind }>
  lastPointActionAt: Map<string, number>
  /** `segredos` = as salas secretas em volta do ponto que o dono já conhecia ao marcar. */
  destinations: Map<string, { scene: string; piso: number; x: number; y: number; segredos?: readonly string[] }>
  lastDestinationAt: Map<string, number>
  sentDestinations: Map<string, string>
  secretReveals: Map<string, Set<string>>
  loansFor: (playerId: string) => Map<string, TokenContract>
  emBatalha: (scene: HostScene) => boolean
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  statusOf: (playerId: string) => PlayerStatus
  pisoOf: (playerId: string, map: MapData) => number
  floorMapOf: (playerId: string, map: MapData) => MapData
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  reply: (clientId: string, msg: HostMessage) => HostResult
}

export function criarSinaisNaSessao(ctx: ContextoDosSinais) {
  const {
    now, randomId, players, byClient, ownership, lastSignal, lastDoorToggleAt, lastDiceRollAt, rollDie, laserWindows,
    medidaWindows, medidasNoMestre, laserRecipients, laserTableOrigins, peeks, pinAudiences,
    pendingPointActions, lastPointActionAt, destinations, lastDestinationAt, sentDestinations, secretReveals,
    loansFor, emBatalha, tokenRadiusIn, statusOf, pisoOf, floorMapOf, existingMemory, memoryFor, sceneFor, reply,
  } = ctx
  // Contador das chaves de rastro: nova a cada gesto, nunca derivada do jogador.
  let laserGestureCount = 0

  /** O jogador já conhece o ponto: está na visão do último snapshot ou numa célula explorada deste mapa. */
  const knowsPoint = (playerId: string, map: MapData, point: RegionPoint): boolean => {
    const memory = existingMemory(playerId, map)
    if (memory === undefined) return false
    return memory.vision.some((ring) => ring.length >= 3 && pointInRing(point, ring)) || isPointExplored(memory.exp, point)
  }

  /** Os olhos de um jogador, as salas secretas que ele já descobriu e as zonas abertas só a ele, no piso `chao`. */
  const quemVe = (playerId: string, map: MapData, chao: MapData): QuemVe => ({
    olhos: playerEyeTokens(chao, playerId, ownership, loansFor(playerId)),
    descobertas: existingMemory(playerId, map)?.secretRooms,
    zonaAberta: zonaAbertaA(playerId, secretReveals),
  })

  /**
   * Como a ficha de quem sinaliza ou aponta chega a OUTRO jogador
   * (`receiverId`): a mais perto do ponto entre as que a mesa pode ver
   * (`tableTokens`) E que saíram no último recorte dele, com o nome e a cor da
   * cópia que ele recebeu. Só entre as de rosto (`party`): quem sinaliza é
   * sempre jogador, e o sinal do "Mercador" diria que ele é um. Nenhuma, sem
   * nome, no cinza neutro: escolher entre todas diria o nome da ficha que a sala
   * secreta, o teto fechado, a névoa ou o disfarce escondem dele.
   */
  const signalOriginFor = (receiverId: string, tableTokens: readonly Token[], map: MapData, point: RegionPoint): { from: string; color: string } => {
    const tableIds = new Set(tableTokens.map((t) => t.id))
    // Sem memória desta cena ele não recebeu ficha nenhuma dela.
    const memory = existingMemory(receiverId, map)
    const deRosto = new Set(memory?.party)
    const received = (memory?.tokens ?? []).filter((t) => tableIds.has(t.id) && deRosto.has(t.id))
    return signalAsToken(nearestTokenTo(received, point), false)
  }

  /**
   * O repasse do sinal aos colegas: só quem joga na mesma cena e já conhece o
   * ponto, e nunca ponto sob teto nem em sala secreta que só quem sinaliza
   * conhece (`aneisQueNaoPassam`). Na zona oculta e na sala secreta fechada para
   * os dois ele passa: ali todos veem chão, e o sinal que sumisse só ali é que
   * as denunciaria. Cada colega lê a ficha como ela
   * chegou a ele (`signalOriginFor`), nunca o nome da jogadora.
   */
  function relaySignalToColleagues(playerId: string, scene: HostScene, point: RegionPoint, tableTokens: readonly Token[], world: HostWorld): Outbound[] {
    const map = scene.map
    const chao = floorMapOf(playerId, map)
    const deQuem = quemVe(playerId, map, chao)
    const outbound: Outbound[] = []
    const piso = pisoOf(playerId, map)
    for (const [otherClient, otherId] of byClient) {
      if (otherId === playerId || statusOf(otherId) !== 'playing') continue
      // Quem está em outra cena não recebe: o ponto é deste mapa, e a
      // memória antiga dele desta cena diria que o sinal é para lá.
      if (sceneFor(otherId, world) !== scene) continue
      // PISOS: nem quem está em outro piso — o sinal diria que alguém anda lá.
      if (pisoOf(otherId, map) !== piso) continue
      if (!knowsPoint(otherId, map, point)) continue
      if (inAnyRing(aneisQueNaoPassam(chao, deQuem, quemVe(otherId, map, chao)), point)) continue
      outbound.push({ clientId: otherClient, msg: { type: 'signal', x: point.x, y: point.y, ...signalOriginFor(otherId, tableTokens, map, point) } })
    }
    return outbound
  }

  /**
   * ECO DO SINAL — o eco sai cheio (sem `unheard`) só quando o ponto está na
   * visão ATUAL de quem sinalizou, fora do que ele já sabe que está escondido
   * (zona oculta e teto fechado do recorte dele), e na visão ATUAL de um colega
   * desta cena cuja ficha ele está vendo agora.
   *
   * ZONA DE PERIGO: a visão do colega que conta aqui é a de raio SEM perigo.
   * A enviada ao colega já vem encolhida pela fumaça (`visionRadiusAt`),
   * inclusive a que o mestre esconde de quem sinaliza (sala que encosta em zona
   * oculta, camada escondida, teto fechado); usá-la faria a forma do eco contar
   * que existe fumaça escondida onde está o colega. O preço: colega numa fumaça
   * à vista pode não ver o ponto e o eco sair cheio mesmo assim.
   *
   * Por que não perguntar "alguém recebeu?" (`toOthers`): a resposta diria
   * - o formato da sala secreta em que a ficha dele está: dentro dela ninguém
   *   recebe, logo ao lado sim;
   * - o que um colega explorou dentro da névoa de quem sinaliza (a planta);
   * - que há colega na cena mesmo sem a ficha dele à vista.
   * As visões usadas aqui são as enviadas, montadas SEM as paredes da sala
   * secreta; então dentro e ao lado da sala o eco é o mesmo, e a entrega também
   * quando ninguém a descobriu. Só quem já está nela tem o eco cheio sem que os
   * outros recebam (o preço de não desenhar a sala).
   * Colega que só lembra o ponto (explorado, fora da visão) recebe o sinal,
   * mas não conta aqui: a exploração dele não passa na borda da sala secreta.
   *
   * DIVERGE DO PEDIDO def-sinal-some-calado ("tracejado quando ninguém
   * recebe"): nos dois casos acima o tracejado não bate com a entrega, e não
   * há regra exata sem vazar. Decisão pendente do dono do pedido.
   */
  const echoHeard = (playerId: string, scene: HostScene, world: HostWorld, point: RegionPoint): boolean => {
    const map = scene.map
    const mine = existingMemory(playerId, map)
    if (mine === undefined || !inAnyRing(mine.vision, point) || inAnyRing(mine.covered, point)) return false
    // Só os colegas de rosto: o eco cheio ao lado do vulto ou do "Mercador", e tracejado ao lado de um NPC, diria de quem é a ficha.
    const inSight = new Set(mine.party)
    // Sem perigo no mapa, a visão enviada já é a de raio cheio: não recalcula.
    const withoutHazards: MapData | null = hazardsOf(map).length === 0 ? null : { ...map, hazards: [] }
    for (const otherId of byClient.values()) {
      if (otherId === playerId || statusOf(otherId) !== 'playing' || sceneFor(otherId, world) !== scene) continue
      if (!(ownership[otherId] ?? []).some((id) => inSight.has(id))) continue
      const theirs = existingMemory(otherId, map)
      if (theirs === undefined) continue
      // Mesmo raio do snapshot do colega (`tokenRadiusIn`), só sem o perigo.
      const vision = withoutHazards === null ? theirs.vision : filterMapForPlayer(withoutHazards, otherId, ownership, tokenRadiusIn(otherId, map)).vision
      if (inAnyRing(vision, point)) return true
    }
    return false
  }

  /**
   * O mestre sempre recebe o sinal (campo `signal`) e quem sinalizou recebe o
   * eco (ver `echoHeard`). Os colegas recebem pela regra de
   * `relaySignalToColleagues` (só quem já conhece o ponto, fora de zona oculta
   * ativa), menos no sinal `audience: 'master'` (o do toque longo, antes do menu).
   *
   * "Sinalizar" no menu depois do toque longo repete o MESMO ponto: a qualquer
   * tempo (dentro ou fora do intervalo mínimo), estende o sinal discreto aos
   * colegas, uma vez, sem novo ping nem bipe no mestre (ele já recebeu).
   *
   * Sinal fora do mapa, de quem não joga ou antes do intervalo mínimo é
   * descartado em silêncio (não é mensagem malformada).
   */
  function handleSignal(clientId: string, msg: SignalMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const map = scene.map
    if (msg.x < 0 || msg.y < 0 || msg.x > map.width * map.grid || msg.y > map.height * map.grid) return { outbound: [] }
    const point = { x: msg.x, y: msg.y }
    const ownTokens = tokensTheOwnerSees(playerId, map)
    // Quem sinaliza lê a ficha dele como ele a vê (nome real); cada outro, como
    // ela chegou a ele (`signalOriginFor`).
    const echoToken = nearestTokenTo(ownTokens, point)
    const tableTokens = tokensTheTableSees(ownTokens, map)
    const message: HostMessage = { type: 'signal', x: msg.x, y: msg.y, ...signalAsToken(echoToken, true) }
    const toColleagues = msg.audience !== 'master'
    const at = now()
    const last = lastSignal.get(playerId)
    // Estender não depende do relógio: o menu fica aberto o quanto a pessoa
    // leva para ler, e o ponto idêntico ao do gesto (px de mundo exato) é o
    // Sinalizar desse menu. Fora da janela, virar sinal novo pingaria o
    // mestre de novo pelo mesmo ponto.
    if (last !== undefined && toColleagues && !last.relayed && last.x === msg.x && last.y === msg.y) {
      last.relayed = true
      // O repasse conta no limite de 1 por segundo, para os colegas não receberem em rajada.
      last.at = at
      return { outbound: relaySignalToColleagues(playerId, scene, point, tableTokens, world) }
    }
    if (last !== undefined && at - last.at < SIGNAL_MIN_INTERVAL_MS) return { outbound: [] }
    lastSignal.set(playerId, { at, x: msg.x, y: msg.y, relayed: toColleagues })

    // Eco de quem sinalizou: `unheard` quando nenhum colega À VISTA vê o ponto —
    // não quando ninguém recebeu (os dois divergem; ver `echoHeard`).
    // NÃO é "nenhum repasse saiu": isso viraria oráculo (ver `echoHeard`).
    const echo: HostMessage = echoHeard(playerId, scene, world, point) ? message : { ...message, unheard: true }
    const outbound: Outbound[] = [{ clientId, msg: echo }]
    if (toColleagues) outbound.push(...relaySignalToColleagues(playerId, scene, point, tableTokens, world))
    // O mestre vê a jogadora real, na cor da FICHA dela (a do laser e da marca;
    // sem cor, a fixa dela), e o nome real da ficha junto.
    const signal: HostSignal = { playerId, name: record.name, color: laserColorOf(playerId, map), x: msg.x, y: msg.y }
    if (echoToken !== null) signal.tokenName = echoToken.name
    // Mesma regra de `backgroundSceneId`: a cena aberta e o mapa solto não levam o campo.
    if (scene !== world.open && scene.sceneId !== null) signal.background = { sceneId: scene.sceneId, name: scene.name }
    return { outbound, signal }
  }

  /**
   * DADO ROLADO NA SALA: quem recebe a rolagem é a MESA INTEIRA — todo jogador
   * conectado, em qualquer cena, jogando ou aguardando a ficha. A rolagem não
   * diz nada de onde ninguém está (`diceRollForPlayer` só deixa passar quem
   * rolou, o dado e o resultado), então não há o que recortar por cena. A
   * escondida do mestre o recorte devolve `null`, e ela não sai para ninguém.
   * A RESERVADA (`soMestre`, 22/12/2026) volta só a quem rolou (`deQuem`): os outros nem sabem que houve rolagem.
   */
  const diceOutbound = (roll: HostDiceRoll, deQuem?: string): Outbound[] =>
    // Um objeto por destinatário: quem despacha pode mexer num sem tocar o dos outros.
    [...byClient.keys()].flatMap((clientId): Outbound[] => {
      const forPlayer = diceRollForPlayer(roll, clientId === deQuem ? 'quemRolou' : 'mesa')
      return forPlayer === null ? [] : [{ clientId, msg: { type: 'dice.rolled', roll: forPlayer } }]
    })

  /**
   * "Espiar" pela porta FECHADA encostada no token do jogador. Mesma autoridade
   * do `door.toggle` (e o mesmo limite por jogador): porta visível para ele
   * agora e token perto. Trancada NÃO recusa — espiar pela fechadura é
   * justamente o que se faz numa porta trancada. Porta aberta não tem o que
   * espiar e não faz nada. Porta que o mestre marcou sem espiar
   * (`DoorState.semEspiar`) recusa com `no_peek`, que só diz "não dá para
   * espiar aqui" — nada do outro lado, nem do cadeado; o jogador já recebe a
   * marca na porta que vê. Aceito, a visão DELE atravessa a porta por
   * `PEEK_DURATION_MS` (`peekingFor`); a porta do mestre não muda.
   */
  function handleDoorPeek(clientId: string, msg: DoorPeekMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const map = scene.map
    const at = now()
    const last = lastDoorToggleAt.get(playerId)
    if (last !== undefined && at - last < DOOR_TOGGLE_MIN_INTERVAL_MS) return { outbound: [] }
    lastDoorToggleAt.set(playerId, at)

    const reject = (reason: 'far' | 'not_visible' | 'no_peek'): HostResult => reply(clientId, { type: 'door.toggle.rejected', wallId: msg.wallId, reason })
    const wall = map.walls.find((w) => w.id === msg.wallId)
    if (wall === undefined || wall.door === null) return reject('not_visible')
    const memory = memoryFor(playerId, map, world)
    // Sem o espiar de antes: a porta tem de estar à vista pela visão de sempre,
    // no período da cena (Luz L3: à noite, a visão curta e o claro das luzes).
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), undefined, secretReveals)
    // Porta secreta nunca entra aqui: para o jogador ela é parede (`lib/fogFilter.ts`).
    if (!view.visibleDoorIds.includes(wall.id)) return reject('not_visible')
    // Aberta, trancada ou não, responde igual: o jogador a recebe aberta e sem cadeado, e o pedido não pode contar o resto.
    if (wall.door.open) return { outbound: [] }
    // Depois da visibilidade: porta que ele não vê recusa como qualquer parede, sem dizer que é porta.
    if (wall.door.semEspiar === true) return reject('no_peek')
    const owned = quemPisaNoChao(map, ownership[playerId])
    const near = view.map.tokens.some((t) => owned.has(t.id) && tokenReachesDoor(t, wall, map.grid))
    if (!near) return reject('far')
    peeks.set(playerId, { sceneKey: sceneKey(scene), wallId: wall.id, until: at + PEEK_DURATION_MS })
    return { outbound: [], peek: { playerId, playerName: record.name, wallId: wall.id } }
  }

  const newDiceRoll = (request: DiceRequest, from: string): HostDiceRoll => {
    const { results, total } = rollDice(request, rollDie)
    const mais = request.mais === undefined ? {} : { mais: request.mais.map((termo) => ({ ...termo })) }
    return { id: randomId(), from, count: request.count, sides: request.sides, modifier: request.modifier, ...mais, results, total, at: now() }
  }

  /**
   * O jogador PEDE a rolagem; quem rola é o host. Rolagem de quem não entrou
   * recusa; a de dentro do intervalo mínimo morre em silêncio (não é mensagem
   * malformada, é dedo apressado ou laço).
   */
  function handleDiceRoll(clientId: string, msg: DiceRollMessage | DiceRolarMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined) return { outbound: [] }
    const at = now()
    const last = lastDiceRollAt.get(playerId)
    if (last !== undefined && at - last < DICE_ROLL_MIN_INTERVAL_MS) return { outbound: [] }
    lastDiceRollAt.set(playerId, at)
    const rolada = newDiceRoll(msg, record.name)
    const roll: HostDiceRoll = msg.type === 'dice.rolar' && msg.soMestre === true ? { ...rolada, soMestre: true } : rolada
    return { outbound: diceOutbound(roll, clientId), diceRoll: roll }
  }

  /**
   * As fichas DELE que o recorte manda ao próprio dono (`ownTokens` de
   * `filterMapForPlayer`): fora da camada Fichas escondida e não ocultas. A
   * ficha que o mestre guarda (hidden) não dá nome nem cor nem ao dono.
   */
  const tokensTheOwnerSees = (playerId: string, map: MapData): Token[] => {
    const owned = ownership[playerId] ?? []
    return fichasNaCamadaDoJogador(map).filter((t) => owned.includes(t.id) && !t.hidden)
  }

  /** A cor do laser do jogador NA TELA DO MESTRE: a da ficha DELE nesta cena; sem cor, a fixa dele (`signalColor`). O sinal e o laser da mesa leem a ficha (`signalAsToken`). */
  const laserColorOf = (playerId: string, map: MapData): string => corDasFichas(playerId, map.tokens)

  /**
   * A cor do jogador na tela de um COLEGA, ao lado do nome dele (a marca de destino, o caminho mostrado): só a da ficha que
   * todos leem com o próprio nome. A da disfarçada, junto do nome do jogador, diria quem é o "Mercador" da mesma cor.
   */
  const corParaColegas = (playerId: string, map: MapData): string =>
    corDasFichas(playerId, map.tokens.filter((t) => tokenPublicNameMode(t.publicName) === 'same'))

  const corDasFichas = (playerId: string, tokens: readonly Token[]): string => {
    const owned = ownership[playerId] ?? []
    for (const t of tokens) {
      if (!owned.includes(t.id)) continue
      const chosen = selectedTokenColor(t)
      if (chosen !== null) return chosen
    }
    return signalColor(playerId)
  }

  /**
   * Tira a marca de quem não está mais onde a pôs: perdeu a última ficha, ou
   * a ficha dele está em outra cena ou em outro piso. Uma marca "vamos para
   * cá" de quem já foi embora mandaria o grupo a lugar nenhum — e diria onde
   * ele esteve.
   */
  const pruneDestinations = (world: HostWorld): void => {
    for (const [ownerId, mark] of destinations) {
      const scene = statusOf(ownerId) === 'playing' ? sceneFor(ownerId, world) : null
      if (scene === null || sceneKey(scene) !== mark.scene || pisoOf(ownerId, scene.map) !== mark.piso) destinations.delete(ownerId)
    }
  }

  /**
   * As marcas que `playerId` pode ver agora: só as da cena DELE; a própria
   * sempre; a dos outros só em ponto que ele já conhece (visão do último
   * snapshot ou explorado), fora de teto e de sala secreta que o dono da marca
   * conhecia ao marcar e ele ainda não — a mesma regra do sinal. Vale a hora da
   * marca: se o dono descobre a sala depois, a marca não some da tela dos outros. Quem
   * aguarda, ou não está em cena nenhuma, vê lista vazia.
   */
  const destinationsFor = (playerId: string, world: HostWorld): DestinationMark[] => {
    if (statusOf(playerId) !== 'playing') return []
    const scene = sceneFor(playerId, world)
    if (scene === null) return []
    const key = sceneKey(scene)
    const chao = floorMapOf(playerId, scene.map)
    const eu = quemVe(playerId, scene.map, chao)
    const tetos = aneisQueNaoPassam(chao, eu, eu)
    const fechadas = new Set(salasSecretasPara(chao, eu.olhos, eu.descobertas).fechadas.map((sala) => sala.id))
    const piso = pisoOf(playerId, scene.map)
    const marks: DestinationMark[] = []
    for (const [ownerId, mark] of destinations) {
      // PISOS: a marca de quem está em outro piso diria onde ele quer ir lá — e apontaria o lugar errado aqui.
      if (mark.scene !== key || mark.piso !== piso) continue
      const owner = players.get(ownerId)
      if (owner === undefined) continue
      const mine = ownerId === playerId
      if (!mine) {
        const point = { x: mark.x, y: mark.y }
        if (inAnyRing(tetos, point) || mark.segredos?.some((id) => fechadas.has(id)) === true) continue
        if (!knowsPoint(playerId, scene.map, point)) continue
      }
      marks.push({ x: mark.x, y: mark.y, from: owner.name, color: mine ? laserColorOf(ownerId, scene.map) : corParaColegas(ownerId, scene.map), mine })
    }
    return marks
  }

  /**
   * A lista de marcas de cada jogador conectado, SÓ para quem a lista mudou
   * desde a última mandada. Chamada depois dos snapshots: é a visão nova que
   * decide o que cada um já conhece.
   */
  const destinationUpdates = (world: HostWorld): Outbound[] => {
    pruneDestinations(world)
    return [...byClient].flatMap(([clientId, playerId]) => destinationUpdateFor(clientId, playerId, world))
  }

  /** A lista de um jogador só, se mudou. Quem chama já passou por `pruneDestinations`. */
  const destinationUpdateFor = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    const marks = destinationsFor(playerId, world)
    const key = JSON.stringify(marks)
    if (key === (sentDestinations.get(playerId) ?? '[]')) return []
    sentDestinations.set(playerId, key)
    return [{ clientId, msg: { type: 'destinations', marks } }]
  }

  /**
   * MARCA "VAMOS PARA CÁ": põe, move ou tira a marca de quem manda, e devolve
   * a lista nova a cada um cuja lista mudou. O mestre lê pelo `listPlayers`.
   * Ponto fora do mapa, de quem não joga ou antes do intervalo mínimo morre
   * em silêncio, como o sinal.
   */
  function handleDestination(clientId: string, msg: DestinationMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if ('clear' in msg) {
      if (!destinations.delete(playerId)) return { outbound: [] }
      return { outbound: destinationUpdates(world) }
    }
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const map = scene.map
    if (msg.x < 0 || msg.y < 0 || msg.x > map.width * map.grid || msg.y > map.height * map.grid) return { outbound: [] }
    const at = now()
    const last = lastDestinationAt.get(playerId)
    if (last !== undefined && at - last < DESTINATION_MIN_INTERVAL_MS) return { outbound: [] }
    lastDestinationAt.set(playerId, at)
    const chao = floorMapOf(playerId, map)
    const eu = quemVe(playerId, map, chao)
    const segredos = salasSecretasPara(comAsSalasDela(chao, eu.zonaAberta), eu.olhos, eu.descobertas).abertas.filter((sala) => inAnyRing([sala.points], msg)).map((sala) => sala.id)
    destinations.set(playerId, { scene: sceneKey(scene), piso: pisoOf(playerId, map), x: msg.x, y: msg.y, segredos })
    return { outbound: destinationUpdates(world) }
  }

  /**
   * Fim do gesto: `off` só a quem recebeu algum ponto dele E ainda joga na
   * mesma cena de quem aponta, e o mestre sempre. Quem trocou de cena no meio
   * do gesto (ou quem aponta viajou) não recebe: o `off` leva nome e cor, e
   * quem está em outra cena não recebe nada pelo socket. A ponta que ficou na
   * tela dele se apaga sozinha (REMOTE_LASER_IDLE_MS).
   */
  function endPlayerLaser(playerId: string, record: PlayerRecord, world: HostWorld): HostResult {
    const scene = sceneFor(playerId, world)
    const color = scene === null ? signalColor(playerId) : laserColorOf(playerId, scene.map)
    const outbound: Outbound[] = []
    const gesture = laserRecipients.get(playerId)
    // Quem recebeu ponto do gesto recebeu também a origem dele (o lote grava as duas juntas).
    const origins = laserTableOrigins.get(playerId)
    if (scene !== null && gesture !== undefined && origins !== undefined && gesture.scene === sceneKey(scene)) {
      for (const otherClient of gesture.clients) {
        // Quem caiu no meio do gesto não tem mais socket para o aviso.
        const otherId = byClient.get(otherClient)
        if (otherId === undefined || statusOf(otherId) !== 'playing') continue
        if (sceneFor(otherId, world) !== scene) continue
        // Quem recebeu ponto recebeu a origem junto (o lote grava as duas); sem ela, nada a repetir.
        const origin = origins.byClient.get(otherClient)
        if (origin === undefined) continue
        outbound.push({ clientId: otherClient, msg: { type: 'laser', off: true, key: origins.key, ...origin } })
      }
    }
    laserRecipients.delete(playerId)
    laserTableOrigins.delete(playerId)
    return { outbound, playerLaser: { playerId, name: record.name, color, update: { off: true }, onOpenScene: scene === world.open } }
  }

  /**
   * LASER DO JOGADOR. Vai ao mestre (inteiro) e a quem joga NA MESMA CENA — e,
   * de cada lote, cada um recebe só os pontos que já conhece (visão do último
   * snapshot ou explorado) e fora do que não passa entre os dois
   * (`aneisQueNaoPassam`): a mesma regra do sinal, ponto a ponto, porque o rastro
   * que atravessa o escuro desenharia o formato do que o outro nunca viu. Lote de
   * quem aguarda, fora do mapa ou acima do teto por segundo morre em silêncio.
   * Quem aponta não recebe eco: a tela dele desenha o próprio rastro na hora.
   */
  /** A marca do jogador some da tela do mestre (só quando havia uma: a queda de quem nunca mediu não manda nada). */
  function apagarMedidaNoMestre(playerId: string): Pick<HostResult, 'medidaDoJogador'> {
    medidaWindows.delete(playerId)
    if (!medidasNoMestre.delete(playerId)) return {}
    return { medidaDoJogador: { playerId, apagar: true } }
  }

  /**
   * COMPARTILHAR COM O MESTRE (B6). A medida vai só ao integrador (a tela do
   * mestre): `outbound` fica vazio, nenhum jogador recebe nada. Inválida (fora
   * do mapa da cena dele, Círculo/Cone/Visão fora da batalha), de quem aguarda
   * ou acima do teto por segundo: descartada em silêncio.
   */
  function handleMedidaDoJogador(clientId: string, msg: MedidaCompartilharMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return { outbound: [] }
    const record = players.get(playerId)
    if (record === undefined) return { outbound: [] }
    const at = now()
    const quota = medidaWindows.get(playerId)
    if (quota === undefined || at - quota.start >= MEDIDA_JANELA_MS) medidaWindows.set(playerId, { start: at, count: 1 })
    else if (quota.count >= MEDIDA_MAX_POR_JANELA) return { outbound: [] }
    else quota.count += 1
    if (msg.medida === null) {
      if (!medidasNoMestre.delete(playerId)) return { outbound: [] }
      return { outbound: [], medidaDoJogador: { playerId, apagar: true } }
    }
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const map = scene.map
    const batalha = emBatalha(scene)
    if (!medidaCabeNoMapa(msg.medida, { colunas: map.width, linhas: map.height, grid: map.grid }, batalha)) return { outbound: [] }
    medidasNoMestre.add(playerId)
    return {
      outbound: [],
      medidaDoJogador: { playerId, name: record.name, color: laserColorOf(playerId, map), mapId: map.id, emBatalha: batalha, medida: msg.medida },
    }
  }

  function handlePlayerLaser(clientId: string, msg: PlayerLaserMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined) return { outbound: [] }
    if ('off' in msg) return endPlayerLaser(playerId, record, world)
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const map = scene.map
    const inside = msg.points.filter((p) => p.x >= 0 && p.y >= 0 && p.x <= map.width * map.grid && p.y <= map.grid * map.height)
    const firstInside = inside[0]
    if (firstInside === undefined) return { outbound: [] }
    const at = now()
    const quota = laserWindows.get(playerId)
    if (quota === undefined || at - quota.start >= PLAYER_LASER_WINDOW_MS) laserWindows.set(playerId, { start: at, count: 1 })
    else if (quota.count >= PLAYER_LASER_MAX_PER_WINDOW) return { outbound: [] }
    else quota.count += 1

    // O mestre vê a jogadora na cor dela; cada outro lê a ficha mais perto do
    // começo do lote, como ela chegou a ele (mesma regra do sinal).
    const color = laserColorOf(playerId, map)
    const tableTokens = tokensTheTableSees(tokensTheOwnerSees(playerId, map), map)
    const origins = laserTableOrigins.get(playerId) ?? { key: `laser-${(laserGestureCount += 1)}`, byClient: new Map() }
    laserTableOrigins.set(playerId, origins)
    // PISOS: o veto é o do piso de quem aponta.
    const chao = floorMapOf(playerId, map)
    const deQuem = quemVe(playerId, map, chao)
    const piso = pisoOf(playerId, map)
    const outbound: Outbound[] = []
    const here = sceneKey(scene)
    let recipients = laserRecipients.get(playerId)
    // Lista de outra cena = gesto antigo cujo `off` se perdeu: não vale aqui.
    if (recipients !== undefined && recipients.scene !== here) {
      laserRecipients.delete(playerId)
      recipients = undefined
    }
    for (const [otherClient, otherId] of byClient) {
      if (otherId === playerId || statusOf(otherId) !== 'playing') continue
      // Outra cena: o ponto é deste mapa, e nem o nome de quem aponta vai para lá.
      if (sceneFor(otherId, world) !== scene) continue
      // PISOS: outro piso também não — o rastro diria onde alguém anda lá.
      if (pisoOf(otherId, map) !== piso) continue
      const blocked = aneisQueNaoPassam(chao, deQuem, quemVe(otherId, map, chao))
      const visible = inside.filter((p) => !inAnyRing(blocked, p) && knowsPoint(otherId, map, p))
      if (visible.length === 0) continue
      const origin = signalOriginFor(otherId, tableTokens, map, firstInside)
      origins.byClient.set(otherClient, origin)
      outbound.push({ clientId: otherClient, msg: { type: 'laser', points: visible, key: origins.key, ...origin } })
      if (recipients === undefined) {
        recipients = { scene: here, clients: new Set() }
        laserRecipients.set(playerId, recipients)
      }
      recipients.clients.add(otherClient)
    }
    return { outbound, playerLaser: { playerId, name: record.name, color, update: { points: inside }, onOpenScene: scene === world.open } }
  }

  /**
   * AÇÃO NO PONTO: o pedido vai SÓ ao mestre (campo `pointAction`). Nenhum
   * jogador recebe nada — nem quem está na mesma cena, nem quem pediu: o ponto
   * pode estar numa sala secreta, e o nome dela é leitura do mestre. De quem
   * não joga ou sem cena: descartado em silêncio, como o sinal. Fora do mapa
   * e os dois limites respondem ao jogador, para a tela dele não ficar
   * esperando um pedido que nunca chegou ao mestre.
   */
  function handlePointAction(clientId: string, msg: PointActionMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const map = scene.map
    // Fora do mapa responde: calado, a tela do jogador ficaria "esperando o
    // mestre" para sempre (a câmera dele arrasta além da borda).
    if (!isPointInsideMap(map, msg.x, msg.y)) return reply(clientId, { type: 'point.action.rejected', reason: 'out_of_map' })
    const at = now()
    const last = lastPointActionAt.get(playerId)
    if (last !== undefined && at - last < POINT_ACTION_MIN_INTERVAL_MS) return reply(clientId, { type: 'point.action.rejected', reason: 'too_soon' })
    const waiting = [...pendingPointActions.values()].filter((pending) => pending.playerId === playerId).length
    if (waiting >= MAX_PENDING_POINT_ACTIONS_PER_PLAYER) return reply(clientId, { type: 'point.action.rejected', reason: 'pending' })
    lastPointActionAt.set(playerId, at)

    const requestId = randomId()
    pendingPointActions.set(requestId, { playerId, action: msg.action })
    const point = { x: msg.x, y: msg.y }
    // PISOS: a sala do piso de quem pediu; o mapa inteiro daria a menor sala de outro piso no mesmo x/y.
    const floorMap = floorMapOf(playerId, map)
    const request: PointActionRequest = {
      requestId,
      playerId,
      playerName: record.name,
      color: signalColor(playerId),
      action: msg.action,
      x: point.x,
      y: point.y,
      roomName: roomNameAt(floorMap, point),
      sceneId: scene.sceneId,
      sceneName: scene.name,
      background: scene !== world.open && scene.sceneId !== null,
    }
    // O que o mestre escondeu na sala do chamado vira "Entregar: …" na linha dele.
    const pistas = hiddenCluesAt(floorMap, point)
    if (pistas.length > 0) request.pistas = pistas
    return { outbound: [], pointAction: request }
  }

  const forgetPointActionsOf = (playerId: string): void => {
    lastPointActionAt.delete(playerId)
    for (const [requestId, pending] of [...pendingPointActions]) {
      if (pending.playerId === playerId) pendingPointActions.delete(requestId)
    }
  }

  return {
    pruneDestinations, destinationUpdateFor, forgetPointActionsOf, laserColorOf, corParaColegas, handleSignal, handleDestination,
    handleDoorPeek, handlePlayerLaser, handleMedidaDoJogador, handlePointAction, handleDiceRoll, newDiceRoll,
    diceOutbound, apagarMedidaNoMestre, destinationUpdates,
  }
}
