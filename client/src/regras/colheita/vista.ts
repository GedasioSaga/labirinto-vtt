import { ehRefDeMidia } from '../../lib/midia'
import { ITEM_DESCONHECIDO } from '../nomeDoVerbete'
import type { ColheitaDoObjeto, ItemDaColheita, Prop } from '../../types/mapa/objetos'
import { contaDe, feitaQueVale, restoDaColheita } from './registro'

/**
 * O QUE A JOGADORA LÊ DO OBJETO (ideia 5 do dono, 25/12/2026): só depois de encostar e pedir. O que o mestre marcou como
 * desconhecido vai sem nome, sem imagem e sem o id do Acervo: o id da linha é sorteado e não diz nada.
 */
export interface ItemNaVista {
  id: string
  nome: string
  quantidade: number
  /** Só referência de mídia, como no desfecho do baú. */
  imagem?: string
}

export interface VistaDaColheita {
  /** Vazio = acabou: a `volta` diz quando dá de novo. */
  itens: ItemNaVista[]
  /** `true` = sai um destes, sorteado; `false` = tudo isto é de quem pegar. */
  sorteia: boolean
  vezes: ColheitaDoObjeto['vezes']
  para: ColheitaDoObjeto['para']
  /** Só quando acabou: em quantos dias do mapa volta a dar; `null` = não dá mais. */
  volta?: number | null
}

/** A colheita que vale agora: com algo na lista e ligada pelo mestre. `null` = o objeto é só enfeite. */
export function colheitaLigada(prop: Pick<Prop, 'colheita'>): ColheitaDoObjeto | null {
  const { colheita } = prop
  return colheita === undefined || colheita.desligada === true || colheita.itens.length === 0 ? null : colheita
}

export function itemNaVista({ id, item, quantidade, desconhecido }: Pick<ItemDaColheita, 'id' | 'item' | 'quantidade' | 'desconhecido'>): ItemNaVista {
  if (desconhecido === true || item.doVerbete?.guardado !== undefined) return { id, nome: ITEM_DESCONHECIDO, quantidade }
  return { id, nome: item.nome, quantidade, ...(ehRefDeMidia(item.imagem) ? { imagem: item.imagem } : {}) }
}

/** `chave`: quem pede (`contaDe`). `null` = nada se colhe aqui. */
export function vistaDaColheita(prop: Pick<Prop, 'colheita'>, chave: string, dia: number): VistaDaColheita | null {
  const colheita = colheitaLigada(prop)
  if (colheita === null) return null
  const feita = feitaQueVale(colheita, contaDe(colheita, chave), dia)
  const resto = restoDaColheita(colheita, feita)
  const { vezes, para } = colheita
  const vista = { itens: resto.map(itemNaVista), sorteia: colheita.sai === 'sorteado' && feita === undefined, vezes, para }
  if (resto.length > 0 || feita === undefined) return vista
  return { ...vista, volta: vezes === 'uma' ? null : feita.dia + 1 - dia }
}
