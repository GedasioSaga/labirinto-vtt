import { coresDosPinos } from '../lib/marcadorDeContinente'
import { rodarRotaProtegida } from '../lib/fio/rotaProtegida'
import { criarCenariosNaSessao } from './cenariosNaSessao'
import { criarEstadoPorConexao, criarEstadoPorJogador } from './registroDeEstado'
import type { HostSession, HostSessionOptions } from './contratoDaSessao'
import { type PlayerMemory, type SceneMemory } from './memoriaNoHost'
import { sameViewInputs, type SentView, type ViewInputs } from './telaEnviadaNoHost'
import type { CenarioLidoMessage } from './protocol'
import type { CondicaoPropria, DoorState, HazardKind, MapData, Pin, RegionPoint, Token, TokenContract, Wall } from '../types/map'
import { hazardPresence, newHazardEntries, type HazardEntry } from '../lib/hazards'
import { areaTriggerPresence, newAreaTriggerEntries, regionAreaName, type AreaTriggerPresence } from '../lib/areaTriggers'
import { isContractDue, type LoanTerms } from '../lib/tokenLoan'
import { tokenAsSeenByPlayer } from '../lib/tokenPublicName'
import { createExploration, encodeExploration, forgetInside, markRings, mergeExploration } from '../lib/exploration'
import { abaloSetaForPlayer, alarmForPlayer, allPlayerTokens, fichasNaCamadaDoJogador, filterFloorMemory, filterMapForGroup, filterMapForPlayer, noiseCueForPlayer, ownTokensInView, pisoDoGrupo, pisoDoJogador, playerEyeTokens, comCegueira, raioDoPeriodo, roomClueForPlayer, salasSecretasPara, sceneNameForPlayer, type GroupViewer, type OwnTokenElsewhere, type PlayerClueContent, type PlayerMapView, type SceneAlarm, type TrancasDaCena } from '../lib/fogFilter'
import { faixaDoAbalo, type AbaloContagem, type AbaloFaixa } from '../lib/abalo'
import { secureRollDie, type HostDiceRoll } from '../lib/dice'
import { MS_POR_MINUTO, type FimDaEspera, type MinhaEspera } from '../lib/encontroMarcado'
import { CLUEBOOK_MAX_CLUES } from '../lib/clues'
import { periodoDaCena, raioNoPeriodo, type PeriodoLido } from '../lib/periodo'
import { sameBuilding, sortFloorLabels } from '../lib/buildingFloors'
import { clampNoiseRangeCells } from '../lib/noise'
import { guardarPeca, progressoDasColecoes, type ColecoesDoJogador, type PecaDeColecao } from '../lib/colecao'
import { tokensOccupy } from '../lib/movementRules'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { type LadoDaPorta } from '../lib/ferrolho'
import { criarDancaNoHost, type EfeitosDaDanca } from './dancaNoHost'
import { criarFogoNoHost } from './fogoNoHost'
import { criarBolhaNoHost } from './bolhaNoHost'
import { criarAlavancaNoHost } from './alavancaNoHost'
import { criarPescaNoHost } from './pescaNoHost'
import { criarTiroNoHost } from './tiroNoHost'
import { criarJogoDeMesaNoHost } from './jogoDeMesaNoHost'
import { catalogoDosJogosDeMesa } from '../lib/catalogoDosJogosDeMesa'
import { criarBatalhaNoHost } from './batalhaNoHost'
import { criarBatalhaDBTNoHost } from './batalhaDBTNoHost'
import { sameDestination } from '../lib/pinTravel'
import { vehicleCarrying } from '../lib/vehicle'
import type { SavedSeat, SavedSeatExploration, SavedSeatNotes } from '../lib/savedTable'
import { type PersonalNote } from '../lib/minhasNotas'
import { companionsNear, type Companion } from '../lib/travelTogether'
import {
  type PointActionKind,
} from '../lib/pointActions'
import { podeAcompanhar } from '../lib/congelar'
import { type ObjetoEmJogo } from './objetoNoHost'
import {
  type PuzzleAberto,
} from './puzzleNoHost'
import { paraOAliado } from './fichaDoAliado'
import { papeisDaBiblioteca, type PapeisDosDocumentos } from '../documentos/recorte'
import type { Documento } from '../documentos/tipos'
import { VISION_FACTOR_DEFAULT, playerVisionRadius, readSceneVisionCells } from '../lib/sceneVision'
import {
  chatSendReqIdOf,
  parsePlayerMessage,
  type ChatEntry,
  type ClueEntry,
  type CallRaiseMessage,
  type FloorMemoryWire,
  type FloorsWire,
  type HostMessage,
  type JoinMessage,
  type PinReadMessage,
  type PartyMember,
  type PartyWhere,
  type PlayerMessage,
  type SeatClaimMessage,
  type SecretCheckAnswerMessage,
  type TokenActionRequestMessage,
  type WaitSetMessage,
} from './protocol'
import { AWAY_NOTES_MAX, clampAlarmText, clampNoteText, clampSecretCheckLabel, NOTEBOOK_MAX_NOTES, PARTY_TOKEN_IDS_MAX, TRAVEL_REQUEST_MIN_INTERVAL_MS, TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS, VIEW_RESYNC_MIN_INTERVAL_MS, VIEW_REJECTED_MIN_INTERVAL_MS, type ViewRejectedMessage, type NoteEntry } from './protocol'
import { distanceInCells, type TokenActionRejection } from '../lib/tokenActions'
import { CHAT_HISTORY_MAX } from '../lib/chat'
import { type CaravanMemory } from '../lib/caravan'
import { fichasCegasDoMapa } from '../lib/cegueira/fichasCegas'
import { type Personagem } from '../lib/personagem'
import { mapaComAsAurasDasFormas } from '../lib/auras'
import type { SistemaDeRpg } from '../lib/sistemaDeRpg'
import { type MarcaDaBase } from './nuvem/emissor'
import { parseMochilaPlayerMessage } from './protocoloDaMochila'
import { parseTrocaPlayerMessage, type TrocaPlayerMessage } from './protocoloDaTroca'
import { toWorld, sceneKey, allScenes, sceneChangedFor, tableSceneKey, MAX_TABLE_SCREENS, type HostScene, type HostWorld } from './sessao/mundoDaSessao'
import { valorDoFio, addToSet, normalizeName, porAtravessarNoFio } from './sessao/utilidadesDaSessao'
import { type PlayerStatus, type Outbound, type TokenActionRequest, type MasterCall, type CallTarget } from './sessao/tiposDosPedidos'
import { type HostResult, type AreaTriggerEntryNotice, type HazardEntryNotice, type PlayerInfo } from './sessao/resultadoDaSessao'
import { TOKEN_ACTION_MIN_INTERVAL_MS, CALL_MIN_INTERVAL_MS, MAX_SCENE_NOTES, SEAT_CLAIM_MIN_INTERVAL_MS, PATCH_MIN_SNAPSHOT_LENGTH, MAX_SECRET_CHECKS } from './sessao/limitesDaSessao'
import { isSecretCheckSettled, type OpenCall, type SecretCheckRecord, type PlayerWait, type PendingLetter, type PendingTravel, type PendingDoor, type PendingHide, type PendingItem, type PendingTokenAction, type PendingPurchase, type Ferrolho, type Barra, type PendingBarDispute, type PendingTrade, type ValidTravel, type PlayerRecord } from './sessao/registrosDaSessao'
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
  const players = new Map<string, PlayerRecord>() // playerId -> registro
  const byClient = new Map<string, string>() // clientId conectado -> playerId
  const ownership: Record<string, string[]> = {}
  // Por playerId (não clientId): sobrevive a reconexão/resume; só o kick apaga.
  // Dentro, uma memória por CENA (chave `sceneKey`), na ordem do último uso:
  // a primeira é a menos recente, a que sai quando passa do teto.
  // `doors`: último estado de cada porta que o jogador VIU (por id da parede).
  const memories = porJogador.registrar('jogador', new Map<string, Map<string, PlayerMemory>>())
  // MEMÓRIA POR FICHA — por id da ficha, uma memória por cena (mesma ordem e
  // mesmo teto de `memories`): o que a ficha viu enquanto era olho de algum
  // jogador. Quem passa a segurar a ficha soma isto à própria memória. O kick
  // NÃO apaga: é o que o próximo jogador herda.
  const tokenMemories = new Map<string, Map<string, SceneMemory>>()
  // Relógio das portas lembradas: sobe a cada snapshot (ver `SceneMemory.doorSeen`).
  let memorySeq = 0
  // LUGARES — por playerId: quantas memórias de cena ele já teve. Dá o id da
  // próxima (`PlayerMemory.place`) sem nunca repetir um que ele já viu. Um
  // contador e não `randomId`: o id só precisa não dizer nada da cena, e o
  // contador de UM jogador só conta o que ele mesmo visitou. Só o kick apaga.
  const placeCounters = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: a cena em que o jogador foi visto por último. Desempata
  // quando ele tem token em mais de uma cena — sem isto, o mestre trocar a
  // cena do editor mudaria a cena do jogador junto.
  const currentScene = porJogador.registrar('jogador', new Map<string, string>())
  // Por playerId: a cena da AVENTURA (sceneId) que o jogador sabe que é a
  // dele — a do último recorte mandado, ou a do último `scene.changed`. Quando
  // a ficha dele aparece em outra sem que a sessão tenha avisado (veículo,
  // "Levar para…"), o broadcast avisa. Mapa solto e espera não entram.
  const toldScene = porJogador.registrar('jogador', new Map<string, string>())
  // Por playerId: VEÍCULO — a cena (sceneId) para onde a ficha dele foi a
  // bordo do veículo que OUTRO jogador dirigiu pelo pino. O broadcast que
  // avisa a troca (`carriedAway`) diz "Você viajou no veículo" (`by:
  // 'veiculo'`) em vez de "O mestre levou você". Vale uma vez (o aviso a
  // consome), e só se a cena bater.
  const viajouNoVeiculo = porJogador.registrar('jogador', new Map<string, string>())
  // Por playerId: o pedido de passagem que espera o mestre (no máximo um).
  const pendingTravels = new Map<string, PendingTravel>()
  /**
   * VOLTO JÁ: quem avisou que saiu da mesa. A ficha fica travada, o pedido de
   * passagem fica suspenso (não morre com a conexão) e o "Deixar ir" espera a
   * volta. Sai ao voltar ou ao ser expulso; sobrevive à queda e à retomada.
   */
  const awayPlayers = porJogador.registrar('jogador', new Set<string>())
  // Por `playerId|cena|pino`: quando o jogador pediu por último aquele pino.
  // Só entra pino que existe na cena dele (ver `handleTravelRequest`).
  const lastTravelRequestAt = new Map<string, number>()
  // Por playerId: o último pedido de passagem, de qualquer pino. Sobrevive ao
  // disconnect; só o kick apaga.
  const lastTravelRequestByPlayer = new Map<string, number>()
  // Por playerId: reconectar não zera o limite de 1 sinal por segundo. Guarda
  // também o ponto e se os colegas já receberam, para o "Sinalizar" do menu
  // estender aos colegas o sinal que o toque longo mandou só ao mestre.
  const lastSignal = porJogador.registrar('jogador', new Map<string, { at: number; x: number; y: number; relayed: boolean }>())
  // ESPIAR — por playerId: a última espiada (ou tentativa). Sobrevive ao
  // disconnect, como o limite do pedido de passagem; só o kick apaga.
  const lastPeekAt = new Map<string, number>()
  // Por playerId: mesmo limite para o pedido de abrir/fechar porta.
  const lastDoorToggleAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: a última rolagem de dado (DICE_ROLL_MIN_INTERVAL_MS). Reconectar não zera.
  const lastDiceRollAt = porJogador.registrar('jogador', new Map<string, number>())
  const rollDie = options.rollDie ?? secureRollDie
  // Por playerId: última troca de ficha aceita ("Olhar por…").
  const lastViewSwitchAt = porJogador.registrar('kick', new Map<string, number>())
  /** Última tentativa na fechadura, por jogador (`LOCK_ANSWER_MIN_INTERVAL_MS`). */
  const lastLockAnswerAt = new Map<string, number>()
  /** Última marca cravada (ou tentada), por jogador (`MARCA_INTERVALO_MS`). */
  const lastMarkAt = new Map<string, number>()
  // Por playerId: PISOS NA MESMA CENA — o limite da troca de piso pela escada.
  const lastPisoChangeAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: VEÍCULO — o limite do "Subir"/"Descer" (`VEHICLE_ACTION_MIN_INTERVAL_MS`).
  const lastVehicleActionAt = new Map<string, number>()
  // Por playerId: janela corrente do teto de lotes de laser (PLAYER_LASER_MAX_PER_WINDOW).
  const laserWindows = porJogador.registrar('jogador', new Map<string, { start: number; count: number }>())
  // Por playerId: COMPARTILHAR COM O MESTRE — janela do teto (MEDIDA_MAX_POR_JANELA)
  // e quem tem medida na tela do mestre agora (a queda apaga só a de quem tem).
  const medidaWindows = new Map<string, { start: number; count: number }>()
  const medidasNoMestre = new Set<string>()
  // Por playerId: conexões que receberam algum ponto do gesto em curso, e a
  // cena (`sceneKey`) onde o gesto acontece. O `off` vai só a elas — a quem
  // nada viu, nem o aviso de que o gesto acabou. Lote vindo de outra cena
  // (off perdido na viagem) recomeça a lista: ela nunca atravessa cena.
  const laserRecipients = porJogador.registrar('conexao', new Map<string, { scene: string; clients: Set<string> }>())
  // Por playerId: como a MESA lê o gesto em curso — `key` opaca do rastro e,
  // por conexão que recebeu ponto, o nome e a cor da ficha COMO AQUELE jogador
  // a vê (`signalOriginFor`). O `off` repete o mesmo; some quando o gesto acaba.
  const laserTableOrigins = new Map<string, { key: string; byClient: Map<string, { from: string; color: string }> }>()
  // Por playerId: o pedido da porta trancada que espera o mestre (no máximo um).
  const pendingDoors = porJogador.registrar('conexao', new Map<string, PendingDoor>())
  // Por playerId: o mesmo limite do toque, para o pedido da porta trancada.
  const lastDoorRequestAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: o pedido de esconder-se que espera o mestre (no máximo um).
  const pendingHides = porJogador.registrar('conexao', new Map<string, PendingHide>())
  // Por playerId: o último pedido de esconder-se. Sobrevive ao disconnect; só o kick apaga.
  const lastHideRequestAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: o pedido de item que espera o mestre (no máximo um).
  const pendingItems = porJogador.registrar('conexao', new Map<string, PendingItem>())
  // TROCA COM NPC (N1): por requestId, o pedido ao NPC que espera o mestre (até `PEDIDOS_AO_NPC_MAX` por jogador).
  const pedidosAoNpc = new Map<string, { playerId: string; msg: TrocaPlayerMessage }>()
  /** BAÚ, CAIXA E BARRIL: a abertura em jogo na tela de cada jogador (uma por vez; pedir outra troca). */
  const objetosEmJogo = new Map<string, ObjetoEmJogo>()
  /**
   * PUZZLES — por playerId: o puzzle em que ele está dentro agora (um por vez;
   * entrar em outro troca). Sobrevive à queda: quem recarrega a página volta
   * para dentro (`entryOutbound`). Sai com o "Sair", o kick e o esquecer.
   */
  const puzzlesAbertos = porJogador.registrar('jogador', new Map<string, PuzzleAberto>())
  /** PUZZLES — por clientId: a última vista mandada (o texto), para só mandar a que mudou. */
  const vistasDoPuzzleEnviadas = porConexao.registrar('conexao', new Map<string, string>())
  /** FECHADURAS — por playerId e parede: até quando (ms do host) ele está sem fôlego para arrombar aquela porta. */
  const semFolegoNasPortas = porJogador.registrar('jogador', new Map<string, Map<string, number>>())
  const pecaDoAcervo = options.pecaDoAcervo ?? (() => null)
  /**
   * DOCUMENTOS: a biblioteca do app (o texto mora nela, nunca no mapa). Ausente =
   * nenhuma: nenhum papel sai no recorte e toda leitura é recusada com `apagado`.
   */
  const bibliotecaDeDocumentos = options.documentosDaBiblioteca ?? ((): readonly Documento[] => [])
  // O título e o papel de cada documento, refeitos só quando a biblioteca troca (a store troca o array a cada gravação).
  let papeisGuardados: { de: readonly Documento[]; papeis: PapeisDosDocumentos } | null = null
  const papeisDaSessao = (): PapeisDosDocumentos => {
    const documentos = bibliotecaDeDocumentos()
    if (papeisGuardados === null || papeisGuardados.de !== documentos) papeisGuardados = { de: documentos, papeis: papeisDaBiblioteca(documentos) }
    return papeisGuardados.papeis
  }
  const documentoDaBiblioteca = (docId: string): Documento | null => bibliotecaDeDocumentos().find((documento) => documento.id === docId) ?? null
  // DOCUMENTOS — por playerId: a última leitura pedida no mapa. Cada uma refaz o recorte dele; o dedo nervoso não vira laço.
  const ultimaLeituraEm = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: o mesmo limite do toque na porta, para "Pegar" e para "Dar a…".
  const lastItemTakeAt = porJogador.registrar('jogador', new Map<string, number>())
  const lastItemGiveAt = porJogador.registrar('jogador', new Map<string, number>())
  // LOJA — por playerId: o "Quero" que espera o mestre (no máximo um) e o
  // último "Quero" tentado (`PEDIDO_LOJA_MIN_INTERVAL_MS`). Só o kick apaga o limite.
  const pendingPurchases = porJogador.registrar('conexao', new Map<string, PendingPurchase>())
  const lastPurchaseAt = porJogador.registrar('jogador', new Map<string, number>())
  // MOEDAS E TROCA — por offerId: a oferta do mestre aberta (no máximo uma
  // por jogador); por playerId: o mesmo limite da porta para o "Pagar a…".
  const pendingTrades = new Map<string, PendingTrade>()
  const lastCoinsGiveAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: o mesmo limite do toque na porta, para puxar a alavanca.
  const lastLeverAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: a porta que ele espia agora (uma só), na cena em que espiou,
  // até quando. Vencida, some na próxima leitura; o kick apaga.
  const peeks = porJogador.registrar('jogador', new Map<string, { sceneKey: string; wallId: string; until: number }>())
  // Por playerId: limite da foto nova do próprio token (só da foto, ver TOKEN_PHOTO_MIN_INTERVAL_MS).
  const lastTokenPhotoAt = porJogador.registrar('jogador', new Map<string, number>())
  // FICHA DE PERSONAGEM — por playerId: os instantes dos pedidos da janela (PERSONAGEM_PEDIDOS_POR_JANELA).
  const pedidosDePersonagem = porJogador.registrar('jogador', new Map<string, number[]>())
  // LIVRO DE REGRAS — por playerId: os instantes dos pedidos do livro na janela (LIVRO_PEDIDOS_POR_JANELA).
  const pedidosDoLivro = porJogador.registrar('jogador', new Map<string, number[]>())
  // LIVRO DE REGRAS — as partes de cada sistema, pela referência: partir o
  // livro é um JSON.stringify de ~127 KB, feito uma vez e não a cada jogador.
  const partesPorSistema = new WeakMap<SistemaDeRpg, string[] | null>()
  // FICHA DE PERSONAGEM — por clientId: o que a conexão já recebeu. O sistema
  // e os personagens pela REFERÊNCIA (a aventura troca o objeto quando grava),
  // as fichas dela pelo texto. Só sai de novo o que mudou: o retrato (até 48
  // mil caracteres) não viaja a cada recorte. Ausente = nada enviado.
  // LOBBY: `personagens` é também a BASE da edição do jogador, e `marca` a rev da nuvem de quando eles saíram.
  const personagensEnviados = new Map<string, { sistema: SistemaDeRpg | null; personagens: readonly Personagem[]; tokens: string; marca: MarcaDaBase }>()
  // LINHA 6 DA FILA DO LABORATÓRIO (`condicoes.criadas`), por clientId: as fichas e a lista do mestre de quando a
  // conta saiu (as mesmas referências pulam a conta) e o texto do que saiu. Ausente = nada enviado (vale o vazio).
  const criadasEnviadas = new Map<string, { personagens: readonly Personagem[]; criadas: readonly CondicaoPropria[] | undefined; texto: string }>()
  // CABINE DE TRANSPORTE — por playerId: o último "Chamar a cabine". Só o kick apaga.
  const lastCabineCallAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: ajuste do mestre sobre `options.visionRadius`; só o kick apaga.
  const visionOverrides = porJogador.registrar('jogador', new Map<string, number>())
  // TEXTO DA SALA — por playerId, por mapa (`MapData.id`): as Salas com texto
  // em que ele já entrou. Sobrevive a reconexão e a "Esconder planta" (o cartão
  // não repete); só o kick apaga.
  const enteredRooms = porJogador.registrar('jogador', new Map<string, Map<string, Set<string>>>())
  // MEMÓRIA DA PLANTA: o explorado de cada memória no último recorte (`explorationGrewSince`).
  const bitsAtLastCut = new WeakMap<PlayerMemory, Uint8Array>()
  // Por sceneId da aventura: o último recado mandado para a cena. É o que
  // quem chega ou volta recebe. Na ordem do último recado (a primeira sai no teto).
  const lastNoteByScene = new Map<string, NoteEntry>()
  // Por playerId: o caderno, só com recados que ESTE jogador recebeu, do mais
  // antigo ao mais novo. Sobrevive a disconnect/resume; só o kick apaga.
  const notebooks = porJogador.registrar('jogador', new Map<string, NoteEntry[]>())
  // Por playerId: a cena (sceneId, ou `null` sem cena) em que o último recado
  // de chegada já foi avaliado. Mudou, é chegada: vale o último recado de lá.
  const noteSceneOf = porJogador.registrar('jogador', new Map<string, string | null>())
  // Por playerId: os recados mandados à cena dele enquanto ele estava fora do
  // ar, do mais antigo ao mais novo. A volta (join/resume) entrega e esvazia;
  // o kick apaga.
  const awayNotes = porJogador.registrar('kick', new Map<string, NoteEntry[]>())
  // MINHAS PISTAS — por playerId: o caderno de pistas, da mais antiga à mais
  // nova. `source` (pino ou Sala + mapa) é a chave de "já tenho esta" e NUNCA
  // sai pela rede: o jogador só vê o `id` que o host inventou. Sobrevive a
  // disconnect/resume; só o kick apaga.
  // `peca`: a peça de coleção que o pino era quando foi lido (vai junto se a
  // pista for mostrada a um colega). Também nunca sai pela rede assim.
  const cluebooks = porJogador.registrar('jogador', new Map<string, { source: string; entry: ClueEntry; peca: PecaDeColecao | null }[]>())
  // COLEÇÃO DE PISTAS — por playerId: as peças que ESTE jogador juntou, por
  // coleção. Fica fora do caderno de pistas (que tem teto): a peça continua
  // contada mesmo que a pista dela saia do caderno. Só o kick apaga.
  const colecoesByPlayer = porJogador.registrar('jogador', new Map<string, ColecoesDoJogador>())
  // Por playerId: os pinos do ÚLTIMO recorte mandado (já passados pelo
  // `pinForPlayer`) e o mapa de onde vieram. É o que o jogador está vendo: só
  // pino daqui vira pista. `caladas`: os "?" que ele veria se tivesse entrada
  // para ele (`PlayerMapView.perguntasCaladas`), para o "Dizer agora" a todos.
  const seenPins = porJogador.registrar('jogador', new Map<string, { mapId: string; pins: Pin[]; caladas: ReadonlySet<string> }>())
  // Por playerId: quando a última pista mostrada chegou a um colega.
  const lastClueShowAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: "Fator de visão" (vale em toda cena); ausente = x1,0. Só o kick apaga.
  const visionFactors = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: quando o último "Mostrar meu mapa a…" dele chegou a alguém.
  const lastMapShareAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: quando o último caminho da régua passou pelos filtros de quem ele mostrou.
  const lastRouteShowAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por pinId: quem vê o pino ("Só estes"). Ausente = Todos. O kick tira o
  // jogador de toda lista; o registro de quem só caiu fica (resume).
  const pinAudiences = new Map<string, Set<string>>()
  // TELA DA MESA: conexões de espectador. Nunca entram em `byClient` nem em
  // `players` — não têm ficha, memória nem nome na lista do mestre.
  const tableClients = new Set<string>()
  // A cena que a tela mostra (`tableSceneKey`); `null` = a tela espera.
  let tableSceneChoice: string | null = null
  // Separada do código da sala (que todo jogador tem) e de `randomId` (ids de
  // jogador): só quem tem o link da TV entra como tela.
  const tableKey = options.tableKey ?? crypto.randomUUID()
  // Ids das cenas pausadas pelo mestre. Não vai para o arquivo do mapa: é
  // estado da mesa de hoje, não da aventura.
  const pausedScenes = new Set<string>()
  // Por clientId: o último `scene.paused` mandado (ausente = nada, que o
  // jogador lê como "não pausada"). Por conexão, e não por jogador: quem
  // reconecta abre tela nova, sem o aviso, e precisa receber de novo.
  const pausedSent = porConexao.registrar('conexao', new Map<string, boolean>())
  // Por clientId: a última lista de companheiros enviada àquela conexão (JSON).
  // Por conexão, e não por jogador: quem reconecta tem tela nova e precisa da
  // lista de novo, mesmo que nada tenha mudado para ele.
  const lastPartySent = new Map<string, string>()
  // Por playerId: o recado só para ele que ainda não chegou (estava fora). Só o
  // último: o cartão do jogador mostra um recado por vez. Sai com o próximo mapa dele.
  const pendingNotes = porJogador.registrar('jogador', new Map<string, NoteEntry>())
  // Por playerId: o chamado aberto dele (no máximo um).
  const openCalls = porJogador.registrar('conexao', new Map<string, OpenCall>())
  // Por playerId: quando o último chamado NOVO dele entrou. Sobrevive ao disconnect; só o kick apaga.
  const lastCallAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId de quem entrou agora: a Ana (fora) que ele talvez seja, até o
  // mestre responder "voltou?". Só do mestre; nada disto vai pela rede.
  const pendingReturns = porJogador.registrar('conexao', new Map<string, string>())
  // Por tokenId: a ficha de quem está fora que outro jogador joga agora. A
  // ficha fica em `ownership` dos DOIS (o dono continua dono; quem a joga a
  // move e vê por ela); a volta do dono a tira de quem a jogava.
  const loans = new Map<string, { ownerId: string; borrowerId: string }>()
  let callSeq = 0
  // Por requestId: ações no ponto à espera do mestre. Sobrevivem à queda da
  // conexão (o mestre ainda quer ler "procuro armadilha aqui"); só a resposta
  // e o kick apagam.
  const pendingPointActions = new Map<string, { playerId: string; action: PointActionKind }>()
  // Por playerId: último pedido de ação no ponto aceito pelo intervalo mínimo.
  const lastPointActionAt = new Map<string, number>()
  // Retomar a mesa: assentos guardados que ninguém reclamou ainda, e o assento
  // que cada jogador reclamou (por playerId), para o "Desfazer" do mestre.
  const pendingSeats: SavedSeat[] = (options.restoreSeats ?? []).map((seat) => ({ ...seat, tokenIds: [...seat.tokenIds] }))
  // O mapa explorado de cada assento que ainda não voltou, pelo nome normalizado.
  // O primeiro com o nome vale (é o que a mesa gravou para ele).
  const pendingExploration = new Map<string, SavedSeatExploration>()
  for (const seat of options.restoreExploration ?? []) {
    const key = normalizeName(seat.name)
    if (!pendingExploration.has(key)) pendingExploration.set(key, seat)
  }
  // MINHAS NOTAS — por playerId: a lista inteira de anotações pessoais dele, de
  // todos os mapas. Só volta a ele mesmo (`mynotes.book`); sobrevive a queda e
  // resume. Quem sai da lista (kick, dispensa, "Passar fichas e mapa a…") não
  // leva as notas para ninguém: elas voltam a `parkedMyNotes`, pelo nome.
  const myNotes = new Map<string, PersonalNote[]>()
  const lastMyNotesAt = new Map<string, number>()
  // As notas guardadas de quem ainda não entrou nesta sala, pelo nome
  // normalizado (`normalizeName`). O primeiro com o nome vale.
  const parkedMyNotes = new Map<string, SavedSeatNotes>()
  for (const seat of options.restoreMyNotes ?? []) {
    const key = normalizeName(seat.name)
    if (!parkedMyNotes.has(key)) parkedMyNotes.set(key, { name: seat.name, notes: seat.notes.map((note) => ({ ...note })) })
  }
  // `exploration`: o que o assento trouxe, para o "Desfazer" devolvê-lo intacto;
  // `restoredMapIds`: as cenas cuja memória veio dele.
  const claimedSeats = porJogador.registrar('jogador', new Map<string, { seat: SavedSeat; given: string[]; exploration: SavedSeatExploration | undefined; restoredMapIds: string[] }>())
  // AJUDANTE CONTRATADO — por id da ficha: a quem ela está emprestada e o
  // acordo. Mora aqui, junto de `ownership`, porque o acordo não pode durar
  // mais que a posse que descreve. Invariante: só existe enquanto
  // `ownership[playerId]` tem a ficha (`loansFor` confere de novo).
  // Nome próprio (`helperLoans`) para não colidir com o `loans` (ownerId/borrowerId)
  // da ficha-jogada-por-outro-enquanto-dono-está-fora, logo acima — são DUAS features distintas.
  const helperLoans = new Map<string, { playerId: string; contrato: TokenContract }>()
  // CORREIO — por id do bilhete: os que esperam o mestre, na ordem de chegada.
  // Só memória da sessão: fechar a sala perde o que estava no correio.
  const pendingLetters = new Map<string, PendingLetter>()
  // Por playerId: quando o último bilhete dele chegou ao mestre. Só o kick apaga.
  const lastLetterAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: ids (do caderno) dos bilhetes entregues com ele fora do ar ou na
  // tela de espera. Saem como `unread` no caderno da volta até ele voltar jogando:
  // sem isso o bilhete chegava mudo.
  const unseenLetters = porJogador.registrar('jogador', new Map<string, Set<string>>())
  // CHAT DOS JOGADORES — as últimas `CHAT_HISTORY_MAX` de cada canal. A sala
  // abre com a conversa guardada (`restoreChat`); cada linha nova sai em
  // `chatAppended` para o integrador gravar. A cena é pela chave (`sceneKey`),
  // que nunca sai para o jogador: ele só lê 'cena' ou 'global'.
  const copyChatEntry = (entry: ChatEntry): ChatEntry => ({ ...entry, mentions: [...entry.mentions] })
  const globalChat: ChatEntry[] = (options.restoreChat?.global ?? []).slice(-CHAT_HISTORY_MAX).map(copyChatEntry)
  const sceneChats = new Map<string, ChatEntry[]>()
  for (const { key, messages } of options.restoreChat?.scenes ?? []) {
    if (messages.length > 0 && !sceneChats.has(key)) sceneChats.set(key, messages.slice(-CHAT_HISTORY_MAX).map(copyChatEntry))
  }
  // As linhas que vieram do disco: para o mestre, já lidas. Não muda depois de criada.
  const chatRestoredIds: ReadonlySet<string> = new Set([globalChat, ...sceneChats.values()].flatMap((list) => list.map((entry) => entry.id)))
  // Por playerId: o relógio do ritmo de envio (`takeChatTurn`). Só o kick apaga.
  const chatPace = porJogador.registrar('jogador', new Map<string, number>())
  // Por clientId: a cena do último `chat.history` de 'cena' que a conexão
  // recebeu (`null` = nenhuma). Diferente da de agora, sai a história da nova.
  const chatSceneSent = porConexao.registrar('conexao', new Map<string, string | null>())
  // Por clientId: a conexão já recebeu o Global (joga com ficha). Sai ao
  // perder a ficha: o Global é só de quem joga.
  const chatGlobalSent = porConexao.registrar('conexao', new Set<string>())
  // MARCA "VAMOS PARA CÁ" — por playerId: a marca dele e a cena (`sceneKey`)
  // e o piso onde a pôs. Uma por jogador; fica até ele tirar, perder a ficha
  // ou sair daquela cena ou piso (`pruneDestinations`). Sobrevive a
  // disconnect; só o kick apaga.
  const destinations = porJogador.registrar('jogador', new Map<string, { scene: string; piso: number; x: number; y: number }>())
  // Por playerId: quando pôs a última marca (DESTINATION_MIN_INTERVAL_MS).
  const lastDestinationAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: a última lista de marcas mandada a ele (JSON). Só sai lista
  // nova quando muda; ausente = nada mandado nesta conexão (vale lista vazia).
  const sentDestinations = porJogador.registrar('conexao', new Map<string, string>())
  // Por playerId: o pedido de ficha de quem chegou sem personagem, à espera do
  // mestre (no máximo um). Morre com a queda, a resposta, ou a ficha que chega.
  const pendingSeatClaims = porJogador.registrar('conexao', new Map<string, { requestId: string; tokenId: string }>())
  // Por playerId: quando o mestre disse "Não" ao último pedido de ficha dele.
  const lastSeatClaimDeniedAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por clientId: a última lista de fichas livres enviada àquela conexão (JSON).
  // Por conexão, e não por jogador: quem reconecta tem tela nova.
  const lastSeatOptionsSent = porConexao.registrar('conexao', new Map<string, string>())
  // Por id de ficha secreta, escada secreta ou zona oculta: a quem o mestre
  // revelou ("Revelar para…"). Ausente = ninguém. O kick tira o jogador.
  const secretReveals = new Map<string, Set<string>>()
  // Por id de CENA da aventura: quem ganhou a planta pelo "Revelar planta
  // para…". Vale até o jogador chegar lá (e depois); "Esconder de novo" e o
  // kick tiram. Vive só nesta sessão, como o "Quem vê" dos pinos.
  const planGrants = new Map<string, Set<string>>()
  // Por pinId: quem recebeu o pino COM o texto (painel Pistas). Só entra pino
  // que saiu de verdade num recorte: o tamanho fica preso aos pinos reais, e o
  // `pin.read` de um id inventado nunca vira chave aqui. O kick tira o jogador.
  const pinReceived = new Map<string, Set<string>>()
  // Por pinId: quem abriu o cartão. Subconjunto de `pinReceived`.
  const pinRead = new Map<string, Set<string>>()
  // "!" CENÁRIO (P4): por pino, por jogador, lendo ou leu. Só nesta sessão; o kick tira o jogador.
  const cenarios = criarCenariosNaSessao()
  // Por id de teste secreto, na ordem em que o mestre pediu (a do Map). Até
  // `MAX_SECRET_CHECKS`: sai primeiro o encerrado ou já respondido por todos,
  // e só sem nenhum desses o mais antigo (encerrado, com aviso). O kick tira o jogador.
  const secretChecks = new Map<string, SecretCheckRecord>()
  // MINIGAME DE DANÇA: a dança ativa (uma por vez) e a última, para o painel.
  const dancaNoHost = criarDancaNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId() })
  // MINIGAME FOGO NA FLORESTA: o incêndio ativo (um por vez) e o último, para o painel.
  const fogoNoHost = criarFogoNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId() })
  // MINIGAME BOLHA D'ÁGUA: a partida ativa (uma por vez) e a última, para o painel.
  const bolhaNoHost = criarBolhaNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId() })
  // MINIGAME ALAVANCA DA PONTE: a rodada ativa (uma por vez) e a última, para o painel. O relógio é o da sessão.
  const alavancaNoHost = criarAlavancaNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId(), agora: () => now() })
  // MINIGAME DE PESCA: uma sessão por pino (a de agora ou a última), para o painel.
  const pescaNoHost = criarPescaNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId() })
  // MINIGAME DE TIRO: uma barraca por pino (a de agora ou a última), com as tentativas de cada um.
  const tiroNoHost = criarTiroNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId(), agora: () => now() })
  // JOGOS DE MESA: convites e partidas nas mesas do mapa, só na memória do host, com os motores do app (o teste injeta outro).
  const jogoDeMesaNoHost = criarJogoDeMesaNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId(), catalogo: options.jogosDeMesa ?? catalogoDosJogosDeMesa })
  /** O fim da partida de quem foi dispensado: o `dismissPlayer` só devolve sim/não, e a ponte envia logo depois. */
  const saidasDeMesaAEnviar: Outbound[] = []
  // BATALHA F1: o recorte da ordem dos turnos por conexão e os pedidos do jogador.
  // `paraOAliado` (net/fichaDoAliado.ts): o funil da lista do jogador (`paraOFio`), sem a lista de documentos do dono.
  const batalhaNoHost = criarBatalhaNoHost({ ponte: options.ponteDaBatalha, agora: () => now(), paraOFio: paraOAliado })
  // BATALHA DBT: o mesmo papel, com teto de pedidos, reqId e marca de efeito próprios.
  const batalhaDBTNoHost = criarBatalhaDBTNoHost({ ponte: options.ponteDaBatalhaDBT, agora: () => now() })
  // Sobe a cada `broadcast`: o pedido de batalha sabe se a store já mandou o recorte DE DENTRO da ação (`handleBatalha`).
  let broadcastsFeitos = 0
  // BROADCAST EM PARTES (O1): aviso de perigo de quem teve a tela adiada, por conexão; sai logo depois da tela dele.
  const avisosDepoisDaTela = new Map<string, Outbound[]>()
  // BATALHA F1 — por playerId: as fichas do último recorte que saiu para ele
  // (`snapshotFor`) e de que mapa. É o "o que a tela dele tem" da ordem dos
  // turnos: carta de ficha fora daqui não sai (Q1). O `sentViews` não serve
  // sozinho — a tela da entrada (`viewFor`) não passa por ele.
  const fichasDaTela = porJogador.registrar('kick', new Map<string, { mapId: string; fichas: readonly { id: string; name: string }[] }>())
  // O PASSO E A TELA DELE — por playerId: o mapa do último recorte que saiu
  // para ele (`snapshotFor`), por QUALQUER caminho: a entrada e o "olhar por
  // outra ficha" (`viewFor`), o broadcast e o reenvio (`viewIfChanged`, que o
  // troca pelo mesmo recorte com os arrays reaproveitados da tela anterior).
  // É o que ele está vendo: os objetos daqui dizem se a recusa do passo pode
  // ser "objeto" (`objetoNaTela`), e as paredes daqui são as que ele conhece
  // em batalha (`paredesDoRecorte`). O `sentViews` não serve, pelo mesmo
  // motivo de `fichasDaTela`: a tela da entrada não passa por ele, e ele é
  // esquecido para forçar a tela inteira. Este registro não decide envio
  // nenhum. Sem entrada = sem tela de cena: o passo responde como se ele não
  // visse nada (o lado que não conta nada).
  const telaDoJogador = porJogador.registrar('jogador', new Map<string, MapData>())
  // Quem recebeu `lobby.waiting` depois do último mapa: o cliente apagou o
  // cartão do teste secreto, então o próximo snapshot leva os pedidos de novo.
  const lostSecretCheckCard = porJogador.registrar('jogador', new Set<string>())
  // Por clientId: a última tela que a conexão recebeu (ver `SentView`).
  const sentViews = new Map<string, SentView>()
  // Por clientId: conexões que disseram (`view.patches`) que sabem aplicar `patch`.
  const patchClients = porConexao.registrar('conexao', new Set<string>())
  const patchMinSnapshotLength = options.patchMinSnapshotLength ?? PATCH_MIN_SNAPSHOT_LENGTH
  // Por playerId: limite do `view.resync` (VIEW_RESYNC_MIN_INTERVAL_MS).
  const lastResyncAt = porJogador.registrar('kick', new Map<string, number>())
  // Por playerId: limite do aviso `view.rejected` ao mestre (VIEW_REJECTED_MIN_INTERVAL_MS).
  const lastViewRejectedAt = porJogador.registrar('kick', new Map<string, number>())
  // Sobe a cada troca de posse: ela entra no recorte de todo jogador.
  let ownershipRev = 0
  // HOST RECALCULA SÓ A CENA QUE MUDOU — por playerId: com o que o último
  // recorte dele foi feito (`ViewInputs`). Ausente = o próximo broadcast
  // refaz. Raio e fichas entram na própria chave; quem mexe na memória dele
  // (revelar, esconder, viagem, recusa de edição) apaga a entrada, e o envio
  // que falhou para ele também (`sendFailed`).
  const lastViews = porJogador.registrar('recorte', new Map<string, ViewInputs>())
  // Sobe quando muda algo que entra no recorte de TODOS ("Quem vê" dos pinos).
  let viewEpoch = 0
  // AGIR SOBRE UMA FICHA — por playerId: o pedido que espera o mestre (no
  // máximo um; morre com a conexão) e a hora do último pedido (sobrevive ao
  // disconnect, como o limite do sinal; só o kick apaga).
  const pendingTokenActions = porJogador.registrar('conexao', new Map<string, PendingTokenAction>())
  const lastTokenActionAt = porJogador.registrar('jogador', new Map<string, number>())
  // ENCONTRO MARCADO — por playerId: a espera ativa (no máximo uma). Sobrevive
  // ao disconnect (a ficha continua lá, esperando); o kick e ficar sem ficha apagam.
  const waits = new Map<string, PlayerWait>()
  // Alguma espera acabou DENTRO dos recortes em curso (broadcast ou volta à
  // sala: colega chegou, saiu da cena, prazo passou): quem já tinha recebido o
  // recorte ainda vê a marca, e o integrador manda outro.
  let waitsEndedInViews = false
  // JOGADOR TRANCA — por cena (`MapData.id`, a chave da memória): o ferrolho
  // de cada porta (por id da parede) e a barra de cada pino de viagem. Estado
  // de jogo, como o pedido de passagem: vive na sessão, nunca no mapa do
  // mestre nem no disco. Só entra chave de parede/pino que existe na cena.
  const ferrolhos = new Map<string, Map<string, Ferrolho>>()
  const barras = new Map<string, Map<string, Barra>>()
  // Por playerId: a disputa na porta que espera o mestre (no máximo uma; morre com a conexão).
  const pendingBarDisputes = porJogador.registrar('conexao', new Map<string, PendingBarDispute>())
  let rev = 0
  // ZONA DE PERIGO: em que zona estava cada ficha de JOGADOR no último
  // broadcast, por cena (chave `sceneKey`). É daqui que sai "entrou agora".
  // Uma entrada por cena da aventura: não cresce além do número de cenas.
  const hazardSeen = new Map<string, Map<string, HazardEntry>>()
  // GATILHO DE ÁREA: a leitura anterior de cada cena (chave `sceneKey`) — quem
  // estava dentro de qual gatilho. Mesmo tamanho de `hazardSeen`.
  const triggerSeen = new Map<string, AreaTriggerPresence>()
  // ALARME PARA VÁRIAS CENAS: o alarme soando (no máximo um) e, por conexão,
  // o id do alarme que aquela tela mostra agora. É por clientId de propósito:
  // quem reconecta chega com tela limpa e precisa receber de novo.
  let alarm: SceneAlarm | null = null
  const alarmShown = new Map<string, string>()
  // CARAVANA: onde estava a caravana de cada mapa-mundi no último passo (chave
  // `sceneKey`). É por ele que se sabe QUAL ficha o mestre arrastou. Uma
  // entrada por cena com caravana: sai quando o grupo deixa a cena.
  const caravanAt = new Map<string, CaravanMemory>()

  /** Raio em px do jogador para cena SEM "Visão nesta cena": o do mestre ou o global (o de sempre). */
  const baseRadiusFor = (playerId: string): number => visionOverrides.get(playerId) ?? options.visionRadius
  const factorFor = (playerId: string): number => visionFactors.get(playerId) ?? VISION_FACTOR_DEFAULT
  /**
   * Raio do jogador: o de sempre (ou override do mestre), vezes o fator de
   * visão da cena quando há mapa para calcular ("Visão nesta cena"). Sem
   * `map` (usado pelo relógio da campanha, que aplica o próprio ajuste de
   * hora), sai só o raio de base.
   */
  const radiusFor = (playerId: string, map?: MapData): number =>
    map === undefined ? baseRadiusFor(playerId) : playerVisionRadius(map, baseRadiusFor(playerId), factorFor(playerId))

  /** Os acordos das fichas emprestadas a este jogador que ele ainda segura. */
  const loansFor = (playerId: string): Map<string, TokenContract> => {
    const owned = ownership[playerId] ?? []
    const mine = new Map<string, TokenContract>()
    for (const [tokenId, loan] of helperLoans) {
      if (loan.playerId === playerId && owned.includes(tokenId)) mine.set(tokenId, loan.contrato)
    }
    return mine
  }

  /** Tira a ficha de todo outro dono e dá a `playerId` (a regra de `assignToken`). */
  const giveToken = (playerId: string, tokenId: string): Outbound[] => {
    // Troca de posse: nenhuma tela sai do cache (`SentView.ownershipRev`).
    ownershipRev += 1
    const outbound: Outbound[] = []
    // Um token tem no máximo um dono: tira de quem tinha antes.
    for (const [owner, tokens] of Object.entries(ownership)) {
      if (owner === playerId) continue
      const wasPlaying = tokens.length > 0
      ownership[owner] = tokens.filter((t) => t !== tokenId)
      outbound.push(...waitingIfLostLast(owner, wasPlaying))
    }
    const current = ownership[playerId] ?? []
    if (!current.includes(tokenId)) ownership[playerId] = [...current, tokenId]
    return outbound
  }

  /** O nome da ficha como a MESA o lê (o público), para o recado da volta. */
  const publicTokenName = (tokenId: string, world: HostWorld): string => {
    for (const scene of allScenes(world)) {
      const token = scene.map.tokens.find((t) => t.id === tokenId)
      if (token !== undefined) return tokenAsSeenByPlayer(token, false).name
    }
    return ''
  }

  /**
   * Devolve ao mestre as fichas com prazo vencido em `now()`: sai da posse,
   * sai do acordo, e quem segurava recebe (se conectado) o recado da volta —
   * guardado no caderno dele — e a espera, se era a última ficha.
   */
  const expireDue = (world: HostWorld): Outbound[] => {
    const at = now()
    const outbound: Outbound[] = []
    for (const [tokenId, loan] of [...helperLoans]) {
      if (!isContractDue(loan.contrato, at)) continue
      helperLoans.delete(tokenId)
      const current = ownership[loan.playerId]
      if (current === undefined || !current.includes(tokenId)) continue
      // Troca de posse: a tela de quem segurava não pode sair do cache (`SentView.ownershipRev`).
      ownershipRev += 1
      ownership[loan.playerId] = current.filter((t) => t !== tokenId)
      const clientId = players.get(loan.playerId)?.clientId ?? null
      if (clientId !== null) {
        const name = publicTokenName(tokenId, world)
        const note: NoteEntry = { id: randomId(), text: `${name === '' ? 'Seu ajudante' : name} voltou ao mestre: o acordo acabou.`, at }
        rememberNote(loan.playerId, note)
        outbound.push({ clientId, msg: noteMessage(note) })
      }
      outbound.push(...waitingIfLostLast(loan.playerId, current.length > 0))
    }
    return outbound
  }

  /**
   * MODO BATALHA (B4): a cena está em batalha na sessão do mestre e a grade é
   * quadrada (os blocos são de casa quadrada; hex e triângulo andam como fora da batalha).
   */
  const emBatalha = (scene: HostScene): boolean => scene.map.gridShape === 'square' && options.getBatalha?.(tableSceneKey(scene)) === true

  /** Jogadores do conjunto, na ordem da sala (a do painel Grupo), não na ordem em que o mestre marcou. */
  const inRoomOrder = (chosen: ReadonlySet<string>): string[] =>
    [...players.values()].sort((a, b) => a.joinedAt - b.joinedAt).flatMap((p) => (chosen.has(p.playerId) ? [p.playerId] : []))

  /**
   * O ferrolho da porta, se ainda vale: a porta existe, está fechada e o
   * mestre não a trancou. Porta aberta (pelo mestre, pelo editor) ou trancada
   * pelo mestre desfaz o ferrolho de vez — fechar de novo não o traz de volta.
   */
  const ferrolhoAtivo = (map: MapData, wall: Wall): Ferrolho | undefined => {
    const daCena = ferrolhos.get(map.id)
    const ferrolho = daCena?.get(wall.id)
    if (daCena === undefined || ferrolho === undefined) return undefined
    if (wall.door !== null && !wall.door.open && !wall.door.locked) return ferrolho
    daCena.delete(wall.id)
    return undefined
  }

  /**
   * A tranca mudou por um gesto (não pelo mapa): o recorte de quem está na
   * cena muda sem nenhuma entrada do recálculo mudar (`ViewInputs`) — a marca
   * "do meu lado" e a barra entram no recorte de TODOS, como o "Quem vê".
   */
  const trancasMudaram = (): void => {
    viewEpoch += 1
  }

  const tirarFerrolho = (mapId: string, wallId: string): void => {
    if (ferrolhos.get(mapId)?.delete(wallId) === true) trancasMudaram()
  }

  const correrFerrolho = (mapId: string, wallId: string, ferrolho: Ferrolho): void => {
    const daCena = ferrolhos.get(mapId) ?? new Map<string, Ferrolho>()
    daCena.set(wallId, ferrolho)
    ferrolhos.set(mapId, daCena)
    trancasMudaram()
  }

  /** Põe (`barra`) ou tira (`null`) a barra do pino `pinId` da cena `mapId`. */
  const mudarBarra = (mapId: string, pinId: string, barra: Barra | null): void => {
    const daCena = barras.get(mapId) ?? new Map<string, Barra>()
    barras.set(mapId, daCena)
    if (barra !== null) daCena.set(pinId, barra)
    else if (!daCena.delete(pinId)) return
    trancasMudaram()
  }

  /** A barra do pino, se ainda vale: o pino existe na cena e é de viagem. */
  const barraAtiva = (map: MapData, pinId: string): Barra | undefined => {
    const daCena = barras.get(map.id)
    const barra = daCena?.get(pinId)
    if (daCena === undefined || barra === undefined) return undefined
    if (map.pins.some((p) => p.id === pinId && p.kind === 'viagem')) return barra
    daCena.delete(pinId)
    return undefined
  }

  /** As trancas que valem AGORA nesta cena, só com o que o recorte precisa: lado do ferrolho e pino barrado. */
  const trancasDe = (map: MapData): TrancasDaCena => {
    const lados = new Map<string, LadoDaPorta>()
    for (const wallId of [...(ferrolhos.get(map.id)?.keys() ?? [])]) {
      const wall = map.walls.find((w) => w.id === wallId)
      const ferrolho = wall === undefined ? undefined : ferrolhoAtivo(map, wall)
      // Porta que sumiu: sai daqui sem subir a época — o mapa já mudou, e o recorte já refaz.
      if (ferrolho === undefined) ferrolhos.get(map.id)?.delete(wallId)
      else lados.set(wallId, ferrolho.lado)
    }
    const barrados = new Set<string>()
    for (const pinId of [...(barras.get(map.id)?.keys() ?? [])]) {
      if (barraAtiva(map, pinId) !== undefined) barrados.add(pinId)
    }
    return { ferrolhos: lados, pinosBarrados: barrados }
  }

  /**
   * Tira o ferrolho de toda porta que o mestre abriu, trancou ou apagou, em
   * TODA cena do mundo — com gente nela ou não. `ferrolhoAtivo` só poda quando
   * alguém pergunta pela porta, e ninguém pergunta por uma cena vazia: sem
   * esta varredura, a porta aberta e fechada de novo pelo mestre devolvia o
   * ferrolho a quem voltasse.
   */
  const podarFerrolhosDe = (world: HostWorld): void => {
    for (const scene of allScenes(world)) {
      const daCena = ferrolhos.get(sceneKey(scene))
      if (daCena === undefined) continue
      for (const wallId of [...daCena.keys()]) {
        const wall = scene.map.walls.find((w) => w.id === wallId)
        if (wall === undefined) daCena.delete(wallId)
        else ferrolhoAtivo(scene.map, wall)
      }
    }
  }

  /** "Quem vê" do pino na ordem da sala. `null` = Todos. */
  const audienceOf = (pinId: string): string[] | null => {
    const chosen = pinAudiences.get(pinId)
    if (chosen === undefined) return null
    return inRoomOrder(chosen)
  }

  /**
   * QUEM VÊ O PINO, para o "Ler para todos" e o "Dizer agora" a todos
   * (auditoria de 16/11/2026): o pino saiu no último recorte dele, deste mapa
   * — ali o "Quem vê", a zona oculta, a sala secreta, o piso, o teto e a névoa
   * já decidiram. O "?" sem entrada para ele conta (`caladas`): é o "Dizer
   * agora" que dá a primeira. O "Quem vê" é conferido de novo aqui, para valer
   * já antes do broadcast seguinte.
   */
  const jogadorVePino = (playerId: string, mapId: string, pinId: string): boolean => {
    const chosen = pinAudiences.get(pinId)
    if (chosen !== undefined && !chosen.has(playerId)) return false
    const seen = seenPins.get(playerId)
    if (seen === undefined || seen.mapId !== mapId) return false
    return seen.caladas.has(pinId) || seen.pins.some((p) => p.id === pinId)
  }

  /**
   * "Escolher" e "Dizer a…" a quem não está no "Quem vê" do pino: ele entra
   * nele antes, como no "Mostrar agora a…" (`showPin`) — senão ficaria com o
   * texto no caderno sem o pino no mapa. Pino de todos: nada muda.
   */
  const porNoQuemVe = (pinId: string, playerId: string): void => {
    const audience = pinAudiences.get(pinId)
    if (audience === undefined || audience.has(playerId)) return
    audience.add(playerId)
    // O pino pode entrar no recorte dele agora: todos refazem no próximo broadcast.
    viewEpoch += 1
  }

  /** "Revelar para…" do item, na ordem da sala; `[]` = ninguém. */
  const secretRevealOf = (itemId: string): string[] => {
    const chosen = secretReveals.get(itemId)
    return chosen === undefined ? [] : inRoomOrder(chosen)
  }

  /** O período da sessão agora; `null` = o mestre não tem período. */
  const sessionPeriod = (): PeriodoLido | null => options.getPeriodo?.() ?? null

  /**
   * DIA/TARDE/NOITE: o raio do jogador NESTA cena, agora. À noite (cena
   * externa com a sessão à noite, ou cena fixa na noite) cai — e é este raio
   * que todo recorte usa (snapshot, porta, item, alavanca, tela da mesa),
   * então o que ficou no escuro não viaja nem pode ser tocado. O painel do
   * mestre continua mostrando o raio de base.
   */
  const radiusIn = (playerId: string, map: MapData): number => {
    const periodo = sessionPeriod()
    // "Visão nesta cena" e o fator do jogador entram antes do período (`radiusFor` com o mapa).
    const base = radiusFor(playerId, map)
    // Luz L2: as casas do período (`visaoPorPeriodo`) levam o mesmo fator do jogador.
    return periodo === null ? base : raioNoPeriodo(base, periodoDaCena(map, periodo), map, factorFor(playerId))
  }
  /**
   * RAIO POR FICHA: o raio de cada ficha que `playerId` vê. A emprestada
   * enxerga com o raio do DONO (personagem sem visão no escuro continua sem
   * ela nas mãos de outro), senão a névoa em volta dela mudaria conforme quem
   * a joga e o explorado do dono gravaria um recorte que ninguém viu. O
   * período da cena vale para as duas (`radiusIn`) e vai marcado no raio
   * (`raioDoPeriodo`): à noite o recorte soma o claro das luzes na linha de
   * visão (L2), e só conta a luz acesa no período da cena (`acesaEm`, L3).
   */
  const tokenRadiusIn = (playerId: string, map: MapData): ((tokenId: string) => number) => {
    const raio = (tokenId: string): number => radiusIn(loans.get(tokenId)?.ownerId ?? playerId, map)
    const periodo = sessionPeriod()
    const comPeriodo = periodo === null ? raio : raioDoPeriodo(raio, periodoDaCena(map, periodo))
    // CEGUEIRA: as fichas cegas vão marcadas no raio; o recorte vê a metade e manda as ondas (`comCegueira`).
    const cegas = fichasCegasDoMapa(map, cegosDoMundo)
    return cegas.size === 0 ? comPeriodo : comCegueira(comPeriodo, cegas)
  }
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

  const ownsTokenIn = (playerId: string, scene: HostScene): boolean => {
    const owned = ownership[playerId] ?? []
    return owned.length > 0 && scene.map.tokens.some((t) => owned.includes(t.id))
  }

  /**
   * A cena deste jogador: a que tem o token dele. Com token em mais de uma,
   * fica na última em que ele foi visto. No mapa solto, sem token, a cena
   * aberta — o que todo jogador sempre viu.
   *
   * `null` = COM AVENTURA, o jogador não tem token em cena nenhuma (o mestre
   * apagou a ficha dele, ou ela está numa cena que não abriu). Ele NÃO cai na
   * cena do editor: seria entregar a ele um lugar onde ele não está (nome,
   * planta, a memória dele de lá, o laser do mestre). Quem chama trata como
   * espera — o mesmo "Aguardando o mestre" do lobby.
   */
  const sceneFor = (playerId: string, world: HostWorld): HostScene | null => {
    const scenes = allScenes(world)
    const last = currentScene.get(playerId)
    const stay = last === undefined ? undefined : scenes.find((scene) => sceneKey(scene) === last && ownsTokenIn(playerId, scene))
    if (stay !== undefined) return stay
    const found = scenes.find((scene) => ownsTokenIn(playerId, scene))
    if (found === undefined) return world.open.sceneId === null ? world.open : null
    currentScene.set(playerId, sceneKey(found))
    return found
  }

  /**
   * MINHAS FICHAS EM OUTRAS CENAS: as fichas do jogador nas cenas que ele NÃO
   * está vendo (`here`), cada uma lida do recorte que ELE receberia de lá
   * (`ownTokensInView`): ficha escondida pelo mestre não entra, e a Sala só vem
   * com o nome que a névoa, a zona oculta e o mestre deixam. A memória daquela
   * cena é só lida — nada aqui marca explorado nem muda a ordem das memórias.
   */
  const elsewhereFor = (playerId: string, world: HostWorld, here: HostScene): OwnTokenElsewhere[] => {
    const owned = ownership[playerId] ?? []
    return allScenes(world).flatMap((scene) => {
      if (sceneKey(scene) === sceneKey(here) || !ownsTokenIn(playerId, scene)) return []
      const memory = existingMemory(playerId, scene.map)
      // Luz L3: o raio do período DAQUELA cena (`tokenRadiusIn`), como o snapshot de lá.
      const view = filterMapForPlayer(scene.map, playerId, ownership, tokenRadiusIn(playerId, scene.map), memory?.exp, memory?.doors, pinAudiences, undefined, loansFor(playerId), undefined, undefined, memory?.secretRooms)
      return ownTokensInView(view, owned)
    })
  }

  /** Com o que o recorte do jogador na cena `here` seria feito agora (ver `ViewInputs`). */
  const viewInputsFor = (playerId: string, world: HostWorld, here: HostScene): ViewInputs => ({
    map: here.map,
    // Mesmas cenas, na mesma ordem, de `elsewhereFor`.
    elsewhere: allScenes(world)
      .filter((scene) => sceneKey(scene) !== sceneKey(here) && ownsTokenIn(playerId, scene))
      .map((scene) => scene.map),
    owned: (ownership[playerId] ?? []).join('\n'),
    radius: radiusFor(playerId),
    epoch: viewEpoch,
    cabines: world.cabines,
    ocupadas: ocupadasKey(playerId, world),
    formas: formasDoMapa(here.map, world),
    pastilhas: pastilhasDoMapa(here.map, world),
    auras: aurasDoMapa(here.map, world),
  })

  /** CABINE DE TRANSPORTE: as cabines que outro jogador ocupa, como chave de comparação. */
  const ocupadasKey = (playerId: string, world: HostWorld): string => [...ocupadasPorOutros(playerId, world)].sort().join('\n')

  /**
   * O recorte que o jogador já tem continua valendo: a cena dele, as outras
   * onde ele tem ficha e o que é dele na sessão não mudaram desde o último.
   */
  const viewUnchanged = (playerId: string, world: HostWorld): boolean => {
    const last = lastViews.get(playerId)
    if (last === undefined) return false
    const scene = sceneFor(playerId, world)
    return scene !== null && sameViewInputs(last, viewInputsFor(playerId, world, scene))
  }

  /**
   * A cena onde está a ficha `tokenId` do jogador, se ele pode olhar por ela:
   * a ficha é dele e o mestre não a escondeu (a mesma regra que põe a ficha
   * própria no recorte, `filterMapForPlayer`). `null` para todo o resto.
   */
  const sceneOfOwnToken = (playerId: string, tokenId: string, world: HostWorld): HostScene | null => {
    if (!(ownership[playerId] ?? []).includes(tokenId)) return null
    const found = allScenes(world).find((scene) =>
      fichasNaCamadaDoJogador(scene.map).some((t) => t.id === tokenId && t.hidden !== true),
    )
    return found ?? null
  }

  /**
   * O que o jogador vê agora: o recorte da cena dele (ou a espera quando ele
   * não está em cena nenhuma), os cartões de texto de Sala que vêm com ele e,
   * no fim, o último recado da cena quando isto é uma CHEGADA a ela.
   * `arrived: 'always'` é a entrada/volta à sala: o recado vem mesmo que ele
   * já o tenha (o cartão reaparece).
   */
  const viewFor = (playerId: string, world: HostWorld, arrived: 'on_change' | 'always'): HostMessage[] => {
    const scene = sceneFor(playerId, world)
    if (scene === null) toldScene.delete(playerId)
    else tellScene(playerId, scene)
    if (scene === null) {
      noteSceneOf.set(playerId, null)
      lastViews.delete(playerId)
      // Sem cena, sem mapa na tela: nenhum pino dele vale como "visto agora".
      seenPins.delete(playerId)
      telaDoJogador.delete(playerId)
      return [{ type: 'lobby.waiting' }]
    }
    const { messages: view, settled } = snapshotFor(
      playerId,
      scene.map,
      world,
      sceneNameForPlayer(scene),
      floorsFor(playerId, scene, world),
      elsewhereFor(playerId, world, scene),
    )
    // Explorou chão novo agora: o recorte seguinte, feito com esse explorado,
    // pode sair diferente — o próximo broadcast refaz uma vez, mesmo sem mudança.
    if (settled) lastViews.set(playerId, viewInputsFor(playerId, world, scene))
    else lastViews.delete(playerId)
    const note = arrivalNote(playerId, scene.sceneId, arrived)
    return note === null ? view : [...view, noteMessage(note)]
  }

  /** A cena que o jogador passa a saber que é a dele (a do recorte ou do `scene.changed` que acabou de sair). Mapa solto não entra. */
  function tellScene(playerId: string, scene: HostScene): void {
    if (scene.sceneId === null) toldScene.delete(playerId)
    else toldScene.set(playerId, scene.sceneId)
  }

  /**
   * LEVADO SEM PASSAR PELA SESSÃO: a ficha do jogador está agora noutra cena
   * da aventura que não a do último recorte dele, e ninguém avisou — foi a
   * bordo de um veículo, ou por outro caminho do editor. O pedido de passagem
   * da cena de antes morre aqui (o pino ficou lá), como no "Mandar para…".
   * `true` = o jogador precisa do `scene.changed` antes do recorte novo.
   */
  const carriedAway = (playerId: string, world: HostWorld): boolean => {
    const told = toldScene.get(playerId)
    const scene = sceneFor(playerId, world)
    if (told === undefined || scene === null || scene.sceneId === null || scene.sceneId === told) return false
    pendingTravels.delete(playerId)
    return true
  }

  /**
   * TEXTO DA SALA: o cartão de cada Sala em que o jogador entrou AGORA pela
   * primeira vez (`occupiedRooms` do recorte menos as já visitadas), e marca
   * como visitada. Lê a Sala do RECORTE, nunca do mapa do mestre: o título é o
   * nome que o jogador pode ver e o texto já vem cortado no teto.
   */
  const roomTextCardsFor = (playerId: string, mapId: string, view: PlayerMapView): HostMessage[] => {
    if (view.occupiedRooms.length === 0) return []
    let byMap = enteredRooms.get(playerId)
    if (byMap === undefined) {
      byMap = new Map()
      enteredRooms.set(playerId, byMap)
    }
    let entered = byMap.get(mapId)
    if (entered === undefined) {
      entered = new Set()
      byMap.set(mapId, entered)
    }
    const cards: HostMessage[] = []
    for (const id of view.occupiedRooms) {
      if (entered.has(id)) continue
      entered.add(id)
      const room = view.map.regions.find((r) => r.id === id)?.room
      if (room?.textoAoEntrar === undefined) continue
      cards.push({ type: 'room.text', id, title: room.name, text: room.textoAoEntrar })
      // MINHAS PISTAS: o texto lido entra no caderno — do RECORTE, como o cartão.
      const clue = roomClueForPlayer(room.name, room.textoAoEntrar)
      if (clue !== null) cards.push({ type: 'clue.added', clue: rememberClue(playerId, `sala|${mapId}|${id}`, clue) })
    }
    return cards
  }

  /**
   * Guarda a pista no caderno do jogador e devolve a entrada que vai para a
   * rede. A mesma `source` de novo (releu o pino, entrou de novo na Sala)
   * atualiza o texto, mantém o id e sobe para o fim; passou do teto, sai a
   * mais antiga. `from`: o colega que mostrou.
   */
  const rememberClue = (
    playerId: string,
    source: string,
    content: PlayerClueContent,
    from?: string,
    peca: PecaDeColecao | null = null,
    tipo?: ClueEntry['tipo'],
    quem?: string,
  ): ClueEntry => {
    const book = cluebooks.get(playerId) ?? []
    const previous = book.find((item) => item.source === source)
    const base: ClueEntry = { id: previous?.entry.id ?? randomId(), title: content.title, text: content.text, image: content.image, at: now() }
    // "!" CENÁRIO (P4): o caderno oferece "Ler de novo" no texto de um lugar.
    if (tipo !== undefined) base.tipo = tipo
    // "?" FALAS (P5): quem disse vai junto, só na fala.
    if (tipo === 'fala' && quem !== undefined) base.quem = quem
    // LUGARES: a memória usada por último é a da cena onde ele está agora (`memoryFor` a põe no fim).
    const place = [...(memories.get(playerId)?.values() ?? [])].at(-1)?.place
    if (place !== undefined) base.place = place
    const entry: ClueEntry = from === undefined ? base : { ...base, from }
    cluebooks.set(playerId, [...book.filter((item) => item.source !== source), { source, entry, peca }].slice(-CLUEBOOK_MAX_CLUES))
    return { ...entry }
  }

  /** As coleções do jogador como vão para a rede; `null` sem nenhuma (não manda lista vazia). */
  const colecoesMessage = (playerId: string): HostMessage | null => {
    const colecoes = colecoesByPlayer.get(playerId)
    if (colecoes === undefined || colecoes.size === 0) return null
    return { type: 'colecoes', colecoes: progressoDasColecoes(colecoes) }
  }

  /**
   * COLEÇÃO DE PISTAS: a peça `peca`, trazida pela pista `clueId`, entra nas
   * coleções do jogador. Devolve a lista nova para mandar a ele, ou `null`
   * quando nada mudou (releu a mesma peça) ou a pista não é peça.
   */
  const rememberPiece = (playerId: string, peca: PecaDeColecao | null, clueId: string): HostMessage | null => {
    if (peca === null) return null
    let colecoes = colecoesByPlayer.get(playerId)
    if (colecoes === undefined) {
      colecoes = new Map()
      colecoesByPlayer.set(playerId, colecoes)
    }
    return guardarPeca(colecoes, peca, clueId) ? colecoesMessage(playerId) : null
  }

  const noteMessage = (note: NoteEntry): HostMessage => {
    const { id, text, at, from, via } = note
    // Bilhete leva quem escreveu e por onde; o recado do mestre sai como sempre saiu.
    return from === undefined || via === undefined ? { type: 'scene.note', id, text, at } : { type: 'scene.note', id, text, at, from, via }
  }

  /** O caderno inteiro, em cópia; `unread` só quando há bilhete que chegou sem o jogador ver. */
  const notebookMessage = (book: NoteEntry[], unread: string[]): HostMessage => {
    const notes = book.map((entry) => ({ ...entry }))
    return unread.length === 0 ? { type: 'notes.book', notes } : { type: 'notes.book', notes, unread }
  }

  /** CORREIO: guarda o bilhete como não visto até o jogador estar na tela do jogo, onde o Caderno mostra o ponto. */
  const markUnseenLetter = (playerId: string, noteId: string): void => {
    const unseen = unseenLetters.get(playerId) ?? new Set<string>()
    unseen.add(noteId)
    unseenLetters.set(playerId, unseen)
  }

  /**
   * CORREIO: os bilhetes entregues sem o jogador poder ler (fora do ar, ou na
   * tela de espera, que não mostra o Caderno) que ainda estão no caderno. Quem
   * volta JOGANDO leva o aviso uma vez, e a lista sai; quem volta aguardando
   * ainda não tem onde ler, então a lista fica para a próxima volta.
   */
  const takeUnseenLetters = (playerId: string, book: NoteEntry[]): string[] => {
    const unseen = unseenLetters.get(playerId)
    if (unseen === undefined) return []
    if (statusOf(playerId) === 'playing') unseenLetters.delete(playerId)
    return book.filter((entry) => unseen.has(entry.id)).map((entry) => entry.id)
  }

  /** Põe o recado no caderno do jogador (sem repetir id); passou do teto, sai o mais antigo. */
  const rememberNote = (playerId: string, note: NoteEntry): void => {
    const book = notebooks.get(playerId) ?? []
    if (book.some((entry) => entry.id === note.id)) return
    notebooks.set(playerId, [...book, note].slice(-NOTEBOOK_MAX_NOTES))
  }

  /**
   * O último recado da cena `sceneId` para quem acaba de chegar a ela, já
   * anotado no caderno dele. Só a cena ONDE ELE ESTÁ (quem chama já passou por
   * `sceneFor`): recado de outra cena nunca sai daqui. Na mesma cena de antes,
   * ou com o recado já no caderno (voltou a uma cena que já leu), `null` —
   * salvo `'always'`, a entrada na sala.
   */
  const arrivalNote = (playerId: string, sceneId: string | null, arrived: 'on_change' | 'always'): NoteEntry | null => {
    const changed = !noteSceneOf.has(playerId) || noteSceneOf.get(playerId) !== sceneId
    noteSceneOf.set(playerId, sceneId)
    if (sceneId === null) return null
    const note = lastNoteByScene.get(sceneId)
    if (note === undefined) return null
    if (arrived === 'on_change') {
      if (!changed) return null
      if ((notebooks.get(playerId) ?? []).some((entry) => entry.id === note.id)) return null
    }
    rememberNote(playerId, note)
    return note
  }

  /** A cena do jogador está pausada? Mapa solto (`sceneId` nulo) e jogador sem cena nunca estão. */
  const inPausedScene = (scene: HostScene | null): boolean => scene !== null && scene.sceneId !== null && pausedScenes.has(scene.sceneId)

  /**
   * `scene.paused` para esta conexão, só se mudou desde o último envio. É o
   * que cobre entrar, pausar, despausar e trocar de cena com uma regra só:
   * quem troca de cena recebe o snapshot da cena nova pelo broadcast, e o
   * broadcast passa por aqui.
   */
  const pausedUpdate = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    const paused = statusOf(playerId) === 'playing' && inPausedScene(sceneFor(playerId, world))
    if ((pausedSent.get(clientId) ?? false) === paused) return []
    pausedSent.set(clientId, paused)
    return [{ clientId, msg: { type: 'scene.paused', paused } }]
  }

  /**
   * O recado só para ele guardado, logo atrás de `view` — só quando `view` é
   * mapa: o jogador só mostra recado com o mapa na tela. Entregue, sai da fila
   * e entra no caderno dele, como todo recado que ele leu.
   */
  const pendingNoteFor = (clientId: string, playerId: string, view: HostMessage | undefined): Outbound[] => {
    const note = pendingNotes.get(playerId)
    if (note === undefined || view?.type !== 'snapshot') return []
    pendingNotes.delete(playerId)
    rememberNote(playerId, note)
    return [{ clientId, msg: onlyYouMessage(note) }]
  }

  /** O recado só para ele: o mesmo `scene.note` do caderno, com a marca "Só para você". */
  const onlyYouMessage = (note: NoteEntry): HostMessage => ({ type: 'scene.note', id: note.id, text: note.text, at: note.at, onlyYou: true })

  /**
   * MAPA POR ANDARES — o que vai em `snapshot.andares`: o rótulo do andar onde
   * o jogador está e, de cada OUTRO andar do mesmo prédio que ele JÁ conhece
   * (tem memória lá; `existingMemory` não cria nem mexe na ordem), a planta
   * recortada pela memória dele, sem visão (`filterFloorMemory`). Andar onde ele
   * nunca pisou não sai nem pelo rótulo. `undefined` = sem abas: cena comum, ou
   * nenhum outro andar conhecido.
   */
  const floorsFor = (playerId: string, scene: HostScene, world: HostWorld): FloorsWire | undefined => {
    const here = scene.map.andar
    if (here === undefined) return undefined
    const outros: FloorMemoryWire[] = []
    for (const other of allScenes(world)) {
      const floor = other.map.andar
      if (floor === undefined || other.map.id === scene.map.id || !sameBuilding(here, floor)) continue
      // Dois andares com o mesmo rótulo seriam duas abas iguais: vale o primeiro, e nunca o do andar dele.
      if (floor.rotulo === here.rotulo || outros.some((o) => o.rotulo === floor.rotulo)) continue
      // PISOS: a aba mostra o TÉRREO do andar (`filterFloorMemory` recorta o térreo), então a
      // memória é a do térreo — a do piso da ficha dele lá recortaria o térreo pelo que ele viu em cima.
      const memory = existingMemory(playerId, other.map, 0)
      if (memory === undefined) continue
      // "QUEM VÊ": pino escolhido só para outro jogador não sai nem pela memória do andar.
      const view = filterFloorMemory(other.map, memory.exp, memory.doors, { pinAudiences, playerId, seenRooms: memory.seenRooms })
      outros.push({ rotulo: floor.rotulo, map: view.map, explored: encodeExploration(memory.exp), concealed: view.concealed })
    }
    if (outros.length === 0) return undefined
    const order = sortFloorLabels(outros.map((o) => o.rotulo))
    outros.sort((a, b) => order.indexOf(a.rotulo) - order.indexOf(b.rotulo))
    return { atual: here.rotulo, outros }
  }

  /** A planta desta cena está revelada para o jogador: pela cena inteira ou pelo "Revelar planta para…". */
  const planRevealedFor = (playerId: string, scene: HostScene): boolean =>
    scene.planKnownByAll === true || (scene.sceneId !== null && planGrants.get(scene.sceneId)?.has(playerId) === true)

  /** Tira do jogador as revelações guardadas: de uma cena, ou de todas (`null`). */
  const dropPlanGrants = (playerId: string, sceneId: string | null): void => {
    for (const [grantScene, chosen] of planGrants) {
      if (sceneId !== null && grantScene !== sceneId) continue
      chosen.delete(playerId)
      if (chosen.size === 0) planGrants.delete(grantScene)
    }
  }

  /** A ficha é de OUTRO jogador (não do mestre, não dele): colega a quem se pode dar um item. */
  const isOtherPlayersToken = (playerId: string, tokenId: string): boolean =>
    Object.entries(ownership).some(([owner, ids]) => owner !== playerId && ids.includes(tokenId))

  /** `sceneId` para os "Applied": só quando a cena é de fundo (a aberta é o `mapStore`). */
  const backgroundSceneId = (scene: HostScene, world: HostWorld): { sceneId?: string } =>
    scene === world.open || scene.sceneId === null ? {} : { sceneId: scene.sceneId }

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

  /** O dono da ficha, se ela é de algum jogador da sala (NPC não tem). */
  const ownerOf = (tokenId: string): string | undefined => Object.keys(ownership).find((playerId) => (ownership[playerId] ?? []).includes(tokenId))

  /** Fichas de quem espera alguém agora. O recorte de cada jogador decide quais delas ele recebe. */
  const waitingTokenIds = (): Set<string> => {
    const ids = new Set<string>()
    for (const playerId of waits.keys()) {
      for (const id of ownership[playerId] ?? []) ids.add(id)
    }
    return ids
  }

  /**
   * Os colegas (playerId -> nome na sala) com ficha no RECORTE do jogador. Lê
   * o recorte, nunca o mapa do mestre: colega no escuro, em zona oculta ou em
   * outra cena não está aqui, e por isso nunca vira "chegou".
   */
  const colleaguesInView = (playerId: string, view: PlayerMapView): Map<string, string> => {
    const found = new Map<string, string>()
    for (const t of view.map.tokens) {
      const owner = ownerOf(t.id)
      if (owner === undefined || owner === playerId) continue
      const record = players.get(owner)
      if (record !== undefined) found.set(owner, record.name)
    }
    return found
  }

  /**
   * Por que a espera de `playerId` acaba neste recorte, ou `null` se ela
   * continua. Saiu da cena onde combinou: `left`. Colega esperado (ou,
   * sem nome, qualquer um) que NÃO estava no recorte anterior e está agora:
   * `met`. Prazo passado: `expired`.
   */
  const waitEndFor = (playerId: string, wait: PlayerWait, mapId: string, view: PlayerMapView): FimDaEspera | null => {
    const withWho = (reason: 'expired' | 'left'): FimDaEspera => (wait.who === undefined ? { reason } : { reason, who: wait.who })
    if (wait.mapId !== mapId) return withWho('left')
    const present = colleaguesInView(playerId, view)
    const before = wait.present
    wait.present = new Set(present.keys())
    if (before !== null) {
      for (const [otherId, name] of present) {
        if (before.has(otherId)) continue
        if (wait.who === undefined || normalizeName(name) === normalizeName(wait.who)) return { reason: 'met', who: name }
      }
    }
    return now() >= wait.until ? withWho('expired') : null
  }

  /** Resolve a espera do jogador contra o recorte que vai sair agora; acabou, o aviso vai logo depois do mapa. */
  const settleWait = (playerId: string, mapId: string, view: PlayerMapView): HostMessage[] => {
    const wait = waits.get(playerId)
    if (wait === undefined) return []
    const ended = waitEndFor(playerId, wait, mapId, view)
    if (ended === null) return []
    waits.delete(playerId)
    waitsEndedInViews = true
    // A marca entra no recorte de TODOS: quem já saiu neste broadcast refaz no próximo.
    viewEpoch += 1
    return [{ type: 'wait.ended', ...ended }]
  }

  /** O que o dono lê da própria espera: o que falta, e não a hora do relógio do host. */
  const waitStateOf = (wait: PlayerWait | undefined): HostMessage => {
    if (wait === undefined) return { type: 'wait.state', wait: null }
    const own: MinhaEspera = { remainingMs: Math.max(0, wait.until - now()) }
    if (wait.who !== undefined) own.who = wait.who
    if (wait.where !== undefined) own.where = wait.where
    return { type: 'wait.state', wait: own }
  }

  const reply = (clientId: string, msg: HostMessage): HostResult => ({ outbound: [{ clientId, msg }] })

  /**
   * DANÇA: o recado (bônus, consequência "no próximo teste") e a pista do
   * desfecho entram no caderno de cada um. O recado acende o não lido em vez
   * de abrir cartão por cima do resultado da dança.
   */
  const aplicarEfeitosDaDanca = (efeitos: EfeitosDaDanca): Outbound[] => {
    const outbound: Outbound[] = []
    for (const nota of efeitos.notas) {
      const note: NoteEntry = { id: randomId(), text: clampNoteText(nota.texto), at: now() }
      rememberNote(nota.playerId, note)
      const clientId = players.get(nota.playerId)?.clientId ?? null // fora do ar: o caderno volta no `notes.book` da entrada
      if (clientId !== null) outbound.push({ clientId, msg: notebookMessage(notebooks.get(nota.playerId) ?? [note], [note.id]) })
    }
    for (const pista of efeitos.pistas) {
      const clue = rememberClue(pista.playerId, pista.fonte, { title: pista.titulo, text: pista.texto, image: null })
      const clientId = players.get(pista.playerId)?.clientId ?? null // fora do ar: a pista volta no `clues.book` da entrada
      if (clientId !== null) outbound.push({ clientId, msg: { type: 'clue.added', clue } })
    }
    return outbound
  }

  /**
   * DANÇA: depois de tudo que pode tirar o último dançarino da pista (o fim
   * dele, a queda, a aba nova, a expulsão), o desfecho sai uma vez só, junto.
   */
  const comDesfechoDaDanca = (result: HostResult): HostResult => {
    const desfecho = dancaNoHost.concluirSePronta()
    if (desfecho === null) return result
    return { ...result, outbound: [...result.outbound, ...desfecho.outbound, ...aplicarEfeitosDaDanca(desfecho.efeitos)], dancaDesfecho: desfecho.sinal }
  }

  /** VOLTO JÁ como o jogador o lê: fora ou não, e se o pedido DELE ainda espera o mestre. Nada de pino nem cena. */
  const awayMessage = (playerId: string): HostMessage =>
    pendingTravels.has(playerId)
      ? { type: 'away', away: awayPlayers.has(playerId), travelPending: true }
      : { type: 'away', away: awayPlayers.has(playerId) }

  /** Jogador que jogava e ficou sem token volta ao lobby; desconectado recebe o estado no resume. */
  const waitingIfLostLast = (playerId: string, wasPlaying: boolean): Outbound[] => {
    if (statusOf(playerId) === 'playing') return []
    // Sem ficha, ele sai da cena: a ficha devolvida (mesmo na cena de antes) é
    // CHEGADA, e o recado mandado enquanto ele aguardava vem no broadcast seguinte.
    noteSceneOf.delete(playerId)
    // A tela dele virou a espera: o recorte que ele tinha não está mais nela.
    // A ficha que volta (mesmo a mesma, na mesma cena) refaz o recorte.
    lastViews.delete(playerId)
    telaDoJogador.delete(playerId)
    // Sem ficha não há quem espere: a tela dele volta à espera do lobby, sem a marca.
    if (waits.delete(playerId)) viewEpoch += 1
    // A ficha nova, em qualquer cena, é entrada vinda da espera — não "levado".
    toldScene.delete(playerId)
    const clientId = players.get(playerId)?.clientId ?? null // registro ausente = jogador expulso: não há a quem avisar
    if (!wasPlaying || clientId === null) return []
    lostSecretCheckCard.add(playerId)
    // A tela dele vira a espera: quando a ficha voltar, a cena sai inteira de novo.
    forgetSentView(playerId)
    return [{ clientId, msg: { type: 'lobby.waiting' } }]
  }

  /** Os testes secretos abertos que ainda esperam a resposta DELE, para mandar logo depois de um mapa. */
  const pendingSecretChecksFor = (playerId: string, clientId: string): Outbound[] => {
    const outbound: Outbound[] = []
    for (const [id, check] of secretChecks) {
      if (check.open && check.asked.has(playerId) && !check.answers.has(playerId)) {
        outbound.push({ clientId, msg: { type: 'secret.check', id, label: check.label } })
      }
    }
    return outbound
  }

  /**
   * O que vai ao jogador junto com a vista dele. Espera apaga o cartão no
   * cliente (marca); o primeiro mapa depois dela traz os pedidos pendentes de
   * volta, sempre DEPOIS do mapa — sem mapa o cartão não tem onde aparecer.
   */
  const withPendingSecretChecks = (playerId: string, clientId: string, view: HostMessage): Outbound[] => {
    if (view.type !== 'snapshot') {
      if (view.type === 'lobby.waiting') lostSecretCheckCard.add(playerId)
      return [{ clientId, msg: view }]
    }
    if (!lostSecretCheckCard.delete(playerId)) return [{ clientId, msg: view }]
    return [{ clientId, msg: view }, ...pendingSecretChecksFor(playerId, clientId)]
  }

  /** Fecha o teste: `secret.check.closed` a quem foi pedido, está conectado e ainda não respondeu. */
  const closeSecretCheckFor = (checkId: string, check: SecretCheckRecord): Outbound[] => {
    check.open = false
    const outbound: Outbound[] = []
    for (const playerId of inRoomOrder(check.asked)) {
      if (check.answers.has(playerId)) continue
      const clientId = players.get(playerId)?.clientId ?? null
      if (clientId !== null) outbound.push({ clientId, msg: { type: 'secret.check.closed', id: checkId } })
    }
    return outbound
  }

  /**
   * Acima do teto: sai o encerrado ou já respondido por todos mais antigo.
   * Sem nenhum, o mais antigo é encerrado antes de sair — quem ainda devia a
   * resposta recebe o fechamento, e não um cartão que responde para o nada.
   */
  const trimSecretChecks = (): Outbound[] => {
    const outbound: Outbound[] = []
    while (secretChecks.size > MAX_SECRET_CHECKS) {
      const all = [...secretChecks]
      const victim = all.find(([, check]) => isSecretCheckSettled(check)) ?? all[0]
      if (victim === undefined) break
      const [id, check] = victim
      if (check.open) outbound.push(...closeSecretCheckFor(id, check))
      secretChecks.delete(id)
    }
    return outbound
  }

  /**
   * ALARME: leva cada tela ao alarme que ela deve mostrar AGORA. O que ela
   * deve mostrar sai do recorte (`alarmForPlayer`, pela cena da ficha dele);
   * só a diferença viaja — alarme novo para quem não o tem, fim para quem o
   * tem e não deve mais. Quem nunca recebeu não recebe nem o fim: saber que
   * houve um alarme já contaria o que se passa em outra cena. Tela da mesa
   * fica de fora (não é jogador). Chamado depois do snapshot: o aviso chega
   * com o mapa já na tela.
   */
  const syncAlarms = (world: HostWorld): Outbound[] => {
    // Conexão que caiu ou foi trocada no resume não recebe mais nada.
    for (const clientId of [...alarmShown.keys()]) if (!byClient.has(clientId)) alarmShown.delete(clientId)
    const outbound: Outbound[] = []
    for (const [clientId, playerId] of byClient) {
      const scene = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null
      const wanted = alarmForPlayer(alarm, scene?.sceneId ?? null)
      const shown = alarmShown.get(clientId)
      if (wanted !== null) {
        if (wanted.id === shown) continue
        alarmShown.set(clientId, wanted.id)
        outbound.push({ clientId, msg: { type: 'scene.alarm', id: wanted.id, text: wanted.text } })
      } else if (shown !== undefined) {
        alarmShown.delete(clientId)
        outbound.push({ clientId, msg: { type: 'scene.alarm.end', id: shown } })
      }
    }
    return outbound
  }

  /**
   * O nome vai no `from` do sinal: nome que se lê igual ao de OUTRO jogador
   * (mesmo esqueleto: `normalizeName`) ganha ' (2)', ' (3)'... O próprio
   * jogador (resume) não conflita consigo.
   */
  const uniqueName = (wanted: string, playerId: string): string => {
    const taken = new Set([...players.values()].filter((p) => p.playerId !== playerId).map((p) => normalizeName(p.name)))
    if (!taken.has(normalizeName(wanted))) return wanted
    let n = 2
    while (taken.has(normalizeName(`${wanted} (${n})`))) n += 1
    return `${wanted} (${n})`
  }

  /**
   * SALA SECRETA NA TELA DA MESA (caça de 12/11/2026, N3): a memória de quem
   * tinha uma sala secreta FECHADA lembra chão vazio lá dentro. Quando ela não
   * está fechada para a mesa (uma ficha do grupo dentro; o mestre a desmarcou
   * ou apagou), esse chão viraria na TV a lembrança de um interior que aquele
   * jogador nunca viu: o lugar dela não passa da memória dele para a cópia.
   * Memória sem recorte nesta sessão (`secretasFechadas` vazio: mesa retomada,
   * ou jogador que ainda não voltou à cena) não diz qual sala ele via fechada:
   * toda sala aberta para a mesa fica de fora dela.
   */
  const vetoDaMesaPorSalaSecreta = (world: HostWorld, scene: HostScene, pisoDoMapa: MapData): ((memory: PlayerMemory) => RegionPoint[][]) => {
    const olhos = [...players.keys()]
      .filter((playerId) => statusOf(playerId) === 'playing' && sceneFor(playerId, world) === scene)
      .flatMap((playerId) => playerEyeTokens(pisoDoMapa, playerId, ownership, loansFor(playerId)))
    const { abertas, fechadas } = salasSecretasPara(pisoDoMapa, olhos)
    const fechadasNaMesa = new Set(fechadas.map((sala) => sala.id))
    return (memory) => {
      const antes = memory.secretasFechadas
      if (antes === undefined) return abertas.map((sala) => sala.points)
      const veto: RegionPoint[][] = []
      for (const [id, points] of antes) {
        if (fechadasNaMesa.has(id)) continue
        veto.push(points)
        const agora = pisoDoMapa.regions.find((r) => r.id === id)?.points
        if (agora !== undefined && agora !== points) veto.push(agora)
      }
      return veto
    }
  }

  /**
   * TELA DA MESA — o que a TV recebe: a cena escolhida pelo mestre com só o que
   * o GRUPO já viu. Visão = a união da visão de quem está nessa cena agora, cada
   * um com o próprio raio. Memória = a união da memória de todo jogador que já
   * passou por ela (quem viajou deixa o que viu). A memória é juntada numa CÓPIA:
   * a tela nunca escreve na memória de ninguém. Sem cena escolhida, ou com a
   * cena fora do que está aberto, a tela espera.
   */
  const tableView = (world: HostWorld): HostMessage => {
    const choice = tableSceneChoice
    const scene = choice === null ? undefined : allScenes(world).find((s) => tableSceneKey(s) === choice)
    if (scene === undefined) return { type: 'lobby.waiting' }
    const map = scene.map
    const merged = createExploration({ width: map.width * map.grid, height: map.height * map.grid, grid: map.grid })
    const doors = new Map<string, DoorState>()
    // Porta que ninguém vê agora aparece como o grupo a viu POR ÚLTIMO, não
    // como a viu quem entrou na sala por último (a ordem de `players`).
    const doorsSeenAt = new Map<string, number>()
    const viewers: GroupViewer[] = []
    // AJUDANTE CONTRATADO: o emprestado sem visão não enxerga pela TV, e sai com o nome público do NPC.
    const loaned = new Map<string, TokenContract>()
    for (const playerId of players.keys()) {
      // Só quem está NESTA cena enxerga por ela; a ficha dele em outra cena não conta.
      if (statusOf(playerId) === 'playing' && sceneFor(playerId, world) === scene) {
        viewers.push({ tokenIds: ownership[playerId] ?? [], visionRadius: tokenRadiusIn(playerId, map) })
        for (const [tokenId, contrato] of loansFor(playerId)) loaned.set(tokenId, contrato)
      }
    }
    // PISOS NA MESMA CENA: a TV mostra um piso só (o do grupo, `pisoDoGrupo`),
    // e junta só a memória DESSE piso — o explorado do 1º piso abriria no
    // térreo, no mesmo lugar do plano, o que ninguém viu lá.
    const pisoDaMesa = pisoDoGrupo(map, viewers, loaned)
    const vetoDaSalaSecreta = vetoDaMesaPorSalaSecreta(world, scene, mapaDoPiso(map, pisoDaMesa))
    for (const playerId of players.keys()) {
      const memory = existingMemory(playerId, map, pisoDaMesa)
      if (memory === undefined) continue
      mergeExploration(merged, memory.exp, vetoDaSalaSecreta(memory))
      for (const [wallId, door] of memory.doors) {
        const seenAt = memory.doorSeen.get(wallId) ?? 0
        if (seenAt < (doorsSeenAt.get(wallId) ?? -1)) continue
        doors.set(wallId, door)
        doorsSeenAt.set(wallId, seenAt)
      }
    }
    // A marca do guarda (?, !) conta a ficha de qualquer jogador, não só a de quem está no grupo da TV —
    // desde que a própria TV a receba (o recorte descarta a da névoa, secreta, em zona oculta ou sob teto).
    // MAPA DE CONTINENTE: a TV desenha o pino de cada ficha de jogador, mas sem a
    // cor automática de cada um (`corDoDono: false`): na mesa ela denunciaria quem
    // é quem, como a do sinal (`SIGNAL_NEUTRAL_COLOR`). A "Cor" da ficha vale.
    const pinoOf = coresDosPinos(map, ownership, { corDoDono: false })
    const view = filterMapForGroup(mapaComAsAurasDasFormas(map, aurasDoMapa(map, world)), viewers, merged, doors, allPlayerTokens(ownership), {
      pinAudiences,
      loans: loaned,
      pinoOf,
      barras: barrasDoMapa(map, world),
      formas: formasDoMapa(map, world),
      pastilhas: pastilhasDoMapa(map, world),
    })
    // Mesmas regras de `snapshotFor`: a visão de agora entra na memória que
    // viaja, fora de zona oculta (a sala secreta fechada é chão vazio, N3: o
    // recorte do grupo responde "não explorado" lá dentro), e o interior de
    // prédio de teto fechado para o grupo sai dela.
    markRings(merged, view.vision, view.blocked)
    forgetInside(merged, view.roofs)
    const snapshot: HostMessage = { type: 'snapshot', rev, map: view.map, vision: view.vision, explored: encodeExploration(merged), ownTokens: [], concealed: view.concealed }
    // ZONA DE PERIGO: o que o GRUPO enxerga agora, mesma regra do jogador.
    if (view.hazards.length > 0) snapshot.hazards = view.hazards
    // GATILHO DE ÁREA: o revelado, mesma regra do jogador.
    if (view.gatilhos.length > 0) snapshot.gatilhos = view.gatilhos
    // PORTAS POR ATRAVESSAR: as do GRUPO (o outro lado na névoa para a memória juntada da mesa).
    const porAtravessar = porAtravessarNoFio(view)
    if (porAtravessar.length > 0) snapshot.porAtravessar = porAtravessar
    return snapshot
  }

  /**
   * GATILHO DE ÁREA — quem ENTROU numa área marcada desde o último broadcast
   * (`newAreaTriggerEntries`). Só ficha de JOGADOR conta. O aviso é SÓ do
   * mestre: o jogador não recebe mensagem nenhuma — ele só vê a área depois
   * que o mestre revela, e isso viaja no snapshot (`view.gatilhos`).
   */
  const triggerEntriesIn = (world: HostWorld): AreaTriggerEntryNotice[] => {
    const entries: AreaTriggerEntryNotice[] = []
    const ownerOf = new Map<string, string>()
    for (const [playerId, ids] of Object.entries(ownership)) for (const id of ids) ownerOf.set(id, playerId)
    const playerTokens = [...ownerOf.keys()]
    for (const scene of allScenes(world)) {
      const key = sceneKey(scene)
      const presence = areaTriggerPresence(scene.map, playerTokens)
      const before = triggerSeen.get(key)
      triggerSeen.set(key, presence)
      for (const entry of newAreaTriggerEntries(before, presence)) {
        const playerId = ownerOf.get(entry.tokenId)
        const record = playerId === undefined ? undefined : players.get(playerId)
        const token = scene.map.tokens.find((t) => t.id === entry.tokenId)
        const region = scene.map.regions.find((r) => r.id === entry.regionId)
        if (record === undefined || token === undefined || region === undefined) continue
        entries.push({
          playerName: record.name,
          tokenName: token.name,
          kind: entry.kind,
          areaName: regionAreaName(region),
          ...(scene === world.open ? {} : { sceneName: scene.name }),
        })
      }
    }
    return entries
  }

  /**
   * ZONA DE PERIGO — quem ENTROU num perigo desde o último broadcast: a ficha
   * andou para dentro, ou o perigo avançou sobre ela. Só ficha de JOGADOR
   * conta (NPC no fogo não avisa ninguém). O dono recebe `hazard.entered`,
   * e só ele, e só se está jogando nessa cena; o mestre recebe a linha em
   * `hazardEntries`, com o nome da cena quando ela não é a aberta no editor.
   */
  /**
   * O recorte deste jogador admite que a ficha está neste perigo: a sala não é
   * escondida pelo mestre (`PlayerMapView.hazardsHere`). Usa a memória que já
   * existe, sem criar.
   */
  const seesHazardAround = (playerId: string, map: MapData, token: Token, kind: HazardKind): boolean => {
    const memory = existingMemory(playerId, map)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory?.exp, memory?.doors, undefined, undefined, loansFor(playerId))
    return view.hazardsHere.some((h) => h.tokenId === token.id && h.kind === kind)
  }

  const hazardEntriesIn = (world: HostWorld): { outbound: Outbound[]; entries: HazardEntryNotice[] } => {
    const outbound: Outbound[] = []
    const entries: HazardEntryNotice[] = []
    const ownerOf = new Map<string, string>()
    for (const [playerId, ids] of Object.entries(ownership)) for (const id of ids) ownerOf.set(id, playerId)
    const playerTokens = [...ownerOf.keys()]
    for (const scene of allScenes(world)) {
      const key = sceneKey(scene)
      const presence = hazardPresence(scene.map, playerTokens)
      const before = hazardSeen.get(key)
      hazardSeen.set(key, presence)
      for (const entry of newHazardEntries(before, presence)) {
        const playerId = ownerOf.get(entry.tokenId)
        const record = playerId === undefined ? undefined : players.get(playerId)
        const token = scene.map.tokens.find((t) => t.id === entry.tokenId)
        if (playerId === undefined || record === undefined || token === undefined) continue
        entries.push({ playerName: record.name, tokenName: token.name, kind: entry.kind, ...(scene === world.open ? {} : { sceneName: scene.name }) })
        if (record.clientId === null || statusOf(playerId) !== 'playing' || sceneFor(playerId, world) !== scene) continue
        // O aviso diz o TIPO do perigo: só sai se o recorte dele já mostra esse
        // perigo em volta da ficha. Fogo pintado em sala secreta ou sob zona
        // oculta continua escondido — o mestre lê, o jogador não.
        if (!seesHazardAround(playerId, scene.map, token, entry.kind)) continue
        outbound.push({ clientId: record.clientId, msg: { type: 'hazard.entered', kind: entry.kind } })
      }
    }
    return { outbound, entries }
  }

  function handleTableJoin(clientId: string, msg: JoinMessage, world: HostWorld): HostResult {
    if (msg.code !== options.code) return reply(clientId, { type: 'error', reason: 'bad_code' })
    // O código todo jogador tem; a chave só vai no link da TV. Sem ela, um
    // jogador viraria tela e veria a cena escolhida (e quem está nela) mesmo
    // estando em outra.
    if (msg.tableKey !== tableKey) return reply(clientId, { type: 'error', reason: 'bad_table_key' })
    if (tableClients.size >= MAX_TABLE_SCREENS) return reply(clientId, { type: 'error', reason: 'table_full' })
    tableClients.add(clientId)
    return reply(clientId, tableView(world))
  }

  /**
   * "Fichas ocupam espaço" só conta ficha que o jogador ENXERGA agora: o
   * recorte dele (`filterMapForPlayer`), o mesmo que o snapshot manda. Ficha
   * oculta, secreta, em zona oculta ou na névoa não recusa — "Lugar ocupado"
   * ali contaria que existe alguém onde ele não vê. Sem a regra ligada, nem
   * calcula o recorte. Usa a memória que já existe, sem criar nem reordenar.
   */
  const occupantsSeenBy = (playerId: string, map: MapData): readonly Token[] | undefined => {
    if (!tokensOccupy(map)) return undefined
    const memory = existingMemory(playerId, map)
    return filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory?.exp, memory?.doors, undefined, undefined, loansFor(playerId)).map.tokens
  }

  /**
   * RESPOSTA AO TESTE SECRETO: só conta de quem foi pedido, com o teste
   * aberto e na primeira vez. Id inventado, pedido de outro, repetida ou
   * depois de encerrar morrem em silêncio — responder "recusado" só ensinaria
   * que o teste existe. Nada volta a jogador nenhum: o resultado é do mestre.
   */
  function handleSecretCheckAnswer(clientId: string, msg: SecretCheckAnswerMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const check = secretChecks.get(msg.id)
    const record = players.get(playerId)
    if (check === undefined || record === undefined || !check.open) return { outbound: [] }
    if (!check.asked.has(playerId) || check.answers.has(playerId)) return { outbound: [] }
    check.answers.set(playerId, msg.result)
    return { outbound: [], secretCheckAnswer: { checkId: msg.id, playerId, playerName: record.name, label: check.label, result: msg.result } }
  }

  /**
   * ENCONTRO MARCADO: "espero aqui". Só quem está numa cena (a espera é DELA:
   * sair de lá a encerra). Uma por jogador: a nova substitui a de antes. A
   * resposta é só para ele; os colegas veem a marca no broadcast que o
   * integrador refaz (`waitsChanged`).
   */
  function handleWaitSet(clientId: string, msg: WaitSetMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const scene = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null
    if (scene === null) return reply(clientId, waitStateOf(undefined))
    const wait: PlayerWait = { until: now() + msg.minutes * MS_POR_MINUTO, mapId: scene.map.id, present: null }
    if (msg.who !== undefined) wait.who = msg.who
    if (msg.where !== undefined) wait.where = msg.where
    waits.set(playerId, wait)
    // A marca entra no recorte de TODOS: o broadcast que o integrador refaz não pode pular ninguém.
    viewEpoch += 1
    return { outbound: [{ clientId, msg: waitStateOf(wait) }], waitsChanged: true }
  }

  /** "Parar de esperar". Sem espera, só confirma (a tela dele pode estar atrasada). */
  function handleWaitClear(clientId: string): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const had = waits.delete(playerId)
    const result = reply(clientId, waitStateOf(undefined))
    if (!had) return result
    viewEpoch += 1
    return { ...result, waitsChanged: true }
  }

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
    callSeq += 1
    const call: OpenCall = { callId: randomId(), playerId, reason: msg.reason, seq: callSeq }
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

    broadcast(source, partes) {
      const world = toWorld(source)
      broadcastsFeitos += 1
      rev += 1
      waitsEndedInViews = false
      // Antes dos recortes, e em toda cena: quem está longe da porta também não pode herdar ferrolho morto.
      podarFerrolhosDe(world)
      // G5 das fechaduras: a batalha que acabou (ou começou) desde o último envio, vista em toda cena.
      verAsBatalhasDe(world)
      // Prazo vencido antes do mapa: o recado da volta chega e o snapshot já sai sem o ajudante.
      const outbound: Outbound[] = expireDue(world)
      // CONGELAR FICHA: o pedido que o mestre congelou sai da espera já neste envio.
      const congelados = dropFrozenTravels(world)
      outbound.push(...congelados.outbound)
      // JOGOS DE MESA: a mesa que saiu do mapa leva a partida junto (o Encerrar do mestre morava na ficha dela).
      outbound.push(...saidasDeMesaAEnviar.splice(0), ...jogoDeMesaNoHost.mesasQueSairam((propId) => cenaDaMesa(propId, world) !== undefined))
      // BROADCAST EM PARTES (O1): a cena de quem andou; os colegas dela esperam a vez, cada um na sua tarefa.
      const primeiro = partes?.primeiro
      const quemAndou = primeiro === undefined ? undefined : byClient.get(primeiro)
      const cenaDeQuemAndou = quemAndou === undefined || statusOf(quemAndou) !== 'playing' ? null : sceneFor(quemAndou, world)
      const adiados: string[] = []
      for (const [clientId, playerId] of byClient) {
        if (partes?.so !== undefined && clientId !== partes.so) continue
        if (
          cenaDeQuemAndou !== null &&
          clientId !== primeiro &&
          statusOf(playerId) === 'playing' &&
          sceneFor(playerId, world)?.sceneId === cenaDeQuemAndou.sceneId
        ) {
          adiados.push(clientId)
          continue
        }
        if (statusOf(playerId) !== 'playing') {
          // Fora de jogo a tela dele não tem recorte: quando voltar, o envio refaz.
          lastViews.delete(playerId)
          continue
        }
        // CORREIO: no ar e jogando, o ponto do Caderno já está na tela dele; o aviso passa a ser do cliente.
        unseenLetters.delete(playerId)
        // Levado a bordo de um veículo (ou por outro caminho que não passou pela
        // sessão): a troca ANTES do mapa, senão o movimento ainda sem resposta
        // (x/y da cena de antes) cai no mapa novo. O recorte da cena de antes
        // não vale para a nova: ela vai inteira.
        const landed = sceneFor(playerId, world)
        if (landed !== null && carriedAway(playerId, world)) {
          forgetSentView(playerId)
          lastViews.delete(playerId)
          const deVeiculo = viajouNoVeiculo.get(playerId)
          viajouNoVeiculo.delete(playerId)
          outbound.push({ clientId, msg: sceneChangedFor(landed.map, deVeiculo !== undefined && deVeiculo === landed.sceneId ? 'veiculo' : 'master') })
        }
        if (landed !== null) tellScene(playerId, landed)
        // SÓ A CENA QUE MUDOU: um passo no Salão não refaz o recorte de quem
        // está na Cripta. O recorte dele sairia igual ao que já está na tela.
        if (viewUnchanged(playerId, world)) continue
        // Cada um a SUA cena: quem ficou no Salão nunca recebe nada da Cripta.
        // Quem não está em cena nenhuma recebe a espera, e não a cena do editor.
        // Só para quem a tela mudou: o passo de um não reenvia o mapa aos outros.
        const views = viewIfChanged(clientId, playerId, world)
        if (views.length > 0) {
          const [msg, ...cards] = views
          // Quem volta da espera recebe, depois do mapa, o teste secreto pendente.
          outbound.push(...withPendingSecretChecks(playerId, clientId, msg))
          outbound.push(...cards.map((card) => ({ clientId, msg: card })))
          // O recado só para ele guardado, logo atrás do mapa — quem ganhou ficha agora o lê.
          outbound.push(...pendingNoteFor(clientId, playerId, msg))
        }
        // O recado da CENA (compartilhado): chegou (ou voltou) a uma cena com
        // recado, mesmo sem o recorte em si ter mudado.
        const scene = sceneFor(playerId, world)
        const note = arrivalNote(playerId, scene === null ? null : scene.sceneId, 'on_change')
        if (note !== null) outbound.push({ clientId, msg: noteMessage(note) })
        // Trocou de cena (pedido, "Mandar para…", reunir): a pausa é a da cena NOVA.
        outbound.push(...pausedUpdate(clientId, playerId, world))
      }
      // A tela da mesa DEPOIS dos jogadores: a memória de cada um já inclui a
      // visão deste broadcast. Um recorte só, igual para todas as telas.
      // Em partes (O1), ela sai quando a última tela adiada sair: antes, faltaria a memória dos adiados.
      const mesaAgora = partes === undefined || (partes.so === undefined ? adiados.length === 0 : partes.ultima === true)
      if (tableClients.size > 0 && mesaAgora) {
        const msg = tableView(world)
        for (const clientId of tableClients) outbound.push({ clientId, msg })
      }
      // ALARME: quem chegou numa cena com alarme passa a ver; quem saiu de todas, o fim.
      outbound.push(...syncAlarms(world))
      // CHAT: quem ganhou a ficha recebe a história do global, e quem a perdeu,
      // a lista vazia; quem mudou de cena (ou ganhou, ou perdeu a ficha), a
      // história da cena de agora.
      outbound.push(...syncChatGlobal(), ...syncChatScenes(world))
      // FICHA DE PERSONAGEM: o mestre editou a ficha de alguém, ou alguém ganhou
      // ou perdeu ficha (token): só essa conexão recebe, e só o que mudou.
      outbound.push(...syncPersonagens(world))
      // PUZZLES: depois das fichas — a vista nova de quem está dentro (o colega pôs, o mestre mudou ou zerou).
      outbound.push(...syncPuzzles(world))
      // BATALHA F1: depois dos mapas e das fichas — o recorte da ordem só mostra fichas que a
      // tela de cada um já tem; a vez que andou, a ordem que o mestre arrastou e o fim da batalha.
      outbound.push(...batalhaNoHost.sync(conexoesNaBatalha(world), world.rpg))
      // BATALHA DBT: o recorte Dragon Ball pelas mensagens dele (cena One Piece nunca recebe `batalhaDBT.*`).
      outbound.push(...batalhaDBTNoHost.sync(conexoesNaBatalhaDBT(world), world.rpg))
      // Depois dos mapas: a visão nova decide que marca cada um já conhece, e
      // quem mudou de cena perde as da cena de antes.
      outbound.push(...destinationUpdates(world))
      // Empréstimo: o dono está fora, mas a ficha dele anda. O que ela vê entra
      // no explorado DELE — para ele voltar sabendo onde a ficha esteve —, e o
      // recorte montado para isso não sai pela rede.
      // Na tela adiada (O1) não: o passo que mexeu na ficha emprestada já fez isso na chamada de quem andou.
      if (partes?.so === undefined) {
        for (const ownerId of new Set([...loans.values()].map((loan) => loan.ownerId))) {
          const scene = sceneFor(ownerId, world)
          if (scene !== null) snapshotFor(ownerId, scene.map, world, sceneNameForPlayer(scene), floorsFor(ownerId, scene, world), elsewhereFor(ownerId, world, scene))
        }
      }
      // ZONA DE PERIGO: o aviso vai DEPOIS do snapshot — a tela já desenha o
      // perigo quando o texto aparece. O de quem teve a tela adiada (O1) espera a tela dele sair.
      const hazards = hazardEntriesIn(world)
      for (const aviso of hazards.outbound) {
        if (!adiados.includes(aviso.clientId)) outbound.push(aviso)
        else avisosDepoisDaTela.set(aviso.clientId, [...(avisosDepoisDaTela.get(aviso.clientId) ?? []), aviso])
      }
      for (const [clientId, avisos] of [...avisosDepoisDaTela]) {
        if (adiados.includes(clientId) || (partes?.so !== undefined && clientId !== partes.so)) continue
        outbound.push(...avisos)
        avisosDepoisDaTela.delete(clientId)
      }
      // GATILHO DE ÁREA: nada vai para `outbound` — o aviso é só do mestre.
      const triggerEntries = triggerEntriesIn(world)
      return {
        outbound,
        ...(adiados.length === 0 ? {} : { recortesAdiados: adiados }),
        ...(congelados.frozen.length === 0 ? {} : { frozenTravels: congelados.frozen }),
        ...(hazards.entries.length === 0 ? {} : { hazardEntries: hazards.entries }),
        ...(triggerEntries.length === 0 ? {} : { triggerEntries }),
        // ENCONTRO MARCADO: a espera de alguém acabou no recorte (voltou ao lugar).
        ...(waitsEndedInViews ? { waitsChanged: true as const } : {}),
      }
    },

    setTableScene(key) {
      tableSceneChoice = key
    },

    tableScene() {
      return tableSceneChoice
    },

    tableScreens() {
      return tableClients.size
    },

    isTable(clientId) {
      return tableClients.has(clientId)
    },

    tableKey() {
      return tableKey
    },

    setScenePaused(sceneId, paused, source) {
      if (paused) pausedScenes.add(sceneId)
      else pausedScenes.delete(sceneId)
      const world = toWorld(source)
      const outbound: Outbound[] = []
      // Só quem está na cena muda; os outros saem sem mensagem pelo "mudou?".
      for (const [clientId, playerId] of byClient) outbound.push(...pausedUpdate(clientId, playerId, world))
      return { outbound }
    },

    isScenePaused(sceneId) {
      return pausedScenes.has(sceneId)
    },

    laser(message, source) {
      const world = source === undefined ? null : toWorld(source)
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        // Sem cena (`null`) também fica de fora: não está no mapa em que o mestre aponta.
        if (world !== null && sceneFor(playerId, world) !== world.open) continue
        outbound.push({ clientId, msg: message })
      }
      return { outbound }
    },

    sceneNote(sceneId, text, source, recipients) {
      const clamped = clampNoteText(text)
      if (clamped.trim().length === 0) return { outbound: [] }
      const chosen = recipients === undefined ? null : new Set(recipients)
      const world = toWorld(source)
      // Um id por recado, igual para todos da cena: o jogador troca o cartão
      // aberto pelo recado novo, e o mesmo recado não duplica.
      const note: NoteEntry = { id: randomId(), text: clamped, at: now() }
      // Guardado mesmo sem ninguém lá agora: quem chegar depois recebe. O
      // recado para ESCOLHIDOS não: ele não é da cena, e quem chegasse ou
      // voltasse depois leria o que o mestre mandou só a outros. Ele fica só
      // no caderno de quem recebeu.
      if (chosen === null) {
        lastNoteByScene.delete(sceneId)
        lastNoteByScene.set(sceneId, note)
        for (const oldest of lastNoteByScene.keys()) {
          if (lastNoteByScene.size <= MAX_SCENE_NOTES) break
          lastNoteByScene.delete(oldest)
        }
      }
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        if (chosen !== null && !chosen.has(playerId)) continue
        // A cena de CADA jogador, não a aberta no editor: o mestre pode estar
        // olhando a Cripta e mandar recado para o Salão.
        if (sceneFor(playerId, world)?.sceneId !== sceneId) continue
        rememberNote(playerId, note)
        // Já recebeu aqui: o broadcast seguinte não repete como "chegada".
        noteSceneOf.set(playerId, sceneId)
        outbound.push({ clientId, msg: noteMessage(note) })
      }
      // FORA DO AR: a mesma regra de cena (a DELE, por `sceneFor`), para quem
      // caiu. Recado de outra cena nunca entra na fila de ninguém.
      for (const record of players.values()) {
        if (record.clientId !== null || statusOf(record.playerId) !== 'playing') continue
        if (sceneFor(record.playerId, world)?.sceneId !== sceneId) continue
        rememberNote(record.playerId, note)
        awayNotes.set(record.playerId, [...(awayNotes.get(record.playerId) ?? []), note].slice(-AWAY_NOTES_MAX))
      }
      return { outbound }
    },

    sceneAlarm(sceneIds, text, source) {
      const clamped = clampAlarmText(text)
      if (clamped.trim().length === 0) return { outbound: [] }
      const world = toWorld(source)
      // Só cenas que existem neste mundo, sem repetição, na ordem que o mestre deu.
      const known = new Set(allScenes(world).flatMap((scene) => (scene.sceneId === null ? [] : [scene.sceneId])))
      const chosen = [...new Set(sceneIds)].filter((sceneId) => known.has(sceneId))
      if (chosen.length === 0) return { outbound: [] }
      alarm = { id: randomId(), text: clamped, sceneIds: chosen }
      return { outbound: syncAlarms(world) }
    },

    endAlarm(source) {
      if (alarm === null) return { outbound: [] }
      alarm = null
      return { outbound: syncAlarms(toWorld(source)) }
    },

    activeAlarm() {
      return alarm === null ? null : { id: alarm.id, text: alarm.text, sceneIds: [...alarm.sceneIds] }
    },

    playerNote(playerId, text, source) {
      const record = players.get(playerId)
      const clamped = clampNoteText(text)
      if (record === undefined || clamped.trim().length === 0) return { outbound: [], delivery: null }
      const note: NoteEntry = { id: randomId(), text: clamped, at: now() }
      const clientId = record.clientId
      // Sai agora só com ele conectado E com mapa na tela (jogando, numa cena):
      // é a mesma regra do cliente, que fora disso descartaria o recado.
      if (clientId === null || statusOf(playerId) !== 'playing' || sceneFor(playerId, toWorld(source)) === null) {
        pendingNotes.set(playerId, note)
        return { outbound: [], delivery: 'queued' }
      }
      // Recado entregue agora substitui qualquer guardado: o cartão dele mostra um por vez.
      pendingNotes.delete(playerId)
      // CADERNO: lido agora, fica no caderno dele — a volta pelo resume o traz de novo no `notes.book`.
      rememberNote(playerId, note)
      return { outbound: [{ clientId, msg: onlyYouMessage(note) }], delivery: 'sent' }
    },

    noise(x, y, rangeCells, source) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return { outbound: [] }
      const world = toWorld(source)
      const scene = world.open
      const rangePx = clampNoiseRangeCells(rangeCells) * scene.map.grid
      const id = randomId()
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        // A cena DELE, não a do editor: quem está na Cripta não ouve o Salão,
        // mesmo com a ficha na mesma coordenada.
        if (sceneFor(playerId, world) !== scene) continue
        const dir = noiseCueForPlayer(scene.map, playerId, ownership, { x, y }, rangePx)
        if (dir === null) continue
        outbound.push({ clientId, msg: { type: 'noise', id, dir } })
      }
      return { outbound }
    },

    secretCheck(label, playerIds) {
      const clamped = clampSecretCheckLabel(label)
      if (clamped.length === 0) return { outbound: [] }
      // Só quem está na sala e joga: quem aguarda não tem mapa onde o cartão apareça.
      const asked = new Set(playerIds.filter((playerId) => players.has(playerId) && statusOf(playerId) === 'playing'))
      if (asked.size === 0) return { outbound: [] }
      const id = randomId()
      secretChecks.set(id, { label: clamped, asked, answers: new Map(), open: true })
      // O fechamento de um teste apagado sai ANTES do pedido novo: o cliente
      // mostra um cartão por vez, e o novo não pode ser apagado pelo aviso velho.
      const outbound: Outbound[] = trimSecretChecks()
      // Um a um, pela lista do próprio teste: cada escolhido recebe só o id e
      // o nome — nunca quem mais foi escolhido. Quem caiu recebe ao voltar.
      for (const playerId of inRoomOrder(asked)) {
        const clientId = players.get(playerId)?.clientId ?? null
        if (clientId !== null) outbound.push({ clientId, msg: { type: 'secret.check', id, label: clamped } })
      }
      return { outbound, secretCheckId: id }
    },

    closeSecretCheck(checkId) {
      const check = secretChecks.get(checkId)
      if (check === undefined || !check.open) return { outbound: [] }
      return { outbound: closeSecretCheckFor(checkId, check) }
    },

    secretChecks() {
      return [...secretChecks].map(([id, check]) => ({
        id,
        label: check.label,
        asked: inRoomOrder(check.asked),
        answers: Object.fromEntries(check.answers),
        open: check.open,
      }))
    },

    ...metodosDosConvites,
    ...metodosDosPuzzles,

    ...metodosDoTiro,

    abalo(origem, textos, vizinhas, source) {
      const world = toWorld(source)
      const vizinhasSet = new Set(vizinhas)
      const porFaixa: AbaloContagem = { perto: 0, andar: 0, longe: 0 }
      // Um recado por FAIXA, igual para todos dela: nasce na primeira entrega, e faixa vazia nem ganha id.
      const notas = new Map<AbaloFaixa, NoteEntry | null>()
      const notaDa = (faixa: AbaloFaixa): NoteEntry | null => {
        const pronta = notas.get(faixa)
        if (pronta !== undefined) return pronta
        const text = clampNoteText(textos[faixa])
        const nota = text.trim().length === 0 ? null : { id: randomId(), text, at: now() }
        notas.set(faixa, nota)
        return nota
      }
      const ponto = origem.x !== undefined && origem.y !== undefined && Number.isFinite(origem.x) && Number.isFinite(origem.y) ? { x: origem.x, y: origem.y } : null
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        // A cena de CADA jogador (a da ficha dele); sem cena, ele aguarda e não ouve nada.
        const scene = sceneFor(playerId, world)
        if (scene === null) continue
        const faixa = faixaDoAbalo(scene.sceneId, origem.sceneId, vizinhasSet)
        const nota = notaDa(faixa)
        if (nota === null) continue
        rememberNote(playerId, nota)
        porFaixa[faixa] += 1
        const forte = faixa === 'perto'
        // Só o rumo, visto da ficha que o recorte dele leva; o ponto nunca viaja.
        const seta = forte && ponto !== null ? abaloSetaForPlayer(scene.map, playerId, ownership, ponto) : null
        const msg: HostMessage = seta === null ? { type: 'abalo', id: nota.id, text: nota.text, at: nota.at, forte } : { type: 'abalo', id: nota.id, text: nota.text, at: nota.at, forte, seta }
        outbound.push({ clientId, msg })
      }
      return { outbound, porFaixa }
    },

    tokenVisionRadii(map) {
      const radii = new Map<string, number>()
      for (const playerId of players.keys()) {
        const radiusOf = tokenRadiusIn(playerId, map)
        for (const tokenId of ownership[playerId] ?? []) {
          const radius = radiusOf(tokenId)
          const current = radii.get(tokenId)
          radii.set(tokenId, current === undefined ? radius : Math.min(current, radius))
        }
      }
      return radii
    },

    listPlayers(source) {
      const world = source === undefined ? null : toWorld(source)
      // Nome de cena só faz sentido com aventura: no mapa solto todo mundo está no mesmo lugar.
      const withScenes = world !== null && world.open.sceneId !== null
      if (world !== null) pruneDestinations(world)
      return [...players.values()]
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map((p) => {
          const info: PlayerInfo = {
            clientId: p.clientId,
            playerId: p.playerId,
            name: p.name,
            status: statusOf(p.playerId),
            connected: p.clientId !== null,
            tokenIds: [...(ownership[p.playerId] ?? [])],
            visionRadius: baseRadiusFor(p.playerId),
            visionFactor: factorFor(p.playerId),
          }
          // No mapa solto todo mundo está (ou vai estar) no mapa aberto.
          let visionScene: HostScene | null = world !== null && !withScenes ? world.open : null
          // O selo da lista Cenas nasce e morre com o pedido: aprovar, recusar
          // e cair a conexão já tiram o jogador de `pendingTravels`.
          const pending = pendingTravels.get(p.playerId)
          if (pending !== undefined) {
            info.travelPending = true
            info.travelRequest = {
              requestId: pending.requestId,
              toSceneName: pending.request.toSceneName,
              tipo: pending.trancada === true ? 'trancada' : pending.barradaPorId !== undefined ? 'barrada' : 'comum',
            }
          }
          // CABINE DE TRANSPORTE: o ocupante é quem embarcou E ainda tem a cabine
          // na parada do embarque (o mestre pode tê-la levado; sem o mundo, vale o embarque).
          const embarque = pending?.embarque
          if (embarque !== undefined) {
            const cabine = world?.cabines?.find((c) => c.id === embarque.cabineId)
            if (world === null || (cabine !== undefined && sameDestination(cabine.atual, embarque.parada))) info.naCabine = embarque.cabineId
          }
          if (p.disconnectedAt !== null) info.disconnectedAt = p.disconnectedAt
          const lent = loansFor(p.playerId)
          if (lent.size > 0) info.loans = Object.fromEntries([...lent].map(([tokenId, contrato]) => [tokenId, { ...contrato }]))
          const lentTo = namesOf([...loans.values()].filter((loan) => loan.ownerId === p.playerId).map((loan) => loan.borrowerId))
          if (lentTo.length > 0) info.lentTo = lentTo
          const borrowedFrom = namesOf([...loans.values()].filter((loan) => loan.borrowerId === p.playerId).map((loan) => loan.ownerId))
          if (borrowedFrom.length > 0) info.borrowedFrom = borrowedFrom
          const borrowedTokenIds = info.tokenIds.filter((tokenId) => loans.get(tokenId)?.borrowerId === p.playerId)
          if (borrowedTokenIds.length > 0) info.borrowedTokenIds = borrowedTokenIds
          const wait = waits.get(p.playerId)
          if (wait !== undefined) {
            info.waiting = { until: wait.until }
            if (wait.who !== undefined) info.waiting.who = wait.who
            if (wait.where !== undefined) info.waiting.where = wait.where
          }
          if (awayPlayers.has(p.playerId)) info.away = true
          if (withScenes && info.status === 'playing') {
            const scene = sceneFor(p.playerId, world)
            // Sem cena, o painel o mostra aguardando: é o que a tela dele diz, e
            // é o que leva o mestre a dar outra ficha a ele.
            if (scene === null) info.status = 'waiting'
            else {
              info.sceneName = scene.name
              if (scene.sceneId !== null) info.sceneId = scene.sceneId
              visionScene = scene
            }
          }
          // O mestre vê toda marca: é ele quem conduz. Depois do prune, a marca está na cena do dono.
          const mark = destinations.get(p.playerId)
          const markScene = world === null || mark === undefined ? null : sceneFor(p.playerId, world)
          if (mark !== undefined && markScene !== null) info.destination = { x: mark.x, y: mark.y, color: laserColorOf(p.playerId, markScene.map) }
          const cells = visionScene === null ? undefined : readSceneVisionCells(visionScene.map.visionCells)
          if (cells !== undefined) info.sceneVisionCells = cells
          return info
        })
    },

    partyUpdates(source) {
      const world = toWorld(source)
      const ordered = [...players.values()].sort((a, b) => a.joinedAt - b.joinedAt)
      // A cena de cada um, uma vez só (chave `sceneKey`). `null` = não está em
      // cena: ainda sem ficha, ou com a ficha fora de toda cena aberta. Esse
      // jogador fica 'longe' para todos — está na mesa, mas não ao lado de
      // ninguém. Sumir da lista seria justamente o "caiu, saiu ou está longe?"
      // que a lista existe para responder.
      const sceneOf = new Map<string, string | null>()
      for (const p of ordered) {
        const scene = statusOf(p.playerId) === 'playing' ? sceneFor(p.playerId, world) : null
        sceneOf.set(p.playerId, scene === null ? null : sceneKey(scene))
      }
      // Conexão que já caiu não recebe mais nada: a chave dela só ocuparia memória.
      for (const clientId of lastPartySent.keys()) {
        if (!byClient.has(clientId)) lastPartySent.delete(clientId)
      }
      const outbound: Outbound[] = []
      for (const [clientId, viewerId] of byClient) {
        const mine = sceneOf.get(viewerId) ?? null
        // As fichas de colegas que ESTE jogador recebeu no último recorte (`partyTokens`): só delas sai o id,
        // para o chat achar a foto de quem falou. Ficha no escuro, escondida ou de outra cena não entra.
        const viewerScene = statusOf(viewerId) === 'playing' ? sceneFor(viewerId, world) : null
        const seen = new Set(viewerScene === null ? [] : (existingMemory(viewerId, viewerScene.map)?.party ?? []))
        const members: PartyMember[] = ordered
          .filter((p) => p.playerId !== viewerId)
          .map((p) => {
            const member: PartyMember = { playerId: p.playerId, name: p.name, where: partyWhere(p, mine, sceneOf.get(p.playerId) ?? null) }
            const tokenIds = (ownership[p.playerId] ?? []).filter((id) => seen.has(id)).slice(0, PARTY_TOKEN_IDS_MAX)
            return tokenIds.length === 0 ? member : { ...member, tokenIds }
          })
        const key = JSON.stringify(members)
        if (lastPartySent.get(clientId) === key) continue
        lastPartySent.set(clientId, key)
        outbound.push({ clientId, msg: { type: 'party.update', members } })
      }
      return { outbound }
    },
  }
  return api
}

/**
 * Onde `other` está para quem vê da cena `viewerScene`. Desconectado vence
 * tudo: a ficha dele pode estar na mesma cena, mas ninguém a move. Sem cena
 * própria (`null`), ninguém está "aqui" com ele.
 */
function partyWhere(other: PlayerRecord, viewerScene: string | null, otherScene: string | null): PartyWhere {
  if (other.clientId === null) return 'fora'
  return viewerScene !== null && otherScene === viewerScene ? 'aqui' : 'longe'
}
