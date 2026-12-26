import { mochilaComItemDoAcervo, quantidadeDe, type ItemParaDar } from '../lib/items'
import type { CarriedItem } from '../types/map'
import { escondido } from './nomeDoVerbete'

/**
 * ITEM ESCONDIDO PELO MESTRE (25/12/2026): o mesmo "Item desconhecido" do Prelúdio (`nomeDoVerbete.ts`), sem verbete
 * nenhum por trás. Quem marca é o mestre, no objeto em que se colhe, e quem revela também é ele, na mochila. O item de
 * verdade fica guardado dentro, só na máquina do mestre: o fio e a nuvem já tiram o `doVerbete` por toda porta.
 *
 * O id abaixo não é de verbete nenhum, então as contas do Prelúdio respondem "fica" e não mexem no item. Um app de antes
 * também guarda o item inteiro, porque lê um `doVerbete` como outro qualquer.
 */
export const ESCONDIDO_PELO_MESTRE = 'escondido-pelo-mestre'

/** O item como o jogador vai carregá-lo até o mestre revelar. O que o Prelúdio já esconde fica com ele. */
export function itemEscondido(item: ItemParaDar): ItemParaDar {
  return item.doVerbete?.guardado === undefined ? escondido(item, ESCONDIDO_PELO_MESTRE) : item
}

/** Foi o mestre quem escondeu, no objeto em que se colhe? (o do Prelúdio se revela por lá) */
export function escondidoPeloMestre(item: Pick<CarriedItem, 'doVerbete'>): boolean {
  return item.doVerbete?.verbeteId === ESCONDIDO_PELO_MESTRE && item.doVerbete.guardado !== undefined
}

/** A vaga com o nome e os dados de verdade; o mesmo objeto quando não foi o mestre quem escondeu. */
export function itemRevelado(vaga: CarriedItem): CarriedItem {
  if (!escondidoPeloMestre(vaga)) return vaga
  const { doVerbete, ...solto } = vaga
  return { ...solto, ...doVerbete?.guardado }
}

/** "Revelar" na mochila: a vaga ganha o nome e, se já há pilha do mesmo item, junta nela (é a pilha que a mesa de alquimia gasta). `null` = nada a revelar. */
export function revelarNaMochila(mochila: readonly CarriedItem[], vagaId: string): CarriedItem[] | null {
  const vaga = mochila.find((item) => item.id === vagaId)
  if (vaga === undefined || !escondidoPeloMestre(vaga)) return null
  const { id, quantidade: _daVaga, ...item } = itemRevelado(vaga)
  const outras = mochila.filter((outra) => outra !== vaga)
  const temPilha = item.empilhavel === true && item.itemId !== undefined && outras.some((outra) => outra.itemId === item.itemId)
  const junta = temPilha ? mochilaComItemDoAcervo(outras, item, quantidadeDe(vaga), id) : null
  // A pilha cheia não engole a sobra: aí a vaga só ganha o nome, no lugar dela.
  if (junta !== null && junta.entraram === quantidadeDe(vaga)) return junta.mochila
  return mochila.map((outra) => (outra === vaga ? itemRevelado(vaga) : outra))
}
