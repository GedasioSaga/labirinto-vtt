import { carriedItemsOf, cleanItemName, type ItemChange } from '../../lib/items'
import { moedasDe } from '../../lib/troca'
import { vendaNaFicha } from '../../lib/vendaDaLoja'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import type { LojaItem, Token } from '../../types/map'

/**
 * A VENDA DE UMA MERCADORIA, pronta para uma gravação só: um a menos no estoque, o item na mochila e o preço fora da bolsa. É a mesma conta
 * do "Vender" do mestre (`respostasDoMestreNaSessao.ts`) e do lojista que vende sozinho (`balcaoNaSessao.ts`). Ou o motivo de não dar.
 */
export function entregaDaVenda(pinId: string, item: LojaItem, token: Token, freshId: string, itemParaElas: ItemParaElas): { nome: string; pagou: number; change: ItemChange } | 'no_coins' | 'unavailable' {
  const daBanca = cleanItemName(item.nome)
  const nome = item.acervo === undefined ? daBanca : itemParaElas({ ...item.acervo, nome: daBanca }).nome
  // Id NOVO na mochila: a mesma mercadoria pode ser comprada de novo, e cada uma é um item (a do Acervo empilhável soma na vaga).
  const vendida = vendaNaFicha(carriedItemsOf(token), moedasDe(token), item, freshId, itemParaElas)
  if (vendida === 'semMoedas') return 'no_coins'
  if (vendida === null) return 'unavailable'
  return {
    nome,
    pagou: vendida.moedas === null ? 0 : moedasDe(token) - vendida.moedas,
    change: {
      venda: { pinId, itemId: item.id },
      mochilas: [{ tokenId: token.id, mochila: vendida.mochila }],
      ...(vendida.moedas === null ? {} : { bolsas: [{ tokenId: token.id, moedas: vendida.moedas }] }),
    },
  }
}
