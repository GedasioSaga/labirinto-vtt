/** AS TINTAS DE UM PONTO da capital: cada topo e cada piso escreve a cor em `P` com elas. Tudo por pixel: nada aqui aloca. */
import { entre, suave } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/imperio/tiposDasObras'
import { ruido } from '../../../regras/cidade/mar/curvas'

/** A cor de 0 a 255, quanto cobre, e que parte da altura da peça há neste ponto. */
export type Folha = Float32Array

/** O ponto dentro da peça, a partir do meio; `borda` = quanto falta para a beira; `x, y` no mapa; `passo` = casas por pixel. É sempre o mesmo objeto. */
export interface Lugar {
  u: number
  v: number
  borda: number
  x: number
  y: number
  passo: number
}

export function tinta(P: Folha, [r, g, b]: Cor, luz: number): void {
  P[0] = r * luz
  P[1] = g * luz
  P[2] = b * luz
  P[3] = 1
}
export function por(P: Folha, [r, g, b]: Cor, a: number): void {
  P[0] += (r - P[0]) * a
  P[1] += (g - P[1]) * a
  P[2] += (b - P[2]) * a
}
export function vezes(P: Folha, k: number): void {
  P[0] *= k
  P[1] *= k
  P[2] *= k
}
/** Um risco de meia largura `meia` em `d = 0`. Mais fino que o pixel, ele esmaece: de longe não cintila. */
export function risco(d: number, meia: number, passo: number): number {
  const m = Math.max(meia, passo * 0.5)
  return entre((m - Math.abs(d)) / passo + 0.5, 0, 1) * (meia / m)
}
/** O mesmo, com o risco repetido a cada `periodo`. */
export const riscos = (v: number, periodo: number, meia: number, passo: number): number => (passo > periodo * 0.45 ? (2 * meia) / periodo : risco((v / periodo - Math.round(v / periodo)) * periodo, meia, passo))
/** Um número de 0 a 1 por telha ou laje: o sorteio da cidade é caro demais para cada pixel. */
export function grao(i: number, j: number): number {
  const h = Math.imul(i * 374761393 + j * 668265263, 1274126177)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}
export const mancha = (x: number, y: number): number => 1 + ruido(x * 0.45, y * 0.45) * 0.07 + ruido(x * 2.1, y * 2.1) * 0.05
export function areia(P: Folha, cor: Cor, x: number, y: number): void {
  tinta(P, cor, 1 + ruido(x * 0.6, y * 0.6) * 0.07 + ruido(x * 3, y * 3) * 0.05)
}

const MATO: Cor = [122, 142, 88]
/** O abandono por cima de tudo: mancha, musgo e terra, tanto mais quanto menos riqueza. */
export function envelhecer(P: Folha, x: number, y: number, idade: number, ehPiso: boolean): void {
  if (idade <= 0) return
  const n = ruido(x * 0.8 + 60, y * 0.8) + ruido(x * 2.4, y * 2.4 + 30) * 0.5
  vezes(P, 1 - 0.14 * idade * suave(-0.2, 0.5, n))
  const musgo = idade * suave(0.5 - idade * 0.45, 0.85 - idade * 0.35, n + 0.12)
  por(P, MATO, (ehPiso ? 0.8 : 0.5) * musgo)
}
