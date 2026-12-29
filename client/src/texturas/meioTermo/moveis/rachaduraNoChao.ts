/**
 * RACHADURA NO CHÃO vista de cima (29/12/2026): a fenda que abre e fecha pelo caminho, com o lábio claro do lado da luz, o fundo escuro e as
 * lascas soltas na beira. É rente ao piso e serve em qualquer chão. A larga e a em estrela moram em `versoes/rachaduraNoChaoVersoes.ts`.
 *
 * É enfeite: para alguém cair, o mestre põe o buraco. Material: nenhum.
 */
import { LUZ_X, LUZ_Y } from '../../../carimbos/pintados/_folha'
import { misturar, type Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { tinta, type Obra } from './apoioDaLoja'
import { dentro } from './apoioDaTransmissao'
import { BREU, porPedrinhas, tonsDaPedra } from './apoioDoSubsolo'
import type { Forma } from './formas'
import { ruido } from './motor'
import { naTela } from './pilhaDeFatias'
import { quartosDoGiro } from './pipaDeitada'

const PAREDE_DA_FENDA: Rgb = [0x7c, 0x72, 0x68]
const PEDRA_DO_CHAO = tonsDaPedra({ classe: 'pedra', rgb: [0x92, 0x8a, 0x80] })

/** Um ponto da fenda: onde passa e a meia largura dela ali, em px. */
type NaFenda = readonly [x: number, y: number, meia: number]

/** A fenda por uma fila de pontos, afinando de um ao outro, com a beira roída. */
export function fendaPor(ramos: readonly (readonly NaFenda[])[], semente: number): Forma {
  const pedacos = ramos.flatMap((ramo) => ramo.slice(1).map((b, i) => {
    const a = ramo[i]
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    return { a, dx, dy, l2: dx * dx + dy * dy, engrossa: b[2] - a[2] }
  }))
  const xs = ramos.flat()
  const folga = Math.max(...xs.map(([, , r]) => r)) + 4
  return {
    b: [Math.min(...xs.map(([x]) => x)) - folga, Math.min(...xs.map(([, y]) => y)) - folga, Math.max(...xs.map(([x]) => x)) + folga, Math.max(...xs.map(([, y]) => y)) + folga],
    d: (x, y) => {
      const [tx, ty] = [x + ruido(x * 0.13 + semente, y * 0.13) * 2.6, y + ruido(x * 0.13, y * 0.13 + semente) * 2.6]
      let perto = Infinity
      for (const { a, dx, dy, l2, engrossa } of pedacos) {
        const t = Math.min(1, Math.max(0, ((tx - a[0]) * dx + (ty - a[1]) * dy) / l2))
        perto = Math.min(perto, Math.hypot(tx - a[0] - dx * t, ty - a[1] - dy * t) - a[2] - engrossa * t)
      }
      return perto + ruido(x * 0.42, y * 0.42 + semente) * 0.9
    },
  }
}

/** Até onde o lábio vai para fora da fenda, em px. */
const LABIO = 5

/** A fenda no piso: o lábio gasto em volta, a parede que pega luz e o fundo. `funda` = quantos px até o escuro cheio. */
export function porFenda(o: Obra, q: number, fenda: Forma, funda: number, n: number): void {
  const rumo = (x: number, y: number): readonly [number, number] => naTela(fenda.d(x + 1, y) - fenda.d(x - 1, y), fenda.d(x, y + 1) - fenda.d(x, y - 1), q)
  const comLabio: Forma = { b: [fenda.b[0] - LABIO, fenda.b[1] - LABIO, fenda.b[2] + LABIO, fenda.b[3] + LABIO], d: (x, y) => fenda.d(x, y) - LABIO }
  o.chapa(comLabio, 0.2, PAREDE_DA_FENDA, n, {
    camada: 0, bisel: 0, contorno: 0,
    pincel: (x, y, s) => {
      const d = fenda.d(x, y)
      const [gx, gy] = rumo(x, y)
      // A beira virada para a luz clareia; a de lá escurece: é o que diz que ali o chão afunda.
      const daLuz = (gx * LUZ_X + gy * LUZ_Y) * 0.5
      tinta(s, daLuz > 0 ? misturar(BREU, PAREDE_DA_FENDA, 0.4) : [0xd8, 0xce, 0xbe])
      s[5] = Math.min(0.62, Math.abs(daLuz) * 0.9 + 0.12) * dentro(d - 0.6 - ruido(x * 0.3, y * 0.3) * 2, LABIO * 0.8)
    },
  })
  o.chapa(fenda, 0.4, BREU, n + 1, {
    camada: 0, bisel: 0, contorno: 0.42,
    pincel: (x, y, s) => {
      const fundo = Math.min(1, -fenda.d(x, y) / funda)
      const [gx, gy] = rumo(x, y)
      const parede = Math.max(0, gx * LUZ_X + gy * LUZ_Y) * 0.5
      tinta(s, misturar(BREU, PAREDE_DA_FENDA, (1 - fundo) * (0.24 + 0.62 * parede)))
      s[3] = ruido(x * 0.4, y * 0.4) * 0.18 * (1 - fundo)
    },
  })
}

const FINA: readonly (readonly NaFenda[])[] = [
  [[-80, 6, 0.4], [-58, 1, 2.6], [-36, 8, 3.4], [-14, -2, 4.4], [8, 4, 4], [30, -5, 3.6], [54, 1, 2.6], [80, -7, 0.4]],
  [[-36, 8, 2.4], [-26, 17, 1.6], [-18, 25, 0.4]],
  [[30, -5, 2.4], [38, -15, 1.6], [50, -23, 0.4]],
  [[8, 4, 2], [14, 14, 0.4]],
]
const LARGA: readonly (readonly NaFenda[])[] = [
  [[-81, 3, 1], [-58, -4, 7], [-30, 6, 11], [-2, -3, 13], [26, 5, 11.4], [54, -3, 7.4], [81, 4, 1]],
  [[-30, 6, 5], [-42, 19, 2.4], [-52, 25, 0.4]],
  [[26, 5, 4.6], [40, 18, 2], [46, 26, 0.4]],
  [[-2, -3, 5], [6, -18, 2], [16, -25, 0.4]],
]
/** Em estrela: o que caiu bateu no meio, e o chão abriu em volta. Pegada de 2,4 casas. */
const ESTRELA: readonly (readonly NaFenda[])[] = [
  ...Array.from({ length: 7 }, (_, i): readonly NaFenda[] => {
    const ang = i * 0.898 + 0.3
    const longe = [62, 48, 60, 52, 63, 46, 57][i]
    const em = (r: number, torto: number, meia: number): NaFenda => [Math.cos(ang + torto) * r, Math.sin(ang + torto) * r, meia]
    return [em(0, 0, 5.4), em(longe * 0.34, i % 2 === 0 ? 0.12 : -0.14, 3.6), em(longe * 0.68, i % 2 === 0 ? -0.1 : 0.12, 2.2), em(longe, 0, 0.4)]
  }),
  [[-20, -14, 1.8], [-4, -24, 1.4], [14, -21, 1.6]],
  [[22, 10, 1.6], [12, 23, 1.4], [-8, 25, 1.4]],
]

export const montarRachaduraNoChao = naPegada(3, 1, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  porFenda(o, q, fendaPor(FINA, 3), 3.4, 2)
  porPedrinhas(o, q, [[-20, -11, 2.8], [18, 13, 2.4], [44, 9, 2.6], [-52, -9, 2.2]], PEDRA_DO_CHAO, 20, 1)
})

export const montarRachaduraLarga = naPegada(3, 1.2, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  porFenda(o, q, fendaPor(LARGA, 5), 9, 2)
  porPedrinhas(o, q, [[-14, -20, 4], [20, 24, 3.6], [48, -14, 4.4], [-54, 13, 3.4], [-26, -15, 2.6], [36, -10, 2.4]], PEDRA_DO_CHAO, 20, 1)
})

export const montarRachaduraEmEstrela = naPegada(2.4, 2.4, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  porFenda(o, q, fendaPor(ESTRELA, 7), 4.6, 2)
  porPedrinhas(o, q, [[-9, -9, 4], [10, 6, 3.4], [-6, 12, 3], [30, -26, 3], [-32, 20, 3.2], [16, -12, 2.4]], PEDRA_DO_CHAO, 20, 1)
})
