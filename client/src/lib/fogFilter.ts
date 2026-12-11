/**
 * Recorte do mapa que um jogador pode receber. Tudo que sai daqui vai pela
 * rede: item fora da visão precisa estar AUSENTE, não só escondido no render.
 * A planta (chão, estilo, moldura, fundo, paredes sem porta) vai inteira por
 * decisão do usuário; entidades dinâmicas só aparecem dentro da visão de pelo
 * menos um token do jogador. Camada oculta pelo mestre (`hiddenLayers`) não
 * sai, e caminho de arquivo local (fundo, imagem de token e de prop) também
 * não: o jogador não abre caminho do disco do mestre.
 *
 * As peças deste recorte moram em `lib/nevoa/` (veja o CLAUDE.md de lá); este
 * arquivo reexporta tudo o que exportava antes da Fase 3.
 */
import type { Carimbo, DoorState, Drawing, FloorPiece, HazardKind, Light, MapData, MapMarker, Pin, Region, RegionPoint, Stair, Token, TokenAboard, TokenContract, Wall, WatchAlert } from '../types/map'
import { cenaTemFogo, temParticulas } from './particulasDaCena'
import { cellKeyAt, cellRunRects } from './concealBrush'
import { penhascosParaJogador } from './penhasco'
import { barrancoParaJogador } from './barranco'
import { abismosParaJogador } from './abismo'
import { abismosDoMapa } from './abismoPintado'
import { barrancoComMaterial } from './materialDoBarranco'
import { areaPassaPorParede, importadasParaJogador, texturasParaJogador } from './texturas'
import { comNeblinaPintada, neblinaParaJogador, temNeblina } from './neblina'
import { ambienteParaJogador, comAmbientePintado, temAmbiente } from './ambiente'
import { aguasParaJogador, chaveDoEscondido } from './agua/recorte'
import { foraDoChaoLivre } from './offFloor'
import { pegadaDoCarimbo } from './carimbosQueBarram'
import { REVEAL_BRUSH_CELL } from './revealBrushCell'
import { tokenPublicNameMode } from './tokenPublicName'
import { barraVistaPeloJogador, type BarrasParaJogador } from './vidaDaFicha'
import { cenarioParaJogador, pinoParaLeitura } from './cenarioDoPino'
import { falasParaJogador } from './falasDoPino'
import type { LeiturasDoJogador } from '../types/cenarioEFalas'
import type { FormasVisiveis } from './mudarFicha'
import type { PastilhasDasFichas } from './condicoes/pastilhas'
import { selectedTokenColor, TOKEN_COLOR_DEFAULT } from './tokenColor'
import { carrierIdOf } from './carry'
import { vehicleOf } from './vehicle'
import { marcaABordo } from '../regras/veiculo'
import { guardAlerts, tokenWatchOf } from './npcWatch'
import { exploredCellInside, isPointExplored, type Exploration } from './exploration'
import { pointInRing, signedArea } from './floorContour'
import { pieceBounds, pieceDistance } from './floorSdf'
import { amostrasDoTerreno, semMaterial, temMaterial } from './terrenoDoChao'
import { camadasDoJogadorDoMapa } from './camadas/doJogador'
import { cacheDoRecorte } from './cacheDoRecorte'
import { stairMidpoint } from './stairCurve'
import { desafiosDo, pinosDosDesafios } from './desafios'
import { papeisNoChao, type PapeisDosDocumentos } from '../documentos/recorte'
import { isArrivalOnly, travelExitsOf, type OneWayExits } from './pinTravel'
import { withoutAttachment } from './lightAttachment'
import { marcaParaJogador } from './marcas'
import { vistaDosMoveisParaJogador } from './mobilia'
import { amostrasAoLongoDoMuro } from './cercaCurva'
import { estatuasQueAndam } from '../puzzles/estatuas/estatuasQueAndam'
import { computeVisibility, hasLineOfSight, visionSegments, type Segment } from './visibility'
import { distanceToWall } from './doorReach'
import { NESTING_TOLERANCE, pointInPolygonInclusive, pointOnPolygonBorder } from './roomNesting'
import { roomHasRoof, roomIsComodo } from './roomOps'
import { comPiso, editandoUmPiso, mapaDoPiso, pisoDe } from './pisos'
import { cobertasDoPisoDeCima } from './abrigoDoAmbiente'
import { clampRoomText, hasEnterText } from './roomText'
import { hazardRooms, hazardsOf, obscuringRoomRings, type PlayerHazard } from './hazards'
import { perigosParaJogador } from './perigo'
import { caravanMembers, caravanPoint, caravanTokenFor, isWorldMap } from './caravan'
import { coresDosPinos } from './marcadorDeContinente'
import { SIGNAL_NEUTRAL_COLOR } from './signals'
import { triggersWithRegions, type PlayerAreaTrigger } from './areaTriggers'
import { faceRangeCellsOrNull, isFaceInReach, tokenAsVulto } from './tokenVulto'
import { clampDaVista, clipRingToCircle, clipSegmentToCircle, type Espiada, type EspiadaParede } from './espiar'
import { ladosDoObjetoNaParede, paredesQueSeguram, type ParedeQueSegura } from './faixasDaParede'
import { alcancePeloObjeto, contornoDaConstrucao } from './obstaculosDeObjeto'
import { ehConstrucao } from './mobilia/construcoes'
import { raioPelaFichaDeVerdade, type VisionRadius } from './nevoa/raio'
export { comCegueira, type MarcaDaCegueira, raioDaNoite, type RaioDaNoite, raioDoPeriodo, type RaioDoPeriodo, type VisionRadius } from './nevoa/raio'
import type { CompanionMarks, FloorMemoryView, GroupViewer, OlharDeCima, PinAudiences, PlanMemory, PlayerEye, PlayerMapView, PlayerOnlyView, RoofPeek, SecretReveals, SoDoJogadorNoOutroPiso, VistaDeOutroPiso } from './nevoa/tiposDaVista'
export type { CompanionMarks, FloorMemoryView, GroupViewer, OlharDaVisao, OlharDeCima, PinAudiences, PlanMemory, PlayerEye, PlayerMapView, PlayerOnlyView, RoofPeek, SalaSecreta, SecretReveals, SoDoJogadorNoOutroPiso, VistaDeOutroPiso } from './nevoa/tiposDaVista'
import { amostrasNosAneis, type BoxedRing, type BoxedRoom, boxOf, boxRings, boxRooms, inAnyRing, inRoomInclusive, inRoomStrictly, ringReachesInto } from './nevoa/caixas'
import { isUsablePolygon, withoutSecretMark } from './nevoa/salaSecreta'
export { giftableRoomsOf, memoryBlockedRings, memoryVetoRings, playerBlockedRings, playerHiddenRings, salasSecretasPara } from './nevoa/salaSecreta'
export { raioDaFichaParaOMestre } from './nevoa/raioDaSala'
import { computeContourSamples, contourSamples, DOOR_EXPLORED_PROBE_CELLS, DOOR_VISION_PROBE, doorSamples, drawingSamplePoints, FLOOR_SEEN_DEPTH, floorPieceSamples, interiorSamples, isStrokeDrawing, mostly, PEEK_WALL_HIT, propSamplePoints, stairSamples, tokenRimSamples, wallLineSamples, wallMidpoint, wallSeenSamples, wallSideSamples } from './nevoa/amostras'
export { wallLineSamples } from './nevoa/amostras'
import { cellsWhere } from './nevoa/vislumbres'
import { comCamadaApagadaOcultaDoJogador } from './nevoa/escondidoDosJogadores'
export { abismoEscondidoDosJogadores, aguaEscondidaDosJogadores, carimboEscondidoDosJogadores, fichasNaCamadaDoJogador, objetoEscondidoDosJogadores } from './nevoa/escondidoDosJogadores'
import { drawingOutline, floorInCells, floorPieceForPlayer, type ShapeOutline, wallRunsWhere } from './nevoa/pincelNoChao'
import { asShadow, companionsByToken, ondasDosOlhosCegos, shadowOfOtherPlayer, tokenForPlayer } from './nevoa/fichasParaJogador'
export { type ClaimableToken, claimableTokensForPlayer } from './nevoa/fichasParaJogador'
import { byId, keepSent, recalledList, recallItems, type RecallRules } from './nevoa/memoriaDaPlanta'
export { emptyPlanMemory } from './nevoa/memoriaDaPlanta'
import { doorForPlayer, farLightPoint, gradeSoNaJanela, lightForPlayer, propForPlayer, regionForPlayer, unseenDoor, wallWithPlayerDoor, withoutLock } from './nevoa/pecasParaJogador'
import { canReadPin, pinForPlayer, pinReachesPlayer } from './nevoa/pinosParaJogador'
export { comCabineParaJogador, marcarTrancasParaJogador, pinCardForPlayer, pinClueForPlayer, type PlayerClueContent, roomClueForPlayer, type TrancasDaCena } from './nevoa/pinosParaJogador'
export { abaloSetaForPlayer, alarmForPlayer, diceRollForPlayer, noiseCueForPlayer, type SceneAlarm, sceneNameForPlayer, waitingTokensForPlayer } from './nevoa/avisosParaJogador'
import { carimbosDoRecorte, ceuDoRecorte, livresNoPacote, ocultasNoRecorte, recorteSemCamadaTorta, salasSecasDoRecorte, soChavesDoRecorte } from './nevoa/pacoteDoRecorte'
export { soChavesDoRecorte } from './nevoa/pacoteDoRecorte'
import { inOrOnRing, olharesDaVisao, pisoDoGrupo, raioDoOlho, soLuzesAcesas } from './nevoa/olhos'
export { fichasNaVisaoDeBaixo, olharesDaVisao, type OwnTokenElsewhere, ownTokensInView, pisoDoGrupo, pisoDoJogador, playerEyeTokens, raioDoOlho } from './nevoa/olhos'
import { faseDasCamadasEDosOlhos } from './nevoa/faseDasCamadasEDosOlhos'
import { faseDasZonasOcultas } from './nevoa/faseDasZonasOcultas'
import { faseDasSalasSecretas } from './nevoa/faseDasSalasSecretas'
import { faseDasParedesTetosEVisao } from './nevoa/faseDasParedesTetosEVisao'

/**
 * "Revelar planta" do mestre: o jogador passa a lembrar a planta como ela está
 * AGORA — só o que a revelação de fato mostra.
 *
 * NÃO entra o que está num lugar escondido NA HORA de revelar (zona oculta
 * ativa, sala secreta, interior de teto): lá o explorado também não é marcado
 * (`playerBlockedRings`), então o jogador nunca viu nem explorou o lugar. Se
 * entrasse, desligar a zona ou tirar o teto depois, com o jogador longe,
 * mandaria pela rede a versão "lembrada" de uma sala que ele nunca viu.
 * Também não entra item oculto ou secreto: ele não foi mostrado.
 *
 * A decisão de lugar é a MESMA do recorte: o próprio `filterMapForPlayer`, sem
 * token (ninguém vê nada agora) e com tudo na memória, diz o que sairia como
 * lembrado. Camada escondida não conta: é interruptor do mapa inteiro, e
 * religá-la mostra a planta revelada como sempre mostrou. Vale para os dois
 * olhos: "Mestre vê" (`hiddenLayers`) e "Jogadores veem" (`ocultasDoJogador`).
 */
export function planOfWholeMap(map: MapData): PlanMemory {
  const everything: PlanMemory = {
    walls: byId(map.walls),
    floor: byId(map.floor),
    regions: byId(map.regions),
    drawings: byId(map.drawings),
    markers: byId(map.markers),
    lines: byId(map.lines),
    stairs: byId(map.stairs),
    // DESAFIOS: o selo entra na planta revelada como o pino ▷ de antes (o recorte decide se sai).
    pins: byId([...(map.pins ?? []), ...pinosDosDesafios(map, 'mesa')]),
    // CONSTRUÇÕES (12/11/2026): a planta revelada mostra as construções como mostra os telhados.
    construcoes: byId(map.props.filter((p) => ehConstrucao(p.mobilia))),
  }
  const { map: shown } = filterMapForPlayer({ ...map, hiddenLayers: [], ocultasDoJogador: [] }, '', {}, 0, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, everything)
  return {
    walls: keepSent(everything.walls, shown.walls),
    floor: keepSent(everything.floor, shown.floor),
    regions: keepSent(everything.regions, shown.regions),
    drawings: keepSent(everything.drawings, shown.drawings),
    markers: keepSent(everything.markers, shown.markers),
    lines: keepSent(everything.lines, shown.lines),
    stairs: keepSent(everything.stairs, shown.stairs),
    pins: keepSent(everything.pins, shown.pins),
    construcoes: keepSent(everything.construcoes ?? new Map(), shown.props),
  }
}

export function filterMapForPlayer(
  mapaInteiro: MapData,
  playerId: string,
  ownership: Record<string, string[]>,
  visionRadius: VisionRadius,
  explored?: Exploration,
  seenDoors?: ReadonlyMap<string, DoorState>,
  pinAudiences?: PinAudiences,
  enteredRooms?: ReadonlySet<string>,
  loans?: ReadonlyMap<string, TokenContract>,
  seenRooms?: ReadonlySet<string>,
  secretReveals?: SecretReveals,
  discoveredSecretRooms?: ReadonlySet<string>,
  peekDoorIds?: ReadonlySet<string>,
  remembered?: PlanMemory,
  seenMarks?: ReadonlySet<string>,
  oneWayExits?: OneWayExits,
  companions?: CompanionMarks,
  barras?: BarrasParaJogador,
  formas?: FormasVisiveis,
  leituras?: LeiturasDoJogador,
  papeis?: PapeisDosDocumentos,
  pastilhas?: PastilhasDasFichas,
  fichasDoPersonagem?: ReadonlySet<string>,
): PlayerMapView {
  // Jogador sem entrada de posse não tem token nem visão. A marca do guarda
  // (?, !) mede as fichas de TODOS os jogadores que ele recebe, não só as dele.
  const ownTokenIds = ownership[playerId] ?? []
  // PISOS NA MESMA CENA: o piso do grupo de um é o `pisoDoJogador` (mesma regra, `pisoDoGrupo`).
  return filterMapForGroup(mapaInteiro, [{ tokenIds: ownTokenIds, visionRadius }], explored, seenDoors, allPlayerTokens(ownership), {
    pinAudiences,
    enteredRooms,
    playerId,
    loans,
    seenRooms,
    secretReveals,
    discoveredSecretRooms,
    peekDoorIds,
    remembered,
    seenMarks,
    oneWayExits,
    companionOf: companionsByToken(ownership, playerId, new Set(ownTokenIds), companions),
    // MAPA DE CONTINENTE: a cor de cada pino de jogador (vazio fora do Continente).
    // Só a cor sai, e só na ficha que já atravessa (`pino` em `tokenForPlayer`).
    pinoOf: coresDosPinos(mapaInteiro, ownership),
    barras,
    formas,
    leituras,
    papeis,
    pastilhas,
    fichasDoPersonagem,
  })
}

/** OLHOS DO GUARDA: as fichas de todos os jogadores da sala — quem a marca do guarda considera. */
export function allPlayerTokens(ownership: Readonly<Record<string, readonly string[]>>): ReadonlySet<string> {
  return new Set(Object.values(ownership).flat())
}

/**
 * TELA DA MESA — o recorte de um GRUPO: a união do que as fichas de cada
 * membro enxergam, cada uma com o raio do próprio jogador (o raio maior do
 * grupo nunca vale para os outros). As fichas do grupo fazem o papel da ficha
 * própria do jogador: saem sempre, abrem teto de prédio e enxergam. Todo o
 * resto — névoa, zona oculta, sala secreta, teto, nome da cena, metadado do
 * mestre — é exatamente a regra de `filterMapForPlayer`, que é este mesmo
 * recorte com um grupo de um.
 *
 * `watchTargets`: as fichas que a marca do guarda (?, !) considera — as de
 * TODOS os jogadores (`allPlayerTokens`), porque o guarda que o grupo vê pode
 * ter visto quem não é do grupo. Sem ele, só as fichas do grupo contam. Em
 * qualquer caso, só as que o recorte entrega (nada na névoa, secreto, em zona
 * oculta ou sob teto fechado).
 */
export function filterMapForGroup(
  mapaInteiro: MapData,
  viewers: readonly GroupViewer[],
  explored?: Exploration,
  seenDoors?: ReadonlyMap<string, DoorState>,
  watchTargets?: ReadonlySet<string>,
  only: PlayerOnlyView = {},
): PlayerMapView {
  return recorteDoGrupo(mapaInteiro, viewers, explored, seenDoors, watchTargets, only, false)
}

/**
 * `filterMapForGroup` de verdade. `ceuDoMundi`: o mapa veio do mapa-múndi sem
 * a marca `worldMap` (`filterWorldMapForGroup`), e a chave das nuvens é a do
 * Continente — o céu se decide aqui, onde o chão de antes do corte por camada
 * ainda existe.
 */
function recorteDoGrupo(
  mapaInteiro: MapData,
  viewers: readonly GroupViewer[],
  explored: Exploration | undefined,
  seenDoors: ReadonlyMap<string, DoorState> | undefined,
  watchTargets: ReadonlySet<string> | undefined,
  { pinAudiences, enteredRooms, playerId, loans, seenRooms, secretReveals, discoveredSecretRooms, peekDoorIds, remembered, seenMarks, oneWayExits, companionOf, pinoOf, barras, formas, leituras, papeis, pastilhas, fichasDoPersonagem }: PlayerOnlyView,
  ceuDoMundi: boolean,
  /**
   * TERRENO ALTO (`vistaDeCimaDoPiso`): as fichas do recorte são OLHOS DE
   * OUTRO PISO. Só barram o olhar `obstaculos` (as paredes que `OlharDeCima`
   * diz), o raio e o escuro; e o que `cobre` esconde (o chão do
   * piso de quem olha, por cima) não está à vista. A posição dos olhos não
   * conta como "estar dentro": não abre teto, sala secreta, cômodo nem
   * fumaça, não espia porta nem olha por vão. O resto da regra (névoa, zona
   * oculta, sala secreta, teto fechado, camada, ficha oculta ou secreta) é a
   * de sempre. `null` = o recorte de sempre.
   */
  deCima: OlharDeCima | null = null,
): PlayerMapView {
  const olhoDeCima = deCima !== null
  /**
   * PISOS NA MESMA CENA — ANTES de qualquer outra regra: tudo daqui para baixo
   * (visão, raycast, teto, zona, sala secreta, memória) roda só sobre o piso
   * do grupo (`pisoDoGrupo`). O que é de outro piso nem entra na conta, então
   * não há regra abaixo que possa deixá-lo vazar. Mapa de um piso só passa ELE
   * MESMO. `explored` e `seenDoors` já vêm do piso certo (a memória do host é por piso).
   */
  // Camada a 0% conta como escondida dos jogadores daqui para baixo (`comCamadaApagadaOcultaDoJogador`).
  // Luz L3: a luz apagada no período da cena sai antes de tudo (`soLuzesAcesas`).
  const map = comCamadaApagadaOcultaDoJogador(mapaDoPiso(soLuzesAcesas(mapaInteiro, viewers), pisoDoGrupo(mapaInteiro, viewers, loans)))
  if (isWorldMap(map))
    return filterWorldMapForGroup(map, viewers, explored, seenDoors, watchTargets, { pinAudiences, enteredRooms, playerId, seenRooms, secretReveals, discoveredSecretRooms, peekDoorIds, remembered, seenMarks, oneWayExits, companionOf, pinoOf, barras, formas, papeis, pastilhas, fichasDoPersonagem })
  const { camadas, nadaOcultoDoJogador, jogadorVeItem, naCamadaDoJogador, terrenoVisivel, radiusByToken, owned, cegas, noite, loanOf, layerTokens, regioesNaCamada, ownTokens, revealedToPlayer, secretFromPlayer } = faseDasCamadasEDosOlhos({ loans, map, playerId, secretReveals, viewers })
  const { playerConcealZones, concealRings, zones, inConcealZone, anyInConcealZone } = faseDasZonasOcultas({ map, revealedToPlayer })
  const { allSecretRooms, openSecretIds, secretRooms, isClosedSecret, hiddenByAncestorIds, closedSecretSubtreeIds, secretRoomIds, occupiedSecretRooms, secretRoomRings, inSecretRoom, playerRegions, radiusRooms, raioNormalDe, radiusOf } = faseDasSalasSecretas({ cegas, discoveredSecretRooms, map, olhoDeCima, ownTokens, radiusByToken })
  const { knownWalls, brokenRoofIds, roofBoxes, inRoof, closedRoofs, closedRoofIds, underClosedRoof, glimpses, inGlimpse, inClosedRoof, inRoomHiddenFromPlayer, brushed, inZoneRing, hiddenByZone, inBrushReveal, touchesZone, outsideZones, openSamples, swallowedByClosedRoof, underRoofIds, interiorRoofOf, glimpsedInteriorWall, roofs, blocked, hiddenFloorIds, shownCells, concealed, insideClosedSecretRoom, isSecretRoomWall, objetosDoJogador, mapaDaVisao, guardSegments, authoritySegmentsOf, darkness, authorityByToken, authorityVision, rings, pinReaders, peekerIndexes, peekedRoofIds, peekVision, peekRings, inPeekCone, roofHides, isPeekInterior, visionByTokenSent, vision } = faseDasParedesTetosEVisao({ camadas, concealRings, deCima, inConcealZone, inSecretRoom, isClosedSecret, jogadorVeItem, layerTokens, map, naCamadaDoJogador, nadaOcultoDoJogador, noite, olhoDeCima, owned, ownTokens, peekDoorIds, playerRegions, radiusByToken, radiusOf, radiusRooms, regioesNaCamada, secretFromPlayer, secretRoomIds, secretRoomRings, secretRooms, terrenoVisivel, viewers, zones })

  // Ponto na sala secreta FECHADA nunca está à vista: a autoridade olha através dela (F09, "Duas visões"), e o de dentro continua escondido.
  // TERRENO ALTO: o que o chão do piso de quem olha cobre (debaixo da passarela, dentro da torre) não está à vista.
  const cobertoDeCima = deCima === null ? null : deCima.cobre
  const isVisible = (point: RegionPoint): boolean =>
    !hiddenByZone(point) && !inSecretRoom(point) && (inAnyRing(rings, point) || inBrushReveal(point)) && (cobertoDeCima === null || !cobertoDeCima(point))

  /**
   * A ficha está DENTRO da Sala: estritamente dentro (em cima do muro ainda é
   * fora, mesma regra do teto) e num ponto que o jogador pode saber — nem zona
   * oculta, nem sala secreta. Vale para o texto de entrada e para o cômodo.
   */
  const isStrictlyInsideReadableRoom = (points: readonly RegionPoint[], p: RegionPoint): boolean =>
    pointInPolygonInclusive(p, points) && !pointOnPolygonBorder(p, points) && !inConcealZone(p) && !inSecretRoom(p)

  /**
   * CÔMODO LEMBRADO (`RoomMeta.comodo`). Candidato é o cômodo que o jogador
   * PODERIA receber: nem oculto, nem secreto, nem dentro de sala secreta ou de
   * prédio de teto fechado para ele — ali quem manda é o teto, e lembrar do
   * cômodo não pode abrir prédio nenhum. Conhecido é o que ele vê agora (ficha
   * dentro, ou o anel de visão entrando nele pela porta), o que já lembrava
   * (`seenRooms`) e o de interior já explorado ("Revelar planta").
   *
   * Conhecido, o cômodo sai INTEIRO: a Sala e o que é planta lá dentro (pino,
   * marcador, desenho, linha, escada, porta com o estado lembrado). Ficha, luz e
   * objeto continuam exigindo a visão de agora. Não conhecido, NADA de dentro
   * sai — nem a silhueta, que é o que o teto por cômodo entregava.
   */
  const comodoCandidates = regioesNaCamada.filter(
    (r) =>
      roomIsComodo(r.room) &&
      !r.hidden &&
      !r.secret &&
      !secretRoomIds.has(r.id) &&
      isUsablePolygon(r.points) &&
      !underRoofIds.has(r.id) &&
      !swallowedByClosedRoof(r),
  )
  // As amostras que contam (`openSamples`): o pincel que deixa parte do
  // cômodo escondida não o faz "lembrado" — senão o corredor pintado
  // entregava o polígono do cômodo inteiro, e a planta de dentro com ele.
  const comodoSamples = (room: BoxedRoom): readonly RegionPoint[] => openSamples(interiorSamples(room.points, room.points), { points: room.points, closed: true })
  /** Ele vê dentro do cômodo AGORA: ficha dentro, amostra à vista ou anel de visão entrando nele (sem o explorado). */
  const seesIntoNow = (room: BoxedRoom): boolean => {
    if (!olhoDeCima && ownTokens.some((t) => isStrictlyInsideReadableRoom(room.points, { x: t.x, y: t.y }))) return true
    if (comodoSamples(room).some(isVisible)) return true
    // TERRENO ALTO: o anel de quem olha de cima entra no cômodo de baixo só por onde o chão dele não cobre
    // (sem isto, do 1º piso de um prédio fechado saía o nome da sala do térreo).
    return authorityVision.some((ring) => ringReachesInto(ring, room, (p) => !inConcealZone(p) && !inSecretRoom(p) && (cobertoDeCima === null || !cobertoDeCima(p))))
  }
  // Explorado dentro da sala secreta fechada não conta (N3: a memória a marca como chão vazio; ver `isPointExploredOpen`, definida mais abaixo).
  const seesInto = (room: BoxedRoom): boolean =>
    seesIntoNow(room) || (explored !== undefined && comodoSamples(room).some((p) => !inSecretRoom(p) && isPointExplored(explored, p)))
  const comodoRooms = boxRooms(comodoCandidates)
  /**
   * Zona oculta ativa sobre o interior INTEIRO: a lembrança (`seenRooms`) não
   * vence a zona — mesma régua da Sala comum, que só sai com alguma amostra do
   * interior conhecida FORA da zona. Com a zona revelada, a lembrança volta.
   */
  const hasOpenInterior = (room: BoxedRoom): boolean => outsideZones(interiorSamples(room.points, room.points)).length > 0
  const knownComodos = comodoRooms.filter(
    (room) => hasOpenInterior(room) && (seenRooms?.has(room.id) === true || seesInto(room)),
  )
  const knownComodoIds = new Set(knownComodos.map((room) => room.id))
  const unseenComodos = comodoRooms.filter((room) => !knownComodoIds.has(room.id))
  const unseenComodoIds = new Set(unseenComodos.map((room) => room.id))
  const inUnseenComodo = (p: RegionPoint): boolean => unseenComodos.some((room) => inRoomStrictly(room, p))
  /**
   * A Sala `outer` CONTÉM o cômodo: é MAIOR que ele E cobre a maioria das
   * amostras dele. As duas perguntas, não uma: a Sala de dentro que divide
   * parede com o cômodo e ocupa mais da metade dele (o galpão no canto do
   * pátio, o quarto no fundo da casa) também cobre a maioria das amostras —
   * pela maioria sozinha ela virava "de fora", e a lembrança do cômodo a
   * entregava inteira.
   */
  const containsComodo = (room: BoxedRoom, outer: RegionPoint[], inside: (p: RegionPoint) => boolean): boolean =>
    Math.abs(signedArea(outer)) >= Math.abs(signedArea(room.points)) && mostly(interiorSamples(room.points, room.points), inside)
  /**
   * Prédios de teto — ABERTOS ou fechados — que encostam no cômodo lembrado e
   * NÃO o contêm (a casa no meio do pátio). A lembrança do pátio não vale lá
   * dentro: o teto só esconde enquanto está fechado, e sem esta exclusão a
   * ficha que entra na casa (teto aberto) recebia o interior INTEIRO pelo
   * pátio, inclusive o quarto atrás de porta fechada. O prédio que CONTÉM o
   * cômodo (o quarto lembrado dentro da casa aberta, `containsComodo`) não
   * entra: ali a lembrança é do próprio interior do prédio, e o teto fechado
   * já o apaga.
   */
  const roofsInsideComodo = new Map(
    knownComodos.map((room) => [
      room.id,
      roofBoxes.filter(
        (roof) =>
          roof.maxX >= room.minX &&
          roof.minX <= room.maxX &&
          roof.maxY >= room.minY &&
          roof.minY <= room.maxY &&
          !containsComodo(room, roof.points, (p) => inRoof(roof, p)),
      ),
    ]),
  )
  /**
   * Salas SEM teto que moram dentro do cômodo lembrado (o quarto, Sala comum,
   * dentro da casa-cômodo — o padrão Casa > Quarto da vila). Cada Sala segue a
   * PRÓPRIA regra: a comum sai quando o interior dela é visto ou explorado, o
   * cômodo quando é conhecido. A lembrança do cômodo de fora não vale lá
   * dentro — sem esta exclusão, entrar na sala da frente entregava o quarto de
   * porta trancada inteiro, com os pinos, e a grade do explorado dele.
   * Dentro é "alguma amostra do interior estritamente no cômodo"; a Sala que
   * CONTÉM o cômodo (a casa comum em volta dele, `containsComodo`) não entra.
   */
  // A sala secreta FECHADA (e o que mora nela) não é Sala de dentro do cômodo (N3): para o jogador ela é
  // chão vazio, e excluída da lembrança do cômodo ela virava um buraco preto com o formato dela.
  const plainRooms = boxRooms(
    map.regions.filter((r) => r.room !== undefined && !roomHasRoof(r.room) && isUsablePolygon(r.points) && !closedSecretSubtreeIds.has(r.id)),
  )
  const roomsInsideComodo = new Map(
    knownComodos.map((room) => [
      room.id,
      plainRooms.filter(
        (inner) =>
          inner.id !== room.id &&
          interiorSamples(inner.points, inner.points).some((p) => inRoomStrictly(room, p)) &&
          !containsComodo(room, inner.points, (p) => inRoomInclusive(inner, p)),
      ),
    ]),
  )
  const inNestedRoomOfComodo = (room: BoxedRoom, p: RegionPoint): boolean =>
    (roofsInsideComodo.get(room.id) ?? []).some((roof) => inRoof(roof, p)) ||
    (roomsInsideComodo.get(room.id) ?? []).some((inner) => inRoomInclusive(inner, p))
  /**
   * Planta dentro de cômodo lembrado: conhecida — fora de zona oculta, fora
   * de cômodo ainda não visto DENTRO dele (a despensa no canto da sala), fora
   * de prédio de teto dentro dele (`roofsInsideComodo`) e fora de Sala sem
   * teto dentro dele (`roomsInsideComodo`).
   */
  const inKnownComodo = (p: RegionPoint): boolean =>
    !inConcealZone(p) && !inUnseenComodo(p) && knownComodos.some((room) => inRoomStrictly(room, p) && !inNestedRoomOfComodo(room, p))
  /**
   * MEMÓRIA SEM SPOILER x CÔMODO LEMBRADO: ver dentro do cômodo AGORA
   * (`seesIntoNow`) é ver a planta dele inteira — ela entra na memória da
   * planta (`recallItems`, "visto agora"). Só lembrado (`seenRooms`), o cômodo
   * mostra a versão que ele viu, não o que o mestre mudou lá longe dele.
   */
  const comodosSeenNow = knownComodos.filter(seesIntoNow)
  const inComodoSeenNow = (p: RegionPoint): boolean =>
    comodosSeenNow.length > 0 &&
    !inConcealZone(p) &&
    !inUnseenComodo(p) &&
    comodosSeenNow.some((room) => inRoomStrictly(room, p) && !inNestedRoomOfComodo(room, p))
  /** Ponto que o jogador não recebe por causa da SALA: secreta, de teto fechado ou cômodo ainda não visto. */
  const inHiddenPlace = (p: RegionPoint): boolean => inRoomHiddenFromPlayer(p) || inUnseenComodo(p)
  /**
   * SALA SECRETA FECHADA PARA O QUE SÓ PASSA POR ELA (0.5.62, F-N04 e F-N08): o rio, o lago e o pincel do Ambiente
   * ou da neblina que ATRAVESSAM a sala vão por dentro dela como pelo chão aberto, que é o que ela é para o jogador
   * (a autoridade já olha através dela, "Duas visões"). Cortados na parede, desenhavam o retângulo da sala. O que
   * MORA nela (a maioria das amostras lá dentro) continua escondido, como o desenho (`drawingInHiddenPlace`). Teto
   * fechado, cômodo não visto e zona oculta seguem escondendo. Fora da sala, a mesma conta de `isPointKnown`.
   */
  const escondidoSemASalaSecreta = (p: RegionPoint): boolean => roofHides(p) || inUnseenComodo(p) || inConcealZone(p)
  /** `conhecidoSemASalaSecreta` sem perguntar `escondidoSemASalaSecreta`: para quem já perguntou (o recorte da água). */
  const conhecidoForaDoEscondido = (p: RegionPoint): boolean =>
    !hiddenByZone(p) && (inAnyRing(rings, p) || inBrushReveal(p) || (explored !== undefined && isPointExplored(explored, p)) || inKnownComodo(p))
  const conhecidoSemASalaSecreta = (p: RegionPoint): boolean => !escondidoSemASalaSecreta(p) && conhecidoForaDoEscondido(p)
  /**
   * A CHAVE DO ESCONDIDO DA ÁGUA (M05 da 0.5.62): `escondidoSemASalaSecreta` e `inSecretRoom` só mudam com as salas,
   * as paredes, o grid, os tetos fechados, os cômodos não vistos, as zonas dele e as salas secretas fechadas: a ficha
   * andando não muda nada disso, e o recorte da água lembra a resposta de cada ponto (`lib/agua/recorte.ts`). Com o
   * cone pelo vão ou alguém espiando pela porta o teto depende da visão: sem chave, conta tudo de novo.
   */
  const chaveDoEscondidoDaAgua = (): string | undefined =>
    cacheDoRecorte.ligado && glimpses.length === 0 && peekRings.length === 0
      ? chaveDoEscondido([
          map.regions,
          map.walls,
          map.grid,
          [...closedRoofIds].join(','),
          unseenComodos.map((r) => r.id).join(','),
          secretRooms.map((r) => r.id).join(','),
          ...playerConcealZones,
        ])
      : undefined

  /**
   * LUZ VISTA DE LONGE, fora da visão: marcada pelo mestre, fora de zona
   * oculta, de sala secreta, de teto fechado e de cômodo ainda não visto
   * (`inHiddenPlace`), e com LINHA DE VISÃO livre de uma ficha do jogador até
   * ela sobre os obstáculos da autoridade (porta secreta é parede; porta
   * fechada segura). O raio do jogador não conta.
   */
  const isSeenFromAfar = (light: Light): boolean => {
    if (light.vistaDeLonge !== true) return false
    const point = { x: light.x, y: light.y }
    if (hiddenByZone(point) || inHiddenPlace(point)) return false
    // TERRENO ALTO: de outro piso, o olhar só para nas paredes do piso de quem olha.
    return ownTokens.some((t, i) => hasLineOfSight({ x: t.x, y: t.y }, point, deCima === null ? authoritySegmentsOf(i) : deCima.obstaculos))
  }

  /**
   * Forma com extensão: a caixa da forma precisa cruzar a caixa de algum anel
   * e algum ponto amostrado (fora de zona oculta) precisa estar dentro dele.
   * Forma que só atravessa a visão sem nenhum ponto amostrado dentro fica de
   * fora aqui; o desenho com área e a área de paredes da textura têm, além
   * disso, a visão que ENTRA nelas (`knownFromInside`).
   */
  const isShapeVisible = (open: readonly RegionPoint[]): boolean => {
    const box = boxOf(open)
    if (box === null) return false
    if (brushed && open.some(inBrushReveal)) return true
    // Amostra na sala secreta fechada não conta (como em `isVisible`): só o trecho de fora diz que a forma está à vista.
    return rings.some(
      (b) =>
        box.maxX >= b.minX &&
        box.minX <= b.maxX &&
        box.maxY >= b.minY &&
        box.minY <= b.maxY &&
        open.some(
          (p) =>
            p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY && pointInRing(p, b.ring) && !inSecretRoom(p) && (cobertoDeCima === null || !cobertoDeCima(p)),
        ),
    )
  }

  /**
   * Explorado e à mostra: fora de zona oculta e fora de sala secreta FECHADA
   * (caça de 12/11/2026, N3). A memória marca por cima da sala secreta como
   * chão vazio; aqui a resposta continua "não explorado", para nenhuma regra
   * de planta mandar algo de dentro dela. Toda pergunta ao explorado neste
   * recorte passa por aqui (ou por `exploredShapeOpen`), menos o lado da porta
   * por atravessar (`doorSideKnown`), que segue o que a TELA dele mostra.
   */
  const isPointExploredOpen = (point: RegionPoint): boolean =>
    explored !== undefined && !hiddenByZone(point) && !inSecretRoom(point) && isPointExplored(explored, point)
  /** Alguma amostra explorada e à mostra (`isPointExploredOpen`): a regra de `isShapeExplored` sem a sala secreta fechada. */
  const exploredShapeOpen = (points: readonly RegionPoint[]): boolean => explored !== undefined && points.some(isPointExploredOpen)

  // Planta estática: visível agora, já explorada ou dentro de cômodo lembrado. Nunca usar para entidade dinâmica.
  const isPointKnown = (point: RegionPoint): boolean => isVisible(point) || isPointExploredOpen(point) || inKnownComodo(point)
  const isShapeKnown = (points: readonly RegionPoint[], outline: ShapeOutline): boolean => {
    const open = openSamples(points, outline)
    // Cômodo lembrado: só pelas amostras que contam (`open`), como o resto.
    return isShapeVisible(open) || exploredShapeOpen(open) || open.some(inKnownComodo)
  }
  /**
   * CARIMBO QUE TAPA A VISÃO, À VISTA (auditoria de 16/11/2026): o pé dele (`x`, `y`) mora DENTRO da pegada que segura
   * o olhar, e o raio para na borda dela; pelo pé, o carimbo nunca ficava à vista nem virava explorado, e o jogador
   * recebia a sombra da árvore sem a árvore. Conhecido é o pé OU alguma amostra do contorno da pegada, um pouco para
   * fora dela (`computeContourSamples`), como a construção que tapa (`amostrasDaConstrucao`): a borda virada para ele,
   * vista agora ou lembrada. É `isPointKnown` no pé e em cada amostra, com cada anel lido uma vez para todos
   * (`amostrasNosAneis`): fora do pincel, só o ponto dentro de algum anel de visão pode estar à vista; só o ponto com a
   * célula marcada ou dentro de algum contorno lembrado pode estar explorado (`isPointExplored`). O escondido (camada,
   * zona oculta, sala secreta) quem decide é o pé, antes desta pergunta, a mesma regra que tira o carimbo da visão
   * (`semCarimbosQueTapamEscondidos`). O que não tapa segue só pelo pé, como antes.
   */
  let memoriaEmLote: { contornos: BoxedRing[]; soCelulas: Exploration } | null = null
  const exploradoEmLote = (pontos: readonly RegionPoint[]): boolean => {
    if (explored === undefined) return false
    // A mesma memória sem os contornos: `isPointExplored` nela lê só o bit da célula.
    memoriaEmLote ??= { contornos: explored.rings.map((r) => ({ ring: r.points, minX: r.minX, minY: r.minY, maxX: r.maxX, maxY: r.maxY })), soCelulas: { ...explored, rings: [] } }
    const { contornos, soCelulas } = memoriaEmLote
    return pontos.some((p) => isPointExplored(soCelulas, p) && isPointExploredOpen(p)) || amostrasNosAneis(pontos, contornos).some(isPointExploredOpen)
  }
  const carimboConhecido = (c: Carimbo): boolean => {
    if (c.tapaVisao !== true) return isPointKnown(c)
    const pontos: RegionPoint[] = [c, ...computeContourSamples(pegadaDoCarimbo(c))]
    const talvezAVista = brushed ? pontos : amostrasNosAneis(pontos, rings)
    return talvezAVista.some(isVisible) || pontos.some(inKnownComodo) || exploradoEmLote(pontos)
  }

  /**
   * Planta estática: visível agora, ou lembrada (`recallItems`). Nunca usar
   * para entidade dinâmica. Sem memória da planta (`remembered` ausente), vale
   * a regra antiga: o explorado sozinho mostra o presente, e o que sai para a
   * TELA segue `isPointKnown`/`isShapeKnown` (cômodo incluso), abaixo. Com
   * memória, a TELA recebe a versão que `recallItems` escolheu
   * (`recalledList`), com as regras de cada tipo por cima; e `plan` é a
   * memória DEPOIS deste recorte.
   *
   * CÔMODO LEMBRADO com memória: a planta nunca vista dentro do cômodo
   * conhecido sai na versão de agora, como a parede dele (`recalledWall`) —
   * o cômodo levanta a névoa inteiro, sem precisar de célula explorada.
   */
  const memoryMode = remembered !== undefined
  const exploredPoint = (point: RegionPoint): boolean => (memoryMode ? inKnownComodo(point) : isPointExploredOpen(point))
  const exploredShape = (points: readonly RegionPoint[]): boolean =>
    memoryMode ? outsideZones(points).some(inKnownComodo) : exploredShapeOpen(outsideZones(points))
  /** Com memória: ponto no cômodo que ele vê AGORA (`inComodoSeenNow`) conta como visto agora. */
  const comodoSeenPoint = (point: RegionPoint): boolean => memoryMode && inComodoSeenNow(point)
  const comodoSeenShape = (points: readonly RegionPoint[]): boolean => memoryMode && outsideZones(points).some(inComodoSeenNow)

  const markerCenter = (m: MapMarker): RegionPoint => ({ x: m.cx, y: m.cy })
  const markers = recallItems(map.markers, remembered?.markers, {
    allowed: () => true,
    shown: (m) => jogadorVeItem('marcador', m),
    placeOk: (m) => !inHiddenPlace(markerCenter(m)) && !inConcealZone(markerCenter(m)),
    seenNow: (m) => isVisible(markerCenter(m)) || comodoSeenPoint(markerCenter(m)),
    unseenOk: (m) => exploredPoint(markerCenter(m)),
  })

  const lines = recallItems(map.lines, remembered?.lines, {
    allowed: () => true,
    shown: (l) => jogadorVeItem('linha', l),
    placeOk: (l) => !l.points.some(inHiddenPlace) && !anyInConcealZone(l.points),
    seenNow: (l) => isShapeVisible(l.points) || comodoSeenShape(l.points),
    unseenOk: (l) => exploredShape(l.points),
  })

  // O meio da escada desenhada: na curva, o meio do arco, não o da corda.
  const stairMid = (s: Stair): RegionPoint | null => stairMidpoint(s)
  const stairs = recallItems(map.stairs, remembered?.stairs, {
    allowed: (s) => !s.hidden && !s.secret,
    shown: (s) => jogadorVeItem('escada', s),
    placeOk: (s) => {
      const mid = stairMid(s)
      return mid !== null && !inConcealZone(mid) && !stairSamples(s).some(inHiddenPlace)
    },
    seenNow: (s) => {
      const mid = stairMid(s)
      return mid !== null && (isVisible(mid) || comodoSeenPoint(mid))
    },
    unseenOk: (s) => {
      const mid = stairMid(s)
      return mid !== null && exploredPoint(mid)
    },
  })

  /**
   * Desenho que o jogador não recebe por causa da SALA. Cômodo não visto:
   * qualquer amostra lá dentro tira o desenho (nada cobre o formato dele).
   * Teto fechado: só o desenho que mora DENTRO do prédio (a maioria das
   * amostras sob o teto, a mobília). O chão grande que passa por baixo (um
   * cais, uma praça) continua do jogador, com o telhado por cima — a mesma
   * régua da Área que contém o prédio (`swallowedByClosedRoof`). Uma ponta do
   * cais sob a casa apagava o cais inteiro e a textura dele (12/11/2026).
   *
   * SALA SECRETA FECHADA, a mesma régua da maioria (caça de 12/11/2026, N5;
   * decisão 21 do mestre): o desenho que MORA nela (o tapete, o piso dela)
   * continua sumido; o que só passa por ela (a estrada, o gramado de 458
   * pontos do Reino de Goa) sai INTEIRO, também no trecho de dentro, e nunca
   * cortado na borda — o corte desenharia a sala. O trecho de dentro é a
   * continuação do que ele já vê fora: a vista atravessa a sala e mostra o fundo.
   */
  const drawingInHiddenPlace = (samples: readonly RegionPoint[]): boolean =>
    samples.some(inUnseenComodo) || mostly(samples, inSecretRoom) || mostly(samples, roofHides)

  /**
   * A VISÃO ENTRA NA FORMA FECHADA `points`: vértice ou meio de aresta de algum
   * anel de visão ESTRITAMENTE dentro dela, fora de zona oculta e de lugar
   * escondido (`ringReachesInto`). É a régua da Sala vista pela fresta
   * (`ringEntersRegion`), que agora vale também para o desenho com área e para
   * a área de paredes da textura (`knownFromInside`).
   */
  const ringEntersShape = (points: readonly RegionPoint[]): boolean => {
    const box = boxOf(points)
    if (box === null) return false
    const shape: BoxedRoom = { id: '', points: [...points], ...box }
    return rings.some(
      (b) =>
        b.maxX >= box.minX &&
        b.minX <= box.maxX &&
        b.maxY >= box.minY &&
        b.minY <= box.maxY &&
        // TERRENO ALTO: de cima, o ponto que o chão de quem olha cobre não diz que a visão entrou na forma.
        ringReachesInto(b.ring, shape, (p) => !hiddenByZone(p) && !inHiddenPlace(p) && (cobertoDeCima === null || !cobertoDeCima(p))),
    )
  }
  /** Algum vértice da forma dentro (ou em cima da borda) de sala secreta fechada ou de zona oculta. */
  const touchesSecretOrZone = (points: readonly RegionPoint[]): boolean =>
    points.some(
      (p) =>
        inZoneRing(p) ||
        secretRoomRings.some(
          (b) =>
            p.x >= b.minX - NESTING_TOLERANCE &&
            p.x <= b.maxX + NESTING_TOLERANCE &&
            p.y >= b.minY - NESTING_TOLERANCE &&
            p.y <= b.maxY + NESTING_TOLERANCE &&
            pointInPolygonInclusive(p, b.ring),
        ),
    )
  /**
   * FORMA FECHADA CONHECIDA POR DENTRO (modo teste do mestre, 12/11/2026: a
   * ficha em cima do cais não recebia o cais). As amostras de uma forma grande
   * ficam junto do contorno, e a visão curta no meio dela não pega nenhuma.
   * Conta a visão que entra nela agora e, com `comExplorado`, a célula
   * explorada dentro dela (`exploredCellInside`). Nunca perto de sala secreta
   * ou zona oculta (`touchesSecretOrZone`): o contorno que segue as paredes
   * delas levaria a silhueta do que escondem; lá vale só a regra das amostras.
   */
  const knownFromInside = (points: readonly RegionPoint[], comExplorado: boolean): boolean => {
    if (points.length < 3 || touchesSecretOrZone(points)) return false
    if (ringEntersShape(points)) return true
    return comExplorado && explored !== undefined && exploredCellInside(explored, points, (p) => !hiddenByZone(p) && !inHiddenPlace(p))
  }
  /** O contorno do desenho PINTADO com área (polígono, retângulo, círculo, elipse); traço, texto e forma vazada não têm. */
  const filledDrawingArea = (d: Drawing): readonly RegionPoint[] | null =>
    (d.kind === 'polygon' || d.kind === 'rect' || d.kind === 'circle' || d.kind === 'ellipse') && d.filled ? drawingOutline(d).points : null
  const drawingKnownFromInside = (d: Drawing, comExplorado: boolean): boolean => {
    const area = filledDrawingArea(d)
    return area !== null && knownFromInside(area, comExplorado)
  }

  const drawings = recallItems(map.drawings, remembered?.drawings, {
    allowed: (d) => !d.secret,
    shown: (d) => jogadorVeItem('desenho', d),
    placeOk: (d) => {
      const samples = drawingSamplePoints(d)
      if (drawingInHiddenPlace(samples)) return false
      // Traço com uma ponta na zona desenharia o que ela esconde.
      if (isStrokeDrawing(d) && anyInConcealZone(samples)) return false
      return outsideZones(samples).length > 0
    },
    seenNow: (d) => isShapeVisible(drawingSamplePoints(d)) || comodoSeenShape(drawingSamplePoints(d)) || drawingKnownFromInside(d, false),
    unseenOk: (d) => exploredShape(drawingSamplePoints(d)),
  })

  // Teto fechado: o "conhecido" é medido NO CONTORNO, nunca no interior —
  // que está bloqueado justamente por causa do teto. Ver `contourSamples`.
  const regionSamples = (r: Region): RegionPoint[] =>
    closedRoofIds.has(r.id) ? contourSamples(r.points) : interiorSamples(r.points, r.points)
  /**
   * SALA VISTA PELA FRESTA: o cone que entra pela porta numa sala larga e
   * baixa não alcança o centróide nem os cantos puxados (`regionSamples`), e a
   * Sala não saía — o jogador via o chão cru dentro do cone, sem cor, sem nome
   * e sem memória dela. Mesma régua do cômodo (`ringReachesInto`): vértice ou
   * meio de aresta do anel ESTRITAMENTE dentro; em cima da parede não conta,
   * senão a sala do outro lado vazaria. Teto fechado segue só o contorno.
   */
  const ringEntersRegion = (r: Region): boolean => !closedRoofIds.has(r.id) && ringEntersShape(r.points)
  const regions = recallItems(map.regions, remembered?.regions, {
    // DENTRO DA SALA SECRETA: a secreta aberta para ESTE jogador (ficha dentro,
    // ou já descoberta por ele) é Sala comum para ele (`isClosedSecret`).
    allowed: (r) => !r.hidden && !isClosedSecret(r) && !hiddenByAncestorIds.has(r.id),
    shown: (r) => jogadorVeItem('regiao', r),
    // Sala de teto que a geometria não sabe julgar não vira silhueta: some.
    // Cômodo órfão dentro do prédio, Área sem `parentId`, prédio de teto
    // dentro de outro prédio de teto: tudo isso é interior. Ver `swallowedByClosedRoof`.
    placeOk: (r) =>
      !underRoofIds.has(r.id) && !brokenRoofIds.has(r.id) && !swallowedByClosedRoof(r) && outsideZones(regionSamples(r)).length > 0,
    seenNow: (r) => isShapeVisible(regionSamples(r)) || comodoSeenShape(regionSamples(r)) || ringEntersRegion(r),
    unseenOk: (r) => exploredShape(regionSamples(r)),
  })
  /** Versão ATUAL de cada região: o nome que o mestre esconde agora não volta pela memória. */
  const currentRegions = new Map(map.regions.map((r) => [r.id, r]))

  const visibleDoorIds: string[] = []
  const walls = recallItems(map.walls, remembered?.walls, {
    allowed: (w) => !w.hidden,
    shown: (w) => jogadorVeItem('parede', w),
    placeOk: (w) => {
      if (w.regionId !== undefined && secretRoomIds.has(w.regionId)) return false
      // A solta dentro da sala secreta fechada também: a autoridade olha através da sala (F09), e ela é de dentro.
      if (insideClosedSecretRoom(w)) return false
      if (interiorRoofOf(w) !== undefined) return false
      // Porta com o meio escondido não sai nem pelas amostras dos lados.
      if (w.door !== null) return !inConcealZone(wallMidpoint(w))
      // Parede que encosta na zona: o trecho escondido sai cortado no pacote (`wallForPlayer`), não a parede inteira.
      return true
    },
    seenNow: (w) => {
      // Parede com textura: também a meia espessura + 1 px (`wallSeenSamples`).
      if (w.door !== null ? doorSamples(w, DOOR_VISION_PROBE).some(isVisible) : wallSeenSamples(w, map.grid).some(isVisible)) return true
      // Cômodo visto agora: as mesmas amostras de `inKnownComodoWall`, fora da sala escondida.
      if (!memoryMode || inHiddenPlace(wallMidpoint(w))) return false
      const probe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
      const samples = w.door !== null ? doorSamples(w, probe) : wallSideSamples(w, map.grid, probe)
      return samples.some((p) => !inHiddenPlace(p) && comodoSeenPoint(p))
    },
    // Parede ou porta que o jogador nunca viu NÃO sai. A névoa cobria a planta
    // na tela, mas a rede entregava o nível inteiro (12.724 de 15.073 paredes
    // na a09) para quem abrisse o DevTools. Com memória da planta, só sai o
    // visto agora ou lembrado (`recallItems`); sem ela, a regra antiga: o
    // explorado mostra o presente. Sem explorado, só a visão atual conta.
    unseenOk: (w) => {
      if (memoryMode || explored === undefined) return false
      const probe = explored.cell * DOOR_EXPLORED_PROBE_CELLS
      if (w.door !== null) return doorSamples(w, probe).some(isPointExploredOpen)
      return [...wallSeenSamples(w, map.grid), ...wallSideSamples(w, map.grid, probe)].some(isPointExploredOpen)
    },
  })
  /**
   * PAREDES SÓ AS VISTAS no pacote. `walls` decide pelos ids do mapa do
   * mestre; o pacote sai de `knownWalls`, onde a porta secreta já virou
   * parede, a emenda levou o id da vizinha e o disfarce da sala secreta
   * partiu a parede em `<id>-<i>` (cada pedaço responde pela parede de origem).
   */
  const recalledWalls = new Map(walls.items.map((entry) => [entry.item.id, entry]))
  const mapWallsById = new Map(map.walls.map((w) => [w.id, w]))
  /** Amostras dos lados da parede (porta: as do vão), a `distance` px: as mesmas de `walls`. */
  const wallProbeSamples = (w: Wall, distance: number): RegionPoint[] =>
    w.door !== null ? doorSamples(w, distance) : wallSideSamples(w, map.grid, distance)
  /** Parede de cômodo lembrado: sai como a porta dele (`doorWallForPlayer`), nunca pela sala escondida. */
  const inKnownComodoWall = (w: Wall): boolean => {
    if (inHiddenPlace(wallMidpoint(w))) return false
    const probe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
    return wallProbeSamples(w, probe).some((p) => !inHiddenPlace(p) && inKnownComodo(p))
  }
  /** As amostras de "à vista" da parede: porta, as do vão a `DOOR_VISION_PROBE`; parede, `wallSeenSamples` (com textura, também a meia espessura). */
  const wallSeenProbe = (w: Wall): RegionPoint[] => (w.door !== null ? doorSamples(w, DOOR_VISION_PROBE) : wallSeenSamples(w, map.grid))
  /** Parede vista agora ou com o lado explorado (a regra de antes da memória da planta). */
  const wallSeenOrExplored = (w: Wall): boolean => {
    if (wallSeenProbe(w).some(isVisible)) return true
    if (explored === undefined) return false
    return [...wallSeenProbe(w), ...wallProbeSamples(w, explored.cell * DOOR_EXPLORED_PROBE_CELLS)].some(isPointExploredOpen)
  }
  /**
   * A versão de `w` (de `knownWalls`) que o jogador recebe; `null` = ele nunca
   * a viu. Parede como o mestre a desenhou responde por `walls` (a lembrada
   * troca a de agora). A que mudou no caminho — porta secreta virada parede,
   * emenda, pedaço do disfarce — não tem id no mapa que responda por ela:
   * sai se está à vista ou com o lado explorado, sempre a versão de agora (a
   * lembrada de uma porta secreta sairia como porta).
   */
  const recalledWall = (w: Wall): Wall | null => {
    if (mapWallsById.get(w.id) !== w) return wallSeenOrExplored(w) || inKnownComodoWall(w) ? w : null
    const entry = recalledWalls.get(w.id)
    if (entry === undefined) return inKnownComodoWall(w) ? w : null
    return entry.source === 'lembrado' ? entry.item : w
  }
  /** A parede que o mestre apagou e o jogador ainda lembra (não viu o lugar vazio): sai como ele a viu. */
  const forgottenWallsStillRemembered = (): Wall[] =>
    walls.items.flatMap(({ item: w, source }) => {
      if (source !== 'lembrado' || mapWallsById.has(w.id)) return []
      if (w.door === null) return wallForPlayer(w)
      if (inConcealZone(wallMidpoint(w))) return []
      return [{ ...w, door: doorForPlayer(withoutLock(seenDoors?.get(w.id) ?? unseenDoor(w.door))) }]
    })

  // MEMÓRIA POR FICHA: a porta entra na lista da ficha cujo anel a vê (o
  // pincel do mestre não conta — ele mostra, não vira memória). Por ficha,
  // e não por anel: com escuro uma ficha tem vários (`authorityByToken`).
  const eyeRings = authorityByToken.map((tokenRings) => boxRings(tokenRings))
  const eyeDoorIds: string[][] = ownTokens.map(() => [])
  /**
   * Porta dentro da visão sai com o estado real; explorada fora dela, com o
   * lembrado; senão não sai. O CADEADO nunca sai: a porta trancada chega como
   * porta fechada comum, e o jogador só descobre que está trancada tentando
   * abrir (a recusa `locked` do host). A lembrança (`seenDoors`) é gravada a
   * partir deste recorte, então também nasce sem cadeado.
   */
  const doorWallForPlayer = (w: Wall, door: DoorState): Wall[] => {
    // Porta com o meio escondido não sai nem pelas amostras dos lados.
    if (inConcealZone(wallMidpoint(w))) return []
    const samples = doorSamples(w, DOOR_VISION_PROBE)
    if (samples.some(isVisible)) {
      visibleDoorIds.push(w.id)
      eyeRings.forEach((boxed, i) => {
        if (samples.some((p) => !hiddenByZone(p) && inAnyRing(boxed, p))) eyeDoorIds[i].push(w.id)
      })
      return [{ ...w, door: doorForPlayer(withoutLock(door)) }]
    }
    // Porta de cômodo lembrado sai mesmo sem célula explorada ao lado (o
    // cômodo acabou de ser visto): com o estado LEMBRADO, nunca o atual.
    // A lembrança do cômodo não vence sala secreta nem teto fechado lá dentro
    // (`inHiddenPlace`): porta solta, sem `regionId`, com o meio na sala
    // escondida é dela — a amostra do lado que cai no cômodo não a leva junto.
    const probe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
    const comodoCounts = !inHiddenPlace(wallMidpoint(w))
    const known = (p: RegionPoint): boolean => isPointExploredOpen(p) || (comodoCounts && !inHiddenPlace(p) && inKnownComodo(p))
    if (!doorSamples(w, probe).some(known)) return []
    const rememberedDoor = seenDoors?.get(w.id)
    // A lembrada já é a porta que o jogador recebeu (`hostSession` guarda a do recorte), mas o chamador
    // pode guardar outra coisa: passa pelo mesmo corte.
    return [{ ...w, door: doorForPlayer(rememberedDoor === undefined ? unseenDoor(door) : withoutLock(rememberedDoor)) }]
  }

  /**
   * Peça de chão na visão atual. As amostras de `floorPieceSamples` sozinhas
   * perdem peça grande vista só pela beirada; o token dentro dela ou um
   * vértice do anel de visão FUNDO dentro dela (não em cima da borda, que é a
   * parede que a separa da vizinha) também contam.
   */
  const floorSeenNow = (f: FloorPiece): boolean => {
    const b = pieceBounds(f)
    const near = rings.filter((r) => b.maxX >= r.minX && b.minX <= r.maxX && b.maxY >= r.minY && b.minY <= r.maxY)
    if (near.length === 0) return false
    if (floorPieceSamples(f).some(isVisible)) return true
    if (!olhoDeCima && ownTokens.some((t) => !inConcealZone({ x: t.x, y: t.y }) && pieceDistance(f, t.x, t.y) <= 0)) return true
    return near.some((r) =>
      r.ring.some(
        (v) => v.x >= b.minX && v.x <= b.maxX && v.y >= b.minY && v.y <= b.maxY && !inConcealZone(v) && pieceDistance(f, v.x, v.y) < -FLOOR_SEEN_DEPTH,
      ),
    )
  }
  const regrasDoChao: RecallRules<FloorPiece> = {
    allowed: (f) => !f.hidden,
    shown: (f) => jogadorVeItem('peca', f),
    placeOk: (f) => !hiddenFloorIds.has(f.id),
    seenNow: floorSeenNow,
    unseenOk: (f) => !memoryMode || !floorPieceSamples(f).some(isPointExploredOpen),
  }
  const floor = recallItems(map.floor, remembered?.floor, regrasDoChao)

  // A memória dos pinos (`pins`) é lida mais abaixo, depois dos objetos do
  // recorte (`propsDoRecorte`): o selo de desafio posto num objeto depende deles.
  const pinPoint = (p: Pin): RegionPoint => ({ x: p.x, y: p.y })

  /** Ponto no cone de quem espia e fora do que a zona esconde. */
  const seenByPeek = (point: RegionPoint): boolean => inPeekCone(point) && !hiddenByZone(point)
  /**
   * Parede de dentro do prédio espiado, no pacote. Só o trecho que o cone VÊ:
   * a amostra na própria reta cai na borda do anel (o raio para nela), então a
   * pergunta é feita também a `DOOR_VISION_PROBE` px de cada lado. Porta de
   * dentro vista sai inteira, aberta ou fechada como está — ela é pequena, e
   * cortá-la mudaria o id que o toque usa —, mas sem cadeado nem chave: olhar
   * não conta que está trancada, igual à porta vista de fora. Parede que
   * nenhum raio de quem espia acerta nem é amostrada (`peekTouchesWall`): prédio grande tem muita parede longe
   * do cone.
   */
  const peekedWallForPlayer = (w: Wall): Wall[] => {
    if (!isPeekInterior(w)) return []
    if (w.door !== null) {
      if (inConcealZone(wallMidpoint(w)) || !doorSamples(w, DOOR_VISION_PROBE).some((p) => seenByPeek(p) && isVisible(p))) return []
      visibleDoorIds.push(w.id)
      return [{ ...w, door: withoutLock(w.door) }]
    }
    if (!peekTouchesWall(w)) return []
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (len === 0) return []
    const nx = (-(w.y2 - w.y1) / len) * DOOR_VISION_PROBE
    const ny = ((w.x2 - w.x1) / len) * DOOR_VISION_PROBE
    const runs = wallRunsWhere(
      w,
      (p) => !inConcealZone(p) && (seenByPeek(p) || seenByPeek({ x: p.x + nx, y: p.y + ny }) || seenByPeek({ x: p.x - nx, y: p.y - ny })),
    )
    // Vista de ponta a ponta: sai a própria parede, com o id de sempre.
    const whole = runs.length === 1 && runs[0].x1 === w.x1 && runs[0].y1 === w.y1 && runs[0].x2 === w.x2 && runs[0].y2 === w.y2
    return whole ? [w] : runs
  }
  /**
   * Algum raio de quem espia termina nesta parede, ou (parede que não segura a
   * luz) alguma amostra dela está no cone. Todo trecho visto de uma parede que
   * segura a luz tem vértice do anel em cima: é onde o raio para.
   */
  const peekTouchesWall = (w: Wall): boolean => {
    if (!w.blocksLight) return wallLineSamples(w).some(seenByPeek)
    return peekVision.some((ring) => ring.some((v) => distanceToWall(v, w) <= PEEK_WALL_HIT))
  }

  /** Preenchida no recorte das regiões abaixo: só entra Sala que saiu no pacote. */
  const occupiedRooms: string[] = []

  /**
   * Células do cone pelo vão: centro no olhar da ficha junto ao vão, fora de
   * zona que esconde e de sala secreta. É o recorte do chão do prédio que sai e
   * o buraco que a tela do jogador abre no telhado (`glimpses`).
   */
  const glimpseCells = cellsWhere(
    glimpses.map((g) => g.box),
    (p) => inGlimpse(p) && !hiddenByZone(p) && !inSecretRoom(p),
  )

  /**
   * Células (da grade do pincel) do chão do prédio espiado que o cone mostra:
   * o CENTRO dentro do prédio, fora de qualquer teto que ainda esconde, de sala
   * secreta e de zona oculta, e à vista. Varre só a caixa do prédio cortada
   * pela caixa do cone, e só com espiada.
   */
  function peekFloorCells(): string[] {
    if (peekRings.length === 0) return []
    const keys = new Set<string>()
    for (const roof of closedRoofs) {
      if (!peekedRoofIds.has(roof.id)) continue
      for (const ring of peekRings) {
        const minX = Math.max(roof.minX, ring.minX)
        const maxX = Math.min(roof.maxX, ring.maxX)
        const minY = Math.max(roof.minY, ring.minY)
        const maxY = Math.min(roof.maxY, ring.maxY)
        if (minX > maxX || minY > maxY) continue
        for (let row = Math.floor(minY / REVEAL_BRUSH_CELL); row <= Math.floor(maxY / REVEAL_BRUSH_CELL); row += 1) {
          for (let col = Math.floor(minX / REVEAL_BRUSH_CELL); col <= Math.floor(maxX / REVEAL_BRUSH_CELL); col += 1) {
            const center = { x: (col + 0.5) * REVEAL_BRUSH_CELL, y: (row + 0.5) * REVEAL_BRUSH_CELL }
            if (inRoof(roof, center) && !roofHides(center) && !inSecretRoom(center) && isVisible(center)) keys.add(cellKeyAt(center))
          }
        }
      }
    }
    return [...keys]
  }
  const peekCells = peekFloorCells()

  /**
   * Chão que o jogador recebe. Peça escondida (`hiddenFloorIds`) continua sem
   * sair, mas o pedaço dela sob o corredor pintado sai recortado nas células
   * pintadas (`floorInCells`): sem isso o corredor revelado aparecia como uma
   * faixa do fundo, sem o chão que o mestre vê ali. A ordem das peças se
   * mantém, então 'subtract' continua abrindo buraco no que vem antes. O chão
   * do prédio espiado sai do mesmo jeito, nas células que o cone mostra.
   */
  // O cone pelo vão e a espiada devolvem o chão do prédio do mesmo jeito: só nas células deles.
  const floorCells = peekCells.length === 0 && glimpseCells.length === 0 ? shownCells : [...new Set([...shownCells, ...peekCells, ...glimpseCells])]
  /**
   * TERRENO onde ele não conhece nada (F-N02 e F-N14 da 0.5.62): o chão do
   * lugar ainda não visto vai (a forma, como o Liso de lá), mas o MATERIAL é a
   * textura dele e segue a regra das Texturas, que não saem do lugar que ele
   * não conhece (`texturasDoJogador`). A peça vai Lisa até ele conhecer algum
   * pedaço dela: vista agora, explorada ou num cômodo lembrado. Sem isso a
   * praça do cômodo nunca visto viajava com o material, e trocar só ele mudava
   * as beiradas do terreno visível (a escala da máscara e a ordem dos
   * materiais saem do terreno inteiro, `lib/terrenoDoChao.ts`).
   */
  // Antes de `isPointKnown` (que varre zonas, salas secretas e cômodos), o que ele exige: explorado, num anel de
  // visão, no pincel de revelar ou num cômodo conhecido. O resultado é o mesmo; a estrada que ele nunca viu não
  // paga a varredura inteira em cada amostra (no Goa, ~8 ms a mais por recorte sem isto).
  const talvezConheca = (p: RegionPoint): boolean =>
    (explored !== undefined && isPointExplored(explored, p)) || inAnyRing(rings, p) || inBrushReveal(p) || knownComodos.some((room) => inRoomStrictly(room, p))
  const conheceOTerreno = (p: RegionPoint): boolean => talvezConheca(p) && isPointKnown(p) && !inHiddenPlace(p) && !inConcealZone(p)
  // "Vista agora" é a resposta de `floorSeenNow` que `recallItems` já deu (`floor`): não refaz a conta.
  const chaoVistoAgora = new Set(floor.items.filter((i) => i.source === 'agora').map((i) => i.item.id))
  const terrenoConhecido = (f: FloorPiece): boolean => chaoVistoAgora.has(f.id) || amostrasDoTerreno(f, map.grid).some(conheceOTerreno)
  // MEMÓRIA SEM SPOILER: com memória, o chão sai na versão lembrada (`floor`); o recortado pelo pincel é o de agora.
  // CAMADAS: chão de camada escondida dos jogadores não sai (antes saía e só a tela dele escondia).
  const floorForPlayer = (f: FloorPiece): FloorPiece[] => {
    if (f.hidden) return []
    if (!hiddenFloorIds.has(f.id)) return [temMaterial(f) && !terrenoConhecido(f) ? semMaterial(floorPieceForPlayer(f)) : floorPieceForPlayer(f)]
    const clipped = floorCells.length > 0 ? floorInCells(f, floorCells) : null
    return clipped === null ? [] : [clipped]
  }
  const playerFloor = naCamadaDoJogador('peca', recalledList(map.floor, floor, memoryMode, (f) => hiddenFloorIds.has(f.id))).flatMap(floorForPlayer)
  /**
   * O CHÃO DO CÉU das nuvens (`ceuDasNuvensDoRecorte`), só a caixa, nunca o
   * chão. Mapa antigo: o de ANTES do corte por camada (`shown` de sempre, sem
   * olhar camada) — com Salas escondida o chão não sai, mas o céu segue a caixa
   * do chão conhecido, como em b934f2a1 (sem chão nenhum ele viraria o
   * retângulo do mapa inteiro). Mapa v2 com Chão escondido dos jogadores: céu
   * nenhum, que a caixa diria até onde vai o chão escondido. `null` = sem céu.
   */
  const chaoDoCeu: FloorPiece[] | null =
    map.versaoDasCamadas === 2
      ? camadas.jogadorVe('chao')
        ? playerFloor
        : null
      : nadaOcultoDoJogador
        ? playerFloor
        : recalledList(map.floor, recallItems(map.floor, remembered?.floor, { ...regrasDoChao, shown: () => true }), memoryMode, (f) => hiddenFloorIds.has(f.id)).flatMap(floorForPlayer)

  /**
   * Parede sem porta com algum trecho DENTRO da zona (`touchesZone`, amostrada
   * ao longo dela): sai recortada nos trechos que a zona NÃO esconde — fora
   * dela, ou no pedaço pintado (`wallRunsWhere` com `!hiddenByZone`). Mesma
   * regra de `zoneCutWall`: inteira fora da zona, só no pintado dentro dela.
   * Recortar só no pintado (`inBrushReveal`, que exige `inZoneRing`) apagava
   * também o trecho de FORA da zona: a parede lisa que só atravessa a zona
   * sumia inteira para o jogador, mas seguia na visão como parede invisível.
   * Amostra pintada não vale como "sem trecho escondido" para sair inteira:
   * o recorte é amostra a amostra, então o trecho escondido nunca vai junto.
   */
  const wallForPlayer = (w: Wall): Wall[] => {
    if (!touchesZone(w)) return [w]
    return wallRunsWhere(w, (p) => !hiddenByZone(p))
  }

  /**
   * Região que o jogador nunca recebe, ANTES de perguntar se ele a conhece: é
   * o mestre (ou o teto) que esconde, não a névoa.
   * - secreta, oculta no editor, ou sub-sala de uma secreta/oculta;
   * - interior de prédio de teto fechado (`underRoofIds`, `swallowedByClosedRoof`:
   *   cômodo órfão, Área sem `parentId`, prédio dentro de prédio);
   * - sala de teto que a geometria não sabe julgar (`brokenRoofIds`): não vira silhueta, some.
   */
  const regionHiddenByMaster = (r: Region): boolean =>
    r.hidden === true ||
    isClosedSecret(r) ||
    hiddenByAncestorIds.has(r.id) ||
    underRoofIds.has(r.id) ||
    brokenRoofIds.has(r.id) ||
    swallowedByClosedRoof(r)

  // ZONA DE PERIGO: o objeto do mestre (ids de zona e de sala, perigo onde o
  // jogador não está) NUNCA vai no mapa do recorte. O que ele pode ver sai
  // separado, em `hazards`, montado mais abaixo.
  // GATILHO DE ÁREA: mesma regra — o objeto do mestre fica aqui; o que foi
  // revelado sai separado, em `gatilhos`.
  // TEXTO DE CHEGADA: fica aqui também. No snapshot, quem já está na cena o
  // receberia de novo a cada broadcast (e a tela da mesa o mostraria a todos);
  // ele viaja só no `scene.changed` de quem chega (`net/hostSession.ts`).
  // MAPA POR ANDARES: o nome do prédio é do mestre; o rótulo do andar viaja à
  // parte (`snapshot.andares`), só quando o host decide que ele vale.
  // DIA/TARDE/NOITE: as marcas de período da cena (externa, período fixo, a
  // tinta e a visão de cada período) são do mestre; o jogador recebe só o
  // período da cena dele e a tinta desse período, à parte (`snapshot.luz`,
  // `luzParaJogador` em `lib/periodo.ts`).
  // NÍVEL DE ALERTA da cena: é do mestre, e sai junto — "caçada" no pacote
  // contaria ao jogador o que a cena já sabe dele.
  // ESTEIRA: regra do mestre (sala, direção, passo) — nunca sai. O jogador vê só
  // a própria ficha onde a esteira a largou, pelo recorte de fichas de sempre.
  const {
    hazards: _masterHazards,
    gatilhos: _masterTriggers,
    textoChegada: _arrivalText,
    andar: _masterFloor,
    externa: _masterOutdoor,
    periodoFixo: _masterFixedPeriod,
    ambientePorPeriodo: _masterAmbient,
    visaoPorPeriodo: _masterPeriodVision,
    // TEMA DO AMBIENTE: do mestre (a lista dos pisos diria quais pisos a cena tem); a tinta pronta vai em `snapshot.luz`.
    tema: _masterTheme,
    temasDosPisos: _masterFloorThemes,
    alerta: _masterAlert,
    conveyors: _masterConveyors,
    ...mapWithoutHazards
  } = map

  // PISOS: ficha de OUTRO piso. O que anda com ela e ficou neste piso (arquivo
  // antigo, algo levado sozinho) segue o x/y dela lá em cima — a luz presa, o
  // pino preso (`presoA`) e a ficha que ela leva (`levadoPor`): sair aqui
  // desenharia o caminho de quem está no outro piso.
  const destePiso = new Set(map.tokens.map((t) => t.id))
  const outroPisoTokenIds = new Set(map === mapaInteiro ? [] : mapaInteiro.tokens.filter((t) => !destePiso.has(t.id)).map((t) => t.id))
  const levadaPorOutroPiso = (t: Token): boolean => {
    const quemLeva = carrierIdOf(t)
    return quemLeva !== null && outroPisoTokenIds.has(quemLeva)
  }

  /**
   * FICHA VISTA PELA BORDA: a ficha dos outros sai se o centro OU um ponto da
   * borda dela (`tokenRimSamples`) está na visão — o guarda com meio corpo no
   * vão da porta aparece. Pela borda, o LUGAR do centro manda: centro em sala
   * secreta, sob teto fechado ou em zona oculta não sai, mesmo com a borda de
   * fora à vista (a borda contaria que há alguém lá dentro). O ponto da borda
   * também só vale fora desses lugares.
   */
  /**
   * FUMAÇA E VAPOR ESCONDEM QUEM ESTÁ DENTRO. Ficha com o centro numa sala
   * tomada por perigo que tapa a vista (`obscuringRoomRings`) só é vista por
   * um OLHO que está dentro dessa mesma sala e a alcança com o raio curto
   * dele. A união dos anéis (`isVisible`) não serve aqui: o raio longo de quem
   * olha de fora não pode emprestar vista a quem está lá dentro. Borda e
   * pincel do mestre também não furam o véu. O polígono do perigo continua
   * saindo pela regra da sala: o jogador vê a mancha, não quem está nela.
   */
  // Sala tomada que o MESTRE esconde deste jogador (ver ZONA DE PERIGO, mais abaixo):
  // camada escondida, sala escondida, teto fechado ou zona oculta ativa encostada.
  const layerRegionIds = new Set(regioesNaCamada.map((r) => r.id))
  const touchesConcealZone = (points: RegionPoint[]): boolean =>
    zones.length > 0 &&
    (interiorSamples(points, points).some(inConcealZone) || concealed.some((zone) => zone.some((p) => pointInRing(p, points))))
  const hazardHiddenByMaster = (room: Region): boolean =>
    !layerRegionIds.has(room.id) || regionHiddenByMaster(room) || closedRoofIds.has(room.id) || touchesConcealZone(room.points)
  // A fumaça escondida não vela ninguém: o colega sumir da tela contaria que há algo naquela sala.
  const veils = obscuringRoomRings(map, hazardHiddenByMaster)
  const veilsAt = (p: RegionPoint): RegionPoint[][] => (veils.length === 0 ? [] : veils.filter((ring) => pointInRing(p, ring)))
  const seenInsideVeil = (t: Token, veilsOfToken: readonly RegionPoint[][]): boolean => {
    const center = { x: t.x, y: t.y }
    if (inRoomHiddenFromPlayer(center) || hiddenByZone(center)) return false
    const samples = [center, ...tokenRimSamples(t, map.grid).filter((p) => !inRoomHiddenFromPlayer(p) && !hiddenByZone(p))]
    // Anéis POR FICHA (`authorityByToken`): com escuro uma ficha tem vários, então `authorityVision[i]` não é o dela.
    // TERRENO ALTO: o olho de cima não está dentro da fumaça de baixo.
    return !olhoDeCima && ownTokens.some((eye, i) => {
      const tokenRings = authorityByToken[i]
      if (tokenRings === undefined || !veilsOfToken.some((veil) => pointInRing({ x: eye.x, y: eye.y }, veil))) return false
      return samples.some((p) => tokenRings.some((ring) => pointInRing(p, ring)))
    })
  }
  const isTokenSeen = (t: Token): boolean => {
    const center = { x: t.x, y: t.y }
    // `roofHides`, e não só `inClosedRoof`: quem espia pela porta aberta vê quem está no cone.
    if (roofHides(center)) return false
    const veilsOfToken = veilsAt(center)
    if (veilsOfToken.length > 0) return seenInsideVeil(t, veilsOfToken)
    if (isVisible(center)) return true
    if (inRoomHiddenFromPlayer(center) || hiddenByZone(center)) return false
    return tokenRimSamples(t, map.grid).some((p) => !inRoomHiddenFromPlayer(p) && isVisible(p))
  }
  // Token do próprio jogador sai sempre, mesmo secreto ou em zona oculta: é ele quem o move.
  // Ficha secreta revelada a este jogador ("Revelar para…") segue a regra da
  // ficha comum: só com visão, e nunca dentro de teto fechado ou zona.
  // A levada por alguém de outro piso sai nunca, nem pela borda: o x/y dela é o de lá.
  const playerTokens = layerTokens.filter(
    (t) => !t.hidden && (owned.has(t.id) || (!secretFromPlayer(t) && !levadaPorOutroPiso(t) && isTokenSeen(t))),
  )
  /**
   * OLHOS DO GUARDA. A marca (?, !) conta só as fichas de jogador (`watchTargets`,
   * ou as do próprio grupo) que ESTE recorte entrega: colega na névoa, "Oculto
   * para jogadores", em zona oculta ou sob teto fechado não acende marca — a
   * marca contaria que há alguém ali, e é exatamente isso que a névoa e o mestre
   * esconderam. Só a marca sai, e só na ficha do guarda que já está no recorte:
   * quem foi visto, e o cone (`vigia`), ficam no mestre (`tokenForPlayer`).
   * Sem guarda no recorte, nada é calculado.
   */
  // Para o pino PRESO a uma ficha (ver `pins`, abaixo): as fichas da cena e as
  // que este recorte entrega.
  const mapTokenIds = new Set(map.tokens.map((t) => t.id))
  const deliveredTokenIds = new Set(playerTokens.map((t) => t.id))
  // Sem olho cego (o caso de quase toda mesa) nada mais é calculado.
  const olhosCegos = olhoDeCima || cegas.size === 0 ? [] : ownTokens.filter((t) => cegas.has(t.id))
  const ondas =
    olhosCegos.length === 0
      ? []
      : ondasDosOlhosCegos(
          olhosCegos,
          raioNormalDe,
          // Fora da onda: o que o mestre esconde (escondida, oculta, levada por outro piso,
          // sala secreta, zona oculta) e quem já saiu no recorte. Parede e teto não param a onda.
          layerTokens.filter((t) => {
            if (t.hidden || owned.has(t.id) || deliveredTokenIds.has(t.id)) return false
            if (secretFromPlayer(t) || levadaPorOutroPiso(t)) return false
            const centro = { x: t.x, y: t.y }
            return !inSecretRoom(centro) && !hiddenByZone(centro)
          }),
        )
  const watchable = watchTargets ?? owned
  const seenTargets = new Set(playerTokens.filter((t) => watchable.has(t.id)).map((t) => t.id))
  const alerts =
    seenTargets.size > 0 && playerTokens.some((t) => tokenWatchOf(t) !== null)
      ? guardAlerts(map, seenTargets, ownTokens.length > 0 ? guardSegments() : undefined)
      : new Map<string, WatchAlert>()

  // `tokens` (abaixo) sai 1 para 1 de `playerTokens`: os ids que saem já são estes.
  const sentTokenIds = new Set(playerTokens.map((t) => t.id))
  // VULTO ("Rostos só de perto: N casas"): ficha alheia além de N casas de
  // todas as fichas do jogador sai sem rosto — nem o nome (de trabalho,
  // público ou do dono), nem foto, nem cor. Depois do filtro de névoa: o vulto
  // só troca o rosto de quem já sai, nunca traz ninguém de volta.
  const faceRange = faceRangeCellsOrNull(map.faceRangeCells)
  const isFaceless = (t: Token): boolean => faceRange !== null && !owned.has(t.id) && !isFaceInReach(t, ownTokens, map, faceRange)
  // Ficha que o MESTRE esconde deste jogador: pela marca (oculta, secreta e não
  // revelada a ele, ou na camada Fichas escondida) ou pelo LUGAR (sala oculta,
  // prédio de teto fechado, zona oculta). A tocha presa nela anda com ela —
  // mesmo afastada (mapa antigo, ou a luz empurrada pelas setas) e do lado de
  // fora, à vista: enviar a luz, mesmo sem o vínculo, entregaria o trajeto do
  // NPC. A névoa (distância, parede comum) não entra: tocha no escuro se vê de longe.
  const layerTokenIds = new Set(layerTokens.map((t) => t.id))
  const inPlaceHiddenByMaster = (t: Token): boolean => inRoomHiddenFromPlayer({ x: t.x, y: t.y }) || hiddenByZone({ x: t.x, y: t.y })
  const masterHiddenTokenIds = new Set(
    map.tokens
      .filter((t) => !sentTokenIds.has(t.id) && (t.hidden || secretFromPlayer(t) || !layerTokenIds.has(t.id) || inPlaceHiddenByMaster(t)))
      .map((t) => t.id),
  )
  // FUMAÇA E VAPOR: a tocha presa em quem está no véu e não saiu também não sai — o halo andando contaria o trajeto.
  const veiledTokenIds = new Set(
    veils.length === 0 ? [] : map.tokens.filter((t) => !sentTokenIds.has(t.id) && veilsAt({ x: t.x, y: t.y }).length > 0).map((t) => t.id),
  )
  const playerStairs = naCamadaDoJogador('escada', recalledList(map.stairs, stairs, memoryMode)).filter((s) => {
    const mid = stairMidpoint(s)
    if (s.hidden || secretFromPlayer(s) || mid === null || stairSamples(s).some(inHiddenPlace)) return false
    return memoryMode || isPointKnown(mid)
  })
  // ESCADA QUE LEVA A OUTRO ANDAR: o pino dela vai SÓ junto com a escada — a
  // mesma regra que decide a escada decide o pino, e nunca a do ponto do pino.
  // Escada secreta, em sala oculta, no escuro ou apagada: o pino não sai.
  const playerStairIds = new Set(playerStairs.map((s) => s.id))
  // Tocha acesa dentro do prédio de teto fechado não sai: o halo dela
  // desenharia o interior na tela do jogador que está lá fora.
  // Tocha presa na ficha: o vínculo só vai se a ficha também vai; senão o
  // id de ficha que a névoa, a zona oculta ou o mestre escondem sairia pela rede.
  // Presa numa ficha que o mestre esconde, a luz nem sai (`masterHiddenTokenIds`);
  // nem presa em ficha de OUTRO piso (`outroPisoTokenIds`) ou no véu da fumaça (`veiledTokenIds`).
  // ESTADO DO MUNDO: luz apagada pelo estado não sai, e a que sai vai por
  // `lightForPlayer` (lista do que vai) — a regra nunca atravessa.
  const lightsInPlay = naCamadaDoJogador('luz', map.lights)
    // `underClosedRoof`, não `inClosedRoof`: tocha no cone pelo vão também fica, o halo desenharia o interior fora do cone.
    .filter((l) => !l.hidden && l.apagada !== true && !underClosedRoof({ x: l.x, y: l.y }))
    .filter(
      (l) =>
        l.attachedTokenId === undefined ||
        (!masterHiddenTokenIds.has(l.attachedTokenId) && !outroPisoTokenIds.has(l.attachedTokenId) && !veiledTokenIds.has(l.attachedTokenId)),
    )
  const sentLight = (l: Light): Light => lightForPlayer(l.attachedTokenId === undefined || sentTokenIds.has(l.attachedTokenId) ? l : withoutAttachment(l))
  const playerLights = lightsInPlay.filter((l) => isVisible({ x: l.x, y: l.y })).map(sentLight)
  // LUZ VISTA DE LONGE: fora da visão, sai só o ponto (`farLightPoint`) — e
  // só no pacote; o vulto (`isShadow`) continua medido pelas luzes da visão.
  const sentLights = lightsInPlay.flatMap((l): Light[] => {
    if (isVisible({ x: l.x, y: l.y })) return [sentLight(l)]
    return isSeenFromAfar(l) ? [farLightPoint(l)] : []
  })
  // VULTO NO ESCURO: só no recorte de UM jogador (a tela da mesa não passa
  // `playerId`). "Outro jogador" = as fichas de jogador (`watchTargets`) que
  // não são deste recorte.
  const otherPlayerTokenIds = new Set(playerId === undefined ? [] : [...(watchTargets ?? [])].filter((id) => !owned.has(id)))
  // O claro de cada luz com as paredes que o jogador conhece, só quando há ficha de outro jogador longe (é raro).
  const litAreas = new Map<string, RegionPoint[]>()
  let lightSegments: Segment[] | null = null
  const litBy = (l: Light, at: RegionPoint): boolean => {
    let area = litAreas.get(l.id)
    if (area === undefined) {
      lightSegments ??= visionSegments(knownWalls === map.walls ? mapaDaVisao : { ...mapaDaVisao, walls: knownWalls })
      area = computeVisibility({ x: l.x, y: l.y }, lightSegments, l.radius)
      litAreas.set(l.id, area)
    }
    return area.length >= 3 && pointInRing(at, area)
  }
  const isShadow = shadowOfOtherPlayer(otherPlayerTokenIds, ownTokens, playerLights, radiusOf, litBy)

  // Nome: o dono lê o real; os outros, o "Nome para os jogadores" (o de trabalho do mestre não sai).
  // MOCHILA: só a da PRÓPRIA ficha sai. O que o colega carrega é dele e do
  // mestre — ver a ficha dele no mapa não conta o que tem no bolso.
  // AJUDANTE CONTRATADO: o `contrato` do mapa do mestre sai de toda ficha; a
  // emprestada leva o acordo só para quem a segura (nunca à tela da mesa).
  // Tudo o mais que a ficha carrega no mapa do mestre (a ROTA DE PATRULHA, a
  // rotina, o vínculo de quem a leva...) fica com ele: `tokenForPlayer`.
  // NPC EMPRESTADO: a marca `emprestada` do mapa do mestre não sai de ficha
  // nenhuma; a ficha de NPC na posse deste jogador, sem acordo, leva a marca só
  // para ele — a tela dele não oferece nome nem foto (o host recusa). A peça
  // do acervo (`npc`) que o host conta como dele (`fichasDoPersonagem`: ligada
  // a personagem Jogador, sem empréstimo) não leva: é a ficha dele.
  // Marca de companheiro DEPOIS do filtro: ficha que não sai não leva o nome do dono a lugar nenhum.
  // Ficha disfarçada pelo mestre (outro nome ou nenhum) também não: a marca diria quem está por trás.
  // Sem `companionOf` (tela da mesa), nenhuma sai marcada — e `companion` do mapa do mestre nunca passa.
  // Vulto também não: a marca poria o nome do dono no rótulo que o vulto tirou.
  // Ficha sem rosto (`isFaceless`) sai montada do zero por `tokenAsVulto`: nada
  // da ficha real passa, só a marca do guarda (?, !) que este recorte decidiu.
  // VEÍCULO: a conta é no mapa INTEIRO (a lista de quem vai a bordo é do
  // mestre). Sai só a marca de cada ficha (`marcaABordo`, `regras/veiculo.ts`): nem lugares nem a lista.
  const boardable = new Set(mapaInteiro.tokens.filter((t) => t.veiculo !== undefined && vehicleOf(t) !== null).map((t) => t.id))
  const aboardOf = (tokenId: string): TokenAboard | undefined => (boardable.size === 0 ? undefined : marcaABordo(mapaInteiro, tokenId))
  const tokens = playerTokens.map((t) => {
    const alert = alerts.get(t.id) ?? null
    if (isFaceless(t)) {
      const vulto = tokenAsVulto(t)
      return alert === null ? vulto : { ...vulto, alerta: alert }
    }
    const own = owned.has(t.id)
    const contrato = loanOf(t.id)
    const shadow = isShadow(t)
    // MAPA DE CONTINENTE: a própria ficha sempre vira pino; a de outro jogador,
    // pela mesma regra da marca de companheiro — vulto e ficha disfarçada saem
    // como ficha comum, porque o pino na cor do dono diria quem está por trás.
    const disfarcada = shadow || tokenPublicNameMode(t.publicName) !== 'same'
    const seen = tokenForPlayer(t, {
      isOwner: own,
      // Emprestada: o jogador lê o nome que a MESA lê. O de trabalho é do mestre.
      readsRealName: own && contrato === undefined,
      alert,
      contract: playerId === undefined ? undefined : contrato,
      // Sem `fichasDoPersonagem` (tela da mesa, recorte de conferência), nenhuma exceção: a regra de antes.
      lentNpc: playerId !== undefined && contrato === undefined && own && t.npc === true && fichasDoPersonagem?.has(t.id) !== true,
      companion: shadow || tokenPublicNameMode(t.publicName) !== 'same' ? undefined : companionOf?.get(t.id),
      aBordo: playerId !== undefined && own ? aboardOf(t.id) : undefined,
      embarcavel: playerId !== undefined && !shadow && boardable.has(t.id),
      pino: own || !disfarcada ? pinoOf?.get(t.id) : undefined,
      // BARRA DE VIDA: a ficha de jogador (para todos) e a que ele controla. Vulto e
      // ficha disfarçada de outro saem sem ela: a barra diria que há um jogador por trás.
      health: own || !disfarcada ? barraVistaPeloJogador(barras?.get(t.id), own) : undefined,
      fotoDaForma: formas?.get(t.id),
      pastilhas: pastilhas?.get(t.id),
    })
    return shadow ? asShadow(seen) : seen
  })

  // PERIGO QUE SE ALASTRA: a lista do mestre também fica (id, salas fora da
  // visão); o jogador recebe a dele, montada abaixo (`perigosParaJogador`).
  // CAMADAS: o modelo (nomes das camadas livres são segredo do mestre), o olho
  // "Jogadores veem", as opacidades e a versão ficam no mestre; o jogador
  // recebe só `hiddenLayers` já resolvido para ele (`ocultasNoRecorte`) e, quando
  // algo difere do padrão, `camadasDoJogador`: id e opacidade das camadas que
  // ele vê, na ordem da lista (`lib/camadas/doJogador.ts`). Mapa antigo: nada.
  const {
    perigos: perigosDoMestre,
    modeloCamadas: _modeloDoMestre,
    ocultasDoJogador: _ocultasDoJogador,
    opacidadeDasCamadas: _opacidadesDoMestre,
    versaoDasCamadas: _versaoDasCamadas,
    camadasDoJogador: _camadasDeOutroRecorte,
    // VISTA DOS MÓVEIS (Meio-Termo): volta mais abaixo, só com móvel no recorte.
    vistaDosMoveis: vistaDoMestre,
    ...mapSemConfronto
  } = mapWithoutHazards
  /**
   * FOGO NO TELHADO (objeto Fogo, decisão do mestre de 27/10/2026): as chamas
   * ficam por cima do telhado, então a casa queimando aparece vista de fora. O
   * fogo sob teto fechado vai quando o jogador vê AGORA o contorno daquele
   * prédio (lembrar não basta: o fogo é de agora), pelas mesmas amostras de
   * fora que decidem o telhado (`contourSamples`). Sala secreta e zona oculta
   * continuam escondendo o fogo como escondem qualquer objeto.
   */
  const fogoNoTelhadoAVista = (p: MapData['props'][number]): boolean => {
    // O muro de fogo (15/11/2026) é fogo também: sob teto fechado, aparece como o Fogo.
    if (p.mobilia !== 'fogo' && p.mobilia !== 'muroDeFogo') return false
    const centro = { x: p.x, y: p.y }
    const telhado = closedRoofs.find((roof) => inRoof(roof, centro))
    if (telhado === undefined) return false
    if (propSamplePoints(p).some((q) => inSecretRoom(q) || hiddenByZone(q))) return false
    return contourSamples(telhado.points).some(isVisible)
  }
  /**
   * OBJETO PRESO NA PAREDE (caça de 12/11/2026, N4; decisão 20 do mestre): a
   * tocha e a armadura do nicho têm o centro EM CIMA da linha da parede, e o
   * lado em que o centro caía era sorte. O objeto preso (a régua da tela do
   * jogador, `ladosDoObjetoNaParede`) conta como visto quando um dos dois
   * pontos a meia espessura + 3 px do eixo, um de cada lado, está à vista:
   * quem vê a parede vê o que está preso nela, dos dois lados. Só segura a
   * parede que o jogador pode receber: nem a invisível, nem a de sala secreta
   * fechada, nem a de dentro de teto fechado, nem a de camada escondida dele.
   * A guarda de lugar escondido NÃO muda, e ganha a zona oculta: objeto com
   * alguma amostra em sala secreta, sob teto fechado, em cômodo não visto ou
   * em zona oculta continua fora.
   */
  let seguramPertoDaVisao: ParedeQueSegura[] | null = null
  const paredesQueSeguramPertoDaVisao = (): ParedeQueSegura[] => {
    if (seguramPertoDaVisao !== null) return seguramPertoDaVisao
    // O lado fica dentro da caixa da parede alargada pelo alcance: parede longe de todo anel nunca tem lado à vista (o pincel pinta fora dos anéis).
    const pertoDaVisao = (w: ParedeQueSegura): boolean =>
      brushed || rings.some((b) => w.maxX >= b.minX && w.minX <= b.maxX && w.maxY >= b.minY && w.minY <= b.maxY)
    seguramPertoDaVisao = naCamadaDoJogador('parede', knownWalls).flatMap((w) => {
      if (w.hidden || isSecretRoomWall(w)) return []
      const segura = paredesQueSeguram([w], map.grid).filter(pertoDaVisao)
      return segura.length > 0 && interiorRoofOf(w) === undefined ? segura : []
    })
    return seguramPertoDaVisao
  }
  const presoNaParedeAVista = (p: MapData['props'][number]): boolean => {
    const lados = ladosDoObjetoNaParede(p, paredesQueSeguramPertoDaVisao())
    if (lados.length === 0) return false
    if (propSamplePoints(p).some((q) => inHiddenPlace(q) || hiddenByZone(q))) return false
    return lados.some(isVisible)
  }
  /**
   * CONSTRUÇÃO COMO O TELHADO DA CASA (12/11/2026, decisão do mestre): viu uma ponta do contorno, ela sai INTEIRA e
   * fica LEMBRADA. O contorno é a forma da colisão (`contornoDaConstrucao`), e as amostras andam para fora dele
   * (`contourSamples`, a régua do teto fechado): a torre que tapa fica dentro da própria sombra, e pelo centro ela
   * sumiria justamente quando passa a tapar. Mesma guarda de lugar escondido dos outros objetos (alguma amostra em
   * sala secreta, sob teto fechado, em cômodo não visto ou em zona oculta: não sai, e a lembrança fica guardada sem
   * sair). Camada escondida dele: não sai, a lembrança fica (`recallItems`). Vale para as 19 construções.
   */
  const idsDosObjetosDoJogador = new Set(objetosDoJogador.map((p) => p.id))
  const amostrasDaConstrucao = (p: MapData['props'][number]): RegionPoint[] => {
    const contorno = contornoDaConstrucao(p, map.grid)
    return contorno === null ? [] : contourSamples(contorno)
  }
  const construcoes = recallItems(
    map.props.filter((p) => ehConstrucao(p.mobilia)),
    remembered?.construcoes,
    {
      allowed: (p) => !p.hidden && !p.secret,
      shown: (p) => idsDosObjetosDoJogador.has(p.id),
      placeOk: (p) => !propSamplePoints(p).some((q) => inHiddenPlace(q) || hiddenByZone(q)),
      seenNow: (p) => amostrasDaConstrucao(p).some(isVisible),
      // Objeto nunca sai pelo explorado: só visto agora ou lembrado.
      unseenOk: () => false,
    },
  )
  const construcoesDoRecorte = construcoes.items.map(({ item }) => item)
  /**
   * MURO DE FOGO VISTO PELO TRAÇO (auditoria de 15/11/2026): a caixa dele é a do traço inteiro, e o centro dela pode
   * ficar a dezenas de casas da linha (muro comprido, em L, em U). Pelo centro, o muro sumia para quem parava junto da
   * ponta e seguia barrando: parede que não se vê. Conta como visto quando ALGUM ponto ao longo do traço está à vista
   * (`amostrasAoLongoDoMuro`, a meia casa um do outro). O muro de medida que não se desenha (sem amostra) segue pelo
   * centro, como antes.
   *
   * OBJETO COMPRIDO PELA PAREDE (bug do dono de 08/12/2026, "era para aparecer o cano mano"): os outros objetos iam
   * só pelo centro, e o cano de 5 casas que sai do escuro de fora e entra na sala pela parede sumia INTEIRO da tela
   * do jogador com o centro do lado de fora, até a ponta dentro da sala. Agora conta como visto quando alguma amostra
   * da silhueta (`propSamplePoints`: o centro primeiro, as pontas da caixa e a cerca curva) está à vista. A guarda de
   * lugar escondido (alguma amostra em sala secreta, teto fechado, cômodo não visto) não muda.
   */
  const objetoAVista = (p: MapData['props'][number]): boolean => {
    if (p.mobilia === 'muroDeFogo') {
      const aoLongo = amostrasAoLongoDoMuro(p, map.grid / 2)
      return aoLongo.length > 0 ? aoLongo.some(isVisible) : isVisible({ x: p.x, y: p.y })
    }
    return propSamplePoints(p).some(isVisible)
  }
  // A silhueta inteira responde à sala, não só o centro: sala secreta ou teto
  // fechado leva junto o objeto com qualquer amostra dela lá dentro
  // (`propSamplePoints`), como já leva escada, desenho e linha. O objeto
  // preso na parede sai também pelos lados dela (`presoNaParedeAVista`).
  // A construção sai pela regra dela, acima.
  const estatuasQueAndamNoMapa = estatuasQueAndam(map)
  const propsDoRecorte = [
    ...objetosDoJogador.filter(
      (p) =>
        !ehConstrucao(p.mobilia) &&
        !p.hidden &&
        !p.secret &&
        ((!propSamplePoints(p).some(inHiddenPlace) && objetoAVista(p)) || fogoNoTelhadoAVista(p) || presoNaParedeAVista(p)),
    ),
    ...construcoesDoRecorte,
  ].map((p) => propForPlayer(p, estatuasQueAndamNoMapa))
  /**
   * PINOS DA MESA: os do mapa e os SELOS dos desafios (o pino derivado, de mesmo
   * id, `lib/desafios.ts`). O selo passa pela memória da planta como passava o
   * pino ▷ de antes: fora dela, com memória, ele nunca era lembrado e
   * `recalledList` o jogava fora (auditoria de 16/11/2026, o jogador não tocava
   * no selo da pesca). O posto num objeto que não chega a este jogador não sai,
   * e a lembrança dele também não (`selosSemOObjeto`, em `allowed`): o selo
   * contaria que o objeto existe, e lembrado sem o objeto ficaria solto na tela.
   */
  const objetoChega = (propId: string): boolean => propsDoRecorte.some((p) => p.id === propId)
  const pinosDaMesa = [...(map.pins ?? []), ...pinosDosDesafios(map, 'mesa', objetoChega)]
  const selosSemOObjeto = new Set(desafiosDo(map).flatMap((d) => (d.lugar.tipo === 'objeto' && !objetoChega(d.lugar.propId) ? [d.id] : [])))
  /**
   * DOCUMENTOS NO CHÃO (plano dos puzzles, §2.3): de cada papel sai só
   * `{ id, x, y, piso, papel, titulo }`, pela lista branca de
   * `documentos/recorte.ts`, e só o do piso do grupo, à vista AGORA e fora de
   * sala secreta, teto fechado, zona oculta e cômodo não visto. Sem memória
   * por jogador, o explorado não basta: o papel que o mestre pôs depois, longe
   * dele, apareceria. O posto num objeto só sai com o objeto (como o selo), e
   * o já pego com "some depois de pego" não sai para ninguém.
   */
  const papeisDoRecorte = papeisNoChao(map.documentos, papeis, {
    props: map.props,
    piso: pisoDoGrupo(mapaInteiro, viewers, loans),
    objetoChega,
    aVista: (ponto) => !inHiddenPlace(ponto) && (isVisible(ponto) || comodoSeenPoint(ponto)),
  })
  // CHEGADA OCULTA (mão única) sai ANTES de qualquer outra regra: não é
  // questão de névoa nem de explorado — o jogador nunca recebe o pino, nem o
  // id dele, estando ou não em cima dele. Ver `isArrivalOnly`.
  const pins = recallItems(pinosDaMesa, remembered?.pins, {
    allowed: (p) => !isArrivalOnly(p) && !p.hidden && !p.secret && !selosSemOObjeto.has(p.id),
    shown: (p) => jogadorVeItem('pino', p),
    placeOk: (p) => !inRoomHiddenFromPlayer(pinPoint(p)) && !inConcealZone(pinPoint(p)),
    seenNow: (p) => isVisible(pinPoint(p)) || comodoSeenPoint(pinPoint(p)),
    unseenOk: (p) => exploredPoint(pinPoint(p)),
  })
  /** Pinos que a memória da planta devolveu (vistos agora, lembrados ou nunca vistos que podem sair): é o "conhecido" com memória. */
  const recalledPinIds = new Set(pins.items.map(({ item }) => item.id))
  /**
   * ALCANCE PELO OBJETO (caça de 12/11/2026, J9): o "Usar <chave>" de uma
   * passagem trancada no meio de um objeto que barra aparece para quem encosta
   * no objeto, como o host aceita. Lê os MESMOS objetos que este recorte
   * entrega (`propsDoRecorte`): objeto escondido dele não conta.
   */
  const pelosObjetos = alcancePeloObjeto({ grid: map.grid, props: propsDoRecorte, stairs: playerStairs })
  /** Os "?" que passaram por toda regra do pino e saem vazios por não ter entrada para ele (ver `PlayerMapView.perguntasCaladas`). */
  const perguntasCaladas: string[] = []
  const filtered: MapData = {
    ...mapSemConfronto,
    hiddenLayers: ocultasNoRecorte(map),
    // O cadeado é do mestre (a tela do jogador não edita), e no mapa v2 a lista leva id de camada livre.
    lockedLayers: [],
    // O nome do mapa é o nome da CENA (a aventura cria a cena com
    // `createEmptyMap(id, nomeDaCena, …)`): o jogador descobre onde está pelo
    // que vê, nunca pelo nome que o mestre deu. Nada na tela dele lê este campo.
    name: '',
    // Metadado do mestre: vínculo de cenário, dono e áreas reveladas não são do jogador.
    scenarioLink: null,
    ownerId: null,
    // "Visão nesta cena" é regra do mestre: o jogador recebe o círculo já
    // cortado (`vision`), nunca o número que o desenhou.
    visionCells: undefined,
    // TERRENO ALTO: a lista diria quais pisos a cena tem; a altura do piso dele vai à parte (`snapshot.alto`).
    alturaDosPisos: undefined,
    // "Tamanho da ficha ao entrar" também é regra do mestre: o jogador recebe a ficha já no tamanho.
    tamanhoDaFichaAoEntrar: undefined,
    // "Cena escura" também: o escuro já vem aplicado na visão e no que sai.
    dark: undefined,
    // DESAFIOS: a lista é do mestre (prêmio, porta, o pino de antes). O selo que o
    // jogador vê sai pela lista dos pinos, com a regra deles (`pinosDosDesafios`).
    desafios: undefined,
    // DOCUMENTOS: a lista é do mestre (o `docId`, o objeto, quem pegou). O papel que o jogador vê sai em
    // `papeisNoChao`, que este recorte sempre escreve por cima (nada que venha no mapa atravessa); vazio, a chave sai logo abaixo.
    documentos: undefined,
    papeisNoChao: papeisDoRecorte,
    // ARMADILHAS > Jumpscare: regra do mestre; o jogador só sabe no desfecho de uma armadilha.
    semJumpscare: undefined,
    // GRADE LEMBRA A ESCOLHA: os interruptores do editor do mestre; o jogador não desenha nada.
    encaixeNaGrade: undefined,
    // GRUPOS SALVOS (Ctrl+G): gesto do mestre; a lista entregaria o id de coisa que o jogador não vê.
    grupos: undefined,
    // MOLDURA (decisão do usuário, 18/11/2026): o título é nome de cena do mestre e a tela do jogador nem desenha
    // moldura. Antes ia inteira pelo `...map` e o nome secreto vazava pelo DevTools.
    frame: null,
    fog: { mode: map.fog.mode, revealed: [] },
    background: map.background.type === 'image' ? { type: 'image', src: '' } : map.background,
    // NUVENS: o céu delas sai SÓ do chão que este recorte manda
    // (`ceuDasNuvensDoRecorte`): tirado do chão inteiro, a caixa entregaria até
    // onde vai o chão da zona oculta, da sala secreta e da névoa. Sempre
    // presente (`undefined` com elas desligadas), para nunca vir pelo `...map`.
    // No mapa-múndi (`ceuDoMundi`) a chave das nuvens é a do Continente, que `plain` perdeu.
    ceuDasNuvens: chaoDoCeu === null ? undefined : ceuDoRecorte(ceuDoMundi ? { ...mapaInteiro, worldMap: true } : mapaInteiro, chaoDoCeu),
    // PARTÍCULAS: o jogador só recebe os fogos que enxerga, então é o host quem
    // diz que a cena (o piso do grupo) não tem fogo NENHUM e a fumaça nasce
    // espalhada (`lib/particulasDaCena.ts`). Sempre presente, para nunca vir pelo `...map`.
    particulasSemFogo: temParticulas(map) && !cenaTemFogo(map.props) ? true : undefined,
    // TERRENO escondido dos jogadores: relevo, nuvens e penhasco não saem. Desligados
    // EXPLÍCITOS: `undefined` cai no padrão do tipo, e no Continente o padrão é ligado.
    ...(terrenoVisivel ? {} : { relevo: false, nuvens: false }),
    // Sem céu (Chão escondido dos jogadores no v2), sem nuvens: a tela delas cairia no retângulo do mapa.
    ...(chaoDoCeu === null ? { nuvens: false } : {}),
    // PENHASCO: só o pedaço dos riscos junto do que ele conhece; os riscos na
    // névoa diriam onde há costa (`penhascosParaJogador`). Ponto em lugar
    // escondido ou zona oculta corta o risco, como corta uma linha. A tela dele
    // ainda corta a parede pelo conhecido e a guarda sob a máscara da névoa.
    // O que atravessa a sala secreta fechada passa inteiro; o que mora nela não sai (FX-BARRANCO-062).
    ...(map.penhascos === undefined
      ? {}
      : {
          penhascos: terrenoVisivel ? penhascosParaJogador(map.penhascos, conhecidoSemASalaSecreta, escondidoSemASalaSecreta, inSecretRoom) : undefined,
        }),
    // BARRANCO: o mesmo molde do penhasco (`barrancoParaJogador`): só o que
    // encosta no que ele conhece, do piso do grupo; o resto diria na névoa onde
    // há parte alta. Terreno escondido dos jogadores: nada. O que atravessa a sala
    // secreta fechada passa inteiro (cortado na parede, desenhava a sala); o risco,
    // o platô e a rampa que moram nela não saem (FX-BARRANCO-062).
    // MATERIAL PELO CHÃO: sai já escrito em cada risco e quadrado (`barrancoComMaterial`, com o chão
    // pintado inteiro do mestre): o jogador só recebe as texturas do que conhece.
    ...(map.barranco === undefined
      ? {}
      : {
          barranco: terrenoVisivel
            ? barrancoParaJogador(
                barrancoComMaterial(map.barranco, pisoDoGrupo(mapaInteiro, viewers, loans), map.grid, mapaInteiro),
                pisoDoGrupo(mapaInteiro, viewers, loans),
                map.grid,
                conhecidoSemASalaSecreta,
                escondidoSemASalaSecreta,
                inSecretRoom,
              )
            : undefined,
        }),
    // ABISMO (`abismosParaJogador`): o que encosta no que ele conhece, do piso do grupo, inteiro
    // (a tela dele o pinta sob a máscara do conhecido). Terreno escondido dos jogadores: nenhum.
    // Sempre presente, para nunca vir pelo `...map`.
    abismos: terrenoVisivel
      ? abismosParaJogador(abismosDoMapa(map), pisoDoGrupo(mapaInteiro, viewers, loans), map.grid, conhecidoSemASalaSecreta, escondidoSemASalaSecreta, inSecretRoom)
      : undefined,
    // ABISMO POR PINCEL: os quadrados cavados nunca saem (contariam o buraco que ele não conhece);
    // os buracos pintados já vão prontos em `abismos`, pela mesma regra dos contornados.
    abismoPintado: undefined,
    // ÁGUA (`lib/agua/recorte.ts`): só o pedaço que ele conhece, sem a forma de verdade (os
    // `pontos` vão vazios), fora de lugar escondido e de zona oculta; a secreta nunca. Mora em
    // Chão: com a camada escondida dos jogadores, nenhuma sai. Sempre presente, para nunca vir pelo `...map`.
    // A que atravessa a sala secreta fechada passa inteira; a que mora nela não sai (`conhecidoSemASalaSecreta`).
    // O `conhece` vai sem o escondido: o recorte já pergunta o escondido antes, e lembra a resposta pela chave.
    aguas: camadas.jogadorVe('chao')
      ? aguasParaJogador(map.aguas, map.grid, conhecidoForaDoEscondido, escondidoSemASalaSecreta, inSecretRoom, chaveDoEscondidoDaAgua())
      : undefined,
    // TEXTURAS: as do mestre NUNCA saem daqui (o recorte delas depende das
    // regiões e dos desenhos que saíram, e entra logo abaixo, em `recorte`).
    texturas: undefined,
    texturasImportadas: undefined,
    // CARIMBOS: só os de base no que ele conhece, fora de lugar escondido e de
    // zona oculta — a mata na névoa diria o que há lá (`carimbosParaJogador`).
    // O que tapa a visão também pela borda da pegada que ele vê (`carimboConhecido`).
    // Dos importados, só os que algum objeto dele usa, sem o nome do mestre.
    // Carimbo mora em Terreno, ou na camada que o mestre escolheu para ele.
    ...carimbosDoRecorte(
      map.carimbos === undefined ? undefined : naCamadaDoJogador('carimbo', map.carimbos),
      map.carimbosImportados,
      (c) => !inHiddenPlace(c) && !inConcealZone(c) && carimboConhecido(c),
    ),
    tokens,
    // Marcador (camada Portas) e linha (camada Paredes) seguem o olho da camada, como o resto.
    markers: naCamadaDoJogador('marcador', recalledList(map.markers, markers, memoryMode)).filter(
      (m) => !inHiddenPlace({ x: m.cx, y: m.cy }) && (memoryMode || isPointKnown({ x: m.cx, y: m.cy })),
    ),
    lines: naCamadaDoJogador('linha', recalledList(map.lines, lines, memoryMode)).filter(
      (l) => !l.points.some(inHiddenPlace) && !anyInConcealZone(l.points) && (memoryMode || isShapeKnown(l.points, { points: l.points, closed: l.closed })),
    ),
    // Luz: ver `playerLights`/`sentLights` (teto fechado, tocha presa na ficha,
    // outro piso, fumaça, luz apagada pelo estado, vista de longe).
    lights: sentLights,
    stairs: playerStairs,
    // Ver `propsDoRecorte`: o alcance pelo objeto dos pinos lê esta mesma lista.
    props: propsDoRecorte,
    drawings: naCamadaDoJogador('desenho', recalledList(map.drawings, drawings, memoryMode)).filter((d) => {
      if (d.secret) return false
      const samples = drawingSamplePoints(d)
      if (drawingInHiddenPlace(samples)) return false
      // Traço com uma ponta na zona desenharia o que ela esconde.
      if (isStrokeDrawing(d) && anyInConcealZone(samples)) return false
      return memoryMode || isShapeKnown(samples, drawingOutline(d)) || drawingKnownFromInside(d, true)
    }),
    // Cômodo lembrado sai pela regra dele, na versão de agora (`recalledList`).
    regions: naCamadaDoJogador('regiao', recalledList(map.regions, regions, memoryMode, (r) => knownComodoIds.has(r.id)))
      .filter((r) => {
        if (regionHiddenByMaster(r)) return false
        // Teto fechado: o "conhecido" é medido NO CONTORNO, nunca no interior
        // — que está bloqueado justamente por causa do teto. Ver `contourSamples`.
        // O contorno afastado é o que se mede também contra o pincel: o
        // interior do teto fechado continua escondido mesmo pintado (`brushedRoom`).
        if (closedRoofIds.has(r.id)) {
          const contour = contourSamples(r.points)
          return memoryMode || isShapeKnown(contour, { points: contour.length > 0 ? [...contour, contour[0]] : contour, closed: false })
        }
        // Cômodo: o não visto nem aparece; o lembrado sai inteiro, visto ou não agora.
        if (unseenComodoIds.has(r.id)) return false
        if (knownComodoIds.has(r.id)) return true
        return memoryMode || isShapeKnown(interiorSamples(r.points, r.points), { points: r.points, closed: true }) || ringEntersRegion(r)
      })
      .map(withoutSecretMark)
      .map(regionForPlayer)
      .map((r) => {
        if (r.room === undefined) return r
        const roofClosed = closedRoofIds.has(r.id)
        // Sala com a maioria do interior dentro de zona ativa: o nome é do que a zona esconde.
        const inZone = zones.length > 0 && mostly(interiorSamples(r.points, r.points), inConcealZone)
        // Teto fechado esconde o nome junto: o rótulo é desenhado DENTRO do
        // polígono e é anotação do mestre sobre o que tem lá dentro.
        // Nome que o mestre escondeu DEPOIS que o jogador viu também some da memória.
        const nameHidden =
          r.room.nameHiddenFromPlayers || currentRegions.get(r.id)?.room?.nameHiddenFromPlayers === true || roofClosed || inZone
        const hasTexts = r.room.textoAoEntrar !== undefined || r.room.notaDoMestre !== undefined
        if (
          !nameHidden &&
          !roofClosed &&
          r.room.roof === undefined &&
          r.room.comodo === undefined &&
          !hasTexts &&
          r.room.dark === undefined &&
          r.room.faccao === undefined &&
          r.room.raioDeVisao === undefined &&
          r.room.dentroVeFora === undefined &&
          r.room.foraVeDentro === undefined &&
          r.room.modeloDoTeto === undefined &&
          r.room.corDoTeto === undefined &&
          r.room.camadaDoTelhado === undefined &&
          r.room.chamine === undefined
        )
          return r
        // TEXTO DA SALA: a nota do mestre NUNCA sai. O texto de entrada só sai
        // para quem está dentro agora ou já esteve (`enteredRooms`), e nunca de
        // Sala sob teto fechado ou em zona oculta — o texto fala do que tem lá dentro.
        // `comodo` é configuração do mestre: a tela do jogador não precisa dele.
        // FACÇÃO: quem manda aqui é anotação do mestre e nunca sai, nem para quem está dentro.
        // O "Raio de visão aqui" também fica: já está aplicado na visão enviada.
        // "Ver através das paredes" idem: a parede chega com a cara de sempre e a visão já atravessada.
        const {
          textoAoEntrar,
          notaDoMestre: _nota,
          comodo: _comodo,
          faccao: _faccao,
          raioDeVisao: _raio,
          dentroVeFora: _dentroVeFora,
          foraVeDentro: _foraVeDentro,
          modeloDoTeto,
          corDoTeto,
          camadaDoTelhado,
          chamine,
          ...room
        } = r.room
        const readable = !roofClosed && !inZone && hasEnterText(r.room)
        const occupied = readable && ownTokens.some((t) => isStrictlyInsideReadableRoom(r.points, { x: t.x, y: t.y }))
        if (occupied) occupiedRooms.push(r.id)
        const showText = readable && textoAoEntrar !== undefined && (occupied || enteredRooms?.has(r.id) === true)
        // `roof` atravessa SÓ quando o teto está fechado PARA ESTE JOGADOR: é o
        // sinal de "pinte a silhueta" (`player/PlayerView.tsx`). Com o teto
        // aberto o campo some e a Sala volta a desenhar como sempre desenhou.
        // "Sala escura" é regra do mestre: o jogador recebe a visão já cortada, nunca o campo.
        return {
          ...r,
          room: {
            ...room,
            name: nameHidden ? '' : r.room.name,
            roof: roofClosed ? true : undefined,
            // MODELO E COR DO TELHADO: o jogador pinta o telhado com eles
            // (`pixi/telhadosRenderer.ts`). Seguem o `roof`: só com o teto fechado.
            ...(roofClosed && modeloDoTeto !== undefined ? { modeloDoTeto } : {}),
            ...(roofClosed && corDoTeto !== undefined ? { corDoTeto } : {}),
            // CAMADA DO TELHADO: idem. Com o teto escondido dos jogadores pela
            // camada (ou aberto), o campo diria que a sala tem teto e o id da camada.
            ...(roofClosed && camadaDoTelhado !== undefined ? { camadaDoTelhado } : {}),
            // CHAMINÉ (Meio-Termo): é desenho do telhado, então segue o `roof`. Só `true`.
            ...(roofClosed && chamine === true ? { chamine } : {}),
            dark: undefined,
            ...(showText ? { textoAoEntrar: clampRoomText(textoAoEntrar) } : {}),
          },
        }
      }),
    // `knownWalls` antes da camada: a estante disfarçada é PAREDE, e segue a
    // camada Paredes (com Portas escondida ela não pode virar vão). A porta
    // secreta já vem emendada nas vizinhas (`mergeSecretDoorSeams` em `knownWalls`).
    // ESTADO DO MUNDO: toda porta que sai (à vista, lembrada, espiada ou pelo
    // cone) passa por `doorForPlayer` no fim — a regra do estado nunca atravessa.
    // PAREDES SÓ AS VISTAS: fora do prédio de teto, só sai a parede que o
    // jogador vê agora ou lembra (`recalledWall`), nunca o nível inteiro.
    walls: [
      ...naCamadaDoJogador('parede', knownWalls).flatMap((w) => {
        if (w.hidden) return []
        if (w.regionId !== undefined && secretRoomIds.has(w.regionId)) return []
        // Mobília de prédio de teto fechado: o cone pelo vão alcança, OU quem
        // espia pela porta aberta alcança (`peekedWallForPlayer`) — os dois cones
        // são independentes, e a parede sai pelo que a mostrar.
        const roof = interiorRoofOf(w)
        const recalled = roof === undefined ? recalledWall(w) : null
        const pieces = roof === undefined ? (recalled === null ? [] : [recalled]) : glimpsedInteriorWall(w, roof)
        return [
          ...pieces.flatMap((piece) => (piece.door !== null ? doorWallForPlayer(piece, piece.door) : wallForPlayer(piece))),
          ...peekedWallForPlayer(w),
        ]
      }),
      ...forgottenWallsStillRemembered(),
    ].map((w) => wallWithPlayerDoor(gradeSoNaJanela(w))),
    floor: playerFloor,
    // Pino de ponto de interesse: anotação estática, então vale o explorado
    // (mesma regra de linha/marcador). `image` só atravessa em data URL — se
    // um dia alguém guardar caminho de disco no campo, o jogador recebe
    // `null` em vez do computador do mestre (`isPlayerSafePinImage`).
    // CHEGADA OCULTA (mão única) sai ANTES de qualquer outra regra: não é
    // questão de névoa nem de explorado — o jogador nunca recebe o pino, nem o
    // id dele, estando ou não em cima dele. Ver `isArrivalOnly`.
    // "QUEM VÊ" também sai antes da névoa: quem não foi escolhido não recebe o
    // pino nem o id dele, mesmo em cima dele — e o host recusa passagem por um
    // pino que o jogador não recebeu (`validTravel` usa este mesmo recorte).
    // SÓ IDA: a marca de cada saída vem do host (`oneWayExits`), e só no pino que sai.
    // PRESO À FICHA: o pino preso anda com a ficha, então conta onde ela está
    // agora. Ele só sai quando a ficha dele sai neste recorte (a visão dela,
    // não a memória do explorado) — senão o navio na névoa se revelaria pela
    // prancha. Ficha que não está mais na cena deixa o pino parado, e aí
    // vale a regra de sempre. `presoA` em si nunca sai (`pinForPlayer`).
    // MARCO ("todos veem") troca SÓ a pergunta da névoa: chega sem estar à
    // vista nem explorado, e nada em volta vem junto. Tudo o que o mestre
    // esconde (as regras acima, sala secreta, teto, zona oculta) continua valendo.
    // LER SÓ DE PERTO: o texto e a imagem só vão com uma ficha a N casas
    // enxergando o pino (`canReadPin`); longe, o pino sai marcado `longe` e
    // vazio. É o que segura a carta até contra o "Revelar planta", que marca
    // o mapa inteiro como explorado.
    // Marco que chegou SÓ por ser marco (nem à vista, nem explorado) sai com
    // `soMarco`: ver de longe não é estar lá, e a passagem por ele não vale
    // (`validTravel` lê a marca neste mesmo recorte).
    // MEMÓRIA SEM SPOILER: com memória, o pino sai na versão lembrada (`pins`);
    // marco e pino de escada seguem a regra deles, na versão de agora.
    // DESAFIOS (minigames fora do pino): o selo chega como o pino de minigame de
    // antes, de mesmo id, pelas MESMAS regras abaixo (`lib/desafios.ts`). O
    // posto num objeto só chega com o objeto: o selo contaria que ele existe.
    pins: recalledList(
      pinosDaMesa,
      pins,
      memoryMode,
      (p) => p.marco === true || p.escadaId !== undefined,
    ).flatMap((p) => {
      if (isArrivalOnly(p)) return []
      if (!pinReachesPlayer(pinAudiences, p.id, playerId)) return []
      // Pino de escada: a escada manda (ver `playerStairIds`); o segredo do próprio pino também.
      // E só a escada que LEVA a algum lugar: o par que o guardião desligou (a de baixo foi
      // desligada, apagada ou religada a outro andar) fica sem destino e não sai — senão o
      // toque abriria "Descer por aqui?" para o host recusar. A escada continua desenhada.
      if (p.escadaId !== undefined) {
        if (!playerStairIds.has(p.escadaId) || p.hidden || p.secret || travelExitsOf(p).length === 0) return []
        // O pino de escada segue a camada da escada; só a camada que o mestre escolheu PARA O PINO pesa por
        // cima, e só se ela vale (`camadaDe` a reconhece) ou é livre escondida dos jogadores (falha fechada):
        // camada torta cairia em Anotações, que não é a dele.
        if (p.camada !== undefined && !jogadorVeItem('pino', p) && (camadas.camadaDe('pino', p) === p.camada || !camadas.jogadorVe(p.camada))) return []
        return [pinForPlayer(p, ownTokens, map.grid, true, true, oneWayExits?.get(p.id), pelosObjetos)]
      }
      if (p.hidden || p.secret || !jogadorVeItem('pino', p)) return []
      if (p.presoA !== undefined && mapTokenIds.has(p.presoA) && !deliveredTokenIds.has(p.presoA)) return []
      // Preso a ficha de OUTRO piso: anda com ela lá, então conta onde ela está (ver `outroPisoTokenIds`).
      if (p.presoA !== undefined && outroPisoTokenIds.has(p.presoA)) return []
      const point = { x: p.x, y: p.y }
      if (inHiddenPlace(point)) return []
      const known = memoryMode ? recalledPinIds.has(p.id) : isPointKnown(point)
      const reached = p.marco === true ? !hiddenByZone(point) : known
      if (!reached) return []
      // "!" CENÁRIO (P4): o "Ao chegar" ainda não lido mede a leitura de perto, e
      // a regra do cenário só TIRA do que a lista do que vai já deixou passar.
      const legivel = canReadPin(pinoParaLeitura(p, leituras), pinReaders, map.grid, hiddenByZone, pelosObjetos)
      const recortado = cenarioParaJogador(pinForPlayer(p, ownTokens, map.grid, legivel, known, oneWayExits?.get(p.id), pelosObjetos), p, leituras)
      // "?" FALAS E PISTAS (P5): só as entradas ditas a ele ou livres; sem nenhuma, o "?" sai vazio
      // (pedido de 16/11/2026) e continua em `perguntasCaladas`, que o "Dizer agora" a todos lê.
      const comFalasDele = falasParaJogador(recortado, p, leituras)
      if (comFalasDele.falasVisiveis?.length === 0) perguntasCaladas.push(p.id)
      return [comFalasDele]
    }),
    // BILHETE NO LUGAR: quem passar ali depois vê. Sai na visão atual; no
    // explorado, só a marca que ele JÁ VIU (`seenMarks`, como `seenDoors`) —
    // a marca nasce no centro da ficha de quem a deixa, então marca nova no
    // escuro lembrado seria a posição atual do colega, que a névoa esconde.
    // Zona oculta ativa, sala secreta e teto fechado escondem a marca como
    // escondem o chão (cômodo ainda não visto também, `inHiddenPlace`). Sai
    // SEMPRE pela lista do que vai (`marcaParaJogador`): autor e hora são do
    // mestre. Mapa sem o campo continua sem o campo.
    ...(map.marcas === undefined
      ? {}
      : {
          marcas: map.marcas
            .filter((m) => {
              const point = { x: m.x, y: m.y }
              if (inHiddenPlace(point)) return false
              return isVisible(point) || (seenMarks?.has(m.id) === true && isPointExploredOpen(point))
            })
            .map(marcaParaJogador),
        }),
    // Metadado do mestre: nome, estado e células do pincel das zonas não saem; só `concealed` (geometria).
    concealZones: [],
  }
  // FORA DO CHÃO: na cena antiga sem o campo, o que vale depende do Chão inteiro
  // (`foraDoChaoLivre`), e o jogador recebe só o Chão que vê. O recorte leva
  // SEMPRE o valor do host gravado: mandado só quando a conta dele desse outro,
  // a presença do campo contaria que há Chão numa camada ou zona escondida.
  filtered.offFloor = foraDoChaoLivre(map) ? 'free' : 'blocked'
  // Sem papel à vista, a chave nem vai: o recorte de quem não vê papel nenhum sai como saía antes dos documentos.
  if (papeisDoRecorte.length === 0) delete filtered.papeisNoChao

  /**
   * PERIGO QUE SE ALASTRA — só a Sala que saiu no recorte E que o jogador vê
   * AGORA (regra de visível, não de explorado: o fogo muda a cada avanço, e a
   * memória viraria espionagem). Teto fechado nunca: o interior não é dele.
   */
  const salasVistasAgora = new Set(
    filtered.regions
      .filter((r) => !closedRoofIds.has(r.id) && isShapeVisible(openSamples(interiorSamples(r.points, r.points), { points: r.points, closed: true })))
      .map((r) => r.id),
  )
  const perigos = perigosDoMestre === undefined ? [] : perigosParaJogador(perigosDoMestre, salasVistasAgora)
  // VISTA DOS MÓVEIS: só a desta cena, e só com algum móvel que ele recebe (`lib/mobilia.ts`).
  const vistaDosMoveis = vistaDosMoveisParaJogador(vistaDoMestre, filtered.props)
  const comVista: MapData = vistaDosMoveis === undefined ? filtered : { ...filtered, vistaDosMoveis }
  const comPerigos: MapData = perigos.length > 0 ? { ...comVista, perigos } : comVista
  /**
   * TEXTURAS: o pincel e a borracha só no pedaço junto do que ele conhece (o
   * mesmo corte do penhasco); o balde só se a forma que ele enche saiu no
   * recorte — a forma já está com ele, o balde não diz nada a mais. Das
   * importadas, só as que algum passo dele usa. A tela dele ainda guarda a
   * textura sob a máscara do conhecido.
   */
  const regioesDoRecorte = new Set(filtered.regions.map((r) => r.id))
  const desenhosDoRecorte = new Set(filtered.drawings.map((d) => d.id))
  // As paredes que ele nunca recebe por estarem escondidas DE PROPÓSITO (`walls`): as da sala secreta
  // FECHADA para ele (e das sub-salas), a parede invisível (`hidden`) e a de camada escondida dos
  // jogadores. A que ele só ainda não viu é névoa comum e não entra aqui.
  const paredesEscondidasDele = map.walls.filter(
    (w) => (w.regionId !== undefined && secretRoomIds.has(w.regionId)) || w.hidden === true || !jogadorVeItem('parede', w),
  )
  // Textura mora em Terreno: com a camada escondida dos jogadores, nenhuma sai.
  // O PINCEL e a BORRACHA que atravessam a sala secreta fechada passam por ela como pelo chão aberto, como o
  // Ambiente pintado (F-N08); os que moram nela (a maioria dos pontos lá dentro) não saem (FX-NEVOA2-062). Cortado
  // na parede, o caminho pintado desenhava o retângulo da sala. Para a área, `denunciaSegredo` olha a sala antes.
  const texturasForaDaSalaSecreta =
    map.texturas === undefined || secretRoomRings.length === 0
      ? map.texturas
      : map.texturas.filter((t) => !((t.tipo === 'pincel' || t.tipo === 'borracha') && mostly(t.pontos, inSecretRoom)))
  const texturasDoJogador = terrenoVisivel
    ? texturasParaJogador(
        texturasForaDaSalaSecreta,
        conhecidoSemASalaSecreta,
        escondidoSemASalaSecreta,
        (alvo) => (alvo.tipo === 'regiao' ? regioesDoRecorte.has(alvo.id) : desenhosDoRecorte.has(alvo.id)),
        // A área de paredes como o desenho com área: a visão que entra nela, ou o explorado de dentro (como `conhece`, com ou sem memória).
        (pontos) => knownFromInside(pontos, true),
        // Nem pelos cantos nem por dentro: o contorno que encosta na sala secreta fechada ou na zona
        // oculta, ou que corre numa parede escondida dele (a da sala secreta, mesmo fora da borda dela;
        // a invisível; a de camada escondida), levaria a silhueta dela ou desenharia a parede pela
        // borda da textura. Descoberta (aberta para ele), a sala sai de `secretRoomIds` e a área volta.
        // O lado só conta se for feito de parede (`todas`): a faixa que só passa rente à sala vai (F-N09).
        (pontos) => touchesSecretOrZone(pontos) || areaPassaPorParede(pontos, paredesEscondidasDele, map.grid, map.walls),
      )
    : undefined
  const importadasDoJogador = importadasParaJogador(map.texturasImportadas, texturasDoJogador)
  // NEBLINA pintada: o mesmo corte do pincel de Texturas (a chave do mapa inteiro não tem forma e vai como está).
  // A pincelada que atravessa a sala secreta fechada passa por ela como pelo chão aberto; a que mora nela
  // (a maioria dos pontos lá dentro, pincel ou borracha) não sai (`conhecidoSemASalaSecreta`, F-N08).
  const foraDaSalaSecreta = <T extends { pontos: readonly RegionPoint[] }>(lista: readonly T[] | undefined): readonly T[] | undefined =>
    lista === undefined || secretRoomRings.length === 0 ? lista : lista.filter((t) => !mostly(t.pontos, inSecretRoom))
  const comNeblinaDoJogador = comAmbientePintado(
    comNeblinaPintada(comPerigos, neblinaParaJogador(foraDaSalaSecreta(map.neblinaPintada), conhecidoSemASalaSecreta, escondidoSemASalaSecreta) ?? []),
    // AMBIENTE pintado (chuva, brasas, neve, folhas, fumaça): o mesmo corte da neblina pintada.
    ambienteParaJogador(foraDaSalaSecreta(map.ambientePintado), conhecidoSemASalaSecreta, escondidoSemASalaSecreta) ?? [],
  )
  const semCamadaTorta: MapData = recorteSemCamadaTorta(
    texturasDoJogador === undefined
      ? comNeblinaDoJogador
      : { ...comNeblinaDoJogador, texturas: texturasDoJogador, ...(importadasDoJogador === undefined ? {} : { texturasImportadas: importadasDoJogador }) },
    camadas,
  )
  // CAMADAS DA TELA DO JOGADOR: depois do corte, para a camada livre só ir com item dela no pacote.
  const camadasDoJogador = camadasDoJogadorDoMapa(map, livresNoPacote(semCamadaTorta))
  const comCamadas: MapData = camadasDoJogador === undefined ? semCamadaTorta : { ...semCamadaTorta, camadasDoJogador }
  // AMBIENTE: as salas DO RECORTE em que chuva, neve e folhas não caem (a casa de teto
  // aberta para ele, o cômodo que ele já viu). Sala que ele não recebeu nunca entra: o
  // seco dela desenharia a forma. Só com Ambiente ou neblina ligados; sempre presente,
  // para nunca vir pelo `...map`.
  // Nº 26 do levantamento: o teto do piso de cima tapa a chuva também para ele, só nas casas que conhece.
  const recorte: MapData = {
    ...comCamadas,
    ambienteSeco: temAmbiente(map) || temNeblina(map) ? salasSecasDoRecorte(map.regions, comCamadas.regions, closedRoofIds) : undefined,
    ambienteCoberto: temAmbiente(map) && editandoUmPiso(mapaInteiro, 0) ? cobertasDoPisoDeCima(mapaDoPiso(mapaInteiro, pisoDoGrupo(mapaInteiro, viewers, loans) + 1), map, conhecidoSemASalaSecreta) : undefined,
  }

  /**
   * O mesmo pedaço entra na VISÃO enviada. Sem isto o buraco no preto
   * mostraria névoa: a visão enviada é calculada sem o chão escondido da zona
   * (para a sombra dele não desenhar a zona), e a borda do chão que sobra corta
   * a visão bem na entrada da zona. Só as células pintadas somam, nada mais da
   * zona. Não vira memória: o anel encosta na zona (`blocked`) e
   * `rememberRing`/`markRings` o descartam — o pedaço fica à vista enquanto
   * estiver pintado, e some quando o mestre esconde de volta.
   */
  const sightRects = cellRunRects(new Set(shownCells))
  /**
   * O cone pelo vão também entra na visão enviada, pelo mesmo motivo: ela é
   * calculada sem o chão do prédio (a sombra dele desenharia o prédio), e a
   * borda do chão da rua corta a visão bem na janela. Sem isto a névoa preta
   * tampava o buraco que a tela do jogador abre no telhado. Não vira memória:
   * `forgetInside(view.roofs)` apaga o que fica dentro do prédio.
   */
  const glimpseRects = cellRunRects(new Set(glimpseCells))
  const extraSight = [...sightRects, ...glimpseRects]
  const sentVision = extraSight.length > 0 ? [...vision, ...extraSight] : vision
  // QUEDA DO ALCANCE: `vision` é `visionByTokenSent` achatado, então os índices valem em `sentVision`.
  const olhares = olharesDaVisao(ownTokens, visionByTokenSent, (t) => raioDoOlho(radiusOf(t), darkness))

  /**
   * ZONA DE PERIGO. Primeiro, a sala tomada que o MESTRE esconde fica de fora
   * de tudo — desenho e aviso:
   * - Sala escondida por ele (`regionHiddenByMaster`) ou de camada escondida;
   * - silhueta de teto fechado (o fogo de dentro não se vê da rua);
   * - sala em que uma zona oculta ativa encosta (o perigo é da sala inteira, e
   *   mostrá-lo diria o que acontece na parte escondida).
   *
   * Do resto, o DESENHO (`hazards`) sai quando a própria Sala saiu no recorte e
   * alguma amostra do interior está na visão AGORA — regra das entidades que
   * se movem. E `hazardsHere` lista o perigo das salas onde está uma ficha do
   * jogador, visível ou não: na fumaça a visão encolhe e pode não alcançar
   * amostra nenhuma de um salão, mas quem está dentro sabe que está. Esse
   * campo é do host (decide o aviso) e não vai pela rede. A regra de o mestre
   * esconder (`hazardHiddenByMaster`) fica lá em cima, junto do véu da fumaça.
   */
  const sentRooms = new Set(filtered.regions.map((r) => r.id))
  const hazards: PlayerHazard[] = []
  const hazardsHere: { tokenId: string; kind: HazardKind }[] = []
  for (const hazard of hazardsOf(map)) {
    for (const room of hazardRooms(map, hazard)) {
      if (hazardHiddenByMaster(room)) continue
      for (const t of ownTokens) {
        if (pointInRing({ x: t.x, y: t.y }, room.points)) hazardsHere.push({ tokenId: t.id, kind: hazard.kind })
      }
      if (!sentRooms.has(room.id) || !isShapeVisible(interiorSamples(room.points, room.points))) continue
      hazards.push({ kind: hazard.kind, points: room.points.map((p) => ({ x: p.x, y: p.y })) })
    }
  }
  // MEMÓRIA POR FICHA: um olho por anel da ficha (com escuro são vários, `visionByTokenSent`);
  // as portas vão no primeiro, para a ficha gravar cada uma uma vez só.
  const eyes: PlayerEye[] = ownTokens.flatMap((t, i) =>
    visionByTokenSent[i].map((ring, k) => ({ tokenId: t.id, vision: ring, doorIds: k === 0 ? eyeDoorIds[i] : [] })),
  )
  const rememberedRooms = knownComodos.map((room) => ({
    id: room.id,
    points: room.points,
    roomsInside: [
      ...(roofsInsideComodo.get(room.id) ?? []).map((roof) => roof.points),
      ...(roomsInsideComodo.get(room.id) ?? []).map((inner) => inner.points),
    ],
  }))
  const unseenInsideRemembered = unseenComodos
    .filter((unseen) => interiorSamples(unseen.points, unseen.points).some((p) => knownComodos.some((room) => inRoomStrictly(room, p))))
    .map((room) => room.points)

  /**
   * PORTAS POR ATRAVESSAR. Só porta que saiu no recorte (a secreta já virou
   * parede lá em cima). As amostras são as do explorado da porta (1,5 célula
   * de cada lado, `DOOR_EXPLORED_PROBE_CELLS`): caem numa célula que não cruza
   * a parede, a mesma régua que decide se a porta sai.
   *
   * Um lado conta como conhecido pelo que a TELA DELE mostra, e só por isso:
   * a visão ENVIADA (`sentVision`, sem as paredes da sala secreta, com o
   * pincel), o explorado e o cômodo lembrado; fora do preto da zona e fora do
   * teto fechado (os dois chegam desenhados: `concealed` e a silhueta).
   * Nada de `inHiddenPlace`/`inSecretRoom`/`inUnseenComodo`, nem da visão da
   * autoridade: são do host, e a sala secreta atrás da porta aberta — que a
   * visão enviada mostra como vista — viraria o único sinal, no fio e na
   * tela, de que o mestre esconde algo ali.
   */
  const doorSideProbe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
  const sentRings = vision === authorityVision ? rings : boxRings(vision)
  // O explorado CRU (sem a negação da sala secreta de `isPointExploredOpen`): a memória marca a
  // sala secreta fechada como chão vazio (N3), e é assim que a tela dele a mostra.
  const doorSideKnown = (p: RegionPoint): boolean =>
    !hiddenByZone(p) &&
    !inClosedRoof(p) &&
    (inAnyRing(sentRings, p) || inBrushReveal(p) || (explored !== undefined && isPointExplored(explored, p)) || inKnownComodo(p))
  const portasPorAtravessar = filtered.walls
    .filter((w) => {
      if (w.door === null || w.door.secret === true) return false
      const sides = doorSamples(w, doorSideProbe).slice(1)
      // Porta sem comprimento não tem lados: nada a marcar.
      return sides.length === 2 && !sides.every(doorSideKnown)
    })
    .map((w) => w.id)

  /**
   * GATILHO DE ÁREA. Não revelado não sai de jeito nenhum. Revelado sai só
   * com a MESMA exclusão do perigo (`hazardHiddenByMaster`: sala escondida pelo
   * mestre ou de camada escondida, silhueta de teto fechado, sala tocada por
   * zona oculta) e só se a região saiu neste recorte — o jogador já conhece a
   * área, então a marca não conta nada do que a névoa esconde.
   */
  const gatilhos: PlayerAreaTrigger[] = triggersWithRegions(map)
    .filter(({ trigger, region }) => trigger.revealed && sentRooms.has(region.id) && !hazardHiddenByMaster(region))
    .map(({ trigger, region }) => ({ kind: trigger.kind, points: region.points.map((p) => ({ x: p.x, y: p.y })) }))
  /**
   * VER PELA PORTA ABERTA — a espiada deste jogador, para `PlayerMapView.peek`.
   * Só o prédio que saiu no pacote entra: o id de um prédio engolido por outro
   * teto fechado não atravessa. Sem anel de quem espia (alcance zero), nada
   * saiu pelo cone: não há o que recortar. Anéis POR FICHA (`visionByTokenSent`):
   * com escuro uma ficha tem vários, e `vision[i]` não seria o dela.
   */
  const peekRoofIds = peekRings.length === 0 ? [] : [...peekedRoofIds].filter((id) => sentRooms.has(id))
  const peek: RoofPeek | null =
    peekRoofIds.length === 0 ? null : { roofIds: peekRoofIds, vision: [...peekerIndexes].sort((a, b) => a - b).flatMap((i) => visionByTokenSent[i]) }
  /**
   * A MEMÓRIA DA PLANTA depois deste recorte (`PlayerMapView.plan`): cada tipo
   * de item passa pelo próprio `recallItems` (acima), que decide sozinho o que
   * entra, o que sai e o que a lembrança esquece. A TELA usa a mesma escolha
   * (`recalledList`) sob as regras ricas de sempre (cômodo, cadeado, pino com
   * "quem vê"/marco/escada); o `plan` é o que o chamador guarda para
   * alimentar o próximo recorte como `remembered`.
   */
  const plan: PlanMemory = {
    walls: walls.plan,
    floor: floor.plan,
    regions: regions.plan,
    drawings: drawings.plan,
    markers: markers.plan,
    lines: lines.plan,
    stairs: stairs.plan,
    pins: pins.plan,
    construcoes: construcoes.plan,
  }
  // Só a visão de AGORA: pino que saiu por explorado, lembrado ou por cômodo
  // lembrado leva a barra lembrada, nunca a viva (`marcarTrancasParaJogador`).
  const visiblePinIds = recorte.pins.filter((p) => isVisible(pinPoint(p))).map((p) => p.id)
  return {
    // LISTA BRANCA (análise 18/11, 2.2): só as chaves que `CHAVES_DO_RECORTE` deixa sair.
    map: soChavesDoRecorte(recorte),
    vision: sentVision,
    visibleDoorIds,
    visiblePinIds,
    concealed,
    blocked,
    roofs,
    occupiedRooms,
    occupiedSecretRooms,
    closedSecretRooms: secretRooms.map((r) => ({ id: r.id, points: r.points })),
    openSecretRooms: allSecretRooms.filter((r) => openSecretIds.has(r.id)).map((r) => ({ id: r.id, points: r.points })),
    peek,
    hazards,
    hazardsHere,
    eyes,
    gatilhos,
    rememberedRooms,
    unseenInsideRemembered,
    glimpses: glimpseRects,
    plan,
    portasPorAtravessar,
    ...(olhares.length > 0 ? { olhares } : {}),
    ...(ondas.length > 0 ? { ondas } : {}),
    ...(perguntasCaladas.length > 0 ? { perguntasCaladas } : {}),
  }
}

/**
 * CARAVANA NO MAPA-MUNDI (`lib/caravan.ts`). O grupo é UMA ficha só:
 * - a visão sai do ponto da caravana (as fichas do grupo são postas nele antes
 *   do recorte, então ficha esquecida longe dali não enxerga nada por conta própria);
 * - todas as fichas de jogador que o recorte entregaria viram a caravana — a
 *   própria inclusive. Nome, foto, vida, condições, mochila e id de cada uma
 *   ficam no mestre; o jogador não arrasta nada aqui, quem move é o mestre.
 * Todo o resto (névoa, zona oculta, sala secreta, nome da cena) é a regra de sempre.
 */
function filterWorldMapForGroup(
  map: MapData,
  viewers: readonly GroupViewer[],
  explored?: Exploration,
  seenDoors?: ReadonlyMap<string, DoorState>,
  watchTargets?: ReadonlySet<string>,
  only: PlayerOnlyView = {},
): PlayerMapView {
  const { worldMap: _worldMap, ...plain } = map
  const party = watchTargets ?? new Set(viewers.flatMap((viewer) => viewer.tokenIds))
  const members = caravanMembers(map, party)
  const at = caravanPoint(members)
  // `only` segue adiante: "QUEM VÊ" de cada pino e o resto do que é só deste
  // jogador valem no mapa-mundi como em qualquer cena.
  // Caravana só existe dentro do Continente (`setWorldMap`): o mapa do jogador
  // sai Continente mesmo de cena salva antes do campo existir.
  // O céu do mapa-mundi antigo (sem `continente`) é o dele, com a marca que `plain` perdeu (`ceuDoMundi`) — e só do chão do recorte.
  if (at === null) {
    const view = recorteDoGrupo(plain, viewers, explored, seenDoors, watchTargets, only, true)
    return { ...view, map: { ...view.map, worldMap: true, continente: true } }
  }
  const memberIds = new Set(members.map((t) => t.id))
  const stacked: MapData = { ...plain, tokens: map.tokens.map((t) => (memberIds.has(t.id) ? { ...t, x: at.x, y: at.y } : t)) }
  const view = recorteDoGrupo(stacked, viewers, explored, seenDoors, watchTargets, only, true)
  const caravanSent = view.map.tokens.some((t) => memberIds.has(t.id))
  const others = view.map.tokens.filter((t) => !memberIds.has(t.id))
  // A caravana é pino na cor neutra da mesa: ela não é de jogador nenhum.
  const tokens = caravanSent ? [{ ...caravanTokenFor(members, at), pino: SIGNAL_NEUTRAL_COLOR }, ...others] : others
  // CAMADAS DE NOVO, sobre o pacote com a caravana: a ficha que virou caravana
  // levava a camada dela, e a livre sem item no pacote não vai (`livresNoPacote`).
  const comCaravana: MapData = { ...view.map, worldMap: true, continente: true, tokens }
  const { camadasDoJogador: _antesDaCaravana, ...trocado } = comCaravana
  const camadasDoJogador = camadasDoJogadorDoMapa(map, livresNoPacote(trocado))
  return { ...view, map: camadasDoJogador === undefined ? trocado : { ...trocado, camadasDoJogador } }
}

/**
 * MAPA POR ANDARES — o recorte de um andar onde o jogador já esteve e não está
 * agora: o mesmo recorte de sempre com um grupo VAZIO. Sem ninguém olhando, não
 * há visão; sobra só a planta estática que `explored` e `seenDoors` (a memória
 * DELE, somente leitura) já conhecem. Toda ficha — dele, de colega, do mestre —
 * fica de fora: ficha exige visão, e ninguém dele está lá. Teto de prédio fica
 * fechado, zona oculta e sala secreta continuam escondidas. `only` leva o
 * "QUEM VÊ" dos pinos (`pinAudiences` + `playerId`): pino escolhido só para
 * outro jogador não sai nem pela memória do andar.
 *
 * PISOS NA MESMA CENA: sem ninguém olhando, o recorte é sempre o TÉRREO
 * (`pisoDoGrupo` de grupo vazio). `explored` e `seenDoors` têm de ser a memória
 * do térreo: a de outro piso recortaria o térreo pelo que ele viu em cima.
 */
export function filterFloorMemory(
  map: MapData,
  explored: Exploration,
  seenDoors: ReadonlyMap<string, DoorState>,
  only: PlayerOnlyView = {},
): FloorMemoryView {
  const view = filterMapForGroup(map, [], explored, seenDoors, undefined, only)
  return { map: view.map, concealed: view.concealed }
}

/** Prefixo do olho de mentira (`vistaDeOutroPiso`): nenhum id do mapa começa com NUL. */
const OLHO_DE_OUTRO_PISO = '\u0000olho-de-outro-piso:'
/** O guarda não reage a olho de outro piso: ninguém vigiado. */
const NINGUEM_VIGIADO: ReadonlySet<string> = new Set()

/**
 * TERRENO ALTO — o piso `piso` como o veem as fichas `olhos`, que estão em
 * OUTRO piso (o jogador em cima da muralha olhando o reino; o de baixo olhando
 * a muralha). UMA regra de névoa só, como `espiadaPeloPino`: o recorte de
 * sempre, com um olho de mentira no ponto de cada ficha, no piso olhado, e a
 * regra de olhar de `olhar` (`recorteDoGrupo` com `deCima`). Sem memória:
 * nada explorado nem porta lembrada entra, e nada daqui volta para a memória
 * de ninguém. Os olhos de mentira não saem. Mapa-múndi ou sem olho: `null`.
 */
export function vistaDeOutroPiso(
  mapaInteiro: MapData,
  piso: number,
  olhos: readonly Token[],
  raio: VisionRadius,
  olhar: OlharDeCima,
  only: SoDoJogadorNoOutroPiso = {},
): VistaDeOutroPiso | null {
  if (olhos.length === 0 || isWorldMap(mapaInteiro)) return null
  const deVerdade = new Map<string, string>()
  const fantasmas = olhos.map((olho) => {
    const id = `${OLHO_DE_OUTRO_PISO}${olho.id}`
    deVerdade.set(id, olho.id)
    return comPiso<Token>({ id, characterId: null, name: '', x: olho.x, y: olho.y, size: olho.size, image: null }, piso)
  })
  const comOlhos: MapData = { ...mapaInteiro, tokens: [...mapaInteiro.tokens, ...fantasmas] }
  const viewers: GroupViewer[] = [{ tokenIds: fantasmas.map((t) => t.id), visionRadius: raioPelaFichaDeVerdade(raio, deVerdade) }]
  const { ownership, companions, ...doJogador } = only
  const marcas: Pick<PlayerOnlyView, 'companionOf' | 'pinoOf'> =
    ownership === undefined
      ? {}
      : {
          ...(doJogador.playerId === undefined ? {} : { companionOf: companionsByToken(ownership, doJogador.playerId, new Set(ownership[doJogador.playerId] ?? []), companions) }),
          pinoOf: coresDosPinos(mapaInteiro, ownership),
        }
  const view = recorteDoGrupo(comOlhos, viewers, undefined, undefined, NINGUEM_VIGIADO, { ...doJogador, ...marcas }, false, olhar)
  return { map: { ...view.map, tokens: view.map.tokens.filter((t) => !deVerdade.has(t.id)) }, vision: view.vision, concealed: view.concealed }
}

/** O host vê o mapa inteiro, inclusive itens ocultos. */
export function filterMapForHost(map: MapData): MapData {
  return map
}

/**
 * ESPIAR — o "olho" posto em cima do pino par: uma ficha de mentira, dona de
 * um dono de mentira. Os ids começam com um caractere de controle que nenhum
 * id do app (uuid, texto do mestre) tem, então não colidem com nada do mapa.
 */
const OLHO_ID = '\u0000olho-espiar'
const OLHO_DONO = '\u0000espiar'
/** Parede a até esta distância da borda do que se vê conta como vista: é ela que faz a borda. */
const ESPIADA_BORDA_PX = 2
/** Passo das amostras ao longo da parede, em frações de casa. */
const ESPIADA_PASSOS_POR_CASA = 10

/**
 * Os trechos da parede (já relativa ao olho e cortada no raio) que tocam o que
 * se vê. Uma parede que atravessa o raio atrás de outra só sai no pedaço que o
 * olho alcança — senão o recorte desenharia a planta do que está escondido.
 */
function wallRunsSeen(seg: EspiadaParede, seen: (p: RegionPoint) => boolean, step: number): EspiadaParede[] {
  const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1)
  const n = Math.max(1, Math.ceil(len / step))
  const runs: EspiadaParede[] = []
  let start: RegionPoint | null = null
  let last: RegionPoint | null = null
  for (let i = 0; i <= n; i += 1) {
    const t = i / n
    const p = { x: seg.x1 + t * (seg.x2 - seg.x1), y: seg.y1 + t * (seg.y2 - seg.y1) }
    if (seen(p)) {
      if (start === null) start = p
      last = p
      continue
    }
    if (start !== null && last !== null && last !== start) runs.push({ x1: start.x, y1: start.y, x2: last.x, y2: last.y })
    start = null
    last = null
  }
  if (start !== null && last !== null && last !== start) runs.push({ x1: start.x, y1: start.y, x2: last.x, y2: last.y })
  return runs
}

/** O que a cena de LÁ impõe à espiada (`espiadaPeloPino`). */
export interface EspiadaLimites {
  /** Raio de visão, em px, de quem espia se estivesse na cena de lá. */
  visao: number
  /** Ids das fichas com dono (jogador): ficam fora do recorte. */
  comDono: ReadonlySet<string>
}

/**
 * ESPIAR PELA PASSAGEM — o recorte do outro lado, visto de cima do pino `par`
 * até `casas` casas (cortado na faixa de `lib/espiar.ts`).
 *
 * UMA regra de névoa só: o recorte sai de `filterMapForPlayer` com um olho de
 * mentira no pino par, dono único de tudo — a ficha do jogador que estiver lá
 * não dá visão a mais, e tudo o que o recorte comum esconde (parede, zona
 * oculta, sala secreta, teto fechado, ficha oculta ou secreta, camada
 * escondida) fica escondido aqui também. Sem memória: nada de explorado nem
 * porta lembrada entra, e nada sai daqui para a memória de ninguém.
 *
 * Depois, o que vai pela rede é só geometria RELATIVA ao par e pontos
 * coloridos: nem nome ou id de cena, mapa, ficha, pino ou zona. Tudo cortado no
 * círculo do raio — a planta do mapa comum vai inteira, a daqui não.
 *
 * O raio é o MENOR entre o "Dá vista" do pino e `limites.visao` — o raio que
 * quem espia teria estando LÁ ("Visão nesta cena", fator de visão, noite na
 * cena externa). Espiar nunca vê mais longe do que chegar veria. Visão que não
 * é número positivo vira raio 0: nada.
 *
 * Ficha com dono (`limites.comDono`) não sai: jogador em outra cena não tem a
 * posição nem a cor (que diz de quem é) entregues a quem espia.
 */
export function espiadaPeloPino(map: MapData, par: Pin, casas: number, limites: EspiadaLimites): Espiada {
  const grid = map.grid
  const visao = Number.isNaN(limites.visao) ? 0 : Math.max(0, limites.visao)
  const raio = Math.min(clampDaVista(casas) * grid, visao)
  // PISOS: o olho fica no piso do par. O recorte só leva o piso do olho, então
  // o alçapão do 1º piso mostra o 1º piso — nada do térreo nem do de cima.
  const olho = comPiso<Token>({ id: OLHO_ID, characterId: null, name: '', x: par.x, y: par.y, size: 1, image: null }, pisoDe(par))
  const view = filterMapForPlayer({ ...map, tokens: [...map.tokens, olho] }, OLHO_DONO, { [OLHO_DONO]: [OLHO_ID] }, raio)
  const rel = (p: RegionPoint): RegionPoint => ({ x: p.x - par.x, y: p.y - par.y })
  const inCircle = (p: RegionPoint) => Math.hypot(p.x, p.y) <= raio + ESPIADA_BORDA_PX
  // Todo anel sai CORTADO no círculo — o que vai pela rede, e não só o desenho.
  const cutRings = (rings: readonly RegionPoint[][]): RegionPoint[][] =>
    rings.flatMap((ring) => {
      const cut = clipRingToCircle(ring.map(rel), raio)
      return cut === null ? [] : [cut]
    })

  // Sem suposição de ordem: o anel do olho (que só existe se a camada de
  // fichas de lá estiver à vista) já cabe no raio, e as células que o pincel
  // do mestre revelou, no MAPA INTEIRO, passam pelo mesmo corte.
  const vision = cutRings(view.vision)
  const seen = (p: RegionPoint) => vision.some((ring) => inOrOnRing(p, ring, ESPIADA_BORDA_PX))
  const step = grid / ESPIADA_PASSOS_POR_CASA

  const walls: Espiada['walls'] = []
  const doors: Espiada['doors'] = []
  for (const w of view.map.walls) {
    const a = rel({ x: w.x1, y: w.y1 })
    const b = rel({ x: w.x2, y: w.y2 })
    const clipped = clipSegmentToCircle({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }, raio)
    if (clipped === null) continue
    const runs = wallRunsSeen(clipped, seen, step)
    if (w.door === null) {
      walls.push(...runs)
      continue
    }
    // Porta é peça curta: sai inteira (o trecho no raio) se o olho alcança algum pedaço dela.
    if (runs.length > 0) doors.push({ ...clipped, open: w.door.open })
  }

  const tokens = view.map.tokens
    .filter((t) => t.id !== OLHO_ID && !limites.comDono.has(t.id))
    .map((t) => ({ t, p: rel({ x: t.x, y: t.y }) }))
    // O pincel também deixa ver ficha longe daqui: só o que está no círculo.
    .filter(({ p }) => inCircle(p))
    .map(({ t, p }) => ({ x: p.x, y: p.y, size: t.size, color: selectedTokenColor(t) ?? `#${TOKEN_COLOR_DEFAULT.toString(16).padStart(6, '0')}` }))

  return {
    raio,
    grid,
    vision,
    walls,
    doors,
    tokens,
    concealed: cutRings(view.concealed),
    // NUNCA `view.roofs`: aquele traz todo teto fechado do mapa, sem olhar a
    // névoa — no recorte comum ele não vai pela rede, só alimenta o
    // `forgetInside`. A silhueta que o jogador pode ver é a da Sala que saiu em
    // `view.map.regions` (contorno conhecido, `room.roof` só com teto fechado
    // para este olho) — a mesma regra que pinta o teto em `player/PlayerView.tsx`.
    roofs: cutRings(view.map.regions.filter((r) => roomHasRoof(r.room) && r.points.length >= 3).map((r) => r.points)),
  }
}
