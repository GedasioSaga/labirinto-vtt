import { isCoinAmount } from '../lib/troca'
import { isMarcaRumo, MARCA_TEXTO_MAX, normalizarTextoDaMarca } from '../lib/marcas'
import { isTokenPhotoData } from '../lib/tokenPhoto'
import { isPointActionKind } from '../lib/pointActions'
import { isLetterVia, LETTER_TEXT_MAX_LENGTH } from '../lib/correio'
import { CHAT_TEXT_MAX_LENGTH, cleanChatText, cleanPlayerName, isChatChannel } from '../lib/chat'
import { APARELHO_TOKEN_PADRAO, pinValido, rotuloDoAparelho } from '../lib/contasDosJogadores'
import { parseDiceRequest } from '../lib/dice'
import { parsePersonalNoteList } from '../lib/minhasNotas'
import type { OwnTokenElsewhere } from '../lib/fogFilter'
import { LOCK_ANSWER_MAX_LENGTH } from '../lib/pinLock'
import { isTokenAction, TOKEN_ACTION_TEXT_MAX_LENGTH } from '../lib/tokenActions'
import { ESPERA_ONDE_MAX_LENGTH, isWaitMinutes } from '../lib/encontroMarcado'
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
import { type CallRaiseMessage, type ChatSendMessage, type DestinationMessage, DOOR_REQUEST_HOWS, DOOR_REQUEST_TEXT_MAX_LENGTH, type DoorRequestHow, type DoorRequestMessage, type JoinAccept, type JoinMessage, type LetterSendMessage, type MarkPlaceMessage, PIN_TRAVEL_MAX_TOKENS, type PinTravelRequestMessage, type PlayerMessage, type RouteShowMessage, type SignalMessage, type TokenActionRequestMessage, type TokenEditMessage, type TokenMoveMessage, type TradeCounterMessage, type WaitSetMessage } from './protocolo/mensagensDoJogador'
import { CALL_REASONS, CALL_TEXT_MAX_LENGTH, type CallReason, CAMPOS_DA_TELA, JOIN_CODE_PATTERN, NAME_MAX_LENGTH, NAME_MIN_LENGTH, REQ_ID_MAX_LENGTH, RESUME_TOKEN_MAX_LENGTH, TABLE_KEY_MAX_LENGTH } from './protocolo/limitesDoProtocolo'
import { optionalTrimmed, parseItemIds, parseLaserBody, parseRoutePoints } from './protocolo/leitoresDasAcoesEDoMapa'
import { isRoomName, isSecretCheckResult, NAME_SUFFIX_ROOM } from './protocolo/leitoresDosRecados'
import { isChatMentionList } from './protocolo/leitoresDoChatEDasPistas'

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
export { SOM_DESLOCAMENTO_MAX_S, SOM_FADE_MAX_MS, SOM_PRECARGA_MAX, MOTIVOS_DA_FALHA_DO_SOM, parseSomHostMessage, parseSomFalhou } from './protocolo/somNaRede'
export type { FonteDeSomNaRede, SomTocarMessage, SomPararMessage, SomPararTudoMessage, SomVolumeMessage, SomPrecarregarMessage, SomHostMessage, MotivoDaFalhaDoSom, SomFalhouMessage } from './protocolo/somNaRede'
export { parseDoorRequestAnswer, parseSceneAlarm, parseSceneAlarmEnd, parseTravelDenyText, parseSceneNote, parsePinShow, parseAbalo, isSecretCheckResult, parseSecretCheck, parseSecretCheckClosed, parseNoiseMessage, parsePartyUpdate, parseSeatOptions, parsePointActionReply, parseNotebook, parseNotesAway, isRoomName, parsePeekHostMessage, parseRoomText, parseElsewhere, PLACES_MAX, parseSnapshotPlaces } from './protocolo/leitoresDosRecados'
export type { DoorRequestAnswerMessage, PointActionReply, SnapshotPlaces } from './protocolo/leitoresDosRecados'
export { CHAT_MENTIONS_MAX, isChatMentionList, parseClueMessage, parseColecoesMessage, parseCondicoesCriadasMessage, parseMapShareMessage, parseLetterMessage, parseChatEntry, parseChatMessage } from './protocolo/leitoresDoChatEDasPistas'
export { parseTokenActionHostMessage, parseWaitHostMessage, parseLaserMessage, parseDestinationsMessage, parseDiceRolled, parseMarkPlaceResult, parseRouteMessage, parseHostTradeMessage, parseCallReply } from './protocolo/leitoresDasAcoesEDoMapa'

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

function parseDestination(value: Record<string, unknown>): DestinationMessage | null {
  if (value.clear === true) return { type: 'destination', clear: true }
  if (value.clear !== undefined) return null
  return isFiniteNumber(value.x) && isFiniteNumber(value.y) ? { type: 'destination', x: value.x, y: value.y } : null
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

/** Contraproposta: a oferta, os ids dos itens e as moedas. Quem confere se ele os tem é o host. */
function parseTradeCounter(obj: Record<string, unknown>): TradeCounterMessage | null {
  const itemIds = parseItemIds(obj.itemIds)
  if (!isBoundedString(obj.offerId, 1, REQ_ID_MAX_LENGTH) || itemIds === null || !isCoinAmount(obj.moedas)) return null
  return { type: 'trade.counter', offerId: obj.offerId, itemIds, moedas: obj.moedas }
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
