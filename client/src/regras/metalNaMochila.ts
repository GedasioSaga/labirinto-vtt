import { ETIQUETA_DO_METAL, temEtiqueta } from '../lib/batalha/etiquetas'
import type { CarriedItem, PinItem } from '../types/map'

/**
 * QUEM LEVA METAL (29/12/2026), para o pórtico que "Só apita com metal". A marca mora no item do Acervo, e só lá: vale na
 * hora para as cópias já dadas. Quem conta é o mestre, com a mochila (o que está na mão é uma vaga dela); a mochila de uma jogadora
 * nunca vai a outra. Pura.
 */

type ItemDali = Pick<PinItem, 'itemId' | 'doVerbete'>

/** O item que os jogadores ainda não conhecem, ou que o mestre chama de outro jeito, também aponta para o do Acervo. */
export const idDeVerdade = (item: ItemDali): string | undefined => item.itemId ?? item.doVerbete?.guardado?.itemId ?? item.doVerbete?.solto?.peca

export function levaMetal(mochila: readonly CarriedItem[], ehMetal: (itemId: string) => boolean): boolean {
  return mochila.some((vaga) => {
    const itemId = idDeVerdade(vaga)
    return itemId !== undefined && ehMetal(itemId)
  })
}

interface MarcasDoItem {
  metal?: true
  etiquetas?: readonly string[]
}

/** A caixa "É de metal" e a etiqueta "Metálico", que a batalha lê nas armas e na roupa, são uma marca só. */
export function ehDeMetal({ metal, etiquetas }: MarcasDoItem): boolean {
  return metal === true || temEtiqueta(etiquetas, ETIQUETA_DO_METAL)
}

export function idsDeMetal(itens: readonly (MarcasDoItem & { id: string })[]): ReadonlySet<string> {
  return new Set(itens.filter(ehDeMetal).map(({ id }) => id))
}
