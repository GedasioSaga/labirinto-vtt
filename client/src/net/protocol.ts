import type { CarriedItem, PinCard, RegionPoint } from '../types/map'
import { cleanItemName } from '../lib/items'
import { lerCatalogoDeCondicoes } from '../lib/condicoesProprias'
import { condicaoParaOJogador } from '../lib/condicoes/paraOJogador'
import { isCoinAmount, TRADE_FROM_MAX_LENGTH, TRADE_ITEMS_MAX } from '../lib/troca'
import { isMarcaRumo, MARCA_TEXTO_MAX, normalizarTextoDaMarca } from '../lib/marcas'
import { LASER_MAX_POINTS_PER_MESSAGE } from '../lib/laser'
import { isPinIcon, isPlayerSafePinImage } from '../lib/pins'
import { isTokenPhotoData } from '../lib/tokenPhoto'
import { ehIdDeAudio } from '../lib/midia'
import { ehVideoDoYoutube, type VideoDoYoutube } from '../lib/sons/biblioteca'
import { ROOM_TEXT_MAX_LENGTH } from '../lib/roomText'
import { CLUE_TEXT_MAX_LENGTH, CLUE_TITLE_MAX_LENGTH, CLUEBOOK_MAX_CLUES } from '../lib/clues'
import { isPointActionKind, isPointActionRejection } from '../lib/pointActions'
import { isLetterVia, LETTER_TEXT_MAX_LENGTH, type LetterVia } from '../lib/correio'
import { CHAT_HISTORY_MAX, CHAT_TEXT_MAX_LENGTH, cleanChatText, cleanPlayerName, isChatChannel } from '../lib/chat'
import { APARELHO_TOKEN_PADRAO, pinValido, rotuloDoAparelho } from '../lib/contasDosJogadores'
import { type DestinationMark, MAX_DESTINATION_MARKS, SIGNAL_COLOR_PATTERN } from '../lib/signals'
import { type DiceRollEntry, MASTER_ROLLER_NAME, parseDiceRequest } from '../lib/dice'
import { isNoiseDirection } from '../lib/noise'
import { parsePersonalNoteList } from '../lib/minhasNotas'
import type { OwnTokenElsewhere } from '../lib/fogFilter'
import { ABALO_SETAS, type AbaloSeta } from '../lib/abalo'
import { LOCK_ANSWER_MAX_LENGTH } from '../lib/pinLock'
import { COLECAO_MAX_PARTES, COLECAO_NOME_MAX_LENGTH, type ColecaoPeca, type ColecaoProgresso, COLECOES_MAX } from '../lib/colecao'
import { isTokenAction, isTokenActionRejection, TOKEN_ACTION_REPLY_MAX_LENGTH, TOKEN_ACTION_TEXT_MAX_LENGTH } from '../lib/tokenActions'
import { ESPERA_ONDE_MAX_LENGTH, isFimDaEsperaMotivo, isWaitMinutes, type MinhaEspera } from '../lib/encontroMarcado'
import { ESPIAR_DURACAO_MAX_MS, parseEspiada } from '../lib/espiar'
import { parsePersonagemAjustar, parsePersonagemCriar, parsePersonagemEditar, parsePersonagemImagem } from './protocoloDoPersonagem'
import { parseLivroPedir } from './protocoloDoLivro'
import { parseDancaPlayerMessage } from './protocoloDaDanca'
import { parsePescaPlayerMessage } from './protocoloDaPesca'
import { parseObjetoPlayerMessage } from './protocoloDoObjeto'
import { parsePuzzlePlayerMessage } from './protocoloDoPuzzle'
import { parseDocumentoPlayerMessage } from './protocoloDoDocumento'
import { parseFogoPlayerMessage } from './protocoloDoFogo'
import { parseBolhaPlayerMessage } from './protocoloDaBolha'
import { parseAlavancaPlayerMessage } from './protocoloDaAlavanca'
import { parseTiroPlayerMessage } from './protocoloDoTiro'
import { parseJogoDeMesaPlayerMessage } from './protocoloDoJogoDeMesa'
import { parseMedidaCompartilhar } from './protocoloDaMedida'
import { parseBatalhaAgir, parseBatalhaAjuda, parseBatalhaAjustar, parseBatalhaArmas, parseBatalhaCompanions, parseBatalhaContador, parseBatalhaDano, parseBatalhaDesfazer, parseBatalhaEvoluir, parseBatalhaInvocar, parseBatalhaMarcar, parseBatalhaMira, parseBatalhaPassar, parseBatalhaPassiva, parseBatalhaReagir, parseBatalhaRecarregar, parseBatalhaZerarCarga } from './protocoloDaBatalha'
import { parseBatalhaDBTPlayerMessage } from './protocoloDaBatalhaDBT'
// Validadores básicos num lugar só (Fase 2 da arrumação): os mesmos que o jogador usa; os nomes de antes ficam por apelido.
import { ehTextoAte as isBoundedString, ehNumeroFinito as isFiniteNumber, isRecord } from '../lib/fio/validar'
import { type CallRaiseMessage, type ChatSendMessage, type DestinationMessage, type DestinationsMessage, type DiceRolledMessage, DOOR_REQUEST_HOWS, DOOR_REQUEST_TEXT_MAX_LENGTH, type DoorRequestHow, type DoorRequestMessage, type JoinAccept, type JoinMessage, type LetterSendMessage, type MarkPlaceMessage, PIN_TRAVEL_MAX_TOKENS, type PinTravelRequestMessage, type PlayerMessage, type RouteShowMessage, type SignalMessage, type TokenActionRequestMessage, type TokenEditMessage, type TokenMoveMessage, type TradeClosedMessage, type TradeCounterMessage, type TradeOfferMessage, type WaitSetMessage } from './protocolo/mensagensDoJogador'
import { ALARM_MAX_LENGTH, AWAY_NOTES_MAX, CALL_REASONS, CALL_TEXT_MAX_LENGTH, type CallReason, CAMPOS_DA_TELA, JOIN_CODE_PATTERN, NAME_MAX_LENGTH, NAME_MIN_LENGTH, NOTE_MAX_LENGTH, NOTEBOOK_MAX_NOTES, REQ_ID_MAX_LENGTH, RESUME_TOKEN_MAX_LENGTH, ROUTE_MAX_POINTS, ROUTE_MIN_POINTS, SECRET_CHECK_LABEL_MAX_LENGTH, SECRET_CHECK_RESULT_MAX, SECRET_CHECK_RESULT_MIN, TABLE_KEY_MAX_LENGTH, TRAVEL_DENY_TEXT_MAX_LENGTH } from './protocolo/limitesDoProtocolo'
import { type AbaloMessage, type CallReplyMessage, type ChatEntry, type ChatHostMessage, type ClueEntry, type ClueHostMessage, type ColecoesMessage, type CondicoesCriadasMessage, type DoorRequestAnswer, type LaserMessage, type LetterHostMessage, type MapShareHostMessage, type MarkPlaceRefusal, type MarkPlaceResultMessage, type NoiseMessage, type NotebookMessage, type NoteEntry, type NotesAwayMessage, PARTY_MAX_MEMBERS, PARTY_NAME_SUFFIX_MAX, PARTY_TOKEN_IDS_MAX, type PartyMember, type PartyUpdateMessage, type PeekHostMessage, type PinShowMessage, type RelayedLaserMessage, type RoomTextMessage, type RouteHostMessage, type SceneAlarmEndMessage, type SceneAlarmMessage, type SceneNoteMessage, SEAT_OPTION_NAME_MAX_LENGTH, SEAT_OPTIONS_MAX, type SeatOption, type SeatOptionsMessage, type SecretCheckClosedMessage, type SecretCheckMessage, type TokenActionHostMessage, TRADE_CLOSED_RESULTS, type WaitHostMessage } from './protocolo/mensagensDoMestre'
import type { HostMessage } from './protocolo/todasAsMensagensDoMestre'

export type { OwnTokenElsewhere }

/**
 * Protocolo mestre <-> jogador. O que já saiu daqui mora em `protocolo/` (Fase 3 da arrumação,
 * 12/12/2026), um assunto por arquivo; este arquivo reexporta tudo, e quem importa de
 * `net/protocol` não muda. O histórico do que entrou em cada mensagem está em
 * `protocolo/versaoDoProtocolo.ts`. O que chega do jogador é hostil: passa por
 * `parsePlayerMessage` antes de qualquer uso.
 */

export { PROTOCOL_VERSION } from './protocolo/versaoDoProtocolo'
export { JOIN_CODE_LENGTH, NAME_MIN_LENGTH, NAME_MAX_LENGTH, REQ_ID_MAX_LENGTH, RESUME_TOKEN_MAX_LENGTH, TABLE_KEY_MAX_LENGTH, NOTE_MAX_LENGTH, PLAYER_MESSAGE_MAX_BYTES, NOTEBOOK_MAX_NOTES, TRAVEL_REQUEST_MIN_INTERVAL_MS, TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS, ALARM_MAX_LENGTH, CALL_REASONS, CALL_REASON_LABELS, CALL_TEXT_MAX_LENGTH, TRAVEL_DENY_TEXT_MAX_LENGTH, SECRET_CHECK_LABEL_MAX_LENGTH, SECRET_CHECK_RESULT_MIN, SECRET_CHECK_RESULT_MAX, VIEW_RESYNC_MIN_INTERVAL_MS, VIEW_REJECTED_MIN_INTERVAL_MS, CAMPOS_DA_TELA, AWAY_NOTES_MAX, ROUTE_MIN_POINTS, ROUTE_MAX_POINTS } from './protocolo/limitesDoProtocolo'
export type { CallReason, CampoDaTela } from './protocolo/limitesDoProtocolo'
export { ITEM_USAR_MOTIVO_MAX, PIN_TRAVEL_MAX_TOKENS, DOOR_REQUEST_TEXT_MAX_LENGTH, parseItemGivenMessage } from './protocolo/mensagensDoJogador'
export type { JoinMessage, JoinAccept, ViewPatchesMessage, ViewResyncMessage, ViewRejectedMessage, TokenMoveMessage, PingMessage, SignalAudience, SignalMessage, DoorToggleMessage, DoorPeekMessage, TokenEditMessage, TokenAuraMessage, ItemAcenderMessage, ItemUsarMessage, PinTravelRequestMessage, CabineCallMessage, PinTravelCancelMessage, PinPeekRequestMessage, PlayerLaserMessage, ClueReadMessage, CluePeersRequestMessage, ClueShowMessage, DoorRequestHow, DoorRequestMessage, PinTakeMessage, PinBuyMessage, DoorUseKeyMessage, PinLeverMessage, ItemGiveMessage, ItemGivenMessage, CoinsGiveMessage, TradeAnswerMessage, TradeCounterMessage, TradeOfferMessage, TradeClosedMessage, CallRaiseMessage, CallLowerMessage, PointActionMessage, LetterPeersRequestMessage, LetterSendMessage, ChatSendMessage, DestinationMessage, DestinationsMessage, DiceRollMessage, DiceRolledMessage, SeatClaimMessage, ViewSwitchMessage, MapShareMessage, PinAnswerMessage, MarkPlaceMessage, TokenActionRequestMessage, WaitSetMessage, WaitClearMessage, AwayMessage, RouteShowMessage, TokenPisoMessage, TokenHideRequestMessage, VehicleBoardMessage, VehicleLeaveMessage, VehicleRejection, DoorBarMessage, PinBarMessage, PlayerMessage } from './protocolo/mensagensDoJogador'
export { BATALHA_TRANSICAO_MAX, BATALHA_TEXTO_MAX, BATIDA_DE_CUTSCENE_MIN_MS, BATIDA_DE_CUTSCENE_MAX_MS, lerCutsceneTocar, lerCutscenePronta, lerCutsceneCarregando, lerCutsceneAquecer, CUTSCENE_TITULO_MAX, ehIdDeVideo, lerCutsceneVideoPreparar, lerCutsceneVideoOrdem, lerCutsceneVideoDoJogador, lerBatalhaIniciada } from './protocolo/cutsceneEBatalha'
export type { BatalhaIniciadaMessage, CutsceneTocarMessage, CutsceneProntaMessage, CutsceneCarregandoMessage, CutsceneAquecerMessage, CutsceneVideoPrepararMessage, CutsceneVideoTocarMessage, CutsceneVideoPararMessage, CutsceneVideoProgressoMessage, CutsceneVideoProntaMessage, CutsceneVideoFimMessage, CutsceneVideoDoJogador } from './protocolo/cutsceneEBatalha'
export { parseMyNotesHostMessage, TOKEN_HIDE_REJECTIONS, PIN_LEVER_REJECTIONS, PIN_TAKE_REJECTIONS, PIN_BUY_REJECTIONS, ITEM_GIVE_REJECTIONS, DOOR_TOGGLE_REJECTIONS, isDoorToggleRejection, COINS_GIVE_REJECTIONS, TRADE_CLOSED_RESULTS, DOOR_REQUEST_REJECTIONS, parseCenarioLer, PARTY_TOKEN_IDS_MAX, PARTY_MAX_MEMBERS, SEAT_OPTIONS_MAX, SEAT_OPTION_NAME_MAX_LENGTH, isSeatClaimState, parseAccountHostMessage } from './protocolo/mensagensDoMestre'
export type { MyNotesSetMessage, MyNotesHostMessage, TokenHideRejection, PinLeverRejection, PinTakeRejection, PinBuyRejection, ItemGiveRejection, PinReadMessage, SecretCheckAnswerMessage, DoorToggleRejection, CoinsGiveRejection, TradeClosedResult, DoorRequestRejection, DoorRequestAnswer, PinTravelRejection, PinTravelCancelReason, PinAnswerResultMessage, MarkPlaceRefusal, MarkPlaceResultMessage, PinPeekRejection, PeekHostMessage, LaserMessage, RelayedLaserMessage, SceneNoteMessage, AbaloMessage, PinShowMessage, NoteEntry, NotebookMessage, NotesAwayMessage, RoomTextMessage, ClueEntry, CenarioLerMessage, CenarioLidoMessage, ClueAddedMessage, CluebookMessage, ClueShownMessage, TokenMoveRejectionReason, ScenePausedMessage, PartyWhere, PartyMember, PartyUpdateMessage, CallStateMessage, CallReplyMessage, CluePeersMessage, ClueShowRefusal, ClueShowResultMessage, ClueHostMessage, SceneAlarmMessage, RouteShownMessage, RouteShowResultMessage, RouteHostMessage, SceneAlarmEndMessage, SeatOption, SeatOptionsMessage, SeatClaimState, NoiseMessage, SecretCheckMessage, SecretCheckClosedMessage, LetterPeersMessage, LetterSendRefusal, LetterSendResultMessage, LetterHostMessage, ChatEntry, ChatHistoryMessage, ChatMsgMessage, ChatSendRefusal, ChatSendResultMessage, ChatDeleteMessage, ChatHostMessage, HostErrorReason, AccountRefusedReason, AccountHostMessage, ColecoesMessage, CondicoesCriadasMessage, MapSharedMessage, MapShareResultMessage, MapGivenMessage, MapShareHostMessage, TokenActionHostMessage, TokenActionNoticeMessage, WaitStateMessage, WaitEndedMessage, WaitHostMessage } from './protocolo/mensagensDoMestre'
export type { FloorMemoryWire, FloorsWire, HostMessage } from './protocolo/todasAsMensagensDoMestre'
export { clampSeatOptionName, clampNoteText, clampAlarmText, clampTravelDenyText, clampSecretCheckLabel } from './protocolo/cortesDeTexto'

/**
 * PACOTE COMPRIMIDO: do `accept` do `join`, só o que o mestre sabe mandar.
 * Malformado ou sem nada conhecido = ausente: o `accept` nunca derruba a entrada.
 */
function parseJoinAccept(raw: unknown): { accept?: JoinAccept[] } {
  if (!Array.isArray(raw) || !raw.includes('gzip')) return {}
  return { accept: ['gzip'] }
}

/** Teto do rótulo do aparelho como chega (o que fica é cortado em `ROTULO_DO_APARELHO_MAX`). */
const DEVICE_LABEL_MAX_LENGTH = 80

/**
 * CONTAS: o `join` com `pin` (nome da conta + PIN) ou com `device` (o aparelho
 * lembrado). Qualquer mistura — os dois juntos, rótulo sem PIN, segredo fora
 * do formato — derruba a mensagem inteira, como o resto do `join`.
 */
function parseAccountJoin(code: string, name: string, obj: Record<string, unknown>, accept: { accept?: JoinAccept[] }): JoinMessage | null {
  const { pin, device, deviceLabel } = obj
  if (device !== undefined) {
    if (pin !== undefined || deviceLabel !== undefined || typeof device !== 'string' || !APARELHO_TOKEN_PADRAO.test(device)) return null
    return { type: 'join', code, name, device, ...accept }
  }
  if (typeof pin !== 'string' || !pinValido(pin)) return null
  if (deviceLabel === undefined) return { type: 'join', code, name, pin, ...accept }
  if (!isBoundedString(deviceLabel, 1, DEVICE_LABEL_MAX_LENGTH)) return null
  return { type: 'join', code, name, pin, deviceLabel: rotuloDoAparelho(deviceLabel), ...accept }
}

/** O teto de `lib/nuvem/bilhete.ts` (o bilhete tem ~200 caracteres): só barra lixo; a forma quem confere é o host. */
const TICKET_MAX_LENGTH = 1024
/** `v1.<payload>.<assinatura>`, os dois em base64url. */
const TICKET_PATTERN = /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/

/**
 * ENTRAR PELO LOBBY: o `join` com `ticket`. Qualquer outra credencial junto
 * (PIN, aparelho, resume, tela da mesa) derruba a mensagem inteira.
 */
function parseTicketJoin(code: string, name: string, obj: Record<string, unknown>, accept: { accept?: JoinAccept[] }): JoinMessage | null {
  const { ticket } = obj
  if (obj.pin !== undefined || obj.device !== undefined || obj.deviceLabel !== undefined) return null
  if (obj.resume !== undefined || obj.role !== undefined || obj.tableKey !== undefined) return null
  if (!isBoundedString(ticket, 1, TICKET_MAX_LENGTH) || !TICKET_PATTERN.test(ticket)) return null
  return { type: 'join', code, name, ticket, ...accept }
}

function parseJoin(obj: Record<string, unknown>): JoinMessage | null {
  const { code, name, resume, role, tableKey } = obj
  if (typeof code !== 'string' || !JOIN_CODE_PATTERN.test(code)) return null
  if (typeof name !== 'string') return null
  // Controles, bidi e invisíveis saem antes do teto: o nome vai ao chat, ao Grupo e à rolagem dos outros.
  const cleanName = cleanPlayerName(name)
  // `length` conta unidades UTF-16 (emoji = 2): é o limite que o jogador vê no input.
  if (cleanName.length < NAME_MIN_LENGTH || cleanName.length > NAME_MAX_LENGTH) return null
  const accept = parseJoinAccept(obj.accept)
  if (obj.ticket !== undefined) return parseTicketJoin(code, cleanName, obj, accept)
  if (obj.pin !== undefined || obj.device !== undefined || obj.deviceLabel !== undefined) {
    // A conta é a identidade: não se mistura com retomar sessão nem com a tela da mesa.
    if (role !== undefined || resume !== undefined || tableKey !== undefined) return null
    return parseAccountJoin(code, cleanName, obj, accept)
  }
  if (role !== undefined) {
    // Tela da mesa nunca retoma sessão de jogador: com `resume` junto, a mensagem cai inteira.
    if (role !== 'table' || resume !== undefined) return null
    // Sem chave a mensagem passa: quem recusa é a sessão (`bad_table_key`), para a TV dizer o que falta.
    if (tableKey === undefined) return { type: 'join', code, name: cleanName, role, ...accept }
    if (!isBoundedString(tableKey, 1, TABLE_KEY_MAX_LENGTH)) return null
    return { type: 'join', code, name: cleanName, role, tableKey, ...accept }
  }
  if (resume === undefined) return { type: 'join', code, name: cleanName, ...accept }
  if (!isBoundedString(resume, 1, RESUME_TOKEN_MAX_LENGTH)) return null
  return { type: 'join', code, name: cleanName, resume, ...accept }
}

function parseTokenMove(obj: Record<string, unknown>): TokenMoveMessage | null {
  const { reqId, tokenId, x, y } = obj
  if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return null
  // Marca torta (não `true`) não é marca: o passo segue como arrasto.
  return obj.caminhada === true ? { type: 'token.move', reqId, tokenId, x, y, caminhada: true } : { type: 'token.move', reqId, tokenId, x, y }
}

/**
 * Sinal. `audience` é opcional; presente, só vale `master` — qualquer outra
 * coisa recusa a mensagem, em vez de cair calada no sinal para todos (o
 * jogador pediu discrição e o ponto piscaria para os colegas).
 */
function parseSignal(obj: Record<string, unknown>): SignalMessage | null {
  const { x, y, audience } = obj
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return null
  if (audience === undefined) return { type: 'signal', x, y }
  if (audience !== 'master') return null
  return { type: 'signal', x, y, audience }
}

/**
 * Pedido de passagem. `exitId` é opcional; presente, tem de ser texto curto —
 * qualquer outra coisa recusa a mensagem inteira, em vez de cair calada na
 * saída principal (o jogador escolheu uma porta e iria por outra).
 */
function parseTravelRequest(obj: Record<string, unknown>): PinTravelRequestMessage | null {
  const { pinId, exitId, tokenIds } = obj
  if (!isBoundedString(pinId, 1, REQ_ID_MAX_LENGTH)) return null
  const message: PinTravelRequestMessage = { type: 'pin.travel.request', pinId }
  if (exitId !== undefined) {
    if (!isBoundedString(exitId, 1, REQ_ID_MAX_LENGTH)) return null
    message.exitId = exitId
  }
  if (tokenIds !== undefined) {
    const ids = parseTravelTokenIds(tokenIds)
    if (ids === null) return null
    message.tokenIds = ids
  }
  return message
}

/**
 * A lista de fichas do pedido: 1 a `PIN_TRAVEL_MAX_TOKENS` ids curtos, sem
 * repetir. Fora disso a mensagem inteira é recusada — cair calado no grupo de
 * sempre levaria justamente quem o jogador NÃO escolheu.
 */
function parseTravelTokenIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > PIN_TRAVEL_MAX_TOKENS) return null
  const ids: string[] = []
  for (const id of value) {
    if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || ids.includes(id)) return null
    ids.push(id)
  }
  return ids
}

export function isDoorRequestHow(value: unknown): value is DoorRequestHow {
  return DOOR_REQUEST_HOWS.some((how) => how === value)
}

/**
 * Pedido da porta trancada: id de porta curto, um dos jeitos e, opcional, o
 * texto até `DOOR_REQUEST_TEXT_MAX_LENGTH` depois de aparado; qualquer outra
 * coisa recusa a mensagem. Texto só de espaço vale como sem texto.
 */
function parseDoorRequest(obj: Record<string, unknown>): DoorRequestMessage | null {
  const { wallId, how } = obj
  if (!isBoundedString(wallId, 1, REQ_ID_MAX_LENGTH) || !isDoorRequestHow(how)) return null
  const texto = optionalTrimmed(obj.texto, DOOR_REQUEST_TEXT_MAX_LENGTH)
  if (texto === null) return null
  return texto === '' ? { type: 'door.request', wallId, how } : { type: 'door.request', wallId, how, texto }
}

/** A resposta do mestre ao pedido da porta, como o jogador a recebe. */
export interface DoorRequestAnswerMessage {
  type: 'door.request.answer'
  answer: DoorRequestAnswer
  /** "Resposta só para <jogador>": o que o mestre escreveu, aparado. Ausente = só o veredito. */
  reply?: string
}

/**
 * Valida o `door.request.answer` que o jogador recebe. O `reply` sai aparado;
 * fora de forma, só espaço ou acima do teto, ele cai sozinho e o veredito
 * fica (como no `parseTokenActionHostMessage`). Mestre antigo não manda `reply`.
 */
export function parseDoorRequestAnswer(value: unknown): DoorRequestAnswerMessage | null {
  if (!isRecord(value) || value.type !== 'door.request.answer') return null
  const { answer, reply } = value
  if (answer !== 'opened' && answer !== 'denied') return null
  const said = isBoundedString(reply, 1, TOKEN_ACTION_REPLY_MAX_LENGTH) ? reply.trim() : ''
  return said === '' ? { type: 'door.request.answer', answer } : { type: 'door.request.answer', answer, reply: said }
}

/**
 * Edição do próprio token. Recusa a mensagem inteira quando qualquer campo
 * presente está malformado, e também quando ela não muda NADA — mensagem que
 * não pede nada não vale um broadcast.
 */
function parseTokenEdit(obj: Record<string, unknown>): TokenEditMessage | null {
  const { tokenId, name, image } = obj
  if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  const parsed: TokenEditMessage = { type: 'token.edit', tokenId }
  if (name !== undefined) {
    if (typeof name !== 'string') return null
    const trimmed = name.trim()
    // Mesmo limite do nome do jogador: é texto que o mestre vê na tela dele.
    if (trimmed.length < NAME_MIN_LENGTH || trimmed.length > NAME_MAX_LENGTH) return null
    parsed.name = trimmed
  }
  if (image !== undefined) {
    // Fronteira de segurança: só foto embutida. Caminho de disco, `http://` e
    // `javascript:` não casam com o padrão e a mensagem inteira cai.
    if (image !== null && !isTokenPhotoData(image)) return null
    parsed.image = image
  }
  if (parsed.name === undefined && parsed.image === undefined) return null
  return parsed
}

/**
 * Valida o `scene.alarm` que o jogador recebe, no molde do `scene.note`: forma
 * errada, texto vazio ou acima do teto recusam a mensagem inteira. Devolve
 * cópia só com os campos conhecidos.
 */
export function parseSceneAlarm(value: unknown): SceneAlarmMessage | null {
  if (!isRecord(value) || value.type !== 'scene.alarm') return null
  const { id, text } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, ALARM_MAX_LENGTH)) return null
  return { type: 'scene.alarm', id, text }
}

/** Valida o `scene.alarm.end`; `null` para qualquer outra forma. */
export function parseSceneAlarmEnd(value: unknown): SceneAlarmEndMessage | null {
  if (!isRecord(value) || value.type !== 'scene.alarm.end') return null
  const { id } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  return { type: 'scene.alarm.end', id }
}

/**
 * O motivo do `pin.travel.denied` que o jogador recebe: texto de 1 a
 * `TRAVEL_DENY_TEXT_MAX_LENGTH`. Qualquer outra coisa vale "sem motivo" — a
 * recusa continua valendo, só a frase não chega: o jogador precisa saber que
 * não passou mesmo que o motivo venha estragado.
 */
export function parseTravelDenyText(value: unknown): string | undefined {
  return isBoundedString(value, 1, TRAVEL_DENY_TEXT_MAX_LENGTH) ? value : undefined
}

/**
 * Valida o `scene.note` que o jogador recebe. O mestre é confiável, mas o
 * texto vai para a tela: forma errada, texto vazio ou acima do teto recusam a
 * mensagem inteira em vez de mostrar um pedaço. Devolve cópia só com os campos
 * conhecidos.
 */
export function parseSceneNote(value: unknown): SceneNoteMessage | null {
  if (!isRecord(value) || value.type !== 'scene.note') return null
  const { id, text, at } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, NOTE_MAX_LENGTH)) return null
  const sender = parseLetterSender(value)
  if (sender === null) return null
  const note: SceneNoteMessage = { type: 'scene.note', id, text }
  if (at !== undefined) {
    // Presente e fora da forma recusa inteiro, como o resto: hora torta no caderno é pior que recado nenhum.
    if (!isNoteTime(at)) return null
    note.at = at
  }
  // Só `true` marca: qualquer outro valor é recado comum, sem faixa.
  if (value.onlyYou === true) note.onlyYou = true
  return sender === undefined ? note : { ...note, ...sender }
}

function isNoteTime(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0
}

// ───────────────────────────────────────────────────────────────────────────
// SONS AO VIVO (Sistema 4, fatia F4; `docs/planos/sons-ao-vivo-2026-10-23.md`)
// ───────────────────────────────────────────────────────────────────────────

/** Instância de um toque: id opaco, curto e sem nada que vire caminho ou HTML. */
const FORMA_DA_INSTANCIA_DE_SOM = /^[A-Za-z0-9_-]{1,80}$/
/** Teto do `deslocamentoS` (uma semana): o loop longo continua cabendo, o número absurdo não. */
export const SOM_DESLOCAMENTO_MAX_S = 7 * 24 * 60 * 60
/** Teto do fade do `som.parar`: o padrão do motor é 150 ms. */
export const SOM_FADE_MAX_MS = 10_000
/** Quantos áudios um `som.precarregar` leva no máximo (os favoritos pequenos). */
export const SOM_PRECARGA_MAX = 32

/**
 * A fonte como atravessa a rede: só o id do áudio guardado (`<sha256>.<ext>`,
 * o mesmo nome que `/sons/<id>` serve). Nunca o nome do efeito, a pasta, a
 * `ref` do disco do mestre ou um caminho. YouTube (F6): só o id de 11
 * caracteres do vídeo e o trecho em segundos; nunca o link colado nem o nome.
 * O áudio do YouTube não passa pelo servidor da sala: cada aparelho abre o
 * player dele. Jogador antigo recusa o `som.tocar` com YouTube inteiro (fonte
 * de tipo que ele não conhece) e segue com o resto.
 *
 * Arquivo com trecho (29/10/2026): `inicioS` e `fimS`, de A até B, na mesma
 * forma do YouTube; ausentes = o som inteiro (o `som.tocar` de antes, sem
 * campo novo). O jogador de antes desta versão monta a fonte só com `tipo` e
 * `midia` e ignora o resto (`parseFonteDeSomNaRede` dele): toca o som
 * inteiro, sem quebrar.
 */
export type FonteDeSomNaRede = { tipo: 'arquivo'; midia: string; inicioS?: number; fimS?: number } | { tipo: 'youtube'; video: VideoDoYoutube; inicioS?: number; fimS?: number }

/**
 * Toca `fonte` como `instancia`; a mesma instância tocando antes é trocada por
 * esta. `deslocamentoS`: o loop pego no meio (quem entrou depois), contado de
 * A quando a fonte tem trecho; no loop, o jogador dá a volta pelo tamanho do
 * trecho (o arquivo inteiro, sem trecho). O nome do efeito NÃO vai: não estraga surpresa.
 */
export interface SomTocarMessage {
  type: 'som.tocar'
  instancia: string
  fonte: FonteDeSomNaRede
  volume: number
  loop: boolean
  deslocamentoS?: number
}

export interface SomPararMessage {
  type: 'som.parar'
  instancia: string
  fadeMs?: number
}

export interface SomPararTudoMessage {
  type: 'som.pararTudo'
}

export interface SomVolumeMessage {
  type: 'som.volume'
  instancia: string
  volume: number
}

/** Traz os bytes antes do clique (os favoritos pequenos, ao receber o mapa: F5). */
export interface SomPrecarregarMessage {
  type: 'som.precarregar'
  midias: string[]
}

/** Do mestre ao jogador e à tela da mesa. Nunca no sentido contrário. */
export type SomHostMessage = SomTocarMessage | SomPararMessage | SomPararTudoMessage | SomVolumeMessage | SomPrecarregarMessage

/** Por que o som não tocou no aparelho: lista fechada (a do motor, `lib/sons/aoVivo/motor.ts`). */
export const MOTIVOS_DA_FALHA_DO_SOM = ['sem-gesto', 'atrasado', 'nao-carregou', 'fonte-invalida', 'fonte-sem-suporte', 'limite-de-loops', 'youtube-bloqueado', 'youtube-indisponivel'] as const
export type MotivoDaFalhaDoSom = (typeof MOTIVOS_DA_FALHA_DO_SOM)[number]

/**
 * Do jogador (ou da TV) ao mestre: aquele toque não soou aqui. O "não tocou
 * para N" do botão. FORA da união `PlayerMessage` de propósito: a sessão nunca
 * a vê (a ponte do mestre lê antes, com `parseSomFalhou`), e a `routeMessage`
 * da sessão cobre a união inteira.
 */
export interface SomFalhouMessage {
  type: 'som.falhou'
  instancia: string
  motivo: MotivoDaFalhaDoSom
}

function ehInstanciaDeSom(value: unknown): value is string {
  return typeof value === 'string' && FORMA_DA_INSTANCIA_DE_SOM.test(value)
}

function ehVolumeDeSom(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= 1
}

function ehMotivoDaFalhaDoSom(value: unknown): value is MotivoDaFalhaDoSom {
  return typeof value === 'string' && MOTIVOS_DA_FALHA_DO_SOM.some((motivo) => motivo === value)
}

/** Segundos de um trecho (YouTube ou arquivo): número finito de 0 até o teto do deslocamento. */
function ehSegundoDoTrecho(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= SOM_DESLOCAMENTO_MAX_S
}

/** O trecho de A até B na fonte; `null` = início ou fim torto (ou o fim no início ou antes), e a fonte é recusada inteira. */
function parseTrechoNaRede(value: Record<string, unknown>): { inicioS?: number; fimS?: number } | null {
  const { inicioS, fimS } = value
  if (inicioS !== undefined && !ehSegundoDoTrecho(inicioS)) return null
  if (fimS !== undefined && (!ehSegundoDoTrecho(fimS) || fimS <= (inicioS ?? 0))) return null
  return { ...(inicioS === undefined ? {} : { inicioS }), ...(fimS === undefined ? {} : { fimS }) }
}

/** O YouTube na rede: id conferido (11 caracteres da forma do YouTube) e trecho em segundos; início ou fim torto recusa inteiro. */
function parseFonteDoYoutubeNaRede(value: Record<string, unknown>): FonteDeSomNaRede | null {
  const { video } = value
  if (!ehVideoDoYoutube(video)) return null
  const trecho = parseTrechoNaRede(value)
  return trecho === null ? null : { tipo: 'youtube', video, ...trecho }
}

/** O arquivo na rede: o id do áudio guardado e o trecho, com a mesma regra do YouTube (torto recusa inteiro). */
function parseFonteDeSomNaRede(value: unknown): FonteDeSomNaRede | null {
  if (!isRecord(value)) return null
  if (value.tipo === 'youtube') return parseFonteDoYoutubeNaRede(value)
  const { midia } = value
  if (value.tipo !== 'arquivo' || !ehIdDeAudio(midia)) return null
  const trecho = parseTrechoNaRede(value)
  return trecho === null ? null : { tipo: 'arquivo', midia, ...trecho }
}

function parseSomTocar(value: Record<string, unknown>): SomTocarMessage | null {
  const { instancia, volume, loop, deslocamentoS } = value
  const fonte = parseFonteDeSomNaRede(value.fonte)
  if (!ehInstanciaDeSom(instancia) || fonte === null || !ehVolumeDeSom(volume) || typeof loop !== 'boolean') return null
  const msg: SomTocarMessage = { type: 'som.tocar', instancia, fonte, volume, loop }
  if (deslocamentoS === undefined) return msg
  // Presente e fora da forma recusa inteiro, como a hora do recado.
  if (!isFiniteNumber(deslocamentoS) || deslocamentoS < 0 || deslocamentoS > SOM_DESLOCAMENTO_MAX_S) return null
  return { ...msg, deslocamentoS }
}

function parseSomParar(value: Record<string, unknown>): SomPararMessage | null {
  const { instancia, fadeMs } = value
  if (!ehInstanciaDeSom(instancia)) return null
  if (fadeMs === undefined) return { type: 'som.parar', instancia }
  if (!isFiniteNumber(fadeMs) || fadeMs < 0 || fadeMs > SOM_FADE_MAX_MS) return null
  return { type: 'som.parar', instancia, fadeMs }
}

function parseSomPrecarregar(value: Record<string, unknown>): SomPrecarregarMessage | null {
  const { midias } = value
  if (!Array.isArray(midias) || midias.length === 0 || midias.length > SOM_PRECARGA_MAX) return null
  const ids: string[] = []
  for (const midia of midias) {
    if (!ehIdDeAudio(midia)) return null
    if (!ids.includes(midia)) ids.push(midia)
  }
  return { type: 'som.precarregar', midias: ids }
}

/**
 * Valida a mensagem de som que o jogador (ou a TV) recebe. O mestre é
 * confiável, mas o que passa daqui vira fetch de `/sons/<id>` e ganho de
 * áudio: forma errada, id torto, volume fora de 0 a 1, NaN, Infinity ou fonte
 * de tipo inesperado recusam a mensagem inteira, sem exceção. Devolve cópia só
 * com os campos conhecidos.
 */
export function parseSomHostMessage(value: unknown): SomHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'som.tocar':
      return parseSomTocar(value)
    case 'som.parar':
      return parseSomParar(value)
    case 'som.pararTudo':
      return { type: 'som.pararTudo' }
    case 'som.volume':
      return ehInstanciaDeSom(value.instancia) && ehVolumeDeSom(value.volume) ? { type: 'som.volume', instancia: value.instancia, volume: value.volume } : null
    case 'som.precarregar':
      return parseSomPrecarregar(value)
    default:
      return null
  }
}

/** Valida o `som.falhou` que chega ao mestre: instância na forma e motivo da lista fechada; o resto cai fora. */
export function parseSomFalhou(value: unknown): SomFalhouMessage | null {
  if (!isRecord(value) || value.type !== 'som.falhou') return null
  const { instancia, motivo } = value
  if (!ehInstanciaDeSom(instancia) || !ehMotivoDaFalhaDoSom(motivo)) return null
  return { type: 'som.falhou', instancia, motivo }
}

function isAbaloSeta(value: unknown): value is AbaloSeta {
  return typeof value === 'string' && ABALO_SETAS.some((seta) => seta === value)
}

/**
 * Valida o `pin.show` que o jogador recebe. Devolve cópia só com os campos do
 * cartão. Pino de viagem, tipo ou símbolo desconhecido e forma errada recusam
 * a mensagem inteira; imagem em texto que não é data URL vira `null` — o
 * `<img>` do jogador nunca recebe caminho do disco do mestre nem outro esquema.
 */
export function parsePinShow(value: unknown): PinShowMessage | null {
  if (!isRecord(value) || value.type !== 'pin.show' || !isRecord(value.pin)) return null
  const { id, kind, icon, description, image } = value.pin
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (kind !== 'exclamacao' && kind !== 'interrogacao') return null
  if (typeof description !== 'string') return null
  if (image !== null && typeof image !== 'string') return null
  if (icon !== undefined && !isPinIcon(icon)) return null
  const pin: PinCard = { id, kind, description, image: isPlayerSafePinImage(image) ? image : null }
  if (icon !== undefined) pin.icon = icon
  return { type: 'pin.show', pin }
}

/**
 * Valida o `abalo` que o jogador recebe. Mesma regra do recado: forma errada,
 * texto vazio ou acima do teto recusam a mensagem inteira. A `seta` que este
 * jogador não conhece (mestre mais novo) cai sozinha — o texto ainda vale.
 * Devolve cópia só com os campos conhecidos.
 */
export function parseAbalo(value: unknown): AbaloMessage | null {
  if (!isRecord(value) || value.type !== 'abalo') return null
  const { id, text, at, forte, seta } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, NOTE_MAX_LENGTH)) return null
  if (!isNoteTime(at) || typeof forte !== 'boolean') return null
  const parsed: AbaloMessage = { type: 'abalo', id, text, at, forte }
  if (forte && isAbaloSeta(seta)) parsed.seta = seta
  return parsed
}

/**
 * CORREIO: `from` e `via` do bilhete entregue. `undefined` = nenhum dos dois
 * (recado do mestre); `null` = um só, nome fora da forma ou meio desconhecido —
 * recusa o recado inteiro, como a cor do laser: remetente pela metade mentiria.
 */
function parseLetterSender(value: Record<string, unknown>): { from: string; via: LetterVia } | null | undefined {
  const { from, via } = value
  if (from === undefined && via === undefined) return undefined
  if (!isRoomName(from) || !isLetterVia(via)) return null
  return { from, via }
}

function parseNoteEntry(value: unknown): NoteEntry | null {
  if (!isRecord(value)) return null
  const { id, text, at } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || !isBoundedString(text, 1, NOTE_MAX_LENGTH) || !isNoteTime(at)) return null
  const sender = parseLetterSender(value)
  if (sender === null) return null
  return sender === undefined ? { id, text, at } : { id, text, at, ...sender }
}

/** O resultado do teste secreto vale: inteiro dentro da faixa. */
export function isSecretCheckResult(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= SECRET_CHECK_RESULT_MIN && value <= SECRET_CHECK_RESULT_MAX
}

/**
 * Valida o `secret.check` que o jogador recebe. Devolve cópia só com `id` e
 * `label`: campo a mais (uma lista de quem mais foi escolhido) não chega à tela.
 */
export function parseSecretCheck(value: unknown): SecretCheckMessage | null {
  if (!isRecord(value) || value.type !== 'secret.check') return null
  const { id, label } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(label, 1, SECRET_CHECK_LABEL_MAX_LENGTH)) return null
  return { type: 'secret.check', id, label }
}

/** Valida o `secret.check.closed` que o jogador recebe. */
export function parseSecretCheckClosed(value: unknown): SecretCheckClosedMessage | null {
  if (!isRecord(value) || value.type !== 'secret.check.closed') return null
  return isBoundedString(value.id, 1, REQ_ID_MAX_LENGTH) ? { type: 'secret.check.closed', id: value.id } : null
}

/**
 * Valida o `noise` que o jogador recebe. Devolve cópia só com `id` e `dir`:
 * campo a mais (uma posição, um nome) não chega ao estado da tela.
 */
export function parseNoiseMessage(value: unknown): NoiseMessage | null {
  if (!isRecord(value) || value.type !== 'noise') return null
  const { id, dir } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isNoiseDirection(dir)) return null
  return { type: 'noise', id, dir }
}

/**
 * Valida o `party.update` que o jogador recebe. Os nomes vão para a tela:
 * qualquer membro malformado (nome vazio ou acima do teto, `where` fora dos
 * três) recusa a lista inteira em vez de mostrar metade do grupo. Devolve
 * cópia só com os campos conhecidos: um `sceneId` que viesse junto não passa.
 */
export function parsePartyUpdate(value: unknown): PartyUpdateMessage | null {
  if (!isRecord(value) || value.type !== 'party.update') return null
  const { members } = value
  if (!Array.isArray(members) || members.length > PARTY_MAX_MEMBERS) return null
  const parsed: PartyMember[] = []
  for (const member of members) {
    if (!isRecord(member)) return null
    const { playerId, name, where } = member
    if (!isBoundedString(playerId, 1, REQ_ID_MAX_LENGTH)) return null
    if (!isBoundedString(name, NAME_MIN_LENGTH, NAME_MAX_LENGTH + PARTY_NAME_SUFFIX_MAX)) return null
    if (where !== 'aqui' && where !== 'longe' && where !== 'fora') return null
    const { tokenIds } = member
    if (tokenIds === undefined) {
      parsed.push({ playerId, name, where })
      continue
    }
    if (!Array.isArray(tokenIds) || tokenIds.length === 0 || tokenIds.length > PARTY_TOKEN_IDS_MAX) return null
    if (!tokenIds.every((id: unknown): id is string => isBoundedString(id, 1, REQ_ID_MAX_LENGTH))) return null
    parsed.push({ playerId, name, where, tokenIds: [...tokenIds] })
  }
  return { type: 'party.update', members: parsed }
}

/**
 * Valida o `seat.options` que o jogador recebe. Os nomes vão para a tela: item
 * malformado (id ou nome vazio, nome acima do teto) ou lista acima do teto
 * recusam a lista inteira. Devolve cópia só com id e nome.
 */
export function parseSeatOptions(value: unknown): SeatOptionsMessage | null {
  if (!isRecord(value) || value.type !== 'seat.options') return null
  const { tokens } = value
  if (!Array.isArray(tokens) || tokens.length > SEAT_OPTIONS_MAX) return null
  const parsed: SeatOption[] = []
  for (const item of tokens) {
    if (!isRecord(item)) return null
    const { tokenId, name } = item
    if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
    if (!isBoundedString(name, 1, SEAT_OPTION_NAME_MAX_LENGTH)) return null
    parsed.push({ tokenId, name })
  }
  return { type: 'seat.options', tokens: parsed }
}

export type PointActionReply = Extract<HostMessage, { type: 'point.action.answer' } | { type: 'point.action.rejected' }>

/**
 * Valida a resposta (ou a recusa) da AÇÃO NO PONTO que o jogador recebe.
 * Qualquer valor fora do conhecido recusa a mensagem inteira: o texto que o
 * jogador lê sai daqui, e um "talvez" não pode virar "O mestre viu".
 */
export function parsePointActionReply(value: unknown): PointActionReply | null {
  if (!isRecord(value)) return null
  if (value.type === 'point.action.answer') {
    const { action, answer } = value
    if (!isPointActionKind(action) || (answer !== 'nothing' && answer !== 'seen')) return null
    return { type: 'point.action.answer', action, answer }
  }
  if (value.type === 'point.action.rejected') {
    const { reason } = value
    if (!isPointActionRejection(reason)) return null
    return { type: 'point.action.rejected', reason }
  }
  return null
}

/**
 * Valida o caderno que o jogador recebe. Até `NOTEBOOK_MAX_NOTES` itens, cada
 * um com id, texto dentro do teto e hora; um item ruim recusa a mensagem
 * inteira (não mostra caderno pela metade). Devolve cópia só com os campos
 * conhecidos.
 */
export function parseNotebook(value: unknown): NotebookMessage | null {
  if (!isRecord(value) || value.type !== 'notes.book') return null
  const { notes } = value
  if (!Array.isArray(notes) || notes.length > NOTEBOOK_MAX_NOTES) return null
  const parsed: NoteEntry[] = []
  for (const item of notes) {
    const entry = parseNoteEntry(item)
    if (entry === null) return null
    parsed.push(entry)
  }
  const { unread } = value
  if (unread === undefined) return { type: 'notes.book', notes: parsed }
  if (!Array.isArray(unread) || unread.length > NOTEBOOK_MAX_NOTES) return null
  // Só vale marcar o que está no caderno: id solto não acende ponto de nada.
  const known = new Set(parsed.map((entry) => entry.id))
  const marked: string[] = []
  for (const id of unread) {
    if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
    if (known.has(id)) marked.push(id)
  }
  return { type: 'notes.book', notes: parsed, unread: marked }
}

/**
 * Valida a fila de quem esteve fora. De 1 a `AWAY_NOTES_MAX` itens (fila vazia
 * não abre cartão), cada um com id, texto dentro do teto e hora; um item ruim
 * recusa a mensagem inteira. Devolve cópia só com os campos conhecidos.
 */
export function parseNotesAway(value: unknown): NotesAwayMessage | null {
  if (!isRecord(value) || value.type !== 'notes.away') return null
  const { notes } = value
  if (!Array.isArray(notes) || notes.length === 0 || notes.length > AWAY_NOTES_MAX) return null
  const parsed: NoteEntry[] = []
  for (const item of notes) {
    const entry = parseNoteEntry(item)
    if (entry === null) return null
    parsed.push(entry)
  }
  return { type: 'notes.away', notes: parsed }
}

/** Folga para o sufixo que o host põe em nome repetido ("Ana (2)", ver `uniqueName`). */
const NAME_SUFFIX_ROOM = 8

/** Nome de jogador como o host o manda (com o sufixo de nome repetido). */
export function isRoomName(value: unknown): value is string {
  return isBoundedString(value, NAME_MIN_LENGTH, NAME_MAX_LENGTH + NAME_SUFFIX_ROOM)
}

/** Teto de menções numa mensagem do CHAT: o Grupo inteiro mais o mestre. */
export const CHAT_MENTIONS_MAX = PARTY_MAX_MEMBERS + 1

/** Lista de menções do CHAT: até `CHAT_MENTIONS_MAX` nomes na forma da sala. */
export function isChatMentionList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= CHAT_MENTIONS_MAX && value.every(isRoomName)
}

/** Teto da lista de colegas: bem acima de uma mesa real, abaixo de um host hostil inflando a tela. */
const CLUE_PEERS_MAX = 64

function parseClueEntry(value: unknown): ClueEntry | null {
  if (!isRecord(value)) return null
  const { id, title, text, image, at, from } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(title, 1, CLUE_TITLE_MAX_LENGTH)) return null
  if (!isBoundedString(text, 0, CLUE_TEXT_MAX_LENGTH)) return null
  // Fronteira de segurança: só foto embutida. Caminho de disco, `http://` e
  // `file://` recusam a pista inteira — o `<img>` do jogador não abre nada disso.
  let photo: string | null = null
  if (image !== null) {
    if (typeof image !== 'string' || !isPlayerSafePinImage(image)) return null
    photo = image
  }
  if (!isNoteTime(at)) return null
  const entry: ClueEntry = { id, title, text, image: photo, at }
  const { place } = value
  if (place !== undefined) {
    if (!isBoundedString(place, 1, REQ_ID_MAX_LENGTH)) return null
    entry.place = place
  }
  if (value.tipo === 'cenario' || value.tipo === 'fala') entry.tipo = value.tipo
  if (entry.tipo === 'fala' && value.quem !== undefined) {
    if (!isBoundedString(value.quem, 1, CLUE_TITLE_MAX_LENGTH)) return null
    entry.quem = value.quem
  }
  if (from === undefined) return entry
  if (!isRoomName(from)) return null
  return { ...entry, from }
}

/**
 * Valida as mensagens de MINHAS PISTAS que o jogador recebe. Mesma regra do
 * caderno de recados: forma errada, pista ruim ou lista acima do teto recusam
 * a mensagem inteira. Devolve cópia só com os campos conhecidos — posição, id
 * de pino ou de cena que viessem juntos ficam para trás.
 */
export function parseClueMessage(value: unknown): ClueHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'clue.added': {
      const clue = parseClueEntry(value.clue)
      return clue === null ? null : { type: 'clue.added', clue }
    }
    case 'clues.book': {
      const { clues } = value
      if (!Array.isArray(clues) || clues.length > CLUEBOOK_MAX_CLUES) return null
      const parsed: ClueEntry[] = []
      for (const item of clues) {
        const clue = parseClueEntry(item)
        if (clue === null) return null
        parsed.push(clue)
      }
      return { type: 'clues.book', clues: parsed }
    }
    case 'clue.shown': {
      const { from } = value
      const clue = parseClueEntry(value.clue)
      if (clue === null || !isRoomName(from)) return null
      return { type: 'clue.shown', from, clue }
    }
    case 'clue.peers': {
      const { names } = value
      if (!Array.isArray(names) || names.length > CLUE_PEERS_MAX) return null
      const parsed: string[] = []
      for (const name of names) {
        if (!isRoomName(name)) return null
        parsed.push(name)
      }
      return { type: 'clue.peers', names: parsed }
    }
    case 'clue.show.result': {
      const { to, ok, reason } = value
      if (!isRoomName(to) || typeof ok !== 'boolean' || (reason !== undefined && typeof reason !== 'string')) return null
      // Motivo que este jogador não conhece (mestre mais novo) vira a recusa comum.
      return !ok && reason === 'too_soon' ? { type: 'clue.show.result', to, ok, reason } : { type: 'clue.show.result', to, ok }
    }
    default:
      return null
  }
}

function isWholeNumberIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function parseColecaoProgresso(value: unknown): ColecaoProgresso | null {
  if (!isRecord(value)) return null
  const { nome, total, partes, completa, inteira } = value
  if (!isBoundedString(nome, 1, COLECAO_NOME_MAX_LENGTH)) return null
  if (!isWholeNumberIn(total, 1, COLECAO_MAX_PARTES) || typeof completa !== 'boolean') return null
  if (!Array.isArray(partes) || partes.length > total) return null
  const pecas: ColecaoPeca[] = []
  for (const item of partes) {
    if (!isRecord(item)) return null
    const { parte, clueId } = item
    if (!isWholeNumberIn(parte, 1, total) || !isBoundedString(clueId, 1, REQ_ID_MAX_LENGTH)) return null
    pecas.push({ parte, clueId })
  }
  const progresso: ColecaoProgresso = { nome, total, partes: pecas, completa }
  // A frase só vale na coleção completa: numa incompleta ela nem entra no estado da tela.
  if (!completa || inteira === undefined) return progresso
  if (!isBoundedString(inteira, 1, CLUE_TEXT_MAX_LENGTH)) return null
  return { ...progresso, inteira }
}

/**
 * Valida `colecoes` que o jogador recebe. Forma errada, peça fora do total ou
 * lista acima do teto recusam a mensagem inteira; campo a mais (cena, pino,
 * posição) fica para trás.
 */
export function parseColecoesMessage(value: unknown): ColecoesMessage | null {
  if (!isRecord(value) || value.type !== 'colecoes') return null
  const { colecoes } = value
  if (!Array.isArray(colecoes) || colecoes.length > COLECOES_MAX) return null
  const parsed: ColecaoProgresso[] = []
  for (const item of colecoes) {
    const colecao = parseColecaoProgresso(item)
    if (colecao === null) return null
    parsed.push(colecao)
  }
  return { type: 'colecoes', colecoes: parsed }
}

/**
 * Valida `condicoes.criadas` que o jogador recebe: tolerante como a lista da
 * batalha (a criada torta sai calada, o teto é o do catálogo) e de novo no
 * recorte do jogador (`condicaoParaOJogador`), nunca do fio. Sem lista, recusa.
 */
export function parseCondicoesCriadasMessage(value: unknown): CondicoesCriadasMessage | null {
  if (!isRecord(value) || value.type !== 'condicoes.criadas' || !Array.isArray(value.condicoes)) return null
  return { type: 'condicoes.criadas', condicoes: lerCatalogoDeCondicoes(value.condicoes).map(condicaoParaOJogador) }
}

/** PASSAR O MAPA: valida `map.shared`, `map.share.result` e `map.given` que o jogador recebe. Campo a mais sai. */
export function parseMapShareMessage(value: unknown): MapShareHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'map.given':
      return { type: 'map.given' }
    case 'map.shared':
      return isRoomName(value.from) ? { type: 'map.shared', from: value.from } : null
    case 'map.share.result': {
      const { to, ok, reason } = value
      if (!isRoomName(to) || typeof ok !== 'boolean' || (reason !== undefined && typeof reason !== 'string')) return null
      // Mesma regra da pista: motivo que este jogador não conhece vira a recusa comum.
      return !ok && reason === 'too_soon' ? { type: 'map.share.result', to, ok, reason } : { type: 'map.share.result', to, ok }
    }
    default:
      return null
  }
}

/** Lista de nomes na sala, até `CLUE_PEERS_MAX`; um nome ruim recusa a lista inteira. */
function parseRoomNames(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > CLUE_PEERS_MAX) return null
  const parsed: string[] = []
  for (const name of value) {
    if (!isRoomName(name)) return null
    parsed.push(name)
  }
  return parsed
}

/**
 * Valida as mensagens do CORREIO que o jogador recebe (a entrega vem por
 * `parseSceneNote`). Mesma regra de MINHAS PISTAS: forma errada recusa a
 * mensagem inteira, e sai só com os campos conhecidos.
 */
export function parseLetterMessage(value: unknown): LetterHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'letter.peers': {
      const names = parseRoomNames(value.names)
      return names === null ? null : { type: 'letter.peers', names }
    }
    case 'letter.send.result': {
      const { to, ok, reason } = value
      if (!isRoomName(to) || typeof ok !== 'boolean' || (reason !== undefined && typeof reason !== 'string')) return null
      // Motivo que este jogador não conhece (mestre mais novo) vira a recusa comum.
      if (ok || (reason !== 'too_soon' && reason !== 'full')) return { type: 'letter.send.result', to, ok }
      return { type: 'letter.send.result', to, ok, reason }
    }
    default:
      return null
  }
}

/**
 * Uma linha do CHAT, da rede ou do disco do mestre (`lib/chatStore.ts`):
 * forma errada vira `null`; sai só com os campos conhecidos.
 */
export function parseChatEntry(value: unknown): ChatEntry | null {
  if (!isRecord(value)) return null
  const { id, at, from, text, mentions, fromMaster } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || !isFiniteNumber(at) || !isRoomName(from)) return null
  if (!isBoundedString(text, 1, CHAT_TEXT_MAX_LENGTH) || !isChatMentionList(mentions)) return null
  // Só o `true` marca: qualquer outro valor é linha de jogador.
  return fromMaster === true ? { id, at, from, text, mentions: [...mentions], fromMaster } : { id, at, from, text, mentions: [...mentions] }
}

/**
 * Valida as mensagens do CHAT que o jogador recebe. `chat.msg` torta recusa a
 * mensagem inteira; no `chat.history`, a linha torta cai sozinha e o resto
 * fica (no máximo `CHAT_HISTORY_MAX`, as mais novas). Sai só com os campos
 * conhecidos: uma cena que viesse junto fica para trás. Motivo de recusa
 * desconhecido vira a recusa comum.
 */
export function parseChatMessage(value: unknown): ChatHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'chat.history': {
      const { channel, messages } = value
      if (!isChatChannel(channel) || !Array.isArray(messages)) return null
      const parsed: ChatEntry[] = []
      for (const item of messages.slice(-CHAT_HISTORY_MAX)) {
        const entry = parseChatEntry(item)
        if (entry !== null) parsed.push(entry)
      }
      return { type: 'chat.history', channel, messages: parsed }
    }
    case 'chat.msg': {
      const { channel } = value
      const msg = parseChatEntry(value.msg)
      return isChatChannel(channel) && msg !== null ? { type: 'chat.msg', channel, msg } : null
    }
    case 'chat.delete': {
      const { channel, id } = value
      return isChatChannel(channel) && isBoundedString(id, 1, REQ_ID_MAX_LENGTH) ? { type: 'chat.delete', channel, id } : null
    }
    case 'chat.send.result': {
      const { reqId, ok, reason } = value
      if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH) || typeof ok !== 'boolean') return null
      if (reason !== undefined && typeof reason !== 'string') return null
      if (ok || (reason !== 'too_soon' && reason !== 'no_scene' && reason !== 'not_seated')) return { type: 'chat.send.result', reqId, ok }
      return { type: 'chat.send.result', reqId, ok, reason }
    }
    default:
      return null
  }
}

/**
 * Pedido de ação sobre uma ficha. Ação fora da lista, texto ausente, que não é
 * texto, só de espaço ou acima do teto recusam a mensagem inteira: "Falar" e
 * "Ação" sem dizer o quê não são pedido. O texto sai aparado.
 */
function parseTokenActionRequest(obj: Record<string, unknown>): TokenActionRequestMessage | null {
  const { reqId, tokenId, action, text } = obj
  if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isTokenAction(action)) return null
  if (!isBoundedString(text, 1, TOKEN_ACTION_TEXT_MAX_LENGTH)) return null
  const trimmed = text.trim()
  return trimmed === '' ? null : { type: 'token.action', reqId, tokenId, action, text: trimmed }
}

/**
 * Valida a volta do pedido de ação que o jogador recebe. Devolve cópia só com
 * os campos conhecidos: nome, cena ou posição que viessem juntos ficam para
 * trás. Motivo de recusa que esta versão não conhece vira `unavailable`.
 * O `reply` sai aparado; fora de forma, só espaço ou acima do teto, ele cai
 * sozinho e o veredito fica: sem o veredito o jogador esperaria para sempre.
 */
export function parseTokenActionHostMessage(value: unknown): TokenActionHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'token.action.notice') {
    const { from, action, tokenId, text } = value
    if (!isRoomName(from) || !isTokenAction(action) || !isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
    if (!isBoundedString(text, 1, TOKEN_ACTION_TEXT_MAX_LENGTH) || text.trim() === '') return null
    return { type: 'token.action.notice', from, action, tokenId, text: text.trim() }
  }
  const { reqId, reply } = value
  if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH)) return null
  if (value.type === 'token.action.answer') {
    if (typeof value.accepted !== 'boolean') return null
    const said = isBoundedString(reply, 1, TOKEN_ACTION_REPLY_MAX_LENGTH) ? reply.trim() : ''
    return said === '' ? { type: 'token.action.answer', reqId, accepted: value.accepted } : { type: 'token.action.answer', reqId, accepted: value.accepted, reply: said }
  }
  if (value.type === 'token.action.rejected') {
    const reason = isTokenActionRejection(value.reason) ? value.reason : 'unavailable'
    return { type: 'token.action.rejected', reqId, reason }
  }
  return null
}

/**
 * Texto opcional do jogador: ausente vale ausente; presente tem de ser texto
 * até `max` DEPOIS de aparado. `''` = sem texto (o campo some); `null` =
 * malformado (a mensagem inteira cai).
 */
function optionalTrimmed(value: unknown, max: number): string | null {
  if (value === undefined) return ''
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length <= max ? trimmed : null
}

/**
 * "Espero aqui". Prazo fora da faixa, colega ou lugar que não são texto ou
 * passam do teto recusam a mensagem inteira. Só espaço vale como vazio.
 * Devolve só os campos conhecidos: um "até" em hora absoluta ou um id de cena
 * que viessem juntos ficam para trás.
 */
function parseWaitSet(obj: Record<string, unknown>): WaitSetMessage | null {
  if (!isWaitMinutes(obj.minutes)) return null
  const who = optionalTrimmed(obj.who, NAME_MAX_LENGTH + NAME_SUFFIX_ROOM)
  const where = optionalTrimmed(obj.where, ESPERA_ONDE_MAX_LENGTH)
  if (who === null || where === null) return null
  const parsed: WaitSetMessage = { type: 'wait.set', minutes: obj.minutes }
  if (who !== '') parsed.who = who
  if (where !== '') parsed.where = where
  return parsed
}

function parseOwnWait(value: unknown): MinhaEspera | null {
  if (!isRecord(value)) return null
  const { who, where, remainingMs } = value
  if (!isFiniteNumber(remainingMs) || remainingMs < 0) return null
  const wait: MinhaEspera = { remainingMs }
  if (who !== undefined) {
    if (!isRoomName(who)) return null
    wait.who = who
  }
  if (where !== undefined) {
    if (!isBoundedString(where, 1, ESPERA_ONDE_MAX_LENGTH)) return null
    wait.where = where
  }
  return wait
}

/**
 * Valida o que o jogador recebe do ENCONTRO MARCADO. Mesma regra do caderno:
 * forma errada cai inteira; devolve só os campos conhecidos. No "chegou" o
 * nome do colega é obrigatório (é o aviso); nos outros, opcional.
 */
export function parseWaitHostMessage(value: unknown): WaitHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'wait.state') {
    if (value.wait === null) return { type: 'wait.state', wait: null }
    const wait = parseOwnWait(value.wait)
    return wait === null ? null : { type: 'wait.state', wait }
  }
  const reason = value.reason
  if (value.type !== 'wait.ended' || !isFimDaEsperaMotivo(reason)) return null
  const who = value.who
  let colega: string | undefined
  if (who !== undefined) {
    if (!isRoomName(who)) return null
    colega = who
  }
  if (reason === 'met') return colega === undefined ? null : { type: 'wait.ended', reason, who: colega }
  return colega === undefined ? { type: 'wait.ended', reason } : { type: 'wait.ended', reason, who: colega }
}

/**
 * CORREIO: o bilhete do jogador. Texto aparado entre 1 e
 * `LETTER_TEXT_MAX_LENGTH`, meio conhecido e nome na forma da sala; qualquer
 * outra coisa recusa a mensagem inteira.
 */
function parseLetterSend(obj: Record<string, unknown>): LetterSendMessage | null {
  const { to, via, text } = obj
  if (!isRoomName(to) || !isLetterVia(via) || typeof text !== 'string') return null
  const trimmed = text.trim()
  if (trimmed.length < 1 || trimmed.length > LETTER_TEXT_MAX_LENGTH) return null
  return { type: 'letter.send', to, via, text: trimmed }
}

/**
 * CHAT: a mensagem do jogador. Texto de 1 a `CHAT_TEXT_MAX_LENGTH` que não
 * fica vazio depois de limpo (`cleanChatText`), canal conhecido, `reqId` e
 * menções na forma da sala; qualquer outra coisa recusa a mensagem inteira.
 * Sai com o texto já limpo: controles e bidi não passam daqui.
 */
function parseChatSend(obj: Record<string, unknown>): ChatSendMessage | null {
  const { reqId, channel, text, mentions } = obj
  if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH) || !isChatChannel(channel)) return null
  if (!isBoundedString(text, 1, CHAT_TEXT_MAX_LENGTH) || !isChatMentionList(mentions)) return null
  const clean = cleanChatText(text)
  if (clean === '') return null
  return { type: 'chat.send', reqId, channel, text: clean, mentions: [...mentions] }
}

/**
 * Valida o que o jogador recebe do ESPIAR. Mesma regra do caderno: forma
 * errada, recorte ruim (`parseEspiada`) ou tempo fora de (0, teto] recusam a
 * mensagem inteira; devolve só os campos conhecidos — um nome de cena que
 * viesse junto fica para trás. Motivo de recusa desconhecido vira o genérico.
 */
export function parsePeekHostMessage(value: unknown): PeekHostMessage | null {
  if (!isRecord(value)) return null
  const { pinId } = value
  if (!isBoundedString(pinId, 1, REQ_ID_MAX_LENGTH)) return null
  if (value.type === 'pin.peek.rejected') {
    return { type: 'pin.peek.rejected', pinId, reason: value.reason === 'too_soon' ? 'too_soon' : 'unavailable' }
  }
  if (value.type !== 'pin.peek.view') return null
  const { durationMs } = value
  if (!isFiniteNumber(durationMs) || durationMs <= 0 || durationMs > ESPIAR_DURACAO_MAX_MS) return null
  const view = parseEspiada(value.view)
  return view === null ? null : { type: 'pin.peek.view', pinId, durationMs, view }
}

/** Cor do laser repassado: `#rrggbb`, a forma que `Token.color` grava. */
const LASER_COLOR_PATTERN = /^#[0-9a-f]{6}$/i

/**
 * Valida o `room.text` que o jogador recebe. Mesma regra do recado: forma
 * errada, texto vazio ou acima do teto recusam a mensagem inteira. O título
 * pode vir vazio (nome da Sala oculto do jogador).
 */
export function parseRoomText(value: unknown): RoomTextMessage | null {
  if (!isRecord(value) || value.type !== 'room.text') return null
  const { id, title, text } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(title, 0, ROOM_TEXT_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, ROOM_TEXT_MAX_LENGTH)) return null
  return { type: 'room.text', id, title, text }
}

/**
 * Valida o `snapshot.elsewhere` que o jogador recebe: lista de fichas dele em
 * outra cena, cada uma com id (do tamanho que o `view.switch` aceita de volta),
 * nome e Sala em texto ('' vale). Qualquer item fora da forma recusa a lista
 * inteira. Devolve cópia só com os três campos.
 */
export function parseElsewhere(value: unknown): OwnTokenElsewhere[] | null {
  if (!Array.isArray(value)) return null
  const parsed: OwnTokenElsewhere[] = []
  for (const item of value) {
    if (!isRecord(item)) return null
    const { tokenId, name, room } = item
    if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH) || typeof name !== 'string' || typeof room !== 'string') return null
    parsed.push({ tokenId, name, room })
  }
  return parsed
}

/**
 * O corpo do laser, nos dois sentidos: `off: true` ou 1 a
 * `LASER_MAX_POINTS_PER_MESSAGE` pontos finitos. Devolve cópia só com `x`/`y`.
 */
function parseLaserBody(value: Record<string, unknown>): LaserMessage | null {
  if (value.off === true) return { type: 'laser', off: true }
  const { points } = value
  if (!Array.isArray(points) || points.length === 0 || points.length > LASER_MAX_POINTS_PER_MESSAGE) return null
  const parsed: RegionPoint[] = []
  for (const point of points) {
    if (!isRecord(point) || !isFiniteNumber(point.x) || !isFiniteNumber(point.y)) return null
    parsed.push({ x: point.x, y: point.y })
  }
  return { type: 'laser', points: parsed }
}

/**
 * Valida a mensagem `laser` que o jogador recebe (objeto já desserializado).
 * Sem `from` nem `color` é o laser do mestre; com os dois, o de outro jogador
 * (`RelayedLaserMessage`). Um só dos dois, nome fora do teto, cor fora de
 * `#rrggbb` ou `key` torta recusam a mensagem inteira — a cor vai direto para
 * o desenho. Nome vazio só vale com `key`: sem ela, é o nome que separa o rastro.
 */
export function parseLaserMessage(value: unknown): LaserMessage | RelayedLaserMessage | null {
  if (!isRecord(value) || value.type !== 'laser') return null
  const body = parseLaserBody(value)
  if (body === null) return null
  const { from, color, key } = value
  if (from === undefined && color === undefined) return body
  if (key !== undefined && !isBoundedString(key, 1, REQ_ID_MAX_LENGTH)) return null
  const minFrom = key === undefined ? NAME_MIN_LENGTH : 0
  if (!isBoundedString(from, minFrom, NAME_MAX_LENGTH + NAME_SUFFIX_ROOM)) return null
  if (typeof color !== 'string' || !LASER_COLOR_PATTERN.test(color)) return null
  return key === undefined ? { ...body, from, color } : { ...body, from, color, key }
}

function parseDestinationMark(value: unknown): DestinationMark | null {
  if (!isRecord(value)) return null
  const { x, y, from, color, mine } = value
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isRoomName(from) || typeof mine !== 'boolean') return null
  // A cor vai direto para o desenho: só `#rrggbb`.
  if (typeof color !== 'string' || !SIGNAL_COLOR_PATTERN.test(color)) return null
  return { x, y, from, color, mine }
}

/**
 * Valida a lista de marcas que o jogador recebe. Mesma regra das outras
 * listas: acima do teto ou com uma marca torta, recusa inteira (não mostra
 * lista pela metade). Devolve cópia só com os campos conhecidos.
 */
export function parseDestinationsMessage(value: unknown): DestinationsMessage | null {
  if (!isRecord(value) || value.type !== 'destinations') return null
  const { marks } = value
  if (!Array.isArray(marks) || marks.length > MAX_DESTINATION_MARKS) return null
  const parsed: DestinationMark[] = []
  for (const item of marks) {
    const mark = parseDestinationMark(item)
    if (mark === null) return null
    parsed.push(mark)
  }
  return { type: 'destinations', marks: parsed }
}

/**
 * Teto da lista `places`: bem acima do que o host guarda por jogador (8), bem
 * abaixo de um host hostil inflando a memória da tela.
 */
export const PLACES_MAX = 32

/** Os campos de LUGARES de um snapshot, já conferidos. */
export interface SnapshotPlaces {
  place?: string
  places?: string[]
}

/**
 * Valida `place` e `places` do snapshot que o jogador recebe. Ausentes valem
 * (mestre antigo); presentes e tortos — id que não é texto curto, lista acima
 * do teto ou com item torto — devolvem `null`; o jogador ignora os dois e
 * fica com o resto da tela (leitor tolerante, Fase 2 da arrumação).
 */
export function parseSnapshotPlaces(value: Record<string, unknown>): SnapshotPlaces | null {
  const { place, places } = value
  const parsed: SnapshotPlaces = {}
  if (place !== undefined) {
    if (!isBoundedString(place, 1, REQ_ID_MAX_LENGTH)) return null
    parsed.place = place
  }
  if (places !== undefined) {
    if (!Array.isArray(places) || places.length > PLACES_MAX) return null
    const ids: string[] = []
    for (const id of places) {
      if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
      ids.push(id)
    }
    parsed.places = ids
  }
  return parsed
}

function parseDestination(value: Record<string, unknown>): DestinationMessage | null {
  if (value.clear === true) return { type: 'destination', clear: true }
  if (value.clear !== undefined) return null
  return isFiniteNumber(value.x) && isFiniteNumber(value.y) ? { type: 'destination', x: value.x, y: value.y } : null
}

function parseDiceRollEntry(value: unknown): DiceRollEntry | null {
  if (!isRecord(value)) return null
  const request = parseDiceRequest(value)
  if (request === null) return null
  const { id, from, master, results, total, at } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || !isRoomName(from) || !isNoteTime(at)) return null
  if (master !== undefined && (master !== true || from !== MASTER_ROLLER_NAME)) return null
  // Uma face por dado, cada uma de 1 a `sides`, e o total que elas dão: rolagem incoerente não vai à tela.
  if (!Array.isArray(results) || results.length !== request.count) return null
  const faces: number[] = []
  for (const face of results) {
    if (typeof face !== 'number' || !Number.isInteger(face) || face < 1 || face > request.sides) return null
    faces.push(face)
  }
  if (typeof total !== 'number' || total !== faces.reduce((sum, face) => sum + face, request.modifier)) return null
  const entry: DiceRollEntry = { id, from, ...request, results: faces, total, at }
  return master === true ? { ...entry, master } : entry
}

/**
 * Valida a rolagem que o jogador recebe. Forma errada, face fora do dado ou
 * total que não bate recusam a mensagem inteira. Devolve cópia só com os
 * campos conhecidos — marca de escondida, cena ou id de jogador ficam para trás.
 */
export function parseDiceRolled(value: unknown): DiceRolledMessage | null {
  if (!isRecord(value) || value.type !== 'dice.rolled') return null
  const roll = parseDiceRollEntry(value.roll)
  return roll === null ? null : { type: 'dice.rolled', roll }
}

/** Bilhete maior que isto nem é normalizado: o teto é de 80 e ninguém digita 320 espaços. */
const MARCA_TEXTO_BRUTO_MAX = MARCA_TEXTO_MAX * 4

/**
 * BILHETE NO LUGAR. Bilhete: o texto normalizado (`normalizarTextoDaMarca`)
 * tem de ter de 1 a `MARCA_TEXTO_MAX` letras — acima do teto a mensagem cai
 * inteira, em vez de gravar meio recado. Seta: um dos 8 rumos; texto que
 * viesse junto é jogado fora. Autor, hora e o resto ficam para trás.
 */
function parseMarkPlace(obj: Record<string, unknown>): MarkPlaceMessage | null {
  const { x, y, tipo, texto, rumo } = obj
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return null
  if (tipo === 'seta') return isMarcaRumo(rumo) ? { type: 'mark.place', x, y, tipo, rumo } : null
  if (tipo !== 'bilhete' || !isBoundedString(texto, 1, MARCA_TEXTO_BRUTO_MAX)) return null
  const limpo = normalizarTextoDaMarca(texto)
  if (limpo.length === 0 || limpo.length > MARCA_TEXTO_MAX) return null
  return { type: 'mark.place', x, y, tipo, texto: limpo }
}

/**
 * Valida o `mark.place.result` que o jogador recebe. Motivo que este jogador
 * não conhece (mestre mais novo) vira a recusa comum, como na pista.
 */
export function parseMarkPlaceResult(value: unknown): MarkPlaceResultMessage | null {
  if (!isRecord(value) || value.type !== 'mark.place.result' || typeof value.ok !== 'boolean') return null
  if (value.ok) return { type: 'mark.place.result', ok: true }
  const { reason } = value
  const known: MarkPlaceRefusal = reason === 'full' || reason === 'too_soon' ? reason : 'unavailable'
  return { type: 'mark.place.result', ok: false, reason: known }
}

/** O traço do caminho: `ROUTE_MIN_POINTS` a `ROUTE_MAX_POINTS` pontos finitos. Devolve cópia só com `x`/`y`. */
function parseRoutePoints(points: unknown): RegionPoint[] | null {
  if (!Array.isArray(points) || points.length < ROUTE_MIN_POINTS || points.length > ROUTE_MAX_POINTS) return null
  const parsed: RegionPoint[] = []
  for (const point of points) {
    if (!isRecord(point) || !isFiniteNumber(point.x) || !isFiniteNumber(point.y)) return null
    parsed.push({ x: point.x, y: point.y })
  }
  return parsed
}

/**
 * Valida as mensagens do CAMINHO DA RÉGUA que o jogador recebe. Nome fora do
 * teto, cor fora de `#rrggbb` (vai direto para o desenho) ou traço malformado
 * recusam a mensagem inteira. Devolve cópia só com os campos conhecidos.
 */
export function parseRouteMessage(value: unknown): RouteHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'route.shown': {
      const { from, color } = value
      const points = parseRoutePoints(value.points)
      if (points === null || !isRoomName(from)) return null
      if (typeof color !== 'string' || !LASER_COLOR_PATTERN.test(color)) return null
      return { type: 'route.shown', from, color, points }
    }
    case 'route.show.result': {
      const { to, ok, reason } = value
      if (!isRoomName(to) || typeof ok !== 'boolean' || (reason !== undefined && typeof reason !== 'string')) return null
      // Motivo que este jogador não conhece (mestre mais novo) vira a recusa comum.
      return !ok && reason === 'too_soon' ? { type: 'route.show.result', to, ok, reason } : { type: 'route.show.result', to, ok }
    }
    default:
      return null
  }
}

function parseRouteShow(obj: Record<string, unknown>): RouteShowMessage | null {
  const { to } = obj
  const points = parseRoutePoints(obj.points)
  if (points === null || !isRoomName(to)) return null
  return { type: 'route.show', to, points }
}

/**
 * Valida mensagem vinda do jogador. Aceita o objeto já desserializado ou a
 * string JSON crua do transporte. Devolve um objeto novo só com os campos
 * conhecidos; qualquer campo faltando ou malformado resulta em `null`.
 */
export function parsePlayerMessage(raw: unknown): PlayerMessage | null {
  let value: unknown = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'join':
      return parseJoin(value)
    case 'token.move':
      return parseTokenMove(value)
    case 'ping':
      return value.away === true ? { type: 'ping', away: true } : { type: 'ping' }
    case 'view.resync':
      return { type: 'view.resync' }
    case 'view.rejected': {
      const campo = CAMPOS_DA_TELA.find((c) => c === value.campo)
      return campo === undefined ? null : { type: 'view.rejected', campo }
    }
    case 'view.patches':
      return { type: 'view.patches' }
    case 'signal':
      return parseSignal(value)
    case 'destination':
      return parseDestination(value)
    case 'door.toggle':
      return isBoundedString(value.wallId, 1, REQ_ID_MAX_LENGTH) ? { type: 'door.toggle', wallId: value.wallId } : null
    case 'door.request':
      return parseDoorRequest(value)
    case 'door.useKey':
      return isBoundedString(value.wallId, 1, REQ_ID_MAX_LENGTH) ? { type: 'door.useKey', wallId: value.wallId } : null
    case 'door.peek':
      return isBoundedString(value.wallId, 1, REQ_ID_MAX_LENGTH) ? { type: 'door.peek', wallId: value.wallId } : null
    case 'door.bar':
      return isBoundedString(value.wallId, 1, REQ_ID_MAX_LENGTH) && typeof value.on === 'boolean' ? { type: 'door.bar', wallId: value.wallId, on: value.on } : null
    case 'pin.bar':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) && typeof value.on === 'boolean' ? { type: 'pin.bar', pinId: value.pinId, on: value.on } : null
    case 'token.edit':
      return parseTokenEdit(value)
    case 'token.aura':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && typeof value.ligada === 'boolean' ? { type: 'token.aura', tokenId: value.tokenId, ligada: value.ligada } : null
    case 'personagem.criar':
      return parsePersonagemCriar(value)
    case 'personagem.editar':
      return parsePersonagemEditar(value)
    case 'personagem.imagem':
      return parsePersonagemImagem(value)
    case 'personagem.ajustar':
      return parsePersonagemAjustar(value)
    case 'livro.pedir':
      return parseLivroPedir(value)
    case 'medida.compartilhar':
      return parseMedidaCompartilhar(value)
    case 'batalha.passar':
      return parseBatalhaPassar(value)
    case 'batalha.recarregar':
      return parseBatalhaRecarregar(value)
    case 'batalha.desfazer':
      return parseBatalhaDesfazer(value)
    case 'batalha.agir':
      return parseBatalhaAgir(value)
    case 'batalha.reagir':
      return parseBatalhaReagir(value)
    case 'batalha.dano':
      return parseBatalhaDano(value)
    case 'batalha.armas':
      return parseBatalhaArmas(value)
    case 'batalha.zerarCarga':
      return parseBatalhaZerarCarga(value)
    case 'batalha.passiva':
      return parseBatalhaPassiva(value)
    case 'batalha.evoluir':
      return parseBatalhaEvoluir(value)
    case 'batalha.invocar':
      return parseBatalhaInvocar(value)
    case 'batalha.marcar':
      return parseBatalhaMarcar(value)
    case 'batalha.ajustar':
      return parseBatalhaAjustar(value)
    case 'batalha.contador':
      return parseBatalhaContador(value)
    case 'batalha.ajuda':
      return parseBatalhaAjuda(value)
    case 'batalha.companions':
      return parseBatalhaCompanions(value)
    case 'batalha.mira':
      return parseBatalhaMira(value)
    case 'batalhaDBT.declarar':
    case 'batalhaDBT.agir':
    case 'batalhaDBT.responder':
    case 'batalhaDBT.passar':
    case 'batalhaDBT.desfazer':
      return parseBatalhaDBTPlayerMessage(value)
    case 'danca.pronto':
    case 'danca.toques':
    case 'danca.fim':
      return parseDancaPlayerMessage(value)
    case 'fogo.pedir':
    case 'fogo.pronto':
    case 'fogo.entradas':
    case 'fogo.hash':
    case 'fogo.fim':
    case 'fogo.desistir':
      return parseFogoPlayerMessage(value)
    case 'bolha.pedir':
    case 'bolha.pronto':
    case 'bolha.fim':
    case 'bolha.desistir':
      return parseBolhaPlayerMessage(value)
    case 'alavanca.pedir':
    case 'alavanca.pronto':
    case 'alavanca.giro':
    case 'alavanca.pausa':
    case 'alavanca.continuar':
    case 'alavanca.desistir':
      return parseAlavancaPlayerMessage(value)
    case 'pesca.pedir':
    case 'pesca.pronto':
    case 'pesca.vivo':
    case 'pesca.lance':
    case 'pesca.fim':
      return parsePescaPlayerMessage(value)
    case 'objeto.abrir':
    case 'objeto.venceu':
      return parseObjetoPlayerMessage(value)
    case 'puzzle.entrar':
    case 'puzzle.acao':
    case 'puzzle.sair':
      return parsePuzzlePlayerMessage(value)
    case 'documento.ler':
    case 'documento.lido':
      return parseDocumentoPlayerMessage(value)
    case 'tiro.pedir':
    case 'tiro.pronto':
    case 'tiro.vivo':
    case 'tiro.fim':
      return parseTiroPlayerMessage(value)
    case 'jogoDeMesa.abrir':
    case 'jogoDeMesa.desafiar':
    case 'jogoDeMesa.cancelar':
    case 'jogoDeMesa.responder':
    case 'jogoDeMesa.lance':
    case 'jogoDeMesa.desistir':
    case 'jogoDeMesa.assistir':
    case 'jogoDeMesa.sair':
      return parseJogoDeMesaPlayerMessage(value)
    case 'pin.travel.request':
      return parseTravelRequest(value)
    case 'pin.travel.cancel':
      return { type: 'pin.travel.cancel' }
    case 'cabine.call':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'cabine.call', pinId: value.pinId } : null
    case 'pin.peek':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'pin.peek', pinId: value.pinId } : null
    case 'laser':
      // Só o corpo: `from`/`color` mandados pelo jogador são jogados fora — o
      // nome e a cor quem põe é o host, pela conexão e pela ficha dele.
      return parseLaserBody(value)
    case 'clue.read':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'clue.read', pinId: value.pinId } : null
    case 'clue.peers':
      return { type: 'clue.peers' }
    case 'clue.show':
      return isBoundedString(value.clueId, 1, REQ_ID_MAX_LENGTH) && isRoomName(value.to) ? { type: 'clue.show', clueId: value.clueId, to: value.to } : null
    case 'pin.take':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'pin.take', pinId: value.pinId } : null
    case 'pin.buy':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.itemId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'pin.buy', pinId: value.pinId, itemId: value.itemId }
        : null
    case 'item.acender':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.itemId, 1, REQ_ID_MAX_LENGTH) && typeof value.acesa === 'boolean'
        ? { type: 'item.acender', tokenId: value.tokenId, itemId: value.itemId, acesa: value.acesa }
        : null
    case 'item.usar':
      return isBoundedString(value.reqId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.vagaId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.alvoTokenId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'item.usar', reqId: value.reqId, tokenId: value.tokenId, vagaId: value.vagaId, alvoTokenId: value.alvoTokenId }
        : null
    case 'item.give':
      return isBoundedString(value.itemId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.toTokenId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'item.give', itemId: value.itemId, toTokenId: value.toTokenId }
        : null
    case 'coins.give':
      return isBoundedString(value.toTokenId, 1, REQ_ID_MAX_LENGTH) && isCoinAmount(value.moedas) && value.moedas > 0
        ? { type: 'coins.give', toTokenId: value.toTokenId, moedas: value.moedas }
        : null
    case 'trade.answer':
      return isBoundedString(value.offerId, 1, REQ_ID_MAX_LENGTH) && (value.answer === 'accept' || value.answer === 'refuse')
        ? { type: 'trade.answer', offerId: value.offerId, answer: value.answer }
        : null
    case 'trade.counter':
      return parseTradeCounter(value)
    case 'call.raise':
      return parseCallRaise(value)
    case 'call.lower':
      return { type: 'call.lower' }
    case 'mynotes.set': {
      const notes = parsePersonalNoteList(value.notes)
      return notes === null ? null : { type: 'mynotes.set', notes }
    }
    case 'point.action':
      return isPointActionKind(value.action) && isFiniteNumber(value.x) && isFiniteNumber(value.y)
        ? { type: 'point.action', action: value.action, x: value.x, y: value.y }
        : null
    case 'letter.peers':
      return { type: 'letter.peers' }
    case 'letter.send':
      return parseLetterSend(value)
    case 'chat.send':
      return parseChatSend(value)
    case 'dice.roll': {
      // Só o pedido: resultado, total e nome mandados pelo jogador são jogados fora.
      const request = parseDiceRequest(value)
      return request === null ? null : { type: 'dice.roll', ...request }
    }
    case 'pin.lever':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'pin.lever', pinId: value.pinId } : null
    case 'seat.claim':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) ? { type: 'seat.claim', tokenId: value.tokenId } : null
    case 'pin.read':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'pin.read', pinId: value.pinId } : null
    case 'cenario.lido':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'cenario.lido', pinId: value.pinId } : null
    case 'secret.check.answer':
      return isBoundedString(value.id, 1, REQ_ID_MAX_LENGTH) && isSecretCheckResult(value.result)
        ? { type: 'secret.check.answer', id: value.id, result: value.result }
        : null
    case 'view.switch':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) ? { type: 'view.switch', tokenId: value.tokenId } : null
    case 'map.share':
      return isRoomName(value.to) ? { type: 'map.share', to: value.to } : null
    case 'pin.answer':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.tentativa, 1, LOCK_ANSWER_MAX_LENGTH)
        ? { type: 'pin.answer', pinId: value.pinId, tentativa: value.tentativa }
        : null
    case 'mark.place':
      return parseMarkPlace(value)
    case 'token.action':
      return parseTokenActionRequest(value)
    case 'wait.set':
      return parseWaitSet(value)
    case 'wait.clear':
      return { type: 'wait.clear' }
    case 'away':
      return typeof value.away === 'boolean' ? { type: 'away', away: value.away } : null
    case 'route.show':
      return parseRouteShow(value)
    case 'token.piso':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.stairId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'token.piso', tokenId: value.tokenId, stairId: value.stairId }
        : null
    case 'token.hide.request':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) ? { type: 'token.hide.request', tokenId: value.tokenId } : null
    case 'vehicle.board':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.vehicleId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'vehicle.board', tokenId: value.tokenId, vehicleId: value.vehicleId }
        : null
    case 'vehicle.leave':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) ? { type: 'vehicle.leave', tokenId: value.tokenId } : null
    default:
      return null
  }
}

/**
 * O `reqId` de um `chat.send` que o `parsePlayerMessage` recusou, quando dá
 * para lê-lo: o host responde `chat.send.result` recusado a esse pedido, e o
 * chat do jogador sabe que foi AQUELA mensagem. Sem `reqId` legível, `null`:
 * vale o `invalid_message` de sempre.
 */
export function chatSendReqIdOf(raw: unknown): string | null {
  let value: unknown = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isRecord(value) || value.type !== 'chat.send') return null
  return isBoundedString(value.reqId, 1, REQ_ID_MAX_LENGTH) ? value.reqId : null
}

/** Lista de ids de item: até `TRADE_ITEMS_MAX`, cada um id válido. `null` = forma torta. */
function parseItemIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > TRADE_ITEMS_MAX) return null
  const ids: string[] = []
  for (const id of value) {
    if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
    ids.push(id)
  }
  return ids
}

/** Contraproposta: a oferta, os ids dos itens e as moedas. Quem confere se ele os tem é o host. */
function parseTradeCounter(obj: Record<string, unknown>): TradeCounterMessage | null {
  const itemIds = parseItemIds(obj.itemIds)
  if (!isBoundedString(obj.offerId, 1, REQ_ID_MAX_LENGTH) || itemIds === null || !isCoinAmount(obj.moedas)) return null
  return { type: 'trade.counter', offerId: obj.offerId, itemIds, moedas: obj.moedas }
}

/** Um lado "dou" da oferta, como o jogador o recebe: nomes limpos e moedas. */
function parseTradeGive(value: unknown): TradeOfferMessage['dou'] | null {
  if (!isRecord(value) || !Array.isArray(value.itens) || value.itens.length > TRADE_ITEMS_MAX || !isCoinAmount(value.moedas)) return null
  const itens: string[] = []
  for (const nome of value.itens) {
    if (typeof nome !== 'string' || cleanItemName(nome) === '') return null
    itens.push(cleanItemName(nome))
  }
  return { itens, moedas: value.moedas }
}

/** O lado "peço": itens da mochila dele (id e nome) e moedas. */
function parseTradeAsk(value: unknown): TradeOfferMessage['peco'] | null {
  if (!isRecord(value) || !Array.isArray(value.itens) || value.itens.length > TRADE_ITEMS_MAX || !isCoinAmount(value.moedas)) return null
  const itens: CarriedItem[] = []
  for (const item of value.itens) {
    if (!isRecord(item) || !isBoundedString(item.id, 1, REQ_ID_MAX_LENGTH) || typeof item.nome !== 'string' || cleanItemName(item.nome) === '') return null
    itens.push({ id: item.id, nome: cleanItemName(item.nome) })
  }
  return { itens, moedas: value.moedas }
}

/**
 * MOEDAS E TROCA: valida a oferta e o fim da troca que o jogador recebe.
 * Forma errada recusa a mensagem inteira; a cópia leva só os campos
 * conhecidos — cena, ficha de outro ou id de NPC que viessem juntos ficam para trás.
 */
export function parseHostTradeMessage(value: unknown): TradeOfferMessage | TradeClosedMessage | null {
  if (!isRecord(value) || !isBoundedString(value.offerId, 1, REQ_ID_MAX_LENGTH)) return null
  if (value.type === 'trade.closed') {
    const result = TRADE_CLOSED_RESULTS.find((known) => known === value.result)
    return result === undefined ? null : { type: 'trade.closed', offerId: value.offerId, result }
  }
  if (value.type !== 'trade.offer' || !isBoundedString(value.de, 1, TRADE_FROM_MAX_LENGTH)) return null
  if (!isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  const dou = parseTradeGive(value.dou)
  const peco = parseTradeAsk(value.peco)
  if (dou === null || peco === null) return null
  return { type: 'trade.offer', offerId: value.offerId, tokenId: value.tokenId, de: value.de, dou, peco }
}

export function isCallReason(value: unknown): value is CallReason {
  return typeof value === 'string' && CALL_REASONS.some((reason) => reason === value)
}

/**
 * Chamado do jogador. O texto é opcional e sai aparado; em branco vale "sem
 * texto". Acima do teto recusa a mensagem inteira: cortar mudaria o que o
 * jogador escreveu sem ele saber.
 */
function parseCallRaise(obj: Record<string, unknown>): CallRaiseMessage | null {
  const { reason, text } = obj
  if (!isCallReason(reason)) return null
  if (text === undefined) return { type: 'call.raise', reason }
  if (typeof text !== 'string') return null
  const trimmed = text.trim()
  if (trimmed.length > CALL_TEXT_MAX_LENGTH) return null
  return trimmed.length === 0 ? { type: 'call.raise', reason } : { type: 'call.raise', reason, text: trimmed }
}

/** Valida o `call.reply` que o jogador recebe: mesma regra do recado por cena. */
export function parseCallReply(value: unknown): CallReplyMessage | null {
  if (!isRecord(value) || value.type !== 'call.reply') return null
  const { id, text } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, NOTE_MAX_LENGTH)) return null
  return { type: 'call.reply', id, text }
}
