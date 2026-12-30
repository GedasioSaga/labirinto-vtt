import { type ClueReadMessage, type ClueShowMessage, type ViewSwitchMessage, type MapShareMessage, type RouteShowMessage, ROUTE_MIN_POINTS, type ClueEntry, type HostMessage, type PinTravelCancelReason } from '../protocol'
import { type HostWorld, sceneKey, type HostScene } from './mundoDaSessao'
import { type HostResult } from './resultadoDaSessao'
import { type Outbound, type PlayerStatus, type TravelCancelled } from './tiposDosPedidos'
import { pistaDaFala } from './utilidadesDaSessao'
import { pecaDoPino, type PecaDeColecao } from '../../lib/colecao'
import { pinClueForPlayer, aneisQueNaoPassam, memoryVetoRings, playerEyeTokens, type PlayerClueContent, zonaAbertaA } from '../../lib/fogFilter'
import { type PlayerRecord } from './registrosDaSessao'
import { CLUE_SHOW_MIN_INTERVAL_MS, VIEW_SWITCH_MIN_INTERVAL_MS, MAP_SHARE_MIN_INTERVAL_MS, ROUTE_SHOW_MIN_INTERVAL_MS } from './limitesDaSessao'
import type { FloorPiece, MapData, Pin, TokenContract } from '../../types/map'
import { mergeExploration } from '../../lib/exploration'
import { rememberDoor, soNoChaoDele, type PlayerMemory } from '../memoriaNoHost'
import { pointInRing } from '../../lib/floorContour'
import { type SnapshotMessage, type TelaMontada, type TelaSemRev, type ViewInputs } from '../telaEnviadaNoHost'
import { type RevPorConexao } from './revPorConexao'

// PISTAS, MAPAS E VISTA NA SESSÃO: ler e mostrar a pista do pino, trocar a vista
// para a cena de outra ficha, passar o mapa e mostrar a rota a um colega. Saiu de
// hostSession.ts (Fase 3).

export interface ContextoDasPistasEMapas {
  now: () => number
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  currentScene: Map<string, string>
  lastViewSwitchAt: Map<string, number>
  cluebooks: Map<string, { source: string; entry: ClueEntry; peca: PecaDeColecao | null }[]>
  seenPins: Map<string, { mapId: string; pins: Pin[]; caladas: ReadonlySet<string> }>
  lastClueShowAt: Map<string, number>
  lastMapShareAt: Map<string, number>
  lastRouteShowAt: Map<string, number>
  lastViews: Map<string, ViewInputs>
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  /** R0.2b: a tela do `view.switch` leva o `rev` seguinte da conexão, carimbado quando sai. */
  revPorConexao: RevPorConexao
  seedSentView: (clientId: string, playerId: string, world: HostWorld, snapshot: SnapshotMessage) => void
  /** CIDADE GRANDE (P35): a tela só com o pedaço da cidade que cabe nesta mensagem. */
  emPedacos: (clientId: string, playerId: string, world: HostWorld, tela: TelaSemRev, jaTem: null) => TelaSemRev
  loansFor: (playerId: string) => Map<string, TokenContract>
  statusOf: (playerId: string) => PlayerStatus
  pisoOf: (playerId: string, map: MapData) => number
  floorMapOf: (playerId: string, map: MapData) => MapData
  /** O Chão da visão dele (`recorteNaSessao.ts`), para conferir o que chega de outra pessoa. */
  chaoDaVisaoDe: (playerId: string, map: MapData, memory: PlayerMemory) => FloorPiece[]
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  sceneOfOwnToken: (playerId: string, tokenId: string, world: HostWorld) => HostScene | null
  viewFor: (playerId: string, world: HostWorld, arrived: "on_change" | "always") => [TelaMontada, ...HostMessage[]]
  rememberClue: (playerId: string, source: string, content: PlayerClueContent, from?: string, peca?: PecaDeColecao | null, tipo?: ClueEntry["tipo"], quem?: string) => ClueEntry
  rememberPiece: (playerId: string, peca: PecaDeColecao | null, clueId: string) => HostMessage | null
  forgetSentView: (playerId: string) => void
  reply: (clientId: string, msg: HostMessage) => HostResult
  dropPendingTravel: (playerId: string, reason: PinTravelCancelReason) => TravelCancelled | null
  corParaColegas: (playerId: string, map: MapData) => string
  chatSceneUpdate: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  /** PRELÚDIO: a pista de um texto do Prelúdio pode ir a esta jogadora? (`preludioNaSessao.ts`) */
  pistaComoElaLe: (playerId: string, source: string, entry: ClueEntry, world: HostWorld) => ClueEntry | null
}

export function criarPistasEMapasNaSessao(ctx: ContextoDasPistasEMapas) {
  const { chaoDaVisaoDe, now, players, byClient, ownership, currentScene, lastViewSwitchAt, cluebooks, seenPins, lastClueShowAt, lastMapShareAt, lastRouteShowAt, lastViews, secretReveals, revPorConexao, seedSentView, emPedacos, loansFor, statusOf, pisoOf, floorMapOf, existingMemory, memoryFor, sceneFor, sceneOfOwnToken, viewFor, rememberClue, rememberPiece, forgetSentView, reply, dropPendingTravel, corParaColegas, chatSceneUpdate, pistaComoElaLe } = ctx

  /**
   * MINHAS PISTAS — o jogador abriu o cartão do pino. Só vale pino do ÚLTIMO
   * recorte mandado a ele, da cena onde ele está AGORA, e que o mestre não
   * escondeu desde então: pino secreto, oculto, no escuro, em zona oculta ou de
   * outra cena não está nesse recorte e morre em silêncio (responder "não
   * existe" diria que o id existe em algum lugar). A pista sai do recorte,
   * nunca do mapa do mestre.
   */
  function handleClueRead(clientId: string, msg: ClueReadMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    const seen = seenPins.get(playerId)
    if (scene === null || seen === undefined || seen.mapId !== scene.map.id) return { outbound: [] }
    const pin = seen.pins.find((p) => p.id === msg.pinId)
    const masterPin = scene.map.pins.find((p) => p.id === msg.pinId)
    const stillThere = masterPin !== undefined && masterPin.hidden !== true && masterPin.secret !== true
    if (pin === undefined || !stillThere) return { outbound: [] }
    // "?" FALAS E PISTAS (P5): cada entrada que ele tem no recorte (livre ou
    // dita a ele) entra no caderno uma vez; a que já está fica como foi dita.
    if (pin.falasVisiveis !== undefined) {
      const book = cluebooks.get(playerId) ?? []
      const outbound: Outbound[] = []
      for (const fala of pin.falasVisiveis) {
        const pista = pistaDaFala(scene.map.id, pin, fala)
        if (book.some((item) => item.source === pista.source)) continue
        // O "?" antigo: a peça de coleção vem com a pista do pino, como vinha antes da 1ª mexida.
        const peca = pista.de === 'pino' ? pecaDoPino(masterPin) : null
        const clue = rememberClue(playerId, pista.source, pista.content, undefined, peca, pista.tipo, pista.quem)
        outbound.push({ clientId, msg: { type: 'clue.added', clue } })
        const colecoes = rememberPiece(playerId, peca, clue.id)
        if (colecoes !== null) outbound.push({ clientId, msg: colecoes })
      }
      return { outbound }
    }
    const content = pinClueForPlayer(pin)
    if (content === null) return { outbound: [] }
    // COLEÇÃO DE PISTAS: a peça sai do pino do MESTRE (o recorte não a leva),
    // e só depois de o pino ter passado pelas mesmas barreiras da pista.
    const peca = pecaDoPino(masterPin)
    const clue = rememberClue(playerId, `pino|${scene.map.id}|${pin.id}`, content, undefined, peca, pin.kind === 'exclamacao' ? 'cenario' : undefined)
    const colecoes = rememberPiece(playerId, peca, clue.id)
    const outbound: Outbound[] = [{ clientId, msg: { type: 'clue.added', clue } }]
    if (colecoes !== null) outbound.push({ clientId, msg: colecoes })
    return { outbound }
  }

  /** Quem joga, está conectado e na MESMA cena que `playerId` agora. Ele mesmo fica de fora. */
  const peersOf = (playerId: string, world: HostWorld): PlayerRecord[] => {
    const scene = sceneFor(playerId, world)
    if (scene === null) return []
    return [...players.values()].filter(
      (other) => other.playerId !== playerId && other.clientId !== null && statusOf(other.playerId) === 'playing' && sceneFor(other.playerId, world) === scene,
    )
  }

  /** "Mostrar para…": os nomes de quem está na cena com ele. Quem está em outra cena não entra, nem pelo nome. */
  function handleCluePeers(clientId: string, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const names = statusOf(playerId) === 'playing' ? peersOf(playerId, world).map((other) => other.name) : []
    return reply(clientId, { type: 'clue.peers', names: names.sort((a, b) => a.localeCompare(b)) })
  }

  /**
   * Mostra a pista `clueId` (do caderno de quem pede) ao colega `to`, que tem de
   * estar na mesma cena agora. A pista entra no caderno dele com `from`, pela
   * mesma `source` (se ele mesmo ler o pino depois, não duplica). Qualquer
   * recusa volta como `ok: false`, sem dizer onde o colega está.
   */
  function handleClueShow(clientId: string, msg: ClueShowMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const refused = reply(clientId, { type: 'clue.show.result', to: msg.to, ok: false })
    const sender = players.get(playerId)
    const shown = (cluebooks.get(playerId) ?? []).find((item) => item.entry.id === msg.clueId)
    if (sender === undefined || shown === undefined || statusOf(playerId) !== 'playing') return refused
    const target = peersOf(playerId, world).find((other) => other.name === msg.to)
    if (target === undefined || target.clientId === null) return refused
    // PRELÚDIO: a pista de um texto que o mestre só revelou a uma não passa a outra por aqui.
    const paraEla = pistaComoElaLe(target.playerId, shown.source, shown.entry, world)
    if (paraEla === null) return refused
    const at = now()
    const last = lastClueShowAt.get(playerId)
    // Só chega aqui quem está na cena: o "espere" não conta nada que a lista de colegas já não conte.
    if (last !== undefined && at - last < CLUE_SHOW_MIN_INTERVAL_MS) {
      return reply(clientId, { type: 'clue.show.result', to: msg.to, ok: false, reason: 'too_soon' })
    }
    lastClueShowAt.set(playerId, at)
    const { title, text, image } = paraEla
    const clue = rememberClue(target.playerId, shown.source, { title, text, image }, sender.name, shown.peca)
    // COLEÇÃO DE PISTAS: peça mostrada é peça juntada — soma na coleção do colega.
    const colecoes = rememberPiece(target.playerId, shown.peca, clue.id)
    const outbound: Outbound[] = [{ clientId: target.clientId, msg: { type: 'clue.shown', from: sender.name, clue } }]
    if (colecoes !== null) outbound.push({ clientId: target.clientId, msg: colecoes })
    outbound.push({ clientId, msg: { type: 'clue.show.result', to: msg.to, ok: true } })
    return { outbound }
  }

  /**
   * MINHAS FICHAS EM OUTRAS CENAS — "Olhar por…": a cena vista passa a ser a
   * da ficha `tokenId`, e só ele recebe o snapshot de lá (com `rev` novo, senão
   * o cliente o descartaria como velho). Ficha que não é dele, que o mestre
   * escondeu, que não existe ou que já está na tela: nada sai — a resposta é a
   * mesma para todas, então o jogador não descobre se o id existe em algum lugar.
   */
  function handleViewSwitch(clientId: string, msg: ViewSwitchMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const nothing: HostResult = { outbound: [] }
    if (statusOf(playerId) !== 'playing') return nothing
    const here = sceneFor(playerId, world)
    const target = sceneOfOwnToken(playerId, msg.tokenId, world)
    if (here === null || target === null || sceneKey(target) === sceneKey(here)) return nothing
    const at = now()
    const last = lastViewSwitchAt.get(playerId)
    if (last !== undefined && at - last < VIEW_SWITCH_MIN_INTERVAL_MS) return nothing
    lastViewSwitchAt.set(playerId, at)
    // O pedido de passagem era da cena de antes: largá-la é desistir dele.
    // Sem isso ele travaria todo pedido novo ('pending') e o "Deixar ir"
    // procuraria o pino na cena nova. O aviso vem antes do snapshot novo.
    const cancelled = dropPendingTravel(playerId, 'player')
    currentScene.set(playerId, sceneKey(target))
    const outbound: Outbound[] = cancelled === null ? [] : [{ clientId, msg: { type: 'pin.travel.cancelled', reason: 'player' } }]
    const [montada, ...cartoes] = viewFor(playerId, world, 'on_change')
    // O CARIMBO (R0.2b): a tela sai com o `rev` seguinte DESTA conexão, senão a página a descartaria como velha.
    const tela = revPorConexao.carimbarTela(clientId, montada.type === 'snapshot' ? emPedacos(clientId, playerId, world, montada, null) : montada)
    outbound.push({ clientId, msg: tela })
    // Esta é a tela que a página tem agora: sem anotar, a ida e volta entre duas cenas fazia o remendo seguinte partir
    // da tela de antes da ida, e a página tinha de pedir a inteira.
    if (tela.type === 'snapshot') seedSentView(clientId, playerId, world, tela)
    for (const msg of cartoes) outbound.push({ clientId, msg })
    // O chat da cena é o da cena que ele passou a olhar.
    outbound.push(...chatSceneUpdate(clientId, playerId, world))
    return cancelled === null ? { outbound } : { outbound, travelCancelled: cancelled }
  }

  /**
   * PASSAR O MAPA: soma na memória de `toPlayerId` o que `fromPlayerId` guarda
   * de `map`. Zona oculta ativa e sala secreta de AGORA barram (a memória do
   * doador pode ser de antes de o mestre esconder). Portas: só as que quem
   * recebe ainda não viu, no estado que o doador viu — nunca o atual do mapa.
   * `false` quando o doador não guarda nada deste mapa.
   * Passa só o que a VISÃO do doador marcou (`seen`): a planta que o mestre
   * revelou só a ele não vaza para o colega por aqui.
   */
  const giveMap = (fromPlayerId: string, toPlayerId: string, map: MapData, world: HostWorld): boolean => {
    // PISOS: cada piso tem a sua memória; o mapa de um piso não cai no outro, que ocupa o mesmo lugar.
    const piso = pisoOf(toPlayerId, map)
    if (pisoOf(fromPlayerId, map) !== piso) return false
    const given = existingMemory(fromPlayerId, map, piso)
    if (given === undefined) return false
    const memory = memoryFor(toPlayerId, map, world)
    // SALA SECRETA (N3): a fechada para quem recebe passa como chão vazio; a que já abriu para ele, não.
    const pisoDele = floorMapOf(toPlayerId, map)
    // FORA DO CHÃO (N6): o doador pode lembrar o lado de fora de quando a cena era "Livre"; sai só do que chega.
    const chegando = soNoChaoDele(given.seen, pisoDele, () => chaoDaVisaoDe(toPlayerId, map, memory))
    if (!mergeExploration(memory.exp, chegando, memoryVetoRings(pisoDele, playerEyeTokens(pisoDele, toPlayerId, ownership, loansFor(toPlayerId)), memory.secretRooms, zonaAbertaA(toPlayerId, secretReveals)))) return false
    for (const [wallId, door] of given.doors) {
      if (!memory.doors.has(wallId)) rememberDoor(memory, wallId, door, given.doorSeen.get(wallId) ?? 0)
    }
    // Marcas: as que o doador viu, como ele as lembra (o recorte ainda pede o explorado e a regra de agora).
    for (const marcaId of given.marcas) memory.marcas.add(marcaId)
    // A memória mudou no lugar (mesmo objeto): sem isto, o broadcast a acharia igual.
    lastViews.delete(toPlayerId)
    forgetSentView(toPlayerId)
    return true
  }

  /**
   * "Mostrar meu mapa a…": o que o jogador explorou na cena onde está passa ao
   * colega `to`, que tem de estar na MESMA cena agora. Qualquer recusa volta
   * como `ok: false`, sem dizer onde o colega está (mesma regra da pista).
   */
  function handleMapShare(clientId: string, msg: MapShareMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const refused = reply(clientId, { type: 'map.share.result', to: msg.to, ok: false })
    const sender = players.get(playerId)
    if (sender === undefined || statusOf(playerId) !== 'playing') return refused
    const scene = sceneFor(playerId, world)
    const target = peersOf(playerId, world).find((other) => other.name === msg.to)
    if (scene === null || target === undefined || target.clientId === null) return refused
    const at = now()
    const last = lastMapShareAt.get(playerId)
    if (last !== undefined && at - last < MAP_SHARE_MIN_INTERVAL_MS) {
      return reply(clientId, { type: 'map.share.result', to: msg.to, ok: false, reason: 'too_soon' })
    }
    if (!giveMap(playerId, target.playerId, scene.map, world)) return refused
    lastMapShareAt.set(playerId, at)
    return {
      outbound: [
        { clientId: target.clientId, msg: { type: 'map.shared', from: sender.name } },
        { clientId, msg: { type: 'map.share.result', to: msg.to, ok: true } },
      ],
      mapShared: { fromPlayerId: playerId, toPlayerId: target.playerId },
    }
  }

  /**
   * CAMINHO DA RÉGUA: o traço medido vai ao colega `to`, que tem de estar na
   * mesma cena agora. O traço PODE atravessar o que ele ainda não viu: é o
   * caso do pedido (apontar a saída que ele nunca viu), e a névoa dele continua
   * cobrindo a planta embaixo — a linha dá a direção, não a sala. Saem só os
   * pontos fora do mapa, os de teto e os de sala secreta que só quem mede
   * conhece (`aneisQueNaoPassam`): o vão no traço diria onde ela está. Sem 2 pontos que sobrem, nada chega ao colega.
   *
   * A resposta a quem mede NÃO depende do filtro: com colega válido e fora do
   * intervalo, é sempre `ok: true`. Se dependesse, cada envio seria uma sonda
   * (do que o colega conhece, ou de onde há zona escondida). `ok: false` fica
   * só para colega que não está na cena, sem dizer onde ele está.
   */
  function handleRouteShow(clientId: string, msg: RouteShowMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const refused = reply(clientId, { type: 'route.show.result', to: msg.to, ok: false })
    const sender = players.get(playerId)
    if (sender === undefined || statusOf(playerId) !== 'playing') return refused
    const scene = sceneFor(playerId, world)
    const target = peersOf(playerId, world).find((other) => other.name === msg.to)
    if (scene === null || target === undefined || target.clientId === null) return refused
    const at = now()
    const last = lastRouteShowAt.get(playerId)
    // Só chega aqui quem está na cena: o "espere" não conta nada que a lista de colegas já não conte.
    if (last !== undefined && at - last < ROUTE_SHOW_MIN_INTERVAL_MS) {
      return reply(clientId, { type: 'route.show.result', to: msg.to, ok: false, reason: 'too_soon' })
    }
    lastRouteShowAt.set(playerId, at)
    const map = scene.map
    const chao = floorMapOf(playerId, map)
    const quemVe = (id: string) => ({ olhos: playerEyeTokens(chao, id, ownership, loansFor(id)), descobertas: existingMemory(id, map)?.secretRooms, zonaAberta: zonaAbertaA(id, secretReveals) })
    const blocked = aneisQueNaoPassam(chao, quemVe(playerId), quemVe(target.playerId))
    const shareable = msg.points.filter(
      (p) =>
        p.x >= 0 &&
        p.y >= 0 &&
        p.x <= map.width * map.grid &&
        p.y <= map.height * map.grid &&
        !blocked.some((ring) => ring.length >= 3 && pointInRing(p, ring)),
    )
    const shown = reply(clientId, { type: 'route.show.result', to: msg.to, ok: true })
    if (shareable.length < ROUTE_MIN_POINTS) return shown
    return {
      outbound: [
        { clientId: target.clientId, msg: { type: 'route.shown', from: sender.name, color: corParaColegas(playerId, map), points: shareable } },
        ...shown.outbound,
      ],
    }
  }

  return { handleClueRead, handleCluePeers, handleClueShow, handleViewSwitch, giveMap, handleMapShare, handleRouteShow }
}
