import { itemParaAMochila } from '../../lib/conteudoDoObjeto'
import { ITEM_QUANTIDADE_MAX, mochilaComAchado, quantidadeDe, type ItemParaDar } from '../../lib/items'
import type { CarriedItem, Prop } from '../../types/map'
import type { ColheitaDoObjeto, ItemDaColheita } from '../../types/mapa/objetos'
import { itemEscondido } from '../itemEscondido'
import { contaDe, feitaQueVale, restoDaColheita, type ColhidoNoObjeto } from './registro'
import { colheitaLigada, itemNaVista, type ItemNaVista } from './vista'

/**
 * COLHER (ideia 5 do dono, 25/12/2026): a conta inteira do pedido, no mestre, sobre o mapa de AGORA. O item entra na
 * mochila pela porta do baú (`mochilaComAchado`); o desconhecido, pela do item oculto (`itemEscondido.ts`). O que não
 * coube continua no objeto.
 */

interface Pedido {
  prop: Prop
  /** Quem colhe: a chave da conta dela e o nome que o mestre lê. */
  de: { chave: string; nome: string }
  /** O dia do mapa. */
  dia: number
  mochila: readonly CarriedItem[]
  /** Só esta linha da lista; ausente = tudo o que há. No sorteado não conta: quem escolhe é o sorteio. */
  linha?: string
  sorteio: () => number
  novoId: () => string
}

export interface ColheitaPronta {
  mochila: CarriedItem[]
  /** O registro para o objeto; ausente = a regra dele não anota (sem limite). */
  colhido?: ColhidoNoObjeto
  /** O que entrou de fato, como ela o lê. Vazio = nada coube. */
  levou: ItemNaVista[]
  /** Algo do que ela pediu não coube e continua no objeto. */
  sobrou: boolean
}

export type RecusaDaColheita = 'indisponivel' | 'acabou'

/** O escondido que empilha entra numa vaga só, com a quantidade, e só soma em outro escondido igual: a pilha conhecida crescendo contaria o que ele é. */
function comEscondido(mochila: readonly CarriedItem[], item: ItemParaDar, quantidade: number, novoId: () => string): { mochila: CarriedItem[]; entraram: number } {
  const oculto = itemEscondido(item)
  const guardado = oculto.doVerbete?.guardado
  if (guardado?.empilhavel !== true || guardado.itemId === undefined) return mochilaComAchado(mochila, oculto, quantidade, novoId)
  const igual = mochila.find((vaga) => vaga.doVerbete?.verbeteId === oculto.doVerbete?.verbeteId && vaga.doVerbete?.guardado?.itemId === guardado.itemId)
  const antes = igual === undefined ? 0 : quantidadeDe(igual)
  const soma = Math.min(antes + quantidade, ITEM_QUANTIDADE_MAX)
  if (igual !== undefined) return { mochila: mochila.map((vaga) => (vaga === igual ? { ...vaga, quantidade: soma } : vaga)), entraram: soma - antes }
  return { mochila: [...mochila, { ...oculto, id: novoId(), ...(soma > 1 ? { quantidade: soma } : {}) }], entraram: soma }
}

function linhasDoPedido(colheita: ColheitaDoObjeto, resto: ItemDaColheita[], jaSorteou: boolean, { linha, sorteio }: Pedido): ItemDaColheita[] {
  if (colheita.sai === 'sorteado' && !jaSorteou) return resto.slice(Math.floor(sorteio() * resto.length)).slice(0, 1)
  return linha === undefined ? resto : resto.filter(({ id }) => id === linha)
}

export function colher(pedido: Pedido): ColheitaPronta | RecusaDaColheita {
  const { prop, de, dia, novoId } = pedido
  const colheita = colheitaLigada(prop)
  if (colheita === null) return 'indisponivel'
  const conta = contaDe(colheita, de.chave)
  const feita = feitaQueVale(colheita, conta, dia)
  const linhas = linhasDoPedido(colheita, restoDaColheita(colheita, feita), feita !== undefined, pedido)
  if (linhas.length === 0) return 'acabou'
  let mochila = [...pedido.mochila]
  const levou: ItemNaVista[] = []
  let sobrou = false
  for (const linha of linhas) {
    const item = itemParaAMochila(linha.item)
    const achado = linha.desconhecido === true ? comEscondido(mochila, item, linha.quantidade, novoId) : mochilaComAchado(mochila, item, linha.quantidade, novoId)
    mochila = achado.mochila
    sobrou ||= achado.entraram < linha.quantidade
    if (achado.entraram > 0) levou.push(itemNaVista({ ...linha, quantidade: achado.entraram }))
  }
  const sorteado = colheita.sai === 'sorteado' ? { sorteado: linhas[0].id } : {}
  const colhido: ColhidoNoObjeto = { propId: prop.id, de: conta, quem: de.nome, dia, levou: levou.map(({ id, quantidade }) => ({ id, quantidade })), ...sorteado }
  return { mochila, levou, sobrou, ...(colheita.vezes === 'sempre' ? {} : { colhido }) }
}
