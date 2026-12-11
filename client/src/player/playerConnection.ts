import type { HazardKind, MapData, MarcaRumo, PinCard, RegionPoint, Token } from '../types/map'
import { moveTokenCarryingLights } from '../lib/lightAttachment'
import { comCamadasDoJogadorLidas } from '../lib/camadas/doJogador'
import { parseTransicao, type TransicaoEscolhida } from '../transicoes/catalogo'
import { ehRefDeMidia, URL_DA_MIDIA_NA_SALA } from '../lib/midia'
import { baixarVideoDaCutscene, type BaixaDoVideo } from './baixarVideoDaCutscene'
import { HAZARD_NOTICE_TTL_MS, isHazardKind, parsePlayerHazards, type PlayerHazard } from '../lib/hazards'
import { parsePlayerAreaTriggers, type PlayerAreaTrigger } from '../lib/areaTriggers'
import { decodeExploration, type Exploration, type ExploredWire } from '../lib/exploration'
import { cleanFloorLabel } from '../lib/buildingFloors'
import { lerLuzDoJogador, type LuzDoJogador } from '../lib/periodo'
import { lerPortasPorAtravessar } from '../lib/portasPorAtravessar'
import {
  COINS_GIVE_REJECTIONS,
  DOOR_REQUEST_REJECTIONS,
  ITEM_GIVE_REJECTIONS,
  ITEM_USAR_MOTIVO_MAX,
  parseHostTradeMessage,
  type CoinsGiveRejection,
  type TradeClosedResult,
  type TradeOfferMessage,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  PLAYER_MESSAGE_MAX_BYTES,
  PIN_LEVER_REJECTIONS,
  PIN_TAKE_REJECTIONS,
  PIN_BUY_REJECTIONS,
  TOKEN_HIDE_REJECTIONS,
  TRAVEL_REQUEST_MIN_INTERVAL_MS,
  TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS,
  isDoorRequestHow,
  isDoorToggleRejection,
  DOOR_REQUEST_TEXT_MAX_LENGTH,
  parseDoorRequestAnswer,
  parseItemGivenMessage,
  type DoorRequestAnswer,
  type DoorRequestHow,
  type DoorRequestRejection,
  type DoorToggleRejection,
  type ItemGiveRejection,
  type JoinMessage,
  type PinLeverRejection,
  type PinTakeRejection,
  type PinBuyRejection,
  type PinTravelCancelReason,
  type PinTravelRejection,
  type PinTravelRequestMessage,
  type PlayerMessage,
  type SignalAudience,
  type TokenHideRejection,
} from '../net/protocol'
import { ACEITA_GZIP, criarEntradaEmOrdem } from '../net/pacoteComprimido'
import {
  parsePersonagemResultado,
  parsePersonagensMessage,
  parseSistemaDeRpgMessage,
  PERSONAGEM_AJUSTES_MAX,
  type PersonagemAjustarMessage,
  type PersonagemCriarMessage,
  type TokenDoPersonagem,
} from '../net/protocoloDoPersonagem'
import { mensagensDoSalvar } from '../net/edicaoDoPersonagem'
import { parseMochilaResultado, PEDIDO_DA_MOCHILA_ESPERA_MS, type MochilaPlayerMessage, type PedidoDaMochila } from '../net/protocoloDaMochila'
import { MOTIVO_PADRAO_DA_RECUSA, parseTrocaEntregue, parseTrocaResultado, type PedidoDeTroca, type TrocaPlayerMessage } from '../net/protocoloDaTroca'
import { parseDarDevagar, type DarDevagarMessage } from '../net/protocoloDoDevagar'
import type { Ajuste } from '../lib/ajusteDaFicha'
import { lerPacoteDoLivro, parseLivroParte, parseLivroRecusa, receberParte, type ChegadaDoLivro, type LivroPedirMessage } from '../net/protocoloDoLivro'
import type { ResumoDoLivro } from '../lib/livroDeRegras'
import type { Personagem } from '../lib/personagem'
import type { CapituloDoLivro, CatalogosDoSistema, SistemaDeRpg } from '../lib/sistemaDeRpg'
import { carriedItemsOf, cleanItemName, quantidadeDe } from '../lib/items'
import { acharItemNoMapa } from '../lib/itemNoMapa'
import { canPay, isCoinAmount, ownTradeToken, purseToward, TRADE_ITEMS_MAX } from '../lib/troca'
import { lojaParaJogador } from '../lib/loja'
import { fitsTokenPhotoSend } from '../lib/tokenPhoto'
import { lerAura } from '../lib/auras'
import { mochilaComAVagaAcesa } from '../lib/luzDoItem'
import { previaDoPassoEmBatalha } from '../lib/batalha/previaDoPasso'
import { textoBlocos, type MedidaCompartilhada } from '../lib/batalha/ferramentasDoJogador'
import { lerCaminhosDaBatalha, type CaminhosDaBatalha } from '../lib/batalha/caminhoAndado'
import { MEDIDA_ENVIO_INTERVALO_MS } from '../net/protocoloDaMedida'
import { isPlayerSafePinImage, passageOf } from '../lib/pins'
import { playerExitPassageOf } from '../lib/pinTravel'
import { MAX_ACTIVE_SIGNALS, SIGNAL_COLOR_PATTERN, SIGNAL_TTL_MS, type DestinationMark, type SignalMark } from '../lib/signals'
import {
  LASER_MAX_POINTS_PER_MESSAGE,
  LASER_SEND_INTERVAL_MS,
  LASER_TRAIL_MS,
  appendLaserPoints,
  applyRemoteLaser,
  pruneLaserTrail,
  pruneRemoteLasers,
  type LaserTrail,
  type RemoteLaser,
  type RemoteLaserUpdate,
} from '../lib/laser'
import {
  AWAY_NOTES_MAX,
  CALL_TEXT_MAX_LENGTH,
  NOTEBOOK_MAX_NOTES,
  ROUTE_MIN_POINTS,
  isCallReason,
  isChatMentionList,
  isRoomName,
  parseAbalo,
  parseCallReply,
  parseChatMessage,
  parseClueMessage,
  parseColecoesMessage,
  parseCondicoesCriadasMessage,
  parseDestinationsMessage,
  parseDiceRolled,
  parseElsewhere,
  parseLaserMessage,
  parseLetterMessage,
  parseMapShareMessage,
  parseMarkPlaceResult,
  parseNotebook,
  parseNotesAway,
  parsePartyUpdate,
  parsePinShow,
  parseCenarioLer,
  parsePointActionReply,
  parsePeekHostMessage,
  parseRoomText,
  parseRouteMessage,
  parseSceneAlarm,
  parseSceneAlarmEnd,
  parseSceneNote,
  parseTokenActionHostMessage,
  parseMyNotesHostMessage,
  parseTravelDenyText,
  parseWaitHostMessage,
  type CallRaiseMessage,
  type CallReason,
  type ChatEntry,
  type ClueEntry,
  type MarkPlaceRefusal,
  type NoteEntry,
  type OwnTokenElsewhere,
  type PartyMember,
  type PointActionReply,
  type PinPeekRejection,
  type WaitSetMessage,
  isSeatClaimState,
  isSecretCheckResult,
  parseNoiseMessage,
  parseSeatOptions,
  parseSecretCheck,
  parseSecretCheckClosed,
  parseSomFalhou,
  parseSomHostMessage,
  SOM_DESLOCAMENTO_MAX_S,
  type MotivoDaFalhaDoSom,
  type SeatClaimState,
  type SeatOption,
  type SomFalhouMessage,
  type SomHostMessage,
  type SomTocarMessage,
} from '../net/protocol'
import { MAX_LOOPS } from '../lib/sons/aoVivo/motor'
import { DICE_FEED_MAX, parseDiceRequest, type DiceRequest, type DiceRollEntry } from '../lib/dice'
import { MARCA_TEXTO_MAX, normalizarTextoDaMarca } from '../lib/marcas'
import type { ColecaoProgresso } from '../lib/colecao'
import type { AbaloSeta } from '../lib/abalo'
import { isDaVista, type Espiada } from '../lib/espiar'
import { CLUEBOOK_MAX_CLUES } from '../lib/clues'
import type { TokenMoveLanding, TokenMoveRejection } from '../lib/moveValidation'
import { aguaDoRecorteQueBarra } from '../lib/agua/regra'
import { cliqueParaAndarLigado, planejarCaminhada, type AvisoDoClique, type MotivoDaCaminhada } from '../lib/cliqueParaAndar'
import { lembrar, mapaParaPlanejar, type ObjetosLembrados } from './objetosLembrados'
import type { OlharDaVisao, RoofPeek } from '../lib/fogFilter'
import { ehAlturaDoPiso, type TerrenoAlto } from '../lib/terrenoAlto'
import { hasEnterText } from '../lib/roomText'
import { isPointInsideMap, POINT_NOTICE_TTL_MS, type PointActionKind, type PointNotice } from '../lib/pointActions'
import { LETTER_TEXT_MAX_LENGTH, type LetterVia } from '../lib/correio'
import { CHAT_HISTORY_MAX, CHAT_TEXT_MAX_LENGTH, cleanChatText, type ChatChannel } from '../lib/chat'
import { SCENE_PUBLIC_NAME_MAX_LENGTH } from '../lib/adventure'
import { TOKEN_GLIDE_MS } from './tokenGlide'
import {
  lerBatalhaIniciada,
  lerCutsceneAquecer,
  lerCutsceneCarregando,
  lerCutscenePronta,
  lerCutsceneTocar,
  parseAccountHostMessage,
  parseSnapshotPlaces,
  VIEW_RESYNC_MIN_INTERVAL_MS,
  VIEW_REJECTED_MIN_INTERVAL_MS,
  type CampoDaTela,
  type CutsceneCarregandoMessage,
  type CutsceneProntaMessage,
  type CutsceneVideoDoJogador,
  type CutsceneVideoPrepararMessage,
  lerCutsceneVideoOrdem,
  lerCutsceneVideoPreparar,
  type SnapshotPlaces,
} from '../net/protocol'
import { APARELHO_TOKEN_PADRAO } from '../lib/contasDosJogadores'
import { rememberPlace, type VisitedPlace } from './playerPlaces'
import { parseArrivalText } from '../lib/arrivalText'
import { NOISE_CUE_TTL_MS, type NoiseDirection } from '../lib/noise'
import { applyAltoPatch, applyExploredEdits, applyMapPatch, type ExploredEdits, type ItemListPatch, type MapPatch, type PatchDoAlto, type TokenChange, type TokenListPatch } from '../net/viewPatch'
import { LOCK_ANSWER_MAX_LENGTH } from '../lib/pinLock'
import { TOKEN_ACTION_TEXT_MAX_LENGTH, type TokenAction } from '../lib/tokenActions'
import { MY_NOTES_SEND_INTERVAL_MS, type PersonalNote } from '../lib/minhasNotas'
import { tokenCardName, type TokenActionNotice } from './tokenCard'
import { ESPERA_ONDE_MAX_LENGTH, isWaitMinutes, type FimDaEspera } from '../lib/encontroMarcado'
import type { DificuldadeDanca } from '../minigames/danca/tipos'
import { parseDancaHostMessage, parseDancaPlayerMessage, type DancaEvento, type DancaPlacarAoVivo, type DancaPlacarFinal, type DancaPlayerMessage } from '../net/protocoloDaDanca'
import { dancaAceitaPronto, dancaNaPista, receberDanca, type DancaDoJogador } from './estadoDaDanca'
import type { DificuldadeFogo, FerramentaFogo } from '../minigames/fogo/tipos'
import { parseFogoHostMessage, parseFogoPlayerMessage, type FogoEntrada, type FogoMotivoDaRecusa, type FogoPlacar, type FogoPlayerMessage } from '../net/protocoloDoFogo'
import { FOGO_RECUSA_AVISO_MS, fogoAceitaDesistir, fogoAceitaPronto, fogoEmJogo, receberFogo, type FogoDoJogador, type FogoParaOJogo } from './estadoDoFogo'
import type { DificuldadeBolha } from '../minigames/bolha/tipos'
import { parseBolhaHostMessage, parseBolhaPlayerMessage, type BolhaMotivoDaRecusa, type BolhaPlacar, type BolhaPlayerMessage } from '../net/protocoloDaBolha'
import { parseAlavancaHostMessage, parseAlavancaPlayerMessage, type AlavancaMotivoDaRecusa, type AlavancaPlayerMessage, type AlavancaVivoMessage } from '../net/protocoloDaAlavanca'
import { ALAVANCA_RECUSA_AVISO_MS, alavancaAceitaDesistir, alavancaAceitaPronto, alavancaEmRodada, receberAlavanca, type AlavancaDoJogador } from './estadoDaAlavanca'
import { BOLHA_RECUSA_AVISO_MS, bolhaAceitaDesistir, bolhaAceitaPronto, bolhaEmJogo, receberBolha, type BolhaDoJogador } from './estadoDaBolha'
import type { DificuldadePesca } from '../minigames/pesca/tipos'
import { parseObjetoHostMessage, parseObjetoPlayerMessage, type DesfechoDoObjetoNoFio, type DificuldadeDoObjeto, type JogoDoObjetoNoFio, type ObjetoMotivoDaRecusa, type ObjetoPlayerMessage } from '../net/protocoloDoObjeto'
import {
  parsePuzzleHostMessage,
  parsePuzzlePlayerMessage,
  type CastigoDoPuzzleNoFio,
  type DesfechoDoPuzzleNoFio,
  type ErroDoPuzzleNoFio,
  type PuzzleFechadoMotivo,
  type PuzzleHostMessage,
  type PuzzleMotivoDaRecusa,
  type PuzzlePlayerMessage,
} from '../net/protocoloDoPuzzle'
import type { AcaoNoPuzzle, DirecaoDaBolinha, VistaDoPuzzle } from '../puzzles/tipos'
import { estatuaDoSelo, seloDaEstatua } from '../puzzles/estatuas/estatuasQueAndam'
import { avisoDaEstatua } from './puzzle/estatuaNoMapa'
import { paredeDoSelo, seloDaFechadura } from '../lib/fechaduras/fechadura'
import type { JogadaNaFechadura } from '../lib/fechaduras/tipos'
import { respostaDaFechadura, type RespostaDaFechaduraNoJogador } from './fechadura/respostaDaFechadura'
import {
  parseDocumentoHostMessage,
  parseDocumentoPlayerMessage,
  type DocumentoMotivoDaRecusa,
  type DocumentoPlayerMessage,
  type GuardadoDoDocumento,
} from '../net/protocoloDoDocumento'
import type { DocumentoNoFio } from '../documentos/tipos'
import {
  parsePescaHostMessage,
  parsePescaPlayerMessage,
  PESCA_VIVO_INTERVALO_MS,
  type PescaDesfechoDoLance,
  type PescaPlayerMessage,
  type PescaVivo,
  type PescaMotivoDaRecusa,
} from '../net/protocoloDaPesca'
import { ehMesaDeJogo } from '../lib/mesasDeJogo'
import { parseJogoDeMesaHostMessage, parseJogoDeMesaPlayerMessage, type JogoDeMesaPlayerMessage, type MotivoDaRecusaDeMesa } from '../net/protocoloDoJogoDeMesa'
import type { IdDoJogo } from '../lib/jogosDeMesa/contrato'
import { fecharPartidaDeMesa, receberJogoDeMesa, type JogoDeMesaDoJogador } from './estadoDoJogoDeMesa'
import { PESCA_RECUSA_AVISO_MS, pescaAceitaPronto, pescaNaAgua, receberPesca, registrarLance, type PescaDoJogador } from './estadoDaPesca'
import type { DificuldadeTiro } from '../minigames/tiro/tipos'
import {
  parseTiroHostMessage,
  parseTiroPlayerMessage,
  TIRO_VIVO_INTERVALO_MS,
  type TiroDesfecho,
  type TiroMotivoDaRecusa,
  type TiroNumeros,
  type TiroPlayerMessage,
  type TiroVivo,
} from '../net/protocoloDoTiro'
import { receberTiro, TIRO_RECUSA_AVISO_MS, tiroAceitaPronto, tiroAtirando, type TiroDoJogador } from './estadoDoTiro'
import {
  parseBatalhaAgir,
  parseBatalhaAliados,
  parseBatalhaArmas,
  parseBatalhaDano,
  parseBatalhaEfeitos,
  parseBatalhaMira,
  parseBatalhaMiraNaMesa,
  parseBatalhaEstado,
  parseBatalhaEvoluir,
  parseBatalhaAjustar,
  parseBatalhaContador,
  parseBatalhaCompanions,
  parseBatalhaAjuda,
  parseBatalhaInvocar,
  parseBatalhaMarcar,
  parseBatalhaPassiva,
  parseBatalhaReagir,
  parseBatalhaResultado,
  parseBatalhaRecarregar,
  parseBatalhaZerarCarga,
  type BatalhaAcaoPlayerMessage,
  type BatalhaDesfazerMessage,
  type BatalhaPassarMessage,
  type BatalhaPlayerMessage,
  type BatalhaMiraMessage,
  type MiraNaMesaNoFio,
} from '../net/protocoloDaBatalha'
import type { EfeitoParaJogador, EstadoParaJogador } from '../lib/batalha/vistaDoJogador'
import { receberCondicoesDoMestre, receberCriadasDasFichas } from '../lib/condicoes/recebidasDoMestre'
import {
  parseBatalhaDBTAliados,
  parseBatalhaDBTEfeitos,
  parseBatalhaDBTEstado,
  parseBatalhaDBTPlayerMessage,
  parseBatalhaDBTResultado,
  type BatalhaDBTPlayerMessage,
} from '../net/protocoloDaBatalhaDBT'
import type { VistaDBT } from '../lib/dbt/batalha/vista'
import { EFEITOS_DBT_GUARDADOS, type EfeitoDBT, type ExtrasDaAcao } from '../lib/dbt/batalha/tipos'
import {
  EFEITOS_POR_MENSAGEM,
  type PedidoDeAcao,
  type PedidoDeAjusteNaBatalha,
  type PedidoDeEvolucao,
  type PedidoDeInvocacao,
  type PedidoDeMarca,
  type PedidoDePassiva,
  type PedidoDeReacao,
} from '../lib/batalha/combate'
import type { VezEsperada } from '../lib/batalha/ponte'
import type { CancelamentoDaAjuda, RespostaDaAjuda } from '../lib/batalha/requisitos/modelo'
import { estaCongelada } from '../regras/congelado'

/**
 * Cliente WebSocket do jogador, sem React e sem DOM: o socket e o storage são
 * injetáveis para teste. O estado é imutável — cada mudança gera um objeto novo
 * e avisa os ouvintes (encaixa em `useSyncExternalStore`).
 */

/**
 * `closed`: o mestre avisou que encerrou a sala (`room.closed`) — fim de sessão, não falha de rede.
 * `replaced`: a mesma pessoa entrou por outra aba ou aparelho (`session.replaced`) — esta aba para.
 */
export type PlayerStatus = 'connecting' | 'waiting' | 'playing' | 'kicked' | 'closed' | 'error' | 'replaced'

/** MAPA POR ANDARES: um andar onde o jogador não está agora, como ele o lembra (já decodificado). */
export interface PlayerFloorMemory {
  rotulo: string
  map: MapData
  explored: Exploration
  concealed: RegionPoint[][]
}

/** MAPA POR ANDARES: o rótulo do andar onde ele está e os outros andares conhecidos. */
export interface PlayerFloors {
  atual: string
  outros: PlayerFloorMemory[]
}

/**
 * FICHA DE PERSONAGEM: o último envio ("Criar minha ficha" ou "Salvar") e o
 * que o host respondeu. Um "Salvar" pode ser várias mensagens (as partes e
 * uma por imagem): ele só termina quando todas têm resposta.
 */
export interface EnvioDePersonagem {
  /** Muda a cada envio: a tela sabe que a resposta é do envio dela. */
  id: number
  tipo: 'criar' | 'salvar'
  /** O personagem salvo; no criar, `null` até o host dizer qual nasceu. */
  personagemId: string | null
  /** Pedidos ainda sem resposta. Vazio = terminou. */
  pendentes: string[]
  /** Algum pedido foi recusado, a conexão caiu antes da resposta, ou o host não respondeu no prazo. */
  falhou: boolean
}

/** FICHA DE PERSONAGEM: o "Salvar" do jogador, antes de sair. `nada`: a ficha não mudou, nada saiu. */
export type SalvarPersonagem = { ok: true; nada: boolean } | { ok: false; erro: string }

/** Sem resposta do host neste prazo, o envio da ficha é dado como perdido (a mensagem pode ter morrido no caminho). */
export const ENVIO_DE_PERSONAGEM_PRAZO_MS = 15_000

/** Um ajuste rápido ainda sem confirmação da mesa, com o personagem dele. */
export interface AjustePendente extends Ajuste {
  personagemId: string
}

/** Ajuste rápido: sem clique novo por este tempo, os ajustes juntados vão à mesa num pedido só. */
export const AJUSTE_JUNTAR_MS = 400
/**
 * E nunca dois envios a menos disto: no máximo ~17 pedidos em 10 s, abaixo
 * do teto da mesa (`PERSONAGEM_PEDIDOS_POR_JANELA`, 20 por 10 s), mesmo com
 * clique espaçado de meio em meio segundo.
 */
export const AJUSTE_INTERVALO_MS = 600

/**
 * LIVRO DE REGRAS na tela do jogador, depois que ele pediu: chegando (as
 * partes ainda vêm), pronto, ou falhou (recusa, parte torta, conexão caiu,
 * prazo) — a tela oferece tentar de novo.
 */
export type LivroDoJogador =
  | { estado: 'chegando' }
  | { estado: 'pronto'; sistemaId: string; livro: CapituloDoLivro[]; catalogos: CatalogosDoSistema | undefined }
  | { estado: 'falhou' }

/** Sem o livro inteiro neste prazo, o pedido falha (3 partes num LAN chegam em milissegundos; o túnel é mais lento). */
export const LIVRO_PRAZO_MS = 20_000

/**
 * BATALHA F1: o "Passar a vez" (ou o Desfazer) no ar segura o mesmo pedido de
 * novo até a resposta ou este prazo. O host responde na hora; sem resposta, o
 * pedido morreu no caminho e o clique seguinte tem de sair.
 */
export const PEDIDO_DE_BATALHA_PRAZO_MS = 8_000

/** Conserto das fichas F1 (bug 1): o aviso do pedido da batalha que passou do prazo sem resposta. */
export const SEM_RESPOSTA_DA_MESA = 'A mesa não respondeu. Tente de novo.'

/** Conserto das fichas F1 (bug 1): o aviso da recusa ("A mesa não aceitou: a vez já passou."). Sem motivo, o genérico. */
export function textoDaRecusaDaBatalha(motivo: string | undefined): string {
  const limpo = motivo?.trim().replace(/[.!]+$/, '') ?? ''
  if (limpo === '') return 'A mesa não aceitou o pedido.'
  return `A mesa não aceitou: ${limpo.charAt(0).toLocaleLowerCase('pt-BR')}${limpo.slice(1)}.`
}
/** BATALHA DBT: a chave dos pedidos DBT no mapa de pedidos no ar (o recorte DBT que some leva só os dele). */
const PREFIXO_DO_PEDIDO_DBT = 'dbt|'

/**
 * CUTSCENE EM VÍDEO (14/11/2026): o vídeo do mestre nesta tela. Baixa inteiro
 * (`pct`), avisa "pronta" e só toca com `largouEm` (a ordem do mestre chegou
 * com o vídeo já aqui, ou o vídeo chegou com a mesa já largada).
 */
export interface CutsceneVideoNoJogador {
  exibicao: number
  /** `<sha256>.<mp4|webm>`, servido em `/media/<id>`. */
  video: string
  titulo: string
  /** A mesa já largou: toca assim que o vídeo chegar, do início. */
  jaLargou: boolean
  pct: number
  /** O vídeo inteiro, num `blob:` desta página. */
  url?: string
  falhou?: boolean
  /** `performance.now()` de quando começou a tocar aqui. */
  largouEm?: number
}

/** O aviso "Chegue mais perto para abrir" (e as outras recusas do objeto) some sozinho. */
export const OBJETO_RECUSA_AVISO_MS = 4000

/** O aviso "Você está longe demais" (e as outras recusas de entrar no puzzle) some sozinho. */
export const PUZZLE_RECUSA_AVISO_MS = 4000

/** O aviso "Encoste a ficha no papel" (e as outras recusas de ler) some sozinho. */
export const DOCUMENTO_RECUSA_AVISO_MS = 4000

/**
 * DOCUMENTOS: o documento aberto na leitura, do `documento.conteudo` ao
 * "Fechar". O texto veio montado pelo host para ELE (os trechos protegidos
 * já resolvidos pelos itens da ficha dele); a tela só desenha.
 */
export interface DocumentoAberto {
  /** Sobe a cada leitura: a mesma leitura de novo (reler) abre a tela de novo. */
  id: number
  documento: DocumentoNoFio
  guardado: GuardadoDoDocumento
  /** Veio do papel no chão (o toque que ele fez); ausente = da lista "Documentos". */
  noMapaId?: string
}

/**
 * PUZZLES: o puzzle aberto nesta tela, da primeira `puzzle.vista` ao "Sair".
 * Tudo vem do host: a tela só desenha a vista e pede (`acaoNoPuzzle`).
 */
export interface PuzzleDoJogador {
  desafioId: string
  /** O puzzle como ele vê agora (o recorte do host, por lista branca), com a mochila dele. */
  vista: VistaDoPuzzle
  /** A última recusa de uma ação; o `id` muda a cada uma (a tela anima de novo). `null` = nenhuma. */
  recusa: { id: number; motivo: PuzzleMotivoDaRecusa } | null
  /** O último erro dele e o castigo, que só chega agora; o `id` muda a cada um. `null` = nenhum. */
  castigo: { id: number; erro: ErroDoPuzzleNoFio; castigo: CastigoDoPuzzleNoFio } | null
  /** O desfecho, com o que ELE ganhou; `null` até alguém resolver com ele dentro. */
  resolvido: DesfechoDoPuzzleNoFio | null
  /** O mestre mudou ou tirou o puzzle: a tela avisa e sai (`sairDoPuzzle`). `null` = aberto. */
  fechado: PuzzleFechadoMotivo | null
}

/** BAÚ, CAIXA E BARRIL: o minigame do objeto nesta tela, do `objeto.jogo` ao desfecho. */
export interface ObjetoDoJogador {
  sessao: string
  propId: string
  jogo: JogoDoObjetoNoFio
  nome: string
  semente: number
  dificuldade: DificuldadeDoObjeto
  /** O `objeto.venceu` já saiu: a tela espera o desfecho. */
  venceuEnviado: boolean
  /** O que havia dentro e a armadilha; `null` até o host mandar. */
  desfecho: DesfechoDoObjetoNoFio | null
  /** O host recusou a vitória (alguém abriu antes); `null` = não. */
  recusa: ObjetoMotivoDaRecusa | null
}

export interface PlayerState {
  status: PlayerStatus
  map?: MapData
  /**
   * OBJETOS LEMBRADOS (J5): a pegada dos objetos que barram e que o recorte
   * desta cena já trouxe, só para PLANEJAR caminho (`mapaParaPlanejar`), nunca
   * para desenhar. Ausente = nada lembrado (sem cena, ou recém-conectado).
   */
  objetosLembrados?: ObjetosLembrados
  vision?: RegionPoint[][]
  /** O que o jogador já viu neste mapa (autoridade do mestre). */
  explored?: Exploration
  /** Ids dos tokens do próprio jogador presentes no mapa recebido. */
  ownTokens?: string[]
  /** Ids dos tokens de COLEGAS (outros jogadores) no mapa recebido: o "Dar a…" só oferece estes. */
  partyTokens?: string[]
  /**
   * MINHAS FICHAS EM OUTRAS CENAS: as fichas dele fora da cena na tela, com
   * nome e Sala ('' = sem nome que ele possa ler). Nunca a cena. Cada
   * snapshot substitui a lista; sem o campo, ela fica vazia.
   */
  elsewhere?: OwnTokenElsewhere[]
  /** Polígonos das zonas ocultas ativas: o jogador pinta preto por cima. */
  concealed?: RegionPoint[][]
  /** ZONA DE PERIGO: tipo e polígono de cada sala tomada que o jogador enxerga agora. */
  hazards?: PlayerHazard[]
  /** ZONA DE PERIGO: a ficha dele acabou de entrar num perigo. Some sozinho; `id` novo repete o aviso. */
  hazardNotice?: { id: number; kind: HazardKind }
  /** GATILHO DE ÁREA: tipo e polígono de cada armadilha/alarme que o mestre revelou. */
  gatilhos?: PlayerAreaTrigger[]
  /** MAPA POR ANDARES: o andar dele e os outros que ele já conhece. Ausente = sem abas. */
  andares?: PlayerFloors
  /** DIA/TARDE/NOITE: o período da cena dele e a tinta desse período. Ausente = dia (ou mestre sem período). */
  luz?: LuzDoJogador
  /**
   * PORTAS POR ATRAVESSAR: ids das portas do mapa recebido cujo outro lado ainda
   * está na névoa para ele (a tela desenha um ponto claro nelas). Só id de porta
   * de `map.walls`: o que não for porta do mapa recebido é descartado.
   */
  porAtravessar?: string[]
  /**
   * QUEDA DO ALCANCE (peça D das sombras): o centro e o alcance de cada olhar
   * das fichas dele e quais anéis de `vision` são do olho. Ausente = sem a
   * queda (host antigo, nenhuma ficha com olho, pacote torto).
   */
  olhares?: OlharDaVisao[]
  /**
   * CEGUEIRA (`snapshot.ondas`): o centro de quem um olho cego dele sente e não
   * vê — só x/y. Ausente = nenhuma onda (host antigo, ninguém cego, pacote torto).
   */
  ondas?: RegionPoint[]
  /**
   * TERRENO ALTO (`snapshot.alto`, `lib/terrenoAlto.ts`): o piso de baixo visto
   * de cima (borrado pela altura do piso dele) e as fichas do piso de cima que
   * ele vê daqui. Cada snapshot substitui, e o patch muda só o que mudou
   * (`PatchDoAlto`); ausente = nada de outro piso.
   */
  alto?: TerrenoAlto
  /** MODO BATALHA (B4): a cena dele está em batalha. Cada snapshot substitui; sem o campo, fora da batalha. */
  batalha?: true
  /**
   * MODO BATALHA (B6): o caminho andado que o host deixou ele ver — o das
   * fichas dele inteiro, com a conta, e o dos colegas só nas casas à vista.
   * Cada snapshot substitui; sem o campo, nenhum caminho.
   */
  caminhos?: CaminhosDaBatalha
  /** MODO BATALHA (decisão 3): o mestre zerou os caminhos desta batalha. `id` novo a cada vez; some sozinho. */
  caminhosZerados?: { id: number }
  /**
   * MODO BATALHA: o mestre acabou de ligar a batalha nesta cena, com a
   * abertura escolhida (`transicao`, `texto`; os dois opcionais). `id` novo a
   * cada aviso. Quem toca a animação é a B5; aqui só fica o pedido.
   * LARGADA COMBINADA: `preparo` é o número que o mestre deu a esta abertura
   * (ausente = mestre antigo, toca ao ficar pronta), `largouEm` o instante
   * (`performance.now()`) em que a ordem de tocar chegou aqui, e `batidaMs`
   * de quanto em quanto a tela que ainda carrega avisa o mestre (ausente =
   * mestre que não ouve a batida).
   */
  batalhaIniciada?: { id: number; transicao?: string; texto?: string; preparo?: number; largouEm?: number; batidaMs?: number }
  /** CUTSCENE EM VÍDEO: o vídeo que o mestre disparou, baixando ou tocando nesta tela (ver `CutsceneVideoNoJogador`). */
  cutsceneVideo?: CutsceneVideoNoJogador
  /**
   * BATALHA F1: a ordem dos turnos como o host deixa ele ver (`batalha.estado`,
   * `vistaParaJogador`): cartas, vez, rodada, o registro dele e as regras do
   * campo. Ausente = a cena dele não está em batalha (ou ainda não chegou).
   */
  batalhaEstado?: EstadoParaJogador
  /**
   * BATALHA F1: os personagens dos aliados da equipe que estão na ordem
   * (`batalha.aliados`), para o perfil e a vida da carta. Nunca NPC nem
   * jogador de outra equipe — o host recorta. Ausente = fora da batalha.
   */
  aliados?: Personagem[]
  /**
   * BATALHA F2: as animações novas da cena dele (`batalha.efeitos`: corte do
   * golpe, d20 da reação, número do dano), só com fichas que a tela dele tem.
   * Fila com `seq` crescente, as `EFEITOS_POR_MENSAGEM` mais novas; quem toca
   * guarda o último `seq` tocado. Zera com a faixa (cena nova, fim da batalha,
   * queda): numa batalha nova o `seq` pode recomeçar. Ausente = nenhum.
   */
  batalhaEfeitos?: EfeitoParaJogador[]
  /**
   * Conserto das fichas F1 (bug 1): a última recusa de um pedido da batalha
   * One Piece ("A mesa não aceitou: a vez já passou"), ou o pedido que ficou
   * sem resposta no prazo. `id` sobe a cada aviso (o mesmo texto de novo
   * também aparece). Ausente = nenhum aviso.
   */
  recusaDaBatalha?: { id: number; texto: string }
  /**
   * BATALHA DRAGON BALL TALES: o recorte da batalha DBT da cena dele
   * (`batalhaDBT.estado`, `vistaParaJogadorDBT`): ordem, os combatentes dele
   * com as ações da vez, as pendências que ele responde, a janela de reação e
   * o registro público. Ausente = a cena dele não está numa batalha DBT.
   */
  batalhaDBTEstado?: VistaDBT
  /**
   * BATALHA DBT: os personagens dos aliados da equipe que estão na ordem
   * (`batalhaDBT.aliados`), para o perfil só leitura da carta. Nunca NPC nem
   * jogador de outra equipe — o host recorta. Ausente = fora da batalha DBT.
   */
  batalhaDBTAliados?: Personagem[]
  /** BATALHA DBT: as animações novas (`batalhaDBT.efeitos`), `seq` crescente, as mais novas. Zera com o recorte. */
  batalhaDBTEfeitos?: EfeitoDBT[]
  /** BATALHA DBT: o último pedido recusado pelo host (`id` sobe a cada recusa, para a tela avisar uma vez). */
  batalhaDBTRecusa?: { id: number; motivo: string | null }
  /** Cone pelo vão de prédio com teto: a tela abre o telhado só nestes retângulos. */
  glimpses?: RegionPoint[][]
  /**
   * VER PELA PORTA ABERTA: prédios de teto fechado que uma ficha dele espia do
   * vão da porta, e a visão de quem espia (o recorte do telhado). Cada
   * snapshot substitui; sem o campo, não há espiada.
   */
  peek?: RoofPeek
  /** Sinais recebidos ainda vivos (somem sozinhos depois de `SIGNAL_TTL_MS`). */
  signals?: SignalMark[]
  /**
   * Marcas "vamos para cá" que o host deixou este jogador ver (a própria vem
   * com `mine`). Sem prazo: cada `destinations` do host troca a lista inteira.
   */
  destinations?: DestinationMark[]
  /** Rastro do laser do mestre; some sozinho `LASER_TRAIL_MS` depois da última mensagem com o laser desligado. */
  laser?: LaserTrail
  /** Lasers dos OUTROS jogadores da mesma cena, um por jogador, na cor da ficha dele. */
  playerLasers?: RemoteLaser[]
  /**
   * Fase D do alcance: as miras abertas dos outros na mesa (só a forma, a cor e o lado), uma por ficha,
   * só das fichas que esta tela tem. Ausente = nenhuma. Sai junto com a faixa da batalha.
   */
  mirasDaMesa?: readonly MiraNaMesaNoFio[]
  /**
   * Recusa do mestre ao movimento (parede, fora do chão, ficha alheia, lugar
   * ocupado); a ficha já voltou sozinha. Some sozinha; `id` novo repete o aviso.
   * Mesmo contador de `id` da porta.
   * Também cobre o pouso em outro lugar quando o mestre ACEITOU o arrasto
   * (ficha sem chão => chão mais próximo, `TokenMoveLanding`).
   *
   * VEÍCULO: a recusa do "Subir" (`VehicleNotice`) sai no mesmo lugar.
   */
  moveNotice?: { id: number; reason: MoveNoticeReason }
  /**
   * MODO BATALHA (B6): o host parou a ficha antes do que a prévia dele
   * contava — uma parede que ele não via barrou o caminho. O texto traz o
   * número real ("andou 2 blocos, não 5"): vale o host, nunca em silêncio.
   */
  esbarrou?: { id: number; texto: string }
  /**
   * CLICAR PARA ANDAR: a caminhada em curso (clique no chão ou "Andar até
   * aqui") e o ponto onde ela termina — a marca no destino. Some ao chegar, ao
   * parar (recusa, arrasto, novo clique, ficha congelada) e na troca de cena.
   */
  caminhada?: { tokenId: string; destino: { x: number; y: number } }
  /**
   * Recusa do mestre ao pedido de porta (trancada, longe, não visível). `id`
   * novo repete o aviso. Longe e não visível somem sozinhos; "Trancada" fica
   * até o jogador pedir ao mestre (ou usar a chave que tem) ou fechar, e guarda
   * `wallId` para o pedido saber de que porta é.
   */
  doorNotice?: DoorNotice
  /** O pedido da porta trancada: enviado, a resposta do mestre ou a recusa do host. Some sozinho. */
  doorRequest?: { id: number; phase: DoorRequestPhase }
  /**
   * PORTA TRANCADA (caça J3): a resposta do mestre que veio com texto ("Resposta
   * só para <jogador>"). Vira cartão no lugar da linha curta e fica até o
   * jogador fechar (`dismissDoorReply`), como a resposta escrita da ação de ficha.
   */
  doorReply?: DoorReplyNotice
  /**
   * ESCONDER-SE: `waiting` até o mestre decidir; a recusa some sozinha.
   * Aceito não tem aviso: a própria ficha chega com `secret` e a espera acaba.
   */
  hide?: HideNotice
  /** Pedido de passagem: esperando o mestre, ou a resposta dele. */
  travel?: TravelNotice
  /**
   * TRANSIÇÃO ESPECIAL a tocar agora: o jogador atravessou um pino (ou subiu
   * uma escada) que tem uma. `nonce` muda a cada travessia — a tela toca uma
   * vez por valor. Levado, reunido ou a bordo: nunca (não foi ele que passou).
   * `mapaNovo` resolve quando o snapshot da travessia foi aplicado (`true`) ou
   * no teto `ESPERA_DO_MAPA_DA_TRANSICAO_MAX_MS` (`false`): a cena espera por
   * ele antes de tocar. `nome` resolve junto, com o nome do destino que a cena
   * mostra no fim (o `sceneName` do mapa novo); `undefined` = sem nome.
   */
  transicao?: { nonce: number; escolha: TransicaoEscolhida; mapaNovo?: Promise<boolean>; nome?: Promise<string | undefined> }
  /**
   * AQUECER PELA INTENÇÃO: a abertura de batalha que o mestre marcou e ainda
   * não confirmou (`cutscene.aquecer`). A tela baixa e pré-compila a cena; não
   * toca nada.
   */
  aberturaParaAquecer?: string
  /** ITEM PEGÁVEL: "Pegar" ou "Dar a…" — enviado, a resposta do mestre ou a recusa do host. Some sozinho. */
  item?: ItemNotice
  /** LOJA COM PREÇOS: o último "Quero" — esperando o mestre, a resposta dele ou a recusa do host. A resposta some sozinha. */
  compra?: CompraNotice
  /**
   * MOEDAS E TROCA: a oferta do mestre aberta, e onde ela está. Fica até o
   * jogador responder e a troca acabar; o fim (`done`, `refused`...) some
   * sozinho depois de `TRADE_CLOSED_TTL_MS`.
   */
  troca?: TradeOfferState
  /** ALAVANCA: a resposta ao "Puxar a alavanca". Some sozinha; `id` novo repete o aviso. */
  lever?: { id: number; phase: LeverPhase }
  /** FECHADURA COM SEGREDO: a última tentativa, no pino `pinId`, e a resposta do host. */
  lockAnswer?: { pinId: string; phase: LockAnswerPhase }
  /**
   * ATALHO NA MESMA CENA: um objeto novo a cada chegada em que o mapa NÃO
   * mudou de id (`scene.changed` e, logo atrás, um snapshot do mesmo mapa).
   * `seq` sobe a cada chegada; `tokenId` é a ficha que atravessou (a que o
   * host disse), que a tela centra — mapa novo não precisa, porque já chega
   * enquadrado. `tokenId: null` = nenhuma ficha dele no mapa. Ausente =
   * nenhuma chegada assim ainda.
   */
  arrivalFocus?: { seq: number; tokenId: string | null }
  /**
   * "Me avise quando der": ids dos pinos de viagem TRANCADOS desta cena que o
   * jogador marcou. Mora só aqui (o host não sabe): é o snapshot que ele já
   * recebe que diz quando a passagem abriu. Trocar de cena apaga a lista.
   */
  passageWatch?: string[]
  /** Uma passagem marcada abriu; some sozinho. `id` novo repete o aviso. */
  passageOpened?: { id: number }
  /**
   * Recado do mestre para a cena do jogador. Fica até ele fechar
   * (`dismissNote`); um recado novo toma o lugar do aberto. É texto puro: a
   * tela o mostra como texto, nunca como HTML. `onlyYou`: o mestre mandou só
   * para este jogador (a tela diz "Só para você").
   *
   * ABALO: o mesmo cartão. `seta` = de que lado veio (só na cena da origem);
   * `forte` = o jogador está na cena da origem, e o aparelho vibra ao abrir.
   */
  note?: OpenNote
  /**
   * "Mostrar agora a…": o cartão que o mestre abriu nesta tela. Fica até o
   * jogador fechar (`dismissShownPin`); outro toma o lugar. `id` novo a cada
   * `pin.show`, inclusive do mesmo pino: mostrado de novo, abre de novo. Chega
   * sem posição (`PinCard`): o cartão nunca diz onde o pino está.
   */
  shownPin?: { id: number; pin: PinCard }
  /**
   * "LER AGORA" (P4): o cenário que o mestre leu para esta tela. A revelação
   * datilografada abre por cima de tudo; `id` novo a cada `cenario.ler`.
   */
  cenarioLido?: { id: number; pinId: string; nome: string; texto: string }
  /**
   * PAUSA POR CENA: o mestre pausou a cena deste jogador (está com outro
   * grupo). Enquanto `true`, a tela mostra o aviso fixo; quem manda é o host,
   * que recusa o movimento — o aviso só explica por que a ficha volta.
   */
  paused?: true
  /**
   * Os OUTROS jogadores da mesa e onde estão para ele (aqui, longe, fora).
   * Ausente até o primeiro `party.update`. Sobrevive à espera no lobby: o host
   * só reenvia quando muda, então apagar aqui deixaria a lista vazia na volta.
   */
  party?: PartyMember[]
  /** A mão do jogador (chamar o mestre): acesa esperando, ou a resposta curta do mestre. */
  call?: CallNotice
  /** Ação no ponto: esperando o mestre, a resposta dele ou a recusa do host. */
  pointNotice?: PointNotice
  /**
   * QUEM CHEGA ESCOLHE A FICHA: as fichas livres que o mestre oferece a quem
   * está sem personagem (só id e nome). Ausente = nenhuma lista chegou nesta
   * conexão (o `welcome` a apaga). O host só reenvia quando muda ou quando o
   * jogador volta à espera, então o `lobby.waiting` não a apaga.
   */
  seatOptions?: SeatOption[]
  /** O pedido de ficha: enviado, esperando o mestre, ou a resposta. O mapa com a ficha o encerra. */
  seatClaim?: SeatClaimNotice
  /**
   * Sobe toda vez que o mapa em tela deixa de ser o da cena em que o jogador
   * estava: troca de cena (`scene.changed`) ou saída do jogo (lobby,
   * reconexão, queda, expulsão, sala fechada). O que a tela abriu sobre um
   * ponto do mapa (o menu do toque longo) só vale na época em que abriu: o
   * mesmo x/y noutra cena é outro lugar.
   */
  sceneEpoch: number
  /**
   * TEXTO DA SALA aberto: chega na primeira entrada (`room.text`) ou quando o
   * jogador toca o rótulo (`openRoomText`). `id` é o da Sala; `title`, o nome
   * que ele pode ver ('' quando oculto). Texto puro, como o recado.
   */
  roomText?: { id: string; title: string; text: string }
  /**
   * CADERNO: todo recado que chegou, do mais antigo ao mais novo (até
   * `NOTEBOOK_MAX_NOTES`). Fechar o cartão não tira daqui; o `notes.book` do
   * host, na entrada ou na volta, substitui a lista inteira.
   */
  notebook?: NoteEntry[]
  /** Ids de recados que chegaram e o jogador ainda não viu (nem no cartão fechado, nem no Caderno). */
  unreadNotes?: string[]
  /**
   * ENQUANTO VOCÊ ESTEVE FORA: os recados que o host guardou para a volta
   * (`notes.away`), do mais antigo ao mais novo. Fica até ele fechar o cartão
   * (`dismissAwayNotes`) e sobrevive a reconectar: o host só manda a fila uma vez.
   */
  awayNotes?: NoteEntry[]
  /**
   * MINHAS PISTAS: os cartões lidos e os que colegas mostraram, da mais antiga
   * à mais nova (até `CLUEBOOK_MAX_CLUES`). Só entra o que o HOST confirmou
   * (`clue.added`, `clue.shown`); o `clues.book` da entrada substitui tudo.
   */
  clues?: ClueEntry[]
  /**
   * MINHAS NOTAS: as anotações pessoais dele, de TODOS os mapas, da mais
   * antiga à mais nova. O host guarda e devolve na entrada (`mynotes.book`);
   * a tela muda na hora (`setMyNotes`) e manda a lista inteira logo depois.
   * `undefined` = o host ainda não mandou.
   */
  myNotes?: PersonalNote[]
  /**
   * COLEÇÃO DE PISTAS: as coleções deste jogador ("Letreiro 5 de 12"), como o
   * host mandou por último — a lista inteira, a cada peça nova e na entrada.
   */
  colecoes?: ColecaoProgresso[]
  /**
   * FICHA DE PERSONAGEM: o sistema de RPG da aventura, como o host mandou.
   * `null` = a aventura não tem sistema (ou ele não está no computador do
   * mestre); ausente = o host não serve ficha (mapa solto, mestre antigo).
   */
  sistemaDeRpg?: SistemaDeRpg | null
  /** FICHA DE PERSONAGEM: os personagens das fichas dele e as fichas (tokens) dele, com ou sem personagem. Ausente = o host não mandou. */
  personagens?: { personagens: Personagem[]; tokens: TokenDoPersonagem[] }
  /** FICHA DE PERSONAGEM: o último "Salvar" ou "Criar minha ficha" e o que o host respondeu. */
  envioDePersonagem?: EnvioDePersonagem
  /**
   * AJUSTE RÁPIDO da ficha: os ajustes que a mesa ainda não confirmou (na
   * fila do envio juntado, ou no ar), em ordem. A ficha os desenha por cima da
   * que o host mandou, para o "−" responder na hora. Ausente/vazio = nenhum.
   */
  ajustesPendentes?: readonly AjustePendente[]
  /** O último ajuste rápido não foi confirmado (recusa, queda, prazo): a ficha voltou ao que a mesa tem. */
  ajusteFalhou?: boolean
  /** LIVRO DE REGRAS: o resumo que veio com o sistema. Ausente = o sistema não tem livro. */
  resumoDoLivro?: ResumoDoLivro
  /** LIVRO DE REGRAS: o livro que ele pediu (`pedirLivro`). Ausente = não pediu desde que o sistema chegou. */
  livroDeRegras?: LivroDoJogador
  /** Pista que um colega acabou de mostrar: o cartão "Gabi mostrou: Bilhete". `id` novo reabre. */
  shownClue?: { id: number; from: string; clue: ClueEntry }
  /** "Mostrar para…": esperando a lista, ou os colegas da mesma cena. */
  cluePeers?: CluePeers
  /** "Mostrar para…": o último envio e a resposta do host. */
  clueShow?: ClueShow
  /**
   * TEXTO DE CHEGADA da cena onde o jogador acabou de chegar: vem uma vez, no
   * `scene.changed`, e fica até ele fechar (`dismissArrival`). Chegar noutra
   * cena (com ou sem texto) tira o da cena de antes. Texto puro, como o recado.
   */
  arrival?: { id: number; text: string }
  /**
   * ALARME do mestre para a cena do jogador (e outras junto). Diferente do
   * recado, o jogador NÃO fecha: some só com `scene.alarm.end` do mesmo id,
   * com a volta à espera ou ao reconectar (o host manda de novo se ainda valer).
   * Texto puro, como o recado.
   */
  alarm?: { id: string; text: string }
  /** CORREIO: esperando a lista de colegas da sala, ou os nomes. */
  letterPeers?: LetterPeers
  /** CORREIO: o último bilhete mandado e a resposta do host (chegou ao mestre ou não). */
  letterSend?: LetterSend
  /**
   * CHAT: o nome dele na sala, como o host o deu no `welcome` (com o sufixo de
   * nome repetido: "Ana (2)"). É o nome que as menções do host usam.
   */
  selfName?: string
  /** CHAT: as conversas da cena e do Global. Ausente até o `welcome`, que começa as duas vazias. */
  chat?: ChatLog
  /** CHAT: as menções a ele que ainda não viu, por canal. Acendem o ponto na aba Chat e no Painel. */
  chatUnread?: ChatUnread
  /** CHAT: a última mensagem mandada e a resposta do host. */
  chatSend?: ChatSend
  /**
   * "ONDE ESTOU": o nome para os jogadores da cena onde ele está, do último
   * snapshot. Ausente = a cena não tem nome público, e o selo não aparece.
   */
  sceneName?: string
  /**
   * DADO ROLADO NA SALA: as rolagens da mesa que chegaram (a dele também só
   * aparece quando o host devolve), da mais antiga à mais nova, até
   * `DICE_FEED_MAX`. É do jogador, não da cena: trocar de cena não apaga.
   */
  diceRolls?: DiceRollEntry[]
  /**
   * LUGARES: os lugares por onde o jogador passou, na ordem da primeira visita,
   * cada um com o desenho do último recorte que ele recebeu lá. É do jogador,
   * não da cena: aguardar o mestre ou reconectar não apaga; só o que o host
   * deixou de lembrar (`snapshot.places`) sai.
   */
  places?: VisitedPlace[]
  /** Id do lugar onde ele está agora (`snapshot.place`); ausente fora de cena ou com mestre antigo. */
  place?: string
  /**
   * Ruído que o jogador ouviu: só a direção, vista da ficha dele. Some sozinho
   * depois de `NOISE_CUE_TTL_MS`; um ruído novo toma o lugar e renova o prazo.
   */
  noise?: { id: string; dir: NoiseDirection }
  /**
   * Teste secreto que o mestre pediu a ESTE jogador, esperando a resposta.
   * Sai quando ele responde (`answerSecretCheck`) ou o mestre encerra. Um
   * pedido novo com outro aberto espera na fila e aparece depois, na ordem
   * em que chegou. `label` é texto puro, como o recado.
   */
  secretCheck?: { id: string; label: string }
  /**
   * MINIGAME DE DANÇA: o convite que o mestre mandou a ESTE jogador e tudo o
   * que chegou depois (estado, começar, pausa, colegas, desfecho), como estado
   * puro (`player/estadoDaDanca.ts`). Sai com `fecharDanca`, ou com a sala.
   */
  danca?: DancaDoJogador
  /**
   * FOGO NA FLORESTA: o convite que o mestre mandou a ESTE jogador e o que
   * chegou depois (estado, começar, pausa, desfecho), como estado puro
   * (`player/estadoDoFogo.ts`). As entradas dos colegas não entram aqui (vão
   * por `ouvirFogo`). Sai com `fecharFogo`, ou com a sala.
   */
  fogo?: FogoDoJogador
  /** FOGO "Apagar o fogo" no pino: o host não deixou (`fogo.recusado`); some sozinho em `FOGO_RECUSA_AVISO_MS`. */
  fogoRecusado?: { id: number; pinId: string; motivo: FogoMotivoDaRecusa }
  /**
   * BOLHA D'ÁGUA: o convite (do mestre, ou a volta do "Apagar com bolhas"
   * deste jogador) e o que chegou depois (estado, começar, pausa, desfecho),
   * como estado puro (`player/estadoDaBolha.ts`). Sai com `fecharBolha`, ou com a sala.
   */
  bolha?: BolhaDoJogador
  /** BOLHA "Apagar com bolhas" no pino: o host não deixou (`bolha.recusado`); some sozinho em `BOLHA_RECUSA_AVISO_MS`. */
  bolhaRecusado?: { id: number; pinId: string; motivo: BolhaMotivoDaRecusa }
  /**
   * ALAVANCA DA PONTE: o convite (do mestre, ou a volta do "Girar a alavanca"
   * do pino), quem está pronto, a rodada e o fim, como estado puro
   * (`player/estadoDaAlavanca.ts`). A ponte de cada instante (`alavanca.vivo`,
   * 20 por segundo) não passa por aqui: vai a quem ouve (`ouvirAlavanca`).
   */
  alavanca?: AlavancaDoJogador
  /** ALAVANCA "Girar a alavanca" no pino: o host não deixou (`alavanca.recusado`); some sozinho em `ALAVANCA_RECUSA_AVISO_MS`. */
  alavancaRecusado?: { id: number; pinId: string; motivo: AlavancaMotivoDaRecusa }
  /**
   * MINIGAME DE PESCA: o convite (do mestre, ou a volta do "Pescar" deste
   * jogador), o que chegou depois (estado, pausa, encerramento) e os lances
   * que ele já mandou, como estado puro (`player/estadoDaPesca.ts`). Sai com
   * `fecharPesca`, ou com a sala.
   */
  pesca?: PescaDoJogador
  /**
   * JOGOS DE MESA (F6): a escolha "Jogar nesta mesa", os convites e a partida
   * na tela, como estado puro (`player/estadoDoJogoDeMesa.ts`). Sai com a sala.
   */
  jogoDeMesa?: JogoDeMesaDoJogador
  /** JOGOS DE MESA: o host não deixou (`jogoDeMesa.recusado`); some sozinho em `PESCA_RECUSA_AVISO_MS`. */
  jogoDeMesaRecusada?: { id: number; propId: string; motivo: MotivoDaRecusaDeMesa }
  /** PESCA "Jogador toca no pino": o host não deixou (`pesca.recusado`); some sozinho em `PESCA_RECUSA_AVISO_MS`. */
  pescaRecusada?: { id: number; pinId: string; motivo: PescaMotivoDaRecusa }
  /**
   * BAÚ, CAIXA E BARRIL (15/11/2026): o minigame do objeto que o host abriu
   * nesta tela (`objeto.jogo`) e, depois da vitória, o desfecho dele. Sai com
   * `fecharObjeto`, ou com a sala.
   */
  objeto?: ObjetoDoJogador
  /** O host não abriu o objeto (`objeto.recusado`); some sozinho em `OBJETO_RECUSA_AVISO_MS`. */
  objetoRecusado?: { id: number; propId: string; motivo: ObjetoMotivoDaRecusa }
  /**
   * PUZZLES (plano dos puzzles, §2.2): o puzzle em que ele está dentro, do
   * `puzzle.vista` ao "Sair" (`sairDoPuzzle`), ou com a sala. Recarregar a
   * página dentro dele volta para dentro: o host manda a vista de novo.
   */
  puzzle?: PuzzleDoJogador
  /** O host não deixou entrar (`puzzle.recusado` sem puzzle aberto); some sozinho em `PUZZLE_RECUSA_AVISO_MS`. */
  puzzleRecusado?: { id: number; desafioId: string; motivo: PuzzleMotivoDaRecusa }
  /**
   * FECHADURAS (docs/design/fechaduras/PLANO.md): a última resposta do host a
   * uma tentativa de abrir a porta `wallId` (pelo fio do puzzle, selo
   * `fechadura:<wallId>`). A moldura do jogador (`player/fechadura`) lê o `id`
   * novo. Ausente = nenhuma.
   */
  fechaduraResposta?: RespostaDaFechaduraNoJogador
  /**
   * ESTÁTUAS NO MAPA (01/12): a resposta do host ao último empurrão (selo
   * `estatuas:<propId>`): a recusa, o castigo ou a galeria resolvida, em texto
   * pronto. Some sozinha. Ausente = nenhuma. O empurrão aceito chega pelo mapa.
   */
  estatuaAviso?: { id: number; tipo: 'recusa' | 'castigo' | 'resolvido'; texto: string }
  /** DOCUMENTOS (plano dos puzzles, §2.2): o documento que ele está lendo; ausente = nenhum. */
  documento?: DocumentoAberto
  /** O host não deixou ler (`documento.recusado`); some sozinho em `DOCUMENTO_RECUSA_AVISO_MS`. */
  documentoRecusado?: { id: number; motivo: DocumentoMotivoDaRecusa }
  /**
   * MINIGAME DE TIRO: o convite (do mestre, ou a volta do "Atirar" deste
   * jogador), as tentativas que o host contou, a rodada liberada e o que
   * chegou depois (estado, pausa, encerramento), como estado puro
   * (`player/estadoDoTiro.ts`). Sai com `fecharTiro`, ou com a sala.
   */
  tiro?: TiroDoJogador
  /** TIRO "Jogador toca no pino": o host não deixou (`tiro.recusado`); some sozinho em `TIRO_RECUSA_AVISO_MS`. */
  tiroRecusado?: { id: number; pinId: string; motivo: TiroMotivoDaRecusa }
  /**
   * O que houve com o cartão do teste secreto que acabou de fechar: `sent` (a
   * resposta saiu para o mestre) ou `closed` (o mestre encerrou antes). Some
   * sozinho depois de `SECRET_CHECK_NOTICE_TTL_MS`; nunca leva o resultado.
   */
  secretCheckNotice?: { id: number; kind: SecretCheckNoticeKind }
  /** "Mostrar meu mapa a…": esperando a lista, ou os colegas da mesma cena. */
  mapPeers?: CluePeers
  /** "Mostrar meu mapa a…": o último envio e a resposta do host. */
  mapShare?: MapShare
  /**
   * Um colega (ou o mestre por ele) acabou de passar o mapa. `id` novo repete o
   * aviso. `from: null` = MAPA DE PAPEL: o próprio mestre deu Salas a ele.
   */
  mapShared?: { id: number; from: string | null }
  /** BILHETE NO LUGAR: a última marca que ele tentou deixar e o que o host respondeu. */
  markPlace?: MarkPlace
  /** AGIR SOBRE UMA FICHA: o pedido esperando o mestre, ou a resposta dele. */
  tokenAction?: TokenActionNotice
  /**
   * AGIR SOBRE UMA FICHA, do outro lado: o mestre deixou um colega fazer algo
   * com a ficha DESTE jogador ("Bruno: te dá um abraço"). Fica até ele fechar.
   * `id` novo repete o aviso; `tokenName` é o nome da ficha dele, como ele a vê.
   */
  actedOn?: { id: number; from: string; action: TokenAction; tokenName: string; text: string }
  /**
   * ENCONTRO MARCADO: a espera do jogador, como o mestre a confirmou. `until`
   * é o prazo no relógio DESTA tela (a chegada do `wait.state` mais o que
   * faltava): o relógio do mestre é outro.
   */
  wait?: OwnWait
  /** ENCONTRO MARCADO: o aviso de que a espera acabou ("Bia chegou"); `id` novo repete o aviso. */
  waitEnded?: { id: number; end: FimDaEspera }
  /** ENCONTRO MARCADO: ids das fichas do mapa recebido com a marca "esperando". */
  waitingTokens?: string[]
  /**
   * VOLTO JÁ: o jogador saiu da mesa por um instante. A tela mostra "Você está
   * fora da mesa · Voltar" no lugar do mapa, e a queda da conexão nesse
   * meio-tempo não vira aviso de queda. Ausente no resto do tempo.
   */
  away?: true
  /** Caminho da régua, "Mostrar a…": esperando a lista, ou os colegas da mesma cena. */
  routePeers?: CluePeers
  /** Caminho da régua: o último envio e a resposta do host. */
  routeShow?: ClueShow
  /**
   * O caminho que um colega da cena mostrou com a régua. Fica até o jogador
   * dispensar (`dismissSharedRoute`), até `SHARED_ROUTE_TTL_MS` ou até trocar
   * de cena; um caminho novo toma o lugar do que estava.
   */
  sharedRoute?: SharedRoute
  /**
   * ESPIAR PELA PASSAGEM: esperando o host, o recorte do outro lado na tela
   * (some sozinho em `durationMs`), ou a recusa. O recorte NUNCA entra em
   * `map`, `vision` nem `explored`: é olhar, não lembrar. (`peek` é o olhar
   * pela porta, que chega no snapshot; este é o do pino que dá vista.)
   */
  pinPeek?: PeekState
  rev: number
  playerId?: string
  /** Motivo quando `status === 'error'`: razão do mestre ou 'connection_lost'. */
  error?: string
  /**
   * A conexão caiu depois de entrar na sala e o cliente está tentando voltar
   * sozinho. O `status` e o mapa ficam como estavam (a tela esmaece); some
   * quando o mestre aceita a volta (`welcome`).
   */
  reconnecting?: ReconnectInfo
}

/** Como vai a volta automática depois de uma queda. */
export interface ReconnectInfo {
  /** Quando a conexão caiu (relógio do aparelho, ms). */
  since: number
  /** Tentativas feitas desde a queda. */
  attempt: number
  /** Já passou `MANUAL_RECONNECT_AFTER_MS`: a tela oferece "Reconectar". */
  manual: boolean
}

/** O aviso da recusa do toque na porta; `wallId` é a porta tocada. */
export interface DoorNotice {
  id: number
  reason: DoorToggleRejection
  wallId: string
  /** CHAVE ABRE PORTA: nome do item da mochila que abre esta porta trancada. Só no `locked`, só de quem o carrega. */
  key?: string
}

/** `sent`: saiu para o mestre; `opened`/`denied`: a resposta dele; o resto: o host nem levou ao mestre. */
export type DoorRequestPhase = 'sent' | DoorRequestAnswer | DoorRequestRejection

/** A resposta do mestre ao pedido da porta com o que ele escreveu só para este jogador. `id` novo remonta o cartão. */
export interface DoorReplyNotice {
  id: number
  answer: DoorRequestAnswer
  reply: string
}

/** Onde está o pedido de esconder-se. `id` novo repete o aviso; `tokenId` é a ficha pedida — só ela encerra a espera. */
export type HideNotice = { id: number; phase: 'waiting'; tokenId: string } | { id: number; phase: 'rejected'; reason: TokenHideRejection }

/**
 * Onde está o pedido de passagem pelo pino de viagem. `waiting` fica até o
 * mestre responder; os outros três somem sozinhos. `id` novo repete o aviso.
 * Nenhum deles sabe para onde o pino leva: o host nunca conta.
 */
export type TravelNotice =
  /**
   * `direct`: o pino é livre, ninguém decide — só falta a resposta do host.
   * Vira `false` com `pin.travel.pending`: a passagem estava barrada e o pedido espera o mestre.
   * `passe`: pino no modo passe; o host confere se a ficha tem o passe. O
   * cliente não sabe (o que abre a catraca nunca chega ao recorte).
   * `cancelling`: o jogador tocou "Desistir" e a confirmação do host ainda
   * não chegou (o mestre pode ter respondido antes: vale o que chegar).
   */
  | { id: number; phase: 'waiting'; direct: boolean; passe: boolean; cancelling?: true }
  /** O pedido saiu da espera sem o mestre responder: o jogador desistiu, ou a ficha se afastou do pino. */
  | { id: number; phase: 'cancelled'; reason: PinTravelCancelReason }
  | { id: number; phase: 'arrived' }
  /** O mestre levou o jogador para outra cena sem ele pedir. */
  | { id: number; phase: 'moved' }
  /** VEÍCULO: a ficha dele foi a bordo do veículo que outro jogador dirigiu pelo pino. */
  | { id: number; phase: 'rode' }
  /** O mestre reuniu o grupo num pino e trouxe o jogador de outra cena. */
  | { id: number; phase: 'gathered' }
  /** `text`: o motivo do "Não, porque…" do mestre. Ausente = o "não deixou" sem motivo. */
  | { id: number; phase: 'denied'; text?: string }
  | { id: number; phase: 'rejected'; reason: PinTravelRejection }

/**
 * Onde está a tentativa na fechadura: conferindo no host, `wrong` ("Não
 * abre"), `too_soon` (tentou rápido demais; nem foi conferida) ou `open`.
 */
export type LockAnswerPhase = 'sending' | 'wrong' | 'too_soon' | 'open'

/**
 * Quanto a tentativa espera a resposta do host. Mestre antigo não conhece
 * `pin.answer` e nunca responde: sem o teto, o "Conferindo…" ficaria para sempre.
 */
export const LOCK_ANSWER_TIMEOUT_MS = 5000

/**
 * BILHETE NO LUGAR: onde está a última marca. `sending` espera o host;
 * `refused` traz o motivo que ele deu (`MarkPlaceRefusal`).
 */
export type MarkPlace = { phase: 'sending' } | { phase: 'ok' } | { phase: 'refused'; reason: MarkPlaceRefusal }

/** O que o jogador quer cravar: um bilhete com texto ou uma seta com rumo. */
export type MarkPlaceIntent = { tipo: 'bilhete'; texto: string } | { tipo: 'seta'; rumo: MarcaRumo }

/** Quanto a marca espera a resposta do host. Mestre antigo nunca responde: sem o teto, o "Deixando…" ficaria para sempre. */
export const MARK_PLACE_TIMEOUT_MS = 5000
/** Onde está a espiada. `id` novo = outra espiada (a tela reinicia a contagem). */
export type PeekState =
  | { id: number; phase: 'waiting'; pinId: string }
  | { id: number; phase: 'showing'; pinId: string; view: Espiada; durationMs: number }
  | { id: number; phase: 'rejected'; pinId: string; reason: PeekFailure }

/**
 * Por que a espiada não apareceu: a recusa do host, ou `failed` — a resposta
 * chegou ilegível ou não chegou a tempo (`PEEK_WAIT_TIMEOUT_MS`).
 */
export type PeekFailure = PinPeekRejection | 'failed'

export type CluePeers = { phase: 'loading' } | { phase: 'ready'; names: string[] }

/** A espera do próprio jogador: quem ele espera, onde, e o prazo no relógio desta tela (ms). */
export interface OwnWait {
  who?: string
  where?: string
  until: number
}

/** Caminho de um colega: `points` em px de mundo, já sem zona oculta e sala secreta (o host tira). `id` novo = outro caminho. */
export interface SharedRoute {
  id: number
  from: string
  color: string
  points: RegionPoint[]
}

/**
 * Recado aberto no cartão. `from` e `via` só no bilhete de um colega (CORREIO):
 * o cartão diz de quem é. Ausentes = recado do mestre. `onlyYou`: o mestre
 * mandou só para este jogador (a tela diz "Só para você").
 *
 * ABALO: o mesmo cartão. `seta` = de que lado veio (só na cena da origem);
 * `forte` = o jogador está na cena da origem, e o aparelho vibra ao abrir.
 */
export interface OpenNote {
  id: string
  text: string
  from?: string
  via?: LetterVia
  onlyYou?: true
  seta?: AbaloSeta
  forte?: true
}

/** CORREIO: a quem o jogador pode escrever. Mesma forma da lista de "Mostrar para…". */
export type LetterPeers = CluePeers

export interface LetterSend {
  to: string
  via: LetterVia
  /** `ok` = chegou ao MESTRE (entregar é com ele); `too_soon` e `full`, os motivos que o host conta. */
  phase: 'sending' | 'ok' | 'failed' | 'too_soon' | 'full'
}

/**
 * CHAT: as mensagens de cada canal, da mais antiga à mais nova, no máximo
 * `CHAT_HISTORY_MAX` em cada. 'cena' é a da ficha dele agora (o host troca a
 * lista inteira quando ela muda); 'global', a mesa inteira.
 */
export interface ChatLog {
  readonly cena: readonly ChatEntry[]
  readonly global: readonly ChatEntry[]
}

/** CHAT: ids das mensagens novas de cada canal que o mencionam e ele ainda não viu. */
export interface ChatUnread {
  readonly cena: readonly string[]
  readonly global: readonly string[]
}

/** CHAT: a mensagem que saiu por último. `too_soon`, `no_scene` e `not_seated` são os motivos de recusa que a tela explica. */
export interface ChatSend {
  reqId: string
  channel: ChatChannel
  phase: 'sending' | 'ok' | 'too_soon' | 'no_scene' | 'not_seated' | 'failed'
}

const EMPTY_CHAT_LOG: ChatLog = { cena: [], global: [] }
const NO_CHAT_UNREAD: ChatUnread = { cena: [], global: [] }

/** O registro do chat com a lista de `channel` trocada por `list`. */
function withChatChannel(log: ChatLog, channel: ChatChannel, list: readonly ChatEntry[]): ChatLog {
  return channel === 'cena' ? { ...log, cena: list } : { ...log, global: list }
}

/** As marcas do chat com as de `channel` trocadas por `ids`. */
function withUnreadChannel(unread: ChatUnread, channel: ChatChannel, ids: readonly string[]): ChatUnread {
  return channel === 'cena' ? { ...unread, cena: ids } : { ...unread, global: ids }
}

/**
 * As marcas depois que a lista de `channel` virou `list`: só fica a das
 * mensagens que continuam nela (a que saiu pelo teto ou com a troca de cena
 * não tem mais o que mostrar). Nada saiu = o mesmo objeto.
 */
function unreadKeptIn(unread: ChatUnread | undefined, channel: ChatChannel, list: readonly ChatEntry[]): ChatUnread | undefined {
  if (unread === undefined || unread[channel].length === 0) return unread
  const present = new Set(list.map((entry) => entry.id))
  const ids = unread[channel].filter((id) => present.has(id))
  return ids.length === unread[channel].length ? unread : withUnreadChannel(unread, channel, ids)
}

/**
 * As marcas depois do `chat.history` de `channel`: fica a das mensagens que
 * continuam na lista e volta a de `before` (as de antes do último `welcome`)
 * cuja mensagem voltou nela. A história em si nunca acende marca nova.
 */
function unreadAfterHistory(unread: ChatUnread | undefined, before: readonly string[], channel: ChatChannel, list: readonly ChatEntry[]): ChatUnread | undefined {
  const kept = unreadKeptIn(unread, channel, list)
  const base = kept ?? NO_CHAT_UNREAD
  const present = new Set(list.map((entry) => entry.id))
  const back = before.filter((id) => present.has(id) && !base[channel].includes(id))
  return back.length === 0 ? kept : withUnreadChannel(base, channel, [...base[channel], ...back])
}

export interface ClueShow {
  to: string
  /** `too_soon`: o mestre pediu um instante entre duas pistas mostradas; o colega segue na cena. */
  phase: 'sending' | 'ok' | 'failed' | 'too_soon'
}

/** "Mostrar meu mapa a…": as mesmas fases do "Mostrar para…" da pista. */
export type MapShare = ClueShow

/** Quanto tempo o aviso "Ana mostrou o próprio mapa a você" fica na tela. */
export const MAP_SHARED_NOTICE_TTL_MS = 5000

/** Põe a pista no fim do caderno; a mesma (mesmo id) sai de onde estava. Passou do teto, sai a mais antiga. */
function withClue(book: readonly ClueEntry[], clue: ClueEntry): ClueEntry[] {
  return [...book.filter((entry) => entry.id !== clue.id), clue].slice(-CLUEBOOK_MAX_CLUES)
}

/** `devagar`: o host leu o "Dar a…"/"Pagar a…" cedo demais duas vezes (`dar.devagar`, protocoloDoDevagar.ts); não é motivo do `protocol.ts`. */
export type RecusaDoDar<Motivo> = Motivo | 'devagar'
/** O reenvio sai um pouco depois do que o host pediu: o relógio dele e o setTimeout daqui não batem ao milissegundo. */
const FOLGA_DO_REENVIO_MS = 20
/** Um 2º `dar.devagar` do mesmo pedido só conta como "o reenvio também voltou" até esta idade do reenvio. */
const REENVIO_DO_DAR_VALE_MS = 5_000

/**
 * Onde está o "Pegar" (ou o "Dar a…"). `sent` espera o mestre (`direct`: o
 * pino é livre, ninguém decide); `taken` leva o nome do que agora está com o
 * jogador. `id` novo repete o aviso.
 */
export type ItemNotice =
  | { id: number; phase: 'sent'; direct: boolean }
  /** `imagem`: a referência de mídia do item pego, para a miniatura do aviso (21/11/2026); ausente = as iniciais. */
  | { id: number; phase: 'taken'; nome: string; imagem?: string }
  | { id: number; phase: 'denied' }
  | { id: number; phase: 'rejected'; reason: PinTakeRejection }
  | { id: number; phase: 'give_rejected'; reason: RecusaDoDar<ItemGiveRejection> }
  | { id: number; phase: 'coins_rejected'; reason: RecusaDoDar<CoinsGiveRejection> }
  /** DAR ITEM (decisão 8): o item ou as moedas mudaram de mão; `papel` diz se ele deu ou recebeu (`item.given`). */
  | { id: number; phase: 'given'; papel: 'deu' | 'recebeu'; verbo: 'deu' | 'pagou'; oQue: string; quem: string }
  /**
   * TROCA COM NPC (N1, 02/12; `net/protocoloDaTroca.ts`): o pedido ao NPC está na Caixa do mestre (`npc_pedido`,
   * fica até a resposta), o mestre aceitou (`npc_aceito`) ou recusou (`npc_recusado`, com o motivo), ou o host
   * recusou antes do mestre (`npc_invalido`: longe, sumiu, a batalha).
   */
  | { id: number; phase: 'npc_pedido'; oQue: string; quem: string }
  | { id: number; phase: 'npc_aceito'; oQue: string; quem: string }
  | { id: number; phase: 'npc_recusado'; motivo: string }
  | { id: number; phase: 'npc_invalido'; motivo: string }
  /**
   * O NPC ENTREGA (N2, 02/12; `troca.entregue`): o mestre entregou, pelo NPC `quem`, um item ou moedas a uma ficha
   * dele: "Hector 2 te entregou Barra de Ouro". `imagem`: a referência de mídia do item, para a miniatura (como o
   * `taken`); ausente = as iniciais.
   */
  | { id: number; phase: 'npc_entregou'; quem: string; verbo: 'entregou' | 'pagou'; oQue: string; imagem?: string }

/**
 * MOEDAS E TROCA: `open` espera a resposta dele; `answered` e `countered`
 * esperam o host ou o mestre; o resto é como a troca acabou.
 */
export type TradePhase = 'open' | 'answered' | 'countered' | TradeClosedResult

/** A oferta do mestre como a tela a mostra. `id` novo remonta o cartão. */
export interface TradeOfferState extends Omit<TradeOfferMessage, 'type'> {
  id: number
  phase: TradePhase
}

/**
 * LOJA COM PREÇOS: onde está o "Quero". `sent` espera o mestre (sem prazo:
 * o host guarda o pedido até ele responder ou o jogador cair); `sold` e
 * `denied` são a resposta do mestre; o resto é a recusa do host.
 */
export type CompraPhase = 'sent' | 'sold' | 'denied' | PinBuyRejection

/**
 * O último "Quero": a mercadoria `itemId` da banca `pinId`, com o `nome` que
 * o jogador leu na hora (a banca pode sair do recorte antes da resposta).
 * `id` novo repete o aviso.
 */
export interface CompraNotice {
  id: number
  pinId: string
  itemId: string
  nome: string
  phase: CompraPhase
}

/**
 * Onde está a mão do jogador. `waiting` fica até o mestre responder (ou ele
 * baixar); `seen` ("O mestre viu") e `too_soon` ("espere um instante") somem
 * sozinhos depois de `CALL_NOTICE_TTL_MS`. A resposta escrita do mestre não
 * mora aqui: vira `note`, o mesmo cartão do recado.
 */
export type CallNotice = { id: number; phase: 'waiting'; reason: CallReason } | { id: number; phase: 'seen' } | { id: number; phase: 'too_soon' }

/** A resposta do host ao "Puxar a alavanca": puxou, ou por que nada se moveu. */
export type LeverPhase = 'pulled' | PinLeverRejection
/**
 * Onde está o pedido de ficha: `sent` (saiu, o host ainda não respondeu) ou o
 * estado que o host mandou. `name` é o nome da ficha na hora do pedido: a
 * lista pode mudar (ela sai quando outro a leva) e a tela ainda precisa dizer qual.
 */
export interface SeatClaimNotice {
  id: number
  phase: 'sent' | SeatClaimState
  tokenId: string
  name: string
}

/** Subconjunto do WebSocket do browser que este cliente usa. */
export interface SocketLike {
  readonly readyState: number
  send(data: string): void
  close(): void
  onopen: ((event: Event) => void) | null
  onmessage: ((event: MessageEvent) => void) | null
  onclose: ((event: CloseEvent) => void) | null
  onerror: ((event: Event) => void) | null
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface PlayerConnectionOptions {
  url: string
  code: string
  name: string
  createSocket: (url: string) => SocketLike
  storage: StorageLike | null
  /**
   * `table` = TELA DA MESA (TV, projetor): entra com `role: 'table'`, sem
   * resume, e só olha — o cliente nunca manda nada além do `join` e do `ping`.
   * Ausente = jogador, como sempre.
   */
  role?: 'table'
  /** TELA DA MESA: a chave do link da TV (`?chave=`), que vai no `join` junto com o código. */
  tableKey?: string
  /**
   * A aba está em segundo plano agora? (No navegador, `document.visibilityState
   * === 'hidden'`.) Ausente = sempre à vista.
   */
  isHidden?: () => boolean
  /**
   * PACOTE COMPRIMIDO: este navegador abre gzip (`sabeAbrirGzip()`)? Com
   * `true`, o `join` declara `accept: ['gzip']` e o mestre manda o mapa grande
   * comprimido. Ausente = texto, como sempre.
   */
  aceitaGzip?: boolean
  /**
   * CONTAS DOS JOGADORES: entrar com a conta. `{ pin, rotulo }` = a primeira vez
   * neste aparelho (o nome da conta vai em `name`; `rotulo` é como o mestre lê
   * o aparelho); `'aparelho'` = o aparelho já lembrado (`CONTA_STORAGE_KEY`).
   * Ausente = só pelo nome, como sempre — e o aparelho lembrado não é usado.
   * `{ bilhete }` = ENTRAR PELO LOBBY: o bilhete do `#entrar=` vai no `join`
   * no lugar de PIN e aparelho, só até o primeiro `welcome` (é de uso único);
   * a volta de queda usa o resume. O aparelho lembrado não entra: ele pode ser
   * de outra conta, e o bilhete não gera segredo de aparelho.
   */
  conta?: { pin: string; rotulo: string } | 'aparelho' | { bilhete: string }
  /**
   * CUTSCENE EM VÍDEO, MODO TREINO (18/11/2026): a janela da Visão de jogador
   * não tem sala nem a rota `/media/`; o vídeo está no disco deste mesmo
   * computador. Com a base (a mídia do mestre pela ponte de arquivos do Tauri,
   * `baseDaMidiaNoMestre`), o `<video>` toca `<base><id>` direto do disco (em
   * pedaços, com Range) e a tela avisa "pronta" na hora, sem baixar num blob.
   * Ausente = baixa inteiro da sala, como sempre.
   */
  baseDoVideo?: string
}

/**
 * CONTAS: o aparelho lembrado — o nome da conta e o segredo que o mestre deu
 * (`account.device`). Só o mestre que o deu o reconhece: o storage é da origem
 * da página, que é o computador do mestre.
 */
export const CONTA_STORAGE_KEY = 'labirinto.conta'

interface AparelhoLembrado {
  nome: string
  token: string
}

function readAparelho(storage: StorageLike | null): AparelhoLembrado | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(CONTA_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || typeof parsed.nome !== 'string' || typeof parsed.token !== 'string') return null
    const nome = parsed.nome.slice(0, NAME_MAX_LENGTH).trim()
    return nome.length > 0 && APARELHO_TOKEN_PADRAO.test(parsed.token) ? { nome, token: parsed.token } : null
  } catch {
    // Storage bloqueado ou conteúdo corrompido: o aparelho entra com nome e PIN.
    return null
  }
}

function writeAparelho(storage: StorageLike | null, value: AparelhoLembrado | null): void {
  if (!storage) return
  try {
    if (value) storage.setItem(CONTA_STORAGE_KEY, JSON.stringify(value))
    else storage.removeItem(CONTA_STORAGE_KEY)
  } catch {
    // Storage indisponível: da próxima vez, nome e PIN de novo.
  }
}

/** O nome da conta lembrada neste aparelho, sem o segredo (é o que a tela de entrada mostra); `null` = nenhuma. */
export function contaLembrada(storage: StorageLike | null): string | null {
  const lembrado = readAparelho(storage)
  return lembrado === null ? null : lembrado.nome
}

/** "Sair": este aparelho deixa de entrar sozinho. A conta continua no mestre. */
export function esquecerContaLembrada(storage: StorageLike | null): void {
  writeAparelho(storage, null)
}

/** O `join` da tela da mesa: sem chave, a mensagem vai sem o campo e a sala responde `bad_table_key`. */
function tableJoin(code: string, name: string, tableKey: string | undefined): JoinMessage {
  return tableKey === undefined || tableKey.length === 0 ? { type: 'join', code, name, role: 'table' } : { type: 'join', code, name, role: 'table', tableKey }
}

/** Nome que a tela da mesa manda no `join`: o servidor do app exige um nome, e o mestre nunca o lista. */
export const TABLE_SCREEN_NAME = 'Tela da mesa'

/** SONS AO VIVO (F5): a chave da mídia são 32 bytes em hex MINÚSCULO, a única forma que o servidor da sala aceita no cabeçalho. */
const FORMA_DA_CHAVE_DA_MIDIA = /^[0-9a-f]{64}$/

export interface PlayerConnection {
  getState(): PlayerState
  subscribe(listener: () => void): () => void
  /**
   * SONS AO VIVO (fatia F4): cada `som.*` do mestre, já conferido pelo parser,
   * chega aqui — também na tela da mesa. Quem toca é a F5
   * (`player/sonsAoVivoDoJogador.ts`). Devolve a função que para de ouvir.
   */
  ouvirSons(listener: (msg: SomHostMessage) => void): () => void
  /**
   * SONS AO VIVO: conta ao mestre que o toque `instancia` não soou aqui (o
   * "não tocou para N" do botão dele). Única mensagem que a tela da mesa manda
   * além do `join` e do `ping`. `false` = não saiu (forma errada ou sem socket).
   */
  informarSomFalhou(instancia: string, motivo: MotivoDaFalhaDoSom): boolean
  /**
   * LARGADA COMBINADA: conta ao mestre que a abertura do `preparo` está
   * carregada nesta tela (ou que ela desistiu: pulou, saiu). A tela da mesa
   * também manda. `false` = não saiu (sem socket).
   */
  informarCutscenePronta(preparo: number): boolean
  /**
   * LARGADA COMBINADA: a batida de quem ainda carrega a abertura do `preparo`
   * ("estou viva"): a mesa espera a tela viva até o teto maior. Só para o
   * mestre que pediu a batida (`batalhaIniciada.batidaMs`). `false` = não saiu.
   */
  informarCutsceneCarregando(preparo: number): boolean
  /** CUTSCENE EM VÍDEO: o vídeo chegou ao fim nesta tela: avisa o mestre e solta o vídeo. */
  terminarCutsceneVideo(exibicao: number): void
  /** CUTSCENE EM VÍDEO: o vídeo não toca nesta tela (formato, arquivo torto): avisa o mestre ("não chegou") e solta o vídeo. */
  falharCutsceneVideo(exibicao: number): void
  /**
   * SONS AO VIVO (F5): a chave que o servidor da sala deu ao socket de agora
   * (`midia.chave`, 64 hex), para o cabeçalho de `/sons/<id>`. `null` antes
   * dela chegar, depois da queda e nos fins de sessão. Não vai para log.
   */
  chaveDaMidia(): string | null
  /**
   * Move otimista: aplica local e envia. `false` se o token não existe ou o
   * socket não está aberto. Para a caminhada do "Andar até aqui", se houver.
   */
  requestMove(tokenId: string, x: number, y: number): boolean
  /**
   * ANDAR ATÉ AQUI: `legs` são os fins de cada trecho reto (o último é o
   * destino). Sai o primeiro trecho; cada seguinte sai depois que o host
   * aceitou o anterior e a ficha deslizou até a esquina
   * (`WALK_LEG_PAUSE_MS`). Recusa do host, arrasto da ficha ou troca de cena
   * param a caminhada. `false` (e nada sai) sem trecho, com ponto inválido,
   * token fora do mapa, fora de jogo ou socket fechado.
   */
  requestWalk(tokenId: string, legs: readonly { x: number; y: number }[]): boolean
  /**
   * CLICAR PARA ANDAR: o clique no chão em (`x`, `y`) de mundo. Calcula o
   * caminho só com o que esta tela conhece (destino ocupado: a casa livre mais
   * próxima) e anda como o `requestWalk`, com a marca no destino
   * (`state.caminhada`). `false` e nada sai quando não anda; o aviso do rodapé
   * diz por quê (chave da cena desligada, caminho desconhecido, cercado).
   */
  walkTo(tokenId: string, x: number, y: number): boolean
  /**
   * Sinal no ponto (px de mundo). `audience: 'master'` só o mestre vê (o do
   * toque longo). `false` se não está jogando ou o socket não está aberto.
   */
  sendSignal(x: number, y: number, audience?: SignalAudience): boolean
  /** Põe (ou move) a marca "vamos para cá" no ponto (px de mundo). `false` se não está jogando ou o socket não está aberto. */
  markDestination(x: number, y: number): boolean
  /** "Tirar marca". `false` se não está jogando ou o socket não está aberto. */
  clearDestination(): boolean
  /** Pede ao mestre para abrir/fechar a porta. `false` se não está jogando ou o socket não está aberto. */
  toggleDoor(wallId: string): boolean
  /** "Espiar" pela porta fechada (`door.peek`). `false` se não está jogando, sem porta ou com o socket fechado. */
  peekDoor(wallId: string): boolean
  /**
   * FECHADURAS: o fio da tentativa de abrir a porta trancada `wallId`. `null` =
   * ele abriu o minigame (o host recusa cedo o que já se sabe); a jogada = o fim
   * ou uma tentativa de senha. `false` se não está jogando ou o socket fechou.
   */
  jogarNaFechadura(wallId: string, tokenId: string | undefined, jogada: JogadaNaFechadura | null): boolean
  /** ESTÁTUAS NO MAPA (01/12): a ficha `tokenId` empurra (ou puxa) a estátua `propId` para `direcao`. `false` se não está jogando ou o socket fechou. */
  empurrarEstatua(propId: string, tokenId: string, direcao: DirecaoDaBolinha, puxar: boolean): boolean
  /** FECHADURAS: ele fechou a moldura (desistiu ou leu o fim). */
  sairDaFechadura(wallId: string): boolean
  /**
   * Pede ao mestre para abrir a porta trancada `wallId` ("Pedir ao mestre",
   * decisão 1). `texto`: o "o que você faz?" (opcional; "Bater" e "Forçar" o
   * preenchem); vazio não vai, e o mestre lê "<ficha> quer abrir a porta".
   * Troca o "Trancada" por "Pedido enviado". `false` se não está jogando, o
   * pedido é malformado ou o socket não está aberto.
   */
  requestDoor(wallId: string, how: DoorRequestHow, texto?: string): boolean
  /**
   * "Esconder": pede ao mestre para a PRÓPRIA ficha `tokenId` sumir dos outros
   * jogadores. `false` se não está jogando, se a ficha não é dele (ou já está
   * escondida), se já há um pedido esperando ou se o socket não está aberto.
   */
  requestHide(tokenId: string): boolean
  /**
   * CHAVE ABRE PORTA: "Usar <chave>" na porta trancada `wallId`. Manda só a
   * porta (o host acha a chave) e fecha o aviso. `false` se não está jogando
   * ou o socket não está aberto.
   */
  useDoorKey(wallId: string): boolean
  /** Fecha o aviso da porta (o × do "Trancada"). */
  dismissDoorNotice(): void
  /** Fecha o cartão da resposta escrita do mestre ao pedido da porta. */
  dismissDoorReply(): void
  /**
   * PISOS NA MESMA CENA: pede para subir/descer pela escada `stairId` com a
   * ficha `tokenId`. Só os ids — o piso de destino quem decide é o host. `false`
   * se não está jogando ou o socket não está aberto.
   */
  changeFloor(tokenId: string, stairId: string): boolean
  /**
   * VEÍCULO: "Subir" com a ficha `tokenId` no veículo `vehicleId`, ou "Descer"
   * com ela. Só os ids — o host decide (perto, lugar, travas) e a resposta
   * vem no snapshot (`aBordo`) ou em `vehicle.rejected`. `false` se não está
   * jogando ou o socket não está aberto.
   */
  boardVehicle(tokenId: string, vehicleId: string): boolean
  leaveVehicle(tokenId: string): boolean
  /**
   * Corre (`on`) ou tira o ferrolho da porta, do lado da ficha dele. O host
   * decide; a marca volta no recorte. `false` se não está jogando ou o socket não está aberto.
   */
  barDoor(wallId: string, on: boolean): boolean
  /** Barra (`on`) ou desbarra o pino de viagem onde a ficha dele está encostada. Mesmas recusas de `barDoor`. */
  barPin(pinId: string, on: boolean): boolean
  /**
   * Nome novo do PRÓPRIO token: aplica na hora e envia. `false` quando o token
   * não é dele, não está no mapa, o nome não cabe ou o socket não está aberto.
   */
  setOwnTokenName(tokenId: string, name: string): boolean
  /**
   * Foto nova do PRÓPRIO token (referência auto-contida). Mesmas recusas de
   * `setOwnTokenName`, mais a forma da foto e o tamanho acima do teto de envio
   * (`TOKEN_PHOTO_SEND_MAX_CHARS`) — foto que derrubaria o jogador nem sai.
   */
  setOwnTokenPhoto(tokenId: string, image: string): boolean
  /**
   * AURA DA FICHA: liga ou desliga a aura do PRÓPRIO token (qual aura é, só o
   * mestre escolhe). Aplica na hora e envia. Mesmas recusas de
   * `setOwnTokenName`, mais a ficha sem aura: o jogador não cria uma.
   */
  setOwnTokenAura(tokenId: string, ligada: boolean): boolean
  /**
   * ITEM QUE ILUMINA: acende ou apaga o item `itemId` da mochila do PRÓPRIO
   * token. Troca o interruptor na hora (a luz chega no recorte seguinte) e
   * envia. Mesmas recusas da aura, mais a vaga que não está lá ou não ilumina.
   */
  acenderItem(tokenId: string, itemId: string, acesa: boolean): boolean
  /**
   * FICHA DE PERSONAGEM — "Criar minha ficha" para a ficha (token) `tokenId`.
   * O host cria pelo sistema da aventura e responde em `envioDePersonagem`
   * (com o personagem que nasceu). `false` se não está jogando, se outro envio
   * da ficha ainda espera resposta ou se o socket não está aberto.
   */
  criarPersonagem(tokenId: string): boolean
  /**
   * FICHA DE PERSONAGEM — "Salvar": manda só o que o `rascunho` mudou desde a
   * `base` (a ficha quando a edição abriu), em mensagens que cabem no teto do
   * servidor. Recusa antes de sair, com o motivo, o que o host recusaria
   * (texto longo, aba grande, imagem pesada). A resposta chega em `envioDePersonagem`.
   */
  salvarPersonagem(base: Personagem, rascunho: Personagem): SalvarPersonagem
  /**
   * FICHA DE PERSONAGEM — ajuste rápido (−/+, "-50", a transformação que
   * liga), sem Editar/Salvar: entra já em `ajustesPendentes` e vai à mesa
   * junto com os do mesmo instante (`AJUSTE_JUNTAR_MS` sem clique novo,
   * nunca dois envios a menos de `AJUSTE_INTERVALO_MS`). Da mesma parte vale
   * o último valor. `false` fora da mesa.
   */
  ajustarPersonagem(personagemId: string, ajuste: Ajuste): boolean
  /**
   * LIVRO DE REGRAS — pede ao mestre o livro do sistema da aventura (o "Livro"
   * da ficha, ou o "Escolher do livro"). Já chegando ou pronto, não pede de
   * novo. A resposta chega em `livroDeRegras`. `false` se o sistema não tem
   * livro ou o pedido não saiu (sem conexão).
   */
  pedirLivro(): boolean
  /**
   * BATALHA F1 — "Passar a vez" da carta `cartaId` na `rodada` que a faixa
   * mostra (`batalhaEstado`). O host só passa se a vez ainda é essa carta nessa
   * rodada: clique duplo e reenvio não passam duas vezes (e o mesmo pedido no
   * ar nem sai de novo). A vez nova chega no `batalhaEstado`. `false` = não
   * saiu: não é a vez dele, a carta ou a rodada não são as da faixa, fora da
   * batalha ou sem conexão.
   */
  passarVezNaBatalha(cartaId: string, rodada: number): boolean
  /**
   * BATALHA F1 — Desfazer a linha `linhaId` do registro: só a que veio com
   * `podeDesfazer` (a dele, na vez dele). A linha riscada chega no
   * `batalhaEstado`. `false` = não saiu (linha que ele não pode desfazer, fora
   * da batalha, sem conexão).
   */
  desfazerNaBatalha(linhaId: string): boolean
  /**
   * BATALHA F2 — Atacar, Habilidade, Concentrar ou o contra-ataque gasto em
   * Mover. `vez` = a carta e a rodada da faixa (`batalhaEstado`); `null` só no
   * contra-ataque (`pedido.contraDe` de um `contras` dele, Q6). O resultado
   * (golpe, reação esperada, ações gastas) chega no `batalhaEstado`. `false` =
   * não saiu: não é a vez dele, contra-ataque que ele não tem, pedido torto,
   * fora da batalha ou sem conexão. O mesmo pedido no ar não sai de novo.
   */
  agirNaBatalha(vez: VezEsperada | null, pedido: PedidoDeAcao): boolean
  /**
   * G1 (L2, "quem comanda: o dono"): o invocado `tokenId` que ele comanda age na vez do bando (`batalhaEstado.comando`).
   * `false` = não saiu: não é a vez do bando dele, membro que ele não comanda, pedido torto, fora da batalha ou sem conexão.
   */
  agirComInvocadoNaBatalha(vez: VezEsperada, tokenId: string, pedido: PedidoDeAcao): boolean
  /**
   * BATALHA F2 — rolar (o d20 é rolado no host), rerolar, escolher a saída ou
   * Não reagir. Com `golpeId`, só para um golpe em `batalhaEstado.reacoes`
   * com essa ficha. `false` = não saiu.
   */
  reagirNaBatalha(pedido: PedidoDeReacao): boolean
  /** BATALHA F2 — dano livre (1 a `DANO_MAX`) numa ficha dele. `false` = não saiu. */
  darDanoEmMim(tokenId: string, valor: number): boolean
  /**
   * BATALHA F2 — as armas da aba Armas que o personagem leva (troca quando
   * quiser, Q8; a store confere o limite). Só personagem dele com carta na
   * ordem (`batalhaEstado.meus`). `false` = não saiu.
   */
  escolherArmasNaBatalha(personagemId: string, armas: readonly string[]): boolean
  /**
   * BATALHA — "Zerar" a concentração do personagem dele, a qualquer hora (não
   * só na vez: ele a perde ao tomar o golpe). A ação gasta não volta; vira
   * linha do registro com Desfazer. Só com carga (`batalhaEstado.meus`).
   * `false` = não saiu.
   */
  zerarCargaNaBatalha(personagemId: string): boolean
  /**
   * Itens refeitos, E6a: Recarregar / Trocar bala na vez dele (`vez`): a arma `armaId` da carta da vez com a
   * bala `balaId` da mochila. Gasta a ação da recarga da arma; vira linha do registro com Desfazer. A recusa do
   * host chega com o motivo, como a do Atacar. `false` = não saiu (fora da vez, pedido torto, sem conexão).
   */
  recarregarNaBatalha(vez: VezEsperada, armaId: string, balaId: string): boolean
  /**
   * Fase D do alcance: a mira aberta desta tela (ou o fechar) vai ao host, que a repassa só como casas a
   * quem vê a ficha. Sem resposta, como o laser. `false` = não saiu (fora da batalha, mensagem torta).
   */
  mirarNaBatalha(msg: BatalhaMiraMessage): boolean
  /**
   * BATALHA, tipos de habilidade F3 — a passiva da ficha dele, fora da vez:
   * Ativar/Desligar (`tipo` "passiva") ou a resposta ao lembrete (`tipo`
   * "lembrete": Aplicar o "a cada turno" ou "Agora não"). Só ficha dele com
   * personagem no recorte (`batalhaEstado.meus`); o Aplicar e o "Agora não",
   * só com o lembrete esperando. `false` = não saiu.
   */
  passivaNaBatalha(pedido: PedidoDePassiva): boolean
  /**
   * BATALHA, tipos de habilidade F4 — Evoluir a técnica da ficha dele nesta
   * batalha (ação livre, na vez dele; o host confere a vez e a regra). Só
   * ficha dele com personagem no recorte (`batalhaEstado.meus`), ainda não
   * evoluída. `false` = não saiu.
   */
  evoluirNaBatalha(pedido: PedidoDeEvolucao): boolean
  /**
   * BATALHA, invocação — pedir a técnica de Tipo Invocação da ficha dele (na
   * vez dele; o host confere a ficha, a vez e a regra). Nasce a pendência; o
   * mestre põe o invocado no mapa. Só ficha dele. `false` = não saiu.
   */
  invocarNaBatalha(pedido: PedidoDeInvocacao): boolean
  /**
   * R1 (lote de 01/11): responder ao lembrete da marca ("Marcar o alvo?":
   * Pagar SP, Teste, rolei fora Passou/Falhou, Agora não). O host confere que
   * o lembrete é de token dele. `false` = não saiu.
   */
  marcarNaBatalha(pedido: PedidoDeMarca): boolean
  /** R4 (lote de 01/11): o "Ajustar..." da ficha dele (atual/máximo, modificador de atributo). `false` = não saiu. */
  ajustarNaBatalha(pedido: PedidoDeAjusteNaBatalha): boolean
  /** R5 (lote de 01/11): ganhar 1 nível do contador (a polaridade) gastando a reação. `false` = não saiu. */
  ganharContadorNaBatalha(tokenId: string, cartaoId: string): boolean
  /** COMPANION: quem vai com o personagem dele (`[]` = sozinho). O host confere grupo, limite e vida. */
  escolherCompanionsNaBatalha(donoPersonagemId: string, escolhidos: readonly string[]): boolean
  /** REQUISITOS E: responder ao pedido de ajuda (Aceitar/Recusar) ou cancelar o dele. Quem pode, o host confere. `false` = não saiu. */
  ajudaNaBatalha(pedido: RespostaDaAjuda | CancelamentoDaAjuda): boolean
  /**
   * BATALHA DBT — "transformar antes do 1º turno?" de um combatente dele
   * (`batalhaDBTEstado.declaracoes`); `null` = não se transforma. `false` = não saiu.
   */
  declararNaBatalhaDBT(combatenteId: string, transformacaoId: string | null): boolean
  /**
   * BATALHA DBT — uma ação do turno: a `chave` de uma opção de
   * `batalhaDBTEstado.meus[].acoes` e os alvos (tokens da tela dele). A vez
   * (rodada e turno) sai da própria vista. Nenhum dado vai no pedido: o host
   * rola. `false` = não saiu (fora da vez, opção que a vista não tem, pedido torto).
   */
  agirNaBatalhaDBT(combatenteId: string, opcao: string, alvos: readonly string[], extras?: ExtrasDaAcao): boolean
  /**
   * BATALHA DBT — responder a uma pendência de `batalhaDBTEstado.pendencias`
   * (a ativa) pelo combatente dele: a `chave` da opção e, se a opção pede, a
   * aposta do Choque ou o atributo (DES ou FOR). `false` = não saiu.
   */
  responderNaBatalhaDBT(pendenciaId: string, combatenteId: string, opcao: string, extra?: { aposta?: number; atributo?: 'des' | 'for' }): boolean
  /** BATALHA DBT — "Passar a vez" do combatente dele que tem a vez (`meus[].vez`). `false` = não saiu. */
  passarVezNaBatalhaDBT(combatenteId: string): boolean
  /** BATALHA DBT — Desfazer a linha `linhaId` (só com `podeDesfazer` no registro da vista). `false` = não saiu. */
  desfazerNaBatalhaDBT(linhaId: string): boolean
  /**
   * Pede ao mestre para passar pelo pino de viagem `pinId` — ou, no pino
   * livre, passa (o pedido sai depois de `FREE_PASSAGE_BEAT_MS`; no pino de
   * passe também, e o host decide se vai direto ou vira "sem passe"). `false` se
   * não está jogando, se já há um pedido esperando ou se o socket não está aberto.
   * `exitId` é a saída escolhida numa encruzilhada (um id de `Pin.escolhas`);
   * ausente, o pedido sai sem ele e vale a saída principal, como sempre.
   * `tokenIds` são as fichas escolhidas no "Quem passa?" do cartão; ausente
   * ou vazio, o pedido sai sem o campo e o host leva o grupo de sempre.
   */
  requestTravel(pinId: string, exitId?: string, tokenIds?: readonly string[]): boolean
  /**
   * CABINE DE TRANSPORTE: "Chamar a cabine" pela parada `pinId`. Sem resposta:
   * a parada diz "chamada" no próximo recorte. `false` se não está jogando ou
   * o socket não está aberto.
   */
  callCabine(pinId: string): boolean
  /**
   * "Desistir": retira o pedido que espera o mestre. O aviso fica em
   * "desistindo" até o host confirmar (`pin.travel.cancelled`). `false` sem
   * pedido esperando o mestre (pino livre não espera ninguém), com a
   * desistência já no ar, ou com o socket fechado.
   */
  cancelTravel(): boolean
  /**
   * FECHADURA COM SEGREDO: manda a tentativa no pino `pinId` (sem os espaços
   * das pontas). `false` (e nada sai) quando não joga, o pino não chegou com
   * fechadura, a tentativa é vazia ou passa do teto, ou o socket caiu.
   */
  answerLock(pinId: string, tentativa: string): boolean
  /** O cartão fechou: a resposta da fechadura perde o sentido. */
  resetLockAnswer(): void
  /**
   * BILHETE NO LUGAR: crava a marca onde está a PRIMEIRA ficha dele no mapa.
   * `false` (e nada sai) quando não joga, não tem ficha no mapa, o bilhete é
   * vazio ou passa do teto, ou o socket caiu. Quem confere o lugar é o host.
   */
  placeMark(intent: MarkPlaceIntent): boolean
  /** Fechou o "Deixar marca aqui…": o resultado perde o sentido. */
  resetMarkPlace(): void
  /**
   * "Me avise quando der": liga (`on`) ou desliga o aviso de quando o pino de
   * viagem `pinId`, hoje trancado, abrir. Nada sai pela rede. `false` quando
   * não joga ou quando ligar não faz sentido (pino fora do mapa ou aberto).
   */
  watchPassage(pinId: string, on: boolean): boolean
  /**
   * Ponteiro do LASER do jogador em px de mundo. Sai em lotes: o primeiro
   * ponto na hora, os seguintes juntos a cada `LASER_SEND_INTERVAL_MS`.
   * `false` se não está jogando ou o socket não está aberto.
   */
  laserMove(x: number, y: number): boolean
  /** Soltou o laser: manda o que faltava e o `off`, só se algo saiu desde o último. */
  laserOff(): void
  /**
   * COMPARTILHAR COM O MESTRE (B6): a medida ao vivo vai ao host, que a
   * repassa só à tela do mestre. No máximo uma a cada
   * `MEDIDA_ENVIO_INTERVALO_MS` (a última sempre sai); `null` apaga a marca
   * lá. Repetir a mesma medida não manda nada.
   */
  compartilharMedida(medida: MedidaCompartilhada | null): void
  /**
   * "Pegar" o item do pino `pinId` — ou da imagem de item no chão com esse
   * id (ITEM NO MAPA). `false` se não está jogando, o item não está no mapa
   * dele ou não é pegável, ou o socket não está aberto.
   */
  takePin(pinId: string): boolean
  /**
   * LOJA COM PREÇOS: "Quero" a mercadoria `itemId` da banca `pinId`. `false`
   * (e nada sai) quando não joga, a mercadoria não chegou no recorte ou
   * acabou, já há um "Quero" esperando o mestre, ou o socket caiu. Quem
   * confere de verdade é o host.
   */
  buy(pinId: string, itemId: string): boolean
  /**
   * "Dar a…": o item `itemId` da mochila de uma ficha dele vai à ficha
   * `toTokenId`. `false` se o item não está com ele ou o socket não está aberto.
   */
  giveItem(itemId: string, toTokenId: string): boolean
  /**
   * Fase 8 (o "Usar" fora da batalha): usa o item da vaga `vagaId` da ficha
   * `tokenId` (dele) na ficha `alvoTokenId`. Resolve com `null` (o mestre usou)
   * ou o motivo da recusa; sem resposta em `USAR_ITEM_ESPERA_MS`, o motivo do teto.
   */
  usarItemFora(tokenId: string, vagaId: string, alvoTokenId: string): Promise<string | null>
  /**
   * SISTEMA DE ITENS REFEITO (E5a): equipar, guardar, recarregar, dar com a quantidade ou largar uma
   * vaga da mochila da ficha DELE (`net/protocoloDaMochila.ts`). Resolve com `null` (o host fez; a
   * mochila nova vem no recorte seguinte) ou o motivo da recusa; sem resposta no teto, o motivo do teto.
   */
  pedirNaMochila(pedido: PedidoDaMochila): Promise<string | null>
  /**
   * MOEDAS E TROCA — "Pagar a…": `moedas` à ficha `toTokenId`. `false` (e nada
   * sai) quando não joga, o valor não é inteiro positivo, as fichas dele não
   * somam tanto, ou o socket caiu. Quem confere de verdade é o host.
   */
  giveCoins(toTokenId: string, moedas: number): boolean
  /** Aceita (`true`) ou recusa a oferta aberta. `false` sem oferta esperando resposta. */
  answerTrade(accept: boolean): boolean
  /**
   * Contrapropõe à oferta aberta: em vez do pedido, os itens `itemIds` e
   * `moedas` da ficha da oferta. `false` (e nada sai) sem oferta aberta,
   * contraproposta vazia, ou com o que ele não tem.
   */
  counterTrade(itemIds: readonly string[], moedas: number): boolean
  /** Fecha o cartão da troca que já acabou. */
  dismissTrade(): void
  /**
   * AÇÃO NO PONTO (px de mundo): chama o mestre ali ("Chamar o mestre
   * aqui"). `false` se não está jogando, o ponto não é finito,
   * cai fora do mapa ou o socket não está aberto.
   */
  sendPointAction(action: PointActionKind, x: number, y: number): boolean
  /**
   * ALAVANCA: puxa a alavanca `pinId`. `false` se não está jogando, o pino não
   * está no mapa dele ou não é alavanca, ou o socket não está aberto.
   */
  pullLever(pinId: string): boolean
  /**
   * Avisa o mestre que o jogador leu o cartão do pino `pinId` (painel Pistas).
   * `false` se não está jogando, se o pino não está no mapa dele ou se o
   * socket não está aberto.
   */
  markPinRead(pinId: string): boolean
  /** Fecha o recado aberto (botão "Fechar" ou Escape do cartão). Quem fechou leu: aquele recado deixa de ser novo. */
  dismissNote(): void
  /** Fecha o cartão que o mestre mostrou ("Fechar", Escape ou toque fora). */
  dismissShownPin(): void
  /** "!" CENÁRIO (P4): o jogador fechou a revelação do pino `pinId` (leu ou pulou). Avisa o host e tira o pedido do mestre da tela. */
  cenarioLido(pinId: string): boolean
  /** Fecha o cartão "Enquanto você esteve fora". Os recados continuam no Caderno e deixam de ser novos. */
  dismissAwayNotes(): void
  /** O jogador abriu o Caderno: nenhum recado é novo mais. */
  markNotebookRead(): void
  /**
   * Reabre o texto da Sala `regionId` (toque no rótulo). Só abre texto que já
   * chegou no mapa do jogador; `false` quando a Sala não tem texto para ele.
   */
  openRoomText(regionId: string): boolean
  /** Fecha o texto da Sala aberto. */
  dismissRoomText(): void
  /**
   * MINHAS PISTAS: o jogador abriu o cartão do pino `pinId` — pede ao host
   * para guardar. `false` (e nada sai) quando não joga, o pino não está no
   * mapa dele ou o cartão não tem texto nem foto.
   */
  readClue(pinId: string): boolean
  /** "Mostrar para…": pede ao host quem está na mesma cena. */
  askCluePeers(): boolean
  /** Mostra a pista `clueId` (do caderno dele) ao colega `to`. `false` se a pista não é dele ou o socket caiu. */
  showClue(clueId: string, to: string): boolean
  /** O cartão da pista fechou: a lista de colegas e o resultado do envio perdem o sentido. */
  resetClueShare(): void
  /** "Mostrar meu mapa a…": pede ao host quem está na mesma cena (a mesma pergunta das pistas). */
  askMapPeers(): boolean
  /** Mostra o que o jogador explorou nesta cena ao colega `to`. `false` se não joga ou o socket caiu. */
  shareMap(to: string): boolean
  /** Fechou o "Mostrar meu mapa a…": a lista e o resultado perdem o sentido. */
  resetMapShare(): void
  /** Fecha o cartão da pista que um colega mostrou (a pista continua no caderno). */
  dismissShownClue(): void
  /**
   * Levanta a mão: chama o mestre com o motivo e, opcional, um texto curto
   * (aparado; em branco não viaja). `false` se não está jogando, se a mão já
   * está levantada, se o texto passa de `CALL_TEXT_MAX_LENGTH` ou se o socket
   * não está aberto.
   */
  raiseHand(reason: CallReason, text?: string): boolean
  /** Baixa a mão antes de o mestre ver. `false` se ela não estava levantada ou o socket não está aberto. */
  lowerHand(): boolean
  /** CORREIO: pede ao host a quem escrever. `false` se não está jogando ou o socket caiu. */
  askLetterPeers(): boolean
  /**
   * CORREIO: manda o bilhete (texto aparado) ao colega `to` pelo meio `via`.
   * Vai ao mestre, que entrega ou não. `false` (e nada sai) fora do jogo, com
   * texto vazio ou acima de `LETTER_TEXT_MAX_LENGTH`, ou com o socket caído.
   */
  sendLetter(to: string, via: LetterVia, text: string): boolean
  /**
   * CHAT: manda `text`, limpo como o host limpa, ao canal, com os nomes que ele
   * menciona (o host confere com o texto). Um envio por vez: o próximo espera a
   * resposta em `chatSend`. `false` (e nada sai) com texto vazio depois de
   * limpo ou acima de `CHAT_TEXT_MAX_LENGTH`, menção torta, fora de 'playing'
   * (sem ficha não há chat, em canal nenhum) ou com o socket caído.
   */
  sendChat(channel: ChatChannel, text: string, mentions: readonly string[]): boolean
  /** CHAT: o jogador viu o canal; as menções novas dele apagam. Sem menção nova, não avisa ninguém. */
  markChatRead(channel: ChatChannel): void
  /**
   * DADO ROLADO NA SALA: pede a rolagem ao host (quem rola é ele; o resultado
   * volta em `diceRolls`, igual para a mesa). `false` (e nada sai) com pedido
   * fora da faixa ou socket fechado.
   */
  rollDice(request: DiceRequest): boolean
  /** Fecha o cartão do texto de chegada. */
  dismissArrival(): void
  /**
   * Sem personagem: pede ao mestre a ficha `tokenId` da lista `seatOptions`.
   * `false` (nada sai) jogando, fora da lista, com um pedido já esperando ou
   * com o socket fechado.
   */
  claimSeat(tokenId: string): boolean
  /**
   * Manda ao mestre o resultado do teste secreto aberto e fecha o cartão.
   * `false` (e o cartão fica) sem teste aberto, com resultado fora da faixa ou
   * com o socket fechado.
   */
  answerSecretCheck(result: number): boolean
  /**
   * DANÇA: "Pronto" com a dificuldade escolhida. `false` (nada sai) sem
   * convite aberto, com a dificuldade que o mestre não permitiu ou com o
   * socket fechado. Mandar de novo troca a escolha enquanto o convite está aberto.
   */
  dancaPronto(dificuldade: DificuldadeDanca): boolean
  /**
   * DANÇA: um lote de toques julgados e o placar ao vivo (a tela chama a cada
   * `DANCA_TOQUES_INTERVALO_MS`). `false` fora da música, depois do fim, com
   * lote torto (mais de `DANCA_EVENTOS_MAX`, número fora da faixa) ou socket fechado.
   */
  dancaToques(lote: { eventos: DancaEvento[]; placar: DancaPlacarAoVivo }): boolean
  /** DANÇA: o placar final. Uma vez só por dança; depois dele nenhum lote sai. */
  dancaFim(placar: DancaPlacarFinal): boolean
  /** DANÇA: a tela fechou o resultado (ou o aviso de encerrada): o estado da dança sai. */
  fecharDanca(): void
  /**
   * FOGO: "Pronto" com a ferramenta escolhida. `false` sem convite aberto ou
   * com o socket fechado. Mandar de novo troca a ferramenta. No convite
   * `sozinho` (o "Apagar o fogo" do pino) leva a dificuldade e já começa:
   * `false` também com a dificuldade que o mestre não deixou.
   */
  prontoFogo(ferramenta: FerramentaFogo, dificuldade?: DificuldadeFogo): boolean
  /**
   * FOGO "Apagar o fogo": pede um incêndio só deste jogador no pino `pinId`.
   * O convite volta do mestre se a ficha estiver encostada. `false` (nada
   * sai) fora do jogo, com pino que não é de fogo no mapa dele, com um fogo
   * aberto na tela ou com o socket fechado.
   */
  pedirFogo(pinId: string): boolean
  /** FOGO: as MINHAS entradas dos tiques `de`, `de + 1`, ... (a tela junta a cada `FOGO_REPASSE_MS`). */
  entradasFogo(de: number, lista: FogoEntrada[]): boolean
  /** FOGO: a impressão digital do estado num tique (a cada 5 s de jogo), para o mestre comparar. */
  hashFogo(tique: number, hash: number): boolean
  /** FOGO: o placar do fim. Uma vez só; depois dele nada sai. */
  fimFogo(tique: number, hash: number, placar: FogoPlacar): boolean
  /**
   * FOGO: a tela fechou ("Agora não", o resultado, o aviso de encerrado): o
   * estado do fogo sai. Antes do fim, o mestre fica sabendo (`fogo.desistir`),
   * para a equipe não esperar as entradas deste aparelho.
   */
  fecharFogo(): void
  /**
   * FOGO: o jogo não carregou ou parou neste aparelho. Avisa o mestre (sai
   * do Pronto no convite, sai da partida no jogo) e tira o Pronto daqui; a
   * tela continua aberta para mostrar o aviso. `false` = nada a avisar.
   */
  falhouFogo(): boolean
  /**
   * FOGO: o canal das entradas dos colegas e do `fogo.sair`, direto ao jogo
   * (sem estado: 10 por segundo não redesenham a tela). Devolve o desligar.
   */
  ouvirFogo(ouvinte: (msg: FogoParaOJogo) => void): () => void
  /**
   * BOLHA: "Pronto". `false` sem convite aberto, com o Pronto já mandado ou
   * com o socket fechado. No convite `sozinho` (o "Apagar com bolhas" do
   * pino) leva a dificuldade e já começa: `false` também com a dificuldade
   * que o mestre não deixou.
   */
  prontoBolha(dificuldade?: DificuldadeBolha): boolean
  /**
   * BOLHA "Apagar com bolhas": pede uma partida só deste jogador no pino
   * `pinId`. O convite volta do mestre se a ficha estiver encostada. `false`
   * (nada sai) fora do jogo, com pino que não é de bolha "pino" no mapa dele,
   * com uma bolha aberta na tela ou com o socket fechado.
   */
  pedirBolha(pinId: string): boolean
  /** BOLHA: o placar do fim deste aparelho. Uma vez só; depois dele nada sai. */
  fimBolha(placar: BolhaPlacar): boolean
  /**
   * BOLHA: a tela fechou ("Agora não", o resultado, o aviso de encerrado): o
   * estado da bolha sai. Antes do fim, o mestre fica sabendo (`bolha.desistir`).
   */
  fecharBolha(): void
  /**
   * BOLHA: o jogo não carregou ou parou neste aparelho. Avisa o mestre e tira
   * o Pronto daqui; a tela continua aberta para mostrar o aviso. `false` = nada a avisar.
   */
  falhouBolha(): boolean
  /** ALAVANCA: "Começar" no convite. `false` sem convite aberto, já pronto ou com o socket fechado. */
  prontoAlavanca(): boolean
  /**
   * ALAVANCA "Girar a alavanca" no pino: pede uma rodada só deste jogador.
   * `false` (nada sai) fora do jogo, com pino que não é alavanca "pino", com
   * uma alavanca aberta na tela ou com o socket fechado.
   */
  pedirAlavanca(pinId: string): boolean
  /** ALAVANCA: um aperto do X (ou do botão Girar). Só na rodada; a hora que vale é a da chegada no host. */
  giroAlavanca(): boolean
  /** ALAVANCA: pausa a rodada (para todos) ou continua a que este jogador pausou. */
  pausarAlavanca(): boolean
  continuarAlavanca(): boolean
  /** ALAVANCA: a tela fechou. Antes do fim, o mestre fica sabendo (`alavanca.desistir`). */
  fecharAlavanca(): void
  /** ALAVANCA: a ponte de cada instante (`alavanca.vivo`) da sessão na tela. Devolve como parar de ouvir. */
  ouvirAlavanca(ouvinte: (msg: AlavancaVivoMessage) => void): () => void
  /**
   * Um minigame Godot (iframe) está ligando o motor nesta página: a thread
   * trava por segundos (5,9 s medidos na Bolha d'Água sem cache de shader,
   * 10/11/2026) e nenhum ping sai. Enquanto `true`, o ping vai como `away` e o
   * host espera o prazo da aba de lado, em vez de dar o jogador como caído no
   * meio da carga (o que perdia o Pronto e travava o convite).
   */
  motorCarregando(sim: boolean): void
  /**
   * PESCA ("Jogador toca no pino"): pede para pescar no pino `pinId`. O
   * convite volta do mestre se a ficha estiver encostada. `false` (nada sai)
   * fora do jogo, com pino que não é de pesca "Jogador toca no pino" no mapa
   * dele, com uma pesca aberta na tela ou com o socket fechado.
   */
  pedirPesca(pinId: string): boolean
  /**
   * PESCA: "Ir pescar" com a dificuldade escolhida — daí em diante ele está
   * pescando. `false` sem convite aberto, com a dificuldade que o mestre não
   * permitiu, com Pronto já mandado ou com o socket fechado.
   */
  prontoPesca(dificuldade: DificuldadePesca): boolean
  /**
   * PESCA: o que a tela mostra agora (fase, lance k de N, medidor), para o
   * placar do mestre. No máximo um a cada `PESCA_VIVO_INTERVALO_MS`: o de
   * antes do prazo não sai (`false`), e o próximo leva o valor novo.
   */
  vivoPesca(vivo: Omit<PescaVivo, 'de'>): boolean
  /** PESCA: o desfecho de um lance; o peixe do `pegou` entra no cesto. Uma vez por lance. */
  lancePesca(lance: { lance: number } & PescaDesfechoDoLance): boolean
  /** PESCA: acabaram os lances — o cesto vai ao mestre. Uma vez só; depois dele nada sai. */
  fimPesca(): boolean
  /**
   * PESCA: a tela fechou. No meio da pesca, o cesto que já tem vai ao mestre
   * (ele desistiu dos lances que faltavam); depois o estado da pesca sai.
   */
  fecharPesca(): void
  /**
   * BAÚ, CAIXA E BARRIL: pede ao mestre o minigame do objeto `propId` (que o
   * recorte deu como `abrivel: 'fechado'`). `false` (nada sai) fora do jogo,
   * com outro objeto em jogo na tela ou com o socket fechado.
   */
  abrirObjeto(propId: string): boolean
  /** JOGOS DE MESA: tocou numa mesa do mapa (`ehMesaDeJogo`); o host responde a oferta ou recusa. */
  abrirMesaDeJogo(propId: string): boolean
  /** JOGOS DE MESA: assistir a partida que já está na mesa. */
  assistirMesaDeJogo(propId: string): boolean
  /** JOGOS DE MESA: manda o desafio escolhido (convidados na ordem dos lugares depois deste jogador). */
  desafiarNaMesa(propId: string, jogo: IdDoJogo, convidados: string[]): boolean
  cancelarConviteDeMesa(convite: string): boolean
  responderConviteDeMesa(convite: string, aceito: boolean): boolean
  /** JOGOS DE MESA: o lance pelo índice, com a versão do estado que estava na tela. */
  jogarNaMesa(lance: { partida: string; versao: number; indice: number }): boolean
  desistirNaMesa(partida: string): boolean
  /** JOGOS DE MESA: fecha a janela; quem assistia sai da lista do host. */
  fecharPartidaDeMesa(): void
  /** JOGOS DE MESA: fecha a escolha "Jogar nesta mesa" sem desafiar. */
  fecharEscolhaDeMesa(): void
  /** O minigame do objeto venceu: o host confere e manda o desfecho. Uma vez por jogo. */
  venceuObjeto(): boolean
  /** Fecha o minigame do objeto (antes de vencer = desiste, sem consequência e sem mensagem). */
  fecharObjeto(): void
  /**
   * PUZZLES: "Examinar" — pede ao mestre para entrar no puzzle `desafioId` (o
   * selo do recorte). `tokenId` = a ficha que entra; ausente, o host usa a
   * primeira dele encostada. A vista volta em `puzzle`; a recusa, em
   * `puzzleRecusado`. `false` (nada sai) fora do jogo, com um puzzle já aberto
   * na tela ou com o socket fechado.
   */
  entrarNoPuzzle(desafioId: string, tokenId?: string): boolean
  /**
   * PUZZLES: pede uma ação no puzzle aberto, sobre a vista que a tela mostra
   * (o `rev` dela). O host confere e responde com a vista nova (a todos que
   * estão dentro), a recusa, o castigo ou o desfecho. `false` sem puzzle
   * aberto, com ele fechado pelo mestre ou com o socket fechado.
   */
  acaoNoPuzzle(acao: AcaoNoPuzzle): boolean
  /** PUZZLES: sai do puzzle. O progresso fica no mapa, de todos. */
  sairDoPuzzle(): void
  /**
   * DOCUMENTOS: encostou no papel `noMapaId` (`PapelNoChao.id`) e tocou. `tokenId`
   * = a ficha que lê; ausente, o host usa a primeira dele encostada. O texto
   * volta em `documento`; a recusa, em `documentoRecusado`. `false` (nada sai)
   * fora do jogo ou com o socket fechado.
   */
  lerDocumentoNoMapa(noMapaId: string, tokenId?: string): boolean
  /** DOCUMENTOS: reabre pela lista "Documentos" (o host confere que está na lista DELE). */
  lerDocumentoDaLista(docId: string): boolean
  /** DOCUMENTOS: ele leu: o "novo" sai da linha dele (o host grava na ficha). */
  documentoLido(docId: string): boolean
  /** DOCUMENTOS: fecha a leitura (nada sai: ler não prende nada no host). */
  fecharDocumento(): void
  /**
   * TIRO ("Jogador toca no pino"): pede para entrar na barraca do pino. O
   * convite volta do mestre se a ficha estiver encostada. `false` (nada sai)
   * fora do jogo, com pino que não é de tiro "Jogador toca no pino", com uma
   * rodada na tela ou com o socket fechado.
   */
  pedirTiro(pinId: string): boolean
  /**
   * TIRO: "Começar a rodada" com a dificuldade escolhida — o host conta a
   * tentativa e manda o início com a semente. `false` sem convite aberto, sem
   * tentativa, com a dificuldade que o mestre não permitiu ou com a barraca
   * pausada ou encerrada.
   */
  prontoTiro(dificuldade: DificuldadeTiro): boolean
  /** TIRO: pontos, tiros e balas de agora, para o placar do mestre. No máximo um a cada `TIRO_VIVO_INTERVALO_MS`. */
  vivoTiro(vivo: Omit<TiroVivo, 'rodada'>): boolean
  /** TIRO: a rodada acabou (o sino, ou desistiu pela pausa). Uma vez por rodada. */
  fimTiro(fim: TiroNumeros & { desfecho: TiroDesfecho }): boolean
  /** TIRO: a tela fechou e o estado do tiro sai (a rodada aberta a tela já mandou como desistida, pelo `fimTiro`). */
  fecharTiro(): void
  /**
   * MINHAS FICHAS EM OUTRAS CENAS — "Olhar por…": pede ao mestre para ver a
   * cena da ficha `tokenId`. O mapa novo vem no snapshot da resposta. `false`
   * (e nada sai) quando a ficha não está na lista de fora ou o socket caiu.
   */
  switchView(tokenId: string): boolean
  /**
   * AGIR SOBRE UMA FICHA: pede ao mestre `action` sobre a ficha ALHEIA
   * `tokenId`, com o texto do que ele diz ou faz (aparado). `false` (e nada
   * sai) quando não joga, a ficha não está no mapa dele ou é dele, o texto
   * está vazio ou passa do teto, já há um pedido esperando ou o socket não
   * está aberto.
   */
  requestTokenAction(tokenId: string, action: TokenAction, text: string): boolean
  /**
   * Fecha a resposta do mestre ao pedido de ação (o cartão com o texto dele).
   * O pedido que ainda espera o mestre não se fecha: ele some com a resposta.
   */
  dismissTokenAction(): void
  /** Fecha o aviso do que um colega fez com a ficha dele (`actedOn`). */
  dismissActedOn(): void
  /**
   * MINHAS NOTAS: a lista nova, inteira. Vale na tela na hora; vai ao host no
   * máximo uma vez por `MY_NOTES_SEND_INTERVAL_MS` (a última sempre vai). Fora
   * do ar, espera a volta: a lista da tela vence a guardada.
   */
  setMyNotes(notes: readonly PersonalNote[]): void
  /**
   * ENCONTRO MARCADO: "Esperar aqui" por `minutes`, esperando `who` (o nome do
   * colega; vazio = qualquer um) em `where` (texto livre). Tudo aparado; vazio
   * não vai. `false` (e nada sai) quando não joga, o prazo não vale, algum
   * texto passa do teto ou o socket não está aberto. A espera só aparece na
   * tela quando o mestre confirma (`wait.state`).
   */
  startWait(minutes: number, who?: string, where?: string): boolean
  /** "Parar de esperar": sai na hora da tela e avisa o mestre. `false` se o socket não está aberto. */
  stopWait(): boolean
  /** Fecha o aviso do fim da espera antes do tempo. */
  dismissWaitEnded(): void
  /**
   * VOLTO JÁ. `true`: avisa o mestre que saiu da mesa (`false` se não está
   * jogando ou o socket caiu). `false` ("Voltar"): com o socket de pé, só
   * avisa; com ele caído durante a ausência, religa, retoma a sessão e pede a
   * volta assim que o mestre responder. `false` também quando não estava fora.
   */
  setAway(away: boolean): boolean
  /** Caminho da régua, "Mostrar a…": pede ao host quem está na mesma cena (a mesma lista das pistas). */
  askRoutePeers(): boolean
  /** Manda o traço medido (px de mundo) ao colega `to`. `false` com menos de 2 pontos, fora do jogo ou com o socket caído. */
  showRoute(to: string, points: readonly RegionPoint[]): boolean
  /** A medida mudou ou saiu: a lista de colegas e o resultado do envio perdem o sentido. */
  resetRouteShare(): void
  /** Apaga o caminho que um colega mostrou. */
  dismissSharedRoute(): void
  /**
   * ESPIAR PELA PASSAGEM pelo pino `pinId`. `false` (e nada sai) quando não
   * joga, o pino não está no mapa dele, não é de viagem ou não dá vista, já há
   * uma espiada em curso ou o socket não está aberto. Quem decide se a ficha
   * está encostada é o host.
   */
  peek(pinId: string): boolean
  /** Fecha o recorte (ou a recusa) antes do tempo. */
  dismissPeek(): void
  /** Abre um socket novo (reconectar), reaproveitando o resumeToken guardado. */
  reconnect(): void
  /**
   * A tela acendeu ou a rede voltou: se está reconectando e nenhuma tentativa
   * está no ar, tenta AGORA em vez de esperar a espera crescente.
   */
  wake(): void
  /** "Reconectar" da tela de queda: tenta agora, largando a tentativa no ar se houver. */
  retryNow(): void
  close(): void
}

export const RESUME_STORAGE_KEY = 'labirinto.resume'
/**
 * O `ping` sai a cada 2 s e o host responde `pong`. Era 15 s, só para manter o
 * túnel acordado; agora é também a prova de vida dos dois lados, e precisa
 * caber no aceite "Grupo mostra 'Gina caiu' em 0:10" (ver `HOST_STALE_AFTER_MS`
 * do hostBridge). Numa mesa de 7 são 3,5 mensagens minúsculas por segundo.
 */
export const PING_INTERVAL_MS = 2_000
/**
 * Sem NADA do host há isto (nem pong, nem snapshot), o socket conta como morto
 * mesmo sem `close`: o Wi-Fi que some sem FIN deixa o navegador achando que
 * está tudo aberto por minutos. Dois pings e meio de folga; e abaixo do prazo
 * do host (6 s), para o jogador já estar voltando quando o mestre souber.
 */
export const SILENCE_DEAD_AFTER_MS = 5_000
/**
 * A tela acendeu e o host está mudo há mais que `SILENCE_DEAD_AFTER_MS`: um
 * ping sai na hora e, sem resposta nisto, a volta começa sem esperar a espera
 * crescente. Não derruba direto porque o silêncio pode ser só do timer da aba
 * oculta (Chrome e Edge rodam o ping 1 vez por minuto depois de 5 min em
 * segundo plano) com a conexão viva; na LAN o pong volta em milissegundos.
 */
export const WAKE_PROBE_MS = 800
/**
 * O tique do ping que chega isto depois do anterior (o dobro do intervalo)
 * veio de uma PÁGINA PRESA (o motor de um minigame ligando), não de um host
 * mudo: com a página livre, os tiques chegam de 2 em 2 s e o pong logo atrás.
 * Aí o silêncio é confirmado com o ping curto do `wake`, sem derrubar direto.
 */
export const PING_ATRASADO_MS = 2 * PING_INTERVAL_MS
/** Quanto tempo o aviso da porta ("Chegue mais perto") fica na tela. O "Trancada" fica até o jogador escolher. */
export const DOOR_NOTICE_TTL_MS = 2500
/** Quanto tempo a recusa do movimento ("Parede no caminho") fica na tela: 2-3 s, como a da porta. */
export const MOVE_NOTICE_TTL_MS = 2500
/** O aviso do esbarrão (B6) fica mais: ele traz um número que o jogador precisa ler. */
export const ESBARROU_TTL_MS = 8000
/** "O mestre zerou os caminhos." (B6): curto, como no protótipo aprovado. */
export const CAMINHOS_ZERADOS_TTL_MS = 3500

/** O aviso quando o host parou a ficha antes da prévia: a regra do usuário de 27/10, texto aprovado em 28/10. */
export function textoDoEsbarrao(andou: number, pediu: number): string {
  return andou === 0
    ? 'Uma parede que você não via barrou o caminho. A ficha não saiu do lugar.'
    : `Uma parede que você não via barrou o caminho. A ficha andou ${textoBlocos(andou)}, não ${pediu}.`
}
/** Por que a ficha parou em outro lugar que não o pedido, em uma linha curta (pouso aceito, não recusa). */
export const MOVE_NOTICE_TEXT: Record<TokenMoveLanding, string> = {
  nearest_floor: 'O chão sumiu debaixo da ficha: ela foi para o chão mais perto',
}
/** VEÍCULO: por que o "Subir" não valeu, em uma linha curta. O resto das recusas (trava, vez) reusa a frase do passo. */
export type VehicleNotice = 'veiculo_cheio' | 'veiculo_longe'
export const VEHICLE_NOTICE_TEXT: Record<VehicleNotice, string> = {
  veiculo_cheio: 'Veículo cheio',
  veiculo_longe: 'Chegue mais perto do veículo',
}
/**
 * O que o aviso do rodapé (`moveNotice`) pode dizer. CLICAR PARA ANDAR: as
 * recusas do trecho marcado (`MotivoDaCaminhada`) e o clique que nem saiu
 * (`AvisoDoClique`: chave desligada, caminho desconhecido, cercado, destino fora do Chão ou dentro de um objeto).
 */
export type MoveNoticeReason = TokenMoveRejection | TokenMoveLanding | VehicleNotice | MotivoDaCaminhada | AvisoDoClique | AvisoDaLava
/**
 * LAVA (15/11/2026): a recusa `agua` do host quando a água do caminho, entre as
 * que ele vê, é lava (`aguaDoRecorteQueBarra`). Só desta tela: o protocolo não
 * mudou, o host segue mandando `agua`.
 */
export type AvisoDaLava = 'lava'
const MOVE_REJECTIONS: readonly (TokenMoveRejection | MotivoDaCaminhada)[] = [
  'unknown_token',
  'not_owner',
  'locked',
  'congelado',
  'outside_map',
  'wall',
  'outside_floor',
  'occupied',
  'a_bordo',
  'objeto',
  'agua',
  'abismo',
  'caminhada_desligada',
  'nevoa',
]

function isMoveRejection(value: unknown): value is TokenMoveRejection | MotivoDaCaminhada {
  return MOVE_REJECTIONS.some((reason) => reason === value)
}
/** Quanto tempo o aviso do pedido da porta ("Pedido enviado", "O mestre abriu") fica na tela. */
export const DOOR_REQUEST_NOTICE_TTL_MS = 4000
/** Quanto tempo a recusa do pedido de esconder-se fica na tela: o mesmo do pedido da porta. */
export const HIDE_NOTICE_TTL_MS = DOOR_REQUEST_NOTICE_TTL_MS
/** Quanto tempo o aviso do item ("está com você", "O mestre disse não") fica na tela. */
export const ITEM_NOTICE_TTL_MS = 4000
/** LOJA: quanto a resposta ao "Quero" ("está com você", "O mestre não vendeu") fica na tela. O enviado fica até a resposta. */
export const COMPRA_NOTICE_TTL_MS = ITEM_NOTICE_TTL_MS
/** MOEDAS E TROCA: quanto o "Troca feita" (ou recusada, desfeita) fica no cartão antes de sumir. */
export const TRADE_CLOSED_TTL_MS = 5000
/** Quanto tempo o aviso da alavanca ("Você puxou a alavanca") fica na tela: recado curto, como o da porta. */
export const LEVER_NOTICE_TTL_MS = DOOR_NOTICE_TTL_MS
/** Quanto tempo o aviso do teste secreto ("Resultado enviado ao mestre") fica na tela. Curto como o da porta. */
export const SECRET_CHECK_NOTICE_TTL_MS = 2500
export type SecretCheckNoticeKind = 'sent' | 'closed'
/** Quanto tempo a recusa do mestre ("não deixou passar agora") fica na tela. Mais que a porta. */
export const TRAVEL_NOTICE_TTL_MS = 4000
/** A recusa com motivo ("O mestre não deixou: o portão fecha à noite") é uma frase para ler: fica mais. */
export const TRAVEL_DENIED_WITH_REASON_TTL_MS = 8000
/** Quanto tempo "O mestre viu" e "Espere um instante" ficam no lugar da mão. */
export const CALL_NOTICE_TTL_MS = 4000
/**
 * "A passagem que você marcou abriu" espera mais que uma recusa: quem pediu o
 * aviso estava fazendo outra coisa, e o aviso existe para chamar a atenção dele.
 */
export const PASSAGE_OPENED_NOTICE_TTL_MS = 12_000
/**
 * "Você chegou" é mudança de lugar: sai quando o jogador mexe a própria ficha
 * (aí já viu onde está, mesma regra da reunião) ou depois deste teto. Era
 * 4 s, igual à recusa, e não bastava com a mesa cheia: no "Deixar todos" da
 * caixa de pedidos vários chegam juntos, e medido na jornada da caixa o aviso
 * de Carla sumia antes de alguém olhar a tela dela — com 8 s e com 20 s
 * também. O teto é o mesmo da reunião: quem sai é o gesto do jogador.
 */
export const ARRIVAL_NOTICE_TTL_MS = 60_000
/**
 * Pausa entre confirmar a passagem LIVRE e o pedido sair: o tempo de o cartão
 * fechar e o "Passando…" aparecer antes de a cena trocar. Curta de propósito —
 * é uma batida, não uma espera.
 */
export const FREE_PASSAGE_BEAT_MS = 450
/** Folga sobre o que falta dos limites do pedido de passagem: o host mede na chegada, não no envio. */
export const TRAVEL_PACE_MARGIN_MS = 250
/**
 * "O mestre levou você para outro lugar": quem foi LEVADO não esperava nada e
 * pode estar olhando a mesa quando o mapa troca. Mesmo teto e mesma saída
 * (mexer a ficha) do "Você chegou" e da reunião.
 */
export const MOVED_NOTICE_TTL_MS = 60_000
/**
 * "O mestre reuniu o grupo" espera o jogador: a reunião costuma vir depois de
 * uma pausa da mesa, com o jogador olhando para longe da tela. Some quando
 * ele mexe a própria ficha (aí já viu onde está) ou depois de um minuto.
 */
export const GATHERED_NOTICE_TTL_MS = 60_000

/**
 * O aviso da troca de cena pelo `by` que o host mandou: pediu e passou
 * ("Você chegou"), o mestre levou, o mestre reuniu o grupo, ou foi a bordo do
 * veículo que outro jogador dirigiu. Valor que ele não conhece (host de versão
 * futura) é a chegada de sempre.
 */
export function travelPhaseOfSceneChange(by: unknown): 'arrived' | 'moved' | 'gathered' | 'rode' {
  if (by === 'gather') return 'gathered'
  if (by === 'master') return 'moved'
  if (by === 'veiculo') return 'rode'
  return 'arrived'
}
/**
 * Espera da reconexão automática: dobra a cada tentativa que falha, de 1 s
 * até este teto. Trinta segundos é o mais longo que um celular esperaria sem
 * a pessoa achar que o app desistiu — e a rede que volta (`online`) ou a tela
 * que acende (`visibilitychange`) cortam a espera pelo `wake`.
 */
export const RECONNECT_MAX_DELAY_MS = 30_000
const RECONNECT_FIRST_DELAY_MS = 1_000
/** Fase 8: quanto o "Usar" fora da batalha espera o `item.usar.result` antes de desistir. */
const USAR_ITEM_ESPERA_MS = 8_000
/** Depois disto fora, a tela oferece "Reconectar" (as tentativas sozinhas continuam). */
export const MANUAL_RECONNECT_AFTER_MS = 30_000
/**
 * Tentativa que nem abre nem fecha (Wi-Fi trocando de rede, rota que some)
 * é abandonada depois disto: sem o prazo, ela prenderia a reconexão para sempre.
 */
export const RECONNECT_ATTEMPT_TIMEOUT_MS = 8_000
/** Quanto tempo a resposta do mestre ao pedido de ação ("O mestre aceitou: Empurrar Severa") fica na tela. */
export const TOKEN_ACTION_NOTICE_TTL_MS = 5000
/**
 * "Bia chegou" / "O prazo acabou": quem espera costuma estar olhando a mesa, e
 * não a tela — mesmo teto do "Você chegou". Some antes se ele fechar.
 */
export const WAIT_ENDED_NOTICE_TTL_MS = 60_000
/**
 * Quanto tempo o caminho que um colega mostrou fica no mapa sem ser
 * dispensado: o bastante para ir andando por ele, e não para sempre.
 */
export const SHARED_ROUTE_TTL_MS = 120_000
/** O que o caminho da régua deixa na tela: lista de colegas, resultado do envio e o caminho recebido. */
const NO_ROUTE: Pick<PlayerState, 'routePeers' | 'routeShow' | 'sharedRoute'> = { routePeers: undefined, routeShow: undefined, sharedRoute: undefined }
/** Quanto tempo a recusa do espiar ("Não dá para espiar daqui") fica na tela: curta, como a da porta. */
export const PEEK_NOTICE_TTL_MS = 2500
/**
 * Quanto o "Olhando…" espera a resposta do host. Na LAN ela vem em milissegundos;
 * passado isto, o pedido se perdeu e o botão volta, em vez de travar até trocar de cena.
 */
export const PEEK_WAIT_TIMEOUT_MS = 8000
const SOCKET_OPEN = 1
/** Mede o tamanho em bytes do que vai pelo socket (o servidor conta bytes, não caracteres). */
const utf8 = new TextEncoder()
const CONNECTION_LOST = 'connection_lost'

/** Espera antes da tentativa `attempt` (1 = a primeira depois da queda). */
export function reconnectDelayMs(attempt: number): number {
  const exponent = Math.max(0, attempt - 1)
  return Math.min(RECONNECT_MAX_DELAY_MS, RECONNECT_FIRST_DELAY_MS * 2 ** exponent)
}

/**
 * Pausa entre um trecho aceito e o próximo do "Andar até aqui": o tempo do
 * deslize da ficha, para a esquina aparecer na tela antes da curva.
 */
export const WALK_LEG_PAUSE_MS = TOKEN_GLIDE_MS

/** Caminhada em curso: os trechos que faltam e o pedido que espera o host. */
interface Walk {
  tokenId: string
  /** Onde ela termina (a marca na tela): o fim do último trecho. */
  destino: { x: number; y: number }
  legs: { x: number; y: number }[]
  /** Trecho enviado e ainda sem resposta; `null` entre trechos. */
  reqId: string | null
  timer: ReturnType<typeof setTimeout> | null
  /** Última esquina que o host aceitou; `null` até o primeiro aceite. */
  at: { x: number; y: number } | null
}

interface PendingMove {
  tokenId: string
  x: number
  y: number
  prevX: number
  prevY: number
  /** MODO BATALHA: os blocos que a prévia contou com as paredes que ele conhece; o host pode parar antes. */
  previstos?: number
}

/**
 * A última tela que o MESTRE mandou, sem nada otimista por cima (movimento
 * pendente, nome ou foto ainda sem resposta). É a base do próximo `patch`, e
 * é para ela que a tela volta quando o mestre não confirma.
 */
interface ReceivedView {
  rev: number
  map: MapData
  vision: RegionPoint[][]
  explored: Exploration | undefined
  /** O explorado como veio no fio: base dos trechos do próximo `patch` (`exploredEdits`). */
  exploredWire: ExploredWire | undefined
  ownTokens: string[]
  concealed: RegionPoint[][]
  /** TERRENO ALTO como chegou (já lido): base do `alto` do próximo `patch`. */
  alto: TerrenoAlto | undefined
}

interface StoredResume {
  code: string
  token: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isPointList(value: unknown): value is RegionPoint[] {
  return Array.isArray(value) && value.every((p) => isRecord(p) && isFiniteNumber(p.x) && isFiniteNumber(p.y))
}

function isVision(value: unknown): value is RegionPoint[][] {
  return Array.isArray(value) && value.every(isPointList)
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

/** Ficha no formato que a tela desenha: id e posição (a mesma conferência de `isMapShape`). */
function ehListaDeFichas(value: unknown): value is Token[] {
  return Array.isArray(value) && value.every((t) => isRecord(t) && typeof t.id === 'string' && isFiniteNumber(t.x) && isFiniteNumber(t.y))
}

/**
 * TERRENO ALTO (`snapshot.alto`): o piso de baixo (mapa, visão, zonas e
 * altura) e as fichas do piso de cima. Cada parte ausente é tolerada; parte
 * presente e torta devolve `null` (a mensagem cai, como a de qualquer campo).
 */
function lerTerrenoAlto(value: unknown): TerrenoAlto | null {
  if (!isRecord(value)) return null
  const { abaixo, acima } = value
  if (acima !== undefined && !ehListaDeFichas(acima)) return null
  if (abaixo === undefined) return acima === undefined ? {} : { acima }
  if (!isRecord(abaixo) || !isMapShape(abaixo.map) || !isVision(abaixo.vision) || !isVision(abaixo.concealed) || !ehAlturaDoPiso(abaixo.altura)) return null
  // TEMA DO AMBIENTE: a tinta do piso de baixo, só quando é outra que a dele. Presente e torta: a mensagem cai.
  const luz = abaixo.luz === undefined ? undefined : lerLuzDoJogador(abaixo.luz)
  if (luz === null) return null
  const vistaDeBaixo = { map: comCamadasDoJogadorLidas(abaixo.map), vision: abaixo.vision, concealed: abaixo.concealed, altura: abaixo.altura, ...(luz === undefined ? {} : { luz }) }
  return acima === undefined ? { abaixo: vistaDeBaixo } : { abaixo: vistaDeBaixo, acima }
}

/** Teto da lista de olhares aceita do host: um por ficha dele, muito acima de qualquer mesa. */
const OLHARES_MAX = 64

/**
 * QUEDA DO ALCANCE (peça D das sombras): os olhares das fichas dele
 * (`snapshot.olhares`), conferidos contra a visão que veio junto. Ausente,
 * vazio ou torto = `undefined`: a tela fica sem a queda, como era antes, e
 * nada pede a tela de novo (o resto da mensagem vale).
 */
function lerOlhares(valor: unknown, aneisNaVisao: number): OlharDaVisao[] | undefined {
  if (!Array.isArray(valor) || valor.length === 0 || valor.length > OLHARES_MAX) return undefined
  const olhares: OlharDaVisao[] = []
  for (const item of valor) {
    if (!isRecord(item)) return undefined
    const { x, y, raio, aneis } = item
    if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(raio) || raio <= 0 || !Array.isArray(aneis)) return undefined
    const indices: number[] = []
    for (const i of aneis) {
      if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= aneisNaVisao) return undefined
      indices.push(i)
    }
    olhares.push({ x, y, raio, aneis: indices })
  }
  return olhares
}

/** Teto das ondas aceitas do host: muito acima de qualquer mesa. */
const ONDAS_MAX = 200

/**
 * CEGUEIRA: as ondas do recorte (`snapshot.ondas`), só x/y. Ausente, vazio ou
 * torto = `undefined`: a tela fica sem onda e o resto da mensagem vale.
 */
function lerOndas(valor: unknown): RegionPoint[] | undefined {
  if (!Array.isArray(valor) || valor.length === 0 || valor.length > ONDAS_MAX) return undefined
  const ondas: RegionPoint[] = []
  for (const item of valor) {
    if (!isRecord(item) || !isFiniteNumber(item.x) || !isFiniteNumber(item.y)) return undefined
    ondas.push({ x: item.x, y: item.y })
  }
  return ondas
}

/** Nome de cena que o selo pode mostrar: texto não vazio, no teto do mestre. */
function isSceneName(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= SCENE_PUBLIC_NAME_MAX_LENGTH
}

function isRoofPeek(value: unknown): value is RoofPeek {
  return isRecord(value) && isStringList(value.roofIds) && isVision(value.vision)
}

/**
 * Checagem estrutural rasa do mapa: vem do mestre (fonte confiável), então só
 * garante os campos que o render e o move otimista tocam — não revalida o
 * MapData inteiro.
 */
function isMapShape(value: unknown): value is MapData {
  if (!isRecord(value)) return false
  const { width, height, grid, tokens, floor, lines, markers, floorStyle, hiddenLayers } = value
  return (
    isFiniteNumber(width) &&
    isFiniteNumber(height) &&
    isFiniteNumber(grid) &&
    Array.isArray(tokens) &&
    tokens.every((t) => isRecord(t) && typeof t.id === 'string' && isFiniteNumber(t.x) && isFiniteNumber(t.y)) &&
    Array.isArray(floor) &&
    Array.isArray(lines) &&
    Array.isArray(markers) &&
    isRecord(floorStyle) &&
    Array.isArray(hiddenLayers)
  )
}

/**
 * Quantos outros andares um snapshot pode trazer. O host guarda memória de
 * poucas cenas por jogador (`MAX_SCENE_MEMORIES_PER_PLAYER`); o teto aqui é
 * folga, não regra de jogo.
 */
const MAX_FLOORS = 16

/** Rótulo como o host manda: já limpo (`cleanFloorLabel` devolve ele mesmo). */
function isFloorLabel(value: unknown): value is string {
  return typeof value === 'string' && cleanFloorLabel(value) === value
}

function parseFloorMemory(value: unknown): PlayerFloorMemory | null {
  if (!isRecord(value)) return null
  const { rotulo, map, explored, concealed } = value
  if (!isFloorLabel(rotulo) || !isMapShape(map) || !isVision(concealed)) return null
  const decoded = decodeExploration(explored)
  // CAMADAS: o andar vira um `PlayerView` inteiro (`player/main.tsx`), então o
  // campo passa pela mesma leitura tolerante do snapshot (torto = padrão).
  return decoded === null ? null : { rotulo, map: comCamadasDoJogadorLidas(map), explored: decoded, concealed }
}

/**
 * MAPA POR ANDARES: `snapshot.andares` validado. `null` = malformado (a
 * mensagem inteira cai, como nos outros campos aditivos): rótulo que não é
 * rótulo de andar, andar repetido ou igual ao atual, mapa ou memória tortos.
 */
function parseFloors(value: unknown): PlayerFloors | null {
  if (!isRecord(value)) return null
  const { atual, outros } = value
  if (!isFloorLabel(atual) || !Array.isArray(outros) || outros.length > MAX_FLOORS) return null
  const parsed: PlayerFloorMemory[] = []
  for (const raw of outros) {
    const floor = parseFloorMemory(raw)
    if (floor === null || floor.rotulo === atual || parsed.some((f) => f.rotulo === floor.rotulo)) return null
    parsed.push(floor)
  }
  return { atual, outros: parsed }
}

function isTokenChange(value: unknown): value is TokenChange {
  if (!isRecord(value) || typeof value.id !== 'string') return false
  if ('token' in value) return isRecord(value.token) && value.token.id === value.id && isFiniteNumber(value.token.x) && isFiniteNumber(value.token.y)
  return isRecord(value.set)
}

/**
 * Checagem estrutural rasa do `patch` do mapa, no mesmo critério de
 * `isMapShape`: o mestre é a fonte. O mapa que sai da aplicação passa por
 * `isMapShape` de novo antes de ir para a tela.
 */
function isItemListPatch(value: unknown): value is ItemListPatch {
  if (!isRecord(value) || !Array.isArray(value.change) || !value.change.every((item) => isRecord(item) && typeof item.id === 'string')) return false
  return isStringList(value.remove) && (value.order === undefined || isStringList(value.order))
}

function isStringEditList(value: unknown): boolean {
  return Array.isArray(value) && value.every((e) => Array.isArray(e) && e.length === 3 && isFiniteNumber(e[0]) && isFiniteNumber(e[1]) && typeof e[2] === 'string')
}

function isExploredEdits(value: unknown): value is ExploredEdits {
  return isRecord(value) && isStringEditList(value.bits) && isStringEditList(value.rings) && (value.ringsFar === undefined || isStringEditList(value.ringsFar))
}

function isTokenListPatch(value: unknown): value is TokenListPatch {
  if (!isRecord(value) || !Array.isArray(value.change) || !value.change.every(isTokenChange)) return false
  return isStringList(value.remove) && (value.order === undefined || isStringList(value.order))
}

function isMapPatchShape(value: unknown): value is MapPatch {
  if (!isRecord(value) || !isRecord(value.set)) return false
  const { tokens, items } = value
  if (items !== undefined && (!isRecord(items) || !Object.values(items).every(isItemListPatch))) return false
  return tokens === undefined || isTokenListPatch(tokens)
}

/**
 * TERRENO ALTO no `patch` (`PatchDoAlto`): conferido no mesmo critério raso do
 * patch do mapa e aplicado em cima do que chegou antes. O mapa de baixo que
 * sai da aplicação passa por `isMapShape` e pela leitura das camadas, como o
 * do snapshot (`lerTerrenoAlto`). `null` = torto ou de outra tela.
 */
function aplicarPatchDoAlto(antes: TerrenoAlto | undefined, value: unknown): TerrenoAlto | undefined | null {
  if (!isRecord(value)) return null
  const { inteiro, mapaDeBaixo, visaoDeBaixo, ocultoDeBaixo, altura, acima } = value
  if (inteiro !== undefined) {
    const lido = lerTerrenoAlto(inteiro)
    return lido === null ? null : applyAltoPatch(antes, { inteiro: lido })
  }
  if (mapaDeBaixo !== undefined && !isMapPatchShape(mapaDeBaixo)) return null
  if ((visaoDeBaixo !== undefined && !isVision(visaoDeBaixo)) || (ocultoDeBaixo !== undefined && !isVision(ocultoDeBaixo))) return null
  if ((altura !== undefined && !ehAlturaDoPiso(altura)) || (acima !== undefined && !isTokenListPatch(acima))) return null
  const patch: PatchDoAlto = { mapaDeBaixo, visaoDeBaixo, ocultoDeBaixo, altura, acima }
  const depois = applyAltoPatch(antes, patch)
  if (depois === null || depois === undefined) return depois
  if (depois.acima !== undefined && !ehListaDeFichas(depois.acima)) return null
  if (depois.abaixo === undefined || mapaDeBaixo === undefined) return depois
  if (!isMapShape(depois.abaixo.map)) return null
  const map = comCamadasDoJogadorLidas(depois.abaixo.map)
  return map === depois.abaixo.map ? depois : { ...depois, abaixo: { ...depois.abaixo, map } }
}

function readResume(storage: StorageLike | null, code: string): string | undefined {
  if (!storage) return undefined
  try {
    const raw = storage.getItem(RESUME_STORAGE_KEY)
    if (!raw) return undefined
    const parsed: unknown = JSON.parse(raw)
    if (isRecord(parsed) && parsed.code === code && typeof parsed.token === 'string') return parsed.token
  } catch {
    // Storage bloqueado ou conteúdo corrompido: entra sem resume.
  }
  return undefined
}

function writeResume(storage: StorageLike | null, value: StoredResume | null): void {
  if (!storage) return
  try {
    if (value) storage.setItem(RESUME_STORAGE_KEY, JSON.stringify(value))
    else storage.removeItem(RESUME_STORAGE_KEY)
  } catch {
    // Storage indisponível: resume só não sobrevive ao reload.
  }
}

/**
 * Há recado que o jogador não viu? O que está num cartão aberto (o do recado
 * ou o "Enquanto você esteve fora") não conta: ele está lendo. É o que acende
 * o ponto no Painel e na aba Caderno.
 */
export function hasUnreadNotes(state: PlayerState): boolean {
  const onCard = new Set((state.awayNotes ?? []).map((entry) => entry.id))
  if (state.note !== undefined) onCard.add(state.note.id)
  return (state.unreadNotes ?? []).some((id) => !onCard.has(id))
}

/** Há menção a ele no chat que ainda não viu? Acende o ponto na aba Chat e no Painel. */
export function hasChatMention(state: PlayerState): boolean {
  const unread = state.chatUnread
  return unread !== undefined && (unread.cena.length > 0 || unread.global.length > 0)
}

/** CHAT: as conversas, só para quem joga (com ficha). Quem aguarda o mestre não tem chat: a aba nem aparece. */
export function chatOf(state: PlayerState): ChatLog | undefined {
  return state.status === 'playing' ? state.chat : undefined
}

/** `extra` no fim de `list`, sem repetir id; passou de `max`, saem os mais antigos. */
function appendNotes(list: NoteEntry[], extra: NoteEntry[], max: number): NoteEntry[] {
  const known = new Set(list.map((entry) => entry.id))
  return [...list, ...extra.filter((entry) => !known.has(entry.id))].slice(-max)
}

/** Os ids de recado novo, sem repetir, no mesmo teto do caderno. */
function appendIds(list: string[], extra: string[]): string[] {
  const known = new Set(list)
  return [...list, ...extra.filter((id) => !known.has(id))].slice(-NOTEBOOK_MAX_NOTES)
}

/** Mesma regra do mestre: a tocha presa na ficha anda junto (`lib/lightAttachment.ts`). */
function withTokenAt(map: MapData, tokenId: string, x: number, y: number): MapData {
  return moveTokenCarryingLights(map, tokenId, x, y)
}

function withTokenPatch(map: MapData, tokenId: string, patch: Partial<Token>): MapData {
  return { ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? { ...t, ...patch } : t)) }
}

/**
 * TRANSIÇÃO ESPECIAL: o mais que a cena da travessia espera pelo snapshot do
 * mapa novo antes de tocar. Rede que não entrega o mapa nesse tempo não segura
 * a cena: ela toca, e o mapa monta quando chegar.
 */
export const ESPERA_DO_MAPA_DA_TRANSICAO_MAX_MS = 2500

export function createPlayerConnection(options: PlayerConnectionOptions): PlayerConnection {
  const { url, code, name, createSocket } = options
  const isTable = options.role === 'table'
  // A tela da mesa não tem sessão de jogador para retomar: sem storage, ela
  // nunca lê o resume de quem jogava nesta aba nem grava um por cima dele.
  const storage = isTable ? null : options.storage
  /** CONTAS: o PIN da primeira entrada, só até o mestre aceitar — volta de queda não o manda de novo. */
  let pendingPin = options.conta === undefined || options.conta === 'aparelho' || 'bilhete' in options.conta ? null : options.conta
  /** ENTRAR PELO LOBBY: o bilhete, só até o mestre aceitar — usado uma vez, não vale na volta de queda. */
  let pendingBilhete = typeof options.conta === 'object' && 'bilhete' in options.conta ? options.conta.bilhete : null
  const peloBilhete = pendingBilhete !== null
  const listeners = new Set<() => void>()
  /** SONS AO VIVO: quem ouve os `som.*` do mestre (a F5 toca). */
  const ouvintesDosSons = new Set<(msg: SomHostMessage) => void>()
  /**
   * SONS AO VIVO: os loops vivos, por instância (no máximo `MAX_LOOPS`, como o
   * motor). O mestre conta o `som.tocar` como entregue e não reenvia: quem
   * assinar `ouvirSons` depois (a F5 que monta a tela, ou remonta) recebe daqui,
   * no ponto de agora. Efeito curto é evento: não se guarda.
   */
  const loopsVivos = new Map<string, { msg: SomTocarMessage; recebidoEm: number }>()
  /**
   * SONS AO VIVO (F5): a chave que o servidor da sala deu a ESTE socket no
   * primeiro frame (`midia.chave`), a prova da conexão em `/sons/<id>`. Fora do
   * estado de propósito (a tela lê o estado, e um log poderia imprimi-lo); some
   * com o socket e nos fins de sessão. Nunca vai para log, aviso nem `som.falhou`.
   */
  let chaveDaMidia: string | null = null
  /** CUTSCENE EM VÍDEO: a baixa do vídeo em curso nesta tela (uma por vez). */
  let baixaDoVideo: BaixaDoVideo | null = null
  const pending = new Map<string, PendingMove>()
  /**
   * CHAT com mestre antigo: `reqId` do envio que estava no ar quando chegou um
   * `invalid_message` junto com outro pedido. O erro podia ser de qualquer um
   * dos dois; quem decide é `failChatLeftAlone`. `null` = nada esperando.
   */
  let chatInvalidReqId: string | null = null
  let walk: Walk | null = null
  let state: PlayerState = { status: 'connecting', rev: -1, sceneEpoch: 0 }
  // A última tela do mestre, sem o otimista (ver `ReceivedView`); `null` = nenhuma.
  let received: ReceivedView | null = null
  let lastResyncAt = Number.NEGATIVE_INFINITY
  /** TELA RECUSADA: a última vez que esta tela disse ao mestre que descartou um snapshot (`VIEW_REJECTED_MIN_INTERVAL_MS`). */
  let lastViewRejectedAt = Number.NEGATIVE_INFINITY
  /**
   * VOLTO JÁ: o jogador apertou "Voltar" com o socket caído. A retomada chega
   * com o host ainda o vendo fora (`away: true`); este é o sinal de pedir a
   * volta em vez de mostrar a tela de ausente de novo.
   */
  let wantsBack = false
  /**
   * CHAT: as marcas de antes do último `welcome`, por canal. A conexão nova
   * começa as listas vazias e o host só manda a história que tem linha: a
   * marca volta com a primeira história do canal dela, se a mensagem estiver
   * lá, e morre com ela se não estiver.
   */
  let chatUnreadBeforeWelcome: ChatUnread = NO_CHAT_UNREAD
  let socket: SocketLike | null = null
  let pingTimer: ReturnType<typeof setInterval> | null = null
  const isHidden = options.isHidden ?? (() => false)
  /** Quando chegou a última mensagem do host no socket atual (relógio do aparelho). */
  let lastHeardAt = 0
  /**
   * Desde quando a aba está de novo à vista e o silêncio volta a contar. O que
   * se passou com a aba oculta não prova nada: o timer do ping estava preso.
   */
  let watchingSince = 0
  /** Confirmação de vida depois de a tela acender (`WAKE_PROBE_MS`). */
  let wakeProbeTimer: ReturnType<typeof setTimeout> | null = null
  /** Quando o timer do ping rodou pela última vez: atrasado demais = a página travou (`PING_ATRASADO_MS`). */
  let ultimoTiqueDoPing = 0
  /** Um minigame Godot está ligando o motor nesta página (`motorCarregando`): o ping sai como `away`. */
  let motorLigando = false
  let nextReqId = 1
  const signalTimers = new Map<string, ReturnType<typeof setTimeout>>()
  let nextSignalId = 1

  function clearSignalTimers(): void {
    for (const timer of signalTimers.values()) clearTimeout(timer)
    signalTimers.clear()
  }

  function addSignal(x: number, y: number, from: string, color: string, unheard: boolean): void {
    const id = `s${nextSignalId++}`
    const current = state.signals ?? []
    // Acima do teto sai o mais antigo; o timer dele vira no-op ao não achar o id.
    const kept = current.length >= MAX_ACTIVE_SIGNALS ? current.slice(current.length - MAX_ACTIVE_SIGNALS + 1) : current
    const mark: SignalMark = { id, x, y, name: from, color, createdAt: Date.now() }
    if (unheard) mark.unheard = true
    setState({ signals: [...kept, mark] })
    signalTimers.set(
      id,
      setTimeout(() => {
        signalTimers.delete(id)
        setState({ signals: (state.signals ?? []).filter((s) => s.id !== id) })
      }, SIGNAL_TTL_MS),
    )
  }

  // Aviso da porta e aviso do movimento dividem o mesmo lugar na tela e o
  // mesmo relógio: um novo toma o lugar do outro, nunca aparecem sobrepostos.
  let doorNoticeTimer: ReturnType<typeof setTimeout> | null = null
  let nextNoticeId = 1
  // Fase 8: os "Usar" esperando o `item.usar.result`, pelo reqId.
  const usosPendentes = new Map<string, (motivo: string | null) => void>()
  // E5a: os pedidos da mochila (equipar, recarregar, dar, largar) esperando o `mochila.resultado`, pelo reqId.
  const pedidosDaMochila = new Map<string, (motivo: string | null) => void>()
  // N1 da troca com NPC: o pedido ao NPC à espera da PRIMEIRA resposta do host (`aguarda` ou `invalido`).
  const pedidosDaTroca = new Map<string, (motivo: string | null) => void>()
  // Ficou da F3 dos itens: o "Dar a…"/"Pagar a…" já reenviado depois de um `dar.devagar`, pelo pedido, com a hora do reenvio.
  const reenviosDoDar = new Map<string, number>()

  /**
   * O host leu o pedido cedo demais (`protocoloDoDevagar.ts`). Na 1ª vez, o mesmo pedido volta sozinho,
   * passado o que falta: a jogadora não lê nada. Se o reenvio também voltar devagar, aí ela lê o motivo.
   */
  function receberDarDevagar({ pedido, esperarMs }: DarDevagarMessage): void {
    const chave = JSON.stringify(pedido)
    const agora = Date.now()
    for (const [outra, quando] of reenviosDoDar) if (agora - quando > REENVIO_DO_DAR_VALE_MS) reenviosDoDar.delete(outra)
    if (reenviosDoDar.delete(chave)) {
      showItemNotice({ id: nextNoticeId++, phase: pedido.type === 'item.give' ? 'give_rejected' : 'coins_rejected', reason: 'devagar' })
      return
    }
    setTimeout(() => {
      if (state.status !== 'playing') return
      reenviosDoDar.set(chave, Date.now())
      send(pedido)
    }, esperarMs + FOLGA_DO_REENVIO_MS)
  }

  /** A ficha está na tela e não é dele nem de um colega (`partyTokens`, que o host sempre manda): um NPC do mestre. */
  function ehNpcNaTela(tokenId: string): boolean {
    if ((state.ownTokens ?? []).includes(tokenId) || (state.partyTokens ?? []).includes(tokenId)) return false
    return (state.map?.tokens ?? []).some((t) => t.id === tokenId)
  }

  /** Manda o pedido ao NPC; resolve com `null` quando ele chega à Caixa do mestre, ou com o porquê da recusa do host. */
  function pedirAoNpc(pedido: PedidoDeTroca): Promise<string | null> {
    const reqId = `t${nextReqId++}`
    if (!send({ ...pedido, reqId })) return Promise.resolve('Sem conexão com o mestre')
    return new Promise((resolve) => {
      pedidosDaTroca.set(reqId, resolve)
      setTimeout(() => {
        if (pedidosDaTroca.delete(reqId)) resolve('O mestre não respondeu: tente de novo')
      }, PEDIDO_DA_MOCHILA_ESPERA_MS)
    })
  }
  /** PUZZLES: o puzzle de onde ele acabou de sair; a vista dele que ainda estava a caminho não reabre a tela. */
  let puzzleQueSaiu: string | null = null
  /** PESCA: `performance.now()` do último `pesca.vivo` que saiu (no máximo 4 por segundo). */
  let ultimoVivoDaPesca = Number.NEGATIVE_INFINITY
  /** TIRO: `performance.now()` do último `tiro.vivo` que saiu (no máximo 4 por segundo). */
  let ultimoVivoDoTiro = Number.NEGATIVE_INFINITY
  /** FOGO: quem ouve as entradas dos colegas (a tela do jogo aberta). */
  const ouvintesDoFogo = new Set<(msg: FogoParaOJogo) => void>()
  /** ALAVANCA: quem ouve a ponte de cada instante (a tela da alavanca aberta). */
  const ouvintesDaAlavanca = new Set<(msg: AlavancaVivoMessage) => void>()
  let mapSharedTimer: ReturnType<typeof setTimeout> | null = null

  function clearMapSharedTimer(): void {
    if (mapSharedTimer !== null) clearTimeout(mapSharedTimer)
    mapSharedTimer = null
  }

  /** "Ana mostrou o próprio mapa a você" (ou, com `null`, o mapa de papel do mestre): fica alguns segundos e sai sozinho. */
  function showMapShared(from: string | null): void {
    clearMapSharedTimer()
    setState({ mapShared: { id: nextNoticeId++, from } })
    mapSharedTimer = setTimeout(() => {
      mapSharedTimer = null
      setState({ mapShared: undefined })
    }, MAP_SHARED_NOTICE_TTL_MS)
  }

  /** PASSAR O MAPA: o aviso de quem recebe e a resposta do host a quem mostrou. */
  function handleMapShareMessage(data: unknown): void {
    const msg = parseMapShareMessage(data)
    // Sem mapa na tela, não há onde ler o aviso nem a resposta.
    if (msg === null || state.status !== 'playing') return
    if (msg.type === 'map.shared') {
      showMapShared(msg.from)
      return
    }
    if (msg.type === 'map.given') {
      showMapShared(null)
      return
    }
    if (state.mapShare?.phase !== 'sending' || state.mapShare.to !== msg.to) return
    setState({ mapShare: { to: msg.to, phase: msg.ok ? 'ok' : msg.reason === 'too_soon' ? 'too_soon' : 'failed' } })
  }

  /**
   * O id do mapa em que o jogador estava quando chegou o `scene.changed`, até
   * o snapshot seguinte. `null` = nenhuma chegada à espera. Ver `arrivalFocus`.
   */
  let arrivalFromMapId: string | null = null
  /** A ficha que o `scene.changed` disse que atravessou (só no atalho), até o snapshot seguinte. */
  let arrivalTokenId: string | null = null

  function clearDoorNotice(): void {
    if (doorNoticeTimer !== null) clearTimeout(doorNoticeTimer)
    doorNoticeTimer = null
  }

  /** Recusa do toque. Um aviso de porta por vez (o do pedido sai): os dois ocupam o mesmo lugar da tela. */
  function showDoorNotice(reason: DoorToggleRejection, wallId: string, key?: string): void {
    clearDoorNotice()
    const notice: DoorNotice = { id: nextNoticeId++, reason, wallId }
    if (key !== undefined) notice.key = key
    setState({ doorNotice: notice, doorRequest: undefined })
    // "Trancada" não some sozinho: dele saem os botões do pedido, e o jogador precisa de tempo para escolher.
    if (reason === 'locked') return
    doorNoticeTimer = setTimeout(() => {
      doorNoticeTimer = null
      setState({ doorNotice: undefined, moveNotice: undefined })
    }, DOOR_NOTICE_TTL_MS)
  }

  let moveNoticeTimer: ReturnType<typeof setTimeout> | null = null

  function clearMoveNotice(): void {
    if (moveNoticeTimer !== null) clearTimeout(moveNoticeTimer)
    moveNoticeTimer = null
  }

  /** Recusa do movimento (`TokenMoveRejection`) ou pouso em outro lugar após aceite (`TokenMoveLanding`). */
  let esbarrouTimer: ReturnType<typeof setTimeout> | null = null

  let caminhosZeradosTimer: ReturnType<typeof setTimeout> | null = null

  /** O `zerados` do snapshot subiu na mesma batalha: o mestre zerou os caminhos (decisão 3: só ele zera). */
  function avisoDosCaminhosZerados(antes: CaminhosDaBatalha | undefined, agora: CaminhosDaBatalha | undefined): { id: number } | undefined {
    if (antes === undefined || agora === undefined || agora.zerados <= antes.zerados) return state.caminhosZerados
    if (caminhosZeradosTimer !== null) clearTimeout(caminhosZeradosTimer)
    caminhosZeradosTimer = setTimeout(() => {
      caminhosZeradosTimer = null
      setState({ caminhosZerados: undefined })
    }, CAMINHOS_ZERADOS_TTL_MS)
    return { id: nextNoticeId++ }
  }

  function showEsbarrao(andou: number, pediu: number): void {
    if (esbarrouTimer !== null) clearTimeout(esbarrouTimer)
    setState({ esbarrou: { id: nextNoticeId++, texto: textoDoEsbarrao(andou, pediu) } })
    esbarrouTimer = setTimeout(() => {
      esbarrouTimer = null
      setState({ esbarrou: undefined })
    }, ESBARROU_TTL_MS)
  }

  /** COMPARTILHAR COM O MESTRE: a última medida mandada (JSON) e a que espera a janela de envio. */
  let medidaEnviada: string | null = null
  let medidaEsperando: { medida: MedidaCompartilhada | null } | null = null
  let medidaTimer: ReturnType<typeof setTimeout> | null = null

  function enviarMedida(medida: MedidaCompartilhada | null): void {
    const json = JSON.stringify(medida)
    if (json === medidaEnviada) return
    if (send({ type: 'medida.compartilhar', medida })) medidaEnviada = json
  }

  function armarMedidaTimer(): void {
    medidaTimer = setTimeout(() => {
      medidaTimer = null
      const proxima = medidaEsperando
      medidaEsperando = null
      if (proxima === null) return
      enviarMedida(proxima.medida)
      armarMedidaTimer()
    }, MEDIDA_ENVIO_INTERVALO_MS)
  }

  function showMoveNotice(reason: MoveNoticeReason): void {
    clearMoveNotice()
    setState({ moveNotice: { id: nextNoticeId++, reason } })
    moveNoticeTimer = setTimeout(() => {
      moveNoticeTimer = null
      setState({ moveNotice: undefined })
    }, MOVE_NOTICE_TTL_MS)
  }

  let hazardNoticeTimer: ReturnType<typeof setTimeout> | null = null

  function clearHazardNotice(): void {
    if (hazardNoticeTimer !== null) clearTimeout(hazardNoticeTimer)
    hazardNoticeTimer = null
  }

  /** ZONA DE PERIGO: "Você entrou no fogo!" — some sozinho; outro perigo toma o lugar. */
  function showHazardNotice(kind: HazardKind): void {
    clearHazardNotice()
    setState({ hazardNotice: { id: nextNoticeId++, kind } })
    hazardNoticeTimer = setTimeout(() => {
      hazardNoticeTimer = null
      setState({ hazardNotice: undefined })
    }, HAZARD_NOTICE_TTL_MS)
  }

  let hideTimer: ReturnType<typeof setTimeout> | null = null

  function clearHideTimer(): void {
    if (hideTimer !== null) clearTimeout(hideTimer)
    hideTimer = null
  }

  /** Recusa do pedido de esconder-se: aparece e some sozinha. */
  function showHideRejection(reason: TokenHideRejection): void {
    clearHideTimer()
    setState({ hide: { id: nextNoticeId++, phase: 'rejected', reason } })
    hideTimer = setTimeout(() => {
      hideTimer = null
      setState({ hide: undefined })
    }, HIDE_NOTICE_TTL_MS)
  }

  /** O host esqueceu o pedido (caiu, virou outro jogador, sala fechou): "Aguardando o mestre…" mentiria. */
  function forgetHideWaiting(): Partial<PlayerState> {
    if (state.hide?.phase !== 'waiting') return {}
    clearHideTimer()
    return { hide: undefined }
  }

  function showDoorRequest(phase: DoorRequestPhase): void {
    clearDoorNotice()
    setState({ doorRequest: { id: nextNoticeId++, phase }, doorNotice: undefined })
    doorNoticeTimer = setTimeout(() => {
      doorNoticeTimer = null
      setState({ doorRequest: undefined })
    }, DOOR_REQUEST_NOTICE_TTL_MS)
  }

  let secretCheckNoticeTimer: ReturnType<typeof setTimeout> | null = null
  /**
   * Pedidos de teste secreto que chegaram com outro cartão aberto. O host
   * espera a resposta de cada um, então nenhum pode sumir: o próximo entra
   * quando o da tela fecha. O host já limita quantos testes existem.
   */
  let queuedSecretChecks: Array<{ id: string; label: string }> = []

  function clearSecretCheckNotice(): void {
    if (secretCheckNoticeTimer !== null) clearTimeout(secretCheckNoticeTimer)
    secretCheckNoticeTimer = null
  }

  /** Sem mapa na tela os pedidos em espera saem; o host reenvia o que falta depois do próximo mapa. */
  function dropQueuedSecretChecks(): void {
    queuedSecretChecks = []
  }

  function receiveSecretCheck(check: { id: string; label: string }): void {
    const current = state.secretCheck
    // Reenvio de um pedido que ele já tem (na tela ou na fila) não duplica.
    if (current?.id === check.id || queuedSecretChecks.some((queued) => queued.id === check.id)) return
    if (current === undefined) {
      setState({ secretCheck: check })
      return
    }
    queuedSecretChecks.push(check)
  }

  /** Fecha o cartão do teste secreto e diz por quê; o aviso some sozinho. O próximo da fila, se houver, abre no lugar. */
  function closeSecretCheckCard(kind: SecretCheckNoticeKind): void {
    clearSecretCheckNotice()
    setState({ secretCheck: queuedSecretChecks.shift(), secretCheckNotice: { id: nextNoticeId++, kind } })
    secretCheckNoticeTimer = setTimeout(() => {
      secretCheckNoticeTimer = null
      setState({ secretCheckNotice: undefined })
    }, SECRET_CHECK_NOTICE_TTL_MS)
  }

  let passageOpenedTimer: ReturnType<typeof setTimeout> | null = null

  function clearPassageOpenedTimer(): void {
    if (passageOpenedTimer !== null) clearTimeout(passageOpenedTimer)
    passageOpenedTimer = null
  }

  /** O que era da cena de antes: as marcas de "me avise" e o aviso na tela. */
  const NO_PASSAGE_WATCH: Pick<PlayerState, 'passageWatch' | 'passageOpened'> = { passageWatch: undefined, passageOpened: undefined }

  /**
   * Das passagens marcadas, as que o mapa novo traz ABERTAS: essas viram
   * aviso e saem da lista. Pino que não veio (névoa, o mestre escondeu) fica
   * marcado — ausência no recorte não diz que a porta abriu.
   */
  function passageWatchAfter(map: MapData): Partial<PlayerState> {
    const watched = state.passageWatch ?? []
    if (watched.length === 0) return {}
    const opened = watched.filter((pinId) => {
      const pin = map.pins.find((p) => p.id === pinId)
      return pin !== undefined && passageOf(pin) !== 'trancada'
    })
    if (opened.length === 0) return {}
    clearPassageOpenedTimer()
    passageOpenedTimer = setTimeout(() => {
      passageOpenedTimer = null
      setState({ passageOpened: undefined })
    }, PASSAGE_OPENED_NOTICE_TTL_MS)
    const still = watched.filter((pinId) => !opened.includes(pinId))
    return { passageWatch: still.length === 0 ? undefined : still, passageOpened: { id: nextNoticeId++ } }
  }

  let sharedRouteTimer: ReturnType<typeof setTimeout> | null = null

  function clearSharedRouteTimer(): void {
    if (sharedRouteTimer !== null) clearTimeout(sharedRouteTimer)
    sharedRouteTimer = null
  }

  /**
   * CAMINHO DA RÉGUA. O traço de um colega só aparece com o mapa na tela, e
   * some sozinho depois de `SHARED_ROUTE_TTL_MS`; o resultado do envio só vale
   * para o envio que ainda espera, ao mesmo colega.
   */
  function handleRouteMessage(data: unknown): void {
    if (state.status !== 'playing') return
    const msg = parseRouteMessage(data)
    if (msg === null) return
    if (msg.type === 'route.shown') {
      clearSharedRouteTimer()
      const id = nextNoticeId++
      setState({ sharedRoute: { id, from: msg.from, color: msg.color, points: msg.points } })
      sharedRouteTimer = setTimeout(() => {
        sharedRouteTimer = null
        if (state.sharedRoute?.id === id) setState({ sharedRoute: undefined })
      }, SHARED_ROUTE_TTL_MS)
      return
    }
    if (state.routeShow?.phase !== 'sending' || state.routeShow.to !== msg.to) return
    setState({ routeShow: { to: msg.to, phase: msg.ok ? 'ok' : msg.reason === 'too_soon' ? 'too_soon' : 'failed' } })
  }

  let peekTimer: ReturnType<typeof setTimeout> | null = null

  function clearPeekTimer(): void {
    if (peekTimer !== null) clearTimeout(peekTimer)
    peekTimer = null
  }

  /** Põe `next` na tela e agenda a saída dele em `ms`. */
  function showPeek(next: PeekState, ms: number): void {
    clearPeekTimer()
    setState({ pinPeek: next })
    peekTimer = setTimeout(() => {
      peekTimer = null
      if (state.pinPeek?.id === next.id) setState({ pinPeek: undefined })
    }, ms)
  }

  /** O "Olhando…" não termina bem: aviso curto e o botão de volta. */
  function failPeek(pinId: string): void {
    showPeek({ id: nextNoticeId++, phase: 'rejected', pinId, reason: 'failed' }, PEEK_NOTICE_TTL_MS)
  }

  /** Mostra o recorte ou a recusa e agenda a saída. Só a espiada que ESTE jogador pediu, pelo mesmo pino. */
  function handlePeekMessage(data: Record<string, unknown>): void {
    const waiting = state.pinPeek
    if (state.status !== 'playing' || waiting?.phase !== 'waiting') return
    const msg = parsePeekHostMessage(data)
    if (msg === null) {
      // Resposta ao pedido em curso, mas ilegível (recorte acima dos tetos,
      // forma errada): não fica "Olhando…" para sempre.
      if (data.pinId === waiting.pinId) failPeek(waiting.pinId)
      return
    }
    if (waiting.pinId !== msg.pinId) return
    const id = nextNoticeId++
    if (msg.type === 'pin.peek.view') {
      showPeek({ id, phase: 'showing', pinId: msg.pinId, view: msg.view, durationMs: msg.durationMs }, msg.durationMs)
      return
    }
    showPeek({ id, phase: 'rejected', pinId: msg.pinId, reason: msg.reason }, PEEK_NOTICE_TTL_MS)
  }

  let travelTimer: ReturnType<typeof setTimeout> | null = null
  /** TRANSIÇÃO ESPECIAL do pino do último pedido de passagem; toca se a chegada for dele. */
  let transicaoDoPedido: TransicaoEscolhida | undefined
  /**
   * TRANSIÇÃO ESPECIAL: solta quem espera o mapa da travessia em curso
   * (`esperarMapaDaTransicao`); `true` = o mapa chegou e já está no estado.
   */
  let soltarMapaDaTransicao: ((mapaChegou: boolean) => void) | null = null
  /**
   * A promessa que a cena da travessia espera antes de tocar: o snapshot do
   * mapa novo (ou do piso novo) aplicado, para ele montar por baixo da cortina
   * preta e não em cima da cena. O teto solta a cena se o snapshot não vier.
   * Resolve `true` quando o mapa chegou; `false` no teto ou quando outra
   * travessia passou por cima.
   */
  function esperarMapaDaTransicao(): Promise<boolean> {
    // Outra travessia por cima: a cena de antes já saiu da tela, e a espera dela acaba aqui.
    soltarMapaDaTransicao?.(false)
    return new Promise<boolean>((chegou) => {
      const soltar = (mapaChegou: boolean): void => {
        clearTimeout(teto)
        if (soltarMapaDaTransicao === soltar) soltarMapaDaTransicao = null
        chegou(mapaChegou)
      }
      const teto = setTimeout(() => soltar(false), ESPERA_DO_MAPA_DA_TRANSICAO_MAX_MS)
      soltarMapaDaTransicao = soltar
    })
  }
  /**
   * A TRANSIÇÃO ESPECIAL a tocar, com o nome do destino que a cena mostra no
   * fim: o do selo "Onde estou" (`sceneName`, só o nome público da cena), lido
   * quando o mapa da travessia chega. Sem mapa no teto, sem nome: o `sceneName`
   * ainda seria o do lugar de onde ele saiu.
   */
  function transicaoATocar(escolha: TransicaoEscolhida): NonNullable<PlayerState['transicao']> {
    const mapaNovo = esperarMapaDaTransicao()
    const nome = mapaNovo.then((chegou) => (chegou ? state.sceneName : undefined))
    return { nonce: nextNoticeId++, escolha, mapaNovo, nome }
  }
  /** Quando saiu o último pedido de passagem (qualquer pino) e o de cada pino: o espelho dos limites do host. */
  let lastTravelSentAt: number | null = null
  const lastTravelSentAtByPin = new Map<string, number>()

  function clearTravelTimer(): void {
    if (travelTimer !== null) clearTimeout(travelTimer)
    travelTimer = null
  }

  /**
   * Quanto falta para o host aceitar um pedido por `pinId` (0 = já aceita).
   * O host mede na chegada; a folga cobre o primeiro pedido ter chegado mais
   * atrasado que o próximo.
   */
  function travelPaceDelay(pinId: string): number {
    const now = Date.now()
    const byPlayer = lastTravelSentAt === null ? 0 : lastTravelSentAt + TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS - now
    const pinAt = lastTravelSentAtByPin.get(pinId)
    const byPin = pinAt === undefined ? 0 : pinAt + TRAVEL_REQUEST_MIN_INTERVAL_MS - now
    const remaining = Math.max(byPlayer, byPin)
    return remaining > 0 ? remaining + TRAVEL_PACE_MARGIN_MS : 0
  }

  /** Envia o pedido de passagem e anota a hora (o que já passou do intervalo sai da conta). */
  function sendTravel(pedido: PinTravelRequestMessage): boolean {
    if (!send(pedido)) return false
    const now = Date.now()
    for (const [id, at] of lastTravelSentAtByPin) if (now - at >= TRAVEL_REQUEST_MIN_INTERVAL_MS) lastTravelSentAtByPin.delete(id)
    lastTravelSentAt = now
    lastTravelSentAtByPin.set(pedido.pinId, now)
    return true
  }

  /** Resposta do mestre (ou do host): aparece e some sozinha. */
  function showTravelAnswer(notice: TravelNotice): void {
    clearTravelTimer()
    setState({ travel: notice })
    travelTimer = setTimeout(
      () => {
        travelTimer = null
        setState({ travel: undefined })
      },
      travelNoticeTtl(notice),
    )
  }

  function travelNoticeTtl(notice: TravelNotice): number {
    if (notice.phase === 'gathered') return GATHERED_NOTICE_TTL_MS
    if (notice.phase === 'moved' || notice.phase === 'rode') return MOVED_NOTICE_TTL_MS
    if (notice.phase === 'denied' && notice.text !== undefined) return TRAVEL_DENIED_WITH_REASON_TTL_MS
    return notice.phase === 'arrived' ? ARRIVAL_NOTICE_TTL_MS : TRAVEL_NOTICE_TTL_MS
  }

  let itemTimer: ReturnType<typeof setTimeout> | null = null

  function clearItemTimer(): void {
    if (itemTimer !== null) clearTimeout(itemTimer)
    itemTimer = null
  }

  /**
   * Aviso do item. "Enviado" espera a resposta; o resto some sozinho e deixa
   * na tela o `depois` (a espera que ele cobriu), ou nada.
   */
  function showItemNotice(notice: ItemNotice, depois?: ItemNotice): void {
    clearItemTimer()
    setState({ item: notice })
    // O pedido ao NPC espera o mestre sem prazo, como o "Pegar": a resposta dele troca o aviso.
    if (notice.phase === 'sent' || notice.phase === 'npc_pedido') return
    itemTimer = setTimeout(() => {
      itemTimer = null
      setState({ item: depois })
    }, ITEM_NOTICE_TTL_MS)
  }

  // FICHA DE PERSONAGEM: o prazo do envio no ar (ENVIO_DE_PERSONAGEM_PRAZO_MS).
  let envioDePersonagemTimer: ReturnType<typeof setTimeout> | null = null
  let proximoEnvioDePersonagem = 1

  function clearEnvioDePersonagemTimer(): void {
    if (envioDePersonagemTimer !== null) clearTimeout(envioDePersonagemTimer)
    envioDePersonagemTimer = null
  }

  /** Um envio da ficha no ar: a tela espera; sem resposta no prazo, ele falha (a tela deixa tentar de novo). */
  function comecarEnvioDePersonagem(tipo: EnvioDePersonagem['tipo'], personagemId: string | null, pendentes: string[]): void {
    clearEnvioDePersonagemTimer()
    const id = proximoEnvioDePersonagem++
    setState({ envioDePersonagem: { id, tipo, personagemId, pendentes, falhou: false } })
    envioDePersonagemTimer = setTimeout(() => {
      envioDePersonagemTimer = null
      const atual = state.envioDePersonagem
      if (atual !== undefined && atual.id === id && atual.pendentes.length > 0) setState({ envioDePersonagem: { ...atual, pendentes: [], falhou: true } })
    }, ENVIO_DE_PERSONAGEM_PRAZO_MS)
  }

  /** O envio no ar não vai ter resposta (a conexão caiu: o host esquece o que estava pela metade). */
  function perderEnvioDePersonagem(): void {
    const atual = state.envioDePersonagem
    if (atual === undefined || atual.pendentes.length === 0) return
    clearEnvioDePersonagemTimer()
    setState({ envioDePersonagem: { ...atual, pendentes: [], falhou: true } })
  }

  /** `personagem.resultado`: um pedido do envio no ar respondeu. Resposta de envio que já acabou (ou de outro) não muda nada. */
  function responderEnvioDePersonagem(reqId: string, ok: boolean, criado: string | undefined): void {
    const atual = state.envioDePersonagem
    if (atual === undefined || !atual.pendentes.includes(reqId)) return
    const pendentes = atual.pendentes.filter((pendente) => pendente !== reqId)
    if (pendentes.length === 0) clearEnvioDePersonagemTimer()
    const personagemId = atual.tipo === 'criar' && criado !== undefined ? criado : atual.personagemId
    setState({ envioDePersonagem: { ...atual, pendentes, personagemId, falhou: atual.falhou || !ok } })
  }

  /** A mensagem cabe no teto do servidor? A mesma conta do `send`, para o "Salvar" partir antes de o `send` recusar. */
  function cabeNoTeto(mensagem: PlayerMessage): boolean {
    const texto = JSON.stringify(mensagem)
    return texto.length * 3 <= PLAYER_MESSAGE_MAX_BYTES || utf8.encode(texto).length <= PLAYER_MESSAGE_MAX_BYTES
  }

  const envioDePersonagemNoAr = (): boolean => (state.envioDePersonagem?.pendentes.length ?? 0) > 0

  // AJUSTE RÁPIDO: a fila juntada (uma entrada por parte mexida: vale o último
  // valor), os pedidos no ar com o prazo de cada um, e o relógio do envio.
  const filaDeAjustes = new Map<string, AjustePendente>()
  const ajustesNoAr = new Map<string, { ajustes: AjustePendente[]; prazo: ReturnType<typeof setTimeout> }>()
  let ajusteTimer: ReturnType<typeof setTimeout> | null = null
  let ultimoEnvioDeAjuste = -Infinity

  /** A ficha otimista: os no ar primeiro (saíram antes), depois a fila. `falhou` ausente = o aviso fica como está. */
  function publicarAjustes(falhou?: boolean): void {
    // Conserto das fichas F1 (bug 5): o que já saiu pode ter chegado à mesa (a ficha nova vem antes da resposta); por
    // cima dela vale o valor como saiu, senão a diferença contaria duas vezes até a resposta. Só a fila, que a mesa
    // ainda não viu, vai pela diferença (o golpe que entrou no meio aparece na hora).
    const noAr = [...ajustesNoAr.values()].flatMap((enviado) => enviado.ajustes).map(({ de: _de, ...comoSaiu }) => comoSaiu)
    const ajustesPendentes = [...noAr, ...filaDeAjustes.values()]
    setState(falhou === undefined ? { ajustesPendentes } : { ajustesPendentes, ajusteFalhou: falhou })
  }

  function agendarAjustes(): void {
    if (ajusteTimer !== null) clearTimeout(ajusteTimer)
    ajusteTimer = setTimeout(enviarAjustes, Math.max(AJUSTE_JUNTAR_MS, ultimoEnvioDeAjuste + AJUSTE_INTERVALO_MS - Date.now()))
  }

  /** A fila vai à mesa: um pedido por personagem (fatiado no teto do pedido), cada um com o prazo dele. */
  function enviarAjustes(): void {
    ajusteTimer = null
    const porPersonagem = new Map<string, AjustePendente[]>()
    for (const ajuste of filaDeAjustes.values()) porPersonagem.set(ajuste.personagemId, [...(porPersonagem.get(ajuste.personagemId) ?? []), ajuste])
    filaDeAjustes.clear()
    let falhou = false
    for (const [personagemId, todos] of porPersonagem) {
      for (let inicio = 0; inicio < todos.length; inicio += PERSONAGEM_AJUSTES_MAX) {
        const ajustes = todos.slice(inicio, inicio + PERSONAGEM_AJUSTES_MAX)
        const mensagem: PersonagemAjustarMessage = {
          type: 'personagem.ajustar',
          reqId: `a${nextReqId++}`,
          personagemId,
          ajustes: ajustes.map(({ parte, chave, valor, de }) => (de === undefined ? { parte, chave, valor } : { parte, chave, valor, de })),
        }
        if (!send(mensagem)) {
          falhou = true
          continue
        }
        const prazo = setTimeout(() => {
          if (ajustesNoAr.delete(mensagem.reqId)) publicarAjustes(true)
        }, ENVIO_DE_PERSONAGEM_PRAZO_MS)
        ajustesNoAr.set(mensagem.reqId, { ajustes, prazo })
      }
    }
    ultimoEnvioDeAjuste = Date.now()
    // O que não saiu sai da ficha otimista: ela volta ao que a mesa tem, e o aviso diz.
    publicarAjustes(falhou ? true : undefined)
  }

  /** `personagem.resultado` de um ajuste: a ficha que a mesa mandou (antes da resposta) já tem o valor; o otimista sai. */
  function responderAjuste(reqId: string, ok: boolean): boolean {
    const noAr = ajustesNoAr.get(reqId)
    if (noAr === undefined) return false
    clearTimeout(noAr.prazo)
    ajustesNoAr.delete(reqId)
    publicarAjustes(!ok)
    return true
  }

  /** A conexão caiu (ou fechou): nada da fila nem do ar vai ter resposta. */
  function perderAjustes(): void {
    if (ajusteTimer !== null) clearTimeout(ajusteTimer)
    ajusteTimer = null
    for (const { prazo } of ajustesNoAr.values()) clearTimeout(prazo)
    const havia = filaDeAjustes.size + ajustesNoAr.size > 0
    filaDeAjustes.clear()
    ajustesNoAr.clear()
    if (havia) publicarAjustes(true)
  }

  // BATALHA F1: os pedidos no ar, pelo reqId, com a chave do que pedem
  // (`passar|carta|rodada` ou `desfazer|linha`) e o prazo de cada um.
  const pedidosDeBatalha = new Map<string, { chave: string; prazo: ReturnType<typeof setTimeout> }>()

  /** O pedido sai, a menos que o MESMO já esteja no ar: aí conta como saído (o host responderia `ok: false` ao segundo). */
  function pedirNaBatalha(chave: string, mensagem: BatalhaPlayerMessage | BatalhaAcaoPlayerMessage): boolean {
    for (const noAr of pedidosDeBatalha.values()) if (noAr.chave === chave) return true
    if (!send(mensagem)) return false
    const prazo = setTimeout(() => {
      pedidosDeBatalha.delete(mensagem.reqId)
      // Conserto das fichas F1 (bug 1): sem resposta no prazo, o jogador sabe que o clique não valeu (o DBT tem a tela dele).
      if (!chave.startsWith(PREFIXO_DO_PEDIDO_DBT)) avisarRecusaDaBatalha(SEM_RESPOSTA_DA_MESA)
    }, PEDIDO_DE_BATALHA_PRAZO_MS)
    pedidosDeBatalha.set(mensagem.reqId, { chave, prazo })
    return true
  }

  // Conserto das fichas F1 (bug 1): cada aviso novo tem id novo, para a tela mostrar de novo o mesmo texto.
  let avisosDaBatalha = 0
  function avisarRecusaDaBatalha(texto: string): void {
    avisosDaBatalha += 1
    setState({ recusaDaBatalha: { id: avisosDaBatalha, texto } })
  }

  /**
   * `batalha.resultado`: o pedido sai do ar. O efeito (a vez que andou, a linha riscada) chega no `batalha.estado`.
   * Conserto das fichas F1 (bug 1): a recusa de um pedido dele vira aviso na tela, com o motivo do host.
   */
  function responderPedidoDeBatalha(reqId: string, ok = true, motivo?: string): void {
    const noAr = pedidosDeBatalha.get(reqId)
    if (noAr === undefined) return
    clearTimeout(noAr.prazo)
    pedidosDeBatalha.delete(reqId)
    // O DBT mostra a recusa dele (`batalhaDBTRecusa`).
    if (!ok && !noAr.chave.startsWith(PREFIXO_DO_PEDIDO_DBT)) avisarRecusaDaBatalha(textoDaRecusaDaBatalha(motivo))
  }

  /**
   * A cena de antes, a espera ou a queda: nada no ar terá resposta, e a faixa
   * de antes mentiria (a vez anda sem ele ver). O host manda o recorte de novo
   * quando ele voltar a uma cena em batalha.
   */
  function esquecerBatalha(): void {
    for (const { prazo } of pedidosDeBatalha.values()) clearTimeout(prazo)
    pedidosDeBatalha.clear()
    if (state.batalhaEstado !== undefined || state.aliados !== undefined || state.batalhaEfeitos !== undefined || state.recusaDaBatalha !== undefined || state.mirasDaMesa !== undefined) {
      setState({ batalhaEstado: undefined, aliados: undefined, batalhaEfeitos: undefined, recusaDaBatalha: undefined, mirasDaMesa: undefined })
    }
    // LC-2 (i): as criadas do mestre saem do seletor junto com o recorte.
    receberCondicoesDoMestre([])
    // BATALHA DBT: a faixa Dragon Ball também mentiria na cena nova.
    esquecerBatalhaDBT()
  }

  /** BATALHA DBT: os pedidos DBT no ar (chave `dbt|...`) e o recorte saem; os do One Piece ficam. */
  function esquecerBatalhaDBT(): void {
    for (const [reqId, noAr] of pedidosDeBatalha) {
      if (!noAr.chave.startsWith(PREFIXO_DO_PEDIDO_DBT)) continue
      clearTimeout(noAr.prazo)
      pedidosDeBatalha.delete(reqId)
    }
    if (state.batalhaDBTEstado !== undefined || state.batalhaDBTAliados !== undefined || state.batalhaDBTEfeitos !== undefined || state.batalhaDBTRecusa !== undefined) {
      setState({ batalhaDBTEstado: undefined, batalhaDBTAliados: undefined, batalhaDBTEfeitos: undefined, batalhaDBTRecusa: undefined })
    }
  }

  /** BATALHA DBT: o pedido passa pelo MESMO parser do host antes de sair (torto não sai) e pelo mesmo mapa de pedidos no ar. */
  function pedirNaBatalhaDBT(chave: string, valor: unknown): boolean {
    const mensagem: BatalhaDBTPlayerMessage | null = parseBatalhaDBTPlayerMessage(valor)
    if (mensagem === null) return false
    const comPrefixo = `${PREFIXO_DO_PEDIDO_DBT}${chave}`
    for (const noAr of pedidosDeBatalha.values()) if (noAr.chave === comPrefixo) return true
    if (!send(mensagem)) return false
    const prazo = setTimeout(() => {
      pedidosDeBatalha.delete(mensagem.reqId)
      // Sem resposta no prazo, o jogador sabe que o clique não valeu (como no One Piece): antes o pedido
      // expirava calado e, nesse meio tempo, o clique repetido nem saía (a mesma chave já estava no ar).
      if (state.status === 'playing' && state.batalhaDBTEstado !== undefined) setState({ batalhaDBTRecusa: { id: (state.batalhaDBTRecusa?.id ?? 0) + 1, motivo: SEM_RESPOSTA_DA_MESA } })
    }, PEDIDO_DE_BATALHA_PRAZO_MS)
    pedidosDeBatalha.set(mensagem.reqId, { chave: comPrefixo, prazo })
    return true
  }

  /** BATALHA DBT: os efeitos novos no fim da fila (o que tinha `seq` igual ou maior que o primeiro novo sai). */
  function receberEfeitosDBT(novos: readonly EfeitoDBT[]): void {
    const primeiro = novos[0]
    if (primeiro === undefined) return
    const antes = (state.batalhaDBTEfeitos ?? []).filter((efeito) => efeito.seq < primeiro.seq)
    setState({ batalhaDBTEfeitos: [...antes, ...novos].slice(-EFEITOS_DBT_GUARDADOS) })
  }

  /**
   * BATALHA F2: os efeitos novos entram no fim da fila. O que já estava com
   * `seq` igual ou maior que o primeiro novo sai (reenvio, ou uma batalha nova
   * que recomeçou o `seq`); a fila guarda as `EFEITOS_POR_MENSAGEM` mais novas.
   */
  function receberEfeitos(novos: readonly EfeitoParaJogador[]): void {
    const primeiro = novos[0]
    if (primeiro === undefined) return
    const antes = (state.batalhaEfeitos ?? []).filter((efeito) => efeito.seq < primeiro.seq)
    setState({ batalhaEfeitos: [...antes, ...novos].slice(-EFEITOS_POR_MENSAGEM) })
  }

  /** A chave de um pedido de ação/reação no ar: o mesmo pedido (clique duplo) não sai duas vezes. */
  function chaveDoPedido(prefixo: string, pedido: unknown): string {
    return `${prefixo}|${JSON.stringify(pedido)}`
  }

  // LIVRO DE REGRAS: as partes do pedido no ar (`null` = nenhum) e o prazo dele (LIVRO_PRAZO_MS).
  let chegadaDoLivro: ChegadaDoLivro | null = null
  let livroTimer: ReturnType<typeof setTimeout> | null = null

  function clearLivroTimer(): void {
    if (livroTimer !== null) clearTimeout(livroTimer)
    livroTimer = null
  }

  /** O pedido no ar acabou sem livro. Sem pedido no ar, nada muda (o livro pronto continua). */
  function falharLivro(): void {
    if (chegadaDoLivro === null) return
    chegadaDoLivro = null
    clearLivroTimer()
    setState({ livroDeRegras: { estado: 'falhou' } })
  }

  /** `livro.parte`: mais uma parte do pedido no ar; com todas, o livro lido pelos leitores do arquivo de sistema. */
  function receberParteDoLivro(data: unknown): void {
    const msg = parseLivroParte(data)
    if (msg === null || chegadaDoLivro === null) return
    const passo = receberParte(chegadaDoLivro, msg)
    if (passo.tipo === 'alheia') return
    if (passo.tipo === 'faltando') {
      chegadaDoLivro = passo.chegada
      return
    }
    if (passo.tipo === 'torto') {
      falharLivro()
      return
    }
    chegadaDoLivro = null
    clearLivroTimer()
    const sistema = state.sistemaDeRpg
    const lido = sistema === undefined || sistema === null ? null : lerPacoteDoLivro(passo.texto, sistema)
    setState({ livroDeRegras: lido === null || sistema === undefined || sistema === null ? { estado: 'falhou' } : { estado: 'pronto', sistemaId: sistema.id, ...lido } })
  }

  let compraTimer: ReturnType<typeof setTimeout> | null = null

  function clearCompraTimer(): void {
    if (compraTimer !== null) clearTimeout(compraTimer)
    compraTimer = null
  }

  /** LOJA: aviso do "Quero". O enviado espera o mestre; a resposta e a recusa somem sozinhas. */
  function showCompra(compra: CompraNotice): void {
    clearCompraTimer()
    setState({ compra })
    if (compra.phase === 'sent') return
    compraTimer = setTimeout(() => {
      compraTimer = null
      setState({ compra: undefined })
    }, COMPRA_NOTICE_TTL_MS)
  }

  /** A resposta do host ou do mestre ao "Quero" que está no ar; sem pedido no ar, nada muda. */
  function answerCompra(phase: Exclude<CompraPhase, 'sent'>, nome?: string): void {
    const atual = state.compra
    if (atual === undefined || atual.phase !== 'sent') return
    showCompra({ ...atual, id: nextNoticeId++, phase, nome: nome ?? atual.nome })
  }

  let tradeTimer: ReturnType<typeof setTimeout> | null = null

  function clearTradeTimer(): void {
    if (tradeTimer !== null) clearTimeout(tradeTimer)
    tradeTimer = null
  }

  /** MOEDAS E TROCA: o cartão na fase nova. Troca que acabou some sozinha; a aberta espera. */
  function showTrade(troca: TradeOfferState): void {
    clearTradeTimer()
    setState({ troca })
    if (troca.phase === 'open' || troca.phase === 'answered' || troca.phase === 'countered') return
    tradeTimer = setTimeout(() => {
      tradeTimer = null
      setState({ troca: undefined })
    }, TRADE_CLOSED_TTL_MS)
  }

  /** O cartão fora da tela (queda, sem ficha, sala fechada): a oferta morreu no host junto. */
  function forgetTrade(): void {
    clearTradeTimer()
    if (state.troca !== undefined) setState({ troca: undefined })
  }

  /** A mensagem da troca que chegou do host, já validada. Fim de OUTRA oferta não mexe no cartão. */
  function receiveTrade(data: unknown): void {
    if (state.status !== 'playing') return
    const msg = parseHostTradeMessage(data)
    if (msg === null) return
    if (msg.type === 'trade.offer') {
      const { type: _type, ...offer } = msg
      showTrade({ ...offer, id: nextNoticeId++, phase: 'open' })
      return
    }
    const atual = state.troca
    if (atual === undefined || atual.offerId !== msg.offerId) return
    showTrade({ ...atual, id: nextNoticeId++, phase: msg.result })
  }

  /** As fichas dele no mapa que ele tem agora. */
  function ownTokensNow(): Token[] {
    const own = state.ownTokens ?? []
    return (state.map?.tokens ?? []).filter((t) => own.includes(t.id))
  }

  let callTimer: ReturnType<typeof setTimeout> | null = null

  function clearCallTimer(): void {
    if (callTimer !== null) clearTimeout(callTimer)
    callTimer = null
  }

  /** "O mestre viu" / "Espere um instante": ficam no lugar da mão e somem sozinhos. */
  function showCallAnswer(phase: 'seen' | 'too_soon'): void {
    clearCallTimer()
    setState({ call: { id: nextNoticeId++, phase } })
    callTimer = setTimeout(() => {
      callTimer = null
      setState({ call: undefined })
    }, CALL_NOTICE_TTL_MS)
  }

  /** `call.state` do mestre. Fora do jogo não há mão na tela. */
  function handleCallState(data: Record<string, unknown>): void {
    if (state.status !== 'playing') return
    if (data.state === 'waiting' && isCallReason(data.reason)) {
      // O "waiting" só confirma a mão acesa aqui; mesmo `id`, nada reanima na tela.
      // Mão já baixada: é a confirmação atrasada de um chamado que o mestre
      // apagou no `call.lower` — reacender deixaria "Esperando o mestre" para
      // sempre, sem linha nenhuma na fila do mestre.
      if (state.call?.phase !== 'waiting') return
      clearCallTimer()
      setState({ call: { id: state.call.id, phase: 'waiting', reason: data.reason } })
      return
    }
    if (data.state === 'seen' || data.state === 'too_soon') showCallAnswer(data.state)
  }

  let pointNoticeTimer: ReturnType<typeof setTimeout> | null = null
  /**
   * Ações enviadas que o host ainda não respondeu nem recusou, da mais antiga
   * à mais nova. O host deixa várias esperando o mestre ao mesmo tempo
   * (`MAX_PENDING_POINT_ACTIONS_PER_PLAYER`): sem esta lista, a resposta de
   * uma apagaria a espera das outras.
   */
  let waitingPointActions: PointActionKind[] = []

  function clearPointNoticeTimer(): void {
    if (pointNoticeTimer !== null) clearTimeout(pointNoticeTimer)
    pointNoticeTimer = null
  }

  /** Esquece os pedidos junto com o aviso (lobby, sala fechada, reconexão). */
  function forgetPointActions(): void {
    clearPointNoticeTimer()
    waitingPointActions = []
  }

  /**
   * Tira da tela a espera de todo pedido ainda sem resposta (passagem, porta,
   * ação no ponto, mão). Respostas já na tela ficam: elas somem sozinhas.
   */
  function forgetWaitingRequests(): void {
    const travelWaiting = state.travel?.phase === 'waiting'
    if (travelWaiting) clearTravelTimer()
    const doorSent = state.doorRequest?.phase === 'sent'
    if (doorSent) clearDoorNotice()
    const callWaiting = state.call?.phase === 'waiting'
    if (callWaiting) clearCallTimer()
    const pointWaiting = state.pointNotice?.phase === 'waiting'
    waitingPointActions = []
    setState({
      ...forgetHideWaiting(),
      ...(travelWaiting ? { travel: undefined } : {}),
      ...(doorSent ? { doorRequest: undefined } : {}),
      ...(callWaiting ? { call: undefined } : {}),
      ...(pointWaiting ? { pointNotice: undefined } : {}),
    })
  }

  /** A espera de tudo o que sobrou, ou nada quando não sobrou pedido. */
  function waitingPointNotice(): PointNotice | undefined {
    const [first, ...rest] = waitingPointActions
    return first === undefined ? undefined : { id: nextNoticeId++, phase: 'waiting', actions: [first, ...rest] }
  }

  /** A espera fica até a resposta; resposta e recusa somem sozinhas e devolvem a espera do que sobrou. */
  function showPointNotice(notice: PointNotice | undefined): void {
    clearPointNoticeTimer()
    setState({ pointNotice: notice })
    if (notice === undefined || notice.phase === 'waiting') return
    pointNoticeTimer = setTimeout(() => {
      pointNoticeTimer = null
      setState({ pointNotice: waitingPointNotice() })
    }, POINT_NOTICE_TTL_MS)
  }

  /**
   * Tira da espera o pedido que a mensagem do host fechou. A resposta diz a
   * ação: sai a mais antiga dela (duas iguais não se distinguem na tela). A
   * recusa não diz, mas o host recusa na hora e na ordem em que recebe — é o
   * pedido mais novo ainda sem destino.
   */
  function settlePointAction(reply: PointActionReply): void {
    if (reply.type === 'point.action.rejected') {
      waitingPointActions = waitingPointActions.slice(0, -1)
      return
    }
    const index = waitingPointActions.indexOf(reply.action)
    if (index !== -1) waitingPointActions = waitingPointActions.filter((_, i) => i !== index)
  }

  let leverTimer: ReturnType<typeof setTimeout> | null = null

  function clearLeverTimer(): void {
    if (leverTimer !== null) clearTimeout(leverTimer)
    leverTimer = null
  }

  /** Aviso da alavanca: aparece e some sozinho. */
  function showLeverNotice(phase: LeverPhase): void {
    clearLeverTimer()
    setState({ lever: { id: nextNoticeId++, phase } })
    leverTimer = setTimeout(() => {
      leverTimer = null
      setState({ lever: undefined })
    }, LEVER_NOTICE_TTL_MS)
  }

  let noiseTimer: ReturnType<typeof setTimeout> | null = null

  function clearNoiseTimer(): void {
    if (noiseTimer !== null) clearTimeout(noiseTimer)
    noiseTimer = null
  }

  /** Mostra o ruído e agenda a saída. O prazo é do ruído mais novo: o de antes não apaga este. */
  function showNoise(id: string, dir: NoiseDirection): void {
    clearNoiseTimer()
    setState({ noise: { id, dir } })
    noiseTimer = setTimeout(() => {
      noiseTimer = null
      setState({ noise: undefined })
    }, NOISE_CUE_TTL_MS)
  }

  let lockTimer: ReturnType<typeof setTimeout> | null = null

  function clearLockTimer(): void {
    if (lockTimer !== null) clearTimeout(lockTimer)
    lockTimer = null
  }

  let markTimer: ReturnType<typeof setTimeout> | null = null

  function clearMarkTimer(): void {
    if (markTimer !== null) clearTimeout(markTimer)
    markTimer = null
  }

  // MINHAS NOTAS: a lista da tela mudou e o host ainda não a guardou; o relógio do próximo envio.
  let myNotesDirty = false
  let myNotesTimer: ReturnType<typeof setTimeout> | null = null
  let lastMyNotesSentAt = -Infinity

  /** Agenda o envio: nunca antes do intervalo desde o último, nem antes de `atLeastMs`. */
  function scheduleMyNotes(atLeastMs: number): void {
    if (myNotesTimer !== null) return
    myNotesTimer = setTimeout(sendMyNotes, Math.max(atLeastMs, lastMyNotesSentAt + MY_NOTES_SEND_INTERVAL_MS - Date.now()))
  }

  /** Outra pessoa nesta tela ("É ela", sessão nova): a lista da anterior sai da tela e nada dela vai ao host. */
  function forgetMyNotes(): void {
    clearMyNotesTimer()
    myNotesDirty = false
    setState({ myNotes: undefined })
  }

  /** Sala fechada: nada mais sai. A lista suja fica suja (a tela ainda a mostra). */
  function clearMyNotesTimer(): void {
    if (myNotesTimer !== null) clearTimeout(myNotesTimer)
    myNotesTimer = null
  }

  /** Manda a lista de AGORA. Socket fechado: fica suja, e a volta (`mynotes.book`) manda de novo. */
  function sendMyNotes(): void {
    myNotesTimer = null
    if (!myNotesDirty) return
    if (!send({ type: 'mynotes.set', notes: [...(state.myNotes ?? [])] })) return
    myNotesDirty = false
    lastMyNotesSentAt = Date.now()
  }

  /**
   * `mynotes.book`: a lista guardada vale — menos quando a tela mudou a dela
   * fora do ar, e aí é a da tela que vai ao host. `too_soon`: o host não
   * guardou; a lista de agora vai de novo depois do intervalo.
   */
  function handleMyNotesMessage(data: unknown): void {
    const msg = parseMyNotesHostMessage(data)
    if (msg === null) return
    if (msg.type === 'mynotes.rejected') {
      myNotesDirty = true
      scheduleMyNotes(MY_NOTES_SEND_INTERVAL_MS)
      return
    }
    if (myNotesDirty) {
      scheduleMyNotes(0)
      return
    }
    setState({ myNotes: msg.notes })
  }

  let tokenActionTimer: ReturnType<typeof setTimeout> | null = null
  /** `reqId` do pedido de ação que espera o mestre; `null` = nenhum. Só a resposta com ele vale. */
  let pendingActionReqId: string | null = null

  function clearTokenAction(): void {
    if (tokenActionTimer !== null) clearTimeout(tokenActionTimer)
    tokenActionTimer = null
    pendingActionReqId = null
  }

  /**
   * A volta do pedido de ação. Só a do pedido que ESTÁ esperando: resposta
   * atrasada de um pedido antigo, ou de outro `reqId`, não mexe na tela.
   */
  function handleTokenActionMessage(data: unknown): void {
    const msg = parseTokenActionHostMessage(data)
    if (msg === null) return
    if (msg.type === 'token.action.notice') {
      // Só sobre ficha DELE: aviso sobre outra ficha (host antigo, mensagem trocada) não tem o que dizer.
      if (!(state.ownTokens ?? []).includes(msg.tokenId)) return
      const token = state.map?.tokens.find((t) => t.id === msg.tokenId)
      setState({ actedOn: { id: nextNoticeId++, from: msg.from, action: msg.action, tokenName: token === undefined ? 'você' : tokenCardName(token), text: msg.text } })
      return
    }
    const waiting = state.tokenAction
    if (waiting === undefined || waiting.phase !== 'waiting' || msg.reqId !== pendingActionReqId) return
    clearTokenAction()
    const base = { id: nextNoticeId++, action: waiting.action, targetName: waiting.targetName }
    if (msg.type === 'token.action.answer' && msg.reply !== undefined) {
      // Com o texto do mestre, a resposta se lê no tempo de quem lê: fica até ele fechar (`dismissTokenAction`).
      setState({ tokenAction: { ...base, phase: msg.accepted ? 'accepted' : 'refused', reply: msg.reply } })
      return
    }
    const notice: TokenActionNotice =
      msg.type === 'token.action.answer' ? { ...base, phase: msg.accepted ? 'accepted' : 'refused' } : { ...base, phase: 'rejected', reason: msg.reason }
    setState({ tokenAction: notice })
    tokenActionTimer = setTimeout(() => {
      tokenActionTimer = null
      setState({ tokenAction: undefined })
    }, TOKEN_ACTION_NOTICE_TTL_MS)
  }

  let waitEndedTimer: ReturnType<typeof setTimeout> | null = null

  function clearWaitEndedTimer(): void {
    if (waitEndedTimer !== null) clearTimeout(waitEndedTimer)
    waitEndedTimer = null
  }

  /**
   * ENCONTRO MARCADO, na volta. `wait.state` troca a espera (o prazo passa
   * para o relógio desta tela); `wait.ended` tira a espera e mostra o aviso,
   * que some sozinho. Mensagem malformada não mexe em nada.
   */
  function handleWaitMessage(data: unknown): void {
    const msg = parseWaitHostMessage(data)
    if (msg === null) return
    if (msg.type === 'wait.state') {
      if (msg.wait === null) {
        setState({ wait: undefined })
        return
      }
      const own: OwnWait = { until: Date.now() + msg.wait.remainingMs }
      if (msg.wait.who !== undefined) own.who = msg.wait.who
      if (msg.wait.where !== undefined) own.where = msg.wait.where
      setState({ wait: own })
      return
    }
    const end: FimDaEspera =
      msg.reason === 'met' ? { reason: 'met', who: msg.who } : msg.who === undefined ? { reason: msg.reason } : { reason: msg.reason, who: msg.who }
    clearWaitEndedTimer()
    setState({ wait: undefined, waitEnded: { id: nextNoticeId++, end } })
    waitEndedTimer = setTimeout(() => {
      waitEndedTimer = null
      setState({ waitEnded: undefined })
    }, WAIT_ENDED_NOTICE_TTL_MS)
  }

  let laserTimer: ReturnType<typeof setTimeout> | null = null

  function clearLaserTimer(): void {
    if (laserTimer !== null) clearTimeout(laserTimer)
    laserTimer = null
  }

  /**
   * Atualiza o rastro e agenda a limpeza. Ligado, a limpeza guarda só a ponta
   * (o mestre pode estar parado apontando); desligado, some tudo.
   */
  function updateLaser(next: LaserTrail): void {
    setState({ laser: next })
    clearLaserTimer()
    laserTimer = setTimeout(() => {
      laserTimer = null
      const current = state.laser
      if (current === undefined) return
      const last = current.points.at(-1)
      setState({ laser: current.on && last !== undefined ? { points: [last], on: true } : undefined })
    }, LASER_TRAIL_MS)
  }

  let playerLasersTimer: ReturnType<typeof setTimeout> | null = null

  function clearPlayerLasers(): void {
    if (playerLasersTimer !== null) clearTimeout(playerLasersTimer)
    playerLasersTimer = null
  }

  /**
   * Lasers dos outros jogadores: guarda e agenda a faxina. A cada
   * `LASER_TRAIL_MS` tira quem já sumiu (soltou, ou calou por
   * `REMOTE_LASER_IDLE_MS`), até não sobrar ninguém.
   */
  function updatePlayerLasers(next: RemoteLaser[]): void {
    setState({ playerLasers: next.length === 0 ? undefined : next })
    if (playerLasersTimer !== null || next.length === 0) return
    const sweep = () => {
      playerLasersTimer = null
      const current = state.playerLasers
      if (current === undefined) return
      const kept = pruneRemoteLasers(current, Date.now())
      if (kept.length !== current.length) setState({ playerLasers: kept.length === 0 ? undefined : kept })
      if (kept.length > 0) playerLasersTimer = setTimeout(sweep, LASER_TRAIL_MS)
    }
    playerLasersTimer = setTimeout(sweep, LASER_TRAIL_MS)
  }

  /** Pontos do PRÓPRIO laser à espera da janela de envio (mesmo throttle do laser do mestre, `hostBridge`). */
  let ownLaserBuffer: RegionPoint[] = []
  let ownLaserTimer: ReturnType<typeof setTimeout> | null = null
  /** Saiu algum ponto desde o último `off`: sem isso cada toque solto viraria um `off` à toa. */
  let ownLaserSent = false

  function armOwnLaserTimer(): void {
    ownLaserTimer = setTimeout(() => {
      ownLaserTimer = null
      if (ownLaserBuffer.length === 0) return
      const points = ownLaserBuffer
      ownLaserBuffer = []
      send({ type: 'laser', points })
      armOwnLaserTimer()
    }, LASER_SEND_INTERVAL_MS)
  }

  function resetOwnLaser(): void {
    if (ownLaserTimer !== null) clearTimeout(ownLaserTimer)
    ownLaserTimer = null
    ownLaserBuffer = []
    ownLaserSent = false
  }

  function setState(patch: Partial<PlayerState>): void {
    // Sair do jogo por qualquer caminho encerra a época da cena (ver `sceneEpoch`).
    const leftGame = state.status === 'playing' && patch.status !== undefined && patch.status !== 'playing'
    state = { ...state, ...patch }
    if (leftGame) state = { ...state, sceneEpoch: state.sceneEpoch + 1 }
    failChatLeftAlone()
    for (const listener of listeners) listener()
  }

  /**
   * O `invalid_message` guardado em `chatInvalidReqId` ganha dono quando
   * nenhum outro pedido está mais no ar (respondeu, com ok ou erro; venceu o
   * prazo; ou o jogador desistiu): era do chat, e o mestre antigo não manda
   * outra resposta ao `chat.send`. Sem isto o envio ficaria "Enviando…" para
   * sempre, e `sendChat` recusaria todo envio seguinte. Chamada só por
   * `setState` (toda mudança passa por ele), antes de avisar quem escuta.
   */
  function failChatLeftAlone(): void {
    if (chatInvalidReqId === null) return
    const sending = state.chatSend
    if (sending?.phase === 'sending' && sending.reqId === chatInvalidReqId) {
      if (hasOtherRequestInFlight()) return
      state = { ...state, chatSend: { ...sending, phase: 'failed' } }
    }
    chatInvalidReqId = null
  }

  /** Próxima tentativa agendada, virada do "Reconectar" e prazo da tentativa no ar. */
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let manualTimer: ReturnType<typeof setTimeout> | null = null
  let attemptTimer: ReturnType<typeof setTimeout> | null = null

  function clearAttemptTimer(): void {
    if (attemptTimer !== null) clearTimeout(attemptTimer)
    attemptTimer = null
  }

  function clearReconnectTimers(): void {
    if (retryTimer !== null) clearTimeout(retryTimer)
    if (manualTimer !== null) clearTimeout(manualTimer)
    retryTimer = null
    manualTimer = null
    clearAttemptTimer()
  }

  /**
   * Caiu depois de entrar: o mapa fica, a tela esmaece, e o cliente tenta
   * voltar sozinho. `rev` volta a -1 porque o host responde a volta com o
   * snapshot do rev ATUAL dele — igual ao último que chegou, se ninguém mexeu
   * em nada — e esse snapshot precisa valer.
   */
  function beginReconnect(): void {
    pending.clear()
    // O host esquece o pedido de passagem de quem cai: "Aguardando o mestre…" mentiria.
    const travelWaiting = state.travel?.phase === 'waiting'
    if (travelWaiting) clearTravelTimer()
    // Mesmo para o esconder-se: o disconnect apaga o pedido no host.
    setState({ rev: -1, reconnecting: { since: Date.now(), attempt: 0, manual: false }, ...(travelWaiting ? { travel: undefined } : {}), ...forgetHideWaiting() })
    manualTimer = setTimeout(() => {
      manualTimer = null
      const info = state.reconnecting
      if (info !== undefined) setState({ reconnecting: { ...info, manual: true } })
    }, MANUAL_RECONNECT_AFTER_MS)
    scheduleAttempt()
  }

  function scheduleAttempt(): void {
    const info = state.reconnecting
    if (info === undefined) return
    if (retryTimer !== null) clearTimeout(retryTimer)
    retryTimer = setTimeout(() => {
      retryTimer = null
      attemptNow()
    }, reconnectDelayMs(info.attempt + 1))
  }

  function attemptNow(): void {
    const info = state.reconnecting
    if (info === undefined) return
    if (retryTimer !== null) clearTimeout(retryTimer)
    retryTimer = null
    setState({ reconnecting: { ...info, attempt: info.attempt + 1 } })
    open()
    const current = socket
    clearAttemptTimer()
    // O prazo vale até o `welcome`: socket que abre e ninguém responde também prende.
    attemptTimer = setTimeout(() => {
      attemptTimer = null
      if (socket !== current) return
      abandonAttempt()
      scheduleAttempt()
    }, RECONNECT_ATTEMPT_TIMEOUT_MS)
  }

  /** Larga a tentativa no ar sem que o `close` dela conte como queda nova. */
  function abandonAttempt(): void {
    clearAttemptTimer()
    stopPing()
    const current = socket
    socket = null
    current?.close()
  }

  /**
   * DANÇA: o lote e o placar passam pela MESMA conferência do host antes de
   * sair — o que ele recusaria calado não gasta a cota de mensagens do servidor.
   */
  function enviarDanca(message: DancaPlayerMessage): boolean {
    const conferida = parseDancaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** PESCA: a mesma conferência do host antes de sair, como a dança. */
  /** BAÚ, CAIXA E BARRIL: a mesma conferência do host antes de sair. */
  function enviarObjeto(message: ObjetoPlayerMessage): boolean {
    const conferida = parseObjetoPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** DOCUMENTOS: a mesma conferência do host antes de sair. */
  function enviarDocumento(message: DocumentoPlayerMessage): boolean {
    const conferida = parseDocumentoPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** PUZZLES: a mesma conferência do host antes de sair. */
  function enviarPuzzle(message: PuzzlePlayerMessage): boolean {
    const conferida = parsePuzzlePlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /**
   * PUZZLES: o que o host mandou. A vista abre a tela (a primeira, ou a que o
   * host reenviou depois do F5) ou a atualiza; recusa, castigo, desfecho e
   * fechado só valem para o puzzle aberto. A recusa sem puzzle aberto (o
   * "Examinar" de longe) vira aviso que some sozinho.
   */
  function receberPuzzle(msg: PuzzleHostMessage): void {
    // FECHADURAS: o selo `fechadura:<wallId>` é a porta trancada, não um puzzle aberto.
    const paredeDaFechadura = msg.type === 'puzzle.vista' ? null : paredeDoSelo(msg.desafioId)
    if (paredeDaFechadura !== null) {
      const resposta = respostaDaFechadura(paredeDaFechadura, msg)
      if (resposta !== null) setState({ fechaduraResposta: { id: nextNoticeId++, ...resposta } })
      return
    }
    // ESTÁTUAS NO MAPA (01/12): o selo `estatuas:<propId>` é o empurrão no mapa; a resposta vira um aviso que some sozinho.
    if (msg.type !== 'puzzle.vista' && estatuaDoSelo(msg.desafioId) !== null) {
      const aviso = avisoDaEstatua(msg)
      if (aviso === null) return
      const id = nextNoticeId++
      setState({ estatuaAviso: { id, ...aviso } })
      setTimeout(() => {
        if (state.estatuaAviso?.id === id) setState({ estatuaAviso: undefined })
      }, aviso.tipo === 'resolvido' ? PUZZLE_RECUSA_AVISO_MS * 2 : PUZZLE_RECUSA_AVISO_MS)
      return
    }
    const aberto = state.puzzle
    if (msg.type === 'puzzle.vista') {
      const vista = msg.vista
      if (vista.desafioId === puzzleQueSaiu) return
      if (aberto !== undefined && aberto.desafioId === vista.desafioId && aberto.fechado === null) {
        setState({ puzzle: { ...aberto, vista } })
        return
      }
      setState({ puzzle: { desafioId: vista.desafioId, vista, recusa: null, castigo: null, resolvido: null, fechado: null }, puzzleRecusado: undefined })
      return
    }
    const desteAberto = aberto !== undefined && aberto.desafioId === msg.desafioId ? aberto : undefined
    switch (msg.type) {
      case 'puzzle.recusado': {
        const id = nextNoticeId++
        if (desteAberto !== undefined && desteAberto.fechado === null) {
          setState({ puzzle: { ...desteAberto, recusa: { id, motivo: msg.motivo } } })
          return
        }
        if (aberto !== undefined) return
        setState({ puzzleRecusado: { id, desafioId: msg.desafioId, motivo: msg.motivo } })
        setTimeout(() => {
          // Só apaga o próprio aviso: uma recusa nova no meio tem o seu tempo.
          if (state.puzzleRecusado?.id === id) setState({ puzzleRecusado: undefined })
        }, PUZZLE_RECUSA_AVISO_MS)
        return
      }
      case 'puzzle.castigo':
        if (desteAberto !== undefined) setState({ puzzle: { ...desteAberto, castigo: { id: nextNoticeId++, erro: msg.erro, castigo: msg.castigo } } })
        return
      case 'puzzle.resolvido': {
        if (desteAberto === undefined) return
        const { por, modo, texto, premio, abriuPorta } = msg
        setState({ puzzle: { ...desteAberto, resolvido: { por, modo, texto, premio, abriuPorta } } })
        return
      }
      case 'puzzle.fechado':
        if (desteAberto !== undefined) setState({ puzzle: { ...desteAberto, fechado: msg.motivo } })
        return
    }
  }

  /** JOGOS DE MESA: a mesma conferência do host antes de sair, como a pesca. */
  function enviarJogoDeMesa(message: JogoDeMesaPlayerMessage): boolean {
    const conferida = parseJogoDeMesaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  function enviarPesca(message: PescaPlayerMessage): boolean {
    const conferida = parsePescaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** FOGO: a mesma conferência do host antes de sair, como a dança. */
  function enviarFogo(message: FogoPlayerMessage): boolean {
    const conferida = parseFogoPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** BOLHA: a mesma conferência do host antes de sair, como o fogo. */
  function enviarBolha(message: BolhaPlayerMessage): boolean {
    const conferida = parseBolhaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** ALAVANCA: a mesma conferência do host antes de sair, como a bolha. */
  function enviarAlavanca(message: AlavancaPlayerMessage): boolean {
    const conferida = parseAlavancaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** TIRO: a mesma conferência do host antes de sair, como a pesca. */
  function enviarTiro(message: TiroPlayerMessage): boolean {
    const conferida = parseTiroPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  function send(message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage): boolean {
    // Tela da mesa só olha: nenhum pedido sai dela, nem se o mestre errar e der uma ficha a ela.
    // A exceção é o `som.falhou` (a TV toca os sons, decisão de 23/10): o mestre precisa saber que ela não soou.
    // E o `cutscene.pronta` e o `cutscene.carregando` (09/11): a TV também toca a abertura, e a mesa espera por ela para largar.
    const daTela = message.type === 'join' || message.type === 'ping' || message.type === 'som.falhou' || message.type === 'cutscene.pronta' || message.type === 'cutscene.carregando' || message.type.startsWith('cutscene.video.')
    if (isTable && !daTela) return false
    if (!socket || socket.readyState !== SOCKET_OPEN) return false
    const texto = JSON.stringify(message)
    // O servidor fecha o socket de quem manda acima do teto: melhor a mensagem
    // não sair (quem chamou recebe `false`) do que o jogador cair da mesa.
    // `length * 3` é teto de bytes em UTF-8; só as grandes pagam o encode.
    if (texto.length * 3 > PLAYER_MESSAGE_MAX_BYTES && utf8.encode(texto).length > PLAYER_MESSAGE_MAX_BYTES) return false
    socket.send(texto)
    return true
  }

  /** CUTSCENE EM VÍDEO: para a baixa e solta o vídeo (blob) desta tela. O do disco (modo treino) não é blob: nada a soltar. */
  function soltarCutsceneVideo(): void {
    baixaDoVideo?.cancelar()
    baixaDoVideo = null
    const url = state.cutsceneVideo?.url
    if (url !== undefined && url.startsWith('blob:')) URL.revokeObjectURL(url)
    if (state.cutsceneVideo !== undefined) setState({ cutsceneVideo: undefined })
  }

  /** CUTSCENE EM VÍDEO: muda o vídeo desta tela só se ainda for o da `exibicao`. */
  function mudarCutsceneVideo(exibicao: number, mudanca: Partial<CutsceneVideoNoJogador>): void {
    const atual = state.cutsceneVideo
    if (atual === undefined || atual.exibicao !== exibicao) return
    setState({ cutsceneVideo: { ...atual, ...mudanca } })
  }

  /** CUTSCENE EM VÍDEO: começa a baixar o vídeo inteiro de `/media/<id>`, contando o andamento ao mestre. */
  function prepararCutsceneVideo(pedido: CutsceneVideoPrepararMessage): void {
    soltarCutsceneVideo()
    const { exibicao, video, titulo } = pedido
    const jaLargou = pedido.jaLargou === true
    if (options.baseDoVideo !== undefined) {
      // MODO TREINO: o vídeo já está neste computador; o `id` veio conferido (`ehIdDeVideo`), então a URL não sai da pasta.
      setState({ cutsceneVideo: { exibicao, video, titulo, jaLargou, pct: 100, url: `${options.baseDoVideo}${video}`, ...(jaLargou ? { largouEm: performance.now() } : {}) } })
      send({ type: 'cutscene.video.pronta', exibicao })
      return
    }
    setState({ cutsceneVideo: { exibicao, video, titulo, jaLargou, pct: 0 } })
    send({ type: 'cutscene.video.progresso', exibicao, pct: 0 })
    baixaDoVideo = baixarVideoDaCutscene(`${URL_DA_MIDIA_NA_SALA}${video}`, video, {
      aoAndar: (pct) => {
        mudarCutsceneVideo(exibicao, { pct })
        send({ type: 'cutscene.video.progresso', exibicao, pct })
      },
      aoTerminar: (url) => {
        const atual = state.cutsceneVideo
        if (atual === undefined || atual.exibicao !== exibicao) {
          URL.revokeObjectURL(url)
          return
        }
        baixaDoVideo = null
        // Com a mesa já largada (entrou depois, ou o mestre tocou agora), assiste do início, já.
        setState({ cutsceneVideo: { ...atual, pct: 100, url, ...(atual.jaLargou ? { largouEm: performance.now() } : {}) } })
        send({ type: 'cutscene.video.pronta', exibicao })
      },
      aoFalhar: () => {
        baixaDoVideo = null
        mudarCutsceneVideo(exibicao, { falhou: true })
        send({ type: 'cutscene.video.progresso', exibicao, pct: state.cutsceneVideo?.pct ?? 0, falhou: true })
      },
    })
  }

  function clearWakeProbe(): void {
    if (wakeProbeTimer !== null) clearTimeout(wakeProbeTimer)
    wakeProbeTimer = null
  }

  function stopPing(): void {
    if (pingTimer !== null) clearInterval(pingTimer)
    pingTimer = null
    clearWakeProbe()
  }

  /**
   * O ping diz ao host se a aba está em segundo plano, para ele esperar mais.
   * Com o MOTOR de um minigame ligando (`motorCarregando`), também: a thread
   * vai travar por segundos e nenhum ping sai nesse meio.
   */
  function sendPing(): void {
    send(isHidden() || motorLigando ? { type: 'ping', away: true } : { type: 'ping' })
  }

  /**
   * O host sumiu sem fechar? Só conta depois de entrar na sala: antes do
   * `welcome` quem decide quanto esperar é a tela (o prazo do aperto de mão).
   */
  function hostSilent(): boolean {
    const since = Math.max(lastHeardAt, watchingSince)
    return socket !== null && state.playerId !== undefined && Date.now() - since >= SILENCE_DEAD_AFTER_MS
  }

  function pingOrGiveUp(): void {
    const agora = Date.now()
    // A PÁGINA TRAVOU, não o host: o timer chegou muito depois da hora (o motor
    // Godot de um minigame ligando prende a thread por segundos — 5,9 s medidos
    // com a Bolha d'Água, 10/11/2026). O pong que o host mandou nesse meio está
    // na fila, atrás deste timer: derrubar agora perderia o socket vivo (e o
    // "Começar" clicado em seguida não sairia). Confirma como na volta da aba.
    const travou = ultimoTiqueDoPing !== 0 && agora - ultimoTiqueDoPing >= PING_ATRASADO_MS
    ultimoTiqueDoPing = agora
    // Aba oculta: o timer pode estar rodando de minuto em minuto, e o silêncio
    // medido assim é do timer, não do host. Quem decide é o `wake`, à vista.
    if (!isHidden() && hostSilent()) {
      if (travou) {
        if (wakeProbeTimer === null) probeAfterWake()
        return
      }
      dropSocket()
      return
    }
    sendPing()
  }

  /** A tela acendeu com o host mudo: ping agora e, sem resposta em `WAKE_PROBE_MS`, volta já. */
  function probeAfterWake(): void {
    watchingSince = Date.now()
    sendPing()
    clearWakeProbe()
    const probed = socket
    wakeProbeTimer = setTimeout(() => {
      wakeProbeTimer = null
      if (socket !== probed || lastHeardAt >= watchingSince) return
      dropSocket()
      attemptNow()
    }, WAKE_PROBE_MS)
  }

  /** Depois de kicked/closed/error a queda é esperada: o mestre derrubou de propósito. */
  function sessionOver(): boolean {
    return state.status === 'kicked' || state.status === 'closed' || state.status === 'error' || state.status === 'replaced'
  }

  /** SONS AO VIVO: o que cada `som.*` faz com os loops guardados para quem assinar depois. */
  function guardarLoopVivo(msg: SomHostMessage): void {
    switch (msg.type) {
      case 'som.tocar':
        // Tocar de novo a mesma instância troca o toque: o efeito curto que troca um loop também o tira daqui.
        if (!msg.loop) loopsVivos.delete(msg.instancia)
        else if (loopsVivos.has(msg.instancia) || loopsVivos.size < MAX_LOOPS) loopsVivos.set(msg.instancia, { msg, recebidoEm: Date.now() })
        return
      case 'som.parar':
        loopsVivos.delete(msg.instancia)
        return
      case 'som.pararTudo':
        loopsVivos.clear()
        return
      case 'som.volume': {
        const vivo = loopsVivos.get(msg.instancia)
        if (vivo !== undefined) vivo.msg = { ...vivo.msg, volume: msg.volume }
        return
      }
      case 'som.precarregar':
        return
    }
  }

  /** O loop guardado no ponto de agora: o deslocamento do mestre mais o tempo que esperou aqui. */
  function loopNoPontoDeAgora(vivo: { msg: SomTocarMessage; recebidoEm: number }): SomTocarMessage {
    const esperaS = Math.max(0, Date.now() - vivo.recebidoEm) / 1000
    const deslocamentoS = Math.min(SOM_DESLOCAMENTO_MAX_S, Math.round(((vivo.msg.deslocamentoS ?? 0) + esperaS) * 1000) / 1000)
    return deslocamentoS > 0 ? { ...vivo.msg, deslocamentoS } : vivo.msg
  }

  /** O socket atual morreu (com ou sem `close`): volta sozinho, ou explica na tela. */
  function handleSocketLost(): void {
    // COMPARTILHAR COM O MESTRE: a queda apagou a marca no host; a volta manda a medida de novo.
    medidaEnviada = null
    // SONS AO VIVO: na volta o mestre manda os loops de novo, no ponto de agora; o parado durante a queda não volta.
    loopsVivos.clear()
    // A chave era deste socket: a volta recebe outra.
    chaveDaMidia = null
    // CHAT: a resposta do envio no ar morreu com o socket; "Enviando…" mentiria para sempre.
    if (state.chatSend !== undefined) setState({ chatSend: undefined })
    // AJUSTE RÁPIDO: idem — a ficha otimista volta já ao que a mesa tem, em vez de esperar o prazo.
    perderAjustes()
    // BATALHA F1: a faixa sai; a volta recebe o recorte de agora (o host recomeça a conexão nova do zero).
    esquecerBatalha()
    if (sessionOver()) return
    if (state.reconnecting !== undefined) {
      // A tentativa falhou (a rede ainda não voltou): a próxima espera mais.
      clearAttemptTimer()
      scheduleAttempt()
      return
    }
    // VOLTO JÁ: o jogador saiu de propósito (celular no bolso, aba de lado).
    // A queda não vira aviso nem volta sozinha; o "Voltar" religa.
    if (state.away === true) return
    // Já estava na sala: Wi-Fi que pisca ou tela bloqueada. Volta sozinho.
    if (state.playerId !== undefined) {
      beginReconnect()
      return
    }
    // Nunca entrou (endereço errado, sala que não existe): a tela explica.
    setState({ status: 'error', error: CONNECTION_LOST })
  }

  /**
   * Larga o socket que o navegador ainda acha aberto (Wi-Fi que sumiu sem FIN,
   * host que já nos deu como caídos) e segue como se o `close` tivesse chegado.
   * O `close` real, se vier, acha outro socket no lugar e é ignorado.
   */
  function dropSocket(): void {
    const current = socket
    socket = null
    stopPing()
    current?.close()
    handleSocketLost()
  }

  /**
   * Move otimista: aplica local e envia. Devolve o `reqId` do pedido, ou
   * `null` se o token não existe ou o socket não está aberto.
   */
  function sendMove(tokenId: string, x: number, y: number, caminhada = false): string | null {
    const map = state.map
    const token = map?.tokens.find((t) => t.id === tokenId)
    if (!map || !token) return null
    const reqId = `m${nextReqId++}`
    // MODO BATALHA (B6): a prévia sobre o recorte, ANTES do movimento otimista (é de onde a ficha sai).
    // L7 (MUR): com a Muralha de pé que o host mandou, a mesma parede que ele conta.
    const previa = state.batalha === true ? previaDoPassoEmBatalha(map, tokenId, { x, y }, state.batalhaEstado?.muralhas) : null
    const previstos = previa !== null && previa.ok && previa.blocos !== undefined ? { previstos: previa.blocos } : {}
    // CLICAR PARA ANDAR: o trecho de caminhada vai marcado; o arrasto, sem a marca.
    if (!send(caminhada ? { type: 'token.move', reqId, tokenId, x, y, caminhada: true } : { type: 'token.move', reqId, tokenId, x, y })) return null
    pending.set(reqId, { tokenId, x, y, prevX: token.x, prevY: token.y, ...previstos })
    // Mexeu a ficha depois de mudar de lugar (chegou, foi levado ou
    // reunido): já viu onde está, o aviso sai.
    const phase = state.travel?.phase
    if (phase === 'gathered' || phase === 'arrived' || phase === 'moved' || phase === 'rode') {
      clearTravelTimer()
      setState({ map: withTokenAt(map, tokenId, x, y), travel: undefined })
      return reqId
    }
    setState({ map: withTokenAt(map, tokenId, x, y) })
    return reqId
  }

  /** A caminhada acabou (chegou ou parou): a marca do destino sai da tela. */
  function endWalk(): void {
    walk = null
    if (state.caminhada !== undefined) setState({ caminhada: undefined })
  }

  function stopWalk(): void {
    if (walk !== null && walk.timer !== null) clearTimeout(walk.timer)
    endWalk()
  }

  /** Manda o próximo trecho da caminhada; sem trecho, ou sem jogo, ela acaba. */
  function stepWalk(): void {
    const current = walk
    if (current === null) return
    const next = current.legs.shift()
    if (next === undefined || state.status !== 'playing') {
      endWalk()
      return
    }
    const reqId = sendMove(current.tokenId, next.x, next.y, true)
    if (reqId === null) {
      endWalk()
      return
    }
    current.reqId = reqId
  }

  /**
   * Começa a caminhada pelos `legs` (fins de trecho, já validados); a marca vai
   * no último. Chave da cena desligada: nada sai e o aviso diz por quê.
   */
  function startWalk(tokenId: string, legs: readonly { x: number; y: number }[]): boolean {
    stopWalk()
    if (state.status !== 'playing' || legs.length === 0) return false
    if (!legs.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return false
    const map = state.map
    if (map === undefined || !map.tokens.some((t) => t.id === tokenId)) return false
    if (!cliqueParaAndarLigado(map)) {
      showMoveNotice('caminhada_desligada')
      return false
    }
    const rounded = legs.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }))
    const destino = rounded[rounded.length - 1]
    if (destino === undefined) return false
    walk = { tokenId, destino, legs: rounded, reqId: null, timer: null, at: null }
    setState({ caminhada: { tokenId, destino } })
    stepWalk()
    return walk !== null
  }

  /** O host aceitou o trecho: o próximo sai depois de a ficha deslizar até a esquina. */
  function continueWalk(reqId: string, x: number, y: number): void {
    const current = walk
    if (current === null || current.reqId !== reqId) return
    current.reqId = null
    current.at = { x, y }
    current.timer = setTimeout(() => {
      current.timer = null
      if (walk === current) stepWalk()
    }, WALK_LEG_PAUSE_MS)
  }

  /**
   * Entre trechos, a ficha que anda saiu da última esquina aceita (ou sumiu do
   * mapa)? Foi o mestre: seguir puxaria a ficha de volta e desfaria a ação dele.
   * Com trecho em voo não dá para saber (o snapshot pode ser de antes do trecho).
   */
  function walkMovedByOthers(map: MapData): boolean {
    if (walk === null) return false
    const { tokenId, at } = walk
    const token = map.tokens.find((t) => t.id === tokenId)
    // O mestre congelou ou segurou a ficha (ou desligou a caminhada): o trecho seguinte nem sai — para no que já estava no ar.
    if (token !== undefined && (estaCongelada(token) || token.locked === true || !cliqueParaAndarLigado(map))) return true
    if (walk.reqId !== null || at === null) return false
    return token === undefined || token.x !== at.x || token.y !== at.y
  }

  function hasNewerPending(reqId: string, tokenId: string): PendingMove | null {
    let seen = false
    for (const [id, move] of pending) {
      if (id === reqId) seen = true
      else if (seen && move.tokenId === tokenId) return move
    }
    return null
  }

  /**
   * A cena na tela vai trocar (o mestre deixou passar, ou o jogador vai olhar
   * por outra ficha): tudo o que era dela perde o sentido — movimento ainda sem
   * resposta (o `x`/`y` dele é do outro mapa e seria reaplicado em cima do
   * novo), sinais, laser, avisos e a lista de "Mostrar para…", que era de quem
   * estava na cena de antes.
   */
  function forgetSceneLocals(): void {
    pending.clear()
    clearSignalTimers()
    clearLaserTimer()
    clearPlayerLasers()
    resetOwnLaser()
    clearDoorNotice()
    clearMoveNotice()
    setState({ signals: undefined, laser: undefined, playerLasers: undefined, doorNotice: undefined, moveNotice: undefined, cluePeers: undefined, clueShow: undefined })
  }

  function applySnapshot(
    rev: number,
    mapaRecebido: MapData,
    vision: RegionPoint[][],
    explored: Exploration | undefined,
    ownTokens: string[],
    concealed: RegionPoint[][],
    batalha: boolean,
    caminhos: CaminhosDaBatalha | undefined,
    partyTokens: string[],
    hazards: PlayerHazard[],
    sceneName: string | undefined,
    where: SnapshotPlaces,
    gatilhos: PlayerAreaTrigger[],
    andares: PlayerFloors | undefined,
    luz: LuzDoJogador | undefined,
    glimpses: RegionPoint[][],
    elsewhere: OwnTokenElsewhere[],
    peek: RoofPeek | undefined,
    waitingTokens: string[],
    porAtravessar: readonly string[],
    olhares: OlharDaVisao[] | undefined,
    alto: TerrenoAlto | undefined,
    ondas: RegionPoint[] | undefined,
    exploredWire?: ExploredWire,
  ): void {
    if (rev <= state.rev) return
    // CAMADAS (aditivo, `isMapShape` não muda): `camadasDoJogador` torto vira
    // ausente, a ordem padrão; ausente é tolerado (mapa antigo, host antigo).
    const map = comCamadasDoJogadorLidas(mapaRecebido)
    // Outra cena: o resto do caminho era do mapa de antes.
    if (state.map !== undefined && state.map.id !== map.id) stopWalk()
    else if (walkMovedByOthers(map)) stopWalk()
    // Base para o próximo `patch` (view.patch): sempre a última tela CHEIA do mestre.
    received = { rev, map, vision, explored, exploredWire, ownTokens, concealed, alto }
    let next = map
    // Reaplica, em ordem, só os movimentos ainda não confirmados pelo mestre.
    for (const [reqId, move] of pending) {
      const token = next.tokens.find((t) => t.id === move.tokenId)
      if (!token) {
        pending.delete(reqId)
        continue
      }
      move.prevX = token.x
      move.prevY = token.y
      next = withTokenAt(next, move.tokenId, move.x, move.y)
    }
    // LUGARES: o desenho sai do recorte do MESTRE (`map`), não do `next` com os
    // movimentos otimistas — e nem leva ficha nenhuma (`placeSketch`).
    const { place, places: remembered } = where
    const places = place === undefined ? state.places : rememberPlace(state.places ?? [], place, map, explored, concealed, remembered)
    // Chegada pelo atalho na MESMA cena: o mapa é o mesmo, então a câmera não
    // reenquadra sozinha — a tela centra a ficha quando chega um pedido novo.
    const atalho = arrivalFromMapId !== null && arrivalFromMapId === map.id
    arrivalFromMapId = null
    const arrivalFocus = atalho ? { seq: (state.arrivalFocus?.seq ?? 0) + 1, tokenId: arrivedToken(next, ownTokens) } : state.arrivalFocus
    arrivalTokenId = null
    // `sceneName` entra SEMPRE, inclusive `undefined`: snapshot sem nome apaga o selo da cena anterior.
    // ESCONDER-SE: o mestre deixou — a ficha PEDIDA chega oculta para jogadores, e a espera acaba.
    // Só ela conta: outra ficha própria que o mestre já ocultou chega com `secret` em todo snapshot.
    const hide = state.hide
    const hideDone =
      hide?.phase === 'waiting' && ownTokens.includes(hide.tokenId) && next.tokens.some((t) => t.id === hide.tokenId && t.secret === true)
    // A ficha pedida mudou de dono: o pedido não tem mais a quem valer, e a espera travaria o botão.
    const hideLost = hide?.phase === 'waiting' && !ownTokens.includes(hide.tokenId)
    if (hideDone || hideLost) clearHideTimer()
    // PORTAS POR ATRAVESSAR: só id de porta do mapa que chegou (mestre com bug ou mensagem forjada não marca parede).
    // `isMapShape` não confere `walls`: recorte sem o campo chega aqui sem ele, e aí não há porta a marcar.
    const walls: readonly unknown[] = Array.isArray(map.walls) ? map.walls : []
    const doorIds = new Set(walls.flatMap((w) => (isRecord(w) && w.door !== null && w.door !== undefined && typeof w.id === 'string' ? [w.id] : [])))
    const doorsToCross = porAtravessar.filter((id) => doorIds.has(id))
    // OBJETOS LEMBRADOS (J5): do recorte do MESTRE (`map`); outra cena zera, e o
    // lembrado cujo centro ele vê agora sem o objeto vir no recorte é esquecido.
    const objetosLembrados = lembrar(state.objetosLembrados, map, vision)
    // O mapa chegou: quem pedia ficha já tem uma, e o pedido termina aqui.
    setState({
      status: 'playing',
      rev,
      map: next,
      objetosLembrados,
      vision,
      explored,
      ownTokens,
      partyTokens,
      concealed,
      glimpses,
      hazards,
      gatilhos,
      andares,
      luz,
      porAtravessar: doorsToCross,
      olhares,
      ondas,
      alto,
      batalha: batalha ? true : undefined,
      // MODO BATALHA (B6): fora da batalha não há caminho; o aviso do zerar só dentro da mesma batalha.
      caminhos: batalha ? caminhos : undefined,
      caminhosZerados: avisoDosCaminhosZerados(state.caminhos, batalha ? caminhos : undefined),
      sceneName,
      place,
      places,
      elsewhere,
      peek,
      waitingTokens,
      error: undefined,
      seatClaim: undefined,
      arrivalFocus,
      ...passageWatchAfter(next),
      ...(hideDone || hideLost ? { hide: undefined } : {}),
    })
  }

  /**
   * A ficha que atravessou o atalho: a que o host disse, se for dele e estiver
   * no mapa; senão (host antigo, sem `tokenId`) a primeira dele no mapa.
   */
  function arrivedToken(map: MapData, ownTokens: readonly string[]): string | null {
    const noMapa = (id: string) => ownTokens.includes(id) && map.tokens.some((t) => t.id === id)
    if (arrivalTokenId !== null && noMapa(arrivalTokenId)) return arrivalTokenId
    return ownTokens.find(noMapa) ?? null
  }

  /**
   * TELA RECUSADA (análise 18/11/2026, 2.2): o snapshot veio com `campo` torto e
   * foi descartado inteiro; a tela fica na de antes. Diz ao mestre QUAL campo
   * (só o nome), no máximo uma vez por `VIEW_REJECTED_MIN_INTERVAL_MS`. Não
   * pede a tela de novo: o mesmo host mandaria o mesmo campo torto, em laço.
   */
  function recusarTela(campo: CampoDaTela): void {
    const at = Date.now()
    if (at - lastViewRejectedAt < VIEW_REJECTED_MIN_INTERVAL_MS) return
    if (send({ type: 'view.rejected', campo })) lastViewRejectedAt = at
  }

  /** Pede a tela inteira ao mestre, no máximo uma vez por `VIEW_RESYNC_MIN_INTERVAL_MS` (o limite dele). */
  function askResync(): void {
    const at = Date.now()
    if (at - lastResyncAt < VIEW_RESYNC_MIN_INTERVAL_MS) return
    if (send({ type: 'view.resync' })) lastResyncAt = at
  }

  /**
   * Só o que mudou, em cima da última tela do mestre (`received`). Base que
   * não é a nossa (mensagem perdida no caminho) ou patch que não encaixa: a
   * tela fica como está e pede a inteira. O patch só cobre mapa/visão/memória/
   * fichas próprias/oculto: o resto (vez, festa, perigo, nome da cena, lugares,
   * gatilhos, andares, relógio, vãos) segue com o que já está em `state`.
   */
  function applyPatch(data: Record<string, unknown>): void {
    const { rev, base } = data
    if (!isFiniteNumber(rev) || !isFiniteNumber(base) || rev <= state.rev) return
    if (received === null || received.rev !== base) {
      askResync()
      return
    }
    const map = data.map === undefined ? received.map : isMapPatchShape(data.map) ? applyMapPatch(received.map, data.map) : null
    if (map === null || !isMapShape(map)) {
      askResync()
      return
    }
    let explored = received.explored
    let exploredWire = received.exploredWire
    if (data.explored !== undefined) {
      const decoded = decodeExploration(data.explored)
      if (decoded === null) return askResync()
      explored = decoded
      exploredWire = data.explored as ExploredWire // as: `decodeExploration` acabou de validar o formato inteiro
    } else if (data.exploredEdits !== undefined) {
      // Só os trechos que mudaram, em cima do último explorado que veio no fio.
      if (exploredWire === undefined || !isExploredEdits(data.exploredEdits)) return askResync()
      const wire = applyExploredEdits(exploredWire, data.exploredEdits)
      const decoded = wire === null ? null : decodeExploration(wire)
      if (wire === null || decoded === null) return askResync()
      explored = decoded
      exploredWire = wire
    }
    const vision = data.vision === undefined ? received.vision : isVision(data.vision) ? data.vision : null
    const ownTokens = data.ownTokens === undefined ? received.ownTokens : isStringList(data.ownTokens) ? data.ownTokens : null
    const concealed = data.concealed === undefined ? received.concealed : isVision(data.concealed) ? data.concealed : null
    if (vision === null || ownTokens === null || concealed === null) return askResync()
    // PORTAS POR ATRAVESSAR no patch (caça 12/11, O2): ausente = as mesmas de antes; `[]` = nenhuma.
    const porAtravessar = data.porAtravessar === undefined ? (state.porAtravessar ?? []) : lerPortasPorAtravessar(data.porAtravessar)
    if (porAtravessar === null) return askResync()
    // QUEDA DO ALCANCE no patch: ausente = os mesmos de antes (conferidos de novo contra a visão nova); `[]` = nenhum.
    const olhares = lerOlhares(data.olhares === undefined ? state.olhares : data.olhares, vision.length)
    // CEGUEIRA no patch: ausente = as mesmas de antes; `[]` = nenhuma.
    const ondas = lerOndas(data.ondas === undefined ? state.ondas : data.ondas)
    // TERRENO ALTO no patch: ausente = o mesmo de antes; torto ou de outra tela = pede a inteira.
    const alto = data.alto === undefined ? received.alto : aplicarPatchDoAlto(received.alto, data.alto)
    if (alto === null) return askResync()
    // MODO BATALHA no patch (análise 18/11, 2.2): ausente = o mesmo de antes; `null` = nenhum; torto = pede a inteira.
    const caminhosLidos = data.caminhos === undefined || data.caminhos === null ? undefined : lerCaminhosDaBatalha(data.caminhos)
    if (caminhosLidos === null) return askResync()
    const caminhos = data.caminhos === undefined ? state.caminhos : caminhosLidos
    applySnapshot(
      rev,
      map,
      vision,
      explored,
      ownTokens,
      concealed,
      state.batalha === true,
      caminhos,
      state.partyTokens ?? [],
      state.hazards ?? [],
      state.sceneName,
      {},
      state.gatilhos ?? [],
      state.andares,
      state.luz,
      state.glimpses ?? [],
      state.elsewhere ?? [],
      state.peek,
      state.waitingTokens ?? [],
      porAtravessar,
      olhares,
      alto,
      ondas,
      exploredWire,
    )
  }

  /** Desfaz o movimento recusado. `false` = pedido desconhecido (já resolvido, ou de antes de trocar de cena). */
  /** LAVA: a água que barrou este passo (a primeira do trecho, entre as que ele vê) é lava? */
  function lavaNoPasso(move: PendingMove): boolean {
    const map = state.map
    if (!map) return false
    const token = map.tokens.find((t) => t.id === move.tokenId)
    const piso = token?.piso ?? 0
    return aguaDoRecorteQueBarra(map.aguas, map.grid, piso, { x: move.prevX, y: move.prevY }, { x: move.x, y: move.y })?.liquido === 'lava'
  }

  function handleRejected(reqId: string, reason: unknown): boolean {
    const move = pending.get(reqId)
    if (!move) return false
    // Trecho recusado: a caminhada para na última esquina aceita.
    if (walk?.reqId === reqId) stopWalk()
    const newer = hasNewerPending(reqId, move.tokenId)
    pending.delete(reqId)
    // Motivo que esta versão não conhece: desfaz igual, só não inventa frase.
    if (isMoveRejection(reason)) showMoveNotice(reason === 'agua' && lavaNoPasso(move) ? 'lava' : reason)
    if (newer) {
      // Um movimento mais novo do mesmo token parte desta posição: herda o "anterior".
      newer.prevX = move.prevX
      newer.prevY = move.prevY
      return true
    }
    if (state.map) setState({ map: withTokenAt(state.map, move.tokenId, move.prevX, move.prevY) })
    return true
  }

  function handleAccepted(reqId: string, x: number, y: number): void {
    const move = pending.get(reqId)
    if (!move) return
    const newer = hasNewerPending(reqId, move.tokenId)
    pending.delete(reqId)
    continueWalk(reqId, x, y)
    if (newer) {
      newer.prevX = x
      newer.prevY = y
      return
    }
    if (state.map) setState({ map: withTokenAt(state.map, move.tokenId, x, y) })
  }

  /**
   * Edita o próprio token: valida a posse aqui, envia e aplica LOCAL na hora.
   *
   * Otimista igual ao movimento (`requestMove`), e pelo mesmo motivo: a tela
   * precisa responder ao gesto sem esperar a volta do mestre. O snapshot
   * seguinte é a autoridade e sobrescreve — se o mestre recusar, a tela volta
   * sozinha no próximo `rev`.
   */
  function editOwnToken(tokenId: string, message: PlayerMessage, patch: Partial<Token>, fichaDePersonagem = false): boolean {
    const map = state.map
    if (state.status !== 'playing' || !map) return false
    if (!(state.ownTokens ?? []).includes(tokenId)) return false
    // Ficha emprestada (ajudante contratado, com `contrato`, ou NPC emprestado,
    // com `emprestada`) é do mestre: o host recusa, e a tela nem tenta.
    // `fichaDePersonagem`: a peça do acervo (NPC) ligada a personagem do tipo
    // Jogador chega `emprestada`, mas é dele para quem o host já a aceita.
    if (!map.tokens.some((t) => t.id === tokenId && t.contrato === undefined && (fichaDePersonagem || t.emprestada !== true))) return false
    if (!send(message)) return false
    setState({ map: withTokenPatch(map, tokenId, patch) })
    return true
  }

  /**
   * MINHAS PISTAS. O caderno vale também aguardando (é do jogador, não da
   * cena); cartão de colega, lista e resultado só com o mapa na tela.
   */
  function handleClueMessage(data: unknown): void {
    const msg = parseClueMessage(data)
    if (msg === null) return
    switch (msg.type) {
      case 'clues.book':
        setState({ clues: msg.clues })
        return
      case 'clue.added':
        setState({ clues: withClue(state.clues ?? [], msg.clue) })
        return
      case 'clue.shown': {
        // A pista fica no caderno de qualquer jeito; o cartão só abre com o mapa na tela.
        const clues = withClue(state.clues ?? [], msg.clue)
        setState(state.status === 'playing' ? { clues, shownClue: { id: nextNoticeId++, from: msg.from, clue: msg.clue } } : { clues })
        return
      }
      case 'clue.peers': {
        // Só quem pediu espera a lista: resposta atrasada de um cartão já fechado não reabre nada.
        // A mesma pergunta serve ao cartão da pista, ao "Mostrar meu mapa a…" e à
        // régua: cada um só recebe a sua se estava esperando.
        const ready: CluePeers = { phase: 'ready', names: msg.names }
        const patch: Partial<PlayerState> = {}
        if (state.cluePeers?.phase === 'loading') patch.cluePeers = ready
        if (state.mapPeers?.phase === 'loading') patch.mapPeers = ready
        if (state.routePeers?.phase === 'loading') patch.routePeers = ready
        if (patch.cluePeers !== undefined || patch.mapPeers !== undefined || patch.routePeers !== undefined) setState(patch)
        return
      }
      case 'clue.show.result':
        if (state.clueShow?.phase !== 'sending' || state.clueShow.to !== msg.to) return
        setState({ clueShow: { to: msg.to, phase: msg.ok ? 'ok' : msg.reason === 'too_soon' ? 'too_soon' : 'failed' } })
        return
    }
  }

  /**
   * VOLTO JÁ: o estado que o host guarda. `travelPending` devolve o "Aguardando
   * o mestre…" que a retomada tinha apagado — o pedido ficou suspenso lá.
   */
  function handleAway(away: boolean, travelPending: boolean): void {
    if (travelPending && state.travel?.phase !== 'waiting') {
      clearTravelTimer()
      setState({ travel: { id: nextNoticeId++, phase: 'waiting', direct: false, passe: false } })
    }
    if (!away) {
      wantsBack = false
      if (state.away !== undefined) setState({ away: undefined })
      return
    }
    // Apertou "Voltar" com o socket caído: a retomada ainda o vê fora, e a volta sai agora.
    if (wantsBack) {
      send({ type: 'away', away: false })
      return
    }
    if (state.away !== true) setState({ away: true })
  }

  /** CORREIO: só quem pediu espera a resposta; a atrasada de um pedido que já acabou não muda nada. */
  function handleLetterMessage(data: unknown): void {
    const msg = parseLetterMessage(data)
    if (msg === null) return
    if (msg.type === 'letter.peers') {
      if (state.letterPeers?.phase === 'loading') setState({ letterPeers: { phase: 'ready', names: msg.names } })
      return
    }
    const sending = state.letterSend
    if (sending?.phase !== 'sending' || sending.to !== msg.to) return
    setState({ letterSend: { ...sending, phase: msg.ok ? 'ok' : (msg.reason ?? 'failed') } })
  }

  /**
   * CHAT: `chat.history` troca a lista inteira do canal (entrou, voltou ou
   * trocou de cena); `chat.msg` soma uma linha, e só ela acende a menção (a
   * história é o que ele já teve a chance de ver; ela só devolve a marca que
   * ele tinha antes do `welcome`). A resposta de um envio que não é o que
   * espera não muda nada.
   */
  function handleChatMessage(data: unknown): void {
    const msg = parseChatMessage(data)
    if (msg === null) return
    if (msg.type === 'chat.send.result') {
      const sending = state.chatSend
      if (sending?.phase !== 'sending' || sending.reqId !== msg.reqId) return
      setState({ chatSend: { ...sending, phase: msg.ok ? 'ok' : (msg.reason ?? 'failed') } })
      return
    }
    const log = state.chat ?? EMPTY_CHAT_LOG
    if (msg.type === 'chat.history') {
      const before = chatUnreadBeforeWelcome[msg.channel]
      chatUnreadBeforeWelcome = withUnreadChannel(chatUnreadBeforeWelcome, msg.channel, [])
      setState({ chat: withChatChannel(log, msg.channel, msg.messages), chatUnread: unreadAfterHistory(state.chatUnread, before, msg.channel, msg.messages) })
      return
    }
    if (msg.type === 'chat.delete') {
      // O mestre apagou: a linha sai da lista, e a marca de menção dela junto.
      const list = log[msg.channel]
      if (!list.some((known) => known.id === msg.id)) return
      const next = list.filter((known) => known.id !== msg.id)
      setState({ chat: withChatChannel(log, msg.channel, next), chatUnread: unreadKeptIn(state.chatUnread, msg.channel, next) })
      return
    }
    const entry = msg.msg
    const list = log[msg.channel]
    // A mesma linha duas vezes (a história e a mensagem se cruzaram) aparece uma vez só.
    if (list.some((known) => known.id === entry.id)) return
    const next = [...list, entry].slice(-CHAT_HISTORY_MAX)
    const kept = unreadKeptIn(state.chatUnread, msg.channel, next)
    const mentionsMe = state.selfName !== undefined && entry.mentions.includes(state.selfName)
    if (!mentionsMe) {
      setState({ chat: withChatChannel(log, msg.channel, next), chatUnread: kept })
      return
    }
    const base = kept ?? NO_CHAT_UNREAD
    setState({ chat: withChatChannel(log, msg.channel, next), chatUnread: withUnreadChannel(base, msg.channel, [...base[msg.channel], entry.id]) })
  }

  /**
   * Algum pedido além do chat espera a resposta do host: passo no ar, carta,
   * pista, mapa, rota, cadeado, marca ou espiada. Um `invalid_message` que
   * chega agora pode ser dele. Espera por decisão do mestre (chamada, viagem,
   * ação, esconder) não conta: o erro de um pedido torto vem logo depois dele.
   * Pedido sem resposta (porta, sinal, nota) não dá para saber.
   */
  function hasOtherRequestInFlight(): boolean {
    return (
      pending.size > 0 ||
      state.letterSend?.phase === 'sending' ||
      state.clueShow?.phase === 'sending' ||
      state.mapShare?.phase === 'sending' ||
      state.routeShow?.phase === 'sending' ||
      state.lockAnswer?.phase === 'sending' ||
      state.markPlace?.phase === 'sending' ||
      state.pinPeek?.phase === 'waiting'
    )
  }

  /**
   * CONTAS: o segredo do aparelho (guardado para a próxima entrada sem PIN) ou
   * a recusa da entrada com conta. Aparelho recusado sai do storage: o mestre
   * o esqueceu, e insistir com ele só daria a mesma recusa.
   */
  function handleAccountMessage(data: unknown): void {
    if (isTable || options.conta === undefined) return
    const msg = parseAccountHostMessage(data)
    if (msg === null) return
    if (msg.type === 'account.device') {
      writeAparelho(storage, { nome: name, token: msg.token })
      return
    }
    if (msg.reason === 'device') writeAparelho(storage, null)
    clearReconnectTimers()
    // Fim de sessão: a chave da mídia não serve mais, e some antes de quem ouve o estado saber do erro.
    chaveDaMidia = null
    setState({ status: 'error', error: `account_${msg.reason}`, reconnecting: undefined })
  }

  function handleMessage(raw: unknown): void {
    if (typeof raw !== 'string') return
    let data: unknown
    try {
      data = JSON.parse(raw)
    } catch {
      return
    }
    if (!isRecord(data)) return
    switch (data.type) {
      case 'welcome':
        // Só mestre antigo (que não conhece a tela da mesa) manda `welcome` a
        // ela: a tela não vira jogador por isso, e a espera vem logo atrás.
        if (isTable) return
        if (typeof data.playerId !== 'string' || typeof data.resumeToken !== 'string') return
        writeResume(storage, { code, token: data.resumeToken })
        // CONTAS: entrou — o PIN não vai mais; a volta de queda usa o aparelho (ou o resume).
        pendingPin = null
        pendingBilhete = null
        // O mestre aceitou (de novo): fim da volta automática, se havia uma.
        clearReconnectTimers()
        // Outro playerId: o mestre disse "É ela" e a "Ana (2)" virou a Ana. O
        // host esqueceu os pedidos da "Ana (2)"; a espera deles mentiria para sempre.
        if (state.playerId !== undefined && state.playerId !== data.playerId) forgetWaitingRequests()
        // MINHAS NOTAS: outra pessoa nesta tela não herda as notas da anterior (o host manda as dela, se houver).
        // A mesma pessoa de volta, com a lista mudada fora do ar, manda a dela: o host só manda a guardada se tiver nota.
        if (state.playerId !== undefined && state.playerId !== data.playerId) forgetMyNotes()
        else if (myNotesDirty) scheduleMyNotes(0)
        // O pedido de ficha morre no host com a queda: a espera dele mentiria para sempre.
        // A lista de fichas livres também: o host conta o que mandou POR CONEXÃO,
        // e a desta começa vazia; a velha mostraria como livre a ficha de outro.
        // O chat idem: as duas listas recomeçam vazias e o host só manda a
        // história que tem linha. As marcas esperam a história do canal delas.
        chatUnreadBeforeWelcome = state.chatUnread ?? NO_CHAT_UNREAD
        setState({
          playerId: data.playerId,
          status: state.status === 'playing' ? 'playing' : 'waiting',
          reconnecting: undefined,
          seatClaim: undefined,
          seatOptions: undefined,
          chat: EMPTY_CHAT_LOG,
          chatUnread: undefined,
          // CHAT: o nome da sala ("Ana (2)") é o que as menções do host usam.
          ...(isRoomName(data.name) ? { selfName: data.name } : {}),
        })
        // LOJA: o "Quero" também morre no host com a queda — esperando, travaria os botões para sempre.
        if (state.compra?.phase === 'sent') {
          clearCompraTimer()
          setState({ compra: undefined })
        }
        // TROCA: a oferta também morre no host com a queda — o cartão ofereceria o que ninguém espera.
        forgetTrade()
        // FICHA DE PERSONAGEM: o pedido que estava no ar não terá resposta; a tela continua com o rascunho.
        perderEnvioDePersonagem()
        // LINHA 6 DO LABORATÓRIO: o host conta as criadas que mandou POR CONEXÃO e só manda a lista que tem alguma.
        receberCriadasDasFichas([])
        // AJUSTE RÁPIDO: idem, e a ficha otimista volta ao que a mesa tem.
        perderAjustes()
        // LIVRO DE REGRAS: idem — as partes que faltavam morreram com a conexão.
        falharLivro()
        return
      case 'lobby.waiting':
        arrivalFromMapId = null
        arrivalTokenId = null
        forgetTrade()
        clearSignalTimers()
        clearLaserTimer()
        clearPlayerLasers()
        resetOwnLaser()
        clearDoorNotice()
        clearMoveNotice()
        clearTravelTimer()
        clearPassageOpenedTimer()
        clearItemTimer()
        clearCompraTimer()
        clearLeverTimer()
        clearHazardNotice()
        clearCallTimer()
        clearHideTimer()
        forgetPointActions()
        clearNoiseTimer()
        clearSecretCheckNotice()
        dropQueuedSecretChecks()
        clearMapSharedTimer()
        clearLockTimer()
        clearMarkTimer()
        clearTokenAction()
        clearWaitEndedTimer()
        clearSharedRouteTimer()
        // BATALHA F1: sem cena, sem ordem dos turnos.
        esquecerBatalha()
        // O teste secreto sai junto: sem mapa não há cartão; o host manda de novo, logo depois do próximo mapa, o que ele ainda não respondeu.
        // Da espera só se sai por snapshot inteiro: patch nenhum parte dela.
        received = null
        setState({
          item: undefined,
          // Sem ficha, não há "Quero" que chegue: o host também o esqueceu com a ficha.
          compra: undefined,
          lever: undefined,
          // Sem ficha, não há o que esconder: a espera e a recusa saem.
          hide: undefined,
          // Sem cena, nenhum alarme de cena vale; o host manda de novo se ele voltar a uma.
          alarm: undefined,
          // Idem o texto de chegada: é da cena que ele deixou.
          arrival: undefined,
          status: 'waiting',
          map: undefined,
          objetosLembrados: undefined,
          vision: undefined,
          explored: undefined,
          ownTokens: undefined,
          partyTokens: undefined,
          elsewhere: undefined,
          concealed: undefined,
          peek: undefined,
          glimpses: undefined,
          // Os lugares ficam (são do jogador); só "onde estou agora" sai.
          sceneName: undefined,
          place: undefined,
          destinations: undefined,
          hazards: undefined,
          hazardNotice: undefined,
          gatilhos: undefined,
          andares: undefined,
          luz: undefined,
          porAtravessar: undefined,
          olhares: undefined,
          ondas: undefined,
          batalha: undefined,
          caminhos: undefined,
          batalhaIniciada: undefined,
          signals: undefined,
          laser: undefined,
          doorNotice: undefined,
          doorRequest: undefined,
          moveNotice: undefined,
          travel: undefined,
          noise: undefined,
          secretCheck: undefined,
          secretCheckNotice: undefined,
          playerLasers: undefined,
          shownClue: undefined,
          shownPin: undefined,
          cluePeers: undefined,
          clueShow: undefined,
          call: undefined,
          pointNotice: undefined,
          mapPeers: undefined,
          mapShare: undefined,
          mapShared: undefined,
          lockAnswer: undefined,
          markPlace: undefined,
          tokenAction: undefined,
          actedOn: undefined,
          doorReply: undefined,
          wait: undefined,
          waitEnded: undefined,
          waitingTokens: undefined,
          letterPeers: undefined,
          letterSend: undefined,
          // Sem ficha não há chat: o envio no ar sai junto (a recusa que vier
          // depois não acha quem a espera, e não aparece quando a ficha voltar).
          chatSend: undefined,
          // Sem mapa, a espiada pelo pino também sai.
          pinPeek: undefined,
          ...NO_PASSAGE_WATCH,
          ...NO_ROUTE,
        })
        clearPeekTimer()
        return
      case 'scene.changed':
        // O mestre deixou passar. Tudo o que era da cena de antes perde o
        // sentido: movimento ainda sem resposta (o `x`/`y` dele é do outro
        // mapa e seria reaplicado em cima do novo), sinais e laser. O mapa
        // novo vem no snapshot logo atrás.
        if (state.status !== 'playing') return
        arrivalFromMapId = state.map?.id ?? null
        arrivalTokenId = typeof data.tokenId === 'string' ? data.tokenId : null
        forgetSceneLocals()
        stopWalk()
        // BATALHA F1: a ordem era da cena de antes; a da cena nova (ou o `null`) vem logo atrás do snapshot.
        esquecerBatalha()
        clearPassageOpenedTimer()
        clearHazardNotice()
        // O ruído era da cena de antes: a direção dele não vale no mapa novo.
        clearNoiseTimer()
        clearLockTimer()
        clearMarkTimer()
        clearSharedRouteTimer()
        // A porta tocada ficou na cena de antes: o "Trancada" e os botões dele perdem o sentido.
        // O ponto do toque longo era da cena de antes: a época vira.
        // A lista de "Mostrar meu mapa a…" era de quem estava na cena de antes; a fechadura e a marca também.
        // As marcas de "me avise" também: o id do pino era de lá. E o caminho
        // de um colega e a lista da régua (os pontos eram do mapa de lá).
        // O cartão que o mestre mostrou era da cena de antes: fecha junto.
        setState({ shownPin: undefined, doorRequest: undefined, hazardNotice: undefined, noise: undefined, mapPeers: undefined, mapShare: undefined, lockAnswer: undefined, markPlace: undefined, sceneEpoch: state.sceneEpoch + 1, ...NO_PASSAGE_WATCH, ...NO_ROUTE })
        {
          // TEXTO DE CHEGADA: o da cena nova, ou nenhum — o cartão da cena de
          // antes não fica aberto por cima de outro lugar.
          const chegada = parseArrivalText(data.chegada)
          setState({ arrival: chegada === null ? undefined : { id: nextNoticeId++, text: chegada } })
        }
        // A espiada era do pino de lá: atravessou, ela perde o sentido.
        clearPeekTimer()
        setState({ pinPeek: undefined })
        // Levado pelo mestre, "Você chegou" mentiria: ele não pediu para ir.
        // Reunido pelo mestre: outro aviso, porque ele não foi levado sozinho.
        // A bordo do veículo que outro jogador dirigiu: nem um nem outro.
        {
          const fase = travelPhaseOfSceneChange(data.by)
          showTravelAnswer({ id: nextNoticeId++, phase: fase })
          // TRANSIÇÃO ESPECIAL: só na chegada pedida pelo próprio jogador. O mapa novo vem no snapshot logo atrás.
          if (fase === 'arrived' && transicaoDoPedido !== undefined) setState({ transicao: transicaoATocar(transicaoDoPedido) })
          transicaoDoPedido = undefined
        }
        return
      case 'pin.peek.view':
      case 'pin.peek.rejected':
        handlePeekMessage(data)
        return
      case 'pin.travel.pending':
        // A passagem livre virou pedido ao mestre (barrada do outro lado):
        // "Passando…" mentiria. Só vale com o pedido no ar — aviso atrasado,
        // depois da resposta, não reabre a espera.
        if (state.status !== 'playing' || state.travel?.phase !== 'waiting') return
        // Sem `clearTravelTimer`: a espera não tem prazo, e o único timer possível
        // aqui seria o da batida da passagem livre, que já disparou (é ele que manda o pedido).
        // Nem "Passando…" nem "Conferindo o passe…": o host já disse que é pedido ao
        // mestre. `cancelling` segue o do pedido no ar (o "Desistir" já tocado continua valendo).
        setState({ travel: { ...state.travel, id: nextNoticeId++, direct: false, passe: false } })
        return
      case 'pin.travel.denied': {
        if (state.status !== 'playing') return
        // Motivo estragado não segura a recusa: ele não passou, e lê o "não deixou" de sempre.
        const text = parseTravelDenyText(data.text)
        showTravelAnswer(text === undefined ? { id: nextNoticeId++, phase: 'denied' } : { id: nextNoticeId++, phase: 'denied', text })
        return
      }
      case 'pin.travel.rejected': {
        if (state.status !== 'playing') return
        const { reason } = data
        if (reason !== 'unavailable' && reason !== 'pending' && reason !== 'too_soon' && reason !== 'far' && reason !== 'congelado' && reason !== 'a_bordo') return
        showTravelAnswer({ id: nextNoticeId++, phase: 'rejected', reason })
        return
      }
      case 'pin.travel.cancelled': {
        if (state.status !== 'playing') return
        const { reason } = data
        if (reason !== 'player' && reason !== 'far') return
        showTravelAnswer({ id: nextNoticeId++, phase: 'cancelled', reason })
        return
      }
      case 'pin.answer.result': {
        // Só a resposta da tentativa que está no ar, no pino dela: resposta
        // atrasada de um cartão já fechado não reabre nada.
        const waiting = state.lockAnswer
        if (waiting?.phase !== 'sending' || data.pinId !== waiting.pinId || typeof data.ok !== 'boolean') return
        clearLockTimer()
        const phase: LockAnswerPhase = data.ok ? 'open' : data.reason === 'too_soon' ? 'too_soon' : 'wrong'
        setState({ lockAnswer: { pinId: waiting.pinId, phase } })
        return
      }
      case 'mark.place.result': {
        // Só a resposta da marca que está no ar: resposta atrasada de um
        // formulário já fechado não reabre nada.
        if (state.markPlace?.phase !== 'sending') return
        const result = parseMarkPlaceResult(data)
        if (result === null) return
        clearMarkTimer()
        setState({ markPlace: result.ok ? { phase: 'ok' } : { phase: 'refused', reason: result.reason } })
        return
      }
      case 'pin.show': {
        // Mesma regra do recado: só quem joga tem tela de cartão.
        if (state.status !== 'playing') return
        const shown = parsePinShow(data)
        if (shown === null) return
        setState({ shownPin: { id: nextNoticeId++, pin: shown.pin } })
        return
      }
      case 'cenario.ler': {
        if (state.status !== 'playing') return
        const lido = parseCenarioLer(data)
        if (lido === null) return
        setState({ cenarioLido: { id: nextNoticeId++, pinId: lido.pinId, nome: lido.nome, texto: lido.texto } })
        return
      }
      case 'scene.note': {
        // O host só manda a quem joga; fora do jogo não há tela de cartão.
        if (state.status !== 'playing') return
        const note = parseSceneNote(data)
        if (note === null) return
        const book = state.notebook ?? []
        // CORREIO: o bilhete de um colega leva quem escreveu e por onde; recado do mestre, só id e texto.
        const sender = note.from !== undefined && note.via !== undefined ? { from: note.from, via: note.via } : {}
        // Recado só para ele leva a marca: a tela diz "Só para você".
        const onlyYou = note.onlyYou === true ? { onlyYou: true as const } : {}
        const open: OpenNote = { id: note.id, text: note.text, ...sender, ...onlyYou }
        // Já guardado (o host reenvia o último recado da cena na volta): reabre o cartão, sem repetir nem virar "novo".
        if (book.some((entry) => entry.id === note.id)) {
          setState({ note: open })
          return
        }
        // Mestre antigo não manda a hora: vale a da chegada.
        const entry: NoteEntry = { id: note.id, text: note.text, at: note.at ?? Date.now(), ...sender }
        setState({
          note: open,
          notebook: [...book, entry].slice(-NOTEBOOK_MAX_NOTES),
          unreadNotes: [...(state.unreadNotes ?? []), note.id].slice(-NOTEBOOK_MAX_NOTES),
        })
        return
      }
      case 'abalo': {
        // Mesma regra do recado: só quem joga tem tela de cartão.
        if (state.status !== 'playing') return
        const abalo = parseAbalo(data)
        if (abalo === null) return
        const card: NonNullable<PlayerState['note']> = { id: abalo.id, text: abalo.text }
        if (abalo.seta !== undefined) card.seta = abalo.seta
        if (abalo.forte) card.forte = true
        const book = state.notebook ?? []
        if (book.some((entry) => entry.id === abalo.id)) {
          setState({ note: card })
          return
        }
        setState({
          note: card,
          notebook: [...book, { id: abalo.id, text: abalo.text, at: abalo.at }].slice(-NOTEBOOK_MAX_NOTES),
          unreadNotes: [...(state.unreadNotes ?? []), abalo.id].slice(-NOTEBOOK_MAX_NOTES),
        })
        return
      }
      case 'notes.book': {
        // Vale também aguardando: o caderno é do jogador, não da cena.
        const book = parseNotebook(data)
        if (book === null) return
        // Recado que o host já tinha é história, não novidade: só o que ainda estava por ler e continua na lista segue novo.
        const kept = new Set(book.notes.map((entry) => entry.id))
        const stillUnread = (state.unreadNotes ?? []).filter((id) => kept.has(id))
        // CORREIO: o bilhete que chegou com o jogador fora do ar (ou aguardando) vem marcado, e acende o ponto.
        const arrivedUnseen = (book.unread ?? []).filter((id) => !stillUnread.includes(id))
        setState({ notebook: book.notes, unreadNotes: [...stillUnread, ...arrivedUnseen].slice(-NOTEBOOK_MAX_NOTES) })
        return
      }
      case 'notes.away': {
        // Vale também aguardando: o cartão espera o mapa, os recados já são dele.
        const away = parseNotesAway(data)
        if (away === null) return
        const ids = away.notes.map((entry) => entry.id)
        setState({
          // Cartão ainda aberto de uma volta anterior: soma, não troca.
          awayNotes: appendNotes(state.awayNotes ?? [], away.notes, AWAY_NOTES_MAX),
          // O host já manda no `notes.book`; mestre que não mandasse não perde o recado.
          notebook: appendNotes(state.notebook ?? [], away.notes, NOTEBOOK_MAX_NOTES),
          unreadNotes: appendIds(state.unreadNotes ?? [], ids),
        })
        return
      }
      case 'clue.added':
      case 'clues.book':
      case 'clue.shown':
      case 'clue.peers':
      case 'clue.show.result':
        handleClueMessage(data)
        return
      case 'letter.peers':
      case 'letter.send.result':
        handleLetterMessage(data)
        return
      case 'mynotes.book':
      case 'mynotes.rejected':
        handleMyNotesMessage(data)
        return
      case 'chat.history':
      case 'chat.msg':
      case 'chat.send.result':
      case 'chat.delete':
        handleChatMessage(data)
        return
      case 'dice.rolled': {
        // Vale também aguardando, como o caderno: a rolagem é da mesa, não da cena.
        const rolled = parseDiceRolled(data)
        if (rolled === null) return
        setState({ diceRolls: [...(state.diceRolls ?? []), rolled.roll].slice(-DICE_FEED_MAX) })
        return
      }
      case 'colecoes': {
        // Vale também aguardando, como o caderno: a coleção é do jogador, não da cena.
        const msg = parseColecoesMessage(data)
        if (msg !== null) setState({ colecoes: msg.colecoes })
        return
      }
      case 'condicoes.criadas': {
        // LINHA 6 DO LABORATÓRIO (a (g) da LC-3c fora da batalha): as criadas que as fichas dele nomeiam, com ou sem
        // batalha; a mochila diz o que a criada faz. Vale também aguardando: é das fichas dele, não da cena.
        if (isTable) return
        const msg = parseCondicoesCriadasMessage(data)
        if (msg !== null) receberCriadasDasFichas(msg.condicoes)
        return
      }
      // FICHA DE PERSONAGEM: valem também aguardando — a ficha é do jogador, não da cena.
      case 'rpg.sistema': {
        const msg = parseSistemaDeRpgMessage(data)
        if (msg === null) return
        // Sistema novo (ou o mesmo de novo, na volta da conexão): o livro de antes pode não ser mais o dele.
        chegadaDoLivro = null
        clearLivroTimer()
        setState({ sistemaDeRpg: msg.sistema, resumoDoLivro: msg.livro, livroDeRegras: undefined })
        return
      }
      case 'livro.parte':
        receberParteDoLivro(data)
        return
      case 'livro.recusa': {
        const msg = parseLivroRecusa(data)
        if (msg !== null && chegadaDoLivro !== null && chegadaDoLivro.reqId === msg.reqId) falharLivro()
        return
      }
      case 'personagens': {
        const msg = parsePersonagensMessage(data)
        if (msg !== null) setState({ personagens: { personagens: msg.personagens, tokens: msg.tokens } })
        return
      }
      case 'personagem.resultado': {
        const msg = parsePersonagemResultado(data)
        if (msg !== null && !responderAjuste(msg.reqId, msg.ok)) responderEnvioDePersonagem(msg.reqId, msg.ok, msg.personagemId)
        return
      }
      case 'map.shared':
      case 'map.share.result':
      case 'map.given':
        handleMapShareMessage(data)
        return
      case 'token.action.answer':
      case 'token.action.rejected':
      case 'token.action.notice':
        // Sem mapa na tela não há pedido esperando (a espera do lobby já o apagou).
        if (state.status === 'playing') handleTokenActionMessage(data)
        return
      case 'route.shown':
      case 'route.show.result':
        handleRouteMessage(data)
        return
      case 'room.text': {
        // Mesma regra do recado: só quem joga tem tela de cartão.
        if (state.status !== 'playing') return
        const roomText = parseRoomText(data)
        if (roomText === null) return
        setState({ roomText: { id: roomText.id, title: roomText.title, text: roomText.text } })
        return
      }
      case 'scene.alarm': {
        // Mesma regra do recado: fora do jogo não há tela onde o alarme fique.
        if (state.status !== 'playing') return
        const alarm = parseSceneAlarm(data)
        if (alarm === null) return
        setState({ alarm: { id: alarm.id, text: alarm.text } })
        return
      }
      case 'scene.alarm.end': {
        const end = parseSceneAlarmEnd(data)
        // Fim de OUTRO alarme (atrasado, já substituído): o aberto fica.
        if (end === null || state.alarm?.id !== end.id) return
        setState({ alarm: undefined })
        return
      }
      case 'scene.paused':
        // Aceito em qualquer estado, e o `lobby.waiting` não apaga: o host só
        // manda quando MUDA, então guardar o último é o que mantém os dois
        // lados de acordo (voltar à cena pausada não reenvia `true`).
        if (typeof data.paused !== 'boolean') return
        setState({ paused: data.paused ? true : undefined })
        return
      case 'party.update': {
        // Vale também na espera: é a lista que ele vê assim que ganhar ficha.
        const party = parsePartyUpdate(data)
        if (party === null) return
        setState({ party: party.members })
        return
      }
      case 'seat.options': {
        // Vale na espera; jogando, fica guardada: o host compara a volta à espera com ela e reenvia se mudou (vazia também).
        const options = parseSeatOptions(data)
        if (options === null) return
        setState({ seatOptions: options.tokens })
        return
      }
      case 'seat.claim.state': {
        // Só responde a um pedido que esta tela fez: sem pedido, nada a mostrar.
        const claim = state.seatClaim
        if (claim === undefined || state.status !== 'waiting' || !isSeatClaimState(data.state)) return
        setState({ seatClaim: { ...claim, phase: data.state } })
        return
      }
      case 'call.state':
        handleCallState(data)
        return
      case 'call.reply': {
        // A resposta do mestre ao chamado: o mesmo cartão do recado, e a mão apaga.
        if (state.status !== 'playing') return
        const reply = parseCallReply(data)
        if (reply === null) return
        clearCallTimer()
        setState({ note: { id: reply.id, text: reply.text }, call: undefined })
        return
      }
      case 'danca.convite':
      case 'danca.estado':
      case 'danca.comecar':
      case 'danca.pausa':
      case 'danca.retoma':
      case 'danca.encerra':
      case 'danca.colegas':
      case 'danca.desfecho': {
        // A tela da mesa só olha: a dança é de quem o mestre chamou.
        if (isTable) return
        const msg = parseDancaHostMessage(data)
        if (msg === null) return
        const danca = receberDanca(state.danca, msg, performance.now())
        if (danca !== state.danca) setState({ danca })
        return
      }
      case 'fogo.convite':
      case 'fogo.estado':
      case 'fogo.comecar':
      case 'fogo.entradas':
      case 'fogo.sair':
      case 'fogo.pausa':
      case 'fogo.retoma':
      case 'fogo.encerra':
      case 'fogo.desfecho':
      case 'fogo.recusado': {
        // A tela da mesa só olha: o fogo é de quem o mestre chamou.
        if (isTable) return
        const msg = parseFogoHostMessage(data)
        if (msg === null) return
        if (msg.type === 'fogo.recusado') {
          if (state.status !== 'playing') return
          const id = nextNoticeId++
          setState({ fogoRecusado: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            if (state.fogoRecusado?.id === id) setState({ fogoRecusado: undefined })
          }, FOGO_RECUSA_AVISO_MS)
          return
        }
        if (msg.type === 'fogo.entradas' || msg.type === 'fogo.sair') {
          // Só a sessão que está na tela: a de antes é atrasada e cai.
          if (state.fogo?.sessao !== msg.sessao) return
          for (const ouvinte of ouvintesDoFogo) ouvinte(msg)
          return
        }
        const fogo = receberFogo(state.fogo, msg)
        if (fogo !== state.fogo) setState({ fogo })
        return
      }
      case 'bolha.convite':
      case 'bolha.estado':
      case 'bolha.comecar':
      case 'bolha.pausa':
      case 'bolha.retoma':
      case 'bolha.encerra':
      case 'bolha.desfecho':
      case 'bolha.recusado': {
        // A tela da mesa só olha: a bolha é de quem o mestre chamou.
        if (isTable) return
        const msg = parseBolhaHostMessage(data)
        if (msg === null) return
        if (msg.type === 'bolha.recusado') {
          if (state.status !== 'playing') return
          const id = nextNoticeId++
          setState({ bolhaRecusado: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            if (state.bolhaRecusado?.id === id) setState({ bolhaRecusado: undefined })
          }, BOLHA_RECUSA_AVISO_MS)
          return
        }
        const bolha = receberBolha(state.bolha, msg)
        if (bolha !== state.bolha) setState({ bolha })
        return
      }
      case 'alavanca.convite':
      case 'alavanca.estado':
      case 'alavanca.comecar':
      case 'alavanca.vivo':
      case 'alavanca.fim':
      case 'alavanca.encerra':
      case 'alavanca.recusado': {
        // A tela da mesa só olha: a alavanca é de quem o mestre chamou.
        if (isTable) return
        const msg = parseAlavancaHostMessage(data)
        if (msg === null) return
        if (msg.type === 'alavanca.recusado') {
          if (state.status !== 'playing') return
          const id = nextNoticeId++
          setState({ alavancaRecusado: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            if (state.alavancaRecusado?.id === id) setState({ alavancaRecusado: undefined })
          }, ALAVANCA_RECUSA_AVISO_MS)
          return
        }
        if (msg.type === 'alavanca.vivo') {
          // Só a sessão que está na tela: a de antes é atrasada e cai.
          if (state.alavanca?.sessao !== msg.sessao) return
          for (const ouvinte of ouvintesDaAlavanca) ouvinte(msg)
          return
        }
        const alavanca = receberAlavanca(state.alavanca, msg)
        if (alavanca !== state.alavanca) setState({ alavanca })
        return
      }
      case 'jogoDeMesa.mesa':
      case 'jogoDeMesa.recusado':
      case 'jogoDeMesa.convite':
      case 'jogoDeMesa.conviteFechado':
      case 'jogoDeMesa.estado':
      case 'jogoDeMesa.fim': {
        // A tela da mesa (TV) fica de fora na primeira entrega (PLANO.md, P5).
        if (isTable) return
        const msg = parseJogoDeMesaHostMessage(data)
        if (msg === null || state.status !== 'playing') return
        if (msg.type === 'jogoDeMesa.recusado') {
          const id = nextNoticeId++
          setState({ jogoDeMesaRecusada: { id, propId: msg.propId, motivo: msg.motivo } })
          setTimeout(() => {
            if (state.jogoDeMesaRecusada?.id === id) setState({ jogoDeMesaRecusada: undefined })
          }, PESCA_RECUSA_AVISO_MS)
          return
        }
        setState({ jogoDeMesa: receberJogoDeMesa(state.jogoDeMesa, msg) })
        return
      }
      case 'pesca.convite':
      case 'pesca.estado':
      case 'pesca.pausa':
      case 'pesca.retoma':
      case 'pesca.encerra':
      case 'pesca.recusado': {
        // A tela da mesa só olha: a pesca é de quem entrou nela.
        if (isTable) return
        const msg = parsePescaHostMessage(data)
        if (msg === null) return
        if (msg.type === 'pesca.recusado') {
          if (state.status !== 'playing') return
          const id = nextNoticeId++
          setState({ pescaRecusada: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            // Só apaga o próprio aviso: uma recusa nova no meio tem o seu tempo.
            if (state.pescaRecusada?.id === id) setState({ pescaRecusada: undefined })
          }, PESCA_RECUSA_AVISO_MS)
          return
        }
        const pesca = receberPesca(state.pesca, msg, performance.now())
        if (pesca !== state.pesca) setState({ pesca })
        return
      }
      case 'objeto.jogo':
      case 'objeto.desfecho':
      case 'objeto.recusado': {
        // A tela da mesa só olha: o objeto é de quem encostou.
        if (isTable) return
        const msg = parseObjetoHostMessage(data)
        if (msg === null || state.status !== 'playing') return
        if (msg.type === 'objeto.recusado') {
          const objetoAberto = state.objeto
          // Recusa da vitória (alguém abriu antes): a tela do jogo mostra; a do pedido vira aviso.
          if (objetoAberto !== undefined && objetoAberto.propId === msg.propId && objetoAberto.venceuEnviado) {
            setState({ objeto: { ...objetoAberto, recusa: msg.motivo } })
            return
          }
          const id = nextNoticeId++
          setState({ objetoRecusado: { id, propId: msg.propId, motivo: msg.motivo } })
          setTimeout(() => {
            if (state.objetoRecusado?.id === id) setState({ objetoRecusado: undefined })
          }, OBJETO_RECUSA_AVISO_MS)
          return
        }
        if (msg.type === 'objeto.jogo') {
          const { sessao, propId, jogo, nome, semente, dificuldade } = msg
          setState({ objeto: { sessao, propId, jogo, nome, semente, dificuldade, venceuEnviado: false, desfecho: null, recusa: null }, objetoRecusado: undefined })
          return
        }
        const emJogo = state.objeto
        if (emJogo === undefined || emJogo.sessao !== msg.sessao) return
        setState({ objeto: { ...emJogo, desfecho: msg.desfecho } })
        return
      }
      case 'documento.conteudo':
      case 'documento.recusado': {
        // A tela da mesa só olha: quem lê é quem encostou.
        if (isTable) return
        const msg = parseDocumentoHostMessage(data)
        if (msg === null || state.status !== 'playing') return
        const id = nextNoticeId++
        if (msg.type === 'documento.conteudo') {
          const { documento, guardado, noMapaId } = msg
          setState({ documento: noMapaId === undefined ? { id, documento, guardado } : { id, documento, guardado, noMapaId }, documentoRecusado: undefined })
          return
        }
        setState({ documentoRecusado: { id, motivo: msg.motivo } })
        setTimeout(() => {
          // Só apaga o próprio aviso: uma recusa nova no meio tem o seu tempo.
          if (state.documentoRecusado?.id === id) setState({ documentoRecusado: undefined })
        }, DOCUMENTO_RECUSA_AVISO_MS)
        return
      }
      case 'puzzle.vista':
      case 'puzzle.recusado':
      case 'puzzle.castigo':
      case 'puzzle.resolvido':
      case 'puzzle.fechado': {
        // A tela da mesa só olha: o puzzle é de quem encostou.
        if (isTable) return
        const msg = parsePuzzleHostMessage(data)
        if (msg === null || state.status !== 'playing') return
        receberPuzzle(msg)
        return
      }
      case 'tiro.convite':
      case 'tiro.estado':
      case 'tiro.inicio':
      case 'tiro.pausa':
      case 'tiro.retoma':
      case 'tiro.encerra':
      case 'tiro.recusado': {
        // A tela da mesa só olha: a barraca é de quem entrou nela.
        if (isTable) return
        const msg = parseTiroHostMessage(data)
        if (msg === null) return
        if (msg.type === 'tiro.recusado') {
          if (state.status !== 'playing') return
          const id = nextNoticeId++
          setState({ tiroRecusado: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            if (state.tiroRecusado?.id === id) setState({ tiroRecusado: undefined })
          }, TIRO_RECUSA_AVISO_MS)
          return
        }
        const tiro = receberTiro(state.tiro, msg, performance.now())
        if (tiro !== state.tiro) setState({ tiro })
        return
      }
      case 'midia.chave':
        // SONS AO VIVO (F5): o primeiro frame do servidor da sala. Torta some calada (e a boa de antes fica).
        if (typeof data.chave === 'string' && FORMA_DA_CHAVE_DA_MIDIA.test(data.chave)) chaveDaMidia = data.chave
        return
      case 'som.tocar':
      case 'som.parar':
      case 'som.pararTudo':
      case 'som.volume':
      case 'som.precarregar': {
        // SONS AO VIVO: a TV também toca (decisão de 23/10). Malformada some calada.
        const msg = parseSomHostMessage(data)
        if (msg === null) return
        guardarLoopVivo(msg)
        for (const ouvinte of ouvintesDosSons) ouvinte(msg)
        return
      }
      case 'secret.check': {
        // Mesma regra do recado: só com o mapa na tela há onde mostrar o cartão.
        if (state.status !== 'playing') return
        const check = parseSecretCheck(data)
        if (check === null) return
        receiveSecretCheck({ id: check.id, label: check.label })
        return
      }
      case 'secret.check.closed': {
        const closed = parseSecretCheckClosed(data)
        if (closed === null) return
        // Só fecha o cartão DESTE teste: um encerramento atrasado não apaga um pedido novo.
        if (state.secretCheck?.id === closed.id) {
          closeSecretCheckCard('closed')
          return
        }
        // Encerrado enquanto esperava na fila: sai sem aviso, ele nunca viu o cartão.
        queuedSecretChecks = queuedSecretChecks.filter((queued) => queued.id !== closed.id)
        return
      }
      case 'noise': {
        // Sem mapa na tela não há de onde ouvir.
        if (state.status !== 'playing') return
        const noise = parseNoiseMessage(data)
        if (noise === null) return
        showNoise(noise.id, noise.dir)
        return
      }
      case 'laser': {
        // Laser sem mapa na tela não tem onde aparecer.
        if (state.status !== 'playing') return
        const laser = parseLaserMessage(data)
        if (laser === null) return
        const now = Date.now()
        if ('from' in laser) {
          // Laser de OUTRO jogador: rastro próprio, na cor da ficha dele — nunca se mistura ao do mestre.
          // A `key` opaca separa os rastros; host antigo, sem ela, separa pelo nome.
          const origin = { key: laser.key ?? laser.from, label: laser.from, color: laser.color }
          const update: RemoteLaserUpdate = 'off' in laser ? { off: true } : { points: laser.points }
          updatePlayerLasers(applyRemoteLaser(pruneRemoteLasers(state.playerLasers ?? [], now), origin, update, now))
          return
        }
        const points = state.laser?.points ?? []
        if ('off' in laser) {
          // Não apaga na hora: o rastro que já estava na tela termina de sumir.
          if (state.laser !== undefined) updateLaser({ points: pruneLaserTrail(points, now), on: false })
          return
        }
        updateLaser({ points: appendLaserPoints(points, laser.points, now, LASER_SEND_INTERVAL_MS), on: true })
        return
      }
      case 'signal': {
        // Sinal sem mapa na tela não tem onde aparecer.
        if (state.status !== 'playing') return
        const { x, y, from, color } = data
        if (!isFiniteNumber(x) || !isFiniteNumber(y)) return
        if (typeof from !== 'string' || from.length > NAME_MAX_LENGTH) return
        if (typeof color !== 'string' || !SIGNAL_COLOR_PATTERN.test(color)) return
        // Só o `true` literal vale: o eco do próprio sinal que nenhum colega recebeu.
        addSignal(x, y, from, color, data.unheard === true)
        return
      }
      case 'point.action.answer':
      case 'point.action.rejected': {
        if (state.status !== 'playing') return
        const reply = parsePointActionReply(data)
        if (reply === null) return
        settlePointAction(reply)
        showPointNotice(
          reply.type === 'point.action.answer'
            ? { id: nextNoticeId++, phase: 'answered', action: reply.action, answer: reply.answer }
            : { id: nextNoticeId++, phase: 'rejected', reason: reply.reason },
        )
        return
      }
      case 'destinations': {
        // Marca sem mapa na tela não tem onde aparecer; torta não entra (a cor vai direto ao desenho).
        if (state.status !== 'playing') return
        const parsed = parseDestinationsMessage(data)
        if (parsed === null) return
        setState({ destinations: parsed.marks })
        return
      }
      case 'door.toggle.rejected': {
        // Aviso sem mapa na tela não tem onde aparecer.
        if (state.status !== 'playing') return
        const { reason } = data
        // A lista do protocolo (com o `ja_trancada` do J8): motivo novo não precisa ser repetido aqui.
        if (!isDoorToggleRejection(reason)) return
        if (typeof data.wallId !== 'string' || data.wallId.length === 0) return
        // A chave só vale no "Trancada" e só como texto curto: é o nome de um item da mochila.
        const key = reason === 'locked' ? cleanItemName(typeof data.key === 'string' ? data.key : '') : ''
        showDoorNotice(reason, data.wallId, key === '' ? undefined : key)
        return
      }
      case 'door.request.rejected': {
        if (state.status !== 'playing') return
        const { reason } = data
        const known = DOOR_REQUEST_REJECTIONS.find((r) => r === reason)
        if (known === undefined) return
        showDoorRequest(known)
        return
      }
      case 'token.hide.rejected': {
        if (state.status !== 'playing') return
        const { reason } = data
        const known = TOKEN_HIDE_REJECTIONS.find((r) => r === reason)
        if (known === undefined) return
        showHideRejection(known)
        return
      }
      case 'door.request.answer': {
        if (state.status !== 'playing') return
        const msg = parseDoorRequestAnswer(data)
        if (msg === null) return
        if (msg.reply === undefined) {
          showDoorRequest(msg.answer)
          return
        }
        // Com o texto do mestre (caça J3), a resposta vira cartão e fica até ele fechar (`dismissDoorReply`).
        // Sai a linha curta do pedido ("Pedido enviado"); um aviso de outro toque na porta, se houver, fica com o prazo dele.
        if (state.doorRequest !== undefined) clearDoorNotice()
        setState({ doorRequest: undefined, doorReply: { id: nextNoticeId++, answer: msg.answer, reply: msg.reply } })
        return
      }
      case 'pin.take.answer': {
        if (state.status !== 'playing') return
        if (data.answer === 'denied') {
          showItemNotice({ id: nextNoticeId++, phase: 'denied' })
          return
        }
        // O nome vai para a tela: só texto, aparado e no teto.
        if (data.answer !== 'taken' || typeof data.nome !== 'string') return
        const nome = cleanItemName(data.nome)
        if (nome === '') return
        // A miniatura só pela referência de mídia (a rota da sala serve só a pasta da mídia); o resto é ignorado.
        showItemNotice(ehRefDeMidia(data.imagem) ? { id: nextNoticeId++, phase: 'taken', nome, imagem: data.imagem } : { id: nextNoticeId++, phase: 'taken', nome })
        return
      }
      case 'pin.take.rejected': {
        if (state.status !== 'playing') return
        const reason = PIN_TAKE_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        showItemNotice({ id: nextNoticeId++, phase: 'rejected', reason })
        return
      }
      case 'pin.buy.answer': {
        if (state.status !== 'playing') return
        if (data.answer === 'denied') {
          answerCompra('denied')
          return
        }
        // O nome vai para a tela: só texto, aparado e no teto.
        if (data.answer !== 'sold' || typeof data.nome !== 'string') return
        const nome = cleanItemName(data.nome)
        if (nome === '') return
        answerCompra('sold', nome)
        return
      }
      case 'pin.buy.rejected': {
        if (state.status !== 'playing') return
        const reason = PIN_BUY_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        answerCompra(reason)
        return
      }
      case 'item.usar.result': {
        const responder = typeof data.reqId === 'string' ? usosPendentes.get(data.reqId) : undefined
        if (responder === undefined || typeof data.reqId !== 'string') return
        usosPendentes.delete(data.reqId)
        responder(data.ok === true ? null : typeof data.motivo === 'string' ? data.motivo.slice(0, ITEM_USAR_MOTIVO_MAX) : 'O mestre recusou')
        return
      }
      case 'mochila.resultado': {
        const resultado = parseMochilaResultado(data)
        const responder = resultado === null ? undefined : pedidosDaMochila.get(resultado.reqId)
        if (resultado === null || responder === undefined) return
        pedidosDaMochila.delete(resultado.reqId)
        responder(resultado.ok ? null : (resultado.motivo ?? 'O mestre recusou'))
        return
      }
      case 'troca.resultado': {
        // N1 da troca com NPC: a primeira resposta acaba a espera do pedido; a do mestre vem depois, no aviso.
        const resultado = parseTrocaResultado(data)
        if (resultado === null || state.status !== 'playing') return
        const oQue = resultado.oQue ?? 'o item'
        const quem = resultado.quem ?? 'o NPC'
        const motivo = resultado.motivo ?? MOTIVO_PADRAO_DA_RECUSA
        const notice: ItemNotice =
          resultado.estado === 'aguarda'
            ? { id: nextNoticeId++, phase: 'npc_pedido', oQue, quem }
            : resultado.estado === 'aceito'
              ? { id: nextNoticeId++, phase: 'npc_aceito', oQue, quem }
              : resultado.estado === 'recusado'
                ? { id: nextNoticeId++, phase: 'npc_recusado', motivo }
                : { id: nextNoticeId++, phase: 'npc_invalido', motivo }
        showItemNotice(notice)
        const responder = pedidosDaTroca.get(resultado.reqId)
        if (responder !== undefined && (resultado.estado === 'aguarda' || resultado.estado === 'invalido')) {
          pedidosDaTroca.delete(resultado.reqId)
          responder(resultado.estado === 'aguarda' ? null : motivo)
        }
        return
      }
      case 'troca.entregue': {
        // N2: "Hector 2 te entregou …", no lugar do aviso do item pego (com a miniatura).
        const entregue = parseTrocaEntregue(data)
        if (entregue === null || state.status !== 'playing') return
        const espera = state.item?.phase === 'sent' || state.item?.phase === 'npc_pedido' ? state.item : undefined
        const { type: _tipo, ...aviso } = entregue
        showItemNotice({ id: nextNoticeId++, phase: 'npc_entregou', ...aviso }, espera)
        return
      }
      case 'dar.devagar': {
        const devagar = parseDarDevagar(data)
        if (devagar !== null && state.status === 'playing') receberDarDevagar(devagar)
        return
      }
      case 'item.give.rejected': {
        if (state.status !== 'playing') return
        const reason = ITEM_GIVE_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        showItemNotice({ id: nextNoticeId++, phase: 'give_rejected', reason })
        return
      }
      case 'coins.give.rejected': {
        if (state.status !== 'playing') return
        const reason = COINS_GIVE_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        showItemNotice({ id: nextNoticeId++, phase: 'coins_rejected', reason })
        return
      }
      case 'item.given': {
        // DAR ITEM (decisão 8): "Você deu Faca a Bruno" a quem deu, "Ana deu Faca a você" a quem recebeu.
        if (state.status !== 'playing') return
        const msg = parseItemGivenMessage(data)
        if (msg === null) return
        // Um "Pegar" esperando o mestre volta à tela quando o aviso some: a espera continua no host.
        const espera = state.item?.phase === 'sent' ? state.item : undefined
        showItemNotice({ id: nextNoticeId++, phase: 'given', papel: msg.papel, verbo: msg.verbo, oQue: msg.oQue, quem: msg.quem }, espera)
        return
      }
      case 'trade.offer':
      case 'trade.closed':
        receiveTrade(data)
        return
      case 'pin.lever.answer': {
        if (state.status !== 'playing' || data.answer !== 'pulled') return
        showLeverNotice('pulled')
        return
      }
      case 'pin.lever.rejected': {
        if (state.status !== 'playing') return
        const reason = PIN_LEVER_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        showLeverNotice(reason)
        return
      }
      case 'snapshot':
      case 'delta': {
        if (!isFiniteNumber(data.rev)) return recusarTela('rev')
        if (!isMapShape(data.map)) return recusarTela('map')
        if (!isVision(data.vision)) return recusarTela('vision')
        // Campos aditivos: ausentes são tolerados (sem memória, sem "meus
        // personagens"); presentes e malformados descartam a mensagem inteira.
        let explored: Exploration | undefined
        if (data.explored !== undefined) {
          const decoded = decodeExploration(data.explored)
          if (decoded === null) return recusarTela('explored')
          explored = decoded
        }
        if (data.ownTokens !== undefined && !isStringList(data.ownTokens)) return recusarTela('ownTokens')
        if (data.concealed !== undefined && !isVision(data.concealed)) return recusarTela('concealed')
        if (data.glimpses !== undefined && !isVision(data.glimpses)) return recusarTela('glimpses')
        // MODO BATALHA: só `true` ou ausente; outro valor derruba a mensagem.
        if (data.batalha !== undefined && data.batalha !== true) return recusarTela('batalha')
        // CAMINHO ANDADO (B6): ausente = nenhum; malformado derruba a mensagem.
        const caminhos = data.caminhos === undefined ? undefined : lerCaminhosDaBatalha(data.caminhos)
        if (caminhos === null) return recusarTela('caminhos')
        if (data.partyTokens !== undefined && !isStringList(data.partyTokens)) return recusarTela('partyTokens')
        // ZONA DE PERIGO: ausente = nenhum perigo à vista; malformado derruba a mensagem.
        const hazards = data.hazards === undefined ? [] : parsePlayerHazards(data.hazards)
        if (hazards === null) return recusarTela('hazards')
        // O host nunca manda nome vazio (sem nome público o campo nem vem): vazio é forma errada.
        if (data.sceneName !== undefined && !isSceneName(data.sceneName)) return recusarTela('sceneName')
        const where = parseSnapshotPlaces(data)
        if (where === null) return recusarTela('places')
        // GATILHO DE ÁREA: ausente = nada revelado; malformado derruba a mensagem.
        const gatilhos = data.gatilhos === undefined ? [] : parsePlayerAreaTriggers(data.gatilhos)
        if (gatilhos === null) return recusarTela('gatilhos')
        // MAPA POR ANDARES: ausente = sem abas; malformado derruba a mensagem.
        const andares = data.andares === undefined ? undefined : parseFloors(data.andares)
        if (andares === null) return recusarTela('andares')
        // DIA/TARDE/NOITE: ausente = dia; malformado derruba a mensagem. O `relogio` de mestre antigo é ignorado.
        const luz = data.luz === undefined ? undefined : lerLuzDoJogador(data.luz)
        if (luz === null) return recusarTela('luz')
        if (data.peek !== undefined && !isRoofPeek(data.peek)) return recusarTela('peek')
        let elsewhere: OwnTokenElsewhere[] = []
        if (data.elsewhere !== undefined) {
          const parsed = parseElsewhere(data.elsewhere)
          if (parsed === null) return recusarTela('elsewhere')
          elsewhere = parsed
        }
        // Ausente = nenhuma ficha esperando (o host só manda com alguma).
        if (data.waiting !== undefined && !isStringList(data.waiting)) return recusarTela('waiting')
        // PORTAS POR ATRAVESSAR: ausente = nenhuma marca; malformado derruba a mensagem.
        const porAtravessar = data.porAtravessar === undefined ? [] : lerPortasPorAtravessar(data.porAtravessar)
        if (porAtravessar === null) return recusarTela('porAtravessar')
        // QUEDA DO ALCANCE: ausente ou torto = sem a queda; não derruba a mensagem (a tela fica a de antes).
        const olhares = lerOlhares(data.olhares, data.vision.length)
        // TERRENO ALTO: ausente = nada de outro piso; malformado derruba a mensagem.
        const alto = data.alto === undefined ? undefined : lerTerrenoAlto(data.alto)
        if (alto === null) return recusarTela('alto')
        applySnapshot(data.rev, data.map, data.vision, explored, data.ownTokens ?? [], data.concealed ?? [], data.batalha === true, caminhos, data.partyTokens ?? [], hazards, data.sceneName, where, gatilhos, andares, luz, data.glimpses ?? [], elsewhere, data.peek, data.waiting ?? [], porAtravessar, olhares, alto, lerOndas(data.ondas), explored === undefined ? undefined : (data.explored as ExploredWire)) // as: `decodeExploration` validou o fio acima
        // TRANSIÇÃO ESPECIAL: o mapa da travessia chegou (e o `sceneName` dele); a cena que esperava por ele pode tocar.
        soltarMapaDaTransicao?.(true)
        return
      }
      case 'wait.state':
      case 'wait.ended':
        // Só quem joga tem ficha esperando; a espera do lobby já apagou a dele.
        if (state.status === 'playing') handleWaitMessage(data)
        return
      case 'hazard.entered': {
        // Aviso sem mapa na tela não tem onde aparecer.
        if (state.status !== 'playing') return
        if (!isHazardKind(data.kind)) return
        showHazardNotice(data.kind)
        return
      }
      case 'patch':
        applyPatch(data)
        // TRANSIÇÃO ESPECIAL: a troca de piso da mesma cena pode vir só como remendo.
        soltarMapaDaTransicao?.(true)
        return
      case 'token.move.accepted': {
        if (typeof data.reqId !== 'string' || !isFiniteNumber(data.x) || !isFiniteNumber(data.y)) return
        // Resposta a pedido que já não está pendente (troca de cena) não mexe na ficha nem avisa.
        const known = pending.has(data.reqId)
        const previstos = pending.get(data.reqId)?.previstos
        handleAccepted(data.reqId, data.x, data.y)
        // MODO BATALHA (B6): o host parou antes da prévia (parede que ele não via). Vale o host, com aviso.
        const andou = typeof data.blocos === 'number' && Number.isInteger(data.blocos) && data.blocos >= 0 ? data.blocos : undefined
        if (known && previstos !== undefined && andou !== undefined && andou < previstos && state.status === 'playing') showEsbarrao(andou, previstos)
        // Motivo desconhecido não derruba o movimento aceito: só não inventa aviso.
        if (known && data.landing === 'nearest_floor' && state.status === 'playing') showMoveNotice(data.landing)
        return
      }
      case 'token.move.rejected':
        if (typeof data.reqId !== 'string') return
        // A ficha já voltou; o aviso do motivo sai em `handleRejected`. Motivo
        // desconhecido ou ausente ainda desfaz o movimento; só não vira aviso.
        handleRejected(data.reqId, data.reason)
        return
      case 'batalha.iniciada': {
        // MODO BATALHA: o pedido de tocar a abertura; campo torto derruba o aviso inteiro.
        const aviso = lerBatalhaIniciada(data)
        if (aviso === null) return
        const abertura = {
          ...(aviso.transicao === undefined ? {} : { transicao: aviso.transicao }),
          ...(aviso.texto === undefined ? {} : { texto: aviso.texto }),
          ...(aviso.preparo === undefined ? {} : { preparo: aviso.preparo }),
          ...(aviso.batidaMs === undefined ? {} : { batidaMs: aviso.batidaMs }),
        }
        // LARGADA COMBINADA: a primeira batida sai daqui, antes de a tela montar: o mestre já sabe
        // que esta tela está viva e carregando, e não a trata como muda. As seguintes saem da tela.
        if (aviso.preparo !== undefined && aviso.batidaMs !== undefined) send({ type: 'cutscene.carregando', preparo: aviso.preparo })
        setState({ batalhaIniciada: { id: nextNoticeId++, ...abertura } })
        return
      }
      case 'cutscene.aquecer': {
        // AQUECER PELA INTENÇÃO: a abertura que o mestre marcou. Só o pedido fica aqui; quem aquece é a tela.
        const pedido = lerCutsceneAquecer(data)
        if (pedido === null || pedido.abertura === state.aberturaParaAquecer) return
        setState({ aberturaParaAquecer: pedido.abertura })
        return
      }
      case 'cutscene.video.preparar': {
        // CUTSCENE EM VÍDEO: baixar o vídeo inteiro e avisar o andamento; toca na ordem do mestre (ou já, se ele largou).
        const pedido = lerCutsceneVideoPreparar(data)
        if (pedido !== null) prepararCutsceneVideo(pedido)
        return
      }
      case 'cutscene.video.tocar':
      case 'cutscene.video.parar': {
        const ordem = lerCutsceneVideoOrdem(data)
        const atual = state.cutsceneVideo
        if (ordem === null || atual === undefined || atual.exibicao !== ordem.exibicao) return
        if (ordem.type === 'cutscene.video.parar') {
          soltarCutsceneVideo()
          return
        }
        if (atual.jaLargou) return
        // Ainda baixando (o mestre largou antes): toca do início quando terminar de baixar.
        setState({ cutsceneVideo: { ...atual, jaLargou: true, ...(atual.url === undefined ? {} : { largouEm: performance.now() }) } })
        return
      }
      case 'cutscene.tocar': {
        // LARGADA COMBINADA: a mesa largou. Só vale para a abertura que esta tela prepara agora, uma vez.
        const ordem = lerCutsceneTocar(data)
        const abertura = state.batalhaIniciada
        if (ordem === null || abertura === undefined || abertura.preparo !== ordem.preparo || abertura.largouEm !== undefined) return
        setState({ batalhaIniciada: { ...abertura, largouEm: performance.now() } })
        return
      }
      case 'batalha.estado': {
        // BATALHA F1: a tela da mesa fica sem faixa na F1 (R6 do plano). Campo torto derruba o recorte inteiro.
        if (isTable) return
        const msg = parseBatalhaEstado(data)
        if (msg === null) return
        // `null`: a batalha acabou (ou ele saiu da cena dela) — a faixa e os perfis dos aliados saem juntos.
        if (msg.estado === null) esquecerBatalha()
        // Só com mapa na tela: o recorte fala de fichas que ele tem de ver (o host o manda depois do snapshot).
        else if (state.status === 'playing') setState({ batalhaEstado: msg.estado })
        // LC-2 (i) do laboratório (o E6): as criadas do mestre à vista dele vão para o seletor do editor (vazia ao sair).
        receberCondicoesDoMestre(msg.estado?.condicoesCriadas ?? [])
        return
      }
      case 'batalha.aliados': {
        if (isTable) return
        const msg = parseBatalhaAliados(data)
        if (msg !== null && state.status === 'playing') setState({ aliados: msg.personagens })
        return
      }
      case 'batalha.resultado': {
        const msg = parseBatalhaResultado(data)
        if (msg !== null) responderPedidoDeBatalha(msg.reqId, msg.ok, msg.motivo)
        return
      }
      case 'batalha.efeitos': {
        // BATALHA F2: só com a faixa na tela (a mesa fica sem, como na F1). Campo torto derruba a mensagem inteira.
        if (isTable) return
        const msg = parseBatalhaEfeitos(data)
        if (msg !== null && state.status === 'playing' && state.batalhaEstado !== undefined) receberEfeitos(msg.efeitos)
        return
      }
      case 'batalha.miraNaMesa': {
        // Fase D do alcance: a mira de outro na mesa. Só com o mapa na tela; torta derruba a mensagem.
        if (isTable || state.status !== 'playing') return
        const msg = parseBatalhaMiraNaMesa(data)
        if (msg === null) return
        const outras = (state.mirasDaMesa ?? []).filter((mira) => mira.tokenId !== msg.tokenId)
        if ('off' in msg) {
          if (outras.length !== (state.mirasDaMesa ?? []).length) setState({ mirasDaMesa: outras.length === 0 ? undefined : outras })
          return
        }
        const { type: _tipo, ...mira } = msg
        setState({ mirasDaMesa: [...outras, mira] })
        return
      }
      case 'batalhaDBT.estado': {
        // BATALHA DBT: a tela da mesa fica sem faixa, como no One Piece. Campo torto derruba o recorte inteiro.
        if (isTable) return
        const msg = parseBatalhaDBTEstado(data)
        if (msg === null) return
        if (msg.estado === null) esquecerBatalhaDBT()
        else if (state.status === 'playing') setState({ batalhaDBTEstado: msg.estado })
        return
      }
      case 'batalhaDBT.aliados': {
        // Antes do recorte: a carta do aliado já acha o personagem dele. Um personagem torto derruba a lista inteira.
        if (isTable) return
        const msg = parseBatalhaDBTAliados(data)
        if (msg !== null && state.status === 'playing') setState({ batalhaDBTAliados: msg.personagens })
        return
      }
      case 'batalhaDBT.resultado': {
        const msg = parseBatalhaDBTResultado(data)
        if (msg === null) return
        responderPedidoDeBatalha(msg.reqId)
        if (!msg.ok && state.status === 'playing') setState({ batalhaDBTRecusa: { id: (state.batalhaDBTRecusa?.id ?? 0) + 1, motivo: msg.motivo ?? null } })
        return
      }
      case 'batalhaDBT.efeitos': {
        if (isTable) return
        const msg = parseBatalhaDBTEfeitos(data)
        if (msg !== null && state.status === 'playing' && state.batalhaDBTEstado !== undefined) receberEfeitosDBT(msg.efeitos)
        return
      }
      case 'vehicle.rejected':
        // VEÍCULO: o "Subir"/"Descer" não valeu. Pausa já tem a faixa dela; motivo desconhecido não vira frase.
        if (state.status !== 'playing') return
        if (data.reason === 'cheio') showMoveNotice('veiculo_cheio')
        else if (data.reason === 'longe') showMoveNotice('veiculo_longe')
        else if (isMoveRejection(data.reason)) showMoveNotice(data.reason)
        return
      case 'away':
        if (typeof data.away !== 'boolean') return
        handleAway(data.away, data.travelPending === true)
        return
      case 'kicked':
        writeResume(storage, null)
        loopsVivos.clear()
        chaveDaMidia = null
        clearReconnectTimers()
        setState({ status: 'kicked', danca: undefined, pesca: undefined, jogoDeMesa: undefined, jogoDeMesaRecusada: undefined, objeto: undefined, puzzle: undefined, puzzleRecusado: undefined, documento: undefined, documentoRecusado: undefined, tiro: undefined, fogo: undefined, bolha: undefined, alavanca: undefined, reconnecting: undefined })
        return
      case 'room.closed':
        // Sala encerrada: o resume não serve para mais nada, e sinal/laser não têm onde aparecer.
        writeResume(storage, null)
        soltarCutsceneVideo()
        loopsVivos.clear()
        chaveDaMidia = null
        clearSignalTimers()
        clearLaserTimer()
        clearPlayerLasers()
        resetOwnLaser()
        clearDoorNotice()
        clearMoveNotice()
        clearTravelTimer()
        clearItemTimer()
        clearCompraTimer()
        forgetTrade()
        clearLeverTimer()
        clearHazardNotice()
        clearCallTimer()
        clearReconnectTimers()
        clearHideTimer()
        forgetPointActions()
        clearNoiseTimer()
        clearSecretCheckNotice()
        dropQueuedSecretChecks()
        clearMapSharedTimer()
        clearTokenAction()
        clearMyNotesTimer()
        clearWaitEndedTimer()
        clearPassageOpenedTimer()
        clearSharedRouteTimer()
        clearPeekTimer()
        wantsBack = false
        setState({ status: 'closed', danca: undefined, pesca: undefined, jogoDeMesa: undefined, jogoDeMesaRecusada: undefined, objeto: undefined, puzzle: undefined, puzzleRecusado: undefined, documento: undefined, documentoRecusado: undefined, tiro: undefined, fogo: undefined, bolha: undefined, alavanca: undefined, away: undefined, hide: undefined, playerLasers: undefined, doorNotice: undefined, doorRequest: undefined, moveNotice: undefined, travel: undefined, item: undefined, compra: undefined, lever: undefined, hazardNotice: undefined, call: undefined, reconnecting: undefined, pointNotice: undefined, noise: undefined, secretCheck: undefined, secretCheckNotice: undefined, mapShared: undefined, tokenAction: undefined, actedOn: undefined, doorReply: undefined, wait: undefined, waitEnded: undefined, pinPeek: undefined, ...NO_PASSAGE_WATCH, ...NO_ROUTE })
        return
      case 'session.replaced':
        // A sessão foi para outra aba (ou aparelho). O resume FICA: é o mesmo
        // da aba nova, e apagar aqui tiraria a volta das duas. Sem reconexão
        // automática — voltar sozinha tomaria a sessão de volta, e a outra aba
        // faria o mesmo. Só o "Usar aqui" (`reconnect`) traz de volta.
        pending.clear()
        loopsVivos.clear()
        chaveDaMidia = null
        clearSignalTimers()
        clearLaserTimer()
        clearDoorNotice()
        clearTravelTimer()
        clearCallTimer()
        clearHideTimer()
        clearReconnectTimers()
        stopPing()
        clearPeekTimer()
        setState({ status: 'replaced', danca: undefined, pesca: undefined, jogoDeMesa: undefined, jogoDeMesaRecusada: undefined, objeto: undefined, puzzle: undefined, puzzleRecusado: undefined, documento: undefined, documentoRecusado: undefined, tiro: undefined, fogo: undefined, bolha: undefined, alavanca: undefined, hide: undefined, doorNotice: undefined, doorRequest: undefined, travel: undefined, call: undefined, reconnecting: undefined, pinPeek: undefined })
        return
      case 'account.device':
      case 'account.refused':
        handleAccountMessage(data)
        return
      case 'error': {
        const reason = typeof data.reason === 'string' ? data.reason : 'unknown'
        // O transporte pode avisar a expulsão como erro: mesmo efeito de `kicked`.
        if (reason === 'kicked') {
          writeResume(storage, null)
          clearReconnectTimers()
          chaveDaMidia = null
          setState({ status: 'kicked', danca: undefined, pesca: undefined, jogoDeMesa: undefined, jogoDeMesaRecusada: undefined, objeto: undefined, puzzle: undefined, puzzleRecusado: undefined, documento: undefined, documentoRecusado: undefined, tiro: undefined, fogo: undefined, bolha: undefined, alavanca: undefined, reconnecting: undefined })
          return
        }
        // CHAT: o host de hoje recusa um `chat.send` torto com `chat.send.result`
        // recusado; o de antes, com `invalid_message`, sem dizer de qual pedido.
        // Só com o chat sozinho no ar o erro é dele: falhou o envio, não a sessão.
        // Com outro pedido junto, o chat espera o outro sair do ar (`failChatLeftAlone`).
        if (reason === 'invalid_message' && state.chatSend?.phase === 'sending') {
          if (!hasOtherRequestInFlight()) {
            setState({ chatSend: { ...state.chatSend, phase: 'failed' } })
            return
          }
          chatInvalidReqId = state.chatSend.reqId
        }
        // Mensagem inválida durante o jogo não derruba a sessão.
        if (reason === 'invalid_message' && state.status === 'playing') return
        // Já estava na sala e o host não a conhece mais: ele a deu como caída
        // (a varredura de conexão muda) e este socket é um zumbi. Volta pelo
        // resume, como numa queda — não é caso de tela de erro.
        if (reason === 'not_joined' && state.playerId !== undefined) {
          dropSocket()
          return
        }
        if (reason === 'bad_code') writeResume(storage, null)
        // Erro do mestre na volta (a sala acabou): não há para onde tentar de novo.
        clearReconnectTimers()
        // Fim de sessão: a chave da mídia some antes de quem ouve o estado saber do erro.
        chaveDaMidia = null
        setState({ status: 'error', error: reason, reconnecting: undefined })
        return
      }
      default:
        return
    }
  }

  /**
   * O `join` do jogador. Com conta: o PIN só até o primeiro `welcome`; depois
   * (e nas voltas de queda) o aparelho lembrado, que é a conta de novo — de
   * outro aparelho também. Sem ele, o resume desta sessão. `null` = a entrada
   * com conta não tem com o que entrar. Sem conta: o resume ou o nome, como sempre.
   */
  function playerJoin(): JoinMessage | null {
    // ENTRAR PELO LOBBY: o bilhete vai sozinho — o host derruba o `join` que o traga com PIN, aparelho ou resume.
    if (pendingBilhete !== null) return { type: 'join', code, name, ticket: pendingBilhete }
    if (pendingPin !== null) {
      const label = pendingPin.rotulo.length > 0 ? { deviceLabel: pendingPin.rotulo } : {}
      return { type: 'join', code, name, pin: pendingPin.pin, ...label }
    }
    const device = options.conta === undefined || peloBilhete ? null : readAparelho(storage)
    if (device !== null) return { type: 'join', code, name: device.nome, device: device.token }
    const resume = readResume(storage, code)
    if (resume) return { type: 'join', code, name, resume }
    return options.conta === undefined ? { type: 'join', code, name } : null
  }

  function open(): void {
    pending.clear()
    // A chave é por socket: a do anterior não prova este (o servidor manda outra no primeiro frame).
    chaveDaMidia = null
    const current = createSocket(url)
    socket = current
    current.onopen = () => {
      if (socket !== current) return
      const join = isTable ? tableJoin(code, name, options.tableKey) : playerJoin()
      if (join === null) {
        // Entrar com a conta sem PIN, sem aparelho lembrado e sem sessão para retomar: só o PIN de novo resolve.
        setState({ status: 'error', error: 'account_device', reconnecting: undefined })
        current.close()
        return
      }
      // O prazo do silêncio conta a partir de agora, não da conexão anterior.
      lastHeardAt = Date.now()
      send(options.aceitaGzip === true ? { ...join, accept: [ACEITA_GZIP] } : join)
      // Este jogador aplica só o que mudou (`net/viewPatch.ts`). Vai depois do
      // `join`, na mesma conexão: o host só aceita o aviso de quem já entrou.
      send({ type: 'view.patches' })
      stopPing()
      ultimoTiqueDoPing = Date.now()
      pingTimer = setInterval(pingOrGiveUp, PING_INTERVAL_MS)
    }
    // Pacote comprimido abre fora de ordem (assíncrono): a entrada o põe de volta na fila.
    // Aberto depois de a conexão trocar de socket, não vale mais nada.
    const receive = criarEntradaEmOrdem((data) => {
      if (socket === current) handleMessage(data)
    })
    current.onmessage = (event) => {
      if (socket !== current) return
      // Qualquer mensagem do host é prova de vida, não só o pong.
      lastHeardAt = Date.now()
      clearWakeProbe()
      receive(event.data)
    }
    current.onerror = () => {
      // O browser sempre dispara `close` depois; o tratamento fica lá.
    }
    current.onclose = () => {
      if (socket !== current) return
      // Ninguém mais escuta este socket: o ping para já.
      stopPing()
      // A queda só é tratada depois do que chegou antes dela: o `kicked` ou o
      // `session.replaced` atrás de um pacote ainda abrindo decide que não há volta.
      receive.quandoEsvaziar(() => {
        if (socket !== current) return
        socket = null
        handleSocketLost()
      })
    }
  }

  function detach(): void {
    loopsVivos.clear()
    chaveDaMidia = null
    clearReconnectTimers()
    stopWalk()
    stopPing()
    clearSignalTimers()
    clearLaserTimer()
    clearPlayerLasers()
    resetOwnLaser()
    clearDoorNotice()
    clearMoveNotice()
    clearTravelTimer()
    clearItemTimer()
    clearCompraTimer()
    clearLeverTimer()
    clearHazardNotice()
    clearCallTimer()
    clearHideTimer()
    forgetPointActions()
    clearNoiseTimer()
    clearSecretCheckNotice()
    clearMapSharedTimer()
    clearTokenAction()
    clearWaitEndedTimer()
    clearPassageOpenedTimer()
    clearSharedRouteTimer()
    clearPeekTimer()
    clearEnvioDePersonagemTimer()
    perderAjustes()
    clearLivroTimer()
    esquecerBatalha()
    const current = socket
    socket = null
    current?.close()
  }

  /** Socket novo (reconectar), reaproveitando o resumeToken guardado. */
  function restart(): void {
    detach()
    // `places` fica: o host não reenvia o desenho dos lugares de antes, e o
    // primeiro snapshot da volta solta o que ele não lembrar mais.
    dropQueuedSecretChecks()
    received = null
    // As marcas de "me avise" saem: a volta pode cair em outra cena. O Volto
    // já também: quem diz se ele segue fora é o host, na retomada.
    // O chat fica, como na volta automática: o `welcome` zera as listas e as
    // menções não lidas voltam com a história do canal delas.
    setState({ status: 'connecting', hide: undefined, compra: undefined, porAtravessar: undefined, olhares: undefined, ondas: undefined, alto: undefined, letterPeers: undefined, letterSend: undefined, selfName: undefined, chatSend: undefined, error: undefined, rev: -1, map: undefined, objetosLembrados: undefined, vision: undefined, explored: undefined, ownTokens: undefined, partyTokens: undefined, concealed: undefined, glimpses: undefined, elsewhere: undefined, peek: undefined, pinPeek: undefined, sceneName: undefined, place: undefined, destinations: undefined, hazards: undefined, hazardNotice: undefined, gatilhos: undefined, andares: undefined, luz: undefined, batalha: undefined, caminhos: undefined, caminhosZerados: undefined, batalhaIniciada: undefined, signals: undefined, laser: undefined, playerLasers: undefined, doorNotice: undefined, doorRequest: undefined, moveNotice: undefined, travel: undefined, note: undefined, arrival: undefined, alarm: undefined, item: undefined, lever: undefined, roomText: undefined, notebook: undefined, unreadNotes: undefined, clues: undefined, colecoes: undefined, shownClue: undefined, shownPin: undefined, cluePeers: undefined, clueShow: undefined, paused: undefined, call: undefined, reconnecting: undefined, pointNotice: undefined, noise: undefined, secretCheck: undefined, secretCheckNotice: undefined, mapPeers: undefined, mapShare: undefined, mapShared: undefined, tokenAction: undefined, actedOn: undefined, doorReply: undefined, wait: undefined, waitEnded: undefined, waitingTokens: undefined, away: undefined, ...NO_PASSAGE_WATCH, ...NO_ROUTE })
    open()
  }

  open()

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    ouvirSons(listener) {
      ouvintesDosSons.add(listener)
      // Os loops que já tocam na mesa chegam agora, no ponto de agora: o mestre não os reenvia.
      for (const vivo of loopsVivos.values()) listener(loopNoPontoDeAgora(vivo))
      return () => {
        ouvintesDosSons.delete(listener)
      }
    },
    chaveDaMidia: () => chaveDaMidia,
    informarSomFalhou(instancia, motivo) {
      // A mesma conferência do host antes de sair: o que ele ignoraria não gasta a cota do servidor.
      const conferida = parseSomFalhou({ type: 'som.falhou', instancia, motivo })
      return conferida !== null && send(conferida)
    },
    informarCutscenePronta(preparo) {
      const conferida = lerCutscenePronta({ type: 'cutscene.pronta', preparo })
      return conferida !== null && send(conferida)
    },
    terminarCutsceneVideo(exibicao) {
      if (state.cutsceneVideo?.exibicao !== exibicao) return
      send({ type: 'cutscene.video.fim', exibicao })
      soltarCutsceneVideo()
    },
    falharCutsceneVideo(exibicao) {
      const atual = state.cutsceneVideo
      if (atual?.exibicao !== exibicao) return
      // A mensagem que o mestre já entende: a tela vira "não chegou" no painel. Não é o `fim`: nada tocou aqui.
      send({ type: 'cutscene.video.progresso', exibicao, pct: atual.pct, falhou: true })
      soltarCutsceneVideo()
    },
    informarCutsceneCarregando(preparo) {
      const conferida = lerCutsceneCarregando({ type: 'cutscene.carregando', preparo })
      return conferida !== null && send(conferida)
    },
    requestMove(tokenId, x, y) {
      // O dedo manda mais que o "Andar até aqui": arrastar a ficha para a caminhada.
      stopWalk()
      return sendMove(tokenId, x, y) !== null
    },
    requestWalk(tokenId, legs) {
      return startWalk(tokenId, legs)
    },
    walkTo(tokenId, x, y) {
      const map = state.map
      const token = map?.tokens.find((t) => t.id === tokenId)
      if (state.status !== 'playing' || map === undefined || token === undefined || state.vision === undefined) return false
      if (!Number.isFinite(x) || !Number.isFinite(y)) return false
      // O recorte mais os objetos que barram já vistos e fora da visão (J5): o plano contorna o moinho que saiu da tela.
      const mapaDoPlano = mapaParaPlanejar(map, state.objetosLembrados)
      const plano = planejarCaminhada(mapaDoPlano, token, { x, y }, { explored: state.explored, vision: state.vision, concealed: state.concealed ?? [] })
      if (plano.tipo === 'aviso') {
        // Nada sai: a caminhada de antes para (o clique novo manda nela) e o aviso diz por quê.
        stopWalk()
        showMoveNotice(plano.motivo)
        return false
      }
      return startWalk(tokenId, plano.trechos)
    },
    sendSignal(x, y, audience) {
      if (state.status !== 'playing' || !Number.isFinite(x) || !Number.isFinite(y)) return false
      const point = { x: Math.round(x), y: Math.round(y) }
      return send(audience === undefined ? { type: 'signal', ...point } : { type: 'signal', ...point, audience })
    },
    markDestination(x, y) {
      if (state.status !== 'playing' || !Number.isFinite(x) || !Number.isFinite(y)) return false
      return send({ type: 'destination', x: Math.round(x), y: Math.round(y) })
    },
    clearDestination() {
      if (state.status !== 'playing') return false
      return send({ type: 'destination', clear: true })
    },
    toggleDoor(wallId) {
      if (state.status !== 'playing' || wallId.length === 0) return false
      return send({ type: 'door.toggle', wallId })
    },
    peekDoor(wallId) {
      if (state.status !== 'playing' || wallId.length === 0) return false
      return send({ type: 'door.peek', wallId })
    },

    jogarNaFechadura(wallId, tokenId, jogada) {
      if (state.status !== 'playing' || wallId.length === 0) return false
      const desafioId = seloDaFechadura(wallId)
      if (jogada !== null) return enviarPuzzle({ type: 'puzzle.acao', desafioId, rev: 0, acao: { tipo: 'fechadura', jogada } })
      return enviarPuzzle(tokenId === undefined ? { type: 'puzzle.entrar', desafioId } : { type: 'puzzle.entrar', desafioId, tokenId })
    },

    empurrarEstatua(propId, tokenId, direcao, puxar) {
      if (state.status !== 'playing' || propId.length === 0) return false
      return enviarPuzzle({ type: 'puzzle.acao', desafioId: seloDaEstatua(propId), rev: 0, acao: { tipo: 'empurrarNoMapa', tokenId, direcao, ...(puxar ? { puxar: true } : {}) } })
    },

    sairDaFechadura(wallId) {
      if (state.status !== 'playing' || wallId.length === 0) return false
      return enviarPuzzle({ type: 'puzzle.sair', desafioId: seloDaFechadura(wallId) })
    },

    sendPointAction(action, x, y) {
      if (state.status !== 'playing' || state.map === undefined || !Number.isFinite(x) || !Number.isFinite(y)) return false
      const point = { x: Math.round(x), y: Math.round(y) }
      // Fora do mapa o host recusa: nem sai, para não mostrar "esperando o mestre".
      if (!isPointInsideMap(state.map, point.x, point.y)) return false
      if (!send({ type: 'point.action', action, x: point.x, y: point.y })) return false
      waitingPointActions = [...waitingPointActions, action]
      showPointNotice(waitingPointNotice())
      return true
    },

    requestDoor(wallId, how, texto) {
      if (state.status !== 'playing' || wallId.length === 0 || !isDoorRequestHow(how)) return false
      // O "o que você faz?", aparado e no teto do protocolo; vazio não vai (o host lê ausente como vazio).
      const oQueFaz = (texto ?? '').trim().slice(0, DOOR_REQUEST_TEXT_MAX_LENGTH)
      if (!send({ type: 'door.request', wallId, how, ...(oQueFaz !== '' ? { texto: oQueFaz } : {}) })) return false
      showDoorRequest('sent')
      return true
    },

    requestHide(tokenId) {
      if (state.status !== 'playing' || state.hide?.phase === 'waiting') return false
      if (!(state.ownTokens ?? []).includes(tokenId)) return false
      const token = state.map?.tokens.find((t) => t.id === tokenId)
      // Já escondida: não há o que pedir (só o mestre revela).
      if (token === undefined || token.secret === true) return false
      if (!send({ type: 'token.hide.request', tokenId })) return false
      clearHideTimer()
      setState({ hide: { id: nextNoticeId++, phase: 'waiting', tokenId } })
      return true
    },

    useDoorKey(wallId) {
      if (state.status !== 'playing' || wallId.length === 0) return false
      if (!send({ type: 'door.useKey', wallId })) return false
      // A porta aberta chega no snapshot; se não valer, a recusa do host reabre o aviso.
      clearDoorNotice()
      setState({ doorNotice: undefined })
      return true
    },

    dismissDoorNotice() {
      if (state.doorNotice === undefined) return
      clearDoorNotice()
      setState({ doorNotice: undefined })
    },

    dismissDoorReply() {
      if (state.doorReply !== undefined) setState({ doorReply: undefined })
    },

    watchPassage(pinId, on) {
      if (state.status !== 'playing') return false
      const watched = state.passageWatch ?? []
      if (!on) {
        const kept = watched.filter((id) => id !== pinId)
        setState({ passageWatch: kept.length === 0 ? undefined : kept })
        return true
      }
      const pin = state.map?.pins.find((p) => p.id === pinId)
      if (pin === undefined || pin.kind !== 'viagem' || passageOf(pin) !== 'trancada') return false
      if (!watched.includes(pinId)) setState({ passageWatch: [...watched, pinId] })
      return true
    },

    callCabine(pinId) {
      if (state.status !== 'playing' || pinId.length === 0) return false
      return send({ type: 'cabine.call', pinId })
    },

    changeFloor(tokenId, stairId) {
      if (state.status !== 'playing' || tokenId.length === 0 || stairId.length === 0) return false
      if (!send({ type: 'token.piso', tokenId, stairId })) return false
      // TRANSIÇÃO ESPECIAL da escada: toca no toque — a troca de piso é na
      // mesma cena e o host responde na hora, a animação cobre a virada.
      const escolha = parseTransicao(state.map?.stairs.find((s) => s.id === stairId)?.transicao)
      if (escolha !== undefined) setState({ transicao: transicaoATocar(escolha) })
      return true
    },
    boardVehicle(tokenId, vehicleId) {
      if (state.status !== 'playing' || tokenId.length === 0 || vehicleId.length === 0) return false
      return send({ type: 'vehicle.board', tokenId, vehicleId })
    },
    leaveVehicle(tokenId) {
      if (state.status !== 'playing' || tokenId.length === 0) return false
      return send({ type: 'vehicle.leave', tokenId })
    },
    barDoor(wallId, on) {
      if (state.status !== 'playing' || wallId.length === 0) return false
      return send({ type: 'door.bar', wallId, on })
    },
    barPin(pinId, on) {
      if (state.status !== 'playing' || pinId.length === 0) return false
      return send({ type: 'pin.bar', pinId, on })
    },

    requestTravel(pinId, exitId, tokenIds) {
      // O pino livre agenda o envio (e o aviso "Passando…") antes de chamar `send`: a tela da mesa sai aqui.
      if (isTable || state.status !== 'playing' || pinId.length === 0 || state.travel?.phase === 'waiting') return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      // MODO POR SAÍDA: numa encruzilhada vale o modo da saída escolhida.
      const passagem = pin === undefined ? 'pede' : playerExitPassageOf(pin, exitId)
      // Livre, ou trancado que a chave da mochila abre (CHAVE ABRE PORTA): ninguém decide, a passagem é direta.
      const direct = pin !== undefined && (passagem === 'livre' || (passagem === 'trancada' && typeof pin.chave === 'string' && pin.chave !== ''))
      // Passe: quem tem o passe vai direto, como no livre. O cliente não sabe
      // quem tem, então trata todos igual: com a batida e com o aviso
      // "Conferindo o passe…", o mesmo do cartão.
      const passe = passagem === 'passe'
      // Sem saída escolhida, a mensagem sai idêntica à de antes: o mestre
      // antigo, que não conhece `exitId`, continua entendendo o pedido.
      const pedido: PinTravelRequestMessage = exitId === undefined ? { type: 'pin.travel.request', pinId } : { type: 'pin.travel.request', pinId, exitId }
      // ESCOLHER FICHAS NO PINO: a lista só vai quando o cartão ofereceu a escolha.
      if (tokenIds !== undefined && tokenIds.length > 0) pedido.tokenIds = [...tokenIds]
      // TRANSIÇÃO ESPECIAL: a deste pino, lida de novo (o recorte já validou;
      // aqui só confere a forma). Pino invisível de escada: vale a da escada,
      // que é onde o mestre escolhe.
      const escadaDoPino = pin?.escadaId === undefined ? undefined : state.map?.stairs.find((s) => s.id === pin.escadaId)
      transicaoDoPedido = parseTransicao(escadaDoPino?.transicao ?? pin?.transicao)
      // Pino livre não espera ninguém: o aviso diz "Passando…", não "Aguardando
      // o mestre". E o pedido sai depois de um instante, não no mesmo toque: a
      // resposta do host é quase imediata, e sem a pausa a tela trocava de cena
      // no mesmo quadro em que o cartão fechava — o jogador não via a passagem
      // acontecer, só um salto. Vale para quem tem o passe, que também passa na hora.
      // Pedir de novo logo depois do "Não" também espera: o que falta dos
      // limites do host, em vez de voltar "too_soon".
      const wait = Math.max(direct || passe ? FREE_PASSAGE_BEAT_MS : 0, travelPaceDelay(pinId))
      if (wait === 0) {
        if (!sendTravel(pedido)) return false
        clearTravelTimer()
        setState({ travel: { id: nextNoticeId++, phase: 'waiting', direct: false, passe: false } })
        return true
      }
      if (socket === null || socket.readyState !== SOCKET_OPEN) return false
      clearTravelTimer()
      setState({ travel: { id: nextNoticeId++, phase: 'waiting', direct, passe } })
      travelTimer = setTimeout(() => {
        travelTimer = null
        if (state.status !== 'playing') return
        // O socket caiu na pausa: sem pedido no ar, o aviso não pode ficar.
        if (!sendTravel(pedido)) setState({ travel: undefined })
      }, wait)
      return true
    },

    cancelTravel() {
      const travel = state.travel
      if (state.status !== 'playing' || travel?.phase !== 'waiting' || travel.direct || travel.cancelling === true) return false
      if (!send({ type: 'pin.travel.cancel' })) return false
      setState({ travel: { ...travel, cancelling: true } })
      return true
    },

    answerLock(pinId, tentativa) {
      if (state.status !== 'playing') return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      const texto = tentativa.trim()
      if (pin?.segredoPublico === undefined || texto.length === 0 || texto.length > LOCK_ANSWER_MAX_LENGTH) return false
      if (!send({ type: 'pin.answer', pinId, tentativa: texto })) return false
      clearLockTimer()
      setState({ lockAnswer: { pinId, phase: 'sending' } })
      lockTimer = setTimeout(() => {
        lockTimer = null
        // Ninguém respondeu (mestre antigo, rede lenta): libera o "Tentar".
        if (state.lockAnswer?.phase === 'sending') setState({ lockAnswer: undefined })
      }, LOCK_ANSWER_TIMEOUT_MS)
      return true
    },

    resetLockAnswer() {
      clearLockTimer()
      if (state.lockAnswer !== undefined) setState({ lockAnswer: undefined })
    },

    placeMark(intent) {
      if (state.status !== 'playing') return false
      const owned = new Set(state.ownTokens ?? [])
      const ficha = state.map?.tokens.find((t) => owned.has(t.id))
      if (ficha === undefined) return false
      const x = Math.round(ficha.x)
      const y = Math.round(ficha.y)
      let message: PlayerMessage
      if (intent.tipo === 'seta') {
        message = { type: 'mark.place', x, y, tipo: 'seta', rumo: intent.rumo }
      } else {
        const texto = normalizarTextoDaMarca(intent.texto)
        if (texto.length === 0 || texto.length > MARCA_TEXTO_MAX) return false
        message = { type: 'mark.place', x, y, tipo: 'bilhete', texto }
      }
      if (!send(message)) return false
      clearMarkTimer()
      setState({ markPlace: { phase: 'sending' } })
      markTimer = setTimeout(() => {
        markTimer = null
        // Ninguém respondeu (mestre antigo, rede lenta): libera o "Deixar".
        if (state.markPlace?.phase === 'sending') setState({ markPlace: undefined })
      }, MARK_PLACE_TIMEOUT_MS)
      return true
    },

    resetMarkPlace() {
      clearMarkTimer()
      if (state.markPlace !== undefined) setState({ markPlace: undefined })
    },

    peek(pinId) {
      if (state.status !== 'playing') return false
      // Uma espiada por vez: esperando, ou com o recorte ainda na tela.
      if (state.pinPeek !== undefined && state.pinPeek.phase !== 'rejected') return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      if (pin === undefined || pin.kind !== 'viagem' || !isDaVista(pin.daVista)) return false
      if (!send({ type: 'pin.peek', pinId })) return false
      clearPeekTimer()
      const id = nextNoticeId++
      setState({ pinPeek: { id, phase: 'waiting', pinId } })
      // Sem resposta a tempo (o pedido ou a resposta se perdeu): o botão volta.
      peekTimer = setTimeout(() => {
        peekTimer = null
        if (state.pinPeek?.id === id && state.pinPeek.phase === 'waiting') failPeek(pinId)
      }, PEEK_WAIT_TIMEOUT_MS)
      return true
    },

    dismissPeek() {
      clearPeekTimer()
      if (state.pinPeek !== undefined) setState({ pinPeek: undefined })
    },

    laserMove(x, y) {
      if (state.status !== 'playing' || !Number.isFinite(x) || !Number.isFinite(y)) return false
      if (socket === null || socket.readyState !== SOCKET_OPEN) return false
      // Inteiro basta para o rastro e encurta o payload que sai 20 vezes por segundo.
      const point = { x: Math.round(x), y: Math.round(y) }
      if (ownLaserTimer === null) {
        ownLaserSent = send({ type: 'laser', points: [point] }) || ownLaserSent
        armOwnLaserTimer()
        return true
      }
      // Acima do teto sai o ponto mais antigo: o host descartaria o lote inteiro.
      if (ownLaserBuffer.length >= LASER_MAX_POINTS_PER_MESSAGE) ownLaserBuffer.shift()
      ownLaserBuffer.push(point)
      ownLaserSent = true
      return true
    },

    laserOff() {
      if (!ownLaserSent) return
      // O que ainda esperava a janela sai antes do `off`: é a ponta onde o dedo parou.
      const rest = ownLaserBuffer
      resetOwnLaser()
      if (rest.length > 0) send({ type: 'laser', points: rest })
      send({ type: 'laser', off: true })
    },

    compartilharMedida(medida) {
      // Apagar sai na hora: a marca no mestre não pode ficar depois que o jogador desligou.
      if (medida === null || medidaTimer === null) {
        medidaEsperando = null
        enviarMedida(medida)
        if (medidaTimer === null) armarMedidaTimer()
        return
      }
      medidaEsperando = { medida }
    },

    takePin(pinId) {
      if (state.status !== 'playing' || pinId.length === 0 || state.map === undefined) return false
      // ITEM NO MAPA: o id é de um pino de item ou de uma imagem de item no chão — o mesmo `pin.take`.
      const alvo = acharItemNoMapa(state.map, pinId)
      if (alvo === null) return false
      if (!send({ type: 'pin.take', pinId })) return false
      showItemNotice({ id: nextNoticeId++, phase: 'sent', direct: alvo.item.livre === true })
      return true
    },

    buy(pinId, itemId) {
      if (state.status !== 'playing' || state.compra?.phase === 'sent') return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      // A mesma leitura do cartão: o mapa da rede não é conferido campo a campo.
      const item = pin === undefined ? undefined : (lojaParaJogador(pin) ?? []).find((i) => i.id === itemId)
      if (item === undefined || item.estoque === 0) return false
      if (!send({ type: 'pin.buy', pinId, itemId })) return false
      showCompra({ id: nextNoticeId++, pinId, itemId, nome: item.nome, phase: 'sent' })
      return true
    },

    usarItemFora(tokenId, vagaId, alvoTokenId) {
      if (state.status !== 'playing') return Promise.resolve('Você ainda não está na mesa')
      const reqId = `u${nextReqId++}`
      if (!send({ type: 'item.usar', reqId, tokenId, vagaId, alvoTokenId })) return Promise.resolve('Sem conexão com o mestre')
      return new Promise((resolve) => {
        usosPendentes.set(reqId, resolve)
        setTimeout(() => {
          if (usosPendentes.delete(reqId)) resolve('O mestre não respondeu: tente de novo')
        }, USAR_ITEM_ESPERA_MS)
      })
    },

    pedirNaMochila(pedido) {
      if (state.status !== 'playing') return Promise.resolve('Você ainda não está na mesa')
      // Só a ficha DELE: o host confere de novo, mas a tela não pede pelo que não é dele.
      if (!(state.ownTokens ?? []).includes(pedido.tokenId)) return Promise.resolve('Essa ficha não é sua')
      // N1 da troca com NPC: dar a um NPC vira pedido ao mestre (`troca.dar`); a espera acaba no `aguarda`.
      if (pedido.type === 'mochila.dar' && ehNpcNaTela(pedido.paraTokenId)) {
        return pedirAoNpc({ type: 'troca.dar', tokenId: pedido.tokenId, vagaId: pedido.vagaId, quantidade: pedido.quantidade, paraTokenId: pedido.paraTokenId })
      }
      const reqId = `m${nextReqId++}`
      if (!send({ ...pedido, reqId })) return Promise.resolve('Sem conexão com o mestre')
      return new Promise((resolve) => {
        pedidosDaMochila.set(reqId, resolve)
        setTimeout(() => {
          if (pedidosDaMochila.delete(reqId)) resolve('O mestre não respondeu: tente de novo')
        }, PEDIDO_DA_MOCHILA_ESPERA_MS)
      })
    },

    giveItem(itemId, toTokenId) {
      if (state.status !== 'playing' || toTokenId.length === 0) return false
      const own = state.ownTokens ?? []
      const dono = (state.map?.tokens ?? []).find((t) => own.includes(t.id) && carriedItemsOf(t).some((item) => item.id === itemId))
      if (dono === undefined) return false
      // N1 da troca com NPC: ao NPC, a vaga inteira vira pedido ao mestre; o aviso diz "Pedido enviado ao mestre".
      if (ehNpcNaTela(toTokenId)) {
        const vaga = carriedItemsOf(dono).find((item) => item.id === itemId)
        if (vaga === undefined) return false
        const reqId = `t${nextReqId++}`
        return send({ type: 'troca.dar', reqId, tokenId: dono.id, vagaId: itemId, quantidade: quantidadeDe(vaga), paraTokenId: toTokenId })
      }
      return send({ type: 'item.give', itemId, toTokenId })
    },

    giveCoins(toTokenId, moedas) {
      if (state.status !== 'playing' || toTokenId.length === 0 || !isCoinAmount(moedas) || moedas === 0) return false
      // Uma ficha só paga, e a ENCOSTADA no colega: o host não junta bolsas nem cobra da ficha longe.
      const map = state.map
      if (map === undefined) return false
      const alvo = map.tokens.find((t) => t.id === toTokenId)
      if (purseToward(ownTokensNow(), alvo, map.grid) < moedas) return false
      // N1 da troca com NPC: pagar a um NPC também espera o "Aceitar" do mestre.
      if (ehNpcNaTela(toTokenId)) return send({ type: 'troca.pagar', reqId: `t${nextReqId++}`, paraTokenId: toTokenId, moedas })
      return send({ type: 'coins.give', toTokenId, moedas })
    },

    answerTrade(accept) {
      const troca = state.troca
      if (state.status !== 'playing' || troca?.phase !== 'open') return false
      if (!send({ type: 'trade.answer', offerId: troca.offerId, answer: accept ? 'accept' : 'refuse' })) return false
      showTrade({ ...troca, id: nextNoticeId++, phase: 'answered' })
      return true
    },

    counterTrade(itemIds, moedas) {
      const troca = state.troca
      if (state.status !== 'playing' || troca?.phase !== 'open' || !isCoinAmount(moedas)) return false
      const ask = { itemIds: [...new Set(itemIds)], moedas }
      if (ask.itemIds.length === 0 && moedas === 0) return false
      // O host recusa (invalid_message) acima do teto, e esse erro some em jogo:
      // o cartão ficaria em 'countered' para sempre. Barra aqui, antes do envio.
      if (ask.itemIds.length > TRADE_ITEMS_MAX) return false
      // Só a ficha da oferta paga: o host não junta mochilas de fichas diferentes.
      const ficha = ownTradeToken(state.map?.tokens ?? [], state.ownTokens ?? [], troca.tokenId)
      if (ficha === undefined || !canPay(ficha, ask)) return false
      if (!send({ type: 'trade.counter', offerId: troca.offerId, itemIds: ask.itemIds, moedas })) return false
      showTrade({ ...troca, id: nextNoticeId++, phase: 'countered' })
      return true
    },

    dismissTrade() {
      const phase = state.troca?.phase
      // A aberta não se fecha sem resposta: o mestre ficaria esperando para sempre.
      if (phase === undefined || phase === 'open' || phase === 'answered' || phase === 'countered') return
      forgetTrade()
    },

    pullLever(pinId) {
      if (state.status !== 'playing' || pinId.length === 0) return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'alavanca') return false
      return send({ type: 'pin.lever', pinId })
    },

    markPinRead(pinId) {
      if (state.status !== 'playing') return false
      const pins = state.map?.pins
      if (pins === undefined || !pins.some((p) => p.id === pinId)) return false
      return send({ type: 'pin.read', pinId })
    },


    dismissNote() {
      const open = state.note
      if (open === undefined) return
      setState({ note: undefined, unreadNotes: (state.unreadNotes ?? []).filter((id) => id !== open.id) })
    },

    dismissShownPin() {
      if (state.shownPin !== undefined) setState({ shownPin: undefined })
    },

    cenarioLido(pinId) {
      if (state.cenarioLido?.pinId === pinId) setState({ cenarioLido: undefined })
      if (state.status !== 'playing') return false
      return send({ type: 'cenario.lido', pinId })
    },

    dismissAwayNotes() {
      const shown = state.awayNotes
      if (shown === undefined) return
      const read = new Set(shown.map((entry) => entry.id))
      setState({ awayNotes: undefined, unreadNotes: (state.unreadNotes ?? []).filter((id) => !read.has(id)) })
    },

    markNotebookRead() {
      if ((state.unreadNotes ?? []).length > 0) setState({ unreadNotes: undefined })
    },

    openRoomText(regionId) {
      // Só o que JÁ chegou no mapa: o host manda o texto a quem entrou na Sala.
      const room = state.map?.regions.find((r) => r.id === regionId)?.room
      const text = room?.textoAoEntrar
      if (room === undefined || text === undefined || !hasEnterText(room)) return false
      setState({ roomText: { id: regionId, title: room.name, text } })
      return true
    },

    dismissRoomText() {
      if (state.roomText !== undefined) setState({ roomText: undefined })
    },

    readClue(pinId) {
      if (state.status !== 'playing') return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      // Cartão vazio ("O mestre ainda não escreveu nada") não é pista: nem pede.
      // "?" FALAS (P5): o "?" com entradas tem o texto nelas, e o `description` vem vazio.
      if (pin === undefined || (pin.description.trim() === '' && !isPlayerSafePinImage(pin.image) && pin.falasVisiveis === undefined)) return false
      return send({ type: 'clue.read', pinId })
    },

    askCluePeers() {
      if (state.status !== 'playing' || !send({ type: 'clue.peers' })) return false
      setState({ cluePeers: { phase: 'loading' }, clueShow: undefined })
      return true
    },

    showClue(clueId, to) {
      if (state.status !== 'playing' || !(state.clues ?? []).some((entry) => entry.id === clueId)) return false
      if (!send({ type: 'clue.show', clueId, to })) return false
      setState({ clueShow: { to, phase: 'sending' } })
      return true
    },

    resetClueShare() {
      if (state.cluePeers !== undefined || state.clueShow !== undefined) setState({ cluePeers: undefined, clueShow: undefined })
    },

    askMapPeers() {
      if (state.status !== 'playing' || !send({ type: 'clue.peers' })) return false
      setState({ mapPeers: { phase: 'loading' }, mapShare: undefined })
      return true
    },

    shareMap(to) {
      if (state.status !== 'playing' || !send({ type: 'map.share', to })) return false
      setState({ mapShare: { to, phase: 'sending' } })
      return true
    },

    resetMapShare() {
      if (state.mapPeers !== undefined || state.mapShare !== undefined) setState({ mapPeers: undefined, mapShare: undefined })
    },

    dismissShownClue() {
      if (state.shownClue !== undefined) setState({ shownClue: undefined })
    },

    raiseHand(reason, text) {
      // Mão já acesa: o toque repetido não vira outro chamado.
      if (state.status !== 'playing' || state.call?.phase === 'waiting') return false
      const limpo = text?.trim() ?? '' // sem texto = só o motivo
      if (limpo.length > CALL_TEXT_MAX_LENGTH) return false
      const message: CallRaiseMessage = limpo === '' ? { type: 'call.raise', reason } : { type: 'call.raise', reason, text: limpo }
      if (!send(message)) return false
      clearCallTimer()
      setState({ call: { id: nextNoticeId++, phase: 'waiting', reason } })
      return true
    },

    lowerHand() {
      if (state.call?.phase !== 'waiting') return false
      if (!send({ type: 'call.lower' })) return false
      setState({ call: undefined })
      return true
    },

    askLetterPeers() {
      if (state.status !== 'playing' || !send({ type: 'letter.peers' })) return false
      setState({ letterPeers: { phase: 'loading' } })
      return true
    },

    sendLetter(to, via, text) {
      const limpo = text.trim()
      if (state.status !== 'playing' || to.length === 0 || limpo.length === 0 || limpo.length > LETTER_TEXT_MAX_LENGTH) return false
      if (!send({ type: 'letter.send', to, via, text: limpo })) return false
      setState({ letterSend: { to, via, phase: 'sending' } })
      return true
    },

    sendChat(channel, text, mentions) {
      const clean = cleanChatText(text)
      if (clean === '' || clean.length > CHAT_TEXT_MAX_LENGTH || !isChatMentionList(mentions)) return false
      if (state.chatSend?.phase === 'sending') return false
      // Sem ficha não há chat, em canal nenhum: o host recusaria com `not_seated`.
      if (state.status !== 'playing') return false
      const reqId = `c${nextReqId++}`
      if (!send({ type: 'chat.send', reqId, channel, text: clean, mentions: [...mentions] })) return false
      setState({ chatSend: { reqId, channel, phase: 'sending' } })
      return true
    },

    markChatRead(channel) {
      const unread = state.chatUnread
      if (unread === undefined || unread[channel].length === 0) return
      setState({ chatUnread: withUnreadChannel(unread, channel, []) })
    },

    rollDice(request) {
      // O mesmo filtro do host: pedido fora da faixa nem sai (ele recusaria a mensagem inteira).
      const valid = parseDiceRequest(request)
      if (valid === null) return false
      return send({ type: 'dice.roll', ...valid })
    },

    dismissArrival() {
      if (state.arrival !== undefined) setState({ arrival: undefined })
    },

    claimSeat(tokenId) {
      if (state.status !== 'waiting') return false
      // Um pedido por vez: o mestre ainda não respondeu o anterior.
      const phase = state.seatClaim?.phase
      if (phase === 'sent' || phase === 'pending') return false
      const option = (state.seatOptions ?? []).find((candidate) => candidate.tokenId === tokenId)
      if (option === undefined || !send({ type: 'seat.claim', tokenId })) return false
      setState({ seatClaim: { id: nextNoticeId++, phase: 'sent', tokenId, name: option.name } })
      return true
    },

    dancaPronto(dificuldade) {
      const danca = state.danca
      if (!dancaAceitaPronto(danca)) return false
      // "Só Expert" do mestre: o host recusaria calado, e a tela ficaria esperando um Pronto que não valeu.
      const permitida = danca.convite.permitida
      if (permitida !== 'escolha' && permitida !== dificuldade) return false
      if (!send({ type: 'danca.pronto', sessao: danca.sessao, dificuldade })) return false
      setState({ danca: { ...danca, pronto: dificuldade } })
      return true
    },

    dancaToques(lote) {
      const danca = state.danca
      if (!dancaNaPista(danca)) return false
      return enviarDanca({ type: 'danca.toques', sessao: danca.sessao, eventos: lote.eventos, placar: lote.placar })
    },

    dancaFim(placar) {
      const danca = state.danca
      if (!dancaNaPista(danca) || !enviarDanca({ type: 'danca.fim', sessao: danca.sessao, placar })) return false
      setState({ danca: { ...danca, fimEnviado: true } })
      return true
    },

    fecharDanca() {
      if (state.danca !== undefined) setState({ danca: undefined })
    },

    prontoFogo(ferramenta, dificuldade) {
      const fogo = state.fogo
      if (!fogoAceitaPronto(fogo)) return false
      const sozinho = fogo.convite.sozinho
      if (sozinho === undefined) {
        if (!enviarFogo({ type: 'fogo.pronto', sessao: fogo.sessao, ferramenta })) return false
      } else {
        // Sozinho no pino: a dificuldade que o mestre deixou (o host recusaria calado a outra).
        const escolhida = sozinho.permitida === 'escolha' ? dificuldade : sozinho.permitida
        if (escolhida === undefined || (dificuldade !== undefined && dificuldade !== escolhida)) return false
        if (!enviarFogo({ type: 'fogo.pronto', sessao: fogo.sessao, ferramenta, dificuldade: escolhida })) return false
      }
      setState({ fogo: { ...fogo, pronto: ferramenta } })
      return true
    },

    pedirFogo(pinId) {
      if (state.status !== 'playing') return false
      // Um fogo por vez na tela: o aberto fecha antes de pedir outro.
      const aberto = state.fogo
      if (aberto !== undefined && aberto.encerrada === undefined && aberto.desfecho === undefined) return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'fogo' || pin.minigameVisivel.entrada !== 'pino') return false
      return enviarFogo({ type: 'fogo.pedir', pinId })
    },

    entradasFogo(de, lista) {
      const fogo = state.fogo
      return fogoEmJogo(fogo) && enviarFogo({ type: 'fogo.entradas', sessao: fogo.sessao, de, lista })
    },

    hashFogo(tique, hash) {
      const fogo = state.fogo
      return fogoEmJogo(fogo) && enviarFogo({ type: 'fogo.hash', sessao: fogo.sessao, tique, hash })
    },

    fimFogo(tique, hash, placar) {
      const fogo = state.fogo
      if (!fogoEmJogo(fogo) || !enviarFogo({ type: 'fogo.fim', sessao: fogo.sessao, tique, hash, placar })) return false
      setState({ fogo: { ...fogo, fimEnviado: true } })
      return true
    },

    fecharFogo() {
      const fogo = state.fogo
      if (fogo === undefined) return
      if (fogoAceitaDesistir(fogo)) enviarFogo({ type: 'fogo.desistir', sessao: fogo.sessao, motivo: 'recusou' })
      setState({ fogo: undefined })
    },

    falhouFogo() {
      const fogo = state.fogo
      if (!fogoAceitaDesistir(fogo) || !enviarFogo({ type: 'fogo.desistir', sessao: fogo.sessao, motivo: 'erro' })) return false
      // O mestre voltou este jogador a Convidado: se o jogo carregar depois, o Pronto é pedido de novo.
      if (fogo.pronto !== undefined) setState({ fogo: { ...fogo, pronto: undefined } })
      return true
    },

    ouvirFogo(ouvinte) {
      ouvintesDoFogo.add(ouvinte)
      return () => {
        ouvintesDoFogo.delete(ouvinte)
      }
    },

    prontoBolha(dificuldade) {
      const bolha = state.bolha
      if (!bolhaAceitaPronto(bolha)) return false
      const sozinho = bolha.convite.sozinho
      if (sozinho === undefined) {
        if (!enviarBolha({ type: 'bolha.pronto', sessao: bolha.sessao })) return false
      } else {
        // Sozinho no pino: a dificuldade que o mestre deixou (o host recusaria calado a outra).
        const escolhida = sozinho.permitida === 'escolha' ? dificuldade : sozinho.permitida
        if (escolhida === undefined || (dificuldade !== undefined && dificuldade !== escolhida)) return false
        if (!enviarBolha({ type: 'bolha.pronto', sessao: bolha.sessao, dificuldade: escolhida })) return false
      }
      setState({ bolha: { ...bolha, pronto: true } })
      return true
    },

    pedirBolha(pinId) {
      if (state.status !== 'playing') return false
      // Uma bolha por vez na tela: a aberta fecha antes de pedir outra.
      const aberta = state.bolha
      if (aberta !== undefined && aberta.encerrada === undefined && aberta.desfecho === undefined) return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'bolha' || pin.minigameVisivel.entrada !== 'pino') return false
      return enviarBolha({ type: 'bolha.pedir', pinId })
    },

    fimBolha(placar) {
      const bolha = state.bolha
      if (!bolhaEmJogo(bolha) || !enviarBolha({ type: 'bolha.fim', sessao: bolha.sessao, placar })) return false
      setState({ bolha: { ...bolha, fimEnviado: true } })
      return true
    },

    fecharBolha() {
      const bolha = state.bolha
      if (bolha === undefined) return
      if (bolhaAceitaDesistir(bolha)) enviarBolha({ type: 'bolha.desistir', sessao: bolha.sessao, motivo: 'recusou' })
      setState({ bolha: undefined })
    },

    prontoAlavanca() {
      const alavanca = state.alavanca
      if (!alavancaAceitaPronto(alavanca) || !enviarAlavanca({ type: 'alavanca.pronto', sessao: alavanca.sessao })) return false
      setState({ alavanca: { ...alavanca, pronto: true } })
      return true
    },

    pedirAlavanca(pinId) {
      if (state.status !== 'playing') return false
      // Uma alavanca por vez na tela: a de antes só sai se já acabou (o "Tentar de novo" pede sobre o resultado).
      const aberta = state.alavanca
      if (aberta !== undefined && aberta.encerrada === undefined && aberta.fim === undefined) return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'alavanca' || pin.minigameVisivel.entrada !== 'pino') return false
      return enviarAlavanca({ type: 'alavanca.pedir', pinId })
    },

    giroAlavanca() {
      const alavanca = state.alavanca
      return alavancaEmRodada(alavanca) && enviarAlavanca({ type: 'alavanca.giro', sessao: alavanca.sessao })
    },

    pausarAlavanca() {
      const alavanca = state.alavanca
      return alavancaEmRodada(alavanca) && enviarAlavanca({ type: 'alavanca.pausa', sessao: alavanca.sessao })
    },

    continuarAlavanca() {
      const alavanca = state.alavanca
      return alavancaEmRodada(alavanca) && enviarAlavanca({ type: 'alavanca.continuar', sessao: alavanca.sessao })
    },

    fecharAlavanca() {
      const alavanca = state.alavanca
      if (alavanca === undefined) return
      if (alavancaAceitaDesistir(alavanca)) enviarAlavanca({ type: 'alavanca.desistir', sessao: alavanca.sessao })
      setState({ alavanca: undefined })
    },

    ouvirAlavanca(ouvinte) {
      ouvintesDaAlavanca.add(ouvinte)
      return () => {
        ouvintesDaAlavanca.delete(ouvinte)
      }
    },

    motorCarregando(sim) {
      if (motorLigando === sim) return
      motorLigando = sim
      // Já: o motor trava a thread logo depois, e o host precisa da marca antes do silêncio.
      if (sim && state.status === 'playing') sendPing()
    },

    falhouBolha() {
      const bolha = state.bolha
      if (!bolhaAceitaDesistir(bolha) || !enviarBolha({ type: 'bolha.desistir', sessao: bolha.sessao, motivo: 'erro' })) return false
      // O mestre voltou este jogador a Convidado: se o jogo carregar depois, o Pronto é pedido de novo.
      if (bolha.pronto) setState({ bolha: { ...bolha, pronto: false } })
      return true
    },

    pedirPesca(pinId) {
      if (state.status !== 'playing') return false
      // Uma pesca por vez na tela: a aberta fecha antes de pedir outra.
      if (state.pesca !== undefined && state.pesca.encerrada === undefined && !state.pesca.fimEnviado) return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'pesca' || pin.minigameVisivel.entrada !== 'pino') return false
      return enviarPesca({ type: 'pesca.pedir', pinId })
    },

    prontoPesca(dificuldade) {
      const pesca = state.pesca
      if (!pescaAceitaPronto(pesca)) return false
      // "Só Extremo" do mestre: o host recusaria calado, e a tela ficaria pescando sem placar.
      const permitida = pesca.convite.permitida
      if (permitida !== 'escolha' && permitida !== dificuldade) return false
      if (!enviarPesca({ type: 'pesca.pronto', sessao: pesca.sessao, dificuldade })) return false
      setState({ pesca: { ...pesca, pronto: dificuldade } })
      return true
    },

    vivoPesca(vivo) {
      const pesca = state.pesca
      if (!pescaNaAgua(pesca)) return false
      const agora = performance.now()
      if (agora - ultimoVivoDaPesca < PESCA_VIVO_INTERVALO_MS) return false
      if (!enviarPesca({ type: 'pesca.vivo', sessao: pesca.sessao, ...vivo, de: pesca.convite.lances })) return false
      ultimoVivoDaPesca = agora
      return true
    },

    lancePesca(lance) {
      const pesca = state.pesca
      if (!pescaNaAgua(pesca)) return false
      const registrada = registrarLance(pesca, lance)
      if (registrada === null || !enviarPesca({ type: 'pesca.lance', sessao: pesca.sessao, ...lance })) return false
      setState({ pesca: registrada })
      return true
    },

    fimPesca() {
      const pesca = state.pesca
      if (!pescaNaAgua(pesca) || !enviarPesca({ type: 'pesca.fim', sessao: pesca.sessao, cesto: pesca.cesto })) return false
      setState({ pesca: { ...pesca, fimEnviado: true } })
      return true
    },

    abrirMesaDeJogo(propId) {
      if (state.status !== 'playing') return false
      const prop = state.map?.props.find((p) => p.id === propId)
      if (prop === undefined || !ehMesaDeJogo(prop)) return false
      return enviarJogoDeMesa({ type: 'jogoDeMesa.abrir', propId })
    },

    assistirMesaDeJogo(propId) {
      if (state.status !== 'playing') return false
      return enviarJogoDeMesa({ type: 'jogoDeMesa.assistir', propId })
    },

    desafiarNaMesa(propId, jogo, convidados) {
      if (state.status !== 'playing') return false
      return enviarJogoDeMesa({ type: 'jogoDeMesa.desafiar', propId, jogo, convidados, reqId: `r${nextNoticeId++}` })
    },

    cancelarConviteDeMesa(convite) {
      return state.status === 'playing' && enviarJogoDeMesa({ type: 'jogoDeMesa.cancelar', convite })
    },

    responderConviteDeMesa(convite, aceito) {
      return state.status === 'playing' && enviarJogoDeMesa({ type: 'jogoDeMesa.responder', convite, aceito })
    },

    jogarNaMesa({ partida, versao, indice }) {
      return state.status === 'playing' && enviarJogoDeMesa({ type: 'jogoDeMesa.lance', partida, versao, indice })
    },

    desistirNaMesa(partida) {
      return state.status === 'playing' && enviarJogoDeMesa({ type: 'jogoDeMesa.desistir', partida })
    },

    fecharPartidaDeMesa() {
      const j = state.jogoDeMesa
      if (j?.partida === undefined) return
      // Quem assiste sai da lista do host; quem jogou e a partida acabou, só fecha a tela.
      if (j.partida.lugar === null) enviarJogoDeMesa({ type: 'jogoDeMesa.sair', partida: j.partida.partida })
      setState({ jogoDeMesa: fecharPartidaDeMesa(j) })
    },

    fecharEscolhaDeMesa() {
      const j = state.jogoDeMesa
      if (j?.mesa !== undefined) setState({ jogoDeMesa: { ...j, mesa: undefined } })
    },

    abrirObjeto(propId) {
      if (state.status !== 'playing') return false
      // Um objeto por vez: o que está aberto na tela fecha antes (ou termina).
      if (state.objeto !== undefined) return false
      const prop = state.map?.props.find((p) => p.id === propId)
      if (prop?.abrivel !== 'fechado') return false
      return enviarObjeto({ type: 'objeto.abrir', propId })
    },

    venceuObjeto() {
      const objeto = state.objeto
      if (objeto === undefined || objeto.venceuEnviado) return false
      if (!enviarObjeto({ type: 'objeto.venceu', sessao: objeto.sessao, propId: objeto.propId })) return false
      setState({ objeto: { ...objeto, venceuEnviado: true } })
      return true
    },

    fecharObjeto() {
      if (state.objeto !== undefined) setState({ objeto: undefined })
    },

    entrarNoPuzzle(desafioId, tokenId) {
      // Um puzzle por vez: o aberto sai antes (`sairDoPuzzle`).
      if (state.status !== 'playing' || state.puzzle !== undefined) return false
      if (puzzleQueSaiu === desafioId) puzzleQueSaiu = null
      return enviarPuzzle(tokenId === undefined ? { type: 'puzzle.entrar', desafioId } : { type: 'puzzle.entrar', desafioId, tokenId })
    },

    acaoNoPuzzle(acao) {
      const aberto = state.puzzle
      if (state.status !== 'playing' || aberto === undefined || aberto.fechado !== null) return false
      return enviarPuzzle({ type: 'puzzle.acao', desafioId: aberto.desafioId, rev: aberto.vista.rev, acao })
    },

    sairDoPuzzle() {
      const aberto = state.puzzle
      if (aberto === undefined) return
      // Uma vista que já estava a caminho não reabre a tela que ele fechou.
      puzzleQueSaiu = aberto.desafioId
      // Fechado pelo mestre: o host já o tirou de dentro.
      if (aberto.fechado === null) enviarPuzzle({ type: 'puzzle.sair', desafioId: aberto.desafioId })
      setState({ puzzle: undefined })
    },

    lerDocumentoNoMapa(noMapaId, tokenId) {
      if (state.status !== 'playing') return false
      return enviarDocumento(tokenId === undefined ? { type: 'documento.ler', noMapaId } : { type: 'documento.ler', noMapaId, tokenId })
    },

    lerDocumentoDaLista(docId) {
      if (state.status !== 'playing') return false
      return enviarDocumento({ type: 'documento.ler', docId, daLista: true })
    },

    documentoLido(docId) {
      if (state.status !== 'playing') return false
      return enviarDocumento({ type: 'documento.lido', docId })
    },

    fecharDocumento() {
      if (state.documento !== undefined) setState({ documento: undefined })
    },

    fecharPesca() {
      const pesca = state.pesca
      if (pesca === undefined) return
      // Desistiu no meio: o mestre fica sabendo do cesto que ele tem, em vez de vê-lo pescando para sempre.
      if (pescaNaAgua(pesca)) enviarPesca({ type: 'pesca.fim', sessao: pesca.sessao, cesto: pesca.cesto })
      setState({ pesca: undefined })
    },

    pedirTiro(pinId) {
      if (state.status !== 'playing') return false
      // Uma rodada por vez na tela: no meio dela não se pede outra barraca.
      if (tiroAtirando(state.tiro)) return false
      const pin = state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'tiro' || pin.minigameVisivel.entrada !== 'pino') return false
      return enviarTiro({ type: 'tiro.pedir', pinId })
    },

    prontoTiro(dificuldade) {
      const tiro = state.tiro
      if (!tiroAceitaPronto(tiro)) return false
      // "Só Extremo" do mestre: o host recusaria calado, e a tela ficaria esperando o início.
      const permitida = tiro.convite.permitida
      if (permitida !== 'escolha' && permitida !== dificuldade) return false
      if (!enviarTiro({ type: 'tiro.pronto', sessao: tiro.sessao, dificuldade })) return false
      setState({ tiro: { ...tiro, pedindo: dificuldade } })
      return true
    },

    vivoTiro(vivo) {
      const tiro = state.tiro
      if (!tiroAtirando(tiro)) return false
      const agora = performance.now()
      if (agora - ultimoVivoDoTiro < TIRO_VIVO_INTERVALO_MS) return false
      if (!enviarTiro({ type: 'tiro.vivo', sessao: tiro.sessao, rodada: tiro.rodada.n, ...vivo })) return false
      ultimoVivoDoTiro = agora
      return true
    },

    fimTiro(fim) {
      const tiro = state.tiro
      if (!tiroAtirando(tiro)) return false
      const enviado = enviarTiro({ type: 'tiro.fim', sessao: tiro.sessao, rodada: tiro.rodada.n, ...fim })
      // Com ou sem rede, a rodada acabou nesta tela: o host conta a tentativa de qualquer jeito.
      setState({ tiro: { ...tiro, rodada: undefined } })
      return enviado
    },

    fecharTiro() {
      if (state.tiro === undefined) return
      setState({ tiro: undefined })
    },

    answerSecretCheck(result) {
      const check = state.secretCheck
      if (state.status !== 'playing' || check === undefined || !isSecretCheckResult(result)) return false
      if (!send({ type: 'secret.check.answer', id: check.id, result })) return false
      closeSecretCheckCard('sent')
      return true
    },

    switchView(tokenId) {
      if (state.status !== 'playing' || !(state.elsewhere ?? []).some((item) => item.tokenId === tokenId)) return false
      if (!send({ type: 'view.switch', tokenId })) return false
      forgetSceneLocals()
      // Pino livre ainda na pausa antes de sair: o pedido era de um pino da
      // cena que ele largou e sairia já na nova. Desiste aqui. O pedido que
      // espera o mestre fica: quem o derruba é o host, que avisa com
      // `pin.travel.cancelled` e tira a linha da fila do mestre.
      if (state.travel?.phase === 'waiting' && state.travel.direct) {
        clearTravelTimer()
        setState({ travel: undefined })
      }
      return true
    },

    requestTokenAction(tokenId, action, text) {
      if (state.status !== 'playing' || state.tokenAction?.phase === 'waiting') return false
      // A própria ficha se arrasta; o cartão de ação é só da alheia (o host recusaria igual).
      if ((state.ownTokens ?? []).includes(tokenId)) return false
      const token = state.map?.tokens.find((t) => t.id === tokenId)
      if (token === undefined) return false
      const said = text.trim()
      if (said === '' || said.length > TOKEN_ACTION_TEXT_MAX_LENGTH) return false
      const reqId = `a${nextReqId++}`
      if (!send({ type: 'token.action', reqId, tokenId, action, text: said })) return false
      clearTokenAction()
      pendingActionReqId = reqId
      // O nome que ELE viu no cartão: é com ele que o aviso fala, e o host nunca manda nome de volta.
      setState({ tokenAction: { id: nextNoticeId++, phase: 'waiting', action, targetName: tokenCardName(token) } })
      return true
    },

    dismissTokenAction() {
      const notice = state.tokenAction
      if (notice === undefined || notice.phase === 'waiting') return
      clearTokenAction()
      setState({ tokenAction: undefined })
    },

    dismissActedOn() {
      if (state.actedOn !== undefined) setState({ actedOn: undefined })
    },

    setMyNotes(notes) {
      if (isTable) return
      myNotesDirty = true
      setState({ myNotes: [...notes] })
      scheduleMyNotes(0)
    },

    startWait(minutes, who = '', where = '') {
      if (state.status !== 'playing' || !isWaitMinutes(minutes)) return false
      const colega = who.trim()
      const lugar = where.trim()
      // Mesmo teto do host: acima dele a mensagem inteira cairia lá.
      if (colega.length > NAME_MAX_LENGTH || lugar.length > ESPERA_ONDE_MAX_LENGTH) return false
      const message: WaitSetMessage = { type: 'wait.set', minutes }
      if (colega !== '') message.who = colega
      if (lugar !== '') message.where = lugar
      return send(message)
    },

    stopWait() {
      if (!send({ type: 'wait.clear' })) return false
      // Na hora, sem esperar a volta: quem desiste não quer ver "Esperando…" mais um instante.
      if (state.wait !== undefined) setState({ wait: undefined })
      return true
    },

    dismissWaitEnded() {
      if (state.waitEnded === undefined) return
      clearWaitEndedTimer()
      setState({ waitEnded: undefined })
    },

    askRoutePeers() {
      if (state.status !== 'playing' || !send({ type: 'clue.peers' })) return false
      setState({ routePeers: { phase: 'loading' }, routeShow: undefined })
      return true
    },

    showRoute(to, points) {
      if (state.status !== 'playing' || points.length < ROUTE_MIN_POINTS) return false
      if (!send({ type: 'route.show', to, points: points.map((p) => ({ x: p.x, y: p.y })) })) return false
      setState({ routeShow: { to, phase: 'sending' } })
      return true
    },

    resetRouteShare() {
      if (state.routePeers !== undefined || state.routeShow !== undefined) setState({ routePeers: undefined, routeShow: undefined })
    },

    dismissSharedRoute() {
      clearSharedRouteTimer()
      if (state.sharedRoute !== undefined) setState({ sharedRoute: undefined })
    },

    setOwnTokenName(tokenId, name) {
      const limpo = name.trim()
      if (limpo.length < NAME_MIN_LENGTH || limpo.length > NAME_MAX_LENGTH) return false
      return editOwnToken(tokenId, { type: 'token.edit', tokenId, name: limpo }, { name: limpo })
    },

    setOwnTokenPhoto(tokenId, image) {
      // Forma certa E tamanho que o servidor aceita: acima do teto de envio a
      // foto nem sai — o jogador fica na mesa com a foto de antes.
      if (!fitsTokenPhotoSend(image)) return false
      // `image: null` junto: o caminho do disco do mestre (quando havia um)
      // deixa de valer para este token — a foto agora é a que o jogador
      // escolheu, e é a embutida que viaja. Mesma forma que o host vai gravar.
      return editOwnToken(tokenId, { type: 'token.edit', tokenId, image }, { image: null, imageData: image })
    },

    setOwnTokenAura(tokenId, ligada) {
      const aura = lerAura(state.map?.tokens.find((t) => t.id === tokenId)?.aura)
      if (aura === null) return false
      return editOwnToken(tokenId, { type: 'token.aura', tokenId, ligada }, { aura: { tipo: aura.tipo, ligada } })
    },

    acenderItem(tokenId, itemId, acesa) {
      const token = state.map?.tokens.find((t) => t.id === tokenId)
      const mochila = token === undefined ? null : mochilaComAVagaAcesa(carriedItemsOf(token), itemId, acesa)
      if (mochila === null) return false
      // As fichas de personagem DELE (`fichasDoPersonagem` do host) incluem a peça do acervo marcada NPC
      // que o recorte manda `emprestada`; o `item.acender` do host aceita as mesmas.
      const fichaDePersonagem = state.personagens?.tokens.some((ficha) => ficha.tokenId === tokenId) === true
      return editOwnToken(tokenId, { type: 'item.acender', tokenId, itemId, acesa }, { mochila }, fichaDePersonagem)
    },

    criarPersonagem(tokenId) {
      if (state.status !== 'playing' || envioDePersonagemNoAr()) return false
      const mensagem: PersonagemCriarMessage = { type: 'personagem.criar', reqId: `p${nextReqId++}`, tokenId }
      if (!send(mensagem)) return false
      comecarEnvioDePersonagem('criar', null, [mensagem.reqId])
      return true
    },

    salvarPersonagem(base, rascunho) {
      if (state.status !== 'playing') return { ok: false, erro: 'A ficha só salva com você na mesa.' }
      if (envioDePersonagemNoAr()) return { ok: false, erro: 'Ainda esperando a mesa responder o último envio.' }
      // Conserto das fichas F1 (bug 6): a aba inteira sai por cima da ficha que a mesa mandou por último (a base do host),
      // com o que o mestre mudou desde que a edição abriu; sem isso, o Salvar desfazia a mudança dele na mesma aba.
      const recebida = state.personagens?.personagens.find((personagem) => personagem.id === base.id)
      const pacote = mensagensDoSalvar(base, rascunho, { novoReqId: () => `p${nextReqId++}`, cabe: cabeNoTeto }, recebida)
      if (!pacote.ok) return pacote
      if (pacote.mensagens.length === 0) return { ok: true, nada: true }
      // Todas ou nenhuma: o socket que cai no meio deixaria a ficha meio salva sem a tela saber qual meio.
      if (socket === null || socket.readyState !== SOCKET_OPEN) return { ok: false, erro: 'Sem conexão com a mesa agora. Tente de novo quando ela voltar.' }
      const enviados = pacote.mensagens.filter((mensagem) => send(mensagem))
      comecarEnvioDePersonagem('salvar', base.id, enviados.map((mensagem) => mensagem.reqId))
      // Alguma não saiu: o envio nasce falho (a tela fica com o rascunho); o que saiu ainda responde, e não muda isso.
      const comecado = state.envioDePersonagem
      if (enviados.length < pacote.mensagens.length && comecado !== undefined) setState({ envioDePersonagem: { ...comecado, falhou: true } })
      return { ok: true, nada: false }
    },
    ajustarPersonagem(personagemId, ajuste) {
      // Sem conexão agora, o clique não entra: mostrar o valor e desfazer depois seria pior que avisar já.
      if (state.status !== 'playing' || socket === null || socket.readyState !== SOCKET_OPEN) return false
      const chave = `${personagemId}|${ajuste.parte}|${ajuste.chave}`
      // Conserto das fichas F1 (bug 5): de onde ele partiu é o do PRIMEIRO clique desta parte na fila (o que via antes
      // de mexer); a mesa aplica a diferença se a ficha mudou no meio (um golpe), em vez de apagar o golpe. O clique
      // seguinte soma só o passo DELE (o valor e o `de` dele vêm da tela, que já mostra o golpe que chegou no meio): o
      // valor dele por cima do `de` do primeiro contaria o golpe de novo a cada clique. Clique sem `de` vale como veio.
      const naFila = filaDeAjustes.get(chave)
      const juntado = naFila === undefined || ajuste.de === undefined ? ajuste : { valor: naFila.valor + (ajuste.valor - ajuste.de), de: naFila.de }
      const { valor, de } = juntado
      // Sai e entra de novo: a fila fica na ORDEM do último clique de cada parte
      // (o máximo que subiu antes da cura tem de chegar antes dela).
      filaDeAjustes.delete(chave)
      filaDeAjustes.set(chave, { personagemId, parte: ajuste.parte, chave: ajuste.chave, valor, ...(de === undefined ? {} : { de }) })
      agendarAjustes()
      publicarAjustes(false)
      return true
    },
    pedirLivro() {
      const sistema = state.sistemaDeRpg
      if (sistema === undefined || sistema === null || state.resumoDoLivro === undefined) return false
      const atual = state.livroDeRegras
      if (atual !== undefined && atual.estado !== 'falhou') return true
      const mensagem: LivroPedirMessage = { type: 'livro.pedir', reqId: `l${nextReqId++}`, sistemaId: sistema.id }
      if (!send(mensagem)) {
        setState({ livroDeRegras: { estado: 'falhou' } })
        return false
      }
      chegadaDoLivro = { reqId: mensagem.reqId, total: null, partes: [] }
      setState({ livroDeRegras: { estado: 'chegando' } })
      clearLivroTimer()
      livroTimer = setTimeout(() => {
        livroTimer = null
        falharLivro()
      }, LIVRO_PRAZO_MS)
      return true
    },
    passarVezNaBatalha(cartaId, rodada) {
      const estado = state.batalhaEstado
      // A mesma conferência do host, antes de sair: o botão que ficou na tela depois da vez andar não manda nada.
      // G1 (L2): a vez do bando que ele comanda também é dele para passar.
      const dele = estado !== undefined && (estado.minhaVez || estado.comando?.cartaId === cartaId)
      if (state.status !== 'playing' || estado === undefined || !dele || estado.vez !== cartaId || estado.rodada !== rodada) return false
      const mensagem: BatalhaPassarMessage = { type: 'batalha.passar', reqId: `b${nextReqId++}`, cartaId, rodada }
      return pedirNaBatalha(`passar|${cartaId}|${rodada}`, mensagem)
    },
    desfazerNaBatalha(linhaId) {
      const linha = state.batalhaEstado?.registro.find((candidata) => candidata.id === linhaId)
      if (state.status !== 'playing' || linha === undefined || !linha.podeDesfazer || linha.desfeita !== undefined) return false
      const mensagem: BatalhaDesfazerMessage = { type: 'batalha.desfazer', reqId: `b${nextReqId++}`, linhaId }
      return pedirNaBatalha(`desfazer|${linhaId}`, mensagem)
    },
    // BATALHA F2: cada pedido passa pelo MESMO parser do host antes de sair (pedido torto não sai) e
    // pela conferência que o recorte deixa fazer aqui; posse, vez e regra o host e a store conferem de novo.
    agirNaBatalha(vez, pedido) {
      const estado = state.batalhaEstado
      if (state.status !== 'playing' || estado === undefined) return false
      if (vez === null) {
        // Fora da vez, só o contra-ataque que ele ganhou (Q6) e ainda não usou.
        const contraDe = pedido.tipo === 'concentrar' ? undefined : pedido.contraDe
        if (contraDe === undefined || !(estado.contras ?? []).some((contra) => contra.golpeId === contraDe)) return false
      } else if (!estado.minhaVez || estado.vez !== vez.cartaId || estado.rodada !== vez.rodada) return false
      const mensagem = parseBatalhaAgir({ type: 'batalha.agir', reqId: `b${nextReqId++}`, vez, pedido })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('agir', [mensagem.vez, mensagem.pedido]), mensagem)
    },
    // G1 (L2): o invocado que ele comanda age na vez do bando (o mesmo `batalha.agir`, com `invocado`); o host confere de novo.
    agirComInvocadoNaBatalha(vez, tokenId, pedido) {
      const estado = state.batalhaEstado
      const comando = estado?.comando
      if (state.status !== 'playing' || estado === undefined || comando === undefined) return false
      if (estado.vez !== vez.cartaId || comando.cartaId !== vez.cartaId || estado.rodada !== vez.rodada || !comando.membros.some((membro) => membro.tokenId === tokenId)) return false
      const mensagem = parseBatalhaAgir({ type: 'batalha.agir', reqId: `b${nextReqId++}`, vez, pedido, invocado: tokenId })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('agir', [mensagem.vez, tokenId, mensagem.pedido]), mensagem)
    },
    reagirNaBatalha(pedido) {
      const estado = state.batalhaEstado
      if (state.status !== 'playing' || estado === undefined) return false
      // Golpe esperando: só a caixa REAÇÃO dele (esse golpe nessa ficha). Reação livre (`rolar` sem golpe): só ficha dele.
      if (pedido.golpeId === null) {
        if (!(state.ownTokens ?? []).includes(pedido.tokenId)) return false
      } else if (!(estado.reacoes ?? []).some((reacao) => reacao.golpeId === pedido.golpeId && reacao.tokenId === pedido.tokenId)) return false
      const mensagem = parseBatalhaReagir({ type: 'batalha.reagir', reqId: `b${nextReqId++}`, pedido })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('reagir', mensagem.pedido), mensagem)
    },
    darDanoEmMim(tokenId, valor) {
      if (state.status !== 'playing' || state.batalhaEstado === undefined || !(state.ownTokens ?? []).includes(tokenId)) return false
      const mensagem = parseBatalhaDano({ type: 'batalha.dano', reqId: `b${nextReqId++}`, tokenId, valor })
      if (mensagem === null) return false
      return pedirNaBatalha(`dano|${tokenId}|${valor}`, mensagem)
    },
    escolherArmasNaBatalha(personagemId, armas) {
      const estado = state.batalhaEstado
      if (state.status !== 'playing' || estado === undefined || !(estado.meus ?? []).some((meu) => meu.personagemId === personagemId)) return false
      const mensagem = parseBatalhaArmas({ type: 'batalha.armas', reqId: `b${nextReqId++}`, personagemId, armas })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('armas', [personagemId, mensagem.armas]), mensagem)
    },
    mirarNaBatalha(msg) {
      // Fechar sai sempre que há conexão (a mira presa na tela dos outros seria pior); abrir, só com a faixa na tela.
      if (!('off' in msg) && (state.status !== 'playing' || state.batalhaEstado === undefined)) return false
      const mensagem = parseBatalhaMira(msg)
      return mensagem !== null && send(mensagem)
    },
    zerarCargaNaBatalha(personagemId) {
      const estado = state.batalhaEstado
      if (state.status !== 'playing' || estado === undefined || !(estado.meus ?? []).some((meu) => meu.personagemId === personagemId && meu.carga > 0)) return false
      const mensagem = parseBatalhaZerarCarga({ type: 'batalha.zerarCarga', reqId: `b${nextReqId++}`, personagemId })
      if (mensagem === null) return false
      return pedirNaBatalha(`zerarCarga|${personagemId}`, mensagem)
    },
    recarregarNaBatalha(vez, armaId, balaId) {
      const estado = state.batalhaEstado
      if (state.status !== 'playing' || estado === undefined || !estado.minhaVez || estado.vez !== vez.cartaId || estado.rodada !== vez.rodada) return false
      const mensagem = parseBatalhaRecarregar({ type: 'batalha.recarregar', reqId: `b${nextReqId++}`, vez, armaId, balaId })
      if (mensagem === null) return false
      return pedirNaBatalha(`recarregar|${vez.cartaId}|${vez.rodada}|${armaId}|${balaId}`, mensagem)
    },
    passivaNaBatalha(pedido) {
      const estado = state.batalhaEstado
      if (state.status !== 'playing' || estado === undefined || !(state.ownTokens ?? []).includes(pedido.tokenId)) return false
      // Responder ao lembrete só com ele esperando (o host confere de novo).
      if (pedido.tipo === 'lembrete' && !(estado.meus ?? []).some((meu) => (meu.lembretes ?? []).some((lembrete) => lembrete.cartaoId === pedido.cartaoId))) return false
      const mensagem = parseBatalhaPassiva({ type: 'batalha.passiva', reqId: `b${nextReqId++}`, pedido })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('passiva', mensagem.pedido), mensagem)
    },
    evoluirNaBatalha(pedido) {
      const estado = state.batalhaEstado
      if (state.status !== 'playing' || estado === undefined || !(state.ownTokens ?? []).includes(pedido.tokenId)) return false
      // Já evoluída nesta batalha não sai de novo (o host confere de novo).
      if ((estado.meus ?? []).some((meu) => (meu.evoluidas ?? []).includes(pedido.cartaoId))) return false
      const mensagem = parseBatalhaEvoluir({ type: 'batalha.evoluir', reqId: `b${nextReqId++}`, pedido })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('evoluir', mensagem.pedido), mensagem)
    },
    invocarNaBatalha(pedido) {
      const estado = state.batalhaEstado
      if (state.status !== 'playing' || estado === undefined || !(state.ownTokens ?? []).includes(pedido.tokenId)) return false
      const mensagem = parseBatalhaInvocar({ type: 'batalha.invocar', reqId: `b${nextReqId++}`, pedido })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('invocar', mensagem.pedido), mensagem)
    },
    marcarNaBatalha(pedido) {
      if (state.status !== 'playing' || state.batalhaEstado === undefined) return false
      const mensagem = parseBatalhaMarcar({ type: 'batalha.marcar', reqId: `b${nextReqId++}`, pedido })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('marcar', mensagem.pedido), mensagem)
    },
    ajustarNaBatalha(pedido) {
      if (state.status !== 'playing' || state.batalhaEstado === undefined || !(state.ownTokens ?? []).includes(pedido.tokenId)) return false
      const mensagem = parseBatalhaAjustar({ type: 'batalha.ajustar', reqId: `b${nextReqId++}`, pedido })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('ajustar', mensagem.pedido), mensagem)
    },
    ajudaNaBatalha(pedido) {
      if (state.status !== 'playing' || state.batalhaEstado === undefined) return false
      const mensagem = parseBatalhaAjuda({ type: 'batalha.ajuda', reqId: `b${nextReqId++}`, pedido })
      if (mensagem === null) return false
      return pedirNaBatalha(`ajuda:${mensagem.pedido.tipo}:${mensagem.pedido.ajudaId}`, mensagem)
    },
    escolherCompanionsNaBatalha(donoPersonagemId, escolhidos) {
      if (state.status !== 'playing' || state.batalhaEstado === undefined) return false
      const mensagem = parseBatalhaCompanions({ type: 'batalha.companions', reqId: `b${nextReqId++}`, donoPersonagemId, escolhidos: [...escolhidos] })
      if (mensagem === null) return false
      return pedirNaBatalha(`companions:${donoPersonagemId}`, mensagem)
    },
    ganharContadorNaBatalha(tokenId, cartaoId) {
      if (state.status !== 'playing' || state.batalhaEstado === undefined || !(state.ownTokens ?? []).includes(tokenId)) return false
      const mensagem = parseBatalhaContador({ type: 'batalha.contador', reqId: `b${nextReqId++}`, pedido: { tipo: 'ganhar', tokenId, cartaoId } })
      if (mensagem === null) return false
      return pedirNaBatalha(chaveDoPedido('contador', mensagem.pedido), mensagem)
    },
    // BATALHA DBT: a mesma conferência que a vista deixa fazer aqui; posse, vez e regra o host confere de novo.
    declararNaBatalhaDBT(combatenteId, transformacaoId) {
      const estado = state.batalhaDBTEstado
      const declaracao = estado?.declaracoes.find((candidata) => candidata.combatenteId === combatenteId)
      if (state.status !== 'playing' || declaracao === undefined) return false
      if (transformacaoId !== null && !declaracao.formas.some((forma) => forma.id === transformacaoId)) return false
      return pedirNaBatalhaDBT(`declarar|${combatenteId}`, { type: 'batalhaDBT.declarar', reqId: `d${nextReqId++}`, combatenteId, transformacaoId })
    },
    agirNaBatalhaDBT(combatenteId, opcao, alvos, extras) {
      const meu = state.batalhaDBTEstado?.meus.find((candidato) => candidato.tokenId === combatenteId)
      const vez = meu?.vez ?? null
      if (state.status !== 'playing' || meu === undefined || vez === null) return false
      const escolhida = meu.acoes.find((candidata) => candidata.chave === opcao)
      if (escolhida === undefined || escolhida.bloqueio !== null) return false
      const pedido = { type: 'batalhaDBT.agir', reqId: `d${nextReqId++}`, combatenteId, vez, opcao, alvos: [...alvos], ...(extras === undefined ? {} : { extras }) }
      return pedirNaBatalhaDBT(chaveDoPedido('agir', [combatenteId, vez, opcao, alvos, extras ?? null]), pedido)
    },
    responderNaBatalhaDBT(pendenciaId, combatenteId, opcao, extra) {
      const pendencia = state.batalhaDBTEstado?.pendencias.find((candidata) => candidata.id === pendenciaId && candidata.combatenteId === combatenteId)
      if (state.status !== 'playing' || pendencia === undefined || !pendencia.ativa) return false
      const escolhida = pendencia.opcoes.find((candidata) => candidata.chave === opcao)
      if (escolhida === undefined || escolhida.bloqueio !== null) return false
      const pedido = {
        type: 'batalhaDBT.responder',
        reqId: `d${nextReqId++}`,
        pendenciaId,
        combatenteId,
        opcao,
        ...(extra?.aposta === undefined || escolhida.pede !== 'aposta' ? {} : { aposta: extra.aposta }),
        ...(extra?.atributo === undefined || escolhida.pede !== 'atributo' ? {} : { atributo: extra.atributo }),
      }
      return pedirNaBatalhaDBT(chaveDoPedido('responder', [pendenciaId, combatenteId]), pedido)
    },
    passarVezNaBatalhaDBT(combatenteId) {
      const vez = state.batalhaDBTEstado?.meus.find((candidato) => candidato.tokenId === combatenteId)?.vez ?? null
      if (state.status !== 'playing' || vez === null) return false
      return pedirNaBatalhaDBT(`passar|${combatenteId}|${vez.rodada}|${vez.turno}`, { type: 'batalhaDBT.passar', reqId: `d${nextReqId++}`, vez: { combatenteId, ...vez } })
    },
    desfazerNaBatalhaDBT(linhaId) {
      const linha = state.batalhaDBTEstado?.registro.find((candidata) => candidata.id === linhaId)
      if (state.status !== 'playing' || linha === undefined || !linha.podeDesfazer || linha.desfeita) return false
      return pedirNaBatalhaDBT(`desfazer|${linhaId}`, { type: 'batalhaDBT.desfazer', reqId: `d${nextReqId++}`, linhaId })
    },
    reconnect: restart,
    wake() {
      if (state.reconnecting !== undefined) {
        // Tentativa no ar tem o prazo dela; duas de uma vez só brigariam pelo socket.
        if (socket === null) attemptNow()
        return
      }
      if (sessionOver() || socket === null) return
      // A tela ficou apagada e os timers nem rodaram (ou rodaram de minuto em
      // minuto): o socket pode estar morto sem saber, ou vivo. Mudo há mais que
      // o prazo = confirma com um ping curto, e sem resposta a volta tenta já —
      // a pessoa está olhando. Senão, um ping agora confirma mais cedo.
      if (hostSilent()) {
        probeAfterWake()
        return
      }
      sendPing()
    },
    retryNow() {
      if (state.reconnecting === undefined) return
      abandonAttempt()
      attemptNow()
    },
    setAway(away) {
      if (away) {
        if (state.status !== 'playing' || !send({ type: 'away', away: true })) return false
        // O gesto do laser morre aqui: quem saiu não aponta nada.
        resetOwnLaser()
        setState({ away: true })
        return true
      }
      if (state.away !== true) return false
      if (send({ type: 'away', away: false })) {
        setState({ away: undefined })
        return true
      }
      // O socket caiu durante a ausência: religa, e a volta sai quando o mestre responder.
      wantsBack = true
      restart()
      return true
    },
    close: detach,
  }
}
