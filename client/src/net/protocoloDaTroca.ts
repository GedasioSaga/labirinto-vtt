import { ITEM_QUANTIDADE_MAX } from '../lib/leituraDoItem'
import { ehRefDeMidia } from '../lib/midia'

/**
 * TROCA COM NPC (pedido do dono de 02/12/2026; docs/design/itens-rework/PLANO.md, "Troca com NPC e fim do
 * Caderno (02/12)", etapa N1). O jogador dá um item ou paga moedas a um NPC encostado e visível; o MESTRE
 * aprova antes (resposta do dono: "Mestre aprova antes"). O host confere tudo, guarda o pedido e põe a linha na
 * Caixa do mestre; nada sai da mochila até o "Aceitar". Revoga a "decisão 2" de 12/11 (NPC nunca recebe item).
 *
 * - `troca.dar`: `quantidade` da vaga `vagaId` da ficha DELE `tokenId` ao NPC `paraTokenId`.
 * - `troca.pagar`: `moedas` ao NPC `paraTokenId`; sai da primeira ficha dele encostada que tem o bastante
 *   (a régua do "Pagar a…" entre colegas).
 * - `troca.resultado` (host → só quem pediu, com o mesmo `reqId`): `aguarda` = o pedido está na Caixa do
 *   mestre; `aceito` = o mestre aceitou e o item foi; `recusado` = o mestre recusou (`motivo`, a frase dele ou a
 *   padrão); `invalido` = o host recusou antes do mestre (longe, sumiu, a batalha), com o `motivo`.
 *
 * Entre colegas nada muda (`item.give`, `coins.give`, `mochila.dar`, sem aprovação). Aditivas: host antigo
 * responde `error invalid_message`; jogador antigo nunca as envia. Entrada do jogador é hostil: este parser
 * confere só a forma e os tetos. Não importa `protocol.ts`.
 */

export interface TrocaDarMessage {
  type: 'troca.dar'
  reqId: string
  /** A ficha (token) DELE que tem a vaga. */
  tokenId: string
  vagaId: string
  /** De 1 até o que a vaga tem. */
  quantidade: number
  paraTokenId: string
}

export interface TrocaPagarMessage {
  type: 'troca.pagar'
  reqId: string
  paraTokenId: string
  moedas: number
}

export type TrocaPlayerMessage = TrocaDarMessage | TrocaPagarMessage

/** O pedido como a conexão o monta: a mensagem sem o `reqId`. */
export type PedidoDeTroca = Omit<TrocaDarMessage, 'reqId'> | Omit<TrocaPagarMessage, 'reqId'>

export type EstadoDaTroca = 'aguarda' | 'aceito' | 'recusado' | 'invalido'

export interface TrocaResultadoMessage {
  type: 'troca.resultado'
  reqId: string
  estado: EstadoDaTroca
  /** O que vai ("Faca", "Barra de Ouro ×2", "3 moedas"), pelo mapa do mestre. */
  oQue?: string
  /** O NPC como o jogador o vê (o "Nome para os jogadores"). */
  quem?: string
  /** Só em `recusado` e `invalido`: a frase que o jogador lê. */
  motivo?: string
}

/** Teto do `motivo` (a régua do `mochila.resultado`). */
export const TROCA_MOTIVO_MAX = 240
/** Teto de `oQue` e `quem` no fio. */
export const TROCA_TEXTO_MAX = 120
/** A recusa do mestre sem frase escrita. */
export const MOTIVO_PADRAO_DA_RECUSA = 'O mestre preferiu que não fosse agora.'
/** Teto das moedas de um pedido (o mesmo inteiro seguro da bolsa). */
const MOEDAS_MAX = 1_000_000_000

const ID_MAX = 200
const ESTADOS: readonly EstadoDaTroca[] = ['aguarda', 'aceito', 'recusado', 'invalido']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function ehId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= ID_MAX
}

function ehInteiroEntre(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max
}

function textoCortado(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const limpo = value.trim().slice(0, max)
  return limpo === '' ? undefined : limpo
}

/** O pedido do jogador, campo a campo; qualquer campo torto recusa a mensagem inteira. */
export function parseTrocaPlayerMessage(value: unknown): TrocaPlayerMessage | null {
  if (!isRecord(value) || !ehId(value.reqId) || !ehId(value.paraTokenId)) return null
  const { reqId, paraTokenId } = value
  if (value.type === 'troca.dar') {
    if (!ehId(value.tokenId) || !ehId(value.vagaId) || !ehInteiroEntre(value.quantidade, ITEM_QUANTIDADE_MAX) || value.tokenId === paraTokenId) return null
    return { type: 'troca.dar', reqId, tokenId: value.tokenId, vagaId: value.vagaId, quantidade: value.quantidade, paraTokenId }
  }
  if (value.type === 'troca.pagar') {
    return ehInteiroEntre(value.moedas, MOEDAS_MAX) ? { type: 'troca.pagar', reqId, paraTokenId, moedas: value.moedas } : null
  }
  return null
}

/** A resposta do host como o jogador a lê; fora de forma, `null`. Os textos saem aparados e cortados. */
export function parseTrocaResultado(value: unknown): TrocaResultadoMessage | null {
  if (!isRecord(value) || value.type !== 'troca.resultado' || !ehId(value.reqId)) return null
  const estado = ESTADOS.find((candidato) => candidato === value.estado)
  if (estado === undefined) return null
  const oQue = textoCortado(value.oQue, TROCA_TEXTO_MAX)
  const quem = textoCortado(value.quem, TROCA_TEXTO_MAX)
  const motivo = estado === 'recusado' || estado === 'invalido' ? textoCortado(value.motivo, TROCA_MOTIVO_MAX) : undefined
  return { type: 'troca.resultado', reqId: value.reqId, estado, ...(oQue !== undefined ? { oQue } : {}), ...(quem !== undefined ? { quem } : {}), ...(motivo !== undefined ? { motivo } : {}) }
}

/**
 * O NPC ENTREGA (N2, pedido do dono de 02/12, item 2: "a mecânica de npc entregar item"; resposta dele: "Mestre
 * manda pelo NPC"). O mestre entrega, pelo cartão do token ou pela ficha do NPC, um item da mochila do NPC, um do
 * Acervo ou moedas a uma ficha de jogador ENCOSTADA; e o "Dar a…" da ficha do mestre a uma ficha de jogador. O
 * aviso vai só ao dono da ficha que recebeu, DEPOIS de o item estar na mochila dele: "Hector 2 te entregou Barra de
 * Ouro ×2", "Hector 2 te pagou 3 moedas". `quem` = o NPC como o jogador o vê ("Alguém" sem nome público); `imagem`
 * = a referência de mídia do item, para a miniatura (ausente = as iniciais). Mora aqui porque o verbo do
 * `item.given` de `protocol.ts` é só 'deu' | 'pagou', entre colegas. Aditiva: jogador antigo ignora.
 */
export interface TrocaEntregueMessage {
  type: 'troca.entregue'
  quem: string
  verbo: 'entregou' | 'pagou'
  /** "Barra de Ouro", "Barra de Ouro ×2" ou "3 moedas". */
  oQue: string
  imagem?: string
}

/** O aviso do NPC que entregou, como o jogador o lê; fora de forma, `null` (sem aviso). Textos aparados e cortados. */
export function parseTrocaEntregue(value: unknown): TrocaEntregueMessage | null {
  if (!isRecord(value) || value.type !== 'troca.entregue') return null
  if (value.verbo !== 'entregou' && value.verbo !== 'pagou') return null
  const quem = textoCortado(value.quem, TROCA_TEXTO_MAX)
  const oQue = textoCortado(value.oQue, TROCA_TEXTO_MAX)
  if (quem === undefined || oQue === undefined) return null
  return { type: 'troca.entregue', quem, verbo: value.verbo, oQue, ...(ehRefDeMidia(value.imagem) ? { imagem: value.imagem } : {}) }
}
