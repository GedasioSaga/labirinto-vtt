import { rodarRotaProtegida } from '../lib/fio/rotaProtegida'
import { criarCenariosNaSessao } from './cenariosNaSessao'
import { criarEstadoPorConexao, criarEstadoPorJogador } from './registroDeEstado'
import type { HostSession, HostSessionOptions } from './contratoDaSessao'
import { type PlayerMemory, type SceneMemory } from './memoriaNoHost'
import { type SentView, type ViewInputs } from './telaEnviadaNoHost'
import type { CenarioLidoMessage } from './protocol'
import type { CondicaoPropria, MapData, Pin, TokenContract } from '../types/map'
import { type HazardEntry } from '../lib/hazards'
import { type AreaTriggerPresence } from '../lib/areaTriggers'
import { type LoanTerms } from '../lib/tokenLoan'
import { pisoDoJogador, type SceneAlarm } from '../lib/fogFilter'
import { secureRollDie, type HostDiceRoll } from '../lib/dice'
import { type ColecoesDoJogador, type PecaDeColecao } from '../lib/colecao'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { criarDancaNoHost } from './dancaNoHost'
import { criarFogoNoHost } from './fogoNoHost'
import { criarBolhaNoHost } from './bolhaNoHost'
import { criarAlavancaNoHost } from './alavancaNoHost'
import { criarPescaNoHost } from './pescaNoHost'
import { criarTiroNoHost } from './tiroNoHost'
import { criarJogoDeMesaNoHost } from './jogoDeMesaNoHost'
import { catalogoDosJogosDeMesa } from '../lib/catalogoDosJogosDeMesa'
import { criarBatalhaNoHost } from './batalhaNoHost'
import { criarBatalhaDBTNoHost } from './batalhaDBTNoHost'
import type { SavedSeat, SavedSeatExploration, SavedSeatNotes } from '../lib/savedTable'
import { type PersonalNote } from '../lib/minhasNotas'
import {
  type PointActionKind,
} from '../lib/pointActions'
import { type ObjetoEmJogo } from './objetoNoHost'
import {
  type PuzzleAberto,
} from './puzzleNoHost'
import { paraOAliado } from './fichaDoAliado'
import { papeisDaBiblioteca, type PapeisDosDocumentos } from '../documentos/recorte'
import type { Documento } from '../documentos/tipos'
import { parsePlayerMessage, type ChatEntry, type ClueEntry, type PinReadMessage, type PlayerMessage } from './protocol'
import { TRAVEL_REQUEST_MIN_INTERVAL_MS, TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS, VIEW_RESYNC_MIN_INTERVAL_MS, VIEW_REJECTED_MIN_INTERVAL_MS, type ViewRejectedMessage, type NoteEntry } from './protocol'
import { CHAT_HISTORY_MAX } from '../lib/chat'
import { type CaravanMemory } from '../lib/caravan'
import { type Personagem } from '../lib/personagem'
import type { SistemaDeRpg } from '../lib/sistemaDeRpg'
import { type MarcaDaBase } from './nuvem/emissor'
import { parseMochilaPlayerMessage } from './protocoloDaMochila'
import { parseTrocaPlayerMessage, type TrocaPlayerMessage } from './protocoloDaTroca'
import { toWorld, type HostWorld } from './sessao/mundoDaSessao'
import { valorDoFio, addToSet, normalizeName } from './sessao/utilidadesDaSessao'
import { type PlayerStatus, type Outbound } from './sessao/tiposDosPedidos'
import { type HostResult } from './sessao/resultadoDaSessao'
import { PATCH_MIN_SNAPSHOT_LENGTH } from './sessao/limitesDaSessao'
import { type OpenCall, type SecretCheckRecord, type PlayerWait, type PendingLetter, type PendingTravel, type PendingDoor, type PendingHide, type PendingItem, type PendingTokenAction, type PendingPurchase, type Ferrolho, type Barra, type PendingBarDispute, type PendingTrade, type PlayerRecord } from './sessao/registrosDaSessao'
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
  // HOST RECALCULA SÓ A CENA QUE MUDOU — por playerId: com o que o último
  // recorte dele foi feito (`ViewInputs`). Ausente = o próximo broadcast
  // refaz. Raio e fichas entram na própria chave; quem mexe na memória dele
  // (revelar, esconder, viagem, recusa de edição) apaga a entrada, e o envio
  // que falhou para ele também (`sendFailed`).
  const lastViews = porJogador.registrar('recorte', new Map<string, ViewInputs>())
  // AGIR SOBRE UMA FICHA — por playerId: o pedido que espera o mestre (no
  // máximo um; morre com a conexão) e a hora do último pedido (sobrevive ao
  // disconnect, como o limite do sinal; só o kick apaga).
  const pendingTokenActions = porJogador.registrar('conexao', new Map<string, PendingTokenAction>())
  const lastTokenActionAt = porJogador.registrar('jogador', new Map<string, number>())
  // ENCONTRO MARCADO — por playerId: a espera ativa (no máximo uma). Sobrevive
  // ao disconnect (a ficha continua lá, esperando); o kick e ficar sem ficha apagam.
  const waits = new Map<string, PlayerWait>()
  // JOGADOR TRANCA — por cena (`MapData.id`, a chave da memória): o ferrolho
  // de cada porta (por id da parede) e a barra de cada pino de viagem. Estado
  // de jogo, como o pedido de passagem: vive na sessão, nunca no mapa do
  // mestre nem no disco. Só entra chave de parede/pino que existe na cena.
  const ferrolhos = new Map<string, Map<string, Ferrolho>>()
  const barras = new Map<string, Map<string, Barra>>()
  // Por playerId: a disputa na porta que espera o mestre (no máximo uma; morre com a conexão).
  const pendingBarDisputes = porJogador.registrar('conexao', new Map<string, PendingBarDispute>())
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
  const alarmShown = new Map<string, string>()
  // CARAVANA: onde estava a caravana de cada mapa-mundi no último passo (chave
  // `sceneKey`). É por ele que se sabe QUAL ficha o mestre arrastou. Uma
  // entrada por cena com caravana: sai quando o grupo deixa a cena.
  const caravanAt = new Map<string, CaravanMemory>()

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
