import type { Graphics } from 'pixi.js'

/**
 * O QUADRO DOS MÓVEIS (31/12/2026): quanto de desenho novo de móvel cabe em cada quadro da tela. Montar o desenho de uma peça que ainda não está
 * guardado custa alguns ms, e abrir um mapa cheio, ou pôr um lugar pronto, pedia centenas deles de uma vez: a tela travava por mais de 1 s. O que não
 * coube fica para os quadros seguintes.
 */
const DESENHO_NOVO_POR_QUADRO_MS = 8
/** Os desenhos que ficaram para depois, e como repintar cada um. */
const paraDepois = new Map<Graphics, () => void>()
let quadroPedido = false
let prazoDaRepintura = 0
/** O das contas começa na primeira delas: no jogador um desenho só tem todos os móveis, e repintá-los já gastaria o quadro. */
let prazoDasContas: number | null = null

/** Ainda cabe repintura neste quadro? A primeira pergunta abre o prazo e já pede o quadro seguinte. */
function cabeRepintura(): boolean {
  if (!quadroPedido) {
    quadroPedido = true
    prazoDaRepintura = performance.now() + DESENHO_NOVO_POR_QUADRO_MS
    requestAnimationFrame(() => {
      quadroPedido = false
      prazoDasContas = null
      repintarOsDeDepois()
    })
  }
  return performance.now() < prazoDaRepintura
}

/** Cabe montar mais um desenho neste quadro? O primeiro sempre cabe: senão, no desenho que tem todos os móveis, a fila não andaria. */
export function cabeOutroDesenho(): boolean {
  cabeRepintura()
  prazoDasContas ??= performance.now() + DESENHO_NOVO_POR_QUADRO_MS
  return performance.now() < prazoDasContas
}

export function deixarParaDepois(graphics: Graphics, repintar: () => void): void {
  paraDepois.set(graphics, repintar)
}

/** O desenho acabou de ser pintado de novo: o que estava na fila era mais velho. */
export function saiuDaFila(graphics: Graphics): void {
  paraDepois.delete(graphics)
}

export function repintarOsDeDepois(): void {
  for (const [graphics, repintar] of paraDepois) {
    if (!cabeRepintura()) return
    paraDepois.delete(graphics)
    if (!graphics.destroyed) repintar()
  }
}

/** Esvazia a fila num teste e começa um quadro novo. */
export function zerarOQuadroNoTeste(): void {
  paraDepois.clear()
  quadroPedido = false
  prazoDasContas = null
}
