import type { CarriedItem, PinItem } from '../types/map'

/**
 * QUEM LEVA METAL (29/12/2026), para o pórtico que "Só apita com metal". A marca "É de metal" mora no item do Acervo, e só lá: vale na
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

export function idsDeMetal(itens: readonly { id: string; metal?: true }[]): ReadonlySet<string> {
  return new Set(itens.filter(({ metal }) => metal === true).map(({ id }) => id))
}
