/** Os leitores do chat, das pistas, das coleções, do mapa passado e do correio, como o jogador os recebe (saíram do `protocol.ts`, Fase 3). */

import { lerCatalogoDeCondicoes } from '../../lib/condicoesProprias'
import { condicaoParaOJogador } from '../../lib/condicoes/paraOJogador'
import { isPlayerSafePinImage } from '../../lib/pins'
import { CLUE_TEXT_MAX_LENGTH, CLUE_TITLE_MAX_LENGTH, CLUEBOOK_MAX_CLUES } from '../../lib/clues'
import { CHAT_HISTORY_MAX, CHAT_TEXT_MAX_LENGTH, isChatChannel } from '../../lib/chat'
import { COLECAO_MAX_PARTES, COLECAO_NOME_MAX_LENGTH, type ColecaoPeca, type ColecaoProgresso, COLECOES_MAX } from '../../lib/colecao'
// Validadores básicos num lugar só (Fase 2 da arrumação): os mesmos que o jogador usa; os nomes de antes ficam por apelido.
import { ehTextoAte as isBoundedString, ehNumeroFinito as isFiniteNumber, isRecord } from '../../lib/fio/validar'
import { lerAbrir, lerImagemDoChat } from '../../regras/imagemDoChat'
import { lerTelaDaNarracao } from '../protocoloDaNarracao'
import { type ChatEntry, type ChatHostMessage, type ClueEntry, type ClueHostMessage, type ColecoesMessage, type CondicoesCriadasMessage, type LetterHostMessage, type MapShareHostMessage, PARTY_MAX_MEMBERS } from './mensagensDoMestre'
import { isNoteTime, isRoomName } from './leitoresDosRecados'
import { REQ_ID_MAX_LENGTH } from './limitesDoProtocolo'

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
  const imagem = lerImagemDoChat(value.imagem)
  const comImagem = imagem === undefined ? {} : { imagem }
  // Só o `true` marca: qualquer outro valor é linha de jogador.
  if (fromMaster !== true) return { id, at, from, text, mentions: [...mentions], ...comImagem }
  // FALA DE NPC (22/12/2026, item 41): só na linha do mestre; torta, a fala fica como dele.
  return { id, at, from, text, mentions: [...mentions], fromMaster, ...(isRoomName(value.npc) ? { npc: value.npc } : value.narrador === true ? { narrador: true } : {}), ...comImagem }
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
      return isChatChannel(channel) && msg !== null ? { type: 'chat.msg', channel, msg, ...lerTelaDaNarracao(msg, value.tela), ...lerAbrir(msg.fromMaster === true, msg.imagem, value.abrir) } : null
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
