import { rodarRotaProtegida } from '../lib/fio/rotaProtegida'
import { criarEstadoPorConexao, criarEstadoPorJogador } from './registroDeEstado'
import type { HostSession, HostSessionOptions } from './contratoDaSessao'
import type { CenarioLidoMessage } from './protocol'
import type { MapData } from '../types/map'
import { ACERVO_DA_VAGA } from '../lib/nuvem/mochilaDoJogador'
import { type LoanTerms } from '../lib/tokenLoan'
import { pisoDoJogador, type SceneAlarm } from '../lib/fogFilter'
import { type HostDiceRoll } from '../lib/dice'
import { horaDaCena } from '../lib/periodo'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { parsePlayerMessage, type PinReadMessage } from './protocol'
import { TRAVEL_REQUEST_MIN_INTERVAL_MS, TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS, VIEW_RESYNC_MIN_INTERVAL_MS, VIEW_REJECTED_MIN_INTERVAL_MS, type ViewRejectedMessage } from './protocol'
import { parseMochilaPlayerMessage } from './protocoloDaMochila'
import { parseTrocaPlayerMessage } from './protocoloDaTroca'
import { tableSceneKey, toWorld, type HostScene, type HostWorld, type RpgDoMundo } from './sessao/mundoDaSessao'
import { valorDoFio, addToSet } from './sessao/utilidadesDaSessao'
import { type PlayerStatus } from './sessao/tiposDosPedidos'
import { type HostResult } from './sessao/resultadoDaSessao'
import { criarMinijogosNaSessao } from './sessao/minijogosNaSessao'
import { criarColheitaNaSessao } from './sessao/colheitaNaSessao'
import { criarPassagemNaSessao } from './sessao/passagemNaSessao'
import { criarPecasDeUsoNaSessao } from './sessao/pecasDeUsoNaSessao'
import { criarPuzzlesNaSessao } from './sessao/puzzlesNaSessao'
import { criarCorreioEChatNaSessao } from './sessao/correioEChatNaSessao'
import { criarMesaAoVivoNaSessao } from './sessao/mesaAoVivoNaSessao'
import { criarNarracaoNaSessao } from './sessao/narracaoNaSessao'
import { criarNevoaDoGrupoNaSessao } from './sessao/nevoaDoGrupoNaSessao'
import { criarFundoNaSessao } from './sessao/fundoNaSessao'
import { criarPistasEMapasNaSessao } from './sessao/pistasEMapasNaSessao'
import { criarChegadasNaSessao } from './sessao/chegadasNaSessao'
import { criarViagensNaSessao } from './sessao/viagensNaSessao'
import { criarPersonagensNaSessao } from './sessao/personagensNaSessao'
import { criarTrocasNaSessao } from './sessao/trocasNaSessao'
import { criarFichaNaSessao } from './sessao/fichaNaSessao'
import { criarPortasEPinosNaSessao } from './sessao/portasEPinosNaSessao'
import { criarAutomacaoNaSessao } from './sessao/automacaoNaSessao'
import { criarPinosNaSessao } from './sessao/pinosNaSessao'
import { criarSinaisNaSessao } from './sessao/sinaisNaSessao'
import { criarFurtividadeNaSessao } from './sessao/furtividadeNaSessao'
import { criarMovimentoNaSessao } from './sessao/movimentoNaSessao'
import { criarEntradaNaSessao } from './sessao/entradaNaSessao'
import { criarRecorteNaSessao } from './sessao/recorteNaSessao'
import { criarMemoriaNaSessao } from './sessao/memoriaNaSessao'
import { criarPlantaLembradaNaSessao } from './sessao/plantaLembradaNaSessao'
import { criarVidaNoHost } from './vidaNoHost'
import { criarRastrosNoHost } from './rastrosNoHost'
import { criarVistaDoPredioNoHost } from './vistaDoPredioNoHost'
import { criarViagemNoHost } from './viagemNoHost'
import { criarRespostasDoMestreNaSessao } from './sessao/respostasDoMestreNaSessao'
import { criarPassagensDoMestreNaSessao } from './sessao/passagensDoMestreNaSessao'
import { criarJogadoresDoMestreNaSessao } from './sessao/jogadoresDoMestreNaSessao'
import { criarRevelacoesDoMestreNaSessao } from './sessao/revelacoesDoMestreNaSessao'
import { criarDifusaoNaSessao } from './sessao/difusaoNaSessao'
import { temPedidoAberto } from './sessao/pedidosAbertos'
import { criarAvisosDoMestreNaSessao } from './sessao/avisosDoMestreNaSessao'
import { criarCanhaoNaSessao, vezNoCanhao } from './sessao/canhaoNaSessao'
import { criarVolanteNaSessao } from './sessao/volanteNaSessao'
import { criarRecadosDoMundoNaSessao } from './sessao/recadosDoMundoNaSessao'
import { criarTrensNaSessao } from './sessao/trensNaSessao'
import { criarAcontecimentosNaSessao } from './sessao/acontecimentosNaSessao'
import type { VistaNaMesa } from './sessao/raiosNaSessao'
import { criarAvistamentoNaSessao } from './sessao/avistamentoNaSessao'
import { criarSomPelaPortaNaSessao } from './sessao/somPelaPortaNaSessao'
import { criarFichasRaiosETrancasNaSessao } from './sessao/fichasRaiosETrancasNaSessao'
import { criarPreludioNaSessao } from './sessao/preludioNaSessao'
import { criarVistaECadernoNaSessao } from './sessao/vistaECadernoNaSessao'
import { criarEsperasEMesaNaSessao } from './sessao/esperasEMesaNaSessao'
import { criarChamadasEPedidosNaSessao } from './sessao/chamadasEPedidosNaSessao'
import { criarEstadoNaSessao } from './sessao/estadoNaSessao'
import { criarRotaNaSessao } from './sessao/rotaNaSessao'
import { criarCasasNaSessao } from './sessao/casasNaSessao'
export { VISION_RADIUS_MIN, VISION_RADIUS_MAX, VISION_RADIUS_STEP, PLAYER_LASER_MAX_PER_WINDOW, MEDIDA_MAX_POR_JANELA, MEDIDA_JANELA_MS, PLAYER_LASER_WINDOW_MS, VEHICLE_ACTION_MIN_INTERVAL_MS, DOOR_TOGGLE_MIN_INTERVAL_MS, PEDIDO_LOJA_MIN_INTERVAL_MS, TOKEN_PHOTO_MIN_INTERVAL_MS, PERSONAGEM_PEDIDOS_POR_JANELA, LIVRO_PEDIDOS_POR_JANELA, LIVRO_JANELA_MS, HIDE_REQUEST_MIN_INTERVAL_MS, CLUE_SHOW_MIN_INTERVAL_MS, ROUTE_SHOW_MIN_INTERVAL_MS, MAP_SHARE_MIN_INTERVAL_MS, TOKEN_ACTION_MIN_INTERVAL_MS, MAX_SCENE_MEMORIES_PER_PLAYER, CABINE_CALL_MIN_INTERVAL_MS, CALL_MIN_INTERVAL_MS, DICE_ROLL_MIN_INTERVAL_MS, PATCH_MIN_SNAPSHOT_LENGTH, MAX_SECRET_CHECKS } from './sessao/limitesDaSessao'
export { ownTokenIdsOf } from './sessao/resultadoDaSessao'
export type { HostResult, GiveMapOutcome, AbaloResult, TradeUpdate, TradeProposeRefusal, TradeProposeResult, SeatClaim, ReturnCandidate, ReclaimedSeat, ContaEntrou, PersonagemSemToken, FichasPeloNome, EntradaComConta, AreaTriggerEntryNotice, HazardEntryNotice, SecretCheckState, HeldTokens, PassagemNoPainel, PlayerInfo, PlayerNoteDelivery, PinClueState } from './sessao/resultadoDaSessao'
export { PEEK_DURATION_MS, peekNoticeText } from './sessao/tiposDosPedidos'
export type { Outbound, AppliedMove, AppliedDoor, AppliedNivelDaAgua, PedidoDoMundo, DoorRequest, HideRequest, DoorKeyUse, PinKeyUse, ItemRequest, PedidoAoNpc, EntregaDoNpc, AlvoDaEntrega, AvisoDaFichaQueDeu, PurchaseRequest, AppliedItems, AppliedPiso, AppliedVehicle, AppliedTokenEdit, AppliedPersonagem, TravelRequest, ChamadaParaMestre, TravelCancelled, FrozenTravel, TrancaAviso, Doacao, BarDispute, TravelRequestStatus, TokenActionRequest, AppliedTransfer, CaravanStop, MapChangeCause, CaravanFollow, CaravanArrival, EntourageSeat, LugarDeAntes, VoltaDaViagem, GatherArrival, AppliedLock, AppliedMark, LockAttempt, HostSignal, HostPlayerLaser, HostMedidaDoJogador, MasterCall, CallTarget, PointActionRequest, HostPeek, LetterRequest, MasterChatState, PartesDoBroadcast } from './sessao/tiposDosPedidos'
export { singleSceneWorld, travelPinsClearance, tableSceneKey, MAX_TABLE_SCREENS } from './sessao/mundoDaSessao'
export type { HostScene, HostWorld, HostMapSource } from './sessao/mundoDaSessao'
export type { ToqueDaAutomacao } from './sessao/automacaoNaSessao'

/**
 * Sessão do mestre, lógica pura: não envia nada. Cada método devolve as
 * mensagens a enviar e o integrador (transporte + mapStore) as despacha.
 * Identidade: `clientId` é a conexão (troca a cada reconexão); `playerId` é o
 * jogador (estável, recuperável pelo `resumeToken`).
 *
 * CADA JOGADOR NO SEU MAPA. Com aventura aberta, o host serve a cada jogador a
 * cena onde está o token DELE (`sceneFor`), e não a cena aberta no editor: o
 * grupo pode se separar. Quem não tem token em cena nenhuma — e todo mundo
 * num mapa solto — continua vendo a cena aberta, como sempre.
 */

export type { LoanTerms }
export type { HostDiceRoll }

// Os dois limites do pedido de passagem moram em `protocol.ts`: o cliente do
// jogador lê os mesmos números para esperar sozinho em vez de esbarrar neles.
export { TRAVEL_REQUEST_MIN_INTERVAL_MS, TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS }

// As opções e o contrato da sessão moram em contratoDaSessao.ts; quem importa daqui segue igual.
export type { HostSession, HostSessionOptions }

export function createHostSession(options: HostSessionOptions): HostSession {
  const now = options.now ?? Date.now
  const randomId = options.randomId ?? (() => crypto.randomUUID())
  // Todo Map/Set por playerId (ou por clientId) nasce aqui com a vida dele: a
  // queda, o kick e o "esquecer" apagam a chave de todos de uma vez
  // (`disconnect`, `kick`, `forgetPlayer`). Ver net/registroDeEstado.ts.
  const porJogador = criarEstadoPorJogador()
  const porConexao = criarEstadoPorConexao()
  // Os contadores e escolhas que o resto da sessão lê e muda (`let`): ficam aqui, fora do estado.
  // Relógio das portas lembradas: sobe a cada snapshot (ver `SceneMemory.doorSeen`).
  let memorySeq = 0
  // A cena que a tela mostra (`tableSceneKey`); `null` = a tela espera.
  let tableSceneChoice: string | null = null
  let callSeq = 0
  // Sobe a cada `broadcast`: o pedido de batalha sabe se a store já mandou o recorte DE DENTRO da ação (`handleBatalha`).
  let broadcastsFeitos = 0
  // Sobe a cada troca de posse: ela entra no recorte de todo jogador.
  let ownershipRev = 0
  // Sobe quando muda algo que entra no recorte de TODOS ("Quem vê" dos pinos).
  let viewEpoch = 0
  // Alguma espera acabou DENTRO dos recortes em curso (broadcast ou volta à
  // sala: colega chegou, saiu da cena, prazo passou): quem já tinha recebido o
  // recorte ainda vê a marca, e o integrador manda outro.
  let waitsEndedInViews = false
  // ALARME PARA VÁRIAS CENAS: o alarme soando (no máximo um); `alarmShown` guarda o que cada tela mostra.
  let alarm: SceneAlarm | null = null
  // ESTADO NA SESSÃO (sessao/estadoNaSessao.ts).
  const {
    visionOverrides, visionFactors, ownership, helperLoans, players, ferrolhos, barras, pinAudiences, seenPins, secretReveals,
    loans, memories, tokenMemories, placeCounters, currentScene, lastViews, toldScene, noteSceneOf, telaDoJogador, pendingTravels,
    enteredRooms, cluebooks, colecoesByPlayer, unseenLetters, notebooks, lastNoteByScene, pausedScenes, pausedSent, pendingNotes,
    planGrants, papeisDaSessao, peeks, casasAtLastCut, pinReceived, cenarios, fichasDaTela, sentViews, patchClients, revPorConexao,
    patchMinSnapshotLength, numerosDaGente, ondasMandadas, vidaFeita, rastrosFeitos, waits, dancaNoHost, awayPlayers, lostSecretCheckCard, secretChecks, alarmShown, byClient, triggerSeen,
    hazardSeen, tableKey, tableClients, telaDaMesaEnviada, pedidosDePersonagem, pedidosDoLivro, partesPorSistema, personagensEnviados,
    criadasEnviadas, batalhaNoHost, batalhaDBTNoHost, pinRead, lastViewRejectedAt, lastResyncAt, viajouNoVeiculo,
    lastPeekAt, lastLockAnswerAt, lastMarkAt, lastTravelRequestAt, lastTravelRequestByPlayer, lastCabineCallAt, pendingLetters,
    lastLetterAt, copyChatEntry, globalChat, sceneChats, chatRestoredIds, chatPace, chatSceneSent, chatGlobalSent, imagensSent,
    sussurrosDe, sussurrosNoMestre, sussurroPace, sussurroSent, lastSignal,
    lastDoorToggleAt, lastDiceRollAt, rollDie, laserWindows, medidaWindows, medidasNoMestre, laserRecipients, laserTableOrigins,
    pendingPointActions, lastPointActionAt, destinations, lastDestinationAt, sentDestinations, pendingDoors, lastDoorRequestAt,
    pendingHides, lastHideRequestAt, pendingItems, lastItemTakeAt, pendingPurchases, lastPurchaseAt, lastLeverAt,
    pendingBarDisputes, pedidosAoNpc, lastItemGiveAt, pendingTrades, lastCoinsGiveAt, lastPisoChangeAt, lastVehicleActionAt,
    lastTokenPhotoAt, lastTokenJeitoAt, lastViewSwitchAt, lastClueShowAt, lastMapShareAt, lastRouteShowAt, lastTokenActionAt, pendingTokenActions,
    openCalls, lastCallAt, pendingSeatClaims, lastSeatClaimDeniedAt, fogoNoHost, bolhaNoHost, alavancaNoHost, alquimiaNoHost, cassinoNoHost, kenoNoHost, bingoNoHost, pachinkoNoHost, sorteioDoCassino, premioDoCassino, pescaNoHost,
    tiroNoHost, jogoDeMesaNoHost, objetosEmJogo, puzzlesAbertos, vistasDoPuzzleEnviadas, semFolegoNasPortas, pecaDoAcervo, itemParaElas,
    documentoDaBiblioteca, ultimaLeituraEm, awayNotes, lastPartySent, pendingReturns, pendingSeats, pendingExploration, myNotes,
    lastMyNotesAt, parkedMyNotes, claimedSeats, lastSeatOptionsSent, caravanAt, saidasDeMesaAEnviar, avisosDepoisDaTela,
  } = criarEstadoNaSessao({
    porJogador, options, porConexao, randomId, now,
  })

  // FICHAS, RAIOS E TRANCAS NA SESSÃO (sessao/fichasRaiosETrancasNaSessao.ts).
  const {
    loansFor, tokenRadiusIn, radiusFor, factorFor, emBatalha, trancasDe, sessionPeriod, horaDoSol, inRoomOrder, mudarBarra, radiusIn,
    barraAtiva, ferrolhoAtivo, tirarFerrolho, correrFerrolho, giveToken, expireDue, audienceOf, jogadorVePino, porNoQuemVe,
    secretRevealOf, podarFerrolhosDe, baseRadiusFor,
  } = criarFichasRaiosETrancasNaSessao({
    visionOverrides, options, visionFactors, ownership, helperLoans, now, players, randomId, ferrolhos, barras, pinAudiences,
    seenPins, secretReveals, loans,
    avancarOwnershipRev: () => {
      ownershipRev += 1
    },
    waitingIfLostLast: (...args) => waitingIfLostLast(...args),
    rememberNote: (...args) => rememberNote(...args),
    noteMessage: (...args) => noteMessage(...args),
    avancarViewEpoch: () => {
      viewEpoch += 1
    },
    lerCegosDoMundo: () => cegosDoMundo,
    lerRpgDoMundo: () => rpgDoMundo,
  })

  /**
   * CEGUEIRA: os personagens cegos do último mundo recortado. Atualiza a cada
   * snapshot (`snapshotFor`), que é por onde a mudança da ficha chega à mesa;
   * os recortes de porta e item entre dois snapshots usam o mesmo mundo.
   */
  let cegosDoMundo: ReadonlySet<string> = new Set()
  /** O EFEITO DA CONDIÇÃO NA FICHA (22/12/2026, item 31): as fichas do mesmo mundo, para o limite da visão (`tokenRadiusIn`). */
  let rpgDoMundo: RpgDoMundo | undefined

  /** Polígonos das zonas ocultas ativas (`?? []`: mapa montado fora do deserializeMap pode vir sem o campo). */
  const statusOf = (playerId: string): PlayerStatus => ((ownership[playerId]?.length ?? 0) > 0 ? 'playing' : 'waiting')

  /**
   * Memória que o jogador já tem deste mapa, sem criar. O mesmo id com outro
   * tamanho e a MESMA grade é o mapa que o mestre aumentou (ou diminuiu): a
   * memória acompanha, no mesmo lugar do mundo (`resizeExploration`), e fica
   * na mesma posição da ordem de uso. Outra grade é outro mapa: não conta.
   */
  /** PISOS NA MESMA CENA: o piso que o jogador vê neste mapa — o mesmo número que o recorte usa. */
  const pisoOf = (playerId: string, map: MapData): number => pisoDoJogador(map, playerId, ownership, loansFor(playerId))

  /** O piso da ficha neste mapa; ficha que não está nele, térreo. */
  const tokenPisoOf = (tokenId: string, map: MapData): number => {
    const token = map.tokens.find((t) => t.id === tokenId)
    return token === undefined ? 0 : pisoDe(token)
  }

  /** O mapa como o jogador o vê: só o piso dele (mapa de um piso só volta ele mesmo). */
  const floorMapOf = (playerId: string, map: MapData): MapData => mapaDoPiso(map, pisoOf(playerId, map))

  // GENTE DE FUNDO (R0.2a, net/vidaNoHost.ts): a `vida` de cada tela, só a quem a lê, com número sorteado.
  const { genteQueSegue, vidaDoJogador, avisosQueSeguem, tirarVidaPorAcertar } = criarVidaNoHost({
    byClient, patchClients, numerosDaGente, ondasMandadas, vidaFeita, secretReveals, floorMapOf, pisoOf, agora: now,
    fichasDe: (playerId) => ownership[playerId] ?? [],
    sorte: options.sorteDaGente ?? Math.random,
  })
  // RASTROS (net/rastrosNoHost.ts): as marcas no chão de cada tela, só a quem as lê e só as que ela vê.
  const { rastrosQueSeguem, rastrosDoJogador } = criarRastrosNoHost({
    byClient, patchClients, rastrosFeitos, secretReveals, floorMapOf, pisoOf, agora: now,
  })
  /** A última tela da mesa: o trem e o raio só mostram na TV o que cai na vista dela. */
  let vistaDaMesa: VistaNaMesa | null = null
  const guardarVistaDaMesa: typeof guardarVistaDoTrem = (scene, view, piso) => {
    vistaDaMesa = scene === null || view === null ? null : { mapId: scene.map.id, piso, vista: { vision: view.vision, covered: [...view.concealed, ...view.roofs] } }
    guardarVistaDoTrem(scene, view, piso)
  }
  // TREM (sessao/trensNaSessao.ts): os vagões que cada tela mostra, cortados pela última vista dela.
  const { metodosDoTrem, handleTrem, tremParaElas, guardarVista, guardarVistaDaMesa: guardarVistaDoTrem, tremNaEntrada, presaNoTrem, entraPeloPasso } = criarTrensNaSessao({
    byClient, tableClients, statusOf, ownership, awayPlayers, secretReveals, floorMapOf, pisoOf, emBatalha, now,
    telas: porConexao.registrar('conexao', new Map()), telasDeBaixo: porConexao.registrar('conexao', new Map()), dentros: porConexao.registrar('conexao', new Map()), vistas: porJogador.registrar('conexao', new Map()), pedidos: porJogador.registrar('kick', new Map()),
    sorte: options.sorteDaGente ?? Math.random,
    // Declaradas mais abaixo: entram por uma seta (só rodam depois de a sessão montar).
    sceneFor: (...args) => sceneFor(...args),
    inPausedScene: (...args) => inPausedScene(...args),
    chaoDeQuemChega: (...args) => chaoDeQuemChega(...args), backgroundSceneId: (...args) => backgroundSceneId(...args),
    seenOnArrival: (...args) => seenOnArrival(...args), casaNoPino: (...args) => casaNoPino(...args),
    viajar: (playerId, clientId, travel, world) => transferResult(playerId, clientId, players.get(playerId)?.name ?? '', travel, world),
  })
  const avisosERastrosQueSeguem = (playerId: string, scene: HostScene) => ({ ...avisosQueSeguem(playerId, scene), ...rastrosQueSeguem(playerId, scene) })

  // PLANTA LEMBRADA: a aba de outro andar mostra o que ele viu lá (sessao/plantaLembradaNaSessao.ts).
  const { verAVoltaDaMesa, voltouComAMesa, plantaEmDia, guardarPlanta, levarPlanta, vistaDoAndar } = criarPlantaLembradaNaSessao({
    casasAtLastCut, pinAudiences, enteredRooms, mesaGuardada: pendingExploration.size > 0,
  })

  // MEMÓRIA: o que cada jogador e cada ficha lembram de cada cena (sessao/memoriaNaSessao.ts).
  const {
    existingMemory, rememberedPlaces, memoryFor, esquecerForaDoChao, esquecerSalasQueAbriram, inheritFromTokens,
    recordTokenMemories, nextPlaceId, giftMemoryFor,
  } = criarMemoriaNaSessao({
    ownership, memories, tokenMemories, placeCounters, secretReveals, loansFor, pisoOf, tokenPisoOf, floorMapOf, levarPlanta,
    // Declarada mais abaixo: entra por uma seta (só roda depois de a sessão montar).
    ownsTokenIn: (...args) => ownsTokenIn(...args),
  })

  // NÉVOA DO GRUPO (sessao/nevoaDoGrupoNaSessao.ts): o que o grupo abriu na ausência de quem volta, e o reinício da névoa.
  const nevoaDoGrupo = criarNevoaDoGrupoNaSessao({
    options, now, players, ownership, memories, tokenMemories, pendingExploration, claimedSeats, lastViews, telaDaMesaEnviada,
    secretReveals, loansFor, pisoOf, floorMapOf,
    // Declaradas mais abaixo: entram por uma seta (só rodam depois de a sessão montar).
    sceneFor: (...args) => sceneFor(...args),
    forgetSentView: (...args) => forgetSentView(...args),
    dropPlanGrants: (...args) => dropPlanGrants(...args),
  })

  // A VISTA DO JOGADOR (net/vistaDoPredioNoHost.ts): retrato, fundo da cena e olhar para baixo, só quando muda.
  const vistasEnviadas = porJogador.registrar('conexao', new Map<string, string>())
  const { vistaDoPredioPara } = criarVistaDoPredioNoHost({ enviadas: vistasEnviadas, existingMemory, ownership, secretReveals, comporRetrato: options.comporRetrato })
  // A VIAGEM (net/viagemNoHost.ts): o que a cena de dentro sente enquanto o veículo anda, só a quem está nela.
  const viagensEnviadas = porJogador.registrar('conexao', new Map<string, string>())
  const { viagemPara } = criarViagemNoHost(viagensEnviadas)

  // PRELÚDIO NA SESSÃO (sessao/preludioNaSessao.ts): uma regra só para o que é de um verbete. Antes de todo recorte.
  const { leitorPara, leitorDaMesa, pinoPara, preludioEscondeDe, pistaComoElaLe, limparCaderno, preludioNaEntrada, syncPreludio } = criarPreludioNaSessao({
    options, players, byClient, statusOf, cluebooks, enviados: porJogador.registrar('conexao', new Map()),
  })

  // VISTA E CADERNO NA SESSÃO (sessao/vistaECadernoNaSessao.ts).
  const {
    rememberNote, noteMessage, ownsTokenIn, sceneFor, elsewhereFor, viewInputsFor, ocupadasKey, roomTextCardsFor, floorsFor,
    planRevealedFor, isOtherPlayersToken, notebookMessage, rememberClue, backgroundSceneId, tellScene, inPausedScene,
    markUnseenLetter, sceneOfOwnToken, viewFor, rememberPiece, colecoesMessage, takeUnseenLetters, pausedUpdate, pendingNoteFor,
    dropPlanGrants, carriedAway, viewUnchanged, arrivalNote, onlyYouMessage,
  } = criarVistaECadernoNaSessao({
    leitorPara, ownership, currentScene, existingMemory, tokenRadiusIn, pinAudiences, loansFor, radiusFor, lastViews, toldScene, noteSceneOf,
    seenPins, telaDoJogador, pendingTravels, enteredRooms, cluebooks, randomId, now, memories, colecoesByPlayer, unseenLetters,
    statusOf, notebooks, lastNoteByScene, pausedScenes, pausedSent, pendingNotes, planGrants, vistaDoAndar, genteQueSegue,
    avisosQueSeguem: avisosERastrosQueSeguem,
    lerViewEpoch: () => viewEpoch,
    formasDoMapa: (...args) => formasDoMapa(...args),
    pastilhasDoMapa: (...args) => pastilhasDoMapa(...args),
    aurasDoMapa: (...args) => aurasDoMapa(...args),
    ocupadasPorOutros: (...args) => ocupadasPorOutros(...args),
    snapshotFor: (...args) => snapshotFor(...args),
  })

  const { comATela, naMesa: avistamentoNaMesa } = criarAvistamentoNaSessao({ existingMemory, ownership, secretReveals, telaDoJogador })

  // RECORTE: o snapshot de cada jogador, o patch contra a última tela e o cache do que já saiu (sessao/recorteNaSessao.ts).
  const {
    formasDoMapa, pastilhasDoMapa, aurasDoMapa, snapshotFor, forgetSentView, barrasDoMapa, resendView, seedSentView, emPedacos,
    telasPorCompletar, telaDela, chaoDaVisaoDe,
  } = criarRecorteNaSessao({
    leitorPara, options, now, players, ownership, papeisDaSessao, peeks, enteredRooms, casasAtLastCut, seenPins, pinAudiences,
    secretReveals, pinReceived, cenarios, fichasDaTela, telaDoJogador, lastViews, comATela, cassinoNoHost, sentViews, patchClients,
    patchMinSnapshotLength, factorFor, radiusFor, loansFor, emBatalha, trancasDe, sessionPeriod, horaDoSol, tokenRadiusIn, nevoaDoGrupo,
    pisoOf, floorMapOf, existingMemory, rememberedPlaces, memoryFor, esquecerForaDoChao, esquecerSalasQueAbriram,
    inheritFromTokens, recordTokenMemories, sceneFor, elsewhereFor, viewInputsFor, ocupadasKey, roomTextCardsFor,
    floorsFor, planRevealedFor, isOtherPlayersToken, vidaDoJogador, guardarVista, rastrosDoJogador, vistaDoPredioPara, viagemPara, revPorConexao,
    // Declaradas mais abaixo: entram por uma seta (só rodam depois de a sessão montar).
    waitingTokenIds: (...args) => waitingTokenIds(...args),
    settleWait: (...args) => settleWait(...args),
    meusPersonagensDe: (...args) => meusPersonagensDe(...args),
    fichasDoPersonagem: (...args) => fichasDoPersonagem(...args),
    ocupadasPorOutros: (...args) => ocupadasPorOutros(...args),
    lerMemorySeq: () => memorySeq,
    definirMemorySeq: (valor) => {
      memorySeq = valor
    },
    lerOwnershipRev: () => ownershipRev,
    definirCegosDoMundo: (valor) => {
      cegosDoMundo = valor
    },
    definirRpgDoMundo: (valor) => {
      rpgDoMundo = valor
    },
  })

  // ESPERAS E MESA NA SESSÃO (sessao/esperasEMesaNaSessao.ts).
  const {
    waitingIfLostLast, waitingTokenIds, settleWait, reply, awayMessage, occupantsSeenBy, waitStateOf, withPendingSecretChecks,
    syncAlarms, uniqueName, handleTableJoin, handleSecretCheckAnswer, handleWaitSet, handleWaitClear, comDesfechoDaDanca,
    tableView, hazardEntriesIn, triggerEntriesIn, trimSecretChecks, closeSecretCheckFor,
  } = criarEsperasEMesaNaSessao({
    leitorDaMesa, ownership, waits, players, now, randomId, rememberNote, notebookMessage, notebooks, rememberClue, dancaNoHost, pendingTravels,
    awayPlayers, statusOf, noteSceneOf, lastViews, telaDoJogador, avistamentoNaMesa, toldScene, lostSecretCheckCard, forgetSentView, secretChecks,
    inRoomOrder, alarmShown, byClient, sceneFor, loansFor, tokenRadiusIn, existingMemory, aurasDoMapa, pinAudiences, barrasDoMapa,
    formasDoMapa, pastilhasDoMapa, triggerSeen, hazardSeen, options, tableKey, tableClients, revPorConexao, guardarVistaDaMesa, tremNaEntrada,
    marcarWaitsEndedInViews: () => {
      waitsEndedInViews = true
    },
    avancarViewEpoch: () => {
      viewEpoch += 1
    },
    lerAlarm: () => alarm,
    lerTableSceneChoice: () => tableSceneChoice,
  })

  // PERSONAGENS E BATALHA: a ficha de personagem do jogador (criar, editar, ajustar, imagem), (sessao/personagensNaSessao.ts).
  const {
    meusPersonagensDe, fichasDoPersonagem, personagensUpdate, criadasUpdate, conexaoNaBatalha, conexaoNaBatalhaDBT,
    autoriaDosItens, personagensDeJogador, npcDoMestre, handlePersonagemCriar, handlePersonagemEditar,
    handlePersonagemImagem, handlePersonagemAjustar, handleLivroPedir, handleMiraDaBatalha, handleBatalha,
    handleBatalhaDBT, conexoesNaBatalha, syncPersonagens, conexoesNaBatalhaDBT,
  } = criarPersonagensNaSessao({
    options, now, randomId, players, byClient, ownership, pedidosDePersonagem, pedidosDoLivro, partesPorSistema,
    personagensEnviados, criadasEnviadas, loans, helperLoans, batalhaNoHost, batalhaDBTNoHost, lerBroadcastsFeitos: () => broadcastsFeitos,
    fichasDaTela, telaDoJogador, emBatalha, statusOf, sceneFor, backgroundSceneId, reply,
  })

  /**
   * LEITURA DA PISTA: só conta pino que o host já mandou COM o texto a este
   * jogador (`pinReceived`). Id inventado, pino no escuro ou "só de perto"
   * visto de longe morrem em silêncio — responder "recusado" só ensinaria
   * quais ids existem. Nada volta ao jogador.
   */
  function handlePinRead(clientId: string, msg: PinReadMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const receivedBy = pinReceived.get(msg.pinId)
    if (receivedBy === undefined || !receivedBy.has(playerId)) return { outbound: [] }
    addToSet(pinRead, msg.pinId, playerId)
    return { outbound: [] }
  }

  /**
   * "!" CENÁRIO (P4): o jogador fechou a revelação. Só conta "!" que a mesa
   * leu para ele ou que saiu COM o texto no último recorte da cena onde ele
   * está; id inventado morre em silêncio. Nada volta ao jogador.
   */
  function handleCenarioLido(clientId: string, msg: CenarioLidoMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (!cenarios.tem(msg.pinId, playerId)) {
      const scene = sceneFor(playerId, world)
      const seen = seenPins.get(playerId)
      const pin = scene === null || seen === undefined || seen.mapId !== scene.map.id ? undefined : seen.pins.find((p) => p.id === msg.pinId)
      if (pin === undefined || pin.kind !== 'exclamacao' || pin.description.trim() === '') return { outbound: [] }
    }
    // Lido, o "Ao chegar" para de abrir sozinho e o "só quando eu mandar" segue com o texto: o recorte muda.
    if (!cenarios.tem(msg.pinId, playerId)) viewEpoch += 1
    cenarios.leu(msg.pinId, playerId, now())
    return { outbound: [] }
  }

  /**
   * O jogador descartou um `patch` cuja `base` não era a tela dele (mensagem
   * perdida na fila do transporte) e pede a inteira. Mais de um pedido por
   * `VIEW_RESYNC_MIN_INTERVAL_MS` morre em silêncio: a tela inteira é o
   * recorte mais caro do host.
   */
  /**
   * TELA RECUSADA: a tela do jogador descartou o snapshot por `msg.campo` (só o
   * nome, da lista do protocolo). Nada a mandar a ele (a tela inteira de novo
   * traria o mesmo campo); o mestre fica sabendo, uma vez por janela.
   */
  function handleViewRejected(clientId: string, msg: ViewRejectedMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const at = now()
    const last = lastViewRejectedAt.get(playerId)
    if (last !== undefined && at - last < VIEW_REJECTED_MIN_INTERVAL_MS) return { outbound: [] }
    lastViewRejectedAt.set(playerId, at)
    return { outbound: [], telaRecusada: { playerName: players.get(playerId)?.name ?? '', campo: msg.campo } }
  }

  function handleResync(clientId: string, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const at = now()
    const last = lastResyncAt.get(playerId)
    if (last !== undefined && at - last < VIEW_RESYNC_MIN_INTERVAL_MS) return { outbound: [] }
    lastResyncAt.set(playerId, at)
    sentViews.delete(clientId)
    return resendView(clientId, playerId, world)
  }

  // CHEGADAS: a bordo, a comitiva, a resposta do mestre, o Volto já, a marca e a espiada (sessao/chegadasNaSessao.ts).
  const {
    doPisoDe, onBoardTokens, transferResult, handlePeek, handlePinAnswer, handleMarkPlace, handleAway, withEntourage,
    loanedFollowers, carriedAlong, cenaDasDonas, carriedSeats, withPlannedEntourage, withoutCarriedInEntourage, chaoDeQuemChega,
    seenOnArrival, casaNoPino, casaSemPino, pousoDe,
  } = criarChegadasNaSessao({
    now, randomId, players, byClient, ownership, currentScene, viajouNoVeiculo, pendingTravels, awayPlayers,
    lastPeekAt, lastLockAnswerAt, lastMarkAt, pinAudiences, secretReveals, lastViews, loansFor, mudarBarra, radiusIn,
    tokenRadiusIn, statusOf, tokenPisoOf, existingMemory, memoryFor, sceneFor, tellScene, inPausedScene,
    backgroundSceneId, forgetSentView, reply, awayMessage,
  })

  // VIAGENS: o pedido de passagem pelo pino e a chamada da cabine (sessao/viagensNaSessao.ts).
  const {
    ocupadasPorOutros, validTravel, handleTravelRequest, handleCabineCall,
  } = criarViagensNaSessao({
    now, randomId, players, byClient, ownership, pendingTravels, awayPlayers, lastTravelRequestAt,
    lastTravelRequestByPlayer, lastCabineCallAt, pinAudiences, secretReveals, loansFor, barraAtiva, tokenRadiusIn,
    statusOf, memoryFor, sceneFor, inPausedScene, reply, doPisoDe, onBoardTokens, transferResult, chaoDeQuemChega,
  })


  // NARRAÇÃO NA TELA (sessao/narracaoNaSessao.ts): em quantas telas a fala do Narrador subiu. Antes do sussurro e do chat.
  const narracao = criarNarracaoNaSessao({ byClient, players })

  // MESA AO VIVO (sessao/mesaAoVivoNaSessao.ts): puxar a tela e o sussurro. Antes do chat, que leva a história do sussurro.
  const { metodosDaMesaAoVivo, handleSussurro, historiaDoSussurro, sussurrosDoMestre, sussurrarImagemAoMestre } = criarMesaAoVivoNaSessao({
    byClient, players, statusOf, sceneFor, now, randomId, reply, sussurrosDe, sussurrosNoMestre, sussurroPace, sussurroSent, narracao,
  })

  // CORREIO E CHAT (sessao/correioEChatNaSessao.ts).
  const {
    handleLetterPeers,
    handleLetterSend,
    chatSceneUpdate,
    syncChatScenes,
    chatGlobalUpdate,
    syncChatGlobal,
    handleChatSend,
    masterChatSend,
    masterChatDelete,
    masterChat,
    metodosDoCorreio,
    metodosDaImagem,
  } = criarCorreioEChatNaSessao({
    now,
    randomId,
    players,
    byClient,
    notebooks,
    pendingLetters,
    lastLetterAt,
    copyChatEntry,
    globalChat,
    sceneChats,
    chatRestoredIds,
    chatPace,
    chatSceneSent,
    chatGlobalSent,
    imagensSent,
    statusOf,
    sceneFor,
    noteMessage,
    notebookMessage,
    markUnseenLetter,
    rememberNote,
    reply,
    historiaDoSussurro,
    sussurrosDoMestre,
    sussurrarImagemAoMestre,
    narracao,
  })

  // SINAIS: o sinal, a espiada pela porta, o dado, o destino, o laser, a medida e a ação no ponto (sessao/sinaisNaSessao.ts).
  const {
    pruneDestinations, destinationUpdateFor, forgetPointActionsOf, laserColorOf, corParaColegas, handleSignal, handleDestination,
    handleDoorPeek, handlePlayerLaser, handleMedidaDoJogador, handlePointAction, handleDiceRoll, newDiceRoll,
    diceOutbound, apagarMedidaNoMestre, destinationUpdates,
  } = criarSinaisNaSessao({
    now, randomId, players, byClient, ownership, lastSignal, lastDoorToggleAt, lastDiceRollAt, rollDie, laserWindows,
    medidaWindows, medidasNoMestre, laserRecipients, laserTableOrigins, peeks, pinAudiences,
    pendingPointActions, lastPointActionAt, destinations, lastDestinationAt, sentDestinations, secretReveals,
    loansFor, emBatalha, tokenRadiusIn, statusOf, pisoOf, floorMapOf, existingMemory, memoryFor, sceneFor, reply,
  })

  // FURTIVIDADE: a pedra e a lanterna da jogadora, conferidas aqui (sessao/furtividadeNaSessao.ts).
  const { handleFurtividade, telaAoAvisar } = criarFurtividadeNaSessao({
    now, acoes: () => options.furtividade, players, byClient, ownership, pinAudiences, secretReveals, loansFor, statusOf,
    tokenRadiusIn, memoryFor, sceneFor, inPausedScene, reply, handleResync,
  })

  // MOVIMENTO: o token.move, o veículo dirigido, quem fica para trás e o desistir do pedido (sessao/movimentoNaSessao.ts).
  const {
    dropPendingTravel, objetoNaTela, handleMove, handleTravelCancel, dropFrozenTravels,
  } = criarMovimentoNaSessao({
    options, players, byClient, ownership, pendingTravels, awayPlayers, telaDoJogador, emBatalha, tokenPisoOf,
    existingMemory, sceneFor, inPausedScene, presaNoTrem, entraPeloPasso, backgroundSceneId, reply, occupantsSeenBy, secretReveals, validTravel, lastViews, forgetSentView,
    chaoDeQuemChega,
  })

  // CANHÃO QUE ATIRA (sessao/canhaoNaSessao.ts): o tiro cortado pela luz de cada jogadora, e a jogadora que pega, atira e larga.
  const { metodosDoCanhao, handleCanhao, comOsCanhoes, maosPorJogador, esvaziarCanhoes } = criarCanhaoNaSessao({
    byClient, statusOf, sceneFor, existingMemory, ownership, secretReveals, chaoDeQuemChega, now, randomId, inPausedScene, objetoNaTela, reply, telaDoJogador,
    acoes: () => options.canhao, nomeDe: (playerId) => players.get(playerId)?.name ?? '', tiroNaVez: vezNoCanhao(options),
    backgroundSceneId, autoriaDosItens,
  })
  porJogador.registrar('conexao', maosPorJogador)
  // O VOLANTE (sessao/volanteNaSessao.ts): quem dirige o veículo, quem pede, quem passa e quem larga.
  const { metodosDoVolante, handleVolante, comOVolante, volantePorJogador, memoriaDoVolante, esvaziarVolante, pedidosAbertosDoVolante } = criarVolanteNaSessao({
    players, byClient, ownership, awayPlayers, statusOf, sceneFor, inPausedScene, chaoDeQuemChega, seenOnArrival, backgroundSceneId, pousoDe, telaDoJogador, currentScene, tellScene, now, randomId, reply,
    saiuDaOrdem: (scene, tokenId) => Object.hasOwn(options.ponteDaBatalha?.cena(tableSceneKey(scene))?.foraDoMapa ?? {}, tokenId),
    esquecerTela: (playerId) => {
      forgetSentView(playerId)
      lastViews.delete(playerId)
    },
  })
  porJogador.registrar('conexao', volantePorJogador)
  porJogador.registrar('jogador', memoriaDoVolante)

  // AUTOMAÇÃO DOS ACIONÁVEIS (fatia e): a lista decide o toque do jogador, com a trava por acionável (sessao/automacaoNaSessao.ts).
  const { tocarNaLista } = criarAutomacaoNaSessao({ now, estadosDoMundo: () => options.getEstadosDoMundo?.() ?? [] })

  // PORTAS E PINOS: a porta, a chave, o ferrolho, a barra, esconder-se, pegar, comprar e a alavanca (sessao/portasEPinosNaSessao.ts).
  const {
    esperaDaJanela, darDevagar, backgroundSceneName, doorSeenBy, handleDoorToggle, handleDoorRequest,
    handleHideRequest, handleDoorUseKey, handleDoorBar, handlePinBar, handlePinTake, handlePinBuy, handlePinLever, handleObjetoAcionar,
    handleBalcaoFalar, handleBalcaoVender, ofertasDeNovo, noCaixaDaLoja, memoriaDoBalcao, loja, findPendingItem, takeResult, findPendingPurchase, findPendingDoor, doorAnswer, findPendingHide, hideableTokenOf,
  } = criarPortasEPinosNaSessao({
    now, randomId, players, byClient, ownership, lastDoorToggleAt, pendingDoors, lastDoorRequestAt, pendingHides,
    lastHideRequestAt, pendingItems, lastItemTakeAt, pendingPurchases, lastPurchaseAt, lastLeverAt, pinAudiences,
    loans, helperLoans, pendingBarDisputes, loansFor, ferrolhoAtivo, tirarFerrolho, correrFerrolho, mudarBarra,
    barraAtiva, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply, tocarNaLista, itemParaElas,
    leitorPara, telaDoJogador, diaDoMapa: () => options.getDiaDoMapa?.(), newDiceRoll, diceOutbound,
    periodoAqui: (map) => horaDaCena(map, sessionPeriod()), acervo: () => options.acervoDaMochila?.() ?? ACERVO_DA_VAGA,
  })
  porJogador.registrar('jogador', memoriaDoBalcao.ultimoPedido)
  porJogador.registrar('jogador', memoriaDoBalcao.atendidos)
  porJogador.registrar('conexao', loja.lojaPorConexao)
  porJogador.registrar('jogador', loja.lojaPorJogador)
  // OS PINOS NOVOS (sessao/pinosNaSessao.ts): o toque, chegar perto, achar e o que cada frase mostra a quem.
  const { handlePinos, pistaComoToque, metodosDosPinos, pinosPorJogador, lidoNaTv } = criarPinosNaSessao({ now, randomId, byClient, players, ownership, sceneFor, inPausedScene, backgroundSceneId,
    seenPins, tableClients, lerVistaDaMesa: () => vistaDaMesa, rememberClue, itemParaElas, rememberPiece, pinoPara, preludioEscondeDe, jogando: (id) => players.has(id) && statusOf(id) === 'playing', acervo: () => options.acervoDaMochila?.() ?? ACERVO_DA_VAGA, leiturasDe: (id) => cenarios.doJogador(id),
  })
  porJogador.registrar('jogador', pinosPorJogador)

  // TROCAS: dar item e moedas, a troca entre jogadores, a mochila e o NPC (sessao/trocasNaSessao.ts). Depois das portas.
  const {
    forgetTradesOf, handleItemGive, handleCoinsGive, handleTradeAnswer, handleTradeCounter, handleMochila,
    handleTroca, conferirTrocaComNpc, respostaDaTroca, npcNaCena, alvosDaEntrega, mudancaDaEntrega, avisosDaEntrega,
    hiddenFromPlayer, askText, tradeTokenNow, closeTradeWith, tradeUpdateOf,
  } = criarTrocasNaSessao({
    options, randomId, players, byClient, ownership, pedidosAoNpc, lastItemGiveAt, pendingTrades, lastCoinsGiveAt,
    chaoDeQuemChega, loansFor, emBatalha, tokenRadiusIn, statusOf, memoryFor, sceneFor, isOtherPlayersToken, backgroundSceneId, reply,
    esperaDaJanela, darDevagar, backgroundSceneName, fichasDoPersonagem, autoriaDosItens, itemParaElas,
  })

  // FICHA: piso, veículo, editar, aura, acender e usar item (sessao/fichaNaSessao.ts).
  const {
    handleTokenEdit, handleTokenAura, handleTokenJeito, handleItemAcender, handleItemUsar, handleTokenPiso, handleVehicleBoard,
    handleVehicleLeave,
  } = criarFichaNaSessao({
    options, now, players, byClient, ownership, awayPlayers, lastPisoChangeAt, lastVehicleActionAt, lastTokenPhotoAt, lastTokenJeitoAt,
    pinAudiences, loans, helperLoans, lastViews, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor,
    inPausedScene, backgroundSceneId, resendView, reply, fichasDoPersonagem, personagensDeJogador, npcDoMestre,
    autoriaDosItens, masterChatSend, chaoDeQuemChega, pousoDe,
  })

  // PISTAS, MAPAS E VISTA (sessao/pistasEMapasNaSessao.ts). Depois do correio: usa o chatSceneUpdate.
  const {
    handleClueRead,
    handleCluePeers,
    handleClueShow,
    handleViewSwitch,
    giveMap,
    handleMapShare,
    handleRouteShow,
  } = criarPistasEMapasNaSessao({
    pistaComoElaLe, secretReveals,
    chaoDaVisaoDe,
    now,
    players,
    byClient,
    ownership,
    currentScene,
    lastViewSwitchAt,
    cluebooks,
    seenPins,
    lastClueShowAt,
    lastMapShareAt,
    lastRouteShowAt,
    lastViews,
    revPorConexao,
    seedSentView,
    emPedacos,
    loansFor,
    statusOf,
    pisoOf,
    floorMapOf,
    existingMemory,
    memoryFor,
    sceneFor,
    sceneOfOwnToken,
    viewFor,
    rememberClue,
    rememberPiece,
    forgetSentView,
    reply,
    dropPendingTravel,
    corParaColegas,
    chatSceneUpdate,
  })

  // CHAMADAS E PEDIDOS NA SESSÃO (sessao/chamadasEPedidosNaSessao.ts).
  const {
    forgetTravelsOf, handleCallRaise, handleCallLower, handleSeatClaim, handleTokenAction, masterCallOf, findOpenCall,
    tokenTargetOf, findPendingTokenAction, tokenActionNotices, findPendingTravel, companionsOf, findPendingBarDispute,
    distanceToPinNow, refuseMalformed,
  } = criarChamadasEPedidosNaSessao({
    pendingTravels, sceneFor, ownership, byClient, reply, players, statusOf, now, lastTokenActionAt, pendingTokenActions,
    memoryFor, tokenRadiusIn, pinAudiences, randomId, pendingBarDisputes, lastTravelRequestByPlayer, lastPeekAt,
    lastTravelRequestAt, validTravel, doPisoDe, openCalls, lastCallAt, pendingSeatClaims, lastSeatClaimDeniedAt,
    avancarCallSeq: () => {
      callSeq += 1
    },
    lerCallSeq: () => callSeq,
    seatClaimReply: (...args) => seatClaimReply(...args),
    seatOptionsFor: (...args) => seatOptionsFor(...args),
  })

  // OS MINIJOGOS (sessao/minijogosNaSessao.ts): o pedido e as jogadas do jogador e os convites do mestre.
  const {
    handleDanca,
    handleFogo,
    handleBolha,
    handleAlavanca,
    handleAlquimia,
    cassinoNaSessao,
    handlePesca,
    handleJogoDeMesa,
    cenaDaMesa,
    handleTiro,
    metodosDosConvites,
    metodosDoTiro,
  } = criarMinijogosNaSessao({
    players,
    byClient,
    ownership,
    pinAudiences,
    dancaNoHost,
    fogoNoHost,
    bolhaNoHost,
    alavancaNoHost,
    alquimiaNoHost,
    cassinoNoHost,
    kenoNoHost,
    bingoNoHost,
    pachinkoNoHost,
    sorteioDoCassino,
    premioDoCassino,
    randomId,
    telaDoJogador,
    avancarViewEpoch: () => {
      viewEpoch += 1
    },
    pescaNoHost,
    tiroNoHost,
    jogoDeMesaNoHost,
    emBatalha,
    pecaDoAcervo,
    autoriaDosItens,
    loansFor,
    tokenRadiusIn,
    statusOf,
    memoryFor,
    sceneFor,
    inPausedScene,
    backgroundSceneId,
    reply,
    inRoomOrder,
  })

  // O QUE SE COLHE AQUI (sessao/colheitaNaSessao.ts): o objeto só dá o que o mestre pôs na lista.
  const handleColheita = criarColheitaNaSessao({
    players, byClient, ownership, pinAudiences, chaoDeQuemChega, emBatalha, autoriaDosItens, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply,
    diaDoMapa: () => options.getDiaDoMapa?.(), randomId, itemParaElas,
  })

  // A GRADE, A JAULA E O PORTÃO (sessao/passagemNaSessao.ts): a mão da jogadora na peça que o mestre deixou mover.
  const handlePassagem = criarPassagemNaSessao({ players, byClient, ownership, pinAudiences, chaoDeQuemChega, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply })

  // O QUADRO DE INVESTIGAÇÃO, O EXTINTOR E O PÓRTICO COM METAL (sessao/pecasDeUsoNaSessao.ts).
  const { handlePecaDeUso, syncPecasDeUso } = criarPecasDeUsoNaSessao({
    players, byClient, ownership, pinAudiences, chaoDeQuemChega, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply,
    options, now, randomId, telaDoJogador, quadrosPorConexao: porJogador.registrar('conexao', new Map()),
  })

  // OBJETO, PUZZLE E DOCUMENTO (sessao/puzzlesNaSessao.ts).
  const {
    handleObjeto,
    syncPuzzles,
    handlePuzzle,
    verAsBatalhasDe,
    puzzleNaVolta,
    handleDocumento,
    metodosDosPuzzles,
  } = criarPuzzlesNaSessao({
    recadoDoMestre: (playerId, texto) => {
      const { outbound, sent } = metodosDaMesaAoVivo.masterSussurro(playerId, texto)
      const id = sent ? sussurrosDoMestre().at(-1)?.id : undefined
      const desfazer = () => {
        if (id !== undefined) metodosDaMesaAoVivo.masterSussurroDelete(id)
      }
      return { outbound, desfazer }
    },
    options,
    now,
    randomId,
    players,
    byClient,
    ownership,
    awayPlayers,
    objetosEmJogo,
    puzzlesAbertos,
    vistasDoPuzzleEnviadas,
    semFolegoNasPortas,
    pecaDoAcervo,
    itemParaElas,
    papeisDaSessao,
    documentoDaBiblioteca,
    ultimaLeituraEm,
    pinAudiences,
    secretReveals,
    loansFor,
    emBatalha,
    tokenRadiusIn,
    statusOf,
    tokenPisoOf,
    memoryFor,
    sceneFor,
    inPausedScene,
    backgroundSceneId,
    reply,
    objetoNaTela,
    doorSeenBy,
    fichasDoPersonagem,
  })

  // ENTRADA: os assentos, o join (com nome ou com conta), as anotações guardadas, o esquecer e a fusão de jogadores (sessao/entradaNaSessao.ts).
  const {
    seatClaimReply, seatOptionsFor, handleJoin, handleMyNotesSet, handleAccountJoin, seatOptionsIfChanged,
    findSeatClaim, endLoansOf, loansReturnedField, forgetPlayer, returnStillValid, mergeInto, entryOutbound,
    inheritPlayerMemories, clampRadius, buildSavedSeats, seatedPlayers, seatNameOf, namesOf,
  } = criarEntradaNaSessao({
    limparCaderno, preludioNaEntrada, tremNaEntrada, options, now, randomId, porJogador, players, byClient, ownership, memories, currentScene, awayPlayers,
    personagensEnviados, criadasEnviadas, visionOverrides, notebooks, awayNotes, cluebooks, pinAudiences,
    tableClients, pausedSent, lastPartySent, pendingReturns, loans, pendingSeats, pendingExploration, myNotes,
    lastMyNotesAt, parkedMyNotes, vistasEnviadas, viagensEnviadas, claimedSeats, helperLoans, pendingLetters, chatSceneSent, chatGlobalSent, imagensSent, sussurroSent,
    sentDestinations, pendingSeatClaims, lastSeatOptionsSent, secretReveals, pinReceived, pinRead, cenarios,
    secretChecks, dancaNoHost, fogoNoHost, bolhaNoHost, alavancaNoHost, alquimiaNoHost, cassinoNaSessao, loja, pescaNoHost, tiroNoHost, jogoDeMesaNoHost,
    batalhaNoHost, batalhaDBTNoHost, lostSecretCheckCard, sentViews, patchClients, revPorConexao,
    avancarOwnershipRev: () => {
      ownershipRev += 1
    },
    avancarViewEpoch: () => {
      viewEpoch += 1
    },
    waits,
    lerWaitsEndedInViews: () => waitsEndedInViews,
    zerarWaitsEndedInViews: () => {
      waitsEndedInViews = false
    },
    statusOf, nextPlaceId, viewFor, colecoesMessage, notebookMessage, takeUnseenLetters,
    pausedUpdate, pendingNoteFor, dropPlanGrants, seedSentView, emPedacos, forgetSentView, waitStateOf, reply, awayMessage,
    waitingIfLostLast, withPendingSecretChecks, syncAlarms, uniqueName, handleTableJoin, personagensUpdate,
    criadasUpdate, conexaoNaBatalha, conexaoNaBatalhaDBT, chatSceneUpdate, chatGlobalUpdate, pruneDestinations,
    destinationUpdateFor, forgetPointActionsOf, forgetTradesOf, forgetTravelsOf, puzzleNaVolta,
    voltouComAMesa, plantaEmDia, guardarPlanta, levarPlanta, nevoaDoGrupo,
  })

  // ROTA NA SESSÃO (sessao/rotaNaSessao.ts).
  const {
    routeMessage,
  } = criarRotaNaSessao({
    handleCasaBater: criarCasasNaSessao({ players, byClient, ownership, pinAudiences, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, esperaDaJanela, ultimaBatida: porJogador.registrar('jogador', new Map()) }),
    handleJoin, handleMove, byClient, tableClients, revPorConexao, resendView, reply, handleResync, handleViewRejected, patchClients, handleSignal, handleDestination,
    handleDoorToggle, handleDoorRequest, handleHideRequest, handleDoorUseKey, handleDoorPeek, handleDoorBar, handlePinBar,
    handleTokenEdit, handleTokenAura, handleItemAcender, handleItemUsar, handlePersonagemCriar, handlePersonagemEditar,
    handlePersonagemImagem, handlePersonagemAjustar, handleLivroPedir, handleTravelRequest, handlePeek, handleTravelCancel,
    handleCabineCall, handlePlayerLaser, handleMedidaDoJogador, handleMiraDaBatalha, handleBatalha, handleBatalhaDBT,
    handleClueRead: (clientId, msg, world) => pistaComoToque(clientId, msg.pinId, world) ?? handleClueRead(clientId, msg, world), handleCluePeers, handleClueShow, handlePinTake, handlePinBuy, handleBalcaoFalar, handleBalcaoVender, handleItemGive, handleCoinsGive,
    handleTradeAnswer, handleTradeCounter, handleCallRaise, handleMyNotesSet, handleCallLower, handlePointAction, handleDiceRoll,
    handlePinLever, handleObjetoAcionar, handleSeatClaim, handlePinRead, handleCenarioLido, handleSecretCheckAnswer, handleViewSwitch, handleMapShare,
    handlePinAnswer, handleMarkPlace, handleTokenAction, handleWaitSet, handleWaitClear, handleAway, handleRouteShow,
    handleLetterPeers, handleLetterSend, handleTokenPiso, handleVehicleBoard, handleVehicleLeave, handleTrem, handleChatSend, handleDanca,
    handleFogo, handleBolha, handleAlavanca, handleAlquimia, cassinoNaSessao, handlePesca, handleObjeto, handleColheita, handlePassagem, handlePecaDeUso, handleVolante, handleLoja: loja.handleLoja, handlePinos, handlePuzzle, handleDocumento, handleTiro,
    handleJogoDeMesa, handleTokenJeito, handleFurtividade, handleCanhao, telaAoAvisar, handleSussurro, handleNarracaoSubiu: narracao.handleNarracaoSubiu,
  })

  // RESPOSTAS DO MESTRE NA SESSÃO (sessao/respostasDoMestreNaSessao.ts).
  const { metodosDasRespostas } = criarRespostasDoMestreNaSessao({
    itemParaElas, lastSeatOptionsSent, byClient, statusOf, seatOptionsIfChanged, findSeatClaim, pendingSeatClaims, players, seatOptionsFor,
    seatClaimReply, lerApi: () => api, lastSeatClaimDeniedAt, now, findPendingItem, pendingItems, ownership, reply, takeResult,
    pedidosAoNpc, conferirTrocaComNpc, respostaDaTroca, backgroundSceneId, autoriaDosItens, npcNaCena, alvosDaEntrega,
    mudancaDaEntrega, avisosDaEntrega, findPendingPurchase, pendingPurchases, randomId, sceneFor, pendingTrades, hiddenFromPlayer,
    askText, tradeTokenNow, closeTradeWith, tradeUpdateOf, openCalls, masterCallOf, findOpenCall, tokenTargetOf,
    pendingPointActions, newDiceRoll, diceOutbound, masterChat, masterChatSend, masterChatDelete, waits, findPendingTokenAction,
    pendingTokenActions, tokenActionNotices, ofertasDeNovo, noCaixaDaLoja, avancarViewEpoch: () => {
      viewEpoch += 1
    },
  })

  // PASSAGENS DO MESTRE NA SESSÃO (sessao/passagensDoMestreNaSessao.ts).
  const { metodosDasPassagens } = criarPassagensDoMestreNaSessao({
    findPendingTravel, awayPlayers, pendingTravels, players, statusOf, validTravel, reply, barraAtiva, randomId, transferResult,
    sceneFor, lerApi: () => api, tokenTargetOf, lastTravelRequestByPlayer, lastTravelRequestAt, companionsOf, currentScene,
    tellScene, withEntourage, findPendingDoor, pendingDoors, doorAnswer, backgroundSceneId, findPendingBarDispute,
    pendingBarDisputes, ferrolhoAtivo, tirarFerrolho, distanceToPinNow, findPendingHide, pendingHides, ownership, hideableTokenOf,
    loansFor, forgetSentView, loanedFollowers, carriedAlong, cenaDasDonas, carriedSeats, withPlannedEntourage, withoutCarriedInEntourage,
    caravanAt, onBoardTokens, seenOnArrival, casaNoPino, casaSemPino,
  })

  // JOGADORES DO MESTRE NA SESSÃO (sessao/jogadoresDoMestreNaSessao.ts).
  const { metodosDosJogadores } = criarJogadoresDoMestreNaSessao({
    loans, helperLoans, giveToken, pendingSeatClaims, players, ownership, waitingIfLostLast, now, expireDue, statusOf, sceneFor,
    endLoansOf, loansReturnedField, byClient, lastViews, sentViews, batalhaNoHost, batalhaDBTNoHost, conexoesNaBatalha,
    tableClients, porConexao, awayPlayers, pendingTravels, porJogador, forgetTradesOf, comDesfechoDaDanca, dancaNoHost,
    pescaNoHost, tiroNoHost, fogoNoHost, bolhaNoHost, jogoDeMesaNoHost, apagarMedidaNoMestre, forgetSentView, forgetPlayer,
    alavancaNoHost, alquimiaNoHost, cassinoNoHost, returnStillValid, pendingReturns, mergeInto, lastSeatOptionsSent, entryOutbound, saidasDeMesaAEnviar,
    inheritPlayerMemories, visionOverrides, clampRadius, claimedSeats, pendingSeats, memories, pendingExploration, buildSavedSeats,
    myNotes, parkedMyNotes, seatedPlayers, seatNameOf, visionFactors,
    avancarOwnershipRev: () => {
      ownershipRev += 1
    },
    avancarViewEpoch: () => {
      viewEpoch += 1
    },
    revPorConexao,
  })

  // REVELAÇÕES DO MESTRE NA SESSÃO (sessao/revelacoesDoMestreNaSessao.ts).
  const { metodosDasRevelacoes } = criarRevelacoesDoMestreNaSessao({
    lidoNaTv, pinoPara, preludioEscondeDe, pinAudiences, players, audienceOf, statusOf, sceneFor, pinReceived, rememberClue, rememberPiece, inRoomOrder, pinRead,
    jogadorVePino, porNoQuemVe, cenarios, now, secretReveals, secretRevealOf, memoryFor, floorMapOf, ownership, loansFor,
    lastViews, forgetSentView, planGrants, existingMemory, pisoOf, sentViews, giveMap, chaoDaVisaoDe, giftMemoryFor, memories, tokenMemories,
    dropPlanGrants, ferrolhos, podarFerrolhosDe, vistaDoAndar, telaDaMesaEnviada, avancarViewEpoch: () => {
      viewEpoch += 1
    },
  })

  /** Os pedidos que moram na caixa do mestre, e não aqui (`pedidoNaCaixa`): chave → quem pediu. */
  const pedidosDaCaixa = new Map<string, { playerId: string }>()
  // DIFUSÃO NA SESSÃO (sessao/difusaoNaSessao.ts).
  const { metodosDaDifusao } = criarDifusaoNaSessao({
    syncPreludio, syncPecasDeUso, syncLojas: loja.syncLojas, tremParaElas, podarFerrolhosDe, verAsBatalhasDe, expireDue, dropFrozenTravels, saidasDeMesaAEnviar, jogoDeMesaNoHost, alquimiaNoHost, cassinoNaSessao, cenaDaMesa, byClient,
    statusOf, sceneFor, lastViews, unseenLetters, carriedAway, forgetSentView, viajouNoVeiculo, tellScene, viewUnchanged,
    telaDela, avistamentoNaMesa, withPendingSecretChecks, pendingNoteFor, arrivalNote, noteMessage, pausedUpdate, tableClients, telaDaMesaEnviada,
    tableView, syncAlarms, syncChatGlobal, syncChatScenes, syncPersonagens, syncPuzzles, batalhaNoHost, conexoesNaBatalha, batalhaDBTNoHost,
    conexoesNaBatalhaDBT, destinationUpdates, loans, snapshotFor, floorsFor, elsewhereFor, hazardEntriesIn, avisosDepoisDaTela,
    triggerEntriesIn, pruneDestinations, players, ownership, baseRadiusFor, factorFor, pendingTravels, loansFor, namesOf, waits,
    pedeAlgo: (playerId) =>
      temPedidoAberto(playerId, {
        umPorJogador: [pendingDoors, pendingHides, pendingItems, pendingPurchases, pendingTokenActions, pendingBarDisputes, pendingSeatClaims, openCalls],
        variosPorJogador: [pedidosAoNpc, pendingPointActions, pedidosDaCaixa, pedidosAbertosDoVolante],
        bilhetes: pendingLetters,
      }),
    awayPlayers, destinations, laserColorOf, lastPartySent, existingMemory, verAVoltaDaMesa, tirarVidaPorAcertar,
    avancarBroadcastsFeitos: () => {
      broadcastsFeitos += 1
    },
    revPorConexao,
    lerWaitsEndedInViews: () => waitsEndedInViews,
    zerarWaitsEndedInViews: () => {
      waitsEndedInViews = false
    },
  })

  // O MUNDO QUE MUDA (sessao/recadosDoMundoNaSessao.ts): o recado de quem viu ou ouviu a mudança, e o Desfazer que o recolhe.
  const { metodosDosRecadosDoMundo } = criarRecadosDoMundoNaSessao({ byClient, statusOf, sceneFor, existingMemory, ownership, randomId, now, secretReveals })
  // O QUE ACONTECE NA CENA (sessao/acontecimentosNaSessao.ts): o eco do que é pesado e o raio da atmosfera, a quem os percebe.
  const { metodosDosAcontecimentos } = criarAcontecimentosNaSessao({ byClient, tableClients, statusOf, sceneFor, inPausedScene, existingMemory, ownership, randomId, secretReveals, lerVistaDaMesa: () => vistaDaMesa })
  // SOM PELA PORTA (sessao/somPelaPortaNaSessao.ts): o som das salas que cada jogadora ouve, abafado pela porta.
  const { metodosDoSomPelaPorta } = criarSomPelaPortaNaSessao({ byClient, statusOf, sceneFor, existingMemory, ownership, secretReveals })
  // IMAGEM DE FUNDO (sessao/fundoNaSessao.ts): quais casas da imagem do mestre cada jogadora pode receber.
  const { metodosDoFundo } = criarFundoNaSessao({ byClient, statusOf, sceneFor, existingMemory, pisoOf, secretReveals, ownership })

  // AVISOS DO MESTRE NA SESSÃO (sessao/avisosDoMestreNaSessao.ts).
  const { metodosDosAvisos } = criarAvisosDoMestreNaSessao({
    tableClients, tableKey, pausedScenes, byClient, pausedUpdate, statusOf, sceneFor, randomId, now, lastNoteByScene, rememberNote,
    noteSceneOf, noteMessage, players, awayNotes, syncAlarms, pendingNotes, onlyYouMessage, ownership, secretChecks,
    trimSecretChecks, inRoomOrder, closeSecretCheckFor, tokenRadiusIn,
    lerTableSceneChoice: () => tableSceneChoice,
    definirTableSceneChoice: (key) => {
      tableSceneChoice = key
    },
    lerAlarm: () => alarm,
    definirAlarm: (valor) => {
      alarm = valor
    },
  })

  const api: HostSession = {
    revDaConexao: (clientId) => revPorConexao.revDaConexao(clientId),
    telasPorCompletar,
    pedidoNaCaixa: (chave, playerId) => {
      if (playerId === null) pedidosDaCaixa.delete(chave)
      else pedidosDaCaixa.set(chave, { playerId })
    },

    handleMessage(clientId, raw, source) {
      const msg = parsePlayerMessage(raw)
      if (msg === null) {
        // E5b dos itens: os pedidos da mochila têm o próprio leitor (`protocoloDaMochila.ts`), fora do `protocol.ts`.
        const fio = valorDoFio(raw)
        const daMochila = parseMochilaPlayerMessage(fio)
        if (daMochila !== null) return rodarRotaProtegida('mestre', daMochila.type, () => handleMochila(clientId, daMochila, toWorld(source)), () => ({ outbound: [] }))
        // N1 da troca com NPC: o pedido ao NPC também tem o próprio leitor (`protocoloDaTroca.ts`).
        const daTroca = parseTrocaPlayerMessage(fio)
        return daTroca === null ? refuseMalformed(clientId, raw) : rodarRotaProtegida('mestre', daTroca.type, () => handleTroca(clientId, daTroca, toWorld(source)), () => ({ outbound: [] }))
      }
      const world = toWorld(source)
      // Prazo vencido vale ANTES do pedido: o ajudante que já voltou ao mestre não anda mais.
      const expired = expireDue(world)
      const result = comDesfechoDaDanca(rodarRotaProtegida('mestre', msg.type, () => routeMessage(clientId, msg, world), () => ({ outbound: [] })))
      return expired.length === 0 ? result : { ...result, outbound: [...expired, ...result.outbound] }
    },

    joinWithAccount(clientId, entrada, source) {
      const world = toWorld(source)
      const expired = expireDue(world)
      const result = comDesfechoDaDanca(rodarRotaProtegida('mestre', 'join (conta)', () => handleAccountJoin(clientId, entrada, world), () => ({ outbound: [] })))
      return expired.length === 0 ? result : { ...result, outbound: [...expired, ...result.outbound] }
    },

    ...metodosDasRespostas,

    ...metodosDasPassagens,
    ...metodosDoCorreio,
    ...metodosDaImagem,


    ...metodosDosJogadores,

    ...metodosDasRevelacoes,
    ...nevoaDoGrupo.metodosDaNevoaDoGrupo,

    ...metodosDaDifusao,
    broadcast: (source, partes) => {
      const result = comOsCanhoes(metodosDaDifusao.broadcast(source, partes), source)
      // Em partes, o volante sai com a primeira e com a última tela: no meio, nada dele mudou.
      return partes?.so !== undefined && partes.ultima !== true ? result : comOVolante(result, source)
    },
    closeRoom() {
      esvaziarCanhoes()
      esvaziarVolante()
      loja.esvaziarLojas()
      return metodosDosJogadores.closeRoom()
    },

    ...metodosDosAvisos,

    ...metodosDosConvites,
    ...metodosDosPuzzles,
    ...cassinoNaSessao.metodosDasRodadas,

    ...metodosDoTiro,
    ...metodosDoCanhao,
    ...metodosDoVolante,
    ...loja.metodosDaLoja, ...metodosDosPinos,
    ...metodosDosRecadosDoMundo,
    ...metodosDosAcontecimentos,
    ...metodosDoTrem,
    ...metodosDoSomPelaPorta,
    ...metodosDaMesaAoVivo,
    ...metodosDoFundo,
  }
  return api
}
