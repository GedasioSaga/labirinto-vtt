import type { LojaItem, MapData } from '../../types/map'

/**
 * O QUE UMA VENDA MUDA NA LOJA, na MESMA gravação da mochila e da bolsa (`ItemChange.loja`, `lib/items.ts`). Diferenças, e não a lista
 * nova: entra também nos passos do desfazer, por cima do que o mestre mudou depois.
 */
export interface MexidaNaLoja {
  pinId: string
  estoque: { itemId: string; delta: number }[]
  /** O que ela vendeu e a loja ainda não tinha. */
  novas?: LojaItem[]
  /** O dia em que o estoque foi renovado. */
  renovouNoDia?: number
}

/** O mapa com a mexida. Mercadoria sem conta de estoque não muda, e o estoque fica entre 0 e o teto. Nada a mudar: o MESMO mapa. */
export function mapaComMexida(map: MapData, mexida: MexidaNaLoja, tetos: { estoque: number; itens: number }): MapData {
  const pin = map.pins.find((p) => p.id === mexida.pinId)
  if (pin === undefined) return map
  const deltas = new Map<string, number>()
  for (const { itemId, delta } of mexida.estoque) deltas.set(itemId, (deltas.get(itemId) ?? 0) + delta)
  const antes = pin.loja ?? []
  const comEstoque = antes.map((item) => {
    const delta = deltas.get(item.id)
    if (delta === undefined || item.estoque === undefined) return item
    const estoque = Math.min(tetos.estoque, Math.max(0, item.estoque + delta))
    return estoque === item.estoque ? item : { ...item, estoque }
  })
  const novas = (mexida.novas ?? []).filter((nova) => !antes.some((item) => item.id === nova.id)).slice(0, Math.max(0, tetos.itens - antes.length))
  const mudouOEstoque = comEstoque.some((item, i) => item !== antes[i])
  const mudouODia = mexida.renovouNoDia !== undefined && pin.vitrine !== undefined && pin.vitrine.renovouNoDia !== mexida.renovouNoDia
  if (!mudouOEstoque && novas.length === 0 && !mudouODia) return map
  const novo = {
    ...pin,
    ...(mudouOEstoque || novas.length > 0 ? { loja: [...comEstoque, ...novas] } : {}),
    ...(mudouODia ? { vitrine: { ...pin.vitrine, renovouNoDia: mexida.renovouNoDia } } : {}),
  }
  return { ...map, pins: map.pins.map((p) => (p.id === pin.id ? novo : p)) }
}
