/**
 * Caracterização do `protocol.ts` antes do corte da Fase 3 (12/12/2026): prende o que ele exporta
 * em tempo de execução e a saída das funções que nenhum outro teste chama direto. Os snapshots
 * foram gravados no arquivo inteiro, antes de mover qualquer pedaço para `protocolo/`.
 */
import { describe, expect, it } from 'vitest'
import * as protocolo from './protocol'
import {
  chatSendReqIdOf,
  clampAlarmText,
  clampNoteText,
  clampSeatOptionName,
  clampSecretCheckLabel,
  clampTravelDenyText,
  ehIdDeVideo,
  isCallReason,
  isChatMentionList,
  isDoorRequestHow,
  isDoorToggleRejection,
  isRoomName,
  isSeatClaimState,
  isSecretCheckResult,
  lerBatalhaIniciada,
  lerCutsceneAquecer,
  lerCutsceneCarregando,
  lerCutscenePronta,
  lerCutsceneTocar,
  parseAccountHostMessage,
  parseCallReply,
  parseCenarioLer,
  parseChatEntry,
  parseChatMessage,
  parseDoorRequestAnswer,
  parseElsewhere,
  parseItemGivenMessage,
  parseMarkPlaceResult,
  parseMyNotesHostMessage,
  parsePointActionReply,
  parseRoomText,
  parseSnapshotPlaces,
  parseTravelDenyText,
} from './protocol'

const EMOJI = '\u{1F600}'

describe('protocol.ts: o que sai do módulo', () => {
  it('exporta os mesmos nomes, com o mesmo tipo em tempo de execução', () => {
    const exportados = Object.entries(protocolo).map(([nome, valor]) => `${nome}:${typeof valor}`)
    expect(exportados.sort()).toMatchInlineSnapshot(`
      [
        "ALARM_MAX_LENGTH:number",
        "AWAY_NOTES_MAX:number",
        "BATALHA_TEXTO_MAX:number",
        "BATALHA_TRANSICAO_MAX:number",
        "BATIDA_DE_CUTSCENE_MAX_MS:number",
        "BATIDA_DE_CUTSCENE_MIN_MS:number",
        "CALL_REASONS:object",
        "CALL_REASON_LABELS:object",
        "CALL_TEXT_MAX_LENGTH:number",
        "CAMPOS_DA_TELA:object",
        "CHAT_MENTIONS_MAX:number",
        "COINS_GIVE_REJECTIONS:object",
        "CUTSCENE_TITULO_MAX:number",
        "DOOR_REQUEST_REJECTIONS:object",
        "DOOR_REQUEST_TEXT_MAX_LENGTH:number",
        "DOOR_TOGGLE_REJECTIONS:object",
        "ITEM_GIVE_REJECTIONS:object",
        "ITEM_USAR_MOTIVO_MAX:number",
        "JOIN_CODE_LENGTH:number",
        "MOTIVOS_DA_FALHA_DO_SOM:object",
        "NAME_MAX_LENGTH:number",
        "NAME_MIN_LENGTH:number",
        "NOTEBOOK_MAX_NOTES:number",
        "NOTE_MAX_LENGTH:number",
        "PARTY_MAX_MEMBERS:number",
        "PARTY_TOKEN_IDS_MAX:number",
        "PIN_BUY_REJECTIONS:object",
        "PIN_LEVER_REJECTIONS:object",
        "PIN_TAKE_REJECTIONS:object",
        "PIN_TRAVEL_MAX_TOKENS:number",
        "PLACES_MAX:number",
        "PLAYER_MESSAGE_MAX_BYTES:number",
        "PROTOCOL_VERSION:number",
        "REQ_ID_MAX_LENGTH:number",
        "RESUME_TOKEN_MAX_LENGTH:number",
        "ROUTE_MAX_POINTS:number",
        "ROUTE_MIN_POINTS:number",
        "SEAT_OPTIONS_MAX:number",
        "SEAT_OPTION_NAME_MAX_LENGTH:number",
        "SECRET_CHECK_LABEL_MAX_LENGTH:number",
        "SECRET_CHECK_RESULT_MAX:number",
        "SECRET_CHECK_RESULT_MIN:number",
        "SOM_DESLOCAMENTO_MAX_S:number",
        "SOM_FADE_MAX_MS:number",
        "SOM_PRECARGA_MAX:number",
        "TABLE_KEY_MAX_LENGTH:number",
        "TOKEN_HIDE_REJECTIONS:object",
        "TRADE_CLOSED_RESULTS:object",
        "TRAVEL_DENY_TEXT_MAX_LENGTH:number",
        "TRAVEL_REQUEST_MIN_INTERVAL_MS:number",
        "TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS:number",
        "VIEW_REJECTED_MIN_INTERVAL_MS:number",
        "VIEW_RESYNC_MIN_INTERVAL_MS:number",
        "chatSendReqIdOf:function",
        "clampAlarmText:function",
        "clampNoteText:function",
        "clampSeatOptionName:function",
        "clampSecretCheckLabel:function",
        "clampTravelDenyText:function",
        "ehIdDeVideo:function",
        "isCallReason:function",
        "isChatMentionList:function",
        "isDoorRequestHow:function",
        "isDoorToggleRejection:function",
        "isRoomName:function",
        "isSeatClaimState:function",
        "isSecretCheckResult:function",
        "lerBatalhaIniciada:function",
        "lerCutsceneAquecer:function",
        "lerCutsceneCarregando:function",
        "lerCutscenePronta:function",
        "lerCutsceneTocar:function",
        "lerCutsceneVideoDoJogador:function",
        "lerCutsceneVideoOrdem:function",
        "lerCutsceneVideoPreparar:function",
        "parseAbalo:function",
        "parseAccountHostMessage:function",
        "parseCallReply:function",
        "parseCenarioLer:function",
        "parseChatEntry:function",
        "parseChatMessage:function",
        "parseClueMessage:function",
        "parseColecoesMessage:function",
        "parseCondicoesCriadasMessage:function",
        "parseDestinationsMessage:function",
        "parseDiceRolled:function",
        "parseDoorRequestAnswer:function",
        "parseElsewhere:function",
        "parseHostTradeMessage:function",
        "parseItemGivenMessage:function",
        "parseLaserMessage:function",
        "parseLetterMessage:function",
        "parseMapShareMessage:function",
        "parseMarkPlaceResult:function",
        "parseMyNotesHostMessage:function",
        "parseNoiseMessage:function",
        "parseNotebook:function",
        "parseNotesAway:function",
        "parseNotesRecolher:function",
        "parsePartyUpdate:function",
        "parsePeekHostMessage:function",
        "parsePinShow:function",
        "parsePlayerMessage:function",
        "parsePointActionReply:function",
        "parseRoomText:function",
        "parseRouteMessage:function",
        "parseSceneAlarm:function",
        "parseSceneAlarmEnd:function",
        "parseSceneNote:function",
        "parseSeatOptions:function",
        "parseSecretCheck:function",
        "parseSecretCheckClosed:function",
        "parseSnapshotPlaces:function",
        "parseSomFalhou:function",
        "parseSomHostMessage:function",
        "parseTokenActionHostMessage:function",
        "parseTravelDenyText:function",
        "parseWaitHostMessage:function",
      ]
    `)
  })

  it('os limites numéricos não mudam', () => {
    const numeros = Object.entries(protocolo).filter(([, valor]) => typeof valor === 'number')
    expect(Object.fromEntries(numeros)).toMatchInlineSnapshot(`
      {
        "ALARM_MAX_LENGTH": 140,
        "AWAY_NOTES_MAX": 20,
        "BATALHA_TEXTO_MAX": 40,
        "BATALHA_TRANSICAO_MAX": 64,
        "BATIDA_DE_CUTSCENE_MAX_MS": 2000,
        "BATIDA_DE_CUTSCENE_MIN_MS": 250,
        "CALL_TEXT_MAX_LENGTH": 140,
        "CHAT_MENTIONS_MAX": 33,
        "CUTSCENE_TITULO_MAX": 80,
        "DOOR_REQUEST_TEXT_MAX_LENGTH": 120,
        "ITEM_USAR_MOTIVO_MAX": 240,
        "JOIN_CODE_LENGTH": 6,
        "NAME_MAX_LENGTH": 32,
        "NAME_MIN_LENGTH": 1,
        "NOTEBOOK_MAX_NOTES": 50,
        "NOTE_MAX_LENGTH": 500,
        "PARTY_MAX_MEMBERS": 32,
        "PARTY_TOKEN_IDS_MAX": 16,
        "PIN_TRAVEL_MAX_TOKENS": 8,
        "PLACES_MAX": 32,
        "PLAYER_MESSAGE_MAX_BYTES": 65536,
        "PROTOCOL_VERSION": 1,
        "REQ_ID_MAX_LENGTH": 64,
        "RESUME_TOKEN_MAX_LENGTH": 128,
        "ROUTE_MAX_POINTS": 20,
        "ROUTE_MIN_POINTS": 2,
        "SEAT_OPTIONS_MAX": 64,
        "SEAT_OPTION_NAME_MAX_LENGTH": 64,
        "SECRET_CHECK_LABEL_MAX_LENGTH": 40,
        "SECRET_CHECK_RESULT_MAX": 999,
        "SECRET_CHECK_RESULT_MIN": -99,
        "SOM_DESLOCAMENTO_MAX_S": 604800,
        "SOM_FADE_MAX_MS": 10000,
        "SOM_PRECARGA_MAX": 32,
        "TABLE_KEY_MAX_LENGTH": 128,
        "TRAVEL_DENY_TEXT_MAX_LENGTH": 80,
        "TRAVEL_REQUEST_MIN_INTERVAL_MS": 3000,
        "TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS": 1500,
        "VIEW_REJECTED_MIN_INTERVAL_MS": 30000,
        "VIEW_RESYNC_MIN_INTERVAL_MS": 1000,
      }
    `)
  })
})

describe('protocol.ts: leitores sem teste direto', () => {
  it('item.given', () => {
    expect([
      parseItemGivenMessage({ type: 'item.given', papel: 'deu', verbo: 'pagou', oQue: ' 3 moedas ', quem: ' Ana ' }),
      parseItemGivenMessage({ type: 'item.given', papel: 'x', verbo: 'deu', oQue: 'a', quem: 'b' }),
      parseItemGivenMessage({ type: 'item.given', papel: 'recebeu', verbo: 'deu', oQue: '   ', quem: 'b' }),
      parseItemGivenMessage({ type: 'item.given' }),
    ]).toMatchInlineSnapshot(`
      [
        {
          "oQue": "3 moedas",
          "papel": "deu",
          "quem": "Ana",
          "type": "item.given",
          "verbo": "pagou",
        },
        null,
        null,
        null,
      ]
    `)
  })

  it('cutscene e batalha', () => {
    expect([
      lerCutsceneTocar({ type: 'cutscene.tocar', preparo: 3 }),
      lerCutsceneTocar({ type: 'cutscene.tocar', preparo: 0 }),
      lerCutsceneTocar({ type: 'cutscene.tocar' }),
      lerCutscenePronta({ type: 'cutscene.pronta', preparo: 2 }),
      lerCutscenePronta({ type: 'cutscene.pronta', preparo: 1.5 }),
      lerCutsceneCarregando({ type: 'cutscene.carregando', preparo: 7 }),
      lerCutsceneCarregando({ type: 'cutscene.carregando' }),
      lerCutsceneAquecer({ type: 'cutscene.aquecer', abertura: 'royals' }),
      lerCutsceneAquecer({ type: 'cutscene.aquecer', abertura: '' }),
      lerCutsceneAquecer({ type: 'cutscene.aquecer', abertura: 'a\nb' }),
      ehIdDeVideo(`${'a'.repeat(64)}.mp4`),
      ehIdDeVideo('x.mp4'),
      ehIdDeVideo(123),
      lerBatalhaIniciada({ type: 'batalha.iniciada' }),
      lerBatalhaIniciada({ type: 'batalha.iniciada', transicao: 'royals', texto: ' Luta ', preparo: 4, batidaMs: 500 }),
    ]).toMatchInlineSnapshot(`
      [
        {
          "preparo": 3,
          "type": "cutscene.tocar",
        },
        null,
        null,
        {
          "preparo": 2,
          "type": "cutscene.pronta",
        },
        null,
        {
          "preparo": 7,
          "type": "cutscene.carregando",
        },
        null,
        {
          "abertura": "royals",
          "type": "cutscene.aquecer",
        },
        null,
        null,
        true,
        false,
        false,
        {
          "type": "batalha.iniciada",
        },
        {
          "batidaMs": 500,
          "preparo": 4,
          "texto": "Luta",
          "transicao": "royals",
          "type": "batalha.iniciada",
        },
      ]
    `)
  })

  it('minhas notas, porta, cenário e assento', () => {
    expect([
      parseMyNotesHostMessage({ type: 'mynotes.rejected', reason: 'too_soon' }),
      parseMyNotesHostMessage({ type: 'mynotes.rejected', reason: 'x' }),
      parseMyNotesHostMessage({ type: 'mynotes.book', notes: [] }),
      parseMyNotesHostMessage({ type: 'mynotes.book' }),
      isDoorToggleRejection('locked'),
      isDoorToggleRejection('ja_trancada'),
      isDoorToggleRejection('nope'),
      isDoorToggleRejection(undefined),
      isDoorRequestHow('knock'),
      isDoorRequestHow('x'),
      parseDoorRequestAnswer({ type: 'door.request.answer', answer: 'opened', reply: '  pode  ' }),
      parseDoorRequestAnswer({ type: 'door.request.answer', answer: 'denied' }),
      parseDoorRequestAnswer({ type: 'door.request.answer', answer: 'talvez' }),
      parseCenarioLer({ type: 'cenario.ler', pinId: 'p1', nome: '', texto: 'Uma porta velha' }),
      parseCenarioLer({ type: 'cenario.ler', nome: 'x', texto: 'y' }),
      parseCenarioLer({ type: 'cenario.ler', pinId: 'p1', nome: 3, texto: 'y' }),
      isSeatClaimState('pending'),
      isSeatClaimState('x'),
      clampSeatOptionName('a'.repeat(70)).length,
      clampSeatOptionName('Ana'),
    ]).toMatchInlineSnapshot(`
      [
        {
          "reason": "too_soon",
          "type": "mynotes.rejected",
        },
        null,
        {
          "notes": [],
          "type": "mynotes.book",
        },
        null,
        true,
        true,
        false,
        false,
        true,
        false,
        {
          "answer": "opened",
          "reply": "pode",
          "type": "door.request.answer",
        },
        {
          "answer": "denied",
          "type": "door.request.answer",
        },
        null,
        {
          "nome": "",
          "pinId": "p1",
          "texto": "Uma porta velha",
          "type": "cenario.ler",
        },
        null,
        null,
        true,
        false,
        64,
        "Ana",
      ]
    `)
  })

  it('cortes de texto sem meia letra', () => {
    expect([
      clampNoteText('a'.repeat(600)).length,
      clampNoteText(`${'a'.repeat(499)}${EMOJI}`).length,
      clampNoteText('curto'),
      clampAlarmText('b'.repeat(200)).length,
      clampTravelDenyText('c'.repeat(100)).length,
      clampSecretCheckLabel('  Percepção  '),
      clampSecretCheckLabel('d'.repeat(50)).length,
      parseTravelDenyText('porque sim'),
      parseTravelDenyText(''),
      parseTravelDenyText(undefined),
      parseTravelDenyText(5),
    ]).toMatchInlineSnapshot(`
      [
        500,
        499,
        "curto",
        140,
        80,
        "Percepção",
        40,
        "porque sim",
        undefined,
        undefined,
        undefined,
      ]
    `)
  })

  it('conta, chamado e ação no ponto', () => {
    expect([
      parseAccountHostMessage({ type: 'account.device', token: 'a'.repeat(43) }),
      parseAccountHostMessage({ type: 'account.device', token: 'curto' }),
      parseAccountHostMessage({ type: 'account.refused', reason: 'locked', retryInS: 30 }),
      parseAccountHostMessage({ type: 'account.refused', reason: 'locked', retryInS: 0 }),
      parseAccountHostMessage({ type: 'account.refused', reason: 'x' }),
      parseAccountHostMessage({ type: 'account.refused' }),
      parseCallReply({ type: 'call.reply', id: 'c1', text: 'Já vou' }),
      parseCallReply({ type: 'call.reply', id: 'c1' }),
      isCallReason('ajuda'),
      isCallReason('x'),
      parsePointActionReply({ type: 'point.action.answer', action: 'chamar', answer: 'seen' }),
      parsePointActionReply({ type: 'point.action.answer', action: 'chamar', answer: 'talvez' }),
      parsePointActionReply({ type: 'point.action.rejected', reason: 'too_soon' }),
      parsePointActionReply({ type: 'point.action.rejected' }),
    ]).toMatchInlineSnapshot(`
      [
        {
          "token": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "type": "account.device",
        },
        null,
        {
          "reason": "locked",
          "retryInS": 30,
          "type": "account.refused",
        },
        {
          "reason": "locked",
          "type": "account.refused",
        },
        null,
        null,
        {
          "id": "c1",
          "text": "Já vou",
          "type": "call.reply",
        },
        null,
        true,
        false,
        {
          "action": "chamar",
          "answer": "seen",
          "type": "point.action.answer",
        },
        null,
        {
          "reason": "too_soon",
          "type": "point.action.rejected",
        },
        null,
      ]
    `)
  })

  it('chat', () => {
    const linha = { id: 'm1', at: 10, from: 'Ana (2)', text: 'oi', mentions: ['Bia'] }
    expect([
      parseChatEntry({ ...linha, fromMaster: true }),
      parseChatEntry(linha),
      parseChatEntry({ id: 'm1', at: 10, from: 'Ana', text: 'oi' }),
      parseChatMessage({ type: 'chat.history', channel: 'cena', messages: [linha, { id: 'x' }] }),
      parseChatMessage({ type: 'chat.msg', channel: 'global', msg: linha }),
      parseChatMessage({ type: 'chat.delete', channel: 'cena', id: 'm1' }),
      parseChatMessage({ type: 'chat.send.result', reqId: 'r1', ok: false, reason: 'x' }),
      parseChatMessage({ type: 'chat.send.result', reqId: 'r1', ok: false, reason: 'too_soon' }),
      parseChatMessage({ type: 'chat.send.result', reqId: 'r1' }),
      isChatMentionList(['Ana']),
      isChatMentionList([]),
      isChatMentionList(undefined),
      isChatMentionList(['']),
      isRoomName('Ana (2)'),
      isRoomName(''),
      isRoomName('e'.repeat(41)),
      chatSendReqIdOf('{"type":"chat.send","reqId":"r1"}'),
      chatSendReqIdOf('não é json'),
      chatSendReqIdOf({ type: 'chat.send' }),
      chatSendReqIdOf({ type: 'x', reqId: 'r' }),
    ]).toMatchInlineSnapshot(`
      [
        {
          "at": 10,
          "from": "Ana (2)",
          "fromMaster": true,
          "id": "m1",
          "mentions": [
            "Bia",
          ],
          "text": "oi",
        },
        {
          "at": 10,
          "from": "Ana (2)",
          "id": "m1",
          "mentions": [
            "Bia",
          ],
          "text": "oi",
        },
        null,
        {
          "channel": "cena",
          "messages": [
            {
              "at": 10,
              "from": "Ana (2)",
              "id": "m1",
              "mentions": [
                "Bia",
              ],
              "text": "oi",
            },
          ],
          "type": "chat.history",
        },
        {
          "channel": "global",
          "msg": {
            "at": 10,
            "from": "Ana (2)",
            "id": "m1",
            "mentions": [
              "Bia",
            ],
            "text": "oi",
          },
          "type": "chat.msg",
        },
        {
          "channel": "cena",
          "id": "m1",
          "type": "chat.delete",
        },
        {
          "ok": false,
          "reqId": "r1",
          "type": "chat.send.result",
        },
        {
          "ok": false,
          "reason": "too_soon",
          "reqId": "r1",
          "type": "chat.send.result",
        },
        null,
        true,
        true,
        false,
        false,
        true,
        false,
        false,
        "r1",
        null,
        null,
        null,
      ]
    `)
  })

  it('sala, lugares, fichas em outras cenas, marca e teste secreto', () => {
    expect([
      parseRoomText({ type: 'room.text', id: 's1', title: '', text: 'Cheiro de mofo' }),
      parseRoomText({ type: 'room.text', id: 's1', title: 'Cozinha' }),
      parseSnapshotPlaces({}),
      parseSnapshotPlaces({ place: 'p1', places: ['a', 'b'] }),
      parseSnapshotPlaces({ places: 'x' }),
      parseSnapshotPlaces({ place: 5 }),
      parseElsewhere([{ tokenId: 't1', name: 'Ana', room: '' }]),
      parseElsewhere([{}]),
      parseElsewhere('x'),
      parseMarkPlaceResult({ type: 'mark.place.result', ok: true }),
      parseMarkPlaceResult({ type: 'mark.place.result', ok: false, reason: 'full' }),
      parseMarkPlaceResult({ type: 'mark.place.result', ok: false, reason: 'zzz' }),
      parseMarkPlaceResult({ type: 'mark.place.result', ok: false }),
      parseMarkPlaceResult({ type: 'mark.place.result' }),
      isSecretCheckResult(-99),
      isSecretCheckResult(1000),
      isSecretCheckResult(1.5),
      isSecretCheckResult(undefined),
    ]).toMatchInlineSnapshot(`
      [
        {
          "id": "s1",
          "text": "Cheiro de mofo",
          "title": "",
          "type": "room.text",
        },
        null,
        {},
        {
          "place": "p1",
          "places": [
            "a",
            "b",
          ],
        },
        null,
        null,
        [
          {
            "name": "Ana",
            "room": "",
            "tokenId": "t1",
          },
        ],
        null,
        null,
        {
          "ok": true,
          "type": "mark.place.result",
        },
        {
          "ok": false,
          "reason": "full",
          "type": "mark.place.result",
        },
        {
          "ok": false,
          "reason": "unavailable",
          "type": "mark.place.result",
        },
        {
          "ok": false,
          "reason": "unavailable",
          "type": "mark.place.result",
        },
        null,
        true,
        false,
        false,
        false,
      ]
    `)
  })
})
