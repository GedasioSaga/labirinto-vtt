/**
 * PINHEIRO COM NEVE VISTO DE CIMA (22/12/2026): os galhos do `pinheiroDeCima.ts` no inverno, no mesmo lugar. A neve pousa
 * em lombos, um por galho, e os da mesma saia se juntam num anel branco de beira recortada; entre um anel e outro sobra
 * a ponta escura das agulhas. Como lê a 25% de zoom: uma roseta branca riscada de verde, mais verde embaixo à direita.
 *
 * A neve pesa do lado da luz, e do lado da sombra sobra uma meia-lua de galho limpo. O anel feito de uma peça só, com um
 * gomo redondo por galho, lia como uma dália branca: por isso ela segue o galho.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca, VOLTA, LUZ_X, LUZ_Y } from './_folha'
import type { NeveDaPena } from './_penas'
import { porPinheiro, type CoresDoPinheiro, type Pinheiro, type Saia } from './_pinheirosDeCima'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 3
const RAIO = (CASAS * 56) / 2 - 1

const DE_INVERNO: CoresDoPinheiro = {
  escada: ['#205a4f', '#28685b', '#347868', '#488c7d', '#6ca696', '#9cc4b8'].map(rgb),
  marrom: rgb('#47554a'),
  nervura: rgb('#a9cdc2'),
  piso: rgb('#1b4640'),
}
const NEVE = rgb('#e4ecf2')
const SOMBRA_DA_NEVE = rgb('#a9bccd')

/** Quatro saias, e não cinco: o anel precisa de largura para a neve e para a ponta do galho que sobra dela. */
const SAIAS: readonly Saia[] = [
  { raio: 1, galhos: [13, 15], largura: 0.21, tom: 0.4 },
  { raio: 0.76, galhos: [11, 12], largura: 0.2, tom: 1.1 },
  { raio: 0.52, galhos: [9, 10], largura: 0.17, tom: 1.9 },
  { raio: 0.29, galhos: [7, 8], largura: 0.12, tom: 2.9 },
]

/** Até que fração do galho a neve chega no lado da luz, de través e no lado da sombra; e o quanto ela varia e ondula. */
interface Nevada {
  readonly naLuz: number
  readonly deTraves: number
  readonly naSombra: number
  readonly varia: number
  readonly ondula: number
}

const POUCA: Nevada = { naLuz: 0.74, deTraves: 0.5, naSombra: -0.1, varia: 0.34, ondula: 0.9 }
const METADE: Nevada = { naLuz: 0.88, deTraves: 0.78, naSombra: 0.1, varia: 0.18, ondula: 0.45 }
const COBERTO: Nevada = { naLuz: 0.98, deTraves: 0.94, naSombra: 0.82, varia: 0.1, ondula: 0.25 }
/** Menos neve do que isto no galho lia como risco de giz: ele fica limpo. */
const POUCO_DEMAIS = 0.34

/** O montinho de neve da ponta: um redondo torto e de beira mole, para não ler como botão nem como biscoito. */
function porPonta(c: ContextoDoCarimbo, cena: Cena, [x, y]: readonly [number, number], raio: number): void {
  const sorte = sorteioDaPeca(c.semente, 14800)
  const a = sorte(0, 1) * VOLTA
  const b = sorte(0, 2) * VOLTA
  const forma: Forma = {
    b: [x - raio * 1.4, y - raio * 1.4, x + raio * 1.4, y + raio * 1.4],
    d(px, py) {
      const rumo = Math.atan2(py - y, px - x)
      return Math.hypot(px - x, py - y) - raio * (1 + 0.15 * Math.cos(2 * rumo + a) + 0.07 * Math.cos(5 * rumo + b) + 0.06 * Math.cos(7 * rumo + a))
    },
  }
  cena.partes.push(
    c.peca(forma, { classe: 'liso', rgb: NEVE }, {
      bisel: 0,
      contorno: 0,
      suave: 3,
      luz: 0.07,
      semente: 700,
      textura(_u, _v, px, py, p, s) {
        const contra = -((px - x) * LUZ_X + (py - y) * LUZ_Y) / raio
        const azul = Math.min(1, Math.max(0, 0.8 * contra))
        for (let i = 0; i < 3; i += 1) s[i] += (SOMBRA_DA_NEVE[i] - s[i]) * azul
        s[3] += ruido(px * 0.14 + p.su, py * 0.14 + p.sv) * 0.05
      },
    }),
  )
}

function nevado(id: string, nome: string, n: Nevada, ponta: number): CarimboPintado {
  const especie: Pinheiro = { raio: RAIO, cores: DE_INVERNO, saias: SAIAS, desvio: [22, 34], desigual: 0.14, torta: 0.07 }
  const neveDo = (rumo: number, k: number, sorte: number): NeveDaPena | undefined => {
    const daLuz = Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y
    // Quanto mais alta a saia, menos o lado da sombra perde: sobra uma meia-lua na beira, e não uma fatia até a ponta.
    const alta = k / (SAIAS.length - 1)
    const naSombra = n.naSombra + (n.deTraves - n.naSombra) * alta
    const cobre = n.deTraves + (daLuz > 0 ? n.naLuz - n.deTraves : n.deTraves - naSombra) * daLuz - n.varia * sorte * (1 - alta) + 0.12 * alta
    return cobre < POUCO_DEMAIS ? undefined : { cor: NEVE, sombra: SOMBRA_DA_NEVE, cobre, ondula: n.ondula }
  }
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 3.5,
    sombra: 'deitada',
    montar: (c, cena) => porPonta(c, cena, porPinheiro(c, cena, especie, neveDo), ponta),
  })
}

export const carimbo = nevado('pinheiro-de-cima-nevado', 'Pinheiro com neve visto de cima', METADE, 8)
export const pouca = nevado('pinheiro-de-cima-nevado-pouca', 'Pinheiro com pouca neve visto de cima', POUCA, 6)
export const coberto = nevado('pinheiro-de-cima-nevado-coberto', 'Pinheiro coberto de neve visto de cima', COBERTO, 10)

export const paleta: readonly Rgb[] = [...DE_INVERNO.escada, DE_INVERNO.marrom, DE_INVERNO.nervura, NEVE, SOMBRA_DA_NEVE]
