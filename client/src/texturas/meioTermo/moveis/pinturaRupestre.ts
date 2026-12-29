/**
 * PINTURA RUPESTRE (29/12/2026): a laje de pedra com o desenho dos primeiros moradores, em ocre, carvão e cal. A de partida é a caçada; as de
 * mãos e a de espirais moram em `versoes/pinturaRupestreVersoes.ts`. As figuras são nossas, sem cópia de sítio nenhum. Material: `pedra`.
 */
import { misturar, type Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { dentro, puxar } from './apoioDaTransmissao'
import { contornoDaPedra, porPedrinhas, porRocha, tonsDaPedra, type PorCimaDaRocha } from './apoioDoSubsolo'
import type { MontarMovel } from './contexto'
import { cadeia, capsula, elipse, menos, uniao, type Forma, type Ponto } from './formas'
import { ruido } from './motor'
import { quartosDoGiro } from './pipaDeitada'

export const OCRE: Rgb = [0xa4, 0x56, 0x3c]
export const CARVAO: Rgb = [0x4a, 0x42, 0x40]
export const CAL: Rgb = [0xe8, 0xdc, 0xc4]

/** Uma figura e a tinta dela. */
export interface Figura {
  readonly forma: Forma
  readonly cor: Rgb
}

const levada = (f: Forma, x: number, y: number, t = 1, espelho = 1): Forma => ({
  b: [x + Math.min(f.b[0] * t * espelho, f.b[2] * t * espelho), y + f.b[1] * t, x + Math.max(f.b[0] * t * espelho, f.b[2] * t * espelho), y + f.b[3] * t],
  d: (px, py) => f.d(((px - x) / t) * espelho, (py - y) / t) * t,
})
const junta = (formas: readonly Forma[]): Forma => formas.reduce(uniao)

/** O bicho de galhada: o corpo cheio, as pernas em corrida e os chifres. Olha para a direita. */
const BICHO = junta([
  capsula(-7, 0, 6, -1, 4), capsula(5, -2, 10, -6, 2.2), capsula(10, -6, 14, -5.4, 1.5),
  capsula(-8, 2, -13, 10, 1), capsula(-6, 3, -7, 11, 1), capsula(5, 2, 10, 9.4, 1), capsula(6, 2, 4.6, 11, 1), capsula(-10.6, -1, -13, -3, 0.8),
  cadeia([[10, -7.6], [9, -12], [5, -15]], 0.8), cadeia([[11, -7.6], [13, -12], [17, -14.4]], 0.8), capsula(9.2, -11.6, 11.4, -14.6, 0.7), capsula(13, -12, 13, -15.6, 0.7),
])
/** O caçador: um risco com braços, pernas e a lança. */
const CACADOR = junta([elipse(0, -8.4, 1.9, 2), capsula(0, -6.4, 0.6, 1.4, 1.2), cadeia([[4.4, 9], [1.4, 5], [0.6, 1.4], [-1.6, 5.4], [-4.6, 8.6]], 0.9), cadeia([[-5, -5.4], [0, -4.6], [5.6, -6.4]], 0.8), capsula(-6.6, -4.6, 13, -8.4, 0.55)])

const CACADA: readonly Figura[] = [
  { forma: levada(BICHO, 21, -9, 1.12), cor: OCRE },
  { forma: levada(BICHO, 31, 15, 0.72), cor: CARVAO },
  { forma: levada(BICHO, 1, 11, 0.86), cor: OCRE },
  { forma: levada(CACADOR, -34, 5, 1.05), cor: CARVAO },
  { forma: levada(CACADOR, -22, -9, 0.92), cor: CARVAO },
  { forma: levada(CACADOR, -20, 17, 0.8), cor: CARVAO },
  { forma: junta([0, 1, 2, 3, 4].map((i) => elipse(-41 + i * 5, -21 + (i % 2) * 1.6, 1.1, 1.1))), cor: CAL },
]

/** A mão aberta: a palma e os cinco dedos. */
const MAO = junta([elipse(0, 2, 5, 5.6), capsula(-3.4, -1, -5.4, -9, 1.4), capsula(-1.2, -2, -1.6, -11.4, 1.5), capsula(1.3, -2, 2, -11, 1.5), capsula(3.5, -1, 5.6, -8.4, 1.3), capsula(4, 3, 9.4, -0.6, 1.5)])
/** Em negativo: a tinta soprada em volta, e a mão na cor da pedra. */
const soprada = (x: number, y: number, t: number, lado: number): Forma => menos(elipse(x, y - 1.4 * t, 11.6 * t, 13 * t), levada(MAO, x, y, t, lado))
export const MAOS: readonly Figura[] = [
  { forma: soprada(-30, 2, 1.02, 1), cor: OCRE },
  { forma: soprada(-6, -7, 0.94, -1), cor: CARVAO },
  { forma: levada(MAO, 13, 11, 1.02, 1), cor: OCRE },
  { forma: soprada(33, -5, 0.98, 1), cor: OCRE },
  { forma: levada(MAO, -13, 18, 0.62, -1), cor: CAL },
  { forma: levada(MAO, 34, 21, 0.6, 1), cor: CARVAO },
]

/** A espiral que abre do meio até `raio`. */
function espiral(x: number, y: number, raio: number, voltas: number, sentido: number): Forma {
  const n = Math.round(voltas * 14)
  return cadeia(Array.from({ length: n + 1 }, (_, i): Ponto => {
    const [t, ang] = [i / n, (i / n) * voltas * Math.PI * 2 * sentido]
    return [x + Math.cos(ang) * raio * t, y + Math.sin(ang) * raio * t]
  }), 1.15)
}
const raios = (x: number, y: number, de: number, ate: number, n: number): Forma =>
  junta(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return capsula(x + Math.cos(a) * de, y + Math.sin(a) * de, x + Math.cos(a) * ate, y + Math.sin(a) * ate, 0.9) }))
export const ESPIRAIS: readonly Figura[] = [
  { forma: espiral(-23, 1, 14, 3, 1), cor: OCRE },
  { forma: uniao(espiral(20, -6, 8.4, 2, -1), raios(20, -6, 11, 15.4, 10)), cor: CARVAO },
  { forma: junta([-1, 0, 1].map((i) => cadeia([[2, 15 + i * 3.4], [8, 12 + i * 3.4], [14, 16 + i * 3.4], [20, 12 + i * 3.4], [26, 16 + i * 3.4], [32, 13 + i * 3.4]], 0.9))), cor: OCRE },
  { forma: junta([[-2, -17], [2, -13], [-3, -9], [40, 3], [42, 9], [38, 12]].map(([x, y]) => elipse(x, y, 1.3, 1.3))), cor: CAL },
]

/** A tinta velha: falha no grão da pedra e some um pouco na beira. */
const comFiguras = (figuras: readonly Figura[]): PorCimaDaRocha => (x, y, s, sobe) => {
  const gasta = 0.9 - Math.max(0, ruido(x * 0.4, y * 0.4) + ruido(x * 0.12, y * 0.12)) * 0.7
  if (sobe < 0.5) return
  for (const { forma, cor } of figuras) {
    if (x < forma.b[0] - 1 || x > forma.b[2] + 1 || y < forma.b[1] - 1 || y > forma.b[3] + 1) continue
    const nela = dentro(forma.d(x, y) + ruido(x * 0.6, y * 0.6) * 0.5, 0.8) * gasta
    if (nela > 0) puxar(s, misturar(cor, [s[0], s[1], s[2]], 0.12), nela)
  }
}

export const lajePintada = (figuras: readonly Figura[]): MontarMovel => naPegada(2, 1.4, (o, _a, _b, c) => {
  const [q, escada] = [quartosDoGiro(c.giro), tonsDaPedra(c.m.pedra)]
  // A laje é quase lisa em cima: as dobras fortes comeriam o desenho.
  porRocha(o, q, { forma: contornoDaPedra(0, 0, 52, 35, 12, 11, 1.8), alto: 10, saia: 6, escada, semente: 3, miudo: 0.9, forca: 0.24, porCima: comFiguras(figuras) })
  porPedrinhas(o, q, [[-48, 31, 4], [49, 29, 4.4], [43, 35, 2.8]], escada, 40)
})

export const montarPinturaRupestre = lajePintada(CACADA)
