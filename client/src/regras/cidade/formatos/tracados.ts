/**
 * OS TRAÇADOS: como as ruas de um pedaço da cidade se arrumam (em roda, em grade, torto ou acompanhando o rio). Cada um devolve as ruas
 * inteiras, as celas onde os bairros nascem e os lugares bons para um largo; quem recorta tudo na água e na muralha é a planta
 * (`pronta/plantaDoFormato.ts`). Puro.
 */
import { comprimento, mistura, type Ponto } from '../contas'
import type { ChaoDaRua } from '../ruas'
import type { Sorteio } from './sorteio'

const VOLTA = Math.PI * 2
/** Entre duas ruas vizinhas cabem duas fileiras de casas e um beco. */
const [ENTRE_RUAS, ENTRE_TRAVESSAS] = [34, 50]
/** Quantas quadras de cada lado um bairro junta: dá perto de 200 casas. */
const [FUNDO_DO_BAIRRO, FRENTE_DO_BAIRRO] = [2, 120]
/** Até este raio o meio da roda é um bairro só. */
const MIOLO = 88

export interface JeitoDaVia {
  readonly largura: number
  readonly chao?: ChaoDaRua
  readonly reta?: true
}
export const AVENIDA: JeitoDaVia = { largura: 4.5 }
export const RUA: JeitoDaVia = { largura: 3 }
const TRAVESSA: JeitoDaVia = { largura: 2.5, chao: 'cascalho' }

export interface RuaDoTracado extends JeitoDaVia {
  readonly p: readonly Ponto[]
  readonly avenida?: boolean
  /** Segue estrada afora, para fora da cidade. */
  readonly sai?: boolean
}
export interface Tracado {
  readonly ruas: readonly RuaDoTracado[]
  readonly celas: readonly (readonly Ponto[])[]
  readonly largos: readonly Ponto[]
  readonly rumo?: number
}

/** De um ângulo, quanto o raio cresce ali. */
export type Onda = (a: number) => number

/** A volta torta de um contorno redondo: nenhuma cidade é compasso. */
export function ondaDaVolta(q: Sorteio, quanto = 1): Onda {
  const [a, b, c, d] = [q(301) * 0.13 * quanto, q(302) * VOLTA, q(303) * 0.09 * quanto, q(304) * VOLTA]
  return (r) => 1 + a * Math.sin(2 * r + b) + c * Math.sin(3 * r + d)
}

const passos = (n: number, f: (t: number) => Ponto): Ponto[] => Array.from({ length: n + 1 }, (_, k) => f(k / n))

interface EmRoda {
  readonly x: number
  readonly y: number
  readonly de?: number
  readonly ate: number
  readonly q: Sorteio
  readonly onda?: Onda
  /** Por onde as avenidas saem. */
  readonly angulos: readonly number[]
  readonly passo?: number
  readonly alcance?: number
  readonly sai?: (k: number) => boolean
  /** Onde o chão dos bairros começa, quando é antes do primeiro anel. */
  readonly desde?: number
  /** Estica tudo isso: a capital tem monumentos para pôr entre as ruas. */
  readonly quadra?: number
}

/** Em roda: anéis em volta de um meio, avenidas em raio e travessas que se multiplicam para fora, onde o quarteirão alargaria demais. */
export function emRoda({ x, y, de = 0, ate, q, onda = () => 1, angulos, passo = ENTRE_RUAS, alcance = ate, sai = () => false, desde = de, quadra = 1 }: EmRoda): Tracado {
  const em = (a: number, r: number): Ponto => [x + Math.cos(a) * r * onda(a), y + Math.sin(a) * r * onda(a)]
  const quantos = Math.max(1, Math.round((ate - de) / (passo * quadra)))
  const aneis = Array.from({ length: quantos + 1 }, (_, k) => mistura(de, ate, k / quantos))
  const ruas: RuaDoTracado[] = []
  const celas: Ponto[][] = []
  const largos: Ponto[] = []
  const n = angulos.length
  const ordem = [...angulos].sort((a, b) => a - b)
  const fatia = (k: number): Ponto => [ordem[k], k + 1 < n ? ordem[k + 1] : ordem[0] + VOLTA]
  const arco = (a0: number, a1: number, r: number, treme = 0): Ponto[] => passos(Math.max(4, Math.ceil(((a1 - a0) * r) / 9)), (t) => {
    const a = mistura(a0, a1, t)
    return em(a, r * (1 + treme * Math.sin(a * 5 + r)))
  })
  angulos.forEach((a, k) => ruas.push({ p: [em(a, de), em(a + q(330 + k) * 0.05, mistura(de, ate, 0.5)), em(a, ate), ...(sai(k) ? [em(a, alcance)] : [])], ...AVENIDA, avenida: true, sai: sai(k) }))
  aneis.forEach((r, k) => {
    if (r > 12) ruas.push({ p: arco(ordem[0], ordem[0] + VOLTA, r, k > 0 ? 0.012 : 0), ...(k % 2 === 1 ? TRAVESSA : RUA) })
  })
  for (let k = 0; k < quantos; k += 1) {
    const [r0, r1] = [aneis[k], aneis[k + 1]]
    for (let s = 0; s < n; s += 1) {
      const [a0, a1] = fatia(s)
      const partes = Math.max(1, Math.round(((a1 - a0) * (r0 + r1)) / 2 / (ENTRE_TRAVESSAS * quadra)))
      for (let i = 1; i < partes; i += 1) {
        const a = mistura(a0, a1, (i + q(340 + k * 17 + s * 5 + i) * 0.34) / partes)
        ruas.push({ p: [em(a, r0), em(a + q(341 + k * 11 + s * 3 + i) * 0.03, (r0 + r1) / 2), em(a, r1)], ...TRAVESSA })
      }
      largos.push(em(a0, r1))
    }
  }
  const beira = ate + 40
  for (let k = 0; k < quantos; k += FUNDO_DO_BAIRRO) {
    // Do último anel para fora só sobra a fileira que dá as costas para a muralha: ela fica com o bairro de dentro.
    const [r0, r1] = [k > 0 ? aneis[k] : desde, k + FUNDO_DO_BAIRRO >= quantos ? beira : aneis[k + FUNDO_DO_BAIRRO]]
    if (k === 0 && desde < 30 && Math.min(r1, ate) < MIOLO) {
      celas.push(arco(0, VOLTA, r1).slice(0, -1))
      continue
    }
    const meio = (r0 + Math.min(r1, ate)) / 2
    const partes = Math.max(2, Math.round((VOLTA * meio) / FRENTE_DO_BAIRRO))
    const giro = ordem[0] + q(360 + k) * 0.2
    for (let i = 0; i < partes; i += 1) {
      const [a0, a1] = [giro + (i / partes) * VOLTA, giro + ((i + 1) / partes) * VOLTA]
      const deDentro: Ponto[] = r0 > 2 ? arco(a0, a1, r0).reverse() : [[x, y]]
      celas.push([...arco(a0, a1, r1), ...deDentro])
    }
  }
  return { ruas, celas, largos, rumo: angulos[0] }
}

interface Quadricula {
  /** Onde cada ponto do quadriculado cai no mapa. */
  readonly em: (u: number, v: number) => Ponto
  readonly us: readonly number[]
  readonly vs: readonly number[]
  readonly avenida: (qual: 'u' | 'v', k: number) => boolean
  readonly sai?: (qual: 'u' | 'v', k: number) => boolean
  readonly alcance?: number
  readonly amostra?: number
}

/** As linhas de um quadriculado qualquer. */
function quadricular({ em, us, vs, avenida, sai = () => false, alcance = 0, amostra = 12 }: Quadricula): Tracado {
  const ruas: RuaDoTracado[] = []
  const celas: Ponto[][] = []
  const largos: Ponto[] = []
  const [u0, u1, v0, v1] = [us[0], us[us.length - 1], vs[0], vs[vs.length - 1]]
  const linha = (de: number, ate: number, f: (t: number) => Ponto): Ponto[] => passos(Math.max(2, Math.ceil(Math.abs(ate - de) / amostra)), (t) => f(mistura(de, ate, t)))
  us.forEach((u, k) => {
    const larga = avenida('u', k)
    const longe = larga && sai('u', k) ? alcance : 0
    ruas.push({ p: linha(v0 - longe, v1 + longe, (v) => em(u, v)), ...(larga ? AVENIDA : k % 2 === 1 ? TRAVESSA : RUA), avenida: larga, sai: longe > 0 })
  })
  vs.forEach((v, k) => {
    const larga = avenida('v', k)
    const longe = larga && sai('v', k) ? alcance : 0
    ruas.push({ p: linha(u0 - longe, u1 + longe, (u) => em(u, v)), ...(larga ? AVENIDA : k % 2 === 1 ? RUA : TRAVESSA), avenida: larga, sai: longe > 0 })
  })
  for (let i = 0; i + 1 < us.length; i += 2) {
    for (let j = 0; j + 1 < vs.length; j += 3) {
      const [a, b, c, d] = [us[i], us[Math.min(us.length - 1, i + 2)], vs[j], vs[Math.min(vs.length - 1, j + 3)]]
      celas.push([...linha(a, b, (u) => em(u, c)), ...linha(c, d, (v) => em(b, v)).slice(1), ...linha(b, a, (u) => em(u, d)).slice(1), ...linha(d, c, (v) => em(a, v)).slice(1, -1)])
    }
  }
  for (let i = 1; i + 1 < us.length; i += 1) for (let j = 1; j + 1 < vs.length; j += 1) if ((i + j) % 2 === 1) largos.push(em(us[i], vs[j]))
  return { ruas, celas, largos }
}

/** De -alcance a alcance, com vãos que variam em volta de `vao`. */
function vaos(alcance: number, vao: number, q: Sorteio, k0: number): number[] {
  const n = Math.max(2, Math.round((alcance * 2) / vao))
  return Array.from({ length: n + 1 }, (_, k) => -alcance + ((k + (k > 0 && k < n ? q(k0 + k) * 0.42 : 0)) / n) * alcance * 2)
}

interface EmGrade {
  readonly x: number
  readonly y: number
  readonly alcance: number
  readonly q: Sorteio
  readonly giro?: number
  readonly torto?: number
  readonly sai?: (qual: 'u' | 'v', k: number) => boolean
  readonly longe?: number
  readonly quadra?: number
}

/** Em grade, ou torto: a mesma grade com as linhas entortadas por ondas compridas. */
export function emGrade({ x, y, alcance, q, giro = q(370) * 1.2, torto = 0, sai = () => false, longe = 0, quadra = 1 }: EmGrade): Tracado {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const [fa, fb] = [q(371) * VOLTA, q(372) * VOLTA]
  const em = (u: number, v: number): Ponto => {
    const a = u + torto * (Math.sin(v / 46 + fa) * 11 + Math.sin(v / 19 + fb) * 3)
    const b = v + torto * (Math.sin(u / 52 + fb) * 12 + Math.sin(u / 23 + fa) * 3)
    return [x + a * co - b * si, y + a * si + b * co]
  }
  const [us, vs] = [vaos(alcance, ENTRE_TRAVESSAS * quadra, q, 380), vaos(alcance, ENTRE_RUAS * quadra, q, 420)]
  const meio = (lista: readonly number[]): number => lista.reduce((m, v, k) => (Math.abs(v) < Math.abs(lista[m]) ? k : m), 0)
  const [mu, mv] = [meio(us), meio(vs)]
  return quadricular({ em, us, vs, avenida: (qual, k) => (qual === 'u' ? (k - mu) % 4 === 0 : (k - mv) % 5 === 0), sai, alcance: longe, amostra: torto > 0 ? 9 : 30 })
}

interface AoLongoDoRio {
  readonly x: number
  readonly y: number
  readonly rumo: number
  /** Quanto o rio se afasta da reta dele a `u` casas do meio; a curva se desfaz longe da água. */
  readonly eixo: (u: number) => number
  readonly meiaU: number
  readonly meiaV: number
  readonly q: Sorteio
  readonly pontes: number
  readonly sai: (k: number) => boolean
  readonly longe: number
  readonly quadra?: number
}

/** Acompanhando o rio: umas ruas correm com a margem, as outras a atravessam. */
export function aoLongoDoRio({ x, y, rumo, eixo, meiaU, meiaV, q, pontes, sai, longe, quadra = 1 }: AoLongoDoRio): Tracado & { readonly em: (u: number, v: number) => Ponto } {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const [fa, fb] = [q(373) * VOLTA, q(374) * VOLTA]
  const em = (u: number, v: number): Ponto => {
    const a = u + Math.sin(v / 70 + fa) * 6 * Math.min(1, Math.abs(v) / 40)
    const b = v + eixo(a) * Math.exp(-((v / (meiaV * 1.15)) ** 2)) + Math.sin(a / 60 + fb) * 5 * Math.min(1, Math.abs(v) / 60)
    return [x + a * co - b * si, y + a * si + b * co]
  }
  // As ruas que viram ponte se espalham pela cidade; entre elas, as que param na margem.
  const dasPontes = Array.from({ length: pontes }, (_, k) => ((k + 0.5) / pontes - 0.5) * 2 * meiaU * 0.86 + q(460 + k) * (meiaU / Math.max(2, pontes)) * 0.4)
  const us: number[] = []
  const ehPonte = new Set<number>()
  const cercas = [-meiaU, ...dasPontes, meiaU]
  cercas.forEach((u, k) => {
    if (k > 0) {
      const n = Math.max(1, Math.round((u - cercas[k - 1]) / (ENTRE_TRAVESSAS * quadra)))
      for (let i = 1; i < n; i += 1) us.push(mistura(cercas[k - 1], u, (i + q(470 + k * 7 + i) * 0.36) / n))
    }
    if (k > 0 && k + 1 < cercas.length) ehPonte.add(us.length)
    us.push(u)
  })
  const vs = vaos(meiaV, ENTRE_RUAS * quadra, q, 490)
  return { ...quadricular({ em, us, vs, avenida: (qual, k) => qual === 'u' && ehPonte.has(k), sai: (_qual, k) => sai([...ehPonte].indexOf(k)), alcance: longe }), em }
}

/** Dois lugares escolhidos ficam a pelo menos tanto um do outro, em casas. */
const LONGE_UM_DO_OUTRO = 40

/** Dos lugares bons, os `n` mais espalhados que servem. */
export function espalhar(lugares: readonly Ponto[], n: number, serve: (x: number, y: number) => boolean, longeDe: readonly (readonly [number, number, ...number[]])[] = []): Ponto[] {
  const escolhidos: Ponto[] = []
  const bons = lugares.filter(([x, y]) => serve(x, y))
  // De cada um até o escolhido mais perto: só o último escolhido pode encurtar.
  const distancias = bons.map((p) => longeDe.reduce((m, o) => Math.min(m, comprimento(o[0] - p[0], o[1] - p[1])), Infinity))
  while (escolhidos.length < n && bons.length > 0) {
    let [qual, melhor] = [-1, 0]
    distancias.forEach((d, i) => { if (d > melhor) [qual, melhor] = [i, d] })
    if (qual < 0 || melhor < LONGE_UM_DO_OUTRO) break
    const [novo] = bons.splice(qual, 1)
    distancias.splice(qual, 1)
    escolhidos.push(novo)
    bons.forEach((p, i) => { distancias[i] = Math.min(distancias[i], comprimento(novo[0] - p[0], novo[1] - p[1])) })
  }
  return escolhidos
}
