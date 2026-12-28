/**
 * SUSSURRO (22/12/2026, item 41): a conversa de duas pontas, jogador com jogador ou jogador com o mestre. Vai só às duas
 * pontas, com uma cópia montada para cada uma, e nunca ao disco. Nem o `playerId`, nem a cena, nem a existência da conversa
 * chega aos outros. O mestre lê todas: está dito na tela de quem escreve.
 */
import { CHAT_HISTORY_MAX, CHAT_TEXT_MAX_LENGTH, cleanChatText } from '../lib/chat'
import { avisarCampoIgnorado } from '../lib/fio/leitorTolerante'
import { ehNumeroFinito, ehTextoAte, isRecord } from '../lib/fio/validar'
import { lerAbrir, lerImagemDoChat, type ImagemDoChat } from '../regras/imagemDoChat'
import type { AjustesDaNarracao } from '../regras/narracao'
import { lerTelaDaNarracao } from './protocoloDaNarracao'
import { isRoomName } from './protocolo/leitoresDosRecados'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

// Jogador -> mestre

export interface SussurroEnviarMessage {
  type: 'sussurro.enviar'
  reqId: string
  /** O nome dele na sala, como no bilhete; `null` = o mestre. */
  para: string | null
  text: string
}

/** Texto limpo como o do chat; `para` ausente recusa (só o `null` escrito é o mestre). */
export function parseSussurroEnviar(value: Record<string, unknown>): SussurroEnviarMessage | null {
  const { reqId, para } = value
  if (!ehTextoAte(reqId, 1, REQ_ID_MAX_LENGTH) || typeof value.text !== 'string') return null
  if (para !== null && !isRoomName(para)) return null
  const text = cleanChatText(value.text)
  return ehTextoAte(text, 1, CHAT_TEXT_MAX_LENGTH) ? { type: 'sussurro.enviar', reqId, para, text } : null
}

// Mestre -> jogador

export interface SussurroNoFio {
  id: string
  at: number
  de: string
  para: string
  text: string
  /** Quem recebe esta cópia foi quem escreveu. */
  meu?: true
  /** A marca vem do host, nunca do nome: um jogador chamado "Mestre" não se passa por ele. */
  deMestre?: true
  paraMestre?: true
  /** A FALA DO NARRADOR (26/12/2026): só com `deMestre`. A página antiga a mostra como do Mestre. */
  narrador?: true
  /** IMAGEM (23/12/2026): a referência da mídia. O `text` nunca vem vazio: a página antiga mostra ele. */
  imagem?: ImagemDoChat
}

export type RecusaDoSussurro = 'too_soon' | 'sem_destino' | 'not_seated'

export type SussurroHostMessage =
  /**
   * `tela` (`protocoloDaNarracao.ts`): esta frase sobe agora na tela dela. `abrir` (`lerAbrir`): a imagem da linha, também.
   * Só ao vivo: a linha que esperou por ela não leva nenhum dos dois.
   */
  | { type: 'sussurro.msg'; msg: SussurroNoFio; tela?: AjustesDaNarracao; abrir?: true }
  /** As conversas dela, a quem entra ou volta. Troca a lista inteira. */
  | { type: 'sussurro.historia'; messages: SussurroNoFio[] }
  /** O mestre apagou a linha: some da tela das duas pontas. */
  | { type: 'sussurro.apagado'; id: string }
  | { type: 'sussurro.resultado'; reqId: string; ok: boolean; reason?: RecusaDoSussurro }

const RECUSAS: readonly RecusaDoSussurro[] = ['too_soon', 'sem_destino', 'not_seated']

function lerSussurro(value: unknown): SussurroNoFio | null {
  if (!isRecord(value)) return null
  const { id, at, de, para, text } = value
  if (!ehTextoAte(id, 1, REQ_ID_MAX_LENGTH) || !ehNumeroFinito(at) || !isRoomName(de) || !isRoomName(para) || !ehTextoAte(text, 1, CHAT_TEXT_MAX_LENGTH)) return null
  const imagem = lerImagemDoChat(value.imagem)
  return {
    id,
    at,
    de,
    para,
    text,
    ...(imagem === undefined ? {} : { imagem }),
    ...(value.meu === true ? { meu: true } : {}),
    ...(value.deMestre === true ? { deMestre: true } : {}),
    ...(value.paraMestre === true ? { paraMestre: true } : {}),
    ...(value.deMestre === true && value.narrador === true ? { narrador: true } : {}),
  }
}

/** Mensagem solta torta é recusada; na história a linha torta sai sozinha. Motivo desconhecido vira a recusa comum. */
export function parseSussurroHostMessage(data: Record<string, unknown>): SussurroHostMessage | null {
  switch (data.type) {
    case 'sussurro.msg': {
      const msg = lerSussurro(data.msg)
      return msg === null ? null : { type: 'sussurro.msg', msg, ...lerTelaDaNarracao(msg, data.tela), ...lerAbrir(msg.deMestre === true, msg.imagem, data.abrir) }
    }
    case 'sussurro.historia': {
      if (!Array.isArray(data.messages)) return null
      const messages: SussurroNoFio[] = []
      for (const item of data.messages.slice(-CHAT_HISTORY_MAX)) {
        const lido = lerSussurro(item)
        if (lido === null) avisarCampoIgnorado('sussurro.historia', 'messages[]')
        else messages.push(lido)
      }
      return { type: 'sussurro.historia', messages }
    }
    case 'sussurro.apagado':
      return ehTextoAte(data.id, 1, REQ_ID_MAX_LENGTH) ? { type: 'sussurro.apagado', id: data.id } : null
    case 'sussurro.resultado': {
      if (!ehTextoAte(data.reqId, 1, REQ_ID_MAX_LENGTH) || typeof data.ok !== 'boolean') return null
      const reason = data.ok ? undefined : RECUSAS.find((r) => r === data.reason)
      return { type: 'sussurro.resultado', reqId: data.reqId, ok: data.ok, ...(reason === undefined ? {} : { reason }) }
    }
    default:
      return null
  }
}
