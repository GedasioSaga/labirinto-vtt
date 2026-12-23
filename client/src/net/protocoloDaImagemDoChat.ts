/**
 * A IMAGEM DO JOGADOR NO CHAT (23/12/2026): a página manda a imagem já reduzida em pedaços, um por vez, e o mestre diz qual
 * espera. A mensagem do jogador tem 64 KB, e uma foto boa passa disso. Caiu a internet, a página repete o começo com o mesmo
 * `reqId`: o mestre responde de onde parou, ou que já entrou, e nada se perde nem se repete.
 *
 * Depois de pronta, a imagem não viaja por aqui: a linha do chat leva a referência da mídia (`regras/imagemDoChat.ts`), e só
 * quem ouve a conversa recebe a linha.
 */
import { CHAT_TEXT_MAX_LENGTH, cleanChatText } from '../lib/chat'
import { ehNumeroFinito, ehTextoAte } from '../lib/fio/validar'
import { ehDestinoDaImagem, PEDACO_CARACTERES, PEDACOS_MAX, RECUSAS_DA_IMAGEM, type DestinoDaImagem, type RecusaDaImagem } from '../regras/imagemDoChat'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

export const PREFIXO_DA_IMAGEM_DO_CHAT = 'chat.imagem.'

// Jogador -> mestre

export type ImagemDoChatPlayerMessage =
  /** Vem uma imagem. Repetida com o mesmo `reqId` = "de onde paramos?". */
  | { type: 'chat.imagem.comeco'; reqId: string; destino: DestinoDaImagem; legenda: string; pedacos: number }
  | { type: 'chat.imagem.pedaco'; reqId: string; n: number; dados: string }
  /** "Tirar" com a imagem a caminho: o mestre larga o que já recebeu. */
  | { type: 'chat.imagem.desistir'; reqId: string }

const SO_BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

const ehInteiroAte = (value: unknown, minimo: number, maximo: number): value is number => ehNumeroFinito(value) && Number.isInteger(value) && value >= minimo && value <= maximo

export function lerImagemDoJogador(value: Record<string, unknown>): ImagemDoChatPlayerMessage | null {
  const { type, reqId } = value
  if (!ehTextoAte(reqId, 1, REQ_ID_MAX_LENGTH)) return null
  switch (type) {
    case 'chat.imagem.comeco': {
      const { destino, legenda, pedacos } = value
      if (!ehDestinoDaImagem(destino) || typeof legenda !== 'string' || !ehInteiroAte(pedacos, 1, PEDACOS_MAX)) return null
      const limpa = cleanChatText(legenda)
      return limpa.length > CHAT_TEXT_MAX_LENGTH ? null : { type, reqId, destino, legenda: limpa, pedacos }
    }
    case 'chat.imagem.pedaco': {
      const { n, dados } = value
      if (!ehInteiroAte(n, 0, PEDACOS_MAX - 1) || !ehTextoAte(dados, 1, PEDACO_CARACTERES) || dados.length % 4 !== 0 || !SO_BASE64.test(dados)) return null
      return { type, reqId, n, dados }
    }
    case 'chat.imagem.desistir':
      return { type, reqId }
    default:
      return null
  }
}

// Mestre -> jogador

export type ImagemDoChatHostMessage =
  /** Vale mandar imagem nesta mesa? Vem a quem ganha a ficha e quando o mestre muda. Mestre antigo não manda: sem ela, a página não oferece. */
  | { type: 'chat.imagem.chave'; podem: boolean }
  /** O pedaço que o mestre espera. */
  | { type: 'chat.imagem.falta'; reqId: string; n: number }
  | { type: 'chat.imagem.resultado'; reqId: string; ok: true }
  | { type: 'chat.imagem.resultado'; reqId: string; ok: false; recusa: RecusaDaImagem; esperaMs?: number }

export function lerImagemDoMestre(value: Record<string, unknown>): ImagemDoChatHostMessage | null {
  const { type, reqId } = value
  if (type === 'chat.imagem.chave') return typeof value.podem === 'boolean' ? { type, podem: value.podem } : null
  if (!ehTextoAte(reqId, 1, REQ_ID_MAX_LENGTH)) return null
  if (type === 'chat.imagem.falta') return ehInteiroAte(value.n, 0, PEDACOS_MAX - 1) ? { type, reqId, n: value.n } : null
  if (type !== 'chat.imagem.resultado' || typeof value.ok !== 'boolean') return null
  if (value.ok) return { type, reqId, ok: true }
  // Motivo que esta página não conhece vira a recusa comum.
  const recusa = RECUSAS_DA_IMAGEM.find((motivo) => motivo === value.recusa) ?? 'falhou'
  return { type, reqId, ok: false, recusa, ...(ehInteiroAte(value.esperaMs, 1, 3_600_000) ? { esperaMs: value.esperaMs } : {}) }
}
