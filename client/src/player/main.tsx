import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { JOIN_CODE_LENGTH, NAME_MAX_LENGTH, type ClueEntry, type NoteEntry } from '../net/protocol'
import { latestActionNotice } from './moveNotice'
import { textoDaRecusaDaPesca } from './estadoDaPesca'
import { textoDaRecusaDoTiro } from './estadoDoTiro'
import { textoDaRecusaDoFogo } from './estadoDoFogo'
import { textoDaRecusaDaBolha } from './estadoDaBolha'
import { textoDaRecusaDaAlavanca } from './estadoDaAlavanca'
import { chamadoDaBatalha } from './chamadoDaBatalha'
import { themeCss } from '../theme'
import { chatOf, contaLembrada, createPlayerConnection, esquecerContaLembrada, PUZZLE_RECUSA_AVISO_MS, RESUME_STORAGE_KEY } from './playerConnection'
import type { PlayerConnectionOptions } from './playerConnection'
import { PIN_MAX_DIGITOS, PIN_MIN_DIGITOS } from '../lib/contasDosJogadores'
import { rotuloDoNavegador } from './rotuloDoAparelho'
import { instalarSonsDoJogador } from './sonsDoJogador'
import { instalarSonsAoVivo, type SonsAoVivo } from './sonsAoVivoDoJogador'
import { FaixaTocarParaOuvir } from './FaixaTocarParaOuvir'
import { pedeGzip } from '../net/pacoteComprimido'
import { carregarPacoteDaPagina } from '../lib/pacoteDeAnimacoes'
import type { PlayerConnection, PlayerState, SeatClaimNotice, SocketLike, StorageLike } from './playerConnection'
import type { SeatOption } from '../net/protocol'
import { SeatPicker } from './SeatPicker'
import { travelNoticeText } from './travelNoticeText'
import { OWN_TOKEN_CSS, PlayerView } from './PlayerView'
import { PlayerPanel, loadPlayerSettings, savePlayerSettings } from './PlayerPanel'
import { PlayerPinCard } from './PlayerPinCard'
import { PlayerItemCard } from './PlayerItemCard'
import { acharItemNoMapa, fichaAlcancaItem } from '../lib/itemNoMapa'
import { PlayerPinChooser } from './PlayerPinChooser'
import { ARRIVAL_CARD_TITLE, PlayerNoteCard } from './PlayerNoteCard'
import { formatNoteTime } from './PlayerNotebook'
import { PlayerMarkCard } from './PlayerMarkCard'
import { PlayerPeek } from './PlayerPeek'
import { PlayerFerrolho } from './PlayerFerrolho'
import { acaoDeFerrolho, tokenAlcancaPino } from '../lib/ferrolho'
import { PlayerTokenCard, type TokenCardGive } from './PlayerTokenCard'
import { PlayerInventory } from './PlayerInventory'
import { BotaoLerPapel, botaoDosDocumentos, GavetaDeDocumentos, LeituraDoDocumento } from './PlayerDocumentos'
import { AquecimentoDoPapel } from '../documentos/Papel'
import { documentosDoJogador, nomeDoItemQueCarrega, quantosNovos, type RetanguloNaTela } from './documentosDoJogador'
import { voarParaDocumentos } from './movimentoDosDocumentos'
import { textoDaRecusaDoDocumento } from '../net/protocoloDoDocumento'
import { PlayerFicha, type InventarioDoJogador } from './PlayerFicha'
import { escolherImagemNoAparelho } from './imagemDoAparelho'
import { inventoryCharacters, rememberItemTexts, stableSlotOrder, type ItemTexts } from './inventario'
import { isEditableTarget } from '../lib/keymap'
import { actedOnTitle, giveChoiceFor, tokenActionNoticeText, tokenActionReply, type GiveChoice } from './tokenCard'
import { PlayerClueCard } from './PlayerClues'
import { mapSharedNoticeText } from './PlayerMapShare'
import { PlayerRouteShare, PlayerSharedRouteNotice } from './PlayerRouteShare'
import { coverBounds } from './playerCamera'
import { PlayerZoomControls } from './PlayerZoomControls'
import { PlayerScreenAwake } from './PlayerScreenAwake'
import { useScreenWakeLock } from './screenWakeLock'
import { PlayerWhereAmI } from './PlayerWhereAmI'
import { whereAmI } from './whereAmI'
import { PlayerEscada } from './PlayerEscada'
import { PlayerVeiculo } from './PlayerVeiculo'
import { NO_ZOOM_STEP, type ZoomDirection, type ZoomLimits, type ZoomStepRequest } from './playerZoom'
import { PlayerAlarmBanner } from './PlayerAlarmBanner'
import { PlayerDoorNotice, doorRequestText } from './PlayerDoorNotice'
import { PlayerCallButton } from './PlayerCallButton'
import { ReconnectingOverlay } from './ReconnectingOverlay'
import { PointActionMenu } from './PointActionMenu'
import { MenuDaFichaDoJogador } from './MenuDaFichaDoJogador'
import { auraQueOJogadorLiga } from '../lib/auras'
import { isPointInsideMap, pointNoticeText } from '../lib/pointActions'
import { PlayerSecretCheckCard, SECRET_CHECK_NOTICE_TEXT } from './PlayerSecretCheckCard'
import { PlayerNoiseCue } from './PlayerNoiseCue'
import { PeekDoorButton } from './PeekDoorButton'
import { FechaduraDoJogador } from './fechadura/FechaduraDoJogador'
import { EmpurrarEstatua } from './puzzle/EmpurrarEstatua'
import { escapeDisarmsMeasure } from './playerMeasure'
import { gravarCompartilharComMestre, lerCompartilharComMestre } from './compartilharComMestre'
import type { FerramentaDeMedida, MedidaCompartilhada } from '../lib/batalha/ferramentasDoJogador'
import { blocosQueEleAndou } from '../lib/batalha/caminhoAndado'
import type { PlayerCharacter, PlayerViewSettings } from './PlayerPanel'
import { PlayerErrorBoundary } from './ErrorBoundary'
import { ChevronDownIcon, LabyrinthMark } from '../components/icons'
import { ENDERECO_DO_LOBBY } from '../components/nuvem/textosDoLobby'
import { lerBilheteSemConferir } from '../lib/nuvem/bilhete'
import { ControleDeSom } from '../components/ControleDeSom'
import { TransicaoOverlay } from '../transicoes/TransicaoOverlay'
import { AberturaDeBatalhaOverlay } from '../transicoes/AberturaDeBatalhaOverlay'
import { CutsceneDeVideoOverlay } from '../transicoes/CutsceneDeVideoOverlay'
import { aquecerAbertura, aquecerMotorDasCutscenes, aquecerTransicao, aquecerTransicoesDoMapa } from '../transicoes/aquecimento'
import { parseTransicao } from '../transicoes/catalogo'
import { FaixaDoJogador } from '../components/batalha/FaixaDoJogador'
import { EscolhaDosCompanions } from '../components/caracteristicas/EscolhaDosCompanions'
import { useLugarDaFaixa } from './lugarDaFaixa'
import { BatalhaDoJogador } from '../components/batalha/BatalhaDoJogador'
import { BatalhaDoJogadorDBT, type EnvioDaBatalhaDBT, type RespostaDoEnvioDBT } from '../components/dbt/batalha/BatalhaDoJogadorDBT'
import type { TecnicaNoMenu } from '../components/dbt/batalha/MenuDeAcoesDBT'
import { FaixaDoJogadorDBT } from '../components/dbt/batalha/FaixaDoJogadorDBT'
import { EfeitosDoJogadorDBT } from '../components/dbt/batalha/EfeitosDBT'
import { MOTOR_DRAGON_BALL, motorDoSistema } from '../lib/motores'
import { lerFichaParaBatalha, type FichaLida } from '../lib/dbt/batalha/leitura'
import { tremer } from '../components/batalha/EfeitosDaBatalha'
import type { ConsultaDaFichaNaTela } from './PlayerView'
import { vezTokenIdDoJogador } from '../components/batalha/dadosDaFaixa'
import { campoDoJogador } from '../lib/batalha/marcasNoCampo'
import { formasDoRecorte, fotosComAFormaVisivel, fotosDaFormaDBT, fotosDaFormaDoJogador, selosNasFichasDoJogador, useFotosEstaveis, useSelosEstaveis } from '../components/batalha/marcasNoMapa'
import { useImagemDaMesa } from '../components/ImagemDaMesa'
import { ultimoGestoDoJudge } from '../pixi/judgeDoMapa'
import { DancaOverlay, type AjustesDaTelaDaDanca } from '../minigames/danca/tela/DancaOverlay'
import { fontesDaSala } from '../minigames/danca/tela/musicaImportada'
import { PescaOverlay, type AjustesDaTelaDaPesca } from '../minigames/pesca/tela/PescaOverlay'
import { aquecerJogoDoFogo } from '../minigames/fogo/aquecer'
import { FogoOverlay } from '../minigames/fogo/tela/FogoOverlay'
import { aquecerJogoDaBolha } from '../minigames/bolha/aquecer'
import { BolhaOverlay } from '../minigames/bolha/tela/BolhaOverlay'
import { AlavancaOverlay } from '../minigames/alavanca/tela/AlavancaOverlay'
import { TiroOverlay, type AjustesDaTelaDoTiro } from '../minigames/tiro/tela/TiroOverlay'
import { JogoDeAbrirOverlay } from '../minigames/abrir/tela/JogoDeAbrirOverlay'
import { textoDaRecusaDoObjeto } from '../net/protocoloDoObjeto'
import { textoDaRecusaDoPuzzle, type PuzzleFechadoMotivo } from '../net/protocoloDoPuzzle'
import type { AcaoNoPuzzle } from '../puzzles/tipos'
import { nomeNoPuzzle, textoDoFechado } from './puzzle/naRede'
import { PorCimaDoPuzzle, PuzzleNaRede } from './puzzle/PuzzleNaRede'
import type { PvNaTela } from './puzzle/tipos'
import { recursoDeVida, vidaDoPersonagem } from '../lib/vidaDaFicha'
import type { AtributoDoSistema } from '../lib/sistemaDeRpg'
import { CenarioOverlay } from '../cenario/CenarioOverlay'
import { deveTocarCenario, marcarCenarioVisto } from '../cenario/jaVisto'
import { revelacaoDoPino } from '../cenario/revelacao/doPino'
import { atenderReleitura, cenarioQueAbreAoChegar, chaveDaRevelacao, revelacaoAoChegar, revelacaoDoLerAgora, useRelerCenario, type RevelacaoAberta, type RevelacaoNaTela } from './cenarioNaTela'
import { isPlayerSafePinImage } from '../lib/pins'
import { PERIODO_PADRAO } from '../lib/periodo'
import { RolagensDoCanto } from './RolagensDoCanto'
import type { DiceRollEntry } from '../lib/dice'
import type { DestinationMark, SignalMark } from '../lib/signals'
import type { RemoteLaser } from '../lib/laser'
import { selectedTokenColor } from '../lib/tokenColor'
import { tokenReachesPin } from '../lib/doorReach'
import { buildTokenPhotoData } from '../lib/tokenPhoto'
import { carriedItemsOf, giveTargets, itemOfPin } from '../lib/items'
import { lojaParaJogador } from '../lib/loja'
import { fichasComAMochilaDasLigacoes } from '../lib/batalha/municaoDaFicha'
import { limiteDeArmas } from '../lib/batalha/leituraDaFicha'
import { moedasDe, ownTradeToken, purseToward } from '../lib/troca'
import { PlayerTradeCard } from './PlayerTradeCard'
import { itemNoticeText } from './itemNotice'
import { MiniaturaDoItem } from '../components/MiniaturaDoItem'
import { compraNoticeText } from './compraNotice'
import { HIDE_NOTICE_TEXT } from './hideNotice'
import { leverNoticeText } from './leverNotice'
import { hazardNoticeText } from '../lib/hazards'
import { readContract } from '../lib/tokenLoan'
import { passagemABordo, passagemCongelada, pinTravelChoices, type PinTravelChoice } from '../lib/pinTravelers'
import { avisoDeCongelado } from './congeladoNotice'
import { letterTitle } from '../lib/correio'
import { chatFacesByName, type ChatChannel } from '../lib/chat'
import { findKnownPath } from '../lib/knownPath'
import { alcancePeloObjeto, mapaParaAndarDoJogador } from '../lib/obstaculosDeObjeto'
import { mapaParaPlanejar } from './objetosLembrados'
import { pisoDe } from '../lib/pisos'
import { criarPreparoDoCaminho, type PreparoDoCaminho } from '../lib/preparoDoCaminho'
import type { AlturaDoPiso, Pin, Stair, Token } from '../types/map'
import { EFEITO_DA_ALTURA } from '../lib/terrenoAlto'
import { criarEspelhoDaCamera } from './espelhoDaCamera'
import { loadPlaceNames, savePlaceName, withPlaceName, type VisitedPlace } from './playerPlaces'
import { PersonalNoteDraft } from './PlayerPersonalNotes'
import { addPersonalNote, newPersonalNoteId, notesOnMap, removePersonalNote, type PersonalNote } from './personalNotes'
import type { FocusPointRequest } from './PlayerView'
import { floorShown, PlayerFloorTabs } from './PlayerFloorTabs'
import type { RegionPoint } from '../types/map'
import { textoDoFimDaEspera } from '../lib/encontroMarcado'
import { usePilhaDoPe } from './pilhaDoPe'
import { baixarArquivoHtml, montarCaderno, nomeDoArquivoDoCaderno, type EntradaDoCaderno } from './meuCaderno'
import './player.css'

// Página do jogador: entra com código + nome, espera o mestre e mostra o mapa.
// Quem monta a página é `boot.tsx`: importar este módulo não desenha nada, e a
// janela da Visão de jogador (`visaoDeTeste/entrada.tsx`) reusa o `Session`.

// Mesmas custom properties `--lb-*` do editor (ver main.tsx da raiz), antes do primeiro render.
const themeStyle = document.createElement('style')
themeStyle.id = 'lb-theme'
themeStyle.textContent = themeCss()
document.head.prepend(themeStyle)

/** Referência estável: um `[]` novo a cada render redesenharia o canvas sem motivo. */
const NO_TOKENS: string[] = []
/** Mesa sem sistema de RPG: nenhum atributo ajuda nas fechaduras (a mesma lista sempre, para não refazer a moldura). */
const SEM_ATRIBUTOS: readonly AtributoDoSistema[] = []
const NO_SIGNALS: SignalMark[] = []
const NO_DESTINATIONS: DestinationMark[] = []
const NO_PLAYER_LASERS: RemoteLaser[] = []
const NO_NOTES: NoteEntry[] = []
const NO_CLUES: ClueEntry[] = []
const NO_DICE_ROLLS: DiceRollEntry[] = []
const NO_PINS: Pin[] = []
const NO_PLACES: VisitedPlace[] = []
const NO_PERSONAL_NOTES: readonly PersonalNote[] = []
const NO_TRAVELERS: PinTravelChoice[] = []
/** O cartão mostrado pelo mestre nunca é de escada: vem só "!" ou "?". */
const NO_STAIRS: Stair[] = []
/** Fechar o recado não perde nada: quem fecha sabe onde reler. */
const NOTE_KEPT_HINT = 'Fica guardado no Caderno do Painel.'
/** MAPA POR ANDARES: outro andar não tem visão agora — só a memória. */
const NO_VISION: RegionPoint[][] = []
/** Outro andar é só para olhar: arrastar ficha lá não pede nada ao mestre. */
const IGNORE_MOVE = (): void => {}
/** TERRENO ALTO: sem fichas do piso de cima (referência estável). */
const SEM_FICHAS_DE_CIMA: readonly Token[] = []

/** O cartão do pino tem o que a revelação do local não tem: o "Pegar" do item ou a banca da loja. */
function cartaoTemOQueFazer(pino: Pin): boolean {
  return itemOfPin(pino) !== null || lojaParaJogador(pino) !== null
}

/** TERRENO ALTO: o filtro CSS da vista do piso de baixo — mais alto, mais borrado, mais escuro e com menos cor. */
function filtroDaVistaDeBaixo(altura: AlturaDoPiso): string {
  const efeito = EFEITO_DA_ALTURA[altura]
  return `blur(${efeito.borraoPx}px) brightness(${efeito.brilho}) saturate(${efeito.saturacao})`
}
const AWAY_KEPT_HINT = 'Ficam guardados no Caderno do Painel.'
/** O aviso do "Me avise quando der". */
const PASSAGE_OPENED_TEXT = 'A passagem que você marcou abriu: já dá para passar.'
/** O Recarregar da arma equipada na ficha: na batalha a recarga é pela vez (a mesma frase da recusa do host). */
const RECARGA_NA_BATALHA = 'Na batalha, recarregue pela sua vez.'
/** O Recarregar da ficha cujo boneco não está neste mapa (a mochila não veio). */
const RECARGA_SEM_A_FICHA = 'A ficha não está neste mapa: recarregue quando ela estiver.'
const PADRAO_SEM_A_FICHA = 'A ficha não está neste mapa: marque a arma padrão quando ela estiver.'

const REASON_TEXT: Record<string, string> = {
  bad_code: 'Código da mesa online incorreto. Confira com o mestre e tente de novo.',
  not_joined: 'O mestre não reconheceu a entrada. Tente entrar de novo.',
  already_joined: 'Esta conexão já entrou na mesa online.',
  // CONTAS DOS JOGADORES: nome errado e PIN errado são a mesma frase (o mestre não diz qual).
  account_required: 'Esta mesa online só aceita jogadores com conta. Peça ao mestre o seu nome e PIN.',
  account_invalid: 'Nome ou PIN incorretos. Confira com o mestre e tente de novo.',
  account_locked: 'Muitas tentativas com esse nome. Espere um pouco e tente de novo.',
  account_device: 'Este aparelho não está mais lembrado. Entre com o seu nome e PIN.',
  account_unavailable: 'Esta mesa online não aceita entrar com conta. Entre só com o nome.',
  invalid_message: 'O mestre recusou uma mensagem inválida.',
  connection_lost: 'A conexão com o mestre caiu.',
}

/**
 * Recado no alto do formulário. `error` é o que o mestre (ou a rede) recusou e
 * pinta de ember; `info` é instrução, e fica no tom de dica — errar o código
 * não pode ter a mesma cara que "escolha outro nome".
 */
interface Notice {
  text: string
  tone: 'info' | 'error'
  /**
   * O código que o mestre mandou na recusa (`account_required`...). O texto é
   * para gente; o código é para o formulário decidir sozinho o que abrir: sem
   * ele, "Esta sala só aceita jogadores com conta" voltava com o PIN escondido.
   */
  reason?: string
}

const JOIN_NOTICE: Notice = { text: 'O código da mesa online vem do mestre.', tone: 'info' }

/** A escolha pura do "Dar item" (`giveChoiceFor`) com o envio de verdade. */
function withGive(choice: GiveChoice, onGive: (itemId: string) => void): TokenCardGive {
  return choice.kind === 'ready' ? { kind: 'ready', items: choice.items, onGive } : choice
}

/**
 * O que vai para o arquivo. Pistas: as da tela; depois de um "Reconectar" sem
 * volta, as guardadas na queda (`keptNotebook`). Notas: as que o host
 * devolveu (a conexão as mantém depois da queda).
 */
function notebookToTake(state: PlayerState): Pick<EntradaDoCaderno, 'cenas' | 'pistas' | 'notas'> {
  return {
    cenas: state.knownScenes ?? [],
    pistas: state.clues ?? state.keptNotebook?.clues ?? [],
    notas: state.myNotes ?? [],
  }
}

/** Há o que levar para casa: alguma cena, pista ou nota. */
function hasNotebookContent(state: PlayerState): boolean {
  const { cenas, pistas, notas } = notebookToTake(state)
  return cenas.length > 0 || pistas.length > 0 || notas.length > 0
}

function sessionStorageOrNull(): StorageLike | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/** Ajustes do painel sobrevivem a fechar a aba; o acesso pode lançar (site bloqueado). */
function localStorageOrNull(): StorageLike | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Onde mora o resume do mestre: no APARELHO (`localStorage`), e não na aba.
 * Na aba, reabrir o QR numa aba nova (o celular descartou a velha, o link veio
 * de novo pelo grupo) não achava o resume e a Ana virava "Ana (2)", sem ficha
 * e sem o explorado. Lê também o da aba (`sessionStorage`), onde a versão
 * anterior guardava: quem atualiza o app no meio da mesa não perde a volta.
 * Gravar leva para o aparelho; apagar apaga dos dois. Qualquer acesso pode
 * lançar (site bloqueado) — quem chama já trata.
 */
function resumeStorageOrNull(): StorageLike | null {
  const device = localStorageOrNull()
  const tab = sessionStorageOrNull()
  if (device === null) return tab
  return {
    // Aba sem storage de sessão é caso legítimo (bloqueado): só não há o que ler lá.
    getItem: (key) => device.getItem(key) ?? tab?.getItem(key) ?? null,
    setItem: (key, value) => {
      device.setItem(key, value)
      tab?.removeItem(key)
    },
    removeItem: (key) => {
      device.removeItem(key)
      tab?.removeItem(key)
    },
  }
}

function socketUrl(): string {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${protocol}://${location.host}/ws`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * O código chega colado do chat: com espaço na frente, quebra de linha no fim,
 * minúsculo ou partido no meio (" GATDFB", "gat dfb"). Só sobrevive [A-Z0-9],
 * no comprimento do código — sem isto o campo parava em 6 caracteres CONTANDO
 * o espaço e engolia a última letra, e a culpa caía no mestre.
 */
function normalizeJoinCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, JOIN_CODE_LENGTH)
}

/** Nome do host = o que o jogador digitou + sufixo de desempate (" (12)"). */
const HOST_NAME_MAX_LENGTH = NAME_MAX_LENGTH + 8

/**
 * Nome EFETIVO na sala, lido do `welcome`. O mestre renomeia nome repetido
 * ("Ana" -> "Ana (2)") e é o único que sabe disso; sem ler aqui, o jogador
 * acharia a vida toda que os outros o veem como "Ana".
 */
export function welcomeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(data) || data.type !== 'welcome') return null
  const { name } = data
  if (typeof name !== 'string') return null
  const trimmed = name.trim()
  return trimmed.length > 0 && trimmed.length <= HOST_NAME_MAX_LENGTH ? trimmed : null
}

/**
 * Espelha o WebSocket real para o `playerConnection` e entrega uma cópia de
 * cada mensagem recebida ao observador. Usa o ponto de injeção que o próprio
 * cliente expõe (`createSocket`): a página precisa do nome com que o mestre
 * registrou o jogador, e o estado do cliente não guarda esse campo.
 */
function observeSocket(real: WebSocket, observe: (data: unknown) => void): SocketLike {
  const mirror: SocketLike = {
    get readyState() {
      return real.readyState
    },
    send: (data) => real.send(data),
    close: () => real.close(),
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
  }
  real.onopen = (event) => mirror.onopen?.(event)
  real.onmessage = (event) => {
    observe(event.data)
    mirror.onmessage?.(event)
  }
  real.onclose = (event) => mirror.onclose?.(event)
  real.onerror = (event) => mirror.onerror?.(event)
  return mirror
}

interface LastJoin {
  code: string
  name: string
  /** O último jogo foi com conta (PIN ou aparelho lembrado): o formulário já abre o PIN. */
  conta: boolean
}

const LAST_JOIN_KEY = 'labirinto.ultima-entrada'
const EMPTY_JOIN: LastJoin = { code: '', name: '', conta: false }

/** `#c=ABC123`, `?c=abc123`, `&c=…`: o código dentro de um link, ou o pedaço `#c=` sozinho. */
const CODIGO_NO_LINK = /(?:^|[#?&])c=([a-z0-9]+)/i
/** Tem cara de endereço: esquema (`http://`), `www.` ou o caminho da página do jogador. */
const PARECE_LINK = /:\/\/|^www\.|\/player/i

/**
 * O que vai para o campo de código, venha digitado, colado do chat ou colado
 * como o link inteiro. Link com `c=` entrega só o código; link SEM código
 * devolve `null` e o campo fica como estava — normalizar
 * "http://192.168.0.5:7777/player" dava "HTTP19", um código que não existe e
 * que o mestre recusaria sem o jogador entender por quê.
 */
function codigoDoTexto(texto: string): string | null {
  const noLink = CODIGO_NO_LINK.exec(texto)?.[1]
  if (noLink !== undefined) return normalizeJoinCode(noLink)
  if (PARECE_LINK.test(texto)) return null
  return normalizeJoinCode(texto)
}

/** Recarregar a página no meio da mesa não pode apagar código e nome já digitados. */
function readLastJoin(): LastJoin {
  const storage = localStorageOrNull()
  if (!storage) return EMPTY_JOIN
  try {
    const raw = storage.getItem(LAST_JOIN_KEY)
    if (!raw) return EMPTY_JOIN
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return EMPTY_JOIN
    const { code, name, conta } = parsed
    return {
      code: typeof code === 'string' ? normalizeJoinCode(code) : '',
      name: typeof name === 'string' ? name.slice(0, NAME_MAX_LENGTH) : '',
      // Gravado antes de existir o campo = entrou só com o nome.
      conta: conta === true,
    }
  } catch {
    // Storage bloqueado ou conteúdo corrompido: o formulário só começa vazio.
    return EMPTY_JOIN
  }
}

function rememberLastJoin(value: LastJoin): void {
  const storage = localStorageOrNull()
  if (!storage) return
  try {
    storage.setItem(LAST_JOIN_KEY, JSON.stringify(value))
  } catch {
    // Storage indisponível: só não lembra na próxima abertura.
  }
}

/**
 * Este APARELHO tem uma sessão viva nesta sala para retomar?
 *
 * O `playerConnection` guarda o resume do mestre ao entrar
 * (`RESUME_STORAGE_KEY`, em `resumeStorageOrNull`) e o apaga sozinho quando a
 * sala acaba (expulso, sala encerrada, código recusado). Ele sobrevive a
 * recarregar a página e a abrir o QR numa aba nova — que é exatamente o caso
 * desta volta: o celular descarta a aba ao trocar de app, o dedo esbarra em
 * Atualizar, e o amigo caía no formulário para digitar código e nome outra
 * vez no meio da mesa (e, pior, entrava como "Ana (2)").
 *
 * Só lê o formato que `playerConnection.writeResume` escreve; qualquer outra
 * coisa (storage bloqueado, JSON de outra versão, sala diferente) vale como
 * "não dá para retomar" e o formulário aparece como antes.
 */
function hasResumeFor(code: string): boolean {
  if (code.length !== JOIN_CODE_LENGTH) return false
  const storage = resumeStorageOrNull()
  if (!storage) return false
  try {
    const raw = storage.getItem(RESUME_STORAGE_KEY)
    if (!raw) return false
    const parsed: unknown = JSON.parse(raw)
    return isRecord(parsed) && parsed.code === code && typeof parsed.token === 'string' && parsed.token.length > 0
  } catch {
    return false
  }
}

/**
 * "Sair da sala" é decisão, não acidente: sem apagar o resume, a próxima
 * abertura voltaria sozinha para a sala de onde ele acabou de sair.
 * Sair não desfaz o `lastJoin` — o formulário continua preenchido para entrar
 * de novo com um toque.
 */
function forgetResume(): void {
  const storage = resumeStorageOrNull()
  if (!storage) return
  try {
    storage.removeItem(RESUME_STORAGE_KEY)
  } catch {
    // Storage indisponível: não havia resume guardado para esquecer.
  }
}

/**
 * ENTRAR PELO LOBBY ("Entrar na mesa agora", 06/11/2026): o bilhete que o site
 * assinou chega no fragmento `#entrar=`, e dele saem o código da sala e o nome
 * para a tela. Quem decide se entra é o mestre; aqui é só leitura.
 */
interface Convite {
  bilhete: string
  code: string
  nome: string
}

/** `nenhum` = página aberta sem `#entrar=`; `torto` = veio, mas não tem a forma de um bilhete v1. */
type ConviteNaUrl = { tipo: 'nenhum' } | { tipo: 'torto' } | { tipo: 'convite'; convite: Convite }

const CONVITE_VENCEU: Notice = { text: 'O convite venceu: volte ao Lobby e clique de novo.', tone: 'error' }
/** Antes do `welcome` a queda não é recusa: o convite pode valer ainda, mas só o Lobby dá outro. */
const CONVITE_SEM_CONEXAO: Notice = { text: 'A conexão com o mestre caiu: volte ao Lobby e clique de novo.', tone: 'error' }
/** O motivo que `EntradaPeloConvite` dá quando o mestre não responde no prazo do "Conectando…" da sessão. */
const CONVITE_SEM_RESPOSTA = 'sem_resposta'

/** O mesmo aviso da sessão ("A sala … não respondeu."), com o caminho de volta do convite. */
function conviteSemResposta(code: string): Notice {
  return {
    text: `A mesa online ${code} não respondeu. O Labirinto precisa estar aberto no computador do mestre, com a mesa online no ar: volte ao Lobby e clique de novo.`,
    tone: 'error',
  }
}

/** O nome do bilhete conta letras (até 32); o `join` conta unidades UTF-16. Corta sem partir emoji ao meio. */
function nomeQueCabeNoJoin(nome: string): string {
  let cabe = ''
  for (const letra of Array.from(nome.trim())) {
    if (cabe.length + letra.length > NAME_MAX_LENGTH) break
    cabe += letra
  }
  return cabe
}

/** Puro: lê o `#entrar=<bilhete>` do fragmento, sem conferir assinatura (o jogador não tem a chave). */
function conviteDoFragmento(fragmento: string): ConviteNaUrl {
  const bilhete = new URLSearchParams(fragmento.replace(/^#/, '')).get('entrar')
  if (bilhete === null) return { tipo: 'nenhum' }
  const dados = lerBilheteSemConferir(bilhete)
  if (dados === null) return { tipo: 'torto' }
  const code = normalizeJoinCode(dados.sala)
  const nome = nomeQueCabeNoJoin(dados.nome)
  if (code.length !== JOIN_CODE_LENGTH || nome.length === 0) return { tipo: 'torto' }
  return { tipo: 'convite', convite: { bilhete, code, nome } }
}

/**
 * O bilhete sai do endereço assim que é lido: não fica no histórico, no
 * "copiar link" nem no Voltar. `replaceState` não recarrega a página. Nunca vai
 * para storage — vale uma vez e por 2 minutos, e quem o guarda é a conexão.
 */
function apagarConviteDaUrl(): void {
  try {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`)
  } catch {
    // Navegador que recusa `replaceState` (página em sandbox): o bilhete, de uso único, vence em 2 min.
  }
}

/**
 * ENTRAR PELO LOBBY: enquanto o mestre não aceita o bilhete, a tela só diz
 * quem está entrando. Recusado antes do `welcome`, avisa `onRecusa` — o
 * formulário volta sem passar pela tela de erro da sessão. Depois do `welcome`
 * é a sessão de sempre (quedas e erros incluídos).
 */
function EntradaPeloConvite({ connection, nome, onRecusa, onCancel, children }: { connection: PlayerConnection; nome: string; onRecusa: (reason: string) => void; onCancel: () => void; children: ReactNode }) {
  const state: PlayerState = useSyncExternalStore(connection.subscribe, connection.getState)
  const entrou = state.playerId !== undefined
  const recusa = !entrou && state.status === 'error' ? (state.error ?? 'unknown') : null
  const esperando = !entrou && state.status === 'connecting'
  useEffect(() => {
    if (recusa !== null) onRecusa(recusa)
  }, [recusa, onRecusa])
  // O `onRecusa` de agora, sem reiniciar o prazo a cada render de quem o passa.
  const recusarAgora = useRef(onRecusa)
  useEffect(() => {
    recusarAgora.current = onRecusa
  })
  // O mesmo prazo do "Conectando…" da sessão: sem resposta do mestre, "Entrando como…" não fica parado na tela.
  useEffect(() => {
    if (!esperando) return
    const relogio = setTimeout(() => recusarAgora.current(CONVITE_SEM_RESPOSTA), HANDSHAKE_DEADLINE_MS)
    return () => clearTimeout(relogio)
  }, [esperando])
  if (entrou || (state.status !== 'connecting' && recusa === null)) return <>{children}</>
  return <EntrandoComo nome={nome} onCancel={onCancel} />
}

/** "Entrando como Fulano…". Sem `onCancel` (o primeiro quadro, antes de a conexão existir), sem botão. */
function EntrandoComo({ nome, onCancel }: { nome: string; onCancel?: () => void }) {
  return (
    <Screen>
      <p role="status" aria-live="polite" className="pe-notice">
        Entrando como {nome}…
      </p>
      {onCancel !== undefined && (
        <div className="pe-actions">
          <button type="button" className="pe-btn pe-btn--quieto" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      )}
    </Screen>
  )
}

/**
 * Casca de toda tela de texto do jogador. O fundo — pedra, halo de lampião,
 * grade do mapa e a ficha acesa — é inteiro do CSS de `.pe-page`, sem markup
 * nenhum. É isso que deixa `ErrorBoundary.tsx` ter a MESMA tela sem importar
 * nada daqui: importar criaria ciclo, porque é este módulo que importa a
 * boundary.
 */
function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="pe-page">
      <div className="pe-card">
        <header className="pe-brand">
          <span className="pe-brand__mark" aria-hidden="true">
            <LabyrinthMark size={20} />
          </span>
          <h1 className="pe-title">Labirinto</h1>
        </header>
        {children}
      </div>
    </main>
  )
}

/**
 * Dica do campo de código. Campo vazio é convite (diz o formato e que dá para
 * colar); campo pela metade é contagem, porque o botão Entrar só acende com o
 * código fechado e sem dizer quanto falta a desabilitação vira mistério.
 * Não é região viva de propósito: o leitor de tela lê esta frase pelo
 * `aria-describedby` quando o campo recebe foco, e reler a cada tecla seria
 * tagarelice.
 */
function codeHint(typed: number): string {
  if (typed === 0) return `${JOIN_CODE_LENGTH} letras e números. Pode colar o código ou o link que o mestre mandou.`
  if (typed < JOIN_CODE_LENGTH) return `Faltam ${JOIN_CODE_LENGTH - typed} de ${JOIN_CODE_LENGTH} caracteres.`
  return `Código completo, ${JOIN_CODE_LENGTH} de ${JOIN_CODE_LENGTH} caracteres.`
}

interface JoinFormProps {
  initial: LastJoin
  notice: Notice
  /** CONTAS: o nome da conta lembrada neste aparelho; `null` = nenhuma (nome, e PIN se tiver conta). */
  remembered: string | null
  /** `pin` vazio = entrar só com o nome, como sempre. */
  onJoin: (code: string, name: string, pin: string) => void
  onJoinRemembered: (code: string) => void
  /** "Não é você?": este aparelho esquece a conta e volta a pedir nome (e PIN). */
  onForgetAccount: () => void
}

/** Só dígitos, até o teto: o PIN é o que se digita no teclado numérico. */
function pinDigits(text: string): string {
  return text.replace(/\D/g, '').slice(0, PIN_MAX_DIGITOS)
}

/** Recusas do mestre em que o PIN é o próximo passo: o formulário volta com ele aberto e o cursor nele. */
const RECUSAS_QUE_PEDEM_PIN: ReadonlySet<string> = new Set(['account_required', 'account_invalid', 'account_device', 'account_locked'])
/** A sala recusa conta: o PIN volta recolhido, e o Entrar entra só pelo nome. */
const SALA_SEM_CONTA = 'account_unavailable'
const LINK_SEM_CODIGO = 'Esse link abre esta página, mas não traz o código da mesa online. Peça o código ao mestre.'

function JoinForm({ initial, notice, remembered, onJoin, onJoinRemembered, onForgetAccount }: JoinFormProps) {
  const [code, setCode] = useState(initial.code)
  const [name, setName] = useState(initial.name)
  const [pin, setPin] = useState('')
  /** Colou um link sem código: um aviso diz o que fazer, em vez de virar um código inventado. */
  const [linkSemCodigo, setLinkSemCodigo] = useState(false)
  /**
   * Conta os links sem código colados. Vira a `key` do aviso: colar o MESMO link
   * de novo monta um aviso novo, e o leitor de tela fala outra vez — com o texto
   * igual, a região viva não teria o que anunciar.
   */
  const [linksSemCodigo, setLinksSemCodigo] = useState(0)
  const recusa = notice.tone === 'error' ? (notice.reason ?? '') : ''
  const pedePin = RECUSAS_QUE_PEDEM_PIN.has(recusa)
  // O PIN mora recolhido: quem não tem conta nem o vê. Abre sozinho quando ele
  // é o próximo passo — o último jogo foi com conta, o mestre pediu conta, o
  // PIN não bateu — e nunca quando a sala recusa conta.
  const [pinAberto, setPinAberto] = useState(() => remembered === null && recusa !== SALA_SEM_CONTA && (initial.conta || pedePin))
  const codeRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const pinRef = useRef<HTMLInputElement>(null)
  const entrarRef = useRef<HTMLButtonElement>(null)

  // Só na montagem (deps vazias de propósito): o cursor cai no próximo passo,
  // e o que já foi lembrado do último jogo não pede nada — um Enter entra.
  useEffect(() => {
    const alvo = alvoInicial()
    alvo?.focus()
    if (alvo instanceof HTMLInputElement) alvo.select()
  }, [])

  function alvoInicial(): HTMLInputElement | HTMLButtonElement | null {
    if (pinAberto && pedePin) return pinRef.current
    // Erro que não é de conta = código errado: o campo vem selecionado, e a letra trocada não apaga o resto.
    if ((notice.tone === 'error' && !recusa.startsWith('account_')) || code.length !== JOIN_CODE_LENGTH) return codeRef.current
    if (remembered !== null) return entrarRef.current
    // Sem nome, ou o mestre pediu outro ("Escolha outro nome"): o nome, já selecionado.
    if (name.trim().length === 0 || (notice !== JOIN_NOTICE && recusa === '')) return nameRef.current
    if (pinAberto && pin.length === 0) return pinRef.current
    return entrarRef.current
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (remembered !== null) onJoinRemembered(normalizeJoinCode(code))
    // PIN recolhido não vai: fechar é dizer "hoje entro só com o nome".
    else onJoin(normalizeJoinCode(code), name.trim(), pinAberto ? pin : '')
  }

  function alternarPin() {
    if (pinAberto) {
      setPinAberto(false)
      return
    }
    // Quem abriu quer digitar: o cursor vai direto ao PIN. `flushSync` porque o
    // campo só deixa de ser `inert` quando a abertura chega ao DOM.
    flushSync(() => setPinAberto(true))
    pinRef.current?.focus()
  }

  function mudarCodigo(texto: string) {
    const novo = codigoDoTexto(texto)
    setLinkSemCodigo(novo === null)
    if (novo === null) setLinksSemCodigo((n) => n + 1)
    else setCode(novo)
  }

  const nameAtLimit = name.length >= NAME_MAX_LENGTH
  const pinIncomplete = pinAberto && pin.length > 0 && pin.length < PIN_MIN_DIGITOS
  const canJoin = code.length === JOIN_CODE_LENGTH && (remembered !== null || (name.trim().length > 0 && !pinIncomplete))

  return (
    <Screen>
      <div className="pe-intro">
        <h2 className="pe-heading">Entrar na mesa</h2>
        <p className={notice.tone === 'error' ? 'pe-notice pe-notice--error' : 'pe-lead'} role="status" aria-live="polite">
          {notice.text}
        </p>
      </div>
      <form onSubmit={submit} className="pe-form">
        <div className="pe-field">
          <label className="pe-label" htmlFor="lb-join-code">
            Código da mesa online
          </label>
          <input
            id="lb-join-code"
            className="pe-input pe-input--code"
            ref={codeRef}
            value={code}
            // Sem `maxLength`: o corte é da normalização, que tira o espaço ANTES de
            // contar, e o link colado inteiro precisa chegar todo para achar o `c=`.
            onChange={(e) => mudarCodigo(e.target.value)}
            aria-describedby={linkSemCodigo ? 'lb-join-code-erro' : 'lb-join-code-hint'}
            aria-invalid={linkSemCodigo || undefined}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            required
          />
          {/* O tropeço ocupa a linha da dica, mas é outro parágrafo: `role="alert"`
              é anunciado ao entrar, com o cursor ainda no campo; a dica comum
              continua sem região viva. */}
          {linkSemCodigo ? (
            <p key={linksSemCodigo} id="lb-join-code-erro" className="pe-hint pe-hint--alerta" role="alert">
              {LINK_SEM_CODIGO}
            </p>
          ) : (
            <p id="lb-join-code-hint" className="pe-hint">
              {codeHint(code.length)}
            </p>
          )}
        </div>
        {remembered !== null ? (
          <div className="pe-field">
            <p className="pe-lead">
              Você entra como <strong>{remembered}</strong>: este aparelho está lembrado.
            </p>
            <button type="button" className="pe-btn pe-btn--quieto" onClick={onForgetAccount}>
              Não é você? Sair desta conta
            </button>
          </div>
        ) : (
          <>
            <div className="pe-field">
              <label className="pe-label" htmlFor="lb-join-name">
                Seu nome
              </label>
              <input
                id="lb-join-name"
                className="pe-input"
                ref={nameRef}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={NAME_MAX_LENGTH}
                aria-describedby="lb-join-name-hint"
                autoComplete="nickname"
                enterKeyHint="next"
                required
              />
              <p id="lb-join-name-hint" className="pe-hint">
                {nameAtLimit ? `Limite de ${NAME_MAX_LENGTH} caracteres: o resto não entra.` : 'É assim que o mestre e os outros jogadores vão te ver.'}
              </p>
            </div>
            <div className="pe-conta">
              <button type="button" className="pe-disclosure" aria-expanded={pinAberto} aria-controls="lb-join-pin-area" onClick={alternarPin}>
                Tenho conta (PIN)
                <span className="pe-disclosure__chevron">
                  <ChevronDownIcon size={18} />
                </span>
              </button>
              {/* Recolhido fica `inert`: fora do Tab e do leitor de tela, mas no DOM para a gaveta abrir deslizando. */}
              <div id="lb-join-pin-area" className="pe-collapse" data-open={pinAberto} inert={!pinAberto}>
                <div className="pe-collapse__inner">
                  <div className="pe-field">
                    <label className="pe-label" htmlFor="lb-join-pin">
                      Seu PIN
                    </label>
                    <input
                      id="lb-join-pin"
                      className="pe-input"
                      ref={pinRef}
                      type="password"
                      value={pin}
                      onChange={(e) => setPin(pinDigits(e.target.value))}
                      inputMode="numeric"
                      aria-describedby="lb-join-pin-hint"
                      autoComplete="off"
                      enterKeyHint="go"
                    />
                    <p id="lb-join-pin-hint" className="pe-hint">
                      {pinIncomplete ? `O PIN tem pelo menos ${PIN_MIN_DIGITOS} números.` : 'O PIN que o mestre te passou. Com ele, este aparelho fica lembrado.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
        <button ref={entrarRef} type="submit" className="pe-btn pe-btn--primary pe-btn--entrar" disabled={!canJoin}>
          Entrar
        </button>
      </form>
      {/* O aparelho lembrado já entra com um toque: a dica do Lobby só serve a quem digita. */}
      {remembered === null && (
        <p className="pe-lobby">
          Tem conta no Lobby?{' '}
          <a href={`https://${ENDERECO_DO_LOBBY}`} target="_blank" rel="noopener noreferrer">
            Entre por lá
          </a>{' '}
          com um clique.
        </p>
      )}
    </Screen>
  )
}

/** Quanto tempo esta tela está no ar, em segundos. Tela parada sem contador parece travada. */
function useElapsedSeconds(): number {
  const [startedAt] = useState(() => Date.now())
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [startedAt])
  return seconds
}

function elapsedLabel(seconds: number): string {
  if (seconds < 60) return `Esperando há ${seconds} s.`
  const minutes = Math.floor(seconds / 60)
  return `Esperando há ${minutes} min.`
}

/**
 * Depois disto a tela diz o que pedir ao mestre. Meio minuto é o ponto em que
 * "já vai abrir" vira "será que esqueceram de mim?" — os dois passeios cegos
 * ficaram 2 min 45 s e mais de 15 min sem nunca saber o que faltava.
 */
const NUDGE_AFTER_SECONDS = 30

interface WaitingScreenProps {
  code: string
  typedName: string
  hostName: string | null
  /** Fichas livres que o mestre oferece (vazio = nenhuma) e o pedido de uma delas. */
  seatOptions: readonly SeatOption[]
  seatClaim: SeatClaimNotice | undefined
  onClaimSeat: (tokenId: string) => void
  onRename: () => void
  onLeave: () => void
}

const NO_SEAT_OPTIONS: readonly SeatOption[] = []

/**
 * Tela de espera. Dois passeios cegos travaram aqui por 2 min 45 s e 15 min
 * diante de uma frase solta: nada dizia quem ele era, em que sala estava, se a
 * conexão vivia, nem dava o que fazer. Agora diz as três coisas e tem saída.
 */
function WaitingScreen({ code, typedName, hostName, seatOptions, seatClaim, onClaimSeat, onRename, onLeave }: WaitingScreenProps) {
  const shownName = hostName ?? typedName
  const renamed = hostName !== null && hostName !== typedName
  const seconds = useElapsedSeconds()

  return (
    <Screen>
      <dl className="pe-id">
        <dt>Você é</dt>
        <dd>{shownName}</dd>
        <dt>Mesa online</dt>
        <dd className="pe-code">{code}</dd>
      </dl>
      {renamed && (
        <p role="alert" className="pe-notice">
          Já havia um “{typedName}” nesta mesa online. Para o mestre e os outros jogadores você é <strong>{shownName}</strong>.
        </p>
      )}
      {/* O ponto que pulsa é a única prova de vida numa tela que não muda: sem
          ele, "aguardando" e "travado" têm exatamente a mesma aparência. */}
      <p className="pe-live">
        <span className="pe-dot" aria-hidden="true" />
        <span>Conectado à mesa online do mestre.</span>
      </p>
      <p role="status" aria-live="polite" className="pe-waiting">
        Aguardando o mestre atribuir um personagem.
      </p>
      <p className="pe-hint">O mapa abre sozinho aqui assim que ele atribuir. {elapsedLabel(seconds)}</p>
      {seconds >= NUDGE_AFTER_SECONDS && (
        // Frase pronta para mandar no grupo: diz ONDE o mestre clica, porque
        // "avisa lá" sem endereço devolve o jogador para a mesma espera.
        <p className="pe-hint">Demorou? Peça ao mestre para abrir o Grupo e escolher um personagem para {shownName}.</p>
      )}
      <SeatPicker options={seatOptions} claim={seatClaim} onClaim={onClaimSeat} />
      <div className="pe-actions">
        <button type="button" className="pe-btn" onClick={onRename}>
          Trocar de nome
        </button>
        <button type="button" className="pe-btn" onClick={onLeave}>
          Sair da mesa online
        </button>
      </div>
    </Screen>
  )
}

interface SessionProps {
  connection: PlayerConnection
  code: string
  typedName: string
  hostName: string | null
  onLeave: (notice?: Notice) => void
  /** Sair de vez: volta ao formulário E esquece o resume, para a página não retomar sozinha. */
  onQuit: () => void
  /**
   * CONTAS: o "Sair" do painel — sai da sala e este aparelho esquece a conta
   * (troca de conta). Ausente = sem o botão (a Visão de jogador do mestre).
   */
  onSignOut?: () => void
  /**
   * Onde a tela guarda ajustes do painel, anotações pessoais e nomes de
   * lugares. Ausente = o aparelho (`localStorage`). A Visão de jogador passa
   * um em memória: o que se escreve no teste some ao fechar a janela.
   */
  storage?: StorageLike
  /**
   * MODO OLHAR da Visão de jogador: a câmera continua livre, mas nenhum toque
   * no mapa vira ação do jogador; cada tentativa chama isto (o recado). Ausente
   * = o jogador de sempre.
   */
  onAcaoNoOlhar?: () => void
  /**
   * MINIGAME DE DANÇA na Visão de jogador: de onde a tela da dança baixa a
   * música importada (a pasta de mídia do mestre, não a rota `/sons/` da
   * sala, que aquela janela não tem) e onde ela entra (a caixa embaixo da
   * barra do teste). Ausente = o jogador de sempre.
   */
  ajustesDaDanca?: AjustesDaTelaDaDanca
  /** O mesmo para a pesca (onde a tela entra). A Visão de jogador passa na fase 5 do plano da pesca. */
  ajustesDaPesca?: AjustesDaTelaDaPesca
  /** O mesmo para a barraca de tiro. */
  ajustesDoTiro?: AjustesDaTelaDoTiro
}

/** Ação de uma tela de texto. `primary` é o botão de latão, no máximo um por tela. */
interface ScreenAction {
  label: string
  primary?: boolean
  run: () => void
}

/**
 * Menu do toque longo aberto (AÇÕES NO PONTO, com o ANDAR ATÉ AQUI dentro):
 * o ponto (`x`/`y`, px de mundo), onde o dedo estava (`screenX`/`screenY`,
 * px da janela), a época da cena em que abriu (`sceneEpoch`) e quem anda
 * (`tokenId`, a primeira ficha dele na cena; `null` = nenhuma, e o menu vem
 * sem "Andar até aqui"). O caminho NÃO fica guardado aqui: sai de onde a
 * ficha está a cada momento (`pointMenuLegs`).
 */
interface PointMenuState {
  x: number
  y: number
  screenX: number
  screenY: number
  sceneEpoch: number
  tokenId: string | null
}

/**
 * Pedido de câmera na ficha, para a `PlayerView`. `seq` cresce a cada pedido
 * (o mesmo token de novo é outro pedido). `animate`: veio do dedo ou do mouse,
 * e a câmera desliza; do teclado, salta. `snap`: é a chegada pelo atalho na
 * mesma cena, e a ficha vai direto ao outro lado.
 */
interface FocusRequest {
  tokenId: string | null
  seq: number
  animate: boolean
  snap: boolean
}

const NO_FOCUS: FocusRequest = { tokenId: null, seq: 0, animate: false, snap: false }

/**
 * Prazo do aperto de mão. Passado ele, "Conectando…" vira explicação.
 *
 * Oito segundos: o handshake de uma sala na mesma rede fecha em milissegundos,
 * e perto de dez a atenção da pessoa já foi embora (Nielsen, limites de tempo
 * de resposta). Generoso o bastante para um Wi-Fi ruim, curto o bastante para
 * a tela não parecer travada.
 */
const HANDSHAKE_DEADLINE_MS = 8_000

/** BATALHA DBT: o host recusou sem dizer por quê (a conferência dele não ensina ids nem vezes). */
const RECUSA_DBT_SEM_MOTIVO = 'O mestre recusou o pedido.'
/** BATALHA DBT: o pedido nem saiu daqui (fora da vez que a tela mostra, conexão fechada, pedido torto). */
const PEDIDO_DBT_NAO_SAIU = 'O pedido não saiu. Confira a conexão e tente de novo.'

/**
 * BATALHA DBT: a última recusa do host (`batalhaDBT.resultado` com `ok: false`)
 * até o próximo recorte. Pedido aceito muda o recorte e a recusa velha sai;
 * recusado, o recorte não muda e o aviso fica. Os dois no mesmo quadro: fica a recusa.
 */
function useRecusaDaBatalhaDBT(recusa: PlayerState['batalhaDBTRecusa'], vista: PlayerState['batalhaDBTEstado']): string | null {
  const [mostrada, setMostrada] = useState<PlayerState['batalhaDBTRecusa']>(undefined)
  useEffect(() => setMostrada(undefined), [vista])
  useEffect(() => setMostrada(recusa), [recusa])
  return mostrada === undefined ? null : (mostrada.motivo ?? RECUSA_DBT_SEM_MOTIVO)
}

// Exportada só para o teste montar a sessão sem o formulário de entrada.
export function Session({ connection, code, typedName, hostName, onLeave, onQuit, onSignOut, storage, onAcaoNoOlhar, ajustesDaDanca, ajustesDaPesca, ajustesDoTiro }: SessionProps) {
  const state: PlayerState = useSyncExternalStore(connection.subscribe, connection.getState)
  // PILHA DO PÉ: avisos e a doca do caminho, embaixo no meio, sem um cobrir o botão de outro.
  usePilhaDoPe()
  // BATALHA F3 (fatia T): a imagem da forma e os selos nas fichas do mapa; o mesmo objeto enquanto nada muda.
  const resolverDaMesa = useImagemDaMesa()
  const batalhaEstado = state.batalhaEstado
  // MUDAR FICHA: fora da batalha, a imagem de forma que o recorte pendurou em cada token (`Token.fotoDaForma`); a da batalha vence.
  const tokensDoRecorte = state.map?.tokens
  // Dragon Ball (análise 18/11/2026, 2.3): a forma ativa com imagem vem na carta da vista (`fotoDaForma`).
  const cartasDBT = state.batalhaDBTEstado?.cartas
  const fotoDaForma = useFotosEstaveis(
    useMemo(() => {
      const daBatalha =
        fotosDaFormaDoJogador(batalhaEstado, resolverDaMesa) ??
        (cartasDBT === undefined ? null : fotosDaFormaDBT(cartasDBT.map((carta) => ({ tokenId: carta.tokenId, imagem: carta.fotoDaForma })), resolverDaMesa))
      return fotosComAFormaVisivel(daBatalha, formasDoRecorte(tokensDoRecorte), resolverDaMesa)
    }, [batalhaEstado, cartasDBT, tokensDoRecorte, resolverDaMesa]),
  )
  const selosNasFichas = useSelosEstaveis(useMemo(() => selosNasFichasDoJogador(batalhaEstado), [batalhaEstado]))
  // CAMPO DE BATALHA (19/11): o lado, o anel de quem age ou espera e o alvo de cada ficha que ele vê.
  const campoDaBatalha = useMemo(() => campoDoJogador(batalhaEstado), [batalhaEstado])
  // Até onde a ficha dele anda na vez dele: só na hora de andar (sem golpe esperando nem contra-ataque segurando a vez).
  const alcanceDaVez = useMemo(() => {
    const blocos = batalhaEstado?.acoes?.blocos
    if (blocos === undefined || blocos.limite === null || batalhaEstado?.esperaContra !== undefined || campoDaBatalha.fios.length > 0) return null
    const tokenId = vezTokenIdDoJogador(batalhaEstado)
    return tokenId === null ? null : { tokenId, sobra: blocos.limite - blocos.andados }
  }, [batalhaEstado, campoDaBatalha])
  // DANÇA (SONS F5d): a música importada vem da sala por `/sons/<id>`, com a chave desta conexão (lida a cada pedido).
  const musicaDaSala = useMemo(() => fontesDaSala(() => connection.chaveDaMidia()), [connection])
  // PACOTE DE ANIMAÇÕES do mestre (transição, porta, cenário), ao entrar na
  // mesa: pelo servidor da sala no navegador, pelo Rust na janela da Visão de
  // jogador. Uma vez por página; sem pacote, 404 e silêncio.
  useEffect(() => {
    void carregarPacoteDaPagina()
    // CUTSCENES CARREGADAS ANTES DE TOCAR: o motor delas começa a baixar já ao entrar na mesa
    // (quem recebia a ordem 1 s depois de entrar passava a cena inteira na tela preta).
    aquecerMotorDasCutscenes()
  }, [])
  // E o código das transições que os pinos e as escadas deste mapa usam, em vez de na hora da
  // travessia (cada transição uma vez por página).
  const mapaDasTransicoes = state.map
  useEffect(() => {
    aquecerTransicoesDoMapa(mapaDasTransicoes)
  }, [mapaDasTransicoes])
  // AQUECER PELA INTENÇÃO: a abertura que o mestre marcou é pré-compilada aqui antes de ele confirmar.
  const aberturaParaAquecer = state.aberturaParaAquecer
  useEffect(() => {
    if (aberturaParaAquecer !== undefined) aquecerAbertura(aberturaParaAquecer)
  }, [aberturaParaAquecer])
  const armazenamento = useMemo(() => storage ?? localStorageOrNull(), [storage])
  const [settings, setSettings] = useState<PlayerViewSettings>(() => loadPlayerSettings(armazenamento))
  const [focus, setFocus] = useState<FocusRequest>(NO_FOCUS)
  /** LUGARES: os nomes que o jogador deu, por lugar. Só nesta tela (nunca vão ao mestre). */
  const [placeNames, setPlaceNames] = useState<Record<string, string>>({})
  const playerId = state.playerId
  useEffect(() => {
    // Por jogador: o id de lugar é um contador do host, e outra sala recomeçaria do "l1".
    setPlaceNames(playerId === undefined ? {} : loadPlaceNames(armazenamento, playerId))
  }, [playerId, armazenamento])
  const renamePlace = useCallback(
    (placeId: string, name: string) => {
      if (playerId === undefined) return
      // O estado manda na tela; o armazenamento é só persistência. Reler dele
      // perderia o nome quando ele está cheio ou bloqueado.
      setPlaceNames((names) => withPlaceName(names, placeId, name))
      savePlaceName(armazenamento, playerId, placeId, name)
    },
    [playerId, armazenamento],
  )
  const [signalArmed, setSignalArmed] = useState(false)
  /** "Marcar destino" ligado: o próximo toque no mapa põe a marca "vamos para cá". */
  const [destinationArmed, setDestinationArmed] = useState(false)
  /** Régua do jogador ligada. Só o liga/desliga mora aqui; a medida em si é do PlayerView (local ao gesto). */
  const [measureArmed, setMeasureArmed] = useState(false)
  /** MODO BATALHA (B6): a peça de medir em batalha. Fora da batalha o PlayerView usa só a régua. */
  const [ferramenta, setFerramenta] = useState<FerramentaDeMedida>('regua')
  /** COMPARTILHAR COM O MESTRE (B6): o interruptor, lembrado no aparelho (padrão ligado). */
  const [compartilhar, setCompartilhar] = useState(lerCompartilharComMestre)
  /** A medida de agora, para o interruptor religado mandá-la na hora, sem esperar o próximo gesto. */
  const medidaAtual = useRef<MedidaCompartilhada | null>(null)
  /** A medida solta na tela (px de mundo), para o "Mostrar a…"; `null` = nenhuma. Quem avisa é o PlayerView. */
  const [measuredRoute, setMeasuredRoute] = useState<RegionPoint[] | null>(null)
  /** Laser do jogador ligado. O rastro em si é do PlayerView (local ao gesto) e do socket. */
  const [laserArmed, setLaserArmed] = useState(false)
  /**
   * BATALHA F2 (S4): a consulta da posição da ficha na tela, que o mapa
   * entrega. Num ref: é uma função, e no estado viraria atualizador.
   */
  const consultaDaFicha = useRef<ConsultaDaFichaNaTela | null>(null)
  const consultaEstavel = useCallback((tokenId: string) => consultaDaFicha.current?.(tokenId) ?? null, [])
  /** BATALHA F2 (S4): a mira do menu da vez aberta: tocar numa ficha a escolhe como alvo. */
  const [mirandoNaBatalha, setMirandoNaBatalha] = useState(false)
  const [alvoDoMapa, setAlvoDoMapa] = useState<{ tokenId: string; seq: number } | null>(null)
  const escolherNoMapa = useCallback((tokenId: string) => setAlvoDoMapa((antes) => ({ tokenId, seq: (antes?.seq ?? 0) + 1 })), [])
  /**
   * BATALHA DBT: os pedidos do jogador pela conexão. Saiu = sem resposta (a do
   * host chega depois, por `recusaDaBatalhaDBT`); não saiu = recusa na hora.
   * A vez vai pela própria vista da conexão.
   */
  const enviarNaBatalhaDBT = useMemo<EnvioDaBatalhaDBT>(() => {
    const saiu = (enviado: boolean): RespostaDoEnvioDBT => (enviado ? undefined : { ok: false, motivo: PEDIDO_DBT_NAO_SAIU })
    return {
      declarar: ({ combatenteId, transformacaoId }) => saiu(connection.declararNaBatalhaDBT(combatenteId, transformacaoId)),
      agir: ({ combatenteId, opcao, alvos, extras }) => saiu(connection.agirNaBatalhaDBT(combatenteId, opcao, alvos, extras)),
      responder: ({ pendenciaId, combatenteId, opcao, aposta, atributo }) =>
        saiu(connection.responderNaBatalhaDBT(pendenciaId, combatenteId, opcao, { ...(aposta === undefined ? {} : { aposta }), ...(atributo === undefined ? {} : { atributo }) })),
      passar: ({ combatenteId }) => saiu(connection.passarVezNaBatalhaDBT(combatenteId)),
      desfazer: (linhaId) => saiu(connection.desfazerNaBatalhaDBT(linhaId)),
    }
  }, [connection])
  const recusaDaBatalhaDBT = useRecusaDaBatalhaDBT(state.batalhaDBTRecusa, state.batalhaDBTEstado)
  /**
   * BATALHA DBT: o recorte DBT só vale numa mesa do motor Dragon Ball e sem
   * batalha One Piece na tela. As peças DBT (menu, faixa, efeitos, Judge) leem
   * só este: as do One Piece e as DBT nunca montam juntas.
   */
  const vistaDBT = state.batalhaEstado === undefined && motorDoSistema(state.sistemaDeRpg) === MOTOR_DRAGON_BALL ? state.batalhaDBTEstado : undefined
  // PAINEL DO JOGADOR (19/11/2026): a faixa da ordem One Piece no vão entre a barra e o canto, ou na linha própria.
  // A do Dragon Ball é outro componente (com o quadro da rodada) e segue no lugar de sempre.
  useLugarDaFaixa(state.batalhaEstado !== undefined)
  const personagensDoJogador = state.personagens?.personagens
  const sistemaDoJogador = state.sistemaDeRpg ?? null
  /**
   * BATALHA DBT: Básica e Acumulação de uma técnica da ficha dele, para o menu
   * anunciar básicos e a Carga por Ki. Cada ficha é lida uma vez por lista de personagens.
   */
  const tecnicaDoPersonagemDBT = useMemo(() => {
    const lidas = new Map<string, FichaLida | null>()
    return (personagemId: string, tecnicaId: string): TecnicaNoMenu | null => {
      let lida = lidas.get(personagemId)
      if (lida === undefined) {
        const personagem = personagensDoJogador?.find((candidato) => candidato.id === personagemId)
        lida = personagem === undefined ? null : lerFichaParaBatalha(personagem, sistemaDoJogador)
        lidas.set(personagemId, lida)
      }
      // Ficha sem `dbt` (lida null) ou técnica que saiu da ficha: o menu fica sem os extras.
      const tecnica = lida === null ? undefined : lida.tecnicas.find((candidata) => candidata.id === tecnicaId)
      return tecnica === undefined ? null : { basica: tecnica.basica, acumulacao: tecnica.acumulacao }
    }
  }, [personagensDoJogador, sistemaDoJogador])
  /** BATALHA F2 (S8): o invólucro do mapa, que treme 220 ms no golpe que acerta. */
  const mapaQueTreme = useRef<HTMLDivElement>(null)
  /** Pino aberto no cartão; `null` = cartão fechado. */
  const [openPinId, setOpenPinId] = useState<string | null>(null)
  /**
   * PUZZLE: a ficha que este "Examinar" mandou entrar. O host marca o que ela
   * põe com o nome dela, e a tela compara com o `por`. Depois do F5 o host
   * reabre a tela sem dizer qual: vale a mesma conta da entrada (`fichaDoPuzzle`).
   */
  const [entrouNoPuzzle, setEntrouNoPuzzle] = useState<{ desafioId: string; tokenId: string } | null>(null)
  /** PUZZLE: o mestre fechou a tela (mudou ou tirou o puzzle); o aviso some sozinho. */
  const [puzzleFechado, setPuzzleFechado] = useState<{ id: number; texto: string } | null>(null)
  /** ITEM NO MAPA: a imagem de item no chão aberta no cartão do item; `null` = nenhuma. */
  const [openItemNoChaoId, setOpenItemNoChaoId] = useState<string | null>(null)
  /** ANIMAÇÃO DO CENÁRIO tocando agora (por cima do cartão do pino "!"); `null` = nenhuma. */
  const [revelacao, setRevelacao] = useState<RevelacaoNaTela | null>(null)
  /** DOIS PINOS NO MESMO PONTO: os pinos da escolha "Aqui há N coisas"; `null` = fechada. */
  const [pinChoiceIds, setPinChoiceIds] = useState<string[] | null>(null)
  /** Pista do Caderno aberta no cartão (MINHAS PISTAS); `null` = fechado. */
  const [openClueId, setOpenClueId] = useState<string | null>(null)
  /** BILHETE NO LUGAR: bilhete aberto no cartão; `null` = fechado. */
  const [openMarkId, setOpenMarkId] = useState<string | null>(null)
  /** Menu do toque longo (ações no ponto e "Andar até aqui"); `null` = fechado. */
  const [pointMenu, setPointMenu] = useState<PointMenuState | null>(null)
  const closePointMenu = useCallback(() => setPointMenu(null), [])
  /** AURA DA FICHA: o menu do botão direito (ou do toque longo) na própria ficha, em px da janela; `null` = fechado. */
  const [menuDaFicha, setMenuDaFicha] = useState<{ tokenId: string; screenX: number; screenY: number; sceneEpoch: number } | null>(null)
  const fecharMenuDaFicha = useCallback(() => setMenuDaFicha(null), [])
  /** CLICAR PARA ANDAR: o toque de agora começou com o menu do toque longo aberto (ele só fecha o menu). */
  const cliqueFechouMenu = useRef(false)
  /** A última ficha dele que ele arrastou: é ela que anda no clique (o NPC emprestado, se foi ele). */
  const ultimaFichaArrastada = useRef<string | null>(null)
  /**
   * MINHAS NOTAS de todas as cenas: a lista que o host guarda para ELE
   * (`mynotes.book`) e devolve em qualquer cena, ao recarregar e na sessão
   * seguinte. Nenhum colega a recebe.
   */
  const personalNotes = state.myNotes ?? NO_PERSONAL_NOTES
  /** "Anotar" ligado: o próximo toque no mapa marca onde vai a nota. */
  const [noteArmed, setNoteArmed] = useState(false)
  /** Ponto já tocado, esperando o texto no cartão; `null` = cartão fechado. */
  const [noteDraft, setNoteDraft] = useState<{ mapId: string; x: number; y: number } | null>(null)
  /**
   * Pedido de câmera para um PONTO: uma nota de "Minhas notas" ou um ponto conhecido da aba Lugares.
   * Um só estado para os dois: a PlayerView tem um `focusPoint` só, e o `seq` que cresce junto garante
   * que o toque mais novo, de qualquer um dos dois, é o que move a câmera.
   */
  const [pointFocus, setPointFocus] = useState<FocusPointRequest | null>(null)
  const focusOnPoint = useCallback((x: number, y: number) => {
    setPointFocus((current) => ({ x, y, seq: (current?.seq ?? 0) + 1 }))
  }, [])
  const changePersonalNotes = useCallback(
    (change: (notes: readonly PersonalNote[]) => readonly PersonalNote[]) => {
      // Lida da conexão, não do render: duas mudanças no mesmo tique não perdem a primeira.
      const current = connection.getState().myNotes ?? NO_PERSONAL_NOTES
      const next = change(current)
      if (next !== current) connection.setMyNotes(next)
    },
    [connection],
  )
  const removeNote = useCallback((noteId: string) => changePersonalNotes((notes) => removePersonalNote(notes, noteId)), [changePersonalNotes])
  const cancelNoteDraft = useCallback(() => setNoteDraft(null), [])
  // Outra cena: o ponto e o caminho do menu eram do mapa de antes (e o ponto da nota por escrever também).
  const sceneMapId = state.map?.id
  useEffect(() => {
    setPointMenu(null)
    setNoteDraft(null)
  }, [sceneMapId])
  // Referência estável por cena: a camada do mapa não recebe lista nova a cada snapshot.
  const sceneNotes = useMemo(() => (sceneMapId === undefined ? [] : notesOnMap(personalNotes, sceneMapId)), [personalNotes, sceneMapId])
  // MINHAS NOTAS: que lugar (da aba Lugares) cada mapa é, pelo que esta tela já viu — é o nome que o
  // Caderno dá às notas de outro mapa. O host nunca diz o nome de outra cena; o jogador deu nome ao lugar.
  const [placeOfMap, setPlaceOfMap] = useState<Readonly<Record<string, string>>>({})
  const currentPlaceId = state.place
  useEffect(() => {
    if (sceneMapId === undefined || currentPlaceId === undefined) return
    setPlaceOfMap((known) => (known[sceneMapId] === currentPlaceId ? known : { ...known, [sceneMapId]: currentPlaceId }))
  }, [sceneMapId, currentPlaceId])
  /**
   * Trechos até o ponto do menu a partir de onde a ficha ESTÁ agora, só com o
   * que esta tela conhece; `null` = não conhece o caminho. Recalculados a cada
   * mudança do mapa: a caminhada anterior segue com o menu aberto, e um
   * caminho gravado na abertura sairia da esquina de antes — o host recusaria
   * o primeiro trecho com 'wall'.
   */
  const pointMenuLegs = useMemo(() => {
    const map = state.map
    if (pointMenu === null || pointMenu.tokenId === null || map === undefined || state.vision === undefined) return null
    const walker = map.tokens.find((t) => t.id === pointMenu.tokenId)
    if (walker === undefined) return null
    // O mesmo mapa do clique para andar (`planejarCaminhada`): o barranco e o objeto que barra, no piso da ficha,
    // com os objetos que barram já vistos e fora da visão (J5, `mapaParaPlanejar`).
    const mapaQueAnda = mapaParaAndarDoJogador(mapaParaPlanejar(map, state.objetosLembrados), pisoDe(walker), walker)
    return findKnownPath(mapaQueAnda, walker, { x: pointMenu.x, y: pointMenu.y }, { explored: state.explored, vision: state.vision, concealed: state.concealed ?? [] })
  }, [pointMenu, state.map, state.objetosLembrados, state.explored, state.vision, state.concealed])
  /**
   * A malha do "Andar até aqui" é montada em fatias assim que a cena chega
   * (`lib/preparoDoCaminho.ts`): no mapa grande, montá-la inteira no toque
   * longo seria uma tarefa longa. Abrir ou fechar porta não a refaz, e parede
   * que anda com uma ficha do mestre não a refaz a cada pacote (F4).
   *
   * O mapa é o MESMO das duas consultas (`mapaParaAndarDoJogador`, pela ficha
   * dele): com outra lista de paredes a malha adiantada não serviria a elas.
   */
  const fichasProprias = state.ownTokens
  const objetosLembrados = state.objetosLembrados
  const mapaDoCaminho = useMemo(() => {
    const map = state.map
    if (map === undefined) return undefined
    const propria = map.tokens.find((t) => fichasProprias?.includes(t.id) === true)
    return propria === undefined ? map : mapaParaAndarDoJogador(mapaParaPlanejar(map, objetosLembrados), pisoDe(propria), propria)
  }, [state.map, fichasProprias, objetosLembrados])
  const preparoDoCaminho = useRef<PreparoDoCaminho | null>(null)
  // Criado e parado no mesmo efeito (o StrictMode monta duas vezes); o efeito
  // do mapa, declarado depois, roda em seguida e entrega o mapa atual.
  useEffect(() => {
    const preparo = criarPreparoDoCaminho()
    preparoDoCaminho.current = preparo
    return () => {
      preparo.parar()
      if (preparoDoCaminho.current === preparo) preparoDoCaminho.current = null
    }
  }, [])
  useEffect(() => {
    if (mapaDoCaminho !== undefined) preparoDoCaminho.current?.atualizar(mapaDoCaminho)
  }, [mapaDoCaminho])
  /** Ficha ALHEIA aberta no cartão de ações; `null` = fechado. */
  const [openTokenId, setOpenTokenId] = useState<string | null>(null)
  /** Último toque nos botões + e − (o `PlayerView` aplica o degrau) e o que eles ainda podem fazer. */
  const [zoomStep, setZoomStep] = useState<ZoomStepRequest>(NO_ZOOM_STEP)
  const [zoomLimits, setZoomLimits] = useState<ZoomLimits>({ canZoomIn: true, canZoomOut: true })
  const requestZoomStep = useCallback((direction: ZoomDirection, animate: boolean) => {
    setZoomStep((current) => ({ direction, animate, seq: current.seq + 1 }))
  }, [])
  /** MAPA POR ANDARES: a aba escolhida; `null` = o andar onde ele está (o mapa ao vivo). */
  const [floorTab, setFloorTab] = useState<string | null>(null)
  const currentFloor = state.andares?.atual
  // Mudou de andar (ou saiu do prédio): a tela volta ao mapa ao vivo, onde a ficha dele está.
  // No mesmo render da mudança (padrão "estado derivado"), e não num efeito depois dela: o
  // render do meio desenharia a memória da aba velha já com a chegada nova, e a PlayerView
  // veria a chegada separada da troca de mapa — a volta ao andar ao vivo ficaria sem o véu.
  const [floorOfTab, setFloorOfTab] = useState(currentFloor)
  if (floorOfTab !== currentFloor) {
    setFloorOfTab(currentFloor)
    setFloorTab(null)
  }
  // BATALHA (conserto de 18/11/2026, "às vezes não aparece para reagir"): o menu da vez e a caixa REAÇÃO
  // são do mapa ao vivo e não montam enquanto ele olha a memória de outro andar. Golpe novo esperando a
  // reação dele (ou a vez dele que chega) traz a tela de volta ao andar ao vivo, no mesmo render.
  const chamadoAgora = chamadoDaBatalha(state.batalhaEstado, vistaDBT)
  const [chamadoVisto, setChamadoVisto] = useState(chamadoAgora)
  if (chamadoVisto !== chamadoAgora) {
    setChamadoVisto(chamadoAgora)
    if (chamadoAgora !== '') setFloorTab(null)
  }
  /** Cada "Reconectar" conta uma tentativa nova e reinicia o prazo do aperto de mão. */
  const [attempt, setAttempt] = useState(0)
  const [handshakeOverdue, setHandshakeOverdue] = useState(false)
  const connecting = state.status === 'connecting'
  // TELA NÃO APAGA: dentro da sala (esperando o mestre ou jogando) o celular
  // não apaga a tela; expulso, sala encerrada, erro ou fora da sessão, solta.
  const screenAwake = useScreenWakeLock(state.status === 'waiting' || state.status === 'playing')

  /**
   * "Conectando…" não tinha prazo, e essa era a tela mais cruel do app: o
   * socket ABRE e o mestre pode nunca responder — app travado, porta certa com
   * outro servidor atrás, portal cativo de hotel que aceita o upgrade e engole
   * o resto. Nada disso fecha a conexão, então `playerConnection` fica em
   * `connecting` para sempre e o jogador olha uma frase parada sem erro, sem
   * prazo e sem caminho de volta. O relógio mora aqui, e não no cliente de
   * rede, porque é decisão de tela: quando desistir de esperar e o que
   * oferecer no lugar.
   */
  useEffect(() => {
    setHandshakeOverdue(false)
    if (!connecting) return
    const timer = setTimeout(() => setHandshakeOverdue(true), HANDSHAKE_DEADLINE_MS)
    return () => clearTimeout(timer)
  }, [connecting, attempt])

  // A rede voltou ou a tela acendeu (celular desbloqueado): se a conexão
  // caiu, tenta já — sem esperar a espera crescente da reconexão automática.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') connection.wake()
    }
    const onOnline = () => connection.wake()
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [connection])

  // Escape apaga a medida e desliga o modo. Só escuta com o modo ligado, e
  // nunca dentro de campo de texto (lá o Escape é da edição).
  useEffect(() => {
    if (!measureArmed && !laserArmed && !destinationArmed && !noteArmed) return
    const onKey = (event: KeyboardEvent) => {
      if (!escapeDisarmsMeasure(event.key, event.target)) return
      // Os modos não ficam ligados juntos: o Escape desliga o que estiver.
      setMeasureArmed(false)
      setLaserArmed(false)
      setDestinationArmed(false)
      setNoteArmed(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [measureArmed, laserArmed, destinationArmed, noteArmed])

  const ownTokens = state.ownTokens ?? NO_TOKENS
  // CHAT: a foto de quem falou, só das fichas que esta tela já tem — a dele e a dos colegas que ele vê agora
  // (`party[].tokenIds`, o host só manda as do recorte). Nada de imagem na mensagem.
  const selfName = state.selfName
  const party = state.party
  const tokensOnScreen = state.map?.tokens
  const chatFaces = useMemo(() => {
    const speakers = [...(selfName === undefined ? [] : [{ name: selfName, tokenIds: ownTokens }]), ...(party ?? []).map((member) => ({ name: member.name, tokenIds: member.tokenIds ?? [] }))]
    return chatFacesByName(speakers, tokensOnScreen ?? [])
  }, [selfName, ownTokens, party, tokensOnScreen])
  // ENCONTRO MARCADO: a marca "esperando". Mesma referência estável dos tokens: sem ninguém esperando, nada a redesenhar.
  const waitingTokens = state.waitingTokens ?? NO_TOKENS
  const map = state.map
  // TERRENO ALTO (`lib/terrenoAlto.ts`): de cima, o piso de baixo numa segunda tela por trás, borrada pela
  // altura e na mesma câmera (`espelhoDaCamera`); a visão de cima abre a névoa onde a de baixo alcança.
  const espelhoDaCamera = useMemo(criarEspelhoDaCamera, [])
  const vistaDeBaixo = state.alto?.abaixo
  const visaoNaTela = useMemo(
    () => (vistaDeBaixo === undefined || state.vision === undefined ? state.vision : [...state.vision, ...vistaDeBaixo.vision]),
    [state.vision, vistaDeBaixo],
  )
  const filtroDaAltura = vistaDeBaixo === undefined ? null : filtroDaVistaDeBaixo(vistaDeBaixo.altura)
  const fichasDeCima = state.alto?.acima ?? SEM_FICHAS_DE_CIMA

  // ATALHO NA MESMA CENA: o mapa não mudou, então a câmera não reenquadra
  // sozinha. Cada chegada assim centra a ficha que atravessou (não a primeira
  // dele: com duas fichas, o host diz qual foi), pelo mesmo caminho do
  // "Minha ficha" (o pulso mostra onde ela foi parar) — mas com a ficha direto
  // do outro lado (`snap`): o deslize da ficha numa cena só a levaria pela
  // tela, atravessando as paredes. Um objeto novo por chegada: a ficha andando
  // depois não move a câmera.
  // No mesmo render do snapshot da chegada (padrão "estado derivado"), e não num
  // efeito depois dele: o snapshot já começa o deslize na PlayerView, e entre
  // os dois desenhos cabia um quadro da ficha andando em linha reta pela parede.
  const arrivalFocus = state.arrivalFocus
  const [focusedArrival, setFocusedArrival] = useState(arrivalFocus)
  if (focusedArrival !== arrivalFocus) {
    setFocusedArrival(arrivalFocus)
    const arrivedTokenId = arrivalFocus?.tokenId ?? null
    if (arrivedTokenId !== null) setFocus((current) => ({ tokenId: arrivedTokenId, seq: current.seq + 1, animate: false, snap: true }))
  }

  const characters = useMemo((): PlayerCharacter[] => {
    if (!map) return []
    const byId = new Map(map.tokens.map((t) => [t.id, t]))
    return ownTokens.flatMap((id): PlayerCharacter[] => {
      const token = byId.get(id)
      if (!token) return []
      // AJUDANTE CONTRATADO: o host só manda `contrato` na ficha emprestada a este jogador.
      const contrato = readContract(token.contrato)
      if (contrato !== undefined) return [{ id, name: token.name, contrato }]
      // NPC EMPRESTADO: o host só manda `emprestada` no NPC dado a este jogador sem acordo.
      return [token.emprestada === true ? { id, name: token.name, emprestada: true } : { id, name: token.name }]
    })
  }, [map, ownTokens])
  // ESCONDER-SE: o personagem próprio do painel (o primeiro sem acordo de
  // ajudante) chega marcado quando o mestre deixou ele se esconder.
  const mineId = characters.find((c) => !('contrato' in c))?.id
  const ownHidden = mineId !== undefined && map?.tokens.find((t) => t.id === mineId)?.secret === true
  const partyTokens = state.partyTokens ?? NO_TOKENS
  // ITEM PEGÁVEL: "Comigo" é a mochila das fichas dele; "Dar a…" oferece só
  // fichas de COLEGAS encostadas numa delas — NPC do mestre o host recusaria.
  // MOEDAS E TROCA: a bolsa do painel é a da ficha dele que mais tem — o host
  // não junta bolsas de fichas diferentes num pagamento só. Cada colega leva a
  // bolsa que o paga de verdade: a da ficha dele ENCOSTADA no colega.
  // ITEM QUE ILUMINA: o "Acender" do "Comigo" sabe a ficha de cada vaga que
  // ilumina — só as da ficha DELE; a emprestada (ajudante, NPC) o host recusa.
  const backpack = useMemo(() => {
    if (!map) return { items: [], colleagues: [], moedas: 0, acendiveis: new Map<string, string>() }
    const own = map.tokens.filter((t) => ownTokens.includes(t.id))
    const colleagues = giveTargets(map, ownTokens, partyTokens).map((colleague) => ({
      ...colleague,
      moedas: purseToward(own, map.tokens.find((t) => t.id === colleague.tokenId), map.grid),
    }))
    const acendiveis = new Map<string, string>()
    for (const token of own) {
      if (token.contrato !== undefined || token.emprestada === true) continue
      for (const item of carriedItemsOf(token)) if (item.luz !== undefined) acendiveis.set(item.id, token.id)
    }
    return {
      items: own.flatMap(carriedItemsOf),
      colleagues,
      moedas: own.reduce((maior, t) => Math.max(maior, moedasDe(t)), 0),
      acendiveis,
    }
  }, [map, ownTokens, partyTokens])

  // INVENTÁRIO NA FICHA DE PERSONAGEM: a mochila do token ligado ao personagem,
  // como o recorte já a trouxe (só a do dono atravessa, `tokenForPlayer`), e os
  // colegas encostados NESSE token — o host confere o "Dar a…" por ele.
  // Token noutra cena (o recorte só traz a desta): sem inventário na ficha.
  const ligacoesDaFicha = state.personagens?.tokens
  const inventarioDoPersonagem = (personagemId: string): InventarioDoJogador | undefined => {
    // O boneco DESTE recorte: a ficha com dois bonecos (um noutro andar) mostrava a mochila de nenhum.
    const ligado = ligacoesDaFicha?.find((token) => token.personagemId === personagemId && map?.tokens.some((candidato) => candidato.id === token.tokenId) === true)
    const token = ligado === undefined ? undefined : map?.tokens.find((candidato) => candidato.id === ligado.tokenId)
    if (token === undefined || !map) return undefined
    return { itens: carriedItemsOf(token), colegas: giveTargets(map, [token.id], partyTokens), tokenId: token.id }
  }
  // MUNIÇÃO NA BATALHA: a ficha chega sem a mochila (`paraOFio`); a mira conta a bala da mochila do boneco, a do inventário.
  const mapTokens = map?.tokens
  const meusNaBatalha = useMemo(() => fichasComAMochilaDasLigacoes(state.personagens?.personagens, ligacoesDaFicha, mapTokens), [state.personagens?.personagens, ligacoesDaFicha, mapTokens])
  const aliadosNaBatalha = useMemo(() => fichasComAMochilaDasLigacoes(state.aliados, ligacoesDaFicha, mapTokens), [state.aliados, ligacoesDaFicha, mapTokens])

  // MOEDAS E TROCA: a contraproposta sai da ficha da OFERTA — o host não junta
  // mochilas nem bolsas de fichas diferentes, então o formulário só oferece dela.
  const trocaTokenId = state.troca?.tokenId
  const tradeStock = useMemo(() => {
    const ficha = !map || trocaTokenId === undefined ? undefined : ownTradeToken(map.tokens, ownTokens, trocaTokenId)
    return ficha === undefined ? { items: [], moedas: 0 } : { items: carriedItemsOf(ficha), moedas: moedasDe(ficha) }
  }, [map, ownTokens, trocaTokenId])

  // INVENTÁRIO ESTILO RE: as fichas DELE no mapa da tela, lidas do recorte que
  // já chegou (nada novo atravessa para o jogador por causa desta tela).
  // A grade não embaralha: o host acrescenta no fim e põe a bolsa na frente só
  // quando há saldo, então a tela lembra a ordem que já mostrou (por ficha,
  // nesta sessão) e só acrescenta no fim o que é novo. Um ref, e não estado:
  // gravar a ordem não deve pedir outra renderização.
  const slotOrder = useRef(new Map<string, readonly string[]>())
  // E5a: o "Armas por batalha" de cada ficha dele, lido do personagem ligado (o limite do Equipar na tela).
  const inventoryList = useMemo(() => {
    const limiteDe = (token: Token): number | null => {
      const personagemId = ligacoesDaFicha?.find((ligacao) => ligacao.tokenId === token.id)?.personagemId
      const personagem = personagemId === undefined || personagemId === null ? undefined : personagensDoJogador?.find((p) => p.id === personagemId)
      return personagem === undefined ? null : limiteDeArmas(personagem)
    }
    return (map ? inventoryCharacters(map, ownTokens, partyTokens, OWN_TOKEN_CSS, limiteDe) : []).map((character) => ({
      ...character,
      slots: stableSlotOrder(slotOrder.current.get(character.tokenId), character.slots),
    }))
  }, [map, ownTokens, partyTokens, ligacoesDaFicha, personagensDoJogador])
  // FECHADURAS: a ficha de personagem de uma ficha dele no mapa (o atributo que ajuda e a peça do Mecanismo).
  const fichaDoToken = useCallback(
    (tokenId: string) => {
      const personagemId = ligacoesDaFicha?.find((ligacao) => ligacao.tokenId === tokenId)?.personagemId
      return personagemId === undefined || personagemId === null ? null : (personagensDoJogador?.find((p) => p.id === personagemId) ?? null)
    },
    [ligacoesDaFicha, personagensDoJogador],
  )
  useEffect(() => {
    for (const character of inventoryList) slotOrder.current.set(character.tokenId, character.slots.map((slot) => slot.key))
  }, [inventoryList])
  const canOpenInventory = inventoryList.length > 0
  const [inventory, setInventory] = useState<{ instant: boolean } | null>(null)
  // O texto do mestre no visor do item. O recorte só traz a descrição do pino
  // enquanto ele está no chão (e só de perto, se o mestre a guardou para perto);
  // o "Pegar" tira o pino e a mochila chega só com { id, nome }. Então o cliente
  // guarda o que o jogador já leu, pelo id do pino, que é o id do item na mochila.
  const [itemTexts, setItemTexts] = useState<ItemTexts>(() => new Map())
  const pins = map?.pins
  useEffect(() => {
    if (pins !== undefined) setItemTexts((memory) => rememberItemTexts(memory, pins))
  }, [pins])
  const closeInventory = useCallback(() => setInventory(null), [])
  // FICHA DE PERSONAGEM (botão "Ficha" da barra): só existe onde o host serve ficha — numa aventura.
  const [ficha, setFicha] = useState<{ instant: boolean } | null>(null)
  const closeFicha = useCallback(() => setFicha(null), [])
  const servePersonagens = state.personagens !== undefined
  // Sem ficha dele no mapa (viajou, o mestre tirou), o inventário fecha — e não reabre sozinho depois.
  useEffect(() => {
    if (!canOpenInventory) setInventory(null)
  }, [canOpenInventory])
  // A tecla I abre e fecha, como o "Inventário" da barra. Nunca dentro de campo
  // de texto, com Ctrl/Alt/Cmd (atalho do navegador) nem por cima de outro cartão modal.
  useEffect(() => {
    if (!canOpenInventory) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'i' && event.key !== 'I') return
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
      const alvo = event.target
      if (alvo instanceof HTMLElement && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
      const outroCartao = document.querySelector('[aria-modal="true"]:not(.pp-inv__quadro)') !== null
      setInventory((aberto) => (aberto !== null ? null : outroCartao ? null : { instant: true }))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canOpenInventory])

  // A cor do próprio laser: a da ficha (a mesma que os outros veem, escolhida
  // pelo host); ficha sem cor, o azul "este é o seu" da tela do jogador.
  const ownLaserColor = useMemo(() => {
    const owned = new Set(ownTokens)
    const token = map?.tokens.find((t) => owned.has(t.id) && selectedTokenColor(t) !== null)
    return (token === undefined ? null : selectedTokenColor(token)) ?? OWN_TOKEN_CSS
  }, [map, ownTokens])

  // FAIXA "ONDE ESTOU": o caminho da Sala da ficha em foco, lido do mapa que
  // já chegou (o recorte decide o que ela pode dizer). Recalcula a cada
  // snapshot, não a cada quadro do arrasto: o arrasto é local ao `PlayerView`.
  const where = useMemo(() => (map ? whereAmI(map, ownTokens, focus.tokenId) : null), [map, ownTokens, focus.tokenId])
  // "Minha ficha", "Centralizar" e "Onde estou": `animate` diz que o pedido veio do dedo ou do mouse (desliza); sem ele, do teclado (salta).
  const focusToken = useCallback((tokenId: string, animate = false) => setFocus((current) => ({ tokenId, seq: current.seq + 1, animate, snap: false })), [])
  // JOGADOR TRANCA A PORTA: a porta que a ficha dele alcança agora, lida do
  // recorte (a marca "do meu lado" só chega a quem está do lado do ferrolho).
  const acaoFerrolho = useMemo(() => (map ? acaoDeFerrolho(map, ownTokens) : null), [map, ownTokens])

  // LEVAR O MAPA PARA CASA: o arquivo sai do que já está neste aparelho (as
  // cenas guardadas pela conexão, as pistas e as notas), sem pedir nada ao
  // mestre — funciona também depois que ele encerra a sala, e depois que a
  // conexão cai (o mestre fechou o app). O nome é o do personagem; sem ficha
  // no mapa (sala encerrada), o que ele digitou ao entrar.
  const firstCharacterName = characters[0]?.name
  const downloadNotebook = useCallback((): string => {
    const personagem = firstCharacterName ?? typedName
    const geradoEm = new Date()
    const fileName = nomeDoArquivoDoCaderno(personagem, geradoEm)
    const html = montarCaderno({ ...notebookToTake(connection.getState()), personagem, geradoEm })
    baixarArquivoHtml(html, fileName)
    return fileName
  }, [connection, firstCharacterName, typedName])
  /** Telas de fim (sala encerrada, conexão caída, sala que não responde): o que o "Guardar meu caderno" disse por último. */
  const [endDownload, setEndDownload] = useState<string | null>(null)

  function changeSettings(next: PlayerViewSettings) {
    setSettings(next)
    savePlayerSettings(armazenamento, next)
  }

  const openPin = openPinId === null ? null : (map?.pins ?? []).find((p) => p.id === openPinId) ?? null
  // AQUECER PELA INTENÇÃO: o cartão da passagem aberto é o sinal de que o jogador vai atravessar. A
  // cena dela (a do pino, ou a da escada do pino invisível, como em `requestTravel`) é pré-compilada
  // com a página ociosa, antes do "Passar".
  const transicaoDoPinoAberto = useMemo(() => {
    if (openPin === null || openPin.kind !== 'viagem') return undefined
    const escadaDoPino = openPin.escadaId === undefined ? undefined : map?.stairs.find((s) => s.id === openPin.escadaId)
    return parseTransicao(escadaDoPino?.transicao ?? openPin.transicao)?.id
  }, [map, openPin])
  useEffect(() => {
    if (transicaoDoPinoAberto !== undefined) aquecerTransicao(transicaoDoPinoAberto)
  }, [transicaoDoPinoAberto])
  // FOGO NA FLORESTA NO MAPA: com um pino do jogo à vista, os 10 MB dele começam a baixar com a
  // página ociosa (`minigames/fogo/aquecer.ts`), antes do "Apagar o fogo" ou do convite do mestre.
  const temPinoDoFogo = map?.pins.some((p) => p.kind === 'minigame' && p.minigameVisivel?.jogo === 'fogo') ?? false
  useEffect(() => {
    if (temPinoDoFogo) aquecerJogoDoFogo()
  }, [temPinoDoFogo])
  // BOLHA D'ÁGUA NO MAPA: o mesmo para o outro jogo (`minigames/bolha/aquecer.ts`).
  const temPinoDaBolha = map?.pins.some((p) => p.kind === 'minigame' && p.minigameVisivel?.jogo === 'bolha') ?? false
  useEffect(() => {
    if (temPinoDaBolha) aquecerJogoDaBolha()
  }, [temPinoDaBolha])
  // ITEM NO MAPA: o cartão do item abre para a imagem no chão e para o PINO DE
  // ITEM (o "!" do saco); o pino "!" pegável de antes segue no cartão do pino.
  // Saiu do recorte (alguém pegou, a ficha andou): o cartão fecha sozinho.
  const itemAberto = useMemo(() => {
    if (!map) return null
    if (openItemNoChaoId !== null) return acharItemNoMapa(map, openItemNoChaoId)
    return openPin !== null && openPin.icon === 'item' ? acharItemNoMapa(map, openPin.id) : null
  }, [map, openItemNoChaoId, openPin])
  // O item no chão que saiu do recorte esquece o cartão: largado de volta mais
  // tarde (com o mesmo id), ele não pode reabrir sozinho na tela de quem olhava.
  useEffect(() => {
    if (openItemNoChaoId !== null && map !== undefined && itemAberto === null) setOpenItemNoChaoId(null)
  }, [openItemNoChaoId, map, itemAberto])
  // ALCANCE PELO OBJETO (J9): encostar no objeto que barra alcança o que está dentro dele. Do
  // recorte (o mesmo `view.map` com que o host confere), nunca dos objetos lembrados (J5).
  const pelosObjetos = useMemo(() => (map === undefined ? undefined : alcancePeloObjeto(map)), [map])
  // A mesma régua do host (`fichaAlcancaItem`): chegando perto, o "Pegar" do cartão aberto acende sozinho.
  const itemAbertoLonge =
    map !== undefined && itemAberto !== null && !map.tokens.some((t) => ownTokens.includes(t.id) && fichaAlcancaItem(t, itemAberto, map.grid, pelosObjetos))
  // SÓ DE PERTO: a mesma conta do host (`tokenReachesPin`). Recalculada a cada
  // snapshot: quando a ficha encosta, o botão do cartão aberto acende sozinho.
  const openPinFar = useMemo(() => {
    if (!map || openPin === null) return false
    const owned = new Set(ownTokens)
    return !map.tokens.some((t) => owned.has(t.id) && tokenReachesPin(t, openPin, map.grid, pelosObjetos))
  }, [map, openPin, ownTokens, pelosObjetos])
  // ESCOLHER FICHAS NO PINO: as caixas do "Quem passa?", pela mesma conta que o host confere.
  const pinTravelers = useMemo(
    () => (!map || openPin === null || openPin.kind !== 'viagem' ? NO_TRAVELERS : pinTravelChoices(map.tokens, ownTokens, openPin, map.grid)),
    [map, openPin, ownTokens],
  )
  // CONGELAR FICHA: só fichas dele congeladas encostam no pino aberto — a
  // mesma conta do host. Recalculada a cada snapshot: descongelar acende o botão.
  const openPinCongelado = useMemo(
    () => map !== undefined && openPin !== null && openPin.kind === 'viagem' && passagemCongelada(map.tokens, ownTokens, openPin, map.grid, pelosObjetos),
    [map, openPin, ownTokens, pelosObjetos],
  )
  // VEÍCULO: só fichas dele a bordo sem dirigir passariam — a mesma conta do
  // host (`a_bordo`), com a marca `aBordo` que só a ficha do dono recebe.
  const openPinABordo = useMemo(
    () => map !== undefined && openPin !== null && openPin.kind === 'viagem' && passagemABordo(map.tokens, ownTokens, openPin, map.grid, pelosObjetos),
    [map, openPin, ownTokens, pelosObjetos],
  )
  // CONGELAR FICHA: o aviso fixo da tela, das fichas DELE que vieram no recorte.
  const avisoCongelado = useMemo(() => (map === undefined ? null : avisoDeCongelado(map.tokens, ownTokens)), [map, ownTokens])
  // BARRAR A PASSAGEM: só com uma ficha dele encostada no pino aberto — a mesma conta do host.
  const alcancaPinoAberto =
    openPin !== null && map !== undefined && map.tokens.some((t) => ownTokens.includes(t.id) && tokenAlcancaPino(t, openPin, map.grid, pelosObjetos))
  // PUZZLE: a primeira ficha dele encostada no selo, a mesma régua do host (`fichaNoPuzzle`: `tokenReachesPin`, pelo objeto também).
  const fichaQueAlcancaOSelo = useCallback(
    (seloId: string): Token | null => {
      if (map === undefined) return null
      const selo = map.pins.find((p) => p.id === seloId)
      if (selo === undefined) return null
      return map.tokens.find((t) => ownTokens.includes(t.id) && tokenReachesPin(t, selo, map.grid, pelosObjetos)) ?? null
    },
    [map, ownTokens, pelosObjetos],
  )
  // PUZZLE: a ficha que está dentro — a que entrou por aqui; depois do F5, a que alcança o selo; senão a primeira dele.
  const desafioDoPuzzle = state.puzzle?.desafioId ?? null
  const fichaDoPuzzle = useMemo((): Token | null => {
    if (desafioDoPuzzle === null || map === undefined) return null
    const lembrada = entrouNoPuzzle !== null && entrouNoPuzzle.desafioId === desafioDoPuzzle ? map.tokens.find((t) => t.id === entrouNoPuzzle.tokenId) : undefined
    return lembrada ?? fichaQueAlcancaOSelo(desafioDoPuzzle) ?? map.tokens.find((t) => ownTokens.includes(t.id)) ?? null
  }, [desafioDoPuzzle, map, entrouNoPuzzle, fichaQueAlcancaOSelo, ownTokens])
  const euNoPuzzle = nomeNoPuzzle({ name: fichaDoPuzzle?.name ?? '' })
  // PUZZLE: os PV da ficha de personagem dela, para o castigo ficar à vista; sem ficha ou sem vida no sistema, sem a barra.
  const fichasDoJogador = state.personagens?.tokens
  const pvNoPuzzle = useMemo((): PvNaTela | null => {
    if (fichaDoPuzzle === null) return null
    const personagemId = fichasDoJogador?.find((ficha) => ficha.tokenId === fichaDoPuzzle.id)?.personagemId ?? null
    const personagem = personagemId === null ? undefined : personagensDoJogador?.find((p) => p.id === personagemId)
    const recurso = recursoDeVida(sistemaDoJogador)
    if (personagem === undefined || recurso === null) return null
    const vida = vidaDoPersonagem(personagem, recurso)
    return vida === null ? null : { atual: vida.atual, max: vida.maximo }
  }, [fichaDoPuzzle, fichasDoJogador, personagensDoJogador, sistemaDoJogador])
  const examinarPuzzle = useCallback(
    (seloId: string) => {
      const ficha = fichaQueAlcancaOSelo(seloId)
      // Sem ficha encostada o host recusa com "longe"; com ela, é essa que entra (e que a tela chama de "você").
      const enviado = ficha === null ? connection.entrarNoPuzzle(seloId) : connection.entrarNoPuzzle(seloId, ficha.id)
      if (!enviado) return
      setEntrouNoPuzzle(ficha === null ? null : { desafioId: seloId, tokenId: ficha.id })
      setOpenPinId(null)
    },
    [connection, fichaQueAlcancaOSelo],
  )
  const agirNoPuzzle = useCallback((acao: AcaoNoPuzzle) => void connection.acaoNoPuzzle(acao), [connection])
  const sairDoPuzzle = useCallback(() => connection.sairDoPuzzle(), [connection])
  const proximoAvisoDoPuzzle = useRef(0)
  const puzzleFoiFechado = useCallback(
    (motivo: PuzzleFechadoMotivo) => {
      connection.sairDoPuzzle()
      proximoAvisoDoPuzzle.current += 1
      setPuzzleFechado({ id: proximoAvisoDoPuzzle.current, texto: textoDoFechado(motivo) })
    },
    [connection],
  )
  const idDoPuzzleFechado = puzzleFechado?.id
  useEffect(() => {
    if (idDoPuzzleFechado === undefined) return
    const id = window.setTimeout(() => setPuzzleFechado((atual) => (atual?.id === idDoPuzzleFechado ? null : atual)), PUZZLE_RECUSA_AVISO_MS)
    return () => window.clearTimeout(id)
  }, [idDoPuzzleFechado])

  // DOCUMENTOS (plano dos puzzles, §2.4): a lista mora nas fichas de personagem DELE e chega com elas
  // (`personagens`): vale em qualquer mapa e sessão, e o F5 mostra o mesmo número de novos.
  const linhasDosDocumentos = useMemo(() => documentosDoJogador(personagensDoJogador), [personagensDoJogador])
  const novosDocumentos = quantosNovos(linhasDosDocumentos)
  const [gavetaDeDocumentos, setGavetaDeDocumentos] = useState<{ instant: boolean } | null>(null)
  const fecharGavetaDeDocumentos = useCallback((devolverFoco: boolean) => {
    setGavetaDeDocumentos(null)
    if (devolverFoco) botaoDosDocumentos()?.focus({ preventScroll: true })
  }, [])
  const alternarGavetaDeDocumentos = useCallback((byKeyboard: boolean) => setGavetaDeDocumentos((aberta) => (aberta !== null ? null : { instant: byKeyboard })), [])
  // Sem ficha servida (mapa solto, viajou para fora da aventura), a gaveta fecha com o botão.
  useEffect(() => {
    if (!servePersonagens) setGavetaDeDocumentos(null)
  }, [servePersonagens])
  // O último pedido de leitura: de onde o papel abre e se veio do teclado. A resposta do host (`state.documento`) abre com ele.
  const [pedidoDeLeitura, setPedidoDeLeitura] = useState<{ de: RetanguloNaTela | null; instant: boolean } | null>(null)
  // O papel do recorte que uma ficha dele alcança agora (o mais perto): a mesma régua do host, no mesmo piso, pelo objeto também.
  const papelAoAlcance = useMemo(() => {
    const papeis = map?.papeisNoChao
    if (map === undefined || papeis === undefined || papeis.length === 0) return null
    const minhas = map.tokens.filter((t) => ownTokens.includes(t.id))
    let melhor: { papel: (typeof papeis)[number]; tokenId: string; distancia: number } | null = null
    for (const papel of papeis) {
      for (const ficha of minhas) {
        if ((ficha.piso ?? 0) !== (papel.piso ?? 0) || !tokenReachesPin(ficha, papel, map.grid, pelosObjetos)) continue
        const distancia = Math.hypot(ficha.x - papel.x, ficha.y - papel.y)
        if (melhor === null || distancia < melhor.distancia) melhor = { papel, tokenId: ficha.id, distancia }
      }
    }
    return melhor
  }, [map, ownTokens, pelosObjetos])
  const lerPapel = useCallback(
    (papelId: string, tokenId: string | undefined, de: RetanguloNaTela | null, instant: boolean) => {
      // Sem ficha encostada o host recusa com "longe" (o aviso diz para encostar); com ela, é essa que lê.
      const enviado = tokenId === undefined ? connection.lerDocumentoNoMapa(papelId) : connection.lerDocumentoNoMapa(papelId, tokenId)
      if (enviado) setPedidoDeLeitura({ de, instant })
    },
    [connection],
  )
  // Toque no papel do mapa: a ficha que lê é a que o alcança (se for ESTE papel); senão o host escolhe ou recusa.
  const tocarPapel = useCallback(
    (papelId: string, naTela: RetanguloNaTela) => lerPapel(papelId, papelAoAlcance?.papel.id === papelId ? papelAoAlcance.tokenId : undefined, naTela, false),
    [lerPapel, papelAoAlcance],
  )
  const lerDaLista = useCallback(
    (docId: string, byKeyboard: boolean) => {
      if (connection.lerDocumentoDaLista(docId)) setPedidoDeLeitura({ de: null, instant: byKeyboard })
    },
    [connection],
  )
  const documentoAberto = state.documento
  const fecharLeituraDoDocumento = useCallback(
    (rolo: RetanguloNaTela | null, byKeyboard: boolean) => {
      connection.fecharDocumento()
      setPedidoDeLeitura(null)
      if (documentoAberto === undefined) return
      const docId = documentoAberto.documento.docId
      // Leu: o "novo" sai (o host grava na ficha dele, e a lista volta sem ele).
      if (linhasDosDocumentos.some((linha) => linha.docId === docId && linha.novo === true)) connection.documentoLido(docId)
      // A primeira leitura de um papel no mapa: ele voa até "Documentos" (fechada pelo teclado, sem animação).
      if (!byKeyboard && documentoAberto.guardado === 'agora' && documentoAberto.noMapaId !== undefined && rolo !== null) voarParaDocumentos(rolo, botaoDosDocumentos())
    },
    [connection, documentoAberto, linhasDosDocumentos],
  )
  // O trecho lido diz com que item ("Lido com Lente de Âmbar"): o nome vem da mochila das fichas dele no recorte.
  const nomeDoItemQueLeu = useCallback((itemId: string) => nomeDoItemQueCarrega(map?.tokens, ownTokens, itemId), [map, ownTokens])
  // D abre e fecha a lista, como o "Documentos" da barra; E lê o papel ao alcance, como a pílula. Nunca dentro de campo
  // de texto, com Ctrl/Alt/Cmd (atalho do navegador), por cima de um cartão modal nem com o Medir ligado (lá o E gira o cone).
  useEffect(() => {
    if (!servePersonagens && papelAoAlcance === null) return
    const onKey = (event: KeyboardEvent) => {
      const tecla = event.key.toLowerCase()
      if (tecla !== 'd' && tecla !== 'e') return
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
      const alvo = event.target
      if (alvo instanceof HTMLElement && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
      if (document.querySelector('[aria-modal="true"]') !== null) return
      if (tecla === 'd') {
        if (!servePersonagens) return
        event.preventDefault()
        alternarGavetaDeDocumentos(true)
        return
      }
      if (papelAoAlcance === null || measureArmed) return
      event.preventDefault()
      lerPapel(papelAoAlcance.papel.id, papelAoAlcance.tokenId, null, true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [servePersonagens, papelAoAlcance, measureArmed, alternarGavetaDeDocumentos, lerPapel])
  // Estável: o cartão devolve o foco ao "Fechar" sempre que `onClose` muda, e
  // um snapshot novo a cada passo do mapa tiraria o foco do "Pedir" no meio da pergunta.
  // Fechar o cartão esquece a resposta da fechadura: reabrir começa limpo.
  const closePin = useCallback(() => {
    setOpenPinId(null)
    connection.resetLockAnswer()
  }, [connection])
  // REVELAÇÃO DO LOCAL por cima do cartão: o toque nela ("Pular", "Fechar", o
  // painel) chega ao "tocar fora" do cartão, que ouve a janela na captura, e
  // fechava o cartão junto. Com a revelação aberta o cartão não fecha por ali:
  // fecha-se a revelação e o cartão continua por baixo, como no Esc. Ref, e não
  // a revelação nas dependências, pelo mesmo motivo do `closePin` estável.
  const revelacaoAbertaRef = useRef(false)
  revelacaoAbertaRef.current = revelacao !== null
  // "!" CENÁRIO (P4): fechar a revelação de um pino é ter lido — o host conta ao mestre ("leu às").
  const revelacaoPinoRef = useRef<string | undefined>(undefined)
  revelacaoPinoRef.current = revelacao?.pinId
  /** O pino cujo cartão abre quando a revelação dele fechar (`openPinCard`); `null` = nenhum. */
  const cartaoDepoisDaRevelacaoRef = useRef<string | null>(null)
  const fecharRevelacao = useCallback(() => {
    const pinId = revelacaoPinoRef.current
    revelacaoPinoRef.current = undefined
    setRevelacao(null)
    if (pinId !== undefined) connection.cenarioLido(pinId)
    const cartao = cartaoDepoisDaRevelacaoRef.current
    cartaoDepoisDaRevelacaoRef.current = null
    // Só o cartão da revelação que fechou: a que foi trocada por outra (o "Ler agora" por cima) não o abre.
    if (cartao !== null && cartao === pinId) {
      setOpenTokenId(null)
      setOpenItemNoChaoId(null)
      setOpenPinId(cartao)
    }
  }, [connection])
  // Toda revelação abre por aqui. Cada abertura é uma LEITURA nova: o overlay
  // remonta pelo `key` (`chaveDaRevelacao`) e recomeça com o título e o texto
  // dela, e o "Fechar" que estava saindo da anterior morre junto.
  // REGRA DO LIDO AO TROCAR: uma revelação de pino ainda aberta quando outra
  // chega por cima (o 2º "Ler agora" com o 1º cartão na tela) conta como lida
  // — o jogador a viu — e o host ouve `cenario.lido` dela na hora da troca; a
  // nova avisa ao fechar, como sempre. Assim os dois pinos ficam lidos, mesmo
  // quando é o mesmo pino lido de novo (o host só atualiza o "leu às").
  const leituraRef = useRef(0)
  const abrirRevelacao = useCallback(
    (dados: RevelacaoAberta) => {
      const trocada = revelacaoPinoRef.current
      // Já na ref: duas aberturas antes do próximo render avisam a do meio também.
      revelacaoPinoRef.current = dados.pinId
      leituraRef.current += 1
      setRevelacao({ ...dados, leitura: leituraRef.current })
      if (trocada !== undefined) connection.cenarioLido(trocada)
    },
    [connection],
  )
  // "LER AGORA" do mestre: a revelação abre por cima de tudo, com o texto que ele mandou.
  const cenarioLido = state.cenarioLido
  useEffect(() => {
    if (cenarioLido === undefined) return
    abrirRevelacao(revelacaoDoLerAgora(cenarioLido, connection.getState().map?.pins.find((p) => p.id === cenarioLido.pinId)))
  }, [cenarioLido, connection, abrirRevelacao])
  // "AO CHEGAR": a ficha encostou num "!" que abre sozinho; uma vez por pino nesta tela (`jaVisto`).
  const pinosDoRecorte = state.map?.pins
  const mapaDoRecorte = state.map?.id
  useEffect(() => {
    if (revelacaoAbertaRef.current || mapaDoRecorte === undefined) return
    const pino = cenarioQueAbreAoChegar(pinosDoRecorte, (pinId) => !deveTocarCenario({ quando: 'primeira' }, mapaDoRecorte, pinId))
    if (pino === undefined) return
    marcarCenarioVisto(mapaDoRecorte, pino.id)
    connection.readClue(pino.id)
    abrirRevelacao(revelacaoAoChegar(pino))
  }, [pinosDoRecorte, mapaDoRecorte, connection, abrirRevelacao])
  // "LER DE NOVO" do caderno (Lugares).
  const releitura = useRelerCenario((estado) => estado.pedido)
  useEffect(() => {
    if (releitura === null) return
    const aberta = atenderReleitura()
    if (aberta !== null) abrirRevelacao(aberta)
  }, [releitura, abrirRevelacao])
  const closePinPeloCartao = useCallback(() => {
    if (revelacaoAbertaRef.current) return
    closePin()
  }, [closePin])
  // Estável pelo mesmo motivo: o cartão do recado religa o Escape quando `onClose` muda.
  const closeNote = useCallback(() => connection.dismissNote(), [connection])
  const closeRoomText = useCallback(() => connection.dismissRoomText(), [connection])
  const closeAwayNotes = useCallback(() => connection.dismissAwayNotes(), [connection])
  const awayNotes = state.awayNotes ?? NO_NOTES
  const closeActionReply = useCallback(() => connection.dismissTokenAction(), [connection])
  const closeDoorReply = useCallback(() => connection.dismissDoorReply(), [connection])
  const closeActedOn = useCallback(() => connection.dismissActedOn(), [connection])
  // Estável: o quadro do espiar religa o Escape quando `onClose` muda.
  const closePeek = useCallback(() => connection.dismissPeek(), [connection])
  // MINHAS PISTAS: abrir o cartão do pino é ler — o host guarda a pista no Caderno.
  const openPinCard = useCallback(
    (pinId: string) => {
      setOpenTokenId(null)
      setOpenItemNoChaoId(null)
      connection.readClue(pinId)
      // REVELAÇÃO DO LOCAL: o pino "!" com imagem toca sempre ou só da
      // primeira vez, como o mestre escolheu na animação; sem imagem, o painel
      // sozinho da primeira vez (`revelacaoDoPino`).
      // UM TOQUE, UMA CAMADA (passeio de 26/11/2026): com a revelação tocando,
      // o cartão NÃO abre junto por baixo. Desde 09/10 os dois abriam no mesmo
      // toque, com o mesmo texto (o Enter fechava o quadro e o Esc, o cartão);
      // antes da revelação o toque abria só o cartão. O cartão vem depois, ao
      // fechar a revelação, só quando tem o que ela não tem (`cartaoTemOQueFazer`);
      // senão, o próximo toque (revelação já vista) abre o cartão.
      const estado = connection.getState()
      const pino = estado.map?.pins.find((p) => p.id === pinId)
      const mapaId = estado.map?.id
      const dados = pino === undefined ? null : revelacaoDoPino(pino)
      if (pino !== undefined && dados !== null && mapaId !== undefined && deveTocarCenario(dados, mapaId, pinId)) {
        marcarCenarioVisto(mapaId, pinId)
        setOpenPinId(null)
        cartaoDepoisDaRevelacaoRef.current = cartaoTemOQueFazer(pino) ? pinId : null
        abrirRevelacao({ ...dados, pinId })
        return
      }
      setOpenPinId(pinId)
    },
    [connection, abrirRevelacao],
  )
  // A ficha pode sumir do recorte (andou para o escuro, o mestre a escondeu)
  // ou virar do jogador com o cartão aberto: aí o cartão fecha sozinho.
  const openToken =
    openTokenId === null || ownTokens.includes(openTokenId) ? null : (map?.tokens ?? []).find((t) => t.id === openTokenId) ?? null
  // Estável pelo mesmo motivo do cartão do pino: o Escape e o "tocar fora" religam quando `onClose` muda.
  const closeTokenCard = useCallback(() => setOpenTokenId(null), [])
  const openTokenCard = useCallback((tokenId: string) => {
    // Um cartão por vez no mesmo lugar: a ficha toma o lugar do pino aberto (e da escolha entre pinos).
    setOpenPinId(null)
    setPinChoiceIds(null)
    setOpenItemNoChaoId(null)
    setOpenTokenId(tokenId)
  }, [])
  // ITEM NO MAPA: o item no chão também toma o lugar do que estiver aberto.
  const openItemNoChao = useCallback((propId: string) => {
    setOpenPinId(null)
    setPinChoiceIds(null)
    setOpenTokenId(null)
    setOpenItemNoChaoId(propId)
  }, [])
  // Estável pelo mesmo motivo do cartão do pino. Fecha os dois jeitos de abrir: o chão e o pino de item.
  const closeItemCard = useCallback(() => {
    setOpenItemNoChaoId(null)
    setOpenPinId(null)
  }, [])
  // Só os pinos que ainda estão no recorte: o que saiu (a ficha andou, o mestre
  // escondeu) some da lista; sem nenhum, a escolha fecha sozinha, como o cartão.
  const pinChoice = pinChoiceIds === null ? [] : pinChoiceIds.flatMap((id) => (map?.pins ?? []).filter((p) => p.id === id))
  const closePinChoice = useCallback(() => setPinChoiceIds(null), [])
  // A escolha entre pinos ocupa o lugar do cartão: a ficha aberta sai, um cartão por vez.
  const openPinChoice = useCallback((pinIds: string[]) => {
    setOpenTokenId(null)
    setPinChoiceIds(pinIds)
  }, [])
  const pinChoiceVazia = pinChoiceIds !== null && pinChoice.length === 0
  useEffect(() => {
    // Todos saíram do recorte: a escolha acaba de vez, e não volta sozinha se um deles reaparecer.
    if (pinChoiceVazia) setPinChoiceIds(null)
  }, [pinChoiceVazia])
  const choosePin = useCallback(
    (pinId: string) => {
      setPinChoiceIds(null)
      openPinCard(pinId)
    },
    [openPinCard],
  )
  // "MOSTRAR AGORA A…": o cartão que o mestre abriu nesta tela. Ocupa o lugar
  // do cartão do pino (e da escolha e da ficha): fechá-lo fecha também o que
  // o jogador tinha aberto, para não revelar um cartão esquecido atrás.
  const shownPin = state.shownPin ?? null
  const closeShownPin = useCallback(() => {
    connection.dismissShownPin()
    closePin()
  }, [connection, closePin])
  /** Nem cartão de pino nem escolha na tela: o Escape e o lugar do cartão ficam livres para os outros. */
  const semPinoNaTela = openPin === null && pinChoice.length === 0 && shownPin === null
  const openClue = openClueId === null ? null : (state.clues ?? []).find((clue) => clue.id === openClueId) ?? null
  // Estável pelo mesmo motivo dos outros cartões: o Escape e o "tocar fora" religam quando `onClose` muda.
  const closeClue = useCallback(() => {
    setOpenClueId(null)
    connection.resetClueShare()
  }, [connection])
  const closeShownClue = useCallback(() => connection.dismissShownClue(), [connection])
  const closeMark = useCallback(() => setOpenMarkId(null), [])
  const askCluePeers = useCallback(() => connection.askCluePeers(), [connection])
  const closeWaitEnded = useCallback(() => connection.dismissWaitEnded(), [connection])
  // Caminho da régua: medida nova (ou nenhuma) — a lista de colegas e o "mostrado a…" eram da anterior.
  const settleMeasure = useCallback(
    (points: RegionPoint[] | null) => {
      setMeasuredRoute(points)
      connection.resetRouteShare()
    },
    [connection],
  )
  // COMPARTILHAR COM O MESTRE (B6): a medida ao vivo vai ao host (que a repassa só ao mestre) com o interruptor ligado.
  const medidaMudou = useCallback(
    (medida: MedidaCompartilhada | null) => {
      medidaAtual.current = medida
      if (compartilhar) connection.compartilharMedida(medida)
    },
    [connection, compartilhar],
  )
  const trocarCompartilhar = useCallback(
    (ligado: boolean) => {
      setCompartilhar(ligado)
      gravarCompartilharComMestre(ligado)
      // Desligou: a marca some do mestre na hora. Religou: a medida que está na tela vai já.
      connection.compartilharMedida(ligado ? medidaAtual.current : null)
    },
    [connection],
  )
  const askRoutePeers = useCallback(() => connection.askRoutePeers(), [connection])
  const dismissSharedRoute = useCallback(() => connection.dismissSharedRoute(), [connection])
  // CHAT: a aba "Chat" do Painel.
  const sendChat = useCallback(
    (channel: ChatChannel, text: string, mentions: readonly string[]) => connection.sendChat(channel, text, mentions),
    [connection],
  )
  const readChat = useCallback((channel: ChatChannel) => connection.markChatRead(channel), [connection])
  /** Painel e barra do jogador: a câmera lê, na hora, o que eles cobrem do mapa. */
  const panelRef = useRef<HTMLElement | null>(null)
  const barRef = useRef<HTMLDivElement | null>(null)
  const mapObstacles = useCallback(() => coverBounds(panelRef.current, barRef.current), [])
  // Trocou a cena ou saiu do jogo desde o toque longo: o ponto do menu é de
  // outro mapa, e o menu fecha em vez de pedir no lugar errado.
  const openPointMenu = pointMenu !== null && pointMenu.sceneEpoch === state.sceneEpoch ? pointMenu : null
  // AURA DA FICHA: o menu só vale na cena em que abriu, e enquanto a ficha é dele e tem aura (o mestre pode tirar com o menu aberto).
  const menuDaFichaAberto = menuDaFicha !== null && menuDaFicha.sceneEpoch === state.sceneEpoch && (state.ownTokens ?? []).includes(menuDaFicha.tokenId) ? menuDaFicha : null
  const auraDoMenu = menuDaFichaAberto === null ? null : auraQueOJogadorLiga(state.map?.tokens.find((t) => t.id === menuDaFichaAberto.tokenId))

  // Queda com volta automática: a tela de baixo fica (esmaecida), o véu por cima.
  // O véu cobre o Painel: o "Guardar meu caderno" do fim de sessão vem nele.
  const reconnecting = state.reconnecting && (
    <ReconnectingOverlay
      info={state.reconnecting}
      onRetry={() => connection.retryNow()}
      onDownloadNotebook={hasNotebookContent(state) ? downloadNotebook : undefined}
    />
  )
  const closeArrival = useCallback(() => connection.dismissArrival(), [connection])

  // VOLTO JÁ: fora da mesa, a tela é só o aviso e o "Voltar" — o mapa não fica
  // aberto no celular largado. Expulsão e sala encerrada passam na frente.
  if (state.away === true && (state.status === 'playing' || state.status === 'waiting')) {
    return <AwayScreen onBack={() => connection.setAway(false)} />
  }

  if (state.status === 'playing' && state.map && state.vision) {
    const actionNotice = latestActionNotice(state.doorNotice, state.moveNotice)
    // O aviso mais novo é o do movimento (o `id` dos dois sai do mesmo contador).
    const moveNoticeShown = actionNotice !== null && state.moveNotice?.id === actionNotice.id
    // ANDAR ATÉ AQUI e CLICAR PARA ANDAR: quem anda é a última ficha dele que ele
    // arrastou nesta cena (o NPC emprestado, se foi ele), senão a primeira. Sem
    // nenhuma, não há quem ande, e o menu do toque longo vem sem o item.
    const playingMap = state.map
    const fichasDele = ownTokens.flatMap((id) => playingMap.tokens.filter((t) => t.id === id))
    const walkerId = (fichasDele.find((t) => t.id === ultimaFichaArrastada.current) ?? fichasDele.at(0))?.id ?? null
    // CHAT: só de quem joga com ficha; sem ela, a aba nem aparece.
    const chatLog = chatOf(state)
    // Cartão de pista na tela: o Escape é dele, e um toque não pode fechar também o recado.
    const clueCardOpen = openClue !== null || (state.shownClue !== undefined && semPinoNaTela)
    // Cartão do pino (ou a escolha entre pinos) ou da ficha aberto: o Escape é dele, e não fecha junto os cartões de baixo.
    const noCardOnTop = semPinoNaTela && openToken === null
    // Resposta do mestre com texto: vira cartão, no lugar do aviso curto.
    const actionReply = state.tokenAction === undefined ? null : tokenActionReply(state.tokenAction)
    // Outro andar: a memória dele de lá, sem visão, sem ficha e sem toque que peça algo ao mestre.
    const otherFloor = floorTab === null ? null : floorShown(state.andares, floorTab)
    return (
      <PlayerErrorBoundary onReconnect={() => connection.reconnect()}>
        {/* BATALHA F2 (S8): o invólucro que treme. Absoluto e sem z-index: não muda a pilha nem o bloco das peças fixas do mapa. */}
        <div ref={mapaQueTreme} className="pp-mapa-tremor">
        {otherFloor !== null ? (
          <PlayerView
            map={otherFloor.map}
            vision={NO_VISION}
            explored={otherFloor.explored}
            concealed={otherFloor.concealed}
            ownTokens={NO_TOKENS}
            settings={settings}
            focusTokenId={null}
            focusSeq={focus.seq}
            onMove={IGNORE_MOVE}
            measureArmed={measureArmed}
            // A chegada é a do mapa AO VIVO: olhar a memória de outro andar não é chegar (sem véu).
            arrivalKey={state.map.id}
            onAcaoNoOlhar={onAcaoNoOlhar}
          />
        ) : (
          <>
          {/* TERRENO ALTO: o piso de baixo, só desenho, borrado e escurecido pela altura, por trás da tela dele (DOM antes = embaixo). */}
          {vistaDeBaixo !== undefined && filtroDaAltura !== null && (
            <PlayerView
              map={vistaDeBaixo.map}
              vision={vistaDeBaixo.vision}
              concealed={vistaDeBaixo.concealed}
              ownTokens={NO_TOKENS}
              // TEMA DO AMBIENTE: o piso de baixo na tinta dele quando é outra (o host manda); senão, a do piso de cima.
              luz={vistaDeBaixo.luz ?? state.luz}
              settings={settings}
              focusTokenId={null}
              focusSeq={0}
              onMove={IGNORE_MOVE}
              arrivalKey={state.map.id}
              vistaDeBaixo={{ filtro: filtroDaAltura }}
              espelhoDaCamera={espelhoDaCamera}
            />
          )}
          <PlayerView
            map={state.map}
            vision={visaoNaTela ?? state.vision}
            explored={state.explored}
            concealed={state.concealed}
            peek={state.peek}
            glimpses={state.glimpses}
            hazards={state.hazards}
            gatilhos={state.gatilhos}
            porAtravessar={state.porAtravessar}
            // QUEDA DO ALCANCE (peça D das sombras): o andar de memória acima fica sem (não há visão lá).
            olhares={state.olhares}
            // CEGUEIRA: onde está quem a ficha cega dele sente (só a posição).
            ondas={state.ondas}
            ownTokens={ownTokens}
            // A tinta do período da cena dele (Luz L4b); o andar de memória acima fica sem.
            luz={state.luz}
            // MODO BATALHA (B5): a grade de batalha só no andar da cena dele.
            batalha={state.batalha === true}
            // L7 (MUR): a Muralha de pé que o host mandou, para a prévia do passo contar como ele.
            muralhas={state.batalhaEstado?.muralhas}
            armadilhas={state.batalhaEstado?.armadilhas}
            // MODO BATALHA (B6): o caminho andado (o dele numerado, o dos colegas à vista).
            caminhos={state.caminhos}
            // BATALHA F1 (S4): a ficha da vez que ele vê ganha o anel com o pulso de chegada.
            // BATALHA DBT: sem batalha One Piece na cena, a vez do recorte DBT (só ficha que a tela dele tem).
            // CAMPO DE BATALHA: no contra-ataque o anel cheio vai em quem contra-ataca (a vez dele espera, tracejada).
            vezTokenId={campoDaBatalha.quemAge ?? vezTokenIdDoJogador(state.batalhaEstado) ?? vistaDBT?.vez ?? null}
            campo={campoDaBatalha}
            alcanceDaVez={alcanceDaVez}
            // BATALHA F3 (fatia J): o Judge do `batalha.estado` e o gesto da fila (o desfazer do mestre ergue a carta).
            judge={state.batalhaEstado?.judge ?? vistaDBT?.judge ?? null}
            gestoDoJudge={ultimoGestoDoJudge(state.batalhaEfeitos)}
            // BATALHA F3 (fatia T): a forma no lugar da foto e os selos acima do disco.
            fotoDaForma={fotoDaForma}
            selosNasFichas={selosNasFichas}
            waitingTokens={waitingTokens}
            settings={settings}
            focusTokenId={focus.tokenId}
            focusSeq={focus.seq}
            focusAnimate={focus.animate}
            focusSnap={focus.snap}
            arrivalKey={state.map.id}
            onMove={(id, x, y) => {
              ultimaFichaArrastada.current = id
              connection.requestMove(id, x, y)
            }}
            onFloorClick={(x, y) => {
              // O clique que só fechou o menu do toque longo não anda.
              if (cliqueFechouMenu.current) return
              if (walkerId !== null && isPointInsideMap(playingMap, x, y)) connection.walkTo(walkerId, x, y)
            }}
            destinoDaCaminhada={state.caminhada?.destino ?? null}
            signals={state.signals ?? NO_SIGNALS}
            laser={state.laser}
            signalArmed={signalArmed}
            onSignal={(x, y) => {
              connection.sendSignal(x, y)
              // Modo de um toque: sinalizou, desliga.
              setSignalArmed(false)
            }}
            onLongPress={(x, y, screenX, screenY) => {
              // O mestre vê o ponto já no gesto (e o jogador, o eco). Os colegas
              // só se ele escolher Sinalizar: o "Chamar o mestre aqui" fica discreto.
              connection.sendSignal(x, y, 'master')
              // A câmera arrasta além da borda: fora do mapa não há o que procurar.
              if (map !== undefined && isPointInsideMap(map, x, y)) setPointMenu({ x, y, screenX, screenY, sceneEpoch: state.sceneEpoch, tokenId: walkerId })
            }}
            onMapPointerDown={() => {
              cliqueFechouMenu.current = pointMenu !== null
              closePointMenu()
            }}
            onMenuDaFicha={(tokenId, screenX, screenY) => {
              // Um menu por vez: o do ponto fecha.
              closePointMenu()
              setMenuDaFicha({ tokenId, screenX, screenY, sceneEpoch: state.sceneEpoch })
            }}
            destinations={state.destinations ?? NO_DESTINATIONS}
            destinationArmed={destinationArmed}
            onDestination={(x, y) => {
              connection.markDestination(x, y)
              // Modo de um toque, como o Sinalizar: marcou, desliga.
              setDestinationArmed(false)
            }}
            measureArmed={measureArmed}
            onMeasureSettle={settleMeasure}
            ferramenta={state.batalha === true ? ferramenta : 'regua'}
            onMedidaMudou={medidaMudou}
            sharedRoute={state.sharedRoute}
            laserArmed={laserArmed}
            ownLaserColor={ownLaserColor}
            onLaserMove={(x, y) => connection.laserMove(x, y)}
            onLaserEnd={() => connection.laserOff()}
            playerLasers={state.playerLasers ?? NO_PLAYER_LASERS}
            onDoorToggle={(wallId) => connection.toggleDoor(wallId)}
            onPinOpen={openPinCard}
            onTokenOpen={openTokenCard}
            onItemNoChaoOpen={openItemNoChao}
            onObjetoAbrir={(propId) => connection.abrirObjeto(propId)}
            onPinsChoose={openPinChoice}
            onRoomOpen={(regionId) => connection.openRoomText(regionId)}
            onMarkOpen={setOpenMarkId}
            onPapelTocar={tocarPapel}
            focusObstacles={mapObstacles}
            personalNotes={sceneNotes}
            onNoteLongPress={removeNote}
            noteArmed={noteArmed}
            onNotePlace={(x, y) => {
              // Modo de um toque, como o Marcar destino: marcou o ponto, desliga e pede o texto. Nada vai ao mestre.
              setNoteArmed(false)
              setNoteDraft({ mapId: playingMap.id, x, y })
            }}
            focusPoint={pointFocus}
            zoomStep={zoomStep}
            onZoomLimitsChange={setZoomLimits}
            onAcaoNoOlhar={onAcaoNoOlhar}
            // BATALHA F2 (S4): a posição das fichas para os efeitos e a mira; com a mira aberta, tocar na ficha a escolhe.
            onFichaNaTela={(consulta) => {
              consultaDaFicha.current = consulta
            }}
            aoEscolherFicha={mirandoNaBatalha && (state.batalhaEstado !== undefined || vistaDBT !== undefined) ? escolherNoMapa : undefined}
            // TERRENO ALTO: com a vista do piso de baixo por trás, o fundo desta tela some e a câmera é publicada para ela.
            fundoTransparente={vistaDeBaixo !== undefined}
            espelhoDaCamera={espelhoDaCamera}
            fichasDeCima={fichasDeCima}
          />
          </>
        )}
        </div>
        {/*
          BATALHA F2 (S3): efeitos sobre o mapa (com o tremor do invólucro),
          o menu da vez, o botão e a caixa REAÇÃO e a escolha de armas. Só
          com a batalha ligada na cena dele.
        */}
        {state.batalhaEstado !== undefined && otherFloor === null && (
          <BatalhaDoJogador
            estado={state.batalhaEstado}
            efeitos={state.batalhaEfeitos}
            meus={meusNaBatalha}
            aliados={aliadosNaBatalha}
            fichas={state.map.tokens}
            sistema={state.sistemaDeRpg ?? null}
            conexao={{
              agir: (vez, pedido) => connection.agirNaBatalha(vez, pedido),
              reagir: (pedido) => connection.reagirNaBatalha(pedido),
              escolherArmas: (personagemId, armas) => connection.escolherArmasNaBatalha(personagemId, armas),
              passarVez: (cartaId, rodada) => connection.passarVezNaBatalha(cartaId, rodada),
              zerarCarga: (personagemId) => connection.zerarCargaNaBatalha(personagemId),
              passiva: (pedido) => connection.passivaNaBatalha(pedido),
              evoluir: (pedido) => connection.evoluirNaBatalha(pedido),
              invocar: (pedido) => connection.invocarNaBatalha(pedido),
              agirComInvocado: (vez, tokenId, pedido) => connection.agirComInvocadoNaBatalha(vez, tokenId, pedido),
              marcar: (pedido) => connection.marcarNaBatalha(pedido),
              ajuda: (pedido) => connection.ajudaNaBatalha(pedido),
              mirar: (msg) => connection.mirarNaBatalha(msg),
            }}
            tamanhoDaCasa={state.map.grid}
            mapa={state.map}
            mirasDaMesa={state.mirasDaMesa}
            consulta={consultaEstavel}
            alvoDoMapa={alvoDoMapa}
            onMirando={setMirandoNaBatalha}
            onTremor={() => tremer(mapaQueTreme.current)}
            recusa={state.recusaDaBatalha}
            onEquiparArma={(tokenId, vagaId, equipado) => connection.pedirNaMochila({ type: 'mochila.equipar', tokenId, vagaId, equipado })}
          />
        )}
        {/*
          BATALHA DBT: o menu da vez, as respostas que esperam por ele e a
          caixa de reação da batalha Dragon Ball, só com o recorte DBT da cena
          dele (a cena nunca está nas duas batalhas). A mira é a mesma do mapa.
          Os efeitos (golpe, dano, Ki, forma) cobrem a janela, por baixo do menu.
        */}
        {vistaDBT !== undefined && otherFloor === null && (
          <>
            <EfeitosDoJogadorDBT vista={vistaDBT} efeitos={state.batalhaDBTEfeitos} consulta={consultaEstavel} />
            <BatalhaDoJogadorDBT
              vista={vistaDBT}
              enviar={enviarNaBatalhaDBT}
              recusa={recusaDaBatalhaDBT}
              mira={{ ligada: mirandoNaBatalha, onLigar: setMirandoNaBatalha, alvo: alvoDoMapa }}
              tecnicaDoPersonagem={tecnicaDoPersonagemDBT}
            />
          </>
        )}
        <PlayerPanel
          panelRef={panelRef}
          barRef={barRef}
          characters={characters}
          characterColor={OWN_TOKEN_CSS}
          settings={settings}
          onSettingsChange={changeSettings}
          onFocusToken={focusToken}
          onFocusPoint={(point) => focusOnPoint(point.x, point.y)}
          pins={state.map.pins ?? NO_PINS}
          places={state.places ?? NO_PLACES}
          currentPlace={state.place}
          placeNames={placeNames}
          onRenamePlace={renamePlace}
          signalArmed={signalArmed}
          onToggleSignal={() => {
            // Sinalizar, Medir e Laser disputam o mesmo toque no mapa: ligar um desliga os outros.
            setSignalArmed((armed) => !armed)
            setMeasureArmed(false)
            setLaserArmed(false)
            setDestinationArmed(false)
            setNoteArmed(false)
          }}
          batalha={state.batalha === true}
          andou={blocosQueEleAndou(state.caminhos)}
          ferramenta={ferramenta}
          onFerramenta={setFerramenta}
          compartilharComMestre={{ ligado: compartilhar, onChange: trocarCompartilhar }}
          measureArmed={measureArmed}
          onToggleMeasure={() => {
            setMeasureArmed((armed) => !armed)
            setSignalArmed(false)
            setLaserArmed(false)
            setDestinationArmed(false)
            setNoteArmed(false)
          }}
          laserArmed={laserArmed}
          onToggleLaser={() => {
            setLaserArmed((armed) => !armed)
            setSignalArmed(false)
            setMeasureArmed(false)
            setDestinationArmed(false)
            setNoteArmed(false)
          }}
          destinationArmed={destinationArmed}
          onToggleDestination={() => {
            setDestinationArmed((armed) => !armed)
            setSignalArmed(false)
            setMeasureArmed(false)
            setLaserArmed(false)
            setNoteArmed(false)
          }}
          party={state.party}
          noteArmed={noteArmed}
          onToggleNote={() => {
            setNoteArmed((armed) => !armed)
            setSignalArmed(false)
            setMeasureArmed(false)
            setLaserArmed(false)
            setDestinationArmed(false)
          }}
          personalNotes={personalNotes}
          currentMapId={sceneMapId}
          placeOfMap={placeOfMap}
          onFocusNote={(noteId) => {
            const note = sceneNotes.find((n) => n.id === noteId)
            if (note !== undefined) focusOnPoint(note.x, note.y)
          }}
          onRemoveNote={removeNote}
          hasDestination={(state.destinations ?? NO_DESTINATIONS).some((mark) => mark.mine)}
          onClearDestination={() => connection.clearDestination()}
          onRenameToken={(tokenId, name) => connection.setOwnTokenName(tokenId, name)}
          onChangeTokenPhoto={async (tokenId, file) => {
            // A foto é reduzida AQUI, antes de sair da máquina do jogador: é
            // quem escolhe que paga o custo, e o que viaja já cabe no teto.
            // A FOTO SEGUE A FICHA (achado 13): o retrato da ficha ligada vence a foto do token no mapa, então
            // o HOST põe a foto também no retrato (`fichaComAFoto`, net/hostSession.ts), inclusive com a pasta no Lobby.
            connection.setOwnTokenPhoto(tokenId, await buildTokenPhotoData(file))
          }}
          hide={{ hidden: ownHidden, waiting: state.hide?.phase === 'waiting', onRequest: (tokenId) => connection.requestHide(tokenId) }}
          clues={state.clues ?? NO_CLUES}
          colecoes={state.colecoes}
          onOpenClue={(clueId) => {
            // Outra pista aberta: a lista de colegas e o resultado eram dela.
            connection.resetClueShare()
            setOpenClueId(clueId)
          }}
          backpack={{
            ...backpack,
            onGive: (itemId, toTokenId) => void connection.giveItem(itemId, toTokenId),
            onPay: (toTokenId, moedas) => void connection.giveCoins(toTokenId, moedas),
            onAcender: (tokenId, itemId, acesa) => void connection.acenderItem(tokenId, itemId, acesa),
            // O "Ver" do Comigo lê o texto do item na MESMA memória do inventário.
            itemTexts,
          }}
          chat={
            chatLog === undefined
              ? undefined
              : { log: chatLog, unread: state.chatUnread, status: state.chatSend, selfName: state.selfName, faces: chatFaces, onSend: sendChat, onRead: readChat }
          }
          onRollDice={(request) => connection.rollDice(request)}
          diceRolls={state.diceRolls ?? NO_DICE_ROLLS}
          elsewhere={state.elsewhere}
          // A câmera da cena nova é a da chegada (`PlayerView`, mapa novo): a mesma da viagem.
          onSwitchView={(tokenId) => connection.switchView(tokenId)}
          mapShare={{
            peers: state.mapPeers,
            result: state.mapShare,
            onAskPeers: () => connection.askMapPeers(),
            onShare: (name) => connection.shareMap(name),
            onClose: () => connection.resetMapShare(),
          }}
          markForm={{
            result: state.markPlace,
            onPlace: (intent) => connection.placeMark(intent),
            onClose: () => connection.resetMarkPlace(),
          }}
          onStepAway={() => {
            if (!connection.setAway(true)) return
            // Quem saiu não deixa um modo de toque armado para a volta.
            setSignalArmed(false)
            setMeasureArmed(false)
            setLaserArmed(false)
          }}
          onSignOut={onSignOut}
          onDownloadNotebook={downloadNotebook}
          onOpenInventory={canOpenInventory ? (byKeyboard) => setInventory({ instant: byKeyboard }) : undefined}
          onOpenFicha={servePersonagens ? (byKeyboard) => setFicha({ instant: byKeyboard }) : undefined}
          documentos={servePersonagens ? { novos: novosDocumentos, aberto: gavetaDeDocumentos !== null, onAbrir: alternarGavetaDeDocumentos } : undefined}
          barraDaBatalha={state.batalhaEstado !== undefined || vistaDBT !== undefined}
        />
        {/*
          BATALHA F1: a faixa da ordem dos turnos, no alto e no meio, entre o
          painel e o canto da direita (player.css). Só com a batalha ligada na
          cena dele; o recorte (vez, cartas, registro, regras) é do host.
        */}
        {state.batalhaEstado !== undefined && (
          <FaixaDoJogador
            className="pp-batalha-faixa"
            estado={state.batalhaEstado}
            meus={state.personagens?.personagens}
            aliados={state.aliados}
            fichas={state.map.tokens}
            sistema={state.sistemaDeRpg ?? null}
            onDesfazer={(linhaId) => connection.desfazerNaBatalha(linhaId)}
            onAbrirMinhaFicha={servePersonagens ? () => setFicha({ instant: false }) : undefined}
            onMeDarDano={(tokenId, valor) => connection.darDanoEmMim(tokenId, valor)}
            onZerarMinhaCarga={(personagemId) => connection.zerarCargaNaBatalha(personagemId)}
            onPassiva={(pedido) => connection.passivaNaBatalha(pedido)}
            onAjustar={(pedido) => connection.ajustarNaBatalha(pedido)}
            onCarregar={(tokenId, cartaoId) => connection.ganharContadorNaBatalha(tokenId, cartaoId)}
          />
        )}
        {/* COMPANION: "Quem vai com a Aira?" enquanto o host diz que a escolha espera este jogador. */}
        {state.batalhaEstado?.companions?.[0] !== undefined && (
          <EscolhaDosCompanions
            key={state.batalhaEstado.companions[0].donoPersonagemId}
            donoNome={state.batalhaEstado.companions[0].donoNome}
            grupos={state.batalhaEstado.companions[0].grupos}
            quem="jogador"
            onEntrar={(escolhidos) => {
              const escolha = state.batalhaEstado?.companions?.[0]
              if (escolha !== undefined) connection.escolherCompanionsNaBatalha(escolha.donoPersonagemId, escolhidos)
            }}
          />
        )}
        {/*
          BATALHA DBT: a faixa da ordem Dragon Ball no mesmo lugar, com PV e Ki só dele e dos aliados.
          A recusa do host aparece num lugar só: no menu da batalha quando ele está na tela; olhando
          outro andar (sem o menu), aqui na faixa.
        */}
        {vistaDBT !== undefined && (
          <FaixaDoJogadorDBT
            className="pp-batalha-faixa"
            vista={vistaDBT}
            enviar={enviarNaBatalhaDBT}
            meus={state.personagens?.personagens}
            aliados={state.batalhaDBTAliados}
            fichas={state.map.tokens}
            sistema={state.sistemaDeRpg ?? null}
            recusa={otherFloor === null ? null : recusaDaBatalhaDBT}
          />
        )}
        {/*
          CANTO DA DIREITA: abas de andar, "Onde estou" (a cena e a sala, num
          selo só), o selo de estado e, no pé, as rolagens, numa coluna só
          que desce do alto até logo acima do alto-falante. Antes cada um se
          prendia sozinho e um cobria o outro. Na coluna, quem cede lugar são
          as rolagens (player.css). Depois do painel no DOM: o Tab
          segue a leitura (painel no alto à esquerda, esta coluna à direita,
          zoom embaixo à direita).
        */}
        <div className="pp-canto">
          {state.andares && <PlayerFloorTabs andares={state.andares} selected={floorTab ?? state.andares.atual} onSelect={setFloorTab} />}
          <PlayerWhereAmI sceneName={state.sceneName} where={where} showTokenName={ownTokens.length > 1} onFocus={focusToken} />
          {/*
            SELO DE ESTADO: "Tela acesa". Só informa. No notebook fica no fim
            desta coluna; no celular, no canto de baixo à esquerda (player.css).
            `data-periodo`: o período da cena dele (Dia/Tarde/Noite, ausente =
            dia), sem texto na tela — a tinta do período é da L4b; o selo da
            hora saiu com o relógio de campanha (Luz L1).
          */}
          <div className="pp-estado" data-periodo={state.luz?.periodo ?? PERIODO_PADRAO}>
            <PlayerScreenAwake active={screenAwake} />
          </div>
          {/*
            DADO ROLADO NA SALA: as últimas rolagens da mesa, no pé da coluna,
            logo acima do alto-falante. A caixa em volta ocupa o que sobra da
            coluna e diz à lista quantas rolagens cabem inteiras (player.css).
            Não é controle: fora da ordem do Tab. Cada rolagem sai sozinha
            depois de uns segundos, com o clique ou com o Escape (`RolagensDoCanto`).
          */}
          <RolagensDoCanto rolls={state.diceRolls ?? NO_DICE_ROLLS} />
        </div>
        <PlayerZoomControls canZoomIn={zoomLimits.canZoomIn} canZoomOut={zoomLimits.canZoomOut} onZoom={requestZoomStep} />
        {/* SOM DA MESA: volume e mudo dos sons de clima, na pilha do canto (`.pp-som`); logo depois do zoom na ordem do Tab. */}
        <ControleDeSom variante="flutuante" className="pp-som" />
        {/*
          AÇÕES DO LUGAR: o que a ficha pode fazer onde está — espiar e trancar
          a porta em que encosta, subir ou descer a escada. Uma coluna só (no
          notebook e no celular em pé, à esquerda, na altura do som; deitado,
          embaixo da barra), em vez de três botões presos cada um num canto: a
          escada morava no lugar da mão do "Chamar o mestre" e sumia atrás dela.
        */}
        <div className="pp-lugar">
          <PeekDoorButton map={state.map} ownTokens={ownTokens} onPeek={(wallId) => connection.peekDoor(wallId)} />
          {/* FECHADURAS: "Tentar abrir" a porta trancada com fechadura em que a ficha encosta, e a moldura do minigame. */}
          <FechaduraDoJogador
            map={state.map}
            ownTokens={ownTokens}
            resposta={state.fechaduraResposta}
            onJogar={(wallId, tokenId, jogada) => connection.jogarNaFechadura(wallId, tokenId, jogada)}
            onSair={(wallId) => connection.sairDaFechadura(wallId)}
            fichaDoToken={fichaDoToken}
            atributosDoSistema={sistemaDoJogador?.atributos ?? SEM_ATRIBUTOS}
          />
          {/* Com cartão aberto por cima, o botão sai: um toque nele não pode fechar o cartão e trancar junto. */}
          {noCardOnTop && (
            <PlayerFerrolho
              acao={acaoFerrolho}
              revisao={`${state.rev}|${state.doorNotice?.id ?? ''}`}
              onAct={(wallId, on) => connection.barDoor(wallId, on)}
            />
          )}
          {/* PISOS NA MESMA CENA: só com a ficha dele encostada numa escada que liga pisos, e fora das travas do passo. */}
          <PlayerEscada
            map={state.map}
            ownTokens={ownTokens}
            paused={state.paused === true}
            onTrocar={(tokenId, stairId) => connection.changeFloor(tokenId, stairId)}
          />
          {/* VEÍCULO: "Subir" com a ficha encostada num veículo que ele vê; a bordo, o rótulo e o "Descer". */}
          <PlayerVeiculo
            map={state.map}
            ownTokens={ownTokens}
            paused={state.paused === true}
            aviso={state.moveNotice?.id}
            onSubir={(tokenId, vehicleId) => connection.boardVehicle(tokenId, vehicleId)}
            onDescer={(tokenId) => connection.leaveVehicle(tokenId)}
          />
          {/* DOCUMENTOS: "Ler “Título”" com a ficha dele encostada num papel do recorte; com cartão aberto por cima, sai (como o ferrolho). */}
          {noCardOnTop && papelAoAlcance !== null && (
            <BotaoLerPapel
              titulo={papelAoAlcance.papel.titulo}
              onLer={(byKeyboard, de) => lerPapel(papelAoAlcance.papel.id, papelAoAlcance.tokenId, de, byKeyboard)}
            />
          )}
        </div>
        {noteDraft && (
          <PersonalNoteDraft
            onSave={(text) => {
              const { mapId, x, y } = noteDraft
              changePersonalNotes((notes) => addPersonalNote(notes, { id: newPersonalNoteId(), mapId, x, y, text }))
              setNoteDraft(null)
            }}
            onCancel={cancelNoteDraft}
          />
        )}
        {/* O pino pode sumir do recorte enquanto o cartão está aberto (o token
            andou, o mestre escondeu): sem pino no mapa novo, o cartão fecha
            sozinho em vez de mostrar um texto que o jogador não pode mais ver. */}
        {/* "Mostrar agora a…": o mestre abriu este cartão aqui. Só lê — chega
            sem posição (`PinCard`), então não oferece passar, pegar nem
            comprar; `key` no id remonta a cada envio (e o foco vai de novo ao
            "Fechar"). Fica no lugar do cartão do pino, da escolha e da ficha. */}
        {shownPin && <PlayerPinCard key={`mostrado-${shownPin.id}`} pin={shownPin.pin} stairs={NO_STAIRS} onClose={closeShownPin} />}
        {/* DOIS PINOS NO MESMO PONTO: a escolha sai do recorte, a mesma fonte que desenha. */}
        {!shownPin && openPin === null && pinChoice.length > 0 && (
          <PlayerPinChooser pins={pinChoice} stairs={state.map.stairs} onChoose={choosePin} onClose={closePinChoice} />
        )}
        {!shownPin && itemAberto !== null && (
          <PlayerItemCard
            key={itemAberto.id}
            item={itemAberto.item}
            textoDoPino={itemAberto.forma === 'pino' ? itemAberto.pin.description : undefined}
            onClose={closeItemCard}
            longe={itemAbertoLonge}
            takeWaiting={state.item?.phase === 'sent' && !state.item.direct}
            onTake={() => {
              // Mesma regra do "Pegar" do pino: enviado, o cartão sai e a espera fica no aviso.
              if (connection.takePin(itemAberto.id)) closeItemCard()
            }}
          />
        )}
        {!shownPin && openPin && itemAberto === null && (
          <PlayerPinCard
            pin={openPin}
            stairs={state.map.stairs}
            onClose={closePinPeloCartao}
            onRead={(pinId) => connection.markPinRead(pinId)}
            onVerAnimacao={
              openPin.kind === 'exclamacao' && openPin.cenario && isPlayerSafePinImage(openPin.image)
                ? () => {
                    // Sem `pinId`: rever a animação não é ler de novo (fechar não avisa o host).
                    const dados = revelacaoDoPino(openPin)
                    if (dados !== null) abrirRevelacao(dados)
                  }
                : undefined
            }
            travelWaiting={state.travel?.phase === 'waiting'}
            watching={(state.passageWatch ?? []).includes(openPin.id)}
            onWatch={(on) => connection.watchPassage(openPin.id, on)}
            longe={openPinFar}
            congelado={openPinCongelado}
            aBordo={openPinABordo}
            travelers={pinTravelers}
            onRequestTravel={(exitId, tokenIds) => {
              // Pedido enviado, o cartão sai: a espera fica no aviso de baixo,
              // e o mapa volta inteiro à vista enquanto o mestre decide.
              if (connection.requestTravel(openPin.id, exitId, tokenIds)) setOpenPinId(null)
            }}
            takeWaiting={state.item?.phase === 'sent' && !state.item.direct}
            onTakeItem={() => {
              // Mesma regra do pedido de passagem: enviado, o cartão sai e a espera fica no aviso.
              if (connection.takePin(openPin.id)) setOpenPinId(null)
            }}
            // CABINE DE TRANSPORTE: o cartão fica aberto — ele diz que a cabine foi chamada.
            onChamarCabine={() => connection.callCabine(openPin.id)}
            onPullLever={() => {
              // Puxou, o cartão sai: o mapa volta inteiro à vista para o jogador ver a porta mexer.
              if (connection.pullLever(openPin.id)) setOpenPinId(null)
            }}
            // FECHADURA COM SEGREDO: o cartão fica aberto; a resposta do host aparece nele.
            onTryLock={(tentativa) => connection.answerLock(openPin.id, tentativa)}
            lockPhase={state.lockAnswer?.pinId === openPin.id ? state.lockAnswer.phase : undefined}
            // LOJA COM PREÇOS: o cartão fica aberto — quem compra continua olhando a banca, e o pedido aparece nela.
            onBuy={(itemId) => connection.buy(openPin.id, itemId)}
            compra={state.compra?.pinId === openPin.id ? state.compra : undefined}
            peekWaiting={state.pinPeek?.phase === 'waiting'}
            onPeek={() => {
              // ESPIAR: o cartão sai para o quadro do outro lado tomar o lugar
              // dele; a recusa, se vier, aparece no aviso de baixo.
              if (connection.peek(openPin.id)) setOpenPinId(null)
            }}
            // O cartão fica aberto: a barra aparece (ou some) nele quando o recorte novo chega.
            onBarrar={alcancaPinoAberto ? (on) => connection.barPin(openPin.id, on) : undefined}
            // PESCA "Jogador toca no pino": pedido enviado, o cartão sai; o convite volta e abre a tela da pesca.
            onPescar={() => {
              if (connection.pedirPesca(openPin.id)) setOpenPinId(null)
            }}
            // TIRO "Jogador toca no pino": o mesmo caminho; o convite volta e abre a barraca.
            onAtirar={() => {
              if (connection.pedirTiro(openPin.id)) setOpenPinId(null)
            }}
            // FOGO "Apagar o fogo": o mesmo caminho; o convite volta (sozinho) e abre a tela do fogo.
            onApagarFogo={() => {
              if (connection.pedirFogo(openPin.id)) setOpenPinId(null)
            }}
            // BOLHA "Apagar com bolhas": o mesmo caminho; o convite volta (sozinho) e abre a tela da bolha.
            onApagarComBolhas={() => {
              if (connection.pedirBolha(openPin.id)) setOpenPinId(null)
            }}
            // ALAVANCA "Girar a alavanca": o mesmo caminho; o convite volta (sozinho) e abre a tela da alavanca.
            onGirarAlavanca={() => {
              if (connection.pedirAlavanca(openPin.id)) setOpenPinId(null)
            }}
            // PUZZLE "Examinar": pedido enviado, o cartão sai; a vista volta e abre a tela do puzzle.
            onExaminar={() => examinarPuzzle(openPin.id)}
          />
        )}
        {/* ESPIAR PELA PASSAGEM: o recorte do outro lado, por alguns segundos. Nunca entra no mapa. */}
        {state.pinPeek?.phase === 'showing' && (
          <PlayerPeek
            key={state.pinPeek.id}
            view={state.pinPeek.view}
            durationMs={state.pinPeek.durationMs}
            onClose={closePeek}
            floorColor={state.map.floorStyle.fillColor}
          />
        )}
        {state.pinPeek?.phase === 'rejected' && (
          <p key={state.pinPeek.id} className="pp-notice" role="status" aria-live="polite">
            {state.pinPeek.reason === 'too_soon'
              ? 'Espere um instante para espiar de novo.'
              : state.pinPeek.reason === 'failed'
                ? 'Não deu para ver o outro lado. Tente de novo.'
                : 'Não dá para espiar daqui. Encoste a ficha na passagem.'}
          </p>
        )}
        {/* AGIR SOBRE UMA FICHA: o cartão da ficha alheia. Enviado, ele sai: a
            espera e a resposta ficam no aviso de baixo, e o mapa volta à vista. */}
        {!shownPin && openToken && map && (
          <PlayerTokenCard
            key={openToken.id}
            token={openToken}
            onClose={closeTokenCard}
            waiting={state.tokenAction?.phase === 'waiting'}
            give={withGive(giveChoiceFor(map, ownTokens, partyTokens, openToken.id), (itemId) => {
              if (connection.giveItem(itemId, openToken.id)) setOpenTokenId(null)
            })}
            onSend={(action, text) => {
              if (connection.requestTokenAction(openToken.id, action, text)) setOpenTokenId(null)
            }}
          />
        )}
        {/* DOCUMENTOS (tecla D): a lista para reler, debaixo do botão da barra. Fica aberta embaixo da leitura. */}
        {gavetaDeDocumentos !== null && servePersonagens && (
          <GavetaDeDocumentos linhas={linhasDosDocumentos} instant={gavetaDeDocumentos.instant} onLer={lerDaLista} onClose={fecharGavetaDeDocumentos} />
        )}
        {/* INVENTÁRIO (tecla I): acima dos cartões e dos avisos, abaixo do alarme e da
            reconexão. "Dar a…" e "Pagar a…" são as mesmas mensagens do "Comigo"; a
            recusa do host (`state.item`) aparece dentro dele, porque o aviso de baixo fica atrás do véu. */}
        {inventory !== null && canOpenInventory && (
          <PlayerInventory
            characters={inventoryList}
            instant={inventory.instant}
            notice={state.item}
            onClose={closeInventory}
            onGive={(itemId, toTokenId) => connection.giveItem(itemId, toTokenId)}
            onPay={(toTokenId, moedas) => connection.giveCoins(toTokenId, moedas)}
            onAcender={(tokenId, itemId, acesa) => connection.acenderItem(tokenId, itemId, acesa)}
            onPedir={(pedido) => connection.pedirNaMochila(pedido)}
            onUsar={(tokenId, vagaId, alvoTokenId) => connection.usarItemFora(tokenId, vagaId, alvoTokenId)}
            itemTexts={itemTexts}
          />
        )}
        {/* FICHA DE PERSONAGEM em tela cheia: no mesmo andar do inventário (abaixo do alarme e da reconexão). */}
        {ficha !== null && state.personagens !== undefined && (
          <PlayerFicha
            quemEditaAMecanica="dono"
            sistema={state.sistemaDeRpg}
            personagens={state.personagens.personagens}
            tokens={state.personagens.tokens}
            envio={state.envioDePersonagem}
            instant={ficha.instant}
            onCriar={(tokenId) => connection.criarPersonagem(tokenId)}
            onSalvar={(base, rascunho) => connection.salvarPersonagem(base, rascunho)}
            ajustesPendentes={state.ajustesPendentes}
            ajusteFalhou={state.ajusteFalhou === true}
            onAjustar={(personagemId, ajuste) => connection.ajustarPersonagem(personagemId, ajuste)}
            onClose={closeFicha}
            escolherImagem={escolherImagemNoAparelho}
            resumoDoLivro={state.resumoDoLivro}
            livroDeRegras={state.livroDeRegras}
            onPedirLivro={() => connection.pedirLivro()}
            inventarioDe={inventarioDoPersonagem}
            // A sala LAN não manda a mochila da ficha (`paraOFio`): a do jogador é a do boneco.
            mochilaNoBoneco
            onDarItem={(itemId, toTokenId) => void connection.giveItem(itemId, toTokenId)}
            onAcenderItem={(tokenId, itemId, acesa) => void connection.acenderItem(tokenId, itemId, acesa)}
            onUsarItem={(tokenId, vagaId, alvoTokenId) => connection.usarItemFora(tokenId, vagaId, alvoTokenId)}
            // O Recarregar do cartão da arma equipada: o mesmo pedido do inventário (o host recusa na batalha e confere o resto).
            onRecarregarArma={(tokenId, armaVagaId, balaVagaId) =>
              tokenId === undefined ? Promise.resolve(RECARGA_SEM_A_FICHA) : connection.pedirNaMochila({ type: 'mochila.recarregar', tokenId, armaVagaId, balaVagaId })
            }
            motivoDoRecarregar={state.batalhaEstado !== undefined ? RECARGA_NA_BATALHA : null}
            // Bugs de 28/11/2026: a "Arma padrão" pela tela do dono; o host confere que a arma é dele e está equipada.
            onMarcarArmaPadrao={(tokenId, vagaId, marcar) =>
              tokenId === undefined ? Promise.resolve(PADRAO_SEM_A_FICHA) : connection.pedirNaMochila({ type: 'mochila.padrao', tokenId, vagaId, marcar })
            }
          />
        )}
        {/* MINHAS PISTAS: a pista reaberta do Caderno, com "Mostrar para…".
            Some sozinha se sair do caderno (o `clues.book` da volta não a tem). */}
        {openClue && (
          <PlayerClueCard
            key={openClue.id}
            clue={openClue}
            title={openClue.title}
            onClose={closeClue}
            escapeCloses={noCardOnTop}
            share={{
              peers: state.cluePeers,
              result: state.clueShow,
              onAskPeers: askCluePeers,
              onShow: (name) => connection.showClue(openClue.id, name),
            }}
          />
        )}
        {/* O que um colega mostrou: espera a pista aberta fechar, um cartão por vez no mesmo lugar. */}
        {state.shownClue && !openClue && semPinoNaTela && (
          <PlayerClueCard
            key={state.shownClue.id}
            clue={state.shownClue.clue}
            title={`${state.shownClue.from} mostrou: ${state.shownClue.clue.title}`}
            onClose={closeShownClue}
            escapeCloses={noCardOnTop}
            arrivedUnasked
          />
        )}
        {state.lever && (
          <p key={state.lever.id} className="pp-notice" role="status" aria-live="polite">
            {leverNoticeText(state.lever.phase)}
          </p>
        )}
        {state.item && (
          <p key={state.item.id} className={state.item.phase === 'taken' ? 'pp-notice pp-notice--item' : 'pp-notice'} role="status" aria-live="polite">
            {/* A miniatura do que ele pegou, no chão ou na estrelinha (pedido de 21/11/2026); o texto continua o mesmo. */}
            {state.item.phase === 'taken' && <MiniaturaDoItem imagem={state.item.imagem} nome={state.item.nome} className="pp-notice__miniatura" />}
            {itemNoticeText(state.item)}
          </p>
        )}
        {/* LOJA: com o cartão da banca aberto, o pedido aparece nele; fechado, aqui. */}
        {state.compra && openPin?.id !== state.compra.pinId && (
          <p key={state.compra.id} className="pp-notice" role="status" aria-live="polite">
            {compraNoticeText(state.compra)}
          </p>
        )}
        {state.alarm && (
          // `key` no id: alarme novo remonta a faixa (anima, anuncia e vibra de novo).
          <PlayerAlarmBanner key={state.alarm.id} text={state.alarm.text} vibrationTarget={typeof navigator === 'undefined' ? undefined : navigator} />
        )}
        {state.arrival ? (
          // TEXTO DE CHEGADA: o mesmo cartão, no mesmo lugar do recado. Os
          // outros esperam, guardados, até este fechar.
          <PlayerNoteCard
            key={`chegada-${state.arrival.id}`}
            title={ARRIVAL_CARD_TITLE}
            text={state.arrival.text}
            onClose={closeArrival}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        ) : awayNotes.length > 0 ? (
          // ENQUANTO VOCÊ ESTEVE FORA: os recados que chegaram com ele fora do
          // ar, em ordem. O recado e o texto da Sala esperam ele fechar, um
          // cartão de cada vez no mesmo lugar.
          <PlayerNoteCard
            title={`Enquanto você esteve fora (${awayNotes.length})`}
            hint={AWAY_KEPT_HINT}
            onClose={closeAwayNotes}
            escapeCloses={noCardOnTop && !clueCardOpen}
          >
            <ol className="pp-notebook">
              {awayNotes.map((note) => (
                <li key={note.id} className="pp-notebook__item">
                  <span className="pp-notebook__meta">{formatNoteTime(note.at)} · Mestre:</span> {note.text}
                </li>
              ))}
            </ol>
          </PlayerNoteCard>
        ) : (
          state.note && (
            // `key` no id: recado novo com outro aberto remonta o cartão (e a entrada anima de novo).
            // ABALO: o mesmo cartão, com a seta e a vibração de quem está na cena da origem.
            // CORREIO: o bilhete de um colega diz de quem é e por onde veio, no lugar de "Recado do mestre".
            <PlayerNoteCard
              key={state.note.id}
              title={state.note.from !== undefined && state.note.via !== undefined ? letterTitle(state.note.from, state.note.via) : undefined}
              text={state.note.text}
              hint={NOTE_KEPT_HINT}
              onClose={closeNote}
              escapeCloses={noCardOnTop && !clueCardOpen}
              onlyYou={state.note.onlyYou === true}
              seta={state.note.seta}
              forte={state.note.forte === true}
            />
          )
        )}
        {/* AGIR SOBRE UMA FICHA: a resposta do mestre em TEXTO (o que o NPC
            responde), só a quem pediu. O mesmo cartão do recado, e a mesma
            fila: espera a chegada, os recados de fora e o recado fecharem, e o
            texto da sala espera por ela. */}
        {actionReply !== null && state.tokenAction && !state.note && !state.arrival && awayNotes.length === 0 && (
          <PlayerNoteCard
            key={state.tokenAction.id}
            title={tokenActionNoticeText(state.tokenAction)}
            text={actionReply}
            onClose={closeActionReply}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        )}
        {/* PORTA TRANCADA (caça J3): a "Resposta só para <jogador>" do mestre
            ao pedido da porta. O mesmo cartão da resposta da ação de ficha, com
            o veredito no alto ("O mestre abriu", "A porta não abre"), na mesma
            fila, logo depois dela. */}
        {state.doorReply && actionReply === null && !state.note && !state.arrival && awayNotes.length === 0 && (
          <PlayerNoteCard
            key={state.doorReply.id}
            title={doorRequestText(state.doorReply.answer)}
            text={state.doorReply.reply}
            onClose={closeDoorReply}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        )}
        {/* AGIR SOBRE UMA FICHA, do outro lado: o mestre deixou um colega
            fazer algo com a ficha DELE. Mesma fila do cartão da resposta,
            logo depois dela (e da resposta da porta). */}
        {state.actedOn && actionReply === null && !state.doorReply && !state.note && !state.arrival && awayNotes.length === 0 && (
          <PlayerNoteCard
            key={state.actedOn.id}
            title={actedOnTitle(state.actedOn)}
            text={state.actedOn.text}
            onClose={closeActedOn}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        )}
        {/* TEXTO DA SALA: o mesmo cartão, com o nome da Sala no alto. Um
            cartão de cada vez no mesmo lugar: com recado aberto, o texto da
            sala espera o recado fechar em vez de ficar por baixo dele. */}
        {state.roomText && !state.note && !state.arrival && awayNotes.length === 0 && actionReply === null && !state.doorReply && !state.actedOn && (
          <PlayerNoteCard
            key={state.roomText.id}
            title={state.roomText.title || 'Ao entrar'}
            text={state.roomText.text}
            onClose={closeRoomText}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        )}
        {state.troca && (
          // MOEDAS E TROCA: a oferta do mestre, embaixo, sem brigar com o recado no alto.
          // `key` no offerId: oferta nova remonta o cartão (a contraproposta aberta não sobra).
          <PlayerTradeCard
            key={state.troca.offerId}
            troca={state.troca}
            mochila={tradeStock.items}
            moedas={tradeStock.moedas}
            onAnswer={(accept) => void connection.answerTrade(accept)}
            onCounter={(itemIds, moedas) => void connection.counterTrade(itemIds, moedas)}
            onDismiss={() => connection.dismissTrade()}
          />
        )}
        {state.paused && (
          // Fixo enquanto durar a pausa: é o que explica por que a ficha volta ao lugar.
          <p className="pp-notice pp-notice--pause" role="status" aria-live="polite">
            O mestre está com o outro grupo
          </p>
        )}
        {!state.paused && avisoCongelado !== null && (
          // CONGELAR FICHA: fixo enquanto o mestre segura a ficha dele, no lugar
          // da pausa — com a cena pausada, o aviso dela já diz que nada anda.
          <p className="pp-notice pp-notice--congelado" role="status" aria-live="polite">
            {avisoCongelado}
          </p>
        )}
        <PlayerCallButton call={state.call} onRaise={(reason, text) => connection.raiseHand(reason, text)} onLower={() => connection.lowerHand()} />
        {state.secretCheck && (
          // `key` no id: pedido novo com outro aberto começa com o campo vazio.
          <PlayerSecretCheckCard key={state.secretCheck.id} label={state.secretCheck.label} onAnswer={(result) => connection.answerSecretCheck(result)} />
        )}
        {state.secretCheckNotice && !state.secretCheck && (
          // No lugar do cartão que acabou de fechar; um pedido novo toma o lugar do aviso.
          <p key={state.secretCheckNotice.id} className="pp-notice pp-notice--secret" role="status" aria-live="polite">
            {SECRET_CHECK_NOTICE_TEXT[state.secretCheckNotice.kind]}
          </p>
        )}
        {state.noise && (
          // `key` no id: ruído novo remonta o aviso, e a entrada e o prazo da saída recomeçam.
          <PlayerNoiseCue key={state.noise.id} dir={state.noise.dir} />
        )}
        {/* BILHETE NO LUGAR: o bilhete tocado no mapa, no mesmo cartão do recado.
            Espera chegada, recados de fora, recado e texto de Sala fecharem: um cartão de cada vez no mesmo lugar. */}
        <PlayerMarkCard
          marcas={state.map.marcas}
          openMarkId={openMarkId}
          aguardando={Boolean(state.arrival) || awayNotes.length > 0 || Boolean(state.note) || actionReply !== null || Boolean(state.doorReply) || Boolean(state.roomText)}
          onClose={closeMark}
          escapeCloses={noCardOnTop && !clueCardOpen}
        />
        {/* CAMINHO DA RÉGUA: "Mostrar a…" com uma medida solta, e o aviso do
            caminho que um colega mostrou. Acima dos avisos de baixo, sem cobri-los (`pilhaDoPe.ts`).
            Olhando outro andar, a medida solta é do andar atual: o "Mostrar a…" espera a volta. */}
        {((measureArmed && measuredRoute !== null && otherFloor === null) || state.sharedRoute) && (
          <div className="pp-route-dock">
            {state.sharedRoute && <PlayerSharedRouteNotice key={state.sharedRoute.id} from={state.sharedRoute.from} onDismiss={dismissSharedRoute} />}
            {measureArmed && measuredRoute !== null && otherFloor === null && (
              <PlayerRouteShare
                peers={state.routePeers}
                result={state.routeShow}
                onAskPeers={askRoutePeers}
                onShow={(name) => connection.showRoute(name, measuredRoute)}
              />
            )}
          </div>
        )}
        {/* PESCA no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.objetoRecusado && (
          <p key={state.objetoRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoObjeto(state.objetoRecusado.motivo)}
          </p>
        )}
        {/* ESTÁTUAS NO MAPA (01/12): com a ficha encostada numa estátua que anda, Empurrar e Puxar; a resposta do host some sozinha. */}
        {state.map && (
          <EmpurrarEstatua
            props={state.map.props}
            tokens={state.map.tokens}
            minhas={ownTokens}
            grid={state.map.grid}
            {...(state.estatuaAviso === undefined ? {} : { aviso: state.estatuaAviso })}
            empurrar={(propId, tokenId, direcao, puxar) => connection.empurrarEstatua(propId, tokenId, direcao, puxar)}
          />
        )}
        {/* PUZZLE: o host não deixou entrar (o cartão já fechou ao pedir), ou o mestre fechou a tela. Somem sozinhos. */}
        {state.puzzleRecusado && (
          <p key={`recusa-${state.puzzleRecusado.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoPuzzle(state.puzzleRecusado.motivo)}
          </p>
        )}
        {/* DOCUMENTOS: o host não deixou ler (longe, já pegaram, o mestre apagou). Some sozinho. */}
        {state.documentoRecusado && (
          <p key={`documento-${state.documentoRecusado.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoDocumento(state.documentoRecusado.motivo)}
          </p>
        )}
        {puzzleFechado && !state.puzzleRecusado && (
          <p key={`fechado-${puzzleFechado.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {puzzleFechado.texto}
          </p>
        )}
        {state.pescaRecusada && (
          <p key={state.pescaRecusada.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDaPesca(state.pescaRecusada.motivo)}
          </p>
        )}
        {/* TIRO no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.tiroRecusado && (
          <p key={state.tiroRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoTiro(state.tiroRecusado.motivo)}
          </p>
        )}
        {/* FOGO no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.fogoRecusado && (
          <p key={state.fogoRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoFogo(state.fogoRecusado.motivo)}
          </p>
        )}
        {/* BOLHA no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.bolhaRecusado && (
          <p key={state.bolhaRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDaBolha(state.bolhaRecusado.motivo)}
          </p>
        )}
        {/* ALAVANCA no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.alavancaRecusado && (
          <p key={state.alavancaRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDaAlavanca(state.alavancaRecusado.motivo)}
          </p>
        )}
        {state.travel && (
          <p key={state.travel.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {travelNoticeText(state.travel)}
            {/* DESISTIR: só quem espera o MESTRE (o pino livre não espera ninguém). */}
            {state.travel.phase === 'waiting' && !state.travel.direct && (
              <button type="button" className="pp-notice__action" disabled={state.travel.cancelling === true} onClick={() => connection.cancelTravel()}>
                {state.travel.cancelling === true ? 'Desistindo…' : 'Desistir'}
              </button>
            )}
          </p>
        )}
        {state.passageOpened && (
          // "Me avise quando der": a passagem que ele marcou abriu. Não diz
          // para onde leva — só que agora dá para tentar de novo.
          <p key={state.passageOpened.id} className="pp-notice pp-notice--opened" role="status" aria-live="polite">
            {PASSAGE_OPENED_TEXT}
          </p>
        )}
        {openPointMenu && (
          <PointActionMenu
            screenX={openPointMenu.screenX}
            screenY={openPointMenu.screenY}
            onSignal={() => {
              // O mesmo ponto do gesto: o host estende aos colegas o sinal que só o mestre viu.
              connection.sendSignal(openPointMenu.x, openPointMenu.y)
              setPointMenu(null)
            }}
            onChoose={(action) => {
              connection.sendPointAction(action, openPointMenu.x, openPointMenu.y)
              setPointMenu(null)
            }}
            walk={
              openPointMenu.tokenId === null
                ? undefined
                : {
                    canWalk: pointMenuLegs !== null,
                    onWalk: () => {
                      // Cada trecho vai ao mestre como um movimento comum, validado lá; a recusa aparece no aviso de baixo.
                      if (pointMenuLegs !== null && openPointMenu.tokenId !== null) connection.requestWalk(openPointMenu.tokenId, pointMenuLegs)
                      setPointMenu(null)
                    },
                  }
            }
            onClose={closePointMenu}
          />
        )}
        {menuDaFichaAberto !== null && auraDoMenu !== null && (
          <MenuDaFichaDoJogador
            // Outra ficha (ou a mesma de novo) remonta o menu, e o foco volta ao item.
            key={`${menuDaFichaAberto.tokenId}-${menuDaFichaAberto.screenX}-${menuDaFichaAberto.screenY}`}
            screenX={menuDaFichaAberto.screenX}
            screenY={menuDaFichaAberto.screenY}
            aura={auraDoMenu}
            onAura={(ligada) => {
              connection.setOwnTokenAura(menuDaFichaAberto.tokenId, ligada)
              setMenuDaFicha(null)
            }}
            onClose={fecharMenuDaFicha}
          />
        )}
        {state.pointNotice && (
          <p key={state.pointNotice.id} className="pp-notice pp-notice--point" role="status" aria-live="polite">
            {pointNoticeText(state.pointNotice)}
          </p>
        )}
        {/* MODO BATALHA (B6): o host parou a ficha antes da prévia; o número é o real. */}
        {state.esbarrou && (
          <p key={state.esbarrou.id} className="pp-notice pp-notice--esbarrou" role="status" aria-live="polite">
            {state.esbarrou.texto}
          </p>
        )}
        {/* MODO BATALHA (B6, decisão 3): só o mestre zera os caminhos; o jogador fica sabendo. */}
        {state.caminhosZerados && !state.esbarrou && (
          <p key={state.caminhosZerados.id} className="pp-notice" role="status" aria-live="polite">
            O mestre zerou os caminhos.
          </p>
        )}
        {/* Porta e movimento avisam no mesmo lugar: vale o mais novo (`latestActionNotice`).
            A porta "Trancada" traz o "Pedir ao mestre" com o "o que você faz?" (e o "Usar <chave>" de quem a tem). */}
        {state.doorNotice && !moveNoticeShown && (
          <PlayerDoorNotice
            key={state.doorNotice.id}
            notice={state.doorNotice}
            onRequest={(wallId, how, texto) => connection.requestDoor(wallId, how, texto)}
            onUseKey={(wallId) => connection.useDoorKey(wallId)}
            onClose={() => connection.dismissDoorNotice()}
          />
        )}
        {state.doorRequest && (
          <p key={state.doorRequest.id} className="pp-notice" role="status" aria-live="polite">
            {doorRequestText(state.doorRequest.phase)}
          </p>
        )}
        {state.tokenAction && actionReply === null && (
          <p key={state.tokenAction.id} className="pp-notice pp-notice--action" role="status" aria-live="polite">
            {tokenActionNoticeText(state.tokenAction)}
          </p>
        )}
        {state.hide?.phase === 'rejected' && (
          <p key={state.hide.id} className="pp-notice" role="status" aria-live="polite">
            {HIDE_NOTICE_TEXT[state.hide.reason]}
          </p>
        )}
        {actionNotice && moveNoticeShown && (
          // `key` no id: o mesmo aviso repetido reinicia a animação de entrada.
          <p key={actionNotice.id} className="pp-notice" role="status" aria-live="polite">
            {actionNotice.text}
          </p>
        )}
        {/* Mesmo lugar do aviso de ação: com uma recusa na tela, ela vale mais (é do gesto de agora). */}
        {state.mapShared && !actionNotice && (
          <p key={state.mapShared.id} className="pp-notice" role="status" aria-live="polite">
            {mapSharedNoticeText(state.mapShared.from)}
          </p>
        )}
        {state.hazardNotice && (
          // ZONA DE PERIGO: "Você entrou no fogo!". `key` no id reanuncia a cada entrada.
          <p key={state.hazardNotice.id} className="pp-notice" role="alert">
            {hazardNoticeText(state.hazardNotice.kind)}
          </p>
        )}
        {/* ENCONTRO MARCADO: "Bia chegou" / "O prazo acabou". Quem espera costuma olhar a mesa: fica até fechar ou 1 min. */}
        {state.waitEnded && (
          <div key={state.waitEnded.id} className="pp-notice pp-notice--wait" role="status" aria-live="polite">
            <span>{textoDoFimDaEspera(state.waitEnded.end)}</span>
            <button type="button" className="pp-notice__close" onClick={closeWaitEnded}>
              Fechar
            </button>
          </div>
        )}
        {/* ANIMAÇÃO DO CENÁRIO: por cima do cartão do pino "!", até o "Pular" ou o fim. `key` por leitura: cada uma recomeça com o próprio texto. */}
        {revelacao && (
          <CenarioOverlay key={chaveDaRevelacao(revelacao)} imagem={revelacao.imagem} nome={revelacao.nome} descricao={revelacao.descricao} onFim={fecharRevelacao} />
        )}
        {/* DANÇA: o convite do mestre abre a tela da dança por cima do mapa, até o resultado ou o encerramento. */}
        {state.danca && <DancaOverlay danca={state.danca} playerId={state.playerId} acoes={connection} fontesDaMusica={musicaDaSala} {...ajustesDaDanca} />}
        {state.pesca && <PescaOverlay pesca={state.pesca} playerId={state.playerId} acoes={connection} {...ajustesDaPesca} />}
        {state.fogo && <FogoOverlay fogo={state.fogo} playerId={state.playerId} acoes={connection} />}
        {/* BOLHA D'ÁGUA: o convite (do mestre ou do pino) abre por cima do mapa, até o resultado ou o encerramento. */}
        {state.bolha && <BolhaOverlay bolha={state.bolha} playerId={state.playerId} acoes={connection} />}
        {/* ALAVANCA DA PONTE: o convite (do mestre ou do pino) abre por cima do mapa, até o resultado ou o encerramento. */}
        {state.alavanca && <AlavancaOverlay alavanca={state.alavanca} playerId={state.playerId} acoes={connection} />}
        {/* TIRO: o convite da barraca abre por cima do mapa, até o jogador sair. */}
        {/* BAÚ, CAIXA E BARRIL: o minigame do objeto que o mestre abriu nesta tela, até o Fechar. */}
        {state.objeto && (
          <JogoDeAbrirOverlay
            key={state.objeto.sessao}
            jogo={state.objeto.jogo}
            nomeDoObjeto={state.objeto.nome}
            semente={state.objeto.semente}
            dificuldade={state.objeto.dificuldade}
            aoVencer={() => connection.venceuObjeto()}
            aoFechar={() => connection.fecharObjeto()}
            desfecho={state.objeto.desfecho}
            recusa={state.objeto.recusa === null ? null : textoDaRecusaDoObjeto(state.objeto.recusa)}
          />
        )}
        {state.tiro && <TiroOverlay tiro={state.tiro} playerId={state.playerId} acoes={connection} {...ajustesDoTiro} />}
        {/* DOCUMENTOS: com papel no chão ou documento na lista, a 1ª leitura não pode travar; o aquecimento pinta as camadas do papel antes, com a tela parada. */}
        {servePersonagens && ((map?.papeisNoChao?.length ?? 0) > 0 || linhasDosDocumentos.length > 0) && <AquecimentoDoPapel />}
        {/* DOCUMENTOS: o papel aberto, como o host o montou para ELE. Remonta a cada leitura (a página volta para a primeira). */}
        {/* Com a tela do puzzle aberta (o "Ler" da dica), o papel sobe para cima dela. */}
        {documentoAberto && (
          <PorCimaDoPuzzle ativo={state.puzzle !== undefined}>
            <LeituraDoDocumento
              key={documentoAberto.id}
              aberto={documentoAberto}
              de={pedidoDeLeitura?.de ?? null}
              instant={pedidoDeLeitura?.instant ?? false}
              nomeDoItem={nomeDoItemQueLeu}
              onClose={fecharLeituraDoDocumento}
            />
          </PorCimaDoPuzzle>
        )}
        {/* PUZZLE: a vista do host abre a tela do puzzle por cima do mapa, até o "Sair" ou o mestre fechar. */}
        {state.puzzle && (
          <PuzzleNaRede
            key={state.puzzle.desafioId}
            puzzle={state.puzzle}
            eu={euNoPuzzle}
            pv={pvNoPuzzle}
            onAgir={agirNoPuzzle}
            onSair={sairDoPuzzle}
            onFechado={puzzleFoiFechado}
            onLerDica={lerDaLista}
            porBaixo={documentoAberto !== undefined}
          />
        )}
        {/* TRANSIÇÃO ESPECIAL: por cima de tudo, até o "Pular" ou o fim da animação. */}
        {state.transicao && <TransicaoOverlay nonce={state.transicao.nonce} escolha={state.transicao.escolha} antes={state.transicao.mapaNovo} nome={state.transicao.nome} />}
        {/* MODO BATALHA (B5): a abertura que o mestre escolheu ao ligar a batalha, no volume e no movimento deste aparelho. */}
        <AberturaDeBatalhaOverlay
          abertura={state.batalhaIniciada}
          aoFicarPronta={(preparo) => connection.informarCutscenePronta(preparo)}
          aoCarregar={(preparo) => connection.informarCutsceneCarregando(preparo)}
        />
        {/* CUTSCENE EM VÍDEO: o vídeo do mestre, no volume deste aparelho; sem pular. */}
        <CutsceneDeVideoOverlay cutscene={state.cutsceneVideo} aoTerminar={(exibicao) => connection.terminarCutsceneVideo(exibicao)} aoFalhar={(exibicao) => connection.falharCutsceneVideo(exibicao)} />
        {reconnecting}
      </PlayerErrorBoundary>
    )
  }

  // `playing` sem mapa é o intervalo entre o resume e o primeiro snapshot: mesma espera.
  if (state.status === 'waiting' || state.status === 'playing') {
    return (
      <>
        {reconnecting}
        <WaitingScreen
          code={code}
          typedName={typedName}
          hostName={hostName}
          seatOptions={state.seatOptions ?? NO_SEAT_OPTIONS}
          seatClaim={state.seatClaim}
          onClaimSeat={(tokenId) => connection.claimSeat(tokenId)}
          // Trocar de nome NÃO esquece o resume: o mestre reaproveita o mesmo
          // registro e só troca o nome, sem virar um segundo jogador na lista.
          onRename={() => onLeave({ text: 'Escolha outro nome e entre de novo.', tone: 'info' })}
          onLeave={onQuit}
        />
        <PlayerScreenAwake active={screenAwake} />
        {/* CUTSCENE EM VÍDEO: quem ainda espera um personagem também está na conta da mesa (baixa e avisa "pronta"); tem de ver o vídeo. */}
        <CutsceneDeVideoOverlay cutscene={state.cutsceneVideo} aoTerminar={(exibicao) => connection.terminarCutsceneVideo(exibicao)} aoFalhar={(exibicao) => connection.falharCutsceneVideo(exibicao)} />
      </>
    )
  }

  let message: string
  let tone: Notice['tone'] = 'info'
  /** O que a frase não cabe: explicação, prova de vida, lista do que conferir. */
  let detail: ReactNode = null
  const actions: ScreenAction[] = []
  /**
   * Fim de sessão sem volta garantida: a página some quando ele sair daqui, e
   * é a última chance de levar o que conhece. Vale para a sala encerrada e
   * também para a queda — o mestre fechar o app não manda `room.closed`, e é
   * o fim de sessão mais comum. O aviso entra embaixo do que a tela já explica.
   */
  function offerNotebook(): void {
    if (!hasNotebookContent(state)) return
    actions.push({
      label: 'Guardar meu caderno',
      run: () => {
        try {
          setEndDownload(`Baixado: ${downloadNotebook()}`)
        } catch (erro) {
          setEndDownload(`Não deu para baixar: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`)
        }
      },
    })
    if (endDownload !== null) {
      detail = (
        <>
          {detail}
          <p className="pe-hint">{endDownload}</p>
        </>
      )
    }
  }
  switch (state.status) {
    case 'connecting':
      if (handshakeOverdue) {
        // Sem `bad_code` nem `close`: o mestre simplesmente não respondeu. A
        // tela não tem como saber QUAL das causas é, então lista as três e
        // deixa o jogador conferir — chutar uma delas seria mentir.
        tone = 'error'
        message = `A mesa online ${code} não respondeu.`
        detail = (
          <div className="pe-explain">
            <p className="pe-hint">
              A conexão com o computador do mestre abriu, mas ninguém respondeu em{' '}
              {Math.round(HANDSHAKE_DEADLINE_MS / 1000)} segundos.
            </p>
            <ul className="pe-checklist">
              <li>O Labirinto precisa estar aberto no computador do mestre, com a mesa online no ar.</li>
              <li>Você e ele precisam estar na mesma rede — o mesmo Wi-Fi da casa.</li>
              <li>Confira o código com ele: você entrou com {code}.</li>
            </ul>
          </div>
        )
        actions.push({
          label: 'Reconectar',
          primary: true,
          // Reinicia o prazo: sem isto a tela voltaria a "Conectando…" e ficaria
          // lá para sempre, porque o estado já era `connecting` antes do clique.
          run: () => {
            setAttempt((n) => n + 1)
            connection.reconnect()
          },
        })
        actions.push({ label: 'Entrar em outra mesa online', run: () => onQuit() })
        // "Reconectar" e a sala não voltou: as pistas e os recados estão só no guardado da queda.
        offerNotebook()
      } else {
        message = 'Conectando…'
        detail = (
          <p className="pe-live">
            <span className="pe-dot" aria-hidden="true" />
            <span>Procurando a mesa online {code} na rede.</span>
          </p>
        )
        // Desistir no meio da espera é direito dele, e volta ao formulário com
        // código e nome preenchidos. Discreto de propósito: a ação esperada é esperar.
        actions.push({ label: 'Cancelar', run: () => onLeave() })
      }
      break
    case 'kicked':
      message = 'Você foi removido da mesa online pelo mestre.'
      actions.push({ label: 'Voltar', primary: true, run: () => onLeave() })
      break
    case 'closed':
      // Sem Reconectar: a sala não existe mais.
      message = 'O mestre encerrou a mesa online.'
      actions.push({ label: 'Voltar', primary: true, run: () => onLeave() })
      offerNotebook()
      break
    case 'replaced':
      // A mesma pessoa, noutra aba: a mesa segue lá. "Usar aqui" traz a
      // sessão para esta aba (e a outra recebe este mesmo aviso). Sair não
      // esquece o resume: ele é o da outra aba também.
      message = 'Você abriu a mesa online em outra aba ou aparelho.'
      detail = <p className="pe-hint">Sua ficha e o que você já explorou continuam lá. Para jogar por esta tela, toque em Usar aqui.</p>
      actions.push({ label: 'Usar aqui', primary: true, run: () => connection.reconnect() })
      actions.push({ label: 'Sair', run: () => onLeave() })
      break
    case 'error': {
      const reason = state.error ?? 'unknown'
      tone = 'error'
      message = REASON_TEXT[reason] ?? `Erro: ${reason}`
      if (reason === 'connection_lost') {
        actions.push({ label: 'Reconectar', primary: true, run: () => connection.reconnect() })
        // Beco sem saída até aqui: o único botão tentava a MESMA sala, e quando
        // ela não existe mais (o mestre fechou o app, o Wi-Fi do celular mudou)
        // o jogador ficava preso na mensagem, sem caminho de volta. Esquece o
        // resume: retomar aquela sessão é justamente o que não funciona mais.
        actions.push({ label: 'Entrar em outra mesa online', run: () => onQuit() })
        offerNotebook()
      } else {
        // Código errado volta ao formulário COM o que ele digitou: o nome estava certo.
        actions.push({
          label: 'Corrigir e entrar de novo',
          primary: true,
          run: () => onLeave({ text: message, tone: 'error', reason }),
        })
      }
      break
    }
  }

  return (
    <Screen>
      <p role="status" aria-live="polite" className={tone === 'error' ? 'pe-notice pe-notice--error' : 'pe-notice'}>
        {message}
      </p>
      {detail}
      {actions.length > 0 && (
        <div className="pe-actions">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={action.primary === true ? 'pe-btn pe-btn--primary' : 'pe-btn'}
              onClick={action.run}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </Screen>
  )
}

/**
 * VOLTO JÁ: a ficha está travada e o pedido espera no mestre. Um botão só,
 * com o foco nele: quem volta ao celular aperta sem procurar.
 */
function AwayScreen({ onBack }: { onBack: () => void }) {
  return (
    <Screen>
      <p role="status" aria-live="polite" className="pe-lead">
        Você está fora da mesa
      </p>
      <p className="pe-hint">Sua ficha fica parada, e o seu pedido espera o mestre até você voltar.</p>
      <div className="pe-actions">
        <button type="button" className="pe-btn pe-btn--primary" autoFocus onClick={onBack}>
          Voltar
        </button>
      </div>
    </Screen>
  )
}

interface ActiveSession {
  connection: PlayerConnection
  code: string
  typedName: string
  /** ENTRAR PELO LOBBY: entrou com o bilhete; até o `welcome`, a tela é "Entrando como…". */
  peloConvite: boolean
}

export function PlayerApp() {
  // Só leitura aqui (o StrictMode chama o inicializador duas vezes); quem apaga a URL é o efeito de abertura.
  const [conviteNaUrl] = useState<ConviteNaUrl>(() => conviteDoFragmento(window.location.hash))
  /** O convite ainda não virou conexão: o primeiro quadro já diz "Entrando como…", sem piscar o formulário. */
  const [conviteAguardando, setConviteAguardando] = useState<Convite | null>(() => (conviteNaUrl.tipo === 'convite' ? conviteNaUrl.convite : null))
  const [lastJoin, setLastJoin] = useState<LastJoin>(readLastJoin)
  /** CONTAS: a conta lembrada neste aparelho (só o nome; o segredo fica com a conexão). */
  const [remembered, setRemembered] = useState<string | null>(() => contaLembrada(resumeStorageOrNull()))
  const [session, setSession] = useState<ActiveSession | null>(null)
  /** Nome com que o mestre registrou o jogador; `null` até o `welcome` chegar. */
  const [hostName, setHostName] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(() => (conviteNaUrl.tipo === 'torto' ? CONVITE_VENCEU : JOIN_NOTICE))
  /**
   * A retomada é UMA por abertura de página. O ref (e não um estado) porque o
   * StrictMode monta o efeito duas vezes no desenvolvimento: sem ele seriam
   * dois WebSocket e o mestre veria o mesmo amigo entrar como "Ana" e "Ana (2)".
   */
  const rejoined = useRef(false)

  /**
   * Tira a tela de abertura de `player.html` assim que o app existe. Ela é
   * fixa e opaca, e sai depois da primeira pintura — por isso nunca aparecem
   * as duas juntas nem pisca preto entre uma e outra. Se este efeito nunca
   * rodar (módulo que não chega, render que explode no primeiro quadro), a
   * tela de abertura FICA, e ela mesma diz o que fazer: é a rede de segurança
   * mais rasteira do produto.
   */
  useEffect(() => {
    document.getElementById('lb-boot')?.remove()
  }, [])

  useEffect(() => () => session?.connection.close(), [session])

  // SONS DE CLIMA: nascem e morrem com a conexão da sessão. A conexão nasce no
  // `join()`, fora de efeito, e cada entrada troca a sessão: o efeito tira os
  // ouvintes da anterior antes de pôr os da nova, e nunca há duas tocando.
  useEffect(() => (session === null ? undefined : instalarSonsDoJogador(session.connection)), [session])

  // SONS AO VIVO (F5): o que o mestre toca, preso à mesma conexão; a faixinha lê a instalação de agora.
  const [sonsAoVivo, setSonsAoVivo] = useState<SonsAoVivo | null>(null)
  useEffect(() => {
    if (session === null) return undefined
    const sons = instalarSonsAoVivo(session.connection)
    setSonsAoVivo(sons)
    return () => {
      sons.desinstalar()
      setSonsAoVivo(null)
    }
  }, [session])

  // Recarregou a página (ou abriu o QR numa aba nova) com a sessão deste
  // aparelho ainda viva: volta direto para a sala, sem passar pelo formulário
  // e como a mesma pessoa. `join` é declaração de função (içada).
  useEffect(() => {
    if (rejoined.current) return
    rejoined.current = true
    // ENTRAR PELO LOBBY: o convite (bom ou torto) sai da URL antes de tudo, e
    // vence a retomada — quem clicou no Lobby agora quer entrar por ele.
    if (conviteNaUrl.tipo !== 'nenhum') apagarConviteDaUrl()
    if (conviteNaUrl.tipo === 'torto') return
    if (conviteNaUrl.tipo === 'convite') {
      const { code, nome, bilhete } = conviteNaUrl.convite
      setConviteAguardando(null)
      join(code, nome, { bilhete })
      return
    }
    const { code, name } = lastJoin
    if (!hasResumeFor(code)) return
    // CONTAS: o aparelho lembrado volta como a conta, não pelo nome digitado da última vez.
    if (remembered !== null) join(code, remembered, 'aparelho')
    else if (name.trim().length > 0) join(code, name)
  }, [])

  function join(code: string, name: string, conta?: PlayerConnectionOptions['conta']) {
    setHostName(null)
    const peloConvite = typeof conta === 'object' && 'bilhete' in conta
    // Com conta (PIN ou aparelho lembrado): a próxima abertura do formulário já mostra o PIN.
    // Pelo convite, não: quem entra pelo Lobby pode nem ter PIN, e o caminho de volta é o Lobby.
    const ultima: LastJoin = { code, name, conta: conta !== undefined && !peloConvite }
    setLastJoin(ultima)
    rememberLastJoin(ultima)
    const connection = createPlayerConnection({
      url: socketUrl(),
      code,
      name,
      createSocket: (url) =>
        observeSocket(new WebSocket(url), (data) => {
          const registered = welcomeName(data)
          if (registered !== null) setHostName(registered)
        }),
      storage: resumeStorageOrNull(),
      isHidden: () => document.visibilityState === 'hidden',
      // Pelo link público (4G), o mapa chega comprimido; na rede local, texto como sempre.
      aceitaGzip: pedeGzip(window.location.hostname),
      ...(conta === undefined ? {} : { conta }),
    })
    setSession({ connection, code, typedName: name, peloConvite })
  }

  /** Recusado antes do `welcome`: o formulário, com o código e o nome do convite, diz para voltar ao Lobby. */
  function recusarConvite(reason: string) {
    if (reason === CONVITE_SEM_RESPOSTA) leave(conviteSemResposta(lastJoin.code))
    else leave(reason === 'connection_lost' ? CONVITE_SEM_CONEXAO : CONVITE_VENCEU)
  }

  /** CONTAS: com PIN, entra com a conta (e o aparelho fica lembrado); sem PIN, só pelo nome, como sempre. */
  function joinFromForm(code: string, name: string, pin: string) {
    if (pin.length === 0) join(code, name)
    else join(code, name, { pin, rotulo: rotuloDoNavegador(navigator.userAgent, navigator.maxTouchPoints > 1) })
  }

  function leave(next?: Notice) {
    setNotice(next ?? JOIN_NOTICE)
    setHostName(null)
    setSession(null)
    // A conexão pode ter guardado o aparelho (entrou com PIN) ou esquecido (o mestre o esqueceu).
    setRemembered(contaLembrada(resumeStorageOrNull()))
  }

  function quit() {
    forgetResume()
    leave()
  }

  /** "Sair": deixa a sala E a conta deste aparelho — a próxima entrada pede nome (e PIN) de novo. */
  function signOut() {
    esquecerContaLembrada(resumeStorageOrNull())
    quit()
  }

  if (!session) {
    if (conviteAguardando !== null) return <EntrandoComo nome={conviteAguardando.nome} />
    return (
      <JoinForm
        initial={lastJoin}
        notice={notice}
        remembered={remembered}
        onJoin={joinFromForm}
        onJoinRemembered={(code) => {
          if (remembered !== null) join(code, remembered, 'aparelho')
        }}
        onForgetAccount={() => {
          esquecerContaLembrada(resumeStorageOrNull())
          setRemembered(null)
        }}
      />
    )
  }
  const sessao = (
    <Session
      connection={session.connection}
      code={session.code}
      typedName={session.typedName}
      hostName={hostName}
      onLeave={leave}
      onQuit={quit}
      onSignOut={signOut}
    />
  )
  return (
    <>
      {session.peloConvite ? (
        <EntradaPeloConvite connection={session.connection} nome={session.typedName} onRecusa={recusarConvite} onCancel={() => leave()}>
          {sessao}
        </EntradaPeloConvite>
      ) : (
        sessao
      )}
      <FaixaTocarParaOuvir sons={sonsAoVivo} />
    </>
  )
}
