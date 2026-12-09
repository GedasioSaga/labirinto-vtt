import { isTauri, type InvokeArgs } from '@tauri-apps/api/core'
import type { FalasDitas, LeiturasDosCenarios } from '../types/cenarioEFalas'
import { gravarJogadoresVistos, lerJogadoresVistos, registrarVistos, type JogadorVisto } from '../lib/livros/jogadoresVistos'
import { findTokenSpawn, tokenRadiusFor } from '../lib/tokenPlacement'
import { tamanhoPadraoDaCena } from '../lib/tamanhoAoEntrar'
import type { UnlistenFn } from '@tauri-apps/api/event'
import type { ToastAction, ToastResposta } from '../stores/toastStore'
import { PILHA_DO_EDITOR, type ToastSink } from './avisosDaPonte'
import { TROCA_MOTIVO_MAX } from './protocoloDaTroca'
import type { MapData, PinPassage, RegionPoint, Token } from '../types/map'
import { NO_OWNER_RADII, type OwnerVisionRadii } from '../lib/imposedOccupancy'
import { LASER_MAX_POINTS_PER_MESSAGE, LASER_SEND_INTERVAL_MS } from '../lib/laser'
import { pointActionMasterText, type PointActionAnswer } from '../lib/pointActions'
import type { StoredToken } from '../lib/storedTokens'
import { linhasDoAviso } from '../lib/ajusteDaFicha'
import { addTravel, travelLogEntry, undoableTravelIds, withoutTravel, type TravelLogEntry } from '../lib/travelLog'
import { CHEGADA_TOAST_MS, createArrivalAnnouncer } from './avisoDeChegada'
import {
  preferredRoomCode,
  reclaimText,
  roomCodeChangedText,
  SAVED_EXPLORATION_VERSION,
  SAVED_MY_NOTES_VERSION,
  SAVED_TABLE_VERSION,
  type SavedExploration,
  type SavedMyNotes,
  type SavedTable,
} from '../lib/savedTable'
import type { ChatHistory } from '../lib/chatStore'
import type { ChamadaAceita, MovimentoDeCabine } from '../lib/cabine'
import { holdAlongSeats, type SeatHold } from '../lib/gatherParty'
import { passengerIdsOf } from '../lib/vehicle'
import {
  createHostSession,
  ownTokenIdsOf,
  PEEK_DURATION_MS,
  peekNoticeText,
  singleSceneWorld,
  tableSceneKey,
  type AppliedItems,
  type AppliedMove,
  type AppliedDoor,
  type AppliedNivelDaAgua,
  type AppliedPiso,
  type AppliedVehicle,
  type AppliedTokenEdit,
  type AppliedPersonagem,
  type DoorKeyUse,
  type DoorRequest,
  type HideRequest,
  type ItemRequest,
  type PedidoAoNpc,
  type AlvoDaEntrega,
  type AvisoDaFichaQueDeu,
  type EntregaDoNpc,
  type AppliedLock,
  type AppliedMark,
  type LockAttempt,
  type PurchaseRequest,
  type BarDispute,
  type Doacao,
  type TradeProposeResult,
  type TradeUpdate,
  type AppliedTransfer,
  type GiveMapOutcome,
  type CaravanStop,
  type HazardEntryNotice,
  type GatherArrival,
  type HeldTokens,
  type ChamadaParaMestre,
  type HostDiceRoll,
  type AreaTriggerEntryNotice,
  type HostPeek,
  type HostResult,
  type HostPlayerLaser,
  type HostMedidaDoJogador,
  type HostSession,
  type HostSignal,
  type HostWorld,
  type MasterCall,
  type MasterChatState,
  type LetterRequest,
  type LoanTerms,
  type PinKeyUse,
  type MapChangeCause,
  type Outbound,
  type PinClueState,
  type PlayerInfo,
  type PlayerNoteDelivery,
  type PointActionRequest,
  type ReclaimedSeat,
  type ContaEntrou,
  type FichasPeloNome,
  type PersonagemSemToken,
  type ReturnCandidate,
  type SeatClaim,
  type SecretCheckState,
  type TokenActionRequest,
  type TravelCancelled,
  type FrozenTravel,
  type TrancaAviso,
  type TravelRequest,
  type HostSessionOptions,
  type PartesDoBroadcast,
} from './hostSession'
import { distanceLabel, TOKEN_ACTION_LABELS, TOKEN_ACTION_REPLY_MAX_LENGTH } from '../lib/tokenActions'
import { linhaDoPedidoVivo } from '../lib/pedidoVivo'
import { tradeSideText, type TradeProposal } from '../lib/troca'
import {
  CALL_REASON_LABELS,
  clampTravelDenyText,
  lerBatalhaIniciada,
  lerCutsceneAquecer,
  lerCutsceneCarregando,
  lerCutscenePronta,
  lerCutsceneVideoDoJogador,
  lerCutsceneVideoPreparar,
  type CutsceneVideoDoJogador,
  type CutsceneVideoPararMessage,
  type CutsceneVideoTocarMessage,
  NOTE_MAX_LENGTH,
  parsePlayerMessage,
  parseSomFalhou,
  parseSomHostMessage,
  SOM_DESLOCAMENTO_MAX_S,
  TRAVEL_DENY_TEXT_MAX_LENGTH,
  type ChatEntry,
  type CutsceneTocarMessage,
  type DoorRequestHow,
  type FonteDeSomNaRede,
  type HostErrorReason,
  type JoinMessage,
  type LaserMessage,
  type SomFalhouMessage,
  type SomHostMessage,
} from './protocol'
import { BATIDA_DE_CARREGANDO_MS, combinarLargada, combinarLargadaSemPrazo, type Combinado, type CombinadoSemPrazo } from '../transicoes/largada'
import { registrarRedeDaCutscene, type CutsceneParaTocar, type LugarDaCutscene, type RedeDaCutscene, type ResultadoDoTocar } from './redeDaCutscene'
import { useCutscenesStore, type TelaDaExibicao } from '../stores/cutscenesStore'
import { aberturaPretendida, assinarAberturaPretendida } from '../transicoes/intencao'
import { destinatarios, type TelasDaMesa } from './audienciaDosSons'
import { avisarFalhaDeSom, registrarRedeDosSons, type PedidoDeSomAoVivo, type RedeDosSons, type ResultadoDoSomNaRede } from './ponteDosSons'
import type { AlvoDosSons } from '../lib/sons/biblioteca'
import { MAX_LOOPS } from '../lib/sons/aoVivo/motor'
import type { PortaDasContas, VeredictoDaConta } from './entradaComConta'
import type { RegrasDoBilhete } from '../lib/nuvem/bilhete'
import type { AbaloContagem, AbaloOrigem, AbaloTextos } from '../lib/abalo'
import { letterViaPhrase } from '../lib/correio'
import { createPlayerScreens, type PlayerScreen } from './playerScreens'
import { sementeDosAssentos, type SementeDoDono } from './visaoDeTeste/semente'
import { criarSaidaEmOrdem } from './pacoteComprimido'
import { midiasDaMensagem } from './liberacaoDosSons'
import { guardSightingNotices } from './guardNotices'
import type { PeriodoLido } from '../lib/periodo'
import { hazardEntryLine } from '../lib/hazards'
import type { DiceRequest } from '../lib/dice'
import { areaTriggerEntryLine } from '../lib/areaTriggers'
import { giveNewItemChange } from '../lib/items'
import { aplicarDesfecho, type AplicadoresDeDesfecho } from '../minigames/desfecho'
import type { AppliedObjetoAberto } from './objetoNoHost'
import type { AppliedPuzzle, PuzzleAoVivo } from './puzzleNoHost'
import { paredeDoSelo } from '../lib/fechaduras/fechadura'
import type { AppliedDocumento } from './documentoNoHost'
import { useDocumentosStore } from '../stores/documentosStore'
import { useMiraNoMapa } from '../stores/batalha/miraNoMapa'
import { ligarMirasDoMestreAoChao, miraDaTelaNoFio, useMiraNaMesa } from '../stores/batalha/miraNaMesa'
import { muralhasDasZonas } from '../lib/batalha/zona'
import { useDocumentosDoMestreStore } from '../components/documentos/documentosDoMestreStore'
import { itemParaDar } from '../lib/acervoDeItens'
import { precosDoAcervoMudaram } from '../lib/loja'
import { useAcervoDeItensStore } from '../stores/acervoDeItensStore'
import { acervoDaMochila } from '../lib/mochila/acervoDaMochila'
import type { PecaDoAcervo } from '../puzzles/tipos'
import { useDesafiosStore } from '../stores/desafiosStore'
import { useLivroDoMestreStore } from '../stores/livroDoMestreStore'
import { useTentativasNasFechadurasStore } from '../stores/tentativasNasFechadurasStore'

/** O aviso da abertura de baú, caixa ou barril fica mais que o comum: tem o que levou e a armadilha. */
const OBJETO_ABERTO_TOAST_MS = 8000
/** O aviso do puzzle (resolveu, errou, trocou) fica o mesmo tempo: tem o que levou e o castigo. */
const PUZZLE_TOAST_MS = 8000
/** O aviso do documento (leu, o papel saiu do mapa, a lista não guardou): o mesmo tempo, tem o nome e o título. */
const DOCUMENTO_TOAST_MS = 8000

/** PUZZLES: o item do acervo do app, como vai para a mochila (a peça guardada da Troca de peso). `null` = não está lá. */
function pecaDoAcervoDoApp(itemId: string): PecaDoAcervo | null {
  const { itens } = useAcervoDeItensStore.getState()
  const item = itens.find((candidato) => candidato.id === itemId)
  return item === undefined ? null : itemParaDar(item, itens)
}
import type { DancaAoVivo, DancaConviteResultado, DancaDesfechoSinal } from './dancaNoHost'
import type { PescaAoVivo, PescaConviteResultado } from './pescaNoHost'
import type { TiroAoVivo, TiroConviteResultado } from './tiroNoHost'
import type { CatalogoDeJogosDeMesa, JogosDeMesaNoMestre, ResultadoDoDesafio } from './jogoDeMesaNoHost'
import type { JogoDeMesaMesaMessage } from './protocoloDoJogoDeMesa'
import type { IdDoJogo } from '../lib/jogosDeMesa/contrato'
import type { FogoAoVivo, FogoConviteResultado } from './fogoNoHost'
import { FOGO_REPASSE_MS } from './protocoloDoFogo'
import { ALAVANCA_REPASSE_MS } from './protocoloDaAlavanca'
import type { AlavancaAoVivo, AlavancaConviteResultado, AlavancaDesfechoSinal, AlavancaVivoNoMestre } from './alavancaNoHost'
import { textoDoDesfechoDaBolha, type BolhaAoVivo, type BolhaConviteResultado } from './bolhaNoHost'
import type { DificuldadeBolha, ModoBolha } from '../minigames/bolha/tipos'
import type { DificuldadeFogo, FerramentaFogo, ModoFogo } from '../minigames/fogo/tipos'

/**
 * Costura entre a sessão pura (`hostSession`) e o transporte Rust (comandos
 * `net_*` e eventos `net:*`). `invoke`/`listen` entram por injeção para os
 * testes rodarem sem Tauri.
 *
 * Contrato com o Rust: `clientId` é string em `net:message` {clientId, msg},
 * `net:peer` {clientId, event, name?}, `net_send({clientId, msg})` e
 * `net_kick({clientId})`.
 */

/** Quanto o aviso "Ana deixou um bilhete…" fica na tela: dá para ler o texto e decidir "Apagar". */
export const MARK_NOTICE_MS = 12_000

export interface RoomInfo {
  code: string
  urls: string[]
  qrSvg: string
}

/** Estado do link público (Cloudflare Quick Tunnel) visto pelo painel. */
export type TunnelState =
  | { kind: 'idle' }
  | { kind: 'downloading'; progress: number }
  | { kind: 'connecting' }
  | { kind: 'ready'; url: string; qrSvg: string }
  | { kind: 'error'; message: string }

const TUNNEL_IDLE: TunnelState = { kind: 'idle' }

/** Formas mínimas que `invoke`/`listen` reais de `@tauri-apps/api` satisfazem. */
export type InvokeFn = (cmd: string, args?: InvokeArgs) => Promise<unknown>
export type ListenFn = (event: string, handler: (event: { payload: unknown }) => void) => Promise<UnlistenFn>

/** JOGOS DE MESA: o que a janela do mestre lê sem sala, ou sem convite nem partida. */
const SEM_JOGOS_DE_MESA: JogosDeMesaNoMestre = { convites: [], partidas: [], avisos: [] }

export interface HostBridgeDeps {
  invoke: InvokeFn
  listen: ListenFn
  /**
   * Cada `net_send` espera o anterior do MESMO jogador terminar (`criarSaidaEmOrdem`, `sempreEmFila`).
   * Ausente = só no app de verdade (`isTauri()`): lá o comando é assíncrono no Rust e a mensagem pequena
   * passava na frente do mapa grande do mesmo tique. Os transportes de teste entregam na ordem da chamada.
   */
  enviosEmFila?: boolean
  getMap: () => MapData
  /**
   * A aventura inteira: cena aberta e cenas de fundo. Ausente = só o mapa de
   * `getMap` (mapa solto), e todo jogador vê a cena aberta, como antes.
   */
  getWorld?: () => HostWorld
  /** `sceneId`: cena de FUNDO onde o token está; ausente = a cena aberta no editor. */
  applyMove: (tokenId: string, x: number, y: number, sceneId?: string) => void
  /**
   * VEÍCULO no ATALHO NA MESMA CENA: a motorista passou pelo pino e o veículo
   * SALTA para (x, y) com todos a bordo (o passo de `applyMove` conferiria o
   * trajeto e a parede entre os pinos derrubaria quem vai a bordo), cada um no
   * afastamento quando a casa serve, senão na casa livre mais perto do
   * veículo — fora das casas de `hold` (quem atravessa depois). Ausente = `applyMove`.
   */
  applyVehicleHop?: (vehicleId: string, x: number, y: number, sceneId?: string, hold?: SeatHold) => void
  /**
   * CARAVANA: fichas do grupo que acompanham a caravana, SEM passar pelo
   * desfazer. Elas são consequência da edição que as disparou (o arrasto do
   * mestre, que já tem o seu passo): com histórico, cada Ctrl+Z desfaria um
   * seguidor só, e o seguidor refeito apagaria o refazer. Ausente = `applyMove`.
   */
  applyCaravanMoves?: (moves: readonly AppliedMove[]) => void
  /** Porta que o jogador abriu/fechou, já validada pela sessão (visível, destrancada, token perto). `sceneId` como em `applyMove`. */
  applyDoor: (wallId: string, open: boolean, sceneId?: string) => void
  /** ALAVANCA LIGADA A UMA ÁGUA (08/12/2026): o nível novo, já validado pela sessão. Ausente = a alavanca não mexe na água. */
  applyNivelDaAgua?: (aguaId: string, nivel: 'alta' | 'baixa', sceneId?: string) => void
  /**
   * "Destrancar e abrir" do pedido da porta trancada: tirar o cadeado e abrir
   * a porta `wallId` (na cena de fundo `sceneId`, quando vier). Sem este
   * retorno, o pedido nem chega ao mestre — ninguém saberia atender — e o
   * jogador lê "O mestre disse não".
   */
  unlockAndOpenDoor?: (wallId: string, sceneId?: string) => void
  /**
   * ESCONDER-SE: o "Deixar" do mestre liga "Oculto para jogadores" na ficha
   * `tokenId`, na cena `sceneId` (ausente = a aberta). Decisão do mestre: passo
   * do Ctrl+Z dele. Sem este retorno, o pedido é recusado na hora.
   */
  hideToken?: (tokenId: string, sceneId?: string) => void
  /**
   * ITEM PEGÁVEL: gravar a troca de lugar do item (pino que sai, mochilas
   * novas) na cena `change.sceneId` — a aberta quando ausente. Sem este
   * retorno, "Pegar" nem chega ao mestre e o jogador lê "O mestre disse não".
   */
  applyItems?: (change: AppliedItems) => void
  /**
   * Nome/foto novos do token do jogador, já validados pela sessão (o token é
   * dele e a foto é auto-contida). Opcional como `onSignal`: quem monta a
   * ponte sem este retorno simplesmente não oferece a edição ao jogador.
   */
  applyTokenEdit?: (edit: AppliedTokenEdit) => void
  /**
   * FICHA DE PERSONAGEM que o jogador criou ou editou, já validada e com a
   * edição aplicada (`HostSession`): gravar o personagem na aventura e, na
   * criação, ligar a ficha (token) a ele. A sessão só oferece a ficha quando o
   * mundo traz `rpg` (`getWorld`); quem serve `rpg` passa este retorno junto.
   */
  applyPersonagem?: (aplicado: AppliedPersonagem) => void
  /**
   * BAÚ, CAIXA E BARRIL: o jogador venceu o minigame do objeto (a sessão já
   * conferiu). O integrador grava o objeto aberto, a pastilha, a mochila e a
   * ficha de personagem, fora do Ctrl+Z do mestre. Opcional como `applyPersonagem`.
   */
  applyObjetoAberto?: (aplicado: AppliedObjetoAberto) => void
  /**
   * PUZZLES: a ação de um jogador valeu (a sessão já conferiu). O integrador
   * grava numa vez só o progresso, a porta ligada, a mochila dos bonecos sem
   * ficha e as fichas de personagem, fora do Ctrl+Z do mestre. Opcional como
   * `applyObjetoAberto`: sem ele, nada muda e ninguém é avisado.
   */
  applyPuzzle?: (aplicado: AppliedPuzzle) => void
  /**
   * DOCUMENTOS: a leitura de um jogador valeu (a sessão já conferiu). O
   * integrador grava numa vez só as fichas cuja lista mudou e o papel pego no
   * mapa, fora do Ctrl+Z do mestre. Opcional como `applyPuzzle`.
   */
  applyDocumento?: (aplicado: AppliedDocumento) => void
  /**
   * FECHADURA COM SEGREDO: o jogador acertou a combinação (a sessão já
   * conferiu). O integrador abre a fechadura e destranca a porta ligada.
   * Opcional como `applyTokenEdit`.
   */
  applyLock?: (lock: AppliedLock) => void
  /**
   * BILHETE NO LUGAR: a marca que o jogador cravou (a sessão já conferiu). O
   * integrador a grava no mapa da cena. Opcional como `applyTokenEdit`: sem
   * ele, a marca não fica e o mestre não é avisado.
   */
  applyMark?: (mark: AppliedMark) => void
  /**
   * "Apagar" do aviso da marca: tira a marca `markId` da cena que a tem NA
   * HORA do clique (o mestre pode ter trocado de cena desde o aviso). `false`
   * quando ela já não estava em cena nenhuma.
   */
  removeMark?: (markId: string) => boolean
  /**
   * PISOS NA MESMA CENA: a ficha do jogador subiu/desceu pela escada, já
   * validada pela sessão. Opcional como `applyTokenEdit`: sem ele, o pedido do
   * jogador simplesmente não muda nada.
   */
  applyPiso?: (change: AppliedPiso) => void
  /**
   * VEÍCULO: a ficha do jogador subiu ou desceu, já validada pela sessão.
   * Opcional como `applyPiso`: sem ele, o "Subir"/"Descer" não muda nada.
   */
  applyVehicle?: (change: AppliedVehicle) => void
  /**
   * O mestre deixou o jogador passar: mover o token entre as cenas. `false`
   * quando não deu (cena sumiu, token sumiu) — o jogador recebe a recusa em
   * vez de "Você chegou". Sem este retorno, pedido de passagem nem chega ao
   * mestre: ninguém saberia atender.
   */
  applyTransfer?: (transfer: AppliedTransfer) => boolean
  /**
   * CABINE DE TRANSPORTE: quem passou pela parada levou a cabine — gravar a
   * posição nova na aventura. Só é chamado depois de `applyTransfer` mover a
   * ficha. Ausente = a cabine fica onde estava (o mestre a traz pelo painel).
   */
  applyCabine?: (movimento: MovimentoDeCabine) => void
  /**
   * CABINE DE TRANSPORTE: um jogador chamou a cabine — pôr a chamada na fila
   * da aventura. `false` quando não entrou (a parada já estava na fila, a
   * cabine chegou lá): aí o mestre não é avisado de novo. Ausente = a
   * chamada não chega a lugar nenhum (e o mestre não é avisado).
   */
  applyChamadaDeCabine?: (chamada: ChamadaAceita) => boolean
  /**
   * "Passar para pede" do pedido pelo pino trancado: trocar o modo do pino
   * `pinId` (na cena de fundo `sceneId`, quando vier; ausente = a aberta).
   * Com `exitId`, muda só o modo daquela saída extra (MODO POR SAÍDA).
   * Sem este retorno a linha do pedido trancado não oferece "Passar para pede".
   */
  setPinPassage?: (pinId: string, passagem: PinPassage, sceneId?: string, exitId?: string) => void
  /** "Ir lá" do aviso de chegada: abrir `sceneId` no editor com (`x`, `y`) no centro, no `piso` onde a ficha chegou. */
  onGoToScene?: (sceneId: string, x: number, y: number, piso: number) => void
  visionRadius?: number
  onPlayersChange?: (players: PlayerInfo[]) => void
  /** "Quem vê" de cada pino com lista (`pinId` -> jogadores); pino de "Todos" não aparece. Sala fechada = `{}`. */
  onPinAudiencesChange?: (audiences: Record<string, string[]>) => void
  /**
   * Diário de viagens (G15), a mais nova em cima: muda a cada ficha que troca
   * de cena, a cada "Desfazer" e ao abrir/fechar a sala. Só do mestre.
   */
  onTravelLogChange?: (log: TravelLogEntry[]) => void
  /**
   * PAINEL PISTAS: quem recebeu e quem leu cada pino (`pinId` -> estado). Sai a
   * cada mudança, inclusive na hora em que o jogador abre o cartão. Sala
   * fechada = `{}`.
   */
  onPinCluesChange?: (clues: Record<string, PinClueState>) => void
  /** "!" CENÁRIO (P4): quem está lendo ou leu cada "!" lido pela mesa, a cada mudança. Sala fechada = `{}`. */
  onLeiturasDosCenariosChange?: (leituras: LeiturasDosCenarios) => void
  /** "?" FALAS E PISTAS (P5): a quem cada entrada foi dita, a cada mudança. Sala fechada = `{}`. */
  onFalasDitasChange?: (ditas: FalasDitas) => void
  /** "Revelar para…" de cada ficha/escada/zona revelada a alguém (`itemId` -> jogadores). Sala fechada = `{}`. */
  onSecretRevealsChange?: (reveals: Record<string, string[]>) => void
  /** TESTES SECRETOS e as respostas, só para o painel do mestre. Sala fechada = `[]`. */
  onSecretChecksChange?: (checks: SecretCheckState[]) => void
  /**
   * MINIGAME DE DANÇA: a dança como o painel do mestre a lê (convite, quem
   * está pronto, placar ao vivo, desfecho), a cada mudança. Sala fechada = `null`.
   */
  onDancaChange?: (danca: DancaAoVivo | null) => void
  /** MINIGAME FOGO NA FLORESTA: o incêndio como o painel do mestre o lê (convite, quem joga, hash, desfecho). Sala fechada = `null`. */
  onFogoChange?: (fogo: FogoAoVivo | null) => void
  /** MINIGAME BOLHA D'ÁGUA: a partida como o painel do mestre a lê (convite, quem joga, desfecho). Sala fechada = `null`. */
  onBolhaChange?: (bolha: BolhaAoVivo | null) => void
  /** MINIGAME ALAVANCA DA PONTE: a rodada como o painel do mestre a lê (convite, quem gira, fase, resultado). Sala fechada = `null`. */
  onAlavancaChange?: (alavanca: AlavancaAoVivo | null) => void
  /**
   * MINIGAME DE PESCA: cada pino com pesca como o painel do mestre lê (quem
   * entrou, fase, lance k de N, medidor, cesto e maior peixe), a cada
   * mudança. Sala fechada = `[]`.
   */
  onPescaChange?: (pescas: PescaAoVivo[]) => void
  /** PUZZLES: quem está dentro de cada puzzle agora, a cada mudança (a página Jogos do mestre). Sala fechada = `[]`. */
  onPuzzlesChange?: (puzzles: PuzzleAoVivo[]) => void
  /**
   * MINIGAME DE TIRO: cada pino com barraca como o painel do mestre lê (quem
   * entrou, tentativas, pontos ao vivo, rodadas e a melhor), a cada mudança.
   * Sala fechada = `[]`.
   */
  onTiroChange?: (tiros: TiroAoVivo[]) => void
  /**
   * JOGOS DE MESA: convites e partidas como a janela do mestre lê (a visão do
   * lugar DELE, ou a de quem assiste), a cada mudança. Sala fechada = vazio.
   */
  onJogosDeMesaChange?: (jogos: JogosDeMesaNoMestre) => void
  /** JOGOS DE MESA: os motores que as mesas oferecem. Ausente = os do app (`lib/catalogoDosJogosDeMesa.ts`). */
  jogosDeMesa?: CatalogoDeJogosDeMesa
  onTunnelChange?: (state: TunnelState) => void
  /** Sinal aceito de um jogador (já validado e dentro do limite por segundo). */
  onSignal?: (signal: HostSignal) => void
  /** Laser de um jogador (lote ou fim do gesto), já validado e dentro do limite. */
  onPlayerLaser?: (laser: HostPlayerLaser) => void
  /** COMPARTILHAR COM O MESTRE (B6): a medida de um jogador (ou o apagar dela), só para a tela do mestre. */
  onMedidaDoJogador?: (medida: HostMedidaDoJogador) => void
  /** MODO BATALHA: a cena (`tableSceneKey`) está em batalha na sessão do mestre (`stores/batalhaStore.ts`). */
  getBatalha?: (sceneKey: string) => boolean
  /** MODO BATALHA: o host aceitou `blocos` para a ficha na cena, andando `casas`; o caminho andado soma. */
  onBatalhaAndou?: HostSessionOptions['onBatalhaAndou']
  /** MODO BATALHA (B6): o caminho andado da cena no mestre, que cada jogador recebe recortado. */
  getCaminhosDaBatalha?: HostSessionOptions['getCaminhosDaBatalha']
  /**
   * BATALHA F1: a ordem dos turnos na store do mestre (`ponteDaBatalha` de
   * `stores/batalhaStore.ts`). A sessão lê dela o recorte de cada jogador e
   * repassa o "Passar a vez", o Desfazer e os ajustes rápidos do jogador.
   */
  ponteDaBatalha?: HostSessionOptions['ponteDaBatalha']
  /**
   * BATALHA DBT: a batalha Dragon Ball Tales na store do mestre
   * (`ponteDaBatalhaDBT` de `stores/batalhaDBTStore.ts`). Mesmo papel da
   * ponte de cima, pelas mensagens `batalhaDBT.*`; sem ela a batalha DBT não
   * vai aos jogadores.
   */
  ponteDaBatalhaDBT?: HostSessionOptions['ponteDaBatalhaDBT']
  /** Fase 8: o 'Usar' fora da batalha pedido pelo jogador, na mesa do mestre (`stores/usoDoItemFora.ts`). */
  usarItemFora?: HostSessionOptions['usarItemFora']
  /** Decisão 9 dos itens: o "Dar a…" do jogador pela LAN, na batalha, só a aliado (`HostSessionOptions`). */
  motivoDoDarNaLuta?: HostSessionOptions['motivoDoDarNaLuta']
  /** MODO BATALHA: a ficha do jogador `nome` esbarrou numa parede que ele não via (`invisivel`: parede invisível); aviso só do mestre. */
  onEsbarrouNaParede?: HostSessionOptions['onEsbarrouNaParede']
  /** DIA/TARDE/NOITE: o período da sessão no mestre. O jogador só recebe o da cena dele (`luzParaJogador`). */
  getPeriodo?: () => PeriodoLido | null
  /** TELA DA MESA: quantas telas estão conectadas mudou (entrou, caiu, sala fechou). */
  onTableScreensChange?: (screens: number) => void
  /** Chamado NOVO de um jogador: o bipe. A linha na caixa "Chamados" a ponte já põe. */
  onCall?: (call: MasterCall) => void
  /**
   * "Ir lá" do chamado e "Ver" do pedido de passagem: o editor vai à cena de
   * quem chamou ou pediu (`null` = mapa solto, a cena aberta) com a ficha dele
   * no centro. Ausente = sem "Ir lá" nem "Ver".
   */
  onGoToPoint?: (sceneId: string | null, x: number, y: number) => void
  /**
   * "Ir lá" de uma AÇÃO NO PONTO: abrir a cena do pedido centrada no ponto e
   * marcá-lo. Sem este retorno a linha da Caixa vem sem o "Ir lá" (o pedido
   * continua chegando, e "Nada aqui"/"Visto" respondem igual).
   */
  onPointActionGo?: (request: PointActionRequest) => void
  /**
   * "Guardar ficha": tirar a ficha `tokenId` do mapa (da cena de fundo
   * `sceneId`, quando vier; ausente = a cena aberta). Sem este retorno e o
   * `restoreToken`, o mestre não tem "Guardar ficha".
   */
  removeToken?: (tokenId: string, sceneId?: string) => void
  /** A ficha guardada volta ao mapa, igual ao que era, na cena `sceneId` (ausente = a aberta). */
  restoreToken?: (token: Token, sceneId?: string) => void
  /** Retomar a mesa: a mesa guardada desta aventura (`null` = nenhuma). Ausente = a ponte não retoma. */
  loadTable?: () => SavedTable | null
  /** Grava a mesa a cada mudança de dono, raio ou cena. Ausente = nada é gravado. */
  saveTable?: (table: SavedTable) => void
  /** Retomar a mesa: o mapa explorado guardado de cada jogador (`null` = nenhum). Só é lido ao retomar. */
  loadExploration?: () => SavedExploration | null
  /** Grava o mapa explorado pouco depois de mudar e ao fechar a sala. Ausente = nada é gravado. */
  saveExploration?: (exploration: SavedExploration) => void
  /**
   * MINHAS NOTAS guardadas da mesa (`null` = nenhuma). Lidas a cada sala que
   * abre, retomada ou não: a nota é do jogador, não do assento.
   */
  loadMyNotes?: () => SavedMyNotes | null
  /** Grava as notas pouco depois de um jogador mudar as dele e ao fechar a sala. Ausente = nada é gravado. */
  saveMyNotes?: (notes: SavedMyNotes) => void
  /**
   * CONTAS DOS JOGADORES: quem confere nome + PIN e o aparelho lembrado, e
   * guarda o aparelho novo (`net/entradaComConta.ts`). Ausente = esta sala
   * não aceita conta: o `join` com PIN é recusado sem ler conta nenhuma (a
   * Visão de jogador nunca cria nem lê as contas de verdade).
   */
  contas?: PortaDasContas
  /**
   * ENTRAR PELO LOBBY: a chave, o código e o relógio da sala publicada no
   * Lobby agora (`net/nuvem/salaNoLobby.ts`, `regrasDoBilhete`), com que o
   * `join` com bilhete é conferido. Ausente, ou `null`, = a sala não está no
   * Lobby: o bilhete é recusado (`unavailable`), e código, nome e PIN seguem.
   */
  regrasDoBilhete?: () => RegrasDoBilhete | null
  /** DADO ROLADO NA SALA: toda rolagem da mesa (a de um jogador e a do mestre, a escondida marcada). */
  onDiceRoll?: (roll: HostDiceRoll) => void
  /** CHAT, leitura do mestre: o Global e as cenas com conversa, a cada linha nova ou apagada. */
  onMasterChatChange?: (chat: MasterChatState) => void
  /**
   * CHAT SALVO: a conversa guardada da mesa desta sala, lida ao abrir (com ou
   * sem "Retomar": a conversa é da aventura, não dos assentos). Rejeitar =
   * a sala abre sem histórico e o mestre vê um aviso. Ausente = sem disco.
   */
  loadChat?: () => Promise<ChatHistory>
  /** CHAT SALVO: grava a linha nova no fim do canal (`sceneKey` `null` = Global). Rejeitar = aviso, o chat segue. */
  appendChat?: (sceneKey: string | null, entry: ChatEntry) => Promise<void>
  /** CHAT SALVO: o mestre apagou a linha `id`: ela sai do arquivo do canal. Rejeitar = aviso, o chat segue. */
  deleteChat?: (sceneKey: string | null, id: string) => Promise<void>
  now?: () => number
  /**
   * Para onde vão os avisos desta ponte (pedidos, erros, "Ana entrou").
   * Ausente = a pilha do editor (`useToastStore`). A Visão de jogador passa o
   * dela, que marca "Teste ·" e cala os avisos que só relatam.
   */
  toasts?: ToastSink
  /**
   * De quanto em quanto tempo sai o broadcast AGENDADO (as edições do mestre
   * juntas, `notifyMapChanged`). Ausente = `BROADCAST_THROTTLE_MS`. O que o
   * jogador faz sai na hora do mesmo jeito. A Visão de jogador usa um maior:
   * o recorte do jogador de teste corre no thread do editor.
   */
  broadcastThrottleMs?: number
  /**
   * `true` = ninguém olha a tela agora (a janela da Visão de jogador escondida):
   * o broadcast agendado não sai. Quem pausa chama `notifyMapChanged` quando
   * a tela volta, e um broadcast leva tudo o que mudou. Ausente = nunca pausa.
   */
  broadcastPaused?: () => boolean
  /**
   * SONS AO VIVO: `false` = esta ponte NÃO se registra na aba Sons
   * (`net/ponteDosSons.ts`) ao abrir a sala — a Visão de jogador, cuja sala de
   * teste é local e não pode roubar o som da mesa de verdade. Ausente = registra.
   */
  redeDosSons?: boolean
  /**
   * CUTSCENE EM VÍDEO, MODO TREINO (18/11/2026): `'teste'` = a ponte da Visão
   * de jogador. Ela se registra na página Cutscenes no lugar do teste (com o
   * teste aberto, "Tocar para todos" toca só na janela de teste), escreve a
   * exibição à parte da sala, e o vídeo que chega ao fim NÃO conta como
   * exibido nem sobe para a Galeria. Ausente = a sala de verdade, que se
   * registra junto com os sons (`redeDosSons`).
   */
  lugarDaCutscene?: LugarDaCutscene
  /**
   * JOGADORES VISTOS (Livros de regras > Jogadores): `false` = os nomes desta
   * ponte NÃO vão para `<appData>/livros/jogadores-vistos.json`, que vale para
   * o app inteiro. É a Visão de jogador: o "Teste Jogador" de um teste não
   * pode virar nome visto na mesa de verdade. Ausente = registra (só no app
   * instalado, `registrarNomesVistos`).
   */
  registrarJogadoresVistos?: boolean
}

/** SONS AO VIVO: um loop tocando na mesa e quem o ouve agora (a reconciliação mantém). */
interface LoopAoVivo {
  fonte: FonteDeSomNaRede
  volume: number
  alvo: AlvoDosSons
  /** Relógio do mestre quando começou: o `deslocamentoS` de quem chega depois. */
  inicioEmMs: number
  ouvintes: Set<string>
}

/**
 * SONS AO VIVO: a pré-carga de agora. Segue a audiência do seletor (como o
 * toque): quem está fora dela não recebe nem o id do áudio, que é o hash do
 * conteúdo e, com um pacote público de sons, diria qual é o som antes da hora.
 */
interface PreCargaAoVivo {
  midias: string[]
  alvo: AlvoDosSons
  /** Quem já recebeu: a reconciliação manda só a quem passou a ser da audiência. */
  recebedores: Set<string>
}

/** Efeitos curtos lembrados (a quem foram), para o Parar e o volume irem só a eles. */
const EFEITOS_AO_VIVO_LEMBRADOS = 32
/** Teto do `som.falhou` por conexão e janela: a rajada além dele é ignorada. */
const FALHAS_DE_SOM_POR_JANELA = 10
const JANELA_DAS_FALHAS_DE_SOM_MS = 10_000

export interface StartOptions {
  /** `true` = "Retomar a mesa": quem entrar com o nome de um assento guardado reencontra as fichas. */
  resume?: boolean
}

/**
 * `RedeDosSons` — SONS AO VIVO (fatia F4): tocar, parar, volume e pré-carga a
 * quem o seletor escolheu (`net/ponteDosSons.ts`). Só com sala aberta, quando
 * a ponte também se registra lá.
 */
export interface HostBridge extends RedeDosSons {
  start(options?: StartOptions): Promise<RoomInfo>
  stop(): Promise<void>
  /**
   * O mapa da cena aberta mudou. `'history'` = foi desfazer/refazer: a
   * caravana não lê isso como arrasto (`HostSession.followCaravans`).
   */
  notifyMapChanged(cause?: MapChangeCause): void
  assignToken(playerId: string, tokenId: string): void
  unassignToken(playerId: string, tokenId: string): void
  /** AJUDANTE CONTRATADO: empresta e arma o despertador do prazo (a ficha volta sozinha). */
  lendToken(playerId: string, tokenId: string, terms: LoanTerms): void
  kick(clientId: string): Promise<void>
  players(): PlayerInfo[]
  /**
   * MOVIMENTO IMPOSTO: o raio que o host aplica a cada ficha com dono, neste
   * `map` (`HostSession.tokenVisionRadii`). Sala fechada = nenhum raio.
   */
  tokenVisionRadii(map: MapData): OwnerVisionRadii
  /** Jogadores com conexão viva agora (0 com a sala fechada): quem cai se o mestre fechar o app. */
  connectedPlayerCount(): number
  room(): RoomInfo | null
  /** Nunca rejeita: falha vira estado `error` + toast. */
  startTunnel(): Promise<void>
  stopTunnel(): Promise<void>
  tunnel(): TunnelState
  /** Ponteiro do laser em px de mundo; sai em lotes de no máximo 1 envio a cada `LASER_SEND_INTERVAL_MS`. */
  laserMove(x: number, y: number): void
  /** Soltou o laser: `laser {off}` para todos, só se algo foi enviado desde o último off. */
  laserOff(): void
  /** Raio de visão só deste jogador (`null` = global). Vem de um slider: o snapshot sai pelo throttle do mapa. */
  setVisionRadius(playerId: string, radius: number | null): void
  /** "Fator de visão" deste jogador (`null` = x1,0). Vem de um slider: mesmo throttle do raio. */
  setVisionFactor(playerId: string, factor: number | null): void
  /**
   * "Quem vê" do pino: só `playerIds` o recebem; `null` = Todos. Snapshot na
   * hora — o jogador marcado vê o pino sem recarregar, e o desmarcado o perde.
   */
  setPinAudience(pinId: string, playerIds: readonly string[] | null): void
  /**
   * "Mostrar agora a…": o cartão do pino abre sozinho na tela deste jogador.
   * `true` = saiu; `false` = não deu (ele saiu da cena, caiu, o pino sumiu ou
   * ficou oculto); `null` = sala fechada. Com "Só estes", ele entra na lista:
   * snapshot na hora e o painel recebe a lista nova.
   */
  showPin(playerId: string, pinId: string): boolean | null
  /**
   * "LER AGORA" do "!" Cenário (P4): a revelação abre na tela destes jogadores
   * (`null` = todos na cena do pino). Devolve quem recebeu (vazio = ninguém:
   * fora da cena, caído, pino oculto) ou `null` com a sala fechada. O snapshot
   * sai antes, para o "!" "só quando eu mandar" já chegar com o texto.
   */
  lerCenario(pinId: string, playerIds: readonly string[] | null): string[] | null
  /**
   * "DIZER AGORA" de uma entrada do "?" (P5): a estes jogadores (`null` =
   * todos na cena do pino). Devolve quem ouviu (vazio = ninguém) ou `null`
   * com a sala fechada. O snapshot sai antes, já com a entrada no "?" deles.
   */
  dizerFala(pinId: string, falaId: string, playerIds: readonly string[] | null): string[] | null
  /**
   * "Revelar para…" da ficha secreta, escada secreta ou zona oculta: só
   * `playerIds` a recebem; `null` ou `[]` = segredo de todos. Snapshot na hora —
   * quem descobriu vê sem recarregar, e o desmarcado perde no mesmo pacote.
   */
  setSecretReveal(itemId: string, playerIds: readonly string[] | null): void
  /** "Revelar planta": snapshot imediato com a planta inteira explorada (fora de zona oculta ativa). */
  revealPlan(playerId: string): void
  /** "Esconder de novo": snapshot imediato com exploração e portas lembradas zeradas. */
  hidePlan(playerId: string): void
  /**
   * VISÃO DE JOGADOR, "Esquecer tudo" (só a ponte de teste chama): a memória
   * do jogador em TODAS as cenas volta a zero, a das fichas dele junto, e o
   * snapshot sai na hora com a névoa do que a ficha vê agora.
   */
  forgetPlayerMemory(playerId: string): void
  /**
   * VISÃO DE JOGADOR: a memória do dono da ficha `tokenId` como a mesa a
   * gravaria agora (assento, raio, fator e o explorado do térreo de cada cena),
   * para o teste começar dali. SÓ LEITURA: não grava, não manda nada a ninguém
   * e devolve cópia. `null` = sala fechada ou ficha sem dono.
   */
  seatSeedFor(tokenId: string): SementeDoDono | null
  /**
   * "Revelar planta para…" da lista Cenas: a planta de `sceneId` para estes
   * jogadores, mesmo fora dela (aparece quando chegarem). Devolve quantos
   * ganharam, ou `null` com a sala fechada. Snapshot na hora.
   */
  revealPlanFor(sceneId: string, playerIds: readonly string[]): number | null
  /**
   * "Dar o que o grupo viu": o jogador ganha o que os colegas viram na cena
   * onde ele está. Devolve quantos colegas tinham visto algo lá (0 = nada a
   * dar), ou `null` com a sala fechada. Snapshot na hora.
   */
  giveGroupView(playerId: string): number | null
  /**
   * "Passar o mapa de Ana a…": o que `fromPlayerId` explorou na cena onde está
   * vai à memória de `toPlayerId`; o aviso sai a ele e o snapshot na hora.
   * `false` quando nada passou (sala fechada, doador sem mapa da cena).
   */
  shareMap(fromPlayerId: string, toPlayerId: string): boolean
  /**
   * MAPA DE PAPEL — "Dar um mapa a…": grava as Salas `roomIds` da cena
   * `sceneId` (`null` = mapa solto) na memória de `playerId`; o aviso sai a ele
   * e o snapshot na hora. Devolve quantas Salas entraram (0 = nada: sala
   * fechada, cena sumiu ou só Salas que o jogador não pode ver agora) ou
   * `memoria-cheia` (cena nova com a memória dele no teto: nada foi gravado).
   */
  giveRoomsMap(playerId: string, sceneId: string | null, roomIds: readonly string[]): GiveMapOutcome
  /**
   * "Mandar para…" do painel Grupo: leva a ficha do jogador para `toSceneId`,
   * no pino `pinId` ou no centro (`null`), sem pedido. `false` quando não deu
   * (sala fechada, destino ou ficha sumiram): o painel avisa e fica aberto.
   * `gatherAt`: "Reunir o grupo aqui" — chega nessa casa, com o aviso de
   * reunião; a montaria e o familiar, nas casas que o plano deu a eles.
   * `tokenId`: a cabine contínua ao par leva ESTA ficha dele (`hostSession.sendPlayer`).
   */
  sendPlayer(playerId: string, toSceneId: string, pinId: string | null, gatherAt?: GatherArrival, tokenId?: string): boolean
  /**
   * "Trazer" do painel Grupo: a ficha `tokenId` do jogador, que ficou em
   * outra cena, vem para o lado dele. Não é viagem: sem "Você chegou" e fora
   * do diário. `false` quando não deu (sala fechada, ficha já na cena dele).
   */
  bringToken(playerId: string, tokenId: string): boolean
  /**
   * CARAVANA: "Desembarcar" a caravana do mapa-mundi `sceneId` na cidade sob
   * ela (o mesmo botão do aviso "A caravana chegou a…"). `false` quando
   * ninguém chegou (sala fechada, caravana fora da cidade, cena sumiu).
   */
  disembarkCaravan(sceneId: string): boolean
  /**
   * Responde um pedido de passagem pela ficha do jogador no Grupo: o mesmo
   * "Deixar ir"/"Não" do aviso flutuante (que some junto). Pedido que já não
   * espera não faz nada.
   */
  answerTravel(requestId: string, allow: boolean): void
  /**
   * Recado do mestre a quem está na cena `sceneId`. Devolve quantos jogadores
   * receberam (0 = ninguém lá), ou `null` com a sala fechada. `playerIds`:
   * só esses, entre os que estão na cena; ausente = a cena inteira.
   */
  sceneNote(sceneId: string, text: string, playerIds?: readonly string[]): number | null
  /**
   * "Pausar" da lista Cenas: pausa ou solta a cena `sceneId` e avisa quem
   * está lá. `false` com a sala fechada (não há pausa sem sala).
   */
  setScenePaused(sceneId: string, paused: boolean): boolean
  /**
   * "Recado" da linha do jogador no Grupo: só ele recebe. `sent` = saiu agora;
   * `queued` = ele está fora e recebe ao voltar; `null` = sala fechada, texto
   * vazio ou jogador que já não existe.
   */
  playerNote(playerId: string, text: string): PlayerNoteDelivery
  /**
   * MOEDAS E TROCA — "Propor troca…" do Grupo: a oferta vai só ao jogador
   * `playerId`, pela ficha `tokenId`, e a linha dela fica na Caixa até ele
   * responder. Sem sala, ou sem quem grave a mochila, não sai (`unavailable`).
   */
  proposeTrade(playerId: string, tokenId: string, proposta: TradeProposal): TradeProposeResult
  /** O NPC ENTREGA (N2, 02/12): as fichas de jogador encostadas no NPC; sala fechada = nenhuma. */
  alvosDaEntregaDoNpc(npcTokenId: string): AlvoDaEntrega[]
  /**
   * N2: o "Entregar item" do cartão do token e da ficha do NPC. Grava pelo caminho dos itens e, depois do recorte
   * novo, manda "Hector 2 te entregou …" ao dono da ficha. `null` = entregou; texto = por que não (o mestre lê).
   */
  entregarDoNpc(entrega: EntregaDoNpc): string | null
  /** N2: o "Dar a…" da ficha do mestre gravou numa ficha de jogador: o mesmo aviso ao dono dela. Sala fechada = nada. */
  avisarEntregaDaFicha(aviso: AvisoDaFichaQueDeu): void
  /**
   * "Desfazer" do diário: devolve a ficha da viagem `entryId` à cena e à casa
   * de onde saiu, e tira a linha do diário. Só vale para a ÚLTIMA viagem do
   * jogador; `false` quando não deu (sala fechada, viagem velha, a ficha já
   * saiu da cena de destino, a cena de volta sumiu) — nada muda.
   */
  undoTravel(entryId: string): boolean
  /**
   * Ctrl+Z do "Enviar para cena": devolve a ficha `tokenId` do jogador à cena
   * `back.sceneId`, na casa (`back.x`, `back.y`) — ou na livre ao lado —, e a
   * tela dele volta junto (`scene.changed` `by: 'master'`). Se a última viagem
   * dele no diário foi essa ida, a linha sai. `false` quando não deu (sala
   * fechada, ficha que não é dele ou já saiu da cena dele, cena sumida).
   * `back.size`: o lado que ela tinha antes da ida (volta com ele, não com o
   * padrão da cena); ausente = volta como entra lá.
   */
  returnPlayer(playerId: string, tokenId: string, back: { sceneId: string; x: number; y: number; size?: number }): boolean
  /**
   * "Guardar ficha" do card de quem foi embora: as fichas dele saem do mapa
   * (param de ocupar o corredor) e voltam sozinhas, no mesmo lugar e de novo
   * dele, quando ele voltar. Dispensar ou fechar a sala também as devolve ao
   * mapa, sem dono; e Salvar as grava no arquivo (ver `storedTokens`): guardar
   * nunca apaga ficha. `false` com a sala fechada, jogador conectado ou
   * desconhecido, ou nada a guardar.
   */
  storeTokens(playerId: string): boolean
  /**
   * "Emprestar ficha a" do card de quem foi embora: as fichas dele passam a ser
   * jogadas por `borrowerId` até ele voltar (`HostSession.lendTokens`). `false`
   * (com aviso ao mestre) quando nada foi emprestado: sala fechada, dono
   * conectado, quem recebe fora, ou ficha de outra cena.
   */
  lendTokens(ownerId: string, borrowerId: string): boolean
  /** "Tomar de volta" da ficha emprestada. `false` com a sala fechada ou nada emprestado. */
  endLoans(ownerId: string): boolean
  /**
   * Cópia das fichas guardadas agora, com a cena de onde cada uma saiu. Quem
   * grava o mapa as põe de volta no arquivo (`withStoredTokens`): senão
   * Guardar + Salvar + fechar a janela apagava a ficha, que só existia aqui.
   */
  storedTokens(): StoredToken[]
  /**
   * RUÍDO NO MAPA em (`x`, `y`) da cena aberta, com alcance em casas. Sai só a
   * direção, só para quem está perto. Devolve quantos ouviram (0 = ninguém
   * perto), ou `null` com a sala fechada.
   */
  noise(x: number, y: number, rangeCells: number): number | null
  /**
   * TESTE SECRETO: pede o teste `label` a estes jogadores. Devolve quantos
   * foram pedidos (0 = nenhum escolhido joga agora), ou `null` com a sala
   * fechada. As respostas chegam por `onSecretChecksChange` e num aviso.
   */
  secretCheck(label: string, playerIds: readonly string[]): number | null
  /** "Encerrar" o teste: quem não respondeu tem o cartão fechado. */
  closeSecretCheck(checkId: string): void
  /**
   * MINIGAME DE DANÇA: chama estes jogadores para a dança do pino `pinId`.
   * O resultado diz quantos foram chamados, ou por que não saiu; `null` com a
   * sala fechada. O resto chega por `onDancaChange`.
   */
  convidarParaDanca(pinId: string, playerIds: readonly string[]): DancaConviteResultado | null
  /** Todos os prontos começam juntos. `false` = ninguém pronto, fora de fase ou sala fechada. */
  comecarDanca(): boolean
  /** "Pausar para todos" / "Retomar para todos". */
  pausarDanca(): boolean
  retomarDanca(): boolean
  /** "Encerrar para todos": sem desfecho, nada ganho nem perdido. */
  encerrarDanca(): boolean
  /** A dança de agora (ou a última), para o painel; `null` = nenhuma, ou sala fechada. */
  danca(): DancaAoVivo | null
  /**
   * MINIGAME FOGO NA FLORESTA: chama estes jogadores (cada um com a ferramenta
   * inicial) para o incêndio do pino `pinId`, em equipe ou cada um no seu.
   * `null` com a sala fechada. O resto chega por `onFogoChange`.
   */
  convidarParaFogo(pinId: string, convidados: readonly { playerId: string; ferramenta: FerramentaFogo }[], modo: ModoFogo): FogoConviteResultado | null
  /** Troca a ferramenta inicial de um convidado (só antes de começar). */
  mudarFerramentaNoFogo(playerId: string, ferramenta: FerramentaFogo): boolean
  /** Todos os prontos começam juntos, na dificuldade dada. `false` = ninguém pronto, fora de fase ou sala fechada. */
  comecarFogo(dificuldade: DificuldadeFogo): boolean
  pausarFogo(): boolean
  retomarFogo(): boolean
  /** "Encerrar para todos": sem desfecho. */
  encerrarFogo(): boolean
  /** O fogo de agora (ou o último), para o painel; `null` = nenhum, ou sala fechada. */
  fogo(): FogoAoVivo | null
  /**
   * MINIGAME BOLHA D'ÁGUA: chama estes jogadores para a bolha do pino `pinId`,
   * em equipe (a mesma partida, cada um na sua cópia) ou cada um no seu.
   * `null` com a sala fechada. O resto chega por `onBolhaChange`.
   */
  convidarParaBolha(pinId: string, playerIds: readonly string[], modo: ModoBolha): BolhaConviteResultado | null
  /** Todos os prontos começam juntos, na dificuldade dada. `false` = ninguém pronto, fora de fase ou sala fechada. */
  comecarBolha(dificuldade: DificuldadeBolha): boolean
  pausarBolha(): boolean
  retomarBolha(): boolean
  /** "Encerrar para todos": sem desfecho. */
  encerrarBolha(): boolean
  /** A bolha de agora (ou a última), para o painel; `null` = nenhuma, ou sala fechada. */
  bolha(): BolhaAoVivo | null
  /**
   * MINIGAME ALAVANCA DA PONTE: chama até 4 jogadores para girar juntos a
   * alavanca do desafio `pinId`. `null` com a sala fechada. O resto chega por
   * `onAlavancaChange`; a rodada ao vivo, por `vivoDaAlavanca`.
   */
  convidarParaAlavanca(pinId: string, playerIds: readonly string[]): AlavancaConviteResultado | null
  /** Começa com os prontos. `false` = ninguém pronto, fora de fase ou sala fechada. */
  comecarAlavanca(): boolean
  pausarAlavanca(): boolean
  retomarAlavanca(): boolean
  /** "Encerrar": sem desfecho, a ponte continua erguida. */
  encerrarAlavanca(): boolean
  /** A alavanca de agora (ou a última), para o painel; `null` = nenhuma, ou sala fechada. */
  alavanca(): AlavancaAoVivo | null
  /** Tempo, ponte, corrente e giros da rodada que corre; `null` = sem rodada, ou sala fechada. */
  vivoDaAlavanca(): AlavancaVivoNoMestre | null
  /**
   * MINIGAME DE PESCA ("Mestre chama"): chama estes jogadores para a pesca do
   * pino `pinId`. O resultado diz quantos entraram, ou por que não saiu;
   * `null` com a sala fechada. O resto chega por `onPescaChange`. Não há
   * desfecho com efeito: prêmio e consequência são só texto.
   */
  convidarParaPesca(pinId: string, playerIds: readonly string[]): PescaConviteResultado | null
  /** "Pausar para todos" / "Continuar" da pesca do pino. `false` = fora de fase ou sala fechada. */
  pausarPesca(pinId: string): boolean
  retomarPesca(pinId: string): boolean
  /** "Encerrar para todos" da pesca do pino. */
  encerrarPesca(pinId: string): boolean
  /** Cada pino com pesca, para o painel; `[]` = nenhuma, ou sala fechada. */
  pesca(): PescaAoVivo[]
  /**
   * JOGOS DE MESA, o mestre pela ponte (PLANO.md §4): o que a mesa oferece
   * (`null` = não é mesa, ou sala fechada), desafiar com as referências da
   * oferta, responder o convite, jogar por índice na lista `lances` do lugar
   * dele, desistir e encerrar (partida ou convite). O resto chega por
   * `onJogosDeMesaChange`; `jogosDeMesa()` lê na hora (`null` = sala fechada).
   */
  ofertaDaMesa(propId: string): JogoDeMesaMesaMessage | null
  desafiarNaMesa(propId: string, jogo: IdDoJogo, convidados: readonly string[]): ResultadoDoDesafio | null
  responderConviteDeMesa(convite: string, aceito: boolean): void
  jogarNaMesa(partida: string, versao: number, indice: number): void
  desistirNaMesa(partida: string): void
  encerrarPartidaDeMesa(id: string): boolean
  jogosDeMesa(): JogosDeMesaNoMestre | null
  /** MINIGAME DE TIRO ("Mestre chama"): chama estes jogadores para a barraca do pino. `null` com a sala fechada. */
  convidarParaTiro(pinId: string, playerIds: readonly string[]): TiroConviteResultado | null
  /** "Pausar para todos" / "Continuar" da barraca. `false` = fora de fase ou sala fechada. */
  pausarTiro(pinId: string): boolean
  retomarTiro(pinId: string): boolean
  /** "Encerrar para todos" e "Reabrir para todos" da barraca do pino. */
  encerrarTiro(pinId: string): boolean
  reabrirTiro(pinId: string): boolean
  /** Cada pino com tiro, para o painel; `[]` = nenhum, ou sala fechada. */
  tiro(): TiroAoVivo[]
  /**
   * ABALO POR DISTÂNCIA: a cada jogador em cena, o texto da faixa dele
   * (`hostSession.abalo`). Devolve quantos ouviram em cada faixa, ou `null` com
   * a sala fechada.
   */
  abalo(origem: AbaloOrigem, textos: AbaloTextos, vizinhas: readonly string[]): AbaloContagem | null
  /**
   * A tela do jogador como o "Visto por" a lê: o último recorte que SAIU pelo
   * fio para ele (a cena dele, com a névoa e a zona oculta já aplicadas), a
   * espera (`waiting`) ou `null` quando ele não tem tela (caiu, saiu, sala
   * fechada). Mesma referência enquanto nada novo sai: serve de `getSnapshot`.
   */
  playerScreen(playerId: string): PlayerScreen | null
  /** Chama `listener` a cada tela de jogador que muda. Devolve o desligar. */
  watchPlayerScreens(listener: () => void): () => void
  /**
   * ALARME PARA VÁRIAS CENAS: soa `text` para quem está em qualquer das
   * `sceneIds` (substitui o alarme que estiver soando). Devolve quantos
   * jogadores receberam agora (0 = ninguém lá ainda; o alarme fica para quem
   * chegar), ou `null` com a sala fechada ou texto/cenas inválidos.
   */
  sceneAlarm(sceneIds: readonly string[], text: string): number | null
  /** Encerra o alarme: some da tela de quem o mostrava. Sala fechada: nada. */
  endAlarm(): void
  /** O alarme soando, para o painel; `null` sem alarme ou com a sala fechada. */
  activeAlarm(): { id: string; text: string; sceneIds: string[] } | null
  /** MODO BATALHA: uma cena entrou ou saiu da batalha: snapshot na hora, com o `batalha` novo. */
  notifyBatalhaChanged(): void
  /**
   * MODO BATALHA: a abertura da batalha (`batalha.iniciada`) aos jogadores
   * conectados da cena `sceneKey` e à tela da mesa que a mostra, uma vez.
   * `transicao` e `texto` opcionais; campo que o jogador recusaria derruba o
   * aviso inteiro (mesmo parser dele). Sala fechada: nada.
   */
  anunciarBatalha(anuncio: { sceneKey: string; transicao?: string; texto?: string }): void
  /** O mestre trocou Dia/Tarde/Noite: snapshot na hora, com o período (e a visão da noite) novos. */
  notifyPeriodoChanged(): void
  /**
   * TELA DA MESA: a cena que a TV mostra (`tableSceneKey`), ou `null` para ela
   * esperar. Snapshot imediato. Sala fechada: nada.
   */
  setTableScene(key: string | null): void
  /** TELA DA MESA: a chave do link da TV desta sala; `null` com a sala fechada. */
  tableKey(): string | null
  /**
   * "Dispensar" do card de quem foi embora: o card sai. `false` com a sala
   * fechada, jogador conectado (esse é o Expulsar) ou desconhecido.
   */
  dismissPlayer(playerId: string): boolean
  /**
   * "Passar fichas e mapa a…" do card de quem foi embora: o card sai, como no
   * Dispensar, e as fichas dele (a guardada inclusive, de volta ao mapa) e o
   * que ele explorou passam a `heirId` (`HostSession.handOverPlayer`). Aviso
   * ao mestre com o que passou. `false` com a sala fechada, jogador conectado
   * (esse é o Expulsar), desconhecido, ou `heirId` inválido.
   */
  handOverPlayer(playerId: string, heirId: string): boolean
  /**
   * DADO ROLADO NA SALA pelo mestre: o host rola; aberta, a mesa inteira
   * recebe; `hidden`, só a tela do mestre (`onDiceRoll`). `null` com a sala fechada.
   */
  rollDice(request: DiceRequest, hidden: boolean): HostDiceRoll | null
  /**
   * CHAT: o mestre fala no Global; a mesa inteira (quem tem ficha) recebe e a
   * tela dele relê por `onMasterChatChange`. `false` com a sala fechada ou
   * texto vazio/longo demais.
   */
  masterChatSend(text: string): boolean
  /**
   * CHAT: o mestre apaga a linha `id` do Global (`sceneKey` `null`) ou da
   * cena: some da tela de todos e do disco (`deleteChat`). `false` com a sala
   * fechada ou a linha já fora.
   */
  masterChatDelete(sceneKey: string | null, id: string): boolean
  /**
   * "Visto por" do painel da ficha: nomes dos jogadores conectados cuja tela
   * (o último recorte que SAIU, `playerScreen`) tem a ficha `tokenId` do mapa
   * aberto no editor, na ordem de entrada na sala. É a mesma regra do recorte
   * por construção — névoa, parede, zona oculta, teto, cena de cada um.
   * `null` = não se aplica: sala fechada ou ficha com dono (o dono sempre a vê).
   * Muda junto com as telas: observe com `watchPlayerScreens`.
   */
  tokenSeenBy(tokenId: string): string[] | null
}

export const BROADCAST_THROTTLE_MS = 50

/**
 * Erros no `join` que derrubam a conexão depois de responder. O Rust só solta
 * a vaga de jogador (`MAX_PLAYERS`) quando o socket fecha: a TV recusada por
 * `table_full` ou sem a chave certa seguraria a vaga enquanto a página ficasse
 * aberta, mandando ping. `bad_code` também: o código errado de verdade o Rust
 * já barra antes; esta recusa é a defesa da sessão, e a vaga volta.
 */
const KICK_ON_JOIN_ERROR: ReadonlySet<HostErrorReason> = new Set<HostErrorReason>(['invalid_message', 'bad_code', 'table_full', 'bad_table_key', 'account_required'])

/**
 * CONTAS: com o que o `join` pede para entrar — o aparelho lembrado, o PIN (e
 * o rótulo do aparelho novo) ou o bilhete do Lobby ("Entrar na mesa agora").
 */
type AccountCredential = { kind: 'device'; device: string } | { kind: 'pin'; pin: string; deviceLabel: string } | { kind: 'ticket'; ticket: string }

/** `null` = `join` só pelo nome (ou resume), sem conta. */
function accountCredentialOf(msg: JoinMessage): AccountCredential | null {
  if (msg.ticket !== undefined) return { kind: 'ticket', ticket: msg.ticket }
  if (msg.device !== undefined) return { kind: 'device', device: msg.device }
  if (msg.pin === undefined) return null
  // Sem rótulo é caso de verdade (jogador antigo): a lista do mestre mostra "Aparelho".
  return { kind: 'pin', pin: msg.pin, deviceLabel: msg.deviceLabel ?? '' }
}

/** O segredo do aparelho não foi gravado: a pessoa entrou, só vai digitar o PIN de novo da próxima vez. */
export function accountDeviceFailedText(nome: string): string {
  return `${nome} entrou, mas não deu para lembrar o aparelho: da próxima vez, o PIN de novo.`
}

/** CONTAS: "Ana entrou com a conta", e as fichas que ela recebeu (dos personagens dados à conta). */
export function accountJoinText(nome: string, tokenNames: readonly string[]): string {
  return tokenNames.length === 0 ? `${nome} entrou com a conta.` : `${nome} entrou com a conta e recebeu ${tokenNames.join(', ')}.`
}

/** MUNDO DO LIVRO: "beto entrou com Bruno Ferrolho" — os tokens das fichas ligadas ao nome que ele digitou. */
export function namedJoinText(nome: string, tokenNames: readonly string[]): string {
  return `${nome} entrou com ${tokenNames.join(', ')}.`
}

/** MUNDO DO LIVRO: o nome repetido — "Outro beto já está com a ficha de Bruno Ferrolho". */
export function namedTakenText(nome: string, tokenNames: readonly string[]): string {
  return `Outro ${nome} já está com a ficha de ${tokenNames.join(', ')}.`
}

/** D2: "Bruno entrou sem token neste mapa" — nada é criado sozinho; o mestre põe com "Pôr token". */
export function noTokenText(personagens: readonly PersonagemSemToken[]): string {
  return `${personagens.map((personagem) => personagem.nome).join(', ')} entrou sem token neste mapa.`
}

/** Espera depois da última mudança na lista da sala antes de juntar os nomes vistos (e talvez gravar). */
export const VISTOS_DEBOUNCE_MS = 2000

/**
 * O mapa explorado muda a cada passo de cada jogador, e gravá-lo é codificar
 * todas as memórias da mesa: grava uma vez, este tempo depois da primeira
 * mudança, e não a cada snapshot. Fechar a sala grava o que estiver pendente.
 */
export const EXPLORATION_SAVE_DELAY_MS = 1500

/** Folga do timer que fecha o cone do "Espiar": o prazo da sessão já venceu quando ele dispara. */
const PEEK_CLOSE_SLACK_MS = 50
/**
 * O aviso de jogador novo fica mais tempo que um info comum (4 s): o mestre
 * costuma estar desenhando no mapa, de olho no canvas e não no rail, e perder
 * este aviso é o jogador esperando sozinho numa tela parada.
 */
export const PLAYER_JOINED_TOAST_MS = 10_000
/**
 * "Guarda viu Ana" fica o dobro de um info comum: é o gancho da cena
 * furtiva, e o mestre precisa de tempo para largar o que desenha e narrar.
 */
export const GUARD_SIGHTING_TOAST_MS = 8_000
/**
 * A linha dos pedidos de porta da página de jogador de versão antiga (os três
 * botões de antes): o que o jogador tenta, depois do nome dele. O de hoje é o
 * `ask`, com o texto dele (`doorRequestLine`).
 */
const DOOR_REQUEST_VERB: Record<Exclude<DoorRequestHow, 'ask'>, string> = {
  knock: 'bate na porta',
  force: 'tenta forçar a porta',
  key: 'tenta usar uma chave na porta',
}

/** DAR ITEM: "Ana deu Faca a Bruno", "Ana pagou 3 moedas a Bruno", mais " em Mansão" quando a cena é de fundo. */
export function doacaoLine(doacao: Pick<Doacao, 'de' | 'para' | 'verbo' | 'oQue' | 'sceneName'>): string {
  const where = doacao.sceneName === undefined ? '' : ` em ${doacao.sceneName}`
  return `${doacao.de} ${doacao.verbo} ${doacao.oQue} a ${doacao.para}${where}`
}

/**
 * LOJA: "Ana quer Xarope (50 berries) em Botica" ou "(Grátis)", mais
 * ", Mercado" quando a banca está numa cena de fundo. Sem preço, sem parênteses.
 */
export function purchaseRequestLine(request: PurchaseRequest): string {
  const preco = request.preco.trim() === '' ? '' : ` (${request.preco.trim()})`
  const where = request.sceneName === undefined ? '' : `, ${request.sceneName}`
  return `${request.playerName} quer ${request.itemName}${preco} em ${request.pinLabel}${where}`
}

/**
 * MOEDAS E TROCA — a linha da Caixa do mestre sobre o que o jogador fez:
 * "Bruno aceitou a troca com Zulmira: deu Faca e 3 moedas por Xarope",
 * "Bruno contrapropõe a Zulmira: Vela e 1 moeda por Xarope".
 */
export function tradeUpdateLine(update: TradeUpdate): string {
  switch (update.kind) {
    case 'accepted':
      return `${update.playerName} aceitou a troca com ${update.de}: deu ${update.pedido} por ${update.oferta}`
    case 'refused':
      return `${update.playerName} recusou a troca com ${update.de}`
    case 'countered':
      return `${update.playerName} contrapropõe a ${update.de}: ${update.pedido} por ${update.oferta}`
    case 'failed':
      return `A troca de ${update.playerName} com ${update.de} não deu: faltou o que pagar`
  }
}

/** A linha da oferta aberta: "Oferta a Bruno (Zulmira): Xarope por Faca e 3 moedas". */
export function tradeOfferLine(playerName: string, de: string, oferta: string, pedido: string): string {
  return `Oferta a ${playerName} (${de}): ${oferta} por ${pedido}`
}

/** "Diego quer pegar Chave do Escudo", "Flecha (20)" na pilha, mais " em Mansão" quando o item está numa cena de fundo. */
export function itemRequestLine(request: ItemRequest): string {
  const where = request.sceneName === undefined ? '' : ` em ${request.sceneName}`
  const pilha = request.quantidade === undefined ? '' : ` (${request.quantidade})`
  return `${request.playerName} quer pegar ${request.itemName}${pilha}${where}`
}

/**
 * TROCA COM NPC (N1, 02/12): "Bia (Lara) quer dar Barra de Ouro ×2 a Hector 2", "… quer pagar 3 moedas a …",
 * mais " em Porto" quando é numa cena de fundo. Os nomes de verdade do mapa do mestre: quem joga, a ficha que dá
 * e o NPC (a cópia, "Hector 2").
 */
export function linhaDoPedidoAoNpc(pedido: PedidoAoNpc): string {
  const where = pedido.sceneName === undefined ? '' : ` em ${pedido.sceneName}`
  const quem = pedido.deNome === pedido.playerName ? pedido.playerName : `${pedido.playerName} (${pedido.deNome})`
  return `${quem} quer ${pedido.verbo} ${pedido.oQue} a ${pedido.paraNome}${where}`
}

/**
 * "Duda quer se esconder", mais " em Porto" quando a ficha está numa cena de
 * fundo. Ficha com outro nome (a segunda dela, o cavalo) diz qual: "Duda quer
 * esconder Cavalo".
 */
export function hideRequestLine(request: HideRequest): string {
  const where = request.sceneName === undefined ? '' : ` em ${request.sceneName}`
  const what = request.tokenName === '' || request.tokenName === request.playerName ? 'se esconder' : `esconder ${request.tokenName}`
  return `${request.playerName} quer ${what}${where}`
}

/**
 * A linha do pedido da porta trancada na caixa do mestre, mais " em Mansão"
 * quando a porta está numa cena de fundo. "Pedir ao mestre" (caça J3): sem
 * texto, "Ryoko quer abrir a porta"; com texto, "Ryoko, na porta trancada:
 * "bato três vezes"". Página antiga: "Ana tenta forçar a porta".
 */
export function doorRequestLine(request: DoorRequest): string {
  const where = request.sceneName === undefined ? '' : ` em ${request.sceneName}`
  if (request.how !== 'ask') return `${request.playerName} ${DOOR_REQUEST_VERB[request.how]}${where}`
  const quem = request.tokenName ?? request.playerName
  const texto = request.texto ?? ''
  return texto === '' ? `${quem} quer abrir a porta${where}` : `${quem}, na porta trancada${where}: "${texto}"`
}

/**
 * "Gina caiu" espera isto antes de sair. Wi-Fi que pisca volta antes (o
 * celular reconecta sozinho em ~1 s) e não vira aviso nenhum; quedas dentro
 * da mesma janela — o roteador que reinicia leva a mesa inteira — viram UM
 * aviso só.
 */
export const DROP_ANNOUNCE_DELAY_MS = 3_000
/**
 * Conexão sem NENHUMA mensagem há isto conta como caída. O Wi-Fi do celular
 * que some sem FIN deixa o socket "aberto" para o Rust por minutos; o cliente
 * manda `ping` a cada 2 s (`PING_INTERVAL_MS` do jogador), então seis segundos
 * são três pings perdidos — Wi-Fi ruim não vira queda falsa. Somado à
 * varredura e a `DROP_ANNOUNCE_DELAY_MS`, "Gina caiu" sai em até 10 s.
 */
export const HOST_STALE_AFTER_MS = 6_000
/**
 * O mesmo prazo para a conexão cuja aba avisou que está em segundo plano
 * (`ping` com `away: true`). Com a aba oculta há mais de 5 min o Chrome e o
 * Edge alinham os timers a 1 minuto: o ping de 2 s vira um por minuto, e com
 * 6 s de prazo o jogador que foi ler a ficha num PDF cairia e voltaria em
 * ciclo. Dois minutos e meio cobrem um despertar de minuto perdido; a aba
 * congelada de vez (economia de energia) ainda é dada como caída, uma vez só.
 */
export const HOST_AWAY_STALE_AFTER_MS = 150_000
/** De quanto em quanto tempo o host confere quem ficou mudo. */
export const LIVENESS_SWEEP_MS = 1_000
/**
 * EU É QUE TRAVEI (análise 18/11/2026, 2.2): a varredura que chega mais que
 * isto depois da anterior diz que o app do MESTRE ficou parado (disco, um
 * recorte pesado, o sistema segurando a janela). Bem abaixo de
 * `HOST_STALE_AFTER_MS`, para a guarda pegar a trava antes de alguém cair por ela.
 */
export const HOST_STALL_MS = 3 * LIVENESS_SWEEP_MS
/** "Diego abriu uma porta com Chave do Escudo", mais " em Mansão" quando a porta está numa cena de fundo. */
export function doorKeyLine(used: DoorKeyUse): string {
  const where = used.sceneName === undefined ? '' : ` em ${used.sceneName}`
  return `${used.playerName} abriu uma porta com ${used.itemName}${where}`
}

/** "Diego abriu Portão do cemitério com Chave do Escudo", mais " em Mansão" quando o pino está numa cena de fundo. */
export function pinKeyLine(used: PinKeyUse): string {
  const where = used.sceneName === undefined ? '' : ` em ${used.sceneName}`
  return `${used.playerName} abriu ${used.pinLabel} com ${used.itemName}${where}`
}

/** CONGELAR FICHA: "Pedido de Ana retirado: ficha congelada" — no lugar da linha que saiu da Caixa. */
export function frozenTravelLine(frozen: FrozenTravel): string {
  return `Pedido de ${frozen.playerName} retirado: ficha congelada`
}

const DEFAULT_VISION_RADIUS = 700
/** Quantos motivos do "Não, porque…" voltam prontos no próximo pedido. */
export const TRAVEL_DENY_RECENTS_MAX = 3
/** Id de conexão do Rust (hoje um contador decimal); o padrão aceita folga sem abrir para lixo. */
const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A conexão já entrou na sala: tela da mesa aceita ou jogador com assento. */
function entrouNaSala(room: HostSession, clientId: string): boolean {
  return room.isTable(clientId) || room.listPlayers().some((p) => p.clientId === clientId)
}

function parseClientId(value: unknown): string | null {
  return typeof value === 'string' && CLIENT_ID_PATTERN.test(value) ? value : null
}

function parseRoomInfo(value: unknown): RoomInfo | null {
  if (!isRecord(value)) return null
  const { code, urls, qrSvg } = value
  if (typeof code !== 'string' || typeof qrSvg !== 'string') return null
  if (!Array.isArray(urls) || !urls.every((u): u is string => typeof u === 'string')) return null
  return { code, urls, qrSvg }
}

/** Só `https://`: o link vai para a tela e para o QR; qualquer outra coisa é lixo. */
function parseTunnelLink(value: unknown): { url: string; qrSvg: string } | null {
  if (!isRecord(value)) return null
  const { url, qrSvg } = value
  if (typeof url !== 'string' || !url.startsWith('https://') || typeof qrSvg !== 'string') return null
  return { url, qrSvg }
}

type TunnelEvent =
  | { state: 'downloading'; progress: number }
  | { state: 'connecting' }
  | { state: 'ready'; url: string; qrSvg: string }
  | { state: 'closed'; reason: 'stopped' | 'exited' }
  | { state: 'error'; message: string }

function parseTunnelEvent(value: unknown): TunnelEvent | null {
  if (!isRecord(value)) return null
  switch (value.state) {
    case 'downloading': {
      const { progress } = value
      if (typeof progress !== 'number' || !Number.isFinite(progress)) return null
      return { state: 'downloading', progress: Math.min(1, Math.max(0, progress)) }
    }
    case 'connecting':
      return { state: 'connecting' }
    case 'ready': {
      const link = parseTunnelLink(value)
      return link === null ? null : { state: 'ready', ...link }
    }
    case 'closed':
      return value.reason === 'stopped' || value.reason === 'exited' ? { state: 'closed', reason: value.reason } : null
    case 'error':
      return typeof value.message === 'string' ? { state: 'error', message: value.message } : null
    default:
      return null
  }
}

/** "Gina caiu" / "Gina e Bruno caíram" / "Gina, Bruno e Ana caíram". */
function dropText(names: string[]): string {
  const last = names.at(-1)
  if (last === undefined) return ''
  if (names.length === 1) return `${last} caiu`
  return `${names.slice(0, -1).join(', ')} e ${last} caíram`
}

/** "Ana" / "Ana e Bruno" / "Ana, Bruno e Caio". */
function listaDeNomes(names: readonly string[]): string {
  const last = names.at(-1)
  if (last === undefined) return ''
  return names.length === 1 ? last : `${names.slice(0, -1).join(', ')} e ${last}`
}

/**
 * MINIGAME DE DANÇA: os avisos do mestre no desfecho. Bônus e consequência
 * "no próximo teste" o app não aplica sozinho (a rolagem não sabe de
 * atributo): o aviso diz para aplicar à mão. `semFicha`: quem ficou sem o
 * item porque a ficha dele não está numa cena aberta.
 */
export function linhasDoDesfechoDaDanca(sinal: DancaDesfechoSinal, semFicha: readonly string[] = []): string[] {
  const npc = sinal.npc.trim()
  const quem = npc === '' ? 'Dança' : `Dança de ${npc}`
  const todos = sinal.mesa.map((linha) => linha.nome)
  const naoPassaram = sinal.mesa.filter((linha) => !linha.passou).map((linha) => linha.nome)
  const linhas: string[] = []
  if (sinal.todosPassaram) {
    const onde = sinal.porta?.sceneName === undefined ? '' : ` em ${sinal.porta.sceneName}`
    linhas.push(`${quem}: todos passaram${sinal.porta === undefined ? '' : ` — a porta abriu${onde}`}`)
    if (sinal.premio.tipo === 'bonus') linhas.push(`Bônus para ${listaDeNomes(todos)}: ${sinal.premio.texto}. Aplique à mão no próximo teste.`)
  } else {
    linhas.push(`${quem}: ${listaDeNomes(naoPassaram)} não ${naoPassaram.length === 1 ? 'passou' : 'passaram'}`)
    if (sinal.consequencia.tipo === 'teste') linhas.push(`Consequência para ${listaDeNomes(naoPassaram)}: ${sinal.consequencia.texto}. Aplique à mão.`)
    if (sinal.consequencia.tipo === 'barulho') linhas.push('O barulho chamou atenção.')
  }
  if (semFicha.length > 0) linhas.push(`Não deu para entregar "${sinal.premio.texto}" a ${listaDeNomes(semFicha)}: a ficha não está numa cena aberta.`)
  return linhas
}

/** O aviso do mestre quando alguém responde ao teste secreto: quem, qual teste e o resultado. */
export function secretCheckAnswerText(playerName: string, label: string, result: number): string {
  return `${playerName} — ${label}: ${result}`
}

/**
 * ESCOLHER FICHAS NO PINO: " com Rufo" / " com Enzo e Rufo" quando o jogador
 * escolheu quais fichas passam — o mestre lê quem vai. Sem escolha, nada: a
 * linha do pedido fica a de sempre.
 */
function travelWithText(request: TravelRequest): string {
  const names = request.tokenNames ?? []
  const last = names.at(-1)
  if (last === undefined) return ''
  if (names.length === 1) return ` com ${last}`
  return ` com ${names.slice(0, -1).join(', ')} e ${last}`
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** CHAT SALVO: o disco recusou gravar (cheio, sem permissão). Uma vez por sala: o chat segue em memória. */
export const CHAT_SAVE_FAILED_TEXT = 'O chat não está sendo salvo no disco. A conversa continua, mas não volta quando a mesa online reabrir.'

/** CHAT SALVO: o histórico guardado não abriu. */
export const CHAT_LOAD_FAILED_TEXT = 'Não deu para ler o chat salvo desta mesa. A mesa online abriu sem o histórico.'

export function createHostBridge(deps: HostBridgeDeps): HostBridge {
  const now = deps.now ?? Date.now
  /** Todo aviso desta ponte sai por aqui: a pilha do editor ou a da Visão de jogador. */
  const toastSink: ToastSink = deps.toasts ?? PILHA_DO_EDITOR
  /**
   * LC-3c (fila nº 7c (d)): os avisos de quem entra, volta ou cai ("Ana entrou e está sem personagem. Abra o Grupo…")
   * duram `PLAYER_JOINED_TOAST_MS`; fechar a sala os dispensa (`stop`), senão o mestre lia "Abra o Grupo" sem mesa.
   */
  const joinToastIds = new Set<string>()
  const pushJoinToast = (text: string, extras?: Parameters<ToastSink['push']>[3]): string => {
    const id = toastSink.push('info', text, PLAYER_JOINED_TOAST_MS, extras)
    joinToastIds.add(id)
    return id
  }
  /**
   * L7g (fila nº 14d (a)): o "entrou e está sem personagem" de cada jogador (playerId → aviso). Ele pede "Abra o Grupo…
   * para atribuir um": quem já tem ficha (o mestre deu, ou ele pegou uma livre) não está mais sem, e o aviso sai.
   */
  const waitingJoinToasts = new Map<string, string>()
  const pruneWaitingJoinToasts = (players: readonly PlayerInfo[]) => {
    for (const [playerId, toastId] of waitingJoinToasts) {
      if (players.some((player) => player.playerId === playerId && player.status === 'waiting')) continue
      waitingJoinToasts.delete(playerId)
      toastSink.dismiss(toastId)
    }
  }
  const reportError = (context: string, error: unknown): void => {
    toastSink.push('error', `${context}: ${errorText(error)}`)
  }
  let session: HostSession | null = null
  let currentRoom: RoomInfo | null = null
  let unlisteners: UnlistenFn[] = []
  let pendingBroadcast: ReturnType<typeof setTimeout> | null = null
  // BROADCAST EM PARTES (caça 12/11, O1): conexões cuja tela o passo de um colega adiou, e a tarefa que manda a próxima.
  const telasAdiadas = new Set<string>()
  let proximaTelaAdiada: ReturnType<typeof setTimeout> | null = null
  let pendingExplorationSave: ReturnType<typeof setTimeout> | null = null
  let pendingMyNotesSave: ReturnType<typeof setTimeout> | null = null
  /** Despertador do prazo do ajudante contratado mais próximo (`armLoanTimer`). */
  let loanTimer: ReturnType<typeof setTimeout> | null = null
  let pendingStart: Promise<RoomInfo> | null = null
  let lastPlayersKey = '[]'
  let lastPinAudiencesKey = '{}'
  let lastTableScreens = 0
  let lastPinCluesKey = '{}'
  let lastSecretRevealsKey = '{}'
  let lastSecretChecksKey = '[]'
  let lastDancaKey = 'null'
  let lastFogoKey = 'null'
  let lastBolhaKey = 'null'
  /** FOGO: o repasse das entradas a cada `FOGO_REPASSE_MS`, com a sala aberta. */
  let repasseDoFogo: ReturnType<typeof setInterval> | null = null
  let lastAlavancaKey = 'null'
  /**
   * ALAVANCA: o relógio da rodada a cada `ALAVANCA_REPASSE_MS`, SÓ enquanto
   * uma rodada corre (contagem ou girando): parado, não custa nada à sala (um
   * relógio de 50 ms sempre ligado triplicava o custo de um dia de relógio falso
   * nos testes da ponte, medido em 20/11/2026).
   */
  let repasseDaAlavanca: ReturnType<typeof setInterval> | null = null
  let lastPescaKey = '[]'
  let lastPuzzlesKey = '[]'
  let lastTiroKey = '[]'
  let lastJogosDeMesaKey = JSON.stringify(SEM_JOGOS_DE_MESA)
  let tunnelState: TunnelState = TUNNEL_IDLE
  let lastTunnelKey = JSON.stringify(TUNNEL_IDLE)
  let pendingTunnel: Promise<void> | null = null
  let tunnelAttemptSeq = 0
  /** Tentativa de `startTunnel` em curso; `null` depois de encerrar, fechar a sala ou terminar. */
  let activeTunnelAttempt: number | null = null
  /** Pontos do laser à espera da janela de envio. */
  let laserBuffer: RegionPoint[] = []
  let laserTimer: ReturnType<typeof setTimeout> | null = null
  /** Houve envio desde o último `off`: sem isso cada tecla solta viraria um `off` à toa. */
  let laserSent = false
  /** Aviso do mestre de cada pedido de passagem ainda na tela: `requestId` -> id do toast. */
  const travelToasts = new Map<string, string>()
  /**
   * Os últimos motivos do "Não, porque…", o mais novo primeiro, sem repetir.
   * Vivem só na ponte (fechar o app esquece): é atalho de digitação do mestre.
   */
  let travelDenyRecents: string[] = []
  /** Linha de cada pedido de porta trancada ainda na tela: `requestId` -> id do toast. */
  const doorRequestToasts = new Map<string, string>()
  /** Linha de cada pedido de esconder-se ainda na tela: `requestId` -> id do toast. */
  const hideToasts = new Map<string, string>()
  /** Linha de cada pedido de item ainda na tela: `requestId` -> id do toast. */
  const itemToasts = new Map<string, string>()
  // N1 da troca com NPC: requestId do pedido ao NPC → id do aviso na caixa "Pedidos".
  const pedidoAoNpcToasts = new Map<string, string>()
  /** LOJA: linha de cada "Quero" ainda na tela: `requestId` -> id do toast. */
  const purchaseToasts = new Map<string, string>()
  /** MOEDAS E TROCA: a linha de cada oferta aberta (esperando o jogador ou a contraproposta): `offerId` -> id do toast. */
  const tradeToasts = new Map<string, string>()
  /** CORREIO: aviso do mestre de cada bilhete que ainda espera: `letterId` -> id do toast. */
  const letterToasts = new Map<string, string>()
  /**
   * CABINE DE TRANSPORTE: pedidos de quem embarcou numa cabine. Quando o
   * pedido morre (Não, revalidação recusada, jogador saiu), a parada deixa de
   * estar "ocupada": quem está nela precisa de um recorte novo.
   */
  const travelsComCabine = new Set<string>()
  /** Libera a cabine do pedido `requestId`, se era de embarque: novo recorte para quem está na parada. */
  const releaseCabine = (requestId: string) => {
    if (travelsComCabine.delete(requestId)) scheduleBroadcast()
  }
  /** "Fulano entrou em X": um cartão por cena de destino (`net/avisoDeChegada.ts`). */
  const announceArrival = createArrivalAnnouncer(deps.onGoToScene, CHEGADA_TOAST_MS, toastSink)
  /** Prazo de cada "Espiar" aceito: no fim, o snapshot que fecha o cone. Fechar a sala cancela. */
  const peekTimers = new Set<ReturnType<typeof setTimeout>>()
  /** Aviso de cada pedido de ação sobre ficha ainda na Caixa: `requestId` -> id do toast. */
  const actionToasts = new Map<string, string>()
  /**
   * VOLTO JÁ: aviso "o Deixar ir espera a volta" de cada pedido segurado,
   * `requestId` -> id do toast. Sai quando a pergunta volta ou o pedido morre.
   */
  const heldToasts = new Map<string, string>()
  /** Aviso de cada disputa na porta (ferrolho) ainda na Caixa: `requestId` -> id do toast. */
  const disputeToasts = new Map<string, string>()
  /** O que cada conexão está vendo, anotado do que sai em `dispatch` (é daqui que o "Visto por" lê). */
  const screens = createPlayerScreens()
  const screenWatchers = new Set<() => void>()
  const notifyScreens = () => {
    for (const watcher of screenWatchers) watcher()
  }
  /** CARAVANA: oferta "Desembarcar" na tela, por cena de mapa-mundi: o pino onde ela parou e o id do toast. */
  const caravanToasts = new Map<string, { pinId: string; toastId: string }>()
  /** OLHOS DO GUARDA: pares (cena, guarda, ficha) no olhar no último snapshot — aviso só na entrada. */
  let guardSeen: ReadonlySet<string> = new Set()
  /** Linha de cada chamado aberto na caixa "Chamados": `callId` -> id do toast. */
  const callToasts = new Map<string, string>()
  /** Linha da Caixa de cada ação no ponto ainda sem resposta: `requestId` -> id do toast. */
  const pointActionToasts = new Map<string, string>()
  /** Linha da Caixa de cada pedido de ficha de quem chegou: `requestId` -> id do toast. */
  const seatClaimToasts = new Map<string, string>()
  /** Diário de viagens desta sala, a mais nova em cima. Nunca sai pelo `net_send`. */
  let travelLog: TravelLogEntry[] = []
  let travelSeq = 0
  /** Quedas ainda não avisadas, na ordem em que aconteceram: `playerId` -> nome. */
  const pendingDrops = new Map<string, string>()
  let dropTimer: ReturnType<typeof setTimeout> | null = null
  /** Aviso "caiu" na tela de cada jogador já avisado: `playerId` -> id do toast. */
  const dropToasts = new Map<string, string>()
  /** Hora (relógio do mestre) da última mensagem de cada conexão: `clientId` -> ms. Nunca sai pela rede. */
  const lastHeard = new Map<string, number>()
  /** Conexões cuja aba está em segundo plano (último ping com `away: true`). Nunca sai pela rede. */
  const awayClients = new Set<string>()
  /** PACOTE COMPRIMIDO: conexões que declararam `accept: ['gzip']` no `join`. Nunca sai pela rede. */
  const gzipClients = new Set<string>()
  /** SONS AO VIVO: os loops tocando, por instância. O loop é estado: quem entra, volta ou chega à cena recebe. */
  const loopsAoVivo = new Map<string, LoopAoVivo>()
  /** SONS AO VIVO: efeitos curtos recentes, por instância, e a quem foram (no máximo `EFEITOS_AO_VIVO_LEMBRADOS`). */
  const efeitosAoVivo = new Map<string, Set<string>>()
  /** SONS AO VIVO: por instância, as conexões que contaram (`som.falhou`) que o toque não soou. */
  const falhasDosSons = new Map<string, Set<string>>()
  /** SONS AO VIVO: a janela do teto de `som.falhou` de cada conexão. Sai ao cair. */
  const janelasDeFalhaDeSom = new Map<string, { inicio: number; contagem: number }>()
  /** LARGADA COMBINADA: as aberturas de batalha esperando as telas ficarem prontas, por número do preparo. */
  const largadasEmCurso = new Map<number, Combinado>()
  let proximoPreparo = 1
  /** CUTSCENE EM VÍDEO: a exibição aberta (uma por vez), com as telas que a recebem. */
  let exibicaoDeVideo: {
    numero: number
    cutscene: CutsceneParaTocar
    combinado: CombinadoSemPrazo
    largou: boolean
    /** Alguma tela chegou ao fim: a exibição conta como feita (e a Galeria pode receber o vídeo). */
    alguemTerminou: boolean
    /** O mestre já ouviu, nesta exibição, que o vídeo não tocou numa tela (um aviso por exibição). */
    avisouFalha: boolean
    telas: Map<string, TelaDaExibicao>
  } | null = null
  let proximaExibicao = 1
  let tirarRegistroDaCutscene: (() => void) | null = null
  /** MODO TREINO: a ponte da Visão de jogador escreve a exibição à parte e não marca a cutscene como exibida. */
  const lugarDaCutscene: LugarDaCutscene = deps.lugarDaCutscene ?? 'sala'
  /**
   * AQUECER PELA INTENÇÃO: a abertura que esta sala tocou por último (quem chega depois a aquece
   * para a próxima batalha), a que já foi avisada e a quem. Trocou a abertura, todos são avisados de novo.
   */
  let ultimaAberturaAnunciada: string | null = null
  let aberturaAvisada: string | null = null
  const avisadosDaAbertura = new Set<string>()
  /**
   * SONS AO VIVO: por conexão, os áudios que esta sala mandou a ELA (tocar ou
   * pré-carregar): o que a F5 pode servir por `/sons/<id>` a quem pedir. Sai ao cair.
   */
  const midiasLiberadas = new Map<string, Set<string>>()
  /** SONS AO VIVO: a pré-carga de agora; `null` = nenhuma (a F5 chama com a audiência do seletor). */
  let preCargaAoVivo: PreCargaAoVivo | null = null
  /** Tira o registro desta ponte da aba Sons; `null` = não registrada (sala fechada ou Visão de jogador). */
  let tirarRegistroDosSons: (() => void) | null = null
  /**
   * SONS AO VIVO: a sala manda som. Cai ANTES de o `stop()` esperar o
   * `room.closed` sair: nessa espera a sessão ainda vive, e um loop mandado
   * ali chegaria depois do aviso de sala fechada, eterno no jogador.
   */
  let salaDosSonsAberta = false
  /** CONTAS: conexões com a entrada com conta sendo conferida — uma por conexão. Sai ao cair. */
  const accountJoinsInFlight = new Set<string>()
  let livenessTimer: ReturnType<typeof setInterval> | null = null
  /** Hora da última `sweepSilent`; `null` = a varredura ainda não rodou desde que ligou (EU É QUE TRAVEI). */
  let lastSweepAt: number | null = null
  /** Pergunta "Ana voltou?" de quem entrou agora: `playerId` dele -> id do toast. */
  const returnToasts = new Map<string, string>()
  /**
   * Fichas guardadas ("Guardar ficha") de quem foi embora, cópia inteira e a
   * cena de onde saíram (`null` = mapa solto): `playerId` -> fichas. Só do
   * mestre; nunca sai pelo `net_send`.
   */
  const storedTokens = new Map<string, StoredToken[]>()

  /** Os ids das fichas guardadas, por dono: na mesa gravada continuam dele. */
  const heldTokenIds = (): HeldTokens => new Map([...storedTokens].map(([playerId, stored]) => [playerId, stored.map(({ token }) => token.id)]))
  /** Último aviso de porta de cada jogador: `playerId` -> id do toast. */
  const doorToasts = new Map<string, string>()

  /** O mundo que a sessão serve agora: a aventura, ou só o mapa aberto. */
  const world = (): HostWorld => deps.getWorld?.() ?? singleSceneWorld(deps.getMap())
  /** O mesmo relógio da sessão (que ganha `deps.now` também): a idade do pedido é a diferença entre os dois. */
  const clock = deps.now ?? Date.now

  const setTravelLog = (next: TravelLogEntry[]) => {
    if (next === travelLog || (next.length === 0 && travelLog.length === 0)) return
    travelLog = next
    deps.onTravelLogChange?.(travelLog)
  }

  /**
   * Move a ficha pela store e, se moveu, anota a viagem. A linha é lida do
   * mundo ANTES de mover: depois, a casa de partida já não está lá.
   */
  const moveAndLog = (transfer: AppliedTransfer): boolean => {
    travelSeq += 1
    const entry = travelLogEntry(transfer, world(), now(), `viagem-${travelSeq}`)
    const moved = applyTransferAlong(transfer)
    if (moved && entry !== null) setTravelLog(addTravel(travelLog, entry))
    return moved
  }

  /**
   * Devolve a ficha `tokenId` do jogador à casa `back` (`hostSession.returnPlayer`)
   * e tira a linha `entryId` do diário (`null` = nenhuma). A volta é a
   * correção de um engano, não viagem nova: não entra no diário.
   */
  const returnAlong = (playerId: string, tokenId: string, back: { sceneId: string; x: number; y: number; size?: number }, entryId: string | null): boolean => {
    if (session === null) return false
    const result = session.returnPlayer(playerId, tokenId, back, world())
    const transfer = result.applyTransfer
    const moved = transfer !== undefined && applyTransferAlong(transfer)
    // O pedido de passagem que ele tinha morreu na sessão: o aviso do mestre sai junto.
    pruneTravelToasts()
    if (!moved) {
      notifyPlayersIfChanged()
      return false
    }
    if (entryId !== null) setTravelLog(withoutTravel(travelLog, entryId))
    // Mesma ordem do "Mandar para…": ficha movida, `scene.changed`, e o snapshot da cena de volta.
    void dispatch(result)
    broadcastNow()
    notifyPlayersIfChanged()
    return true
  }

  const sendLaser = (message: LaserMessage) => {
    if (session === null) return
    // Só quem está na cena aberta: o mestre aponta no mapa que ele está vendo.
    void dispatch(session.laser(message, world()))
  }

  /** Throttle com borda de entrada: o primeiro ponto sai na hora, os seguintes esperam a janela e vão juntos. */
  const armLaserTimer = () => {
    laserTimer = setTimeout(() => {
      laserTimer = null
      if (laserBuffer.length === 0) return
      const points = laserBuffer
      laserBuffer = []
      sendLaser({ type: 'laser', points })
      armLaserTimer()
    }, LASER_SEND_INTERVAL_MS)
  }

  const resetLaser = () => {
    if (laserTimer !== null) clearTimeout(laserTimer)
    laserTimer = null
    laserBuffer = []
    laserSent = false
  }

  const setTunnel = (next: TunnelState) => {
    tunnelState = next
    const key = JSON.stringify(next)
    if (key === lastTunnelKey) return
    lastTunnelKey = key
    deps.onTunnelChange?.(next)
  }

  const onTunnel = (event: { payload: unknown }) => {
    if (session === null) return
    const parsed = parseTunnelEvent(event.payload)
    if (parsed === null) return
    const starting = activeTunnelAttempt !== null
    const wasReady = tunnelState.kind === 'ready'
    switch (parsed.state) {
      case 'downloading':
        // Progresso atrasado depois de "Encerrar" não pode ressuscitar o estado.
        if (starting) setTunnel({ kind: 'downloading', progress: parsed.progress })
        return
      case 'connecting':
        if (starting) setTunnel({ kind: 'connecting' })
        return
      case 'ready':
        if (starting || wasReady) setTunnel({ kind: 'ready', url: parsed.url, qrSvg: parsed.qrSvg })
        return
      case 'error':
        if (!starting && !wasReady) return
        setTunnel({ kind: 'error', message: parsed.message })
        // Durante o start o toast sai da rejeição do invoke; aqui só o túnel que caiu depois de pronto.
        if (!starting) reportError('O link público caiu', parsed.message)
        return
      case 'closed':
        setTunnel(TUNNEL_IDLE)
        if (parsed.reason === 'exited' && wasReady) toastSink.push('error', 'O link público caiu: o cloudflared encerrou')
        return
    }
  }

  const runTunnel = async (attempt: number): Promise<void> => {
    try {
      const link = parseTunnelLink(await deps.invoke('net_start_tunnel'))
      if (attempt !== activeTunnelAttempt) return
      if (link === null) throw new Error('resposta inválida de net_start_tunnel')
      setTunnel({ kind: 'ready', ...link })
    } catch (error) {
      // Rejeição de tentativa já encerrada (ou sala fechada) é esperada, não é falha.
      if (attempt !== activeTunnelAttempt) return
      setTunnel({ kind: 'error', message: errorText(error) })
      reportError('Não foi possível tornar a mesa online pública', error)
    } finally {
      if (attempt === activeTunnelAttempt) activeTunnelAttempt = null
    }
  }

  const resetTunnel = () => {
    activeTunnelAttempt = null
    pendingTunnel = null
    setTunnel(TUNNEL_IDLE)
  }

  /**
   * Companheiros na tela de cada jogador. Chamado a cada evento que pode mudar
   * quem está onde (entrar, cair, viajar, ser levado, ganhar ficha, mapa novo):
   * a sessão só devolve quem teve a lista mudada, então chamar a mais não
   * inunda o socket.
   */
  const sendPartyIfChanged = () => {
    if (session === null) return
    void dispatch(session.partyUpdates(world()))
    // Os mesmos eventos mudam as fichas livres de quem está sem personagem
    // (alguém ganhou ficha, o mestre marcou "Ficha de jogador"): mesma regra do "só se mudou".
    void dispatch(session.seatOptionsUpdates(world()))
  }

  /** A lista da sessão com o que só a ponte sabe: as fichas guardadas de cada um. */
  const playerList = (): PlayerInfo[] => {
    if (session === null) return []
    return session.listPlayers(world()).map((player) => {
      const stored = storedTokens.get(player.playerId)
      return stored === undefined ? player : { ...player, storedTokenNames: stored.map(({ token }) => token.name) }
    })
  }

  const notifyPlayersIfChanged = () => {
    const screens = session?.tableScreens() ?? 0
    if (screens !== lastTableScreens) {
      lastTableScreens = screens
      deps.onTableScreensChange?.(screens)
    }
    sendPartyIfChanged()
    // SONS AO VIVO: antes do "nada mudou na lista" — a TV que entra não muda a lista de jogadores.
    reconciliarSons()
    // AQUECER PELA INTENÇÃO: quem acabou de entrar (jogador ou TV) recebe a abertura a aquecer.
    reconciliarAquecimento()
    // CUTSCENE EM VÍDEO: quem acabou de entrar (jogador ou TV) recebe o vídeo da exibição aberta.
    reconciliarCutsceneDeVideo()
    const list = playerList()
    pruneWaitingJoinToasts(list)
    const key = JSON.stringify(list)
    if (key === lastPlayersKey) return
    lastPlayersKey = key
    deps.onPlayersChange?.(list)
    registrarNomesVistos(list.map((player) => player.name))
    saveTableNow()
    // Ganhar ou perder assento muda quem vai no explorado gravado.
    scheduleExplorationSave()
  }

  const saveExplorationNow = () => {
    if (session === null || currentRoom === null || deps.saveExploration === undefined) return
    // Mesa sem assento nenhum (sala recém-aberta, "Mesa nova" antes de alguém
    // ganhar ficha): não há de quem gravar, e gravar vazio apagaria o explorado
    // que a mesa guardada ainda pode retomar.
    const held = heldTokenIds()
    if (session.savedSeats(held).length === 0) return
    deps.saveExploration({ version: SAVED_EXPLORATION_VERSION, seats: session.savedExploration(held) })
  }

  /** Grava o explorado uma vez, `EXPLORATION_SAVE_DELAY_MS` depois da primeira mudança pendente. */
  const scheduleExplorationSave = () => {
    if (session === null || deps.saveExploration === undefined || pendingExplorationSave !== null) return
    pendingExplorationSave = setTimeout(() => {
      pendingExplorationSave = null
      saveExplorationNow()
    }, EXPLORATION_SAVE_DELAY_MS)
  }

  /** Fechar a sala: o último passo de cada um não pode se perder no timer. */
  const flushExplorationSave = () => {
    if (pendingExplorationSave === null) return
    clearTimeout(pendingExplorationSave)
    pendingExplorationSave = null
    saveExplorationNow()
  }

  const saveMyNotesNow = () => {
    if (session === null || deps.saveMyNotes === undefined) return
    deps.saveMyNotes({ version: SAVED_MY_NOTES_VERSION, seats: session.savedMyNotes() })
  }

  /**
   * MINHAS NOTAS: grava uma vez, `EXPLORATION_SAVE_DELAY_MS` depois da primeira
   * mudança pendente — quem apaga cinco notas seguidas não regrava o disco cinco vezes.
   */
  const scheduleMyNotesSave = () => {
    if (session === null || deps.saveMyNotes === undefined || pendingMyNotesSave !== null) return
    pendingMyNotesSave = setTimeout(() => {
      pendingMyNotesSave = null
      saveMyNotesNow()
    }, EXPLORATION_SAVE_DELAY_MS)
  }

  /** Fechar a sala: a última nota de cada um não pode se perder no timer. */
  const flushMyNotesSave = () => {
    if (pendingMyNotesSave === null) return
    clearTimeout(pendingMyNotesSave)
    pendingMyNotesSave = null
    saveMyNotesNow()
  }

  /**
   * O arquivo da mesa acompanha cada mudança de dono, raio ou cena (as mesmas
   * que mudam a lista de jogadores). Com a sala fechada não grava: fechar não
   * pode apagar a mesa que o mestre quer retomar.
   */
  const saveTableNow = () => {
    if (session === null || currentRoom === null || deps.saveTable === undefined) return
    deps.saveTable({ version: SAVED_TABLE_VERSION, code: currentRoom.code, seats: session.savedSeats(heldTokenIds()) })
  }

  const notifyPinAudiencesIfChanged = () => {
    const audiences = session?.pinAudiences() ?? {}
    const key = JSON.stringify(audiences)
    if (key === lastPinAudiencesKey) return
    lastPinAudiencesKey = key
    deps.onPinAudiencesChange?.(audiences)
  }

  let lastLeiturasKey = '{}'
  let lastDitasKey = '{}'
  const notifyPinCluesIfChanged = () => {
    // "!" CENÁRIO (P4): lendo/leu anda junto com o painel Pistas (as mesmas portas: o que sai e o que o jogador manda).
    const leituras = session?.leiturasDosCenarios() ?? {}
    const leiturasKey = JSON.stringify(leituras)
    if (leiturasKey !== lastLeiturasKey) {
      lastLeiturasKey = leiturasKey
      deps.onLeiturasDosCenariosChange?.(leituras)
    }
    const ditas = session?.falasDitas() ?? {}
    const ditasKey = JSON.stringify(ditas)
    if (ditasKey !== lastDitasKey) {
      lastDitasKey = ditasKey
      deps.onFalasDitasChange?.(ditas)
    }
    const clues = session?.pinClues() ?? {}
    const key = JSON.stringify(clues)
    if (key === lastPinCluesKey) return
    lastPinCluesKey = key
    deps.onPinCluesChange?.(clues)
  }

  const notifySecretRevealsIfChanged = () => {
    const reveals = session?.secretReveals() ?? {}
    const key = JSON.stringify(reveals)
    if (key === lastSecretRevealsKey) return
    lastSecretRevealsKey = key
    deps.onSecretRevealsChange?.(reveals)
  }

  /** CHAT: a tela do mestre relê os canais (a sessão só avisa quando um mudou). */
  const notifyMasterChat = () => {
    if (session !== null) deps.onMasterChatChange?.(session.masterChat(world()))
  }

  // CHAT SALVO: a recusa do disco já virou aviso nesta sala (um só, não um por fala).
  let chatSaveWarned = false
  /** Grava sem nunca derrubar o chat: erro, síncrono ou não, vira o aviso curto ao mestre. */
  const persistChat = (write: () => Promise<void> | undefined) => {
    const warn = () => {
      if (chatSaveWarned) return
      chatSaveWarned = true
      toastSink.push('error', CHAT_SAVE_FAILED_TEXT)
    }
    try {
      write()?.catch(warn)
    } catch {
      warn()
    }
  }
  /** A linha que acabou de entrar num canal vai para o fim do arquivo dele. */
  const persistChatLine = (result: HostResult) => {
    const appended = result.chatAppended
    if (appended !== undefined) persistChat(() => deps.appendChat?.(appended.sceneKey, appended.entry))
  }

  /** DANÇA: o painel do mestre só ouve quando algo mudou (o placar ao vivo muda a cada lote). */
  const notifyDancaIfChanged = () => {
    const danca = session === null ? null : session.danca()
    const key = JSON.stringify(danca)
    if (key === lastDancaKey) return
    lastDancaKey = key
    deps.onDancaChange?.(danca)
  }

  /** PESCA: o painel do mestre só ouve quando algo mudou (o medidor muda a cada `pesca.vivo`). */
  /** PUZZLES: quem está dentro de cada puzzle, só quando mudou (entrou, saiu, caiu, a tela fechou). */
  const notifyPuzzlesIfChanged = () => {
    const puzzles = session === null ? [] : session.puzzlesAoVivo()
    const key = JSON.stringify(puzzles)
    if (key === lastPuzzlesKey) return
    lastPuzzlesKey = key
    deps.onPuzzlesChange?.(puzzles)
  }

  const notifyPescaIfChanged = () => {
    const pescas = session === null ? [] : session.pesca()
    const key = JSON.stringify(pescas)
    if (key === lastPescaKey) return
    lastPescaKey = key
    deps.onPescaChange?.(pescas)
  }

  /**
   * FOGO: o painel do mestre só ouve quando algo mudou (as entradas não entram
   * no `aoVivo`: 10 por segundo não redesenham o painel). A primeira
   * divergência de hash e o desfecho viram aviso na tela do mestre.
   */
  const notifyFogoIfChanged = () => {
    const fogo = session === null ? null : session.fogo()
    const key = JSON.stringify(fogo)
    if (key === lastFogoKey) return
    const antes: unknown = JSON.parse(lastFogoKey)
    lastFogoKey = key
    const tinha = (campo: 'divergencia' | 'desfecho'): boolean => typeof antes === 'object' && antes !== null && Reflect.get(antes, campo) !== undefined && Reflect.get(antes, 'sessao') === fogo?.sessao
    if (fogo?.divergencia !== undefined && !tinha('divergencia')) {
      // Achada só no fim (os placares não bateram), o jogo já fechou sozinho: não há o que encerrar.
      const depois = fogo.fase === 'encerrada' ? 'O jogo foi encerrado sem prêmio.' : 'Encerre e chame de novo.'
      toastSink.push('error', `Fogo na Floresta: as partidas de ${fogo.divergencia.nomes.join(' e ')} ficaram diferentes (tique ${fogo.divergencia.tique}). ${depois}`)
    }
    if (fogo?.fase === 'fim' && !tinha('desfecho')) {
      const time = fogo.desfecho
      toastSink.push('info', time === undefined ? 'Fogo na Floresta: todos terminaram.' : time.vitoria ? `Fogo na Floresta: a equipe salvou a vila (${time.placar?.pontos ?? 0} pontos).` : 'Fogo na Floresta: a equipe não salvou a vila.')
    }
    deps.onFogoChange?.(fogo)
  }

  /** FOGO: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDoFogo = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyFogoIfChanged()
    return result
  }

  /**
   * BOLHA: o painel do mestre só ouve quando algo mudou. O desfecho vira
   * aviso na tela do mestre: quantos apagaram e os pontos da mesa.
   */
  const notifyBolhaIfChanged = () => {
    const bolha = session === null ? null : session.bolha()
    const key = JSON.stringify(bolha)
    if (key === lastBolhaKey) return
    const antes: unknown = JSON.parse(lastBolhaKey)
    lastBolhaKey = key
    const jaTinhaDesfecho = typeof antes === 'object' && antes !== null && Reflect.get(antes, 'desfecho') !== undefined && Reflect.get(antes, 'sessao') === bolha?.sessao
    if (bolha?.fase === 'fim' && bolha.desfecho !== undefined && !jaTinhaDesfecho) {
      toastSink.push('info', textoDoDesfechoDaBolha(bolha))
    }
    deps.onBolhaChange?.(bolha)
  }

  /** BOLHA: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDaBolha = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyBolhaIfChanged()
    notifyAlavancaIfChanged()
    return result
  }

  /** FOGO: o repasse do lockstep; sem nada na fila não sai mensagem nenhuma. */
  const repassarFogo = () => {
    if (session === null) return
    const result = session.repassarFogo()
    if (result.outbound.length > 0) void dispatch(result)
  }

  /** TIRO: o painel do mestre só ouve quando algo mudou (os pontos mudam a cada `tiro.vivo`). */
  const notifyTiroIfChanged = () => {
    const tiros = session === null ? [] : session.tiro()
    const key = JSON.stringify(tiros)
    if (key === lastTiroKey) return
    lastTiroKey = key
    deps.onTiroChange?.(tiros)
  }

  /** TIRO: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDoTiro = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyTiroIfChanged()
    return result
  }

  /** JOGOS DE MESA: a janela do mestre só ouve quando algo mudou (convite, aceite, lance, fim, queda). */
  const notifyJogosDeMesaIfChanged = () => {
    const jogos = session === null ? SEM_JOGOS_DE_MESA : session.jogosDeMesa()
    const key = JSON.stringify(jogos)
    if (key === lastJogosDeMesaKey) return
    lastJogosDeMesaKey = key
    deps.onJogosDeMesaChange?.(jogos)
  }

  /** JOGOS DE MESA: um comando do mestre — despacha, e a janela relê. `null` = sala fechada. */
  const comandoDaMesaDeJogo = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyJogosDeMesaIfChanged()
    return result
  }

  /** PESCA: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDaPesca = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyPescaIfChanged()
    notifyTiroIfChanged()
    return result
  }

  /** DANÇA: a ficha do jogador que recebe o item do prêmio — a primeira DELE (não emprestada) numa cena aberta. */
  const fichaDoPremio = (playerId: string): { token: Token; sceneId?: string } | null => {
    const player = session === null ? undefined : session.listPlayers().find((p) => p.playerId === playerId)
    if (player === undefined) return null
    const w = world()
    for (const tokenId of ownTokenIdsOf(player)) {
      for (const scene of [w.open, ...w.background]) {
        const token = scene.map.tokens.find((t) => t.id === tokenId)
        if (token === undefined) continue
        return scene === w.open || scene.sceneId === null ? { token } : { token, sceneId: scene.sceneId }
      }
    }
    return null
  }

  /**
   * DESFECHOS (desafios, 15/11/2026): o canal único do resultado de um jogo no
   * mapa do mestre (`minigames/desfecho.ts`). Só a porta tem aplicador hoje;
   * itens, dano e efeito ganham o seu na Fase C (baús e armadilhas) — até lá,
   * o prêmio da dança segue pela mochila logo abaixo.
   */
  const aplicadoresDeDesfecho: AplicadoresDeDesfecho = {
    'abrir porta': ({ wallId, sceneId }) => {
      if (deps.unlockAndOpenDoor !== undefined) deps.unlockAndOpenDoor(wallId, sceneId)
      else if (sceneId === undefined) deps.applyDoor(wallId, true)
      else deps.applyDoor(wallId, true, sceneId)
      return true
    },
    'dar itens': null,
    dano: null,
    efeito: null,
  }

  /**
   * BAÚ, CAIXA E BARRIL: a vitória no mapa do mestre. O jogador já recebeu o
   * desfecho no `outbound`; aqui o objeto abre (ou vira destroços), a ficha
   * ganha a pastilha e a mochila, a ficha de personagem a picada, e o mestre
   * lê o resultado ao vivo na página Jogos, com "Ver" no aviso.
   */
  const aplicarObjetoAberto = (aplicado: AppliedObjetoAberto) => {
    if (deps.applyObjetoAberto === undefined) return
    deps.applyObjetoAberto(aplicado)
    broadcastNow()
    const { registro } = aplicado
    useDesafiosStore.getState().registrarAbertura(registro)
    const detalhe = [registro.levou, registro.armadilha, ...registro.avisos].join(' ')
    toastSink.push('info', `${registro.titulo}. ${detalhe}`, OBJETO_ABERTO_TOAST_MS, {
      actions: [
        {
          label: 'Ver',
          run: () => {
            useDesafiosStore.getState().destacar(registro.propId)
            useDesafiosStore.getState().abrir(null)
            useLivroDoMestreStore.getState().abrirPagina('jogos')
          },
        },
      ],
    })
  }

  /**
   * PUZZLES: a ação no mapa do mestre, numa gravação só (progresso, porta,
   * mochilas, fichas). O broadcast logo atrás leva a todos a mochila nova e,
   * a quem está dentro, a vista nova (`syncPuzzles` da sessão). O mestre vê o
   * progresso ao vivo no painel do desafio; o aviso sai só no que pede
   * atenção (resolveu, errou, trocou, ou a peça que não voltou), com "Ver".
   */
  const aplicarPuzzle = (aplicado: AppliedPuzzle) => {
    if (deps.applyPuzzle === undefined) return
    deps.applyPuzzle(aplicado)
    broadcastNow()
    const aviso = aplicado.aviso
    if (aviso === undefined) return
    const tom = aviso.tipo === 'errou' || aviso.tipo === 'perdeu' ? 'error' : 'info'
    // FECHADURAS: o selo da porta não é desafio; o "Ver" abre a página Jogos na lista, onde fica o registro das tentativas.
    if (paredeDoSelo(aviso.desafioId) !== null) {
      toastSink.push(tom, `${aviso.titulo}. ${aviso.linhas.join(' ')}`, PUZZLE_TOAST_MS, {
        actions: [
          {
            label: 'Ver',
            run: () => {
              useDesafiosStore.getState().abrir(null)
              useLivroDoMestreStore.getState().abrirPagina('jogos')
            },
          },
        ],
      })
      return
    }
    toastSink.push(tom, `${aviso.titulo}. ${aviso.linhas.join(' ')}`, PUZZLE_TOAST_MS, {
      actions: [
        {
          label: 'Ver',
          run: () => {
            useDesafiosStore.getState().abrir(aviso.desafioId)
            useLivroDoMestreStore.getState().abrirPagina('jogos')
          },
        },
      ],
    })
  }

  /**
   * DOCUMENTOS: a leitura no mapa e nas fichas do mestre, numa gravação só. O
   * broadcast logo atrás leva a lista nova a quem leu e tira o papel pego do
   * mapa de todos. O mestre é avisado da primeira leitura de cada um, do papel
   * que saiu do mapa e da lista que não guardou, com "Ver" (página Documentos).
   */
  const aplicarDocumento = (aplicado: AppliedDocumento) => {
    if (deps.applyDocumento === undefined) return
    deps.applyDocumento(aplicado)
    broadcastNow()
    const aviso = aplicado.aviso
    if (aviso === undefined) return
    toastSink.push(aviso.tom, aviso.texto, DOCUMENTO_TOAST_MS, {
      actions: [
        {
          label: 'Ver',
          run: () => {
            useDocumentosDoMestreStore.getState().abrir(aviso.docId)
            useLivroDoMestreStore.getState().abrirPagina('documentos')
          },
        },
      ],
    })
  }

  /**
   * DANÇA: o desfecho no mapa do mestre. A dança é a chave: com todos
   * passando, a porta ligada é destrancada e aberta (a alavanca, ao contrário,
   * não mexe em trancada). O item vai para a mochila de cada um, fora do
   * desfazer como o "Pegar" — foi a mesa, não o mestre. Os jogadores já
   * receberam o resultado no `outbound`; o snapshot com a porta aberta vem atrás.
   */
  const aplicarDesfechoDaDanca = (sinal: DancaDesfechoSinal) => {
    const porta = sinal.porta
    if (porta !== undefined) aplicarDesfecho(aplicadoresDeDesfecho, { tipo: 'abrir porta', wallId: porta.wallId, sceneId: porta.sceneId })
    const semFicha: string[] = []
    for (const item of sinal.itens) {
      const alvo = fichaDoPremio(item.playerId)
      const change = alvo === null ? null : giveNewItemChange(alvo.token, item.texto, item.itemId)
      if (alvo === null || change === null || deps.applyItems === undefined) {
        semFicha.push(item.nome)
        continue
      }
      deps.applyItems(alvo.sceneId === undefined ? change : { ...change, sceneId: alvo.sceneId })
    }
    if (porta !== undefined || sinal.itens.length > semFicha.length) broadcastNow()
    for (const linha of linhasDoDesfechoDaDanca(sinal, semFicha)) toastSink.push('info', linha)
  }

  /**
   * ALAVANCA DA PONTE: o desfecho no mapa do mestre. Com a ponte baixada, a
   * porta ligada (congelada no convite) é destrancada e aberta, como na dança.
   * Os jogadores já receberam o `alavanca.fim`; o snapshot com a porta vem atrás.
   */
  const aplicarDesfechoDaAlavanca = (sinal: AlavancaDesfechoSinal) => {
    const porta = sinal.tipo === 'baixou' ? sinal.porta : undefined
    if (porta !== undefined) {
      aplicarDesfecho(aplicadoresDeDesfecho, { tipo: 'abrir porta', wallId: porta.wallId, sceneId: porta.sceneId })
      broadcastNow()
    }
    toastSink.push('info', sinal.texto)
  }

  /** ALAVANCA: o painel do mestre só ouve quando algo estrutural mudou (fase, quem gira); os números vêm de `vivoDaAlavanca`. */
  const notifyAlavancaIfChanged = () => {
    const alavanca = session === null ? null : session.alavanca()
    const correndo = alavanca?.fase === 'contagem' || alavanca?.fase === 'rodada'
    if (correndo && repasseDaAlavanca === null) repasseDaAlavanca = setInterval(repassarAlavanca, ALAVANCA_REPASSE_MS)
    else if (!correndo && repasseDaAlavanca !== null) {
      clearInterval(repasseDaAlavanca)
      repasseDaAlavanca = null
    }
    const key = JSON.stringify(alavanca)
    if (key === lastAlavancaKey) return
    lastAlavancaKey = key
    deps.onAlavancaChange?.(alavanca)
  }

  /** ALAVANCA: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDaAlavanca = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyAlavancaIfChanged()
    return result
  }

  /** ALAVANCA: o relógio da rodada (a cada `ALAVANCA_REPASSE_MS`); sem rodada não sai mensagem nenhuma. */
  const repassarAlavanca = () => {
    if (session === null) return
    const result = session.repassarAlavanca()
    if (result.outbound.length > 0) void dispatch(result)
    if (result.alavancaDesfecho !== undefined) aplicarDesfechoDaAlavanca(result.alavancaDesfecho)
    notifyAlavancaIfChanged()
  }

  /** DANÇA: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDaDanca = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyDancaIfChanged()
    notifyFogoIfChanged()
    notifyBolhaIfChanged()
    notifyAlavancaIfChanged()
    return result
  }

  const notifySecretChecksIfChanged = () => {
    const checks = session?.secretChecks() ?? []
    const key = JSON.stringify(checks)
    if (key === lastSecretChecksKey) return
    lastSecretChecksKey = key
    deps.onSecretChecksChange?.(checks)
  }

  /**
   * Um `net_send` por mensagem, na ordem. Para quem aceita gzip, a mensagem
   * grande vai comprimida (`pacoteComprimido.ts`) e as de trás esperam por
   * ela. Nunca rejeita: falha vira toast.
   *
   * No app (18/11/2026), TODA mensagem espera a anterior do mesmo jogador chegar ao servidor: sem isso o
   * `batalha.estado` passava na frente do mapa da entrada, a tela em espera o descartava e, depois do F5,
   * o jogador ficava sem a batalha até a vez andar.
   */
  const sendToClient = criarSaidaEmOrdem((clientId, carga, original) => {
    // A sessão de AGORA: a falha chega depois, talvez com a sala já fechada ou reaberta.
    const owner = session
    // SONS AO VIVO (F5): o áudio que ESTA mensagem entrega a ESTA conexão sai liberado no mesmo envio
    // (o servidor só serve `/sons/<id>` ao liberado). Sem áudio, sem o campo: o Rust de antes ignora.
    // Lido da mensagem original, não do envelope `{gz}`: o convite da dança (F5d) vai comprimido e libera a música.
    const liberar = midiasDaMensagem(original)
    return deps.invoke('net_send', liberar.length > 0 ? { clientId, msg: carga, liberar } : { clientId, msg: carga }).then(
      () => undefined,
      (error: unknown) => {
        // Tela que não chegou: o próximo broadcast manda a inteira, e não um
        // `patch` em cima de uma tela que o jogador não tem. O envelope gzip só
        // leva mensagem grande (a tela, na prática): perdido, vale o mesmo.
        const type: unknown = Reflect.get(carga, 'type')
        if (type === 'snapshot' || type === 'patch' || Reflect.has(carga, 'gz')) session?.forgetView(clientId)
        // A conexão segue aberta mas a mensagem se perdeu: sem isto o host
        // contaria o recorte como entregue e a tela do jogador ficaria velha
        // até a cena DELE mudar.
        if (owner !== null && owner === session) owner.sendFailed(clientId)
        // BATALHA: o recorte da ordem (ou os aliados, ou o `null` do fim) que se perdeu sai de novo no
        // próximo broadcast. Sem isto o host o contava como entregue, e o jogador ficava sem a batalha
        // (ou sem a caixa REAÇÃO do golpe) até ela mudar de novo.
        const tipoDaPerdida: unknown = Reflect.get(original, 'type')
        const eraDaBatalha = typeof tipoDaPerdida === 'string' && (tipoDaPerdida.startsWith('batalha.') || tipoDaPerdida.startsWith('batalhaDBT.'))
        if (eraDaBatalha && owner !== null && owner === session) owner.faixaDaBatalhaPerdida(clientId, 'incerta')
        reportError('Falha ao enviar para jogador', error)
      },
    )
  }, { sempreEmFila: deps.enviosEmFila ?? isTauri() })

  /** Envia tudo; a promise nunca rejeita — falha vira toast, nunca silêncio. */
  const dispatch = (result: HostResult): Promise<void> => {
    // O espelho anota o que SAI, na ordem em que sai: é o que o jogador recebe.
    let screensChanged = false
    for (const { clientId, msg } of result.outbound) {
      if (screens.record(clientId, msg)) screensChanged = true
      // BATALHA: a tela apaga a faixa da batalha ao ler o `scene.changed`. No atalho (pino na MESMA cena)
      // o recorte seguinte sai igual ao de antes e não era reenviado: o jogador ficava fora da batalha.
      if (msg.type === 'scene.changed') session?.faixaDaBatalhaPerdida(clientId, 'vazia')
    }
    if (screensChanged) notifyScreens()
    // Fase D do alcance: as miras dos jogadores (a mesma lista enquanto nada muda) vão ao chão do mestre.
    if (session !== null) useMiraNaMesa.getState().trocar(session.mirasDosJogadores())
    // Todo recorte e toda leitura passam por aqui: o painel Pistas acompanha
    // o que SAI (recebeu) e o que o jogador abriu (leu), sem esperar nada.
    notifyPinCluesIfChanged()
    const envios = result.outbound.map(({ clientId, msg }) => sendToClient(clientId, msg, gzipClients.has(clientId)))
    // E5b dos itens: a resposta da mochila (fora do `HostMessage`) vai na mesma fila da conexão, depois do resto.
    const daMochila = result.respostaDaMochila
    if (daMochila !== undefined) envios.push(sendToClient(daMochila.clientId, daMochila.msg, gzipClients.has(daMochila.clientId)))
    // N1 da troca com NPC: a resposta do pedido ao NPC (`protocoloDaTroca.ts`), no mesmo caminho.
    const daTroca = result.respostaDaTroca
    if (daTroca !== undefined) envios.push(sendToClient(daTroca.clientId, daTroca.msg, gzipClients.has(daTroca.clientId)))
    // Ficou da F3 dos itens: o "Dar a…"/"Pagar a…" que chegou cedo volta a quem pediu (`protocoloDoDevagar.ts`), que reenvia.
    const devagar = result.darDevagar
    if (devagar !== undefined) envios.push(sendToClient(devagar.clientId, devagar.msg, gzipClients.has(devagar.clientId)))
    // N2: "Hector 2 te entregou …" (`protocoloDaTroca.ts`), também fora do `HostMessage`.
    for (const entrega of result.avisosDaEntrega ?? []) envios.push(sendToClient(entrega.clientId, entrega.msg, gzipClients.has(entrega.clientId)))
    return Promise.all(envios).then(() => undefined)
  }

  /** A conexão acabou (caiu ou foi expulsa): a tela dela sai do espelho. */
  const forgetScreen = (clientId: string) => {
    if (screens.forget(clientId)) notifyScreens()
  }

  // ─── SONS AO VIVO (fatia F4; `docs/planos/sons-ao-vivo-2026-10-23.md`, seção 2) ───
  // Só mestre → jogador e TV. Toda mensagem passa pelo MESMO parser do jogador
  // antes de sair: o que ele recusaria não gasta socket. Nada do efeito além do
  // que soa (instância opaca, id do áudio, volume, loop) atravessa.

  /** As telas da mesa na sala: a sessão diz quem é TV (`isTable`), a ponte sabe quem está conectado. */
  const telasDaMesa = (): TelasDaMesa => {
    const room = session
    if (room === null) return { clientIds: [], cena: null }
    // Como no recorte da TV (`tableView`): a escolha que já não está no mundo deixa a tela esperando, sem som de cena.
    const escolha = room.tableScene()
    const mundo = world()
    const naMesa = escolha !== null && [mundo.open, ...mundo.background].some((cena) => tableSceneKey(cena) === escolha)
    return { clientIds: [...lastHeard.keys()].filter((clientId) => room.isTable(clientId)), cena: naMesa ? escolha : null }
  }

  /** Sem sala aberta para som (fechada, fechando, ou ainda abrindo): nada sai. */
  const somSemSala = (): boolean => session === null || !salaDosSonsAberta

  const ouvintesDoAlvo = (alvo: AlvoDosSons): string[] => (session === null ? [] : destinatarios(alvo, session.listPlayers(world()), telasDaMesa()))

  /** Só a quem ainda está conectado: mandar a conexão que caiu viraria o toast de falha de envio. */
  const enviarSom = (clientIds: Iterable<string>, msg: SomHostMessage): number => {
    const conectados = new Set(ouvintesDoAlvo({ tipo: 'todos' }))
    const outbound = [...clientIds].filter((clientId) => conectados.has(clientId)).map((clientId) => ({ clientId, msg }))
    if (outbound.length > 0) void dispatch({ outbound })
    return outbound.length
  }

  /** Quem chega com o loop tocando entra no ponto de agora (o jogador dá a volta pela duração). */
  const deslocamentoDoLoop = (loop: LoopAoVivo): number => Math.min(SOM_DESLOCAMENTO_MAX_S, Math.max(0, Math.round(now() - loop.inicioEmMs)) / 1000)

  const esquecerSom = (instancia: string) => {
    loopsAoVivo.delete(instancia)
    efeitosAoVivo.delete(instancia)
    falhasDosSons.delete(instancia)
  }

  const lembrarEfeitoCurto = (instancia: string, ouvintes: Set<string>) => {
    efeitosAoVivo.set(instancia, ouvintes)
    for (const antigo of efeitosAoVivo.keys()) {
      if (efeitosAoVivo.size <= EFEITOS_AO_VIVO_LEMBRADOS) break
      efeitosAoVivo.delete(antigo)
      falhasDosSons.delete(antigo)
    }
  }

  /** A cópia do alvo: a lista de escolhidos de quem chamou pode mudar depois, o loop não. */
  const copiaDoAlvo = (alvo: AlvoDosSons): AlvoDosSons => (alvo.tipo === 'escolhidos' ? { tipo: 'escolhidos', playerIds: [...alvo.playerIds] } : { ...alvo })

  /** Anota, por conexão, os áudios que saíram para ela. */
  /** O que a sala serve por `/sons/<id>` para esta fonte: o arquivo. O YouTube não passa pelo servidor (cada aparelho abre o player dele). */
  const midiasDaFonte = (fonte: FonteDeSomNaRede): string[] => (fonte.tipo === 'arquivo' ? [fonte.midia] : [])

  const liberarMidias = (clientIds: Iterable<string>, midias: readonly string[]) => {
    for (const clientId of clientIds) {
      const liberadas = midiasLiberadas.get(clientId) ?? new Set<string>()
      for (const midia of midias) liberadas.add(midia)
      midiasLiberadas.set(clientId, liberadas)
    }
  }

  /** A conexão acabou (caiu, ou a aba velha foi trocada pela nova): o que era dela nos sons sai junto. */
  const esquecerConexaoDosSons = (clientId: string) => {
    janelasDeFalhaDeSom.delete(clientId)
    midiasLiberadas.delete(clientId)
  }

  /** LARGADA COMBINADA: a conexão acabou, e ninguém espera por quem saiu. */
  const tirarDasLargadas = (clientId: string) => {
    for (const combinado of [...largadasEmCurso.values()]) combinado.saiu(clientId)
    avisadosDaAbertura.delete(clientId)
    tirarDaExibicaoDeVideo(clientId)
  }

  /**
   * AQUECER PELA INTENÇÃO (`transicoes/intencao.ts`): manda `cutscene.aquecer` com a abertura que
   * o mestre marcou (ou, sem marca, a última que esta sala tocou) a quem ainda não a recebeu:
   * todos, quando a abertura muda; depois, só quem entra. Chamada a cada evento que pode mudar
   * quem está na sala; sem abertura a aquecer, ou sem ninguém novo, não manda nada.
   */
  const reconciliarAquecimento = () => {
    const room = session
    const abertura = aberturaPretendida() ?? ultimaAberturaAnunciada
    if (room === null || abertura === null) return
    const msg = lerCutsceneAquecer({ type: 'cutscene.aquecer', abertura })
    if (msg === null) return
    if (abertura !== aberturaAvisada) {
      aberturaAvisada = abertura
      avisadosDaAbertura.clear()
    }
    const novos = destinatarios({ tipo: 'todos' }, room.listPlayers(world()), telasDaMesa()).filter((clientId) => !avisadosDaAbertura.has(clientId))
    if (novos.length === 0) return
    for (const clientId of novos) avisadosDaAbertura.add(clientId)
    void dispatch({ outbound: novos.map((clientId) => ({ clientId, msg })) })
  }

  /**
   * LARGADA COMBINADA (`transicoes/largada.ts`): espera as telas avisarem
   * `cutscene.pronta` e manda `cutscene.tocar` a todas de uma vez, na última
   * resposta ou no prazo. Aba de lado não desenha (o navegador segura os
   * quadros dela): não se espera por ela, mas a ordem vai, e ela entra no
   * ponto certo quando o jogador voltar.
   */
  const abrirLargadaDaAbertura = (preparo: number, clientIds: readonly string[]) => {
    let largou = false
    const combinado = combinarLargada({
      telas: clientIds.filter((clientId) => !awayClients.has(clientId)),
      aoLargar: () => {
        largou = true
        largadasEmCurso.delete(preparo)
        const room = session
        if (room === null) return
        const ordem: CutsceneTocarMessage = { type: 'cutscene.tocar', preparo }
        const naSala = clientIds.filter((clientId) => entrouNaSala(room, clientId))
        if (naSala.length > 0) void dispatch({ outbound: naSala.map((clientId) => ({ clientId, msg: ordem })) })
      },
    })
    // Sem tela a esperar, a largada já saiu ali em cima: nada a guardar.
    if (!largou) largadasEmCurso.set(preparo, combinado)
  }

  /** A sala fechou: quem esperava uma largada (a tela do mestre) segue sozinho. */
  const cancelarLargadas = () => {
    for (const combinado of [...largadasEmCurso.values()]) combinado.cancelar()
    largadasEmCurso.clear()
    // CUTSCENE EM VÍDEO: o `room.closed` já tira o vídeo da tela do jogador; aqui só a conta some.
    encerrarExibicaoDeVideo()
  }

  // ─── CUTSCENE EM VÍDEO (14/11/2026; `net/redeDaCutscene.ts`, `transicoes/largada.ts`) ───
  // Todas as telas da sala (jogadores e TV) baixam o vídeo inteiro de `/media/<id>`; ele só toca
  // quando a última avisou "pronta" (sem prazo) ou o mestre largou. Quem entra com o vídeo já
  // tocando assiste do início; quem entra durante a espera passa a ser esperado também.

  /** A tela de quem está na exibição: o nome que o painel do mestre mostra. */
  const nomeDaTelaDoVideo = (clientId: string): string => {
    const room = session
    if (room === null) return 'Jogador'
    if (room.isTable(clientId)) return 'Tela da mesa'
    return room.listPlayers(world()).find((p) => p.clientId === clientId)?.name ?? 'Jogador'
  }

  /** Quem está na sala agora para ver o vídeo: todo jogador conectado e as telas da mesa. */
  const publicoDoVideo = (): string[] => (session === null ? [] : destinatarios({ tipo: 'todos' }, session.listPlayers(world()), telasDaMesa()))

  /** O painel do mestre lê a exibição pela loja (`cutscenesStore`). */
  const publicarExibicaoDeVideo = () => {
    const atual = exibicaoDeVideo
    if (atual === null) {
      useCutscenesStore.getState().definirExibicao(null, lugarDaCutscene)
      return
    }
    useCutscenesStore.getState().definirExibicao(
      {
        numero: atual.numero,
        cutsceneId: atual.cutscene.cutsceneId,
        titulo: atual.cutscene.titulo,
        fase: atual.largou ? 'tocando' : 'esperando',
        telas: [...atual.telas.values()].map((tela) => ({ ...tela })),
      },
      lugarDaCutscene,
    )
  }

  /** Manda o `preparar` a quem ainda não o recebeu nesta exibição (o novo da sala). */
  const prepararNoVideo = (clientIds: readonly string[]) => {
    const atual = exibicaoDeVideo
    if (atual === null || clientIds.length === 0) return
    const msg = lerCutsceneVideoPreparar({
      type: 'cutscene.video.preparar',
      exibicao: atual.numero,
      video: atual.cutscene.video,
      titulo: atual.cutscene.titulo,
      ...(atual.largou ? { jaLargou: true } : {}),
    })
    if (msg === null) return
    for (const clientId of clientIds) {
      atual.telas.set(clientId, { clientId, nome: nomeDaTelaDoVideo(clientId), pct: 0, pronta: false, falhou: false, terminou: false })
      // Na espera, o novo também é esperado; depois da largada, ele assiste do início quando baixar.
      if (!atual.largou) atual.combinado.incluir(clientId)
    }
    void dispatch({ outbound: clientIds.map((clientId) => ({ clientId, msg })) })
  }

  /**
   * Acabou para todo mundo (todas as telas terminaram, falharam ou saíram): a exibição fecha. A tela cujo vídeo
   * não tocou (`falhou`) já soltou a tela do jogador e nunca vai mandar `fim`: contá-la deixava a exibição aberta
   * e o próximo "Tocar" respondia "já há uma cutscene" até o "Parar para todos".
   */
  const fecharExibicaoSeAcabou = () => {
    const atual = exibicaoDeVideo
    if (atual === null || !atual.largou) return
    const vivas = [...atual.telas.values()].filter((tela) => !tela.terminou && !tela.falhou)
    if (vivas.length > 0) return
    encerrarExibicaoDeVideo()
  }

  /**
   * Fecha a exibição sem mandar nada (a sala fechou, ou todos terminaram). A que chegou ao fim numa tela conta como
   * exibida; a do teste (Visão de jogador) nunca: testar não marca "já tocou" nem manda à Galeria.
   */
  const encerrarExibicaoDeVideo = () => {
    const atual = exibicaoDeVideo
    if (atual === null) return
    exibicaoDeVideo = null
    atual.combinado.cancelar()
    publicarExibicaoDeVideo()
    if (atual.alguemTerminou && lugarDaCutscene === 'sala') useCutscenesStore.getState().marcarExibida(atual.cutscene.cutsceneId)
  }

  const abrirExibicaoDeVideo = (cutscene: CutsceneParaTocar): ResultadoDoTocar => {
    const room = session
    if (room === null) return 'sem-jogador'
    if (exibicaoDeVideo !== null) return 'ja-tocando'
    if (lerCutsceneVideoPreparar({ type: 'cutscene.video.preparar', exibicao: 1, video: cutscene.video, titulo: cutscene.titulo }) === null) return 'invalida'
    const publico = publicoDoVideo()
    if (publico.length === 0) return 'sem-jogador'
    const numero = proximaExibicao++
    const combinado = combinarLargadaSemPrazo({
      telas: publico,
      aoLargar: () => {
        const atual = exibicaoDeVideo
        if (atual === null || atual.numero !== numero || session === null) return
        atual.largou = true
        const ordem: CutsceneVideoTocarMessage = { type: 'cutscene.video.tocar', exibicao: numero }
        const naSala = [...atual.telas.keys()].filter((clientId) => session !== null && entrouNaSala(session, clientId))
        if (naSala.length > 0) void dispatch({ outbound: naSala.map((clientId) => ({ clientId, msg: ordem })) })
        publicarExibicaoDeVideo()
      },
    })
    exibicaoDeVideo = { numero, cutscene, combinado, largou: false, alguemTerminou: false, avisouFalha: false, telas: new Map() }
    prepararNoVideo(publico)
    publicarExibicaoDeVideo()
    return 'ok'
  }

  const pararExibicaoDeVideo = () => {
    const atual = exibicaoDeVideo
    if (atual === null) return
    const ordem: CutsceneVideoPararMessage = { type: 'cutscene.video.parar', exibicao: atual.numero }
    const conectados = new Set(publicoDoVideo())
    const outbound = [...atual.telas.keys()].filter((clientId) => conectados.has(clientId)).map((clientId) => ({ clientId, msg: ordem }))
    if (outbound.length > 0) void dispatch({ outbound })
    encerrarExibicaoDeVideo()
  }

  /** O que a tela conta do vídeo: andamento, pronta, fim. Só da exibição em curso e de quem está nela. */
  const receberDoVideo = (clientId: string, msg: CutsceneVideoDoJogador) => {
    const atual = exibicaoDeVideo
    const tela = atual?.telas.get(clientId)
    if (atual === null || tela === undefined || msg.exibicao !== atual.numero) return
    if (msg.type === 'cutscene.video.progresso') {
      tela.pct = msg.pct
      const falhouAgora = msg.falhou === true && !tela.falhou
      tela.falhou = msg.falhou === true
      // VÍDEO QUE NÃO TOCOU (o download caiu, ou o navegador dele não abre o formato): a tela acabou para esta
      // exibição. Antes da largada, ninguém espera por ela; depois, `fecharExibicaoSeAcabou` não a conta.
      // `alguemTerminou` não muda: o vídeo que só falhou não marca "já tocou" nem vai à Galeria.
      if (falhouAgora) {
        if (!atual.largou) atual.combinado.saiu(clientId)
        if (!atual.avisouFalha) {
          atual.avisouFalha = true
          toastSink.push(
            'error',
            `O vídeo "${atual.cutscene.titulo}" não tocou na tela de ${tela.nome}. Se for vídeo de celular (H.265/HEVC), converta para H.264/MP4.`,
          )
        }
      }
    } else if (msg.type === 'cutscene.video.pronta') {
      tela.pct = 100
      tela.pronta = true
      tela.falhou = false
      atual.combinado.pronta(clientId)
    } else {
      tela.terminou = true
      atual.alguemTerminou = true
    }
    publicarExibicaoDeVideo()
    fecharExibicaoSeAcabou()
  }

  /** A conexão acabou: ninguém espera por ela, e ela sai do painel. */
  const tirarDaExibicaoDeVideo = (clientId: string) => {
    const atual = exibicaoDeVideo
    if (atual === null || !atual.telas.delete(clientId)) return
    atual.combinado.saiu(clientId)
    publicarExibicaoDeVideo()
    fecharExibicaoSeAcabou()
  }

  /** Quem entrou na sala (jogador ou TV) com uma exibição aberta recebe o vídeo. */
  const reconciliarCutsceneDeVideo = () => {
    const atual = exibicaoDeVideo
    if (atual === null) return
    prepararNoVideo(publicoDoVideo().filter((clientId) => !atual.telas.has(clientId)))
  }

  const redeDaCutsceneDestaPonte: RedeDaCutscene = {
    tocar: abrirExibicaoDeVideo,
    tocarAgora: () => exibicaoDeVideo?.combinado.largarJa(),
    parar: pararExibicaoDeVideo,
  }

  /**
   * O LOOP É ESTADO: quem passou a ser do alvo (entrou, voltou, chegou à cena;
   * a TV que passou a mostrar a cena) recebe `som.tocar` com o deslocamento, e
   * quem deixou de ser (saiu da cena) recebe `som.parar`. Chamada a cada evento
   * que pode mudar quem está onde; sem loop, não custa nada, e sem mudança não
   * manda nada. Efeito curto é evento: nunca é reenviado.
   */
  const reconciliarSons = () => {
    const preCarga = preCargaAoVivo
    if (session === null || (loopsAoVivo.size === 0 && preCarga === null)) return
    const jogadores = session.listPlayers(world())
    const telas = telasDaMesa()
    const conectados = new Set(destinatarios({ tipo: 'todos' }, jogadores, telas))
    const outbound: { clientId: string; msg: SomHostMessage }[] = []
    let falhaPodada = false
    if (preCarga !== null) {
      // A pré-carga também é estado da audiência: quem passou a ser dela recebe; quem saiu fica com o que já tinha.
      const agora = new Set(destinatarios(preCarga.alvo, jogadores, telas))
      const novos = [...agora].filter((clientId) => !preCarga.recebedores.has(clientId))
      const msg: SomHostMessage = { type: 'som.precarregar', midias: preCarga.midias }
      for (const clientId of novos) outbound.push({ clientId, msg })
      liberarMidias(novos, preCarga.midias)
      preCarga.recebedores = agora
    }
    for (const [instancia, loop] of loopsAoVivo) {
      const agora = new Set(destinatarios(loop.alvo, jogadores, telas))
      const deslocamentoS = deslocamentoDoLoop(loop)
      for (const clientId of agora) {
        if (loop.ouvintes.has(clientId)) continue
        outbound.push({ clientId, msg: { type: 'som.tocar', instancia, fonte: loop.fonte, volume: loop.volume, loop: true, deslocamentoS } })
        liberarMidias([clientId], midiasDaFonte(loop.fonte))
      }
      const falhas = falhasDosSons.get(instancia)
      for (const clientId of loop.ouvintes) {
        if (agora.has(clientId)) continue
        // O "não tocou para N" conta quem ouve o loop AGORA: quem caiu (a conexão nova conta de novo, se falhar) ou saiu da cena sai.
        if (falhas?.delete(clientId) === true) falhaPodada = true
        if (conectados.has(clientId)) outbound.push({ clientId, msg: { type: 'som.parar', instancia } })
      }
      loop.ouvintes = agora
    }
    if (outbound.length > 0) void dispatch({ outbound })
    if (falhaPodada) avisarFalhaDeSom()
  }

  const tocarSomAoVivo = (pedido: PedidoDeSomAoVivo, alvo: AlvoDosSons): ResultadoDoSomNaRede => {
    if (somSemSala()) return { ok: false, motivo: 'sem-sala' }
    const msg = parseSomHostMessage({ type: 'som.tocar', instancia: pedido.instancia, fonte: pedido.fonte, volume: pedido.volume, loop: pedido.loop })
    if (msg === null || msg.type !== 'som.tocar') return { ok: false, motivo: 'pedido-invalido' }
    const { instancia } = msg
    const loopAntigo = loopsAoVivo.get(instancia)
    // Trocar um loop que já toca não é loop a mais; o motor do jogador recusaria o 4º do mesmo jeito.
    if (msg.loop && loopAntigo === undefined && loopsAoVivo.size >= MAX_LOOPS) return { ok: false, motivo: 'limite-de-loops' }
    const ouvintes = ouvintesDoAlvo(alvo)
    const conectados = new Set(ouvintesDoAlvo({ tipo: 'todos' }))
    // A mesma instância tocando antes é trocada (como no motor): quem a ouvia e não está no alvo novo para.
    const antes = loopAntigo?.ouvintes ?? efeitosAoVivo.get(instancia) ?? new Set<string>()
    const parar: SomHostMessage = { type: 'som.parar', instancia }
    const outbound: { clientId: string; msg: SomHostMessage }[] = [...antes]
      .filter((clientId) => !ouvintes.includes(clientId) && conectados.has(clientId))
      .map((clientId) => ({ clientId, msg: parar }))
    outbound.push(...ouvintes.map((clientId) => ({ clientId, msg })))
    esquecerSom(instancia)
    if (msg.loop) loopsAoVivo.set(instancia, { fonte: msg.fonte, volume: msg.volume, alvo: copiaDoAlvo(alvo), inicioEmMs: now(), ouvintes: new Set(ouvintes) })
    else lembrarEfeitoCurto(instancia, new Set(ouvintes))
    liberarMidias(ouvintes, midiasDaFonte(msg.fonte))
    if (outbound.length > 0) void dispatch({ outbound })
    return { ok: true, enviados: ouvintes.length }
  }

  const pararSomAoVivo = (instancia: string, fadeMs?: number): number => {
    if (somSemSala()) return 0
    const msg = parseSomHostMessage(fadeMs === undefined ? { type: 'som.parar', instancia } : { type: 'som.parar', instancia, fadeMs })
    if (msg === null) return 0
    const ouvintes = loopsAoVivo.get(instancia)?.ouvintes ?? efeitosAoVivo.get(instancia)
    esquecerSom(instancia)
    return ouvintes === undefined ? 0 : enviarSom(ouvintes, msg)
  }

  const pararTodosOsSons = (): number => {
    if (somSemSala()) return 0
    loopsAoVivo.clear()
    efeitosAoVivo.clear()
    falhasDosSons.clear()
    // A todos os conectados, mesmo quem nunca recebeu: é o botão de pânico, e Parar tudo no jogador sem som não faz nada.
    return enviarSom(ouvintesDoAlvo({ tipo: 'todos' }), { type: 'som.pararTudo' })
  }

  const volumeDoSom = (instancia: string, volume: number): number => {
    if (somSemSala()) return 0
    const msg = parseSomHostMessage({ type: 'som.volume', instancia, volume })
    if (msg === null || msg.type !== 'som.volume') return 0
    const loop = loopsAoVivo.get(instancia)
    // Quem chegar depois ao loop recebe o volume novo no `som.tocar`.
    if (loop !== undefined) loop.volume = msg.volume
    const ouvintes = loop?.ouvintes ?? efeitosAoVivo.get(instancia)
    return ouvintes === undefined ? 0 : enviarSom(ouvintes, msg)
  }

  /** Só à audiência (o seletor); a pré-carga nova troca a anterior, e quem passar a ser dela recebe na reconciliação. */
  const precarregarSonsAoVivo = (midias: readonly string[], alvo: AlvoDosSons = { tipo: 'todos' }): number => {
    if (somSemSala()) return 0
    const msg = parseSomHostMessage({ type: 'som.precarregar', midias: [...midias] })
    if (msg === null || msg.type !== 'som.precarregar') return 0
    const destinos = ouvintesDoAlvo(alvo)
    preCargaAoVivo = { midias: msg.midias, alvo: copiaDoAlvo(alvo), recebedores: new Set(destinos) }
    liberarMidias(destinos, msg.midias)
    return enviarSom(destinos, msg)
  }

  /** Sem `clientId`: a união (o que a sala liberou a alguém); a F5 confere por conexão. */
  const midiasDeSomLiberadas = (clientId?: string): string[] => {
    if (clientId !== undefined) return [...(midiasLiberadas.get(clientId) ?? [])]
    const todas = new Set<string>()
    for (const liberadas of midiasLiberadas.values()) for (const midia of liberadas) todas.add(midia)
    return [...todas]
  }

  /** `true` enquanto a conexão não passou do teto de `som.falhou` da janela de agora. */
  const dentroDoTetoDeFalhas = (clientId: string): boolean => {
    const agora = now()
    const janela = janelasDeFalhaDeSom.get(clientId)
    if (janela === undefined || agora - janela.inicio >= JANELA_DAS_FALHAS_DE_SOM_MS) {
      janelasDeFalhaDeSom.set(clientId, { inicio: agora, contagem: 1 })
      return true
    }
    if (janela.contagem >= FALHAS_DE_SOM_POR_JANELA) return false
    janela.contagem += 1
    return true
  }

  /**
   * `som.falhou`: só conta para um toque que foi mesmo para esta conexão (quem
   * inventa instância ou não recebeu não conta), uma vez por conexão e dentro
   * do teto da janela. Não vira mensagem para ninguém: só o número do mestre.
   */
  const receberFalhaDeSom = (clientId: string, falha: SomFalhouMessage) => {
    const ouvintes = loopsAoVivo.get(falha.instancia)?.ouvintes ?? efeitosAoVivo.get(falha.instancia)
    if (ouvintes === undefined || !ouvintes.has(clientId) || !dentroDoTetoDeFalhas(clientId)) return
    const contaram = falhasDosSons.get(falha.instancia) ?? new Set<string>()
    if (contaram.has(clientId)) return
    contaram.add(clientId)
    falhasDosSons.set(falha.instancia, contaram)
    avisarFalhaDeSom()
  }

  const redeDosSonsDestaPonte: RedeDosSons = {
    tocarSomAoVivo,
    pararSomAoVivo,
    pararTodosOsSons,
    volumeDoSom,
    precarregarSonsAoVivo,
    falhasDoSom: (instancia) => falhasDosSons.get(instancia)?.size ?? 0,
    midiasDeSomLiberadas,
    // F5: o servidor da sala só serve áudio de dentro desta pasta. Sem sala não há a quem contar (a próxima recebe ao registrar).
    mudarPastaDosSons: (pasta) => {
      if (!salaDosSonsAberta) return
      deps.invoke('net_sons_aventura', { pasta }).catch((error: unknown) => reportError('Os sons não vão tocar na mesa', error))
    },
  }

  const limparSons = () => {
    salaDosSonsAberta = false
    tirarRegistroDosSons?.()
    tirarRegistroDosSons = null
    tirarRegistroDaCutscene?.()
    tirarRegistroDaCutscene = null
    loopsAoVivo.clear()
    efeitosAoVivo.clear()
    falhasDosSons.clear()
    janelasDeFalhaDeSom.clear()
    midiasLiberadas.clear()
    preCargaAoVivo = null
  }

  /** Espera o envio (ex.: `kicked`, `error`) sair antes de derrubar a conexão. */
  const sendThenKick = async (result: HostResult, clientId: string): Promise<void> => {
    await dispatch(result)
    try {
      await deps.invoke('net_kick', { clientId })
    } catch (error) {
      reportError('Não foi possível expulsar o jogador', error)
    }
  }

  /**
   * OLHOS DO GUARDA: a ficha de um jogador ENTROU no olhar de um guarda desde
   * o último snapshot — "Guarda viu Ana". Só o mestre lê; o jogador recebe a
   * marca (?, !) pelo recorte (`lib/fogFilter.ts`). Grupo próprio: vários
   * guardas de uma vez viram uma caixa, sem soterrar os pedidos.
   */
  const announceGuardSightings = (current: HostWorld) => {
    if (session === null) return
    const notices = guardSightingNotices(current, session.listPlayers(current), guardSeen)
    guardSeen = notices.seen
    for (const line of notices.lines) toastSink.push('info', line, GUARD_SIGHTING_TOAST_MS, { grupo: 'Vigias' })
  }

  /**
   * CARAVANA NO MAPA-MUNDI: antes de cada snapshot, as fichas do grupo seguem a
   * que o mestre arrastou (pela store, como o movimento do jogador), e a
   * caravana parada numa cidade vira a oferta "Desembarcar". Mover pela store
   * agenda outro broadcast, que já não acha nada a mover.
   */
  const followCaravans = (cause: MapChangeCause = 'edit') => {
    if (session === null) return
    const follow = session.followCaravans(world(), cause)
    if (follow.moves.length > 0) applyCaravanMoves(follow.moves)
    syncCaravanToasts(follow.stops)
  }

  const applyCaravanMoves = (moves: readonly AppliedMove[]) => {
    if (deps.applyCaravanMoves !== undefined) {
      deps.applyCaravanMoves(moves)
      return
    }
    for (const { tokenId, x, y, sceneId } of moves) {
      if (sceneId === undefined) deps.applyMove(tokenId, x, y)
      else deps.applyMove(tokenId, x, y, sceneId)
    }
  }

  /** Uma oferta por mapa-mundi: some quando a caravana sai da cidade, troca quando para em outra. */
  const syncCaravanToasts = (stops: readonly CaravanStop[]) => {
    const toasts = toastSink
    for (const [sceneId, shown] of [...caravanToasts]) {
      if (stops.some((stop) => stop.sceneId === sceneId && stop.pinId === shown.pinId)) continue
      toasts.dismiss(shown.toastId)
      caravanToasts.delete(sceneId)
    }
    for (const stop of stops) {
      if (caravanToasts.has(stop.sceneId)) continue
      const toastId = toasts.push('instrucao', `A caravana chegou a ${stop.toSceneName}`, null, {
        actions: [{ label: 'Desembarcar', run: () => disembark(stop.sceneId) }],
      })
      caravanToasts.set(stop.sceneId, { pinId: stop.pinId, toastId })
    }
  }

  /** "Desembarcar": cada ficha vai para a cidade pela store, e só quem chegou recebe o `scene.changed`. */
  const disembark = (sceneId: string): boolean => {
    if (session === null) return false
    const arrivals = session.disembarkCaravan(sceneId, world())
    const shown = caravanToasts.get(sceneId)
    if (shown !== undefined) toastSink.dismiss(shown.toastId)
    caravanToasts.delete(sceneId)
    const arrived = new Set<string>()
    for (const arrival of arrivals) {
      // Pela mesma porta da travessia: quem ela leva (`transfer.junto`) desce junto.
      if (!applyTransferAlong(arrival.transfer)) continue
      arrived.add(arrival.transfer.playerId)
      announceArrival(arrival.transfer)
    }
    // Primeiro `scene.changed`, depois o snapshot da cidade (mesma ordem do "Deixar ir").
    void dispatch({ outbound: arrivals.filter((a) => arrived.has(a.transfer.playerId)).flatMap((a) => a.outbound) })
    broadcastNow()
    notifyPlayersIfChanged()
    return arrived.size > 0
  }

  const cancelPendingBroadcast = () => {
    if (pendingBroadcast === null) return
    clearTimeout(pendingBroadcast)
    pendingBroadcast = null
  }

  /** O envio para todos refaz toda tela: nenhuma adiada fica para depois. */
  function esquecerTelasAdiadas() {
    telasAdiadas.clear()
    if (proximaTelaAdiada !== null) clearTimeout(proximaTelaAdiada)
    proximaTelaAdiada = null
  }

  /**
   * BROADCAST EM PARTES (caça 12/11, O1 passo 1): uma tela adiada por tarefa, com o mundo de AGORA. Entre uma e
   * outra o navegador desenha e atende o clique do mestre; com 4 na mesa o passo era uma tarefa só de 318 ms.
   */
  function mandarTelaAdiada() {
    proximaTelaAdiada = null
    const [clientId] = telasAdiadas
    // Sala fechada: as telas adiadas eram dela.
    if (session === null) telasAdiadas.clear()
    if (clientId === undefined || session === null) return
    telasAdiadas.delete(clientId)
    // `broadcastNow` arma a próxima tarefa se ainda sobrar tela adiada.
    broadcastNow({ so: clientId, ultima: telasAdiadas.size === 0 })
  }

  /**
   * O envio imediato leva o mundo de AGORA, que já contém toda mudança que
   * agendou o broadcast pendente: o agendado seria a mesma cena de novo. Sem
   * cancelar, cada passo de jogador (applyMove → assinatura do mapa →
   * `notifyMapChanged`) saía duas vezes — com 7 na mesa, 14 recortes da névoa
   * e 14 envios por passo na thread do mestre.
   */
  const broadcastNow = (partes?: PartesDoBroadcast) => {
    if (session === null) return
    followCaravans()
    // A tela de uma conexão só (adiada) não cobre o agendado, que é para todos: ele segue de pé.
    if (partes?.so === undefined) cancelPendingBroadcast()
    if (partes === undefined) esquecerTelasAdiadas()
    else if (partes.primeiro !== undefined) telasAdiadas.delete(partes.primeiro)
    const current = world()
    const result = session.broadcast(current, partes)
    void dispatch(result)
    for (const clientId of result.recortesAdiados ?? []) telasAdiadas.add(clientId)
    if (telasAdiadas.size > 0 && proximaTelaAdiada === null) proximaTelaAdiada = setTimeout(mandarTelaAdiada, 0)
    // SONS AO VIVO: o mestre pode ter levado uma ficha de cena pelo editor (ou trocado a cena da TV):
    // quem saiu ou chegou à cena de um loop só aparece aqui. Sem loop, não custa nada.
    reconciliarSons()
    // No broadcast, `scene.changed` só sai para quem foi levado a bordo ou
    // pelo "Levar para…": o pedido de passagem dele morreu na sessão, e o
    // aviso do mestre e o selo da lista vão junto.
    if (result.outbound.some((o) => o.msg.type === 'scene.changed')) {
      pruneTravelToasts()
      notifyPlayersIfChanged()
    }
    // CONGELAR FICHA: o mestre congelou quem iria — o pedido saiu da espera na
    // sessão (a recusa já foi em `outbound`). A linha sai da Caixa, nenhum
    // "Deixar ir" fica oferecendo o que seria recusado, e o mestre lê por quê.
    if (result.frozenTravels !== undefined) {
      pruneTravelToasts()
      for (const frozen of result.frozenTravels) toastSink.push('info', frozenTravelLine(frozen))
      notifyPlayersIfChanged()
    }
    announceHazardEntries(result.hazardEntries ?? [])
    announceTriggerEntries(result.triggerEntries ?? [])
    announceGuardSightings(current)
    // O mestre pode ter apagado ou trocado uma ficha de cena pelo editor: é
    // mudança de mapa, que só passa por aqui.
    sendPartyIfChanged()
    // Cada snapshot marca o que cada jogador viu: o explorado da mesa muda.
    scheduleExplorationSave()
    // ENCONTRO MARCADO: uma espera acabou no meio deste broadcast (o colega
    // chegou): quem recebeu antes ainda vê a marca, então vai mais um.
    if (result.waitsChanged === true) onWaitsChanged()
    // PUZZLES: o mestre mudou ou apagou um puzzle com alguém dentro (a tela dele fechou).
    notifyPuzzlesIfChanged()
    // JOGOS DE MESA: a mesa saiu do mapa, ou alguém foi dispensado, passado a outro ou juntado ("É ela").
    notifyJogosDeMesaIfChanged()
  }

  /**
   * GATILHO DE ÁREA: "Armadilha: Ana entrou em Corredor". Grupo próprio, como
   * o do guarda: várias entradas de uma vez viram uma caixa, sem soterrar os
   * pedidos. Fica o tempo do aviso do guarda — é gancho de narração.
   */
  const announceTriggerEntries = (entries: readonly AreaTriggerEntryNotice[]) => {
    for (const entry of entries) {
      toastSink.push('info', areaTriggerEntryLine(entry.playerName, entry.kind, entry.areaName, entry.sceneName), GUARD_SIGHTING_TOAST_MS, { grupo: 'Gatilhos' })
    }
  }

  /**
   * ZONA DE PERIGO: "Ana entrou no fogo". O mestre está olhando o canvas e
   * não a ficha dela — sem o aviso, o fogo avança e ninguém narra. Some
   * sozinho: é informação, não pergunta.
   */
  const announceHazardEntries = (entries: readonly HazardEntryNotice[]) => {
    for (const entry of entries) {
      toastSink.push('info', hazardEntryLine(entry.playerName, entry.kind, entry.sceneName), PLAYER_JOINED_TOAST_MS)
    }
  }

  /** ENCONTRO MARCADO: o relógio do próximo prazo. `null` = ninguém espera. */
  let waitTimer: ReturnType<typeof setTimeout> | null = null

  const clearWaitTimer = () => {
    if (waitTimer !== null) clearTimeout(waitTimer)
    waitTimer = null
  }

  /**
   * Acorda na hora do prazo mais próximo. É daqui que sai o "o prazo acabou":
   * a mesa pode estar parada, sem movimento nem broadcast para descobrir.
   */
  const armWaitTimer = () => {
    clearWaitTimer()
    const deadline = session === null ? null : session.nextWaitDeadline()
    if (deadline === null) return
    waitTimer = setTimeout(expireWaitsNow, Math.max(0, deadline - clock()))
  }

  function expireWaitsNow() {
    waitTimer = null
    if (session === null) return
    const result = session.expireWaits()
    void dispatch(result)
    if (result.waitsChanged === true) {
      // A marca sai da ficha agora, e não no próximo movimento de alguém.
      broadcastNow()
      notifyPlayersIfChanged()
    }
    armWaitTimer()
  }

  /** Uma espera começou ou acabou: os colegas veem a marca mudar, o painel Grupo relê, o relógio se refaz. */
  function onWaitsChanged() {
    scheduleBroadcast()
    notifyPlayersIfChanged()
    armWaitTimer()
  }

  const scheduleBroadcast = () => {
    if (session === null || pendingBroadcast !== null) return
    // Ninguém olhando: o broadcast que viria agora sai quando a tela voltar (`broadcastPaused`).
    if (deps.broadcastPaused?.() === true) return
    pendingBroadcast = setTimeout(() => {
      pendingBroadcast = null
      broadcastNow()
      // O mundo mudou: a lista do mestre recalcula o que depende dele — o
      // "Visão nesta cena" (quantos quadrados cada um enxerga ali) e o ocupante
      // da cabine que saiu da parada. Sem mudança, a lista não sai (chave JSON).
      notifyPlayersIfChanged()
    }, deps.broadcastThrottleMs ?? BROADCAST_THROTTLE_MS)
  }

  /** A TV entrou: sem cena escolhida ela fica esperando, e o aviso diz onde escolher. */
  const announceTable = () => {
    const text =
      session?.tableScene() === null
        ? 'A tela da mesa conectou. Escolha a cena dela na página Mesa, em Tela da mesa.'
        : 'A tela da mesa conectou.'
    pushJoinToast(text)
  }

  const clearLoanTimer = () => {
    if (loanTimer === null) return
    clearTimeout(loanTimer)
    loanTimer = null
  }

  /**
   * AJUDANTE CONTRATADO: despertador no fim de acordo mais próximo. O
   * broadcast devolve ao mestre o que venceu (`expireDue` da sessão) e manda
   * o recado; sem isto a ficha só voltaria quando alguém mexesse na mesa.
   */
  const armLoanTimer = () => {
    clearLoanTimer()
    const next = session?.nextLoanDeadline() ?? null
    if (next === null) return
    const clock = deps.now ?? Date.now
    loanTimer = setTimeout(() => {
      loanTimer = null
      broadcastNow()
      notifyPlayersIfChanged()
      armLoanTimer()
    }, Math.max(0, next - clock()))
  }

  /**
   * Alguém chegou: o mestre precisa saber SEM ir conferir o painel Jogo, que
   * costuma estar na aba inativa enquanto ele desenha. Só para conexão que
   * acabou de entrar — join recusado não cria jogador e não acha registro aqui.
   *
   * Não há aviso de código errado: o servidor Rust confere o código e recusa o
   * errado antes de repassar qualquer coisa ao TS (server.rs, `await_join`),
   * então um aviso disparado daqui nunca apareceria no app real. Avisar o
   * mestre exige o Rust emitir um evento próprio nessa recusa.
   */
  const announceJoin = (clientId: string, offlineBefore: ReadonlySet<string>) => {
    const player = session?.listPlayers().find((p) => p.clientId === clientId)
    if (player === undefined) return
    if (offlineBefore.has(player.playerId)) {
      announceReturn(player.playerId, player.name)
      return
    }
    if (player.status !== 'waiting') {
      pushJoinToast(`${player.name} voltou para a mesa online.`)
      return
    }
    waitingJoinToasts.set(player.playerId, pushJoinToast(`${player.name} entrou e está sem personagem. Abra o Grupo, no livro da mesa, para atribuir um.`))
  }

  /** CONTAS: "Ana entrou com a conta e recebeu Lírio" — as fichas dos personagens que o mestre deu à conta. */
  const announceAccountJoin = (entrou: ContaEntrou) => {
    const w = world()
    const names = entrou.tokenIds.map((tokenId) => [w.open, ...w.background].flatMap((scene) => scene.map.tokens).find((t) => t.id === tokenId)?.name ?? tokenId)
    pushJoinToast(accountJoinText(entrou.nome, names))
  }

  /** O nome de cada token, em qualquer cena; token que sumiu fica com o id. */
  const tokenNamesOf = (tokenIds: readonly string[]): string[] => {
    const w = world()
    const tokens = [w.open, ...w.background].flatMap((scene) => scene.map.tokens)
    return tokenIds.map((tokenId) => tokens.find((t) => t.id === tokenId)?.name ?? tokenId)
  }

  /** MUNDO DO LIVRO: "beto entrou com Bruno Ferrolho" — como a conta, pelo nome digitado. */
  const announceNamedJoin = (entrou: FichasPeloNome) => {
    pushJoinToast(namedJoinText(entrou.nome, tokenNamesOf(entrou.tokenIds)))
  }

  /**
   * D2 — "Pôr token": um token para cada personagem que faltava, na cena
   * ABERTA (perto do meio do mapa, fora das paredes), já ligado ao personagem
   * e dado a quem entrou. O mestre arrasta para onde quiser; o "Desfazer" do
   * mapa tira. Só quando o mestre clica: nada aparece sozinho numa sala
   * escondida ou atrás da névoa.
   */
  const putTokens = (playerId: string, faltam: readonly PersonagemSemToken[]) => {
    if (session === null || deps.restoreToken === undefined) return
    const map = world().open.map
    // Ficha nova nasce no "Tamanho da ficha ao entrar" da cena; sem padrão, com 1 casa (como o "+ Token").
    const lado = tamanhoPadraoDaCena(map) ?? 1
    const radius = tokenRadiusFor(map.grid, lado)
    const meio = { x: (map.width * map.grid) / 2, y: (map.height * map.grid) / 2 }
    faltam.forEach((personagem, i) => {
      // Um ao lado do outro, uma casa de distância, para não nascerem empilhados.
      const preferido = { x: meio.x + i * map.grid, y: meio.y }
      const lugar = findTokenSpawn(preferido, map.walls, { radius }) ?? preferido
      const token: Token = { id: crypto.randomUUID(), characterId: personagem.personagemId, name: personagem.nome, x: lugar.x, y: lugar.y, size: lado, image: null }
      deps.restoreToken?.(token)
      if (session !== null) void dispatch(session.assignToken(playerId, token.id))
    })
    broadcastNow()
    notifyPlayersIfChanged()
  }

  /** D2 e o nome repetido: o que a entrada pela conta ou pelo nome não conseguiu entregar. */
  const announceUndelivered = (playerId: string, nome: string, semToken: readonly PersonagemSemToken[], jaComOutro: readonly string[]) => {
    if (jaComOutro.length > 0) pushJoinToast(namedTakenText(nome, tokenNamesOf(jaComOutro)))
    if (semToken.length === 0) return
    const actions = deps.restoreToken === undefined ? [] : [{ label: 'Pôr token', run: () => putTokens(playerId, semToken) }]
    pushJoinToast(noTokenText(semToken), { actions })
  }

  /**
   * MUNDO DO LIVRO: os nomes que entraram na mesa vão para a lista do app
   * (`<appData>/livros/jogadores-vistos.json`), para o seletor da página
   * Jogadores. Junta as mudanças por `VISTOS_DEBOUNCE_MS`, fora do caminho da
   * mensagem; só no app instalado (no teste e no navegador não há disco) e
   * nunca na ponte da Visão de jogador (`registrarJogadoresVistos: false`).
   */
  let vistos: readonly JogadorVisto[] | null = null
  let vistosTimer: ReturnType<typeof setTimeout> | null = null
  const registrarNomesVistos = (nomes: readonly string[]) => {
    if (deps.registrarJogadoresVistos === false || !isTauri() || nomes.length === 0) return
    if (vistosTimer !== null) clearTimeout(vistosTimer)
    vistosTimer = setTimeout(() => {
      vistosTimer = null
      void (async () => {
        try {
          if (vistos === null) vistos = (await lerJogadoresVistos()).vistos
          const novos = registrarVistos(vistos, nomes, now())
          if (novos === vistos) return
          vistos = novos
          await gravarJogadoresVistos(novos)
        } catch (erro) {
          // Lista de conveniência: a falha avisa e a sala segue.
          toastSink.push('error', erro instanceof Error ? erro.message : String(erro))
        }
      })()
    }, VISTOS_DEBOUNCE_MS)
  }

  /**
   * Retomar a mesa: "Ana voltou: Lírio devolvida", com "Desfazer" — quem
   * digitou o nome de outro não leva a ficha sem o mestre ver. Os avisos de
   * uma mesa inteira voltando se juntam numa caixa só.
   */
  const announceReclaim = (reclaimed: ReclaimedSeat) => {
    const w = world()
    const names = reclaimed.tokenIds.map((tokenId) => [w.open, ...w.background].flatMap((scene) => scene.map.tokens).find((t) => t.id === tokenId)?.name ?? tokenId)
    pushJoinToast(reclaimText(reclaimed.name, names), {
      grupo: 'Mesa retomada',
      actions: [{ label: 'Desfazer', run: () => undoReclaim(reclaimed.playerId) }],
    })
  }

  const undoReclaim = (playerId: string) => {
    if (session === null) return
    void dispatch(session.undoReclaim(playerId))
    broadcastNow()
    notifyPlayersIfChanged()
  }

  const cancelDropTimer = () => {
    if (dropTimer !== null) clearTimeout(dropTimer)
    dropTimer = null
  }

  /**
   * A conexão de alguém caiu: o mestre fica sabendo sem ir conferir o Grupo,
   * mas só depois de `DROP_ANNOUNCE_DELAY_MS` — o Wi-Fi que pisca volta antes
   * e não vira aviso, e quem cai junto sai num aviso só.
   */
  const scheduleDropAnnounce = (playerId: string, name: string) => {
    pendingDrops.set(playerId, name)
    if (dropTimer === null) dropTimer = setTimeout(flushDrops, DROP_ANNOUNCE_DELAY_MS)
  }

  const flushDrops = () => {
    dropTimer = null
    const dropped = [...pendingDrops]
    pendingDrops.clear()
    if (session === null || dropped.length === 0) return
    const toastId = pushJoinToast(dropText(dropped.map(([, name]) => name)))
    for (const [playerId] of dropped) dropToasts.set(playerId, toastId)
  }

  /**
   * Voltou pelo resume. Antes do aviso de queda: silêncio, o mestre nem soube.
   * Depois: "Gina voltou", e o "Gina caiu" dela sai da tela (o de um grupo
   * fica enquanto alguém dele ainda está fora).
   */
  const announceReturn = (playerId: string, name: string) => {
    if (pendingDrops.delete(playerId)) {
      if (pendingDrops.size === 0) cancelDropTimer()
      return
    }
    const dropToast = dropToasts.get(playerId)
    if (dropToast !== undefined) {
      dropToasts.delete(playerId)
      if (![...dropToasts.values()].includes(dropToast)) toastSink.dismiss(dropToast)
    }
    pushJoinToast(`${name} voltou`)
  }

  const resetDrops = () => {
    cancelDropTimer()
    pendingDrops.clear()
    dropToasts.clear()
  }

  /**
   * Tira da tela o aviso de todo pedido que já não espera o mestre: o
   * jogador saiu, foi expulso, a sala fechou. O aviso que sobrasse seria um
   * "Deixar ir" que não leva ninguém a lugar nenhum.
   */
  const pruneTravelToasts = () => {
    for (const toasts of [travelToasts, heldToasts]) {
      for (const [requestId, toastId] of toasts) {
        if (session !== null && session.isTravelPending(requestId)) continue
        toasts.delete(requestId)
        toastSink.dismiss(toastId)
        // O pedido morreu: a cabine do embarque (se era) volta a ficar livre.
        releaseCabine(requestId)
      }
    }
    // CORREIO: mesma regra para o bilhete cujo destinatário foi expulso, ou com a sala fechada.
    for (const [letterId, toastId] of letterToasts) {
      if (session !== null && session.isLetterPending(letterId)) continue
      letterToasts.delete(letterId)
      toastSink.dismiss(toastId)
    }
    // Mesma regra para a porta: "Destrancar e abrir" de quem saiu não abre nada.
    for (const [requestId, toastId] of doorRequestToasts) {
      if (session !== null && session.isDoorRequestPending(requestId)) continue
      doorRequestToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para o esconder-se: "Deixar" de quem saiu não esconde nada.
    for (const [requestId, toastId] of hideToasts) {
      if (session !== null && session.isHidePending(requestId)) continue
      hideToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para o item: "Deixar" de quem saiu não entrega nada.
    for (const [requestId, toastId] of itemToasts) {
      if (session !== null && session.isItemRequestPending(requestId)) continue
      itemToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para a loja: "Vender" de quem saiu não vende nada.
    for (const [requestId, toastId] of purchaseToasts) {
      if (session !== null && session.isPurchasePending(requestId)) continue
      purchaseToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para a troca: a oferta de quem caiu ou saiu morreu na sessão.
    for (const [offerId, toastId] of tradeToasts) {
      if (session !== null && session.isTradePending(offerId)) continue
      tradeToasts.delete(offerId)
      toastSink.dismiss(toastId)
    }
    // Mesma regra para a ação no ponto: jogador expulso ou sala fechada não
    // deixa um "Nada aqui" que não chega a ninguém.
    for (const [requestId, toastId] of pointActionToasts) {
      if (session !== null && session.isPointActionPending(requestId)) continue
      pointActionToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // Mesma regra para o pedido de ficha: quem pediu caiu, ganhou ficha pelo
    // painel, ou a ficha foi para outro — o "Aceitar" não daria nada a ninguém.
    for (const [requestId, toastId] of seatClaimToasts) {
      if (session !== null && session.isSeatClaimPending(requestId)) continue
      seatClaimToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
  }

  /**
   * "Aceitar" ou "Não" do pedido de ficha. Aceitar revalida na sessão e dá a
   * ficha; o mapa sai na hora para quem pediu, e quem pedia a mesma ficha lê
   * que ela não está mais livre (a linha dele sai da caixa junto).
   */
  const answerSeatClaim = (requestId: string, allow: boolean) => {
    const toastId = seatClaimToasts.get(requestId)
    seatClaimToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!allow) {
      void dispatch(session.denySeatClaim(requestId))
      return
    }
    void dispatch(session.approveSeatClaim(requestId, world()))
    broadcastNow()
    notifyPlayersIfChanged()
    pruneTravelToasts()
  }

  /**
   * Quem chegou sem personagem pediu uma ficha: "Hugo quer jogar com Kael" na
   * caixa "Pedidos", sozinho já em caixa (o mestre pode estar noutra cena, e
   * o jogador está parado esperando). O × vale "Não": a pergunta nunca some
   * sem resposta.
   */
  const askSeatClaim = (claim: SeatClaim) => {
    const toastId = toastSink.push('instrucao', `${claim.playerName} quer jogar com ${claim.tokenName}`, null, {
      actions: [
        { label: 'Aceitar', run: () => answerSeatClaim(claim.requestId, true) },
        { label: 'Não', run: () => answerSeatClaim(claim.requestId, false) },
      ],
      onDismiss: () => answerSeatClaim(claim.requestId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    seatClaimToasts.set(claim.requestId, toastId)
  }

  /**
   * Item que troca de lugar: grava pela store (a cena de fundo quando é lá)
   * ANTES de mandar o "está com você", e o snapshot sai na hora — o pino
   * some para todos que o viam. Sem quem grave, a resposta vira "disse não":
   * "está com você" com a mochila vazia seria mentira.
   */
  const completeItems = (result: HostResult, change: AppliedItems) => {
    if (deps.applyItems === undefined) {
      void dispatch({ outbound: result.outbound.map(({ clientId }) => ({ clientId, msg: { type: 'pin.take.answer', answer: 'denied' } })) })
      return
    }
    deps.applyItems(change)
    void dispatch(result)
    broadcastNow()
  }

  /** Resposta ao pedido de item: "Deixar" revalida na sessão e grava; "Não" avisa o jogador. */
  const answerItem = (requestId: string, allow: boolean) => {
    const toastId = itemToasts.get(requestId)
    itemToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!allow) {
      void dispatch(session.denyItemRequest(requestId))
      return
    }
    const result = session.approveItemRequest(requestId, world())
    if (result.applyItems === undefined) void dispatch(result)
    else completeItems(result, result.applyItems)
  }

  /**
   * "Pegar": uma linha no grupo "Pedidos", a mesma caixa da porta e da
   * passagem. Espera o mestre (o × vale "Não"); "Deixar todos" responde
   * "Deixar" (`emLote`). Sozinho já abre a caixa, como o pedido da porta.
   */
  const askItem = (request: ItemRequest) => {
    const toastId = toastSink.push('instrucao', itemRequestLine(request), null, {
      actions: [
        { label: 'Deixar', run: () => answerItem(request.requestId, true), emLote: true },
        { label: 'Não', run: () => answerItem(request.requestId, false) },
      ],
      onDismiss: () => answerItem(request.requestId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    itemToasts.set(request.requestId, toastId)
  }

  /**
   * TROCA COM NPC (N1, 02/12): "Aceitar" revalida na sessão e grava (o item entra na mochila do NPC: a da cópia
   * com ficha, ou `Token.mochila` sem ficha); "Recusar" leva o motivo escrito no campo (vazio = a frase padrão).
   * Nada sai da mochila do jogador antes do "Aceitar".
   */
  const answerPedidoAoNpc = (requestId: string, aceitar: boolean, motivo: string) => {
    const toastId = pedidoAoNpcToasts.get(requestId)
    pedidoAoNpcToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!aceitar) {
      void dispatch(session.recusarPedidoAoNpc(requestId, motivo))
      return
    }
    const result = session.aprovarPedidoAoNpc(requestId, world())
    if (result.applyItems === undefined || deps.applyItems === undefined) {
      void dispatch(result)
      return
    }
    deps.applyItems(result.applyItems)
    void dispatch(result)
    broadcastNow()
  }

  /**
   * O pedido ao NPC: uma linha no grupo "Pedidos", sozinha já em caixa (o jogador espera). "Aceitar" e "Recusar"
   * com o campo do motivo (opcional, vai com o "Recusar"); o × vale "Recusar" sem motivo. Sem "Deixar todos":
   * dar item a um NPC é decisão de um em um.
   */
  const askPedidoAoNpc = (pedido: PedidoAoNpc) => {
    const toastId = toastSink.push('instrucao', linhaDoPedidoAoNpc(pedido), null, {
      actions: [
        { label: 'Aceitar', run: () => answerPedidoAoNpc(pedido.requestId, true, '') },
        { label: 'Recusar', run: (motivo) => answerPedidoAoNpc(pedido.requestId, false, motivo ?? '') },
      ],
      onDismiss: () => answerPedidoAoNpc(pedido.requestId, false, ''),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
      resposta: { rotulo: `Motivo, se recusar (opcional; ${pedido.playerName} lê)`, maxLength: TROCA_MOTIVO_MAX },
      ...(pedido.imagem !== undefined ? { imagem: pedido.imagem } : {}),
    })
    pedidoAoNpcToasts.set(pedido.requestId, toastId)
  }

  /**
   * LOJA — resposta ao "Quero": "Vender" revalida na sessão e grava pela
   * store (o estoque cai e a mercadoria vai à mochila, na cena da banca) ANTES
   * de mandar o "está com você", e o snapshot sai na hora: quem vê a banca lê
   * o estoque novo. "Não" só avisa o jogador.
   */
  const answerPurchase = (requestId: string, vender: boolean) => {
    const toastId = purchaseToasts.get(requestId)
    purchaseToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!vender || deps.applyItems === undefined) {
      void dispatch(session.denyPurchase(requestId))
      return
    }
    const result = session.approvePurchase(requestId, world())
    if (result.applyItems === undefined) {
      void dispatch(result)
      return
    }
    deps.applyItems(result.applyItems)
    void dispatch(result)
    broadcastNow()
  }

  /**
   * LOJA: o "Quero" vira uma linha no grupo "Pedidos", a mesma caixa do
   * "Pegar" e da passagem. Espera o mestre (o × vale "Não"). Sem `emLote`:
   * vender é decisão de uma mercadoria por vez, e "Deixar todos" não vende.
   */
  const askPurchase = (request: PurchaseRequest) => {
    const toastId = toastSink.push('instrucao', purchaseRequestLine(request), null, {
      actions: [
        { label: 'Vender', run: () => answerPurchase(request.requestId, true) },
        { label: 'Não', run: () => answerPurchase(request.requestId, false) },
      ],
      onDismiss: () => answerPurchase(request.requestId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    purchaseToasts.set(request.requestId, toastId)
  }

  /** Tira da tela a linha da oferta `offerId`, se ainda há uma. */
  const dropTradeToast = (offerId: string) => {
    const toastId = tradeToasts.get(offerId)
    tradeToasts.delete(offerId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
  }

  /**
   * MOEDAS E TROCA — "Aceitar" a contraproposta revalida na sessão e grava
   * pela store (mochila e bolsa juntas, na cena da ficha) ANTES de mandar o
   * "Troca feita"; o snapshot sai na hora. "Recusar" só avisa o jogador.
   */
  const answerTradeCounter = (offerId: string, accept: boolean) => {
    dropTradeToast(offerId)
    if (session === null) return
    if (!accept || deps.applyItems === undefined) {
      void dispatch(session.refuseTradeCounter(offerId))
      return
    }
    const result = session.acceptTradeCounter(offerId, world())
    if (result.applyItems !== undefined) deps.applyItems(result.applyItems)
    void dispatch(result)
    if (result.applyItems !== undefined) broadcastNow()
    if (result.tradeUpdate !== undefined) announceTrade(result.tradeUpdate)
  }

  /** O mestre desiste da oferta que ainda espera o jogador. */
  const cancelTrade = (offerId: string) => {
    dropTradeToast(offerId)
    if (session !== null) void dispatch(session.cancelTrade(offerId))
  }

  /**
   * A linha da oferta aberta, no grupo "Pedidos": espera o jogador, e
   * "Desfazer" (ou o ×) a tira dele. Some sozinha quando a troca acaba.
   */
  const showOpenTrade = (offerId: string, line: string) => {
    const toastId = toastSink.push('instrucao', line, null, {
      actions: [{ label: 'Desfazer', run: () => cancelTrade(offerId) }],
      onDismiss: () => cancelTrade(offerId),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    tradeToasts.set(offerId, toastId)
  }

  /**
   * O que o jogador fez com a oferta. A contraproposta espera o mestre
   * ("Aceitar"/"Recusar"; o × vale "Recusar"); o resto é aviso.
   */
  const announceTrade = (update: TradeUpdate) => {
    dropTradeToast(update.offerId)
    if (update.kind !== 'countered') {
      toastSink.push('info', tradeUpdateLine(update))
      return
    }
    const toastId = toastSink.push('instrucao', tradeUpdateLine(update), null, {
      actions: [
        { label: 'Aceitar', run: () => answerTradeCounter(update.offerId, true) },
        { label: 'Recusar', run: () => answerTradeCounter(update.offerId, false) },
      ],
      onDismiss: () => answerTradeCounter(update.offerId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    tradeToasts.set(update.offerId, toastId)
  }

  /**
   * Resposta ao pedido da porta trancada. "Destrancar e abrir" tira o cadeado
   * e abre pela store (a cena de fundo quando a porta está lá), manda "O
   * mestre abriu" e o snapshot na hora: a porta abre para quem a vê.
   */
  const answerDoor = (requestId: string, allow: boolean, resposta = '') => {
    const toastId = doorRequestToasts.get(requestId)
    doorRequestToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!allow) {
      void dispatch(session.denyDoorRequest(requestId, resposta))
      return
    }
    const result = session.approveDoorRequest(requestId, world(), resposta)
    if (result.applyDoor !== undefined) deps.unlockAndOpenDoor?.(result.applyDoor.wallId, result.applyDoor.sceneId)
    void dispatch(result)
    broadcastNow()
  }

  /**
   * Pedido da porta trancada: uma linha no grupo "Pedidos", a mesma caixa dos
   * pedidos de passagem. Espera o mestre como eles (o × vale "Não"), e o
   * "Deixar todos" da caixa responde "Destrancar e abrir" (`emLote`). O campo
   * "Resposta só para <jogador>" (caça J3, molde do pedido de ação) leva o
   * que o mestre escreve, junto com o botão, só a quem pediu.
   */
  const askDoor = (request: DoorRequest) => {
    const toastId = toastSink.push('instrucao', doorRequestLine(request), null, {
      actions: [
        { label: 'Destrancar e abrir', run: (resposta) => answerDoor(request.requestId, true, resposta), emLote: true },
        { label: 'Não', run: (resposta) => answerDoor(request.requestId, false, resposta) },
      ],
      onDismiss: () => answerDoor(request.requestId, false),
      grupo: 'Pedidos',
      // Sozinho já abre a caixa "Pedidos (1)": o mestre, noutra cena, lê que
      // alguém espera — o pedido de passagem sozinho segue o aviso de hoje.
      sempreEmCaixa: true,
      resposta: { rotulo: `Resposta só para ${request.playerName} (opcional)`, maxLength: TOKEN_ACTION_REPLY_MAX_LENGTH },
    })
    doorRequestToasts.set(request.requestId, toastId)
  }

  /**
   * Resposta ao pedido de esconder-se. "Deixar" liga "Oculto para jogadores"
   * na ficha (passo do Ctrl+Z do mestre) e manda o snapshot na hora: os
   * outros deixam de receber a ficha, e o dono a recebe marcada (a tela dele
   * esmaece). "Não" só avisa quem pediu.
   */
  const answerHide = (requestId: string, allow: boolean) => {
    const toastId = hideToasts.get(requestId)
    hideToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!allow) {
      void dispatch(session.denyHide(requestId))
      return
    }
    const result = session.approveHide(requestId, world())
    if (result.applyHide !== undefined) deps.hideToken?.(result.applyHide.tokenId, result.applyHide.sceneId)
    void dispatch(result)
    if (result.applyHide !== undefined) broadcastNow()
  }

  /**
   * Pedido de esconder-se: uma linha no grupo "Pedidos", a mesma caixa da
   * porta e da passagem. Espera o mestre como eles (o × vale "Não"; o jogador
   * está vendo "Aguardando o mestre…").
   */
  const askHide = (request: HideRequest) => {
    const toastId = toastSink.push('instrucao', hideRequestLine(request), null, {
      actions: [
        { label: 'Deixar', run: () => answerHide(request.requestId, true), emLote: true },
        { label: 'Não', run: () => answerHide(request.requestId, false) },
      ],
      onDismiss: () => answerHide(request.requestId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    hideToasts.set(request.requestId, toastId)
  }

  /** Mesma faxina de `pruneTravelToasts`, para os chamados: baixou a mão, caiu, foi expulso, a sala fechou. */
  const pruneCallToasts = () => {
    for (const [callId, toastId] of callToasts) {
      if (session !== null && session.isCallOpen(callId)) continue
      callToasts.delete(callId)
      toastSink.dismiss(toastId)
    }
  }

  /** Mesma faxina de `pruneTravelToasts`, para os pedidos de ação sobre ficha e as disputas na porta. */
  const pruneActionToasts = () => {
    for (const [requestId, toastId] of actionToasts) {
      if (session !== null && session.isTokenActionPending(requestId)) continue
      actionToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    for (const [requestId, toastId] of disputeToasts) {
      if (session !== null && session.isBarDisputePending(requestId)) continue
      disputeToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
  }

  const answerBarDispute = (requestId: string, force: boolean) => {
    const toastId = disputeToasts.get(requestId)
    disputeToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    const result = session.answerBarDispute(requestId, force, world())
    void dispatch(result)
    if (result.applyDoor !== undefined) applyDoorAndBroadcast(result.applyDoor)
  }

  /**
   * DISPUTA NA PORTA: alguém força, do outro lado, a porta que um jogador
   * trancou com o ferrolho. Espera o mestre na Caixa de Pedidos, como o pedido
   * de ação: "Arrombar" abre a porta (o ferrolho sai), "Aguenta" deixa como
   * está. O × vale "Aguenta": a porta nunca abre sem o mestre dizer.
   */
  const askBarDispute = (dispute: BarDispute) => {
    const where = dispute.sceneName === undefined ? '' : ` em ${dispute.sceneName}`
    // Pedido com o "o que você faz?" do jogador (caça J3): o texto vai junto, como no pedido da porta do mestre.
    const dito = dispute.texto === undefined ? '' : `: "${dispute.texto}"`
    const toastId = toastSink.push('instrucao', `${dispute.playerName} tenta abrir a porta que ${dispute.barrerName} trancou com o ferrolho${where}${dito}`, null, {
      actions: [
        { label: 'Arrombar', run: () => answerBarDispute(dispute.requestId, true) },
        { label: 'Aguenta', run: () => answerBarDispute(dispute.requestId, false) },
      ],
      onDismiss: () => answerBarDispute(dispute.requestId, false),
      grupo: 'Pedidos',
    })
    disputeToasts.set(dispute.requestId, toastId)
  }

  /**
   * DAR ITEM (decisão 8 do mestre): "Ana deu Faca a Bruno" ao mestre (só
   * informa, some sozinho) e o aviso a quem deu e a quem recebeu.
   */
  const announceDoacao = (doacao: Doacao) => {
    void dispatch({ outbound: doacao.avisos })
    toastSink.push('info', doacaoLine(doacao))
  }

  /** "Ana passou o ferrolho numa porta", "Ana barrou Fundo do poço em Cripta": só informa, some sozinho. */
  const announceTranca = (aviso: TrancaAviso) => {
    const where = aviso.sceneName === undefined ? '' : ` em ${aviso.sceneName}`
    const oQue =
      aviso.alvo === 'porta'
        ? aviso.acao === 'trancou'
          ? 'passou o ferrolho numa porta'
          : 'tirou o ferrolho de uma porta'
        : `${aviso.acao === 'trancou' ? 'barrou' : 'tirou a barra de'} ${aviso.rotulo ?? 'uma passagem'}`
    toastSink.push('info', `${aviso.playerName} ${oQue}${where}`)
  }

  /** Porta que a sessão mandou abrir ou fechar: o mestre vê pela store, os jogadores pelo snapshot imediato. */
  const applyDoorAndBroadcast = (door: AppliedDoor) => {
    // CHAVE ABRE PORTA: a chave da mochila tira o cadeado antes de abrir,
    // pelo mesmo caminho do "Destrancar e abrir" do mestre.
    if (door.unlock === true) deps.unlockAndOpenDoor?.(door.wallId, door.sceneId)
    else if (door.sceneId === undefined) deps.applyDoor(door.wallId, door.open)
    else deps.applyDoor(door.wallId, door.open, door.sceneId)
    broadcastNow()
  }

  /**
   * ALAVANCA LIGADA A UMA ÁGUA: o mestre vê pela store e os jogadores pelo
   * snapshot imediato, como a porta; o aviso diz quem puxou e o que a água fez.
   */
  const applyNivelDaAguaAndBroadcast = (agua: AppliedNivelDaAgua) => {
    if (agua.sceneId === undefined) deps.applyNivelDaAgua?.(agua.aguaId, agua.nivel)
    else deps.applyNivelDaAgua?.(agua.aguaId, agua.nivel, agua.sceneId)
    broadcastNow()
    const where = agua.sceneName === undefined ? '' : ` em ${agua.sceneName}`
    toastSink.push('info', `${agua.playerName} puxou a alavanca: a água ${agua.nivel === 'alta' ? 'subiu' : 'baixou'}${where}`)
  }

  /** "Visto" ou "Responder": a linha sai e a resposta vai só a quem chamou. */
  const answerCall = (callId: string, answer: (s: HostSession) => HostResult) => {
    const toastId = callToasts.get(callId)
    callToasts.delete(callId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session !== null) void dispatch(answer(session))
  }

  /**
   * Chamado novo: uma linha no grupo "Chamados", em ordem de chegada (o
   * Urgente sobe ao topo da caixa). Espera o mestre, como o pedido de
   * passagem: o × vale "Visto" — a mão do jogador não pode ficar acesa para
   * sempre por um aviso fechado sem resposta.
   */
  const announceCall = (call: MasterCall) => {
    const label = CALL_REASON_LABELS[call.reason]
    const text = call.text === undefined ? `${call.playerName}: ${label}` : `${call.playerName}: ${label} — ${call.text}`
    const goTo = deps.onGoToPoint
    const irLa =
      goTo === undefined
        ? []
        : [
            {
              label: 'Ir lá',
              mantem: true,
              run: () => {
                const target = session?.callTarget(call.callId, world()) ?? null // null = sala fechada ou ficha fora de cena
                if (target !== null) goTo(target.sceneId, target.x, target.y)
              },
            },
          ]
    const see = () => answerCall(call.callId, (s) => s.seeCall(call.callId))
    const toastId = toastSink.push('instrucao', text, null, {
      actions: [...irLa, { label: 'Visto', run: see }],
      onDismiss: see,
      grupo: 'Chamados',
      urgente: call.reason === 'urgente',
      resposta: {
        rotulo: 'Responder',
        maxLength: NOTE_MAX_LENGTH,
        enviar: (texto) => answerCall(call.callId, (s) => s.replyCall(call.callId, texto)),
      },
    })
    callToasts.set(call.callId, toastId)
    deps.onCall?.(call)
  }

  /** "Nada aqui" ou "Visto": a linha sai e a resposta vai só a quem chamou. */
  const answerPointAction = (requestId: string, answer: PointActionAnswer) => {
    const toastId = pointActionToasts.get(requestId)
    pointActionToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    void dispatch(session.answerPointAction(requestId, answer))
  }

  /**
   * "ENTREGAR PISTA…" do chamado no ponto: o cartão do pino oculto abre só em
   * quem chamou (o mesmo `showPin` do "Mostrar agora a…"), e o pedido dele
   * fica respondido ("Visto"). O mestre lê no aviso se saiu — ou por que não: a
   * linha pode ter esperado enquanto o jogador saía da cena ou caía.
   */
  const deliverClue = (request: PointActionRequest, pinId: string) => {
    if (session === null) return
    const shown = session.showPin(request.playerId, pinId, world())
    answerPointAction(request.requestId, 'seen')
    if (shown.outbound.length === 0) {
      toastSink.push('error', `Não deu para entregar a pista a ${request.playerName}: saiu desta cena ou perdeu a conexão.`)
      return
    }
    broadcastNow()
    void dispatch(shown)
    notifyPinAudiencesIfChanged()
    toastSink.push('info', `Cartão aberto na tela de ${request.playerName}.`)
  }

  /**
   * CHAMAR O MESTRE AQUI: "Fabi chama o mestre aqui — Ferreiro" na Caixa,
   * junto dos outros chamados (grupo "Chamados"), esperando o mestre. "Ir
   * lá" centra o editor no ponto e deixa a linha; "Nada aqui" e "Visto"
   * respondem só a quem chamou. O × vale "Visto": o chamado nunca some sem
   * resposta. Sem `emLote`: o "Deixar todos" é dos pedidos de passagem.
   */
  const askPointAction = (request: PointActionRequest) => {
    const goTo = deps.onPointActionGo
    const irLa = goTo === undefined ? [] : [{ label: 'Ir lá', mantem: true, run: () => goTo(request) }]
    // Um "Entregar: Carta" por pista oculta da sala do ponto (`hiddenCluesAt`).
    const entregar = (request.pistas ?? []).map((pista) => ({
      label: `Entregar: ${pista.label}`,
      run: () => deliverClue(request, pista.pinId),
    }))
    const toastId = toastSink.push('instrucao', pointActionMasterText(request), null, {
      actions: [
        ...irLa,
        ...entregar,
        { label: 'Nada aqui', run: () => answerPointAction(request.requestId, 'nothing') },
        { label: 'Visto', run: () => answerPointAction(request.requestId, 'seen') },
      ],
      onDismiss: () => answerPointAction(request.requestId, 'seen'),
      grupo: 'Chamados',
    })
    pointActionToasts.set(request.requestId, toastId)
  }

  /** Guarda o motivo no topo dos recentes: repetido sobe, e só os `TRAVEL_DENY_RECENTS_MAX` mais novos ficam. */
  const rememberDenyReason = (motivo: string) => {
    travelDenyRecents = [motivo, ...travelDenyRecents.filter((texto) => texto !== motivo)].slice(0, TRAVEL_DENY_RECENTS_MAX)
  }

  const answerAction = (requestId: string, accepted: boolean, reply = '') => {
    const toastId = actionToasts.get(requestId)
    actionToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    void dispatch(session.answerTokenAction(requestId, accepted, reply))
  }

  /**
   * AGIR SOBRE UMA FICHA: o pedido entra na Caixa de Pedidos ("Pedidos"), e
   * espera o mestre como o pedido de passagem — o jogador olha "Aguardando…".
   * "Deixar" e "Não", como os outros pedidos; o × vale "Não". Sem "emLote": o
   * "Deixar todos" da caixa é da passagem, e deixar de uma vez um beijo e uma
   * briga não é uma decisão só. O campo "Resposta só para Ana" leva junto o
   * que o NPC responde: o texto vai só a quem pediu, e não à cena (o recado de
   * cena chega a todos). No "Deixar", o dono da ficha-alvo (se for jogador)
   * recebe o aviso do que o colega fez — a sessão decide quem é.
   */
  const askAction = (request: TokenActionRequest) => {
    const where = request.sceneName === undefined ? '' : ` em ${request.sceneName}`
    const text = `${request.playerName} → ${request.targetName}${where}: ${TOKEN_ACTION_LABELS[request.action]} (${distanceLabel(request.distanceCells)}) — "${request.text}"`
    const toastId = toastSink.push('instrucao', text, null, {
      actions: [
        { label: 'Deixar', run: (resposta) => answerAction(request.requestId, true, resposta) },
        { label: 'Não', run: (resposta) => answerAction(request.requestId, false, resposta) },
      ],
      onDismiss: () => answerAction(request.requestId, false),
      grupo: 'Pedidos',
      // No Falar, o que o mestre escreve é a fala do NPC (caça J14): o campo diz isso. O texto continua indo só a quem pediu.
      resposta: {
        rotulo: request.action === 'falar' ? `O que ${request.targetName} responde (opcional)` : `Resposta só para ${request.playerName} (opcional)`,
        maxLength: TOKEN_ACTION_REPLY_MAX_LENGTH,
      },
    })
    actionToasts.set(request.requestId, toastId)
  }

  /**
   * "há 3 min · agora a 20 casas do pino", lido do mundo de AGORA a cada
   * chamada (a tela relê sozinha). `''` quando o pedido já não espera: a
   * linha não inventa idade para pergunta respondida. Não envia nada.
   */
  const travelDetail = (requestId: string): string => {
    const status = session === null ? null : session.travelRequestStatus(requestId, world())
    if (status === null) return ''
    return linhaDoPedidoVivo(clock() - status.requestedAt, status.distanceCells)
  }

  /** Tira o aviso de espera do Volto já: a pergunta voltou ou o pedido morreu. */
  const dismissHeld = (requestId: string) => {
    const toastId = heldToasts.get(requestId)
    if (toastId === undefined) return
    heldToasts.delete(requestId)
    toastSink.dismiss(toastId)
  }

  /**
   * VOLTO JÁ: o "Deixar ir" não levou ninguém porque o jogador está fora da
   * mesa. O mestre precisa LER isso — sem o aviso, ele acha que liberou, e a
   * pergunta que volta na volta do jogador parece repetida à toa. Fica até a
   * pergunta voltar (ou o pedido morrer): é o estado do pedido, não um fato
   * que passa.
   */
  const announceHeld = (request: TravelRequest) => {
    dismissHeld(request.requestId)
    const toastId = toastSink.push('info', `${request.playerName} está no Volto já: o "Deixar ir" para ${request.toSceneName} espera a volta, e a pergunta volta aqui.`, null)
    heldToasts.set(request.requestId, toastId)
  }

  /** CORREIO: "Entregar" leva o bilhete a quem ia receber; "Interceptar" (e o ×) some com ele. */
  const answerLetter = (letterId: string, deliver: boolean) => {
    const toastId = letterToasts.get(letterId)
    letterToasts.delete(letterId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    void dispatch(deliver ? session.deliverLetter(letterId) : session.interceptLetter(letterId))
  }

  /**
   * CORREIO: o bilhete vira um aviso que ESPERA o mestre, com o texto inteiro
   * (ler é só olhar). Atrasar é não responder ainda: o aviso fica. O × vale
   * "Interceptar", como o "Não" do pedido de passagem: o aviso nunca some
   * deixando o bilhete preso no correio. Grupo próprio, fora de "Pedidos": o
   * "Deixar todos" de lá não pode entregar bilhete. O da caixa "Bilhetes (N)"
   * entrega todos: "Entregar" é a resposta em lote (sem ela o botão não fazia nada).
   */
  const askLetter = (letter: LetterRequest) => {
    const text = `${letter.fromName} → ${letter.toName}, ${letterViaPhrase(letter.via)}: "${letter.text}"`
    const toastId = toastSink.push('instrucao', text, null, {
      actions: [
        { label: 'Entregar', run: () => answerLetter(letter.letterId, true), emLote: true },
        { label: 'Interceptar', run: () => answerLetter(letter.letterId, false) },
      ],
      onDismiss: () => answerLetter(letter.letterId, false),
      grupo: 'Bilhetes',
    })
    letterToasts.set(letter.letterId, toastId)
  }

  /**
   * Resposta ao pedido de passagem. `allow`: "Deixar ir" (ou "Liberar uma
   * vez", no pino trancado); `'pede'`: "Passar para pede" — o jogador passa e
   * o pino trancado vira "pede" na cena dele. `motivo`: o texto do "Não,
   * porque…" (só com `allow` falso).
   */
  const answerTravel = (requestId: string, allow: boolean | 'pede', motivo?: string) => {
    const toastId = travelToasts.get(requestId)
    travelToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    // Qualquer resposta tira o ocupante da cabine: "Não" e recusa a deixam na
    // parada, livre; "Deixar ir" a leva (e o broadcast da chegada já sai).
    releaseCabine(requestId)
    if (session === null) return
    if (allow === false) {
      const pendente = session.isTravelPending(requestId)
      void dispatch(session.denyTravel(requestId, motivo))
      // Só o motivo que chegou a ser dito entra nos recentes: pedido que já tinha morrido não conta.
      if (pendente && motivo !== undefined && motivo.trim().length > 0) rememberDenyReason(clampTravelDenyText(motivo.trim()))
      // O pedido saiu da sessão: o selo "pedido" da lista Cenas sai junto.
      notifyPlayersIfChanged()
      return
    }
    const result = allow === 'pede' ? session.approveLockedTravelAsAsk(requestId, world()) : session.approveTravel(requestId, world())
    if (result.travelHeld !== undefined) {
      announceHeld(result.travelHeld)
      notifyPlayersIfChanged()
      return
    }
    if (result.applyPinPassage !== undefined) {
      const { pinId, passagem, sceneId, exitId } = result.applyPinPassage
      // Pelo pino (a principal), a chamada de sempre; `exitId` só vai quando é uma saída extra.
      if (exitId === undefined) deps.setPinPassage?.(pinId, passagem, sceneId)
      else deps.setPinPassage?.(pinId, passagem, sceneId, exitId)
    }
    if (result.applyTransfer === undefined) {
      // Recusa da revalidação (o token andou, o pino sumiu, a porta foi
      // trancada) ou pedido que já morreu.
      void dispatch(result)
      // Barrada do outro lado depois do aviso: o pedido volta como disputa,
      // e o mestre decide lendo quem barrou.
      if (result.travelRequest !== undefined) askTravel(result.travelRequest)
      notifyPlayersIfChanged()
      return
    }
    completeTransfer(result, result.applyTransfer)
  }

  /**
   * "Deixar ir com quem está perto": a sessão revalida tudo no clique (quem
   * pediu e quem ainda está perto) e devolve quem pediu primeiro. Cada um
   * passa pela mesma conclusão do "Deixar ir" — a ficha muda de cena pela
   * store (`transferToken`, fora do desfazer), depois o "Você chegou".
   */
  const answerTravelTogether = (requestId: string) => {
    const toastId = travelToasts.get(requestId)
    travelToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    const [lead, ...companions] = session.approveTravelTogether(requestId, world())
    if (lead === undefined || lead.applyTransfer === undefined) {
      // Pedido que já morreu, ou recusa da revalidação: ninguém foi.
      if (lead !== undefined) void dispatch(lead)
      // Barrada do outro lado depois do aviso: como no "Deixar ir"
      // (`answerTravel`), o pedido volta à Caixa como disputa. Sem isso o
      // jogador seguia "Aguardando o mestre…" e o mestre não tinha onde responder.
      if (lead?.travelRequest !== undefined) askTravel(lead.travelRequest)
      notifyPlayersIfChanged()
      return
    }
    completeTransfer(lead, lead.applyTransfer)
    for (const companion of companions) {
      if (companion.applyTransfer !== undefined) completeTransfer(companion, companion.applyTransfer)
    }
    // Quem foi junto e também tinha pedido: o aviso dele não pergunta mais nada.
    pruneTravelToasts()
  }

  /**
   * Move a ficha de quem viaja e, SÓ se ela passou, cada ficha que atravessa
   * junto pela mesma travessia da store:
   *
   * AJUDANTE CONTRATADO: as fichas emprestadas a este jogador que estavam na
   * mesma cena de partida (`transfer.companions`). O ajudante que não der para
   * mover (sumiu da cena) fica onde estava: a viagem do dono não desanda por
   * causa dele.
   *
   * LEVAR FICHA JUNTO: as fichas que `tokenId` leva (`transfer.junto`). Ficha
   * levada que não passou (sumiu entre a validação e aqui) não desfaz a de
   * quem leva: ela chegou, e é isso que o aviso diz.
   *
   * MONTARIA E FAMILIAR: o séquito (`transfer.entourage`), cada um na casa que
   * a sessão escolheu. O diário e o "Você chegou" são da ficha principal: o
   * pônei não é viagem à parte.
   *
   * Devolve se a ficha PRINCIPAL mudou de cena.
   */
  const applyTransferAlong = (transfer: AppliedTransfer): boolean => {
    // ATALHO NA MESMA CENA (`fromSceneId === toSceneId`): cada ficha só anda
    // (`moveWithinScene`); a troca de cena da store recusaria origem e destino iguais.
    const apply = transfer.fromSceneId === transfer.toSceneId ? moveWithinScene : deps.applyTransfer
    if (apply === undefined) return false
    // `tamanho` (Desfazer) é só da ficha da frente: quem vai junto chega como entra lá.
    const { companions = [], junto, entourage, tamanho, ...alone } = transfer
    // VEÍCULO: quem vem a bordo da principal (`adventureStore.transferToken`)
    // não senta na casa já dada a quem atravessa depois dela, logo abaixo.
    const current = world()
    const from = [current.open, ...current.background].find((scene) => scene.sceneId === transfer.fromSceneId)
    // As casas guardadas no tamanho com que cada uma CHEGA (padrão da cena de chegada); no atalho, o de agora.
    const to =
      transfer.fromSceneId === transfer.toSceneId ? undefined : [current.open, ...current.background].find((scene) => scene.sceneId === transfer.toSceneId)
    const hold = from === undefined ? alone.hold : holdAlongSeats(alone.hold, [...companions, ...(junto ?? []), ...(entourage ?? [])], from.map, to?.map)
    const frente = hold === undefined ? alone : { ...alone, hold }
    if (!apply(tamanho === undefined ? frente : { ...frente, tamanho })) return false
    // Ausente é o caso comum (ninguém acompanha), não falha.
    for (const companion of companions) apply({ ...alone, tokenId: companion.tokenId, x: companion.x, y: companion.y })
    for (const carried of junto ?? []) apply({ ...alone, tokenId: carried.tokenId, x: carried.x, y: carried.y })
    for (const seat of entourage ?? []) apply({ ...alone, tokenId: seat.tokenId, x: seat.x, y: seat.y })
    return true
  }

  /**
   * ATALHO NA MESMA CENA: a ficha só anda dentro do mapa, pelo mesmo caminho
   * do movimento do jogador (fora do desfazer do mestre). A troca de cena da
   * store recusa origem e destino iguais, e está certa: não há o que trocar.
   * A cena aberta vai sem `sceneId`, como o movimento de sempre.
   */
  const moveWithinScene = (transfer: AppliedTransfer): boolean => {
    const { tokenId, x, y, toSceneId, hold } = transfer
    const current = world()
    const scene = [current.open, ...current.background].find((s) => s.sceneId === toSceneId)
    const aberta = current.open.sceneId === toSceneId
    // VEÍCULO: quem atravessa é o veículo da motorista, com gente a bordo — salta com todos.
    if (scene !== undefined && passengerIdsOf(scene.map, tokenId).length > 0 && deps.applyVehicleHop !== undefined) {
      deps.applyVehicleHop(tokenId, x, y, aberta ? undefined : toSceneId, hold)
    } else if (aberta) deps.applyMove(tokenId, x, y)
    else deps.applyMove(tokenId, x, y, toSceneId)
    return true
  }

  /**
   * ATALHO NA MESMA CENA: "Ana atravessou para outro ponto de Torre". Não
   * entra no cartão "entrou em" da cena (`announceArrival`): ela não chegou,
   * só andou dentro dela. Some sozinho como o cartão de chegada.
   */
  const announceShortcut = (transfer: AppliedTransfer) => {
    const goTo = deps.onGoToScene
    toastSink.push(
      'info',
      `${transfer.playerName} atravessou para outro ponto de ${transfer.toSceneName}`,
      CHEGADA_TOAST_MS,
      goTo === undefined ? {} : { actions: [{ label: 'Ir lá', run: () => goTo(transfer.toSceneId, transfer.x, transfer.y, transfer.piso ?? 0) }] },
    )
  }

  /**
   * A ficha troca de cena: "Deixar ir" do mestre ou pino livre. Move pela
   * store ANTES de mandar o `scene.changed`, e só avisa a chegada se moveu.
   * No atalho na mesma cena ela só anda (`moveWithinScene`).
   */
  const completeTransfer = (result: HostResult, transfer: AppliedTransfer) => {
    // `moveAndLog` passa por `applyTransferAlong`: quem ela leva vai junto, e
    // no atalho na mesma cena ela só anda (`moveWithinScene`).
    const moved = moveAndLog(transfer)
    // LEVAR FICHA JUNTO: o pedido de passagem de quem foi levado morreu na
    // sessão (`carriedAlong`); o aviso "Fulano quer passar por…" sai junto,
    // senão o "Deixar ir" dele ficaria na tela sem fazer nada.
    pruneTravelToasts()
    if (!moved) {
      // O "Você chegou" não pode sair: a ficha não saiu do lugar.
      // Só a quem PEDIU: o dono de uma ficha levada junto (`by: 'master'`) não pediu nada.
      const askers = result.outbound.filter(({ msg }) => !(msg.type === 'scene.changed' && msg.by !== undefined))
      // Quem foi levado e perdeu o pedido que esperava o mestre lê a recusa dele (`lostTravels`).
      void dispatch({
        outbound: [...askers.map(({ clientId }) => ({ clientId, msg: { type: 'pin.travel.rejected', reason: 'unavailable' } }) satisfies Outbound), ...(result.lostTravels ?? [])],
      })
      // O pedido já saiu da sessão ao ser aprovado: o selo da lista Cenas não pode ficar.
      notifyPlayersIfChanged()
      return
    }
    // A cabine anda ANTES do broadcast: quem ficou na parada de partida já
    // recebe "longe" no mesmo envio em que o viajante chega.
    if (result.applyCabine !== undefined) deps.applyCabine?.(result.applyCabine)
    // Primeiro `scene.changed`, depois o snapshot da cena nova: a ordem dos
    // `net_send` é a ordem em que o jogador recebe.
    void dispatch(result)
    broadcastNow()
    notifyPlayersIfChanged()
    if (transfer.fromSceneId === transfer.toSceneId) announceShortcut(transfer)
    else announceArrival(transfer)
    // CHAVE ABRE PORTA no pino trancado: só depois de a ficha mudar de cena —
    // se não moveu, ninguém abriu nada.
    if (result.pinKeyUsed !== undefined) toastSink.push('info', pinKeyLine(result.pinKeyUsed))
  }

  /**
   * "Ana abriu a porta" / "Ana fechou a porta" (com "em Cripta" quando é numa
   * cena de fundo). Aviso comum, some sozinho; o novo do mesmo jogador
   * substitui o anterior dele para o abre-e-fecha não empilhar.
   */
  const announceDoor = (door: AppliedDoor) => {
    const previous = doorToasts.get(door.playerId)
    if (previous !== undefined) toastSink.dismiss(previous)
    const where = door.sceneName === undefined ? '' : ` em ${door.sceneName}`
    const text = `${door.playerName} ${door.open ? 'abriu' : 'fechou'} a porta${where}`
    doorToasts.set(door.playerId, toastSink.push('info', text))
  }

  /**
   * Pedido de passagem válido: vira um aviso que ESPERA o mestre (não some
   * sozinho — o jogador está parado olhando "Aguardando o mestre…"). O × vale
   * "Não": a pergunta nunca some sem resposta. Grupo "Pedidos": com dois ou
   * mais esperando, viram uma caixa só, e o "Deixar todos" dela roda o
   * "Deixar ir" (`emLote`) de cada um — a mesma revalidação, pedido a pedido.
   *
   * Embaixo da frase, a linha viva "há 3 min · agora a 20 casas do pino"
   * (`travelDetail`): o mestre vê quem espera há mais tempo e se a ficha
   * ainda está no pino antes de deixar ir.
   */
  const askTravel = (request: TravelRequest) => {
    dismissHeld(request.requestId)
    if (request.trancada === true) {
      askLockedTravel(request)
      return
    }
    // BARRADA do outro lado: é uma disputa, e o botão diz o que ele faz com a
    // barra. Fora do "Deixar todos" e do "com quem está perto": quebrar a barra
    // de um colega não vai em lote.
    const barrada = request.barradaPor
    // Quem está perto AGORA, só para oferecer o botão e dizer quantos; o
    // clique conta de novo (`answerTravelTogether`), porque o grupo anda.
    const nearby = session === null || barrada !== undefined ? 0 : session.travelCompanions(request.requestId, world()).length
    const together = nearby === 0 ? [] : [{ label: `Deixar ir com quem está perto (${nearby})`, run: () => answerTravelTogether(request.requestId) }]
    // Pino com passe: o mestre lê que o pedido veio porque a ficha não tem o passe.
    const semPasse = request.motivo === 'sem-passe' ? ' (sem passe)' : ''
    // CABINE DE TRANSPORTE: quem pede com a cabine ali embarcou — o aviso diz
    // em qual cabine ele está, e a parada passa a dizer "ocupada" aos outros.
    const naCabine = request.cabine === undefined ? '' : ` (na cabine ${request.cabine})`
    if (request.cabine !== undefined) {
      travelsComCabine.add(request.requestId)
      scheduleBroadcast()
    }
    const destino = `${travelWithText(request)} por ${request.pinLabel} → ${request.toSceneName}${semPasse}${naCabine}`
    // Na volta do Volto já é a MESMA pergunta: o texto diz por que ela reaparece.
    const pergunta =
      request.heldWhileAway === true
        ? `${request.playerName} voltou do Volto já e ainda quer passar${destino}. O "Deixar ir" esperou a volta.`
        : `${request.playerName} quer passar${destino}`
    const text = barrada === undefined ? pergunta : `${pergunta} (barrada do outro lado por ${barrada})`
    const toastId = toastSink.push('instrucao', text, null, {
      actions:
        barrada === undefined
          ? [
              { label: 'Deixar ir', run: () => answerTravel(request.requestId, true), emLote: true },
              ...together,
              ...travelVerAction(request.requestId),
              { label: 'Não', run: () => answerTravel(request.requestId, false) },
            ]
          : [
              { label: 'Passa (quebra a barra)', run: () => answerTravel(request.requestId, true) },
              ...travelVerAction(request.requestId),
              { label: 'A barra aguenta', run: () => answerTravel(request.requestId, false) },
            ],
      onDismiss: () => answerTravel(request.requestId, false),
      grupo: 'Pedidos',
      resposta: travelDenyResposta(request.requestId),
      detalhe: () => travelDetail(request.requestId),
    })
    travelToasts.set(request.requestId, toastId)
  }

  /**
   * "Ver" de uma linha de pedido de passagem (comum ou pelo pino trancado): o
   * editor vai à ficha de quem pediu, e a linha fica (`mantem`) — olhar não
   * responde. A ficha é lida no clique: ela pode ter andado. Sem quem leve o
   * editor, nenhum "Ver".
   */
  const travelVerAction = (requestId: string): ToastAction[] => {
    const goTo = deps.onGoToPoint
    if (goTo === undefined) return []
    return [
      {
        label: 'Ver',
        mantem: true,
        run: () => {
          const target = session?.travelTarget(requestId, world()) ?? null // null = sala fechada, pedido decidido ou ficha fora de cena
          if (target !== null) goTo(target.sceneId, target.x, target.y)
        },
      },
    ]
  }

  /** "Não, porque…" de uma linha de pedido de passagem: o motivo curto chega só a quem pediu. */
  const travelDenyResposta = (requestId: string): ToastResposta => ({
    rotulo: 'Não, porque…',
    maxLength: TRAVEL_DENY_TEXT_MAX_LENGTH,
    enviar: (texto) => answerTravel(requestId, false, texto),
    recentes: () => travelDenyRecents,
  })

  /**
   * Pedido pelo pino TRANCADO que aceita tentativas: a mesma linha em
   * "Pedidos", com as respostas do cadeado. "Liberar uma vez" leva o jogador e
   * deixa o pino trancado (é ela que o "Deixar todos" roda, `emLote`); "Passar
   * para pede" leva e troca o modo, para a próxima passagem perguntar; "Não"
   * (e o ×) recusa, e "Não, porque…" recusa com o motivo, como na linha comum.
   * "Ver" leva o editor à ficha de quem pediu sem responder. Sem quem troque o
   * modo, a linha fica sem "Passar para pede".
   */
  const askLockedTravel = (request: TravelRequest) => {
    const paraPede = deps.setPinPassage === undefined ? [] : [{ label: 'Passar para pede', run: () => answerTravel(request.requestId, 'pede') }]
    const toastId = toastSink.push('instrucao', `${request.playerName} quer passar${travelWithText(request)} por ${request.pinLabel} (trancada) → ${request.toSceneName}`, null, {
      actions: [
        { label: 'Liberar uma vez', run: () => answerTravel(request.requestId, true), emLote: true },
        ...paraPede,
        ...travelVerAction(request.requestId),
        { label: 'Não', run: () => answerTravel(request.requestId, false) },
      ],
      onDismiss: () => answerTravel(request.requestId, false),
      grupo: 'Pedidos',
      resposta: travelDenyResposta(request.requestId),
    })
    travelToasts.set(request.requestId, toastId)
  }

  /** A pergunta "voltou?" que já não espera o mestre (a Ana voltou pelo resume, quem entrou caiu, a sala fechou) sai da Caixa. */
  const pruneReturnToasts = () => {
    for (const [playerId, toastId] of returnToasts) {
      if (session !== null && session.isReturnPending(playerId)) continue
      returnToasts.delete(playerId)
      toastSink.dismiss(toastId)
    }
  }

  /**
   * Devolve ao mapa as fichas que o mestre guardou de `playerId`, cada uma na
   * cena de onde saiu (sumida a cena, na aberta). `newOwner`: de quem ficam —
   * dele de novo (ele voltou) ou de quem recebeu as fichas dele ("Passar
   * fichas e mapa a…"); `null`, sem dono (Dispensar, sala fechando). Devolve
   * os nomes, para o aviso.
   */
  const restoreStoredOf = (playerId: string, newOwner: string | null): string[] => {
    const stored = storedTokens.get(playerId)
    if (stored === undefined) return []
    storedTokens.delete(playerId)
    const current = world()
    const backgroundIds = new Set(current.background.map((scene) => scene.sceneId))
    for (const { token, sceneId } of stored) {
      // Ausente = a cena aberta: a de onde saiu, se é ela agora, ou a cena que sumiu.
      const where = sceneId !== null && sceneId !== current.open.sceneId && backgroundIds.has(sceneId) ? sceneId : undefined
      deps.restoreToken?.(token, where)
      if (newOwner !== null && session !== null) void dispatch(session.assignToken(newOwner, token.id))
    }
    return stored.map(({ token }) => token.name)
  }

  /** "É ela" ou "Outra pessoa". Só o "É ela" muda algo: a conexão nova vira a Ana, e a ficha guardada dela volta. */
  const answerReturn = (candidate: ReturnCandidate, same: boolean) => {
    const toastId = returnToasts.get(candidate.playerId)
    returnToasts.delete(candidate.playerId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!same) {
      session.denyReturn(candidate.playerId)
      return
    }
    const result = session.confirmReturn(candidate.playerId, candidate.previousId, world())
    if (result.outbound.length === 0) {
      // A pergunta já não valia: nada mudou.
      notifyPlayersIfChanged()
      return
    }
    void dispatch(result)
    restoreStoredOf(candidate.previousId, candidate.previousId)
    // Voltou: o "Ana caiu" dela sai da tela, como na volta pelo resume.
    announceReturn(candidate.previousId, candidate.name)
    // Uma segunda "ana" que esperava a mesma pergunta: a Ana já voltou, e a pergunta dela sai.
    pruneReturnToasts()
    // A "Ana (2)" deixou de existir, e a sessão esqueceu os pedidos dela (pino,
    // porta, ação no ponto, mão): o "Deixar ir" ou o "Visto" que sobrasse na
    // Caixa não chegaria a ninguém.
    pruneTravelToasts()
    pruneCallToasts()
    broadcastNow()
    notifyPlayersIfChanged()
  }

  /**
   * Alguém entrou com o nome de quem está fora: "Ana voltou?" na Caixa. O ×
   * vale "Outra pessoa" — juntar duas pessoas é o que não pode acontecer sem
   * o mestre dizer. Fica até a resposta: quem entrou está esperando personagem.
   */
  const askReturn = (candidate: ReturnCandidate) => {
    const toastId = toastSink.push('instrucao', `${candidate.name} voltou?`, null, {
      actions: [
        { label: 'É ela', run: () => answerReturn(candidate, true) },
        { label: 'Outra pessoa', run: () => answerReturn(candidate, false) },
      ],
      onDismiss: () => answerReturn(candidate, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    returnToasts.set(candidate.playerId, toastId)
  }

  /** A aba velha de quem voltou por outra aba já leu `session.replaced`: derruba a conexão dela. */
  const dropReplaced = (clientId: string) => {
    lastHeard.delete(clientId)
    awayClients.delete(clientId)
    gzipClients.delete(clientId)
    // O `close` do Rust também passa por `dropClient`, mas só depois do kick: o liberado dela sai já.
    esquecerConexaoDosSons(clientId)
    tirarDasLargadas(clientId)
    deps.invoke('net_kick', { clientId }).catch(() => {
      // Já fechada no Rust (a aba foi fechada antes): era o que se queria.
    })
  }

  /**
   * "Espiar" aceito: o mestre lê quem espiou, quem espiou recebe o cone agora,
   * e no fim do prazo sai o snapshot que o fecha — a sessão já não conta a
   * porta espiada depois de `PEEK_DURATION_MS` (a folga cobre o relógio do timer).
   */
  const announcePeek = (peek: HostPeek) => {
    toastSink.push('info', peekNoticeText(peek), PLAYER_JOINED_TOAST_MS)
    broadcastNow()
    const timer = setTimeout(() => {
      peekTimers.delete(timer)
      broadcastNow()
    }, PEEK_DURATION_MS + PEEK_CLOSE_SLACK_MS)
    peekTimers.add(timer)
  }

  /**
   * DESISTIR DO PEDIDO: o pedido saiu da espera sem o mestre responder. A
   * linha dele some da Caixa de Pedidos (um "Deixar ir" ali não levaria
   * ninguém), e no lugar fica um aviso curto que some sozinho — não pede
   * resposta, só explica por que a linha sumiu.
   */
  const dropTravelToast = (cancelled: TravelCancelled) => {
    const toastId = travelToasts.get(cancelled.requestId)
    travelToasts.delete(cancelled.requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    const text = cancelled.reason === 'far' ? `${cancelled.playerName} se afastou da passagem` : `${cancelled.playerName} desistiu de passar`
    toastSink.push('info', text)
  }

  /**
   * FECHADURA COM SEGREDO: o mestre lê cada tentativa conferida (quem, onde, o
   * que tentou), sem que ela vire pedido — a combinação já respondeu sozinha.
   */
  const tellLockAttempt = (attempt: LockAttempt) => {
    const text = attempt.ok
      ? `${attempt.playerName} abriu a fechadura de ${attempt.pinLabel} com “${attempt.tentativa}”`
      : `${attempt.playerName} tentou “${attempt.tentativa}” em ${attempt.pinLabel}: não abriu`
    toastSink.push('info', text)
  }

  /**
   * BILHETE NO LUGAR: o mestre lê na hora quem deixou o quê e em que cena, com
   * "Apagar" (o bilhete que não cabe na mesa). O aviso fica mais que um "info"
   * comum — é uma oferta de ação —, mas some sozinho: marca não é pedido, e
   * ninguém fica esperando resposta do outro lado.
   */
  const tellMarkPlaced = (mark: AppliedMark) => {
    const { marca, playerName, sceneName } = mark
    const text =
      marca.tipo === 'bilhete'
        ? `${playerName} deixou um bilhete em ${sceneName}: “${marca.texto ?? ''}”`
        : `${playerName} riscou uma seta de giz em ${sceneName}`
    const removeMark = deps.removeMark
    const actions =
      removeMark === undefined
        ? []
        : [
            {
              label: 'Apagar',
              // A cena é a que tem a marca no clique, não a de quando ela chegou.
              run: () => {
                if (removeMark(marca.id)) broadcastNow()
                else toastSink.push('info', marca.tipo === 'bilhete' ? 'Esse bilhete já não está no mapa' : 'Essa seta de giz já não está no mapa')
              },
            },
          ]
    toastSink.push('info', text, MARK_NOTICE_MS, { actions })
  }

  /**
   * CABINE DE TRANSPORTE: "Chamar a cabine" que valeu. A chamada entra na fila
   * pelo integrador; só se entrou, o mestre lê o aviso, que fica até ele
   * dispensar (alguém está parado esperando), com "Mandar a cabine", que a
   * leva até a parada — o mesmo caminho do "Trazer a cabine para cá" do
   * painel, que atende a chamada. O recorte do "aqui" depois de mandar sai
   * pela aventura que mudou (`notifyMapChanged` do App).
   */
  const announceCabineCall = (chamada: ChamadaParaMestre) => {
    const { cabineId, chamada: pedido } = chamada
    if (deps.applyChamadaDeCabine === undefined || !deps.applyChamadaDeCabine({ cabineId, chamada: pedido })) return
    // Quem chamou lê "chamada" logo, mesmo com um integrador que não avisa a mudança.
    scheduleBroadcast()
    const mandar = deps.applyCabine
    toastSink.push(
      'instrucao',
      `${chamada.jogador} chamou a cabine ${chamada.cabine} em ${chamada.cena}`,
      null,
      mandar === undefined ? {} : { actions: [{ label: 'Mandar a cabine', run: () => mandar({ cabineId, parada: pedido.parada }) }] },
    )
  }

  const onMessage = (event: { payload: unknown }) => {
    if (session === null || !isRecord(event.payload)) return
    const clientId = parseClientId(event.payload.clientId)
    if (clientId === null) return
    // Qualquer mensagem é prova de vida, não só o ping.
    lastHeard.set(clientId, now())
    // SONS AO VIVO: o canal é só mestre → jogador. Do jogador (ou da TV) que ENTROU vale só o
    // `som.falhou`, e nada de som passa pela sessão: ninguém faz o host tocar ou parar. Antes da
    // marca de "aba de lado": o `som.falhou` sai da F5 sozinho, não prova que alguém olha a aba.
    // Quem não entrou segue para a sessão, que recusa e derruba (`concludeMessage`), como todo lixo.
    const crua: unknown = event.payload.msg
    if (isRecord(crua) && typeof crua.type === 'string' && crua.type.startsWith('som.') && entrouNaSala(session, clientId)) {
      const falha = parseSomFalhou(crua)
      if (falha !== null) receberFalhaDeSom(clientId, falha)
      return
    }
    // CUTSCENE EM VÍDEO: andamento, pronta e fim do vídeo de quem ENTROU ficam fora da sessão, como o `som.falhou`.
    if (isRecord(crua) && typeof crua.type === 'string' && crua.type.startsWith('cutscene.video.') && entrouNaSala(session, clientId)) {
      const doVideo = lerCutsceneVideoDoJogador(crua)
      if (doVideo !== null) receberDoVideo(clientId, doVideo)
      return
    }
    // LARGADA COMBINADA: o "pronta" de quem ENTROU também fica fora da sessão, como o `som.falhou`.
    // Só vale para um preparo em curso que espera por esta conexão; o resto (repetido, atrasado, inventado) some.
    if (isRecord(crua) && crua.type === 'cutscene.pronta' && entrouNaSala(session, clientId)) {
      const pronta = lerCutscenePronta(crua)
      if (pronta !== null) largadasEmCurso.get(pronta.preparo)?.pronta(clientId)
      return
    }
    // E a batida de quem ainda carrega ("estou viva"): a mesa espera por ela até o teto maior.
    if (isRecord(crua) && crua.type === 'cutscene.carregando' && entrouNaSala(session, clientId)) {
      const carregando = lerCutsceneCarregando(crua)
      if (carregando !== null) largadasEmCurso.get(carregando.preparo)?.carregando(clientId)
      return
    }
    // Só o ping diz em que plano está a aba; qualquer outra mensagem vem de quem está olhando.
    const parsed = parsePlayerMessage(event.payload.msg)
    if (parsed?.type === 'ping' && parsed.away === true) awayClients.add(clientId)
    else awayClients.delete(clientId)
    // Antes de a sessão responder: o `welcome` e o mapa que saem deste join já vão comprimidos.
    if (parsed?.type === 'join') {
      if (parsed.accept?.includes('gzip') === true) gzipClients.add(clientId)
      else gzipClients.delete(clientId)
    }
    const before = session.listPlayers()
    // Tela da mesa conta como "já entrou": o lixo que ela mandasse depois não a derruba como join recusado.
    const wasTable = session.isTable(clientId)
    const wasJoined = wasTable || before.some((p) => p.clientId === clientId)
    // CONTAS: o PIN (ou o aparelho) é conferido aqui, fora da sessão, que é síncrona; ela só recebe quem passou.
    // Sem `deps.contas` (a Visão de jogador), o `join` com PIN segue para a sessão, que o recusa.
    const credential = parsed?.type === 'join' && !wasJoined ? accountCredentialOf(parsed) : null
    if (parsed?.type === 'join' && credential !== null && deps.contas !== undefined) {
      void entrarComConta(deps.contas, clientId, parsed.code, parsed.name, credential)
      return
    }
    // O bilhete só vale conferido aqui: na sessão, ele viraria uma entrada só pelo nome.
    if (credential?.kind === 'ticket') {
      void sendThenKick({ outbound: [{ clientId, msg: { type: 'account.refused', reason: 'unavailable' } }] }, clientId)
      return
    }
    concludeMessage(clientId, session.handleMessage(clientId, event.payload.msg, world()), before, wasJoined)
  }

  /**
   * CONTAS DOS JOGADORES — a entrada com nome + PIN ou com o aparelho
   * lembrado (`net/entradaComConta.ts`). Uma por conexão; a recusa responde e
   * derruba a conexão, como o código errado: cada nova tentativa paga um
   * socket novo. Na entrada com PIN, o aparelho ganha o segredo que o deixa
   * entrar sozinho da próxima vez — mandado UMA vez, depois do `welcome`.
   * O bilhete do Lobby confere com as regras da sala publicada agora
   * (`deps.regrasDoBilhete`) e não dá segredo de aparelho.
   */
  const conferirCredencial = (contas: PortaDasContas, name: string, credential: AccountCredential): Promise<VeredictoDaConta> => {
    switch (credential.kind) {
      case 'device':
        return contas.entrarComAparelho(credential.device)
      case 'pin':
        return contas.entrarComPin(name, credential.pin)
      case 'ticket':
        // Sem a sala no Lobby (sem internet, pasta sem campanha, Visão de jogador): `null`, e o bilhete é recusado.
        return contas.entrarComBilhete(credential.ticket, deps.regrasDoBilhete === undefined ? null : deps.regrasDoBilhete())
    }
  }

  const entrarComConta = async (contas: PortaDasContas, clientId: string, code: string, name: string, credential: AccountCredential) => {
    const room = session
    if (room === null || accountJoinsInFlight.has(clientId)) return
    // Código errado não chega a gastar conferência: recusa (e derruba) como a sessão faria.
    if (code !== currentRoom?.code) {
      void sendThenKick({ outbound: [{ clientId, msg: { type: 'error', reason: 'bad_code' } }] }, clientId)
      return
    }
    accountJoinsInFlight.add(clientId)
    try {
      const verdict = await conferirCredencial(contas, name, credential)
      // A conexão caiu (ou a sala fechou) enquanto conferia: não há a quem responder.
      if (session !== room || !accountJoinsInFlight.has(clientId)) return
      if (!verdict.ok) {
        const retry = verdict.esperarS === undefined ? {} : { retryInS: verdict.esperarS }
        void sendThenKick({ outbound: [{ clientId, msg: { type: 'account.refused', reason: verdict.motivo, ...retry } }] }, clientId)
        return
      }
      const before = room.listPlayers()
      const result = room.joinWithAccount(clientId, { code, conta: verdict.conta }, world())
      concludeMessage(clientId, result, before, false)
      if (credential.kind !== 'pin' || result.contaEntrou === undefined) return
      const token = await contas.lembrarAparelho(verdict.conta.id, credential.deviceLabel)
      if (session !== room || !accountJoinsInFlight.has(clientId)) return
      if (token === null) toastSink.push('error', accountDeviceFailedText(verdict.conta.nome))
      else void dispatch({ outbound: [{ clientId, msg: { type: 'account.device', token } }] })
    } finally {
      accountJoinsInFlight.delete(clientId)
    }
  }

  /** O que vem depois da resposta da sessão: despachar, avisar o mestre, gravar, refazer o mapa de todos. */
  const concludeMessage = (clientId: string, result: HostResult, before: PlayerInfo[], wasJoined: boolean) => {
    if (session === null) return
    const rejectedJoin =
      !wasJoined && result.outbound.some((o) => (o.msg.type === 'error' && KICK_ON_JOIN_ERROR.has(o.msg.reason)) || o.msg.type === 'account.refused')
    if (rejectedJoin) {
      // Conexão que nem entrou manda lixo, código que a sessão recusa ou é TV recusada: responde
      // e libera a vaga no Rust. O código errado de verdade o Rust já barra antes
      // de chegar aqui; esta recusa é a defesa da sessão, não o caminho comum.
      void sendThenKick(result, clientId)
      return
    }
    // Pino livre: a passagem já vem decidida. O `scene.changed` do resultado
    // só pode sair DEPOIS de a ficha mudar de cena, então quem despacha é a
    // mesma conclusão do "Deixar ir".
    if (result.applyTransfer !== undefined) completeTransfer(result, result.applyTransfer)
    // Item livre ou "Dar a…": grava antes de responder, pelo mesmo motivo.
    else if (result.applyItems !== undefined) completeItems(result, result.applyItems)
    else {
      const sent = dispatch(result)
      // Aba nova da mesma pessoa: a velha lê "session.replaced" e só depois cai.
      const replaced = result.replacedClientId
      if (replaced !== undefined) void sent.then(() => dropReplaced(replaced))
    }
    if (result.returnCandidate !== undefined) askReturn(result.returnCandidate)
    if (!wasJoined) {
      // Voltou (resume) quem teve a ficha guardada: ela volta ao mapa, de novo dele.
      const joined = session.listPlayers().find((p) => p.clientId === clientId)
      const restored = joined !== undefined && restoreStoredOf(joined.playerId, joined.playerId).length > 0
      // Voltou quem teve a ficha emprestada: quem a jogava precisa do mapa sem ela.
      // CONTAS: quem entrou com a conta ganhou ficha — os colegas veem o dono novo no mapa de agora.
      const accountTokens = result.contaEntrou !== undefined && result.contaEntrou.tokenIds.length > 0
      // MUNDO DO LIVRO: idem para quem entrou pelo nome ligado a fichas.
      const namedTokens = result.fichasPeloNome !== undefined && result.fichasPeloNome.tokenIds.length > 0
      if (restored || accountTokens || namedTokens || result.loansReturned !== undefined) broadcastNow()
    }
    // A Ana voltou pelo resume: a pergunta "Ana voltou?" que outro aparelho provocou já não vale.
    pruneReturnToasts()
    if (result.signal !== undefined) deps.onSignal?.(result.signal)
    if (result.playerLaser !== undefined) deps.onPlayerLaser?.(result.playerLaser)
    if (result.medidaDoJogador !== undefined) deps.onMedidaDoJogador?.(result.medidaDoJogador)
    if (result.call !== undefined) announceCall(result.call)
    // Mão baixada: a linha do chamado sai da caixa.
    pruneCallToasts()
    if (result.pointAction !== undefined) askPointAction(result.pointAction)
    if (result.diceRoll !== undefined) deps.onDiceRoll?.(result.diceRoll)
    persistChatLine(result)
    if (result.chatChanged === true) notifyMasterChat()
    if (result.seatClaim !== undefined) askSeatClaim(result.seatClaim)
    if (result.applyMove !== undefined) {
      const { tokenId, x, y, sceneId } = result.applyMove
      // Cena aberta: a mesma chamada de sempre, sem o quarto argumento.
      if (sceneId === undefined) deps.applyMove(tokenId, x, y)
      else deps.applyMove(tokenId, x, y, sceneId)
      // Caça 12/11 (O1): a tela de quem andou sai já; a dos colegas da cena dele, uma por tarefa logo em seguida.
      broadcastNow({ primeiro: clientId })
    }
    if (result.applyDoor !== undefined) {
      // Todos veem a porta nova: o mestre pela store, os jogadores pelo snapshot imediato.
      applyDoorAndBroadcast(result.applyDoor)
      // Com a chave, o aviso é o `doorKeyLine` logo abaixo (e sem quem destranque a porta nem abriu).
      // Com o ferrolho, é o da tranca: "passou o ferrolho" já diz que fechou.
      if (result.applyDoor.unlock !== true && result.trancaAviso === undefined) announceDoor(result.applyDoor)
    }
    if (result.applyNivelDaAgua !== undefined) applyNivelDaAguaAndBroadcast(result.applyNivelDaAgua)
    if (result.trancaAviso !== undefined) {
      announceTranca(result.trancaAviso)
      // Ferrolho sem porta a mexer, ou barra de pino: só a sessão mudou, e a
      // marca de quem está do lado da tranca sai no recorte novo.
      if (result.applyDoor === undefined) broadcastNow()
    }
    // TELA RECUSADA (análise 18/11/2026, 2.2): a tela do jogador ficou parada; o mestre fica sabendo qual campo.
    if (result.telaRecusada !== undefined) {
      const quem = result.telaRecusada.playerName === '' ? 'um jogador' : result.telaRecusada.playerName
      toastSink.push('error', `A tela de ${quem} recusou o mapa (campo "${result.telaRecusada.campo}") e ficou parada na anterior. Peça para ele recarregar a página; se voltar, avise o Claude.`)
    }
    // Sem quem destranque, a porta não abriu: o aviso não pode dizer que abriu.
    if (result.doorKeyUsed !== undefined && deps.unlockAndOpenDoor !== undefined) toastSink.push('info', doorKeyLine(result.doorKeyUsed))
    if (result.peek !== undefined) announcePeek(result.peek)
    // DAR ITEM: só depois de gravar (o `completeItems` acima); sem quem grave, nada mudou de mão e ninguém é avisado.
    if (result.doacao !== undefined && deps.applyItems !== undefined) announceDoacao(result.doacao)
    if (result.barDispute !== undefined) askBarDispute(result.barDispute)
    if (result.travelRequest !== undefined) {
      if (deps.applyTransfer === undefined) {
        // Integrador sem transferência: ninguém do lado do mestre saberia atender.
        void dispatch(session.denyTravel(result.travelRequest.requestId))
      } else askTravel(result.travelRequest)
    }
    if (result.travelCancelled !== undefined) dropTravelToast(result.travelCancelled)
    if (result.doorRequest !== undefined) {
      // Integrador sem quem destranque: a pergunta não teria resposta que abrisse a porta.
      if (deps.unlockAndOpenDoor === undefined) void dispatch(session.denyDoorRequest(result.doorRequest.requestId))
      else askDoor(result.doorRequest)
    }
    if (result.hideRequest !== undefined) {
      // Integrador sem quem esconda a ficha: "Deixar" não teria o que fazer.
      if (deps.hideToken === undefined) void dispatch(session.denyHide(result.hideRequest.requestId))
      else askHide(result.hideRequest)
    }
    if (result.itemRequest !== undefined) {
      // Integrador sem quem grave a mochila: "Deixar" não teria como entregar.
      if (deps.applyItems === undefined) void dispatch(session.denyItemRequest(result.itemRequest.requestId))
      else askItem(result.itemRequest)
    }
    if (result.pedidoAoNpc !== undefined) {
      // Integrador sem quem grave a mochila: "Aceitar" não teria como entregar.
      if (deps.applyItems === undefined) void dispatch(session.recusarPedidoAoNpc(result.pedidoAoNpc.requestId, ''))
      else askPedidoAoNpc(result.pedidoAoNpc)
    }
    // "Mostrar meu mapa a…" aceito: o colega recebe o trecho no snapshot de agora.
    if (result.mapShared !== undefined) broadcastNow()
    if (result.actionRequest !== undefined) askAction(result.actionRequest)
    if (result.myNotesChanged === true) scheduleMyNotesSave()
    if (result.purchaseRequest !== undefined) {
      // Integrador sem quem grave a mochila: "Vender" não teria como entregar.
      if (deps.applyItems === undefined) void dispatch(session.denyPurchase(result.purchaseRequest.requestId))
      else askPurchase(result.purchaseRequest)
    }
    if (result.tradeUpdate !== undefined) announceTrade(result.tradeUpdate)
    if (result.chamadaDeCabine !== undefined) announceCabineCall(result.chamadaDeCabine)
    if (result.letter !== undefined) askLetter(result.letter)
    // ESPIAR PELA PASSAGEM: o mestre lê quem olhou e para onde, e decide se alguém de lá percebe.
    if (result.pinPeek !== undefined) {
      const { playerName, pinLabel, toSceneName } = result.pinPeek
      toastSink.push('info', `${playerName} espiou por ${pinLabel} → ${toSceneName}`)
    }
    if (result.applyTokenEdit !== undefined && deps.applyTokenEdit !== undefined) {
      // Mesma regra da porta: o mestre vê pela store, os outros jogadores pelo snapshot imediato.
      deps.applyTokenEdit(result.applyTokenEdit)
      broadcastNow()
    }
    if (result.applyPersonagem !== undefined && deps.applyPersonagem !== undefined) {
      // O mestre vê pela aventura (a janela da ficha aberta acompanha); quem
      // pediu já recebeu a ficha nova na resposta, e o broadcast não a repete.
      deps.applyPersonagem(result.applyPersonagem)
      broadcastNow()
      const { criadoPor, ajustadoPor, personagem } = result.applyPersonagem
      if (criadoPor !== undefined) toastSink.push('info', `${criadoPor} criou a ficha de personagem ${personagem.nome}.`)
      // AJUSTE RÁPIDO do jogador: UM aviso por jogador e ficha, trocado no
      // lugar a cada pedido (a chave), com o que ele mudou na última janela
      // já juntado — dez cliques no "−" são "HP 600 → 590", não dez avisos.
      const linhas = ajustadoPor === undefined ? [] : linhasDoAviso(personagem.historico, ajustadoPor)
      if (ajustadoPor !== undefined && linhas.length > 0) {
        toastSink.push('info', `${ajustadoPor} ajustou ${personagem.nome}: ${linhas.join(' · ')}`, undefined, { chave: `ajuste-da-ficha:${personagem.id}:${ajustadoPor}` })
      }
    }
    if (result.applyLock !== undefined && deps.applyLock !== undefined) {
      // Mesma regra da porta: o cartão do jogador perde a fechadura no snapshot de agora.
      deps.applyLock(result.applyLock)
      broadcastNow()
    }
    if (result.lockAttempt !== undefined) tellLockAttempt(result.lockAttempt)
    if (result.applyMark !== undefined && deps.applyMark !== undefined) {
      // Mesma regra da porta: o mestre vê pela store, quem conhece o ponto pelo snapshot de agora.
      deps.applyMark(result.applyMark)
      broadcastNow()
      tellMarkPlaced(result.applyMark)
    }
    if (result.secretCheckAnswer !== undefined) {
      // Só na tela do mestre: o painel e o aviso. Não há `net_send` com o resultado.
      const answer = result.secretCheckAnswer
      toastSink.push('info', secretCheckAnswerText(answer.playerName, answer.label, answer.result), PLAYER_JOINED_TOAST_MS)
      notifySecretChecksIfChanged()
    }
    if (result.dancaDesfecho !== undefined) aplicarDesfechoDaDanca(result.dancaDesfecho)
    if (result.applyObjetoAberto !== undefined) aplicarObjetoAberto(result.applyObjetoAberto)
    if (result.applyPuzzle !== undefined) aplicarPuzzle(result.applyPuzzle)
    if (result.tentativaNaFechadura !== undefined) useTentativasNasFechadurasStore.getState().registrar(result.tentativaNaFechadura)
    if (result.applyDocumento !== undefined) aplicarDocumento(result.applyDocumento)
    if (result.waitsChanged === true) onWaitsChanged()
    if (result.applyPiso !== undefined && deps.applyPiso !== undefined) {
      // O jogador que subiu recebe o piso novo, e quem ficou deixa de vê-lo, no snapshot imediato.
      deps.applyPiso(result.applyPiso)
      broadcastNow()
    }
    if (result.applyVehicle !== undefined && deps.applyVehicle !== undefined) {
      // Quem subiu (ou desceu) lê "No veículo" — e o motorista novo, o dele — no snapshot imediato.
      deps.applyVehicle(result.applyVehicle)
      broadcastNow()
    }
    notifyPlayersIfChanged()
    notifyDancaIfChanged()
    notifyFogoIfChanged()
    notifyBolhaIfChanged()
    notifyAlavancaIfChanged()
    notifyPescaIfChanged()
    notifyTiroIfChanged()
    notifyJogosDeMesaIfChanged()
    notifyPuzzlesIfChanged()
    if (wasJoined) return
    if (session.isTable(clientId)) announceTable()
    else if (result.reclaimed !== undefined) announceReclaim(result.reclaimed)
    else if (result.contaEntrou !== undefined && result.contaEntrou.tokenIds.length > 0) announceAccountJoin(result.contaEntrou)
    else if (result.fichasPeloNome !== undefined && result.fichasPeloNome.tokenIds.length > 0) announceNamedJoin(result.fichasPeloNome)
    // Troca de aba da mesma pessoa não é chegada; e quem provocou "Ana voltou?" já tem o aviso dele na Caixa.
    else if (result.replacedClientId === undefined && result.returnCandidate === undefined) {
      announceJoin(clientId, new Set(before.filter((p) => !p.connected).map((p) => p.playerId)))
    }
    // MUNDO DO LIVRO: o que não deu para entregar (D2 sem token; ficha com outro do mesmo nome).
    const { contaEntrou, fichasPeloNome } = result
    if (contaEntrou?.semToken !== undefined) announceUndelivered(contaEntrou.playerId, contaEntrou.nome, contaEntrou.semToken, [])
    if (fichasPeloNome !== undefined) announceUndelivered(fichasPeloNome.playerId, fichasPeloNome.nome, fichasPeloNome.semToken, fichasPeloNome.jaComOutro)
  }

  /**
   * A conexão `clientId` caiu — pelo `close` do Rust ou pela varredura de quem
   * ficou mudo. `at`: quando se ouviu dela por último (ausente = agora).
   */
  const dropClient = (clientId: string, at?: number) => {
    if (session === null) return
    // CONTAS: a conferência que ainda estava no ar não responde a ninguém (`entrarComConta`).
    accountJoinsInFlight.delete(clientId)
    lastHeard.delete(clientId)
    awayClients.delete(clientId)
    gzipClients.delete(clientId)
    esquecerConexaoDosSons(clientId)
    tirarDasLargadas(clientId)
    // Conexão que nunca entrou (código errado) — ou que a varredura já deu
    // como caída — não acha jogador: não há quem avisar de novo.
    const dropped = session.listPlayers().find((p) => p.clientId === clientId)
    // DANÇA: quem dançava saiu; os colegas leem o estado novo e, se era o último, sai o desfecho.
    const result = session.disconnect(clientId, at)
    void dispatch(result)
    // COMPARTILHAR COM O MESTRE: a medida de quem caiu some da tela do mestre.
    if (result.medidaDoJogador !== undefined) deps.onMedidaDoJogador?.(result.medidaDoJogador)
    if (result.dancaDesfecho !== undefined) aplicarDesfechoDaDanca(result.dancaDesfecho)
    notifyDancaIfChanged()
    notifyFogoIfChanged()
    notifyBolhaIfChanged()
    notifyAlavancaIfChanged()
    notifyPescaIfChanged()
    notifyTiroIfChanged()
    notifyJogosDeMesaIfChanged()
    notifyPuzzlesIfChanged()
    forgetScreen(clientId)
    if (dropped !== undefined) scheduleDropAnnounce(dropped.playerId, dropped.name)
    pruneTravelToasts()
    pruneCallToasts()
    pruneReturnToasts()
    pruneActionToasts()
    notifyPlayersIfChanged()
  }

  const onPeer = (event: { payload: unknown }) => {
    if (session === null || !isRecord(event.payload)) return
    const clientId = parseClientId(event.payload.clientId)
    if (clientId === null || event.payload.event !== 'disconnected') return
    dropClient(clientId)
  }

  /**
   * Quem está na sala e passou de `HOST_STALE_AFTER_MS` sem mandar nada caiu,
   * mesmo sem o `close` chegar (Wi-Fi que some sem FIN); a aba em segundo
   * plano tem `HOST_AWAY_STALE_AFTER_MS`. O socket zumbi é
   * derrubado no Rust: se ele ressuscitar, o cliente vê o `close` e volta pelo
   * resume, em vez de falar com uma sala que já não o conhece.
   */
  const sweepSilent = () => {
    if (session === null) return
    const at = now()
    const gap = lastSweepAt === null ? 0 : at - lastSweepAt
    lastSweepAt = at
    // EU É QUE TRAVEI: o que os jogadores mandaram enquanto o mestre estava parado ainda está na fila do evento,
    // sem passar por `onMessage`; o silêncio é daqui, não deles. Os prazos andam o tempo parado e ninguém cai
    // nesta volta (antes, 5 s de trava derrubavam a sala inteira e os pedidos pendentes sumiam).
    if (gap > HOST_STALL_MS) {
      const parado = gap - LIVENESS_SWEEP_MS
      for (const [clientId, heard] of lastHeard) lastHeard.set(clientId, heard + parado)
      return
    }
    for (const player of session.listPlayers()) {
      const clientId = player.clientId
      if (clientId === null) continue
      const heard = lastHeard.get(clientId)
      if (heard === undefined) {
        // Entrou por um caminho que não passou por `onMessage`: o prazo começa agora.
        lastHeard.set(clientId, at)
        continue
      }
      const deadline = awayClients.has(clientId) ? HOST_AWAY_STALE_AFTER_MS : HOST_STALE_AFTER_MS
      if (at - heard < deadline) continue
      dropClient(clientId, heard)
      deps.invoke('net_kick', { clientId }).catch(() => {
        // Já fechada no Rust (o `close` chegou junto): era o que se queria.
      })
    }
  }

  const stopLivenessSweep = () => {
    if (livenessTimer !== null) clearInterval(livenessTimer)
    livenessTimer = null
    if (repasseDoFogo !== null) clearInterval(repasseDoFogo)
    repasseDoFogo = null
    if (repasseDaAlavanca !== null) clearInterval(repasseDaAlavanca)
    repasseDaAlavanca = null
    lastHeard.clear()
    awayClients.clear()
    lastSweepAt = null
  }

  const removeListeners = () => {
    for (const unlisten of unlisteners) unlisten()
    unlisteners = []
  }

  /**
   * CHAT SALVO: a conversa guardada da mesa. Disco que não deixa ler não
   * impede a sala de abrir: ela abre sem histórico, com um aviso ao mestre.
   */
  const loadSavedChat = async (): Promise<ChatHistory | undefined> => {
    if (deps.loadChat === undefined) return undefined
    try {
      return await deps.loadChat()
    } catch {
      toastSink.push('error', CHAT_LOAD_FAILED_TEXT)
      return undefined
    }
  }

  const openRoom = async (options: StartOptions): Promise<RoomInfo> => {
    try {
      // Lida antes de abrir: a sala nova regrava o arquivo assim que alguém muda de dono.
      const saved = options.resume === true ? (deps.loadTable?.() ?? null) : null
      const restoreSeats = saved?.seats ?? []
      // O explorado só vale com a mesa: sem assento, não há de quem ele seja.
      const restoreExploration = saved === null ? [] : (deps.loadExploration?.()?.seats ?? [])
      // MINHAS NOTAS: com ou sem "Retomar a mesa" — a nota é de quem a escreveu, e volta a quem entrar com o nome dele.
      const restoreMyNotes = deps.loadMyNotes?.()?.seats ?? []
      // A conversa guardada é lida junto com a abertura no Rust (nunca lança: falha vira aviso).
      const chatLoading = loadSavedChat()
      // Retomar pede o MESMO código: o link e a reconexão automática dos jogadores continuam valendo.
      // O Rust decide se dá (a porta pode ter mudado de dono); o que vale é o código que ele devolver.
      const preferredCode = preferredRoomCode(saved)
      const startReply = preferredCode === null ? await deps.invoke('net_start_room') : await deps.invoke('net_start_room', { preferredCode })
      const room = parseRoomInfo(startReply)
      if (room === null) throw new Error('resposta inválida de net_start_room')
      if (saved !== null && room.code !== saved.code) {
        // Sem prazo: o mestre precisa do texto na tela enquanto repassa o código novo à mesa.
        toastSink.push('instrucao', roomCodeChangedText(saved.code, room.code))
      }
      const restoreChat = deps.loadChat === undefined ? undefined : await chatLoading
      // CONTAS: o "Só com conta" e os nomes das contas valem desde o primeiro `join`.
      const contas = deps.contas
      if (contas !== undefined) await contas.prontas()
      session = createHostSession({
        ...(contas === undefined ? {} : { contas: () => contas.naSala() }),
        code: room.code,
        visionRadius: deps.visionRadius ?? DEFAULT_VISION_RADIUS,
        now: deps.now,
        pecaDoAcervo: pecaDoAcervoDoApp,
        documentosDaBiblioteca: () => useDocumentosStore.getState().documentos,
        getBatalha: deps.getBatalha,
        onBatalhaAndou: deps.onBatalhaAndou,
        getCaminhosDaBatalha: deps.getCaminhosDaBatalha,
        ponteDaBatalha: deps.ponteDaBatalha,
        ponteDaBatalhaDBT: deps.ponteDaBatalhaDBT,
        usarItemFora: deps.usarItemFora,
        // Itens refeitos (E5b): os pedidos da mochila do jogador leem o tipo e o pente do Acervo de agora.
        acervoDaMochila: () => acervoDaMochila(useAcervoDeItensStore.getState().itens),
        motivoDoDarNaLuta: deps.motivoDoDarNaLuta,
        onEsbarrouNaParede: deps.onEsbarrouNaParede,
        getPeriodo: deps.getPeriodo,
        jogosDeMesa: deps.jogosDeMesa,
        restoreSeats,
        restoreExploration,
        restoreMyNotes,
        restoreChat,
      })
      chatSaveWarned = false
      // O diário é desta sala: os jogadores da anterior já não estão aqui para desfazer.
      setTravelLog([])
      unlisteners = [
        await deps.listen('net:message', onMessage),
        await deps.listen('net:peer', onPeer),
        await deps.listen('net:tunnel', onTunnel),
        // AQUECER PELA INTENÇÃO: o mestre marcou outra abertura, e a sala inteira a aquece.
        assinarAberturaPretendida(reconciliarAquecimento),
        // DOCUMENTOS: o título e o papel no chão moram na biblioteca; mudou lá, o recorte de todos sai de novo.
        // A lista vazia trocada por outra vazia (o `recarregar` fora do app) não muda recorte nenhum.
        useDocumentosStore.subscribe((agora, antes) => {
          if (agora.documentos !== antes.documentos && (agora.documentos.length > 0 || antes.documentos.length > 0)) scheduleBroadcast()
        }),
        // PREÇO DA BANCA: a mercadoria sem preço próprio vai ao jogador com o preço do Acervo de agora (lib/loja.ts).
        // Mudou um preço lá, o recorte sai de novo: senão o jogador leria o velho e a venda cobraria o novo.
        useAcervoDeItensStore.subscribe((agora, antes) => {
          if (agora.itens !== antes.itens && precosDoAcervoMudaram(antes.itens, agora.itens)) scheduleBroadcast()
        }),
        // Fase D do alcance: a mira do mestre (a store local dele) vai só como casas a quem vê a ficha;
        // as dos jogadores chegam ao chão do mapa aberto dele.
        useMiraNoMapa.subscribe((agora, antes) => {
          if (agora.local !== antes.local && session !== null) void dispatch(session.miraDoMestre(miraDaTelaNoFio(agora.local), world()))
        }),
        // L7 (MUR): a Muralha "passagem e visão" da batalha da cena aberta tapa as miras dos jogadores no chão dele também.
        ligarMirasDoMestreAoChao(() => muralhasDasZonas(deps.ponteDaBatalha?.cena(tableSceneKey(world().open))?.turnos.zonas)),
      ]
      // DOCUMENTOS: a biblioteca só era lida ao abrir a página Documentos; a sala precisa dela desde o começo (o papel no chão, a leitura).
      const biblioteca = useDocumentosStore.getState()
      if (!biblioteca.podeGravar && biblioteca.documentos.length === 0) void biblioteca.recarregar()
      stopLivenessSweep()
      livenessTimer = setInterval(sweepSilent, LIVENESS_SWEEP_MS)
      repasseDoFogo = setInterval(repassarFogo, FOGO_REPASSE_MS)
      currentRoom = room
      // SONS AO VIVO: a aba Sons passa a mandar som por esta sala (a Visão de jogador fica de fora).
      salaDosSonsAberta = true
      if (deps.redeDosSons !== false) tirarRegistroDosSons = registrarRedeDosSons(redeDosSonsDestaPonte)
      // CUTSCENE EM VÍDEO: a página Cutscenes toca por esta sala; a Visão de jogador se registra no lugar do teste.
      if (lugarDaCutscene === 'teste' || deps.redeDosSons !== false) tirarRegistroDaCutscene = registrarRedeDaCutscene(redeDaCutsceneDestaPonte, lugarDaCutscene)
      notifyPlayersIfChanged()
      // A conversa guardada já está na tela do mestre ao abrir, sem contar como nova
      // (sem ela, a tela já está vazia: fechar a sala a esvaziou).
      if (restoreChat !== undefined && (restoreChat.global.length > 0 || restoreChat.scenes.length > 0)) notifyMasterChat()
      return room
    } catch (error) {
      removeListeners()
      stopLivenessSweep()
      session = null
      reportError('Não foi possível abrir a mesa online', error)
      throw error
    }
  }

  return {
    ...redeDosSonsDestaPonte,

    start(options = {}) {
      if (currentRoom !== null) return Promise.resolve(currentRoom)
      // Duplo clique: o segundo start recebe a mesma promise, sem segunda sala.
      if (pendingStart !== null) return pendingStart
      const started = openRoom(options)
      pendingStart = started
      const clear = () => {
        if (pendingStart === started) pendingStart = null
      }
      started.then(clear, clear)
      return started
    },

    async stop() {
      if (pendingStart !== null) {
        try {
          await pendingStart
        } catch {
          // A falha do start já virou toast lá; aqui só importa que ele terminou.
        }
      }
      // Snapshot pendente sai antes: não pode chegar ao jogador depois do aviso.
      cancelPendingBroadcast()
      // Com a sessão ainda viva: depois dela não há de onde ler o explorado.
      flushExplorationSave()
      flushMyNotesSave()
      for (const timer of peekTimers) clearTimeout(timer)
      peekTimers.clear()
      // Sala fechada leva os empréstimos junto (a sessão morre): nada de despertador órfão.
      clearLoanTimer()
      resetLaser()
      // A sala fecha com as esperas dentro: nenhum prazo acorda depois.
      clearWaitTimer()
      // SONS AO VIVO: antes da espera abaixo — nela a sessão ainda vive, e um loop mandado ali
      // sairia depois do `room.closed` (eterno no jogador). O jogador para os dele ao ler `room.closed` (F5).
      limparSons()
      cancelarLargadas()
      // Avisa antes de derrubar: sem `room.closed` o jogador veria queda de rede,
      // não "O mestre encerrou a sala".
      if (session) await dispatch(session.closeRoom())
      removeListeners()
      stopLivenessSweep()
      // Guardar nunca apaga ficha: fechar a sala devolve ao mapa, sem dono, o que estava guardado.
      for (const playerId of [...storedTokens.keys()]) restoreStoredOf(playerId, null)
      session = null
      // Quem aguardava sem tela não recebe `room.closed` com mapa: some junto.
      if (screens.clear()) notifyScreens()
      // Sala nova começa sem ninguém no olhar: quem já estava lá avisa de novo.
      guardSeen = new Set()
      pruneTravelToasts()
      pruneCallToasts()
      pruneReturnToasts()
      setTravelLog([])
      // Sala fechada: quem "caiu" agora é o fim da sala, não uma queda.
      resetDrops()
      // Sem sala, "entrou e está sem personagem" e "voltou" ficariam errados até o prazo deles (nº 7c (d)).
      for (const id of joinToastIds) toastSink.dismiss(id)
      joinToastIds.clear()
      waitingJoinToasts.clear()
      // Sem sala, "Desembarcar" não teria a quem mandar.
      syncCaravanToasts([])
      pruneActionToasts()
      currentRoom = null
      // O Rust derruba o túnel junto com a sala.
      resetTunnel()
      notifyPlayersIfChanged()
      notifyPinAudiencesIfChanged()
      notifyPinCluesIfChanged()
      notifySecretRevealsIfChanged()
      notifySecretChecksIfChanged()
      notifyDancaIfChanged()
      notifyFogoIfChanged()
      notifyBolhaIfChanged()
      notifyAlavancaIfChanged()
      notifyPescaIfChanged()
      notifyTiroIfChanged()
      notifyJogosDeMesaIfChanged()
      notifyPuzzlesIfChanged()
      try {
        await deps.invoke('net_stop_room')
      } catch (error) {
        reportError('Não foi possível fechar a mesa online', error)
      }
    },

    notifyMapChanged(cause = 'edit') {
      // Desfazer/refazer: a caravana se reconhece no retrato AGORA, antes que
      // uma edição seguinte (no mesmo intervalo do broadcast) seja comparada
      // com a memória de antes do Ctrl+Z.
      if (cause === 'history') followCaravans('history')
      // Cada mudança, não só a que sobra no fim do intervalo: a porta aberta e
      // fechada de novo nele desfaz o ferrolho do jogador mesmo assim.
      session?.podarFerrolhos(world)
      scheduleBroadcast()
    },

    notifyBatalhaChanged() {
      // Um snapshot que já estava na fila sai agora, com o `batalha` novo dentro.
      cancelPendingBroadcast()
      broadcastNow()
    },

    anunciarBatalha({ sceneKey, transicao, texto }) {
      const room = session
      if (room === null) return
      // LARGADA COMBINADA: com animação a tocar, o aviso leva o número do preparo e a ordem de tocar sai depois.
      const preparo = transicao === undefined ? undefined : proximoPreparo++
      // E pede a batida `cutscene.carregando`: a tela viva que ainda carrega segura a largada até o teto maior.
      const msg = lerBatalhaIniciada({ type: 'batalha.iniciada', transicao, texto, preparo, batidaMs: BATIDA_DE_CARREGANDO_MS })
      if (msg === null) return
      // Jogador da cena aberta de mapa solto não tem `sceneId`: a chave dele é a do mapa aberto.
      const aberta = tableSceneKey(world().open)
      const naCena = room
        .listPlayers(world())
        .filter((p) => p.connected && p.clientId !== null && p.status === 'playing' && (p.sceneId ?? aberta) === sceneKey)
        .flatMap((p) => (p.clientId === null ? [] : [p.clientId]))
      const telas = telasDaMesa()
      const clientIds = telas.cena === sceneKey ? [...naCena, ...telas.clientIds] : naCena
      // AQUECER PELA INTENÇÃO: quem entrar depois aquece esta abertura para a próxima batalha.
      // Quem a recebe agora para tocar já a carrega: não precisa do recado.
      if (msg.transicao !== undefined) {
        if (msg.transicao !== aberturaAvisada) avisadosDaAbertura.clear()
        ultimaAberturaAnunciada = msg.transicao
        aberturaAvisada = msg.transicao
        for (const clientId of clientIds) avisadosDaAbertura.add(clientId)
      }
      if (clientIds.length === 0) return
      void dispatch({ outbound: clientIds.map((clientId) => ({ clientId, msg })) })
      if (msg.preparo !== undefined) abrirLargadaDaAbertura(msg.preparo, clientIds)
    },

    notifyPeriodoChanged() {
      // Mesmo caminho da vez: o período e o raio da noite saem no snapshot de agora (uma mensagem por jogador).
      cancelPendingBroadcast()
      broadcastNow()
    },

    setVisionRadius(playerId, radius) {
      if (session === null) return
      session.setVisionRadius(playerId, radius)
      // Arrastar o slider dispara dezenas de onChange: um snapshot por janela basta.
      scheduleBroadcast()
      notifyPlayersIfChanged()
    },

    setVisionFactor(playerId, factor) {
      if (session === null) return
      session.setVisionFactor(playerId, factor)
      scheduleBroadcast()
      notifyPlayersIfChanged()
    },

    setPinAudience(pinId, playerIds) {
      if (session === null) return
      session.setPinAudience(pinId, playerIds)
      broadcastNow()
      notifyPinAudiencesIfChanged()
    },

    lerCenario(pinId, playerIds) {
      if (session === null) return null
      // A todos = a quem VÊ o pino no último recorte: o broadcast pendente (zona revelada, "Quem vê" mudado agora) sai antes.
      if (pendingBroadcast !== null) broadcastNow()
      const { result, para } = session.lerCenario(pinId, playerIds, world())
      if (para.length === 0) return []
      // O mapa sai antes da revelação: o "!" "só quando eu mandar" já chega com o texto.
      broadcastNow()
      void dispatch(result)
      // "Escolher" pôs no "Quem vê" quem não estava: a ficha do pino relê.
      notifyPinAudiencesIfChanged()
      return para
    },

    dizerFala(pinId, falaId, playerIds) {
      if (session === null) return null
      if (pendingBroadcast !== null) broadcastNow()
      const { result, para } = session.dizerFala(pinId, falaId, playerIds, world())
      if (para.length === 0) return []
      // O mapa sai antes: a entrada já está no "?" dele quando a pista chega ao caderno.
      broadcastNow()
      void dispatch(result)
      notifyPinCluesIfChanged()
      notifyPinAudiencesIfChanged()
      return para
    },

    showPin(playerId, pinId) {
      if (session === null) return null
      const result = session.showPin(playerId, pinId, world())
      if (result.outbound.length === 0) return false
      // O mapa com a lista nova sai antes do cartão: o pino (se à vista) já
      // está no mapa dela quando o cartão abre.
      broadcastNow()
      void dispatch(result)
      notifyPinAudiencesIfChanged()
      return true
    },

    setSecretReveal(itemId, playerIds) {
      if (session === null) return
      session.setSecretReveal(itemId, playerIds)
      broadcastNow()
      notifySecretRevealsIfChanged()
    },

    revealPlan(playerId) {
      if (session === null) return
      session.revealPlan(playerId, world())
      broadcastNow()
    },

    hidePlan(playerId) {
      if (session === null) return
      session.hidePlan(playerId, world())
      broadcastNow()
    },

    forgetPlayerMemory(playerId) {
      if (session === null) return
      // Sem a cena: a sessão esquece todas (e as memórias das fichas dele), não só a de agora.
      session.hidePlan(playerId)
      broadcastNow()
    },

    seatSeedFor(tokenId) {
      if (session === null) return null
      // Os mesmos assentos e o mesmo explorado que `saveTableNow`/`saveExplorationNow` gravariam, sem gravar.
      const held = heldTokenIds()
      // O fator não vai na mesa: só quem está na sala tem um (a lista sem mundo não mexe em nada).
      const dono = session.listPlayers().find((player) => player.tokenIds.includes(tokenId))
      return sementeDosAssentos(session.savedSeats(held), session.savedExploration(held), tokenId, dono === undefined ? null : dono.visionFactor)
    },

    revealPlanFor(sceneId, playerIds) {
      if (session === null) return null
      const granted = session.revealPlanFor(sceneId, playerIds, world())
      if (granted > 0) broadcastNow()
      return granted
    },

    giveGroupView(playerId) {
      if (session === null) return null
      const colleagues = session.giveGroupView(playerId, world())
      if (colleagues > 0) broadcastNow()
      return colleagues
    },

    shareMap(fromPlayerId, toPlayerId) {
      if (session === null) return false
      const result = session.shareMap(fromPlayerId, toPlayerId, world())
      if (result.mapShared === undefined) return false
      // O aviso primeiro, o trecho novo no snapshot logo atrás.
      void dispatch(result)
      broadcastNow()
      return true
    },

    giveRoomsMap(playerId, sceneId, roomIds) {
      if (session === null) return 0
      const result = session.giveRoomsMap(playerId, sceneId, roomIds, world())
      if (result.mapRefused !== undefined) return result.mapRefused.reason
      if (result.mapGiven === undefined) return 0
      // O aviso primeiro, as Salas novas no snapshot logo atrás.
      void dispatch(result)
      broadcastNow()
      return result.mapGiven.roomIds.length
    },

    sendPlayer(playerId, toSceneId, pinId, gatherAt, tokenId) {
      if (session === null) return false
      const result = session.sendPlayer(playerId, toSceneId, pinId, world(), gatherAt, tokenId)
      const transfer = result.applyTransfer
      // Mesmo caminho do "Deixar ir" (`answerTravel`): a ficha muda de cena
      // antes do `scene.changed` sair, e o snapshot da cena nova vem atrás.
      const moved = transfer !== undefined && moveAndLog(transfer)
      // O pedido de passagem que ele tinha morreu na sessão: o aviso do mestre sai junto.
      pruneTravelToasts()
      if (!moved) {
        // Quem seria levado junto e perdeu o pedido que esperava o mestre lê a recusa dele.
        if (result.lostTravels !== undefined) void dispatch({ outbound: result.lostTravels })
        // Mesmo sem mover, o pedido que ele tinha pode ter morrido: o selo acompanha.
        notifyPlayersIfChanged()
        return false
      }
      void dispatch(result)
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    bringToken(playerId, tokenId) {
      if (session === null) return false
      const transfer = session.bringToken(playerId, tokenId, world()).applyTransfer
      // Não é viagem: nem diário nem "Você chegou". A ficha muda de cena pela
      // store, e o próximo snapshot a mostra ao dono.
      const moved = transfer !== undefined && (deps.applyTransfer?.(transfer) ?? false)
      if (!moved) return false
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    undoTravel(entryId) {
      if (session === null) return false
      const entry = travelLog.find((e) => e.id === entryId)
      if (entry === undefined || !undoableTravelIds(travelLog).has(entryId)) return false
      // O "Desfazer" do diário devolve também o tamanho que ela tinha na partida.
      const back = { sceneId: entry.fromSceneId, x: entry.fromX, y: entry.fromY, size: entry.fromSize }
      return returnAlong(entry.playerId, entry.tokenId, back, entryId)
    },

    returnPlayer(playerId, tokenId, back) {
      // A última viagem dele, se foi ESTA ida: a volta a tira do diário, como o "Desfazer" de lá.
      const last = travelLog.find((e) => e.playerId === playerId)
      const sameTrip = last !== undefined && last.tokenId === tokenId && last.fromSceneId === back.sceneId
      return returnAlong(playerId, tokenId, back, sameTrip ? last.id : null)
    },

    disembarkCaravan(sceneId) {
      return disembark(sceneId)
    },

    answerTravel(requestId, allow) {
      answerTravel(requestId, allow)
    },

    sceneNote(sceneId, text, playerIds) {
      if (session === null) return null
      const result = session.sceneNote(sceneId, text, world(), playerIds)
      void dispatch(result)
      return result.outbound.length
    },

    sceneAlarm(sceneIds, text) {
      if (session === null) return null
      const before = session.activeAlarm()?.id
      const result = session.sceneAlarm(sceneIds, text, world())
      // Recusado (texto vazio, nenhuma cena que exista): o alarme não mudou.
      if (session.activeAlarm()?.id === before) return null
      void dispatch(result)
      // O resultado também leva o fim do alarme antigo a quem ficou fora: conta só quem recebeu o novo.
      return result.outbound.filter((out) => out.msg.type === 'scene.alarm').length
    },

    endAlarm() {
      if (session === null) return
      void dispatch(session.endAlarm(world()))
    },

    activeAlarm() {
      return session?.activeAlarm() ?? null
    },

    setTableScene(key) {
      if (session === null) return
      session.setTableScene(key)
      broadcastNow()
    },

    tableKey() {
      return session?.tableKey() ?? null
    },

    setScenePaused(sceneId, paused) {
      if (session === null) return false
      void dispatch(session.setScenePaused(sceneId, paused, world()))
      return true
    },

    playerNote(playerId, text) {
      if (session === null) return null
      const result = session.playerNote(playerId, text, world())
      void dispatch(result)
      return result.delivery
    },

    alvosDaEntregaDoNpc(npcTokenId) {
      return session === null ? [] : session.alvosDaEntregaDoNpc(npcTokenId, world())
    },

    entregarDoNpc(entrega) {
      if (session === null) return 'Abra a sala: a entrega vai a uma ficha de jogador.'
      if (deps.applyItems === undefined) return 'Esta mesa não grava itens.'
      const result = session.entregarDoNpc(entrega, world())
      if (result.recusa !== undefined) return result.recusa
      if (result.applyItems === undefined) return 'Não deu para entregar.'
      deps.applyItems(result.applyItems)
      // O recorte novo (com o item e a imagem dele) sai antes do aviso: o aviso nunca chega antes do item.
      broadcastNow()
      void dispatch(result)
      return null
    },

    avisarEntregaDaFicha(aviso) {
      if (session === null) return
      const result = session.avisarEntregaDaFicha(aviso, world())
      if ((result.avisosDaEntrega ?? []).length === 0) return
      // A ficha já gravou (o funil da aventura): o recorte com o item sai antes do aviso, como no "Entregar item".
      broadcastNow()
      void dispatch(result)
    },

    proposeTrade(playerId, tokenId, proposta) {
      // Sem quem grave a mochila, "Aceitar" não teria como entregar: a oferta nem sai.
      if (session === null || deps.applyItems === undefined) return 'unavailable'
      const result = session.proposeTrade(playerId, tokenId, proposta, world())
      if (result.offerId === null) return result.refusal ?? 'unavailable'
      void dispatch(result)
      const offer = result.outbound[0]?.msg
      const name = session.listPlayers().find((p) => p.playerId === playerId)?.name ?? ''
      if (offer?.type === 'trade.offer') {
        const oferta = tradeSideText(offer.dou.itens, offer.dou.moedas)
        const pedido = tradeSideText(
          offer.peco.itens.map((item) => item.nome),
          offer.peco.moedas,
        )
        showOpenTrade(result.offerId, tradeOfferLine(name, offer.de, oferta, pedido))
      }
      return 'sent'
    },

    rollDice(request, hidden) {
      if (session === null) return null
      const result = session.masterRoll(request, hidden)
      void dispatch(result)
      // A tela do mestre mostra pelo mesmo caminho da rolagem de um jogador.
      if (result.diceRoll !== undefined) deps.onDiceRoll?.(result.diceRoll)
      return result.diceRoll ?? null
    },

    masterChatSend(text) {
      if (session === null) return false
      const result = session.masterChatSend(text)
      if (!result.sent) return false
      void dispatch(result)
      persistChatLine(result)
      notifyMasterChat()
      return true
    },

    masterChatDelete(sceneKey, id) {
      if (session === null) return false
      const result = session.masterChatDelete(sceneKey, id)
      if (!result.deleted) return false
      void dispatch(result)
      // Some para todos E sai do disco: o arquivo do canal é reescrito sem a linha.
      persistChat(() => deps.deleteChat?.(sceneKey, id))
      notifyMasterChat()
      return true
    },

    noise(x, y, rangeCells) {
      if (session === null) return null
      const result = session.noise(x, y, rangeCells, world())
      void dispatch(result)
      return result.outbound.length
    },

    secretCheck(label, playerIds) {
      if (session === null) return null
      const result = session.secretCheck(label, playerIds)
      void dispatch(result)
      notifySecretChecksIfChanged()
      const id = result.secretCheckId
      // Pedidos, não envios: quem caiu entra na conta e recebe ao voltar.
      return id === undefined ? 0 : (session.secretChecks().find((check) => check.id === id)?.asked.length ?? 0)
    },

    closeSecretCheck(checkId) {
      if (session === null) return
      void dispatch(session.closeSecretCheck(checkId))
      notifySecretChecksIfChanged()
    },

    convidarParaDanca(pinId, playerIds) {
      const result = comandoDaDanca((room) => room.convidarParaDanca(pinId, playerIds, world()))
      return result === null ? null : result.convite
    },

    comecarDanca() {
      return comandoDaDanca((room) => room.comecarDanca())?.comecou === true
    },

    pausarDanca() {
      return comandoDaDanca((room) => room.pausarDanca())?.ok === true
    },

    retomarDanca() {
      return comandoDaDanca((room) => room.retomarDanca())?.ok === true
    },

    encerrarDanca() {
      return comandoDaDanca((room) => room.encerrarDanca())?.ok === true
    },

    danca() {
      return session === null ? null : session.danca()
    },

    convidarParaFogo(pinId, convidados, modo) {
      const result = comandoDoFogo((room) => room.convidarParaFogo(pinId, convidados, modo, world()))
      return result === null ? null : result.convite
    },

    mudarFerramentaNoFogo(playerId, ferramenta) {
      return comandoDoFogo((room) => room.mudarFerramentaNoFogo(playerId, ferramenta))?.ok === true
    },

    convidarParaBolha(pinId, playerIds, modo) {
      const result = comandoDaBolha((room) => room.convidarParaBolha(pinId, playerIds, modo, world()))
      return result === null ? null : result.convite
    },

    comecarBolha(dificuldade) {
      return comandoDaBolha((room) => room.comecarBolha(dificuldade))?.comecou === true
    },

    pausarBolha() {
      return comandoDaBolha((room) => room.pausarBolha())?.ok === true
    },

    retomarBolha() {
      return comandoDaBolha((room) => room.retomarBolha())?.ok === true
    },

    encerrarBolha() {
      return comandoDaBolha((room) => room.encerrarBolha())?.ok === true
    },

    bolha() {
      return session === null ? null : session.bolha()
    },

    convidarParaAlavanca(pinId, playerIds) {
      const result = comandoDaAlavanca((room) => room.convidarParaAlavanca(pinId, playerIds, world()))
      return result === null ? null : result.convite
    },

    comecarAlavanca() {
      return comandoDaAlavanca((room) => room.comecarAlavanca())?.comecou === true
    },

    pausarAlavanca() {
      return comandoDaAlavanca((room) => room.pausarAlavanca())?.ok === true
    },

    retomarAlavanca() {
      return comandoDaAlavanca((room) => room.retomarAlavanca())?.ok === true
    },

    encerrarAlavanca() {
      return comandoDaAlavanca((room) => room.encerrarAlavanca())?.ok === true
    },

    alavanca() {
      return session === null ? null : session.alavanca()
    },

    vivoDaAlavanca() {
      return session === null ? null : session.vivoDaAlavanca()
    },

    comecarFogo(dificuldade) {
      return comandoDoFogo((room) => room.comecarFogo(dificuldade))?.comecou === true
    },

    pausarFogo() {
      return comandoDoFogo((room) => room.pausarFogo())?.ok === true
    },

    retomarFogo() {
      return comandoDoFogo((room) => room.retomarFogo())?.ok === true
    },

    encerrarFogo() {
      return comandoDoFogo((room) => room.encerrarFogo())?.ok === true
    },

    fogo() {
      return session === null ? null : session.fogo()
    },

    convidarParaPesca(pinId, playerIds) {
      const result = comandoDaPesca((room) => room.convidarParaPesca(pinId, playerIds, world()))
      return result === null ? null : result.convite
    },

    pausarPesca(pinId) {
      return comandoDaPesca((room) => room.pausarPesca(pinId))?.ok === true
    },

    retomarPesca(pinId) {
      return comandoDaPesca((room) => room.retomarPesca(pinId))?.ok === true
    },

    encerrarPesca(pinId) {
      return comandoDaPesca((room) => room.encerrarPesca(pinId))?.ok === true
    },

    pesca() {
      return session === null ? [] : session.pesca()
    },

    ofertaDaMesa(propId) {
      return session === null ? null : session.ofertaDaMesa(propId, world())
    },

    desafiarNaMesa(propId, jogo, convidados) {
      return comandoDaMesaDeJogo((room) => room.desafiarNaMesa(propId, jogo, convidados, world()))?.desafio ?? null
    },

    responderConviteDeMesa(convite, aceito) {
      comandoDaMesaDeJogo((room) => room.responderConviteDeMesa(convite, aceito))
    },

    jogarNaMesa(partida, versao, indice) {
      comandoDaMesaDeJogo((room) => room.jogarNaMesa(partida, versao, indice))
    },

    desistirNaMesa(partida) {
      comandoDaMesaDeJogo((room) => room.desistirNaMesa(partida))
    },

    encerrarPartidaDeMesa(id) {
      return comandoDaMesaDeJogo((room) => room.encerrarPartidaDeMesa(id))?.ok === true
    },

    jogosDeMesa() {
      return session === null ? null : session.jogosDeMesa()
    },

    convidarParaTiro(pinId, playerIds) {
      const result = comandoDoTiro((room) => room.convidarParaTiro(pinId, playerIds, world()))
      return result === null ? null : result.convite
    },

    pausarTiro(pinId) {
      return comandoDoTiro((room) => room.pausarTiro(pinId))?.ok === true
    },

    retomarTiro(pinId) {
      return comandoDoTiro((room) => room.retomarTiro(pinId))?.ok === true
    },

    encerrarTiro(pinId) {
      return comandoDoTiro((room) => room.encerrarTiro(pinId))?.ok === true
    },

    reabrirTiro(pinId) {
      return comandoDoTiro((room) => room.reabrirTiro(pinId, world()))?.ok === true
    },

    tiro() {
      return session === null ? [] : session.tiro()
    },

    abalo(origem, textos, vizinhas) {
      if (session === null) return null
      const result = session.abalo(origem, textos, vizinhas, world())
      void dispatch(result)
      return result.porFaixa
    },

    assignToken(playerId, tokenId) {
      if (session === null) return
      void dispatch(session.assignToken(playerId, tokenId))
      broadcastNow()
      notifyPlayersIfChanged()
      // Atribuir por cima de um empréstimo desfaz o acordo: o despertador muda junto.
      armLoanTimer()
      // Ficha dada pelo painel: o pedido de ficha de quem a ganhou (ou de quem pedia esta) sai da caixa.
      pruneTravelToasts()
    },

    unassignToken(playerId, tokenId) {
      if (session === null) return
      void dispatch(session.unassignToken(playerId, tokenId))
      broadcastNow()
      notifyPlayersIfChanged()
      armLoanTimer()
    },

    lendToken(playerId, tokenId, terms) {
      if (session === null) return
      void dispatch(session.lendToken(playerId, tokenId, terms))
      broadcastNow()
      notifyPlayersIfChanged()
      armLoanTimer()
    },

    async kick(clientId) {
      if (session === null) return
      const result = session.kick(clientId)
      if (result.medidaDoJogador !== undefined) deps.onMedidaDoJogador?.(result.medidaDoJogador)
      if (result.dancaDesfecho !== undefined) aplicarDesfechoDaDanca(result.dancaDesfecho)
      notifyDancaIfChanged()
      notifyFogoIfChanged()
      notifyBolhaIfChanged()
      notifyAlavancaIfChanged()
      notifyPescaIfChanged()
      notifyTiroIfChanged()
      notifyJogosDeMesaIfChanged()
      notifyPuzzlesIfChanged()
      // O expulso devolve o ajudante: o prazo dele não acorda mais ninguém.
      armLoanTimer()
      pruneTravelToasts()
      pruneCallToasts()
      pruneReturnToasts()
      pruneActionToasts()
      notifyPlayersIfChanged()
      notifyPinAudiencesIfChanged()
      notifyPinCluesIfChanged()
      notifySecretRevealsIfChanged()
      notifySecretChecksIfChanged()
      await sendThenKick(result, clientId)
      // O `kicked` já apagou a tela; sem ele (jogador já fora da sessão) apaga aqui.
      forgetScreen(clientId)
    },

    storeTokens(playerId) {
      if (session === null || deps.removeToken === undefined || deps.restoreToken === undefined) return false
      const player = session.listPlayers().find((p) => p.playerId === playerId)
      // Emprestada, a ficha está em jogo com outro: guardar a tiraria do mapa debaixo dele.
      if (player === undefined || player.connected || player.lentTo !== undefined) return false
      // A emprestada fica: é do dono, e guardá-la no nome de quem a joga a tiraria do dono para sempre.
      const own = ownTokenIdsOf(player)
      if (own.length === 0) return false
      const current = world()
      const stored = [...(storedTokens.get(playerId) ?? [])]
      for (const scene of [current.open, ...current.background]) {
        // Ausente = a cena aberta (convenção de `applyMove`); cena de fundo sempre tem id.
        const where = scene === current.open ? undefined : scene.sceneId
        if (where === null) continue
        for (const token of scene.map.tokens) {
          if (!own.includes(token.id)) continue
          stored.push({ token, sceneId: scene.sceneId })
          // Sem dono enquanto guardada: a ficha não está em mapa nenhum. Ele está fora: não há a quem avisar.
          session.unassignToken(playerId, token.id)
          deps.removeToken(token.id, where)
        }
      }
      if (stored.length === 0) return false
      storedTokens.set(playerId, stored)
      const names = stored.map(({ token }) => token.name).join(', ')
      toastSink.push('info', `Ficha guardada: ${names}. Volta ao mapa quando ${player.name} voltar.`)
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    lendTokens(ownerId, borrowerId) {
      if (session === null) return false
      const result = session.lendTokens(ownerId, borrowerId, world())
      if (result.lent.length === 0) {
        toastSink.push('error', 'Não deu para emprestar: só a ficha de quem está fora, para quem está conectado e na mesma cena dela.')
        return false
      }
      void dispatch(result)
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    endLoans(ownerId) {
      if (session === null) return false
      const result = session.endLoans(ownerId)
      if (result.loansReturned === undefined) return false
      void dispatch(result)
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    storedTokens() {
      return [...storedTokens.values()].flatMap((stored) => stored.map((entry) => ({ ...entry })))
    },

    dismissPlayer(playerId) {
      if (session === null) return false
      const player = session.listPlayers().find((p) => p.playerId === playerId)
      if (player === undefined || player.connected) return false
      // Guardar nunca apaga ficha: quem é dispensado deixa a ficha no mapa, sem dono.
      const restored = restoreStoredOf(playerId, null)
      session.dismissPlayer(playerId)
      if (restored.length > 0) toastSink.push('info', `De volta ao mapa, sem dono: ${restored.join(', ')}.`)
      // A sessão esqueceu tudo dele, pedidos incluídos (a ação no ponto sobrevive à
      // queda): a linha que sobrasse na Caixa seria um "Nada aqui" que não chega a ninguém.
      pruneTravelToasts()
      pruneCallToasts()
      pruneReturnToasts()
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    handOverPlayer(playerId, heirId) {
      if (session === null) return false
      const list = session.listPlayers()
      const player = list.find((p) => p.playerId === playerId)
      const heir = list.find((p) => p.playerId === heirId)
      if (player === undefined || heir === undefined || player.connected) return false
      const result = session.handOverPlayer(playerId, heirId)
      if (result === null) return false
      void dispatch(result)
      // A ficha guardada volta ao mapa já de quem recebeu: guardar nunca apaga ficha.
      const restored = restoreStoredOf(playerId, heirId)
      const current = world()
      const tokensById = new Map([current.open, ...current.background].flatMap((scene) => scene.map.tokens).map((token) => [token.id, token.name]))
      const names = [...result.handedTokens.flatMap((tokenId) => tokensById.get(tokenId) ?? []), ...restored]
      const text = names.length > 0 ? `Fichas e mapa de ${player.name} passaram a ${heir.name}: ${names.join(', ')}.` : `O mapa de ${player.name} passou a ${heir.name}.`
      toastSink.push('info', text)
      // Como no Dispensar: o que sobrasse dele na Caixa não chegaria a ninguém.
      pruneTravelToasts()
      pruneCallToasts()
      pruneReturnToasts()
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    players() {
      return playerList()
    },

    tokenVisionRadii(map) {
      return session === null ? NO_OWNER_RADII : session.tokenVisionRadii(map)
    },

    connectedPlayerCount() {
      if (session === null) return 0
      return session.listPlayers(world()).filter((player) => player.connected).length
    },

    playerScreen(playerId) {
      if (session === null) return null
      // Sem mundo: só o `clientId` interessa, e isto roda a cada tela nova que sai.
      const clientId = session.listPlayers().find((player) => player.playerId === playerId)?.clientId ?? null
      return clientId === null ? null : screens.get(clientId)
    },

    watchPlayerScreens(listener) {
      screenWatchers.add(listener)
      return () => {
        screenWatchers.delete(listener)
      }
    },

    tokenSeenBy(tokenId) {
      if (session === null) return null
      // Sem mundo, como `playerScreen`: roda a cada recorte novo enquanto o painel está aberto.
      const players = session.listPlayers()
      if (players.some((player) => player.tokenIds.includes(tokenId))) return null
      // A tela precisa ser do MAPA ABERTO: tela de outra cena não diz nada sobre esta ficha.
      const openMapId = deps.getMap().id
      return players.flatMap((player) => {
        const screen = player.clientId === null ? null : screens.get(player.clientId)
        if (screen === null || screen.kind !== 'map' || screen.map.id !== openMapId) return []
        return screen.map.tokens.some((token) => token.id === tokenId) ? [player.name] : []
      })
    },

    room() {
      return currentRoom
    },

    startTunnel() {
      // Duplo clique: mesma promise, um túnel só.
      if (pendingTunnel !== null) return pendingTunnel
      if (currentRoom === null) {
        // Pede uma ação (abrir a sala) antes do gesto poder acontecer: aviso que
        // ensina, fica até o mestre dispensar (fronteira em `lib/erroQueEnsina.ts`).
        toastSink.push('instrucao', 'Abra a mesa online antes de torná-la pública')
        return Promise.resolve()
      }
      if (tunnelState.kind === 'ready') return Promise.resolve()
      tunnelAttemptSeq += 1
      const attempt = tunnelAttemptSeq
      activeTunnelAttempt = attempt
      // Retorno imediato ao clique; o Rust troca para "downloading" se precisar baixar.
      setTunnel({ kind: 'connecting' })
      const running = runTunnel(attempt)
      pendingTunnel = running
      void running.then(() => {
        if (pendingTunnel === running) pendingTunnel = null
      })
      return running
    },

    async stopTunnel() {
      resetTunnel()
      try {
        await deps.invoke('net_stop_tunnel')
      } catch (error) {
        reportError('Não foi possível encerrar o link público', error)
      }
    },

    tunnel() {
      return tunnelState
    },

    laserMove(x, y) {
      if (session === null || !Number.isFinite(x) || !Number.isFinite(y)) return
      // Inteiro basta para o rastro e encurta o payload que sai 20 vezes por segundo.
      const point = { x: Math.round(x), y: Math.round(y) }
      if (laserTimer === null) {
        laserSent = true
        sendLaser({ type: 'laser', points: [point] })
        armLaserTimer()
        return
      }
      // Acima do teto sai o ponto mais antigo: o jogador descartaria o lote inteiro.
      if (laserBuffer.length >= LASER_MAX_POINTS_PER_MESSAGE) laserBuffer.shift()
      laserBuffer.push(point)
      laserSent = true
    },

    laserOff() {
      if (session === null || !laserSent) return
      // O que ainda esperava a janela fica para trás: são menos de 50 ms de rastro que sumiria em 1 s.
      resetLaser()
      sendLaser({ type: 'laser', off: true })
    },
  }
}
