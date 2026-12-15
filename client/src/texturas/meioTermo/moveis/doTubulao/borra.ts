/**
 * A BORRA ROXA (14/12/2026): o que escorre dos canos gigantes rompidos e da boca deles (`tubulao.ts`). É grossa: tem
 * corpo, a beira escura, o lombo brilhante do lado da luz e a crosta clara onde já secou. Nunca néon: roxo de uva
 * passada, com um reflexo rosado frio.
 */
import type { Rgb } from '../../../ruido'
import { elipse, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import type { PecaNaVista } from '../tubosEmDuasVistas'
import { degrau, puxar } from './chapa'

/** O mais escuro que o motor deixa passar sem trocar a cor: daqui para baixo o roxo viraria cinza. */
const FUNDO: Rgb = [0x50, 0x34, 0x68]
const MEIO: Rgb = [0x66, 0x47, 0x7c]
const LOMBO: Rgb = [0x8c, 0x70, 0x9c]
const REFLEXO: Rgb = [0xd2, 0xba, 0xc6]
const CROSTA: Rgb = [0x94, 0x80, 0x9e]

/** Como a borra está num ponto: é disto que sai a cor dela. */
export interface PontoDaBorra {
  /** Quantos px para dentro da beira. */
  dentro: number
  /** Para que lado a beira dela cai: 1 = de frente para a luz, -1 = de costas. */
  encosta: number
  /** Quanto o que está por baixo dela olha para a luz (-1 a 1); a sombra de alguém por cima se tira daqui. */
  base: number
  /** Ondas da superfície (ruído, perto de -0,5 a 0,5). */
  onda: number
}

/** Pinta a borra em `s`: a beira roliça, o corpo fosco e o fio de brilho molhado que acompanha a beira do lado da luz. */
export function pintarBorra(s: Float32Array, p: PontoDaBorra, k: number, cobre: number): void {
  if (cobre <= 0) return
  const cai = 1 - degrau(0, 5.5 * k, p.dentro)
  const direta = cai * p.encosta + (1 - cai) * p.base * 0.7 + p.onda * 0.45
  const corpo = degrau(-0.42, 0.22, direta)
  const lombo = degrau(0.16, 0.8, direta) * 0.75
  const fio = Math.max(0, 1 - Math.abs(p.dentro - 2.7 * k) / (1.5 * k)) * degrau(0.15, 0.7, p.encosta) * degrau(-0.25, 0.2, p.onda)
  for (let i = 0; i < 3; i += 1) {
    let c = FUNDO[i] + (MEIO[i] - FUNDO[i]) * corpo
    c += (LOMBO[i] - c) * lombo
    c += (REFLEXO[i] - c) * fio * 0.85
    s[i] += (c - s[i]) * cobre
  }
}

/** A crosta seca na beira de fora da borra, em pedaços. */
export function pintarCrosta(s: Float32Array, fora: number, k: number, onde: number): void {
  const quanto = degrau(3.2 * k, 0.4 * k, fora) * degrau(0.02, 0.3, onde)
  if (quanto > 0) puxar(s, CROSTA, quanto * 0.42)
}

/** Um fio de borra: do ponto `de` ao ponto `ate`, com a grossura (meia largura) de cada ponta. */
export interface FioDeBorra {
  readonly de: Ponto
  readonly ate: Ponto
  readonly r0: number
  readonly r1: number
}

/** Distância com sinal a um conjunto de fios fundidos uns nos outros (o vão entre dois vizinhos se enche). */
export function distanciaDosFios(fios: readonly FioDeBorra[], liga: number, x: number, y: number): number {
  let d = 1e3
  for (const f of fios) {
    const [bx, by] = [f.ate[0] - f.de[0], f.ate[1] - f.de[1]]
    const [px, py] = [x - f.de[0], y - f.de[1]]
    const t = Math.min(1, Math.max(0, (px * bx + py * by) / Math.max(1e-6, bx * bx + by * by)))
    const dist = Math.sqrt((px - bx * t) ** 2 + (py - by * t) ** 2) - (f.r0 + (f.r1 - f.r0) * t)
    const h = Math.max(0, liga - Math.abs(d - dist)) / liga
    d = Math.min(d, dist) - h * h * liga * 0.25
  }
  return d
}

/** Uma poça vista de cima: as barrigas dela, em px do meio, e quanto cada uma se funde na vizinha. */
export interface DesenhoDaPoca {
  readonly barrigas: readonly FioDeBorra[]
  readonly gotas: readonly { readonly x: number; readonly y: number; readonly r: number }[]
}
const LIGA_DA_POCA = 11

/**
 * Uma poça de borra no chão, com o meio em (cx, cy); `rumo` leva o desenho dela para a tela (ela gira com o objeto).
 * `escurece` = a sombra do cano por cima dela, de 0 a 1, em cada ponto da tela.
 */
export function pocaDeBorra(
  desenho: DesenhoDaPoca,
  cx: number,
  cy: number,
  rumo: (x: number, y: number) => Ponto,
  k: number,
  mat: MaterialDaPeca,
  escurece: (x: number, y: number) => number,
): PecaNaVista[] {
  const naPoca = (p: Ponto): Ponto => {
    const [x, y] = rumo(p[0] * k, p[1] * k)
    return [cx + x, cy + y]
  }
  const barrigas = desenho.barrigas.map((f): FioDeBorra => ({ de: naPoca(f.de), ate: naPoca(f.ate), r0: f.r0 * k, r1: f.r1 * k }))
  const pontas = barrigas.flatMap((f) => [f.de, f.ate])
  const folga = 18 * k
  const poca: Forma = {
    b: [Math.min(...pontas.map((p) => p[0])) - folga, Math.min(...pontas.map((p) => p[1])) - folga, Math.max(...pontas.map((p) => p[0])) + folga, Math.max(...pontas.map((p) => p[1])) + folga],
    d: (x, y) => distanciaDosFios(barrigas, LIGA_DA_POCA * k, x, y),
  }
  const gotas = desenho.gotas.map((g): Forma => {
    const [x, y] = naPoca([g.x, g.y])
    return elipse(x, y, g.r * 1.2 * k, g.r * k)
  })
  return [porcaoDeBorra(poca, k, mat, escurece, 61500, 1), ...gotas.map((g, i) => porcaoDeBorra(g, k, mat, escurece, 61501 + i, 2))]
}

/**
 * Uma porção de borra de qualquer forma: a poça, a gota, a língua que passa por cima de um lábio. `escurece` = a sombra
 * em cada ponto da tela; `cheia` = quanto a beira parece mais funda do que é (a gota pequena também tem miolo).
 */
export function porcaoDeBorra(f: Forma, k: number, mat: MaterialDaPeca, escurece: (x: number, y: number) => number, semente: number, cheia: number): PecaNaVista {
  const ponto: PontoDaBorra = { dentro: 0, encosta: 0, base: 0, onda: 0 }
  const passo = 1.4 * k
  return {
    forma: f,
    mat,
    o: {
      bisel: 0,
      contorno: 0.16,
      metal: 0,
      semente,
      textura: (_u, _v, X, Y, _p, s) => {
        const dentro = -f.d(X, Y)
        ponto.dentro = dentro * cheia
        ponto.encosta = (f.d(X - passo * 0.79, Y - passo * 0.61) + dentro) / passo
        ponto.base = 0.4 - 0.9 * escurece(X, Y)
        ponto.onda = ruido((X * 0.045) / k, (Y * 0.1) / k) * 2
        pintarBorra(s, ponto, k, 1)
      },
    },
  }
}
