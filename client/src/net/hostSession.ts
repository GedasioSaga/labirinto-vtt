import { coresDosPinos } from '../lib/marcadorDeContinente'
import { rodarRotaProtegida } from '../lib/fio/rotaProtegida'
import { criarCenariosNaSessao } from './cenariosNaSessao'
import { criarEstadoPorConexao, criarEstadoPorJogador, type MotivoDoEsquecer } from './registroDeEstado'
import type { HostSession, HostSessionOptions } from './contratoDaSessao'
import {
  blankExploration,
  dimsOf,
  forgetSceneMemories,
  inheritMemory,
  isUpperFloorMemory,
  mapIdOfMemory,
  memoryKey,
  rememberDoor,
  restoredMemoryOf,
  savedSceneOf,
  sceneMemoryId,
  touchScene,
  worldSizeOf,
  type PlayerMemory,
  type SceneMemory,
} from './memoriaNoHost'
import {
  comParedesReveladas,
  contentOf,
  doorsKey,
  encodeExplorationKept,
  explorationGrewSince,
  extrasOf,
  planOfSent,
  sameExploration,
  samePlan,
  sameViewInputs,
  type SentView,
  type SnapshotMessage,
  type ViewInputs,
} from './telaEnviadaNoHost'
import type { CenarioLidoMessage } from './protocol'
import { medidaCabeNoMapa, type MedidaCompartilhada } from '../lib/batalha/ferramentasDoJogador'
import { centroDaCasa } from '../lib/batalha/blocos'
import { caminhosParaJogador } from '../lib/batalha/caminhoAndado'
import { tokensDosCompanionsDe } from '../lib/caracteristicas/naBatalha'
import { paredesQueBarramOCaminho } from '../lib/batalha/movimentoEmBatalha'
import { aliadosDe, type Equipe } from '../lib/batalha/equipes'
import type { MedidaCompartilharMessage } from './protocoloDaMedida'
import type { Agua, AreaTriggerKind, CarriedItem, CondicaoPropria, DoorState, HazardKind, MapData, MarcaNoLugar, Pin, PinPassage, Prop, RegionPoint, Token, TokenContract, Wall } from '../types/map'
import { hazardPresence, hazardsOf, newHazardEntries, type HazardEntry } from '../lib/hazards'
import { areaTriggerPresence, newAreaTriggerEntries, regionAreaName, type AreaTriggerPresence } from '../lib/areaTriggers'
import { fichaAlcancaPonto, MARCA_INTERVALO_MS, MARCAS_POR_CENA, MARCAS_POR_JOGADOR_POR_CENA } from '../lib/marcas'
import { contractFromTerms, isContractDue, type LoanTerms } from '../lib/tokenLoan'
import { tokenAsSeenByPlayer } from '../lib/tokenPublicName'
import { idDePortaCabeNoFio, MAX_PORTAS_POR_ATRAVESSAR } from '../lib/portasPorAtravessar'
import { createExploration, encodeExploration, forgetBlocked, forgetInside, forgetOutsideFloor, isPointExplored, markAll, markRings, mergeExploration, mergeExplored, resizeExploration, type Exploration } from '../lib/exploration'
import { buildFloorOutline, pointInRing } from '../lib/floorContour'
import { chaoQueLimita, foraDoChaoLivre } from '../lib/offFloor'
import { comAsAguasDoJogador } from '../lib/agua/comoChao'
import { cabineAposViagem, cabineDaParada, cabineNaParada, type CabineDeTransporte, type ChamadaAceita, type MovimentoDeCabine } from '../lib/cabine'
import {
  abaloSetaForPlayer,
  alarmForPlayer,
  allPlayerTokens,
  claimableTokensForPlayer,
  comCabineParaJogador,
  diceRollForPlayer,
  emptyPlanMemory,
  espiadaPeloPino,
  fichasNaCamadaDoJogador,
  filterFloorMemory,
  filterMapForGroup,
  filterMapForPlayer,
  giftableRoomsOf,
  marcarTrancasParaJogador,
  memoryBlockedRings,
  memoryVetoRings,
  noiseCueForPlayer,
  objetoEscondidoDosJogadores,
  ownTokensInView,
  pinCardForPlayer,
  pinClueForPlayer,
  planOfWholeMap,
  playerBlockedRings,
  pisoDoGrupo,
  pisoDoJogador,
  playerEyeTokens,
  comCegueira,
  raioDoPeriodo,
  roomClueForPlayer,
  salasSecretasPara,
  sceneNameForPlayer,
  waitingTokensForPlayer,
  type CompanionMarks,
  type GroupViewer,
  type OwnTokenElsewhere,
  type PlayerClueContent,
  type PlayerMapView,
  type SceneAlarm,
  type TrancasDaCena,
} from '../lib/fogFilter'
import { faixaDoAbalo, type AbaloContagem, type AbaloFaixa } from '../lib/abalo'
import { MASTER_ROLLER_NAME, rollDice, secureRollDie, type DiceRequest, type HostDiceRoll } from '../lib/dice'
import { ESPIAR_DURACAO_MS, ESPIAR_INTERVALO_MIN_MS, espiadaCabe, isDaVista } from '../lib/espiar'
import { MS_POR_MINUTO, type FimDaEspera, type MinhaEspera } from '../lib/encontroMarcado'
import { CLUE_TEXT_MAX_LENGTH, CLUE_TITLE_MAX_LENGTH, CLUEBOOK_MAX_CLUES } from '../lib/clues'
import type { FalaParaJogador } from '../types/cenarioEFalas'
import { ID_DA_FALA_ANTIGA } from '../lib/falasDoPino'
import { luzDoPisoDeBaixo, luzParaJogador, periodoDaCena, raioNoPeriodo, type PeriodoLido } from '../lib/periodo'
import { sameBuilding, sortFloorLabels } from '../lib/buildingFloors'
import { clampNoiseRangeCells } from '../lib/noise'
import { guardarPeca, pecaDoPino, progressoDasColecoes, type ColecoesDoJogador, type PecaDeColecao } from '../lib/colecao'
import { travaDaFichaDoJogador, validateTokenMove, type TokenMoveOptions, type TokenMoveRejection } from '../lib/moveValidation'
import { cliqueParaAndarLigado, trechoNoConhecido } from '../lib/cliqueParaAndar'
import { tokensOccupy } from '../lib/movementRules'
import { escadaDaFicha, mapaDoPiso, pisoDe } from '../lib/pisos'
import { mapaDoAlcance } from '../lib/batalha/alcance/segmentos'
import type { MapaDoAlcance } from '../lib/batalha/alcance/quemEntra'
import type { ParedeDoPasso } from '../lib/batalha/blocos'
import { casasDaMuralha, paredesDaMuralha } from '../lib/batalha/zona'
import { terrenoAltoDoJogador } from '../lib/terrenoAlto'
import { paredesParaAndar } from '../lib/barranco'
import { alcancePeloObjeto, paredesParaAndarDoJogador } from '../lib/obstaculosDeObjeto'
import { distanceToWall, doorOpensFrom, tokenInDoorway, tokenReachesDoor } from '../lib/doorReach'
import { fichaDoLadoAlcanca, ladoDaPorta, type LadoDaPorta } from '../lib/ferrolho'
import { keyForDoor, keyForPin } from '../lib/doorKey'
import { DESTINATION_MIN_INTERVAL_MS, SIGNAL_MIN_INTERVAL_MS, SIGNAL_NEUTRAL_COLOR, signalColor, type DestinationMark } from '../lib/signals'
import { cleanPinName, copiarMinigame, passageOf, pinSummary } from '../lib/pins'
import { pinoDeMinigameDoMapa, pinoDoConvite, pinoDoConviteEmQualquerCena, pontoDoDesafio, seloDoPonto } from '../lib/desafios'
import { MINIGAME_PADRAO } from '../minigames/danca/tipos'
import type { MinigameTiro } from '../minigames/tiro/tipos'
import { criarDancaNoHost, type DancaDesfechoSinal, type EfeitosDaDanca } from './dancaNoHost'
import { DANCA_PARTICIPANTES_MAX, type DancaPlayerMessage } from './protocoloDaDanca'
import { criarFogoNoHost } from './fogoNoHost'
import { FOGO_PARTICIPANTES_MAX, type FogoMotivoDaRecusa, type FogoPlayerMessage } from './protocoloDoFogo'
import { criarBolhaNoHost } from './bolhaNoHost'
import { BOLHA_PARTICIPANTES_MAX, type BolhaMotivoDaRecusa, type BolhaPlayerMessage } from './protocoloDaBolha'
import { criarAlavancaNoHost } from './alavancaNoHost'
import type { AlavancaMotivoDaRecusa, AlavancaPlayerMessage } from './protocoloDaAlavanca'
import { ALAVANCA_JOGADORES_MAX } from '../minigames/alavanca/tipos'
import { criarPescaNoHost } from './pescaNoHost'
import { PESCA_PARTICIPANTES_MAX, type PescaMotivoDaRecusa, type PescaPlayerMessage } from './protocoloDaPesca'
import { criarTiroNoHost } from './tiroNoHost'
import { TIRO_PARTICIPANTES_MAX, type TiroMotivoDaRecusa, type TiroPlayerMessage } from './protocoloDoTiro'
import { criarJogoDeMesaNoHost, type JogadorNaMesa, type PessoaNaMesa } from './jogoDeMesaNoHost'
import { JOGO_DE_MESA_REF_DO_MESTRE, type JogoDeMesaDesafiarMessage, type JogoDeMesaPlayerMessage, type MotivoDaRecusaDeMesa } from './protocoloDoJogoDeMesa'
import { ehMesaDeJogo } from '../lib/mesasDeJogo'
import { catalogoDosJogosDeMesa } from '../lib/catalogoDosJogosDeMesa'
import { criarBatalhaNoHost, type ConexaoNaBatalha, type LugarNaBatalha, type RespostaDaBatalha } from './batalhaNoHost'
import type { BatalhaAcaoPlayerMessage, BatalhaMiraMessage, BatalhaPlayerMessage, MiraNaMesaNoFio } from './protocoloDaBatalha'
import { criarBatalhaDBTNoHost, type ConexaoNaBatalhaDBT, type RespostaDaBatalhaDBT } from './batalhaDBTNoHost'
import type { BatalhaDBTPlayerMessage } from './protocoloDaBatalhaDBT'
import { metrosPorCasa } from '../lib/dbt/batalha/contas'
import { MOTOR_DRAGON_BALL, motorDoSistema } from '../lib/motores'
import { tokenHasPass } from '../lib/pinPass'
import { carriedItemsOf, cleanItemName, mochilaComItemDoAcervo, quantidadeDe, tokensTouch, type ItemChange, type ItemParaDar } from '../lib/items'
import { acharItemNoMapa, dropItemChange, fichaAlcancaItem, pegarItemChange, type ItemNoMapa } from '../lib/itemNoMapa'
import { ehRefDeMidia } from '../lib/midia'
import { itemAVenda, precoEmMoedas, textoDoPrecoDaBanca } from '../lib/loja'
import { bolsaPaga, vendaNaFicha } from '../lib/vendaDaLoja'
import { selectedTokenColor } from '../lib/tokenColor'
import { acceptsLockedExitRequest, arrivalSpot, arrivalSpotWithoutPin, exitLabelsOf, exitPassageOf, freeSeatNear, isArrivalOnly, isExitPassage, oneWayExitsOf, resolvePinTravel, SAIDA_PRINCIPAL, sameDestination, travelExitOf, type TravelScene } from '../lib/pinTravel'
import { disembarkSpot, gatherSpots, pinClearance, type KeepClear, type SeatHold } from '../lib/gatherParty'
import { boardVehicle, driveTarget, driverOf, passengerIdsOf, vehicleCarrying, vehicleDrivenBy, withRiders } from '../lib/vehicle'
import type { SavedSeat, SavedSeatExploration, SavedSeatNotes } from '../lib/savedTable'
import { MY_NOTES_MAX, MY_NOTES_MIN_INTERVAL_MS, type PersonalNote } from '../lib/minhasNotas'
import { companionSpots, companionsNear, entourageNear, entourageSeats, type Companion, type Seat } from '../lib/travelTogether'
import { pinTravelChosenReach, pinTravelChosenWithin, pinTravelGroupOf } from '../lib/pinTravelers'
import {
  MAX_PENDING_POINT_ACTIONS_PER_PLAYER,
  POINT_ACTION_MIN_INTERVAL_MS,
  hiddenCluesAt,
  isPointInsideMap,
  roomNameAt,
  type PointActionClue,
  type PointActionKind,
} from '../lib/pointActions'
import { tokenSizeInSquares } from '../lib/tokenSize'
import { tamanhoPadraoDaCena } from '../lib/tamanhoAoEntrar'
import { aguaLigadaDe, linkedDoorOf, nivelAoPuxar } from '../lib/lever'
import { carriedBy, carrierIdOf } from '../lib/carry'
import { congeladaPresaA, estaCongelada, podeAcompanhar, semAsCongeladas } from '../lib/congelar'
import { abrivelParaJogador, jogoDoObjetoFechado } from '../lib/conteudoDoObjeto'
import { jogoDeObjetoDoMovel } from '../minigames/registro'
import { abrirObjeto, fichaAlcancaObjeto, nomeDoJogoDoObjeto, sementeDoObjeto, type AppliedObjetoAberto, type ObjetoEmJogo } from './objetoNoHost'
import type { ObjetoMotivoDaRecusa, ObjetoPlayerMessage } from './protocoloDoObjeto'
import {
  agirNoHost,
  empurrarNoMapaNoHost,
  assinaturaDoPuzzle,
  desafioDePuzzleDoMapa,
  progressoDoDesafio,
  vistaParaABoneco,
  type AppliedPuzzle,
  type PuzzleAberto,
  type PuzzleAoVivo,
} from './puzzleNoHost'
import type { PuzzleFechadoMotivo, PuzzleMotivoDaRecusa, PuzzlePlayerMessage } from './protocoloDoPuzzle'
import { agirNaFechadura } from './fechaduraNoHost'
import { paredeDoSelo } from '../lib/fechaduras/fechadura'
import { estatuaDoSelo } from '../puzzles/estatuas/estatuasQueAndam'
import { estatuasDoPuzzle } from '../puzzles/estatuas/estatuas'
import type { TentativaNaFechadura } from '../lib/fechaduras/tentativas'
import { acaoDeControle } from '../puzzles/combinacao'
import type { VistaDoPuzzle } from '../puzzles/tipos'
import { fichaComODocumento, lerDaLista, lerNoMapa, semNovo, type AppliedDocumento } from './documentoNoHost'
import type { DocumentoMotivoDaRecusa, DocumentoPlayerMessage } from './protocoloDoDocumento'
import { paraOAliado } from './fichaDoAliado'
import { documentosDoMapa } from '../documentos/noMapa'
import { papeisDaBiblioteca, sumiuDoMapa, type PapeisDosDocumentos } from '../documentos/recorte'
import type { Documento } from '../documentos/tipos'
import { companionArrivals, type CarriedArrival } from '../lib/carryArrival'
import { VISION_FACTOR_DEFAULT, clampVisionFactor, playerVisionRadius, readSceneVisionCells } from '../lib/sceneVision'
import { isLockClosed, lockAccepts } from '../lib/pinLock'
import {
  chatSendReqIdOf,
  parsePlayerMessage,
  type AwayMessage,
  type CabineCallMessage,
  type ChatEntry,
  type ChatSendMessage,
  type ChatSendRefusal,
  type ClueEntry,
  type ClueReadMessage,
  type ClueShowMessage,
  type CallRaiseMessage,
  type CallReason,
  type DoorPeekMessage,
  type DoorRequestAnswer,
  type DoorRequestHow,
  type DoorRequestMessage,
  type DoorRequestRejection,
  type DestinationMessage,
  type DiceRollMessage,
  type DoorBarMessage,
  type DoorToggleMessage,
  type DoorToggleRejection,
  type DoorUseKeyMessage,
  type FloorMemoryWire,
  type FloorsWire,
  type HostMessage,
  type ItemGiveMessage,
  type ItemGiveRejection,
  type JoinMessage,
  type MapShareMessage,
  type MarkPlaceMessage,
  type MarkPlaceRefusal,
  type MyNotesSetMessage,
  type PinAnswerMessage,
  type PinLeverMessage,
  type PinLeverRejection,
  type PinReadMessage,
  type PinTakeMessage,
  type PinTakeRejection,
  type PinBuyMessage,
  type PinBuyRejection,
  type PartyMember,
  type PartyWhere,
  type PinTravelCancelReason,
  type LetterSendMessage,
  type PlayerMessage,
  type PinPeekRejection,
  type PinPeekRequestMessage,
  type PinTravelRejection,
  type PinBarMessage,
  type PinTravelRequestMessage,
  type PlayerLaserMessage,
  type PointActionMessage,
  type RouteShowMessage,
  type SeatClaimMessage,
  type SeatClaimState,
  type SeatOption,
  type SecretCheckAnswerMessage,
  type SignalMessage,
  type TokenActionRequestMessage,
  type TokenEditMessage,
  type TokenAuraMessage,
  type ItemAcenderMessage,
  type ItemUsarMessage,
  ITEM_USAR_MOTIVO_MAX,
  type TokenHideRejection,
  type TokenHideRequestMessage,
  type VehicleBoardMessage,
  type VehicleLeaveMessage,
  type VehicleRejection,
  type TokenMoveMessage,
  type TokenPisoMessage,
  type ViewSwitchMessage,
  type WaitSetMessage,
  type CoinsGiveMessage,
  type CoinsGiveRejection,
  type TradeAnswerMessage,
  type TradeClosedResult,
  type TradeCounterMessage,
} from './protocol'
import { canPay, cleanTradeTerms, moedasDe, moedasLabel, payCoinsChange, tradeChange, tradeSideText, tradeTooBig, type TradeAsk, type TradeProposal } from '../lib/troca'
import {
  AWAY_NOTES_MAX,
  clampAlarmText,
  clampNoteText,
  clampSeatOptionName,
  clampSecretCheckLabel,
  clampTravelDenyText,
  NAME_MAX_LENGTH,
  NOTEBOOK_MAX_NOTES,
  PARTY_TOKEN_IDS_MAX,
  REQ_ID_MAX_LENGTH,
  ROUTE_MIN_POINTS,
  SEAT_OPTIONS_MAX,
  TRAVEL_REQUEST_MIN_INTERVAL_MS,
  TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS,
  VIEW_RESYNC_MIN_INTERVAL_MS,
  VIEW_REJECTED_MIN_INTERVAL_MS,
  type CampoDaTela,
  type ViewRejectedMessage,
  type NoteEntry,
} from './protocol'
import { clampTokenActionReply, distanceInCells, type TokenAction, type TokenActionRejection } from '../lib/tokenActions'
import { diffView, isEmptyViewPatch, reuseUnchanged, type PlayerViewContent } from './viewPatch'
import { LETTER_PENDING_MAX_PER_PLAYER, LETTER_SEND_MIN_INTERVAL_MS, type LetterVia } from '../lib/correio'
import { CHAT_HISTORY_MAX, CHAT_MASTER_MENTION, CHAT_MASTER_NAME, CHAT_TEXT_MAX_LENGTH, cleanChatText, findMentions, nameSkeleton, takeChatTurn, type ChatChannel } from '../lib/chat'
import { readArrivalText } from '../lib/arrivalText'
import { caravanCity, caravanMembers, caravanRegroup, caravanSize, caravanStep, isWorldMap, landingSpots, type CaravanMemory } from '../lib/caravan'
import { personagensDoNome } from '../lib/livros/jogadores'
import { fichasCegasDoMapa, personagensCegos } from '../lib/cegueira/fichasCegas'
import { novoPersonagem, paraOFio, type Personagem } from '../lib/personagem'
import { barrasParaJogador, type BarrasParaJogador } from '../lib/vidaDaFicha'
import { danoDoAjusteNaVida } from '../lib/batalha/danoPelaFicha'
import { formasVisiveisDoMapa, retratoNoToken, type FormasVisiveis } from '../lib/mudarFicha'
import { pastilhasDasFichasDoMapa, type PastilhasDasFichas } from '../lib/condicoes/pastilhas'
import { criadasNasFichas } from '../lib/condicoes/criadasNasFichas'
import { lerAura, mapaComAsAurasDasFormas, type TipoDeAura } from '../lib/auras'
import { aurasDasFormasDoMapa } from '../lib/batalha/transformacao'
import { mochilaComAVagaAcesa } from '../lib/luzDoItem'
import type { ContaNaSala } from '../lib/contasDosJogadores'
import { resumoDoLivro, sistemaSemLivro } from '../lib/livroDeRegras'
import type { SistemaDeRpg } from '../lib/sistemaDeRpg'
import { aplicarImagem, aplicarPartesPelaBase } from './edicaoDoPersonagem'
import { marcaDaBase, problemaNaMesa, type AutoriaDaMesa, type MarcaDaBase, type VistaDaConexao } from './nuvem/emissor'
import { aplicarAjustes, nomeDoJogadorNoHistorico } from '../lib/ajusteDaFicha'
import { partesDoLivro, type LivroPedirMessage } from './protocoloDoLivro'
import { centroDaCasaDoMapa, motivoParaNaoSoltar } from '../lib/soltarNaCasa'
import { MOCHILA_MOTIVO_MAX, parseMochilaPlayerMessage, type MochilaDarMessage, type MochilaLargarMessage, type MochilaPlayerMessage, type MochilaResultadoMessage } from './protocoloDaMochila'
import { MOTIVO_PADRAO_DA_RECUSA, TROCA_MOTIVO_MAX, parseTrocaPlayerMessage, type EstadoDaTroca, type TrocaEntregueMessage, type TrocaPlayerMessage, type TrocaResultadoMessage } from './protocoloDaTroca'
import type { DarDevagarMessage, PedidoDevagar } from './protocoloDoDevagar'
import { limiteDeArmas } from '../lib/batalha/leituraDaFicha'
import { ehRecusa, equiparNaMochila, guardarNaMochila, mochilaComArmaPadrao, mochilaComOPenteDevolvido, recarregarForaDaBatalha, vagaQueSai, type AcervoDaMochila } from '../lib/mochila/armaNaMochila'
import { ACERVO_DA_VAGA } from '../lib/nuvem/mochilaDoJogador'
import type { PersonagemAjustarMessage, PersonagemCriarMessage, PersonagemEditarMessage, PersonagemImagemMessage, TokenDoPersonagem } from './protocoloDoPersonagem'
import { alcancaPino } from '../regras/alcance'
import { quemPodeIrAFrente } from '../regras/ajudante'
import { marcaABordo, vaiABordoSemDirigir } from '../regras/veiculo'

/** Como a ficha livre de nome em branco aparece na lista de quem chega. */
const SEAT_OPTION_UNNAMED = 'Ficha sem nome'
/** A chave da lista vazia: é o que a conexão tem antes do primeiro `seat.options` (e logo depois de um `welcome`, que a apaga no jogador). */
const NO_SEAT_OPTIONS_KEY = '[]'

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

/**
 * Uma cena que o host serve. `sceneId` é o id da cena na aventura (`null` =
 * mapa solto). `name` é o nome que o MESTRE lê: nunca vai ao jogador.
 * `publicName` é o NOME PARA OS JOGADORES, opcional: vai só a quem está nesta
 * cena, pelo `sceneNameForPlayer` (`lib/fogFilter.ts`).
 */
export interface HostScene {
  sceneId: string | null
  name: string
  publicName?: string
  map: MapData
  /**
   * "Planta conhecida por todos": quem está nesta cena recebe a planta inteira
   * como explorada (fora de zona oculta, sala secreta e teto), igual ao
   * "Revelar planta". Ausente = não. Fica no mestre: nunca vai ao jogador.
   */
  planKnownByAll?: boolean
}

/**
 * Tudo o que o host pode servir: a cena ABERTA no editor e as de FUNDO da
 * aventura que abriram (cache do `adventureStore`). Mapa solto = só a aberta.
 */
export interface HostWorld {
  open: HostScene
  background: HostScene[]
  /**
   * CABINE DE TRANSPORTE: as cabines da aventura (`Adventure.cabines`).
   * Ausente = mapa solto ou aventura sem cabine — todo pino de viagem é o de
   * sempre. Nunca vai ao jogador: dela sai só o "aqui/longe" da parada.
   */
  cabines?: readonly CabineDeTransporte[]
  /**
   * FICHA DE PERSONAGEM: o sistema de RPG da aventura e os personagens dela.
   * Ausente = mapa solto (ou integrador que não serve ficha): nenhuma ficha
   * sai para jogador nenhum. De cada jogador sai SÓ o personagem ligado às
   * fichas (tokens) dele (`Token.characterId`), nunca o de outro.
   */
  rpg?: RpgDoMundo
}

export interface RpgDoMundo {
  /** `null` = a aventura não escolheu sistema, ou o escolhido não está na biblioteca deste computador. */
  sistema: SistemaDeRpg | null
  personagens: readonly Personagem[]
  /** BATALHA F1: as equipes do dono dos personagens (aventura ou pasta). Ausente = nenhuma: todo jogador é aliado. */
  equipes?: readonly Equipe[]
  /**
   * CONDIÇÕES NA FICHA (E4a): as condições que o mestre criou (o catálogo da
   * pasta, `stores/condicoesPropriasStore.ts`), para desenhar a pastilha de quem
   * as tem na ficha. Ausente = só as de fábrica acendem.
   */
  condicoesCriadas?: readonly CondicaoPropria[]
}

/** De onde a sessão lê o mapa: um `MapData` (mapa solto, o de sempre) ou o mundo da aventura. */
export type HostMapSource = MapData | HostWorld

/** O mapa solto como mundo: uma cena só, a aberta. */
export function singleSceneWorld(map: MapData): HostWorld {
  return { open: { sceneId: null, name: map.name, map }, background: [] }
}

// `open` e não `background`: `MapData` já tem um campo `background` (a imagem de fundo).
function toWorld(source: HostMapSource): HostWorld {
  return 'open' in source ? source : singleSceneWorld(source)
}

/**
 * CHAVE DE CENA = `MapData.id`, e não o id da cena na aventura. O id do mapa
 * mora no próprio arquivo da cena e não muda quando o mapa solto vira a
 * primeira cena de uma aventura (`createScene`) — com o id da cena, a memória
 * de exploração de quem já jogava ali se apagaria no meio da mesa.
 */
function sceneKey(scene: HostScene): string {
  return scene.map.id
}

function allScenes(world: HostWorld): HostScene[] {
  return [world.open, ...world.background]
}

/**
 * O `scene.changed` de quem CHEGA à cena de mapa `to`. Leva o TEXTO DE CHEGADA
 * dela (`lib/arrivalText.ts`) quando há: é o único caminho do texto até o
 * jogador — o recorte nunca o manda — e só quem chega recebe este aviso.
 */
function sceneChangedFor(to: MapData, by?: 'master' | 'gather' | 'veiculo'): Extract<HostMessage, { type: 'scene.changed' }> {
  const chegada = readArrivalText(to.textoChegada)
  return { type: 'scene.changed', ...(by === undefined ? {} : { by }), ...(chegada === undefined ? {} : { chegada }) }
}

/** As cenas como a ligação de um pino de viagem as enxerga (`resolvePinTravel`). */
/**
 * Os círculos que a ficha que chega colada a um pino não cobre: casa e cabeça
 * de cada pino de viagem que o jogador pode tocar. Vale para a ficha trazida
 * pelo "Trazer" (quem acabou de chegar pela ponte está colado ao pino par, e
 * o anel em volta dele passa pela casa do pino) e para quem chega a bordo de
 * um veículo (`adventureStore.transferToken`). Pino secreto, oculto no editor
 * ou só de chegada fica de fora: o lugar onde a ficha senta não pode entregar
 * um pino que o jogador não vê.
 */
export function travelPinsClearance(map: MapData): KeepClear[] {
  return map.pins.filter((p) => p.kind === 'viagem' && p.secret !== true && p.hidden !== true && !isArrivalOnly(p)).flatMap(pinClearance)
}

/**
 * TAMANHO AO ENTRAR (`lib/tamanhoAoEntrar.ts`): `token` com o lado com que
 * ele chega a `to` — o padrão da cena quando a ficha MUDA de cena; no atalho
 * (`mudaDeCena` falso, mesma cena) o que ela tem. As casas de chegada são
 * procuradas nesse lado; quem grava o tamanho é a travessia
 * (`lib/travessiaDaFicha.ts`). Sem padrão, ou já nele: o MESMO objeto.
 */
function noLadoDeChegada(token: Token, to: MapData, mudaDeCena: boolean): Token {
  const padrao = tamanhoPadraoDaCena(to)
  return !mudaDeCena || padrao === null || padrao === token.size ? token : { ...token, size: padrao }
}

function travelLookup(scenes: readonly HostScene[]): (sceneId: string) => TravelScene | null {
  return (sceneId) => {
    const scene = scenes.find((s) => s.sceneId === sceneId)
    return scene === undefined ? null : { name: scene.name, map: scene.map }
  }
}

/**
 * TELA DA MESA — como o mestre aponta a cena que a TV mostra: o id da cena na
 * aventura ou, no mapa solto (que não tem id de cena), o id do mapa. É o valor
 * que o seletor da aba Jogo guarda e que `setTableScene` recebe.
 */
export function tableSceneKey(scene: HostScene): string {
  return scene.sceneId ?? scene.map.id
}

/**
 * Quantas telas da mesa uma sala aceita. Cada uma custa um recorte a mais por
 * broadcast (o mesmo para todas, calculado uma vez), e a mesa real tem uma TV
 * e talvez um projetor: o teto segura quem abre a página em loop na LAN.
 */
export const MAX_TABLE_SCREENS = 4

/** DOCUMENTOS: entre duas leituras no mapa do mesmo jogador. Cada uma refaz o recorte dele; o toque repetido nesse meio cai calado. */
const LEITURA_NO_MAPA_MIN_MS = 250
/** JOGOS DE MESA: o mestre ocupa lugar sem ficha nem conexão; joga pela ponte. */
const MESTRE_NA_MESA: PessoaNaMesa = { tipo: 'mestre' }
export type { LoanTerms }

export type PlayerStatus = 'waiting' | 'playing'

export interface Outbound {
  clientId: string
  msg: HostMessage
}

/*
 * `sceneId` nos três "Applied" abaixo: a cena de FUNDO onde aplicar, quando o
 * jogador está numa cena que não é a aberta no editor. Ausente = a cena
 * aberta (o `mapStore`), como sempre foi.
 */
export interface AppliedMove {
  tokenId: string
  x: number
  y: number
  sceneId?: string
}

/**
 * Porta que o jogador abriu/fechou: o integrador aplica no mapa do mestre e
 * mostra no aviso dele quem mexeu. Nada disto vai ao jogador.
 */
export interface AppliedDoor {
  wallId: string
  open: boolean
  sceneId?: string
  /** Nome da cena de FUNDO (junto com `sceneId`), para o aviso dizer onde. */
  sceneName?: string
  playerId: string
  playerName: string
  /** O mestre disse "Destrancar e abrir" ao pedido da porta trancada: tira o cadeado antes de abrir. */
  unlock?: true
}

/**
 * ALAVANCA LIGADA A UMA ÁGUA (08/12/2026): o nível novo da água que o jogador
 * trocou ao puxar. O integrador aplica no mapa do mestre (fora do Ctrl+Z dele)
 * e mostra quem puxou; o jogador vê a água pelo recorte, como a porta.
 */
export interface AppliedNivelDaAgua {
  aguaId: string
  nivel: 'alta' | 'baixa'
  sceneId?: string
  /** Nome da cena de FUNDO (junto com `sceneId`), para o aviso dizer onde. */
  sceneName?: string
  playerId: string
  playerName: string
}

/**
 * Pedido da porta trancada, já validado, à espera do mestre. É o que a linha
 * da caixa de Pedidos mostra; nada disto vai ao jogador.
 */
export interface DoorRequest {
  requestId: string
  playerId: string
  playerName: string
  how: DoorRequestHow
  /** O nome (do mapa do mestre) da ficha dele encostada na porta, a mais perto: "<ficha> quer abrir a porta". Ausente = o nome do jogador. */
  tokenName?: string
  /** O "o que você faz?" do jogador, aparado; ausente = vazio. */
  texto?: string
  /** Nome da cena (o que o mestre lê), só quando a porta está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * ESCONDER-SE: pedido já validado, à espera do mestre. É o que a linha da
 * caixa de Pedidos mostra (quem e o nome da ficha que o MESTRE lê); nada
 * disto vai a jogador nenhum.
 */
export interface HideRequest {
  requestId: string
  playerId: string
  playerName: string
  tokenName: string
  /** Nome da cena (o que o mestre lê), só quando a ficha está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * "Deixar" do esconder-se: o integrador liga "Oculto para jogadores" na ficha
 * `tokenId`, na cena `sceneId` (ausente = a aberta no editor). É decisão do
 * mestre: vira passo do Ctrl+Z dele, como "Destrancar e abrir".
 */
export interface AppliedHide {
  tokenId: string
  sceneId?: string
}

/**
 * CHAVE ABRE PORTA: o jogador abriu a porta trancada com a chave da mochila.
 * É o aviso do mestre (quem, com que item, onde); nada disto vai ao jogador.
 */
export interface DoorKeyUse {
  playerId: string
  playerName: string
  itemName: string
  /** Nome da cena (o que o mestre lê), só quando a porta está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * CHAVE ABRE PORTA, no pino de viagem trancado: o jogador passou com a chave
 * da mochila. É o aviso do mestre; nada disto vai ao jogador.
 */
export interface PinKeyUse {
  playerId: string
  playerName: string
  itemName: string
  /** Como o mestre chama o pino: a descrição dele, ou o resumo (`pinSummary`). */
  pinLabel: string
  /** Nome da cena do pino, só quando ela é de FUNDO (o mestre olha outra). */
  sceneName?: string
}

/**
 * ITEM PEGÁVEL: "Pegar" já validado, à espera do mestre. É o que a linha da
 * caixa de Pedidos mostra; nada disto vai ao jogador.
 */
export interface ItemRequest {
  requestId: string
  playerId: string
  playerName: string
  itemName: string
  /** ITEM NO MAPA: quantos vêm na pilha, só quando passa de 1. */
  quantidade?: number
  /** Nome da cena (o que o mestre lê), só quando o item está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * TROCA COM NPC (N1, pedido do dono de 02/12/2026): o "Dar item" ou o "Pagar a…" de um jogador a um NPC, já
 * conferido (encostado, visível, o item na mochila), à espera do "Aceitar" do mestre. É o que a linha da caixa
 * de Pedidos mostra, pelos nomes de verdade; nada disto vai ao jogador.
 */
export interface PedidoAoNpc {
  requestId: string
  playerName: string
  /** A ficha que dá ou paga. */
  deNome: string
  /** O NPC, pelo nome do mapa do mestre ("Hector 2"). */
  paraNome: string
  verbo: 'dar' | 'pagar'
  /** "Barra de Ouro ×2", "3 moedas". */
  oQue: string
  /** A imagem do item (a referência da vaga), para o desenho na linha; ausente = sem imagem. */
  imagem?: string
  /** Nome da cena, só quando é uma cena de FUNDO. */
  sceneName?: string
}

/**
 * O NPC ENTREGA (N2, pedido do dono de 02/12: "Mestre manda pelo NPC"): o que o mestre entrega pelo NPC
 * `npcTokenId` à ficha de jogador `paraTokenId`, encostada nele na mesma cena. Da mochila do NPC a vaga sai dele;
 * do Acervo o item nasce novo; as moedas saem da bolsa dele.
 */
export interface EntregaDoNpc {
  npcTokenId: string
  paraTokenId: string
  origem: { de: 'mochila'; vagaId: string; quantidade: number } | { de: 'acervo'; item: ItemParaDar; quantidade: number } | { de: 'moedas'; moedas: number }
}

/** N2: uma ficha de jogador encostada no NPC, a quem o "Entregar item" pode entregar. */
export interface AlvoDaEntrega {
  tokenId: string
  /** A ficha pelo nome do mapa do mestre. */
  nome: string
  /** Quem joga com ela ("Bia"; dois donos = "Bia, Caio"). */
  jogador: string
}

/** N2: o "Dar a…" da ficha do mestre deu a uma ficha de jogador; o aviso vai ao dono dela, depois de gravado. */
export interface AvisoDaFichaQueDeu {
  dePersonagemId: string
  paraPersonagemId: string
  /** "Faca", "Barra de Ouro ×2". */
  oQue: string
  imagem?: string
}

/**
 * LOJA COM PREÇOS: o "Quero" de um jogador que passou na conferência, para o
 * mestre ler e responder ("Vender" / "Não"). Nome, preço e banca saem do mapa
 * do MESTRE, nunca do que o jogador mandou. Nada disto vai ao jogador.
 */
export interface PurchaseRequest {
  requestId: string
  playerId: string
  playerName: string
  /** Como o mestre chama a banca: a descrição do pino ou, sem descrição, o resumo (`pinSummary`). */
  pinLabel: string
  itemName: string
  /** O preço que o jogador leu, em texto ("50 berries", "Grátis"): `lib/loja.ts` textoDoPrecoDaBanca. */
  preco: string
  /** Nome da cena (o que o mestre lê), só quando a banca está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * Item que trocou de lugar (pego, ou dado a um colega): o integrador aplica
 * com `lib/items.ts` → `applyItemChange` na cena `sceneId` (ausente = a
 * aberta no editor), fora do desfazer — foi o jogador, não o mestre.
 */
export interface AppliedItems extends ItemChange {
  sceneId?: string
  /** LOBBY: o jogador da sala que deu, pagou ou trocou (`comAutor`): a op sai em nome dele, "atestado pelo app". Ausente = o mestre. */
  autoria?: AutoriaDaMesa
}

/**
 * Nome/foto novos do token, já validados: o token existe e é DO jogador que
 * pediu. Campo ausente = não mexe naquele dado.
 */
/**
 * PISOS NA MESMA CENA — a ficha do jogador subiu ou desceu pela escada, já
 * validada (a ficha é dele, está encostada na escada que liga o piso dela a
 * `piso`). O integrador troca o piso da ficha no mapa do mestre, no mesmo
 * ponto, sem trocar de cena. `sceneId` como nos outros "Applied".
 */
export interface AppliedPiso {
  tokenId: string
  piso: number
  sceneId?: string
}

/**
 * VEÍCULO — o "Subir" ou o "Descer" do jogador, já validado (a ficha é dele,
 * o veículo está no recorte dele, perto e com lugar). `board`: a ficha entra
 * na lista do veículo. `leave`: sai da lista e fica em (x, y) — onde estava,
 * ou a casa livre ao lado se estava em cima do veículo. `sceneId` como nos
 * outros "Applied".
 */
export type AppliedVehicle =
  | { op: 'board'; vehicleId: string; tokenId: string; sceneId?: string }
  | { op: 'leave'; tokenId: string; x: number; y: number; sceneId?: string }

export interface AppliedTokenEdit {
  tokenId: string
  name?: string
  image?: string | null
  /** AURA DA FICHA: o jogador ligou (`true`) ou desligou a aura da própria ficha (`token.aura`). */
  auraLigada?: boolean
  sceneId?: string
  /**
   * A FOTO SEGUE A FICHA (`retratoNoToken`): o retrato da ficha de personagem
   * ligada vence a foto do token no mapa e na batalha, então a foto nova que o
   * jogador deu ao próprio token vira o retrato dela. É a ficha ligada já com
   * a foto no retrato; ausente = a foto nova já aparece (sem ficha, sem
   * retrato, ou o mesmo). Quem grava é o integrador, fora do Ctrl+Z do mestre.
   */
  fichaComAFoto?: Personagem
}

/**
 * FICHA DE PERSONAGEM que o jogador criou ou editou, já validada e já com a
 * edição aplicada: o integrador grava o personagem inteiro na aventura e, na
 * criação, liga a ficha (token) `ligarTokenId` a ele, na cena `sceneId`
 * (ausente = a aberta), fora do Ctrl+Z do mestre.
 */
export interface AppliedPersonagem {
  personagem: Personagem
  ligarTokenId?: string
  sceneId?: string
  /** Só na criação: o nome do jogador, para o aviso do mestre. */
  criadoPor?: string
  /**
   * Só no ajuste rápido (`personagem.ajustar`): o nome do jogador. O aviso do
   * mestre lê do histórico o que ele mudou na última janela, já juntado.
   */
  ajustadoPor?: string
  /**
   * LOBBY (§5.1): na edição, no ajuste e na imagem do jogador, a conta dele
   * na sala e, só na edição, a ficha que ele viu (a enviada por último) com a
   * marca de quando ela saiu; o ajuste e a imagem saem sobre a ficha de agora.
   * O integrador grava dentro de `comAutor`: a op sai em nome dele, "atestado
   * pelo app" (se a conta é membro do Lobby). Ausente (a criação, que é só do
   * mestre no Lobby) = o mestre.
   */
  autoria?: AutoriaDaMesa
}

/**
 * Pedido de passagem já validado, à espera do mestre. É o que o aviso dele
 * mostra: quem, por qual pino e para qual cena. Nada disto vai ao jogador.
 */
export interface TravelRequest {
  requestId: string
  playerId: string
  playerName: string
  /** Como o mestre chama o pino: a descrição dele ou, sem descrição, o resumo. */
  pinLabel: string
  toSceneId: string
  toSceneName: string
  /**
   * CABINE DE TRANSPORTE: o pedido saiu de uma parada com a cabine ali — quem
   * pede EMBARCOU e é o ocupante até o mestre responder. O nome da cabine,
   * para o aviso dizer "(na cabine Espinha)". Ausente = pino sem cabine.
   */
  cabine?: string
  /**
   * O pedido veio de um pino TRANCADO que aceita tentativas: o mestre responde
   * "Liberar uma vez", "Passar para pede" ou "Não", e não "Deixar ir".
   */
  trancada?: true
  /**
   * VOLTO JÁ: a pergunta voltou porque o "Deixar ir" que o mestre deu com o
   * jogador fora esperou a volta dele. Ausente no pedido de sempre.
   */
  heldWhileAway?: true
  /**
   * Por que o pedido chegou: `sem-passe` = pino no modo passe e a ficha não
   * carrega o passe. Ausente = o pedido de sempre (pino que pede ao mestre).
   */
  motivo?: 'sem-passe'
  /**
   * ESCOLHER FICHAS NO PINO: o nome de cada ficha que o jogador escolheu, a da
   * frente primeiro — o mestre lê quais vão. Ausente = pedido sem escolha.
   */
  tokenNames?: string[]
  /**
   * A passagem está BARRADA do outro lado por este jogador (o nome na sala):
   * o pedido é uma disputa, e "Deixar ir" quebra a barra. Ausente = sem barra.
   */
  barradaPor?: string
}

/**
 * CABINE DE TRANSPORTE: chamada aceita, para o integrador pôr na fila da
 * aventura (`chamadaDeCabine` do resultado) e avisar o mestre: quem chamou,
 * qual cabine e em que cena. Nada disto vai ao jogador.
 */
export interface ChamadaParaMestre extends ChamadaAceita {
  /** Nome do jogador na sala. */
  jogador: string
  /** Nome da cabine ("Espinha"). */
  cabine: string
  /** Nome da cena da parada que chamou. */
  cena: string
}

/**
 * "Passar para pede" do pedido pelo pino trancado: o integrador troca o modo
 * do pino `pinId` (na cena de FUNDO `sceneId`; ausente = a cena aberta).
 */
export interface AppliedPinPassage {
  pinId: string
  passagem: PinPassage
  sceneId?: string
  /** MODO POR SAÍDA: a saída EXTRA cujo modo muda. Ausente = a principal, o modo do pino. */
  exitId?: string
}

/**
 * O pedido `requestId` saiu da espera sem resposta do mestre: o jogador
 * desistiu (`player`) ou a ficha dele se afastou do pino (`far`). O
 * integrador tira a linha da Caixa de Pedidos e avisa o mestre pelo nome.
 */
export interface TravelCancelled {
  requestId: string
  playerId: string
  playerName: string
  reason: PinTravelCancelReason
}

/**
 * CONGELAR FICHA: o pedido de passagem que saiu da espera porque o mestre
 * congelou quem iria (`HostResult.frozenTravels`). O jogador já leu a recusa
 * `congelado`; o integrador tira a linha da Caixa. Só o mestre lê.
 */
export type FrozenTravel = Omit<TravelCancelled, 'reason'>

/**
 * JOGADOR TRANCA: o aviso curto do mestre quando alguém corre ou tira o
 * ferrolho de uma porta, ou barra ou desbarra uma passagem. Só o mestre lê.
 */
export interface TrancaAviso {
  playerName: string
  alvo: 'porta' | 'passagem'
  acao: 'trancou' | 'destrancou'
  /** Só da passagem: como o mestre chama o pino (a descrição dele ou, sem descrição, o resumo). */
  rotulo?: string
  /** Só quando a cena é de FUNDO: o nome que o mestre lê. */
  sceneName?: string
}

/**
 * DISPUTA NA PORTA: alguém tentou abrir, do outro lado, a porta que um
 * jogador trancou com o ferrolho. Vai para a Caixa de Pedidos ("Arrombar" /
 * "Aguenta"). Nada disto vai ao jogador: ele só leu "Trancada".
 */
/**
 * DAR ITEM (decisão 8 do mestre, 12/11): um jogador deu um item ou pagou
 * moedas a um colega. O integrador lê "Ryoko deu Faca a Lírio" (as fichas) ao mestre e,
 * DEPOIS de gravar as mochilas, manda os `avisos` (o `item.given` de quem deu
 * e o de quem recebeu): o aviso nunca chega antes do item.
 */
export interface Doacao {
  /** A ficha que deu e a que recebeu, pelo nome de verdade (o mestre lê). */
  de: string
  para: string
  verbo: 'deu' | 'pagou'
  /** "Faca", "Flecha ×3" ou "3 moedas". */
  oQue: string
  /** Só quando a cena é de FUNDO: o nome que o mestre lê. */
  sceneName?: string
  avisos: Outbound[]
}

/** A vaga sem o aceso: a tocha dada chega apagada (`CarriedItem.acesa`: largar, dar ou trocar não leva o aceso). */
function vagaApagada(item: CarriedItem): CarriedItem {
  if (item.acesa !== true) return item
  const { acesa: _acesa, ...apagada } = item
  return apagada
}

/** A vaga com `n` na pilha; 1 é o ausente (a mochila gravada continua igual à de antes do campo). */
function pilhaCom(vaga: CarriedItem, n: number): CarriedItem {
  const { quantidade: _antes, ...semPilha } = vaga
  return n > 1 ? { ...semPilha, quantidade: n } : semPilha
}

/** O que veio do fio como valor: o texto JSON lido (torto = `null`) ou o objeto já desserializado. */
function valorDoFio(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

/** O nome da ficha no aviso do "Dar a…" e do "Pagar a…"; ficha sem nome (ou o vulto) é "Alguém". */
function nomeOuAlguem(nome: string): string {
  const limpo = nome.trim()
  return limpo === '' ? 'Alguém' : limpo
}

export interface BarDispute {
  requestId: string
  playerName: string
  /** Quem correu o ferrolho, pelo nome na sala. */
  barrerName: string
  /** O "o que você faz?" do pedido ao mestre, quando a disputa veio de um pedido com texto. */
  texto?: string
  /** Só quando a cena é de FUNDO: o nome que o mestre lê. */
  sceneName?: string
}

/**
 * Como está AGORA um pedido de passagem que espera o mestre: a linha "há 3
 * min · agora a 20 casas do pino" da Caixa de Pedidos. Só o mestre lê.
 */
export interface TravelRequestStatus {
  /** Quando o pedido chegou, no relógio da sessão (`now`). */
  requestedAt: number
  /**
   * Casas entre a ficha dele mais perto e o pino, medidas agora. `null` = já
   * não há ficha dele na cena do pedido (o mestre a levou, ou a tirou do mapa)
   * ou o pino sumiu: a distância a um pino de outro mapa não diria nada.
   */
  distanceCells: number | null
}

/**
 * AGIR SOBRE UMA FICHA: pedido já validado, à espera do mestre. É o que a
 * Caixa de Pedidos mostra. Nada disto vai ao jogador: a resposta leva só o
 * `reqId` que ele mesmo mandou.
 */
export interface TokenActionRequest {
  requestId: string
  playerId: string
  playerName: string
  tokenId: string
  /** Como o MESTRE chama a ficha (o nome dele, não o "Nome para os jogadores"). */
  targetName: string
  action: TokenAction
  /** O texto do jogador, já aparado (o host recusa o pedido sem ele). */
  text: string
  /** Casas entre a ficha dele mais perto e o alvo. */
  distanceCells: number
  /** Só quando o pedido vem de uma cena de FUNDO: o nome que o mestre lê. */
  sceneName?: string
}

/**
 * ESPIAR PELA PASSAGEM, como o MESTRE lê: quem olhou, por qual pino e para
 * qual cena. Nada disto vai ao jogador — ele recebeu só o recorte.
 */
export interface PeekNotice {
  playerId: string
  playerName: string
  /** Como o mestre chama o pino: a descrição dele ou, sem descrição, o resumo. */
  pinLabel: string
  toSceneId: string
  toSceneName: string
}

/**
 * O mestre deixou ir: tirar `tokenId` da cena `fromSceneId` e pô-lo em
 * (`x`, `y`) da cena `toSceneId`, no pino par. Quem aplica é o integrador
 * (`adventureStore.transferToken`), fora do desfazer das duas cenas.
 */
export interface AppliedTransfer {
  tokenId: string
  playerId: string
  playerName: string
  fromSceneId: string
  toSceneId: string
  toSceneName: string
  x: number
  y: number
  /**
   * PISOS NA MESMA CENA: o piso da cena de destino onde a ficha chega (o do
   * pino par). Ausente = o térreo. O ajudante que atravessa junto chega no
   * mesmo piso.
   */
  piso?: number
  /**
   * AJUDANTE CONTRATADO: as fichas EMPRESTADAS a este jogador que estavam na
   * mesma cena de partida e atravessam junto, cada uma já com a casa livre ao
   * lado de quem viaja. Ausente = nenhum ajudante acompanha. O integrador move
   * cada uma pela mesma travessia, depois da ficha principal.
   */
  companions?: TransferCompanion[]
  /**
   * LEVAR FICHA JUNTO: as fichas que `tokenId` leva (`lib/carry.ts`) e onde
   * cada uma assenta na cena de destino. O integrador as move DEPOIS da ficha
   * de quem leva, e só se ela passou. Ausente = ninguém levado. Nada disto vai
   * ao jogador.
   */
  junto?: CarriedArrival[]
  /**
   * MONTARIA E FAMILIAR: as outras fichas do MESMO dono que estavam a até 2
   * casas desta vão junto, cada uma na casa livre em volta de (`x`, `y`). O
   * integrador as move pela mesma store, depois desta. Ausente = só ela.
   */
  entourage?: EntourageSeat[]
  /**
   * VEÍCULO no "Reunir o grupo aqui": as casas que a reunião já deu e o pino
   * dela. O integrador as passa à travessia (`adventureStore.transferToken`):
   * quem vem a bordo não senta em cima de quem chega depois. Ausente = nada
   * guardado. Nada disto vai ao jogador.
   */
  hold?: SeatHold
  /**
   * VEÍCULO: quem atravessa (`tokenId`) é o veículo que a ficha `motoristaId`
   * dirige, e `nome` é o nome dele. O diário e o aviso de chegada dizem quem
   * DIRIGIU, com o veículo entre parênteses ("Gui (no veículo Cesto)"), em vez
   * do veículo como quem viajou. Ausente = a ficha foi a pé. Nada disto vai ao
   * jogador.
   */
  veiculo?: { motoristaId: string; nome: string }
  /**
   * TAMANHO AO ENTRAR, FORÇADO: o "Desfazer" de uma viagem (`returnPlayer`)
   * devolve a ficha com o lado (em casas) que ela tinha antes da ida, não com
   * o padrão da cena (`lib/tamanhoAoEntrar.ts`). O integrador o passa a
   * `adventureStore.transferToken`. Só a ficha da frente; quem vai junto chega
   * como entra lá. Ausente = o lado de chegada de sempre.
   */
  tamanho?: number
}

/** Um ajudante que atravessa junto com o dono, e onde ele assenta na cena de destino. */
export interface TransferCompanion {
  tokenId: string
  x: number
  y: number
}

/**
 * CARAVANA: a caravana de um mapa-mundi está em cima de uma cidade (pino de
 * viagem ligado). É a oferta "Desembarcar" do mestre; nada disto vai ao jogador.
 */
export interface CaravanStop {
  /** A cena de mapa-mundi (id na aventura) e o nome que o mestre lê. */
  sceneId: string
  sceneName: string
  pinId: string
  toSceneId: string
  toSceneName: string
}

/**
 * Por que o mapa da cena aberta mudou: edição do mestre (ou jogada aplicada) ou
 * desfazer/refazer, que só volta a um retrato antigo (`stores/mapStore.ts` → `mapChangeCause`).
 */
export type MapChangeCause = 'edit' | 'history'

/** O que `followCaravans` pede ao integrador: fichas que acompanham a caravana, e onde ela parou. */
export interface CaravanFollow {
  moves: AppliedMove[]
  stops: CaravanStop[]
}

/** Uma ficha da caravana que desembarca: a travessia e, na primeira ficha de cada jogador, o `scene.changed` dele. */
export interface CaravanArrival {
  transfer: AppliedTransfer
  outbound: Outbound[]
}

/** Uma ficha do séquito e a casa onde ela chega, na mesma cena de destino da principal. */
export interface EntourageSeat {
  tokenId: string
  x: number
  y: number
}

/**
 * Onde o "Reunir o grupo aqui" põe a ficha do jogador, com as casas que o
 * plano (`lib/gatherParty.ts`) já deu à montaria e ao familiar dele. Ausente
 * `entourage` = só a ficha dele.
 */
export interface GatherArrival {
  x: number
  y: number
  entourage?: readonly EntourageSeat[]
  /** VEÍCULO: as casas do plano e o pino da reunião, que quem vem a bordo não toma (`SeatHold`). Ausente = nada guardado. */
  hold?: SeatHold
}

/**
 * FECHADURA COM SEGREDO: um jogador acertou a combinação do pino `pinId`. O
 * integrador aplica `openPinLock` no mapa do mestre (`net/playerChanges.ts`) —
 * a fechadura fica aberta e a porta ligada, destrancada. `sceneId` como em
 * `AppliedDoor`.
 */
export interface AppliedLock {
  pinId: string
  sceneId?: string
}

/**
 * BILHETE NO LUGAR: a marca que o jogador cravou, já validada e com autor e
 * hora. O integrador a grava no mapa da cena (`net/playerChanges.ts`) e avisa
 * o mestre com `playerName` e `sceneName` — nada disto vai ao jogador; o que
 * sai para ele é o recorte do snapshot. `sceneId` como em `AppliedDoor`.
 */
export interface AppliedMark {
  marca: MarcaNoLugar
  playerName: string
  sceneName: string
  sceneId?: string
}

/**
 * Tentativa CONFERIDA numa fechadura, para o mestre ler (quem, onde, o que
 * tentou e se abriu). Nunca vai a jogador nenhum: não vira pedido, só aviso.
 */
export interface LockAttempt {
  playerName: string
  /** Como o mestre chama o pino: a descrição dele ou, sem descrição, o resumo. */
  pinLabel: string
  tentativa: string
  ok: boolean
}

/** Sinal aceito de um jogador, para a UI do mestre desenhar. */
export interface HostSignal {
  playerId: string
  name: string
  color: string
  x: number
  y: number
  /**
   * A cena de FUNDO de onde o sinal veio (`sceneId` e o nome que o mestre
   * lê). Ausente = a cena aberta no editor. O (`x`, `y`) é daquela cena:
   * desenhado no mapa aberto, viraria um ping falso no lugar errado — quem
   * recebe mostra o aviso "chamou em" no lugar do ping.
   */
  background?: { sceneId: string; name: string }
  /**
   * Nome REAL da ficha dele mais perto do ponto, nesta cena. Ausente = sem
   * ficha ali. A mesa lê a ficha (e, com disfarce, a máscara); o mestre lê os
   * dois ("Fabi (Contínua do 9)", `signalLabelForMaster`).
   */
  tokenName?: string
}

/**
 * DISFARCE NO SINAL. A mesa lê o sinal pela FICHA, nunca pela jogadora: o
 * nome de entrada e a cor fixa por jogador (`signalColor`) denunciavam a
 * ficha disfarçada. Ficha como `isOwner` a vê (o dono lê o nome real; os
 * outros, o "Nome para os jogadores") e na cor dela; sem cor, o cinza neutro
 * em que a mesa já desenha a ficha. Sem ficha, sem nome. Vale também para o
 * laser do jogador. Nome de ficha não tem teto no editor; o do sinal e o do
 * laser têm (`NAME_MAX_LENGTH`), e acima dele o jogador descartaria a mensagem.
 */
function signalAsToken(token: Token | null, isOwner: boolean): { from: string; color: string } {
  if (token === null) return { from: '', color: SIGNAL_NEUTRAL_COLOR }
  const from = tokenAsSeenByPlayer(token, isOwner).name.slice(0, NAME_MAX_LENGTH)
  return { from, color: selectedTokenColor(token) ?? SIGNAL_NEUTRAL_COLOR }
}

/** A ficha mais perto do ponto; lista vazia, nenhuma. */
function nearestTokenTo(tokens: readonly Token[], point: RegionPoint): Token | null {
  let best: Token | null = null
  let bestDistance = Infinity
  for (const t of tokens) {
    const distance = Math.hypot(t.x - point.x, t.y - point.y)
    if (distance < bestDistance) {
      best = t
      bestDistance = distance
    }
  }
  return best
}

/**
 * As fichas que a mesa pode enxergar: nem oculta, nem secreta, nem na camada
 * Fichas escondida. Nome de ficha que o mestre esconde não sai pelo sinal.
 */
function tokensTheTableSees(tokens: readonly Token[], map: MapData): Token[] {
  return fichasNaCamadaDoJogador(map, tokens).filter((t) => !t.hidden && !t.secret)
}

/**
 * LASER DO JOGADOR aceito, para a tela do mestre desenhar. O mestre vê o lote
 * inteiro (ele vê o mapa todo); cada jogador recebeu só o recorte dele.
 */
export interface HostPlayerLaser {
  playerId: string
  name: string
  /** A cor da ficha dele (`#rrggbb`) ou, ficha sem cor, a da paleta de sinais. */
  color: string
  /** Lote do rastro em px de mundo DA CENA DO JOGADOR, ou o fim do gesto. */
  update: { points: RegionPoint[] } | { off: true }
  /**
   * O jogador aponta na cena aberta no editor. Fora dela os pontos são de
   * outro mapa: desenhados aqui, cairiam num lugar que não existe.
   */
  onOpenScene: boolean
}

/**
 * COMPARTILHAR COM O MESTRE (B6): a medida ao vivo de um jogador, só para a
 * tela do mestre (nenhum outro jogador nem a TV recebe). `apagar`: o jogador
 * desligou o interruptor, limpou a medida ou caiu. O rótulo o mestre monta dos
 * números (`rotuloParaOMestre`); o nome e a cor quem põe é o host.
 */
export type HostMedidaDoJogador =
  | { playerId: string; apagar: true }
  | {
      playerId: string
      name: string
      /** A cor da ficha dele (`#rrggbb`) ou, ficha sem cor, a da paleta de sinais. */
      color: string
      /** O mapa da cena DELE: a tela do mestre só desenha quando é o mapa aberto. */
      mapId: string
      emBatalha: boolean
      medida: MedidaCompartilhada
    }

/**
 * Chamado de um jogador ("chamar o mestre"), como o MESTRE o lê. Nada disto
 * vai a outro jogador: quem chamou só recebe o estado da própria mão.
 */
export interface MasterCall {
  callId: string
  playerId: string
  playerName: string
  reason: CallReason
  /** Texto curto do jogador; ausente = só o motivo. */
  text?: string
}

/** Onde o "Ir lá" do chamado leva o editor: a cena de quem chamou (`null` = mapa solto) e a ficha dele. */
export interface CallTarget {
  sceneId: string | null
  x: number
  y: number
}

/**
 * AÇÃO NO PONTO aceita, à espera do mestre. É o que a linha da Caixa mostra
 * ("Fabi chama o mestre aqui — Ferreiro") e o que o "Ir lá" usa. Nada disto vai ao
 * jogador: a sala é lida no mapa do MESTRE, secreta ou não.
 */
export interface PointActionRequest {
  requestId: string
  playerId: string
  playerName: string
  /** Mesma cor do sinal do jogador: o ponto marcado pelo "Ir lá" é dele. */
  color: string
  action: PointActionKind
  x: number
  y: number
  /** A sala mais de dentro que contém o ponto; `null` = fora de sala com nome. */
  roomName: string | null
  /** Cena do ponto (`null` = mapa solto) e o nome que o mestre lê. */
  sceneId: string | null
  sceneName: string
  /** `true` quando a cena do ponto não é a aberta no editor. */
  background: boolean
  /**
   * Só quando há: as pistas ocultas da sala do ponto
   * (`hiddenCluesAt`), que a linha da Caixa oferece como "Entregar: …".
   * Leitura do mestre, como o resto deste pedido.
   */
  pistas?: PointActionClue[]
}

/**
 * "Espiar" aceito: quem espiou e por qual porta. É o aviso do mestre; a porta
 * NÃO muda. O cone vale `PEEK_DURATION_MS` e o integrador manda o snapshot na
 * hora e de novo quando o prazo acaba (é aí que o cone fecha na tela).
 */
export interface HostPeek {
  playerId: string
  playerName: string
  wallId: string
}

/** Quanto dura o olhar pela porta espiada, em ms. */
export const PEEK_DURATION_MS = 5_000

/** O aviso do mestre, em uma linha. */
export function peekNoticeText(peek: HostPeek): string {
  return `${peek.playerName} espiou`
}

/**
 * CORREIO: bilhete que espera o mestre (o carteiro). É o que o aviso dele
 * mostra — quem, para quem, por onde e o texto inteiro. Nada disto vai a
 * jogador nenhum enquanto o mestre não entregar.
 */
export interface LetterRequest {
  letterId: string
  fromName: string
  toName: string
  via: LetterVia
  text: string
}

/** CHAT, leitura do mestre: uma cena com conversa. `key` = chave da cena (o id do mapa); `name` = `null` quando ela saiu da aventura. */
export interface MasterChatScene {
  key: string
  name: string | null
  messages: ChatEntry[]
}

/** CHAT, leitura do mestre: o Global e as cenas com conversa, na ordem da primeira fala em cada uma. */
export interface MasterChatState {
  global: ChatEntry[]
  scenes: MasterChatScene[]
  /**
   * CHAT SALVO: os ids das linhas que vieram do disco ao abrir a sala. São
   * conversa de outra sessão, que o mestre já teve a chance de ler: não
   * contam como não lidas nem acendem o `@mestre`. Ausente = nenhuma.
   */
  restoredIds?: ReadonlySet<string>
}

/** CHAT SALVO: a linha nova que o integrador grava no fim do canal (`sceneKey` `null` = Global). */
export interface ChatAppended {
  sceneKey: string | null
  entry: ChatEntry
}

/**
 * BROADCAST EM PARTES (caça 12/11, O1 passo 1): o passo de um jogador refazia, na MESMA tarefa do mestre, o recorte
 * de todos da cena (318 ms com 4 na mesa). Com `primeiro`, sai já a tela de quem andou (e a de quem está em outra
 * cena, que nem muda); a dos colegas da cena dele volta em `recortesAdiados`, e o integrador manda cada uma numa
 * tarefa própria, com `so`. Cada tela sai igual à do broadcast inteiro com o mundo daquela hora: muda quando, não o quê.
 */
export interface PartesDoBroadcast {
  /** Conexão de quem andou: a tela dela sai já; a dos colegas de cena dela fica para depois. */
  primeiro?: string
  /** Só a tela desta conexão (uma das adiadas). */
  so?: string
  /** Com `so`: é a última adiada, e a tela da mesa sai nesta chamada (com a memória de todos já em dia). */
  ultima?: boolean
}

export interface HostResult {
  outbound: Outbound[]
  /**
   * E5b dos itens: a resposta do pedido da mochila do jogador. Mora em `protocoloDaMochila.ts`, fora do
   * `HostMessage` do `protocol.ts`; o integrador a manda junto com o `outbound`, só a quem pediu.
   */
  respostaDaMochila?: { clientId: string; msg: MochilaResultadoMessage }
  /** TROCA COM NPC (N1, 02/12): a resposta do pedido ao NPC (`protocoloDaTroca.ts`), só a quem pediu, como a da mochila. */
  respostaDaTroca?: { clientId: string; msg: TrocaResultadoMessage }
  /** "Dar a…"/"Pagar a…" que chegou dentro da janela (`protocoloDoDevagar.ts`): volta só a quem pediu, que reenvia uma vez. */
  darDevagar?: { clientId: string; msg: DarDevagarMessage }
  /** O NPC ENTREGA (N2): "Hector 2 te entregou …" a cada dono da ficha que recebeu; o integrador manda DEPOIS de gravar. */
  avisosDaEntrega?: { clientId: string; msg: TrocaEntregueMessage }[]
  /** TROCA COM NPC: pedido NOVO que espera o mestre; o integrador põe a linha na caixa "Pedidos". */
  pedidoAoNpc?: PedidoAoNpc
  /** Broadcast com `primeiro` (`PartesDoBroadcast`): as conexões cuja tela ficou para depois, uma tarefa cada. */
  recortesAdiados?: string[]
  /** Chamado NOVO na fila: o integrador mostra a linha e toca o bipe. Repetição do mesmo chamado não vem. */
  call?: MasterCall
  applyMove?: AppliedMove
  applyDoor?: AppliedDoor
  /** A alavanca ligada a uma água: o integrador troca o nível dela e faz o broadcast. */
  applyNivelDaAgua?: AppliedNivelDaAgua
  /** Espiar aceito: o integrador avisa o mestre e reenvia o snapshot agora e no fim do prazo. */
  peek?: HostPeek
  applyTokenEdit?: AppliedTokenEdit
  /** FICHA DE PERSONAGEM criada ou editada pelo jogador: o integrador grava e faz o broadcast. */
  applyPersonagem?: AppliedPersonagem
  /** Combinação certa: o integrador abre a fechadura e faz o broadcast. */
  applyLock?: AppliedLock
  /** Tentativa conferida (certa ou errada): o integrador avisa o mestre. */
  lockAttempt?: LockAttempt
  /** BILHETE NO LUGAR aceito: o integrador grava a marca na cena e faz o broadcast. */
  applyMark?: AppliedMark
  /** PISOS NA MESMA CENA: a ficha trocou de piso pela escada. */
  applyPiso?: AppliedPiso
  /** VEÍCULO: o jogador subiu ou desceu; o integrador aplica e faz o broadcast. */
  applyVehicle?: AppliedVehicle
  signal?: HostSignal
  playerLaser?: HostPlayerLaser
  /** COMPARTILHAR COM O MESTRE (B6): a medida do jogador para a tela do mestre (e só para ela). */
  medidaDoJogador?: HostMedidaDoJogador
  /** Ação no ponto aceita: o integrador põe a linha na Caixa do mestre. */
  pointAction?: PointActionRequest
  /** Pedido de ficha de quem chegou sem personagem: o integrador pergunta ao mestre. */
  seatClaim?: SeatClaim
  /** Pedido de passagem válido: o integrador pergunta ao mestre. */
  travelRequest?: TravelRequest
  /** Pedido de ação sobre ficha válido: o integrador põe na Caixa de Pedidos. */
  actionRequest?: TokenActionRequest
  /** MINHAS NOTAS de alguém mudaram: o integrador grava as notas da mesa. */
  myNotesChanged?: true
  /** Pedido da porta trancada válido: o integrador pergunta ao mestre. */
  doorRequest?: DoorRequest
  /** Pedido de esconder-se válido: o integrador pergunta ao mestre. */
  hideRequest?: HideRequest
  /** "Deixar" do esconder-se: o integrador esconde a ficha ANTES do broadcast. */
  applyHide?: AppliedHide
  /** A chave da mochila abriu a porta (o `applyDoor` vem junto, com `unlock`): o integrador avisa o mestre. */
  doorKeyUsed?: DoorKeyUse
  /** A chave da mochila abriu o pino trancado (o `applyTransfer` vem junto): o integrador avisa o mestre. */
  pinKeyUsed?: PinKeyUse
  /** "Pegar" válido de pino que pede ao mestre: o integrador pergunta. */
  itemRequest?: ItemRequest
  /** LOJA: "Quero" conferido — o integrador pergunta ao mestre ("Vender" / "Não"). */
  purchaseRequest?: PurchaseRequest
  /** Item pego (pino livre ou "Deixar"), dado ou vendido (com `venda`): o integrador grava na cena. */
  applyItems?: AppliedItems
  /** O pedido saiu da espera sem o mestre responder: o integrador tira a linha dele da Caixa. */
  travelCancelled?: TravelCancelled
  /**
   * CONGELAR FICHA: pedidos que o mestre congelou no meio da espera (a ficha
   * de quem pede, uma escolhida, ou uma presa a quem passa). O "Deixar ir" já
   * recusaria: saem da espera no broadcast, a recusa `congelado` vai em
   * `outbound`, e o integrador tira as linhas da Caixa. Ausente = nenhum.
   */
  frozenTravels?: FrozenTravel[]
  /**
   * VOLTO JÁ: o "Deixar ir" não levou ninguém porque o jogador está fora da
   * mesa. O pedido segue esperando, e o integrador diz isso ao mestre.
   */
  travelHeld?: TravelRequest
  /**
   * MOEDAS E TROCA: o jogador respondeu à oferta do mestre (aceitou, recusou,
   * contrapropôs) ou a troca aceita não deu. O integrador põe a linha na
   * Caixa; a contraproposta espera "Aceitar"/"Recusar". Nunca vai pela rede.
   */
  tradeUpdate?: TradeUpdate
  /** CORREIO: bilhete aceito, à espera do mestre. O integrador pergunta "Entregar" ou "Interceptar". */
  letter?: LetterRequest
  /** ESPIAR: o jogador olhou pela passagem. O integrador avisa o mestre, que decide se alguém do outro lado percebe. */
  pinPeek?: PeekNotice
  /**
   * Um jogador trancou ou destrancou porta ou passagem: o integrador avisa o
   * mestre e manda o recorte novo (a marca de quem está do lado da tranca).
   */
  trancaAviso?: TrancaAviso
  /** Tentativa do outro lado de uma porta com ferrolho: o integrador põe na Caixa de Pedidos. */
  barDispute?: BarDispute
  /** "Dar item"/"Pagar a…" valeu (vem com `applyItems`): o integrador avisa o mestre e os dois jogadores. */
  doacao?: Doacao
  /**
   * O mestre deixou ir, ou o pino é livre (aí vem de `handleMessage`): o
   * integrador move o token entre as cenas ANTES de despachar `outbound`.
   */
  applyTransfer?: AppliedTransfer
  /** `secretCheck` criou o teste: é o id dele (o mesmo que foi aos jogadores). */
  secretCheckId?: string
  /** Um jogador respondeu ao teste secreto: o integrador mostra ao MESTRE. Nada disto vai a jogador. */
  secretCheckAnswer?: SecretCheckAnswer
  /**
   * MINIGAME DE DANÇA: todos os que dançaram terminaram ou saíram. O integrador
   * destranca e abre a porta ligada, põe os itens nas mochilas e avisa o mestre
   * (`net/dancaNoHost.ts`). Nada disto vai a jogador: o deles já está em `outbound`.
   */
  dancaDesfecho?: DancaDesfechoSinal
  /**
   * BAÚ, CAIXA E BARRIL: o jogador venceu o minigame do objeto. O integrador
   * grava o objeto aberto (ou quebrado), a pastilha com o prazo, a mochila e
   * a ficha de personagem (`playerChanges.applyObjetoAberto`), fora do Ctrl+Z
   * do mestre, e avisa o mestre com "Ver" (página Jogos). O do jogador já está em `outbound`.
   */
  applyObjetoAberto?: AppliedObjetoAberto
  /**
   * PUZZLES: a ação de um jogador valeu. O integrador grava numa vez só o
   * progresso, a porta ligada, a mochila dos bonecos sem ficha e as fichas de
   * personagem que mudaram (`playerChanges.applyPuzzle`), fora do Ctrl+Z do
   * mestre, e avisa o mestre quando há o que avisar. A vista nova de quem está
   * dentro sai no broadcast seguinte, já com o mapa gravado.
   */
  applyPuzzle?: AppliedPuzzle
  /** FECHADURAS: a tentativa que o host conferiu, para o registro da página Jogos (a ponte guarda; nada muda no mapa). */
  tentativaNaFechadura?: TentativaNaFechadura
  /**
   * DOCUMENTOS: a leitura de um jogador mudou a lista de uma ficha (a linha
   * nova, o "novo" que saiu) ou tirou do mapa o papel "some depois de pego".
   * O integrador grava numa vez só (`playerChanges.applyDocumento`), fora do
   * Ctrl+Z do mestre, e avisa o mestre quando há o que avisar.
   */
  applyDocumento?: AppliedDocumento
  /**
   * CABINE DE TRANSPORTE: quem passou levou a cabine para a chegada. Vem só
   * junto de `applyTransfer`, e o integrador grava DEPOIS de a ficha mudar de
   * cena (sem viagem, a cabine não anda). Nunca vai ao jogador.
   */
  applyCabine?: MovimentoDeCabine
  /**
   * CABINE DE TRANSPORTE: "Chamar a cabine" que valeu. O integrador põe na
   * fila (pode recusar: a parada já estava nela) e avisa o mestre. Nunca vai
   * ao jogador — ele lê "chamada" na parada no próximo recorte.
   */
  chamadaDeCabine?: ChamadaParaMestre
  /** "Passar para pede": o integrador muda o modo do pino trancado por onde o jogador passou. */
  applyPinPassage?: AppliedPinPassage
  /**
   * LEVAR FICHA JUNTO: a recusa a quem tinha pedido de passagem esperando o
   * mestre e perdeu o pedido por ser levado junto. O integrador só despacha
   * se a ficha de quem leva NÃO passou; se passou, o `scene.changed` com
   * `by` já é a resposta que ele lê.
   */
  lostTravels?: Outbound[]
  /** ZONA DE PERIGO: fichas de jogador que entraram num perigo neste broadcast. O integrador avisa o mestre. */
  hazardEntries?: HazardEntryNotice[]
  /** GATILHO DE ÁREA: fichas de jogador que entraram numa área marcada neste broadcast. O integrador avisa o mestre. */
  triggerEntries?: AreaTriggerEntryNotice[]
  /**
   * Alguém entrou SEM resume com o nome de quem está fora: o integrador
   * pergunta ao mestre "Ana voltou?". Dado do mestre — nunca vai pela rede.
   */
  returnCandidate?: ReturnCandidate
  /**
   * A conexão antiga de quem voltou pelo resume (aba nova do mesmo aparelho):
   * já recebeu `session.replaced` no `outbound`; o integrador a derruba depois
   * do envio.
   */
  replacedClientId?: string
  /** Quem entrou reencontrou a ficha da mesa guardada: o integrador avisa o mestre, com "Desfazer". */
  reclaimed?: ReclaimedSeat
  /**
   * CONTAS DOS JOGADORES: entrou alguém com a conta. `tokenIds`: as fichas dos
   * personagens dados à conta que ele recebeu agora (vazio = nenhuma livre). O
   * integrador avisa o mestre e, com ficha nova, refaz o mapa de todos.
   */
  contaEntrou?: ContaEntrou
  /** MUNDO DO LIVRO: entrou alguém sem conta com um nome ligado a fichas (`giveNamedTokens`). O integrador avisa o mestre. */
  fichasPeloNome?: FichasPeloNome
  /** DADO ROLADO NA SALA: a rolagem que a tela do mestre mostra (a escondida dele, marcada). */
  diceRoll?: HostDiceRoll
  /** CHAT: um canal ganhou ou perdeu linha. O integrador relê `masterChat` para a tela do mestre. */
  chatChanged?: true
  /** CHAT SALVO: a linha que acabou de entrar num canal; o integrador a grava no disco. */
  chatAppended?: ChatAppended
  /**
   * Empréstimos encerrados (o dono voltou, ou o mestre tomou de volta): a
   * ficha saiu de quem a jogava. O integrador manda o mapa novo a todos — quem
   * a jogava deixa de vê-la como dele. Dado do mestre — nunca vai pela rede.
   */
  loansReturned?: LoanReturn[]
  /**
   * PASSAR O MAPA: a memória de `toPlayerId` ganhou o que `fromPlayerId`
   * explorou. O integrador faz o broadcast: é o snapshot seguinte que leva o
   * trecho novo a quem recebeu.
   */
  mapShared?: { fromPlayerId: string; toPlayerId: string }
  /**
   * MAPA DE PAPEL: as Salas (ids, na ordem pedida) que entraram na memória de
   * `playerId`. O integrador faz o broadcast, como no `mapShared`.
   */
  mapGiven?: { playerId: string; roomIds: string[] }
  /**
   * MAPA DE PAPEL recusado por um motivo que o mestre precisa ler (o jogador
   * não é avisado): `memoria-cheia` = o mapa é de uma cena que ele ainda não
   * tem na memória e ela já guarda `MAX_SCENE_MEMORIES_PER_PLAYER` cenas.
   */
  mapRefused?: { playerId: string; reason: MapGiftRefusal }
  /**
   * ENCONTRO MARCADO: uma espera começou ou acabou. A marca "esperando" mudou
   * nas fichas que os colegas veem: o integrador refaz o broadcast (e relê o
   * painel Grupo e o relógio do próximo prazo).
   */
  waitsChanged?: true
  /**
   * TELA RECUSADA (análise 18/11/2026, 2.2): a tela deste jogador descartou o
   * snapshot por um campo torto e ficou parada. O integrador avisa o mestre
   * (um aviso por jogador em `VIEW_REJECTED_MIN_INTERVAL_MS`).
   */
  telaRecusada?: { playerName: string; campo: CampoDaTela }
}

/** ENCONTRO MARCADO, como o MESTRE lê no painel Grupo: quem, onde e até quando (relógio da sessão). */
export interface PlayerWaitInfo {
  who?: string
  where?: string
  until: number
}

/** Por que o mapa de papel não entrou, quando o motivo não é "nada a dar". */
export type MapGiftRefusal = 'memoria-cheia'

/** O que "Dar um mapa a…" devolve ao painel: quantas Salas entraram (0 = nada) ou o motivo da recusa. */
export type GiveMapOutcome = number | MapGiftRefusal

/** O que `abalo` devolve: as mensagens e quantos receberam em cada faixa. */
export interface AbaloResult extends HostResult {
  porFaixa: AbaloContagem
}

/**
 * MOEDAS E TROCA — a linha que o mestre lê: quem (`playerName`), com quem ele
 * trocava (`de`, o que o mestre escreveu), o que o mestre dava (`oferta`) e o
 * que o jogador dá (`pedido`: o pedido do mestre, ou a contraproposta).
 * `failed`: ele aceitou, mas já não tinha o que pagar. Só do mestre.
 */
export interface TradeUpdate {
  offerId: string
  playerName: string
  de: string
  kind: 'accepted' | 'refused' | 'countered' | 'failed'
  oferta: string
  pedido: string
}

/**
 * Por que a oferta do mestre não saiu: `pending` = já há uma oferta
 * esperando este jogador; `short` = a ficha não tem o que se pede;
 * `offline` = o jogador está fora do ar ou sem mapa; `too_many` = mais de
 * `TRADE_ITEMS_MAX` itens de um lado; `hidden` = o mestre escondeu a ficha
 * dele (a oferta contaria que ela existe e o que carrega); `unavailable` =
 * oferta vazia, ficha que não é dele ou que sumiu.
 */
export type TradeProposeRefusal = 'pending' | 'short' | 'offline' | 'too_many' | 'hidden' | 'unavailable'

/** O que a tela do mestre lê da oferta: saiu, ou o motivo de não sair. */
export type TradeProposeResult = 'sent' | TradeProposeRefusal

/**
 * QUEM CHEGA ESCOLHE A FICHA: o pedido, já validado, à espera do mestre. É o
 * que a linha da caixa de Pedidos mostra ("Hugo quer jogar com Kael"); nada
 * disto vai a outro jogador.
 */
export interface SeatClaim {
  requestId: string
  playerId: string
  playerName: string
  tokenId: string
  tokenName: string
}

/** Uma ficha emprestada que voltou ao dono: de quem, com quem estava, qual. */
export interface LoanReturn {
  ownerId: string
  borrowerId: string
  tokenId: string
}

/**
 * "Ana voltou?": `playerId` é quem acabou de entrar (a "Ana (2)"),
 * `previousId` é a Ana que está fora e `name` é o nome dela, como o mestre o lê.
 */
export interface ReturnCandidate {
  playerId: string
  previousId: string
  name: string
}

/** Fichas devolvidas pelo nome ao entrar (retomar a mesa). Só do mestre: nunca vai pela rede. */
export interface ReclaimedSeat {
  playerId: string
  name: string
  tokenIds: string[]
}

/** CONTAS: quem entrou com a conta, e as fichas que ganhou na entrada. */
export interface ContaEntrou {
  playerId: string
  nome: string
  tokenIds: string[]
  /**
   * MUNDO DO LIVRO (decisão D2): personagens da conta sem token NESTE mapa.
   * Nada é criado sozinho: o integrador avisa "Bruno entrou sem token neste
   * mapa" com "Pôr token". Ausente = nenhum.
   */
  semToken?: PersonagemSemToken[]
}

/** O que a entrada pela conta ou pelo nome entregou (`giveCharacterTokens`). */
interface CharacterTokensGiven {
  tokenIds: string[]
  jaComOutro: string[]
  semToken: PersonagemSemToken[]
  outbound: Outbound[]
}

/** Um personagem ligado a quem entrou que não tem token em cena nenhuma deste mapa (D2). */
export interface PersonagemSemToken {
  personagemId: string
  nome: string
}

/**
 * MUNDO DO LIVRO (M1): entrou alguém SEM conta com um nome ligado a fichas
 * (`Personagem.nomeDoJogador`, `lib/livros/jogadores.ts`). `tokenIds`: os
 * tokens dessas fichas que ele recebeu agora; `jaComOutro`: os que outro
 * jogador já segura e por isso NÃO foram dados (o mestre lê "Outro beto já
 * está com a ficha de Bruno"); `semToken`: como em `ContaEntrou`. Dado do
 * mestre: nunca vai pela rede.
 */
export interface FichasPeloNome {
  playerId: string
  /** O nome como ele digitou (já limpo pela sala). */
  nome: string
  tokenIds: string[]
  jaComOutro: string[]
  semToken: PersonagemSemToken[]
}

/** CONTAS: a entrada que a ponte já conferiu (`net/entradaComConta.ts`) — o código da sala e a conta. */
export interface EntradaComConta {
  code: string
  conta: ContaNaSala
}

/** GATILHO DE ÁREA: a linha que o mestre lê — quem entrou em qual área, e onde. Nada disto vai ao jogador. */
export interface AreaTriggerEntryNotice {
  playerName: string
  tokenName: string
  kind: AreaTriggerKind
  /** Nome da área (Sala ou Região) — `regionAreaName`. */
  areaName: string
  /** Nome da cena (o que o mestre lê), só quando ela não é a aberta no editor. */
  sceneName?: string
}

/** ZONA DE PERIGO: a linha que o mestre lê — quem entrou em quê, e onde. Nada disto vai ao jogador. */
export interface HazardEntryNotice {
  playerName: string
  tokenName: string
  kind: HazardKind
  /** Nome da cena (o que o mestre lê), só quando ela não é a aberta no editor. */
  sceneName?: string
}

/**
 * Um TESTE SECRETO como o mestre o vê: o nome, quem foi pedido (ids, na
 * ordem da sala) e o que cada um respondeu. `open` = o mestre ainda não
 * encerrou. Nada disto sai inteiro para jogador: cada escolhido recebe só o
 * id e o nome.
 */
export interface SecretCheckState {
  id: string
  label: string
  asked: string[]
  answers: Record<string, number>
  open: boolean
}

/** A resposta que acabou de chegar, para o aviso do mestre. */
export interface SecretCheckAnswer {
  checkId: string
  playerId: string
  playerName: string
  label: string
  result: number
}

/** Por playerId, fichas fora do mapa que continuam sendo dele (o "Guardar ficha" da ponte). */
export type HeldTokens = ReadonlyMap<string, readonly string[]>
export type { HostDiceRoll }

/**
 * Quantos testes secretos o mestre guarda na lista. Passou, sai o encerrado ou
 * já respondido por todos mais antigo; sem nenhum, o mais antigo, encerrado.
 */
export const MAX_SECRET_CHECKS = 20

/** O pedido de passagem pendente de um jogador, como a ficha dele no Grupo o mostra. */
export interface PassagemNoPainel {
  requestId: string
  toSceneName: string
  /** `trancada`: pino com cadeado ("Liberar uma vez"); `barrada`: alguém barra o outro lado; `comum`: o resto. */
  tipo: 'comum' | 'trancada' | 'barrada'
}

export interface PlayerInfo {
  clientId: string | null
  playerId: string
  name: string
  status: PlayerStatus
  connected: boolean
  tokenIds: string[]
  /**
   * Raio em px para cena SEM "Visão nesta cena": o do mestre para este jogador
   * ou, sem ajuste, o global. O corte de verdade ainda multiplica pelo fator.
   */
  visionRadius: number
  /** "Fator de visão" deste jogador, em toda cena (x1,0 de fábrica). */
  visionFactor: number
  /**
   * "Visão nesta cena" da cena onde ele está, em quadrados. Ausente = a cena
   * não tem valor (ou ele não está em cena): vale o `visionRadius`.
   */
  sceneVisionCells?: number
  /** Cena em que o jogador está, para o painel do mestre. Só com aventura aberta e jogador jogando. */
  sceneName?: string
  /** Id da mesma cena de `sceneName`: é por ele que o "Ir lá" do painel Grupo abre a cena. */
  sceneId?: string
  /**
   * `true` enquanto um pedido de passagem dele espera o mestre. Ausente no
   * resto do tempo: é o que põe o selo "pedido" na cena dele, na lista Cenas.
   */
  travelPending?: true
  /**
   * O pedido de passagem que espera o mestre, para responder pela ficha do
   * jogador no Grupo: o id que `answerTravel` da ponte recebe, o destino que o
   * aviso nomeia e de que tipo ele é (pino trancado, barrada do outro lado ou
   * comum — cada um com os botões do próprio aviso). Dado do painel do mestre.
   */
  travelRequest?: PassagemNoPainel
  /** ENCONTRO MARCADO: a espera dele. Ausente = não espera ninguém. */
  waiting?: PlayerWaitInfo
  /**
   * Quando a conexão dele caiu (relógio do mestre). Só enquanto está fora: é o
   * "fora há 0:10" do Grupo. Dado do painel do mestre — nunca vai pela rede.
   */
  disconnectedAt?: number
  /**
   * Nomes das fichas que o mestre guardou ("Guardar ficha") enquanto ele está
   * fora. Quem preenche é a ponte, que guarda as fichas; a sessão não sabe
   * delas. Dado do painel do mestre — nunca vai pela rede.
   */
  storedTokenNames?: string[]
  /**
   * CABINE DE TRANSPORTE: o id da cabine em que ele embarcou (pedido pendente
   * de uma parada com a cabine ali). É o OCUPANTE que o painel do pino mostra
   * ao mestre. Ausente = não está em cabine nenhuma.
   */
  naCabine?: string
  /**
   * AJUDANTE CONTRATADO: o acordo de cada ficha EMPRESTADA a ele (id da ficha
   * → acordo). Ausente = nenhum empréstimo. As fichas continuam em `tokenIds`.
   */
  loans?: Record<string, TokenContract>
  /**
   * MARCA "VAMOS PARA CÁ" dele, em px de mundo da cena `sceneId` (a dele), na
   * cor da ficha. Ausente = não marcou, tirou, ou saiu da cena onde marcou.
   * Só vem com `source` no `listPlayers`.
   */
  destination?: { x: number; y: number; color: string }
  /**
   * Nomes de quem joga agora as fichas DELE, emprestadas pelo mestre enquanto
   * ele está fora. Ausente = nada emprestado. Dado do painel do mestre — nunca
   * vai pela rede.
   */
  lentTo?: string[]
  /** Nomes dos donos das fichas que ele joga emprestadas. Ausente = nenhuma. Só do mestre. */
  borrowedFrom?: string[]
  /**
   * Ids das fichas que ele joga emprestadas (estão em `tokenIds`, mas são do
   * dono). "Guardar ficha" não as leva: tirá-las do mapa tiraria a ficha do
   * dono. Ausente = nenhuma. Só do mestre.
   */
  borrowedTokenIds?: string[]
  /**
   * VOLTO JÁ: o jogador avisou que saiu da mesa por um instante. Vale mesmo
   * desconectado — é o que separa "saiu de propósito" de "caiu". Ausente no
   * resto do tempo.
   */
  away?: true
}

/** As fichas do próprio jogador: as dele no mapa, sem as que ele joga emprestadas. */
export function ownTokenIdsOf(player: Pick<PlayerInfo, 'tokenIds' | 'borrowedTokenIds'>): string[] {
  const borrowed = player.borrowedTokenIds ?? []
  return player.tokenIds.filter((tokenId) => !borrowed.includes(tokenId))
}

/** O que foi feito do recado para um jogador: saiu agora, ficou guardado para a volta dele, ou nada (`null`). */
export type PlayerNoteDelivery = 'sent' | 'queued' | null

/**
 * Uma linha do painel PISTAS do mestre: quem RECEBEU o pino (ele saiu, com o
 * texto, no pacote do jogador) e quem o LEU (abriu o cartão, `pin.read`). Ids
 * de jogador, na ordem da sala. `read` está sempre contido em `received`.
 */
export interface PinClueState {
  received: string[]
  read: string[]
}

/** Faixa do "Raio de visão" por jogador, em px de mundo. */
export const VISION_RADIUS_MIN = 50
export const VISION_RADIUS_MAX = 2000
export const VISION_RADIUS_STEP = 50

/**
 * Teto de lotes de laser por jogador a cada `PLAYER_LASER_WINDOW_MS`; o
 * excesso morre em silêncio. O cliente manda um a cada
 * `LASER_SEND_INTERVAL_MS` (50 ms), 20 por segundo: o dobro dá folga para a
 * rede que atrasa uns e entrega vários juntos (um intervalo mínimo entre dois
 * lotes jogaria fora justamente esses), e ainda segura quem inunda.
 */
export const PLAYER_LASER_MAX_PER_WINDOW = 40

/**
 * COMPARTILHAR COM O MESTRE: teto de medidas por jogador a cada
 * `MEDIDA_JANELA_MS`. O cliente manda no máximo ~10 por segundo
 * (`MEDIDA_ENVIO_INTERVALO_MS`); o dobro dá folga à rede que atrasa e
 * entrega várias juntas. O excesso morre em silêncio.
 */
export const MEDIDA_MAX_POR_JANELA = 20
export const MEDIDA_JANELA_MS = 1000
export const PLAYER_LASER_WINDOW_MS = 1000

/**
 * FECHADURA COM SEGREDO: uma tentativa por jogador nesta janela, de qualquer
 * fechadura. Sem isto, um jogador em laço varreria as 10 mil combinações de um
 * cadeado de 4 volantes em segundos. A que vem cedo demais volta `too_soon` e
 * nem é conferida.
 */
export const LOCK_ANSWER_MIN_INTERVAL_MS = 1500

/** PISOS NA MESMA CENA: uma troca de piso por jogador nesta janela; o excesso morre em silêncio. */
export const PISO_CHANGE_MIN_INTERVAL_MS = 500
/** VEÍCULO: intervalo mínimo entre dois "Subir"/"Descer" do mesmo jogador — o pedido monta o recorte dele, que é a parte cara. */
export const VEHICLE_ACTION_MIN_INTERVAL_MS = 300

/** Um pedido de porta por jogador nesta janela; o excesso morre em silêncio (igual ao sinal). */
export const DOOR_TOGGLE_MIN_INTERVAL_MS = 250

/**
 * Uma troca de ficha ("Olhar por…") por jogador nesta janela; o excesso morre
 * em silêncio. Cada troca monta um recorte de névoa inteiro: o toque repetido
 * não pode virar trabalho sem fim para o mestre.
 */
export const VIEW_SWITCH_MIN_INTERVAL_MS = 300

/**
 * LOJA COM PREÇOS: um "Quero" por jogador nesta janela, de qualquer banca. O
 * recorte da névoa que confere o pedido é a parte cara, e o pedido interrompe
 * o mestre: quem toca em laço lê `too_soon`, e nada chega ao mestre.
 */
export const PEDIDO_LOJA_MIN_INTERVAL_MS = 1500

/**
 * Uma FOTO nova por jogador nesta janela. Só a foto: ela é o único campo caro
 * de `token.edit` (centenas de KB), e trocar o nome é texto de 32 caracteres —
 * estrangular os dois juntos faria o jogador que digita o nome e escolhe a
 * foto no mesmo gesto perder um dos dois em silêncio.
 */
export const TOKEN_PHOTO_MIN_INTERVAL_MS = 500

/**
 * FICHA DE PERSONAGEM: pedidos (criar, editar, imagem) por jogador nesta
 * janela. Um "Salvar" do jogador são poucas mensagens (as partes e uma por
 * imagem trocada); o teto segura quem manda em laço, e cada pedido custa ao
 * mestre um personagem regravado e o reenvio da ficha.
 */
export const PERSONAGEM_PEDIDOS_POR_JANELA = 20
export const PERSONAGEM_JANELA_MS = 10_000

/**
 * LIVRO DE REGRAS: pedidos do livro por jogador nesta janela. A tela do
 * jogador guarda o livro que chegou até o sistema mudar ou a conexão cair:
 * pedir de novo é raro, e cada pedido são ~127 KB (o One Piece, em 3 mensagens) saindo do mestre.
 */
export const LIVRO_PEDIDOS_POR_JANELA = 3
export const LIVRO_JANELA_MS = 60_000

/**
 * Um pedido de esconder-se por jogador nesta janela. O mestre disse "Não" e o
 * jogador insiste no toque: sem o intervalo, cada toque seria uma linha nova
 * na caixa de Pedidos do mestre.
 */
export const HIDE_REQUEST_MIN_INTERVAL_MS = 1500

/**
 * "Mostrar para…": uma pista mostrada por jogador nesta janela. Só conta o que
 * CHEGOU a alguém — é isso que abre um cartão na tela do colega, e um jogador
 * hostil em laço não pode enterrar a tela dele em cartões.
 */
export const CLUE_SHOW_MIN_INTERVAL_MS = 1000

/**
 * Caminho da régua: um traço mostrado por jogador nesta janela. Mesmo limite
 * da pista mostrada, e pelo mesmo motivo: cada traço aparece na tela do
 * colega, e um laço hostil não pode cobri-la de linhas.
 */
export const ROUTE_SHOW_MIN_INTERVAL_MS = 1000

// Os dois limites do pedido de passagem moram em `protocol.ts`: o cliente do
// jogador lê os mesmos números para esperar sozinho em vez de esbarrar neles.
export { TRAVEL_REQUEST_MIN_INTERVAL_MS, TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS }

/**
 * "Mostrar meu mapa a…": um mapa mostrado por jogador nesta janela. Cada um
 * dispara um broadcast (o snapshot de quem recebe muda), e um jogador em laço
 * não pode fazer o host remontar o recorte de todos sem parar.
 */
export const MAP_SHARE_MIN_INTERVAL_MS = 3000

/**
 * Um pedido de ação sobre ficha por jogador nesta janela, de qualquer ficha.
 * Conta a partir do último pedido, mesmo já respondido: o jogador que insiste
 * no toque não enche a Caixa do mestre. Um pendente por vez já segura o resto.
 */
export const TOKEN_ACTION_MIN_INTERVAL_MS = 1500

/**
 * Quantas cenas cada jogador lembra (exploração e portas vistas). Passou do
 * teto, esquece a cena visitada há mais tempo — menos a cena onde ele ainda
 * tem ficha, que nunca é esquecida: memória de host não pode crescer sem
 * limite numa aventura longa, mas 8 cenas era pouco (uma viagem de ida e
 * volta pela vila já apagava o começo).
 */
export const MAX_SCENE_MEMORIES_PER_PLAYER = 32

/**
 * CABINE DE TRANSPORTE: um "Chamar a cabine" por jogador nesta janela, de
 * qualquer parada. Cada chamada que vale vira um aviso na tela do mestre:
 * sem o limite, tocar de novo e de novo empilharia avisos (a fila já barra
 * a mesma parada, mas não quem troca de parada a cada toque).
 */
export const CABINE_CALL_MIN_INTERVAL_MS = 1000

/**
 * Um chamado NOVO por jogador nesta janela. Com a mão levantada ele já não
 * empilha (um chamado aberto por jogador); o intervalo segura quem baixa e
 * levanta a mão em série — cada chamado novo é um bipe na mesa do mestre.
 */
export const CALL_MIN_INTERVAL_MS = 3000

/** MEMÓRIA POR FICHA: o mesmo teto, contado por ficha. */
export const MAX_SCENE_MEMORIES_PER_TOKEN = MAX_SCENE_MEMORIES_PER_PLAYER

/**
 * MAPA DE PAPEL — a Sala deixa marca na memória? Marca só ela, sob os mesmos
 * vetos, em `scratch` (exploração vazia da MESMA grade, reaproveitada entre as
 * Salas): sobrou célula ou contorno, entra. Sala toda sob zona oculta ativa não
 * deixa nada, e contá-la como entregue anunciaria um mapa que não existe.
 */
function roomLeavesMark(scratch: Exploration, points: readonly RegionPoint[], blocked: readonly RegionPoint[][]): boolean {
  scratch.bits.fill(0)
  scratch.rings = []
  scratch.ringVertices = 0
  markRings(scratch, [points], blocked)
  return scratch.rings.length > 0 || scratch.bits.some((byte) => byte !== 0)
}

/**
 * Quantas cenas guardam o "último recado". O `sceneId` vem da tela do mestre
 * (confiável), mas memória de host não cresce sem limite: passou, esquece a
 * cena que recebeu recado há mais tempo.
 */
export const MAX_SCENE_NOTES = 100

/**
 * Uma rolagem de dado por jogador nesta janela; o excesso morre em silêncio
 * (igual ao sinal). Cada rolagem acende uma linha na tela de TODA a mesa: um
 * jogador em laço não pode enterrar a lista dos outros.
 */
export const DICE_ROLL_MIN_INTERVAL_MS = 400

/**
 * Depois de um "Não" do mestre, quem pediu a ficha espera isto antes de pedir
 * de novo: cada pedido é uma linha nova na caixa do mestre.
 */
export const SEAT_CLAIM_MIN_INTERVAL_MS = 3000

/**
 * Tamanho (caracteres do JSON) da tela INTEIRA a partir do qual a conexão
 * passa a receber `patch`. Abaixo disso a tela inteira é barata (uma sala com
 * duas fichas sem foto fica em ~5 mil) e o snapshot não tem o risco do patch
 * que não encaixa; o que pesa de verdade é a foto das fichas e a planta de uma
 * cena grande, e isso passa daqui folgado. Medida na última tela inteira que a
 * conexão recebeu: o patch não mede nada, então o passo não custa um
 * `JSON.stringify` do mapa.
 */
export const PATCH_MIN_SNAPSHOT_LENGTH = 16_384

// As opções e o contrato da sessão moram em contratoDaSessao.ts; quem importa daqui segue igual.
export type { HostSession, HostSessionOptions }

/** Chamado aberto. Um por jogador. */
interface OpenCall {
  callId: string
  playerId: string
  reason: CallReason
  text?: string
  /** Ordem de chegada: um contador, não o relógio (dois no mesmo milissegundo ficam na ordem certa). */
  seq: number
}

/** Um teste secreto no host: quem foi pedido, o que cada um respondeu e se ainda aceita resposta. */
interface SecretCheckRecord {
  label: string
  asked: Set<string>
  answers: Map<string, number>
  open: boolean
}

/** Não espera mais ninguém: encerrado, ou todo pedido já respondeu. Apagar não deixa cartão órfão. */
function isSecretCheckSettled(check: SecretCheckRecord): boolean {
  return !check.open || [...check.asked].every((playerId) => check.answers.has(playerId))
}

/**
 * ENCONTRO MARCADO: a espera de um jogador. `mapId` é a cena onde ele combinou
 * (saiu dela, a espera acaba). `present`: os colegas que o recorte dele
 * mostrava no último snapshot — só conta como CHEGADA quem não estava lá
 * antes; `null` = ainda não houve snapshot desde que ele começou a esperar.
 */
interface PlayerWait {
  who?: string
  where?: string
  until: number
  mapId: string
  present: Set<string> | null
}

/** CORREIO: bilhete à espera do mestre, com os ids dos dois jogadores (o nome pode repetir depois de sair). */
interface PendingLetter extends LetterRequest {
  fromPlayerId: string
  toPlayerId: string
}

/** Pedido de passagem à espera do mestre. Um por jogador. */
interface PendingTravel {
  requestId: string
  playerId: string
  pinId: string
  /** A saída que o jogador escolheu (a principal quando o pedido não disse). */
  exitId: string
  /** O destino do aviso que o mestre leu. Religou a saída depois? A aprovação não vale. */
  toSceneId: string
  partnerId: string
  /**
   * CABINE DE TRANSPORTE: o pedido saiu de uma parada com a cabine ali — a
   * cabine e a parada onde ele embarcou. Enquanto a cabine continuar nessa
   * parada, ele é o OCUPANTE e ninguém mais passa por ela.
   */
  embarque?: MovimentoDeCabine
  /** Veio de um pino trancado que aceita tentativas: a aprovação do mestre passa pelo cadeado. */
  trancada?: true
  /** A cena onde o jogador pediu: é o pino DELA que a Caixa de Pedidos e o "desistir" medem. */
  fromSceneId: string
  /** Quando o pedido chegou (`now`), para a idade na Caixa de Pedidos. */
  requestedAt: number
  /** O aviso que o mestre leu: é ele que volta à tela do mestre quando o "Deixar ir" esperou o Volto já. */
  request: TravelRequest
  /** VOLTO JÁ: o mestre disse "Deixar ir" com o jogador fora. A pergunta volta a ele na volta. */
  heldApproval?: true
  /** ESCOLHER FICHAS NO PINO: as fichas que o jogador escolheu. O "Deixar ir" confere todas de novo. */
  tokenIds?: string[]
  /**
   * Com `tokenIds`: até quantos px do pino as escolhidas valem no "Deixar ir"
   * (`pinTravelChosenReach`, medido no pedido). É por ela, e não pelo grupo
   * de agora, que o "Deixar ir" confere as escolhidas.
   */
  chosenReach?: number
  /**
   * Quem barrava o par do outro lado no aviso que o mestre LEU (ausente = o
   * aviso não falava de barra). Barra de outra pessoa na hora do "Deixar ir"
   * é disputa que o mestre não viu: o consentimento não cobre quebrá-la.
   */
  barradaPorId?: string
}

/** Pedido da porta trancada à espera do mestre. Um por jogador. `mapId`: a `sceneKey` da cena da porta. */
interface PendingDoor {
  requestId: string
  playerId: string
  wallId: string
  mapId: string
}

/** Pedido de esconder-se à espera do mestre. Um por jogador. */
interface PendingHide {
  requestId: string
  playerId: string
  tokenId: string
}

/** Pedido de item à espera do mestre. Um por jogador. `tokenId`: a ficha que pega; `mapId`: a `sceneKey` da cena. */
interface PendingItem {
  requestId: string
  playerId: string
  pinId: string
  tokenId: string
  mapId: string
}

/** Pedido de ação sobre ficha à espera do mestre. Um por jogador; `reqId` é o do jogador. */
interface PendingTokenAction {
  requestId: string
  playerId: string
  reqId: string
  /** A ficha-alvo, a ação e o texto: no "Deixar", o dono da ficha-alvo (se for jogador) recebe o aviso. */
  tokenId: string
  action: TokenAction
  text: string
}

/** LOJA: o "Quero" que espera o mestre — a banca, a mercadoria, a ficha que estava nela e a cena. */
interface PendingPurchase {
  requestId: string
  playerId: string
  pinId: string
  itemId: string
  tokenId: string
  mapId: string
}

/** Ferrolho corrido por um jogador: de que lado da porta, e quem (o nome que o mestre lê na disputa). */
interface Ferrolho {
  playerId: string
  playerName: string
  lado: LadoDaPorta
}

/** Barra de um jogador num pino de viagem da cena dele. */
interface Barra {
  playerId: string
  playerName: string
}

/** Disputa na porta à espera do mestre. Uma por jogador que tentou. */
interface PendingBarDispute {
  requestId: string
  playerId: string
  /** `MapData.id` da cena da porta: a chave das trancas, como a da memória. */
  mapId: string
  wallId: string
  /**
   * Ele PEDIU ("Pedir ao mestre"), não só tocou. Na porta do mestre o
   * toque nunca vira pedido: só quem pediu lê "Pedido enviado", "ainda espera
   * o mestre" e a resposta — senão o texto contaria que não foi o mestre.
   */
  pedido: boolean
}

/**
 * MOEDAS E TROCA: a oferta do mestre que espera o jogador — a ficha e a cena
 * dela, os termos já limpos e, depois da contraproposta, o que ele ofereceu
 * no lugar do pedido (aí espera o mestre).
 */
interface PendingTrade {
  offerId: string
  playerId: string
  tokenId: string
  mapId: string
  terms: TradeProposal
  counter?: TradeAsk
}

/** Pedido que passou em tudo: de onde, para onde, por qual pino e com qual token. */
interface ValidTravel {
  from: HostScene & { sceneId: string }
  to: HostScene & { sceneId: string }
  pin: Pin
  partner: Pin
  token: Token
  /** CABINE DE TRANSPORTE: para onde a cabine vai com esta viagem; `null` = nenhuma anda. */
  cabine: MovimentoDeCabine | null
  /** CHAVE ABRE PORTA: o pino é trancado e `token` passa com este item da mochila. */
  key?: string
  /**
   * ESCOLHER FICHAS NO PINO: as fichas escolhidas no pedido, na ordem do grupo
   * do pino (`token` é a primeira). Ausente = pedido sem escolha: vai o séquito
   * de sempre.
   */
  chosen?: readonly Token[]
}

/**
 * Resposta de `validTravel`. `far`: o pino está no recorte do jogador, mas
 * nenhuma ficha dele encosta; `unavailable`: qualquer outra falha, com o
 * mesmo motivo genérico de sempre. `a_bordo` (VEÍCULO): a ficha que passaria
 * vai a bordo sem dirigir — desce primeiro.
 */
type TravelCheck = { ok: true; travel: ValidTravel } | { ok: false; reason: 'far' | 'unavailable' | 'congelado' | 'a_bordo' }

/** Põe `member` no conjunto de `key`, criando o conjunto na primeira vez. */
function addToSet(sets: Map<string, Set<string>>, key: string, member: string): void {
  const found = sets.get(key)
  if (found === undefined) sets.set(key, new Set([member]))
  else found.add(member)
}

/**
 * Chave de comparação do nome: o esqueleto (`nameSkeleton`, `lib/chat.ts`),
 * sem maiúsculas, espaços, invisíveis nem letra de outro alfabeto disfarçada
 * de latina.
 */
function normalizeName(name: string): string {
  return nameSkeleton(name)
}

/** O ponto cai dentro de algum anel com área (anel degenerado não conta). */
function inAnyRing(rings: readonly RegionPoint[][], point: RegionPoint): boolean {
  return rings.some((ring) => ring.length >= 3 && pointInRing(point, ring))
}

/**
 * PORTAS POR ATRAVESSAR como vão no fio: as do recorte, sem id que o jogador
 * recusaria (e com ele o snapshot inteiro) e no teto de ids por mensagem.
 */
function porAtravessarNoFio(view: Pick<PlayerMapView, 'portasPorAtravessar'>): string[] {
  return view.portasPorAtravessar.filter(idDePortaCabeNoFio).slice(0, MAX_PORTAS_POR_ATRAVESSAR)
}

interface PlayerRecord {
  playerId: string
  name: string
  resumeToken: string
  clientId: string | null
  joinedAt: number
  /** Quando caiu; `null` enquanto conectado. */
  disconnectedAt: number | null
  /** CONTAS: entrou com a conta. É por ela (e não pelo nome) que volta a ser ele, de outro aparelho. */
  conta?: ContaNaSala
}

/** Como uma entrada do "?" (P5) entra no caderno: a chave, o conteúdo e, na fala, o tipo e quem disse. */
interface PistaDaFala {
  /** `pino`: a entrada antiga, que é a pista do toque de antes (leva a peça de coleção do pino, como levava). */
  de: 'pino' | 'fala'
  source: string
  content: PlayerClueContent
  tipo?: ClueEntry['tipo']
  quem?: string
}

/**
 * A entrada do "?" como pista do caderno: chave própria (dita de novo, troca;
 * lida livre de novo, não duplica), "Fala · Bento" de título e o texto como
 * foi dito, na seção Falas e pistas.
 * O "?" ANTIGO (auditoria de 16/11/2026): a entrada que nasceu do texto dele
 * (`ID_DA_FALA_ANTIGA`, na 1ª mexida do mestre) continua a pista do toque de
 * antes — a chave do pino e o conteúdo de `pinClueForPlayer` (título da 1ª
 * linha, o nome do lugar, e a foto), no lugar e não nas falas. Sem isto, quem
 * já tinha lido ganhava uma 2ª entrada, de título "Pista".
 */
function pistaDaFala(mapId: string, pin: Pin, fala: FalaParaJogador): PistaDaFala {
  if (fala.id === ID_DA_FALA_ANTIGA) {
    const doPino = pinClueForPlayer({ ...pin, description: fala.texto })
    if (doPino !== null) return { de: 'pino', source: `pino|${mapId}|${pin.id}`, content: doPino }
  }
  const title = fala.quem === undefined ? fala.etiqueta : `${fala.etiqueta} · ${fala.quem}`
  return {
    de: 'fala',
    source: `fala|${mapId}|${pin.id}|${fala.id}`,
    content: { title: title.slice(0, CLUE_TITLE_MAX_LENGTH), text: fala.texto.slice(0, CLUE_TEXT_MAX_LENGTH), image: null },
    tipo: 'fala',
    ...(fala.quem === undefined ? {} : { quem: fala.quem }),
  }
}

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
  // Contador das chaves de rastro: nova a cada gesto, nunca derivada do jogador.
  let laserGestureCount = 0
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

  const existingMemory = (playerId: string, map: MapData, piso: number = pisoOf(playerId, map)): PlayerMemory | undefined => {
    const byScene = memories.get(playerId)
    // PISOS: cada piso da cena tem a sua memória (`sceneMemoryId`); o térreo usa a chave de sempre.
    // `piso` ausente = o piso em que o jogador está; a TV pede o piso DELA.
    const memoryId = sceneMemoryId(map, piso)
    const stored = byScene?.get(memoryId)
    if (byScene === undefined || stored === undefined) return undefined
    const dims = dimsOf(map)
    const key = memoryKey(dims)
    let memory = stored
    if (stored.key !== key) {
      if (stored.dims.grid !== map.grid) return undefined
      // `dims` do mapa de agora: é com elas que a mesa grava e confere o fio na retomada.
      // `restored` passa adiante: a memória da mesa retomada ainda precisa da conferência abaixo.
      // A visão da planta velha não vale na nova: o próximo snapshot manda a de agora.
      memory = { ...stored, key, dims, exp: resizeExploration(stored.exp, worldSizeOf(dims)), vision: [] }
      byScene.set(memoryId, memory)
    }
    // Memória da mesa retomada: toda leitura passa por aqui, então é aqui que
    // o que o mestre escondeu desde a gravação (zona oculta) sai dela — antes
    // de qualquer recorte ou teste de ponto usá-la. A sala secreta NÃO sai
    // (N3, passo 5): fechada, ela é chão vazio na memória e o recorte responde
    // "não explorado" lá dentro; apagá-la aqui trazia de volta o retângulo
    // preto. A que estiver aberta no primeiro recorte é apagada lá
    // (`esquecerSalasQueAbriram`, sem recorte antes).
    if (memory.restored) {
      forgetBlocked(memory.exp, memoryBlockedRings(mapaDoPiso(map, piso)))
      memory.restored = false
    }
    return memory
  }

  const nextPlaceId =(playerId: string): string => {
    const n = (placeCounters.get(playerId) ?? 0) + 1
    placeCounters.set(playerId, n)
    return `l${n}`
  }

  /** LUGARES: os ids das memórias que o jogador ainda tem, da usada há mais tempo à de agora. */
  const rememberedPlaces = (playerId: string): string[] => [...(memories.get(playerId)?.values() ?? [])].map((memory) => memory.place)

  /** Memória vazia deste mapa, para `playerId`: memória nova é lugar novo (`nextPlaceId`). */
  const blankMemory = (playerId: string, map: MapData): PlayerMemory => {
    return {
      ...emptySceneMemory(map),
      seen: blankExploration(dimsOf(map)),
      planMarked: false,
      marcas: new Set(),
      pinosBarrados: new Set(),
      vision: [],
      party: [],
      covered: [],
      restored: false,
      seenRooms: new Set(),
      place: nextPlaceId(playerId),
      plan: emptyPlanMemory(),
      sentExplored: null,
      tokens: [],
      secretRooms: new Set(),
    }
  }

  /**
   * Memória do jogador para este mapa. Cada cena tem a sua: ir à Cripta e
   * voltar ao Salão devolve o Salão como ele o deixou. Mapa novo (ou mesmo id
   * com outra grade) começa do zero; acima de `MAX_SCENE_MEMORIES_PER_PLAYER`
   * cenas, a usada há mais tempo é esquecida — menos a cena onde o jogador
   * tem ficha em `world`, que nunca sai (é para lá que ele volta).
   */
  const memoryFor = (playerId: string, map: MapData, world: HostWorld): PlayerMemory => {
    let byScene = memories.get(playerId)
    if (byScene === undefined) {
      byScene = new Map()
      memories.set(playerId, byScene)
    }
    const memory = existingMemory(playerId, map) ?? blankMemory(playerId, map)
    // Apagar e regravar põe a cena no fim da ordem: é a mais recente agora.
    const memoryId = sceneMemoryId(map, pisoOf(playerId, map))
    byScene.delete(memoryId)
    byScene.set(memoryId, memory)
    if (byScene.size <= MAX_SCENE_MEMORIES_PER_PLAYER) return memory
    const withOwnToken = new Set(allScenes(world).filter((scene) => ownsTokenIn(playerId, scene)).map(sceneKey))
    for (const oldest of byScene.keys()) {
      if (byScene.size <= MAX_SCENE_MEMORIES_PER_PLAYER) break
      // PISOS: a memória de outro piso da cena onde ele tem ficha também fica (é a mesma cena).
      if (oldest === memoryId || withOwnToken.has(mapIdOfMemory(oldest))) continue
      byScene.delete(oldest)
    }
    return memory
  }

  /**
   * MAPA DE PAPEL: a memória onde o presente é gravado, SEM mexer na ordem de
   * uso. A que ele já tem fica onde está (ganhar um mapa não é visitar a cena).
   * Cena nova entra como a MENOS recente — é a primeira a sair quando ele andar
   * por uma cena a mais — e nunca despeja outra: com a memória no teto, `null`.
   */
  const giftMemoryFor = (playerId: string, map: MapData): PlayerMemory | null => {
    // PISOS: o presente vai à memória do térreo — a mesma chave (`map.id`) que a memória nova ganha abaixo.
    const found = existingMemory(playerId, map, 0)
    if (found !== undefined) return found
    const byScene = memories.get(playerId) ?? new Map<string, PlayerMemory>()
    // Memória do mesmo id com outra grade (mapa redimensionado) já não vale: é trocada, não soma.
    const others = [...byScene].filter(([mapId]) => mapId !== map.id)
    if (others.length >= MAX_SCENE_MEMORIES_PER_PLAYER) return null
    const memory = blankMemory(playerId, map)
    memories.set(playerId, new Map([[map.id, memory], ...others]))
    return memory
  }

  /** Memória vazia de um mapa. */
  const emptySceneMemory = (map: MapData): SceneMemory => {
    const dims = dimsOf(map)
    return { key: memoryKey(dims), dims, exp: blankExploration(dims), doors: new Map(), doorSeen: new Map() }
  }

  /**
   * MEMÓRIA POR FICHA: o que a ficha já lembra deste mapa, sem criar. Como a
   * do jogador (`existingMemory`): o mapa redimensionado com a MESMA grade leva
   * o explorado junto; outra grade é outro mapa.
   */
  const existingTokenMemory = (tokenId: string, map: MapData): SceneMemory | undefined => {
    const byScene = tokenMemories.get(tokenId)
    // PISOS: a ficha lembra o piso em que está (`sceneMemoryId`).
    const memoryId = sceneMemoryId(map, tokenPisoOf(tokenId, map))
    const stored = byScene?.get(memoryId)
    if (byScene === undefined || stored === undefined) return undefined
    const dims = dimsOf(map)
    const key = memoryKey(dims)
    if (stored.key === key) return stored
    if (stored.dims.grid !== map.grid) return undefined
    const memory: SceneMemory = { key, dims, exp: resizeExploration(stored.exp, worldSizeOf(dims)), doors: stored.doors, doorSeen: stored.doorSeen }
    byScene.set(memoryId, memory)
    return memory
  }

  /** MEMÓRIA POR FICHA: a memória da ficha neste mapa, criada vazia se preciso, como a mais recente. */
  const tokenMemoryFor = (tokenId: string, map: MapData): SceneMemory => {
    let byScene = tokenMemories.get(tokenId)
    if (byScene === undefined) {
      byScene = new Map()
      tokenMemories.set(tokenId, byScene)
    }
    const memory = existingTokenMemory(tokenId, map) ?? emptySceneMemory(map)
    touchScene(byScene, sceneMemoryId(map, tokenPisoOf(tokenId, map)), memory, MAX_SCENE_MEMORIES_PER_TOKEN)
    return memory
  }

  /**
   * FORA DO CHÃO voltou a BLOQUEADO (caça de 12/11/2026, N6): em "Livre" o
   * jogador via e lembrava além da borda do Chão; de volta a "Bloqueado", lá
   * fora é preto sempre, e a lembrança cinza de antes não pode sobrar até um
   * "Esquecer tudo". Na primeira conferência depois da troca (e na de uma
   * memória nova ou retomada), apaga o que está fora do Chão que limita
   * (`forgetOutsideFloor`) no explorado e, na do jogador, também no que ele
   * viu (`seen`, o que "Dar o que o grupo viu" repassa). Só apaga, nunca marca.
   * Cena sem peça de Chão: nenhum anel, nada muda. `floorMap` é o piso dele.
   */
  const esquecerForaDoChao = (memory: SceneMemory, floorMap: MapData, seen?: Exploration): void => {
    const limita = !foraDoChaoLivre(floorMap)
    if (limita && memory.chaoLimitava !== true) {
      // A água conta como Chão só a que ele recebe: a secreta e a da camada Chão escondida não seguram lembrança.
      const aneis = buildFloorOutline(chaoQueLimita(comAsAguasDoJogador(floorMap))).flatMap((poligono) => [poligono.outer, ...poligono.holes])
      if (aneis.length > 0) {
        forgetOutsideFloor(memory.exp, aneis)
        if (seen !== undefined) forgetOutsideFloor(seen, aneis)
      }
    }
    memory.chaoLimitava = limita
  }

  /**
   * SALA SECRETA QUE ABRE (caça de 12/11/2026, N3, passo 4). Fechada, a sala é
   * chão vazio na memória dele: a visão passou por cima e marcou. Quando ela
   * deixa de estar fechada para ele (a ficha entrou, o mestre desmarcou
   * "secreta" ou apagou a sala), esse "chão lembrado" viraria a lembrança de
   * um interior que ele nunca viu. Então o lugar dela (o polígono do último
   * recorte em que estava fechada e, se mudou, o de agora) sai do explorado,
   * do que ele viu (`seen`) e da memória de cada ficha que é olho dele, com a
   * régua estrita de `forgetBlocked`: o interior nasce PRETO.
   *
   * Sem recorte antes (memória nova ou da mesa retomada), toda sala que está
   * aberta agora conta como recém-aberta. Devolve se o explorado mudou: o
   * recorte que já o leu tem de ser refeito.
   */
  const esquecerSalasQueAbriram = (playerId: string, map: MapData, memory: PlayerMemory, cut: PlayerMapView): boolean => {
    const antes = memory.secretasFechadas
    const lugares: RegionPoint[][] = []
    if (antes === undefined) {
      for (const sala of cut.openSecretRooms) lugares.push(sala.points)
    } else {
      const fechadasAgora = new Set(cut.closedSecretRooms.map((sala) => sala.id))
      for (const [id, points] of antes) {
        if (fechadasAgora.has(id)) continue
        lugares.push(points)
        const agora = map.regions.find((r) => r.id === id)?.points
        if (agora !== undefined && agora !== points) lugares.push(agora)
      }
    }
    if (lugares.length === 0) return false
    const bitsAntes = memory.exp.bits.slice()
    const aneisAntes = [...memory.exp.rings]
    forgetBlocked(memory.exp, lugares)
    forgetBlocked(memory.seen, lugares)
    for (const t of playerEyeTokens(floorMapOf(playerId, map), playerId, ownership, loansFor(playerId))) {
      const daFicha = existingTokenMemory(t.id, map)
      if (daFicha !== undefined) forgetBlocked(daFicha.exp, lugares)
    }
    return !sameExploration(memory.exp, bitsAntes, aneisAntes)
  }

  /**
   * MEMÓRIA POR FICHA — antes do recorte, o jogador soma à memória dele o que
   * cada ficha que é OLHO dele neste mapa já viu. Ajudante sem visão, ficha
   * escondida e ficha de outra cena não entram. Célula que hoje é área
   * proibida (zona oculta, sala secreta, teto) não passa.
   */
  const inheritFromTokens = (playerId: string, map: MapData, memory: PlayerMemory): void => {
    let forbidden: RegionPoint[][] | null = null
    // PISOS: só a ficha que está no piso que o jogador vê — a do outro piso lembra OUTRO piso.
    const floorMap = floorMapOf(playerId, map)
    const olhos = playerEyeTokens(floorMap, playerId, ownership, loansFor(playerId))
    for (const t of olhos) {
      const source = existingTokenMemory(t.id, map)
      if (source === undefined) continue
      // FORA DO CHÃO (N6): a ficha que viu lá fora em "Livre" não devolve isso ao jogador em "Bloqueado".
      esquecerForaDoChao(source, floorMap)
      // SALA SECRETA (N3): a fechada passa (é chão vazio na memória); a que já abriu para ele, não.
      forbidden ??= memoryVetoRings(floorMap, olhos, memory.secretRooms)
      inheritMemory(memory, source, forbidden)
    }
  }

  /**
   * MEMÓRIA POR FICHA — depois do recorte, cada ficha que é olho do jogador
   * grava o anel DELA (nunca o das outras fichas do mesmo dono) com as mesmas
   * regras da memória do jogador: nada em área proibida, nada dentro de teto
   * fechado.
   */
  const recordTokenMemories = (map: MapData, view: PlayerMapView, doorsById: ReadonlyMap<string, DoorState>, seq: number): void => {
    for (const eye of view.eyes) {
      const memory = tokenMemoryFor(eye.tokenId, map)
      markRings(memory.exp, [eye.vision], view.blocked)
      forgetInside(memory.exp, view.roofs)
      for (const doorId of eye.doorIds) {
        const door = doorsById.get(doorId)
        if (door !== undefined) rememberDoor(memory, doorId, door, seq)
      }
    }
  }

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

  /**
   * MARCA DE COMPANHEIRO: nome e cor de sinal de cada jogador da mesa (a mesma
   * cor do sinal dele). O recorte só a pendura em ficha que o jogador já recebe.
   */
  const companionMarks = (): CompanionMarks => new Map([...players.values()].map((p) => [p.playerId, { name: p.name, color: signalColor(p.playerId) }]))

  /**
   * BARRA DE VIDA: por token deste mapa, a proporção da ficha do sistema ligada
   * (`lib/vidaDaFicha.ts`). Só a proporção chega ao recorte; quem a vê (ficha de
   * jogador, ou a que ele controla) o recorte decide. Sem ficha no mundo, nenhuma.
   */
  const barrasDoMapa = (map: MapData, world: HostWorld, playerId?: string): BarrasParaJogador | undefined =>
    world.rpg === undefined
      ? undefined
      : barrasParaJogador(map.tokens, world.rpg.personagens, world.rpg.sistema, playerId === undefined ? undefined : (personagensDaEquipe(playerId, world) ?? undefined))

  /**
   * MUDAR FICHA: por token deste mapa, a imagem da forma que ele mostra fora da
   * batalha (`Token.formaVisivel`, pela ficha de personagem ligada). O recorte
   * a pendura só em ficha que o jogador já recebe. Sem ficha no mundo, ou sem
   * token mostrando forma: nada.
   */
  const formasDoMapa = (map: MapData, world: HostWorld): FormasVisiveis | undefined =>
    world.rpg === undefined ? undefined : formasVisiveisDoMapa(map.tokens, world.rpg.personagens, world.rpg.sistema)

  /**
   * CONDIÇÕES NA FICHA (E4a): por token deste mapa, as pastilhas que a ficha de
   * personagem ligada acende (`lib/condicoes/pastilhas.ts`); a do NPC é a da
   * cópia daquele token. O recorte as pendura só em ficha que o jogador já
   * recebe. Sem ficha no mundo, ou sem ficha com condição: nada.
   */
  const pastilhasDoMapa = (map: MapData, world: HostWorld): PastilhasDasFichas | undefined =>
    world.rpg === undefined ? undefined : pastilhasDasFichasDoMapa(map.tokens, world.rpg.personagens, world.rpg.condicoesCriadas ?? [])

  /**
   * Transformações (M4, D8): por token deste mapa, a aura da forma ligada na ficha de personagem (`aurasDasFormasDoMapa`).
   * Vai no `token.aura` do recorte (`mapaComAsAurasDasFormas`), o campo que já atravessa; nada é gravado no token, e a de
   * antes volta quando a forma acaba. Sem ficha no mundo, ou sem forma de aura ligada: nada.
   */
  const aurasDoMapa = (map: MapData, world: HostWorld): ReadonlyMap<string, TipoDeAura> | undefined =>
    world.rpg === undefined ? undefined : aurasDasFormasDoMapa(map.tokens, world.rpg.personagens, world.rpg.sistema)

  /**
   * BATALHA F1 (seção 3.2): os personagens cuja barra este jogador vê em
   * qualquer ficha — os dele e os dos aliados da equipe (`aliadosDe`). `null` =
   * a mesa não tem equipe: vale a regra de antes (toda ficha de jogador), e
   * nada muda para quem não usa equipes. A tela da mesa não passa por aqui.
   */
  const personagensDaEquipe = (playerId: string, world: HostWorld): ReadonlySet<string> | null => {
    const rpg = world.rpg
    if (rpg === undefined || rpg.equipes === undefined || rpg.equipes.length === 0) return null
    const meus = meusPersonagensDe(playerId, world)
    return new Set([...meus, ...aliadosDe(meus, rpg.equipes, rpg.personagens)])
  }

  /**
   * Nunca manda o mapa do host: sempre o recorte de `filterMapForPlayer`. O
   * filtro usa o explorado e as portas lembradas de antes desta visão (a visão
   * atual já entra por si); a marcação vem depois e segue junto para o jogador
   * desenhar a névoa.
   *
   * Devolve o snapshot e, DEPOIS dele, o cartão de texto de cada Sala em que o
   * jogador acabou de entrar pela primeira vez: o mapa dele já tem a Sala
   * quando o cartão abre.
   *
   * `sceneName`: o nome público da cena DELE, já recortado por
   * `sceneNameForPlayer`; `undefined` = o snapshot sai sem o campo.
   *
   * `settled`: a marcação não mudou o explorado desde o snapshot anterior desta
   * cena. Só assim refazer o recorte com o mesmo mapa sairia igual — com chão
   * novo explorado, o filtro seguinte já parte dele.
   */
  const snapshotFor = (
    playerId: string,
    map: MapData,
    world: HostWorld,
    sceneName: string | undefined,
    andares: FloorsWire | undefined,
    elsewhere: OwnTokenElsewhere[],
  ): { messages: HostMessage[]; settled: boolean } => {
    // A cena dona deste mapa (para "Revelar planta para…", o espiar de porta e a
    // cabine); sem cena correspondente no mundo (não deveria acontecer), uma sem segredos.
    const scene = allScenes(world).find((s) => s.map.id === map.id) ?? { sceneId: null, name: map.name, map }
    // CEGUEIRA: quem é cego vem da ficha DESTE mundo, antes de qualquer recorte (`tokenRadiusIn`).
    cegosDoMundo = personagensCegos(world.rpg?.personagens ?? [])
    const memory = memoryFor(playerId, map, world)
    const exp = memory.exp
    // FORA DO CHÃO (N6): de "Livre" para "Bloqueado", o que ele lembra fora do Chão sai antes do recorte.
    esquecerForaDoChao(memory, floorMapOf(playerId, map), memory.seen)
    // MEMÓRIA POR FICHA: o que as fichas que são olho dele já viram entra antes do recorte.
    inheritFromTokens(playerId, map, memory)
    // Planta revelada (cena conhecida por todos, ou "Revelar planta para…"):
    // marcada ANTES do recorte, para a planta sair já neste snapshot. Uma vez
    // por memória: `markAll` varre o mapa inteiro e o snapshot sai a cada passo.
    // PISOS: o veto é o do piso que ele vê (a memória é deste piso).
    if (!memory.planMarked && planRevealedFor(playerId, scene)) {
      const pisoDele = floorMapOf(playerId, map)
      // SALA SECRETA (N3): a fechada entra como chão vazio (o recorte não manda nada de dentro); a aberta, não.
      markAll(exp, memoryVetoRings(pisoDele, playerEyeTokens(pisoDele, playerId, ownership, loansFor(playerId)), memory.secretRooms))
      memory.planMarked = true
    }
    // MEMÓRIA DA PLANTA (`memory.plan`): sem ela o explorado mostra o PRESENTE —
    // a parede e o texto que o mestre mudou longe do jogador. Explorado que
    // cresceu fora da visão (ver `explorationGrewSince`) ainda não tem planta
    // lembrada: esse recorte sai sem ela (o presente) e guarda o que saiu.
    const fromExplored = explorationGrewSince(exp, bitsAtLastCut.get(memory))
    const entered = enteredRooms.get(playerId)?.get(map.id)
    // SÓ IDA: o host enxerga a outra cena e diz, por saída, se o par é a
    // chegada oculta. Ao jogador vai só o booleano (`pinForPlayer`).
    const oneWay = oneWayExitsOf(map, scene.sceneId, travelLookup(allScenes(world)))
    // MODO BATALHA: a parede invisível em que ele esbarrou é parede comum PARA ELE (regra de 27/10).
    // Transformações (M4, D8): a aura da forma ligada vai no token do recorte (a do mestre não muda).
    const mapaDoRecorte = comParedesReveladas(mapaComAsAurasDasFormas(map, aurasDoMapa(map, world)), memory.paredesReveladas)
    const barras = barrasDoMapa(map, world, playerId)
    const formas = formasDoMapa(map, world)
    const pastilhas = pastilhasDoMapa(map, world)
    // PEÇA DO ACERVO LIGADA AO JOGADOR: a régua do host (`fichasDoPersonagem`) decide o que não sai `emprestada`.
    const fichasDele = new Set(fichasDoPersonagem(playerId, world).map(({ token }) => token.id))
    const recortar = (): PlayerMapView =>
      filterMapForPlayer(
        mapaDoRecorte,
        playerId,
        ownership,
        tokenRadiusIn(playerId, map),
        exp,
        memory.doors,
        pinAudiences,
        entered,
        loansFor(playerId),
        memory.seenRooms,
        secretReveals,
        memory.secretRooms,
        peekingFor(playerId, scene),
        fromExplored ? undefined : memory.plan,
        memory.marcas,
        oneWay,
        companionMarks(),
        barras,
        formas,
        cenarios.doJogador(playerId),
        papeisDaSessao(),
        pastilhas,
        fichasDele,
      )
    let cut = recortar()
    // SALA SECRETA QUE ABRE (N3, passo 4): o lugar dela nasce PRETO, não lembrado.
    // O recorte acima já leu o explorado velho; se a memória mudou, refaz.
    if (esquecerSalasQueAbriram(playerId, map, memory, cut)) cut = recortar()
    memory.secretasFechadas = new Map(cut.closedSecretRooms.map((r) => [r.id, r.points]))
    // CABINE DE TRANSPORTE: só as paradas que o recorte JÁ mandou ganham o
    // "aqui/longe" — nada da cabine além disso, nada de parada escondida.
    const view: PlayerMapView = { ...cut, map: { ...cut.map, pins: comCabineParaJogador(cut.map.pins, scene.sceneId, world.cabines, ocupadasPorOutros(playerId, world)) } }
    // DENTRO DA SALA SECRETA: a sala onde a ficha dele está fica descoberta por
    // ele — continua no mapa lembrado depois que ele sai. Só dele: é a memória
    // desta cena, deste jogador.
    const discoveredBefore = memory.secretRooms.size
    for (const id of view.occupiedSecretRooms) memory.secretRooms.add(id)
    // Zona oculta ativa: célula que toca nela não vira explorada (senão o
    // jogador guardaria a planta escondida e o formato dela). A sala secreta
    // fechada vira chão vazio na memória, como na visão (N3): quem a protege é
    // o recorte, que responde "não explorado" lá dentro.
    markRings(exp, view.vision, view.blocked)
    // CÔMODO LEMBRADO: o cômodo conhecido levanta a névoa INTEIRO (é o que o
    // jogador vê mais apagado depois de sair), menos o que toca cômodo ainda
    // não visto — a despensa dentro da sala lembrada continua escura. Remarca
    // a cada snapshot, antes do `forgetInside` abaixo: o prédio de teto que
    // fecha apaga o de dentro, e quem volta a entrar recebe os cômodos de volta.
    // Sala dentro do cômodo também bloqueia (`roomsInside`): o prédio de teto
    // (aberto ou fechado) — o contorno do pátio guardado cobriria a casa no
    // meio dele, e o `forgetInside` abaixo só apaga célula — e a Sala comum
    // aninhada (o quarto de porta trancada), que só vira explorada pela visão.
    for (const room of view.rememberedRooms) {
      memory.seenRooms.add(room.id)
      markRings(exp, [room.points], [...view.blocked, ...view.unseenInsideRemembered, ...room.roomsInside])
    }
    // O que ele VIU, à parte: é o que "Dar o que o grupo viu" repassa.
    markRings(memory.seen, view.vision, view.blocked)
    forgetInside(memory.seen, view.roofs)
    // TETO DE CONSTRUÇÃO: o teto não entra em `view.blocked` (o contorno do
    // prédio não é segredo, e o veto de lá joga fora o anel de visão inteiro,
    // apagando a memória do jogador longe do prédio). O veto do teto é só a
    // grade de células, e é aqui: apaga o que está DENTRO do prédio, inclusive
    // o que o jogador percorreu enquanto o teto estava aberto. Sem esta linha o
    // `explored` que viaja abaixo continuaria desenhando o caminho dele lá
    // dentro depois que ele sai.
    forgetInside(exp, view.roofs)
    memory.vision = view.vision
    memory.plan = fromExplored ? planOfSent(mapaDoRecorte, view.map) : view.plan
    bitsAtLastCut.set(memory, exp.bits.slice())
    memory.tokens = view.map.tokens
    seenPins.set(playerId, { mapId: map.id, pins: view.map.pins, caladas: new Set(view.perguntasCaladas) })
    const seenNow = new Set(view.visibleDoorIds)
    const seq = (memorySeq += 1)
    const doorsSeen = new Map<string, DoorState>()
    for (const w of view.map.walls) {
      if (w.door === null || !seenNow.has(w.id)) continue
      doorsSeen.set(w.id, w.door)
      rememberDoor(memory, w.id, w.door, seq)
    }
    recordTokenMemories(map, view, doorsSeen, seq)
    // PAINEL PISTAS: o pino que sai aqui com o texto foi RECEBIDO. O "só de
    // perto" visto de longe (`longe`) chega vazio: ainda não conta.
    for (const pin of view.map.pins) {
      if (pin.longe !== true) addToSet(pinReceived, pin.id, playerId)
    }
    // Marca que saiu agora foi vista agora (ou já estava lembrada): passa a valer no explorado.
    for (const m of view.map.marcas ?? []) memory.marcas.add(m.id)
    const sent = new Set(view.map.tokens.map((t) => t.id))
    const ownTokens = (ownership[playerId] ?? []).filter((id) => sent.has(id))
    // JOGADOR TRANCA: a marca do ferrolho e da barra entra DEPOIS de lembrar as
    // portas (não vira memória) e só para quem está do lado da tranca.
    const trancas = trancasDe(map)
    // A barra do pino à vista vira lembrança; o pino na névoa sai com a lembrada.
    for (const pinId of view.visiblePinIds) {
      if (trancas.pinosBarrados.has(pinId)) memory.pinosBarrados.add(pinId)
      else memory.pinosBarrados.delete(pinId)
    }
    const recorte = marcarTrancasParaJogador(view, new Set(ownTokens), trancas, memory.pinosBarrados)
    // BATALHA F1: as fichas que este recorte leva são as cartas que a ordem dos turnos pode mostrar a ele.
    fichasDaTela.set(playerId, { mapId: map.id, fichas: recorte.tokens })
    // O PASSO E A TELA DELE: este recorte é o que ele passa a ver, saia pela entrada, pela troca de ficha ou pelo broadcast.
    telaDoJogador.set(playerId, recorte)
    // ENCONTRO MARCADO: a espera DESTE jogador se resolve antes da marca: a que acabou agora não sai marcada.
    const waitEnded = settleWait(playerId, map.id, view)
    const waiting = waitingTokensForPlayer(view, waitingTokenIds())
    // Só fichas que ele JÁ recebe: a lista não conta quem está no escuro.
    const partyTokens = view.map.tokens.filter((t) => isOtherPlayersToken(playerId, t.id)).map((t) => t.id)
    memory.party = partyTokens
    memory.covered = [...view.concealed, ...view.roofs]
    memory.ocultas = view.concealed
    // Sem nome público o campo nem existe: `sceneName: undefined` no JSON sumiria, mas no objeto não.
    const where = sceneName === undefined ? {} : { sceneName }
    const explored = encodeExplorationKept(exp)
    const previous = memory.sentExplored
    // Sala secreta descoberta agora também muda o recorte seguinte.
    const settled = previous !== null && previous.bits === explored.bits && previous.rings === explored.rings && memory.secretRooms.size === discoveredBefore
    memory.sentExplored = { bits: explored.bits, rings: explored.rings }
    // LUGARES: o id desta memória e a lista das que ele ainda tem. Nada da cena
    // vai junto — nem id, nem nome —, só o contador dele.
    // VER PELA PORTA ABERTA: sem ficha no vão o campo nem sai.
    const base: Extract<HostMessage, { type: 'snapshot' }> = {
      type: 'snapshot',
      rev,
      map: recorte,
      vision: view.vision,
      explored,
      ownTokens,
      concealed: view.concealed,
      ...(view.peek === null ? {} : { peek: view.peek }),
      partyTokens,
      ...where,
      place: memory.place,
      places: rememberedPlaces(playerId),
    }
    // MODO BATALHA: o "está em batalha" da cena DELE e o caminho andado que ele pode ver
    // (o dele inteiro; o do colega só de ficha do recorte e nas casas à vista agora).
    if (emBatalha(scene)) {
      base.batalha = true
      const noMestre = options.getCaminhosDaBatalha?.(tableSceneKey(scene)) ?? null
      if (noMestre !== null) {
        base.caminhos = caminhosParaJogador(noMestre, {
          minhas: new Set(ownership[playerId] ?? []),
          visiveis: new Set(recorte.tokens.map((t) => t.id)),
          aVista: (casa) => inAnyRing(view.vision, centroDaCasa(casa, map.grid)),
        })
      }
    }
    // ZONA DE PERIGO: só o que ele enxerga, e o campo só existe quando há algum.
    if (view.hazards.length > 0) base.hazards = view.hazards
    // GATILHO DE ÁREA: só o que o mestre revelou, mesma regra do campo.
    if (view.gatilhos.length > 0) base.gatilhos = view.gatilhos
    // PORTAS POR ATRAVESSAR: só porta que já foi no recorte dele; o campo só existe quando há alguma.
    const porAtravessar = porAtravessarNoFio(view)
    if (porAtravessar.length > 0) base.porAtravessar = porAtravessar
    // MAPA POR ANDARES: o campo só existe quando há outro andar conhecido.
    if (andares !== undefined) base.andares = andares
    // TERRENO ALTO: o piso de baixo visto de cima e as fichas do piso de cima vistas daqui (`lib/terrenoAlto.ts`).
    // Cena sem pisos, ou nada a mostrar: o campo nem sai, e o snapshot fica igual ao de antes.
    const alto = terrenoAltoDoJogador({
      mapaInteiro: mapaDoRecorte,
      playerId,
      ownership,
      raio: tokenRadiusIn(playerId, map),
      loans: loansFor(playerId),
      recorte: view,
      only: { pinAudiences, playerId, secretReveals, discoveredSecretRooms: memory.secretRooms, oneWayExits: oneWay, barras, formas, pastilhas, ownership, companions: companionMarks() },
    })
    // DIA/TARDE/NOITE: o período DESTA cena e a tinta dele. De dia (ou sem período no mestre) o campo nem sai.
    // TEMA DO AMBIENTE: a tinta é a do PISO dele (o tema do piso, senão o do mapa), até de dia.
    const sessao = sessionPeriod()
    const pisoDele = pisoOf(playerId, map)
    const luz = luzParaJogador(map, sessao, pisoDele)
    if (luz !== null) base.luz = luz
    // A vista do piso de baixo leva a tinta DELE quando é outra (cada piso no seu tema); igual, nada a mais sai.
    const luzDeBaixo = alto?.abaixo === undefined ? undefined : luzDoPisoDeBaixo(map, sessao, pisoDele)
    if (alto !== null) base.alto = alto.abaixo === undefined || luzDeBaixo === undefined ? alto : { ...alto, abaixo: { ...alto.abaixo, luz: luzDeBaixo } }
    // CONE PELO VÃO: campo aditivo, só vai quando há cone.
    if (view.glimpses.length > 0) base.glimpses = view.glimpses
    // QUEDA DO ALCANCE (peça D das sombras): o olhar das fichas DELE; sem ficha com anel de olho, o campo nem sai.
    if (view.olhares !== undefined) base.olhares = view.olhares
    // CEGUEIRA: só a posição de quem o olho cego sente; sem onda, o campo nem sai.
    if (view.ondas !== undefined) base.ondas = view.ondas
    // ENCONTRO MARCADO: sem ficha esperando, o campo nem vai: o snapshot sai idêntico ao de antes da feature.
    if (waiting.length > 0) base.waiting = waiting
    // Sem ficha em outra cena o campo nem sai: o snapshot fica igual ao de sempre.
    const snapshot: HostMessage = elsewhere.length > 0 ? { ...base, elsewhere } : base
    return { messages: [snapshot, ...waitEnded, ...roomTextCardsFor(playerId, map.id, view)], settled }
  }

  /**
   * A porta que o jogador espia AGORA nesta cena, ou nada. Prazo vencido apaga
   * o registro. Porta que o mestre marcou sem espiar (`DoorState.semEspiar`) no
   * meio da espiada também: o cone fecha no próximo recorte, e desmarcar não o
   * traz de volta — o jogador pede de novo.
   */
  const peekingFor = (playerId: string, scene: HostScene): ReadonlySet<string> | undefined => {
    const peek = peeks.get(playerId)
    if (peek === undefined) return undefined
    if (now() >= peek.until) {
      peeks.delete(playerId)
      return undefined
    }
    if (peek.sceneKey !== sceneKey(scene)) return undefined
    const wall = scene.map.walls.find((w) => w.id === peek.wallId)
    if (wall !== undefined && wall.door !== null && wall.door.semEspiar === true) {
      peeks.delete(playerId)
      return undefined
    }
    return new Set([peek.wallId])
  }

  /** As entradas da tela que não mudam o mapa (`SentView.session`), em JSON. */
  const sessionKeyFor = (playerId: string, world: HostWorld, scene: HostScene | null): string => {
    const map = scene === null ? null : scene.map
    // DIA/TARDE/NOITE: entra o período DA CENA dele, não o da sessão — a troca não mexe em quem está numa cena interior ou fixa.
    const periodoAqui = sessionPeriod()
    // MODO BATALHA: o `rev` do caminho andado entra — "Zerar caminhos" refaz o recorte de quem está na cena.
    const batalhaAqui = scene !== null && emBatalha(scene)
    const caminhosRev = batalhaAqui ? (options.getCaminhosDaBatalha?.(tableSceneKey(scene))?.rev ?? 0) : null
    // BATALHA F1: quem é da equipe dele entra — a troca de lado refaz as barras de vida sem o mapa mudar.
    const equipe = personagensDaEquipe(playerId, world)
    return JSON.stringify([
      batalhaAqui,
      caminhosRev,
      map === null || periodoAqui === null ? null : periodoDaCena(map, periodoAqui),
      factorFor(playerId),
      equipe === null ? null : [...equipe].sort(),
    ])
  }

  /**
   * A TELA DA ENTRADA vira a última tela da conexão (análise 18/11, 2.2): sem
   * isto, a primeira mudança depois de cada entrada (F5, volta, "É ela")
   * mandava outra tela inteira, com as fotos. `stable: false`: o próximo
   * broadcast recorta de novo, só que já pode mandar `patch`. A medida da tela
   * sai para toda conexão: o `view.patches` chega DEPOIS do `join`.
   */
  const seedSentView = (clientId: string, playerId: string, world: HostWorld, snapshot: SnapshotMessage): void => {
    const scene = sceneFor(playerId, world)
    if (scene === null) return
    sentViews.set(clientId, {
      playerId,
      map: scene.map,
      radius: radiusFor(playerId),
      ownershipRev,
      memory: existingMemory(playerId, scene.map),
      cabines: world.cabines,
      ocupadas: ocupadasKey(playerId, world),
      view: contentOf(snapshot),
      extras: extrasOf(snapshot),
      rev: snapshot.rev,
      snapshotLength: JSON.stringify(snapshot).length,
      stable: false,
      inputs: viewInputsFor(playerId, world, scene),
      session: sessionKeyFor(playerId, world, scene),
    })
  }

  /**
   * A tela deste jogador para esta conexão, lembrando o que foi. `null` = a
   * conexão já tem exatamente esta tela: nada a mandar. Entradas iguais às do
   * último recálculo estável nem recortam de novo — é o jogador parado numa
   * cena onde nada mudou enquanto o mestre arrasta um NPC em outra.
   *
   * O que NÃO sai também protege a névoa: um snapshot de `rev` novo e tela
   * igual diria ao jogador que algo se mexeu onde ele não vê.
   *
   * Quem sabe aplicar (`patchClients`) e já tem uma tela grande
   * (`PATCH_MIN_SNAPSHOT_LENGTH`) recebe só o que mudou nela (`patch`): o
   * passo de um jogador vira as coordenadas de uma ficha, e não o mapa com a
   * foto de todas. Quem não sabe, está saindo da espera ou tem tela pequena
   * recebe o snapshot inteiro.
   *
   * `force`: manda mesmo com a tela igual — a do jogador pode não ser a que o
   * host mandou (ele aplicou algo otimista que o host recusou calado). O
   * `patch` vazio basta: o jogador volta para a última tela recebida.
   */
  const viewIfChanged = (clientId: string, playerId: string, world: HostWorld, force = false): HostMessage[] => {
    const scene = sceneFor(playerId, world)
    const map = scene === null ? null : scene.map
    const radius = radiusFor(playerId)
    const before = map === null ? undefined : existingMemory(playerId, map)
    const last = sentViews.get(clientId)
    const cabines = world.cabines
    const ocupadas = ocupadasKey(playerId, world)
    const inputs = scene === null ? null : viewInputsFor(playerId, world, scene)
    const session = sessionKeyFor(playerId, world, scene)
    const sameInputs =
      last !== undefined &&
      last.playerId === playerId &&
      last.map === map &&
      last.radius === radius &&
      last.ownershipRev === ownershipRev &&
      last.memory === before &&
      last.cabines === cabines &&
      last.ocupadas === ocupadas &&
      (last.inputs === null || inputs === null ? last.inputs === inputs : sameViewInputs(last.inputs, inputs)) &&
      last.session === session
    if (!force && sameInputs && last.stable) return []
    const planBefore = before === undefined ? null : before.plan
    const doorsBefore = before === undefined ? null : doorsKey(before.doors)
    const snapshotMsgs =
      scene === null
        ? null
        : snapshotFor(playerId, scene.map, world, sceneNameForPlayer(scene), floorsFor(playerId, scene, world), elsewhereFor(playerId, world, scene)).messages
    // `snapshotFor` sempre devolve o snapshot como primeiro item (`[snapshot, ...cards]`).
    const snapshot = snapshotMsgs === null ? null : (snapshotMsgs[0] as SnapshotMessage)
    const cards = snapshotMsgs === null ? [] : snapshotMsgs.slice(1)
    const after = map === null ? undefined : existingMemory(playerId, map)
    // O campo do mapa com os mesmos itens volta como o array da tela anterior: o patch o resolve por identidade.
    const fresh = snapshot === null ? null : contentOf(snapshot)
    const view = fresh === null || last === undefined || last.view === null ? fresh : reuseUnchanged(last.view, fresh)
    const extras = snapshot === null ? null : extrasOf(snapshot)
    const out = messageFor(clientId, last, snapshot, view, extras, force)
    const memorySettled =
      after === before && (after === undefined || (planBefore !== null && samePlan(planBefore, after.plan) && doorsKey(after.doors) === doorsBefore))
    // Nada saiu: a conexão continua com a tela (e o `rev`) de antes.
    const sentRev = out === null && last !== undefined ? last.rev : rev
    const snapshotLength = snapshotLengthAfter(clientId, last, out)
    sentViews.set(clientId, {
      playerId,
      map,
      radius,
      ownershipRev,
      memory: after,
      cabines,
      ocupadas,
      view,
      extras,
      rev: sentRev,
      snapshotLength,
      stable: sameInputs && out === null && memorySettled,
      inputs,
      session,
    })
    // O PASSO E A TELA DELE: a mesma tela, com os arrays que não mudaram reaproveitados (as contas do
    // passo guardam cache por eles). Sem cena, a tela é a espera.
    if (view === null) telaDoJogador.delete(playerId)
    else telaDoJogador.set(playerId, view.map)
    return out === null ? cards : [out, ...cards]
  }

  /**
   * Tamanho da tela inteira que a conexão tem depois de `out`. Só o snapshot
   * mede (e só para quem aplica `patch`, o único que usa a medida); patch e
   * nada mantêm a medida da tela inteira de onde partiram.
   */
  const snapshotLengthAfter = (clientId: string, last: SentView | undefined, out: HostMessage | null): number => {
    if (out === null || out.type === 'patch') return last === undefined ? 0 : last.snapshotLength
    if (out.type !== 'snapshot' || !patchClients.has(clientId)) return 0
    return JSON.stringify(out).length
  }

  /** O que sai para a conexão, dada a última tela dela (`last`) e a de agora. `null` = nada. */
  const messageFor = (
    clientId: string,
    last: SentView | undefined,
    snapshot: SnapshotMessage | null,
    view: PlayerViewContent | null,
    extras: string | null,
    force: boolean,
  ): HostMessage | null => {
    const had = last === undefined ? undefined : last.view
    if (snapshot === null || view === null) return had === null ? null : { type: 'lobby.waiting' }
    // Sem tela anterior (primeira vez, ou saindo da espera): só o snapshot serve.
    if (last === undefined || had === undefined || had === null) return snapshot
    // O que o `patch` não leva mudou (batalha, portas por atravessar…): vai inteiro.
    if (last.extras !== extras) return snapshot
    const patch = diffView(had, view)
    // Campo que sumiu do mapa não cabe num patch: vai inteiro.
    if (patch === null) return snapshot
    if (isEmptyViewPatch(patch) && !force) return null
    // Tela pequena vai inteira mesmo para quem aplica patch (PATCH_MIN_SNAPSHOT_LENGTH).
    const wantsPatch = patchClients.has(clientId) && last.snapshotLength >= patchMinSnapshotLength
    return wantsPatch ? { type: 'patch', rev, base: last.rev, ...patch } : snapshot
  }

  /**
   * Manda de novo a tela desta conexão, com `rev` novo: a do jogador não é a
   * que o host acha que ela é. Sem tela guardada sai o snapshot inteiro.
   */
  const resendView = (clientId: string, playerId: string, world: HostWorld): HostResult => {
    rev += 1
    const msgs = viewIfChanged(clientId, playerId, world, true)
    return { outbound: msgs.map((msg) => ({ clientId, msg })) }
  }

  /**
   * A conexão deste jogador recebeu (ou vai receber) algo que muda a tela fora
   * do broadcast — espera, troca de cena, planta apagada — ou a memória dele
   * mudou por fora do recorte. O próximo broadcast manda a tela inteira.
   */
  const forgetSentView = (playerId: string): void => {
    for (const [clientId, sent] of sentViews) if (sent.playerId === playerId) sentViews.delete(clientId)
  }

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

  const clampRadius = (radius: number): number => Math.min(VISION_RADIUS_MAX, Math.max(VISION_RADIUS_MIN, radius))

  /** Fichas que já têm dono, fora `playerId`. */
  const tokensOwnedByOthers = (playerId: string): Set<string> => {
    const taken = new Set<string>()
    for (const [owner, tokens] of Object.entries(ownership)) {
      if (owner !== playerId) for (const tokenId of tokens) taken.add(tokenId)
    }
    return taken
  }

  /**
   * QUEM CHEGA ESCOLHE A FICHA: as fichas livres, iguais para todo jogador sem
   * personagem. Entram as que o mestre marcou "Ficha de jogador" em qualquer
   * cena servida; saem as que já são de alguém — conectado ou fora — e as do
   * assento guardado de quem ainda não voltou. O que pode ir pela rede é o
   * recorte de `claimableTokensForPlayer`: id e nome, nada mais.
   */
  const seatOptionsFor = (world: HostWorld): SeatOption[] => {
    const taken = new Set<string>()
    for (const tokens of Object.values(ownership)) for (const tokenId of tokens) taken.add(tokenId)
    for (const seat of pendingSeats) for (const tokenId of seat.tokenIds) taken.add(tokenId)
    return claimableTokensForPlayer(
      allScenes(world).map((scene) => scene.map),
      taken,
    )
      // Id que o pedido não conseguiria devolver (`seat.claim` tem o teto de id) não é oferecido.
      .filter(({ tokenId }) => tokenId.length <= REQ_ID_MAX_LENGTH)
      .slice(0, SEAT_OPTIONS_MAX)
      // Nome em branco derrubaria a lista inteira no jogador (`parseSeatOptions`).
      .map(({ tokenId, name }) => ({ tokenId, name: name.trim() === '' ? SEAT_OPTION_UNNAMED : clampSeatOptionName(name) }))
  }

  /**
   * `seat.options` para esta conexão, só se a lista mudou desde o último envio
   * a ela. Nada enviado vale lista vazia (o jogador sem lista vê a espera de
   * sempre): mesa sem ficha de jogador marcada não manda nada a ninguém.
   */
  const seatOptionsIfChanged = (clientId: string, world: HostWorld): Outbound[] => {
    const tokens = seatOptionsFor(world)
    const key = JSON.stringify(tokens)
    if ((lastSeatOptionsSent.get(clientId) ?? NO_SEAT_OPTIONS_KEY) === key) return []
    lastSeatOptionsSent.set(clientId, key)
    return [{ clientId, msg: { type: 'seat.options', tokens } }]
  }

  const seatClaimReply = (clientId: string, state: SeatClaimState): HostResult => reply(clientId, { type: 'seat.claim.state', state })

  const findSeatClaim = (requestId: string): { playerId: string; tokenId: string } | undefined => {
    for (const [playerId, claim] of pendingSeatClaims) {
      if (claim.requestId === requestId) return { playerId, tokenId: claim.tokenId }
    }
    return undefined
  }

  /**
   * As fichas do assento de `playerId`: as do mapa e as que a ponte guardou
   * para ele. A emprestada não entra: é do assento do dono.
   */
  const seatTokensOf = (playerId: string, held: HeldTokens | undefined): string[] => [
    ...new Set([...(ownership[playerId] ?? []).filter((tokenId) => loans.get(tokenId)?.borrowerId !== playerId), ...(held?.get(playerId) ?? [])]),
  ]

  /**
   * Encerra os empréstimos das fichas de `ownerId`: cada uma sai de quem a
   * jogava e fica só com o dono. Quem ficou sem ficha nenhuma volta à espera.
   */
  const endLoansOf = (ownerId: string): { outbound: Outbound[]; returned: LoanReturn[] } => {
    const returned: LoanReturn[] = []
    // Por quem jogava: se jogava antes de perder a ficha (para o "volta à espera").
    const wasPlaying = new Map<string, boolean>()
    for (const [tokenId, loan] of loans) {
      if (loan.ownerId !== ownerId) continue
      loans.delete(tokenId)
      const held = ownership[loan.borrowerId]
      if (held === undefined) continue
      if (!wasPlaying.has(loan.borrowerId)) wasPlaying.set(loan.borrowerId, held.length > 0)
      ownership[loan.borrowerId] = held.filter((t) => t !== tokenId)
      returned.push({ ownerId, borrowerId: loan.borrowerId, tokenId })
    }
    // Troca de posse: nenhuma tela sai do cache (`SentView.ownershipRev`).
    if (returned.length > 0) ownershipRev += 1
    const outbound = [...wasPlaying].flatMap(([borrowerId, playing]) => waitingIfLostLast(borrowerId, playing))
    return { outbound, returned }
  }

  /** `loansReturned` só quando algo voltou: o integrador só refaz o mapa de todos quando precisa. */
  const loansReturnedField = (returned: LoanReturn[]): { loansReturned?: LoanReturn[] } => (returned.length === 0 ? {} : { loansReturned: returned })

  /** Nomes (sem repetir) de `playerIds`, na ordem; quem já saiu da lista não conta. */
  const namesOf = (playerIds: readonly string[]): string[] => [
    ...new Set(playerIds.flatMap((playerId) => {
      const name = players.get(playerId)?.name
      return name === undefined ? [] : [name]
    })),
  ]

  /** Quem ocupa assento na mesa gravada: os jogadores com ficha, na ordem em que entraram. */
  const seatedPlayers = (held: HeldTokens | undefined): PlayerRecord[] =>
    [...players.values()].sort((a, b) => a.joinedAt - b.joinedAt).filter((p) => seatTokensOf(p.playerId, held).length > 0)

  /**
   * O nome com que o jogador é gravado. Quem retomou grava com o nome do
   * assento, não com o "Ana (2)" que a sala lhe deu: na próxima retomada,
   * digitar "Ana" ainda o reencontra.
   */
  const seatNameOf = (p: PlayerRecord): string => claimedSeats.get(p.playerId)?.seat.name ?? keptNameOf(p)

  /**
   * O nome com que o que é DELE fica guardado (notas, assento). Com conta, o
   * da conta: a "Ana (2)" que a sala lhe deu, ao lado de uma Ana sem conta,
   * guardaria as notas num nome que a conta nunca reencontra.
   */
  const keptNameOf = (p: PlayerRecord): string => p.conta?.nome ?? p.name

  const buildSavedSeats = (held: HeldTokens | undefined): SavedSeat[] => {
    const seats: SavedSeat[] = []
    const owned = new Set<string>()
    const seated = new Set<string>()
    for (const p of seatedPlayers(held)) {
      const tokenIds = seatTokensOf(p.playerId, held)
      for (const tokenId of tokenIds) owned.add(tokenId)
      const name = seatNameOf(p)
      seated.add(normalizeName(name))
      seats.push({ name, tokenIds: [...tokenIds], visionRadius: visionOverrides.get(p.playerId) ?? null, sceneKey: currentScene.get(p.playerId) ?? null })
    }
    // Quem ainda não voltou continua na mesa, menos as fichas que o mestre já deu a outro.
    for (const seat of pendingSeats) {
      if (seated.has(normalizeName(seat.name))) continue
      const tokenIds = seat.tokenIds.filter((tokenId) => !owned.has(tokenId))
      if (tokenIds.length > 0) seats.push({ ...seat, tokenIds })
    }
    return seats
  }

  /**
   * Retomar a mesa: devolve a `playerId` o mapa explorado de cada cena do
   * assento, na ordem gravada (da usada há mais tempo à mais recente), até o
   * teto de cenas — mais as cenas de `withSeatTokens` (onde estão as fichas
   * devolvidas), que nunca ficam de fora, como em `memoryFor`. Cena com fio
   * torto fica de fora; as outras voltam. Devolve os ids das cenas restauradas.
   */
  const restoreMemories = (playerId: string, exploration: SavedSeatExploration, withSeatTokens: ReadonlySet<string>): string[] => {
    const byScene = memories.get(playerId) ?? new Map<string, PlayerMemory>()
    const restored: string[] = []
    const firstNewest = exploration.scenes.length - MAX_SCENE_MEMORIES_PER_PLAYER
    const kept = exploration.scenes.filter((scene, index) => index >= firstNewest || withSeatTokens.has(scene.mapId))
    for (const scene of kept) {
      const memory = restoredMemoryOf(scene)
      if (memory === null) continue
      byScene.delete(scene.mapId)
      byScene.set(scene.mapId, { ...memory, place: nextPlaceId(playerId) })
      restored.push(scene.mapId)
    }
    if (byScene.size > 0) memories.set(playerId, byScene)
    return restored
  }

  /**
   * Retomar a mesa: quem entra (sem resume) com o nome de um assento guardado
   * reencontra as fichas dele — só as que ainda existem em alguma cena e não
   * têm outro dono —, o raio, a cena e o mapa explorado. Sem nenhuma ficha que sobre, o assento
   * continua esperando e a pessoa entra sem personagem, como hoje.
   *
   * `typedName` é o nome DIGITADO, antes do `uniqueName`: depois de um
   * "Desfazer", quem pegou o assento por engano continua na sala com o nome,
   * e a Ana de verdade entra "Ana (2)" — o assento continua sendo dela.
   */
  const reclaimSeat = (record: PlayerRecord, typedName: string, world: HostWorld): ReclaimedSeat | undefined => {
    const wanted = normalizeName(typedName)
    const index = pendingSeats.findIndex((seat) => normalizeName(seat.name) === wanted)
    if (index < 0) return undefined
    const seat = pendingSeats[index]
    const inWorld = new Set(allScenes(world).flatMap((scene) => scene.map.tokens.map((token) => token.id)))
    const taken = tokensOwnedByOthers(record.playerId)
    const given = seat.tokenIds.filter((tokenId) => inWorld.has(tokenId) && !taken.has(tokenId))
    if (given.length === 0) return undefined
    pendingSeats.splice(index, 1)
    const exploration = pendingExploration.get(wanted)
    pendingExploration.delete(wanted)
    const withSeatTokens = new Set(allScenes(world).filter((scene) => scene.map.tokens.some((token) => given.includes(token.id))).map(sceneKey))
    const restoredMapIds = exploration === undefined ? [] : restoreMemories(record.playerId, exploration, withSeatTokens)
    claimedSeats.set(record.playerId, { seat, given, exploration, restoredMapIds })
    ownership[record.playerId] = [...new Set([...(ownership[record.playerId] ?? []), ...given])]
    if (seat.visionRadius !== null) visionOverrides.set(record.playerId, clampRadius(seat.visionRadius))
    // Só desempate: `sceneFor` ignora a chave se ele não tiver ficha naquela cena.
    if (seat.sceneKey !== null) currentScene.set(record.playerId, seat.sceneKey)
    // O nome GUARDADO: o mestre lê "Ana voltou", não o "ana" que ela digitou agora.
    return { playerId: record.playerId, name: seat.name, tokenIds: given }
  }

  /**
   * MINHAS NOTAS: as guardadas com este nome (o DIGITADO, como o assento da
   * mesa retomada) passam a ser de quem entrou. Quem já tem notas fica com as dele.
   */
  const claimMyNotes = (playerId: string, typedName: string): void => {
    const key = normalizeName(typedName)
    const parked = parkedMyNotes.get(key)
    if (parked === undefined || myNotes.has(playerId)) return
    parkedMyNotes.delete(key)
    myNotes.set(playerId, parked.notes)
  }

  /**
   * Quem sai da lista deixa as notas guardadas pelo nome — voltando com ele, as
   * reencontra; nenhum outro jogador as herda. Já havendo notas guardadas com
   * o nome, ficam as que já estavam.
   */
  const parkMyNotes = (playerId: string): void => {
    const notes = myNotes.get(playerId)
    const record = players.get(playerId)
    myNotes.delete(playerId)
    lastMyNotesAt.delete(playerId)
    if (notes === undefined || notes.length === 0 || record === undefined) return
    const kept = keptNameOf(record)
    const key = normalizeName(kept)
    if (!parkedMyNotes.has(key)) parkedMyNotes.set(key, { name: kept, notes })
  }

  /**
   * MINHAS NOTAS: a lista inteira, de todos os mapas, só a quem as escreveu. O
   * host não confere ponto nem mapa — a nota é do jogador e só volta a ele —,
   * só a forma e os tetos (`parsePersonalNoteList`) e o ritmo: dentro do
   * intervalo a lista não é guardada e a tela ouve `too_soon` para mandar de novo.
   */
  function handleMyNotesSet(clientId: string, msg: MyNotesSetMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const at = now()
    const last = lastMyNotesAt.get(playerId)
    if (last !== undefined && at - last < MY_NOTES_MIN_INTERVAL_MS) return reply(clientId, { type: 'mynotes.rejected', reason: 'too_soon' })
    lastMyNotesAt.set(playerId, at)
    myNotes.set(playerId, msg.notes.slice(0, MY_NOTES_MAX).map((note) => ({ ...note })))
    return { outbound: [], myNotesChanged: true }
  }

  /**
   * O que a conexão de quem entra, volta (resume) ou passa a ser outra pessoa
   * ("É ela") recebe logo depois do `welcome`: o mapa (ou a espera), o caderno
   * e as pistas dele, os cartões que vêm com o mapa, o recado só para ele que
   * ficou guardado, a pausa da cena e o alarme.
   */
  const entryOutbound = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    // ENCONTRO MARCADO: quem chama lê `waitsEndedInViews` depois (a espera acabou no recorte da volta).
    waitsEndedInViews = false
    const waiting: HostMessage[] = [{ type: 'lobby.waiting' }]
    // `next`: o snapshot (ou a espera); `cards`: os cartões que vêm atrás dele (texto da Sala, recado da cena).
    const [next, ...cards] = statusOf(playerId) === 'playing' ? viewFor(playerId, world, 'always') : waiting
    const outbound: Outbound[] = []
    // Retomada de quem está no Volto já: a tela sabe que está fora ANTES de o mapa chegar.
    if (awayPlayers.has(playerId)) outbound.push({ clientId, msg: awayMessage(playerId) })
    // TESTE SECRETO: o pedido que ficou aberto volta logo depois do mapa.
    if (next !== undefined) outbound.push(...withPendingSecretChecks(playerId, clientId, next))
    if (next !== undefined && next.type === 'snapshot') seedSentView(clientId, playerId, world, next)
    else sentViews.delete(clientId)
    // O caderno vem antes do cartão: o cliente já tem o recado guardado quando o cartão reabre.
    const book = notebooks.get(playerId) ?? []
    if (book.length > 0) outbound.push({ clientId, msg: notebookMessage(book, takeUnseenLetters(playerId, book)) })
    // MINHAS PISTAS: é o que faz a pista sobreviver a recarregar a página. Só a entrada, nunca a `source`.
    const clues = cluebooks.get(playerId) ?? []
    if (clues.length > 0) outbound.push({ clientId, msg: { type: 'clues.book', clues: clues.map((item) => ({ ...item.entry })) } })
    // COLEÇÃO DE PISTAS: depois do caderno, para a casa cheia já achar a pista que reabre.
    const colecoes = colecoesMessage(playerId)
    if (colecoes !== null) outbound.push({ clientId, msg: colecoes })
    // MINHAS NOTAS: é o que faz a nota sobreviver a recarregar a página e à sessão seguinte. Como as pistas,
    // só sai com nota; a tela que mudou a lista fora do ar a manda de novo depois do `welcome`.
    const notes = myNotes.get(playerId) ?? []
    if (notes.length > 0) outbound.push({ clientId, msg: { type: 'mynotes.book', notes: notes.map((note) => ({ ...note })) } })
    // FORA DO AR: a fila sai uma vez só, por último (é o cartão por cima). O
    // recado da cena que já está nela não abre um segundo cartão.
    const away = awayNotes.get(playerId) ?? []
    awayNotes.delete(playerId)
    const awayIds = new Set(away.map((entry) => entry.id))
    for (const msg of cards) {
      if (msg.type === 'scene.note' && awayIds.has(msg.id)) continue
      outbound.push({ clientId, msg })
    }
    if (away.length > 0) outbound.push({ clientId, msg: { type: 'notes.away', notes: away.map((entry) => ({ ...entry })) } })
    // ENCONTRO MARCADO: recarregou a página esperando — a espera volta com o que falta.
    const wait = waits.get(playerId)
    if (wait !== undefined) outbound.push({ clientId, msg: waitStateOf(wait) })
    // Conexão nova começa sem marca nenhuma na tela: a lista dele sai de novo, depois do mapa.
    sentDestinations.delete(playerId)
    pruneDestinations(world)
    outbound.push(...destinationUpdateFor(clientId, playerId, world))
    // Quem volta de uma queda recebe o recado só para ele que o mestre mandou enquanto ele estava fora.
    outbound.push(...pendingNoteFor(clientId, playerId, next))
    // Sem personagem: as fichas livres logo atrás da espera, para escolher uma.
    if (statusOf(playerId) !== 'playing') outbound.push(...seatOptionsIfChanged(clientId, world))
    // Depois do mapa: quem entra (ou volta) numa cena pausada já chega lendo o aviso.
    outbound.push(...pausedUpdate(clientId, playerId, world))
    // Quem volta (resume) para uma cena com alarme o recebe de novo, depois do mapa.
    outbound.push(...syncAlarms(world))
    // CHAT: o `welcome` começa as duas listas vazias no jogador; só sai a
    // história que tem linha, e só a quem joga com ficha: o global e o da
    // cena dele (só o que mudou). Quem aguarda não recebe nenhum dos dois.
    chatSceneSent.delete(clientId)
    chatGlobalSent.delete(clientId)
    outbound.push(...chatGlobalUpdate(clientId, playerId))
    outbound.push(...chatSceneUpdate(clientId, playerId, world))
    // FICHA DE PERSONAGEM: a conexão nova não tem nada; numa aventura, o sistema e os personagens dele saem inteiros.
    personagensEnviados.delete(clientId)
    outbound.push(...personagensUpdate(clientId, playerId, world))
    // LINHA 6: as criadas que as fichas dele nomeiam, se houver (o `welcome` zera a lista dele).
    criadasEnviadas.delete(clientId)
    outbound.push(...criadasUpdate(clientId, playerId, world))
    // BATALHA F1: a conexão nova não tem faixa. Numa cena em batalha, os aliados e
    // o recorte da ordem saem já, depois do mapa (as cartas são fichas dele).
    outbound.push(...batalhaNoHost.entrou(conexaoNaBatalha(clientId, playerId, world), world.rpg))
    outbound.push(...batalhaDBTNoHost.entrou(conexaoNaBatalhaDBT(clientId, playerId, world), world.rpg))
    // DANÇA: no convite, o convite de novo; no meio da música, a aba nova perdeu a música e sai.
    outbound.push(...dancaNoHost.entrou(playerId))
    // FOGO: no convite, o convite de novo; no meio do jogo, a aba nova perdeu a partida e sai.
    outbound.push(...fogoNoHost.entrou(playerId))
    // BOLHA: igual ao fogo.
    outbound.push(...bolhaNoHost.entrou(playerId))
    // ALAVANCA: no convite, o convite de novo; no meio da rodada, a aba nova assiste à ponte.
    outbound.push(...alavancaNoHost.entrou(playerId))
    // PESCA: no convite, o convite de novo; no meio da pesca, a aba nova perdeu o jogo e sai.
    outbound.push(...pescaNoHost.entrou(playerId))
    // TIRO: o convite de novo, com as tentativas que já gastou; no meio da rodada, a aba nova perdeu a rodada.
    outbound.push(...tiroNoHost.entrou(playerId))
    // JOGOS DE MESA: o convite e a partida (de lugar ou assistindo) de novo; a partida esperou a volta.
    outbound.push(...jogoDeMesaNoHost.entrou(playerId))
    // PUZZLES: recarregou a página dentro de um puzzle: volta para dentro, com a vista de agora.
    outbound.push(...puzzleNaVolta(clientId, playerId, world))
    return outbound
  }

  function handleJoin(clientId: string, msg: JoinMessage, world: HostWorld): HostResult {
    // Uma conexão é jogador OU tela da mesa, nunca as duas: a tela que mandasse
    // um `join` de jogador ganharia ficha e memória.
    if (byClient.has(clientId) || tableClients.has(clientId)) return reply(clientId, { type: 'error', reason: 'already_joined' })
    if (msg.role === 'table') return handleTableJoin(clientId, msg, world)
    if (msg.code !== options.code) return reply(clientId, { type: 'error', reason: 'bad_code' })
    // CONTAS: PIN, aparelho e o bilhete do Lobby só valem conferidos pela ponte (`joinWithAccount`).
    // Chegando aqui, ninguém conferiu: nunca viram entrada só pelo nome.
    if (msg.pin !== undefined || msg.device !== undefined || msg.ticket !== undefined) return reply(clientId, { type: 'account.refused', reason: 'unavailable' })

    const resumed = msg.resume === undefined ? undefined : [...players.values()].find((p) => p.resumeToken === msg.resume)
    const contas = options.contas?.()
    // SÓ COM CONTA: quem já está na sala (resume) segue; quem chega só com o nome, não.
    if (resumed === undefined && contas?.soComConta === true) return reply(clientId, { type: 'error', reason: 'account_required' })
    // O nome de uma conta, digitado sem ela: entra, mas o assento e as notas guardadas são da conta.
    const typedKey = normalizeName(msg.name)
    const nameOfAccount = contas?.nomes.some((nome) => normalizeName(nome) === typedKey) === true
    // Quem está FORA com o mesmo nome (mesmo esqueleto: `normalizeName`):
    // talvez seja a mesma pessoa, noutro aparelho. Só o mestre decide; até lá entra
    // como pessoa nova ("Ana (2)"), sem nada da Ana. A Ana da CONTA volta pela conta, não por aqui.
    const lookalike =
      resumed === undefined ? [...players.values()].find((p) => p.clientId === null && p.conta === undefined && normalizeName(p.name) === typedKey) : undefined
    const record: PlayerRecord = resumed ?? {
      playerId: randomId(),
      name: msg.name,
      resumeToken: randomId(),
      clientId: null,
      joinedAt: now(),
      disconnectedAt: null,
    }
    const { replaced, replacedOut } = attachConnection(record, clientId, msg.name)
    // Voltou pelo resume: a ficha que o mestre emprestou enquanto ele estava fora volta para ele.
    const loanBack = resumed === undefined ? { outbound: [], returned: [] } : endLoansOf(record.playerId)
    // Antes do `next`: quem reencontra a ficha já entra jogando, sem passar pela espera.
    const reclaimed = resumed === undefined && !nameOfAccount ? reclaimSeat(record, msg.name, world) : undefined
    // Quem reencontrou o assento da mesa guardada já é a Ana daquela mesa: a
    // "Ana" que está fora nesta sessão é outra pessoa (o mestre desfez a
    // retomada dela), e juntar as duas pelo "Ana voltou?" daria a ficha da Ana
    // a quem o mestre acabou de dizer que não é ela.
    const returnOf = reclaimed === undefined ? lookalike : undefined
    if (returnOf !== undefined) pendingReturns.set(record.playerId, returnOf.playerId)
    // MINHAS NOTAS: quem entra (sem resume) com o nome de notas guardadas as recebe de volta.
    if (resumed === undefined && !nameOfAccount) claimMyNotes(record.playerId, msg.name)
    // MUNDO DO LIVRO: as fichas ligadas ao nome digitado (D1: só sem conta). Antes do `welcome`, como a conta:
    // quem ganha ficha já entra jogando. Quem reencontrou a mesa guardada já tem as fichas dela.
    const named = resumed === undefined && !nameOfAccount && reclaimed === undefined ? giveNamedTokens(record.playerId, msg.name, world) : undefined
    const fichasPeloNome: FichasPeloNome | undefined =
      named === undefined || (named.tokenIds.length === 0 && named.jaComOutro.length === 0 && named.semToken.length === 0)
        ? undefined
        : { playerId: record.playerId, nome: msg.name, tokenIds: named.tokenIds, jaComOutro: named.jaComOutro, semToken: named.semToken }

    const entry = welcomeAndEntry(clientId, record, world)
    return {
      outbound: [...entry, ...replacedOut, ...loanBack.outbound, ...(named?.outbound ?? [])],
      ...(fichasPeloNome === undefined ? {} : { fichasPeloNome }),
      // ENCONTRO MARCADO: a espera acabou no recorte da volta (o prazo passou enquanto ele estava fora): a marca sai dos colegas também.
      ...(waitsEndedInViews ? { waitsChanged: true as const } : {}),
      ...loansReturnedField(loanBack.returned),
      ...(replaced === null ? {} : { replacedClientId: replaced }),
      ...(returnOf === undefined ? {} : { returnCandidate: { playerId: record.playerId, previousId: returnOf.playerId, name: returnOf.name } }),
      ...(reclaimed === undefined ? {} : { reclaimed }),
    }
  }

  /**
   * Liga `record` à conexão nova. Reassumir derruba o vínculo com a conexão
   * antiga, se ainda existir: é a aba velha do mesmo aparelho (ou, com conta,
   * o outro aparelho). Ela fica sabendo e para, em vez de voltar pelo resume
   * e tomar a sessão de volta (cabo de guerra entre as abas).
   */
  const attachConnection = (record: PlayerRecord, clientId: string, wantedName: string): { replaced: string | null; replacedOut: Outbound[] } => {
    const replaced = record.clientId
    const replacedOut: Outbound[] = []
    if (replaced !== null) {
      byClient.delete(replaced)
      pausedSent.delete(replaced)
      chatSceneSent.delete(replaced)
      chatGlobalSent.delete(replaced)
      lastPartySent.delete(replaced)
      lastSeatOptionsSent.delete(replaced)
      // Conexão antiga não fica com estado de patch de uma sessão que não é mais dela.
      patchClients.delete(replaced)
      replacedOut.push({ clientId: replaced, msg: { type: 'session.replaced' } })
    }
    record.clientId = clientId
    record.disconnectedAt = null
    record.name = uniqueName(wantedName, record.playerId)
    players.set(record.playerId, record)
    byClient.set(clientId, record.playerId)
    // Voltou: a pergunta "voltou?" que alguém provocou com o nome dele já não vale.
    for (const [candidate, previous] of pendingReturns) {
      if (previous === record.playerId) pendingReturns.delete(candidate)
    }
    return { replaced, replacedOut }
  }

  /** O `welcome` e tudo o que a conexão que (re)entra recebe logo atrás dele. */
  const welcomeAndEntry = (clientId: string, record: PlayerRecord, world: HostWorld): Outbound[] => {
    // `name` é o nome já passado por `uniqueName`: é assim que o jogador
    // descobre que entrou como "Ana (2)" em vez da "Ana" que digitou.
    const welcome: HostMessage = { type: 'welcome', playerId: record.playerId, resumeToken: record.resumeToken, name: record.name }
    // Conexão nova começa sem tela: o que a antiga recebeu não vale para ela.
    forgetSentView(record.playerId)
    // A aba que (re)entra não tem cartão nenhum: com mapa na tela, o teste
    // secreto que ainda espera a resposta DELE chega de novo, depois do mapa.
    lostSecretCheckCard.add(record.playerId)
    return [{ clientId, msg: welcome }, ...entryOutbound(clientId, record.playerId, world)]
  }

  /**
   * CONTAS: as fichas (tokens) dos personagens que o mestre deu à conta, em
   * qualquer cena — só as que ninguém segura (dono, empréstimo ou ajudante de
   * outro jogador). Quem pedia uma delas ao mestre lê que ela não está mais livre.
   */
  const giveAccountTokens = (playerId: string, contaId: string, world: HostWorld): CharacterTokensGiven => {
    const daConta = (world.rpg?.personagens ?? []).filter((personagem) => personagem.dono === contaId)
    return giveCharacterTokens(playerId, daConta, world)
  }

  /**
   * MUNDO DO LIVRO (M1): quem entra SEM conta com um nome ligado a fichas
   * (`personagensDoNome`: ligadas pelo nome e sem conta, D1) recebe os tokens
   * delas, como a conta. Nome é fraco por natureza (qualquer um digita
   * "beto"): por isso só vale quando a sala não exige conta, e o mestre vê o
   * aviso de quem recebeu e do que ficou com outro.
   */
  const giveNamedTokens = (playerId: string, typedName: string, world: HostWorld): CharacterTokensGiven => {
    const doNome = personagensDoNome(world.rpg?.personagens ?? [], typedName)
    return giveCharacterTokens(playerId, doNome, world)
  }

  /**
   * As fichas (tokens) desses personagens, em qualquer cena — só as que
   * ninguém segura (dono, empréstimo ou ajudante de outro jogador); as que
   * outro segura voltam em `jaComOutro`, e o personagem sem token em cena
   * nenhuma, em `semToken` (D2: nada é criado sozinho). Quem pedia uma delas
   * ao mestre lê que ela não está mais livre.
   */
  const giveCharacterTokens = (playerId: string, personagens: readonly Personagem[], world: HostWorld): CharacterTokensGiven => {
    if (personagens.length === 0) return { tokenIds: [], jaComOutro: [], semToken: [], outbound: [] }
    const ids = new Set(personagens.map((personagem) => personagem.id))
    const taken = tokensOwnedByOthers(playerId)
    for (const [tokenId, loan] of helperLoans) if (loan.playerId !== playerId) taken.add(tokenId)
    const mine = ownership[playerId] ?? []
    const dosPersonagens = allScenes(world)
      .flatMap((scene) => scene.map.tokens)
      .filter((token) => token.characterId !== null && ids.has(token.characterId))
    const comToken = new Set(dosPersonagens.map((token) => token.characterId))
    const semToken = personagens.filter((personagem) => !comToken.has(personagem.id)).map((personagem) => ({ personagemId: personagem.id, nome: personagem.nome }))
    const jaComOutro = dosPersonagens.filter((token) => taken.has(token.id)).map((token) => token.id)
    const tokenIds = dosPersonagens.filter((token) => !taken.has(token.id) && !mine.includes(token.id)).map((token) => token.id)
    if (tokenIds.length === 0) return { tokenIds, jaComOutro, semToken, outbound: [] }
    // Troca de posse: nenhuma tela sai do cache (`SentView.ownershipRev`).
    ownershipRev += 1
    ownership[playerId] = [...mine, ...tokenIds]
    const outbound: Outbound[] = []
    for (const [claimant, claim] of pendingSeatClaims) {
      if (claimant !== playerId && !tokenIds.includes(claim.tokenId)) continue
      pendingSeatClaims.delete(claimant)
      const claimantClient = claimant === playerId ? null : (players.get(claimant)?.clientId ?? null) // null = ele mesmo, ou caiu
      if (claimantClient !== null) outbound.push({ clientId: claimantClient, msg: { type: 'seat.claim.state', state: 'unavailable' } })
    }
    return { tokenIds, jaComOutro, semToken, outbound }
  }

  function handleAccountJoin(clientId: string, entrada: EntradaComConta, world: HostWorld): HostResult {
    if (byClient.has(clientId) || tableClients.has(clientId)) return reply(clientId, { type: 'error', reason: 'already_joined' })
    if (entrada.code !== options.code) return reply(clientId, { type: 'error', reason: 'bad_code' })
    const conta: ContaNaSala = { id: entrada.conta.id, nome: entrada.conta.nome }
    // A conta já na sala (caída ou noutro aparelho) volta a ser o MESMO jogador, como pelo resume.
    const existing = [...players.values()].find((p) => p.conta?.id === conta.id)
    const record: PlayerRecord = existing ?? {
      playerId: randomId(),
      name: conta.nome,
      resumeToken: randomId(),
      clientId: null,
      joinedAt: now(),
      disconnectedAt: null,
      conta,
    }
    const { replaced, replacedOut } = attachConnection(record, clientId, conta.nome)
    const loanBack = existing === undefined ? { outbound: [], returned: [] } : endLoansOf(record.playerId)
    // Pelo nome DA CONTA, não pelo digitado: é ela que prova quem é a Ana da mesa guardada.
    const reclaimed = existing === undefined ? reclaimSeat(record, conta.nome, world) : undefined
    if (existing === undefined) claimMyNotes(record.playerId, conta.nome)
    // Antes do `welcome`: quem ganha ficha já entra jogando, sem passar pela espera.
    const given = giveAccountTokens(record.playerId, conta.id, world)
    const entry = welcomeAndEntry(clientId, record, world)
    return {
      outbound: [...entry, ...replacedOut, ...loanBack.outbound, ...given.outbound],
      ...(waitsEndedInViews ? { waitsChanged: true as const } : {}),
      ...loansReturnedField(loanBack.returned),
      ...(replaced === null ? {} : { replacedClientId: replaced }),
      ...(reclaimed === undefined ? {} : { reclaimed }),
      contaEntrou: { playerId: record.playerId, nome: conta.nome, tokenIds: given.tokenIds, ...(given.semToken.length === 0 ? {} : { semToken: given.semToken }) },
    }
  }

  /**
   * Esquece tudo do jogador: kick, Dispensar, "Passar para…", a "Ana (2)" que
   * virou Ana. Fora do kick não mexe em conexão (quem chama cuida de
   * `byClient`); no kick saem também o recorte e os tetos da tela dele.
   */
  function forgetPlayer(playerId: string, motivo: Exclude<MotivoDoEsquecer, 'queda'>): void {
    // Antes de apagar o registro: é pelo nome dele que as notas ficam guardadas.
    parkMyNotes(playerId)
    players.delete(playerId) // invalida o resumeToken
    delete ownership[playerId]
    // Todo Map/Set por playerId cuja vida acaba neste motivo (`registrar`). Entre
    // eles: o Volto já (o id não volta a existir); a disputa na porta (o ferrolho
    // e a barra que ele deixou ficam: são coisas do mundo, não da conexão); o
    // ritmo do chat (o que ele disse fica na história); o assento (quem foi
    // expulso entraria de novo com o mesmo nome e levaria a ficha); a pergunta
    // "voltou?" que ele provocou.
    porJogador.esquecer(playerId, motivo)
    // Esquecido, o ajudante volta ao mestre na hora (sem recado: não há a quem mandar).
    for (const [tokenId, loan] of [...helperLoans]) if (loan.playerId === playerId) helperLoans.delete(tokenId)
    forgetTravelsOf(playerId)
    forgetPointActionsOf(playerId)
    forgetTradesOf(playerId)
    // O bilhete PARA o esquecido não tem mais a quem chegar; o que ele mandou segue com o mestre.
    for (const [letterId, letter] of [...pendingLetters]) if (letter.toPlayerId === playerId) pendingLetters.delete(letterId)
    if (waits.delete(playerId)) viewEpoch += 1
    for (const chosen of pinAudiences.values()) chosen.delete(playerId)
    for (const sets of [pinReceived, pinRead]) {
      for (const [pinId, who] of sets) {
        who.delete(playerId)
        if (who.size === 0) sets.delete(pinId)
      }
    }
    cenarios.esquecer(playerId)
    for (const [itemId, chosen] of secretReveals) {
      chosen.delete(playerId)
      if (chosen.size === 0) secretReveals.delete(itemId)
    }
    for (const check of secretChecks.values()) {
      check.asked.delete(playerId)
      check.answers.delete(playerId)
    }
    dropPlanGrants(playerId, null)
    // A pergunta "voltou?" que outro provocou apontando para ele também morre.
    for (const [candidate, previous] of pendingReturns) {
      if (previous === playerId) pendingReturns.delete(candidate)
    }
    // Dono esquecido: a ficha fica com quem a joga, sem empréstimo. Quem a
    // jogava esquecido: a posse dele já saiu acima, e a ficha fica com o dono.
    for (const [tokenId, loan] of loans) {
      if (loan.ownerId === playerId || loan.borrowerId === playerId) loans.delete(tokenId)
    }
  }

  /** A pergunta "voltou?" ainda faz sentido: os dois existem, quem entrou está conectado e a Ana continua fora. */
  function returnStillValid(playerId: string, previousId: string): boolean {
    if (pendingReturns.get(playerId) !== previousId) return false
    const current = players.get(playerId)
    const previous = players.get(previousId)
    return current !== undefined && current.clientId !== null && previous !== undefined && previous.clientId === null
  }

  /**
   * Junta `from` (quem entrou agora) na Ana `into`: a Ana fica com as fichas
   * dos dois, as cenas que só `from` tinha visto e, sem raio próprio, o dele.
   */
  function mergeInto(into: string, from: string): void {
    const owned = ownership[into] ?? []
    ownership[into] = [...owned, ...(ownership[from] ?? []).filter((id) => !owned.includes(id))]
    // AJUDANTE CONTRATADO: o acordo acompanha a ficha que passou à Ana.
    for (const loan of helperLoans.values()) if (loan.playerId === from) loan.playerId = into
    // A ficha que `from` jogava emprestada passa a ser jogada pela Ana; se era da própria Ana, deixa de ser empréstimo.
    for (const [tokenId, loan] of loans) {
      if (loan.borrowerId !== from) continue
      if (loan.ownerId === into) loans.delete(tokenId)
      else loan.borrowerId = into
    }
    const target = memories.get(into) ?? new Map<string, PlayerMemory>()
    for (const [key, memory] of memories.get(from) ?? []) {
      if (!target.has(key)) target.set(key, memory)
    }
    if (target.size > 0) memories.set(into, target)
    const radius = visionOverrides.get(from)
    if (!visionOverrides.has(into) && radius !== undefined) visionOverrides.set(into, radius)
    // MINHAS NOTAS: a Ana fica com as dela e as que `from` escreveu enquanto era "Ana (2)".
    const kept = myNotes.get(into) ?? []
    const keptIds = new Set(kept.map((note) => note.id))
    const merged = [...kept, ...(myNotes.get(from) ?? []).filter((note) => !keptIds.has(note.id))].slice(-MY_NOTES_MAX)
    myNotes.delete(from)
    if (merged.length > 0) myNotes.set(into, merged)
  }

  /**
   * "Passar fichas e mapa a…": `heirId` soma o que `fromId` lembra de cada
   * cena. Cena que só `fromId` conhecia chega com lugar novo DE `heirId`
   * (`place` é contador de cada jogador) e antes das de `heirId` na ordem de
   * uso, para o teto esquecer primeiro o que ele nunca viu. Cena dos dois com
   * a mesma planta soma células, portas e cômodos; planta diferente fica a de
   * `heirId`. `restored` faz o primeiro uso tirar o que hoje é zona oculta ou
   * sala secreta, como na mesa retomada.
   */
  function inheritPlayerMemories(heirId: string, fromId: string): void {
    const inherited = memories.get(fromId)
    if (inherited === undefined) return
    const own = memories.get(heirId) ?? new Map<string, PlayerMemory>()
    const merged = new Map<string, PlayerMemory>()
    for (const [mapId, memory] of inherited) {
      const mine = own.get(mapId)
      if (mine === undefined) {
        merged.set(mapId, { ...memory, vision: [], seenRooms: new Set(memory.seenRooms), restored: true, place: nextPlaceId(heirId) })
        continue
      }
      if (mine.key !== memory.key) continue
      inheritMemory(mine, memory, [])
      for (const room of memory.seenRooms) mine.seenRooms.add(room)
      mine.restored = true
    }
    for (const [mapId, memory] of own) merged.set(mapId, memory)
    memories.set(heirId, merged)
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

  /**
   * CLICAR PARA ANDAR: o trecho da ficha até (`to.x`, `to.y`) fica todo no que
   * o jogador conhece — a visão e a memória do último snapshot dele, fora das
   * zonas ocultas que ele recebeu. Sem snapshot ainda, ele não conhece nada.
   */
  function caminhadaNoConhecido(playerId: string, map: MapData, tokenId: string, to: { x: number; y: number }): boolean {
    const memory = existingMemory(playerId, map)
    const token = map.tokens.find((t) => t.id === tokenId)
    if (memory === undefined || token === undefined) return false
    return trechoNoConhecido(map, token, to, { explored: memory.exp, vision: memory.vision, concealed: memory.ocultas ?? memory.covered })
  }

  /**
   * MODO BATALHA (regra de 27/10, esbarrar REVELA E AVISA): o passo andou
   * menos do que andaria só com as paredes que o jogador conhece (a mesma
   * conta da prévia dele, `previaDoPasso.ts`)? Então devolve as paredes fora
   * do recorte que barraram a ficha (vazio quando não foi parede).
   */
  function paredesDoEsbarrao(
    floorMap: MapData,
    playerId: string,
    msg: TokenMoveMessage,
    ownership: Parameters<typeof validateTokenMove>[2],
    occupants: readonly Token[] | undefined,
    paredesDoJogador: readonly Wall[],
    blocosNoHost: number,
    muralha: readonly ParedeDoPasso[],
  ): Wall[] {
    // L7 (MUR): a Muralha é parede que ele conhece: entra na conta "só com o que ele conhece" também.
    const soConhecidas = validateTokenMove({ ...floorMap, walls: [...paredesDoJogador] }, { playerId, tokenId: msg.tokenId, x: msg.x, y: msg.y }, ownership, {
      occupants,
      batalha: { paredesDoJogador, comCaminho: true, muralha },
    })
    if (!soConhecidas.ok || soConhecidas.blocos === undefined || soConhecidas.blocos <= blocosNoHost || soConhecidas.caminho === undefined) return []
    const conhecidas = new Set(paredesDoJogador.map((w) => w.id))
    return paredesQueBarramOCaminho(soConhecidas.caminho, floorMap.walls, conhecidas, floorMap.grid, floorMap.width, floorMap.height)
  }

  /**
   * MODO BATALHA: as paredes que o jogador conhece no piso `piso` da cena
   * `mapId` — as da última tela que saiu para ele (`telaDoJogador`: a da
   * entrada também conta). `null` sem tela dessa cena (aí ele não conhece nada
   * a mais nem a menos que o mestre).
   */
  function paredesDoRecorte(playerId: string, mapId: string, piso: number, de: RegionPoint | null): Wall[] | null {
    const recorte = telaDoJogador.get(playerId)
    // BARRANCO: o que ele vê do barranco (o do recorte) também segura a conta dele.
    // OBJETO QUE BARRA: e o objeto grande que ele vê (os do recorte), menos o que contém a ficha (`de`).
    return recorte === undefined || recorte.id !== mapId ? null : paredesParaAndarDoJogador(mapaDoPiso(recorte, piso).walls, recorte, piso, de)
  }

  /**
   * L7 (MUR): as paredes da Muralha de pé na batalha da cena (`casasDaMuralha`, a mesma conta da Arena e do treino),
   * em px de mundo do mapa (`grade`). Sem batalha nesta ponte, ou sem Muralha, nenhuma. A Muralha da batalha é de
   * todos na luta (o mestre a vê desenhada e o jogador a recebe no estado da batalha): conta como parede que ele conhece.
   */
  function paredesDaMuralhaDaCena(scene: HostScene, grade: number): ParedeDoPasso[] {
    return paredesDaMuralha(casasDaMuralha(options.ponteDaBatalha?.cena(tableSceneKey(scene))?.turnos.zonas), grade)
  }

  /**
   * OBJETO QUE BARRA: o objeto está na última tela que saiu para o jogador da
   * cena `mapId` (`telaDoJogador`: ele o está vendo)? Sem tela dessa cena,
   * nenhum está. É o que decide se a recusa do passo pode dizer "objeto"
   * (`objetoAVista` em `lib/moveValidation.ts`). A lista de ids só é montada se
   * alguém perguntar: no passo recusado por um objeto.
   */
  function objetoNaTela(playerId: string, mapId: string): (prop: Prop) => boolean {
    const recorte = telaDoJogador.get(playerId)
    if (recorte === undefined || recorte.id !== mapId) return () => false
    let ids: Set<string> | null = null
    return (prop) => (ids ??= new Set(recorte.props.map((p) => p.id))).has(prop.id)
  }

  /**
   * ÁGUA QUE BARRA: o par de `objetoNaTela` — a água está na última tela que saiu para o jogador da cena
   * `mapId`? Se não está (névoa, escuro, teto fechado), a recusa do passo é a da parede que ele não vê
   * (`aguaAVista` em `lib/moveValidation.ts`): "A água barra a passagem" contaria que ali há água.
   */
  function aguaNaTela(playerId: string, mapId: string): (agua: Agua) => boolean {
    const recorte = telaDoJogador.get(playerId)
    if (recorte === undefined || recorte.id !== mapId) return () => false
    let ids: Set<string> | null = null
    return (agua) => (ids ??= new Set((recorte.aguas ?? []).map((a) => a.id))).has(agua.id)
  }

  function handleMove(clientId: string, msg: TokenMoveMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    // O movimento vale na cena DELE: token de outra cena é `unknown_token` aqui.
    const scene = sceneFor(playerId, world)
    // Sem cena (aventura aberta, ficha em lugar nenhum): não há onde mover.
    if (scene === null) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'unknown_token' })
    // Cena pausada: a mesma recusa de sempre, e a ficha volta ao lugar na tela dele.
    if (inPausedScene(scene)) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'paused' })
    // MAPA-MUNDI: a caravana é do mestre. O jogador nem recebe a própria ficha
    // aqui; um pedido com o id dela (guardado da cena de antes) é travado.
    if (isWorldMap(scene.map)) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'locked' })
    // VOLTO JÁ: a ficha de quem saiu da mesa fica travada, como a que o mestre trava.
    if (awayPlayers.has(playerId)) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'locked' })
    // CLICAR PARA ANDAR: o mestre desligou a caminhada nesta cena; o arrasto (sem a marca) segue.
    if (msg.caminhada === true && !cliqueParaAndarLigado(scene.map)) {
      return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'caminhada_desligada' })
    }
    // LEVAR FICHA JUNTO: o ferido que ela leva sai do caminho junto com ela, então
    // não ocupa a casa para onde ela vai. O vínculo vem do mapa do MESTRE: o
    // recorte do jogador não o carrega.
    const carriedIds = new Set(carriedBy(scene.map, msg.tokenId).map((t) => t.id))
    // VEÍCULO: a ficha do jogador a bordo. Passageiro que não é o motorista não
    // anda (andar sozinho o derrubaria do veículo, e quem dirige é o primeiro a
    // bordo): a recusa diz "desça para andar". Só para a ficha DELE — a de
    // outro lê `not_owner` no `validateTokenMove`, sem saber que vai a bordo.
    const carrier = vehicleCarrying(scene.map, msg.tokenId)
    if (carrier !== null && (ownership[playerId] ?? []).includes(msg.tokenId) && driverOf(scene.map, carrier.id) !== msg.tokenId) {
      return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'a_bordo' })
    }
    // O MOTORISTA leva o veículo e todos a bordo: nenhum deles ocupa a casa para onde o grupo vai.
    if (carrier !== null) for (const id of [carrier.id, ...passengerIdsOf(scene.map, carrier.id)]) carriedIds.add(id)
    const occupants = occupantsSeenBy(playerId, scene.map)?.filter((t) => !carriedIds.has(t.id))
    // PISOS: só as paredes (e as fichas) do piso da ficha seguram o passo — o piso de cima não é teto aqui.
    const piso = tokenPisoOf(msg.tokenId, scene.map)
    const floorMap = mapaDoPiso(scene.map, piso)
    // B6: o host pede as casas andadas (`comCaminho`) para o caminho andado; a resposta ao jogador não as leva.
    // OBJETO QUE BARRA: sem tela dessa cena ele não está vendo objeto nenhum, e as paredes dele são só as do
    // mapa e do barranco: o objeto barra no host (`validateTokenMove`) sem entrar no que ele "conhece".
    const deOndeSai = floorMap.tokens.find((t) => t.id === msg.tokenId) ?? null
    // L7 (MUR): a Muralha de pé na batalha da cena é parede para o passo dele (a mesma regra da Arena e do treino).
    const batalha = emBatalha(scene)
      ? {
          paredesDoJogador: paredesDoRecorte(playerId, scene.map.id, piso, deOndeSai) ?? paredesParaAndar(floorMap.walls, floorMap, piso),
          comCaminho: true,
          muralha: paredesDaMuralhaDaCena(scene, floorMap.grid),
        }
      : undefined
    // "Objeto no caminho" só do objeto que está na tela DELE; o que ele não vê barra igual e responde como parede.
    const objetoAVista = objetoNaTela(playerId, scene.map.id)
    // A água também: a que ele não está vendo barra igual, sem dizer que é água.
    const aguaAVista = aguaNaTela(playerId, scene.map.id)
    const result = validateTokenMove(floorMap, { playerId, tokenId: msg.tokenId, x: msg.x, y: msg.y }, ownership, { occupants, batalha, objetoAVista, aguaAVista })
    if (!result.ok) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: result.reason })
    // CLICAR PARA ANDAR: o trecho marcado anda só no que ele conhece (a conta da
    // tela dele, aqui no host). Depois de todas as recusas de sempre: a marca só acrescenta.
    if (msg.caminhada === true && !caminhadaNoConhecido(playerId, scene.map, msg.tokenId, result)) {
      return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'nevoa' })
    }
    // CONGELAR FICHA: a própria ficha congelada já voltou pela trava do passo
    // (`travaDaFichaDoJogador`). Quem iria PRESO a ela — a bordo do veículo,
    // levado — anda junto no mapa do mestre (`setTokenPosition`): congelado
    // ali, o passo inteiro não vale. Depois da posse: a ficha de outro já leu `not_owner`.
    if (congeladaPresaA(scene.map, [msg.tokenId]) !== null) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'congelado' })
    // VEÍCULO: o passo do motorista vira o passo do veículo (`driveTarget`).
    const drive = carrier === null ? null : driveVehicleStep(scene.map, msg.tokenId, result.x, result.y, objetoAVista, aguaAVista)
    if (drive !== null && !drive.ok) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: drive.reason })
    // MODO BATALHA: os blocos aceitos somam no caminho andado (no mestre) e vão na resposta.
    const blocos = result.blocos === undefined ? {} : { blocos: result.blocos }
    if (result.blocos !== undefined && result.blocos > 0) {
      const jogador = { playerId, nome: nomeDoJogadorNoHistorico(players.get(playerId)?.name ?? '') }
      options.onBatalhaAndou?.(tableSceneKey(scene), msg.tokenId, result.blocos, result.caminho ?? [], jogador)
    }
    // ESBARRÃO (regra de 27/10): a parede que barrou passa a valer para ele e o mestre fica sabendo.
    // A resposta ao jogador não muda de forma: quem mostra a parede é o próximo recorte dele.
    const esbarrao = batalha === undefined || result.blocos === undefined ? [] : paredesDoEsbarrao(floorMap, playerId, msg, ownership, occupants, batalha.paredesDoJogador, result.blocos, batalha.muralha)
    if (esbarrao.length > 0) {
      const memoria = existingMemory(playerId, scene.map)
      const invisiveis = esbarrao.filter((w) => w.hidden === true)
      if (memoria !== undefined && invisiveis.length > 0) {
        memoria.paredesReveladas ??= new Set()
        for (const w of invisiveis) memoria.paredesReveladas.add(w.id)
      }
      options.onEsbarrouNaParede?.(players.get(playerId)?.name ?? playerId, invisiveis.length > 0)
    }
    // `landing` só leva o motivo; o ponto já passou pelo recorte em `validateTokenMove`
    // (chão em zona oculta ou sala secreta nunca vira destino; sala com teto vira,
    // como no movimento normal, e o teto abre porque a ficha entrou).
    const landing = result.landing === undefined ? {} : { landing: result.landing }
    const accepted: HostMessage = { type: 'token.move.accepted', reqId: msg.reqId, x: result.x, y: result.y, ...landing, ...blocos }
    const outbound: Outbound[] = [{ clientId, msg: accepted }]
    // O motorista não anda sozinho no mapa do mestre: quem anda é o VEÍCULO, e
    // `setTokenPosition` leva todos a bordo pelo mesmo deslocamento (ele inclusive).
    const moved = drive === null ? { tokenId: msg.tokenId, x: result.x, y: result.y } : { tokenId: drive.vehicleId, x: drive.x, y: drive.y }
    const applyMove: AppliedMove = { ...moved, ...backgroundSceneId(scene, world) }
    // VEÍCULO: dirigindo, quem anda é o grupo inteiro a bordo — o pedido de
    // passagem conta cada ficha dele no lugar novo, não só a motorista.
    const cancelled = travelLeftBehind(playerId, scene, drive === null ? new Map([[msg.tokenId, { x: result.x, y: result.y }]]) : drivenTo(scene.map, drive))
    if (cancelled === null) return { outbound, applyMove }
    // Depois do aceite: o jogador vê a ficha no lugar novo e, logo em seguida, que o pedido caiu.
    outbound.push({ clientId, msg: { type: 'pin.travel.cancelled', reason: 'far' } })
    return { outbound, applyMove, travelCancelled: cancelled }
  }

  /**
   * VEÍCULO — o passo do MOTORISTA, já aceito para a ficha dele em (x, y),
   * levado ao veículo: o veículo vai o mesmo deslocamento (`driveTarget`). O
   * trajeto do VEÍCULO passa pela regra do passo do mestre (parede, chão, borda
   * do mapa — `validateTokenMove` com `isHost`, a mesma de `followStep`), na
   * planta do piso dele; barrado, o passo inteiro não vale. O veículo segurado
   * ou congelado pelo mestre, ou uma ficha congelada a bordo, também seguram.
   * Quem vai a bordo e a parede barra fica e desce, como no arrasto do veículo
   * (`moveTokenWithVehicle`). `null` = a ficha não é motorista.
   * CONSTRUÇÕES (12/11/2026, decisão do mestre): o objeto que barra a ficha do
   * jogador barra também o veículo que ele dirige (`objetosBarram`); a recusa
   * "Objeto no caminho" só do objeto que está na tela dele (`objetoAVista`); a água que barra, também
   * (`aguaAVista`).
   */
  function driveVehicleStep(
    map: MapData,
    driverId: string,
    x: number,
    y: number,
    objetoAVista: TokenMoveOptions['objetoAVista'],
    aguaAVista: TokenMoveOptions['aguaAVista'],
  ): { ok: true; vehicleId: string; x: number; y: number } | { ok: false; reason: TokenMoveRejection } | null {
    const target = driveTarget(map, driverId, x, y)
    const vehicle = target === null ? undefined : map.tokens.find((t) => t.id === target.vehicleId)
    if (target === null || vehicle === undefined) return null
    if (vehicle.locked === true) return { ok: false, reason: 'locked' }
    if (estaCongelada(vehicle) || congeladaPresaA(map, [vehicle.id]) !== null) return { ok: false, reason: 'congelado' }
    const step = validateTokenMove(mapaDoPiso(map, pisoDe(vehicle)), { playerId: '', tokenId: vehicle.id, x: target.x, y: target.y }, {}, { isHost: true, objetosBarram: true, objetoAVista, aguaAVista })
    if (!step.ok) return { ok: false, reason: step.reason }
    return { ok: true, ...target }
  }

  /**
   * VEÍCULO — onde fica cada ficha que o passo do veículo leva (`withRiders`,
   * a mesma conta de `moveTokenWithVehicle`): o veículo e quem a parede não
   * barra, todos pelo mesmo deslocamento.
   */
  function drivenTo(map: MapData, drive: { vehicleId: string; x: number; y: number }): Map<string, { x: number; y: number }> {
    const vehicle = map.tokens.find((t) => t.id === drive.vehicleId)
    if (vehicle === undefined) return new Map()
    const dx = drive.x - vehicle.x
    const dy = drive.y - vehicle.y
    const moving = withRiders(map, new Set([vehicle.id]), dx, dy)
    return new Map(map.tokens.filter((t) => moving.has(t.id)).map((t) => [t.id, { x: t.x + dx, y: t.y + dy }]))
  }

  /**
   * DESISTIR DO PEDIDO — o pedido cai sozinho quando nenhuma ficha dele (a que
   * andou, já no lugar novo) alcança mais o pino (`alcancaPino`, a mesma
   * conta do pedido e do "Deixar ir"): esperar o mestre seria esperar uma
   * recusa. Andar em volta do pino sem sair do alcance não derruba. Pino que
   * não está nesta cena (ou sumiu) não conta aqui: é a revalidação do
   * "Deixar ir" que recusa.
   */
  function travelLeftBehind(playerId: string, scene: HostScene, movedTo: ReadonlyMap<string, { x: number; y: number }>): TravelCancelled | null {
    const pending = pendingTravels.get(playerId)
    if (pending === undefined) return null
    const pin = scene.map.pins.find((p) => p.id === pending.pinId)
    if (pin === undefined) return null
    const owned = new Set(ownership[playerId] ?? [])
    // Só as fichas que o jogador enxerga, igual ao pedido e ao "Deixar ir"
    // (filterMapForPlayer): ficha escondida pelo mestre não segura o pedido
    // nem vaza, por andar, que está perto do pino.
    // ALCANCE PELO OBJETO (J9): sem recorte aqui (a conta corre a cada passo), os objetos do mestre
    // menos os que nenhum jogador recebe (`objetoEscondidoDosJogadores`; `hidden`/`secret` já não barram).
    const escondido = objetoEscondidoDosJogadores(scene.map)
    // A escada do pino (a inteira é o alcance) vem do mapa do mestre: a secreta já foi recusada no pedido.
    const pelosObjetos = alcancePeloObjeto({ grid: scene.map.grid, props: scene.map.props.filter((p) => !escondido(p)), stairs: scene.map.stairs })
    const stillReaches = fichasNaCamadaDoJogador(scene.map).some((t) => {
      if (!owned.has(t.id) || t.hidden === true) return false
      const novo = movedTo.get(t.id)
      return alcancaPino(novo === undefined ? t : { ...t, ...novo }, pin, scene.map.grid, pelosObjetos)
    })
    if (stillReaches) return null
    return dropPendingTravel(playerId, 'far')
  }

  /** Tira o pedido de `playerId` da espera e diz ao integrador de quem era. Sem pedido: `null`. */
  function dropPendingTravel(playerId: string, reason: PinTravelCancelReason): TravelCancelled | null {
    const pending = pendingTravels.get(playerId)
    const record = players.get(playerId)
    if (pending === undefined || record === undefined) return null
    pendingTravels.delete(playerId)
    return { requestId: pending.requestId, playerId, playerName: record.name, reason }
  }

  /**
   * CONGELAR FICHA — os pedidos que o mestre congelou no meio da espera: a
   * conta é a do "Deixar ir" (`validTravel`, com os mesmos argumentos de
   * `approveTravel`), e só o motivo `congelado` solta — o resto continua
   * esperando o mestre, como sempre. O jogador lê a recusa agora, em vez de
   * esperar um clique que não o levaria. Sem ficha congelada em cena nenhuma
   * não confere nada: é o caso de quase todo broadcast.
   */
  function dropFrozenTravels(world: HostWorld): { outbound: Outbound[]; frozen: FrozenTravel[] } {
    const outbound: Outbound[] = []
    const frozen: FrozenTravel[] = []
    if (pendingTravels.size === 0 || !allScenes(world).some((scene) => scene.map.tokens.some(estaCongelada))) return { outbound, frozen }
    for (const pending of [...pendingTravels.values()]) {
      const check = validTravel(pending.playerId, pending.pinId, pending.exitId, world, false, pending.trancada === true, pending.tokenIds, pending.chosenReach)
      if (check.ok || check.reason !== 'congelado') continue
      pendingTravels.delete(pending.playerId)
      const record = players.get(pending.playerId)
      if (record === undefined) continue
      frozen.push({ requestId: pending.requestId, playerId: pending.playerId, playerName: record.name })
      if (record.clientId !== null) outbound.push({ clientId: record.clientId, msg: { type: 'pin.travel.rejected', reason: 'congelado' } })
    }
    return { outbound, frozen }
  }

  /**
   * "Desistir": o jogador retira o pedido que espera o mestre. Se o mestre já
   * respondeu (a resposta chegou ao host antes), não há o que retirar e nada
   * sai — o jogador lê a resposta do mestre, que é o que valeu.
   */
  function handleTravelCancel(clientId: string): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const cancelled = dropPendingTravel(playerId, 'player')
    if (cancelled === null) return { outbound: [] }
    return { outbound: [{ clientId, msg: { type: 'pin.travel.cancelled', reason: 'player' } }], travelCancelled: cancelled }
  }

  /** O jogador já conhece o ponto: está na visão do último snapshot ou numa célula explorada deste mapa. */
  const knowsPoint = (playerId: string, map: MapData, point: RegionPoint): boolean => {
    const memory = existingMemory(playerId, map)
    if (memory === undefined) return false
    return memory.vision.some((ring) => ring.length >= 3 && pointInRing(point, ring)) || isPointExplored(memory.exp, point)
  }

  /**
   * Como a ficha de quem sinaliza ou aponta chega a OUTRO jogador
   * (`receiverId`): a mais perto do ponto entre as que a mesa pode ver
   * (`tableTokens`) E que saíram no último recorte dele, com o nome e a cor da
   * cópia que ele recebeu — vulto sai sem nome, no cinza neutro. Nenhuma, sem
   * nome: escolher entre todas diria o nome da ficha que a zona oculta, a sala
   * secreta, o teto fechado ou a névoa escondem dele.
   */
  const signalOriginFor = (receiverId: string, tableTokens: readonly Token[], map: MapData, point: RegionPoint): { from: string; color: string } => {
    const tableIds = new Set(tableTokens.map((t) => t.id))
    // Sem memória desta cena ele não recebeu ficha nenhuma dela.
    const received = (existingMemory(receiverId, map)?.tokens ?? []).filter((t) => tableIds.has(t.id))
    return signalAsToken(nearestTokenTo(received, point), false)
  }

  /**
   * O repasse do sinal aos colegas: só quem joga na mesma cena e já conhece o
   * ponto, e nunca ponto em zona oculta ativa ou sala secreta — senão o sinal
   * diria que existe algo naquele lugar. Cada colega lê a ficha como ela
   * chegou a ele (`signalOriginFor`), nunca o nome da jogadora.
   */
  function relaySignalToColleagues(playerId: string, scene: HostScene, point: RegionPoint, tableTokens: readonly Token[], world: HostWorld): Outbound[] {
    const map = scene.map
    // Sala secreta vale como zona oculta: repassar o sinal diria aos outros que ali existe algo.
    if (playerBlockedRings(floorMapOf(playerId, map)).some((ring) => ring.length >= 3 && pointInRing(point, ring))) return []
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
   * - o formato da sala secreta: dentro dela ninguém recebe, logo ao lado sim;
   * - o que um colega explorou dentro da névoa de quem sinaliza (a planta);
   * - que há colega na cena mesmo sem a ficha dele à vista.
   * As visões usadas aqui são as enviadas, montadas SEM as paredes da sala
   * secreta; então dentro e ao lado da sala o eco é o mesmo, e dentro da sala
   * ele sai cheio embora ninguém receba (o preço de não desenhar a sala).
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
   */
  const diceOutbound = (roll: HostDiceRoll): Outbound[] => {
    const forPlayers = diceRollForPlayer(roll)
    if (forPlayers === null) return []
    // Um objeto por destinatário: quem despacha pode mexer num sem tocar o dos outros.
    return [...byClient.keys()].map((clientId): Outbound => ({ clientId, msg: { type: 'dice.rolled', roll: { ...forPlayers, results: [...forPlayers.results] } } }))
  }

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
    const owned = new Set(ownership[playerId] ?? [])
    const near = view.map.tokens.some((t) => owned.has(t.id) && tokenReachesDoor(t, wall, map.grid))
    if (!near) return reject('far')
    peeks.set(playerId, { sceneKey: sceneKey(scene), wallId: wall.id, until: at + PEEK_DURATION_MS })
    return { outbound: [], peek: { playerId, playerName: record.name, wallId: wall.id } }
  }

  const newDiceRoll = (request: DiceRequest, from: string): HostDiceRoll => {
    const { results, total } = rollDice(request, rollDie)
    return { id: randomId(), from, count: request.count, sides: request.sides, modifier: request.modifier, results, total, at: now() }
  }

  /**
   * O jogador PEDE a rolagem; quem rola é o host. Rolagem de quem não entrou
   * recusa; a de dentro do intervalo mínimo morre em silêncio (não é mensagem
   * malformada, é dedo apressado ou laço).
   */
  function handleDiceRoll(clientId: string, msg: DiceRollMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    if (record === undefined) return { outbound: [] }
    const at = now()
    const last = lastDiceRollAt.get(playerId)
    if (last !== undefined && at - last < DICE_ROLL_MIN_INTERVAL_MS) return { outbound: [] }
    lastDiceRollAt.set(playerId, at)
    const roll = newDiceRoll(msg, record.name)
    return { outbound: diceOutbound(roll), diceRoll: roll }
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
  const laserColorOf = (playerId: string, map: MapData): string => {
    const owned = ownership[playerId] ?? []
    for (const t of map.tokens) {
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
   * snapshot ou explorado) e fora de zona oculta ativa e de sala secreta — a
   * mesma regra do sinal, porque a marca diria que ali existe algo. Quem
   * aguarda, ou não está em cena nenhuma, vê lista vazia.
   */
  const destinationsFor = (playerId: string, world: HostWorld): DestinationMark[] => {
    if (statusOf(playerId) !== 'playing') return []
    const scene = sceneFor(playerId, world)
    if (scene === null) return []
    const key = sceneKey(scene)
    const blocked = playerBlockedRings(floorMapOf(playerId, scene.map))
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
        if (blocked.some((ring) => ring.length >= 3 && pointInRing(point, ring))) continue
        if (!knowsPoint(playerId, scene.map, point)) continue
      }
      marks.push({ x: mark.x, y: mark.y, from: owner.name, color: laserColorOf(ownerId, scene.map), mine })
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
    destinations.set(playerId, { scene: sceneKey(scene), piso: pisoOf(playerId, map), x: msg.x, y: msg.y })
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
   * snapshot ou explorado) e que estão fora de zona oculta ativa e de sala
   * secreta: a mesma regra do sinal, ponto a ponto, porque o rastro que
   * atravessa o escuro desenharia o formato do que o outro nunca viu. Lote de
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
    const blocked = playerBlockedRings(floorMapOf(playerId, map))
    const shareable = inside.filter((p) => !blocked.some((ring) => ring.length >= 3 && pointInRing(p, ring)))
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
      const visible = shareable.filter((p) => knowsPoint(otherId, map, p))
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
    const owned = new Set(ownership[playerId] ?? [])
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
    if (scene === null) return { outbound: [] }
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
    const owned = new Set(ownership[playerId] ?? [])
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
    if (alvo === null) return 'unavailable'
    const memory = memoryFor(playerId, map, world)
    // "Quem vê" entra no recorte: pino que não chega a este jogador não se pega.
    // O item no chão segue a regra do objeto: oculto, sob teto ou fora da
    // visão de agora não está no recorte, e não se pega.
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    const noRecorte = alvo.forma === 'pino' ? view.map.pins.some((p) => p.id === itemId) : view.map.props.some((p) => p.id === itemId)
    if (!noRecorte) return 'unavailable'
    const owned = new Set(ownership[playerId] ?? [])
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
    if (pendingItems.has(playerId)) return reject('pending')
    const found = takeCheck(playerId, scene.map, msg.pinId, world)
    if (typeof found === 'string') return reject(found)
    // "Pega direto": passou em tudo que o pedido passaria e vai direto, sem esperar o mestre.
    if (found.alvo.item.livre === true) return takeResult(clientId, scene, world, found.alvo, found.token)

    const requestId = randomId()
    pendingItems.set(playerId, { requestId, playerId, pinId: found.alvo.id, tokenId: found.token.id, mapId: sceneKey(scene) })
    const request: ItemRequest = { requestId, playerId, playerName: record.name, itemName: found.alvo.item.nome }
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
    const pin = map.pins.find((p) => p.id === msg.pinId)
    if (pin === undefined) return 'unavailable'
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    const noRecorte = view.map.pins.find((p) => p.id === pin.id)
    // A mercadoria vem do pino COMO O JOGADOR O RECEBE: o que o recorte não leva não se pede.
    const item = noRecorte === undefined ? null : itemAVenda(noRecorte, msg.itemId)
    if (item === null) return 'unavailable'
    const owned = new Set(ownership[playerId] ?? [])
    // ALCANCE PELO OBJETO (J9): a banca no meio do objeto que barra, pelo recorte dele.
    const pelosObjetos = alcancePeloObjeto(view.map)
    const reaching = view.map.tokens.filter((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, pelosObjetos))
    // A ficha do MAPA DO MESTRE, não a do recorte: é a mochila dela que cresce.
    const token = reaching.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined)
    if (token === undefined) return 'far'
    // Fase 5: a mercadoria do Acervo cobra a bolsa; sem moedas, nem chega ao mestre.
    if (!bolsaPaga(moedasDe(token), item)) return 'no_coins'
    return { pin, nome: item.nome, preco: textoDoPrecoDaBanca(precoEmMoedas(item)), token }
  }

  function handlePinBuy(clientId: string, msg: PinBuyMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const reject = (reason: PinBuyRejection): HostResult => reply(clientId, { type: 'pin.buy.rejected', reason })
    if (record === undefined || statusOf(playerId) !== 'playing') return reject('unavailable')
    if (pendingPurchases.has(playerId)) return reject('pending')
    // O limite vem antes do recorte, que é a parte cara: barato e de tamanho fixo por jogador.
    const at = now()
    const last = lastPurchaseAt.get(playerId)
    if (last !== undefined && at - last < PEDIDO_LOJA_MIN_INTERVAL_MS) return reject('too_soon')
    lastPurchaseAt.set(playerId, at)
    const scene = sceneFor(playerId, world)
    if (scene === null) return reject('unavailable')
    const found = buyCheck(playerId, scene.map, msg, world)
    if (typeof found === 'string') return reject(found)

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
    const owned = new Set(ownership[playerId] ?? [])
    // ALCANCE PELO OBJETO (J9): pelo recorte dele, a mesma conta da tela.
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return reject('far')
    // A água ligada (08/12/2026): troca o nível, sem precisar estar à vista (a válvula mexe na água de outra sala).
    const agua = aguaLigadaDe(map, pin)
    if (agua !== null) {
      return {
        outbound: [{ clientId, msg: { type: 'pin.lever.answer', answer: 'pulled' } }],
        applyNivelDaAgua: { aguaId: agua.id, nivel: nivelAoPuxar(agua), ...backgroundSceneId(scene, world), ...backgroundSceneName(scene, world), playerId, playerName: record.name },
      }
    }
    const door = linkedDoorOf(map, pin)
    if (door === null || door.door.locked) return reject('stuck')

    return {
      outbound: [{ clientId, msg: { type: 'pin.lever.answer', answer: 'pulled' } }],
      applyDoor: { wallId: door.id, open: !door.door.open, ...backgroundSceneId(scene, world), playerId, playerName: record.name },
    }
  }

  /**
   * DAR ITEM (decisão 8): o aviso dos dois lados e a linha do mestre, todos
   * pelo nome das FICHAS, porque o item sai de uma ficha e entra em outra
   * ("Ryoko deu Faca a Lírio"). Quem deu lê a ficha que recebeu como ELE a vê
   * (o do recorte, `targetSeenName`); quem recebeu, a ficha que deu como a
   * mesa a lê (o "Nome para os jogadores"); o mestre, os nomes de verdade.
   * Sem nome, "Alguém". Colega fora do ar ou fora do jogo não recebe aviso: o
   * item chega do mesmo jeito.
   */
  const doacaoPara = (playerId: string, giverToken: Token, target: Token, targetSeenName: string, verbo: Doacao['verbo'], oQue: string, scene: HostScene, world: HostWorld): Doacao => {
    const giver = players.get(playerId)
    const ownerId = Object.entries(ownership).find(([owner, ids]) => owner !== playerId && ids.includes(target.id))?.[0]
    const owner = ownerId === undefined ? undefined : players.get(ownerId)
    const avisos: Outbound[] = []
    if (giver !== undefined && giver.clientId !== null) {
      avisos.push({ clientId: giver.clientId, msg: { type: 'item.given', papel: 'deu', verbo, oQue, quem: nomeOuAlguem(targetSeenName) } })
    }
    if (ownerId !== undefined && owner !== undefined && owner.clientId !== null && statusOf(ownerId) === 'playing') {
      const giverSeenName = tokenAsSeenByPlayer(giverToken, false).name
      avisos.push({ clientId: owner.clientId, msg: { type: 'item.given', papel: 'recebeu', verbo, oQue, quem: nomeOuAlguem(giverSeenName) } })
    }
    return { de: nomeOuAlguem(giverToken.name), para: nomeOuAlguem(target.name), verbo, oQue, ...backgroundSceneName(scene, world), avisos }
  }

  /**
   * "Dar a…": o item sai da mochila de uma ficha DELE e entra na de um COLEGA
   * (ficha de outro jogador) que ele vê agora e que está encostada. Ficha do
   * mestre (NPC), a própria, a que ele não vê e item que ele não tem
   * respondem o mesmo `unavailable`.
   */
  function handleItemGive(clientId: string, msg: ItemGiveMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const espera = esperaDaJanela(lastItemGiveAt, playerId)
    if (espera > 0) return darDevagar(clientId, msg, espera)

    const reject = (reason: ItemGiveRejection): HostResult => reply(clientId, { type: 'item.give.rejected', reason })
    const map = scene.map
    const owned = new Set(ownership[playerId] ?? [])
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
    const masterToken = (id: string): Token | undefined => map.tokens.find((t) => t.id === id)
    const giverSeen = view.map.tokens.find((t) => owned.has(t.id) && carriedItemsOf(masterToken(t.id) ?? t).some((item) => item.id === msg.itemId))
    const targetSeen = view.map.tokens.find((t) => t.id === msg.toTokenId && !owned.has(t.id))
    const targetIsPlayer = isOtherPlayersToken(playerId, msg.toTokenId)
    const giver = giverSeen === undefined ? undefined : masterToken(giverSeen.id)
    const target = targetSeen === undefined ? undefined : masterToken(targetSeen.id)
    const item = giver === undefined ? undefined : carriedItemsOf(giver).find((i) => i.id === msg.itemId)
    if (giverSeen === undefined || targetSeen === undefined || !targetIsPlayer || giver === undefined || target === undefined || item === undefined) {
      return reject('unavailable')
    }
    if (!tokensTouch(giverSeen, targetSeen, map.grid)) return reject('far')
    // ACERVO DE ITENS: a pilha vai inteira, e o aviso diz quantos.
    const oQue = item.quantidade !== undefined && item.quantidade > 1 ? `${item.nome} ×${item.quantidade}` : item.nome
    return {
      outbound: [],
      applyItems: {
        ...backgroundSceneId(scene, world),
        mochilas: [
          { tokenId: giver.id, mochila: carriedItemsOf(giver).filter((i) => i.id !== item.id) },
          // ITEM QUE ILUMINA (decisão do usuário, 18/11/2026; contrato de `CarriedItem.acesa`): dar não leva o aceso.
          { tokenId: target.id, mochila: [...carriedItemsOf(target), vagaApagada(item)] },
        ],
        ...autoriaDosItens(playerId),
      },
      doacao: doacaoPara(playerId, giver, target, targetSeen.name, 'deu', oQue, scene, world),
    }
  }

  /**
   * MOEDAS E TROCA — "Pagar a…": no molde do "Dar a…". O alvo é ficha de um
   * COLEGA que ele vê agora; paga a primeira ficha DELE encostada nela que
   * tem o bastante, com a bolsa do mapa do mestre (a do recorte não conta).
   * NPC, a própria e a que ele não vê respondem o mesmo `unavailable`.
   */
  function handleCoinsGive(clientId: string, msg: CoinsGiveMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const espera = esperaDaJanela(lastCoinsGiveAt, playerId)
    if (espera > 0) return darDevagar(clientId, msg, espera)

    const reject = (reason: CoinsGiveRejection): HostResult => reply(clientId, { type: 'coins.give.rejected', reason })
    const map = scene.map
    const owned = new Set(ownership[playerId] ?? [])
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
    const masterToken = (id: string): Token | undefined => map.tokens.find((t) => t.id === id)
    const targetSeen = view.map.tokens.find((t) => t.id === msg.toTokenId && !owned.has(t.id))
    const target = targetSeen === undefined ? undefined : masterToken(targetSeen.id)
    if (targetSeen === undefined || target === undefined || !isOtherPlayersToken(playerId, msg.toTokenId)) return reject('unavailable')
    const touching = view.map.tokens.filter((t) => owned.has(t.id) && tokensTouch(t, targetSeen, map.grid))
    if (touching.length === 0) return reject('far')
    for (const seen of touching) {
      const giver = masterToken(seen.id)
      if (giver === undefined) continue
      const change = payCoinsChange(giver, target, msg.moedas)
      if (change !== null) {
        return {
          outbound: [],
          applyItems: { ...backgroundSceneId(scene, world), ...change, ...autoriaDosItens(playerId) },
          // O "Pagar a…" acompanha o "Dar item" (decisão 8): aviso aos três.
          doacao: doacaoPara(playerId, giver, target, targetSeen.name, 'pagou', moedasLabel(msg.moedas), scene, world),
        }
      }
    }
    return reject('short')
  }

  /** Esquece as ofertas abertas do jogador (queda, kick, "Dispensar"). */
  function forgetTradesOf(playerId: string): void {
    for (const [offerId, trade] of [...pendingTrades]) if (trade.playerId === playerId) pendingTrades.delete(offerId)
  }

  /** A ficha da oferta no mundo de AGORA, só se continua sendo do jogador. */
  function tradeTokenNow(trade: PendingTrade, world: HostWorld): { token: Token; scene: HostScene } | null {
    if (!(ownership[trade.playerId] ?? []).includes(trade.tokenId)) return null
    const scene = allScenes(world).find((s) => sceneKey(s) === trade.mapId)
    const token = scene?.map.tokens.find((t) => t.id === trade.tokenId)
    return scene === undefined || token === undefined ? null : { token, scene }
  }

  /**
   * A ficha `tokenId` está escondida do jogador (escondida pelo mestre ou numa
   * camada oculta): a mesma regra que a tira do recorte dele (`sceneOfOwnToken`).
   * Oferta ou troca por ela contaria que existe e o que carrega.
   */
  function hiddenFromPlayer(scene: HostScene, tokenId: string): boolean {
    return !fichasNaCamadaDoJogador(scene.map).some((t) => t.id === tokenId && t.hidden !== true)
  }

  /** O nome do que se pede, lido na mochila da ficha (o jogador lê o que já tem). */
  function askText(token: Token | undefined, ask: TradeAsk): string {
    const mochila = token === undefined ? [] : carriedItemsOf(token)
    const nomes = ask.itemIds.map((id) => mochila.find((item) => item.id === id)?.nome ?? id)
    return tradeSideText(nomes, ask.moedas)
  }

  /** A linha da Caixa do mestre sobre a oferta. */
  function tradeUpdateOf(trade: PendingTrade, kind: TradeUpdate['kind'], pedido: string): TradeUpdate {
    return {
      offerId: trade.offerId,
      playerName: players.get(trade.playerId)?.name ?? '',
      de: trade.terms.de,
      kind,
      oferta: tradeSideText(trade.terms.dou.itens, trade.terms.dou.moedas),
      pedido,
    }
  }

  /**
   * Fecha a oferta trocando o que `ask` diz pelo que o mestre dá. Revalida no
   * mundo de agora: a ficha ainda é dele, está na cena e tem o que paga.
   * Não deu: `trade.closed unavailable`. `clientId` é a conexão de agora.
   */
  function closeTradeWith(trade: PendingTrade, ask: TradeAsk, clientId: string, world: HostWorld): HostResult & { failed: boolean } {
    pendingTrades.delete(trade.offerId)
    const found = tradeTokenNow(trade, world)
    // Escondida depois da oferta: nada troca de mão, e o "done" não conta que ela ainda existe.
    const change = found === null || hiddenFromPlayer(found.scene, trade.tokenId) ? null : tradeChange(found.token, trade.terms.dou, ask, randomId)
    const closed = (result: TradeClosedResult): Outbound[] => [{ clientId, msg: { type: 'trade.closed', offerId: trade.offerId, result } }]
    if (found === null || change === null) return { outbound: closed('unavailable'), failed: true }
    return { outbound: closed('done'), applyItems: { ...backgroundSceneId(found.scene, world), ...change, ...autoriaDosItens(trade.playerId) }, failed: false }
  }

  /** A oferta aberta `offerId`, só se é DESTE jogador. */
  const ownTrade = (playerId: string, offerId: string): PendingTrade | undefined => {
    const trade = pendingTrades.get(offerId)
    return trade?.playerId === playerId ? trade : undefined
  }

  /**
   * A resposta do jogador à oferta. Oferta de outro, já fechada ou com
   * contraproposta esperando o mestre morre em silêncio.
   */
  function handleTradeAnswer(clientId: string, msg: TradeAnswerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const trade = ownTrade(playerId, msg.offerId)
    if (trade === undefined || trade.counter !== undefined) return { outbound: [] }
    if (msg.answer === 'refuse') {
      pendingTrades.delete(trade.offerId)
      return {
        outbound: [{ clientId, msg: { type: 'trade.closed', offerId: trade.offerId, result: 'refused' } }],
        tradeUpdate: tradeUpdateOf(trade, 'refused', askText(tradeTokenNow(trade, world)?.token, trade.terms.peco)),
      }
    }
    const pedido = askText(tradeTokenNow(trade, world)?.token, trade.terms.peco)
    const { failed, ...result } = closeTradeWith(trade, trade.terms.peco, clientId, world)
    return { ...result, tradeUpdate: tradeUpdateOf(trade, failed ? 'failed' : 'accepted', pedido) }
  }

  /**
   * A contraproposta: o que ele dá no lugar do pedido, conferido na ficha da
   * oferta (itens da mochila dela, moedas da bolsa dela). Vazia morre em
   * silêncio (o cliente nem a manda); boa, espera o mestre. A ficha da oferta
   * não paga, ou saiu da cena dele: a troca fecha `unavailable` e o mestre lê
   * que não deu — calar deixaria o cartão dele em "enviada" para sempre.
   */
  function handleTradeCounter(clientId: string, msg: TradeCounterMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const trade = ownTrade(playerId, msg.offerId)
    if (trade === undefined || trade.counter !== undefined) return { outbound: [] }
    const counter: TradeAsk = { itemIds: [...new Set(msg.itemIds)], moedas: msg.moedas }
    if (counter.itemIds.length === 0 && counter.moedas === 0) return { outbound: [] }
    const found = tradeTokenNow(trade, world)
    if (found === null || hiddenFromPlayer(found.scene, trade.tokenId) || !canPay(found.token, counter)) {
      pendingTrades.delete(trade.offerId)
      return {
        outbound: [{ clientId, msg: { type: 'trade.closed', offerId: trade.offerId, result: 'unavailable' } }],
        tradeUpdate: tradeUpdateOf(trade, 'failed', askText(found?.token, counter)),
      }
    }
    trade.counter = counter
    return { outbound: [], tradeUpdate: tradeUpdateOf(trade, 'countered', askText(found.token, counter)) }
  }

  /**
   * PISOS NA MESMA CENA — o jogador toca "Subir"/"Descer" com a ficha na
   * escada. A autoridade é aqui, no molde da porta: a ficha é DELE e está no
   * recorte que ele tem agora, a escada também (secreta, no escuro ou de outro
   * piso não está) e a ficha está encostada nela (`escadaDaFicha`). O piso de
   * destino sai da ESCADA, nunca do jogador: a mensagem só traz os dois ids.
   * Pedido que não vale morre em silêncio, como o `token.edit` de quem não é
   * dono: responder "recusado" ensinaria quais escadas existem.
   */
  function handleTokenPiso(clientId: string, msg: TokenPisoMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    if (!(ownership[playerId] ?? []).includes(msg.tokenId)) return { outbound: [] }
    const scene = sceneFor(playerId, world)
    // Cena pausada: nada anda, nem de piso (mesma regra da porta).
    if (scene === null || inPausedScene(scene)) return { outbound: [] }
    // O limite vem ANTES do recorte, que é a parte cara (mesma ordem da porta).
    const at = now()
    const last = lastPisoChangeAt.get(playerId)
    if (last !== undefined && at - last < PISO_CHANGE_MIN_INTERVAL_MS) return { outbound: [] }
    lastPisoChangeAt.set(playerId, at)

    const map = scene.map
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.tokens.some((t) => t.id === msg.tokenId) || !view.map.stairs.some((s) => s.id === msg.stairId)) return { outbound: [] }
    // Posição, piso e escada do mapa do MESTRE: o recorte só disse que o jogador pode vê-los.
    const token = map.tokens.find((t) => t.id === msg.tokenId)
    const stair = map.stairs.find((s) => s.id === msg.stairId)
    if (token === undefined || stair === undefined) return { outbound: [] }
    // As travas do passo seguram a escada também: cadeado e ficha congelada pelo mestre.
    if (travaDaFichaDoJogador(token) !== null) return { outbound: [] }
    // CONGELAR FICHA: nem levando ficha congelada — ela subiria junto (`comFichaNoPiso`).
    if (congeladaPresaA(map, [token.id]) !== null) return { outbound: [] }
    const escada = escadaDaFicha({ stairs: [stair], grid: map.grid }, token)
    if (escada === null) return { outbound: [] }
    return { outbound: [], applyPiso: { tokenId: token.id, piso: escada.destino, ...backgroundSceneId(scene, world) } }
  }

  /**
   * VEÍCULO — o que o "Subir" e o "Descer" conferem antes de olhar o veículo:
   * a ficha é DELE e está na cena dele, fora do mapa-mundi (a caravana é do
   * mestre), com limite de frequência (o recorte é a parte cara). Pedido que
   * não vale aqui morre em silêncio (`null`), como o da escada; a cena
   * pausada, o "Volto já" e as travas do passo voltam com motivo.
   */
  function vehicleRequestScene(
    clientId: string,
    tokenId: string,
    world: HostWorld,
  ): { playerId: string; scene: HostScene; token: Token } | { refuse: HostResult } | null {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return { refuse: reply(clientId, { type: 'error', reason: 'not_joined' }) }
    if (statusOf(playerId) !== 'playing') return null
    if (!(ownership[playerId] ?? []).includes(tokenId)) return null
    const scene = sceneFor(playerId, world)
    if (scene === null || isWorldMap(scene.map)) return null
    const token = scene.map.tokens.find((t) => t.id === tokenId)
    if (token === undefined) return null
    const at = now()
    const last = lastVehicleActionAt.get(playerId)
    if (last !== undefined && at - last < VEHICLE_ACTION_MIN_INTERVAL_MS) return null
    lastVehicleActionAt.set(playerId, at)
    const refuse = (reason: VehicleRejection) => ({ refuse: reply(clientId, { type: 'vehicle.rejected', reason }) })
    if (inPausedScene(scene)) return refuse('paused')
    if (awayPlayers.has(playerId)) return refuse('locked')
    const trava = travaDaFichaDoJogador(token)
    if (trava !== null) return refuse(trava)
    return { playerId, scene, token }
  }

  /** O recorte de AGORA do jogador nesta cena: o que ele vê (veículo marcado com `embarcavel`). */
  function viewNow(playerId: string, scene: HostScene, world: HostWorld): MapData {
    const map = scene.map
    const memory = memoryFor(playerId, map, world)
    return filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms).map
  }

  /**
   * VEÍCULO — "Subir": sobe na hora, sem o mestre. O veículo precisa estar no
   * recorte dele marcado como `embarcavel` (veículo que a névoa, o mestre ou o
   * piso escondem não existe para ele: silêncio), e `boardVehicle` decide no
   * mapa do MESTRE: perto (`isNearVehicle`) e com lugar. `cheio` e `longe` voltam
   * como aviso curto; o resto dos motivos de `boardVehicle` não acontece com o
   * veículo à vista e morre calado. Quem já está a bordo: nada muda, nada volta.
   */
  function handleVehicleBoard(clientId: string, msg: VehicleBoardMessage, world: HostWorld): HostResult {
    const checked = vehicleRequestScene(clientId, msg.tokenId, world)
    if (checked === null) return { outbound: [] }
    if ('refuse' in checked) return checked.refuse
    const { playerId, scene, token } = checked
    const view = viewNow(playerId, scene, world)
    if (view.tokens.find((t) => t.id === msg.vehicleId)?.embarcavel !== true || !view.tokens.some((t) => t.id === token.id)) return { outbound: [] }
    // CONGELAR FICHA: a ficha congelada a bordo seguraria o veículo; quem LEVA uma congelada também não sobe.
    if (congeladaPresaA(scene.map, [token.id]) !== null) return reply(clientId, { type: 'vehicle.rejected', reason: 'congelado' })
    const result = boardVehicle(scene.map, msg.vehicleId, token.id)
    if (!result.ok) {
      if (result.motivo === 'cheio' || result.motivo === 'longe') return reply(clientId, { type: 'vehicle.rejected', reason: result.motivo })
      return { outbound: [] }
    }
    if (result.map === scene.map) return { outbound: [] }
    return { outbound: [], applyVehicle: { op: 'board', vehicleId: msg.vehicleId, tokenId: token.id, ...backgroundSceneId(scene, world) } }
  }

  /**
   * VEÍCULO — "Descer": a ficha sai da lista e fica onde está; em cima do
   * veículo, vai para a casa livre ao lado (`disembarkSpot`), contando só as
   * fichas que ele vê — desviar de uma escondida diria que há algo ali. Fora de
   * veículo: nada (a tela dele estava atrasada; o snapshot corrige). Se ela era
   * a motorista, o próximo a bordo vira motorista (`driverOf`).
   */
  function handleVehicleLeave(clientId: string, msg: VehicleLeaveMessage, world: HostWorld): HostResult {
    const checked = vehicleRequestScene(clientId, msg.tokenId, world)
    if (checked === null) return { outbound: [] }
    if ('refuse' in checked) return checked.refuse
    const { playerId, scene, token } = checked
    const vehicle = vehicleCarrying(scene.map, token.id)
    if (vehicle === null) return { outbound: [] }
    const seen = new Set(viewNow(playerId, scene, world).tokens.map((t) => t.id))
    // O próprio veículo sempre conta: ela não desce em cima dele.
    const unseen = new Set(scene.map.tokens.filter((t) => !seen.has(t.id) && t.id !== vehicle.id).map((t) => t.id))
    const spot = disembarkSpot(mapaDoPiso(scene.map, pisoDe(token)), vehicle, token, unseen)
    return { outbound: [], applyVehicle: { op: 'leave', tokenId: token.id, x: spot.x, y: spot.y, ...backgroundSceneId(scene, world) } }
  }

  /**
   * Jogador troca o nome e a foto do PRÓPRIO token. A autoridade é aqui: o
   * token precisa existir no mapa do mestre E estar na posse DELE
   * (`ownership`) — sem essa checagem qualquer jogador renomearia o dragão do
   * mestre ou trocaria a cara do personagem do colega.
   *
   * Pedido de quem não é dono morre em silêncio, como o sinal fora do
   * intervalo: não é mensagem malformada (a forma é válida), é pedido que não
   * vale — responder "recusado" só ensinaria quais ids existem no mapa.
   */
  function handleTokenEdit(clientId: string, msg: TokenEditMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    // A tela dele já pôs a edição (otimista) e só volta pelo snapshot seguinte:
    // recusado, o recorte dele precisa sair de novo mesmo sem a cena mudar. Sem
    // broadcast nenhum (a recusa não muda o mundo), só o `resendView` o manda
    // (análise 18/11, 2.2). Sai em toda recusa, com id que existe ou não: não ensina nada.
    const refuse = (): HostResult => {
      lastViews.delete(playerId)
      return resendView(clientId, playerId, world)
    }
    if (!(ownership[playerId] ?? []).includes(msg.tokenId)) return refuse()
    // Ficha EMPRESTADA (ajudante contratado) é do mestre: o jogador anda com ela, não a renomeia.
    // Ficha emprestada (dono fora): quem a joga move, mas o nome e a cara são do dono.
    if (helperLoans.has(msg.tokenId) || loans.get(msg.tokenId)?.borrowerId === playerId) return refuse()
    // O token pode estar em qualquer cena: a ficha é do jogador, não do mapa aberto.
    const scene = allScenes(world).find((s) => s.map.tokens.some((t) => t.id === msg.tokenId))
    if (scene === undefined) return refuse()
    // NPC EMPRESTADO: NPC do mestre dado pelo "Atribuir" anda e vê, mas o nome e a foto são do mestre.
    // A peça do acervo ligada a personagem Jogador é a ficha dele (`npcDoMestre`): essa ele edita.
    const deJogador = personagensDeJogador(world)
    if (scene.map.tokens.some((t) => t.id === msg.tokenId && npcDoMestre(t, deJogador))) return refuse()
    if (msg.image !== undefined) {
      const at = now()
      const last = lastTokenPhotoAt.get(playerId)
      // Descartada: a tela do jogador já mostra a foto nova (edição otimista) e
      // nenhum broadcast a desfaria — para o host a tela dele não mudou. Volta
      // a tela recebida por último, com a foto que vale.
      if (last !== undefined && at - last < TOKEN_PHOTO_MIN_INTERVAL_MS) return resendView(clientId, playerId, world)
      lastTokenPhotoAt.set(playerId, at)
    }
    const fichaComAFoto = typeof msg.image === 'string' ? fichaComAFotoNoRetrato(scene.map.tokens.find((t) => t.id === msg.tokenId), msg.image, world.rpg) : undefined
    return {
      outbound: [],
      applyTokenEdit: { tokenId: msg.tokenId, name: msg.name, image: msg.image, ...backgroundSceneId(scene, world), ...(fichaComAFoto === undefined ? {} : { fichaComAFoto }) },
    }
  }

  /**
   * A FOTO SEGUE A FICHA, do lado do host: a ficha de personagem ligada ao
   * token, com a foto nova no retrato, quando o retrato dela venceria a foto
   * no mapa (`retratoNoToken` do token já com a foto). É o host que grava, e
   * não o Salvar da ficha pelo jogador: o envio dele podia ficar para trás (a
   * ficha ainda salvando, a lista dele sem a ficha) e, com a pasta no Lobby, a
   * mesa recusava o retrato embutido — o retrato velho voltava por cima da foto.
   */
  function fichaComAFotoNoRetrato(token: Token | undefined, foto: string, rpg: RpgDoMundo | undefined): Personagem | undefined {
    const personagemId = token?.characterId ?? null
    if (personagemId === null) return undefined
    const personagem = rpg?.personagens.find((candidato) => candidato.id === personagemId)
    if (personagem === undefined || retratoNoToken({ image: null, imageData: foto }, personagem) === null) return undefined
    return { ...personagem, retrato: foto }
  }

  /**
   * AURA DA FICHA: o jogador liga ou desliga a aura da PRÓPRIA ficha (o mestre
   * é quem escolhe qual). Mesma autoridade do `token.edit`: só o dono, nunca a
   * emprestada nem o NPC do mestre dado pelo "Atribuir". Ficha sem aura (o
   * mestre não deu, ou tirou nesse meio-tempo) recusa: o jogador não cria aura.
   * Recusa em silêncio, com o recorte dele saindo de novo (a tela dele já
   * trocou o interruptor, otimista).
   */
  function handleTokenAura(clientId: string, msg: TokenAuraMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    // A tela dele já trocou (otimista): a recusa reenvia o recorte (`resendView`), senão ficava até outra mudança.
    const refuse = (): HostResult => {
      lastViews.delete(playerId)
      return resendView(clientId, playerId, world)
    }
    if (!(ownership[playerId] ?? []).includes(msg.tokenId)) return refuse()
    if (helperLoans.has(msg.tokenId) || loans.get(msg.tokenId)?.borrowerId === playerId) return refuse()
    const scene = allScenes(world).find((s) => s.map.tokens.some((t) => t.id === msg.tokenId))
    const token = scene?.map.tokens.find((t) => t.id === msg.tokenId)
    if (scene === undefined || token === undefined || npcDoMestre(token, personagensDeJogador(world))) return refuse()
    const aura = lerAura(token.aura)
    if (aura === null) return refuse()
    // Já está como ele pediu: nada a gravar, nada a mandar.
    if (aura.ligada === msg.ligada) return { outbound: [] }
    return { outbound: [], applyTokenEdit: { tokenId: msg.tokenId, auraLigada: msg.ligada, ...backgroundSceneId(scene, world) } }
  }

  /**
   * ITEM QUE ILUMINA: o jogador acende ou apaga um item da mochila da PRÓPRIA
   * ficha. Mesma autoridade do `token.aura` (só o dono; nunca a emprestada nem
   * o NPC do "Atribuir"); a vaga tem de estar na mochila do mapa do mestre e o
   * item, iluminar (`mochilaComAVagaAcesa`). Grava pelo caminho dos itens (o
   * do "Dar a…"), que leva à ficha e espelha nas outras cenas. Recusa em
   * silêncio, com o recorte dele saindo de novo (a tela já trocou, otimista).
   */
  function handleItemAcender(clientId: string, msg: ItemAcenderMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    // A tela dele já trocou (otimista): a recusa reenvia o recorte (`resendView`), senão ficava até outra mudança.
    const refuse = (): HostResult => {
      lastViews.delete(playerId)
      return resendView(clientId, playerId, world)
    }
    // A ficha DELE de verdade (`fichasDoPersonagem`): dono, sem empréstimo, e NPC só a
    // peça do acervo ligada a personagem do tipo Jogador — toda peça do acervo nasce NPC.
    const ficha = fichasDoPersonagem(playerId, world).find(({ token: t }) => t.id === msg.tokenId)
    if (ficha === undefined) return refuse()
    const { scene, token } = ficha
    const vaga = carriedItemsOf(token).find((item) => item.id === msg.itemId)
    if (vaga === undefined || vaga.luz === undefined) return refuse()
    const mochila = mochilaComAVagaAcesa(carriedItemsOf(token), msg.itemId, msg.acesa)
    // Já está como ele pediu: nada a gravar, nada a mandar.
    if (mochila === null) return { outbound: [] }
    return { outbound: [], applyItems: { ...backgroundSceneId(scene, world), mochilas: [{ tokenId: token.id, mochila }], ...autoriaDosItens(playerId) } }
  }

  /**
   * "USAR" FORA DA BATALHA (Fase 8, SISTEMA.md §5.2): a ficha `tokenId` tem de
   * ser DELE de verdade (`fichasDoPersonagem`: sem empréstimo, sem NPC do
   * mestre) e ligada a um personagem; o alvo, uma ficha da MESMA cena. A vaga,
   * o efeito e o gasto a mesa do mestre confere na cópia dela
   * (`options.usarItemFora`): o pedido traz só ids. Valeu: a linha vai ao chat
   * Global (como o aviso do mestre) e a ficha nova chega pelo recorte de sempre.
   */
  function handleItemUsar(clientId: string, msg: ItemUsarMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    const jogador = playerId === undefined ? undefined : players.get(playerId)
    if (playerId === undefined || jogador === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const recusa = (motivo: string): HostResult => reply(clientId, { type: 'item.usar.result', reqId: msg.reqId, ok: false, motivo: motivo.slice(0, ITEM_USAR_MOTIVO_MAX) })
    if (statusOf(playerId) !== 'playing') return recusa('Você ainda não está na mesa')
    const usar = options.usarItemFora
    if (usar === undefined) return recusa('O mestre não usa item pela rede nesta versão')
    const ficha = fichasDoPersonagem(playerId, world).find(({ token: candidato }) => candidato.id === msg.tokenId)
    // Segurança (aceite 3 da Fase 8): a ficha de outro (ou emprestada) cai aqui, antes de qualquer leitura da mochila.
    if (ficha === undefined || ficha.token.characterId === null) return recusa('Esta ficha não é sua')
    const alvo = ficha.scene.map.tokens.find((candidato) => candidato.id === msg.alvoTokenId)
    if (alvo === undefined || alvo.characterId === null) return recusa('Quem recebe precisa ser você ou uma ficha de jogador nesta cena')
    const feito = usar({
      sceneKey: ficha.scene.sceneId ?? ficha.scene.map.id,
      tokenId: ficha.token.id,
      personagemId: ficha.token.characterId,
      vagaId: msg.vagaId,
      alvoPersonagemId: alvo.characterId,
      quem: nomeDoJogadorNoHistorico(jogador.name),
    })
    if (!feito.ok) return recusa(feito.motivo)
    const { sent: _saiu, ...doChat } = masterChatSend(feito.texto)
    return { ...doChat, outbound: [...doChat.outbound, { clientId, msg: { type: 'item.usar.result', reqId: msg.reqId, ok: true } }] }
  }

  /**
   * A MOCHILA DO JOGADOR NA LAN (itens refeitos, E5b; o contrato com a tela é `protocoloDaMochila.ts`):
   * equipar, guardar, recarregar fora da batalha, dar e largar com quantidade, na ficha DELE de verdade
   * (`fichasDoPersonagem`: sem empréstimo nem NPC do mestre). As regras são as da mochila do mestre
   * (`lib/mochila/armaNaMochila.ts`) com o Acervo do app (`options.acervoDaMochila`; sem ele, o que a
   * vaga traz). Valeu: grava pelo caminho dos itens (o do "Dar a…", que leva à ficha) e responde
   * `mochila.resultado` só a quem pediu; a mochila nova chega no recorte seguinte.
   */
  function handleMochila(clientId: string, msg: MochilaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const recusa = (motivo: string): HostResult => ({ outbound: [], respostaDaMochila: { clientId, msg: { type: 'mochila.resultado', reqId: msg.reqId, ok: false, motivo: motivo.slice(0, MOCHILA_MOTIVO_MAX) } } })
    if (statusOf(playerId) !== 'playing') return recusa('Você ainda não está na mesa')
    const ficha = fichasDoPersonagem(playerId, world).find(({ token }) => token.id === msg.tokenId)
    if (ficha === undefined) return recusa('Esta ficha não é sua')
    const { scene, token } = ficha
    const acervo = options.acervoDaMochila?.() ?? ACERVO_DA_VAGA
    const mochila = carriedItemsOf(token)
    const ok: HostResult = { outbound: [], respostaDaMochila: { clientId, msg: { type: 'mochila.resultado', reqId: msg.reqId, ok: true } } }
    const feito = (change: ItemChange): HostResult => ({ ...ok, applyItems: { ...backgroundSceneId(scene, world), ...change, ...autoriaDosItens(playerId) } })
    switch (msg.type) {
      case 'mochila.equipar': {
        const personagem = token.characterId === null ? undefined : world.rpg?.personagens.find((candidato) => candidato.id === token.characterId)
        const limite = personagem === undefined ? null : limiteDeArmas(personagem)
        const nova = msg.equipado ? equiparNaMochila(mochila, msg.vagaId, limite, personagem?.nome ?? token.name, acervo) : guardarNaMochila(mochila, msg.vagaId)
        if (ehRecusa(nova)) return recusa(nova.recusa)
        // Já estava como ele pediu: nada a gravar.
        if (nova.length === mochila.length && nova.every((vaga, i) => vaga === mochila[i])) return ok
        return feito({ mochilas: [{ tokenId: token.id, mochila: nova }] })
      }
      case 'mochila.recarregar': {
        // Na batalha a recarga gasta a ação da vez (decisão 3): é da batalha, não daqui.
        if (emBatalha(scene)) return recusa('Na batalha, recarregue pela sua vez.')
        const feita = recarregarForaDaBatalha(mochila, msg.armaVagaId, msg.balaVagaId, acervo, randomId())
        return ehRecusa(feita) ? recusa(feita.recusa) : feito({ mochilas: [{ tokenId: token.id, mochila: feita.mochila }] })
      }
      case 'mochila.dar':
        return darDaMochila(playerId, msg, ficha, acervo, recusa, feito, world)
      case 'mochila.largar':
        return largarDaMochila(msg, ficha, acervo, recusa, feito)
      case 'mochila.soltar': {
        // Inventário no painel (04/12/2026): o item arrastado cai na casa onde o jogador soltou, até 1 casa da ficha;
        // a mesma régua que acendeu as casas na tela, conferida de novo aqui com o mapa inteiro (paredes que ele não vê).
        const motivo = motivoParaNaoSoltar(scene.map, token, { col: msg.col, row: msg.row })
        if (motivo !== null) return recusa(motivo)
        return largarDaMochila(msg, ficha, acervo, recusa, feito, centroDaCasaDoMapa({ col: msg.col, row: msg.row }, scene.map.grid))
      }
      case 'mochila.padrao': {
        // Bugs de 28/11/2026: o dono marca a "Arma padrão" pela tela dele, pela mesma regra do mestre (só arma equipada).
        const nova = mochilaComArmaPadrao(mochila, msg.vagaId, msg.marcar, acervo)
        if (ehRecusa(nova)) return recusa(nova.recusa)
        if (nova.every((vaga, i) => vaga.armaPadrao === mochila[i]?.armaPadrao)) return ok
        return feito({ mochilas: [{ tokenId: token.id, mochila: nova }] })
      }
    }
  }

  /**
   * "Largar no chão" COM QUANTIDADE (E5b): `quantidade` da vaga cai ao lado da ficha, no piso dela, pela
   * regra do largar de sempre (`dropItemChange`: imagem no chão ou estrela, todos os dados). A arma vai
   * vazia e guardada (A8): as balas do pente voltam antes para a mochila; o aceso fica.
   */
  function largarDaMochila(
    msg: Pick<MochilaLargarMessage, 'vagaId' | 'quantidade'>,
    ficha: { token: Token; scene: HostScene },
    acervo: AcervoDaMochila,
    recusa: (motivo: string) => HostResult,
    feito: (change: ItemChange) => HostResult,
    /** Onde cai (o meio da casa do `mochila.soltar`); ausente = onde a ficha está, o largar de sempre. */
    onde?: { x: number; y: number },
  ): HostResult {
    const { scene, token } = ficha
    const mochila = carriedItemsOf(token)
    const vaga = mochila.find((item) => item.id === msg.vagaId)
    if (vaga === undefined) return recusa('O item já não está na mochila.')
    const tem = quantidadeDe(vaga)
    if (msg.quantidade > tem) return recusa(`Você só tem ${tem} ${vaga.nome}.`)
    const resta = tem - msg.quantidade
    const queCai = pilhaCom(vagaQueSai(vagaApagada(vaga)), msg.quantidade)
    // O largar de sempre sobre uma mochila só com o que cai: a mochila de verdade é a de baixo.
    const noChao = dropItemChange(scene.map, { ...token, ...onde, mochila: [queCai] }, vaga.id, randomId())
    if (noChao === null) return recusa(`Não deu para largar ${vaga.nome}.`)
    const fica = resta > 0 ? mochila.map((item) => (item === vaga ? pilhaCom(item, resta) : item)) : semAVaga(mochila, vaga.id, acervo)
    return feito({ ...noChao, mochilas: [{ tokenId: token.id, mochila: fica }] })
  }

  /** A mochila sem a vaga que saiu inteira; a arma devolve antes as balas do pente à mochila (A8). */
  function semAVaga(mochila: readonly CarriedItem[], vagaId: string, acervo: AcervoDaMochila): CarriedItem[] {
    return mochilaComOPenteDevolvido(mochila, vagaId, acervo, randomId()).mochila.filter((item) => item.id !== vagaId)
  }

  /**
   * "Dar a…" COM QUANTIDADE (E5b): `quantidade` da vaga a um COLEGA (ficha de outro jogador) que ele vê
   * agora e que está encostado, como o `item.give`. A pilha do mesmo item do Acervo soma na dele
   * (`mochilaComItemDoAcervo`, a regra do "Dar a…" do mestre); o que não coube fica com quem deu. A
   * vaga que sai inteira devolve antes as balas do pente à mochila de quem deu (A8) e vai guardada.
   */
  function darDaMochila(
    playerId: string,
    msg: MochilaDarMessage,
    ficha: { token: Token; scene: HostScene },
    acervo: AcervoDaMochila,
    recusa: (motivo: string) => HostResult,
    feito: (change: ItemChange) => HostResult,
    world: HostWorld,
  ): HostResult {
    const { scene, token } = ficha
    const map = scene.map
    const owned = new Set(ownership[playerId] ?? [])
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
    const giverSeen = view.map.tokens.find((t) => t.id === token.id)
    const targetSeen = view.map.tokens.find((t) => t.id === msg.paraTokenId && !owned.has(t.id))
    const target = map.tokens.find((t) => t.id === msg.paraTokenId)
    if (giverSeen === undefined || targetSeen === undefined || target === undefined || !isOtherPlayersToken(playerId, msg.paraTokenId)) {
      return recusa('Só dá para dar a um colega que você vê nesta cena.')
    }
    if (!tokensTouch(giverSeen, targetSeen, map.grid)) return recusa(`Chegue perto de ${nomeOuAlguem(targetSeen.name)} para dar.`)
    const passado = passarDaMochila(token, target, targetSeen.name, msg.vagaId, msg.quantidade, acervo)
    return typeof passado === 'string' ? recusa(passado) : feito(passado.change)
  }

  /**
   * O dar de uma ficha a outra, já encostadas (o colega do `mochila.dar`, o NPC do `troca.dar`): a regra da
   * batalha, a vaga, quantos cabem. A pilha do mesmo item do Acervo soma na de quem recebe; o que não coube fica
   * com quem deu. Devolve a mudança e o que foi ("Faca ×2"), ou a frase da recusa.
   */
  function passarDaMochila(token: Token, target: Token, targetSeenName: string, vagaId: string, quantidade: number, acervo: AcervoDaMochila): { change: ItemChange; oQue: string; imagem?: string } | string {
    // Decisão 9: na batalha, item só vai para aliado (quem está do outro lado NAQUELA luta recusa, como no "Dar a…" do mestre).
    if (token.characterId !== null && target.characterId !== null) {
      const naLuta = options.motivoDoDarNaLuta?.(token.characterId, target.characterId) ?? null
      if (naLuta !== null) return naLuta
    }
    const mochila = carriedItemsOf(token)
    const vaga = mochila.find((item) => item.id === vagaId)
    if (vaga === undefined) return 'O item já não está na mochila.'
    const tem = quantidadeDe(vaga)
    if (quantidade > tem) return `Você só tem ${tem} ${vaga.nome}.`
    // Só os dados da coisa vão: o aceso, o equipado e o pente são de quem tinha (`vagaQueSai`, como no `passarAoAliado`).
    const recebeu = mochilaComItemDoAcervo(carriedItemsOf(target), vagaQueSai(vagaApagada(vaga)), quantidade, randomId())
    if (recebeu === null || recebeu.entraram < 1) return `A mochila de ${nomeOuAlguem(targetSeenName)} não cabe mais ${vaga.nome}.`
    const resta = tem - recebeu.entraram
    const doador = resta > 0 ? mochila.map((item) => (item === vaga ? pilhaCom(item, resta) : item)) : semAVaga(mochila, vaga.id, acervo)
    const change: ItemChange = {
      mochilas: [
        { tokenId: token.id, mochila: doador },
        { tokenId: target.id, mochila: recebeu.mochila },
      ],
    }
    const oQue = recebeu.entraram > 1 ? `${vaga.nome} ×${recebeu.entraram}` : vaga.nome
    return vaga.imagem === undefined || vaga.imagem === null ? { change, oQue } : { change, oQue, imagem: vaga.imagem }
  }

  /**
   * TROCA COM NPC (N1, pedido do dono de 02/12; `protocoloDaTroca.ts`): confere o pedido contra o mundo de AGORA,
   * no pedido e de novo no "Aceitar" do mestre. O alvo é um NPC (ficha que não é de jogador nenhum) que ele VÊ e
   * que está ENCOSTADO numa ficha dele; o item é da ficha dele de verdade (`fichasDoPersonagem`), e as moedas saem
   * da primeira ficha dele encostada que tem o bastante (a régua do `coins.give`). Devolve a mudança ou a frase.
   */
  function conferirTrocaComNpc(
    playerId: string,
    msg: TrocaPlayerMessage,
    world: HostWorld,
  ): { scene: HostScene; change: ItemChange; deNome: string; paraNome: string; quem: string; oQue: string; imagem?: string } | string {
    const naoEhNpc = 'Só dá para pedir isso a um NPC que você vê nesta cena.'
    const owned = new Set(ownership[playerId] ?? [])
    const ehNpc = (tokenId: string) => !owned.has(tokenId) && !isOtherPlayersToken(playerId, tokenId)
    if (msg.type === 'troca.dar') {
      const ficha = fichasDoPersonagem(playerId, world).find(({ token }) => token.id === msg.tokenId)
      if (ficha === undefined) return 'Esta ficha não é sua'
      const { scene, token } = ficha
      const map = scene.map
      const memory = memoryFor(playerId, map, world)
      const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
      const giverSeen = view.map.tokens.find((t) => t.id === token.id)
      const targetSeen = view.map.tokens.find((t) => t.id === msg.paraTokenId)
      const target = map.tokens.find((t) => t.id === msg.paraTokenId)
      if (giverSeen === undefined || targetSeen === undefined || target === undefined || !ehNpc(target.id)) return naoEhNpc
      if (!tokensTouch(giverSeen, targetSeen, map.grid)) return `Chegue perto de ${nomeOuAlguem(targetSeen.name)} para dar.`
      const passado = passarDaMochila(token, target, targetSeen.name, msg.vagaId, msg.quantidade, options.acervoDaMochila?.() ?? ACERVO_DA_VAGA)
      if (typeof passado === 'string') return passado
      return { scene, ...passado, deNome: nomeOuAlguem(token.name), paraNome: nomeOuAlguem(target.name), quem: nomeOuAlguem(targetSeen.name) }
    }
    const scene = sceneFor(playerId, world)
    if (scene === null) return naoEhNpc
    const map = scene.map
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
    const targetSeen = view.map.tokens.find((t) => t.id === msg.paraTokenId)
    const target = map.tokens.find((t) => t.id === msg.paraTokenId)
    if (targetSeen === undefined || target === undefined || !ehNpc(target.id)) return naoEhNpc
    const touching = view.map.tokens.filter((t) => owned.has(t.id) && tokensTouch(t, targetSeen, map.grid))
    if (touching.length === 0) return `Chegue perto de ${nomeOuAlguem(targetSeen.name)} para pagar.`
    for (const seen of touching) {
      const giver = map.tokens.find((t) => t.id === seen.id)
      const change = giver === undefined ? null : payCoinsChange(giver, target, msg.moedas)
      if (giver !== undefined && change !== null) {
        return { scene, change, deNome: nomeOuAlguem(giver.name), paraNome: nomeOuAlguem(target.name), quem: nomeOuAlguem(targetSeen.name), oQue: moedasLabel(msg.moedas) }
      }
    }
    return 'A sua ficha ao lado dele não tem tantas moedas.'
  }

  /** N2: os jogadores donos da ficha `tokenId` (o "Atribuir" pode dar a mesma ficha a mais de um). */
  const donosDaFicha = (tokenId: string): string[] => Object.entries(ownership).flatMap(([playerId, ids]) => (ids.includes(tokenId) ? [playerId] : []))

  /** N2: o NPC (ficha de jogador nenhum) e a cena dele, em qualquer cena servida. */
  const npcNaCena = (npcTokenId: string, world: HostWorld): { scene: HostScene; npc: Token } | null => {
    if (donosDaFicha(npcTokenId).length > 0) return null
    for (const scene of allScenes(world)) {
      const npc = scene.map.tokens.find((t) => t.id === npcTokenId)
      if (npc !== undefined) return { scene, npc }
    }
    return null
  }

  /** N2: as fichas de jogador ENCOSTADAS no NPC, na cena dele (a régua do dar entre colegas, `tokensTouch`). */
  const alvosDaEntrega = (scene: HostScene, npc: Token): AlvoDaEntrega[] =>
    scene.map.tokens.flatMap((t) => {
      const donos = donosDaFicha(t.id)
      if (t.id === npc.id || donos.length === 0 || !tokensTouch(t, npc, scene.map.grid)) return []
      const jogador = donos.flatMap((playerId) => players.get(playerId)?.name ?? []).join(', ')
      return [{ tokenId: t.id, nome: nomeOuAlguem(t.name), jogador: jogador === '' ? 'Jogador' : jogador }]
    })

  /**
   * N2: "Hector 2 te entregou …" a cada dono da ficha `tokenId` que está jogando. `de` = quem entregou, pelo nome
   * que a mesa mostra ("Nome para os jogadores"; sem nome, "Alguém"); `null` = ninguém no mapa, "Alguém".
   */
  const avisosDaEntrega = (tokenId: string, de: Token | null, verbo: TrocaEntregueMessage['verbo'], oQue: string, imagem: string | undefined): { clientId: string; msg: TrocaEntregueMessage }[] => {
    const quem = de === null ? 'Alguém' : nomeOuAlguem(tokenAsSeenByPlayer(de, false).name)
    return donosDaFicha(tokenId).flatMap((playerId) => {
      const clientId = players.get(playerId)?.clientId ?? null
      if (clientId === null || statusOf(playerId) !== 'playing') return []
      return [{ clientId, msg: { type: 'troca.entregue' as const, quem, verbo, oQue, ...(imagem !== undefined ? { imagem } : {}) } }]
    })
  }

  /**
   * N2: a mudança do que o NPC entrega à ficha `para`. Da mochila, pelo `passarDaMochila` (o mesmo dar entre
   * fichas, com a regra da batalha); do Acervo, nasce na mochila dele (a mesma regra da batalha, nada sai do NPC);
   * moedas, pela régua do "Pagar a…". Devolve a mudança e o que foi, ou a frase da recusa (que o mestre lê).
   */
  function mudancaDaEntrega(npc: Token, para: Token, origem: EntregaDoNpc['origem']): { change: ItemChange; verbo: TrocaEntregueMessage['verbo']; oQue: string; imagem?: string } | string {
    if (origem.de === 'mochila') {
      const passado = passarDaMochila(npc, para, para.name, origem.vagaId, origem.quantidade, options.acervoDaMochila?.() ?? ACERVO_DA_VAGA)
      return typeof passado === 'string' ? passado : { ...passado, verbo: 'entregou' }
    }
    if (origem.de === 'moedas') {
      const change = payCoinsChange(npc, para, origem.moedas)
      return change === null ? `${nomeOuAlguem(npc.name)} não tem ${moedasLabel(origem.moedas)} para entregar.` : { change, verbo: 'pagou', oQue: moedasLabel(origem.moedas) }
    }
    if (npc.characterId !== null && para.characterId !== null) {
      const naLuta = options.motivoDoDarNaLuta?.(npc.characterId, para.characterId) ?? null
      if (naLuta !== null) return naLuta
    }
    const nome = cleanItemName(origem.item.nome)
    const recebeu = mochilaComItemDoAcervo(carriedItemsOf(para), origem.item, origem.quantidade, randomId())
    if (recebeu === null) return 'O item precisa de um nome.'
    if (recebeu.entraram < 1) return `A mochila de ${nomeOuAlguem(para.name)} não cabe mais ${nome}.`
    const imagem = recebeu.mochila.find((vaga) => vaga.id === recebeu.vagaId)?.imagem
    const oQue = recebeu.entraram > 1 ? `${nome} ×${recebeu.entraram}` : nome
    const change: ItemChange = { mochilas: [{ tokenId: para.id, mochila: recebeu.mochila }] }
    return typeof imagem === 'string' ? { change, verbo: 'entregou', oQue, imagem } : { change, verbo: 'entregou', oQue }
  }

  /** Quantos pedidos ao NPC um jogador pode ter esperando o mestre ao mesmo tempo. */
  const PEDIDOS_AO_NPC_MAX = 3

  /** A resposta do pedido ao NPC, só a quem pediu. */
  const respostaDaTroca = (clientId: string, reqId: string, estado: EstadoDaTroca, extra: Pick<TrocaResultadoMessage, 'oQue' | 'quem' | 'motivo'>): HostResult => ({
    outbound: [],
    respostaDaTroca: { clientId, msg: { type: 'troca.resultado', reqId, estado, ...extra, ...(extra.motivo !== undefined ? { motivo: extra.motivo.slice(0, TROCA_MOTIVO_MAX) } : {}) } },
  })

  /** `troca.dar` e `troca.pagar`: confere, guarda o pedido e responde `aguarda`; a linha vai à caixa do mestre. */
  function handleTroca(clientId: string, msg: TrocaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return respostaDaTroca(clientId, msg.reqId, 'invalido', { motivo: 'Você ainda não está na mesa' })
    const meus = [...pedidosAoNpc.values()].filter((pedido) => pedido.playerId === playerId).length
    if (meus >= PEDIDOS_AO_NPC_MAX) return respostaDaTroca(clientId, msg.reqId, 'invalido', { motivo: 'Seus pedidos ainda esperam o mestre.' })
    const conferido = conferirTrocaComNpc(playerId, msg, world)
    if (typeof conferido === 'string') return respostaDaTroca(clientId, msg.reqId, 'invalido', { motivo: conferido })
    const requestId = randomId()
    pedidosAoNpc.set(requestId, { playerId, msg })
    const pedido: PedidoAoNpc = {
      requestId,
      playerName: players.get(playerId)?.name ?? 'Jogador',
      deNome: conferido.deNome,
      paraNome: conferido.paraNome,
      verbo: msg.type === 'troca.dar' ? 'dar' : 'pagar',
      oQue: conferido.oQue,
      ...(conferido.imagem !== undefined ? { imagem: conferido.imagem } : {}),
      ...backgroundSceneName(conferido.scene, world),
    }
    return { ...respostaDaTroca(clientId, msg.reqId, 'aguarda', { oQue: conferido.oQue, quem: conferido.quem }), pedidoAoNpc: pedido }
  }

  /**
   * FICHA DE PERSONAGEM — as fichas (tokens) do jogador que podem ter a ficha
   * de personagem DELE: as que ele tem de verdade, em qualquer cena. Ficam de
   * fora as mesmas que o `token.edit` recusa: a emprestada (ajudante
   * contratado, ou a do dono que saiu) e o NPC do mestre dado pelo "Atribuir"
   * — a ficha de personagem delas é de outro, ou do mestre. Exceção: a peça
   * marcada NPC (toda peça do acervo nasce assim) que o mestre ligou a um
   * personagem do tipo Jogador é a ficha desse jogador (`npcDoMestre`; o
   * `token.edit`, o `token.aura` e o recorte, sem a marca `emprestada`, seguem a mesma régua).
   */
  const fichasDoPersonagem = (playerId: string, world: HostWorld): { token: Token; scene: HostScene }[] => {
    const achadas: { token: Token; scene: HostScene }[] = []
    const deJogador = personagensDeJogador(world)
    for (const tokenId of ownership[playerId] ?? []) {
      if (helperLoans.has(tokenId) || loans.get(tokenId)?.borrowerId === playerId) continue
      for (const scene of allScenes(world)) {
        const token = scene.map.tokens.find((t) => t.id === tokenId)
        if (token === undefined) continue
        if (!npcDoMestre(token, deJogador)) achadas.push({ token, scene })
        break
      }
    }
    return achadas
  }

  /** Os ids dos personagens do tipo Jogador da aventura (a régua de `npcDoMestre`). */
  const personagensDeJogador = (world: HostWorld): ReadonlySet<string> =>
    new Set((world.rpg?.personagens ?? []).filter((personagem) => personagem.tipo === 'jogador').map((personagem) => personagem.id))

  /**
   * A ficha `npc` é do mestre (o jogador anda com ela, mas nome, foto e aura são do mestre), fora a peça do
   * acervo ligada a um personagem do tipo Jogador: essa é a ficha do jogador. Uma régua só para
   * `fichasDoPersonagem`, `token.edit`, `token.aura` e a marca `emprestada` do recorte.
   */
  const npcDoMestre = (token: Token, deJogador: ReadonlySet<string>): boolean =>
    token.npc === true && (token.characterId === null || !deJogador.has(token.characterId))

  /** O que a tela do jogador recebe: os personagens das fichas dele, na ordem da aventura, e as fichas, com ou sem personagem. */
  const personagensDoJogador = (playerId: string, world: HostWorld, rpg: RpgDoMundo): { personagens: Personagem[]; tokens: TokenDoPersonagem[] } => {
    const existentes = new Set(rpg.personagens.map((personagem) => personagem.id))
    const tokens = fichasDoPersonagem(playerId, world).map(({ token }) => ({
      tokenId: token.id,
      nome: token.name,
      // Ligado a personagem que o mestre apagou: para o jogador, a ficha está sem personagem.
      personagemId: token.characterId !== null && existentes.has(token.characterId) ? token.characterId : null,
    }))
    const ligados = new Set(tokens.map((token) => token.personagemId))
    return { personagens: rpg.personagens.filter((personagem) => ligados.has(personagem.id)), tokens }
  }

  const mesmasReferencias = (a: readonly Personagem[], b: readonly Personagem[]): boolean => a.length === b.length && a.every((personagem, i) => personagem === b[i])

  /** BATALHA F1: os personagens ligados às fichas que são dele de verdade (`fichasDoPersonagem`: sem as emprestadas). */
  const meusPersonagensDe = (playerId: string, world: HostWorld): Set<string> =>
    new Set(fichasDoPersonagem(playerId, world).flatMap(({ token }) => (token.characterId === null ? [] : [token.characterId])))

  /** BATALHA F2: tokenId → personagemId das fichas que são dele de verdade (as mesmas de `meusPersonagensDe`). */
  const personagemDasFichasDe = (playerId: string, world: HostWorld): Map<string, string> => {
    const mapa = new Map<string, string>()
    for (const { token } of fichasDoPersonagem(playerId, world)) if (token.characterId !== null) mapa.set(token.id, token.characterId)
    return mapa
  }

  /**
   * BATALHA F1 — onde a conexão está na batalha: a cena DELE, em batalha, e as
   * fichas que a tela dele tem dessa cena (`fichasDaTela`). Tela ainda de outra
   * cena (a nova não saiu) conta como fora: nenhuma carta sai de um recorte
   * que não é o da cena. `null` também sem ponte, sem ficha ou fora de batalha.
   */
  const lugarNaBatalha = (playerId: string, world: HostWorld): LugarNaBatalha | null => {
    if ((options.ponteDaBatalha === undefined && options.ponteDaBatalhaDBT === undefined) || statusOf(playerId) !== 'playing') return null
    const scene = sceneFor(playerId, world)
    if (scene === null || !emBatalha(scene)) return null
    const tela = fichasDaTela.get(playerId)
    if (tela === undefined || tela.mapId !== scene.map.id) return null
    const personagemDaFicha = personagemDasFichasDe(playerId, world)
    const sceneKey = tableSceneKey(scene)
    const meusPersonagens = new Set(personagemDaFicha.values())
    // COMPANION: na batalha, o token do companion de um personagem dele também é "dele" (a vez, o menu, o Passar).
    // Só aqui: fora da batalha a posse não muda (a névoa e o mapa seguem o `ownership`).
    const meusTokens = new Set([...(ownership[playerId] ?? []), ...tokensDosCompanionsDe(options.ponteDaBatalha?.cena(sceneKey)?.turnos, meusPersonagens)])
    return {
      sceneKey,
      meusTokens,
      fichasNaTela: tela.fichas,
      meusPersonagens,
      personagemDaFicha,
      tela: { mapaDoAlcance: (tokenId) => mapaDoAlcanceDaTela(playerId, scene.map.id, tokenId) },
    }
  }

  /**
   * Fase C do alcance (ALCANCE.md §5): as paredes da conta das casas acesas do pedido do jogador,
   * do recorte que saiu para ele (`telaDoJogador`), no piso da ficha como ele a vê. Assim a recusa
   * nunca conta que existe parede secreta. Sem tela dessa cena, ou a ficha fora dela: `null` (sem
   * parede, só a distância).
   */
  function mapaDoAlcanceDaTela(playerId: string, mapId: string, tokenId: string): MapaDoAlcance | null {
    const recorte = telaDoJogador.get(playerId)
    const ficha = recorte === undefined || recorte.id !== mapId ? undefined : recorte.tokens.find((token) => token.id === tokenId)
    return recorte === undefined || ficha === undefined || !(recorte.grid > 0) ? null : mapaDoAlcance(recorte, pisoDe(ficha))
  }

  /** O nome no registro passa pela mesma regra do histórico da ficha: o jogador chamado "Mestre" vira "Mestre (jogador)". */
  const conexaoNaBatalha = (clientId: string, playerId: string, world: HostWorld): ConexaoNaBatalha => ({
    clientId,
    playerId,
    nome: nomeDoJogadorNoHistorico(players.get(playerId)?.name ?? ''),
    lugar: lugarNaBatalha(playerId, world),
  })

  const conexoesNaBatalha = (world: HostWorld): ConexaoNaBatalha[] => [...byClient].map(([clientId, playerId]) => conexaoNaBatalha(clientId, playerId, world))

  /** BATALHA DBT: a mesma conexão, mais os metros por casa do mapa da cena (o deslocamento em casas da vista). */
  const conexaoNaBatalhaDBT = (clientId: string, playerId: string, world: HostWorld): ConexaoNaBatalhaDBT => {
    const conexao = conexaoNaBatalha(clientId, playerId, world)
    const scene = conexao.lugar === null ? null : sceneFor(playerId, world)
    return conexao.lugar === null || scene === null ? conexao : { ...conexao, lugar: { ...conexao.lugar, metrosPorCasa: metrosPorCasa(scene.map.scale) } }
  }

  const conexoesNaBatalhaDBT = (world: HostWorld): ConexaoNaBatalhaDBT[] => [...byClient].map(([clientId, playerId]) => conexaoNaBatalhaDBT(clientId, playerId, world))

  /**
   * O sistema e os personagens que a conexão ainda não tem. Sem `world.rpg`
   * (mapa solto): quem nunca recebeu nada não recebe; quem recebeu (o mestre
   * fechou a aventura) recebe o vazio, uma vez.
   */
  const personagensUpdate = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    const enviado = personagensEnviados.get(clientId)
    const rpg = world.rpg
    if (rpg === undefined) {
      if (enviado === undefined) return []
      personagensEnviados.delete(clientId)
      return [
        { clientId, msg: { type: 'rpg.sistema', sistema: null } },
        { clientId, msg: { type: 'personagens', personagens: [], tokens: [] } },
      ]
    }
    const { personagens, tokens } = personagensDoJogador(playerId, world, rpg)
    const chave = JSON.stringify(tokens)
    const outbound: Outbound[] = []
    if (enviado === undefined || enviado.sistema !== rpg.sistema) outbound.push({ clientId, msg: mensagemDoSistema(rpg.sistema) })
    const mandaFichas = enviado === undefined || enviado.tokens !== chave || !mesmasReferencias(enviado.personagens, personagens)
    if (mandaFichas) outbound.push({ clientId, msg: { type: 'personagens', personagens: personagens.map(paraOFio), tokens } })
    personagensEnviados.set(clientId, { sistema: rpg.sistema, personagens, tokens: chave, marca: mandaFichas || enviado === undefined ? marcaDaBase() : enviado.marca })
    return outbound
  }

  /**
   * O sistema como vai ao jogador: sem o livro de regras, que vai à parte e
   * só a quem o pede (`handleLivroPedir`); no lugar dele, o resumo.
   */
  const mensagemDoSistema = (sistema: SistemaDeRpg | null): HostMessage => {
    if (sistema === null) return { type: 'rpg.sistema', sistema: null }
    const livro = resumoDoLivro(sistema)
    return livro === null ? { type: 'rpg.sistema', sistema: sistemaSemLivro(sistema) } : { type: 'rpg.sistema', sistema: sistemaSemLivro(sistema), livro }
  }

  /** A cada broadcast: cada conexão recebe só o que mudou PARA ELA (o mestre editou a ficha dela, ela ganhou ou perdeu ficha). */
  const syncPersonagens = (world: HostWorld): Outbound[] => {
    // Conexão que caiu ou saiu não recebe mais nada: a chave dela só ocuparia memória.
    for (const clientId of personagensEnviados.keys()) {
      if (!byClient.has(clientId)) personagensEnviados.delete(clientId)
    }
    for (const clientId of criadasEnviadas.keys()) {
      if (!byClient.has(clientId)) criadasEnviadas.delete(clientId)
    }
    return [...byClient].flatMap(([clientId, playerId]) => [...personagensUpdate(clientId, playerId, world), ...criadasUpdate(clientId, playerId, world)])
  }

  /**
   * LINHA 6 DA FILA DO LABORATÓRIO (a (g) da LC-3c fora da batalha): as criadas que as fichas DELE nomeiam
   * (`criadasNasFichas`, a régua do recorte da batalha), só as fichas que são dele de verdade (`personagensDoJogador`:
   * sem a emprestada, sem o NPC do mestre), no recorte do jogador. Sai só quando muda (a entrada, a lista do mestre, a
   * ficha dele); o mapa solto (sem `rpg`) manda o vazio a quem tinha alguma.
   */
  const criadasUpdate = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    const enviada = criadasEnviadas.get(clientId)
    const rpg = world.rpg
    const personagens = rpg === undefined ? [] : personagensDoJogador(playerId, world, rpg).personagens
    const criadas = rpg?.condicoesCriadas
    if (enviada !== undefined && enviada.criadas === criadas && mesmasReferencias(enviada.personagens, personagens)) return []
    const condicoes = criadas === undefined ? [] : criadasNasFichas(personagens, criadas)
    const texto = JSON.stringify(condicoes)
    const antes = enviada === undefined ? '[]' : enviada.texto
    criadasEnviadas.set(clientId, { personagens, criadas, texto })
    return texto === antes ? [] : [{ clientId, msg: { type: 'condicoes.criadas', condicoes } }]
  }

  /** Mais um pedido de ficha do jogador na janela; `false` = passou do teto (`PERSONAGEM_PEDIDOS_POR_JANELA`). */
  const cabePedidoDePersonagem = (playerId: string): boolean => {
    const agora = now()
    const recentes = (pedidosDePersonagem.get(playerId) ?? []).filter((at) => agora - at < PERSONAGEM_JANELA_MS)
    const cabe = recentes.length < PERSONAGEM_PEDIDOS_POR_JANELA
    pedidosDePersonagem.set(playerId, cabe ? [...recentes, agora] : recentes)
    return cabe
  }

  const resultadoDePersonagem = (clientId: string, reqId: string, ok: boolean, personagemId?: string): Outbound => ({
    clientId,
    msg: personagemId === undefined ? { type: 'personagem.resultado', reqId, ok } : { type: 'personagem.resultado', reqId, ok, personagemId },
  })

  /**
   * O mundo como fica depois do pedido aceito: o personagem gravado e, na
   * criação, a ficha ligada a ele. Só para montar a resposta — quem grava de
   * verdade é o integrador (`applyPersonagem`).
   */
  const mundoComPersonagem = (world: HostWorld, rpg: RpgDoMundo, personagem: Personagem, ligarTokenId?: string): HostWorld => {
    const existe = rpg.personagens.some((atual) => atual.id === personagem.id)
    const personagens = existe ? rpg.personagens.map((atual) => (atual.id === personagem.id ? personagem : atual)) : [...rpg.personagens, personagem]
    const ligar = (scene: HostScene): HostScene =>
      ligarTokenId === undefined || !scene.map.tokens.some((t) => t.id === ligarTokenId)
        ? scene
        : { ...scene, map: { ...scene.map, tokens: scene.map.tokens.map((t) => (t.id === ligarTokenId ? { ...t, characterId: personagem.id } : t)) } }
    return { ...world, open: ligar(world.open), background: world.background.map(ligar), rpg: { ...rpg, personagens } }
  }

  /**
   * Pedido aceito: a ficha nova vai JÁ a quem pediu, antes da resposta — a
   * tela sai da edição com a ficha certa, sem piscar a de antes. O integrador
   * grava o mesmo objeto, e o broadcast seguinte não a manda de novo.
   */
  const personagemAceito = (clientId: string, playerId: string, reqId: string, world: HostWorld, rpg: RpgDoMundo, aplicado: AppliedPersonagem): HostResult => {
    const depois = mundoComPersonagem(world, rpg, aplicado.personagem, aplicado.ligarTokenId)
    const criado = aplicado.ligarTokenId === undefined ? undefined : aplicado.personagem.id
    return { outbound: [...personagensUpdate(clientId, playerId, depois), ...criadasUpdate(clientId, playerId, depois), resultadoDePersonagem(clientId, reqId, true, criado)], applyPersonagem: aplicado }
  }

  /** Mais um pedido do livro na janela; `false` = passou do teto (`LIVRO_PEDIDOS_POR_JANELA`). */
  const cabePedidoDoLivro = (playerId: string): boolean => {
    const agora = now()
    const recentes = (pedidosDoLivro.get(playerId) ?? []).filter((at) => agora - at < LIVRO_JANELA_MS)
    const cabe = recentes.length < LIVRO_PEDIDOS_POR_JANELA
    pedidosDoLivro.set(playerId, cabe ? [...recentes, agora] : recentes)
    return cabe
  }

  /** As partes do livro do sistema, partidas uma vez por sistema (`partesPorSistema`); `null` = grande demais. */
  const partesDoSistema = (sistema: SistemaDeRpg): string[] | null => {
    const guardadas = partesPorSistema.get(sistema)
    if (guardadas !== undefined) return guardadas
    const partes = partesDoLivro(sistema)
    partesPorSistema.set(sistema, partes)
    return partes
  }

  /**
   * LIVRO DE REGRAS — o jogador abriu o "Livro" (ou o "Escolher do livro"):
   * o livro do sistema da aventura, em partes que cabem no teto de mensagem
   * (`partesDoLivro`), todas de uma vez. Só a quem entrou na mesa, numa
   * aventura com ESSE sistema e com livro — o pedido de um sistema que o
   * mestre já trocou é recusado (a tela dele recebe o `rpg.sistema` novo) —,
   * e no máximo `LIVRO_PEDIDOS_POR_JANELA`. A recusa é a mesma para todo motivo.
   */
  function handleLivroPedir(clientId: string, msg: LivroPedirMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const recusa: HostResult = { outbound: [{ clientId, msg: { type: 'livro.recusa', reqId: msg.reqId } }] }
    const rpg = world.rpg
    if (!players.has(playerId) || rpg === undefined || rpg.sistema === null || rpg.sistema.id !== msg.sistemaId) return recusa
    const sistema = rpg.sistema
    if (resumoDoLivro(sistema) === null || !cabePedidoDoLivro(playerId)) return recusa
    const partes = partesDoSistema(sistema)
    if (partes === null) return recusa
    return { outbound: partes.map((texto, indice) => ({ clientId, msg: { type: 'livro.parte', reqId: msg.reqId, indice, total: partes.length, texto } })) }
  }

  /**
   * FICHA DE PERSONAGEM — "Criar minha ficha": personagem novo do sistema da
   * aventura, com o nome da ficha (token), ligado a ela. Só ficha DELE de
   * verdade (`fichasDoPersonagem`) e ainda sem personagem: a que já tem não
   * ganha outro. Sem sistema não há o que criar. A recusa é `ok: false`, a
   * mesma para todo motivo — um motivo por caso ensinaria quais ids existem.
   */
  function handlePersonagemCriar(clientId: string, msg: PersonagemCriarMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const recusa: HostResult = { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    const rpg = world.rpg
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing' || rpg === undefined || rpg.sistema === null) return recusa
    if (!cabePedidoDePersonagem(playerId)) return recusa
    const alvo = fichasDoPersonagem(playerId, world).find(({ token }) => token.id === msg.tokenId)
    if (alvo === undefined) return recusa
    const { token, scene } = alvo
    if (token.characterId !== null && rpg.personagens.some((personagem) => personagem.id === token.characterId)) return recusa
    // O id vem da sessão (e não de `crypto`): o teste escolhe, e o host é quem dá nome às coisas.
    const personagem: Personagem = { ...novoPersonagem(rpg.sistema, 'jogador', token.name), id: `pers_${randomId()}` }
    // LOBBY (§5.6): a que o Lobby recusaria não é aceita — senão a ficha ligaria o token a um personagem que o funil não deixou entrar.
    if (problemaNaMesa(null, personagem, undefined, now()) !== null) return recusa
    return personagemAceito(clientId, playerId, msg.reqId, world, rpg, { personagem, ligarTokenId: token.id, ...backgroundSceneId(scene, world), criadoPor: record.name })
  }

  /**
   * O personagem que o pedido de editar (ou de imagem) quer mudar, se o
   * jogador pode: jogando, dentro do teto, e o personagem ligado a uma ficha
   * que é dele de verdade. Tudo o que não vale é a mesma recusa.
   */
  function personagemDoPedido(
    clientId: string,
    reqId: string,
    personagemId: string,
    world: HostWorld,
  ): { refuse: HostResult } | { playerId: string; rpg: RpgDoMundo; atual: Personagem } {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return { refuse: reply(clientId, { type: 'error', reason: 'not_joined' }) }
    const refuse: HostResult = { outbound: [resultadoDePersonagem(clientId, reqId, false)] }
    const rpg = world.rpg
    if (statusOf(playerId) !== 'playing' || rpg === undefined || !cabePedidoDePersonagem(playerId)) return { refuse }
    if (!fichasDoPersonagem(playerId, world).some(({ token }) => token.characterId === personagemId)) return { refuse }
    const atual = rpg.personagens.find((personagem) => personagem.id === personagemId)
    return atual === undefined ? { refuse } : { playerId, rpg, atual }
  }

  /** LOBBY (§5.1): a conta do jogador na sala, para a op sair em nome dele (o emissor só a declara se ela é membro do Lobby). */
  function contaNaMesa(playerId: string): AutoriaDaMesa {
    const contaId = players.get(playerId)?.conta?.id
    return contaId === undefined ? {} : { contaId }
  }

  /** Dar, pagar e trocar pela sala saem em nome do jogador com conta (`comAutor` em `applyItemsInScene`); sem conta, como do mestre, e o campo nem vai. */
  function autoriaDosItens(playerId: string): Pick<AppliedItems, 'autoria'> {
    const autoria = contaNaMesa(playerId)
    return autoria.contaId === undefined ? {} : { autoria }
  }

  /**
   * LOBBY (§5.1): a BASE da edição do jogador — a ficha que esta conexão
   * recebeu por último e a marca da nuvem de quando ela saiu. Sem a ficha
   * enviada ainda, a de agora com a marca de agora.
   */
  function vistaDaConexao(clientId: string, atual: Personagem): VistaDaConexao {
    const enviado = personagensEnviados.get(clientId)
    const ficha = enviado?.personagens.find((personagem) => personagem.id === atual.id)
    return enviado === undefined || ficha === undefined ? { ficha: atual, marca: marcaDaBase() } : { ficha, marca: enviado.marca }
  }

  /** FICHA DE PERSONAGEM — as partes que o jogador mudou entram no personagem de AGORA, sem desfazer o que o mestre mudou depois da base dele (`aplicarPartesPelaBase`). */
  function handlePersonagemEditar(clientId: string, msg: PersonagemEditarMessage, world: HostWorld): HostResult {
    const alvo = personagemDoPedido(clientId, msg.reqId, msg.personagemId, world)
    if ('refuse' in alvo) return alvo.refuse
    // DRAGON BALL TALES: a ficha estruturada só pela rede numa aventura do motor Dragon Ball (reforço do `aplicarPartes`).
    if (msg.partes.dbt !== undefined && motorDoSistema(alvo.rpg.sistema) !== MOTOR_DRAGON_BALL) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    const vista = vistaDaConexao(clientId, alvo.atual)
    const autoria: AutoriaDaMesa = { ...contaNaMesa(alvo.playerId), vista }
    const personagem = aplicarPartesPelaBase(vista.ficha, alvo.atual, msg.partes)
    // LOBBY (§5.6): a que o Lobby recusaria (texto acima do teto dele) volta como recusa ao jogador, não como "salvo".
    if (problemaNaMesa(alvo.atual, personagem, autoria, now()) !== null) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    return personagemAceito(clientId, alvo.playerId, msg.reqId, world, alvo.rpg, { personagem, autoria })
  }

  /**
   * FICHA DE PERSONAGEM — ajuste rápido (−/+ do HP, a Força, a transformação
   * que liga): cada valor passa de novo pelas regras (`aplicarAjustes`) e o
   * histórico ganha a linha em nome do jogador, com o relógio do host. Sem
   * sistema não há regra: recusa. Nada mudou (o valor já era esse, chave que
   * o sistema não tem): aceita sem regravar — o pedido repetido não é erro.
   */
  function handlePersonagemAjustar(clientId: string, msg: PersonagemAjustarMessage, world: HostWorld): HostResult {
    const alvo = personagemDoPedido(clientId, msg.reqId, msg.personagemId, world)
    if ('refuse' in alvo) return alvo.refuse
    const nome = players.get(alvo.playerId)?.name
    const sistema = alvo.rpg.sistema
    if (nome === undefined || sistema === null) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    const quem = nomeDoJogadorNoHistorico(nome)
    // DANO PELA FICHA (Nº 4 do levantamento): com o personagem na batalha da cena dele, o "-50" da vida é o dano livre
    // dela (Escudo, redução, Desfazer, queda). O recorte sai como no `handleBatalha`: só sem o broadcast que a store já pediu.
    const dano = danoDoAjusteNaVida(alvo.atual, msg.ajustes, sistema)
    const broadcastsAntes = broadcastsFeitos
    if (dano !== null && batalhaNoHost.danoPelaFicha(conexaoNaBatalha(clientId, alvo.playerId, world), alvo.atual.id, dano)) {
      const recortes = broadcastsFeitos === broadcastsAntes ? batalhaNoHost.sync(conexoesNaBatalha(world), world.rpg) : []
      return { outbound: [...recortes, resultadoDePersonagem(clientId, msg.reqId, true)] }
    }
    // Transformações, rodada 2 (rede-1): na ordem da batalha, a forma (o cartão que liga) só liga e desliga pelo menu da
    // batalha; pela ficha, desligaria a forma travada (D12) ou no controle do mestre/robô (D7) e ligaria sem custo nem ação.
    const mexeNaForma = msg.ajustes.some((ajuste) => ajuste.parte === 'cartao')
    if (mexeNaForma && batalhaNoHost.naOrdemDaBatalha(conexaoNaBatalha(clientId, alvo.playerId, world), alvo.atual.id)) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    const personagem = aplicarAjustes(alvo.atual, sistema, msg.ajustes, quem, now())
    if (personagem === alvo.atual) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, true)] }
    // LOBBY (§5.1, §5.6): o valor novo sai da ficha de AGORA, então a base também (sem a marca da conexão). Antes do registro da batalha: a recusa não deixa linha.
    const autoria = contaNaMesa(alvo.playerId)
    if (problemaNaMesa(alvo.atual, personagem, autoria, now()) !== null) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    // BATALHA F1 (S6): o ajuste vira linha no registro de toda batalha com o personagem na ordem.
    // ANTES de `personagemAceito`: a store do mestre pede um broadcast na hora (`notifyBatalhaChanged`),
    // com o mundo de antes; depois de `personagemAceito` marcar a ficha nova como enviada, esse
    // broadcast mandaria a VELHA de novo, e a tela dele piscaria o valor de antes.
    options.ponteDaBatalha?.registrarAjuste(alvo.atual.id, alvo.atual, personagem, { tipo: 'jogador', playerId: alvo.playerId, nome: quem })
    // BATALHA DBT: o mesmo, no registro da batalha Dragon Ball (só PV e Ki viram linha).
    options.ponteDaBatalhaDBT?.registrarAjuste(alvo.atual.id, alvo.atual, personagem, { tipo: 'jogador', playerId: alvo.playerId, nome: quem })
    return personagemAceito(clientId, alvo.playerId, msg.reqId, world, alvo.rpg, { personagem, ajustadoPor: quem, autoria })
  }

  /**
   * BATALHA F1 — "Passar a vez" e Desfazer do jogador. Aqui só "entrou?"; o
   * resto (a cena DELE em batalha, a vez é da ficha dele nesta rodada, a linha
   * é dele, o teto de pedidos) a `batalhaNoHost` confere contra a cena da store
   * do mestre. Valeu: o recorte novo sai já a todos, antes da resposta — sem
   * depender do broadcast que a store pede (o que ele já mandou não sai de novo).
   *
   * F2 (S1): agir, reagir, dano livre e armas pelo mesmo caminho — posse, vez,
   * alvos na tela e `reqId` repetido na `batalhaNoHost`; a regra e o d20 na
   * store, pela ponte. Valeu: o recorte e os efeitos saem a todos antes da resposta.
   *
   * `world` é o de ANTES da ação (o integrador o leu ao receber a mensagem). A
   * store do mestre pede um broadcast na hora (`notifyBatalhaChanged`), ainda
   * dentro da ação e com o mundo de agora: esse já levou os aliados e a faixa
   * com a ficha nova (a forma, o HP). Sincronizar de novo com `world` mandaria
   * por cima a ficha velha (os aliados vão pela referência). Só sem esse
   * broadcast o recorte sai daqui.
   */
  function handleBatalha(clientId: string, msg: BatalhaPlayerMessage | BatalhaAcaoPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const conexao = conexaoNaBatalha(clientId, playerId, world)
    const broadcastsAntes = broadcastsFeitos
    const resposta = respostaDaBatalha(conexao, msg)
    const jaSaiu = broadcastsFeitos !== broadcastsAntes
    const recortes = resposta.mudou && !jaSaiu ? batalhaNoHost.sync(conexoesNaBatalha(world), world.rpg) : []
    return { outbound: [...recortes, ...resposta.saidas] }
  }

  /**
   * Fase D do alcance (ALCANCE.md §6): a mira aberta do jogador, leve como o laser (sem resposta).
   * A `batalhaNoHost` confere a ficha e a vez e resolve a forma pelo cartão do mestre; mudou, cada
   * tela que vê a ficha de quem mira recebe só o que mudou para ela. Forjada ou acima do teto: nada.
   */
  function handleMiraDaBatalha(clientId: string, msg: BatalhaMiraMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return { outbound: [] }
    if (!batalhaNoHost.mira(conexaoNaBatalha(clientId, playerId, world), msg)) return { outbound: [] }
    return { outbound: batalhaNoHost.mirasNaMesa(conexoesNaBatalha(world)) }
  }

  /**
   * BATALHA DRAGON BALL TALES — os pedidos `batalhaDBT.*`, com o mesmo cuidado
   * do `handleBatalha`: a store DBT pede um broadcast na hora (dentro da ação,
   * com o mundo de agora); se ele já saiu, sincronizar de novo com o `world`
   * de antes mandaria a ficha velha por cima. Só sem esse broadcast o recorte
   * sai daqui. Posse, vez, opção e alvos a `batalhaDBTNoHost` confere; a
   * regra e o d20, a store.
   */
  function handleBatalhaDBT(clientId: string, msg: BatalhaDBTPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const conexao = conexaoNaBatalhaDBT(clientId, playerId, world)
    const broadcastsAntes = broadcastsFeitos
    const resposta = respostaDaBatalhaDBT(conexao, msg)
    const jaSaiu = broadcastsFeitos !== broadcastsAntes
    const recortes = resposta.mudou && !jaSaiu ? batalhaDBTNoHost.sync(conexoesNaBatalhaDBT(world), world.rpg) : []
    return { outbound: [...recortes, ...resposta.saidas] }
  }

  function respostaDaBatalhaDBT(conexao: ConexaoNaBatalhaDBT, msg: BatalhaDBTPlayerMessage): RespostaDaBatalhaDBT {
    switch (msg.type) {
      case 'batalhaDBT.declarar':
        return batalhaDBTNoHost.declarar(conexao, msg)
      case 'batalhaDBT.agir':
        return batalhaDBTNoHost.agir(conexao, msg)
      case 'batalhaDBT.responder':
        return batalhaDBTNoHost.responder(conexao, msg)
      case 'batalhaDBT.passar':
        return batalhaDBTNoHost.passar(conexao, msg)
      case 'batalhaDBT.desfazer':
        return batalhaDBTNoHost.desfazer(conexao, msg)
    }
  }

  function respostaDaBatalha(conexao: ConexaoNaBatalha, msg: BatalhaPlayerMessage | BatalhaAcaoPlayerMessage): RespostaDaBatalha {
    switch (msg.type) {
      case 'batalha.passar':
        return batalhaNoHost.passar(conexao, msg)
      case 'batalha.desfazer':
        return batalhaNoHost.desfazer(conexao, msg)
      case 'batalha.agir':
        return batalhaNoHost.agir(conexao, msg)
      case 'batalha.reagir':
        return batalhaNoHost.reagir(conexao, msg)
      case 'batalha.dano':
        return batalhaNoHost.dano(conexao, msg)
      case 'batalha.armas':
        return batalhaNoHost.armas(conexao, msg)
      case 'batalha.zerarCarga':
        return batalhaNoHost.zerarCarga(conexao, msg)
      case 'batalha.recarregar':
        return batalhaNoHost.recarregar(conexao, msg)
      case 'batalha.passiva':
        return batalhaNoHost.passiva(conexao, msg)
      case 'batalha.evoluir':
        return batalhaNoHost.evoluir(conexao, msg)
      case 'batalha.invocar':
        return batalhaNoHost.invocar(conexao, msg)
      case 'batalha.marcar':
        return batalhaNoHost.marcar(conexao, msg)
      case 'batalha.ajustar':
        return batalhaNoHost.ajustar(conexao, msg)
      case 'batalha.contador':
        return batalhaNoHost.contador(conexao, msg)
      case 'batalha.companions':
        return batalhaNoHost.companions(conexao, msg)
      case 'batalha.ajuda':
        return batalhaNoHost.ajuda(conexao, msg)
    }
  }

  /** FICHA DE PERSONAGEM — o retrato ou a imagem de um cartão. Cartão que não existe mais: recusa. */
  function handlePersonagemImagem(clientId: string, msg: PersonagemImagemMessage, world: HostWorld): HostResult {
    const alvo = personagemDoPedido(clientId, msg.reqId, msg.personagemId, world)
    if ('refuse' in alvo) return alvo.refuse
    const personagem = aplicarImagem(alvo.atual, msg.cartaoId, msg.imagem)
    // LOBBY (§5.1, §5.6): a imagem troca o que está na ficha de AGORA (base de agora); a que o Lobby recusaria volta como recusa.
    const autoria = contaNaMesa(alvo.playerId)
    if (personagem === null || problemaNaMesa(alvo.atual, personagem, autoria, now()) !== null) return { outbound: [resultadoDePersonagem(clientId, msg.reqId, false)] }
    return personagemAceito(clientId, alvo.playerId, msg.reqId, world, alvo.rpg, { personagem, autoria })
  }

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
   * SÓ DE PERTO: a ficha precisa encostar no pino (`alcancaPino`, a mesma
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
    const mine = view.map.tokens.filter((t) => owned.has(t.id))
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
    const semDirigir = (id: string): boolean => vaiABordoSemDirigir(marcaABordo(from.map, id))
    // ALCANCE PELO OBJETO (J9): a passagem ou a escada no meio do objeto que barra, pelo recorte dele
    // (a mesma conta do cartão: botão aceso e "Deixar ir" batem).
    const pelosObjetos = alcancePeloObjeto(view.map)
    const alcancam = travelCandidates(playerId, mine).filter((t) => alcancaPino(t, pin, from.map.grid, pelosObjetos))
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
    const soltas = view.map.tokens.filter((t) => !congelada(t.id))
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
          mine.filter((t) => !congelada(t.id) && !semDirigir(t.id) && (chosen === undefined || chosenIds.has(t.id)) && alcancaPino(t, pin, from.map.grid, pelosObjetos)).map((t) => t.id),
        )
        const found = keyForPin(pin, from.map.tokens.filter((t) => nearIds.has(t.id)))
        if (found !== null) keyHolder = { token: found.token, nome: found.item.nome }
      }
      if (keyHolder === null && !passaCadeado) return unavailable
    }
    // Fechadura com segredo ainda fechada: ninguém passa, pelo mesmo `unavailable`.
    // Quem abre é a combinação certa (`handlePinAnswer`), não o pedido.
    if (isLockClosed(pin)) return unavailable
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
      if (vehicleDrivenBy(from.map, viagem.token.id)?.locked === true) return unavailable
      return congeladaPresaNaPassagem(playerId, from.map, viagem.token, viagem.chosen) === null ? { ok: true, travel: viagem } : congelado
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
    const sequito = chosen ?? entourageNear(lead, doPisoDe(lead, soltas, onBoardTokens(soltas)).filter((t) => owned.has(t.id)), soltas.grid)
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
    if (scene === null || scene.sceneId === null) return { outbound: [] }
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

  /**
   * LEVAR FICHA JUNTO na travessia: as fichas que `carrierId` leva na cena de
   * origem vão junto, assentadas em volta de `spot` (`companionArrivals`). O
   * vínculo é lido do mapa do MESTRE (`from.map`), nunca do recorte do jogador,
   * que não o carrega. Ficha levada que é de OUTRO jogador leva a cena dele
   * junto: ele recebe o mesmo aviso de quem leva foi movido pelo mestre (`by`:
   * 'master' no pino e no "Mandar para…", 'gather' na reunião), porque não
   * foi ele quem pediu — e o pedido de passagem que ele tinha perde o pino.
   * Só quando ele ESTAVA na cena de origem e não deixa ficha lá: dono de duas
   * fichas que fica com a principal para trás continua onde está, mandando
   * nela, com o pedido que tinha. Um aviso por dono, mesmo levando duas dele.
   * Ninguém levado: `transfer` vazio, e o `applyTransfer` fica como sempre foi.
   */
  function carriedAlong(
    carrierPlayerId: string,
    carrierId: string,
    from: HostScene,
    to: HostScene,
    spot: { x: number; y: number },
    world: HostWorld,
    by: 'master' | 'gather',
  ): { transfer: Pick<AppliedTransfer, 'junto'>; outbound: Outbound[]; lost: Pick<HostResult, 'lostTravels'> } {
    const carrier = from.map.tokens.find((t) => t.id === carrierId)
    const carried = carriedBy(from.map, carrierId)
    if (carrier === undefined || carried.length === 0) return { transfer: {}, outbound: [], lost: {} }
    const carriedIds = new Set(carried.map((t) => t.id))
    const moved = new Set<string>()
    const outbound: Outbound[] = []
    const lostTravels: Outbound[] = []
    for (const token of carried) {
      const owner = Object.entries(ownership).find(([, ids]) => ids.includes(token.id))?.[0]
      if (owner === undefined || owner === carrierPlayerId || moved.has(owner) || statusOf(owner) !== 'playing') continue
      if (!leavesWithCarried(owner, from, carriedIds, world)) continue
      moved.add(owner)
      currentScene.set(owner, sceneKey(to))
      // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
      tellScene(owner, to)
      const hadPending = pendingTravels.delete(owner)
      const clientId = players.get(owner)?.clientId ?? null // null = caiu: reconecta já na cena nova
      if (clientId === null) continue
      outbound.push({ clientId, msg: sceneChangedFor(to.map, by) })
      // Se a ficha de quem leva não passar, o `scene.changed` não sai e o
      // pedido que ele esperava já morreu: sem esta recusa ficaria
      // "Aguardando o mestre" para sempre.
      if (hadPending) lostTravels.push({ clientId, msg: { type: 'pin.travel.rejected', reason: 'unavailable' } })
    }
    // TAMANHO AO ENTRAR: quem leva e quem é levado já no lado com que entram (no atalho, o de sempre).
    const muda = from.sceneId !== to.sceneId
    const chegando = (t: Token): Token => noLadoDeChegada(t, to.map, muda)
    return {
      transfer: { junto: companionArrivals(to.map, chegando(carrier), spot, carried.map(chegando)) },
      outbound,
      lost: lostTravels.length === 0 ? {} : { lostTravels },
    }
  }

  /**
   * O dono de uma ficha levada sai da cena junto? Só se é nela que ele está
   * AGORA (`sceneFor`, a mesma regra do broadcast) e se todas as fichas dele
   * ali estão entre as levadas. Senão a cena dele não muda.
   */
  function leavesWithCarried(owner: string, from: HostScene, carriedIds: ReadonlySet<string>, world: HostWorld): boolean {
    const here = sceneFor(owner, world)
    if (here === null || sceneKey(here) !== sceneKey(from)) return false
    const owned = ownership[owner] ?? []
    return !from.map.tokens.some((t) => owned.includes(t.id) && !carriedIds.has(t.id))
  }

  /**
   * VOLTO JÁ: liga ou desliga a ausência declarada. A resposta é o estado que
   * o host guarda. Ao voltar, o "Deixar ir" que o mestre deu com ele fora volta
   * a ser pergunta: a passagem não acontece sem ninguém olhando a tela.
   */
  function handleAway(clientId: string, msg: AwayMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (msg.away) {
      awayPlayers.add(playerId)
      return reply(clientId, awayMessage(playerId))
    }
    awayPlayers.delete(playerId)
    const result = reply(clientId, awayMessage(playerId))
    const pending = pendingTravels.get(playerId)
    if (pending === undefined || pending.heldApproval !== true) return result
    delete pending.heldApproval
    return { ...result, travelRequest: { ...pending.request, heldWhileAway: true } }
  }

  /**
   * A passagem acontece: `scene.changed` ao dono e `applyTransfer` para o
   * integrador mover a ficha. Vale para o "Deixar ir" e para o pino livre.
   *
   * ATALHO NA MESMA CENA: `fromSceneId === toSceneId`. A chave de cena não
   * muda (a memória do jogador é a mesma), e o integrador move a ficha dentro
   * do mapa em vez de trocá-la de cena. O `scene.changed` vai igual: é o
   * "Você chegou", e ele descarta movimento ainda sem resposta, que partiria
   * do ponto de antes do atalho.
   */
  function transferResult(playerId: string, clientId: string, playerName: string, travel: ValidTravel, world: HostWorld): HostResult {
    // Quem sai pela passagem barrada do LADO DELE tira a barra para passar; e
    // quem chega por uma barrada do outro lado (o mestre deixou) a quebrou.
    mudarBarra(sceneKey(travel.from), travel.pin.id, null)
    mudarBarra(sceneKey(travel.to), travel.partner.id, null)
    // Casa livre junto do par: quem passou antes pelo mesmo pino já está no
    // mapa (o integrador aplica cada passagem antes da próxima), então o
    // "Deixar todos" e o pino livre põem cada um numa casa.
    // A procura só enxerga as fichas que ele verá ali (o recorte, com a ficha
    // em cima do pino par): a casa pulada não pode contar o NPC da zona oculta.
    const pisoDoPar = pisoDe(travel.partner) === 0 ? undefined : pisoDe(travel.partner)
    // VEÍCULO: a motorista não passa sozinha — quem atravessa é o VEÍCULO, e
    // `adventureStore.transferToken` leva todos a bordo no afastamento de cada
    // um. A casa de chegada é a do veículo; a visão que a escolhe, a dela.
    const veiculo = vehicleDrivenBy(travel.from.map, travel.token.id)
    const lead = veiculo ?? travel.token
    const aBordo = veiculo === null ? [] : passengerIdsOf(travel.from.map, veiculo.id)
    const going = new Set([travel.token.id, lead.id, ...aBordo])
    const seen = seenOnArrival(playerId, travel.to.map, travel.token, { x: travel.partner.x, y: travel.partner.y, piso: pisoDoPar }, going)
    // TAMANHO AO ENTRAR: a casa da frente (e de quem vai junto) no lado com que ela entra na outra cena.
    const mudaDeCena = travel.from.sceneId !== travel.to.sceneId
    const leadNaChegada = noLadoDeChegada(lead, travel.to.map, mudaDeCena)
    const spot = arrivalSpot(seen, travel.partner, leadNaChegada.size, lead.id)
    // A cena dele passa a ser a de destino a partir daqui: é ela que o
    // próximo broadcast manda, com a memória que ele tem DELA.
    currentScene.set(playerId, sceneKey(travel.to))
    // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
    tellScene(playerId, travel.to)
    forgetSentView(playerId)
    lastViews.delete(playerId)
    // No atalho o mapa do jogador é o mesmo: ele só sabe qual das fichas dele
    // centrar se o aviso disser. A ficha é dele (`validTravel`): nada vaza.
    const atalho = travel.from.sceneId === travel.to.sceneId
    const changed = sceneChangedFor(travel.to.map)
    // CONGELAR FICHA: a passagem é pedido do jogador (o "Deixar ir" só o
    // aprova), então quem só acompanha — ajudante e séquito — e está congelado
    // fica. A da frente e quem vai preso a ela já passaram por `validTravel`.
    // VEÍCULO: quem vai a bordo (e o próprio veículo) chega com ele, não como
    // ajudante nem séquito — senão sairia do veículo para sentar ao lado.
    const levados = new Set([...going].filter((id) => id !== travel.token.id))
    const acompanham = semAsFichas(semAsCongeladas(travel.from.map), levados)
    const companions = loanedFollowers(playerId, acompanham, travel.to.map, leadNaChegada, spot, mudaDeCena)
    const along = carriedAlong(playerId, travel.token.id, travel.from, travel.to, spot, world, 'master')
    const applyTransfer: AppliedTransfer = {
      ...along.transfer,
      tokenId: lead.id,
      playerId,
      playerName,
      fromSceneId: travel.from.sceneId,
      toSceneId: travel.to.sceneId,
      toSceneName: travel.to.name,
      x: spot.x,
      y: spot.y,
      // PISOS: chega no piso do pino par; térreo não leva o campo.
      ...(pisoDe(travel.partner) === 0 ? {} : { piso: pisoDe(travel.partner) }),
      ...(companions.length > 0 ? { companions } : {}),
      ...(veiculo === null ? {} : { veiculo: { motoristaId: travel.token.id, nome: veiculo.name } }),
    }
    // VEÍCULO: quem vai a bordo e é de OUTRO jogador lê "Você viajou no
    // veículo" quando o broadcast avisar a troca — não foi o mestre que levou.
    // Sem nome de quem dirigiu: a tela dele não sabe quem vai no veículo
    // (`aBordo` não diz), e nomear a motorista contaria isso.
    if (veiculo !== null && !atalho && travel.to.sceneId !== null) {
      for (const id of aBordo) {
        const owner = Object.entries(ownership).find(([, ids]) => ids.includes(id))?.[0]
        if (owner !== undefined && owner !== playerId) viajouNoVeiculo.set(owner, travel.to.sceneId)
      }
    }
    // O veículo já ocupa a casa de chegada inteira: o séquito senta em volta dele.
    const vehicleSeat: Seat[] = veiculo === null ? [] : [{ x: spot.x, y: spot.y, size: leadNaChegada.size }]
    withEntourage(applyTransfer, acompanham, travel.token, travel.to.map, [...vehicleSeat, ...carriedSeats(applyTransfer, travel.from.map, travel.to.map)], travel.partner, travel.chosen)
    withoutCarriedInEntourage(applyTransfer)
    return {
      outbound: [{ clientId, msg: atalho ? { ...changed, tokenId: travel.token.id } : changed }, ...along.outbound],
      ...along.lost,
      applyTransfer,
      ...(travel.cabine === null ? {} : { applyCabine: travel.cabine }),
    }
  }

  /** `map` sem as fichas `ids` (VEÍCULO: quem atravessa a bordo não acompanha de novo). Nenhuma: o mesmo mapa. */
  const semAsFichas = (map: MapData, ids: ReadonlySet<string>): MapData =>
    map.tokens.some((t) => ids.has(t.id)) ? { ...map, tokens: map.tokens.filter((t) => !ids.has(t.id)) } : map

  /** As fichas do mapa que estão no tabuleiro para os jogadores: fora camada oculta e o que o mestre escondeu. */
  const onBoardTokens = (map: MapData): Token[] => fichasNaCamadaDoJogador(map).filter((t) => t.hidden !== true)

  /**
   * PISOS NA MESMA CENA: das `tokens`, só as do piso de `lead` em `map`. Os
   * pisos estão empilhados no mesmo x/y: a ficha "colada" no andar de cima
   * está em outro lugar, e não viaja junto (séquito nem companheiro).
   */
  const doPisoDe = (lead: Token, map: MapData, tokens: readonly Token[]): Token[] => {
    const piso = tokenPisoOf(lead.id, map)
    return tokens.filter((t) => pisoDe(t) === piso)
  }

  /**
   * MONTARIA E FAMILIAR: põe em `transfer.entourage` as outras fichas do dono
   * a até 2 casas de `lead` no mapa de partida, cada uma numa casa livre em
   * volta da chegada. A regra de quem conta é a do "viajar junto": ficha que
   * o mestre escondeu não está no tabuleiro e fica. `taken` são as casas já
   * dadas nesta viagem a outros. `pin` é o pino por onde chegam (`null` =
   * sem pino): o séquito não senta nele nem cobre a cabeça, que o jogador
   * precisa tocar para voltar. Ficha que não coube fica onde estava.
   * Devolve as casas que o séquito ocupou.
   *
   * ESCOLHER FICHAS NO PINO: com `chosen` (as fichas que o jogador escolheu,
   * já conferidas pelo `validTravel`), o séquito é só as escolhidas — sem
   * olhar a distância até `lead`, que o grupo do pino já conferiu — e as não
   * escolhidas ficam, mesmo coladas.
   */
  function withEntourage(transfer: AppliedTransfer, from: MapData, lead: Token, to: MapData, taken: readonly Seat[], pin: Pin | null, chosen?: readonly Token[]): Seat[] {
    // AJUDANTE CONTRATADO: quem já vai por `transfer.companions` (emprestado a
    // este jogador) não entra de novo como séquito — senão a mesma ficha
    // atravessaria duas vezes (`applyTransferAlong` aplicaria os dois laços).
    const companionIds = new Set((transfer.companions ?? []).map((c) => c.tokenId))
    const owned = new Set((ownership[transfer.playerId] ?? []).filter((id) => !companionIds.has(id)))
    const mine = doPisoDe(lead, from, onBoardTokens(from)).filter((t) => owned.has(t.id))
    const chosenIds = chosen === undefined ? null : new Set(chosen.map((t) => t.id))
    const near = chosenIds === null ? entourageNear(lead, mine, from.grid) : mine.filter((t) => t.id !== lead.id && chosenIds.has(t.id))
    if (near.length === 0) return []
    const keepClear = pin === null ? [] : pinClearance(pin)
    const going = new Set([lead.id, ...near.map((t) => t.id)])
    const destination = seenOnArrival(transfer.playerId, to, lead, transfer, going)
    // TAMANHO AO ENTRAR: dono e séquito no lado com que chegam (no atalho, o de sempre).
    const lado = (t: Token): number => noLadoDeChegada(t, to, transfer.fromSceneId !== transfer.toSceneId).size
    // O dono que volta pelo Desfazer chega com o lado de antes (`transfer.tamanho`): o séquito assenta em volta dele.
    const seats = entourageSeats(destination, transfer, [{ x: transfer.x, y: transfer.y, size: transfer.tamanho ?? lado(lead) }, ...taken], near.map(lado), keepClear)
    const entourage: EntourageSeat[] = []
    const used: Seat[] = []
    near.forEach((token, index) => {
      const seat = seats[index] ?? null
      if (seat === null) return
      entourage.push({ tokenId: token.id, x: seat.x, y: seat.y })
      used.push({ x: seat.x, y: seat.y, size: lado(token) })
    })
    if (entourage.length > 0) transfer.entourage = entourage
    return used
  }

  /**
   * `to` como `playerId` o encontra ao chegar: só com as fichas que o recorte
   * dele mostra (`filterMapForPlayer`), com `lead` já em `at` (a casa de
   * chegada, ou o pino par enquanto ela não foi escolhida) — é a visão dela
   * que conta. Ficha oculta, secreta, na camada
   * escondida, em zona oculta, sob teto fechado ou fora da visão não ocupa
   * casa: se empurrasse quem chega, a casa pulada (sem parede, sem ficha à
   * vista) contaria ao jogador que tem algo ali. O recorte é a fonte única; um
   * filtro próprio aqui cobriria só parte das regras. `going` (quem viaja
   * agora) sai do mapa: no pino par da mesma cena, a casa de onde a ficha sai
   * não é obstáculo para ela mesma.
   */
  function seenOnArrival(playerId: string, to: MapData, lead: Token, at: { x: number; y: number; piso?: number }, going: ReadonlySet<string>): MapData {
    const others = to.tokens.filter((t) => !going.has(t.id))
    const landed: Token = { ...lead, x: at.x, y: at.y, piso: at.piso }
    const view = filterMapForPlayer(
      { ...to, tokens: [...others, landed] },
      playerId,
      ownership,
      tokenRadiusIn(playerId, to),
      undefined,
      undefined,
      pinAudiences,
      undefined,
      loansFor(playerId),
      undefined,
      secretReveals,
    )
    const inView = new Set(view.map.tokens.map((t) => t.id))
    return { ...to, tokens: others.filter((t) => inView.has(t.id)) }
  }

  /**
   * O séquito da reunião, nas casas que o plano já escolheu. O plano vem do
   * painel do mestre, montado antes: só passa a ficha que AINDA é séquito pela
   * mesma regra do `withEntourage` — do dono, no tabuleiro, a até 2 casas de
   * `lead` no mapa de partida. Ficha de outro jogador ou escondida não vai de carona.
   */
  function withPlannedEntourage(transfer: AppliedTransfer, from: MapData, lead: Token, planned: readonly EntourageSeat[]): void {
    // AJUDANTE CONTRATADO: mesma exclusão do `withEntourage` — quem já vai por
    // `transfer.companions` não entra de novo pelo plano do séquito.
    const companionIds = new Set((transfer.companions ?? []).map((c) => c.tokenId))
    const owned = new Set((ownership[transfer.playerId] ?? []).filter((id) => !companionIds.has(id)))
    const near = new Set(entourageNear(lead, onBoardTokens(from).filter((t) => owned.has(t.id)), from.grid).map((t) => t.id))
    const entourage = planned.filter((seat) => near.delete(seat.tokenId)).map((seat) => ({ tokenId: seat.tokenId, x: seat.x, y: seat.y }))
    if (entourage.length > 0) transfer.entourage = entourage
  }

  /**
   * LEVAR FICHA JUNTO + MONTARIA: as casas que a travessia já deu às fichas
   * levadas (`transfer.junto`). O séquito senta em volta sem cobri-las.
   */
  function carriedSeats(transfer: AppliedTransfer, from: MapData, to: MapData): Seat[] {
    const muda = transfer.fromSceneId !== transfer.toSceneId
    return (transfer.junto ?? []).map((carried) => {
      const token = from.tokens.find((t) => t.id === carried.tokenId)
      // TAMANHO AO ENTRAR: a casa no lado com que a levada chega a `to`.
      return { x: carried.x, y: carried.y, size: token === undefined ? 1 : noLadoDeChegada(token, to, muda).size }
    })
  }

  /**
   * A ficha levada já vai em `transfer.junto`, na casa dela: se ela também é
   * do dono e estava perto, no séquito ela iria duas vezes (e a segunda casa
   * venceria). Fica só no `junto`.
   */
  function withoutCarriedInEntourage(transfer: AppliedTransfer): void {
    if (transfer.entourage === undefined || transfer.junto === undefined) return
    const carried = new Set(transfer.junto.map((c) => c.tokenId))
    const rest = transfer.entourage.filter((seat) => !carried.has(seat.tokenId))
    if (rest.length > 0) transfer.entourage = rest
    else delete transfer.entourage
  }

  /**
   * FECHADURA COM SEGREDO — o jogador tentou a combinação do pino `pinId`. A
   * autoridade é aqui, no molde da passagem (`validTravel`): o pino existe NA
   * CENA DO JOGADOR, saiu no recorte dele AGORA (a névoa, a zona oculta, o
   * "quem vê" e o segredo do mestre valem), tem fechadura fechada, e o jogador
   * tem ficha na cena. Qualquer falha responde o mesmo "não abre" da
   * combinação errada: o jogador não descobre que o pino existe, nem que já
   * foi aberto. A resposta certa nunca entra em mensagem nenhuma.
   */
  function handlePinAnswer(clientId: string, msg: PinAnswerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const naoAbre = reply(clientId, { type: 'pin.answer.result', pinId: msg.pinId, ok: false })
    if (record === undefined || statusOf(playerId) !== 'playing') return naoAbre
    // O limite vem ANTES de tudo, como o da passagem: barato, por jogador, e
    // segura quem tenta varrer as combinações em laço.
    const at = now()
    const last = lastLockAnswerAt.get(playerId)
    if (last !== undefined && at - last < LOCK_ANSWER_MIN_INTERVAL_MS) {
      return reply(clientId, { type: 'pin.answer.result', pinId: msg.pinId, ok: false, reason: 'too_soon' })
    }
    lastLockAnswerAt.set(playerId, at)
    const scene = sceneFor(playerId, world)
    if (scene === null) return naoAbre
    const pin = scene.map.pins.find((p) => p.id === msg.pinId)
    const lock = pin?.segredo
    if (pin === undefined || lock === undefined || !isLockClosed(pin)) return naoAbre
    const memory = memoryFor(playerId, scene.map, world)
    // Luz L3: o raio do período da cena, o mesmo do snapshot (`tokenRadiusIn`).
    const view = filterMapForPlayer(scene.map, playerId, ownership, tokenRadiusIn(playerId, scene.map), memory.exp, memory.doors, pinAudiences)
    if (!view.map.pins.some((p) => p.id === pin.id)) return naoAbre
    const owned = new Set(ownership[playerId] ?? [])
    // Tokens do recorte do jogador: respeita camada oculta e token escondido pelo mestre.
    if (!view.map.tokens.some((t) => owned.has(t.id))) return naoAbre
    const ok = lockAccepts(lock, msg.tentativa)
    const description = pin.description.trim()
    const lockAttempt: LockAttempt = { playerName: record.name, pinLabel: description === '' ? pinSummary(pin) : description, tentativa: msg.tentativa, ok }
    const outbound: Outbound[] = [{ clientId, msg: { type: 'pin.answer.result', pinId: pin.id, ok } }]
    if (!ok) return { outbound, lockAttempt }
    return { outbound, lockAttempt, applyLock: { pinId: pin.id, ...backgroundSceneId(scene, world) } }
  }

  /**
   * BILHETE NO LUGAR — o jogador quer cravar uma marca no ponto. A autoridade
   * é aqui: o ponto está no mapa da cena DELE, encostado numa ficha dele que
   * o recorte mostra (`fichaAlcancaPonto`), e o próprio recorte deixaria a
   * marca sair para ele agora — a marca de prova passa pelo MESMO
   * `filterMapForPlayer`, então zona oculta ativa, sala secreta, teto fechado
   * e ponto que ele não conhece recusam sem regra paralela. Toda recusa de
   * lugar é `unavailable`: o motivo exato diria o que existe ali. Aceita, volta
   * `applyMark` com autor e hora para o integrador gravar; quem mais a recebe
   * é decidido pelo recorte do broadcast seguinte.
   */
  function handleMarkPlace(clientId: string, msg: MarkPlaceMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const recusa = (reason: MarkPlaceRefusal): HostResult => reply(clientId, { type: 'mark.place.result', ok: false, reason })
    if (record === undefined || statusOf(playerId) !== 'playing') return recusa('unavailable')
    // O limite vem antes de tudo: barato, por jogador, e segura quem manda em laço.
    const at = now()
    const last = lastMarkAt.get(playerId)
    if (last !== undefined && at - last < MARCA_INTERVALO_MS) return recusa('too_soon')
    lastMarkAt.set(playerId, at)
    const scene = sceneFor(playerId, world)
    if (scene === null) return recusa('unavailable')
    const map = scene.map
    const point = { x: Math.round(msg.x), y: Math.round(msg.y) }
    if (point.x < 0 || point.y < 0 || point.x > map.width * map.grid || point.y > map.height * map.grid) return recusa('unavailable')
    const base = msg.tipo === 'bilhete' ? { tipo: msg.tipo, texto: msg.texto } : { tipo: msg.tipo, rumo: msg.rumo }
    const prova: MarcaNoLugar = { id: randomId(), ...point, ...base }
    const memory = memoryFor(playerId, map, world)
    // Luz L3: o raio do período da cena, o mesmo do snapshot (`tokenRadiusIn`).
    const view = filterMapForPlayer({ ...map, marcas: [prova] }, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences)
    const owned = new Set(ownership[playerId] ?? [])
    // Fichas do recorte: ficha escondida pelo mestre (ou na camada oculta) não crava nada.
    // Ficha SECRETA também não: o dono a recebe, mas os outros não — a marca
    // nascendo ali contaria a eles onde está a ficha que o mestre esconde.
    const secretas = new Set(map.tokens.filter((t) => t.secret === true).map((t) => t.id))
    const alcanca = view.map.tokens.some((t) => owned.has(t.id) && !secretas.has(t.id) && fichaAlcancaPonto(t, point, map.grid))
    if (!alcanca || !(view.map.marcas ?? []).some((m) => m.id === prova.id)) return recusa('unavailable')
    const marcas = map.marcas ?? []
    const minhas = marcas.filter((m) => m.autor === record.name).length
    if (minhas >= MARCAS_POR_JOGADOR_POR_CENA || marcas.length >= MARCAS_POR_CENA) return recusa('full')
    const marca: MarcaNoLugar = { ...prova, autor: record.name, em: at }
    return {
      outbound: [{ clientId, msg: { type: 'mark.place.result', ok: true } }],
      applyMark: { marca, playerName: record.name, sceneName: scene.name, ...backgroundSceneId(scene, world) },
    }
  }

  /**
   * AJUDANTE CONTRATADO: "a ficha segue o jogador". Toda ficha EMPRESTADA a
   * `playerId` que está na cena de partida (`fromMap`) atravessa junto com
   * `traveler`, na casa livre mais perto de onde ele chega. Sem isto o
   * ajudante ficaria na cena velha: ainda na posse dele, com o prazo correndo,
   * mas fora da cena que o jogador vê — uma ficha que ele não pode mais mover.
   * Não coube em volta (sala cheia, parede em tudo)? Assenta na casa de quem
   * viaja: empilhado ainda é melhor que perdido em outra cena.
   */
  function loanedFollowers(playerId: string, fromMap: MapData, toMap: MapData, traveler: Token, spot: { x: number; y: number }, mudaDeCena: boolean): TransferCompanion[] {
    const loaned = loansFor(playerId)
    const following = fromMap.tokens.filter((t) => t.id !== traveler.id && loaned.has(t.id))
    if (following.length === 0) return []
    // A ficha principal ainda não está no destino: entra no cálculo já assentada, para ninguém cair em cima dela.
    // `traveler` já vem no lado com que chega; os ajudantes também (TAMANHO AO ENTRAR).
    const withTraveler: MapData = { ...toMap, tokens: [...toMap.tokens, { ...traveler, x: spot.x, y: spot.y }] }
    const seats = gatherSpots(withTraveler, spot, following.map((t) => tokenSizeInSquares(noLadoDeChegada(t, toMap, mudaDeCena))))
    return following.map((t, index) => {
      const seat = seats[index] ?? null
      return { tokenId: t.id, x: seat === null ? spot.x : seat.x, y: seat === null ? spot.y : seat.y }
    })
  }

  /**
   * ESPIAR PELA PASSAGEM. Autoridade é aqui, no molde do pedido de passagem
   * (`validTravel`): o pino existe na cena do jogador e está no RECORTE dele
   * agora (névoa, "quem vê", secreto), é de viagem, dá vista, não é chegada
   * oculta e a saída principal está ligada; e uma ficha dele, do recorte, está
   * ENCOSTADA no pino (`alcancaPino`, a regra de sempre). Trancada
   * deixa espiar: é olhar pela grade, não passar.
   *
   * O recorte do outro lado sai de `espiadaPeloPino` (a mesma névoa de
   * sempre, com o olho no pino par) e vai SÓ a quem pediu. Nenhuma memória é
   * lida nem escrita para a cena de lá: chegar depois é chegar pela primeira vez.
   * Qualquer falha responde o mesmo `unavailable`.
   */
  function handlePeek(clientId: string, msg: PinPeekRequestMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const reject = (reason: PinPeekRejection): HostResult => reply(clientId, { type: 'pin.peek.rejected', pinId: msg.pinId, reason })
    // Quem está no Volto, ou numa cena pausada, não espia: o mesmo filtro do
    // pedido de passagem, antes do limite (despausar não esbarra num "cedo demais").
    if (record === undefined || statusOf(playerId) !== 'playing' || awayPlayers.has(playerId)) return reject('unavailable')
    if (inPausedScene(sceneFor(playerId, world))) return reject('unavailable')
    // Limite ANTES de validar, como o da passagem: o recorte da névoa é a
    // parte cara, e o mapa fica do tamanho do número de jogadores.
    const at = now()
    const last = lastPeekAt.get(playerId)
    if (last !== undefined && at - last < ESPIAR_INTERVALO_MIN_MS) return reject('too_soon')
    lastPeekAt.set(playerId, at)

    const from = sceneFor(playerId, world)
    if (from === null || from.sceneId === null) return reject('unavailable')
    const pin = from.map.pins.find((p) => p.id === msg.pinId)
    if (pin === undefined || pin.kind !== 'viagem' || !isDaVista(pin.daVista) || isArrivalOnly(pin)) return reject('unavailable')
    // Memória só LIDA, e só se já existe: espiar não cria nem reordena lembrança nenhuma.
    // O resto é o recorte de `validTravel`: raio por ficha, empréstimos, salas e segredos.
    const memory = existingMemory(playerId, from.map)
    const view = filterMapForPlayer(
      from.map,
      playerId,
      ownership,
      tokenRadiusIn(playerId, from.map),
      memory?.exp,
      memory?.doors,
      pinAudiences,
      undefined,
      loansFor(playerId),
      memory?.seenRooms,
      secretReveals,
      undefined,
      undefined,
      memory?.plan,
    )
    // MARCO visto de longe não dá vista: a mesma recusa da passagem (`validTravel`).
    const seen = view.map.pins.find((p) => p.id === pin.id)
    if (seen === undefined || seen.soMarco === true) return reject('unavailable')
    const owned = new Set(ownership[playerId] ?? [])
    // Espiar é VER: só ficha que é olho do jogador serve. Ajudante emprestado
    // "sem visão" anda, mas não enxerga (a regra de `playerEyeTokens`).
    const loans = loansFor(playerId)
    // "Encostado" é a regra de sempre do pino (`alcancaPino`), a mesma do
    // pedido de passagem e do cartão ("Chegue mais perto"), com o alcance pelo objeto (J9).
    const pelosObjetos = alcancePeloObjeto(view.map)
    const olhoEncostado = view.map.tokens.some((t) => owned.has(t.id) && loans.get(t.id)?.visao !== false && alcancaPino(t, pin, from.map.grid, pelosObjetos))
    if (!olhoEncostado) return reject('unavailable')
    const scenes = allScenes(world)
    const travel = resolvePinTravel(pin, from.sceneId, travelLookup(scenes), SAIDA_PRINCIPAL)
    if (travel.status !== 'ligado') return reject('unavailable')
    const to = scenes.find((s) => s.sceneId === travel.sceneId)
    if (to === undefined || to.sceneId === null) return reject('unavailable')

    // A visão de LÁ limita a espiada: o raio que este jogador teria chegando
    // ("Visão nesta cena", fator dele, noite na cena externa — `radiusIn`).
    // Ficha de jogador (qualquer dono) não vai: seria a posição de quem está
    // em outra cena. Raio zero é não ver nada: recusa, como o jogador faria.
    const comDono = new Set(Object.values(ownership).flat())
    const espiada = espiadaPeloPino(to.map, travel.partner, pin.daVista, { visao: radiusIn(playerId, to.map), comDono })
    // Recorte acima do que o jogador aceita (pincel muito picado, parede demais)
    // seria jogado fora lá, com o mestre avisado de uma espiada que não houve.
    if (espiada.raio <= 0 || !espiadaCabe(espiada)) return reject('unavailable')

    const description = pin.description.trim()
    return {
      outbound: [{ clientId, msg: { type: 'pin.peek.view', pinId: pin.id, durationMs: ESPIAR_DURACAO_MS, view: espiada } }],
      pinPeek: {
        playerId,
        playerName: record.name,
        pinLabel: description === '' ? pinSummary(pin) : description,
        toSceneId: to.sceneId,
        toSceneName: to.name,
      },
    }
  }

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
    const at = now()
    const last = lastClueShowAt.get(playerId)
    // Só chega aqui quem está na cena: o "espere" não conta nada que a lista de colegas já não conte.
    if (last !== undefined && at - last < CLUE_SHOW_MIN_INTERVAL_MS) {
      return reply(clientId, { type: 'clue.show.result', to: msg.to, ok: false, reason: 'too_soon' })
    }
    lastClueShowAt.set(playerId, at)
    const { title, text, image } = shown.entry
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
    rev += 1
    const outbound: Outbound[] = cancelled === null ? [] : [{ clientId, msg: { type: 'pin.travel.cancelled', reason: 'player' } }]
    for (const view of viewFor(playerId, world, 'on_change')) outbound.push({ clientId, msg: view })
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
    if (!mergeExploration(memory.exp, given.seen, memoryVetoRings(pisoDele, playerEyeTokens(pisoDele, toPlayerId, ownership, loansFor(toPlayerId)), memory.secretRooms))) return false
    // FORA DO CHÃO (N6): o doador pode lembrar o lado de fora de quando a cena era "Livre"; o próximo recorte confere de novo.
    memory.chaoLimitava = undefined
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
   * pontos fora do mapa e os de zona oculta ativa e de sala secreta, que nem
   * quem mede enxerga. Sem 2 pontos que sobrem, nada chega ao colega.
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
    const blocked = playerBlockedRings(map)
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
        { clientId: target.clientId, msg: { type: 'route.shown', from: sender.name, color: laserColorOf(playerId, map), points: shareable } },
        ...shown.outbound,
      ],
    }
  }

  /**
   * CORREIO — a quem posso escrever: todo mundo na sala menos ele, só pelo
   * nome (quem joga em outra cena, quem aguarda e quem caiu também: o bilhete
   * espera no caderno). Quem aguarda sem ficha não tem personagem que escreva.
   */
  function handleLetterPeers(clientId: string): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const names = statusOf(playerId) === 'playing' ? [...players.values()].filter((other) => other.playerId !== playerId).map((other) => other.name) : []
    return reply(clientId, { type: 'letter.peers', names: names.sort((a, b) => a.localeCompare(b)) })
  }

  /**
   * CORREIO — o bilhete vai ao MESTRE, não ao colega: sai daqui como
   * `letter` do resultado, e o remetente só lê que saiu. Recusa (para si,
   * nome que não está na sala, remetente sem ficha) volta como `ok: false`
   * sem motivo; os tetos de intervalo e de pendentes dizem o motivo, que não
   * conta nada de ninguém.
   */
  function handleLetterSend(clientId: string, msg: LetterSendMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const sender = players.get(playerId)
    const target = [...players.values()].find((other) => other.name === msg.to && other.playerId !== playerId)
    if (sender === undefined || target === undefined || statusOf(playerId) !== 'playing') {
      return reply(clientId, { type: 'letter.send.result', to: msg.to, ok: false })
    }
    const at = now()
    const last = lastLetterAt.get(playerId)
    if (last !== undefined && at - last < LETTER_SEND_MIN_INTERVAL_MS) {
      return reply(clientId, { type: 'letter.send.result', to: msg.to, ok: false, reason: 'too_soon' })
    }
    const waiting = [...pendingLetters.values()].filter((letter) => letter.fromPlayerId === playerId).length
    if (waiting >= LETTER_PENDING_MAX_PER_PLAYER) {
      return reply(clientId, { type: 'letter.send.result', to: msg.to, ok: false, reason: 'full' })
    }
    lastLetterAt.set(playerId, at)
    const letter: LetterRequest = { letterId: randomId(), fromName: sender.name, toName: target.name, via: msg.via, text: msg.text }
    pendingLetters.set(letter.letterId, { ...letter, fromPlayerId: playerId, toPlayerId: target.playerId })
    return { ...reply(clientId, { type: 'letter.send.result', to: msg.to, ok: true }), letter }
  }

  /** A chave da cena em que o chat de `playerId` fala: `null` = sem cena (aguardando, ou sem ficha em cena nenhuma). */
  const chatSceneOf = (playerId: string, world: HostWorld): string | null => {
    if (statusOf(playerId) !== 'playing') return null
    const scene = sceneFor(playerId, world)
    return scene === null ? null : sceneKey(scene)
  }

  /**
   * A cópia da linha que vai para `playerId`: a guardada nunca é o objeto que
   * sai, e cada um só fica sabendo da própria menção (quem mais foi marcado, e
   * o `@mestre`, não chega a jogador). Um jogador chamado "mestre" não é
   * marcado pelo `@mestre`: no empate o nome é do mestre (`findMentions`).
   */
  const chatEntryFor = (entry: ChatEntry, playerId: string): ChatEntry => {
    const name = players.get(playerId)?.name
    if (name === undefined || name.toLowerCase() === CHAT_MASTER_MENTION || !entry.mentions.includes(name)) return { ...entry, mentions: [] }
    return { ...entry, mentions: [name] }
  }

  const sceneChat = (key: string): ChatEntry[] => {
    const existing = sceneChats.get(key)
    if (existing !== undefined) return existing
    const created: ChatEntry[] = []
    sceneChats.set(key, created)
    return created
  }

  const keepChatEntry = (list: ChatEntry[], entry: ChatEntry): void => {
    list.push(entry)
    if (list.length > CHAT_HISTORY_MAX) list.splice(0, list.length - CHAT_HISTORY_MAX)
  }

  /**
   * A história de 'cena' da conexão, se a cena dela mudou desde a última que
   * recebeu (entrou, trocou de cena, "Olhar por…", perdeu a ficha) e se isso
   * muda o que ele vê: a lista nova tem linha, ou a dele tinha (a nova, vazia,
   * a apaga). Sem cena, a lista vem vazia. A chave da cena fica aqui: sai só 'cena'.
   */
  const chatSceneUpdate = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    const key = chatSceneOf(playerId, world)
    // `undefined` = conexão nova, que o `welcome` começou vazia: nunca é igual à cena de agora.
    const sent = chatSceneSent.get(clientId)
    if (sent === key) return []
    chatSceneSent.set(clientId, key)
    const messages = key === null ? [] : (sceneChats.get(key) ?? [])
    // A lista guardada nunca esvazia: a cena de antes sem linha é a lista dele vazia.
    const previous = sent === undefined || sent === null ? undefined : sceneChats.get(sent)
    const shown = previous === undefined ? 0 : previous.length
    if (messages.length === 0 && shown === 0) return []
    return [{ clientId, msg: { type: 'chat.history', channel: 'cena', messages: messages.map((entry) => chatEntryFor(entry, playerId)) } }]
  }

  const syncChatScenes = (world: HostWorld): Outbound[] =>
    [...byClient].flatMap(([clientId, playerId]) => chatSceneUpdate(clientId, playerId, world))

  /**
   * A história do global da conexão, quando muda quem pode lê-la: ganhou a
   * ficha, a história inteira (uma vez); perdeu, a lista vazia. Quem aguarda
   * sem ficha não tem chat, e o global não chega a ele.
   */
  const chatGlobalUpdate = (clientId: string, playerId: string): Outbound[] => {
    const seated = statusOf(playerId) === 'playing'
    if (seated === chatGlobalSent.has(clientId)) return []
    if (seated) chatGlobalSent.add(clientId)
    else chatGlobalSent.delete(clientId)
    // A lista guardada nunca esvazia: 0 linhas = ele nunca viu nenhuma.
    if (globalChat.length === 0) return []
    return [{ clientId, msg: { type: 'chat.history', channel: 'global', messages: seated ? globalChat.map((entry) => chatEntryFor(entry, playerId)) : [] } }]
  }

  const syncChatGlobal = (): Outbound[] =>
    [...byClient].flatMap(([clientId, playerId]) => chatGlobalUpdate(clientId, playerId))

  /**
   * CHAT DOS JOGADORES. 'cena' chega a quem tem a ficha na mesma cena que
   * quem fala; 'global', a quem joga com ficha, em qualquer cena. Quem
   * aguarda sem ficha não tem chat: o que ele manda volta `not_seated`. O
   * texto já vem limpo do `parsePlayerMessage`. As menções são refeitas aqui:
   * só vale o `@Nome` que está no texto, foi declarado pelo cliente e é de um
   * jogador que ouve o canal (ou o mestre), e cada um recebe só a sua. A
   * rajada é por jogador.
   */
  function handleChatSend(clientId: string, msg: ChatSendMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    const sender = playerId === undefined ? undefined : players.get(playerId)
    if (playerId === undefined || sender === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const refuse = (reason: ChatSendRefusal): HostResult =>
      reply(clientId, { type: 'chat.send.result', reqId: msg.reqId, ok: false, reason })
    // Sem ficha não há chat, em canal nenhum (nem gasta a vez do ritmo).
    if (statusOf(playerId) !== 'playing') return refuse('not_seated')
    // `null` = o canal é o global.
    const scene = msg.channel === 'global' ? null : chatSceneOf(playerId, world)
    if (msg.channel === 'cena' && scene === null) return refuse('no_scene')
    const at = now()
    const pace = takeChatTurn(chatPace.get(playerId), at)
    if (pace === null) return refuse('too_soon')
    chatPace.set(playerId, pace)
    const hears = (otherId: string): boolean => (scene === null ? statusOf(otherId) === 'playing' : chatSceneOf(otherId, world) === scene)
    const names = [...players.values()].filter((other) => other.playerId !== playerId && hears(other.playerId)).map((other) => other.name)
    const declared = new Set(msg.mentions.map((name) => name.toLowerCase()))
    const mentions = findMentions(msg.text, [...names, CHAT_MASTER_MENTION]).filter((name) => declared.has(name.toLowerCase()))
    // O mundo pode já ter mudado sem o broadcast ter saído (a ponte o agenda):
    // quem ganhou a ficha recebe a história do global, e quem trocou de cena
    // a da nova, ANTES da linha nova.
    const outbound: Outbound[] = [...syncChatGlobal(), ...syncChatScenes(world)]
    const entry: ChatEntry = { id: randomId(), at, from: sender.name, text: msg.text, mentions }
    keepChatEntry(scene === null ? globalChat : sceneChat(scene), entry)
    for (const [otherClient, otherId] of byClient) {
      if (hears(otherId)) outbound.push({ clientId: otherClient, msg: { type: 'chat.msg', channel: msg.channel, msg: chatEntryFor(entry, otherId) } })
    }
    outbound.push({ clientId, msg: { type: 'chat.send.result', reqId: msg.reqId, ok: true } })
    return { outbound, chatChanged: true, chatAppended: { sceneKey: scene, entry: copyChatEntry(entry) } }
  }

  /**
   * CHAT, a fala do mestre (fatia D): só no Global, a todo jogador com ficha,
   * com `fromMaster`. O texto passa pela mesma limpeza e pelo mesmo teto do
   * jogador; as menções são achadas aqui, entre quem joga. Sem ritmo: quem
   * escreve é a pessoa no próprio app, não uma conexão da rede.
   */
  function masterChatSend(raw: string): HostResult & { sent: boolean } {
    const text = cleanChatText(raw)
    if (text === '' || text.length > CHAT_TEXT_MAX_LENGTH) return { outbound: [], sent: false }
    const names = [...players.values()].filter((other) => statusOf(other.playerId) === 'playing').map((other) => other.name)
    const mentions = findMentions(text, names)
    // Quem ganhou a ficha desde o último broadcast recebe a história ANTES da linha nova.
    const outbound: Outbound[] = [...syncChatGlobal()]
    const entry: ChatEntry = { id: randomId(), at: now(), from: CHAT_MASTER_NAME, text, mentions, fromMaster: true }
    keepChatEntry(globalChat, entry)
    for (const [otherClient, otherId] of byClient) {
      if (statusOf(otherId) === 'playing') outbound.push({ clientId: otherClient, msg: { type: 'chat.msg', channel: 'global', msg: chatEntryFor(entry, otherId) } })
    }
    return { outbound, chatChanged: true, chatAppended: { sceneKey: null, entry: copyChatEntry(entry) }, sent: true }
  }

  /**
   * CHAT: o mestre apaga a linha `id` do Global (`sceneKey` `null`) ou da cena
   * `sceneKey`. Ela sai da história (quem chega depois não a recebe) e da tela
   * de quem tem aquela lista agora (`chat.delete`): no Global, quem recebeu a
   * história dele; na cena, quem tem a história DESSA cena — a conexão que
   * trocou de cena e ainda não recebeu a nova continua com a velha na tela.
   * Linha que não existe (já apagada, caiu pelo teto): nada.
   */
  function masterChatDelete(key: string | null, id: string): HostResult & { deleted: boolean } {
    const list = key === null ? globalChat : sceneChats.get(key)
    const index = list === undefined ? -1 : list.findIndex((entry) => entry.id === id)
    if (list === undefined || index < 0) return { outbound: [], deleted: false }
    list.splice(index, 1)
    const channel: ChatChannel = key === null ? 'global' : 'cena'
    const outbound: Outbound[] = []
    for (const clientId of byClient.keys()) {
      const shows = key === null ? chatGlobalSent.has(clientId) : chatSceneSent.get(clientId) === key
      if (shows) outbound.push({ clientId, msg: { type: 'chat.delete', channel, id } })
    }
    return { outbound, chatChanged: true, deleted: true }
  }

  /** O que o mestre lê: cópias, para a tela dele nunca segurar a lista viva da sessão. */
  function masterChat(source: HostMapSource): MasterChatState {
    const scenes = allScenes(toWorld(source))
    const copy = (list: readonly ChatEntry[]): ChatEntry[] => list.map(copyChatEntry)
    return {
      global: copy(globalChat),
      scenes: [...sceneChats]
        .filter(([, list]) => list.length > 0)
        .map(([key, list]) => ({ key, name: scenes.find((scene) => sceneKey(scene) === key)?.name ?? null, messages: copy(list) })),
      ...(chatRestoredIds.size > 0 ? { restoredIds: chatRestoredIds } : {}),
    }
  }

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

  /**
   * DANÇA: pronto, lote de toques e placar final. Quem confere sessão, fase e
   * participante é `dancaNoHost`; o que não vale morre calado.
   */
  function handleDanca(clientId: string, msg: DancaPlayerMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (msg.type === 'danca.pronto') return { outbound: dancaNoHost.pronto(playerId, msg) }
    if (msg.type === 'danca.toques') return { outbound: dancaNoHost.toques(playerId, msg) }
    return { outbound: dancaNoHost.fim(playerId, msg) }
  }

  /**
   * FOGO NA FLORESTA: pronto, entradas, hash, placar e desistência. Quem confere sessão,
   * fase e participante é `fogoNoHost`; o que não vale morre calado. As
   * entradas não saem daqui: esperam o repasse (`repassarFogo`).
   */
  function handleFogo(clientId: string, msg: FogoPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'fogo.pedir':
        return pedirFogo(clientId, playerId, msg.pinId, world)
      case 'fogo.pronto':
        return { outbound: fogoNoHost.pronto(playerId, msg) }
      case 'fogo.entradas':
        return { outbound: fogoNoHost.entradas(playerId, msg) }
      case 'fogo.hash':
        return { outbound: fogoNoHost.hash(playerId, msg) }
      case 'fogo.fim':
        return { outbound: fogoNoHost.fim(playerId, msg) }
      case 'fogo.desistir':
        return { outbound: fogoNoHost.desistir(playerId, msg) }
    }
  }

  /**
   * FOGO "Apagar o fogo" no cartão do pino: um incêndio solo só deste jogador,
   * pelas regras do pedido da pesca e do tiro (jogando, cena sem pausa, pino de
   * fogo no recorte DELE e uma ficha dele encostada). Um incêndio por vez na
   * sala: com outro aceso (da equipe ou de alguém sozinho), volta `ocupado`.
   */
  function pedirFogo(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const recusa = (motivo: FogoMotivoDaRecusa): HostResult => reply(clientId, { type: 'fogo.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'fogo') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = new Set(ownership[playerId] ?? [])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const { outbound, resultado } = fogoNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame) }, { playerId, nome: record.name })
    return resultado.ok ? { outbound } : recusa('ocupado')
  }

  /**
   * BOLHA D'ÁGUA: pedir, pronto, placar e desistência. Quem confere sessão,
   * fase e participante é `bolhaNoHost`; o que não vale morre calado.
   */
  function handleBolha(clientId: string, msg: BolhaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'bolha.pedir':
        return pedirBolha(clientId, playerId, msg.pinId, world)
      case 'bolha.pronto':
        return { outbound: bolhaNoHost.pronto(playerId, msg) }
      case 'bolha.fim':
        return { outbound: bolhaNoHost.fim(playerId, msg) }
      case 'bolha.desistir':
        return { outbound: bolhaNoHost.desistir(playerId, msg) }
    }
  }

  /**
   * BOLHA começar sozinho no cartão do pino, pelas regras do pedido do fogo
   * (jogando, cena sem pausa, pino de bolha no recorte DELE e uma ficha dele
   * encostada) e só quando o mestre deixou (`entrada: 'pino'`). Uma partida
   * por vez na sala: com outra acesa, volta `ocupado`.
   */
  function pedirBolha(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const recusa = (motivo: BolhaMotivoDaRecusa): HostResult => reply(clientId, { type: 'bolha.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'bolha' || pin.minigame.entrada !== 'pino') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = new Set(ownership[playerId] ?? [])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const { outbound, resultado } = bolhaNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame) }, { playerId, nome: record.name })
    return resultado.ok ? { outbound } : recusa('ocupado')
  }

  /**
   * ALAVANCA DA PONTE: pedir, pronto, giro, pausa e desistência. Quem confere
   * sessão, fase e participante é `alavancaNoHost`; o que não vale morre calado.
   */
  function handleAlavanca(clientId: string, msg: AlavancaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'alavanca.pedir':
        return pedirAlavanca(clientId, playerId, msg.pinId, world)
      case 'alavanca.pronto':
        return { outbound: alavancaNoHost.pronto(playerId, msg.sessao) }
      case 'alavanca.giro':
        return { outbound: alavancaNoHost.giro(playerId, msg.sessao) }
      case 'alavanca.pausa':
        return { outbound: alavancaNoHost.pausarPeloJogador(playerId, msg.sessao) }
      case 'alavanca.continuar':
        return { outbound: alavancaNoHost.continuarPeloJogador(playerId, msg.sessao) }
      case 'alavanca.desistir':
        return { outbound: alavancaNoHost.desistir(playerId, msg.sessao) }
    }
  }

  /**
   * ALAVANCA "Girar a alavanca" sozinho no cartão do pino, pelas regras do
   * pedido da bolha (jogando, cena sem pausa, desafio de alavanca no recorte
   * DELE e uma ficha dele encostada) e só quando o mestre deixou (`entrada:
   * 'pino'`). A porta ligada é congelada agora. Uma alavanca por vez na sala.
   */
  function pedirAlavanca(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const recusa = (motivo: AlavancaMotivoDaRecusa): HostResult => reply(clientId, { type: 'alavanca.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'alavanca' || pin.minigame.entrada !== 'pino') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = new Set(ownership[playerId] ?? [])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const door = linkedDoorOf(map, pin)
    const porta = door === null ? undefined : { wallId: door.id, ...backgroundSceneId(scene, world) }
    const { outbound, resultado } = alavancaNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame), ...(porta === undefined ? {} : { porta }) }, { playerId, nome: record.name })
    return resultado.ok ? { outbound } : recusa('ocupado')
  }

  /**
   * BAÚ, CAIXA E BARRIL (15/11/2026): `objeto.abrir` passa pelas regras do
   * "Pegar" do item no chão (jogando, cena sem pausa, objeto no recorte DELE,
   * uma ficha dele encostada e solta) e abre o minigame do tipo só na tela
   * dele; `objeto.venceu` casa a sessão e devolve o desfecho. O conteúdo só
   * sai aqui, depois da vitória. Falhar não manda nada.
   */
  function handleObjeto(clientId: string, msg: ObjetoPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const recusa = (motivo: ObjetoMotivoDaRecusa): HostResult => reply(clientId, { type: 'objeto.recusado', propId: msg.propId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const prop = map.props.find((p) => p.id === msg.propId)
    if (prop === undefined) return recusa('indisponivel')
    const jogo = jogoDoObjetoFechado(prop)
    if (jogo === null) return recusa(abrivelParaJogador(prop) === 'aberto' ? 'aberto' : 'indisponivel')
    // O jogo do móvel tem de estar no app (`minigames/registro.ts`): sem ele, o objeto não abre.
    if (jogoDeObjetoDoMovel(jogo) === null) return recusa('indisponivel')
    if (msg.type === 'objeto.venceu') {
      const emJogo = objetosEmJogo.get(playerId)
      if (emJogo === undefined || emJogo.sessao !== msg.sessao || emJogo.propId !== msg.propId || emJogo.cena !== sceneKey(scene)) return { outbound: [] }
      objetosEmJogo.delete(playerId)
      const token = map.tokens.find((t) => t.id === emJogo.tokenId)
      if (token === undefined) return recusa('indisponivel')
      const personagem = token.characterId === null ? null : (world.rpg?.personagens.find((p) => p.id === token.characterId) ?? null)
      const { desfecho, aplicado } = abrirObjeto({
        prop,
        jogo,
        token,
        personagem,
        sistema: world.rpg?.sistema ?? null,
        nomeDoJogador: record.name,
        em: now(),
        semJumpscare: map.semJumpscare === true,
        novoId: randomId,
        documentoDaBiblioteca,
      })
      return {
        outbound: [{ clientId, msg: { type: 'objeto.desfecho', sessao: emJogo.sessao, propId: prop.id, desfecho } }],
        applyObjetoAberto: { ...backgroundSceneId(scene, world), ...aplicado },
      }
    }
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.props.some((p) => p.id === prop.id)) return recusa('indisponivel')
    const owned = new Set(ownership[playerId] ?? [])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const encostadas = view.map.tokens.filter((t) => owned.has(t.id) && fichaAlcancaObjeto(t, prop, map.grid, pelosObjetos))
    if (encostadas.length === 0) return recusa('longe')
    // A ficha que recebe é a do MAPA DO MESTRE, a primeira encostada que não está parada.
    const soltas = encostadas.filter((t) => congeladaPresaA(map, [t.id]) === null)
    const token = soltas.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined)
    if (token === undefined) return recusa('congelado')
    const sessao = randomId()
    objetosEmJogo.set(playerId, { sessao, propId: prop.id, cena: sceneKey(scene), tokenId: token.id })
    return reply(clientId, { type: 'objeto.jogo', sessao, propId: prop.id, jogo, nome: nomeDoJogoDoObjeto(prop, jogo), semente: sementeDoObjeto(), dificuldade: 'normal' })
  }

  /** PUZZLES: as fichas de personagem da aventura; mapa solto não tem (a mochila é a do boneco). */
  const personagensDoMundo = (world: HostWorld): readonly Personagem[] => world.rpg?.personagens ?? []

  /**
   * PUZZLES: a ficha DELE que alcança o selo do puzzle agora, no mapa do mestre:
   * o selo no recorte dele (névoa, "Quem vê", segredo), a ficha dele encostada
   * (`alcancaPino`, a mesma do pino e da pesca) e solta. `tokenId` presente:
   * só essa ficha vale. Senão, por que não.
   */
  function fichaNoPuzzle(playerId: string, scene: HostScene, world: HostWorld, desafioId: string, tokenId: string | undefined): Token | PuzzleMotivoDaRecusa {
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, desafioId)
    if (pin === undefined) return 'indisponivel'
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return 'indisponivel'
    const owned = new Set(ownership[playerId] ?? [])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const encostadas = view.map.tokens.filter((t) => owned.has(t.id) && (tokenId === undefined || t.id === tokenId) && alcancaPino(t, pin, map.grid, pelosObjetos))
    if (encostadas.length === 0) return 'longe'
    // A ficha que mexe é a do MAPA DO MESTRE, a primeira encostada que não está parada.
    const soltas = encostadas.filter((t) => congeladaPresaA(map, [t.id]) === null)
    const token = soltas.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined)
    return token ?? 'congelado'
  }

  /** PUZZLES: a vista para a conexão. `sempre` = manda mesmo igual à última (entrar, `velho`); senão, só a que mudou. */
  function vistaDoPuzzlePara(clientId: string, vista: VistaDoPuzzle, sempre: boolean): Outbound[] {
    const texto = JSON.stringify(vista)
    if (!sempre && vistasDoPuzzleEnviadas.get(clientId) === texto) return []
    vistasDoPuzzleEnviadas.set(clientId, texto)
    return [{ clientId, msg: { type: 'puzzle.vista', vista } }]
  }

  /** PUZZLES: ele sai do puzzle pelo lado do host; com a tela no ar, ela lê `puzzle.fechado`. */
  function fecharPuzzleDe(playerId: string, clientId: string | null, motivo: PuzzleFechadoMotivo): Outbound[] {
    const aberto = puzzlesAbertos.get(playerId)
    puzzlesAbertos.delete(playerId)
    if (clientId === null || aberto === undefined) return []
    vistasDoPuzzleEnviadas.delete(clientId)
    return [{ clientId, msg: { type: 'puzzle.fechado', desafioId: aberto.desafioId, motivo } }]
  }

  /**
   * PUZZLES: a tela de quem está dentro acompanha o mapa de agora. O mestre
   * mudou a cópia (`assinaturaDoPuzzle`) = `puzzle.fechado` com `mudou`; o
   * puzzle saiu do lugar (apagado, virou outro jogo, ele mudou de cena, perdeu
   * a ficha) = `sumiu`. Senão, a vista nova, só se mudou: o progresso de todos
   * (o colega pôs, o mestre zerou) e a mochila dele.
   */
  function syncDoPuzzle(playerId: string, clientId: string, world: HostWorld): Outbound[] {
    const aberto = puzzlesAbertos.get(playerId)
    if (aberto === undefined) return []
    const scene = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null
    if (scene === null || sceneKey(scene) !== aberto.cena) return fecharPuzzleDe(playerId, clientId, 'sumiu')
    const desafio = desafioDePuzzleDoMapa(scene.map, aberto.desafioId)
    if (desafio === null) return fecharPuzzleDe(playerId, clientId, 'sumiu')
    if (assinaturaDoPuzzle(desafio.minigame) !== aberto.assinatura) return fecharPuzzleDe(playerId, clientId, 'mudou')
    const token = scene.map.tokens.find((t) => t.id === aberto.tokenId)
    if (token === undefined || !(ownership[playerId] ?? []).includes(token.id)) return fecharPuzzleDe(playerId, clientId, 'sumiu')
    // O selo pelo qual ele entrou (na cooperação, o ponto dele) e a hora: o que está aceso nos outros pontos.
    return vistaDoPuzzlePara(clientId, vistaParaABoneco(desafio, token, personagensDoMundo(world), documentoDaBiblioteca, { selo: aberto.desafioId, agora: now() }), false)
  }

  /** PUZZLES: `syncDoPuzzle` de todos que estão dentro e na sala (no broadcast, depois das fichas). */
  const syncPuzzles = (world: HostWorld): Outbound[] => {
    const outbound: Outbound[] = []
    for (const playerId of [...puzzlesAbertos.keys()]) {
      const clientId = players.get(playerId)?.clientId ?? null
      if (clientId !== null) outbound.push(...syncDoPuzzle(playerId, clientId, world))
    }
    return outbound
  }

  /**
   * PUZZLES (plano dos puzzles, §2.2 a §2.4): o jogador só PEDE; o host confere
   * tudo de novo a cada mensagem contra o mapa de agora (a cópia pode ter
   * mudado com ele dentro): jogando, cena sem pausa, o selo no recorte dele, a
   * ficha dele encostada e solta, ele dentro deste puzzle, o `rev` de agora. A
   * ação em si (peça certa, encaixe ocupado, a vaga é da mochila dele) é do
   * motor, por `puzzleNoHost.agirNoHost`. A resposta certa nunca sai daqui: a
   * vista é o recorte por lista branca, e o desfecho e o castigo só saem quando
   * acontecem, só a quem cabem.
   */
  function handlePuzzle(clientId: string, msg: PuzzlePlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    // FECHADURAS: o selo `fechadura:<wallId>` é a porta trancada, não um desafio do mapa.
    const paredeDaFechadura = paredeDoSelo(msg.desafioId)
    if (paredeDaFechadura !== null) return handleFechadura(clientId, playerId, record.name, paredeDaFechadura, msg, world)
    // ESTÁTUAS NO MAPA (01/12): o selo `estatuas:<propId>` é o empurrão no mapa, não a tela de um puzzle.
    const estatuaDoPedido = estatuaDoSelo(msg.desafioId)
    if (estatuaDoPedido !== null) return handleEstatuaNoMapa(clientId, playerId, record.name, estatuaDoPedido, msg, world)
    if (msg.type === 'puzzle.sair') {
      if (puzzlesAbertos.get(playerId)?.desafioId === msg.desafioId) puzzlesAbertos.delete(playerId)
      vistasDoPuzzleEnviadas.delete(clientId)
      return { outbound: [] }
    }
    const recusa = (motivo: PuzzleMotivoDaRecusa): HostResult => reply(clientId, { type: 'puzzle.recusado', desafioId: msg.desafioId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const desafio = desafioDePuzzleDoMapa(scene.map, msg.desafioId)
    const personagens = personagensDoMundo(world)
    if (msg.type === 'puzzle.entrar') {
      if (desafio === null) return recusa('indisponivel')
      // A galeria no mapa não tem tela: o selo dela (se o mestre deixou um) só ensina a empurrar.
      if (estatuasDoPuzzle(desafio.minigame.puzzle)?.noMapa !== undefined) return recusa('estatuas_no_mapa')
      // O selo pedido: o do desafio, ou (na cooperação) o de um dos outros pontos. É ele que a ficha precisa alcançar.
      const ficha = fichaNoPuzzle(playerId, scene, world, msg.desafioId, msg.tokenId)
      if (typeof ficha === 'string') return recusa(ficha)
      // Um puzzle por vez: entrar noutro troca. Guarda o selo: é o id que a tela dele conhece, e o ponto dele.
      puzzlesAbertos.set(playerId, { desafioId: msg.desafioId, cena: sceneKey(scene), tokenId: ficha.id, assinatura: assinaturaDoPuzzle(desafio.minigame) })
      return { outbound: vistaDoPuzzlePara(clientId, vistaParaABoneco(desafio, ficha, personagens, documentoDaBiblioteca, { selo: msg.desafioId, agora: now() }), true) }
    }
    const aberto = puzzlesAbertos.get(playerId)
    if (aberto === undefined || aberto.desafioId !== msg.desafioId || aberto.cena !== sceneKey(scene)) return recusa('indisponivel')
    if (desafio === null) return { outbound: fecharPuzzleDe(playerId, clientId, 'sumiu') }
    if (assinaturaDoPuzzle(desafio.minigame) !== aberto.assinatura) return { outbound: fecharPuzzleDe(playerId, clientId, 'mudou') }
    // A ficha ainda alcança o selo pelo qual entrou (na cooperação, o ponto dela).
    const ficha = fichaNoPuzzle(playerId, scene, world, aberto.desafioId, aberto.tokenId)
    if (typeof ficha === 'string') return recusa(ficha)
    // A tela velha: a recusa e a vista de agora, para ele tentar de novo sobre o que existe.
    // Girar, mexer o ponteiro e apertar valem sobre o progresso de agora (vários cliques seguidos não esperam a vista).
    if (msg.rev !== progressoDoDesafio(desafio).rev && !acaoDeControle(msg.acao)) {
      return { outbound: [...recusa('velho').outbound, ...vistaDoPuzzlePara(clientId, vistaParaABoneco(desafio, ficha, personagens, documentoDaBiblioteca, { selo: aberto.desafioId, agora: now() }), true)] }
    }
    const resultado = agirNoHost({
      desafio,
      map: scene.map,
      token: ficha,
      personagens,
      sistema: world.rpg?.sistema ?? null,
      acao: msg.acao,
      nomeDoJogador: record.name,
      agora: now(),
      novoId: randomId,
      pecaDoAcervo,
      documentoDaBiblioteca,
      ponto: seloDoPonto(aberto.desafioId).ponto,
    })
    if (!resultado.ok) return recusa(resultado.motivo)
    const outbound: Outbound[] = []
    if (resultado.castigo !== null) outbound.push({ clientId, msg: { type: 'puzzle.castigo', desafioId: msg.desafioId, ...resultado.castigo } })
    const resolvido = resultado.resolvido
    if (resolvido !== null) {
      // Todos os que estão dentro leem o desfecho (na cooperação, em qualquer ponto, cada um pelo selo dele); o que se ganha é só de quem resolveu.
      for (const [outroId, outro] of puzzlesAbertos) {
        const outroCliente = players.get(outroId)?.clientId ?? null
        if (seloDoPonto(outro.desafioId).desafioId !== desafio.id || outro.cena !== aberto.cena || outroCliente === null) continue
        const premio = outroId === playerId ? resolvido.premio : { itens: [], moedas: 0, documentos: [] }
        const { por, modo, texto, abriuPorta } = resolvido
        outbound.push({ clientId: outroCliente, msg: { type: 'puzzle.resolvido', desafioId: outro.desafioId, por, modo, texto, premio, abriuPorta } })
      }
    }
    return { outbound, applyPuzzle: { ...backgroundSceneId(scene, world), ...resultado.aplicado } }
  }

  /**
   * G5 das fechaduras: o id que o host dá à batalha de cada cena ao vê-la ligada. Vista desligada (o envio, que sai na
   * hora em que a cena entra ou sai da batalha, olha toda cena: `verAsBatalhasDe`), o id some, e a próxima batalha ganha
   * outro: a trava da Senha por rodadas grava o id e outra batalha não a herda. Mora na sessão: reabrir a sala no meio
   * da batalha dá outro id (a trava de antes solta).
   */
  const idsDasBatalhas = new Map<string, string>()

  /** G4/G5 das fechaduras: a rodada e o id da batalha na cena (a do One Piece ou a do Dragon Ball); `undefined` = fora de batalha. */
  function batalhaDaCena(scene: HostScene): { rodada: number; id: string } | undefined {
    const chave = tableSceneKey(scene)
    const rodada = options.ponteDaBatalha?.cena(chave)?.turnos.rodada ?? options.ponteDaBatalhaDBT?.cena(chave)?.ordem.rodada
    if (rodada === undefined) {
      idsDasBatalhas.delete(chave)
      return undefined
    }
    const id = idsDasBatalhas.get(chave) ?? randomId()
    idsDasBatalhas.set(chave, id)
    return { rodada, id }
  }

  /** G5: a batalha que acaba entre duas tentativas na porta não passa o id à próxima. */
  function verAsBatalhasDe(world: HostWorld): void {
    for (const scene of allScenes(world)) batalhaDaCena(scene)
  }

  /**
   * ESTÁTUAS NO MAPA (01/12, docs/design/puzzles/PLANO.md): a jogadora empurra
   * (ou puxa) a estátua `propId` com a ficha dela, pelo fio do puzzle. A regra e
   * a colisão são de `puzzleNoHost.empurrarNoMapaNoHost`; aqui só o que é da
   * sessão: jogando, cena sem pausa, a estátua no recorte dele, o piso da ficha,
   * as fichas e a Muralha de pé. O empurrão vai ao mapa do mestre pelo `applyPuzzle`.
   */
  function handleEstatuaNoMapa(clientId: string, playerId: string, nomeDoJogador: string, propId: string, msg: PuzzlePlayerMessage, world: HostWorld): HostResult {
    const desafioId = msg.desafioId
    const recusa = (motivo: PuzzleMotivoDaRecusa): HostResult => reply(clientId, { type: 'puzzle.recusado', desafioId, motivo })
    if (msg.type !== 'puzzle.acao' || msg.acao.tipo !== 'empurrarNoMapa') return msg.type === 'puzzle.sair' ? { outbound: [] } : recusa('indisponivel')
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene) || isWorldMap(scene.map) || awayPlayers.has(playerId)) return recusa('indisponivel')
    // A estátua que ele não está vendo não anda por ele (a recusa não conta que ela existe).
    if (!objetoNaTela(playerId, scene.map.id)({ id: propId } as Prop)) return recusa('indisponivel')
    const tokenId = msg.acao.tokenId
    if (congeladaPresaA(scene.map, [tokenId]) !== null) return recusa('congelado')
    const floorMap = mapaDoPiso(scene.map, tokenPisoOf(tokenId, scene.map))
    const muralha = emBatalha(scene) ? casasDaMuralha(options.ponteDaBatalha?.cena(tableSceneKey(scene))?.turnos.zonas) : []
    const resultado = empurrarNoMapaNoHost({
      map: scene.map,
      mapaDoPiso: floorMap,
      propId,
      acao: msg.acao,
      playerId,
      ownership,
      casasBarradas: new Set(muralha.map((casa) => `${casa.col},${casa.row}`)),
      objetoAVista: objetoNaTela(playerId, scene.map.id),
      personagens: personagensDoMundo(world),
      sistema: world.rpg?.sistema ?? null,
      nomeDoJogador,
      agora: now(),
      novoId: randomId,
      pecaDoAcervo,
      documentoDaBiblioteca,
    })
    if (!resultado.ok) return recusa(resultado.motivo)
    const outbound: Outbound[] = []
    if (resultado.castigo !== null) outbound.push({ clientId, msg: { type: 'puzzle.castigo', desafioId, ...resultado.castigo } })
    if (resultado.resolvido !== null) {
      const { por, modo, texto, premio, abriuPorta } = resultado.resolvido
      outbound.push({ clientId, msg: { type: 'puzzle.resolvido', desafioId, por, modo, texto, premio, abriuPorta } })
    }
    return { outbound, applyPuzzle: { ...backgroundSceneId(scene, world), ...resultado.aplicado } }
  }

  /**
   * FECHADURAS (docs/design/fechaduras/PLANO.md): o jogador tenta abrir uma
   * porta trancada com fechadura, pelo fio do puzzle. `puzzle.entrar` = abriu o
   * minigame (recusa cedo o que já se sabe); `puzzle.acao` com a jogada = o fim
   * ou uma tentativa de senha; `puzzle.sair` não guarda nada. A porta e o
   * alcance são os do toque na porta (`doorSeenBy`); a regra é de
   * `fechaduraNoHost.agirNaFechadura`. Abrir destranca e abre a porta pelo
   * `applyPuzzle`, com o aviso ao mestre.
   */
  function handleFechadura(clientId: string, playerId: string, nomeDoJogador: string, wallId: string, msg: PuzzlePlayerMessage, world: HostWorld): HostResult {
    if (msg.type === 'puzzle.sair') return { outbound: [] }
    const desafioId = msg.desafioId
    const recusa = (motivo: PuzzleMotivoDaRecusa): HostResult => reply(clientId, { type: 'puzzle.recusado', desafioId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const seen = doorSeenBy(playerId, scene.map, wallId, world)
    if (seen === null) return recusa('indisponivel')
    const jogada = msg.type === 'puzzle.acao' ? (msg.acao.tipo === 'fechadura' ? msg.acao.jogada : undefined) : null
    if (jogada === undefined) return recusa('indisponivel')
    const fichas = seen.nearTokens.filter((t) => congeladaPresaA(scene.map, [t.id]) === null)
    const folego = semFolegoNasPortas.get(playerId)
    const batalha = batalhaDaCena(scene)
    const resposta = agirNaFechadura({
      wallId,
      door: seen.door,
      fichas,
      paradas: seen.nearTokens.length > 0 && fichas.length === 0,
      personagens: personagensDoMundo(world),
      // A ausência de sistema é caso do domínio (aventura sem sistema): aí nenhum atributo ajuda.
      atributosDoSistema: world.rpg?.sistema?.atributos ?? [],
      jogada,
      nomeDoJogador,
      agora: now(),
      rodada: batalha?.rodada,
      batalha: batalha?.id,
      semFolegoAte: folego?.get(wallId),
      sorteio: Math.random(),
    })
    if (!resposta.ok) return recusa(resposta.motivo)
    if (resposta.tipo === 'entrou') return { outbound: [] }
    const aplicar = (aplicado: Omit<AppliedPuzzle, 'sceneId'> | null): Partial<HostResult> => (aplicado === null ? {} : { applyPuzzle: { ...backgroundSceneId(scene, world), ...aplicado } })
    // O registro da página Jogos: toda tentativa conferida, também a que não dá aviso.
    const fechadura = seen.door.fechadura
    const registrada: Partial<HostResult> =
      fechadura === undefined
        ? {}
        : { tentativaNaFechadura: { quando: now(), jogador: nomeDoJogador, cena: scene.map.name, wallId, tipo: fechadura.tipo, dificuldade: fechadura.dificuldade, ...resposta.registro } }
    if (resposta.tipo === 'abriu') {
      const premio = { itens: [], moedas: 0, documentos: [] }
      return { outbound: [{ clientId, msg: { type: 'puzzle.resolvido', desafioId, por: resposta.por, modo: 'texto', texto: resposta.texto, premio, abriuPorta: true } }], ...aplicar(resposta.aplicado), ...registrada }
    }
    if (resposta.semFolegoAte !== undefined) semFolegoNasPortas.set(playerId, new Map(folego ?? []).set(wallId, resposta.semFolegoAte))
    return {
      outbound: [{ clientId, msg: { type: 'puzzle.castigo', desafioId, erro: { em: 'fechadura' }, castigo: { tipo: resposta.barulho ? 'barulho' : 'nada', texto: resposta.texto, pv: 0 } } }],
      ...aplicar(resposta.aplicado),
      ...registrada,
    }
  }

  /** PUZZLES: quem volta (resume, F5) e estava dentro de um puzzle recebe a vista de novo, se ele ainda vale. */
  function puzzleNaVolta(clientId: string, playerId: string, world: HostWorld): Outbound[] {
    vistasDoPuzzleEnviadas.delete(clientId)
    return syncDoPuzzle(playerId, clientId, world)
  }

  /** DOCUMENTOS: os personagens das fichas que são DELE de verdade (`fichasDoPersonagem`: sem as emprestadas), na ordem da aventura. */
  function personagensDele(playerId: string, world: HostWorld): Personagem[] {
    const ids = new Set(fichasDoPersonagem(playerId, world).flatMap(({ token }) => (token.characterId === null ? [] : [token.characterId])))
    return personagensDoMundo(world).filter((personagem) => ids.has(personagem.id))
  }

  /**
   * DOCUMENTOS: a ficha DELE que alcança o papel `papelId` agora, no mapa do
   * mestre: o papel no recorte dele (névoa, piso, objeto que ele vê, "some"
   * ainda não pego), a ficha dele no mesmo piso, encostada (`alcancaPino`,
   * a régua do item no chão, pelo objeto também) e solta. `tokenId` presente:
   * só essa ficha vale. Senão, por que não.
   */
  function fichaNoPapel(playerId: string, scene: HostScene, world: HostWorld, papelId: string, tokenId: string | undefined): Token | DocumentoMotivoDaRecusa {
    const map = scene.map
    const papel = documentosDoMapa(map).find((documento) => documento.id === papelId)
    if (papel === undefined) return 'indisponivel'
    if (sumiuDoMapa(papel)) return 'pego'
    const ponto = pontoDoDesafio(papel, map.props)
    if (ponto === null) return 'indisponivel'
    const memory = memoryFor(playerId, map, world)
    // O recorte de agora, com a biblioteca: o papel que ele não recebe (longe da vista, outro piso, objeto que não chega) não se lê.
    const view = filterMapForPlayer(
      map,
      playerId,
      ownership,
      tokenRadiusIn(playerId, map),
      memory.exp,
      memory.doors,
      pinAudiences,
      undefined,
      loansFor(playerId),
      memory.seenRooms,
      secretReveals,
      memory.secretRooms,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      papeisDaSessao(),
    )
    if (!(view.map.papeisNoChao ?? []).some((noChao) => noChao.id === papel.id)) return 'indisponivel'
    const owned = new Set(ownership[playerId] ?? [])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const pisoDoPapel = ponto.piso ?? 0
    const encostadas = view.map.tokens.filter(
      (t) => owned.has(t.id) && (tokenId === undefined || t.id === tokenId) && (t.piso ?? 0) === pisoDoPapel && alcancaPino(t, ponto, map.grid, pelosObjetos),
    )
    if (encostadas.length === 0) return 'longe'
    // A ficha que lê é a do MAPA DO MESTRE, a primeira encostada que não está parada.
    const soltas = encostadas.filter((t) => congeladaPresaA(map, [t.id]) === null)
    const token = soltas.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined)
    return token ?? 'congelado'
  }

  /**
   * DOCUMENTOS (plano dos puzzles, §2.2 a §2.4): o jogador só PEDE; o host
   * confere tudo de novo contra o mapa e as fichas de agora. O texto sai só
   * pelo resolver (`documentoNoHost`, `documentos/resolver.ts`), montado na
   * hora com os itens da ficha de quem lê: o claro de um trecho protegido
   * nunca vai a quem não tem o item, e o documento de outra ficha nunca vai
   * a ninguém (a lista confere a ficha DELE).
   */
  function handleDocumento(clientId: string, msg: DocumentoPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    if (msg.type === 'documento.lido') {
      const lidas = personagensDele(playerId, world).flatMap((personagem) => {
        const lida = semNovo(personagem, msg.docId)
        return lida === personagem ? [] : [lida]
      })
      return lidas.length === 0 ? { outbound: [] } : { outbound: [], applyDocumento: { personagens: lidas } }
    }
    if ('daLista' in msg) {
      const recusaDaLista = (motivo: DocumentoMotivoDaRecusa): HostResult => reply(clientId, { type: 'documento.recusado', motivo, docId: msg.docId })
      const ficha = fichaComODocumento(personagensDele(playerId, world), msg.docId)
      if (ficha === null) return recusaDaLista('nao_tem')
      const documento = documentoDaBiblioteca(msg.docId)
      if (documento === null) return recusaDaLista('apagado')
      return reply(clientId, { type: 'documento.conteudo', documento: lerDaLista(documento, ficha), guardado: 'antes' })
    }
    const recusa = (motivo: DocumentoMotivoDaRecusa): HostResult => reply(clientId, { type: 'documento.recusado', motivo, noMapaId: msg.noMapaId })
    const agora = now()
    const ultima = ultimaLeituraEm.get(playerId)
    if (ultima !== undefined && agora - ultima < LEITURA_NO_MAPA_MIN_MS) return { outbound: [] }
    ultimaLeituraEm.set(playerId, agora)
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const ficha = fichaNoPapel(playerId, scene, world, msg.noMapaId, msg.tokenId)
    if (typeof ficha === 'string') return recusa(ficha)
    const papel = documentosDoMapa(scene.map).find((documento) => documento.id === msg.noMapaId)
    const documento = papel === undefined ? null : documentoDaBiblioteca(papel.docId)
    if (papel === undefined || documento === null) return recusa('apagado')
    // A lista só entra numa ficha de personagem DELE (a emprestada e o NPC do mestre ficam de fora: lê, mas não guarda).
    const leitura = lerNoMapa({ papel, documento, token: ficha, personagens: personagensDele(playerId, world), temAventura: world.rpg !== undefined, nomeDoJogador: record.name, agora })
    const { outbound } = reply(clientId, { type: 'documento.conteudo', documento: leitura.noFio, guardado: leitura.guardado, noMapaId: papel.id })
    return leitura.aplicado === null ? { outbound } : { outbound, applyDocumento: { ...backgroundSceneId(scene, world), ...leitura.aplicado } }
  }

  /**
   * PESCA: o pedido do pino ("Jogador toca no pino"), o Pronto, o vivo, cada
   * lance e o cesto. O pedido passa aqui pelas regras do pino: jogando, cena
   * sem pausa, pino de pesca que chega ao recorte DELE e uma ficha dele
   * encostada (`alcancaPino`, a mesma da alavanca e do item no chão). O
   * resto (sessão, fase, participante) é de `pescaNoHost`; o que não vale
   * morre calado.
   */
  function handlePesca(clientId: string, msg: PescaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'pesca.pedir':
        return pedirPesca(clientId, playerId, msg.pinId, world)
      case 'pesca.pronto':
        return { outbound: pescaNoHost.pronto(playerId, msg) }
      case 'pesca.vivo':
        return { outbound: pescaNoHost.vivo(playerId, msg) }
      case 'pesca.lance':
        return { outbound: pescaNoHost.lance(playerId, msg) }
      case 'pesca.fim':
        return { outbound: pescaNoHost.fim(playerId, msg) }
    }
  }

  function pedirPesca(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    // O resto volta com o motivo curto: sem isto o cartão fechava e o jogador ficava esperando um convite que não vem.
    const recusa = (motivo: PescaMotivoDaRecusa): HostResult => reply(clientId, { type: 'pesca.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'pesca') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    // "Quem vê" entra no recorte: pino que não chega a este jogador não se pede.
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = new Set(ownership[playerId] ?? [])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const { outbound, resultado } = pescaNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame) }, { playerId, nome: record.name })
    if (!resultado.ok) return recusa(resultado.motivo === 'ocupado' ? 'ocupado' : 'indisponivel')
    return { outbound }
  }

  /**
   * JOGOS DE MESA (docs/design/jogos-de-mesa/PLANO.md §3-4): tocar na mesa,
   * desafiar, responder, lance por índice, desistir e assistir. Aqui ficam as
   * regras do mundo (jogando, mesa no recorte DELE, ficha encostada, cena sem
   * pausa, convidados na mesma cena); convites e partidas são do
   * `jogoDeMesaNoHost`. O que não vale de partida alheia morre calado lá.
   */
  function handleJogoDeMesa(clientId: string, msg: JogoDeMesaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const quem = { tipo: 'jogador' as const, playerId, nome: record.name }
    switch (msg.type) {
      case 'jogoDeMesa.abrir':
        return abrirMesaDeJogo(clientId, quem, msg.propId, world)
      case 'jogoDeMesa.desafiar':
        return desafiarNaMesaDoJogador(clientId, quem, msg, world)
      case 'jogoDeMesa.assistir':
        return assistirNaMesa(clientId, playerId, msg.propId, world)
      case 'jogoDeMesa.cancelar':
        return { outbound: jogoDeMesaNoHost.cancelar(quem, msg.convite) }
      case 'jogoDeMesa.responder':
        return { outbound: jogoDeMesaNoHost.responder(quem, msg.convite, msg.aceito) }
      case 'jogoDeMesa.lance':
        return { outbound: jogoDeMesaNoHost.lance(quem, msg.partida, msg.versao, msg.indice) }
      case 'jogoDeMesa.desistir':
        return { outbound: jogoDeMesaNoHost.desistir(quem, msg.partida) }
      case 'jogoDeMesa.sair':
        return { outbound: jogoDeMesaNoHost.sair(playerId, msg.partida) }
    }
  }

  const recusaDaMesa = (clientId: string, propId: string, motivo: MotivoDaRecusaDeMesa): HostResult => reply(clientId, { type: 'jogoDeMesa.recusado', propId, motivo })

  /**
   * A mesa que o jogador toca, pela régua do baú: mesa do catálogo
   * (`ehMesaDeJogo`) no recorte DELE e, para começar partida, cena sem pausa e
   * uma ficha dele encostada e solta (pausa e congelar só barram começar, P4).
   * Quem só assiste não precisa encostar.
   */
  function mesaDoJogador(playerId: string, propId: string, world: HostWorld, paraComecar: boolean): { scene: HostScene } | { motivo: MotivoDaRecusaDeMesa } {
    const scene = sceneFor(playerId, world)
    const prop = scene?.map.props.find((p) => p.id === propId)
    if (scene === null || prop === undefined || !ehMesaDeJogo(prop)) return { motivo: 'indisponivel' }
    const map = scene.map
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.props.some((p) => p.id === propId)) return { motivo: 'indisponivel' }
    if (!paraComecar) return { scene }
    if (inPausedScene(scene)) return { motivo: 'indisponivel' }
    const owned = new Set(ownership[playerId] ?? [])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const encostadas = view.map.tokens.filter((t) => owned.has(t.id) && fichaAlcancaObjeto(t, prop, map.grid, pelosObjetos))
    if (encostadas.length === 0) return { motivo: 'longe' }
    return encostadas.some((t) => congeladaPresaA(map, [t.id]) === null) ? { scene } : { motivo: 'indisponivel' }
  }

  /** Quem pode ser chamado para uma mesa da cena `chave`: conectado, jogando e nessa cena. */
  function colegasNaCena(chave: string, world: HostWorld): JogadorNaMesa[] {
    return [...players.entries()].flatMap(([playerId, record]) => {
      if (record.clientId === null || statusOf(playerId) !== 'playing') return []
      const cena = sceneFor(playerId, world)
      return cena !== null && sceneKey(cena) === chave ? [{ playerId, nome: record.name }] : []
    })
  }

  /** As referências do `jogoDeMesa.mesa` viram pessoas: o mestre, ou um colega que segue na cena. `null` = alguma não vale mais. */
  function convidadosDaMesa(refs: readonly string[], colegas: readonly JogadorNaMesa[]): PessoaNaMesa[] | null {
    const pessoas: PessoaNaMesa[] = []
    for (const ref of refs) {
      if (ref === JOGO_DE_MESA_REF_DO_MESTRE) {
        pessoas.push(MESTRE_NA_MESA)
        continue
      }
      const playerId = jogoDeMesaNoHost.jogadorDaRef(ref)
      const colega = colegas.find((c) => c.playerId === playerId)
      if (colega === undefined) return null
      pessoas.push({ tipo: 'jogador', ...colega })
    }
    return pessoas
  }

  function abrirMesaDeJogo(clientId: string, quem: JogadorNaMesa & PessoaNaMesa, propId: string, world: HostWorld): HostResult {
    const vista = mesaDoJogador(quem.playerId, propId, world, false)
    if ('motivo' in vista) return recusaDaMesa(clientId, propId, vista.motivo)
    const oferta = jogoDeMesaNoHost.mesa(propId, quem, colegasNaCena(sceneKey(vista.scene), world), true)
    // Com partida na mesa, a oferta é assistir (ou voltar ao lugar): não precisa encostar.
    if (oferta.emAndamento !== undefined) return reply(clientId, oferta)
    const paraComecar = mesaDoJogador(quem.playerId, propId, world, true)
    return 'motivo' in paraComecar ? recusaDaMesa(clientId, propId, paraComecar.motivo) : reply(clientId, oferta)
  }

  function desafiarNaMesaDoJogador(clientId: string, quem: JogadorNaMesa & PessoaNaMesa, msg: JogoDeMesaDesafiarMessage, world: HostWorld): HostResult {
    const vista = mesaDoJogador(quem.playerId, msg.propId, world, true)
    if ('motivo' in vista) return recusaDaMesa(clientId, msg.propId, vista.motivo)
    const convidados = convidadosDaMesa(msg.convidados, colegasNaCena(sceneKey(vista.scene), world))
    if (convidados === null) return recusaDaMesa(clientId, msg.propId, 'indisponivel')
    const { outbound, resultado } = jogoDeMesaNoHost.desafiar({ propId: msg.propId, jogo: msg.jogo, quem, convidados })
    return resultado.ok ? { outbound } : recusaDaMesa(clientId, msg.propId, resultado.motivo)
  }

  function assistirNaMesa(clientId: string, playerId: string, propId: string, world: HostWorld): HostResult {
    const vista = mesaDoJogador(playerId, propId, world, false)
    const outbound = 'motivo' in vista ? [] : jogoDeMesaNoHost.assistir(playerId, propId)
    return outbound.length > 0 ? { outbound } : recusaDaMesa(clientId, propId, 'indisponivel')
  }

  /** A cena da mesa que o MESTRE escolheu (ele não tem ficha: vale de qualquer cena). */
  const cenaDaMesa = (propId: string, world: HostWorld): HostScene | undefined =>
    allScenes(world).find((scene) => scene.map.props.some((p) => p.id === propId && ehMesaDeJogo(p)))

  /**
   * TIRO: o pedido do pino ("Jogador toca no pino"), o Pronto, o vivo e o
   * resultado, pelo caminho da pesca: o pedido passa pelas regras do pino
   * (jogando, cena sem pausa, pino de tiro no recorte DELE e uma ficha dele
   * encostada); o resto (sessão, tentativas, tetos dos números) é de
   * `tiroNoHost`, e o que não vale morre calado.
   */
  function handleTiro(clientId: string, msg: TiroPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'tiro.pedir':
        return pedirTiro(clientId, playerId, msg.pinId, world)
      case 'tiro.pronto':
        return { outbound: tiroNoHost.pronto(playerId, msg) }
      case 'tiro.vivo':
        return { outbound: tiroNoHost.vivo(playerId, msg) }
      case 'tiro.fim':
        return { outbound: tiroNoHost.fim(playerId, msg) }
    }
  }

  function pedirTiro(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const recusa = (motivo: TiroMotivoDaRecusa): HostResult => reply(clientId, { type: 'tiro.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'tiro') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = new Set(ownership[playerId] ?? [])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const { outbound, resultado } = tiroNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame) }, { playerId, nome: record.name })
    if (!resultado.ok) return recusa(resultado.motivo === 'ocupado' ? 'ocupado' : 'indisponivel')
    return { outbound }
  }

  /** O desafio de tiro gravado no pino `pinId` (cópia), em qualquer cena; `null` = não é pino de tiro. */
  function desafioDoTiro(pinId: string, source: HostMapSource): MinigameTiro | null {
    const pin = pinoDoConviteEmQualquerCena(allScenes(toWorld(source)), pinId)
    const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
    return desafio === undefined || desafio.jogo !== 'tiro' ? null : copiarMinigame(desafio)
  }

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

    seatOptionsUpdates(source) {
      const world = toWorld(source)
      // Conexão que já caiu não recebe mais nada: a chave dela só ocuparia memória.
      for (const clientId of lastSeatOptionsSent.keys()) {
        if (!byClient.has(clientId)) lastSeatOptionsSent.delete(clientId)
      }
      const outbound: Outbound[] = []
      // Jogando, a lista não vale, mas a chave FICA: o jogador guarda a última
      // lista, e é contra ela que a volta à espera compara. Esquecer a chave
      // valia "ele tem a vazia", e quem voltava com a lista vazia ficava com a
      // velha na tela, fichas já de outros inclusive.
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) === 'waiting') outbound.push(...seatOptionsIfChanged(clientId, world))
      }
      return { outbound }
    },

    approveSeatClaim(requestId, source) {
      const claim = findSeatClaim(requestId)
      if (claim === undefined) return { outbound: [] }
      pendingSeatClaims.delete(claim.playerId)
      const clientId = players.get(claim.playerId)?.clientId ?? null // null = saiu: não há a quem dar
      if (clientId === null) return { outbound: [] }
      // Revalida contra AGORA: o mestre pode ter desmarcado a ficha, dado a outro ou apagado.
      const stillFree = statusOf(claim.playerId) === 'waiting' && seatOptionsFor(toWorld(source)).some((option) => option.tokenId === claim.tokenId)
      if (!stillFree) return seatClaimReply(clientId, 'unavailable')
      return api.assignToken(claim.playerId, claim.tokenId)
    },

    denySeatClaim(requestId) {
      const claim = findSeatClaim(requestId)
      if (claim === undefined) return { outbound: [] }
      pendingSeatClaims.delete(claim.playerId)
      lastSeatClaimDeniedAt.set(claim.playerId, now())
      const clientId = players.get(claim.playerId)?.clientId ?? null // null = saiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : seatClaimReply(clientId, 'denied')
    },

    isSeatClaimPending(requestId) {
      return findSeatClaim(requestId) !== undefined
    },

    approveItemRequest(requestId, source) {
      const pending = findPendingItem(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingItems.delete(pending.playerId)
      const record = players.get(pending.playerId)
      // Saiu da sala enquanto o mestre decidia: a chave fica no chão.
      if (record === undefined || record.clientId === null) return { outbound: [] }
      const world = toWorld(source)
      const scene = allScenes(world).find((s) => sceneKey(s) === pending.mapId)
      // O item de AGORA no mapa do mestre (pino ou chão): o mestre pode tê-lo
      // mudado, trocado de forma ou tirado enquanto decidia.
      const alvo = scene === undefined ? null : acharItemNoMapa(scene.map, pending.pinId)
      const token = scene?.map.tokens.find((t) => t.id === pending.tokenId)
      // A ficha tem de continuar sendo dele: o mestre pode tê-la dado a outro.
      const stillHis = (ownership[pending.playerId] ?? []).includes(pending.tokenId)
      if (scene === undefined || alvo === null || token === undefined || !stillHis) {
        return reply(record.clientId, { type: 'pin.take.rejected', reason: 'unavailable' })
      }
      return takeResult(record.clientId, scene, world, alvo, token)
    },

    denyItemRequest(requestId) {
      const pending = findPendingItem(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingItems.delete(pending.playerId)
      const clientId = players.get(pending.playerId)?.clientId ?? null // null = saiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'pin.take.answer', answer: 'denied' })
    },

    isItemRequestPending(requestId) {
      return findPendingItem(requestId) !== undefined
    },

    aprovarPedidoAoNpc(requestId, source) {
      const pendente = pedidosAoNpc.get(requestId)
      if (pendente === undefined) return { outbound: [] }
      pedidosAoNpc.delete(requestId)
      const clientId = players.get(pendente.playerId)?.clientId ?? null
      // Saiu da sala enquanto o mestre decidia: nada sai da mochila dele.
      if (clientId === null || statusOf(pendente.playerId) !== 'playing') return { outbound: [] }
      const world = toWorld(source)
      // O mundo de AGORA: ele pode ter se afastado, o item pode ter saído, a batalha pode ter ligado.
      const conferido = conferirTrocaComNpc(pendente.playerId, pendente.msg, world)
      if (typeof conferido === 'string') return respostaDaTroca(clientId, pendente.msg.reqId, 'invalido', { motivo: `Não deu: ${conferido}` })
      return {
        ...respostaDaTroca(clientId, pendente.msg.reqId, 'aceito', { oQue: conferido.oQue, quem: conferido.quem }),
        applyItems: { ...backgroundSceneId(conferido.scene, world), ...conferido.change, ...autoriaDosItens(pendente.playerId) },
      }
    },

    recusarPedidoAoNpc(requestId, motivo) {
      const pendente = pedidosAoNpc.get(requestId)
      if (pendente === undefined) return { outbound: [] }
      pedidosAoNpc.delete(requestId)
      const clientId = players.get(pendente.playerId)?.clientId ?? null
      if (clientId === null) return { outbound: [] }
      return respostaDaTroca(clientId, pendente.msg.reqId, 'recusado', { motivo: motivo.trim() || MOTIVO_PADRAO_DA_RECUSA })
    },

    isPedidoAoNpcPending(requestId) {
      return pedidosAoNpc.has(requestId)
    },

    alvosDaEntregaDoNpc(npcTokenId, source) {
      const achado = npcNaCena(npcTokenId, toWorld(source))
      return achado === null ? [] : alvosDaEntrega(achado.scene, achado.npc)
    },

    entregarDoNpc(entrega, source) {
      const world = toWorld(source)
      const achado = npcNaCena(entrega.npcTokenId, world)
      if (achado === null) return { outbound: [], recusa: 'Este token já não é um NPC no mapa.' }
      const { scene, npc } = achado
      const para = scene.map.tokens.find((t) => t.id === entrega.paraTokenId)
      if (para === undefined || !alvosDaEntrega(scene, npc).some((alvo) => alvo.tokenId === para.id)) {
        return { outbound: [], recusa: `Encoste a ficha do jogador em ${nomeOuAlguem(npc.name)} para entregar.` }
      }
      const feito = mudancaDaEntrega(npc, para, entrega.origem)
      if (typeof feito === 'string') return { outbound: [], recusa: feito }
      return {
        outbound: [],
        applyItems: { ...backgroundSceneId(scene, world), ...feito.change },
        avisosDaEntrega: avisosDaEntrega(para.id, npc, feito.verbo, feito.oQue, feito.imagem),
      }
    },

    avisarEntregaDaFicha(aviso, source) {
      const cenas = allScenes(toWorld(source))
      const de = cenas.flatMap((scene) => scene.map.tokens).find((t) => t.characterId === aviso.dePersonagemId) ?? null
      const fichas = cenas.flatMap((scene) => scene.map.tokens).filter((t) => t.characterId === aviso.paraPersonagemId)
      // A mesma ficha em duas cenas, ou dois tokens do mesmo personagem: um aviso só por conexão.
      const porConexao = new Map(fichas.flatMap((t) => avisosDaEntrega(t.id, de, 'entregou', aviso.oQue, aviso.imagem)).map((envio) => [envio.clientId, envio]))
      return { outbound: [], avisosDaEntrega: [...porConexao.values()] }
    },

    approvePurchase(requestId, source) {
      const pending = findPendingPurchase(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingPurchases.delete(pending.playerId)
      const record = players.get(pending.playerId)
      // Saiu da sala enquanto o mestre decidia: nada é vendido.
      if (record === undefined || record.clientId === null) return { outbound: [] }
      const world = toWorld(source)
      const scene = allScenes(world).find((s) => sceneKey(s) === pending.mapId)
      const pin = scene?.map.pins.find((p) => p.id === pending.pinId)
      // O que o MESTRE tem agora: ele pode ter mexido no estoque ou tirado a mercadoria.
      const item = pin === undefined ? null : itemAVenda(pin, pending.itemId)
      const token = scene?.map.tokens.find((t) => t.id === pending.tokenId)
      // A ficha tem de continuar sendo dele: o mestre pode tê-la dado a outro.
      const stillHis = (ownership[pending.playerId] ?? []).includes(pending.tokenId)
      if (scene === undefined || pin === undefined || item === null || token === undefined || !stillHis) {
        return reply(record.clientId, { type: 'pin.buy.rejected', reason: 'unavailable' })
      }
      const nome = cleanItemName(item.nome)
      // Id NOVO na mochila: a mesma mercadoria pode ser comprada de novo, e cada uma é um item (a do Acervo empilhável soma na vaga).
      // Fase 5: a do Acervo chega inteira e o preço sai da bolsa NA MESMA mudança (`vendaNaFicha`).
      const vendida = vendaNaFicha(carriedItemsOf(token), moedasDe(token), item, randomId())
      if (vendida === 'semMoedas') return reply(record.clientId, { type: 'pin.buy.rejected', reason: 'no_coins' })
      if (vendida === null) return reply(record.clientId, { type: 'pin.buy.rejected', reason: 'unavailable' })
      return {
        outbound: [{ clientId: record.clientId, msg: { type: 'pin.buy.answer', answer: 'sold', nome } }],
        applyItems: {
          ...backgroundSceneId(scene, world),
          venda: { pinId: pin.id, itemId: item.id },
          mochilas: [{ tokenId: token.id, mochila: vendida.mochila }],
          ...(vendida.moedas === null ? {} : { bolsas: [{ tokenId: token.id, moedas: vendida.moedas }] }),
        },
      }
    },

    denyPurchase(requestId) {
      const pending = findPendingPurchase(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingPurchases.delete(pending.playerId)
      const clientId = players.get(pending.playerId)?.clientId ?? null // null = saiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'pin.buy.answer', answer: 'denied' })
    },

    isPurchasePending(requestId) {
      return findPendingPurchase(requestId) !== undefined
    },

    proposeTrade(playerId, tokenId, proposal, source) {
      const refuse = (refusal: TradeProposeRefusal): HostResult & { offerId: null; refusal: TradeProposeRefusal } => ({ outbound: [], offerId: null, refusal })
      if (!(ownership[playerId] ?? []).includes(tokenId)) return refuse('unavailable')
      // Grande demais tem motivo próprio: "a ficha mudou" mandaria o mestre tentar de novo à toa.
      if (tradeTooBig(proposal)) return refuse('too_many')
      const terms = cleanTradeTerms(proposal)
      if (terms === null) return refuse('unavailable')
      const record = players.get(playerId)
      const world = toWorld(source)
      // Fora do ar ou sem mapa, a tela dele não teria onde abrir o cartão.
      if (record === undefined || record.clientId === null || statusOf(playerId) !== 'playing' || sceneFor(playerId, world) === null) return refuse('offline')
      if ([...pendingTrades.values()].some((trade) => trade.playerId === playerId)) return refuse('pending')
      const scene = allScenes(world).find((s) => s.map.tokens.some((t) => t.id === tokenId))
      const token = scene?.map.tokens.find((t) => t.id === tokenId)
      if (scene === undefined || token === undefined) return refuse('unavailable')
      if (hiddenFromPlayer(scene, tokenId)) return refuse('hidden')
      if (!canPay(token, terms.peco)) return refuse('short')
      const offerId = randomId()
      pendingTrades.set(offerId, { offerId, playerId, tokenId, mapId: sceneKey(scene), terms })
      // O que se pede vai com o NOME que ele lê na própria mochila; o resto da mochila, não.
      const mochila = carriedItemsOf(token)
      const itens = terms.peco.itemIds.flatMap((id) => mochila.filter((item) => item.id === id).map((item) => ({ id: item.id, nome: item.nome })))
      return {
        outbound: [
          {
            clientId: record.clientId,
            msg: { type: 'trade.offer', offerId, tokenId, de: terms.de, dou: { itens: [...terms.dou.itens], moedas: terms.dou.moedas }, peco: { itens, moedas: terms.peco.moedas } },
          },
        ],
        offerId,
      }
    },

    acceptTradeCounter(offerId, source) {
      const trade = pendingTrades.get(offerId)
      if (trade === undefined || trade.counter === undefined) return { outbound: [] }
      const clientId = players.get(trade.playerId)?.clientId ?? null
      // Caiu enquanto o mestre decidia: a oferta morre, nada troca de mão.
      if (clientId === null) {
        pendingTrades.delete(offerId)
        return { outbound: [] }
      }
      const world = toWorld(source)
      const pedido = askText(tradeTokenNow(trade, world)?.token, trade.counter)
      const { failed, ...result } = closeTradeWith(trade, trade.counter, clientId, world)
      return failed ? { ...result, tradeUpdate: tradeUpdateOf(trade, 'failed', pedido) } : result
    },

    refuseTradeCounter(offerId) {
      const trade = pendingTrades.get(offerId)
      if (trade === undefined || trade.counter === undefined) return { outbound: [] }
      pendingTrades.delete(offerId)
      const clientId = players.get(trade.playerId)?.clientId ?? null
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'trade.closed', offerId, result: 'refused' })
    },

    cancelTrade(offerId) {
      const trade = pendingTrades.get(offerId)
      if (trade === undefined) return { outbound: [] }
      pendingTrades.delete(offerId)
      const clientId = players.get(trade.playerId)?.clientId ?? null
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'trade.closed', offerId, result: 'cancelled' })
    },

    isTradePending(offerId) {
      return pendingTrades.has(offerId)
    },

    listCalls() {
      // Urgente no topo; dentro de cada faixa, quem chamou primeiro vem primeiro.
      const ordered = [...openCalls.values()].sort((a, b) => Number(b.reason === 'urgente') - Number(a.reason === 'urgente') || a.seq - b.seq)
      return ordered.map(masterCallOf).filter((call): call is MasterCall => call !== null)
    },

    isCallOpen(callId) {
      return findOpenCall(callId) !== undefined
    },

    seeCall(callId) {
      const call = findOpenCall(callId)
      if (call === undefined) return { outbound: [] }
      openCalls.delete(call.playerId)
      const clientId = players.get(call.playerId)?.clientId ?? null // null = caiu: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'call.state', state: 'seen' })
    },

    replyCall(callId, text) {
      const call = findOpenCall(callId)
      if (call === undefined) return { outbound: [] }
      const clamped = clampNoteText(text.trim())
      if (clamped.length === 0) return { outbound: [] }
      openCalls.delete(call.playerId)
      const clientId = players.get(call.playerId)?.clientId ?? null // null = caiu: a resposta não tem para onde ir
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'call.reply', id: randomId(), text: clamped })
    },

    callTarget(callId, source) {
      const call = findOpenCall(callId)
      if (call === undefined) return null
      return tokenTargetOf(call.playerId, toWorld(source))
    },

    answerPointAction(requestId, answer) {
      const pending = pendingPointActions.get(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingPointActions.delete(requestId)
      const clientId = players.get(pending.playerId)?.clientId ?? null // null = sem conexão agora: não há a quem avisar
      return clientId === null ? { outbound: [] } : reply(clientId, { type: 'point.action.answer', action: pending.action, answer })
    },

    isPointActionPending(requestId) {
      return pendingPointActions.has(requestId)
    },

    masterRoll(request, hidden) {
      const rolled = newDiceRoll(request, MASTER_ROLLER_NAME)
      const roll: HostDiceRoll = hidden ? { ...rolled, master: true, hidden: true } : { ...rolled, master: true }
      return { outbound: diceOutbound(roll), diceRoll: roll }
    },

    masterChat,
    masterChatSend,
    masterChatDelete,

    expireWaits() {
      const at = now()
      const outbound: Outbound[] = []
      let ended = false
      for (const [playerId, wait] of waits) {
        if (at < wait.until) continue
        waits.delete(playerId)
        ended = true
        const clientId = players.get(playerId)?.clientId ?? null // null = caiu: ao voltar, a espera já não está lá
        const fim: FimDaEspera = wait.who === undefined ? { reason: 'expired' } : { reason: 'expired', who: wait.who }
        if (clientId !== null) outbound.push({ clientId, msg: { type: 'wait.ended', ...fim } })
      }
      if (!ended) return { outbound }
      // A marca sai do recorte de TODOS: o broadcast que o integrador refaz não pode pular ninguém.
      viewEpoch += 1
      return { outbound, waitsChanged: true }
    },

    nextWaitDeadline() {
      let next: number | null = null
      for (const wait of waits.values()) {
        if (next === null || wait.until < next) next = wait.until
      }
      return next
    },

    answerTokenAction(requestId, accepted, text = '') {
      const pending = findPendingTokenAction(requestId)
      if (pending === undefined) return { outbound: [] }
      pendingTokenActions.delete(pending.playerId)
      const actor = players.get(pending.playerId)
      // O aviso ao dono da ficha-alvo sai mesmo com quem pediu fora do ar: o mestre deixou, a ação aconteceu.
      const notices = accepted && actor !== undefined ? tokenActionNotices(pending, actor.name) : []
      const clientId = actor?.clientId ?? null // null = saiu: não há a quem responder
      if (clientId === null) return { outbound: notices }
      const said = clampTokenActionReply(text)
      const answer: HostMessage =
        said === '' ? { type: 'token.action.answer', reqId: pending.reqId, accepted } : { type: 'token.action.answer', reqId: pending.reqId, accepted, reply: said }
      return { outbound: [{ clientId, msg: answer }, ...notices] }
    },

    isTokenActionPending(requestId) {
      return findPendingTokenAction(requestId) !== undefined
    },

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
      const result = api.approveTravel(requestId, source)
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
      const lead = api.approveTravel(requestId, source)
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
      const spots = companionSpots(travel.to.map, travel.partner, leader, near.map((c) => lado(c.token)), leadEntourage)
      // Todas as casas já dadas nesta viagem: o séquito de cada companheiro desvia delas.
      const companionSeats = near.flatMap((companion, index) => {
        const spot = spots[index] ?? null
        return spot === null ? [] : [{ x: spot.x, y: spot.y, size: lado(companion.token) }]
      })
      const taken: Seat[] = [leader, ...leadEntourage, ...companionSeats]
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

    deliverLetter(letterId) {
      const letter = pendingLetters.get(letterId)
      if (letter === undefined) return { outbound: [] }
      pendingLetters.delete(letterId)
      const record = players.get(letter.toPlayerId)
      if (record === undefined) return { outbound: [] }
      // Só o que o destinatário pode ler: nome de quem escreveu, meio, texto e hora. Nada de cena.
      const note: NoteEntry = { id: randomId(), text: letter.text, at: now(), from: letter.fromName, via: letter.via }
      rememberNote(letter.toPlayerId, note)
      if (record.clientId === null) {
        // Fora do ar: o caderno da volta marca o bilhete como não lido.
        markUnseenLetter(letter.toPlayerId, note.id)
        return { outbound: [] }
      }
      if (statusOf(letter.toPlayerId) === 'playing') return reply(record.clientId, noteMessage(note))
      // Aguardando não tem cartão na tela; o caderno vale também aguardando, e acende o não lido.
      // A tela de espera não mostra o Caderno: se a página recarregar antes da ficha, a volta marca de novo.
      markUnseenLetter(letter.toPlayerId, note.id)
      return reply(record.clientId, notebookMessage(notebooks.get(letter.toPlayerId) ?? [], [note.id]))
    },

    interceptLetter(letterId) {
      pendingLetters.delete(letterId)
      return { outbound: [] }
    },

    isLetterPending(letterId) {
      return pendingLetters.has(letterId)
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
      const spot = gatherAt ?? (pin === null ? arrivalSpotWithoutPin(to.map, naChegada.size, token.id) : arrivalSpot(to.map, pin, naChegada.size, token.id))
      currentScene.set(playerId, sceneKey(to))
      forgetSentView(playerId)
      // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
      tellScene(playerId, to)
      // O pedido que ele tinha na cena de antes perde o sentido: o pino ficou lá.
      pendingTravels.delete(playerId)
      const by = gatherAt === undefined ? 'master' : 'gather'
      // O ajudante emprestado vai junto, como no pino (`loanedFollowers`).
      const companions = loanedFollowers(playerId, from.map, to.map, naChegada, spot, true)
      const along = carriedAlong(playerId, token.id, from, to, spot, world, by)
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
      // Alguém parou na casa dela enquanto isso: volta ao lado, sem empilhar (a de baixo sumia).
      // TAMANHO AO ENTRAR: a volta também é entrar na cena de origem (o padrão dela, se tiver),
      // a não ser que quem desfaz saiba o lado de antes da ida (`back.size`): aí volta com ele.
      const ladoDeAntes = back.size !== undefined && Number.isFinite(back.size) && back.size > 0 ? back.size : undefined
      const spot = freeSeatNear(to.map, { x: back.x, y: back.y }, ladoDeAntes ?? noLadoDeChegada(token, to.map, true).size, tokenId)
      currentScene.set(playerId, sceneKey(to))
      // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
      tellScene(playerId, to)
      // O pedido que ele tinha na cena de antes perde o sentido: o pino ficou lá.
      pendingTravels.delete(playerId)
      const applyTransfer: AppliedTransfer = {
        tokenId,
        playerId,
        playerName: record.name,
        fromSceneId: from.sceneId,
        toSceneId: to.sceneId,
        toSceneName: to.name,
        x: spot.x,
        y: spot.y,
        ...(ladoDeAntes === undefined ? {} : { tamanho: ladoDeAntes }),
      }
      // Quem foi junto volta junto: o "Desfazer" não deixa o pônei na cena errada.
      withEntourage(applyTransfer, from.map, token, to.map, [], null)
      return { outbound: record.clientId === null ? [] : [{ clientId: record.clientId, msg: { type: 'scene.changed', by: 'master' } }], applyTransfer }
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
      const [seat] = entourageSeats(here.map, owner, [{ x: owner.x, y: owner.y, size: owner.size }], [noLadoDeChegada(token, here.map, true).size], travelPinsClearance(here.map))
      if (seat === undefined || seat === null) return { outbound: [] }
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
      const spots = landingSpots(to.map, city.partner, landing.map(chegando))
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
        const junto = companionArrivals(to.map, chegando(token), spot, companions.map(chegando))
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
            ...(junto.length === 0 ? {} : { junto }),
          },
          outbound: first && record.clientId !== null ? [{ clientId: record.clientId, msg: sceneChangedFor(to.map, 'master') }] : [],
        })
      })
      caravanAt.delete(sceneKey(from))
      return arrivals
    },

    assignToken(playerId, tokenId) {
      // Dono novo pelo mestre: o empréstimo daquela ficha acabou.
      loans.delete(tokenId)
      // Posse de verdade: se a ficha estava emprestada (ajudante), o acordo acaba aqui.
      helperLoans.delete(tokenId)
      const outbound = giveToken(playerId, tokenId)
      // Pedidos de ficha: quem ganhou ficha já não pede; quem pedia ESTA ficha
      // lê que ela não está mais livre, e o pedido dele sai da caixa do mestre.
      for (const [claimant, claim] of pendingSeatClaims) {
        if (claimant !== playerId && claim.tokenId !== tokenId) continue
        pendingSeatClaims.delete(claimant)
        if (claimant === playerId) continue
        const claimantClient = players.get(claimant)?.clientId ?? null // null = caiu: o pedido morre calado
        if (claimantClient !== null) outbound.push({ clientId: claimantClient, msg: { type: 'seat.claim.state', state: 'unavailable' } })
      }
      return { outbound }
    },

    unassignToken(playerId, tokenId) {
      if (helperLoans.get(tokenId)?.playerId === playerId) helperLoans.delete(tokenId)
      const current = ownership[playerId]
      if (current === undefined) return { outbound: [] }
      // Tirada do dono ou de quem a jogava: deixa de ser empréstimo, e fica com o outro.
      const loan = loans.get(tokenId)
      if (loan !== undefined && (loan.ownerId === playerId || loan.borrowerId === playerId)) loans.delete(tokenId)
      ownershipRev += 1
      ownership[playerId] = current.filter((t) => t !== tokenId)
      return { outbound: waitingIfLostLast(playerId, current.length > 0) }
    },

    lendToken(playerId, tokenId, terms) {
      if (!players.has(playerId)) return { outbound: [] }
      const contrato = contractFromTerms(terms, now())
      if (contrato === null) return { outbound: [] }
      const outbound = giveToken(playerId, tokenId)
      helperLoans.set(tokenId, { playerId, contrato })
      return { outbound }
    },

    expireLoans(source) {
      return { outbound: expireDue(toWorld(source)) }
    },

    nextLoanDeadline() {
      let next: number | null = null
      for (const { contrato } of helperLoans.values()) {
        if (contrato.ate !== null && (next === null || contrato.ate < next)) next = contrato.ate
      }
      return next
    },

    lendTokens(ownerId, borrowerId, source) {
      const owner = players.get(ownerId)
      const borrower = players.get(borrowerId)
      // Só de quem está FORA (ficha de quem joga não se empresta), para quem
      // está na mesa agora (quem caiu não a moveria).
      if (owner === undefined || borrower === undefined || ownerId === borrowerId || owner.clientId !== null || borrower.clientId === null) {
        return { outbound: [], lent: [] }
      }
      const world = toWorld(source)
      // UMA cena: a de quem recebe, se ele já está numa (a ficha de outra cena
      // ficaria parada, e ele não pode ver duas); senão, a do dono.
      const scene = (statusOf(borrowerId) === 'playing' ? sceneFor(borrowerId, world) : null) ?? sceneFor(ownerId, world)
      if (scene === null) return { outbound: [], lent: [] }
      const inScene = new Set(scene.map.tokens.map((t) => t.id))
      const lent = (ownership[ownerId] ?? []).filter((tokenId) => inScene.has(tokenId) && !loans.has(tokenId))
      const held = ownership[borrowerId] ?? []
      ownership[borrowerId] = [...held, ...lent.filter((tokenId) => !held.includes(tokenId))]
      for (const tokenId of lent) loans.set(tokenId, { ownerId, borrowerId })
      // Troca de posse: nenhuma tela sai do cache (`SentView.ownershipRev`).
      if (lent.length > 0) ownershipRev += 1
      return { outbound: [], lent }
    },

    endLoans(ownerId) {
      const { outbound, returned } = endLoansOf(ownerId)
      return { outbound, ...loansReturnedField(returned) }
    },

    sendFailed(clientId) {
      const playerId = byClient.get(clientId)
      if (playerId !== undefined) lastViews.delete(playerId)
      // O próximo broadcast refaz e reenvia: a conexão não tem a tela que o host guardou.
      sentViews.delete(clientId)
    },

    faixaDaBatalhaPerdida(clientId, como) {
      batalhaNoHost.perdeuAFaixa(clientId, como)
      batalhaDBTNoHost.perdeuAFaixa(clientId, como)
    },

    miraDoMestre(mira: MiraNaMesaNoFio | null, world: HostWorld) {
      if (!batalhaNoHost.miraDoMestre(mira)) return { outbound: [] }
      return { outbound: batalhaNoHost.mirasNaMesa(conexoesNaBatalha(world)) }
    },

    mirasDosJogadores() {
      return batalhaNoHost.mirasDosJogadores()
    },

    disconnect(clientId, at) {
      tableClients.delete(clientId)
      const playerId = byClient.get(clientId)
      if (playerId === undefined) return { outbound: [] }
      byClient.delete(clientId)
      // O que só valia para esta conexão: pausa e chat enviados, patch, lista de fichas livres.
      porConexao.esquecer(clientId, 'queda')
      sentViews.delete(clientId)
      // BATALHA F1: a faixa morreu com a tela; a volta recebe o recorte inteiro de novo (`entrou`).
      // Fase D do alcance: a mira dele sai da tela de quem a via (o `off` vai junto com a queda).
      const offDaMira = batalhaNoHost.caiu(clientId)
      batalhaDBTNoHost.caiu(clientId)
      const record = players.get(playerId)
      if (record !== undefined) {
        record.clientId = null // mantém o registro para permitir resume
        // Nunca no futuro: o "fora há" não pode começar negativo.
        record.disconnectedAt = at === undefined ? now() : Math.min(at, now())
      }
      // O pedido pendente morre com a conexão: quem voltar não tem mais o
      // "Aguardando o mestre…" na tela, e o aviso do mestre fica inofensivo.
      // Menos no Volto já: aí a queda é esperada, o pedido fica suspenso e a
      // retomada devolve o "Aguardando o mestre…" (`awayMessage`).
      if (!awayPlayers.has(playerId)) pendingTravels.delete(playerId)
      // Vidas `conexao` e `recorte`: o que morre com a conexão. O pedido de ação
      // (a tela de quem volta não tem mais o "Aguardando"); a disputa na porta
      // (quem forçava já não está lá); o gesto (quem o via apaga a ponta sozinho,
      // REMOTE_LASER_IDLE_MS); os pedidos de porta, esconder-se, item e loja
      // ("Deixar", "Vender" depois da queda não fazem nada); a mão (quem volta
      // chega sem mão acesa); a pergunta "voltou?" que ele provocou; a lista de
      // marcas que a tela tinha (a marca DELE fica; a volta recebe a lista de
      // novo); o pedido de ficha ("Aceitar" daria ficha a quem não olha a tela);
      // e o recorte (a conexão nova começa do zero).
      porJogador.esquecer(playerId, 'queda')
      // E a troca: o cartão da oferta morre com a tela; "Aceitar" do mestre não troca nada.
      forgetTradesOf(playerId)
      // DANÇA: quem dançava e caiu não passou; se era o último na pista, sai o desfecho.
      // PESCA: quem pescava e caiu sai; quem estava só convidado recebe o convite de novo ao voltar.
      // TIRO: quem atirava e caiu perde a rodada (a tentativa já contou).
      // COMPARTILHAR COM O MESTRE: a medida de quem caiu some da tela do mestre.
      return comDesfechoDaDanca({
        // JOGOS DE MESA: o convite dele fecha para todos; a partida espera a volta.
        outbound: [...offDaMira, ...dancaNoHost.caiu(playerId), ...pescaNoHost.caiu(playerId), ...tiroNoHost.caiu(playerId), ...fogoNoHost.caiu(playerId), ...bolhaNoHost.caiu(playerId), ...jogoDeMesaNoHost.caiu(playerId)],
        ...apagarMedidaNoMestre(playerId),
      })
    },

    kick(clientId) {
      const playerId = byClient.get(clientId)
      if (playerId === undefined) return { outbound: [] }
      byClient.delete(clientId)
      porConexao.esquecer(clientId, 'kick')
      ownershipRev += 1
      forgetSentView(playerId)
      // No kick saem também o recorte e os tetos da tela (vidas `recorte` e `kick`), e as fichas da tela da batalha.
      forgetPlayer(playerId, 'kick')
      // BATALHA F1: o expulso não recebe mais recorte, e o teto de pedidos e a tela dele saem (e a mira dele, da tela dos outros).
      const offDaMira = batalhaNoHost.caiu(clientId)
      batalhaNoHost.esquecer(playerId)
      batalhaDBTNoHost.caiu(clientId)
      batalhaDBTNoHost.esquecer(playerId)
      // As listas de "Quem vê" mudaram: todos refazem no próximo broadcast.
      viewEpoch += 1
      // DANÇA: o expulso sai da dança (do convite, ou da pista como quem não passou).
      // PESCA: o expulso sai da pesca (do convite, ou da água).
      // TIRO: o expulso sai da barraca (do convite, ou da rodada, que conta como perdida).
      return comDesfechoDaDanca({
        outbound: [{ clientId, msg: { type: 'kicked' } }, ...offDaMira, ...dancaNoHost.esquecer(playerId), ...pescaNoHost.esquecer(playerId), ...tiroNoHost.esquecer(playerId), ...fogoNoHost.esquecer(playerId), ...bolhaNoHost.esquecer(playerId), ...alavancaNoHost.esquecer(playerId), ...jogoDeMesaNoHost.esquecer(playerId)],
        ...apagarMedidaNoMestre(playerId),
      })
    },

    confirmReturn(playerId, previousId, source) {
      if (!returnStillValid(playerId, previousId)) {
        pendingReturns.delete(playerId)
        return { outbound: [] }
      }
      const current = players.get(playerId)
      const previous = players.get(previousId)
      // `returnStillValid` já garantiu os dois registros e a conexão de quem entrou.
      if (current === undefined || previous === undefined || current.clientId === null) return { outbound: [] }
      const clientId = current.clientId
      // A Ana voltou: a ficha dela que outro jogava volta antes de juntar as duas.
      const loanBack = endLoansOf(previousId)
      mergeInto(previousId, playerId)
      // A conexão passa para a Ana; quem entrou agora deixa de existir.
      byClient.set(clientId, previousId)
      current.clientId = null
      forgetPlayer(playerId, 'esquecido')
      previous.clientId = clientId
      previous.disconnectedAt = null
      // A mesma pessoa: o lugar que "Ana (2)" tinha no jogo de mesa passa à Ana, sem desistência.
      const daMesa = jogoDeMesaNoHost.juntar(playerId, { playerId: previousId, nome: previous.name })
      const world = toWorld(source)
      // O `welcome` de novo: é por ele que o aparelho passa a guardar o resume
      // da Ana e a mostrar o nome dela, sem o "(2)".
      const welcome: HostMessage = { type: 'welcome', playerId: previousId, resumeToken: previous.resumeToken, name: previous.name }
      // O `welcome` apaga a lista no jogador: a chave volta a "nada enviado", e quem segue na espera a recebe de novo.
      lastSeatOptionsSent.delete(clientId)
      return comDesfechoDaDanca({
        outbound: [{ clientId, msg: welcome }, ...entryOutbound(clientId, previousId, world), ...loanBack.outbound, ...daMesa],
        ...loansReturnedField(loanBack.returned),
      })
    },

    denyReturn(playerId) {
      pendingReturns.delete(playerId)
    },

    isReturnPending(playerId) {
      const previousId = pendingReturns.get(playerId)
      return previousId !== undefined && returnStillValid(playerId, previousId)
    },

    dismissPlayer(playerId) {
      const record = players.get(playerId)
      if (record === undefined || record.clientId !== null) return false
      // Dispensar conta como desistência no jogo de mesa (PLANO §5).
      saidasDeMesaAEnviar.push(...jogoDeMesaNoHost.esquecer(playerId))
      forgetPlayer(playerId, 'esquecido')
      return true
    },

    handOverPlayer(playerId, heirId) {
      const record = players.get(playerId)
      if (record === undefined || record.clientId !== null || heirId === playerId || !players.has(heirId)) return null
      // A ficha que ele jogava emprestada é do dono: o `forgetPlayer` a devolve.
      const borrowed = new Set([...loans].filter(([, loan]) => loan.borrowerId === playerId).map(([tokenId]) => tokenId))
      const handedTokens = (ownership[playerId] ?? []).filter((tokenId) => !borrowed.has(tokenId))
      // Emprestada a quem recebe, ela já está na mão dele: só deixa de ser
      // empréstimo, sem ele passar pela espera.
      for (const [tokenId, loan] of [...loans]) if (loan.ownerId === playerId && loan.borrowerId === heirId) loans.delete(tokenId)
      // Emprestada a outro, volta antes de passar: quem recebe joga como dono.
      const loanBack = endLoansOf(playerId)
      const held = ownership[heirId] ?? []
      ownership[heirId] = [...held, ...handedTokens.filter((tokenId) => !held.includes(tokenId))]
      // AJUDANTE CONTRATADO: o acordo acompanha a ficha.
      for (const loan of helperLoans.values()) if (loan.playerId === playerId) loan.playerId = heirId
      // Quem ganhou ficha já não pede uma.
      if (handedTokens.length > 0) pendingSeatClaims.delete(heirId)
      inheritPlayerMemories(heirId, playerId)
      // Quem recebe é outra pessoa: o lugar dele no jogo de mesa não passa, conta como desistência.
      const daMesa = jogoDeMesaNoHost.esquecer(playerId)
      forgetPlayer(playerId, 'esquecido')
      return { outbound: [...loanBack.outbound, ...daMesa], ...loansReturnedField(loanBack.returned), handedTokens }
    },

    closeRoom() {
      const outbound: Outbound[] = []
      for (const clientId of [...byClient.keys(), ...tableClients]) {
        outbound.push({ clientId, msg: { type: 'room.closed' } })
      }
      return { outbound }
    },

    setVisionRadius(playerId, radius) {
      if (!players.has(playerId)) return
      if (radius === null) {
        visionOverrides.delete(playerId)
        return
      }
      if (!Number.isFinite(radius)) return
      visionOverrides.set(playerId, clampRadius(radius))
    },

    undoReclaim(playerId) {
      const claim = claimedSeats.get(playerId)
      if (claim === undefined) return { outbound: [] }
      claimedSeats.delete(playerId)
      // O assento volta a esperar: a Ana de verdade, chegando depois, ainda o reencontra.
      pendingSeats.push(claim.seat)
      // A memória também: quem pegou por engano esquece as cenas que vieram do
      // assento, e a Ana de verdade recebe a de ontem, intacta.
      const byScene = memories.get(playerId)
      for (const mapId of claim.restoredMapIds) byScene?.delete(mapId)
      if (claim.exploration !== undefined) {
        const key = normalizeName(claim.seat.name)
        if (!pendingExploration.has(key)) pendingExploration.set(key, claim.exploration)
      }
      const current = ownership[playerId] ?? []
      ownership[playerId] = current.filter((tokenId) => !claim.given.includes(tokenId))
      visionOverrides.delete(playerId)
      return { outbound: waitingIfLostLast(playerId, current.length > 0) }
    },

    savedSeats(held) {
      return buildSavedSeats(held)
    },

    savedMyNotes() {
      // Quem está na lista vale pelo nome de agora; as guardadas de quem não voltou vêm depois, sem repetir nome.
      const present = [...players.values()].flatMap((record): SavedSeatNotes[] => {
        const notes = myNotes.get(record.playerId) ?? []
        return notes.length === 0 ? [] : [{ name: keptNameOf(record), notes: notes.map((note) => ({ ...note })) }]
      })
      const names = new Set(present.map((seat) => normalizeName(seat.name)))
      const parked = [...parkedMyNotes.entries()]
        .filter(([key]) => !names.has(key))
        .map(([, seat]) => ({ name: seat.name, notes: seat.notes.map((note) => ({ ...note })) }))
      return [...present, ...parked]
    },

    savedExploration(held) {
      const saved: SavedSeatExploration[] = []
      const written = new Set<string>()
      for (const p of seatedPlayers(held)) {
        const byScene = memories.get(p.playerId)
        if (byScene === undefined || byScene.size === 0) continue
        const name = seatNameOf(p)
        written.add(normalizeName(name))
        // PISOS: a mesa guardada grava só o térreo de cada cena. O arquivo tem
        // uma memória por mapa (`mapId`); a do 1º piso gravada ali voltaria como
        // o térreo e abriria no térreo o que o jogador só viu lá em cima.
        const scenes = [...byScene].filter(([memoryId]) => !isUpperFloorMemory(memoryId)).map(([, memory]) => savedSceneOf(memory))
        if (scenes.length === 0) continue
        saved.push({ name, scenes })
      }
      // Quem ainda não voltou guarda a memória de ontem, se o assento dele continua na mesa.
      const seated = new Set(buildSavedSeats(held).map((seat) => normalizeName(seat.name)))
      for (const [key, exploration] of pendingExploration) {
        if (!written.has(key) && seated.has(key)) saved.push(exploration)
      }
      return saved
    },

    setVisionFactor(playerId, factor) {
      if (!players.has(playerId)) return
      if (factor === null) {
        visionFactors.delete(playerId)
        return
      }
      if (!Number.isFinite(factor)) return
      visionFactors.set(playerId, clampVisionFactor(factor))
    },

    setPinAudience(pinId, playerIds) {
      // O pino pode estar no recorte de qualquer um: todos refazem no próximo broadcast.
      viewEpoch += 1
      if (playerIds === null) {
        pinAudiences.delete(pinId)
        return
      }
      pinAudiences.set(pinId, new Set(playerIds.filter((id) => players.has(id))))
    },

    pinAudience: audienceOf,

    pinAudiences() {
      const all: Record<string, string[]> = {}
      for (const pinId of pinAudiences.keys()) all[pinId] = audienceOf(pinId) ?? []
      return all
    },

    showPin(playerId, pinId, source) {
      const clientId = players.get(playerId)?.clientId ?? null
      if (clientId === null || statusOf(playerId) !== 'playing') return { outbound: [] }
      // A cena DELE, não a aberta no editor: o id de um pino de outra cena não
      // pode virar cartão (seria contar ao jogador o que há do outro lado).
      const map = sceneFor(playerId, toWorld(source))?.map
      const pin = map?.pins.find((p) => p.id === pinId)
      if (map === undefined || pin === undefined) return { outbound: [] }
      const card = pinCardForPlayer(pin)
      if (card === null) return { outbound: [] }
      const audience = pinAudiences.get(pinId)
      if (audience !== undefined) {
        audience.add(playerId)
        // O pino pode entrar no recorte dele agora: todos refazem no próximo broadcast.
        viewEpoch += 1
      }
      addToSet(pinReceived, pinId, playerId)
      const outbound: Outbound[] = [{ clientId, msg: { type: 'pin.show', pin: card } }]
      // MINHAS PISTAS: a pista entregue fica no caderno dele, como a lida no
      // mapa — pelo mesmo recorte do cartão (`pinClueForPlayer`), e a mesma
      // chave: ler depois o pino no mapa não duplica a pista.
      const content = pinClueForPlayer(pin)
      if (content !== null) {
        const peca = pecaDoPino(pin)
        const clue = rememberClue(playerId, `pino|${map.id}|${pin.id}`, content, undefined, peca)
        outbound.push({ clientId, msg: { type: 'clue.added', clue } })
        const colecoes = rememberPiece(playerId, peca, clue.id)
        if (colecoes !== null) outbound.push({ clientId, msg: colecoes })
      }
      return { outbound }
    },

    pinClues() {
      const all: Record<string, PinClueState> = {}
      for (const [pinId, received] of pinReceived) {
        all[pinId] = { received: inRoomOrder(received), read: inRoomOrder(pinRead.get(pinId) ?? new Set()) }
      }
      return all
    },

    lerCenario(pinId, playerIds, source) {
      const world = toWorld(source)
      const outbound: Outbound[] = []
      const para: string[] = []
      for (const record of players.values()) {
        const { playerId, clientId } = record
        if (clientId === null || statusOf(playerId) !== 'playing' || (playerIds !== null && !playerIds.includes(playerId))) continue
        // A cena DELE: o pino tem de morar onde ele está (o id de outra cena não vira revelação).
        const map = sceneFor(playerId, world)?.map
        const pin = map?.pins.find((p) => p.id === pinId)
        if (map === undefined || pin === undefined || pin.kind !== 'exclamacao' || pin.secret === true || pin.hidden === true) continue
        // "Ler para todos" (e o "Ler agora" do Prelúdio) é a todos que VEEM o pino: o "Quem vê", a zona
        // oculta, a sala secreta e a névoa valem. "Escolher" é escolha do mestre: alcança quem ele marcou.
        if (playerIds === null && !jogadorVePino(playerId, map.id, pinId)) continue
        const card = pinCardForPlayer(pin)
        if (card === null) continue
        if (playerIds !== null) porNoQuemVe(pinId, playerId)
        const nome = cleanPinName(pin.nome)
        outbound.push({ clientId, msg: { type: 'cenario.ler', pinId, nome, texto: card.description } })
        cenarios.lendo(pinId, playerId, now())
        addToSet(pinReceived, pinId, playerId)
        // LUGARES: o texto lido entra no caderno, pela mesma chave do toque (ler de novo não duplica).
        const content = pinClueForPlayer(pin)
        if (content !== null) outbound.push({ clientId, msg: { type: 'clue.added', clue: rememberClue(playerId, `pino|${map.id}|${pin.id}`, content, undefined, null, 'cenario') } })
        para.push(playerId)
      }
      // O "!" "só quando eu mandar" passa a ir com o texto a quem ouviu: todos refazem no próximo broadcast.
      if (para.length > 0) viewEpoch += 1
      return { result: { outbound }, para: inRoomOrder(new Set(para)) }
    },

    leiturasDosCenarios() {
      return cenarios.todas()
    },

    dizerFala(pinId, falaId, playerIds, source) {
      const world = toWorld(source)
      const outbound: Outbound[] = []
      const para: string[] = []
      for (const record of players.values()) {
        const { playerId, clientId } = record
        if (clientId === null || statusOf(playerId) !== 'playing' || (playerIds !== null && !playerIds.includes(playerId))) continue
        // A cena DELE: o pino tem de morar onde ele está (o id de outra cena não vira fala).
        const map = sceneFor(playerId, world)?.map
        const pin = map?.pins.find((p) => p.id === pinId)
        if (map === undefined || pin === undefined || pin.kind !== 'interrogacao' || pin.secret === true || pin.hidden === true) continue
        // "Dizer agora" a todos é a todos que VEEM o pino (como o "Ler para todos"); "Dizer a…" alcança quem o mestre marcou.
        if (playerIds === null && !jogadorVePino(playerId, map.id, pinId)) continue
        const fala = pin.falas?.find((umaFala) => umaFala.id === falaId)
        if (fala === undefined || fala.texto.trim() === '') continue
        if (playerIds !== null) porNoQuemVe(pinId, playerId)
        cenarios.dita(pinId, falaId, playerId)
        addToSet(pinReceived, pinId, playerId)
        const quem = fala.quem?.trim()
        const dita = { id: fala.id, etiqueta: fala.etiqueta, texto: fala.texto, ...(quem === undefined || quem === '' ? {} : { quem }) }
        const pista = pistaDaFala(map.id, pin, dita)
        // A entrada antiga troca a pista do pino com a peça dela: dita de novo, a coleção não perde a peça.
        const peca = pista.de === 'pino' ? pecaDoPino(pin) : null
        const clue = rememberClue(playerId, pista.source, pista.content, undefined, peca, pista.tipo, pista.quem)
        outbound.push({ clientId, msg: { type: 'clue.added', clue } })
        const colecoes = rememberPiece(playerId, peca, clue.id)
        if (colecoes !== null) outbound.push({ clientId, msg: colecoes })
        para.push(playerId)
      }
      // A entrada passa a ir no "?" de quem ouviu: todos refazem no próximo broadcast.
      if (para.length > 0) viewEpoch += 1
      return { result: { outbound }, para: inRoomOrder(new Set(para)) }
    },

    falasDitas() {
      return cenarios.ditas()
    },

    setSecretReveal(itemId, playerIds) {
      const chosen = new Set((playerIds ?? []).filter((id) => players.has(id)))
      // Sem ninguém é o segredo de sempre: a entrada some, e o painel não guarda lista vazia.
      if (chosen.size === 0) secretReveals.delete(itemId)
      else secretReveals.set(itemId, chosen)
    },

    secretReveal: secretRevealOf,

    secretReveals() {
      const all: Record<string, string[]> = {}
      for (const itemId of secretReveals.keys()) all[itemId] = secretRevealOf(itemId)
      return all
    },

    revealPlan(playerId, source) {
      if (!players.has(playerId)) return
      const world = toWorld(source)
      const scene = sceneFor(playerId, world)
      if (scene === null) return
      const map = scene.map
      const memory = memoryFor(playerId, map, world)
      // PISOS: a memória é a do piso que ele vê, e o veto é o desse piso.
      // SALA SECRETA (N3): a fechada para ele entra como chão vazio (o recorte não manda nada de dentro); a aberta, não.
      const pisoDele = floorMapOf(playerId, map)
      markAll(memory.exp, memoryVetoRings(pisoDele, playerEyeTokens(pisoDele, playerId, ownership, loansFor(playerId)), memory.secretRooms))
      // A memória muda no lugar (mesmo objeto): sem isto, o broadcast a acharia igual.
      lastViews.delete(playerId)
      forgetSentView(playerId)
      // Revelar é mostrar a planta de AGORA: a memória passa a ser o presente,
      // menos o que está sob zona, sala secreta ou teto (lá o explorado não foi
      // marcado, ou é chão vazio na sala secreta fechada, N3): desfeito o
      // esconderijo depois, nada disso volta como lembrado.
      memory.plan = planOfWholeMap(map)
    },

    revealPlanFor(sceneId, playerIds, source) {
      const scene = allScenes(toWorld(source)).find((s) => s.sceneId === sceneId)
      if (scene === undefined) return 0
      const valid = new Set(playerIds.filter((id) => players.has(id)))
      if (valid.size === 0) return 0
      const chosen = planGrants.get(sceneId) ?? new Set<string>()
      planGrants.set(sceneId, chosen)
      for (const id of valid) {
        chosen.add(id)
        // Memória que já existe desta cena volta a receber a planta no próximo
        // snapshot: a marcação pode ter sido gasta antes, e a planta mudou desde então.
        const memory = existingMemory(id, scene.map)
        if (memory !== undefined) memory.planMarked = false
      }
      return valid.size
    },

    giveGroupView(playerId, source) {
      if (!players.has(playerId)) return 0
      const world = toWorld(source)
      const scene = sceneFor(playerId, world)
      if (scene === null) return 0
      // PISOS: só o que os colegas viram do piso DELE — outro piso é outra planta no mesmo lugar.
      const piso = pisoOf(playerId, scene.map)
      const target = memoryFor(playerId, scene.map, world)
      // SALA SECRETA (N3): a fechada para ele passa como chão vazio; a que já abriu para ele, não.
      const pisoDele = floorMapOf(playerId, scene.map)
      const blocked = memoryVetoRings(pisoDele, playerEyeTokens(pisoDele, playerId, ownership, loansFor(playerId)), target.secretRooms)
      // FORA DO CHÃO (N6): o colega pode lembrar o lado de fora de quando a cena era "Livre"; o próximo recorte confere de novo.
      target.chaoLimitava = undefined
      const bitsBefore = target.exp.bits.slice()
      const ringsBefore = [...target.exp.rings]
      let colleagues = 0
      for (const other of players.keys()) {
        if (other === playerId) continue
        const memory = existingMemory(other, scene.map, piso)
        if (memory === undefined) continue
        colleagues += 1
        mergeExplored(target.exp, memory.seen, blocked)
      }
      // A memória mudou no lugar (mesmo objeto): sem isto, o broadcast a acharia igual.
      // Nada somado (ninguém viu, ou só o que está vetado agora): a tela fica como está.
      if (!sameExploration(target.exp, bitsBefore, ringsBefore)) {
        lastViews.delete(playerId)
        forgetSentView(playerId)
      }
      return colleagues
    },

    forgetView(clientId) {
      sentViews.delete(clientId)
    },

    shareMap(fromPlayerId, toPlayerId, source) {
      const giver = players.get(fromPlayerId)
      const target = players.get(toPlayerId)
      if (giver === undefined || target === undefined || fromPlayerId === toPlayerId) return { outbound: [] }
      const world = toWorld(source)
      // A cena ONDE O DOADOR ESTÁ: é dela que ele tem o mapa na cabeça agora.
      const scene = sceneFor(fromPlayerId, world)
      if (scene === null) return { outbound: [] }
      // Só a quem joga NA MESMA cena: o aviso diz "já aparece no seu", e noutra
      // cena não apareceria; a memória de uma cena onde ele nunca esteve ainda
      // empurraria para fora a mais antiga que ele explorou (teto de memórias).
      if (statusOf(toPlayerId) !== 'playing' || sceneFor(toPlayerId, world) !== scene) return { outbound: [] }
      if (!giveMap(fromPlayerId, toPlayerId, scene.map, world)) return { outbound: [] }
      return {
        outbound: target.clientId === null ? [] : [{ clientId: target.clientId, msg: { type: 'map.shared', from: giver.name } }],
        mapShared: { fromPlayerId, toPlayerId },
      }
    },

    giveRoomsMap(playerId, sceneId, roomIds, source) {
      const player = players.get(playerId)
      if (player === undefined) return { outbound: [] }
      const scene = allScenes(toWorld(source)).find((s) => s.sceneId === sceneId)
      if (scene === undefined) return { outbound: [] }
      const map = scene.map
      const wanted = new Set(roomIds)
      // Mesmo veto do "Revelar planta": zona oculta ativa, teto e a sala secreta que já abriu para
      // ele não viram explorados; a secreta fechada vira chão vazio, como na visão (N3).
      const blocked = memoryVetoRings(map, playerEyeTokens(map, playerId, ownership, loansFor(playerId)), existingMemory(playerId, map, 0)?.secretRooms)
      const scratch = blankExploration(dimsOf(map))
      const rooms = giftableRoomsOf(map).filter((r) => wanted.has(r.id) && roomLeavesMark(scratch, r.points, blocked))
      if (rooms.length === 0) return { outbound: [] }
      const memory = giftMemoryFor(playerId, map)
      if (memory === null) return { outbound: [], mapRefused: { playerId, reason: 'memoria-cheia' } }
      markRings(memory.exp, rooms.map((r) => r.points), blocked)
      // A memória mudou no lugar (mesmo objeto): sem isto, o broadcast a acharia igual.
      lastViews.delete(playerId)
      forgetSentView(playerId)
      const allowed = new Set(rooms.map((r) => r.id))
      const given = [...wanted].filter((id) => allowed.has(id))
      return {
        outbound: player.clientId === null ? [] : [{ clientId: player.clientId, msg: { type: 'map.given' } }],
        mapGiven: { playerId, roomIds: given },
      }
    },

    hidePlan(playerId, source) {
      // A memória muda: o próximo broadcast refaz o recorte dele, mesmo sem a cena mudar.
      lastViews.delete(playerId)
      // Apagar a memória: o próximo snapshot recria vazia (explorado, portas e visão).
      forgetSentView(playerId)
      // MEMÓRIA POR FICHA: a das fichas dele também, senão a ficha devolveria
      // a planta no snapshot seguinte.
      const owned = ownership[playerId] ?? []
      if (source === undefined) {
        memories.delete(playerId)
        for (const tokenId of owned) tokenMemories.delete(tokenId)
        dropPlanGrants(playerId, null)
        return
      }
      const scene = sceneFor(playerId, toWorld(source))
      if (scene === null) return
      // PISOS: todos os pisos da cena — o piso onde ele não está agora também é planta desta cena.
      forgetSceneMemories(memories.get(playerId), scene.map.id)
      for (const tokenId of owned) forgetSceneMemories(tokenMemories.get(tokenId), scene.map.id)
      if (scene.sceneId !== null) dropPlanGrants(playerId, scene.sceneId)
    },

    podarFerrolhos(source) {
      if (![...ferrolhos.values()].some((daCena) => daCena.size > 0)) return
      podarFerrolhosDe(toWorld(source()))
    },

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

    convidarParaDanca(pinId, playerIds, source) {
      const world = toWorld(source)
      // DESAFIOS: o minigame mora no desafio de mesmo id (`lib/desafios.ts`), com ou sem lugar no mapa.
      const scene = allScenes(world).find((candidate) => pinoDoConvite(candidate.map, pinId) !== undefined)
      const pin = scene === undefined ? undefined : pinoDoConvite(scene.map, pinId)
      // Pino de minigame sem desafio gravado joga o do protótipo, como o painel e o disco já fazem.
      // Só o pino de DANÇA chama para dançar: a pesca tem o convite dela.
      const desafio = pin?.kind === 'minigame' ? (pin.minigame ?? MINIGAME_PADRAO) : null
      if (scene === undefined || pin === undefined || desafio === null || desafio.jogo !== 'danca') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      // A porta é congelada agora, como o resto: apagar ou religar no meio da dança não muda a que abre.
      const door = linkedDoorOf(scene.map, pin)
      const fundo = backgroundSceneId(scene, world)
      const porta = door === null ? undefined : { wallId: door.id, ...fundo, ...(fundo.sceneId === undefined ? {} : { sceneName: scene.name }) }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, DANCA_PARTICIPANTES_MAX)
      const minigame = copiarMinigame(desafio)
      const { outbound, resultado } = dancaNoHost.convidar({ pinId, minigame, ...(porta === undefined ? {} : { porta }) }, convidados)
      return { outbound, convite: resultado }
    },

    comecarDanca() {
      const outbound = dancaNoHost.comecar()
      return { outbound: outbound ?? [], comecou: outbound !== null }
    },

    pausarDanca() {
      const outbound = dancaNoHost.pausar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarDanca() {
      const outbound = dancaNoHost.retomar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarDanca() {
      const outbound = dancaNoHost.encerrar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    danca() {
      return dancaNoHost.aoVivo()
    },

    convidarParaFogo(pinId, escolhidos, modo, source) {
      const world = toWorld(source)
      const pin = pinoDoConviteEmQualquerCena(allScenes(world), pinId)
      const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
      if (desafio === undefined || desafio.jogo !== 'fogo') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const ferramentaDe = new Map(escolhidos.map((e) => [e.playerId, e.ferramenta]))
      const convidados = inRoomOrder(new Set(ferramentaDe.keys()))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          const ferramenta = ferramentaDe.get(playerId)
          return record !== undefined && ferramenta !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name, ferramenta }] : []
        })
        .slice(0, FOGO_PARTICIPANTES_MAX)
      const { outbound, resultado } = fogoNoHost.convidar({ pinId, minigame: copiarMinigame(desafio) }, modo, convidados)
      return { outbound, convite: resultado }
    },

    mudarFerramentaNoFogo(playerId, ferramenta) {
      const outbound = fogoNoHost.mudarFerramenta(playerId, ferramenta)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    comecarFogo(dificuldade) {
      const outbound = fogoNoHost.comecar(dificuldade)
      return { outbound: outbound ?? [], comecou: outbound !== null }
    },

    pausarFogo() {
      const outbound = fogoNoHost.pausar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarFogo() {
      const outbound = fogoNoHost.retomar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarFogo() {
      const outbound = fogoNoHost.encerrar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    repassarFogo() {
      return { outbound: fogoNoHost.repassar() }
    },

    fogo() {
      return fogoNoHost.aoVivo()
    },

    convidarParaBolha(pinId, playerIds, modo, source) {
      const world = toWorld(source)
      const pin = pinoDoConviteEmQualquerCena(allScenes(world), pinId)
      const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
      if (desafio === undefined || desafio.jogo !== 'bolha') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, BOLHA_PARTICIPANTES_MAX)
      const { outbound, resultado } = bolhaNoHost.convidar({ pinId, minigame: copiarMinigame(desafio) }, modo, convidados)
      return { outbound, convite: resultado }
    },

    comecarBolha(dificuldade) {
      const outbound = bolhaNoHost.comecar(dificuldade)
      return { outbound: outbound ?? [], comecou: outbound !== null }
    },

    pausarBolha() {
      const outbound = bolhaNoHost.pausar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarBolha() {
      const outbound = bolhaNoHost.retomar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarBolha() {
      const outbound = bolhaNoHost.encerrar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    bolha() {
      return bolhaNoHost.aoVivo()
    },

    convidarParaAlavanca(pinId, playerIds, source) {
      const world = toWorld(source)
      // O desafio de mesmo id, em qualquer cena; a porta ligada é congelada agora, como na dança.
      const scene = allScenes(world).find((candidate) => pinoDoConvite(candidate.map, pinId) !== undefined)
      const pin = scene === undefined ? undefined : pinoDoConvite(scene.map, pinId)
      const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
      if (scene === undefined || pin === undefined || desafio === undefined || desafio.jogo !== 'alavanca') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const door = linkedDoorOf(scene.map, pin)
      const porta = door === null ? undefined : { wallId: door.id, ...backgroundSceneId(scene, world) }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, ALAVANCA_JOGADORES_MAX)
      const { outbound, resultado } = alavancaNoHost.convidar({ pinId, minigame: copiarMinigame(desafio), ...(porta === undefined ? {} : { porta }) }, convidados)
      return { outbound, convite: resultado }
    },

    comecarAlavanca() {
      const outbound = alavancaNoHost.comecar()
      return { outbound: outbound ?? [], comecou: outbound !== null }
    },

    pausarAlavanca() {
      const outbound = alavancaNoHost.pausar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarAlavanca() {
      const outbound = alavancaNoHost.retomar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarAlavanca() {
      const outbound = alavancaNoHost.encerrar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    repassarAlavanca() {
      const { outbound, desfecho } = alavancaNoHost.repassar()
      return desfecho === undefined ? { outbound } : { outbound, alavancaDesfecho: desfecho }
    },

    alavanca() {
      return alavancaNoHost.aoVivo()
    },

    vivoDaAlavanca() {
      return alavancaNoHost.vivo()
    },

    convidarParaPesca(pinId, playerIds, source) {
      const world = toWorld(source)
      const pin = pinoDoConviteEmQualquerCena(allScenes(world), pinId)
      const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
      if (desafio === undefined || desafio.jogo !== 'pesca') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, PESCA_PARTICIPANTES_MAX)
      const { outbound, resultado } = pescaNoHost.convidar({ pinId, minigame: copiarMinigame(desafio) }, convidados)
      return { outbound, convite: resultado }
    },

    pausarPesca(pinId) {
      const outbound = pescaNoHost.pausar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarPesca(pinId) {
      const outbound = pescaNoHost.retomar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarPesca(pinId) {
      const outbound = pescaNoHost.encerrar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    pesca() {
      return pescaNoHost.aoVivo()
    },

    ofertaDaMesa(propId, source) {
      const world = toWorld(source)
      const scene = cenaDaMesa(propId, world)
      return scene === undefined ? null : jogoDeMesaNoHost.mesa(propId, MESTRE_NA_MESA, colegasNaCena(sceneKey(scene), world), false)
    },

    desafiarNaMesa(propId, jogo, convidados, source) {
      const world = toWorld(source)
      const scene = cenaDaMesa(propId, world)
      const pessoas = scene === undefined || inPausedScene(scene) ? null : convidadosDaMesa(convidados, colegasNaCena(sceneKey(scene), world))
      if (pessoas === null) return { outbound: [], desafio: { ok: false, motivo: 'indisponivel' } }
      const { outbound, resultado } = jogoDeMesaNoHost.desafiar({ propId, jogo, quem: MESTRE_NA_MESA, convidados: pessoas })
      return { outbound, desafio: resultado }
    },

    responderConviteDeMesa(convite, aceito) {
      return { outbound: jogoDeMesaNoHost.responder(MESTRE_NA_MESA, convite, aceito) }
    },

    jogarNaMesa(partida, versao, indice) {
      return { outbound: jogoDeMesaNoHost.lance(MESTRE_NA_MESA, partida, versao, indice) }
    },

    desistirNaMesa(partida) {
      return { outbound: jogoDeMesaNoHost.desistir(MESTRE_NA_MESA, partida) }
    },

    encerrarPartidaDeMesa(id) {
      const outbound = jogoDeMesaNoHost.encerrar(id)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    jogosDeMesa() {
      return jogoDeMesaNoHost.doMestre()
    },

    puzzlesAoVivo() {
      const porPuzzle = new Map<string, PuzzleAoVivo>()
      for (const [playerId, aberto] of puzzlesAbertos) {
        const record = players.get(playerId)
        if (record === undefined || record.clientId === null) continue
        const chave = `${aberto.cena}|${aberto.desafioId}`
        const linha = porPuzzle.get(chave) ?? { mapaId: aberto.cena, desafioId: aberto.desafioId, dentro: [] }
        linha.dentro.push({ playerId, nome: record.name })
        porPuzzle.set(chave, linha)
      }
      return [...porPuzzle.values()]
    },

    convidarParaTiro(pinId, playerIds, source) {
      const desafio = desafioDoTiro(pinId, source)
      if (desafio === null) return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, TIRO_PARTICIPANTES_MAX)
      const { outbound, resultado } = tiroNoHost.convidar({ pinId, minigame: desafio }, convidados)
      return { outbound, convite: resultado }
    },

    pausarTiro(pinId) {
      const outbound = tiroNoHost.pausar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarTiro(pinId) {
      const outbound = tiroNoHost.retomar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarTiro(pinId) {
      const outbound = tiroNoHost.encerrar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    reabrirTiro(pinId, source) {
      const desafio = desafioDoTiro(pinId, source)
      const outbound = desafio === null ? null : tiroNoHost.reabrir({ pinId, minigame: desafio })
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    tiro() {
      return tiroNoHost.aoVivo()
    },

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
