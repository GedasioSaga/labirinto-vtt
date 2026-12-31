import { type MapData, type Wall, type DoorState, type Token, type Pin, type TokenContract } from '../../types/map'
import { type HostWorld, type HostScene, sceneKey, allScenes } from './mundoDaSessao'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { tokenReachesDoor, tokenInDoorway, doorOpensFrom, distanceToWall } from '../../lib/doorReach'
import { keyForDoor } from '../../lib/doorKey'
import { DOOR_TOGGLE_MIN_INTERVAL_MS, HIDE_REQUEST_MIN_INTERVAL_MS, PEDIDO_LOJA_MIN_INTERVAL_MS } from './limitesDaSessao'
import { type PedidoDevagar } from '../protocoloDoDevagar'
import { type HostResult } from './resultadoDaSessao'
import { type DoorToggleMessage, type DoorToggleRejection, type DoorUseKeyMessage, type DoorBarMessage, type PinBarMessage, type DoorRequestMessage, type DoorRequestRejection, type DoorRequestAnswer, type HostMessage, type TokenHideRequestMessage, type TokenHideRejection, type PinTakeRejection, type PinTakeMessage, type PinBuyMessage, type PinBuyRejection, type PinLeverMessage, type PinLeverRejection } from '../protocol'
import { fichaDoLadoAlcanca, type LadoDaPorta, ladoDaPorta } from '../../lib/ferrolho'
import { type DoorKeyUse, type BarDispute, type TrancaAviso, type DoorRequest, type HideRequest, type ItemRequest, type PurchaseRequest, type PlayerStatus, type PedidoDoMundo } from './tiposDosPedidos'
import { type Ferrolho, type PendingDoor, type PendingHide, type PendingItem, type PendingPurchase, type PlayerRecord, type PendingBarDispute, type Barra } from './registrosDaSessao'
import { passageOf, pinSummary } from '../../lib/pins'
import { alcancaPino } from '../../regras/alcance'
import { fechadoPara } from '../../regras/pinos/quemVe'
import { alcancaOBalcao } from '../../regras/populacao/loja/encostar'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { clampTokenActionReply } from '../../lib/tokenActions'
import { type ItemNoMapa, acharItemNoMapa, fichaAlcancaItem, pegarItemChange } from '../../lib/itemNoMapa'
import { carriedItemsOf, quantidadeDe } from '../../lib/items'
import { ehRefDeMidia } from '../../lib/midia'
import { itemAVenda, textoDoPrecoDaBanca, precoEmMoedas } from '../../lib/loja'
import { bolsaPaga } from '../../lib/vendaDaLoja'
import { moedasDe } from '../../lib/troca'
import { aguaLigadaDe, nivelAoPuxar, linkedDoorOf } from '../../lib/lever'
import { objetoMudaOMundo } from '../../regras/mundoQueMuda'
import { nomeComSinalParaOMestre } from '../../regras/nomeDoVerbete'
import { fichaAlcancaObjeto } from '../objetoNoHost'
import { type PlayerMemory } from '../memoriaNoHost'
import { type ToqueDaAutomacao, type ToqueNaLista, type ToqueParaALista } from './automacaoNaSessao'
import { BALCAO_MIN_INTERVAL_MS, type ContextoDoBalcao, criarBalcaoNaSessao, type PinoAoAlcance } from './balcaoNaSessao'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'
import { criarLojaNaSessao, type ContextoDaLoja } from './lojaNaSessao'

// PORTAS E PINOS NA SESSÃO: abrir e fechar porta, a chave, o ferrolho e a barra do pino,
// o pedido da porta trancada, e no pino o esconder-se, pegar, comprar e a alavanca.
// Saiu de hostSession.ts (Fase 3).

export interface ContextoDasPortasEPinos extends Pick<ContextoDoBalcao, 'periodoAqui' | 'acervo' | 'itemParaElas'>, Pick<ContextoDaLoja, 'leitorPara' | 'telaDoJogador' | 'diaDoMapa'> {
  now: () => number
  randomId: () => string
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  lastDoorToggleAt: Map<string, number>
  pendingDoors: Map<string, PendingDoor>
  lastDoorRequestAt: Map<string, number>
  pendingHides: Map<string, PendingHide>
  lastHideRequestAt: Map<string, number>
  pendingItems: Map<string, PendingItem>
  lastItemTakeAt: Map<string, number>
  pendingPurchases: Map<string, PendingPurchase>
  lastPurchaseAt: Map<string, number>
  lastLeverAt: Map<string, number>
  pinAudiences: Map<string, Set<string>>
  loans: Map<string, { ownerId: string; borrowerId: string }>
  helperLoans: Map<string, { playerId: string; contrato: TokenContract }>
  pendingBarDisputes: Map<string, PendingBarDispute>
  loansFor: (playerId: string) => Map<string, TokenContract>
  ferrolhoAtivo: (map: MapData, wall: Wall) => Ferrolho | undefined
  tirarFerrolho: (mapId: string, wallId: string) => void
  correrFerrolho: (mapId: string, wallId: string, ferrolho: Ferrolho) => void
  mudarBarra: (mapId: string, pinId: string, barra: Barra | null) => void
  barraAtiva: (map: MapData, pinId: string) => Barra | undefined
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  statusOf: (playerId: string) => PlayerStatus
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  /** A AUTOMAÇÃO (fatia e): a lista decide o toque (`sessao/automacaoNaSessao.ts`). */
  tocarNaLista: (toque: ToqueParaALista) => ToqueNaLista
  /** O teste de perícia da loja rola na mesa, como as outras rolagens. */
  newDiceRoll: ContextoDaLoja['newDiceRoll']
  diceOutbound: ContextoDaLoja['diceOutbound']
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  reply: (clientId: string, msg: HostMessage) => HostResult
}

export function criarPortasEPinosNaSessao(ctx: ContextoDasPortasEPinos) {
  const {
    now, randomId, players, byClient, ownership, lastDoorToggleAt, pendingDoors, lastDoorRequestAt, pendingHides,
    lastHideRequestAt, pendingItems, lastItemTakeAt, pendingPurchases, lastPurchaseAt, lastLeverAt, pinAudiences,
    loans, helperLoans, pendingBarDisputes, loansFor, ferrolhoAtivo, tirarFerrolho, correrFerrolho, mudarBarra,
    barraAtiva, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply, tocarNaLista,
  } = ctx

  /**
   * A porta `wallId` do mapa do MESTRE (com o cadeado real), só se o jogador a
   * vê AGORA — lembrada não conta, senão abriria porta do outro lado do mapa.
   * `near`: algum token dele, no recorte dele (respeita camada oculta e token
   * escondido pelo mestre), encosta nela. `nearTokens`: os mesmos tokens, para
   * quem precisa saber de que LADO encostou (`doorOpensFrom`). `null` =
   * inexistente ou no escuro.
   */
  const doorSeenBy = (
    playerId: string,
    map: MapData,
    wallId: string,
    world: HostWorld,
  ): { wall: Wall; door: DoorState; near: boolean; nearTokens: Token[]; key: string | null; inDoorway: boolean } | null => {
    const wall = map.walls.find((w) => w.id === wallId)
    if (wall === undefined || wall.door === null) return null
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.visibleDoorIds.includes(wall.id)) return null
    const owned = quemPisaNoChao(map, ownership[playerId])
    const nearIds = new Set(view.map.tokens.filter((t) => owned.has(t.id) && tokenReachesDoor(t, wall, map.grid)).map((t) => t.id))
    const nearTokens = map.tokens.filter((t) => nearIds.has(t.id))
    // CHAVE ABRE PORTA: a mochila é a das fichas do MAPA DO MESTRE encostadas
    // na porta — a chave precisa estar na mão de quem está ali, não na de uma
    // ficha dele do outro lado da cena.
    const found = keyForDoor(wall.door, nearTokens)
    // FECHAR com uma ficha no vão é `blocked` (a porta desceria em cima dela).
    // Só conta ficha do recorte do jogador — uma que o mestre esconde não
    // pode denunciar que há alguém ali; essa, a porta fecha como se o vão
    // estivesse livre.
    const inDoorway = view.map.tokens.some((t) => tokenInDoorway(t, wall, map.grid))
    return { wall, door: wall.door, near: nearIds.size > 0, nearTokens, key: found === null ? null : found.item.nome, inDoorway }
  }

  /** Limite de 1 pedido de porta por `DOOR_TOGGLE_MIN_INTERVAL_MS`: `false` = o excesso morre em silêncio. */
  /** Quanto falta para a janela da porta abrir: 0 = o pedido passa (e conta como o último); mais que 0 = chegou cedo. */
  const esperaDaJanela = (limits: Map<string, number>, playerId: string): number => {
    const at = now()
    const last = limits.get(playerId)
    if (last !== undefined && at - last < DOOR_TOGGLE_MIN_INTERVAL_MS) return DOOR_TOGGLE_MIN_INTERVAL_MS - (at - last)
    limits.set(playerId, at)
    return 0
  }
  const withinDoorLimit = (limits: Map<string, number>, playerId: string): boolean => esperaDaJanela(limits, playerId) === 0
  // Ficou da F3 dos itens (03/12): o "Dar a…"/"Pagar a…" que chega cedo não morre calado; volta a quem pediu, que reenvia.
  const darDevagar = (clientId: string, pedido: PedidoDevagar, esperarMs: number): HostResult => ({
    outbound: [],
    darDevagar: { clientId, msg: { type: 'dar.devagar', pedido, esperarMs } },
  })

  function handleDoorToggle(clientId: string, msg: DoorToggleMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    // Cena pausada morre em silêncio: o aviso fixo da pausa já diz por quê, e
    // não gasta o intervalo da porta de quem vai tentar de novo depois.
    if (scene === null || inPausedScene(scene)) return { outbound: [] }
    if (!withinDoorLimit(lastDoorToggleAt, playerId)) return { outbound: [] }

    const reject = (reason: DoorToggleRejection): HostResult => reply(clientId, { type: 'door.toggle.rejected', wallId: msg.wallId, reason })

    const seen = doorSeenBy(playerId, scene.map, msg.wallId, world)
    if (seen === null) return reject('not_visible')
    // Longe antes de trancada (caça J7): de longe nada do que sai do "Trancada"
    // funciona (o pedido ao mestre também exige a ficha encostada), e responder
    // "Trancada" contava, sem sair do lugar, quais portas da rua estão trancadas.
    if (!seen.near) return reject('far')
    // Quem encosta com a chave lê o nome dela: é o item que ele já carrega, não o que a porta pede.
    if (seen.door.locked) {
      return seen.key === null ? reject('locked') : reply(clientId, { type: 'door.toggle.rejected', wallId: msg.wallId, reason: 'locked', key: seen.key })
    }
    // FERROLHO de um jogador: do outro lado, "Trancada" — o mesmo motivo da
    // porta do mestre — e a tentativa vira disputa na Caixa. Do lado dele,
    // abrir é tirar o ferrolho e abrir (só se a porta abrir de fato, abaixo).
    const ferrolho = ferrolhoAtivo(scene.map, seen.wall)
    if (ferrolho !== undefined && !fichaDoLadoAlcanca(seen.nearTokens, seen.wall, ferrolho.lado, scene.map.grid)) {
      return barDisputeFor(clientId, playerId, scene, world, seen.wall.id, ferrolho)
    }
    // PORTA DE UM LADO: para ABRIR, uma ficha dele encostada precisa estar do
    // lado que abre (`DoorState.opensFrom`; a parede é a do mestre, o lado
    // nunca sai no recorte). Fechar vale dos dois lados.
    if (!seen.door.open && !seen.nearTokens.some((t) => doorOpensFrom(seen.wall, t))) return reject('wrong_side')
    // FECHAR com uma ficha no vão é blocked: a porta desceria em cima dela.
    if (seen.door.open && seen.inDoorway) return reject('blocked')
    if (ferrolho !== undefined) tirarFerrolho(scene.map.id, seen.wall.id)

    // Cena de fundo: o aviso do mestre diz também em que cena a porta mudou.
    const background = backgroundSceneId(scene, world)
    const where = background.sceneId === undefined ? {} : { sceneId: background.sceneId, sceneName: scene.name }
    return { outbound: [], applyDoor: { wallId: seen.wall.id, open: !seen.door.open, ...where, playerId, playerName: record.name } }
  }

  /**
   * CHAVE ABRE PORTA: "Usar <chave>". Autoridade no molde de
   * `handleDoorToggle` (porta visível agora, ficha encostada) e mais: uma
   * ficha DELE encostada carrega o item que a porta pede. Vale, destranca e
   * abre para todos na hora — sem pedido —, e o mestre recebe o aviso. Sem a
   * chave, a mesma recusa "Trancada" do toque (dela sai o pedido ao mestre).
   */
  function handleDoorUseKey(clientId: string, msg: DoorUseKeyMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    // Cena pausada: a chave morre em silêncio, como o toque na porta (o aviso da pausa já está na tela).
    if (scene === null || inPausedScene(scene)) return { outbound: [] }
    if (!withinDoorLimit(lastDoorToggleAt, playerId)) return { outbound: [] }

    const reject = (reason: DoorToggleRejection): HostResult => reply(clientId, { type: 'door.toggle.rejected', wallId: msg.wallId, reason })

    const seen = doorSeenBy(playerId, scene.map, msg.wallId, world)
    if (seen === null) return reject('not_visible')
    if (!seen.near) return reject('far')
    // Destrancada (o mestre ou um colega chegou antes): abre como o toque abriria —
    // inclusive o FERROLHO de um jogador, que chave nenhuma tira do outro lado.
    if (!seen.door.locked) {
      const ferrolho = ferrolhoAtivo(scene.map, seen.wall)
      if (ferrolho !== undefined) {
        if (!fichaDoLadoAlcanca(seen.nearTokens, seen.wall, ferrolho.lado, scene.map.grid)) return barDisputeFor(clientId, playerId, scene, world, seen.wall.id, ferrolho)
        tirarFerrolho(scene.map.id, seen.wall.id)
      }
      return { outbound: [], applyDoor: { wallId: seen.wall.id, open: true, ...backgroundSceneId(scene, world), playerId, playerName: record.name } }
    }
    if (seen.key === null) return reject('locked')

    const used: DoorKeyUse = { playerId, playerName: record.name, itemName: seen.key }
    // Cena de fundo: o mestre lê onde foi, porque está olhando outra.
    if (backgroundSceneId(scene, world).sceneId !== undefined) used.sceneName = scene.name
    return {
      outbound: [],
      applyDoor: { wallId: seen.wall.id, open: true, unlock: true, ...backgroundSceneId(scene, world), playerId, playerName: record.name },
      doorKeyUsed: used,
    }
  }

  /** Só quando a cena é de fundo: o nome que o mestre lê no aviso (a aberta e o mapa solto não levam). */
  const backgroundSceneName = (scene: HostScene, world: HostWorld): { sceneName?: string } =>
    backgroundSceneId(scene, world).sceneId === undefined ? {} : { sceneName: scene.name }

  /**
   * Abre a DISPUTA NA PORTA de quem tentou do outro lado de um ferrolho, para
   * a Caixa do mestre. `null` = já há uma dele esperando (insistir não vira
   * outra linha) ou ele saiu da sala.
   */
  const abrirDisputa = (playerId: string, scene: HostScene, world: HostWorld, wallId: string, ferrolho: Ferrolho, pedido: boolean, texto?: string): BarDispute | null => {
    const record = players.get(playerId)
    if (record === undefined || pendingBarDisputes.has(playerId)) return null
    const requestId = randomId()
    pendingBarDisputes.set(playerId, { requestId, playerId, mapId: sceneKey(scene), wallId, pedido })
    return { requestId, playerName: record.name, barrerName: ferrolho.playerName, ...(texto === undefined ? {} : { texto }), ...backgroundSceneName(scene, world) }
  }

  /**
   * Tentativa do outro lado de uma porta com ferrolho: o jogador lê
   * "Trancada" — o MESMO motivo da porta trancada pelo mestre, que não diz se
   * foi o mestre ou um colega — e o mestre recebe a disputa. Com uma disputa
   * dele esperando, insistir só repete o "Trancada".
   */
  function barDisputeFor(clientId: string, playerId: string, scene: HostScene, world: HostWorld, wallId: string, ferrolho: Ferrolho): HostResult {
    const locked = reply(clientId, { type: 'door.toggle.rejected', wallId, reason: 'locked' })
    const disputa = abrirDisputa(playerId, scene, world, wallId, ferrolho, false)
    return disputa === null ? locked : { ...locked, barDispute: disputa }
  }

  /**
   * JOGADOR CORRE (OU TIRA) O FERROLHO. Mesma autoridade de abrir a porta
   * (`doorSeenBy`: visível agora, destrancada pelo mestre, ficha dele
   * encostada), e o lado é o da ficha dele mais perto da porta. Porta aberta
   * fecha junto (a não ser com alguém no vão). Já trancada por outro, do outro
   * lado: "Trancada". Tirar só vale do lado do ferrolho.
   */
  function handleDoorBar(clientId: string, msg: DoorBarMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    // Cena pausada: nada se mexe, nem o ferrolho (mesma regra do toque na porta).
    if (scene === null || inPausedScene(scene)) return { outbound: [] }
    if (!withinDoorLimit(lastDoorToggleAt, playerId)) return { outbound: [] }

    const reject = (reason: DoorToggleRejection): HostResult => reply(clientId, { type: 'door.toggle.rejected', wallId: msg.wallId, reason })

    const seen = doorSeenBy(playerId, scene.map, msg.wallId, world)
    if (seen === null) return reject('not_visible')
    // Longe antes de trancada, como no toque (caça J7).
    if (!seen.near) return reject('far')
    // Trancar a porta que o mestre trancou (caça J8): "Já está trancada", e não
    // o "Trancada" do toque, que traz os botões de quem quer ENTRAR.
    if (seen.door.locked) return reject('ja_trancada')
    const { wall } = seen
    const grid = scene.map.grid
    const ferrolho = ferrolhoAtivo(scene.map, wall)
    const doMeuLado = (lado: LadoDaPorta): boolean => fichaDoLadoAlcanca(seen.nearTokens, wall, lado, grid)
    const aviso = (acao: TrancaAviso['acao']): TrancaAviso => ({ playerName: record.name, alvo: 'porta', acao, ...backgroundSceneName(scene, world) })
    if (!msg.on) {
      if (ferrolho === undefined) return { outbound: [] }
      // Do outro lado: responde "Trancada" em vez de calar — o botão que
      // espera resposta não fica preso em "Tirando o ferrolho…".
      if (!doMeuLado(ferrolho.lado)) return reject('locked')
      tirarFerrolho(sceneKey(scene), wall.id)
      return { outbound: [], trancaAviso: aviso('destrancou') }
    }
    // Ferrolho de colega do outro lado: a mesma resposta da porta do mestre
    // ("Já está trancada"); um texto diferente contaria quem trancou.
    if (ferrolho !== undefined) return doMeuLado(ferrolho.lado) ? { outbound: [] } : reject('ja_trancada')
    // Fechar em cima de quem está no vão não vale, como no toque.
    if (seen.door.open && seen.inDoorway) return reject('blocked')
    // O lado da ficha mais perto; a que está no vão (sem lado) não decide.
    const porPerto = [...seen.nearTokens].sort((a, b) => distanceToWall(a, wall) - distanceToWall(b, wall))
    const lado = porPerto.map((t) => ladoDaPorta(wall, t)).find((l): l is LadoDaPorta => l !== null)
    if (lado === undefined) return reject('far')
    correrFerrolho(sceneKey(scene), wall.id, { playerId, playerName: record.name, lado })
    const result: HostResult = { outbound: [], trancaAviso: aviso('trancou') }
    if (seen.door.open) result.applyDoor = { wallId: wall.id, open: false, ...backgroundSceneId(scene, world), playerId, playerName: record.name }
    return result
  }

  /**
   * JOGADOR BARRA (OU DESBARRA) A PASSAGEM. O pino é de viagem, está NA CENA
   * DELE e no recorte que ele vê agora, não está trancado pelo mestre, e uma
   * ficha dele está encostada nele (`alcancaPino`). Qualquer falha morre
   * em silêncio: o cartão só oferece o botão quando tudo isso vale, e um id
   * adivinhado não descobre nada. Só com aventura: mapa solto não tem viagem.
   */
  function handlePinBar(clientId: string, msg: PinBarMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null || scene.sceneId === null || inPausedScene(scene)) return { outbound: [] }
    if (!withinDoorLimit(lastDoorToggleAt, playerId)) return { outbound: [] }
    const map = scene.map
    const pin = map.pins.find((p) => p.id === msg.pinId && p.kind === 'viagem')
    if (pin === undefined || passageOf(pin) === 'trancada') return { outbound: [] }
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return { outbound: [] }
    const owned = quemPisaNoChao(map, ownership[playerId])
    // ALCANCE PELO OBJETO (J9): pelo recorte dele, a mesma conta do botão na tela.
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return { outbound: [] }
    const barrada = barraAtiva(map, pin.id) !== undefined
    if (msg.on === barrada) return { outbound: [] }
    mudarBarra(sceneKey(scene), pin.id, msg.on ? { playerId, playerName: record.name } : null)
    const description = pin.description.trim()
    return {
      outbound: [],
      trancaAviso: {
        playerName: record.name,
        alvo: 'passagem',
        acao: msg.on ? 'trancou' : 'destrancou',
        rotulo: description === '' ? pinSummary(pin) : description,
        ...backgroundSceneName(scene, world),
      },
    }
  }

  /**
   * PORTA TRANCADA VIRA PEDIDO. Autoridade no molde de `handleDoorToggle`: a
   * porta existe, está VISÍVEL para ele agora, está TRANCADA e um token dele
   * encosta nela. Um pedido de porta por jogador: enquanto um espera o
   * mestre, os toques seguintes respondem `pending` e não viram outra linha.
   * O nome da cena vai só no `doorRequest`, que o mestre lê.
   */
  function handleDoorRequest(clientId: string, msg: DoorRequestMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    // Cena pausada: o pedido morre em silêncio, como o toque na porta.
    if (scene === null || inPausedScene(scene)) return { outbound: [] }
    if (!withinDoorLimit(lastDoorRequestAt, playerId)) return { outbound: [] }

    const reject = (reason: DoorRequestRejection): HostResult => reply(clientId, { type: 'door.request.rejected', wallId: msg.wallId, reason })

    if (pendingDoors.has(playerId)) return reject('pending')
    const seen = doorSeenBy(playerId, scene.map, msg.wallId, world)
    if (seen === null) return reject('not_visible')
    if (!seen.door.locked) {
      // FERROLHO do outro lado: para ele a porta leu "Trancada" (o mesmo texto
      // da do mestre), então o "Bater"/"Forçar" é a disputa na Caixa — nunca o
      // "abre com um toque", que contaria que não foi o mestre quem trancou.
      const ferrolho = ferrolhoAtivo(scene.map, seen.wall)
      if (ferrolho !== undefined && !fichaDoLadoAlcanca(seen.nearTokens, seen.wall, ferrolho.lado, scene.map.grid)) {
        // Longe: o "Chegue mais perto" da porta que o mestre trancou, palavra por palavra.
        if (!seen.near) return reject('far')
        // A tela dele já diz "Pedido enviado". A disputa que só o TOQUE abriu
        // não é pedido: nesta porta ela vira o pedido (a Caixa já tem a linha);
        // em outra porta dá lugar a esta. Só um pedido de verdade esperando
        // responde "ainda espera o mestre", como na porta do mestre.
        const anterior = pendingBarDisputes.get(playerId)
        if (anterior !== undefined && !anterior.pedido) {
          if (anterior.mapId === sceneKey(scene) && anterior.wallId === seen.wall.id) {
            anterior.pedido = true
            return { outbound: [] }
          }
          pendingBarDisputes.delete(playerId)
        }
        const disputa = abrirDisputa(playerId, scene, world, seen.wall.id, ferrolho, true, msg.texto)
        return disputa === null ? reject('pending') : { outbound: [], barDispute: disputa }
      }
      return reject('not_locked')
    }
    if (!seen.near) return reject('far')

    const requestId = randomId()
    pendingDoors.set(playerId, { requestId, playerId, wallId: seen.wall.id, mapId: sceneKey(scene) })
    // A ficha dele mais perto da porta: é ela que "quer abrir a porta" na linha do mestre.
    const porPerto = [...seen.nearTokens].sort((a, b) => distanceToWall(a, seen.wall) - distanceToWall(b, seen.wall))
    const tokenName = porPerto[0]?.name.trim() || record.name
    const request: DoorRequest = { requestId, playerId, playerName: record.name, how: msg.how, tokenName }
    if (msg.texto !== undefined) request.texto = msg.texto
    // Cena de fundo: o mestre lê onde é, porque está olhando outra.
    if (backgroundSceneId(scene, world).sceneId !== undefined) request.sceneName = scene.name
    return { outbound: [], doorRequest: request }
  }

  const findPendingDoor = (requestId: string): PendingDoor | undefined => [...pendingDoors.values()].find((pending) => pending.requestId === requestId)

  /** A resposta do pedido da porta; a "Resposta só para <jogador>" do mestre vai junto, aparada e no teto, só quando há. */
  const doorAnswer = (answer: DoorRequestAnswer, text: string): HostMessage => {
    const said = clampTokenActionReply(text)
    return said === '' ? { type: 'door.request.answer', answer } : { type: 'door.request.answer', answer, reply: said }
  }

  /**
   * A ficha `tokenId` que ESTE jogador pode esconder: é dele de verdade (nem
   * ajudante do mestre, nem a emprestada de um colega que caiu — como no
   * `token.edit`) e existe em alguma cena. A cena vai junto (fundo ou aberta).
   */
  function hideableTokenOf(playerId: string, tokenId: string, world: HostWorld): { scene: HostScene; token: Token } | null {
    if (!(ownership[playerId] ?? []).includes(tokenId)) return null
    if (helperLoans.has(tokenId) || loans.get(tokenId)?.borrowerId === playerId) return null
    for (const scene of allScenes(world)) {
      const token = scene.map.tokens.find((t) => t.id === tokenId)
      if (token !== undefined) return { scene, token }
    }
    return null
  }

  /**
   * ESCONDER-SE: o jogador pede, o mestre decide. Autoridade é aqui, no molde
   * do `token.edit`: a ficha existe no mapa do mestre e é DELE. Ficha de outro,
   * inexistente, já escondida ou em cena pausada respondem o mesmo
   * `unavailable` — um motivo por caso ensinaria quais ids existem. O limite
   * vem antes de tudo (barato e de tamanho fixo por jogador), e só depois o
   * "já há um esperando".
   */
  function handleHideRequest(clientId: string, msg: TokenHideRequestMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const reject = (reason: TokenHideRejection): HostResult => reply(clientId, { type: 'token.hide.rejected', reason })
    if (record === undefined || statusOf(playerId) !== 'playing') return reject('unavailable')
    const at = now()
    const last = lastHideRequestAt.get(playerId)
    if (last !== undefined && at - last < HIDE_REQUEST_MIN_INTERVAL_MS) return reject('too_soon')
    lastHideRequestAt.set(playerId, at)
    if (pendingHides.has(playerId)) return reject('pending')
    const found = hideableTokenOf(playerId, msg.tokenId, world)
    if (found === null || found.token.secret === true || inPausedScene(found.scene)) return reject('unavailable')
    const requestId = randomId()
    pendingHides.set(playerId, { requestId, playerId, tokenId: msg.tokenId })
    const request: HideRequest = { requestId, playerId, playerName: record.name, tokenName: found.token.name }
    // Cena de fundo: o mestre lê onde é, porque está olhando outra.
    if (backgroundSceneId(found.scene, world).sceneId !== undefined) request.sceneName = found.scene.name
    return { outbound: [], hideRequest: request }
  }

  const findPendingHide = (requestId: string): PendingHide | undefined => [...pendingHides.values()].find((pending) => pending.requestId === requestId)

  /**
   * ITEM PEGÁVEL: o que o jogador pode pegar AGORA. Autoridade no molde da
   * porta: o pino existe na cena dele, é pegável, está no recorte dele (a
   * mesma névoa que decide mandar o pino — oculto, no escuro ou sob teto não
   * vale) e uma ficha dele, no recorte dele, está ao alcance. Inexistente,
   * invisível e não-item respondem o mesmo `unavailable`.
   */
  const takeCheck = (playerId: string, map: MapData, itemId: string, world: HostWorld): { alvo: ItemNoMapa; token: Token } | PinTakeRejection => {
    // ITEM NO MAPA (entrega 5): o id é o de um pino de item OU o de uma imagem
    // de item no chão (objeto). Os dois respondem igual: o que não existe, não
    // é item ou não chega a este jogador é `unavailable`.
    const alvo = acharItemNoMapa(map, itemId)
    // PINO NOVO: o que ela ainda não abriu responde como o que não é item.
    if (alvo === null || (alvo.forma === 'pino' && fechadoPara(alvo.pin, ownership[playerId] ?? []))) return 'unavailable'
    const memory = memoryFor(playerId, map, world)
    // "Quem vê" entra no recorte: pino que não chega a este jogador não se pega.
    // O item no chão segue a regra do objeto: oculto, sob teto ou fora da
    // visão de agora não está no recorte, e não se pega.
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    const noRecorte = alvo.forma === 'pino' ? view.map.pins.some((p) => p.id === itemId) : view.map.props.some((p) => p.id === itemId)
    if (!noRecorte) return 'unavailable'
    const owned = quemPisaNoChao(map, ownership[playerId])
    // ALCANCE PELO OBJETO (J9): o item no meio do objeto que barra, pelo recorte dele (a mesma conta da tela).
    const pelosObjetos = alcancePeloObjeto(view.map)
    const reaching = view.map.tokens.filter((t) => owned.has(t.id) && fichaAlcancaItem(t, alvo, map.grid, pelosObjetos))
    // A ficha do MAPA DO MESTRE, não a do recorte: é a mochila dela que cresce.
    const token = reaching.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined)
    if (token === undefined) return 'far'
    return { alvo, token }
  }

  /**
   * O item vai INTEIRO à mochila da ficha (imagem, descrição, categoria,
   * preço, quantidade; empilhando no empilhável) e sai do mapa — o pino ou a
   * imagem no chão. `clientId` (quando há) lê "está com você".
   */
  const takeResult = (clientId: string | null, scene: HostScene, world: HostWorld, alvo: ItemNoMapa, token: Token): HostResult => {
    // Id novo só quando a mochila já tem uma vaga com o id do item (caso raro): não gasta sorteio à toa.
    const freshId = carriedItemsOf(token).some((carried) => carried.id === alvo.id) ? randomId() : alvo.id
    const change = pegarItemChange(token, alvo, freshId)
    if (change === null) return clientId === null ? { outbound: [] } : reply(clientId, { type: 'pin.take.rejected', reason: 'unavailable' })
    return {
      // A miniatura só agora, com o item já na mochila dele: a referência de mídia e nada mais.
      outbound: clientId === null ? [] : [{ clientId, msg: { type: 'pin.take.answer', answer: 'taken', nome: alvo.item.nome, ...(ehRefDeMidia(alvo.item.imagem) ? { imagem: alvo.item.imagem } : {}) } }],
      applyItems: { ...backgroundSceneId(scene, world), ...change },
      seNaoGravar: () => (clientId === null ? [] : [{ clientId, msg: { type: 'pin.take.rejected', reason: 'unavailable', fichaRecusada: true } }]),
    }
  }

  function handlePinTake(clientId: string, msg: PinTakeMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    if (!withinDoorLimit(lastItemTakeAt, playerId)) return { outbound: [] }

    const reject = (reason: PinTakeRejection): HostResult => reply(clientId, { type: 'pin.take.rejected', reason })
    // Cena pausada: nada se mexe. Responde, porque o botão "Pegar" espera a resposta.
    if (inPausedScene(scene)) return reject('unavailable')
    if (pendingItems.has(playerId)) return reject('pending')
    const found = takeCheck(playerId, scene.map, msg.pinId, world)
    if (typeof found === 'string') return reject(found)
    // "Pega direto": passou em tudo que o pedido passaria e vai direto, sem esperar o mestre.
    if (found.alvo.item.livre === true) return takeResult(clientId, scene, world, found.alvo, found.token)

    const requestId = randomId()
    pendingItems.set(playerId, { requestId, playerId, pinId: found.alvo.id, tokenId: found.token.id, mapId: sceneKey(scene) })
    // O pedido é só do mestre: ele lê o que é de verdade, e que quem pede ainda não sabe.
    const request: ItemRequest = { requestId, playerId, playerName: record.name, itemName: nomeComSinalParaOMestre(found.alvo.item) }
    // A pilha: o mestre lê "quer pegar Flecha (20)" antes de deixar.
    const quantidade = quantidadeDe(found.alvo.item)
    if (quantidade > 1) request.quantidade = quantidade
    // Cena de fundo: o mestre lê onde é, porque está olhando outra.
    if (backgroundSceneId(scene, world).sceneId !== undefined) request.sceneName = scene.name
    return { outbound: [], itemRequest: request }
  }

  const findPendingItem = (requestId: string): PendingItem | undefined => [...pendingItems.values()].find((pending) => pending.requestId === requestId)

  /**
   * LOJA COM PREÇOS: a mercadoria que o jogador pode pedir AGORA. Autoridade
   * no molde do "Pegar": a banca existe na cena dele e saiu no recorte dele
   * (névoa, zona oculta, "Quem vê" e o oculto do mestre valem); a mercadoria
   * está no que ele recebe dessa banca e não acabou; e uma ficha dele, no
   * recorte dele, está na banca. Banca que não existe, que ele não vê e
   * mercadoria inventada respondem o mesmo `unavailable`.
   */
  const buyCheck = (playerId: string, map: MapData, msg: PinBuyMessage, world: HostWorld): { pin: Pin; nome: string; preco: string; token: Token } | PinBuyRejection => {
    const achado = pinoAoAlcance(playerId, map, msg.pinId, world)
    // A mercadoria vem do pino COMO O JOGADOR O RECEBE: o que o recorte não leva não se pede.
    const item = achado === null ? null : itemAVenda(achado.noRecorte, msg.itemId)
    if (achado === null || item === null) return 'unavailable'
    const { pin, token } = achado
    if (token === null) return 'far'
    // A última está na bandeja de alguém, na vitrine (`lojaNaSessao.ts`).
    if (!loja.sobraNaVitrine(map, pin, item.id)) return 'unavailable'
    // Fase 5: a mercadoria do Acervo cobra a bolsa; sem moedas, nem chega ao mestre.
    if (!bolsaPaga(moedasDe(token), item)) return 'no_coins'
    // Quem lê o pedido é o mestre: o nome da banca dele, e não o que ela recebeu ("Item desconhecido" no verbete oculto).
    const nome = pin.loja?.find((mercadoria) => mercadoria.id === item.id)?.nome ?? item.nome
    return { pin, nome, preco: textoDoPrecoDaBanca(precoEmMoedas(item)), token }
  }

  /** O pino que o jogador vê agora e a ficha dele encostada nele (`null` = longe); `null` = não existe, ele não o vê ou é um pino novo que ele ainda não abriu. */
  function pinoAoAlcance(playerId: string, map: MapData, pinId: string, world: HostWorld): PinoAoAlcance | null {
    const pin = map.pins.find((p) => p.id === pinId)
    if (pin === undefined || fechadoPara(pin, ownership[playerId] ?? [])) return null
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    const noRecorte = view.map.pins.find((p) => p.id === pin.id)
    if (noRecorte === undefined) return null
    const owned = quemPisaNoChao(map, ownership[playerId])
    // ALCANCE PELO OBJETO (J9): a banca no meio do objeto que barra, ou em cima do balcão, pelo recorte dele.
    const pelosObjetos = alcancePeloObjeto(view.map)
    const reaching = view.map.tokens.filter((t) => owned.has(t.id) && alcancaOBalcao(t, noRecorte, view.map, pelosObjetos))
    // A ficha do MAPA DO MESTRE, não a do recorte: é a mochila dela que cresce.
    const token = reaching.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined)
    return { pin, noRecorte, token: token ?? null }
  }

  // O LOJISTA ATENDE (População, fatia 2): a loja que vende sozinha, a conversa e a compra da mochila (sessao/balcaoNaSessao.ts).
  const { periodoAqui, acervo, itemParaElas, leitorPara, telaDoJogador, diaDoMapa, newDiceRoll, diceOutbound } = ctx
  const balcao = criarBalcaoNaSessao({
    now, randomId, byClient, sceneFor, inPausedScene, backgroundSceneId, reply, pinoAoAlcance, periodoAqui, acervo, itemParaElas, diaDoMapa,
    nomeDoJogador: (playerId) => players.get(playerId)?.name ?? '', jogando: (playerId) => players.has(playerId) && statusOf(playerId) === 'playing',
  })
  const { handleBalcaoFalar, handleBalcaoVender, ofertasDeNovo, noCaixaDaLoja, memoriaDoBalcao } = balcao

  // A LOJA (30/12/2026): a vitrine, a bandeja e a pechincha (sessao/lojaNaSessao.ts), com o mesmo alcance e o mesmo horário do balcão.
  const loja = criarLojaNaSessao({
    now, randomId, byClient, players, ownership, sceneFor, inPausedScene, backgroundSceneId, reply, pinoAoAlcance, acervo, itemParaElas, leitorPara, telaDoJogador, diaDoMapa, newDiceRoll, diceOutbound,
    fechada: balcao.fechada, jogando: (playerId) => players.has(playerId) && statusOf(playerId) === 'playing',
  })

  function handlePinBuy(clientId: string, msg: PinBuyMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const reject = (reason: PinBuyRejection): HostResult => reply(clientId, { type: 'pin.buy.rejected', reason })
    if (record === undefined || statusOf(playerId) !== 'playing') return reject('unavailable')
    const repetido = balcao.jaAtendido(playerId, msg.pedido)
    if (repetido !== null) return reply(clientId, repetido)
    if (pendingPurchases.has(playerId)) return reject('pending')
    const scene = sceneFor(playerId, world)
    // O lojista que vende sozinho não faz ninguém esperar entre uma compra e outra.
    const naHora = scene !== null && balcao.vendeSozinha(scene.map, msg.pinId) !== null
    // O limite vem antes do recorte, que é a parte cara: barato e de tamanho fixo por jogador.
    const at = now()
    const last = lastPurchaseAt.get(playerId)
    if (last !== undefined && at - last < (naHora ? BALCAO_MIN_INTERVAL_MS : PEDIDO_LOJA_MIN_INTERVAL_MS)) return reject('too_soon')
    lastPurchaseAt.set(playerId, at)
    // Cena pausada: a banca também para.
    if (scene === null || inPausedScene(scene)) return reject('unavailable')
    const found = buyCheck(playerId, scene.map, msg, world)
    if (typeof found === 'string') return reject(found)
    if (balcao.fechada(scene, found.pin.id)) return reject('unavailable')
    if (naHora) return balcao.venderNaHora(clientId, playerId, scene, world, { pin: found.pin, token: found.token, itemId: msg.itemId, pedido: msg.pedido })

    const requestId = randomId()
    pendingPurchases.set(playerId, { requestId, playerId, pinId: found.pin.id, itemId: msg.itemId, tokenId: found.token.id, mapId: sceneKey(scene) })
    const request: PurchaseRequest = { requestId, playerId, playerName: record.name, pinLabel: pinSummary(found.pin), itemName: found.nome, preco: found.preco }
    // Cena de fundo: o mestre lê onde é, porque está olhando outra.
    if (backgroundSceneId(scene, world).sceneId !== undefined) request.sceneName = scene.name
    return { outbound: [], purchaseRequest: request }
  }

  const findPendingPurchase = (requestId: string): PendingPurchase | undefined => [...pendingPurchases.values()].find((pending) => pending.requestId === requestId)

  /**
   * ALAVANCA. Autoridade no molde do "Pegar": o pino existe na cena dele, é
   * alavanca, está no recorte dele (oculto, no escuro ou sob teto não vale) e
   * uma ficha dele, no recorte dele, está ao alcance. A porta ligada NÃO
   * precisa estar à vista — a alavanca existe justamente para mover a porta de
   * outra sala. Ela só não move porta trancada (`stuck`), e a resposta nunca
   * diz qual porta nem o estado dela: quem enxerga a porta vê pelo recorte.
   */
  function handlePinLever(clientId: string, msg: PinLeverMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    // Cena pausada: a alavanca mexe numa porta, então morre em silêncio como o toque na porta.
    if (scene === null || inPausedScene(scene)) return { outbound: [] }
    if (!withinDoorLimit(lastLeverAt, playerId)) return { outbound: [] }

    const reject = (reason: PinLeverRejection): HostResult => reply(clientId, { type: 'pin.lever.rejected', reason })
    const map = scene.map
    const pin = map.pins.find((p) => p.id === msg.pinId)
    if (pin === undefined || pin.kind !== 'alavanca') return reject('unavailable')
    const memory = memoryFor(playerId, map, world)
    // "Quem vê" entra no recorte: alavanca que não chega a este jogador não se puxa.
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return reject('unavailable')
    const owned = quemPisaNoChao(map, ownership[playerId])
    // ALCANCE PELO OBJETO (J9): pelo recorte dele, a mesma conta da tela.
    const perto = view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))
    const pulled: HostResult['outbound'] = [{ clientId, msg: { type: 'pin.lever.answer', answer: 'pulled' } }]
    // A AUTOMAÇÃO (fatia e): com a lista, ela decide antes (recusa, trava); sem ela, tudo como antes.
    const lista = pin.automacao === undefined ? null : tocarNaLista({ chave: chaveDoAcionavel(scene, 'pino', pin.id), automacao: pin.automacao, perto, fichas: fichasDeQuemTocou(map, owned) })
    if (lista?.tipo === 'recusa') return { outbound: [{ clientId, msg: lista.msg }] }
    if (lista?.tipo === 'trava') return { outbound: pulled }
    const segue = lista?.tipo === 'segue' ? lista : null
    const automacao = segue === null ? {} : { automacao: toqueDaAutomacao('pino', pin.id, segue.aprovar, scene, world, playerId, record.name) }
    // A ligação antiga pede a mão perto, como sempre; a lista com "só de perto" desligado segue sozinha de longe.
    if (!perto) return segue === null ? reject('far') : { outbound: pulled, ...automacao }
    // O MUNDO QUE MUDA (ideia 8): a alavanca ligada a um estado pede a mudança ao app, que decide com a aventura
    // (perguntar ao mestre, o valor, a volta). A mão desce na hora com a frase de sempre: a demora e o que muda não
    // contam nada a quem puxou, nem quando o mundo já está no valor. Com a lista, a antiga roda antes (plano §3).
    const mundo = pin.mudaOMundo === undefined ? {} : { mudarOMundo: pedidoDoMundo('pino', pin.id, scene, world, playerId, record.name) }
    // A água ligada (08/12/2026): troca o nível, sem precisar estar à vista (a válvula mexe na água de outra sala).
    const agua = aguaLigadaDe(map, pin)
    if (agua !== null) {
      return {
        outbound: pulled,
        usoDaAlavanca: { pinId: pin.id, ...backgroundSceneId(scene, world) },
        applyNivelDaAgua: { aguaId: agua.id, nivel: nivelAoPuxar(agua), ...backgroundSceneId(scene, world), ...backgroundSceneName(scene, world), playerId, playerName: record.name },
        ...mundo,
        ...automacao,
      }
    }
    const door = linkedDoorOf(map, pin)
    // Sem porta que mexa: `stuck` só na alavanca sem nenhuma ligação; com a lista, a resposta é a de sempre.
    if (door === null || door.door.locked) return pin.mudaOMundo === undefined && lista === null ? reject('stuck') : { outbound: pulled, ...mundo, ...automacao }

    return {
      outbound: pulled,
      usoDaAlavanca: { pinId: pin.id, ...backgroundSceneId(scene, world) },
      applyDoor: { wallId: door.id, open: !door.door.open, ...backgroundSceneId(scene, world), playerId, playerName: record.name },
      ...mundo,
      ...automacao,
    }
  }

  /** A chave do acionável para a trava da lista: a cena, o tipo e o id. */
  const chaveDoAcionavel = (scene: HostScene, tipo: 'objeto' | 'pino', id: string) => `${sceneKey(scene)}|${tipo}|${id}`

  /** As fichas de quem tocou nesta cena: a mochila delas é a do toque ("emperrada quando falta o item"). */
  const fichasDeQuemTocou = (map: MapData, owned: ReadonlySet<string>): Token[] => map.tokens.filter((t) => owned.has(t.id))

  /** O pedido que vai ao app: só de onde veio e quem tocou; o app relê a lista na cena e roda. */
  function toqueDaAutomacao(tipo: 'objeto' | 'pino', id: string, aprovar: boolean, scene: HostScene, world: HostWorld, playerId: string, playerName: string): ToqueDaAutomacao {
    return { origem: { tipo, id }, aprovar, ...backgroundSceneId(scene, world), ...backgroundSceneName(scene, world), playerId, playerName }
  }

  /** O pedido de mudança do mundo que vai ao app: só de onde veio e quem puxou. O que muda o app decide. */
  function pedidoDoMundo(tipo: PedidoDoMundo['origem']['tipo'], id: string, scene: HostScene, world: HostWorld, playerId: string, playerName: string): PedidoDoMundo {
    return { origem: { tipo, id }, ...backgroundSceneId(scene, world), ...backgroundSceneName(scene, world), playerId, playerName }
  }

  /**
   * O MUNDO QUE MUDA (ideia 8) pelo OBJETO: alavanca de parede, roda de válvula, painel, disjuntor. As mesmas regras
   * da alavanca: jogando, cena sem pausa, o objeto no recorte DELE e uma ficha dele encostada. Todo objeto desses
   * responde igual, ligado ou não: o jogador nunca descobre qual faz alguma coisa pela resposta.
   */
  function handleObjetoAcionar(clientId: string, msg: { propId: string }, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return { outbound: [] }
    if (!withinDoorLimit(lastLeverAt, playerId)) return { outbound: [] }
    const reject = (reason: PinLeverRejection): HostResult => reply(clientId, { type: 'pin.lever.rejected', reason })
    const map = scene.map
    const prop = map.props.find((p) => p.id === msg.propId)
    // Só os objetos que mudam o mundo: a comporta tocada direto segue só do mestre (decisão de 14/12), com lista ou não.
    if (prop === undefined || !objetoMudaOMundo(prop.mobilia)) return reject('unavailable')
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.props.some((p) => p.id === prop.id)) return reject('unavailable')
    const owned = quemPisaNoChao(map, ownership[playerId])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const perto = view.map.tokens.some((t) => owned.has(t.id) && fichaAlcancaObjeto(t, prop, map.grid, pelosObjetos))
    const pulled: HostResult['outbound'] = [{ clientId, msg: { type: 'pin.lever.answer', answer: 'pulled' } }]
    // A AUTOMAÇÃO (fatia e): com a lista, ela decide antes (recusa, trava); sem ela, tudo como antes.
    const lista = prop.automacao === undefined ? null : tocarNaLista({ chave: chaveDoAcionavel(scene, 'objeto', prop.id), automacao: prop.automacao, perto, fichas: fichasDeQuemTocou(map, owned) })
    if (lista?.tipo === 'recusa') return { outbound: [{ clientId, msg: lista.msg }] }
    if (lista?.tipo === 'trava') return { outbound: pulled }
    const segue = lista?.tipo === 'segue' ? lista : null
    const automacao = segue === null ? {} : { automacao: toqueDaAutomacao('objeto', prop.id, segue.aprovar, scene, world, playerId, record.name) }
    if (!perto) return segue === null ? reject('far') : { outbound: pulled, ...automacao }
    if (prop.mudaOMundo === undefined) return { outbound: pulled, ...automacao }
    return { outbound: pulled, mudarOMundo: pedidoDoMundo('objeto', prop.id, scene, world, playerId, record.name), ...automacao }
  }
  return {
    esperaDaJanela, darDevagar, backgroundSceneName, doorSeenBy, handleDoorToggle, handleDoorRequest,
    handleHideRequest, handleDoorUseKey, handleDoorBar, handlePinBar, handlePinTake, handlePinBuy, handlePinLever, handleObjetoAcionar,
    handleBalcaoFalar, handleBalcaoVender, ofertasDeNovo, noCaixaDaLoja, memoriaDoBalcao, loja,
    findPendingItem, takeResult, findPendingPurchase, findPendingDoor, doorAnswer, findPendingHide, hideableTokenOf,
  }
}
