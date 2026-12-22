/**
 * A FOLHINHA e a PÉTALA vistas de cima (não é carimbo): a forma e a pintura do que é miúdo e redondo, o trevo, a folha de
 * violeta, a pétala e a folhinha rente ao chão. A de `_folha.ts` é comprida, com o contorno medido pelo comprimento; a
 * redonda não cabe nela, porque a ponta larga e o cortezinho não têm largura única a cada altura.
 *
 * O contorno é uma volta de raios a partir do meio da folha, dada por poucos números do lado da ponta ao do pé: com ela o
 * trevo, a pétala e a folha franzida são a mesma conta com números diferentes. O corte em V é uma cunha tirada depois.
 *
 * No fim, a CAMA: os raminhos de folha miúda da nuvem de folhinhas, que também forram o tapete de flores.
 */
import { hash, type Rgb } from '../../texturas/ruido'
import { elipse, type Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, tomDaEscada, VOLTA } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

/** Meio contorno em frações do raio, a passos iguais de ângulo: do lado da ponta (o primeiro) ao do pé (o último). */
export type Contorno = readonly number[]

/** O trevo: a ponta larga com um dentinho no meio, os lados que afinam reto até o pé. */
export const TREVO: Contorno = [0.74, 0.96, 1.07, 1.06, 0.95, 0.82, 0.78, 0.93, 1.3]
/** A folha de violeta: um coração baixo, de ponta quase redonda e ombros largos. */
export const VIOLETA: Contorno = [1.1, 1, 0.95, 0.95, 0.98, 1.03, 1.1, 1.17, 1.04]
/** A pétala: ponta redonda, pé em cunha. */
export const PETALA: Contorno = [0.95, 0.98, 1, 0.97, 0.9, 0.83, 0.82, 0.92, 1.12]
/** A folhinha oval, de ponta quase nenhuma. */
export const OVAL: Contorno = [1.2, 1.05, 0.98, 0.97, 0.97, 0.98, 1, 1.05, 1.14]

export interface Redonda {
  /** O meio da folha, em px do protótipo. */
  readonly x: number
  readonly y: number
  /** Para onde a ponta vai, em radianos. */
  readonly rumo: number
  readonly raio: number
  readonly contorno: Contorno
  /** Largura sobre comprimento. */
  readonly larga: number
  /** Quanto a beira foge do certinho, em fração do raio, e o sorteio dela. */
  readonly torta: number
  readonly semente: number
  /** O corte em V, do pé para o meio: onde ele acaba (positivo = para a ponta) e quanto a quina arredonda, em frações do raio, e a meia abertura. */
  readonly corte?: { readonly ate: number; readonly meia: number; readonly quina: number }
  /** Os bicos da beira, um na ponta de cada nervura do leque: o vão entre dois (radianos, vistos do foco), o foco e quanto avançam (frações do raio). */
  readonly bicos?: { readonly vao: number; readonly foco: number; readonly quanto: number }
}

/** De quantos em quantos raios a volta é medida: entre dois, a reta. */
const PASSOS = 72
/** O meio entre o bico e o vão: com ele fora, a folha de bicos tem o mesmo tamanho da lisa. */
const MEDIA_DO_BICO = 0.64

/** O contorno em `a` (0 = ponta, PI = pé), pela curva que passa em todos os números. */
function doContorno(q: Contorno, a: number): number {
  const m = q.length - 1
  const t = (Math.abs(a) / Math.PI) * m
  const i = Math.min(m - 1, Math.floor(t))
  const f = t - i
  const le = (k: number): number => q[k < 0 ? -k : k > m ? 2 * m - k : k]
  const [p0, p1, p2, p3] = [le(i - 1), le(i), le(i + 1), le(i + 2)]
  return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)))
}

/** A distância entre a ponta e o pé, para quem quer pôr a folha pelo comprimento. */
export function alcanceDo(q: Contorno): { readonly ponta: number; readonly pe: number } {
  return { ponta: q[0], pe: q[q.length - 1] }
}

/** Quanto a beira avança no ponto (u, v), em frações do raio: o meio do bico cai na nervura. */
function avancoDoBico(b: Redonda['bicos'], u: number, v: number): number {
  if (b === undefined) return 0
  return b.quanto * (Math.abs(Math.cos((Math.atan2(v, u - b.foco) * Math.PI) / b.vao)) - MEDIA_DO_BICO)
}

export function formaRedonda(f: Redonda): Forma {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const raios = new Float64Array(PASSOS + 1)
  const inclina = new Float64Array(PASSOS + 1)
  const su = f.semente * 7.31
  for (let i = 0; i <= PASSOS; i += 1) {
    const a = (i / PASSOS - 0.5) * VOLTA
    // A folha é esticada de lado: o ângulo no contorno de partida não é o do ponto.
    const cu = Math.cos(a)
    const sv = Math.sin(a) / f.larga
    const base = Math.atan2(sv, cu)
    const beira = 1 + f.torta * (ruido(Math.cos(a) * 1.7 + su, Math.sin(a) * 1.7 + 9) + 0.5 * ruido(Math.cos(a) * 4 + su, Math.sin(a) * 4 + 31)) * 2
    const liso = doContorno(f.contorno, base) / Math.hypot(cu, sv)
    raios[i] = f.raio * (liso + avancoDoBico(f.bicos, liso * cu, liso * Math.sin(a))) * beira
  }
  for (let i = 0; i <= PASSOS; i += 1) {
    const antes = raios[i === 0 ? PASSOS - 1 : i - 1]
    const depois = raios[i === PASSOS ? 1 : i + 1]
    const m = (((depois - antes) * PASSOS) / (2 * VOLTA)) / raios[i]
    inclina[i] = 1 / Math.sqrt(1 + m * m)
  }
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < PASSOS; i += 1) {
    const a = (i / PASSOS - 0.5) * VOLTA + f.rumo
    const x = f.x + Math.cos(a) * raios[i]
    const y = f.y + Math.sin(a) * raios[i]
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  const { corte } = f
  const abre = corte === undefined ? 0 : Math.sin(corte.meia)
  const fecha = corte === undefined ? 0 : Math.cos(corte.meia)
  const apice = corte === undefined ? 0 : corte.ate * f.raio
  const quina = corte === undefined ? 1 : corte.quina * f.raio
  return {
    b: [x0 - 0.2, y0 - 0.2, x1 + 0.2, y1 + 0.2],
    d(x, y) {
      const dx = x - f.x
      const dy = y - f.y
      const u = dx * co + dy * si
      const v = -dx * si + dy * co
      const t = (Math.atan2(v, u) / VOLTA + 0.5) * PASSOS
      const i = t >= PASSOS ? PASSOS - 1 : Math.floor(t)
      const k = t - i
      const d = (Math.sqrt(u * u + v * v) - raios[i] - (raios[i + 1] - raios[i]) * k) * (inclina[i] + (inclina[i + 1] - inclina[i]) * k)
      if (corte === undefined) return d
      const cunha = (apice - u) * abre - Math.abs(v) * fecha
      const h = Math.max(0, quina - Math.abs(d - cunha)) / quina
      return Math.max(d, cunha) + (h * h * quina) / 4
    },
  }
}

// ---------- a pintura ----------

/** Os tons de uma folha: a face na luz, a outra, a beira, e o risco da nervura. */
export interface TonsDaFolhinha {
  readonly claro: Rgb
  readonly escuro: Rgb
  readonly beira: Rgb
  readonly fio: Rgb
}

export interface JeitoDaFace {
  /** Quanto as duas metades se separam: 0 = folha chata, 1 = uma toda clara e a outra toda escura. */
  readonly dobra: number
  /** Quanto o pé escurece, e até que fração do comprimento. */
  readonly pe: number
  readonly atePe: number
  /** A força do risco do meio e a meia largura dele (px). */
  readonly risco: number
  readonly meioRisco: number
  /**
   * O leque de nervuras a partir de um ponto do eixo: quantas de cada lado, o vão entre duas (radianos), quanto cada gomo se
   * empola e se a dobra entre dois é um vinco (1, a folha de prega) ou some aos poucos (0).
   */
  readonly leque?: { readonly deCadaLado: number; readonly vao: number; readonly empola: number; readonly vinco: number; readonly foco: number; readonly fio: number }
  /** A marca clara em V do trevo-branco: a que fração do comprimento, e a força. */
  readonly marca?: { readonly em: number; readonly forca: number }
  /** Quanto a face inteira clareia (1) ou escurece (-1), para a planta ter lado de luz. */
  readonly tom: number
}

/** O mínimo de diferença entre duas faces, mesmo com a dobra apontada para a luz: sem ele a folha vira uma mancha. */
const VIRADA_MINIMA = 0.62
/** Meia largura da marca do trevo, em fração do raio da folha. */
const MEIA_DA_MARCA = 0.22
/** Meia largura, em px, da passagem entre as duas metades. */
const MEIA_DA_DOBRA = 0.45

function limitar01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t
}

export function suave(t: number): number {
  const x = limitar01(t)
  return x * x * (3 - 2 * x)
}

/** Quanto olha para a luz o lado de v > 0 de uma dobra no rumo `rumo`: de -1 a 1, nunca perto de zero. */
function virada(rumo: number): number {
  const p = -Math.sin(rumo) * LUZ_X + Math.cos(rumo) * LUZ_Y
  return Math.sign(p || 1) * Math.max(VIRADA_MINIMA, Math.abs(p))
}

/** As duas metades, o pé fundo, o leque de gomos, o risco e a marca do trevo. */
export function texturaDaRedonda(f: Redonda, tons: TonsDaFolhinha, j: JeitoDaFace): Textura {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const doMeio = virada(f.rumo)
  const { ponta, pe } = alcanceDo(f.contorno)
  const comprimento = (ponta + pe) * f.raio
  const { leque, marca } = j
  return (_u, _v, x, y, p, s) => {
    const dx = x - f.x
    const dy = y - f.y
    const u = dx * co + dy * si
    const v = -dx * si + dy * co
    const longe = Math.abs(v)
    const t = (u + pe * f.raio) / comprimento
    let luz = 0.5 + 0.5 * j.tom + 0.5 * j.dobra * doMeio * Math.max(-1, Math.min(1, v / MEIA_DA_DOBRA))
    let risco = longe < j.meioRisco && t > 0.05 && t < 0.86 ? j.risco * (1 - longe / j.meioRisco) * (1 - 0.6 * t) : 0
    if (leque !== undefined) {
      const fu = u - leque.foco * f.raio
      const longeDoFoco = Math.sqrt(fu * fu + v * v)
      const a = Math.atan2(v, fu)
      const gomo = a / leque.vao
      const k = Math.round(gomo)
      const preso = Math.max(-leque.deCadaLado, Math.min(leque.deCadaLado, k))
      const desvio = gomo - preso
      // A nervura é o fundo do vale: de um lado dela a face sobe virada para cá, do outro para lá.
      const face = Math.max(-1, Math.min(1, desvio * leque.vao * longeDoFoco * 1.6))
      const cai = Math.max(0, 1 - Math.abs(desvio) * (2 - 1.1 * leque.vinco))
      luz += 0.5 * leque.empola * virada(f.rumo + preso * leque.vao) * -face * cai * suave(longeDoFoco / (0.35 * f.raio))
      const aoFio = Math.abs(desvio) * leque.vao * longeDoFoco
      const meia = j.meioRisco * (1.15 - 0.5 * limitar01(longeDoFoco / f.raio))
      if (aoFio < meia && longeDoFoco < f.raio * 0.92) risco = Math.max(risco, leque.fio * (1 - aoFio / meia) * (1 - 0.55 * (longeDoFoco / f.raio)))
    }
    luz -= j.pe * (1 - suave(t / j.atePe))
    luz += ruido(x * 0.33 + p.su, y * 0.33 + p.sv) * 0.16
    const k = limitar01(luz)
    if (marca !== undefined) {
      const fora = Math.abs(t - marca.em + (longe / comprimento) * 0.7) * comprimento
      const meia = MEIA_DA_MARCA * f.raio
      if (fora < meia) risco = Math.max(risco, marca.forca * suave(1 - fora / meia) * (1 - 0.7 * limitar01(longe / f.raio)))
    }
    for (let c = 0; c < 3; c += 1) {
      const tom = tons.escuro[c] + (tons.claro[c] - tons.escuro[c]) * k
      s[c] = tom + (tons.fio[c] - tom) * risco
    }
  }
}

/** A ordem de quem está em roda, de baixo para cima: uma sim, uma não, para as de cima cobrirem a beira das de baixo dos dois lados. */
export function emCamadas(n: number): readonly { readonly i: number; readonly deBaixo: boolean }[] {
  const ordem: { i: number; deBaixo: boolean }[] = []
  for (let i = 0; i < n; i += 2) ordem.push({ i, deBaixo: true })
  for (let i = 1; i < n; i += 2) ordem.push({ i, deBaixo: false })
  return ordem
}

// ---------- a cama de folhinhas ----------

/** Um raminho: umas folhinhas em roda de um ponto que não se vê. Em px do protótipo, já girado. */
interface Raminho {
  readonly x: number
  readonly y: number
  /** O raio de uma folha dele. */
  readonly folha: number
  /** Quantas folhas: no lugar cheio, muitas; na ponta rala, uma só. */
  readonly quantas: number
  /** Quão cheio é o lugar dele, de 0 a 1. */
  readonly cheio: number
  readonly numero: number
}

/** A cama: o punhado de folha miúda rente ao chão, cheio num lugar e ralo no outro. */
export interface Cama {
  readonly raminhos: number
  readonly semente: number
  readonly giro: number
  /** Meio lado do quadro: nenhuma folha passa dele. */
  readonly meio: number
  readonly folhaMenor: number
  readonly folhaMaior: number
  /** Quão cheio é o ponto (x, y), em frações do meio lado e antes do giro: 0 = não cai folha, 1 = uma em cima da outra. */
  readonly cheio: (x: number, y: number) => number
  /** Os tons, do fundo à folha mais clara, e o escuro que fica por baixo do lado cheio. */
  readonly escada: readonly Rgb[]
  readonly fundo: Rgb
  /** A força do escuro: pouca, o chão aparece entre as folhas; muita, a cama vira massa fechada. */
  readonly massa: number
}

/** Quantos lugares se sorteiam para cada raminho pedido. */
const SORTEIOS = 60
/** Quantos raios de folha há entre dois raminhos: no lugar cheio um cobre o outro, no ralo ficam longe. */
const PERTO_NO_CHEIO = 1.24
const PERTO_NO_RALO = 2.5
/** Quantas folhas a mais tem o raminho do lugar mais cheio. */
const MUITAS = 3.4
/** Até onde vai a ponta de uma folha, a partir do meio do raminho, em raios de folha. */
const ALCANCE_DO_RAMINHO = 2.1
/** O vão entre as duas folhas do raminho de duas (voltas): em linha reta as duas liam como uma semente partida. */
const VAO_DO_PAR = 0.31

function chuvaDeRaminhos(q: Cama): Raminho[] {
  const co = Math.cos(q.giro)
  const si = Math.sin(q.giro)
  const caidos: Raminho[] = []
  for (let i = 0; i < q.raminhos * SORTEIOS && caidos.length < q.raminhos; i += 1) {
    const u = hash(i, 1, q.semente) * 2 - 1
    const v = hash(i, 2, q.semente) * 2 - 1
    const cheio = limitar01(q.cheio(u, v))
    if (cheio <= 0.02 || hash(i, 3, q.semente) > cheio) continue
    const folha = q.folhaMenor + (q.folhaMaior - q.folhaMenor) * limitar01(0.3 + 0.7 * cheio) * (0.35 + 0.65 * hash(i, 4, q.semente))
    const quantas = Math.max(1, Math.round((0.7 + MUITAS * cheio) * (0.65 + 0.7 * hash(i, 5, q.semente))))
    const x = (u * co - v * si) * q.meio
    const y = (u * si + v * co) * q.meio
    if (Math.max(Math.abs(x), Math.abs(y)) + folha * (quantas === 1 ? 1.2 : ALCANCE_DO_RAMINHO) > q.meio) continue
    const perto = PERTO_NO_RALO + (PERTO_NO_CHEIO - PERTO_NO_RALO) * Math.sqrt(cheio)
    if (caidos.some((r) => Math.hypot(r.x - x, r.y - y) < (r.folha + folha) * perto)) continue
    caidos.push({ x, y, folha, quantas, cheio, numero: caidos.length })
  }
  return caidos
}

const DA_FOLHINHA: JeitoDaFace = { dobra: 0.42, pe: 0.12, atePe: 0.4, risco: 0, meioRisco: 0.4, tom: 0 }

function porFolhinhaDaCama(c: ContextoDoCarimbo, cena: Cena, f: Redonda, escada: readonly Rgb[], tom: number, alfa: number, semente: number): void {
  const tons: TonsDaFolhinha = { claro: tomDaEscada(escada, tom + 0.7), escuro: tomDaEscada(escada, tom - 0.6), beira: tomDaEscada(escada, tom - 1), fio: tomDaEscada(escada, tom + 1) }
  cena.partes.push(c.peca(formaRedonda(f), { classe: 'liso', rgb: tons.claro }, { textura: texturaDaRedonda(f, tons, DA_FOLHINHA), bisel: 0.35, contorno: 0.05, alfa, semente, projeta: { dist: 0.7, forca: 0.16, suave: 0.8 } }))
}

/** Põe a cama na cena: primeiro o escuro do lado cheio, depois os raminhos, dos fundos e escuros aos de cima, claros. */
export function porCama(c: ContextoDoCarimbo, cena: Cena, q: Cama): void {
  const raminhos = chuvaDeRaminhos(q)
  for (const r of raminhos) {
    const massa = suave((r.cheio - 0.3) / 0.55)
    if (massa <= 0.05 || r.quantas < 2) continue
    cena.partes.push(c.peca(elipse(r.x, r.y, r.folha * 1.6, r.folha * 1.6), { classe: 'liso', rgb: q.fundo }, { bisel: 0, contorno: 0, suave: r.folha * 1.3, alfa: q.massa * massa, semente: 1900 + r.numero }))
  }
  const sorte = (i: number, k: number): number => hash(i, k, q.semente + 7)
  for (const r of raminhos) {
    const altura = r.numero / raminhos.length
    const volta = sorte(r.numero, 21) * VOLTA
    const passo = r.quantas === 2 ? VAO_DO_PAR : 1 / r.quantas
    const alfa = 0.8 + 0.2 * suave(r.cheio * 1.8)
    for (let k = 0; k < r.quantas; k += 1) {
      const i = r.numero * 9 + k
      const rumo = volta + (k + (sorte(i, 22) - 0.5) * 0.5) * passo * VOLTA
      const raio = r.folha * (0.72 + 0.4 * sorte(i, 23))
      const longe = r.quantas === 1 ? 0 : raio * (0.78 + 0.3 * sorte(i, 24))
      const olha = Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y
      const tom = 0.6 + 1.7 * altura + 0.4 * olha + 1.5 * (sorte(i, 25) - 0.5) + (k === r.quantas - 1 ? 0.4 : 0)
      const cortada = sorte(i, 27) > 0.72 ? { corte: { ate: -0.24, meia: 0.34, quina: 0.3 } } : {}
      porFolhinhaDaCama(c, cena, { x: r.x + Math.cos(rumo) * longe, y: r.y + Math.sin(rumo) * longe, rumo, raio, contorno: OVAL, larga: 0.76 + 0.24 * sorte(i, 26), torta: 0.05, semente: i + 1, ...cortada }, q.escada, tom, alfa, 2100 + i)
    }
  }
}
