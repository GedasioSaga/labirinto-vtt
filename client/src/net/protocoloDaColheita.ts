/**
 * O QUE SE COLHE AQUI (ideia 5 do dono, 25/12/2026): o fio. A página só sabe que ali se colhe (`Prop.colheNaTela`); a lista
 * sai quando ela encosta e pede, e o que o mestre marcou como desconhecido vai sem nome, sem imagem e sem id do Acervo
 * (`regras/colheita/vista.ts`). O mestre confere tudo de novo a cada pedido (`sessao/colheitaNaSessao.ts`). Página antiga
 * ignora; o mestre antigo não manda a marca, e a página nova não pede.
 */
import { ehTextoAte, isRecord } from '../lib/fio/validar'
import { ehRefDeMidia } from '../lib/midia'
import type { ItemNaVista, VistaDaColheita } from '../regras/colheita/vista'
import { lerFichaRecusada, type ComFichaRecusada } from './protocolo/fichaRecusada'

const ID_MAX = 200
const NOME_MAX = 200
/** Teto do que a página aceita: o da lista do mestre, com folga. */
const ITENS_MAX = 60

export type ColheitaPlayerMessage =
  | { type: 'colheita.abrir'; propId: string }
  /** `linha`: só aquele item da lista; ausente = tudo (ou o sorteio). */
  | { type: 'colheita.colher'; propId: string; linha?: string }

/** Por que não. O "acabou" não é recusa: é a vista vazia, com a `volta`. */
const RECUSAS_DA_COLHEITA = ['indisponivel', 'longe', 'parado', 'batalha', 'pausa'] as const
export type RecusaNaColheita = (typeof RECUSAS_DA_COLHEITA)[number]

export type ColheitaHostMessage =
  /** `levou`: só na resposta de quem colheu, com o que entrou na mochila (vazio = nada coube); `sobrou` = algo não coube e ficou. */
  | { type: 'colheita.vista'; propId: string; vista: VistaDaColheita; levou?: ItemNaVista[]; sobrou?: true }
  /** `fichaRecusada`: o Lobby não aceitou a ficha, e o que se colhia segue lá. */
  | ({ type: 'colheita.recusado'; propId: string; motivo: RecusaNaColheita } & ComFichaRecusada)

export function parseColheitaPlayerMessage(value: Record<string, unknown>): ColheitaPlayerMessage | null {
  const { type, propId, linha } = value
  if (!ehTextoAte(propId, 1, ID_MAX)) return null
  if (type === 'colheita.abrir') return { type, propId }
  if (type !== 'colheita.colher') return null
  if (linha === undefined) return { type, propId }
  return ehTextoAte(linha, 1, ID_MAX) ? { type, propId, linha } : null
}

function lerItens(valor: unknown): ItemNaVista[] | null {
  if (!Array.isArray(valor) || valor.length > ITENS_MAX) return null
  const itens = valor.flatMap((um: unknown): ItemNaVista[] => {
    if (!isRecord(um) || !ehTextoAte(um.id, 1, ID_MAX) || !ehTextoAte(um.nome, 1, NOME_MAX)) return []
    if (typeof um.quantidade !== 'number' || !Number.isSafeInteger(um.quantidade) || um.quantidade < 1) return []
    return [{ id: um.id, nome: um.nome, quantidade: um.quantidade, ...(ehRefDeMidia(um.imagem) ? { imagem: um.imagem } : {}) }]
  })
  return itens.length === valor.length ? itens : null
}

function lerVista(valor: unknown): VistaDaColheita | null {
  if (!isRecord(valor)) return null
  const { vezes, para, volta } = valor
  const itens = lerItens(valor.itens)
  if (itens === null || (vezes !== 'uma' && vezes !== 'dia' && vezes !== 'sempre') || (para !== 'jogador' && para !== 'grupo')) return null
  const quando = volta === null || (typeof volta === 'number' && Number.isSafeInteger(volta) && volta >= 1) ? { volta } : {}
  return { itens, sorteia: valor.sorteia === true, vezes, para, ...quando }
}

/** Leitor tudo ou nada: forma torta, a página não mostra nada. */
export function parseColheitaHostMessage(data: unknown): ColheitaHostMessage | null {
  if (!isRecord(data) || !ehTextoAte(data.propId, 1, ID_MAX)) return null
  const { propId } = data
  if (data.type === 'colheita.recusado') {
    const motivo = RECUSAS_DA_COLHEITA.find((um) => um === data.motivo)
    return motivo === undefined ? null : { type: 'colheita.recusado', propId, motivo, ...lerFichaRecusada(data) }
  }
  if (data.type !== 'colheita.vista') return null
  const vista = lerVista(data.vista)
  const levou = data.levou === undefined ? undefined : lerItens(data.levou)
  if (vista === null || levou === null) return null
  return { type: 'colheita.vista', propId, vista, ...(levou === undefined ? {} : { levou }), ...(data.sobrou === true ? { sobrou: true } : {}) }
}
