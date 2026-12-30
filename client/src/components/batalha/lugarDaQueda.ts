/**
 * Onde a caixa "Você caiu" mora: no pé da tela, como sempre, ou no alto, quando o pé cobriria a ficha que caiu. Cobrindo nos
 * dois (a tela baixa, a ficha no meio), o que cobre menos, e a ficha coberta sai dita para a câmera trazê-la; no empate, o
 * pé. Puro.
 */

export type LugarDaQueda = 'pe' | 'alto'

/** A caixa (a largura e a altura que ela tem) e até onde ela pode ir: o `alto` e o `pe` do mapa livre, em px da janela. */
export interface CaixaDaQueda {
  esquerda: number
  direita: number
  altura: number
  alto: number
  pe: number
}

/** Quanto da ficha (o quadrado em volta dela, com o nome logo embaixo) fica debaixo da caixa posta de `topo` a `fundo`. */
function coberto({ x, y, raio }: { x: number; y: number; raio: number }, caixa: CaixaDaQueda, topo: number, fundo: number): number {
  const largura = Math.min(x + raio, caixa.direita) - Math.max(x - raio, caixa.esquerda)
  const altura = Math.min(y + raio, fundo) - Math.max(y - raio, topo)
  return largura > 0 && altura > 0 ? largura * altura : 0
}

/** A ficha que a caixa cobre, toda ou só na beira, com o raio dela na tela. */
export interface FichaCoberta {
  readonly tokenId: string
  readonly raio: number
}

export function lugarDaQueda(caixa: CaixaDaQueda, fichas: readonly { tokenId: string; x: number; y: number; raio: number }[]): { onde: LugarDaQueda; coberta: FichaCoberta | null } {
  const altura = Math.min(caixa.altura, Math.max(0, caixa.pe - caixa.alto))
  const soma = (topo: number, fundo: number) => fichas.reduce((total, ficha) => total + coberto(ficha, caixa, topo, fundo), 0)
  const onde = soma(caixa.alto, caixa.alto + altura) < soma(caixa.pe - altura, caixa.pe) ? 'alto' : 'pe'
  const topo = onde === 'alto' ? caixa.alto : caixa.pe - altura
  const coberta = fichas.find((ficha) => coberto(ficha, caixa, topo, topo + altura) > 0)
  return { onde, coberta: coberta === undefined ? null : { tokenId: coberta.tokenId, raio: coberta.raio } }
}
