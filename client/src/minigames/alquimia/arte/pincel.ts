import { INGREDIENTES, ingredienteDe, type IngredienteDaAlquimia } from '../../../regras/alquimia/tabela'
import { limitar } from '../sim'

/** O PINCEL da bancada: as cores, os degradês e as formas que as cenas usam, e a cor do líquido. */

export type Pincel = CanvasRenderingContext2D

export const W = 960
export const H = 600
export const TAU = Math.PI * 2

export function contexto(tela: HTMLCanvasElement): Pincel {
  const c = tela.getContext('2d')
  if (c === null) throw new Error('O navegador não abriu o desenho da bancada')
  return c
}

export const plantaDe = (id: string): IngredienteDaAlquimia => ingredienteDe(id) ?? INGREDIENTES[0]
export const corDe = (id: string): string => plantaDe(id).cor

const hex = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))

export const mix = (a: string, b: string, t: number): string => {
  const A = hex(a), B = hex(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

export const alfa = (h: string, a: number): string => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; }
export const claro = (h: string, t: number): string => mix(h, '#fff3dc', t), escuro = (h: string, t: number): string => mix(h, '#1a120c', t)
export const roda = (c: Pincel, x: number, y: number, r: number): void => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); }
export const elipse = (c: Pincel, x: number, y: number, a: number, b: number, g = 0): void => { c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), g, 0, TAU); }

export function radial(c: Pincel, x: number, y: number, r0: number, r1: number, ...cores: string[]): CanvasGradient {
  const g = c.createRadialGradient(x, y, r0, x, y, r1)
  cores.forEach((k, i) => g.addColorStop(i / (cores.length - 1), k))
  return g
}

export function linear(c: Pincel, x0: number, y0: number, x1: number, y1: number, ...cores: string[]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  cores.forEach((k, i) => g.addColorStop(i / (cores.length - 1), k))
  return g
}

/** A mistura dos ingredientes que pintam; o que dilui só clareia. */
export function corDaMistura(ids: readonly string[]): string {
  const cores = ids.map(plantaDe).filter((planta) => planta.dilui !== true).map((planta) => planta.cor)
  const mistura = cores.reduce((a, b, i) => (i === 0 ? b : mix(a, b, 1 / (i + 1))), cores[0] ?? corDe(ids[0]))
  return cores.length < ids.length ? mix(mistura, '#a7c2c6', 0.12) : mistura
}

const SUJO = '#5d5138'

/** A cor diz a pureza: limpo é vivo e deixa a luz passar, sujo puxa para o pardo. */
export const corPura = (cor: string, pureza: number): string => mix(cor, SUJO, limitar((1 - pureza) * 1.1, 0, 0.88))
