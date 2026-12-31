/**
 * TORRE DE HASTES vista de cima (29/12/2026): a torre de treliça que afina para o alto e, na ponta, a roda de hastes abertas em leque, com os
 * dois aros que as prendem e a luz vermelha no miolo. De longe lê como uma roda de raios finos com um quadrado de ferro embaixo.
 *
 * A luz do topo é da luz do objeto (`lib/mobilia/luzesDosModernos.ts`), no meio e em `Z_DO_TOPO`. Material: nenhum. A enferrujada mora em
 * `versoes/torreDeHastesVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import type { Obra, Pincel } from './apoioDaLoja'
import { CHAPA_CLARA, DO_PONTEIRO, LATAO } from './apoioDaTransmissao'
import { anel, caixa, capsula, elipse, menos, type Ponto } from './formas'

export const Z_DO_TOPO = 104
const ALTO = 92
const [PE, PONTA] = [58, 15]
const HASTES = 24
const LADOS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const

interface DaTorre {
  readonly ferro: Rgb
  readonly haste: Rgb
  readonly miolo: Rgb
  /** Quais hastes faltam. */
  readonly faltam?: readonly number[]
  readonly pincel?: Pincel
  /** Quantas vezes o tamanho da peça de sempre. */
  readonly cresce?: number
}

export function porTorreDeHastes(o: Obra, { ferro, haste, miolo, faltam = [], pincel, cresce = 1 }: DaTorre): void {
  const [pe, ponta] = [PE * cresce, PONTA * cresce]
  const meia = (z: number): number => pe + ((ponta - pe) * z) / ALTO
  o.sombra(menos(caixa(-pe, -pe, pe, pe, 2), caixa(-pe + 6, -pe + 6, pe - 6, pe - 6, 1)), 18)
  o.sombra(elipse(0, 0, 100 * cresce, 100 * cresce), ALTO, 0.09, true)
  // As sapatas e os quatro pés, que se juntam no alto.
  for (const [i, [sx, sy]] of LADOS.entries()) {
    o.bloco(caixa(sx * pe - 8, sy * pe - 8, sx * pe + 8, sy * pe + 8, 1.6), 0, 5, [0xa8, 0xa6, 0x9e], 1 + i, { contorno: 0.42 })
    for (let z = 4; z <= ALTO; z += 3) o.chapa(elipse(sx * meia(z), sy * meia(z), 3, 3), z, ferro, 6 + i, { camada: 2, contorno: z > ALTO - 4 ? 0.4 : 0.3, pincel })
  }
  // Os quadros de cada andar, com o X da treliça.
  for (const [i, z] of [6, 34, 60, ALTO - 4].entries()) {
    const m = meia(z)
    const abaixo = meia(Math.max(6, z - 28))
    for (const [j, [sx, sy]] of LADOS.entries()) {
      const [tx, ty] = LADOS[(j + 1) % LADOS.length]
      const linha = (p: Ponto, q: Ponto, zz: number, r: number, n: number): void => o.bloco(capsula(p[0], p[1], q[0], q[1], r), zz, zz + 2, ferro, n, { camada: 2, contorno: 0.36, pincel })
      linha([sx * m, sy * m], [tx * m, ty * m], z, 1.7, 20 + i * 8 + j)
      if (i > 0) linha([sx * abaixo, sy * abaixo], [tx * m, ty * m], z - 12, 1.1, 24 + i * 8 + j)
    }
  }
  o.bloco(caixa(-ponta - 3, -ponta - 3, ponta + 3, ponta + 3, 2), ALTO - 4, ALTO, ferro, 60, { camada: 3, contorno: 0.44, pincel })
  for (let i = 0; i < HASTES; i += 1) {
    if (faltam.includes(i)) continue
    const ang = (i / HASTES) * Math.PI * 2
    const q = o.em(0, 0, ang)
    const longe = (i % 2 === 0 ? 108 : 92) * cresce
    q.bloco(capsula(14, 0, longe, 0, 1.25), ALTO + 1, ALTO + 3.4, haste, 70 + i, { camada: 4, contorno: 0.38, bisel: 0.8, pincel })
    if (i % 2 === 0) q.bloco(capsula(longe - 6, -4.6, longe - 6, 4.6, 0.95), ALTO + 2, ALTO + 4, haste, 100 + i, { camada: 4, contorno: 0.34, pincel })
  }
  for (const [i, r] of [52 * cresce, 84 * cresce].entries()) o.bloco(anel(0, 0, r, r, r - 1.9, r - 1.9), ALTO + 2, ALTO + 4.4, ferro, 130 + i, { camada: 5, contorno: 0.36, pincel })
  o.bloco(elipse(0, 0, 17, 17), ALTO, ALTO + 7, miolo, 140, { camada: 6, bisel: 2.4, contorno: 0.44, pincel })
  o.bloco(elipse(0, 0, 9, 9), ALTO + 7, ALTO + 9, GRAFITE, 142, { camada: 7, bisel: 1.4, contorno: 0.42 })
  o.bloco(elipse(0, 0, 4.4, 4.4), ALTO + 9, Z_DO_TOPO, DO_PONTEIRO, 144, { camada: 8, bisel: 1.8, contorno: 0.44 })
}

export const montarTorreDeHastes = naPegada(4, 4, (o) => porTorreDeHastes(o, { ferro: [0x74, 0x80, 0x88], haste: CHAPA_CLARA, miolo: LATAO }))
