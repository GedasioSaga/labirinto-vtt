import type { ItemChange } from '../../lib/items'
import type { MapData, Pin } from '../../types/map'
import { comoEscrever } from './doPino'
import { comMudanca } from './livro'

/**
 * O CAIXA FORA DA VITRINE: o cartão antigo, o "Vender" do mestre, o lojista que compra na conversa e quem leva no martelo sem ser da mesa. A
 * mesma conta da vitrine, na mesma gravação. `null` = o caixa não alcança, e nada muda. Loja sem conta de caixa: a mudança volta como veio.
 */
export function comOCaixa(map: MapData, pin: Pin, dia: number, entrou: number, change: ItemChange): ItemChange | null {
  const { caixa } = comoEscrever(map, pin, dia)
  if (!caixa.liga || entrou === 0) return change
  const livro = comMudanca(pin.vitrine?.livro, { de: '', nome: '', caixa: entrou, amizade: 0, fiados: [] }, dia, caixa)
  return typeof livro === 'string' ? null : { ...change, loja: { pinId: pin.id, estoque: [], ...change.loja, livro } }
}

/** Uma coisa sai da loja para quem não é da mesa, que paga `valor` ao caixa. */
export const levadaParaFora = (map: MapData, pin: Pin, dia: number, itemId: string, valor: number): ItemChange => {
  const change: ItemChange = { mochilas: [], loja: { pinId: pin.id, estoque: [{ itemId, delta: -1 }] } }
  return comOCaixa(map, pin, dia, valor, change) ?? change
}
