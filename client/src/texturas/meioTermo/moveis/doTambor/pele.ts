/**
 * A PELE DO TAMBOR (14/12/2026): a chapa pintada do tambor químico (`tamborQuimico.ts`), dita desenrolada (quanto se
 * subiu dele e em que lado da volta), para servir ao tambor em pé, ao tombado e à tampa. Tem a tarja vinho que descasca, o
 * sinal de perigo da casa (um losango claro com uma gota) e a ferrugem que nasce nos anéis de rolar.
 */
import type { Rgb } from '../../../ruido'
import { ruido, type MaterialDaPeca } from '../motor'
import { assentar, clarear, degrau, enferrujar, faixaClara, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { pintarBorra, type PontoDaBorra } from '../doTubulao/borra'
import { limitar, quina } from '../doCorpoEmPe/chapaEmPe'

/** As medidas do tambor em pé (px do protótipo, numa pegada de 1 casa). */
export const ALTURA_DO_TAMBOR = 54
export const ANEIS = [15, 39] as const
const MEIO_DA_TARJA = 27
const MEIA_TARJA = 6.4
const MEIA_DIAGONAL_DO_SINAL = 8.8

const SINAL: Rgb = [0xb6, 0xa6, 0x98]
const TINTA_DO_SINAL: Rgb = [0x4c, 0x36, 0x46]
const TINTA_SECA: Rgb = [0x7e, 0x54, 0x5d]

/** O que muda de um tambor para o outro na fileira: para que lado está virado, e onde amassou. */
export interface Jeito {
  /** Em que lado da volta fica o sinal (radianos, 0 = de frente) e para onde corre a tarja da tampa. */
  readonly sinal: number
  readonly tarjaDaTampa: number
  /** O amassado: em que lado e a que altura. */
  readonly amassado: readonly [number, number]
  readonly semente: number
  readonly ferrugem: number
}
const JEITOS: readonly Omit<Jeito, 'semente'>[] = [
  { sinal: -0.12, tarjaDaTampa: -0.34, amassado: [0.62, 43], ferrugem: 1 },
  { sinal: 0.42, tarjaDaTampa: 0.46, amassado: [-0.7, 10], ferrugem: 0.75 },
  { sinal: -0.62, tarjaDaTampa: -1.05, amassado: [0.3, 46], ferrugem: 1.3 },
  { sinal: 0.2, tarjaDaTampa: 1.2, amassado: [-0.36, 45], ferrugem: 0.9 },
  { sinal: 2.5, tarjaDaTampa: 0.1, amassado: [0.1, 27], ferrugem: 1.15 },
]
export const QUANTOS_JEITOS = JEITOS.length
export function jeitoDoTambor(variante: number): Jeito {
  const i = ((Math.round(variante) % JEITOS.length) + JEITOS.length) % JEITOS.length
  return { ...JEITOS[i], semente: i * 37 + 5 }
}

export interface CoresDoTambor {
  readonly ferro: TonsDoMetal
  readonly aro: TonsDoMetal
  readonly tarja: Rgb
  readonly mat: MaterialDaPeca
}

/** Um ponto da pele, escrito por quem olha e lido por `pintarPele`. */
export interface PontoDaPele {
  /** Quanto subiu do fundo (px do protótipo) e em que lado da volta está (radianos, 0 = de frente). */
  ao: number
  volta: number
  /** Quantos px vale um radiano. */
  raio: number
  direta: number
  /** Quanta luz vem em volta e quanta vem ao comprido: é com elas que o amassado aparece. */
  deVolta: number
  aoLongo: number
  /** A faixa clara: 1 menos o cosseno até o lombo dela. */
  longe: number
}
export function novoPontoDaPele(): PontoDaPele {
  return { ao: 0, volta: 0, raio: 20, direta: 0, deVolta: 0, aoLongo: 0, longe: 1 }
}

/** A tinta vinho em `s`, com a luz do lugar; onde descascou, o ferro continua à mostra. */
export function pintarTinta(s: Float32Array, cor: Rgb, direta: number, quanto: number): void {
  const k = 0.7 + 0.3 * degrau(-0.15, 0.85, direta)
  const seca = 0.1 + 0.24 * degrau(0.3, 0.9, direta)
  for (let i = 0; i < 3; i += 1) s[i] += (cor[i] * k + (TINTA_SECA[i] - cor[i] * k) * seca - s[i]) * quanto
}

/**
 * O sinal de perigo, com o meio em (0, 0) e `R` de meia diagonal: o losango claro de beira escura, e a gota. `x` corre para
 * a direita e `y` para cima. `gasta` = quanto da tinta se foi (0 a 1).
 */
export function pintarSinal(s: Float32Array, x: number, y: number, R: number, direta: number, gasta: number, escala: number): void {
  const d = (Math.abs(x) + Math.abs(y)) * 0.7071
  const meia = R * 0.7071
  if (d > meia + 0.6) return
  const aa = Math.max(0.35, 0.7 / escala)
  const cobre = degrau(meia + aa * 0.5, meia - aa * 0.5, d) * (1 - gasta)
  if (cobre <= 0) return
  const k = 0.72 + 0.42 * degrau(-0.2, 0.8, direta)
  // A gota: redonda embaixo, pontuda em cima.
  const g = R * 0.3
  const sobe = (y + R * 0.1) / (R * 0.62)
  const naGota = sobe < 0 ? Math.sqrt(x * x + (y + R * 0.1) * (y + R * 0.1)) - g : Math.abs(x) - g * (1 - sobe)
  const escuro = Math.max(degrau(meia - R * 0.15 - aa * 0.5, meia - R * 0.15 + aa * 0.5, d), degrau(aa * 0.5, -aa * 0.5, naGota))
  for (let i = 0; i < 3; i += 1) {
    const c = (SINAL[i] + (TINTA_DO_SINAL[i] - SINAL[i]) * escuro) * k
    s[i] += (c - s[i]) * cobre
  }
}

/** Um fio de borra que escorre da boca: em que lado da volta, quanto desce (px) e a meia largura dele. */
export interface Escorre {
  readonly volta: number
  readonly desce: number
  readonly meia: number
}

const PONTO: PontoDaBorra = { dentro: 0, encosta: 0, base: 0, onda: 0 }

function pintarEscorridosDeBorra(s: Float32Array, p: PontoDaPele, fios: readonly Escorre[], k: number): void {
  const desde = ALTURA_DO_TAMBOR - p.ao
  for (const f of fios) {
    if (desde > f.desce) continue
    const dx = (p.volta - f.volta) * p.raio + ruido(desde * 0.11 + f.volta * 9, 4.2) * 2.2
    // O fio afina no meio e engorda na ponta, onde a gota para.
    const t = desde / f.desce
    const meia = f.meia * (1.15 - 0.5 * Math.sin(t * Math.PI)) + (t < 0.12 ? (0.12 - t) * 22 : 0)
    const naPonta = f.desce - desde < meia ? meia - Math.sqrt(dx * dx + (meia - (f.desce - desde)) ** 2) : meia - Math.abs(dx)
    if (naPonta <= 0) continue
    PONTO.dentro = naPonta * 1.5 * k
    PONTO.encosta = limitar((-dx / meia) * 1.1, -1, 1)
    PONTO.base = p.direta * 0.8
    PONTO.onda = ruido(p.volta * 6, desde * 0.1)
    pintarBorra(s, PONTO, k, Math.min(1, naPonta / 0.7))
  }
}

export interface PeleDoTambor {
  readonly cores: CoresDoTambor
  readonly jeito: Jeito
  readonly k: number
  readonly escorre?: readonly Escorre[]
  /** Deitado, a água não escorre pelo comprimento: a ferrugem faz manchas em volta dos anéis. */
  readonly deitado?: boolean
}

/** Pinta em `s` o ponto `p` da pele. Devolve quanto dali é tinta (0 a 1). */
export function pintarPele(s: Float32Array, t: PeleDoTambor, p: PontoDaPele, escala: number): number {
  const { cores, jeito, k } = t
  const raio = p.raio
  const emVolta = p.volta * raio
  // O amassado: um côncavo raso, que pega luz do lado de lá.
  const ax = (p.volta - jeito.amassado[0]) * raio
  const ay = p.ao - jeito.amassado[1]
  const fundo = Math.exp(-(ax * ax) / 52 - (ay * ay) / 24)
  const direta = p.direta + fundo * (ax * 0.085 * p.deVolta + ay * 0.12 * p.aoLongo)
  pintarTom(cores.ferro, direta, s)
  const mancha = ruido(emVolta * 0.06 + jeito.semente, p.ao * 0.05)
  const pincel = ruido(emVolta * 0.42 + 3, p.ao * 0.06 + jeito.semente)

  // A tarja de tinta entre os dois anéis, com a beira torta de quem pintou à mão e o descascado.
  const naTarja = MEIA_TARJA + ruido(emVolta * 0.12 + jeito.semente, 1.3) * 1.1 - Math.abs(p.ao - MEIO_DA_TARJA)
  // O descascado: lascas pequenas, mais perto da beira da tarja do que no meio dela.
  const casca = ruido(emVolta * 0.34 + jeito.semente * 3, p.ao * 0.4) + ruido(emVolta * 0.11 + 9, p.ao * 0.12 + jeito.semente) * 0.7
  const gasta = degrau(0.42, 0.52, casca + 0.16 * (1 - degrau(0, 3, naTarja))) * 0.86
  const tinta = naTarja > -0.6 ? degrau(-0.5, 0.5, naTarja) * (1 - gasta) : 0
  if (tinta > 0) pintarTinta(s, cores.tarja, direta, tinta)
  let doSinal = p.volta - jeito.sinal
  doSinal -= Math.round(doSinal / (Math.PI * 2)) * Math.PI * 2
  const noSinal = Math.abs(doSinal) * raio + Math.abs(p.ao - MEIO_DA_TARJA) < MEIA_DIAGONAL_DO_SINAL
  if (noSinal) pintarSinal(s, doSinal * raio, p.ao - MEIO_DA_TARJA, MEIA_DIAGONAL_DO_SINAL, direta, 0.7 * degrau(0.36, 0.48, casca), escala * k)

  // A tinta é fosca: nela a faixa clara do metal quase some.
  const brilha = 0.86 - 0.52 * (noSinal ? 1 : tinta)
  puxar(s, cores.ferro.faixa, limitar(faixaClara(p.longe, 1.9) * brilha * (1 + pincel * 0.6 + mancha * 0.4), 0, 0.86))

  // A ferrugem: no pé, embaixo de cada anel e num ou noutro escorrido.
  let ferrugem = 0.7 * (1 - degrau(0, 1, p.ao / (2 + 5 * degrau(-0.2, 0.4, ruido(emVolta * 0.16 + 4, jeito.semente)))))
  for (const a of ANEIS) {
    const abaixo = t.deitado === true ? Math.abs(p.ao - a) : a - p.ao
    if (abaixo < 0 || abaixo > 14) continue
    const alcance = 0.8 + 12 * degrau(0.02, 0.5, ruido(emVolta * 0.2 + a, jeito.semente * 0.7))
    ferrugem = Math.max(ferrugem, 0.62 * (1 - degrau(0.1, 1, abaixo / alcance)))
  }
  ferrugem = Math.max(ferrugem * jeito.ferrugem, (t.deitado === true ? 0.75 : 0.4) * jeito.ferrugem * degrau(0.16, 0.42, ruido(emVolta * 0.075 + 11, p.ao * 0.07 + jeito.semente)))
  if (ferrugem > 0.02) enferrujar(s, limitar(ferrugem * (1 + pincel * 0.9), 0, 0.84), limitar(0.45 + mancha, 0, 1), direta)

  if (t.escorre !== undefined) pintarEscorridosDeBorra(s, p, t.escorre, k)
  // O anel de rolar faz um fio de sombra embaixo dele.
  for (const a of ANEIS) clarear(s, 1 - 0.26 * quina(p.ao - (a - 3.4), 1.4))
  clarear(s, 1 + mancha * 0.18 + pincel * 0.08)
  assentar(s)
  return noSinal ? 1 : tinta
}

/** Onde está um ponto da tampa: `x` para a direita e `y` para cima, a partir do meio dela, em px do protótipo, já virado com a tarja. */
export interface PontoDaTampa {
  x: number
  y: number
  direta: number
  /** Para que lado da tampa está a luz (comprimento 1). */
  luzX: number
  luzY: number
}

/** As duas roscas da tampa: a grande, de encher, e a pequena, de respiro. */
const ROSCAS = [
  { x: -6.6, y: 12, r: 3.3 },
  { x: 7.4, y: -12.2, r: 2.1 },
] as const

/** Pinta a tampa: a chapa com o friso em volta, a tarja que a atravessa, o sinal no meio e as duas roscas. */
export function pintarTampa(s: Float32Array, t: PeleDoTambor, p: PontoDaTampa, R: number, escala: number): void {
  const { cores, jeito, k } = t
  const { x, y } = p
  const r = Math.sqrt(x * x + y * y)
  const paraALuz = r > 0.01 ? (x * p.luzX + y * p.luzY) / r : 0
  // O friso prensado em volta: uma valeta rasa a dois terços do raio.
  const noFriso = (r - R * 0.8) / 1.7
  const friso = Math.abs(noFriso) < 1 ? Math.sin(noFriso * Math.PI) * 0.34 : 0
  let direta = p.direta - friso * paraALuz
  let escuro = 0
  let daRosca = 1e3
  for (const c of ROSCAS) {
    const dx = x - c.x
    const dy = y - c.y
    const d = Math.sqrt(dx * dx + dy * dy)
    daRosca = Math.min(daRosca, d - c.r)
    if (d > c.r + 2) continue
    const q = d / c.r
    const encosta = q < 1.1 ? (1 - degrau(0.8, 1.1, q)) * q : 0
    direta += encosta * 0.5 * (d > 0.01 ? (dx * p.luzX + dy * p.luzY) / d : 0) + (q < 1 ? 0.08 : 0)
    // A fenda da chave, e o fio de sombra em volta.
    escuro += 0.5 * quina(dx * 0.5 + dy * 0.87, 0.75) * (q < 0.66 ? 1 : 0) + 0.34 * quina(q - 1.12, 0.3)
  }
  pintarTom(cores.ferro, direta, s)
  const mancha = ruido(x * 0.08 + jeito.semente, y * 0.08)
  const casca = ruido(x * 0.34 + jeito.semente * 3, y * 0.34) + ruido(x * 0.11 + 9, y * 0.11 + jeito.semente) * 0.7
  const naRosca = daRosca < 0
  const naTarja = 6.2 - Math.abs(y)
  if (!naRosca && naTarja > -0.6 && r < R * 0.97) pintarTinta(s, cores.tarja, direta, degrau(-0.5, 0.5, naTarja) * (1 - 0.86 * degrau(0.4, 0.5, casca + 0.16 * (1 - degrau(0, 3, naTarja)))))
  if (!naRosca) pintarSinal(s, x, y, 9.6, direta, 0.7 * degrau(0.36, 0.48, casca), escala * k)
  // A água para na beira da tampa, encostada no aro, e em volta das roscas.
  const naBeira = 0.66 * (1 - degrau(0, 1, (R - r) / (1 + 5.4 * degrau(-0.1, 0.45, ruido(x * 0.12 + 8, y * 0.12 + jeito.semente)))))
  const emVoltaDaRosca = daRosca > 0 && daRosca < 5 ? 0.6 * (1 - degrau(0, 1, daRosca / (0.8 + 4 * degrau(-0.2, 0.4, mancha)))) : 0
  const ferrugem = Math.max(naBeira, emVoltaDaRosca, 0.5 * degrau(0.14, 0.4, ruido(x * 0.07 + 5, y * 0.07 + jeito.semente * 2))) * jeito.ferrugem
  if (ferrugem > 0.02) enferrujar(s, limitar(ferrugem, 0, 0.82), limitar(0.5 + mancha, 0, 1), direta)
  clarear(s, (1 + mancha * 0.2) * (1 - limitar(escuro, 0, 0.6)))
}
