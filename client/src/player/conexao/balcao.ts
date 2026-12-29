/** O BALCÃO na tela da jogadora (População, fatia 2): a conversa com o lojista, do pedido à resposta. Só dados; quem manda é `pedidosDeItens.ts`. */
import type { BalcaoConversaMessage, RecusaDoBalcao } from '../../net/protocoloDoBalcao'
import type { OfertaDoLojista } from '../../regras/populacao/loja/balcao'
import type { FichaRecusada } from '../../net/protocolo/fichaRecusada'

export interface ConversaNoBalcao {
  pinId: string
  /** O pedido saiu e a resposta não chegou. */
  esperando: boolean
  /** O que ele compra dela; ausente = ela ainda não falou com ele. */
  ofertas?: OfertaDoLojista[]
  boato?: string
  /** O item que está sendo vendido agora: o nome sai da mochila dela, que muda antes de a resposta chegar. */
  vendendo?: string
  vendeu?: { nome: string; recebeu: number }
  recusa?: RecusaDoBalcao | FichaRecusada
}

/** Ela pediu para falar, ou para vender `vendendo`. O que ele já disse fica na tela. */
export function pedindoNoBalcao(antes: ConversaNoBalcao | undefined, pinId: string, vendendo?: string): ConversaNoBalcao {
  const disse: Pick<ConversaNoBalcao, 'ofertas' | 'boato'> = antes?.pinId !== pinId ? {} : { ...(antes.ofertas === undefined ? {} : { ofertas: antes.ofertas }), ...(antes.boato === undefined ? {} : { boato: antes.boato }) }
  return { ...disse, pinId, esperando: true, ...(vendendo === undefined ? {} : { vendendo }) }
}

/** A resposta do lojista. A de um balcão que ela já deixou não abre nada. */
export function comRespostaDoBalcao(antes: ConversaNoBalcao | undefined, msg: BalcaoConversaMessage): ConversaNoBalcao | undefined {
  if (antes === undefined || antes.pinId !== msg.pinId) return antes
  if ('recusa' in msg) return { ...pedindoNoBalcao(antes, msg.pinId), esperando: false, recusa: msg.fichaRecusada === true ? 'ficha_recusada' : msg.recusa }
  // A lista nova que vem depois de uma compra: a venda que ainda espera a resposta dela continua esperando.
  if (antes.vendendo !== undefined && msg.vendeu === undefined) return { ...antes, ofertas: msg.ofertas }
  const vendeu = msg.vendeu === undefined || antes.vendendo === undefined ? {} : { vendeu: { nome: antes.vendendo, recebeu: msg.vendeu.recebeu } }
  // O boato some da tela se o lojista deixou de o contar.
  return { pinId: msg.pinId, esperando: false, ofertas: msg.ofertas, ...(msg.boato === undefined ? {} : { boato: msg.boato }), ...vendeu }
}
