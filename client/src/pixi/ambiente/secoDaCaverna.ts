import { mudouNoEscuro, type CelulasDoEscuro } from '../../regras/caverna/escuro'
import { CELULAS } from '../../regras/caverna/malha'

export function novaTela(largura: number, altura: number): HTMLCanvasElement {
  const tela = document.createElement('canvas')
  tela.width = Math.max(1, largura)
  tela.height = Math.max(1, altura)
  return tela
}

/**
 * A caverna no seco, por baixo das casas já pintadas. Quem lê a máscara separa as duas pela cor: vermelho = casa ou coberta, seca para tudo (o
 * mesmo de sempre, com ou sem caverna); opaco sem vermelho = onde só a atmosfera não entra; opaco sem verde = caverna, coberta ou não. A sala só de
 * paredes é verde pura: seca para a atmosfera como uma casa, e aberta para o que o mestre liga no Clima.
 */
export function pintarCaverna(g: CanvasRenderingContext2D, celulas: CelulasDoEscuro): void {
  const folhas = folhasDaCaverna(celulas)
  if (folhas === null) return
  const { L, A, grade } = celulas
  const por = (modo: 'source-atop' | 'destination-over', tela: HTMLCanvasElement): void => {
    g.globalCompositeOperation = modo
    g.drawImage(tela, 0, 0, (L * grade) / CELULAS, (A * grade) / CELULAS)
  }
  por('source-atop', folhas.vermelha)
  por('destination-over', folhas.preta)
  g.globalCompositeOperation = 'source-over'
}

interface FolhasDaCaverna {
  readonly celulas: CelulasDoEscuro
  readonly vermelha: HTMLCanvasElement
  readonly preta: HTMLCanvasElement
}
/** Um pixel por célula, nas duas cores. Num mapa de 1.000 de lado são 4 milhões: o traço seguinte só troca o pedaço que ele mudou. */
let folhas: FolhasDaCaverna | null = null

function folhasDaCaverna(celulas: CelulasDoEscuro): FolhasDaCaverna | null {
  if (folhas?.celulas === celulas) return folhas
  const { L, A, dentro } = celulas
  const mudou = folhas === null ? null : mudouNoEscuro(folhas.celulas, celulas)
  const [vermelha, preta] = folhas !== null && mudou !== null ? [folhas.vermelha, folhas.preta] : [novaTela(L, A), novaTela(L, A)]
  for (const [tela, vermelho] of [[vermelha, 255], [preta, 0]] as const) { // as const: o par é tela e número, e não lista
    const c = tela.getContext('2d')
    if (c === null) return null
    for (const [i0, j0, i1, j1] of mudou ?? [[0, 0, L, A]]) {
      const pixels = c.createImageData(i1 - i0, j1 - j0)
      for (let j = j0, o = 0; j < j1; j += 1) {
        for (let q = j * L + i0; q < j * L + i1; q += 1, o += 4) {
          if (dentro[q] !== 1) continue
          pixels.data[o] = vermelho
          pixels.data[o + 3] = 255
        }
      }
      c.putImageData(pixels, i0, j0)
    }
  }
  folhas = { celulas, vermelha, preta }
  return folhas
}
