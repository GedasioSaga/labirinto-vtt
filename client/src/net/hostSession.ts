import { rodarRotaProtegida } from '../lib/fio/rotaProtegida'
import { criarEstadoPorConexao, criarEstadoPorJogador } from './registroDeEstado'
import type { HostSession, HostSessionOptions } from './contratoDaSessao'
import type { CenarioLidoMessage } from './protocol'
import type { MapData } from '../types/map'
import { type LoanTerms } from '../lib/tokenLoan'
import { pisoDoJogador, type SceneAlarm } from '../lib/fogFilter'
import { type HostDiceRoll } from '../lib/dice'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { parsePlayerMessage, type PinReadMessage, type PlayerMessage } from './protocol'
import { TRAVEL_REQUEST_MIN_INTERVAL_MS, TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS, VIEW_RESYNC_MIN_INTERVAL_MS, VIEW_REJECTED_MIN_INTERVAL_MS, type ViewRejectedMessage } from './protocol'
import { parseMochilaPlayerMessage } from './protocoloDaMochila'
import { parseTrocaPlayerMessage } from './protocoloDaTroca'
import { toWorld, type HostWorld } from './sessao/mundoDaSessao'
import { valorDoFio, addToSet } from './sessao/utilidadesDaSessao'
import { type PlayerStatus } from './sessao/tiposDosPedidos'
import { type HostResult } from './sessao/resultadoDaSessao'
import { criarMinijogosNaSessao } from './sessao/minijogosNaSessao'
import { criarPuzzlesNaSessao } from './sessao/puzzlesNaSessao'
import { criarCorreioEChatNaSessao } from './sessao/correioEChatNaSessao'
import { criarPistasEMapasNaSessao } from './sessao/pistasEMapasNaSessao'
import { criarChegadasNaSessao } from './sessao/chegadasNaSessao'
import { criarViagensNaSessao } from './sessao/viagensNaSessao'
import { criarPersonagensNaSessao } from './sessao/personagensNaSessao'
import { criarTrocasNaSessao } from './sessao/trocasNaSessao'
import { criarFichaNaSessao } from './sessao/fichaNaSessao'
import { criarPortasEPinosNaSessao } from './sessao/portasEPinosNaSessao'
import { criarSinaisNaSessao } from './sessao/sinaisNaSessao'
import { criarMovimentoNaSessao } from './sessao/movimentoNaSessao'
import { criarEntradaNaSessao } from './sessao/entradaNaSessao'
import { criarRecorteNaSessao } from './sessao/recorteNaSessao'
import { criarMemoriaNaSessao } from './sessao/memoriaNaSessao'
import { criarRespostasDoMestreNaSessao } from './sessao/respostasDoMestreNaSessao'
import { criarPassagensDoMestreNaSessao } from './sessao/passagensDoMestreNaSessao'
import { criarJogadoresDoMestreNaSessao } from './sessao/jogadoresDoMestreNaSessao'
import { criarRevelacoesDoMestreNaSessao } from './sessao/revelacoesDoMestreNaSessao'
import { criarDifusaoNaSessao } from './sessao/difusaoNaSessao'
import { criarAvisosDoMestreNaSessao } from './sessao/avisosDoMestreNaSessao'
import { criarFichasRaiosETrancasNaSessao } from './sessao/fichasRaiosETrancasNaSessao'
import { criarVistaECadernoNaSessao } from './sessao/vistaECadernoNaSessao'
import { criarEsperasEMesaNaSessao } from './sessao/esperasEMesaNaSessao'
import { criarChamadasEPedidosNaSessao } from './sessao/chamadasEPedidosNaSessao'
import { criarEstadoNaSessao } from './sessao/estadoNaSessao'
export { VISION_RADIUS_MIN, VISION_RADIUS_MAX, VISION_RADIUS_STEP, PLAYER_LASER_MAX_PER_WINDOW, MEDIDA_MAX_POR_JANELA, MEDIDA_JANELA_MS, PLAYER_LASER_WINDOW_MS, LOCK_ANSWER_MIN_INTERVAL_MS, PISO_CHANGE_MIN_INTERVAL_MS, VEHICLE_ACTION_MIN_INTERVAL_MS, DOOR_TOGGLE_MIN_INTERVAL_MS, VIEW_SWITCH_MIN_INTERVAL_MS, PEDIDO_LOJA_MIN_INTERVAL_MS, TOKEN_PHOTO_MIN_INTERVAL_MS, PERSONAGEM_PEDIDOS_POR_JANELA, PERSONAGEM_JANELA_MS, LIVRO_PEDIDOS_POR_JANELA, LIVRO_JANELA_MS, HIDE_REQUEST_MIN_INTERVAL_MS, CLUE_SHOW_MIN_INTERVAL_MS, ROUTE_SHOW_MIN_INTERVAL_MS, MAP_SHARE_MIN_INTERVAL_MS, TOKEN_ACTION_MIN_INTERVAL_MS, MAX_SCENE_MEMORIES_PER_PLAYER, CABINE_CALL_MIN_INTERVAL_MS, CALL_MIN_INTERVAL_MS, MAX_SCENE_MEMORIES_PER_TOKEN, MAX_SCENE_NOTES, DICE_ROLL_MIN_INTERVAL_MS, SEAT_CLAIM_MIN_INTERVAL_MS, PATCH_MIN_SNAPSHOT_LENGTH, MAX_SECRET_CHECKS } from './sessao/limitesDaSessao'
export { ownTokenIdsOf } from './sessao/resultadoDaSessao'
export type { HostResult, PlayerWaitInfo, MapGiftRefusal, GiveMapOutcome, AbaloResult, TradeUpdate, TradeProposeRefusal, TradeProposeResult, SeatClaim, LoanReturn, ReturnCandidate, ReclaimedSeat, ContaEntrou, PersonagemSemToken, FichasPeloNome, EntradaComConta, AreaTriggerEntryNotice, HazardEntryNotice, SecretCheckState, SecretCheckAnswer, HeldTokens, PassagemNoPainel, PlayerInfo, PlayerNoteDelivery, PinClueState } from './sessao/resultadoDaSessao'
export { PEEK_DURATION_MS, peekNoticeText } from './sessao/tiposDosPedidos'
export type { PlayerStatus, Outbound, AppliedMove, AppliedDoor, AppliedNivelDaAgua, DoorRequest, HideRequest, AppliedHide, DoorKeyUse, PinKeyUse, ItemRequest, PedidoAoNpc, EntregaDoNpc, AlvoDaEntrega, AvisoDaFichaQueDeu, PurchaseRequest, AppliedItems, AppliedPiso, AppliedVehicle, AppliedTokenEdit, AppliedPersonagem, TravelRequest, ChamadaParaMestre, AppliedPinPassage, TravelCancelled, FrozenTravel, TrancaAviso, Doacao, BarDispute, TravelRequestStatus, TokenActionRequest, PeekNotice, AppliedTransfer, TransferCompanion, CaravanStop, MapChangeCause, CaravanFollow, CaravanArrival, EntourageSeat, GatherArrival, AppliedLock, AppliedMark, LockAttempt, HostSignal, HostPlayerLaser, HostMedidaDoJogador, MasterCall, CallTarget, PointActionRequest, HostPeek, LetterRequest, MasterChatScene, MasterChatState, ChatAppended, PartesDoBroadcast } from './sessao/tiposDosPedidos'
export { singleSceneWorld, travelPinsClearance, tableSceneKey, MAX_TABLE_SCREENS } from './sessao/mundoDaSessao'
export type { HostScene, HostWorld, RpgDoMundo, HostMapSource } from './sessao/mundoDaSessao'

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
  let rev = 0
  // ALARME PARA VÁRIAS CENAS: o alarme soando (no máximo um); `alarmShown` guarda o que cada tela mostra.
  let alarm: SceneAlarm | null = null
  // ESTADO NA SESSÃO (sessao/estadoNaSessao.ts).
  const {
    visionOverrides, visionFactors, ownership, helperLoans, players, ferrolhos, barras, pinAudiences, seenPins, secretReveals,
    loans, memories, tokenMemories, placeCounters, currentScene, lastViews, toldScene, noteSceneOf, telaDoJogador, pendingTravels,
    enteredRooms, cluebooks, colecoesByPlayer, unseenLetters, notebooks, lastNoteByScene, pausedScenes, pausedSent, pendingNotes,
    planGrants, papeisDaSessao, peeks, bitsAtLastCut, pinReceived, cenarios, fichasDaTela, sentViews, patchClients,
    patchMinSnapshotLength, waits, dancaNoHost, awayPlayers, lostSecretCheckCard, secretChecks, alarmShown, byClient, triggerSeen,
    hazardSeen, tableKey, tableClients, pedidosDePersonagem, pedidosDoLivro, partesPorSistema, personagensEnviados,
    criadasEnviadas, batalhaNoHost, batalhaDBTNoHost, pinRead, lastViewRejectedAt, lastResyncAt, viajouNoVeiculo,
    lastPeekAt, lastLockAnswerAt, lastMarkAt, lastTravelRequestAt, lastTravelRequestByPlayer, lastCabineCallAt, pendingLetters,
    lastLetterAt, copyChatEntry, globalChat, sceneChats, chatRestoredIds, chatPace, chatSceneSent, chatGlobalSent, lastSignal,
    lastDoorToggleAt, lastDiceRollAt, rollDie, laserWindows, medidaWindows, medidasNoMestre, laserRecipients, laserTableOrigins,
    pendingPointActions, lastPointActionAt, destinations, lastDestinationAt, sentDestinations, pendingDoors, lastDoorRequestAt,
    pendingHides, lastHideRequestAt, pendingItems, lastItemTakeAt, pendingPurchases, lastPurchaseAt, lastLeverAt,
    pendingBarDisputes, pedidosAoNpc, lastItemGiveAt, pendingTrades, lastCoinsGiveAt, lastPisoChangeAt, lastVehicleActionAt,
    lastTokenPhotoAt, lastViewSwitchAt, lastClueShowAt, lastMapShareAt, lastRouteShowAt, lastTokenActionAt, pendingTokenActions,
    openCalls, lastCallAt, pendingSeatClaims, lastSeatClaimDeniedAt, fogoNoHost, bolhaNoHost, alavancaNoHost, pescaNoHost,
    tiroNoHost, jogoDeMesaNoHost, objetosEmJogo, puzzlesAbertos, vistasDoPuzzleEnviadas, semFolegoNasPortas, pecaDoAcervo,
    documentoDaBiblioteca, ultimaLeituraEm, awayNotes, lastPartySent, pendingReturns, pendingSeats, pendingExploration, myNotes,
    lastMyNotesAt, parkedMyNotes, claimedSeats, lastSeatOptionsSent, caravanAt, saidasDeMesaAEnviar, avisosDepoisDaTela,
  } = criarEstadoNaSessao({
    porJogador, options, porConexao, randomId, now,
  })

  // FICHAS, RAIOS E TRANCAS NA SESSÃO (sessao/fichasRaiosETrancasNaSessao.ts).
  const {
    loansFor, tokenRadiusIn, radiusFor, factorFor, emBatalha, trancasDe, sessionPeriod, inRoomOrder, mudarBarra, radiusIn,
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
  })

  /**
   * CEGUEIRA: os personagens cegos do último mundo recortado. Atualiza a cada
   * snapshot (`snapshotFor`), que é por onde a mudança da ficha chega à mesa;
   * os recortes de porta e item entre dois snapshots usam o mesmo mundo.
   */
  let cegosDoMundo: ReadonlySet<string> = new Set()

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

  // MEMÓRIA: o que cada jogador e cada ficha lembram de cada cena (sessao/memoriaNaSessao.ts).
  const {
    existingMemory, rememberedPlaces, memoryFor, esquecerForaDoChao, esquecerSalasQueAbriram, inheritFromTokens,
    recordTokenMemories, nextPlaceId, giftMemoryFor,
  } = criarMemoriaNaSessao({
    ownership, memories, tokenMemories, placeCounters, loansFor, pisoOf, tokenPisoOf, floorMapOf,
    // Declarada mais abaixo: entra por uma seta (só roda depois de a sessão montar).
    ownsTokenIn: (...args) => ownsTokenIn(...args),
  })

  // VISTA E CADERNO NA SESSÃO (sessao/vistaECadernoNaSessao.ts).
  const {
    rememberNote, noteMessage, ownsTokenIn, sceneFor, elsewhereFor, viewInputsFor, ocupadasKey, roomTextCardsFor, floorsFor,
    planRevealedFor, isOtherPlayersToken, notebookMessage, rememberClue, backgroundSceneId, tellScene, inPausedScene,
    markUnseenLetter, sceneOfOwnToken, viewFor, rememberPiece, colecoesMessage, takeUnseenLetters, pausedUpdate, pendingNoteFor,
    dropPlanGrants, carriedAway, viewUnchanged, arrivalNote, onlyYouMessage,
  } = criarVistaECadernoNaSessao({
    ownership, currentScene, existingMemory, tokenRadiusIn, pinAudiences, loansFor, radiusFor, lastViews, toldScene, noteSceneOf,
    seenPins, telaDoJogador, pendingTravels, enteredRooms, cluebooks, randomId, now, memories, colecoesByPlayer, unseenLetters,
    statusOf, notebooks, lastNoteByScene, pausedScenes, pausedSent, pendingNotes, planGrants,
    lerViewEpoch: () => viewEpoch,
    formasDoMapa: (...args) => formasDoMapa(...args),
    pastilhasDoMapa: (...args) => pastilhasDoMapa(...args),
    aurasDoMapa: (...args) => aurasDoMapa(...args),
    ocupadasPorOutros: (...args) => ocupadasPorOutros(...args),
    snapshotFor: (...args) => snapshotFor(...args),
  })

  // RECORTE: o snapshot de cada jogador, o patch contra a última tela e o cache do que já saiu (sessao/recorteNaSessao.ts).
  const {
    formasDoMapa, pastilhasDoMapa, aurasDoMapa, snapshotFor, forgetSentView, barrasDoMapa, resendView, seedSentView,
    viewIfChanged,
  } = criarRecorteNaSessao({
    options, now, players, ownership, papeisDaSessao, peeks, enteredRooms, bitsAtLastCut, seenPins, pinAudiences,
    secretReveals, pinReceived, cenarios, fichasDaTela, telaDoJogador, sentViews, patchClients,
    patchMinSnapshotLength, factorFor, radiusFor, loansFor, emBatalha, trancasDe, sessionPeriod, tokenRadiusIn,
    pisoOf, floorMapOf, existingMemory, rememberedPlaces, memoryFor, esquecerForaDoChao, esquecerSalasQueAbriram,
    inheritFromTokens, recordTokenMemories, sceneFor, elsewhereFor, viewInputsFor, ocupadasKey, roomTextCardsFor,
    floorsFor, planRevealedFor, isOtherPlayersToken,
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
    lerRev: () => rev,
    definirRev: (valor) => {
      rev = valor
    },
    definirCegosDoMundo: (valor) => {
      cegosDoMundo = valor
    },
  })

  // ESPERAS E MESA NA SESSÃO (sessao/esperasEMesaNaSessao.ts).
  const {
    waitingIfLostLast, waitingTokenIds, settleWait, reply, awayMessage, occupantsSeenBy, waitStateOf, withPendingSecretChecks,
    syncAlarms, uniqueName, handleTableJoin, handleSecretCheckAnswer, handleWaitSet, handleWaitClear, comDesfechoDaDanca,
    tableView, hazardEntriesIn, triggerEntriesIn, trimSecretChecks, closeSecretCheckFor,
  } = criarEsperasEMesaNaSessao({
    ownership, waits, players, now, randomId, rememberNote, notebookMessage, notebooks, rememberClue, dancaNoHost, pendingTravels,
    awayPlayers, statusOf, noteSceneOf, lastViews, telaDoJogador, toldScene, lostSecretCheckCard, forgetSentView, secretChecks,
    inRoomOrder, alarmShown, byClient, sceneFor, loansFor, tokenRadiusIn, existingMemory, aurasDoMapa, pinAudiences, barrasDoMapa,
    formasDoMapa, pastilhasDoMapa, triggerSeen, hazardSeen, options, tableKey, tableClients,
    marcarWaitsEndedInViews: () => {
      waitsEndedInViews = true
    },
    avancarViewEpoch: () => {
      viewEpoch += 1
    },
    lerAlarm: () => alarm,
    lerTableSceneChoice: () => tableSceneChoice,
    lerRev: () => rev,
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
    loanedFollowers, carriedAlong, carriedSeats, withPlannedEntourage, withoutCarriedInEntourage,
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
    statusOf, memoryFor, sceneFor, inPausedScene, reply, doPisoDe, onBoardTokens, transferResult,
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
    statusOf,
    sceneFor,
    noteMessage,
    notebookMessage,
    markUnseenLetter,
    rememberNote,
    reply,
  })

  // SINAIS: o sinal, a espiada pela porta, o dado, o destino, o laser, a medida e a ação no ponto (sessao/sinaisNaSessao.ts).
  const {
    pruneDestinations, destinationUpdateFor, forgetPointActionsOf, laserColorOf, handleSignal, handleDestination,
    handleDoorPeek, handlePlayerLaser, handleMedidaDoJogador, handlePointAction, handleDiceRoll, newDiceRoll,
    diceOutbound, apagarMedidaNoMestre, destinationUpdates,
  } = criarSinaisNaSessao({
    now, randomId, players, byClient, ownership, lastSignal, lastDoorToggleAt, lastDiceRollAt, rollDie, laserWindows,
    medidaWindows, medidasNoMestre, laserRecipients, laserTableOrigins, peeks, pinAudiences,
    pendingPointActions, lastPointActionAt, destinations, lastDestinationAt, sentDestinations, secretReveals,
    loansFor, emBatalha, tokenRadiusIn, statusOf, pisoOf, floorMapOf, existingMemory, memoryFor, sceneFor, reply,
  })

  // MOVIMENTO: o token.move, o veículo dirigido, quem fica para trás e o desistir do pedido (sessao/movimentoNaSessao.ts).
  const {
    dropPendingTravel, objetoNaTela, handleMove, handleTravelCancel, dropFrozenTravels,
  } = criarMovimentoNaSessao({
    options, players, byClient, ownership, pendingTravels, awayPlayers, telaDoJogador, emBatalha, tokenPisoOf,
    existingMemory, sceneFor, inPausedScene, backgroundSceneId, reply, occupantsSeenBy, validTravel,
  })

  // PORTAS E PINOS: a porta, a chave, o ferrolho, a barra, esconder-se, pegar, comprar e a alavanca (sessao/portasEPinosNaSessao.ts).
  const {
    esperaDaJanela, darDevagar, backgroundSceneName, doorSeenBy, handleDoorToggle, handleDoorRequest,
    handleHideRequest, handleDoorUseKey, handleDoorBar, handlePinBar, handlePinTake, handlePinBuy, handlePinLever,
    findPendingItem, takeResult, findPendingPurchase, findPendingDoor, doorAnswer, findPendingHide, hideableTokenOf,
  } = criarPortasEPinosNaSessao({
    now, randomId, players, byClient, ownership, lastDoorToggleAt, pendingDoors, lastDoorRequestAt, pendingHides,
    lastHideRequestAt, pendingItems, lastItemTakeAt, pendingPurchases, lastPurchaseAt, lastLeverAt, pinAudiences,
    loans, helperLoans, pendingBarDisputes, loansFor, ferrolhoAtivo, tirarFerrolho, correrFerrolho, mudarBarra,
    barraAtiva, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply,
  })

  // TROCAS: dar item e moedas, a troca entre jogadores, a mochila e o NPC (sessao/trocasNaSessao.ts). Depois das portas.
  const {
    forgetTradesOf, handleItemGive, handleCoinsGive, handleTradeAnswer, handleTradeCounter, handleMochila,
    handleTroca, conferirTrocaComNpc, respostaDaTroca, npcNaCena, alvosDaEntrega, mudancaDaEntrega, avisosDaEntrega,
    hiddenFromPlayer, askText, tradeTokenNow, closeTradeWith, tradeUpdateOf,
  } = criarTrocasNaSessao({
    options, randomId, players, byClient, ownership, pedidosAoNpc, lastItemGiveAt, pendingTrades, lastCoinsGiveAt,
    loansFor, emBatalha, tokenRadiusIn, statusOf, memoryFor, sceneFor, isOtherPlayersToken, backgroundSceneId, reply,
    esperaDaJanela, darDevagar, backgroundSceneName, fichasDoPersonagem, autoriaDosItens,
  })

  // FICHA: piso, veículo, editar, aura, acender e usar item (sessao/fichaNaSessao.ts).
  const {
    handleTokenEdit, handleTokenAura, handleItemAcender, handleItemUsar, handleTokenPiso, handleVehicleBoard,
    handleVehicleLeave,
  } = criarFichaNaSessao({
    options, now, players, byClient, ownership, awayPlayers, lastPisoChangeAt, lastVehicleActionAt, lastTokenPhotoAt,
    pinAudiences, loans, helperLoans, lastViews, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor,
    inPausedScene, backgroundSceneId, resendView, reply, fichasDoPersonagem, personagensDeJogador, npcDoMestre,
    autoriaDosItens, masterChatSend,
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
    avancarRev: () => {
      rev += 1
    },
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
    laserColorOf,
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
    pescaNoHost,
    tiroNoHost,
    jogoDeMesaNoHost,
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
    inheritPlayerMemories, clampRadius, buildSavedSeats, keptNameOf, seatedPlayers, seatNameOf, namesOf,
  } = criarEntradaNaSessao({
    options, now, randomId, porJogador, players, byClient, ownership, memories, currentScene, awayPlayers,
    personagensEnviados, criadasEnviadas, visionOverrides, notebooks, awayNotes, cluebooks, pinAudiences,
    tableClients, pausedSent, lastPartySent, pendingReturns, loans, pendingSeats, pendingExploration, myNotes,
    lastMyNotesAt, parkedMyNotes, claimedSeats, helperLoans, pendingLetters, chatSceneSent, chatGlobalSent,
    sentDestinations, pendingSeatClaims, lastSeatOptionsSent, secretReveals, pinReceived, pinRead, cenarios,
    secretChecks, dancaNoHost, fogoNoHost, bolhaNoHost, alavancaNoHost, pescaNoHost, tiroNoHost, jogoDeMesaNoHost,
    batalhaNoHost, batalhaDBTNoHost, lostSecretCheckCard, sentViews, patchClients,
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
    pausedUpdate, pendingNoteFor, dropPlanGrants, seedSentView, forgetSentView, waitStateOf, reply, awayMessage,
    waitingIfLostLast, withPendingSecretChecks, syncAlarms, uniqueName, handleTableJoin, personagensUpdate,
    criadasUpdate, conexaoNaBatalha, conexaoNaBatalhaDBT, chatSceneUpdate, chatGlobalUpdate, pruneDestinations,
    destinationUpdateFor, forgetPointActionsOf, forgetTradesOf, forgetTravelsOf, puzzleNaVolta,
  })

  /** Cada mensagem já validada vai ao seu tratador. Quem chama roda protegido (`lib/fio/rotaProtegida.ts`): o erro vira aviso, sem rollback. */
  function routeMessage(clientId: string, msg: PlayerMessage, world: HostWorld): HostResult {
    switch (msg.type) {
      case 'join':
        return handleJoin(clientId, msg, world)
      case 'token.move':
        return handleMove(clientId, msg, world)
      case 'ping':
        // Só quem está na sala ouve o pong: a conexão dada como caída fica
        // sem resposta, e o cliente dela nota o silêncio e volta pelo resume.
        return byClient.has(clientId) ? reply(clientId, { type: 'pong' }) : { outbound: [] }
      case 'view.resync':
        return handleResync(clientId, world)
      case 'view.rejected':
        return handleViewRejected(clientId, msg)
      case 'view.patches':
        // Antes do join (ou depois de um join recusado) morre calado: um
        // `not_joined` aqui chegaria depois do `bad_code` e o apagaria na tela.
        if (byClient.has(clientId)) patchClients.add(clientId)
        return { outbound: [] }
      case 'signal':
        return handleSignal(clientId, msg, world)
      case 'destination':
        return handleDestination(clientId, msg, world)
      case 'door.toggle':
        return handleDoorToggle(clientId, msg, world)
      case 'door.request':
        return handleDoorRequest(clientId, msg, world)
      case 'token.hide.request':
        return handleHideRequest(clientId, msg, world)
      case 'door.useKey':
        return handleDoorUseKey(clientId, msg, world)
      case 'door.peek':
        return handleDoorPeek(clientId, msg, world)
      case 'door.bar':
        return handleDoorBar(clientId, msg, world)
      case 'pin.bar':
        return handlePinBar(clientId, msg, world)
      case 'token.edit':
        return handleTokenEdit(clientId, msg, world)
      case 'token.aura':
        return handleTokenAura(clientId, msg, world)
      case 'item.acender':
        return handleItemAcender(clientId, msg, world)
      case 'item.usar':
        return handleItemUsar(clientId, msg, world)
      case 'personagem.criar':
        return handlePersonagemCriar(clientId, msg, world)
      case 'personagem.editar':
        return handlePersonagemEditar(clientId, msg, world)
      case 'personagem.imagem':
        return handlePersonagemImagem(clientId, msg, world)
      case 'personagem.ajustar':
        return handlePersonagemAjustar(clientId, msg, world)
      case 'livro.pedir':
        return handleLivroPedir(clientId, msg, world)
      case 'pin.travel.request':
        return handleTravelRequest(clientId, msg, world)
      case 'pin.peek':
        return handlePeek(clientId, msg, world)
      case 'pin.travel.cancel':
        return handleTravelCancel(clientId)
      case 'cabine.call':
        return handleCabineCall(clientId, msg, world)
      case 'laser':
        return handlePlayerLaser(clientId, msg, world)
      case 'medida.compartilhar':
        return handleMedidaDoJogador(clientId, msg, world)
      case 'batalha.mira':
        return handleMiraDaBatalha(clientId, msg, world)
      case 'batalha.passar':
      case 'batalha.desfazer':
      case 'batalha.agir':
      case 'batalha.reagir':
      case 'batalha.dano':
      case 'batalha.armas':
      case 'batalha.zerarCarga':
      case 'batalha.recarregar':
      case 'batalha.passiva':
      case 'batalha.evoluir':
      case 'batalha.invocar':
      case 'batalha.marcar':
      case 'batalha.ajustar':
      case 'batalha.contador':
      case 'batalha.ajuda':
      case 'batalha.companions':
        return handleBatalha(clientId, msg, world)
      case 'batalhaDBT.declarar':
      case 'batalhaDBT.agir':
      case 'batalhaDBT.responder':
      case 'batalhaDBT.passar':
      case 'batalhaDBT.desfazer':
        return handleBatalhaDBT(clientId, msg, world)
      case 'clue.read':
        return handleClueRead(clientId, msg, world)
      case 'clue.peers':
        return handleCluePeers(clientId, world)
      case 'clue.show':
        return handleClueShow(clientId, msg, world)
      case 'pin.take':
        return handlePinTake(clientId, msg, world)
      case 'pin.buy':
        return handlePinBuy(clientId, msg, world)
      case 'item.give':
        return handleItemGive(clientId, msg, world)
      case 'coins.give':
        return handleCoinsGive(clientId, msg, world)
      case 'trade.answer':
        return handleTradeAnswer(clientId, msg, world)
      case 'trade.counter':
        return handleTradeCounter(clientId, msg, world)
      case 'call.raise':
        return handleCallRaise(clientId, msg)
      case 'mynotes.set':
        return handleMyNotesSet(clientId, msg)
      case 'call.lower':
        return handleCallLower(clientId)
      case 'point.action':
        return handlePointAction(clientId, msg, world)
      case 'dice.roll':
        return handleDiceRoll(clientId, msg)
      case 'pin.lever':
        return handlePinLever(clientId, msg, world)
      case 'seat.claim':
        return handleSeatClaim(clientId, msg, world)
      case 'pin.read':
        return handlePinRead(clientId, msg)
      case 'cenario.lido':
        return handleCenarioLido(clientId, msg, world)
      case 'secret.check.answer':
        return handleSecretCheckAnswer(clientId, msg)
      case 'view.switch':
        return handleViewSwitch(clientId, msg, world)
      case 'map.share':
        return handleMapShare(clientId, msg, world)
      case 'pin.answer':
        return handlePinAnswer(clientId, msg, world)
      case 'mark.place':
        return handleMarkPlace(clientId, msg, world)
      case 'token.action':
        return handleTokenAction(clientId, msg, world)
      case 'wait.set':
        return handleWaitSet(clientId, msg, world)
      case 'wait.clear':
        return handleWaitClear(clientId)
      case 'away':
        return handleAway(clientId, msg)
      case 'route.show':
        return handleRouteShow(clientId, msg, world)
      case 'letter.peers':
        return handleLetterPeers(clientId)
      case 'letter.send':
        return handleLetterSend(clientId, msg)
      case 'token.piso':
        return handleTokenPiso(clientId, msg, world)
      case 'vehicle.board':
        return handleVehicleBoard(clientId, msg, world)
      case 'vehicle.leave':
        return handleVehicleLeave(clientId, msg, world)
      case 'chat.send':
        return handleChatSend(clientId, msg, world)
      case 'danca.pronto':
      case 'danca.toques':
      case 'danca.fim':
        return handleDanca(clientId, msg)
      case 'fogo.pedir':
      case 'fogo.pronto':
      case 'fogo.entradas':
      case 'fogo.hash':
      case 'fogo.fim':
      case 'fogo.desistir':
        return handleFogo(clientId, msg, world)
      case 'bolha.pedir':
      case 'bolha.pronto':
      case 'bolha.fim':
      case 'bolha.desistir':
        return handleBolha(clientId, msg, world)
      case 'alavanca.pedir':
      case 'alavanca.pronto':
      case 'alavanca.giro':
      case 'alavanca.pausa':
      case 'alavanca.continuar':
      case 'alavanca.desistir':
        return handleAlavanca(clientId, msg, world)
      case 'pesca.pedir':
      case 'pesca.pronto':
      case 'pesca.vivo':
      case 'pesca.lance':
      case 'pesca.fim':
        return handlePesca(clientId, msg, world)
      case 'objeto.abrir':
      case 'objeto.venceu':
        return handleObjeto(clientId, msg, world)
      case 'puzzle.entrar':
      case 'puzzle.acao':
      case 'puzzle.sair':
        return handlePuzzle(clientId, msg, world)
      case 'documento.ler':
      case 'documento.lido':
        return handleDocumento(clientId, msg, world)
      case 'tiro.pedir':
      case 'tiro.pronto':
      case 'tiro.vivo':
      case 'tiro.fim':
        return handleTiro(clientId, msg, world)
      case 'jogoDeMesa.abrir':
      case 'jogoDeMesa.desafiar':
      case 'jogoDeMesa.cancelar':
      case 'jogoDeMesa.responder':
      case 'jogoDeMesa.lance':
      case 'jogoDeMesa.desistir':
      case 'jogoDeMesa.assistir':
      case 'jogoDeMesa.sair':
        return handleJogoDeMesa(clientId, msg, world)
    }
  }

  // RESPOSTAS DO MESTRE NA SESSÃO (sessao/respostasDoMestreNaSessao.ts).
  const { metodosDasRespostas } = criarRespostasDoMestreNaSessao({
    lastSeatOptionsSent, byClient, statusOf, seatOptionsIfChanged, findSeatClaim, pendingSeatClaims, players, seatOptionsFor,
    seatClaimReply, lerApi: () => api, lastSeatClaimDeniedAt, now, findPendingItem, pendingItems, ownership, reply, takeResult,
    pedidosAoNpc, conferirTrocaComNpc, respostaDaTroca, backgroundSceneId, autoriaDosItens, npcNaCena, alvosDaEntrega,
    mudancaDaEntrega, avisosDaEntrega, findPendingPurchase, pendingPurchases, randomId, sceneFor, pendingTrades, hiddenFromPlayer,
    askText, tradeTokenNow, closeTradeWith, tradeUpdateOf, openCalls, masterCallOf, findOpenCall, tokenTargetOf,
    pendingPointActions, newDiceRoll, diceOutbound, masterChat, masterChatSend, masterChatDelete, waits, findPendingTokenAction,
    pendingTokenActions, tokenActionNotices, avancarViewEpoch: () => {
      viewEpoch += 1
    },
  })

  // PASSAGENS DO MESTRE NA SESSÃO (sessao/passagensDoMestreNaSessao.ts).
  const { metodosDasPassagens } = criarPassagensDoMestreNaSessao({
    findPendingTravel, awayPlayers, pendingTravels, players, statusOf, validTravel, reply, barraAtiva, randomId, transferResult,
    sceneFor, lerApi: () => api, tokenTargetOf, lastTravelRequestByPlayer, lastTravelRequestAt, companionsOf, currentScene,
    tellScene, withEntourage, findPendingDoor, pendingDoors, doorAnswer, backgroundSceneId, findPendingBarDispute,
    pendingBarDisputes, ferrolhoAtivo, tirarFerrolho, distanceToPinNow, findPendingHide, pendingHides, ownership, hideableTokenOf,
    loansFor, forgetSentView, loanedFollowers, carriedAlong, carriedSeats, withPlannedEntourage, withoutCarriedInEntourage,
    caravanAt,
  })

  // JOGADORES DO MESTRE NA SESSÃO (sessao/jogadoresDoMestreNaSessao.ts).
  const { metodosDosJogadores } = criarJogadoresDoMestreNaSessao({
    loans, helperLoans, giveToken, pendingSeatClaims, players, ownership, waitingIfLostLast, now, expireDue, statusOf, sceneFor,
    endLoansOf, loansReturnedField, byClient, lastViews, sentViews, batalhaNoHost, batalhaDBTNoHost, conexoesNaBatalha,
    tableClients, porConexao, awayPlayers, pendingTravels, porJogador, forgetTradesOf, comDesfechoDaDanca, dancaNoHost,
    pescaNoHost, tiroNoHost, fogoNoHost, bolhaNoHost, jogoDeMesaNoHost, apagarMedidaNoMestre, forgetSentView, forgetPlayer,
    alavancaNoHost, returnStillValid, pendingReturns, mergeInto, lastSeatOptionsSent, entryOutbound, saidasDeMesaAEnviar,
    inheritPlayerMemories, visionOverrides, clampRadius, claimedSeats, pendingSeats, memories, pendingExploration, buildSavedSeats,
    myNotes, keptNameOf, parkedMyNotes, seatedPlayers, seatNameOf, visionFactors,
    avancarOwnershipRev: () => {
      ownershipRev += 1
    },
    avancarViewEpoch: () => {
      viewEpoch += 1
    },
  })

  // REVELAÇÕES DO MESTRE NA SESSÃO (sessao/revelacoesDoMestreNaSessao.ts).
  const { metodosDasRevelacoes } = criarRevelacoesDoMestreNaSessao({
    pinAudiences, players, audienceOf, statusOf, sceneFor, pinReceived, rememberClue, rememberPiece, inRoomOrder, pinRead,
    jogadorVePino, porNoQuemVe, cenarios, now, secretReveals, secretRevealOf, memoryFor, floorMapOf, ownership, loansFor,
    lastViews, forgetSentView, planGrants, existingMemory, pisoOf, sentViews, giveMap, giftMemoryFor, memories, tokenMemories,
    dropPlanGrants, ferrolhos, podarFerrolhosDe, avancarViewEpoch: () => {
      viewEpoch += 1
    },
  })

  // DIFUSÃO NA SESSÃO (sessao/difusaoNaSessao.ts).
  const { metodosDaDifusao } = criarDifusaoNaSessao({
    podarFerrolhosDe, verAsBatalhasDe, expireDue, dropFrozenTravels, saidasDeMesaAEnviar, jogoDeMesaNoHost, cenaDaMesa, byClient,
    statusOf, sceneFor, lastViews, unseenLetters, carriedAway, forgetSentView, viajouNoVeiculo, tellScene, viewUnchanged,
    viewIfChanged, withPendingSecretChecks, pendingNoteFor, arrivalNote, noteMessage, pausedUpdate, tableClients, tableView,
    syncAlarms, syncChatGlobal, syncChatScenes, syncPersonagens, syncPuzzles, batalhaNoHost, conexoesNaBatalha, batalhaDBTNoHost,
    conexoesNaBatalhaDBT, destinationUpdates, loans, snapshotFor, floorsFor, elsewhereFor, hazardEntriesIn, avisosDepoisDaTela,
    triggerEntriesIn, pruneDestinations, players, ownership, baseRadiusFor, factorFor, pendingTravels, loansFor, namesOf, waits,
    awayPlayers, destinations, laserColorOf, lastPartySent, existingMemory,
    avancarBroadcastsFeitos: () => {
      broadcastsFeitos += 1
    },
    avancarRev: () => {
      rev += 1
    },
    lerWaitsEndedInViews: () => waitsEndedInViews,
    zerarWaitsEndedInViews: () => {
      waitsEndedInViews = false
    },
  })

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
    get rev() {
      return rev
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


    ...metodosDosJogadores,

    ...metodosDasRevelacoes,

    ...metodosDaDifusao,

    ...metodosDosAvisos,

    ...metodosDosConvites,
    ...metodosDosPuzzles,

    ...metodosDoTiro,


  }
  return api
}
