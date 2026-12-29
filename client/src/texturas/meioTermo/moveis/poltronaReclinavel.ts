/**
 * POLTRONA RECLINÁVEL vista de cima (lote M4 da Cidade viva, 28/12/2026): a poltrona gorda da sala da televisão, com os braços
 * largos, o encosto de dois gomos e a alavanca do lado. Aqui, fechada; reclinada mora em `versoes/poltronaReclinavelVersoes.ts`.
 *
 * Como lê de longe: um bloco quase quadrado de estofado com três rolos grossos em volta do assento. Material: `estofado`.
 */
import { amassado, naPegada, porAlmofada } from './apoioDaCasaEDoHospital'
import { ACO, type Obra } from './apoioDaLoja'
import { caixa, capsula } from './formas'
import type { MaterialDaPeca } from './motor'

export const ASSENTO_DA_RECLINAVEL = 26
const ALTO_DO_BRACO = 36
const ALTO_DAS_COSTAS = 52

/** Os dois braços, da linha `y0` à `y1`, com a alavanca no da direita. */
export function porBracos(o: Obra, a: number, y0: number, y1: number, pano: MaterialDaPeca, n: number): void {
  const rugas = amassado(0.06)
  for (const lado of [-1, 1]) {
    const [x0, x1] = lado < 0 ? [-a + 0.8, -a + 12] : [a - 12, a - 0.8]
    o.bloco(caixa(x0 + 0.8, y0 + 0.6, x1 - 0.8, y1 - 0.6, 3), 2, 24, pano, n, { pincel: (_x, _y, s) => { s[3] -= 0.08 } })
    porAlmofada(o, caixa(x0, y0, x1, y1, 5.4), 24, ALTO_DO_BRACO, pano, n + 1, { camada: 4, bisel: 4.4, contorno: 0.36, pincel: rugas })
  }
  o.bloco(capsula(a - 1.6, 3, a - 1.6, 9, 1), 16, 19, ACO, n + 4, { camada: 5 })
}

/** Os dois gomos do encosto, um atrás do outro, entre as linhas `y0` e `y1`; o de trás é o mais alto. */
export function porGomosDoEncosto(o: Obra, a: number, y0: number, y1: number, [z0, z1]: readonly [number, number], pano: MaterialDaPeca, n: number): void {
  const meio = (y0 + y1) / 2
  const rugas = amassado(0.08, 9)
  porAlmofada(o, caixa(-a + 7, meio - 1, a - 7, y1, 6), 12, z0, pano, n, { camada: 3, bisel: 4.6, contorno: 0.36, pincel: rugas })
  porAlmofada(o, caixa(-a + 5.6, y0, a - 5.6, meio + 1.4, 6), 12, z1, pano, n + 2, { camada: 3, bisel: 4.6, contorno: 0.36, pincel: rugas })
}

export const montarPoltronaReclinavel = naPegada(0.9, 0.9, (o, a, b, c) => {
  const pano = c.m.estofado
  o.sombra(caixa(-a + 1, -b + 3, a - 1, b - 2, 6), ALTO_DO_BRACO)
  o.sombra(caixa(-a + 6, -b + 1, a - 6, -b + 14, 5), ALTO_DAS_COSTAS)
  o.bloco(caixa(-a + 3, -b + 5, a - 3, b - 3, 3), 0, 12, pano, 1, { pincel: (_x, _y, s) => { s[3] -= 0.16 } })
  porAlmofada(o, caixa(-a + 11.4, -b + 16, a - 11.4, b - 1.4, 5), 12, ASSENTO_DA_RECLINAVEL, pano, 5, { camada: 2, bisel: 4, contorno: 0.36, pincel: amassado(0.07) })
  porGomosDoEncosto(o, a, -b + 0.8, -b + 19, [45, ALTO_DAS_COSTAS], pano, 10)
  porBracos(o, a, -b + 9, b - 2.4, pano, 20)
})
