import { isRecord } from '../lib/fio/validar'
import type { OfertaDoLojista } from '../regras/populacao/loja/balcao'
import { lerFichaRecusada, type ComFichaRecusada } from './protocolo/fichaRecusada'

/**
 * O BALCÃO DA LOJA (População, fatia 2): falar com o lojista e vender a ele. A compra continua sendo o `pin.buy`. Aditivo: o app antigo
 * ignora os pedidos, e a página antiga ignora a resposta. O que o lojista diz só existe na resposta a quem falou com ele: nada disto vai no
 * mapa. Os nomes dos itens também não vão: a jogadora lê os da mochila dela.
 */

export interface BalcaoFalarMessage {
  type: 'balcao.falar'
  pinId: string
}

/** Vende 1 da vaga ao lojista. `pedido` é o id do toque: o mesmo pedido chegando de novo não vende duas vezes. */
export interface BalcaoVenderMessage {
  type: 'balcao.vender'
  pinId: string
  vagaId: string
  pedido: string
}

/**
 * Por que o lojista não atendeu. `unavailable`: não há lojista ali para ela (inexistente, no escuro, oculto); `far`: nenhuma ficha dela no
 * balcão; `closed`: não é hora ou não há quem atenda; `too_soon`: pediu cedo demais; `mudou` e `bolsa`: ver `RecusaDoLojista`.
 */
export const RECUSAS_DO_BALCAO = ['unavailable', 'far', 'closed', 'too_soon', 'mudou', 'bolsa'] as const
export type RecusaDoBalcao = (typeof RECUSAS_DO_BALCAO)[number]

/** O lojista respondeu, só a quem falou. */
export type BalcaoConversaMessage =
  | { type: 'balcao.conversa'; pinId: string; boato?: string; ofertas: OfertaDoLojista[]; vendeu?: { vagaId: string; recebeu: number } }
  | ({ type: 'balcao.conversa'; pinId: string; recusa: RecusaDoBalcao } & ComFichaRecusada)

/** Teto dos ids que chegam pelo fio (o `REQ_ID_MAX_LENGTH` do protocolo). */
const ID_MAX = 64
const LETRAS_MAX = 400
const OFERTAS_MAX = 400

const id = (v: unknown): v is string => typeof v === 'string' && v.length >= 1 && v.length <= ID_MAX
const moeda = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0

/** O pedido do balcão como veio da jogadora; `null` = torto. */
export function lerPedidoDoBalcao(valor: Record<string, unknown>): BalcaoFalarMessage | BalcaoVenderMessage | null {
  if (!id(valor.pinId)) return null
  if (valor.type === 'balcao.falar') return { type: 'balcao.falar', pinId: valor.pinId }
  if (valor.type !== 'balcao.vender' || !id(valor.vagaId) || !id(valor.pedido)) return null
  return { type: 'balcao.vender', pinId: valor.pinId, vagaId: valor.vagaId, pedido: valor.pedido }
}

/** A resposta do lojista como a página a lê; `null` = torta. */
export function lerConversaDoBalcao(valor: Record<string, unknown>): BalcaoConversaMessage | null {
  if (!id(valor.pinId)) return null
  const recusa = RECUSAS_DO_BALCAO.find((r) => r === valor.recusa)
  if (recusa !== undefined) return { type: 'balcao.conversa', pinId: valor.pinId, recusa, ...lerFichaRecusada(valor) }
  if (!Array.isArray(valor.ofertas)) return null
  const ofertas = valor.ofertas.slice(0, OFERTAS_MAX).flatMap((o: unknown): OfertaDoLojista[] => (isRecord(o) && id(o.vagaId) && moeda(o.paga) ? [{ vagaId: o.vagaId, paga: o.paga }] : []))
  const { vendeu } = valor
  return {
    type: 'balcao.conversa',
    pinId: valor.pinId,
    ofertas,
    ...(typeof valor.boato === 'string' && valor.boato !== '' ? { boato: valor.boato.slice(0, LETRAS_MAX) } : {}),
    ...(isRecord(vendeu) && id(vendeu.vagaId) && moeda(vendeu.recebeu) ? { vendeu: { vagaId: vendeu.vagaId, recebeu: vendeu.recebeu } } : {}),
  }
}
