/**
 * A PLANTA LIDA PARA O TELHADO: que tipo de sala é esta e para que lado ela corre. É o que decide onde vai a cumeeira e quais
 * formas cabem (`catalogo.ts`). Puro.
 *
 * O eixo `x` local é a borda mais comprida, então a sala girada dá a mesma planta, só com outro ângulo: o telhado gira junto
 * com ela. Empate (o quadrado) fica com a primeira borda, que também gira com os pontos.
 *
 * - `retangulo`: quatro cantos retos.
 * - `asas`: só cantos retos, em L, T, U ou cruz. Cada braço é um retângulo máximo dentro da sala, do mais largo ao mais
 *   estreito, até cobrir tudo: um braço, uma cumeeira.
 * - `redonda`: dez lados ou mais, sem reentrância, com o raio variando pouco.
 * - `livre`: o resto; a cumeeira corre na caixa orientada.
 */
import type { PontoDoTelhado } from '../../lib/telhado/aguas'

export type TipoDaPlanta = 'retangulo' | 'asas' | 'redonda' | 'livre'

/** Um retângulo no eixo local da planta. */
export interface Retangulo {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

export interface PlantaDoTelhado {
  readonly tipo: TipoDaPlanta
  /** Sem canto para dentro. */
  readonly convexa: boolean
  /** Quantos lados, sem contar os pontos no meio de uma parede reta. */
  readonly lados: number
  /** O eixo `x` local, no mapa. */
  readonly cos: number
  readonly sen: number
  /** A sala inteira, no eixo local. */
  readonly caixa: Retangulo
  /** Os braços. Fora de `asas`, a própria caixa. */
  readonly asas: readonly Retangulo[]
  /** O meio (px do mapa) e o raio médio; o raio só vale na redonda. */
  readonly cx: number
  readonly cy: number
  readonly raio: number
}

/** Quanto um canto pode fugir dos 90 graus e ainda ser reto (o seno do desvio): paredes puxadas à mão. */
const FOLGA_DO_CANTO = 0.03
const LADOS_DA_REDONDA = 10
const VARIACAO_DO_RAIO = 0.06
/** Px do mapa: duas quinas mais perto que isto estão na mesma linha da grade dos braços. */
const MESMA_LINHA = 0.75
/** Acima disto de linhas a sala é recortada demais para ter braços; a cumeeira corre na caixa. */
const LINHAS_NO_MAXIMO = 14

export const larguraDe = (r: Retangulo): number => Math.min(r.x1 - r.x0, r.y1 - r.y0)
export const comprimentoDe = (r: Retangulo): number => Math.max(r.x1 - r.x0, r.y1 - r.y0)
/** Quanto sobrou do retângulo no eixo dele: `true` = ele corre no `x` local. */
export const correNoX = (r: Retangulo): boolean => r.x1 - r.x0 >= r.y1 - r.y0 - MESMA_LINHA

/** Os cantos de verdade: sem ponto repetido nem ponto no meio de uma parede reta. */
function soOsCantos(pontos: readonly PontoDoTelhado[]): PontoDoTelhado[] {
  const limpos = pontos.filter((p, i) => {
    const antes = pontos[(i - 1 + pontos.length) % pontos.length]
    return Number.isFinite(p.x) && Number.isFinite(p.y) && Math.hypot(p.x - antes.x, p.y - antes.y) > 1e-6
  })
  return limpos.filter((p, i) => {
    const a = limpos[(i - 1 + limpos.length) % limpos.length]
    const b = limpos[(i + 1) % limpos.length]
    const cruz = (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)
    return Math.abs(cruz) > 0.002 * Math.hypot(p.x - a.x, p.y - a.y) * Math.hypot(b.x - p.x, b.y - p.y)
  })
}

function linhasUnicas(valores: readonly number[]): number[] {
  const linhas: number[] = []
  for (const v of [...valores].sort((a, b) => a - b)) if (linhas.length === 0 || v - linhas[linhas.length - 1] > MESMA_LINHA) linhas.push(v)
  return linhas
}

function dentro(pontos: readonly PontoDoTelhado[], x: number, y: number): boolean {
  let sim = false
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i, i += 1) {
    const a = pontos[i]
    const b = pontos[j]
    if (a.y > y !== b.y > y && x < b.x + ((y - b.y) * (a.x - b.x)) / (a.y - b.y)) sim = !sim
  }
  return sim
}

/** Os braços da sala de cantos retos, do mais largo ao mais estreito; `null` = recortada demais. */
function bracos(locais: readonly PontoDoTelhado[]): Retangulo[] | null {
  const xs = linhasUnicas(locais.map((p) => p.x))
  const ys = linhasUnicas(locais.map((p) => p.y))
  if (xs.length > LINHAS_NO_MAXIMO || ys.length > LINHAS_NO_MAXIMO) return null
  const cols = xs.length - 1
  const lins = ys.length - 1
  const cheia = (i: number, j: number) => i >= 0 && j >= 0 && i < cols && j < lins && celulas[j * cols + i]
  const celulas = Array.from({ length: cols * lins }, (_, k) => {
    const i = k % cols
    const j = Math.floor(k / cols)
    return dentro(locais, (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2)
  })
  const todas = (i0: number, i1: number, j0: number, j1: number) => {
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) if (!cheia(i, j)) return false
    return true
  }
  const maximos: { r: Retangulo; i0: number; i1: number; j0: number; j1: number }[] = []
  for (let j0 = 0; j0 < lins; j0 += 1)
    for (let j1 = j0; j1 < lins; j1 += 1)
      for (let i0 = 0; i0 < cols; i0 += 1)
        for (let i1 = i0; i1 < cols && todas(i0, i1, j0, j1); i1 += 1) {
          const cresce = todas(i0 - 1, i1, j0, j1) || todas(i0, i1 + 1, j0, j1) || todas(i0, i1, j0 - 1, j1) || todas(i0, i1, j0, j1 + 1)
          if (!cresce) maximos.push({ r: { x0: xs[i0], y0: ys[j0], x1: xs[i1 + 1], y1: ys[j1 + 1] }, i0, i1, j0, j1 })
        }
  // Em meios px: dois braços iguais empatam mesmo com a sala girada, e a ordem deles não muda com o giro.
  const meios = (v: number) => Math.round(v * 2)
  maximos.sort((a, b) => meios(larguraDe(b.r)) - meios(larguraDe(a.r)) || meios(comprimentoDe(b.r)) - meios(comprimentoDe(a.r)))
  const faltam = new Set(celulas.flatMap((c, k) => (c ? [k] : [])))
  const saida: Retangulo[] = []
  for (const m of maximos) {
    let nova = false
    for (let j = m.j0; j <= m.j1; j += 1) for (let i = m.i0; i <= m.i1; i += 1) nova = faltam.delete(j * cols + i) || nova
    if (nova) saida.push(m.r)
    if (faltam.size === 0) break
  }
  return saida
}

/** A planta da sala, ou `null` quando não sobra telhado (menos de três cantos). */
export function lerPlanta(pontos: readonly PontoDoTelhado[]): PlantaDoTelhado | null {
  const cantos = soOsCantos(pontos)
  const n = cantos.length
  if (n < 3) return null
  let maior = 0
  let cos = 1
  let sen = 0
  let area = 0
  for (let i = 0; i < n; i += 1) {
    const a = cantos[i]
    const b = cantos[(i + 1) % n]
    const c = Math.hypot(b.x - a.x, b.y - a.y)
    area += a.x * b.y - b.x * a.y
    if (c > maior + 0.01) {
      maior = c
      cos = (b.x - a.x) / c
      sen = (b.y - a.y) / c
    }
  }
  const lado = area > 0 ? 1 : -1
  let retos = true
  let convexa = true
  for (let i = 0; i < n; i += 1) {
    const a = cantos[i]
    const b = cantos[(i + 1) % n]
    const c = cantos[(i + 2) % n]
    const k = Math.hypot(b.x - a.x, b.y - a.y)
    const naParalela = Math.min(Math.abs(((b.x - a.x) * cos + (b.y - a.y) * sen) / k), Math.abs(((b.y - a.y) * cos - (b.x - a.x) * sen) / k))
    if (naParalela > FOLGA_DO_CANTO) retos = false
    if (((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)) * lado < 0) convexa = false
  }
  const locais = cantos.map((p) => ({ x: p.x * cos + p.y * sen, y: p.y * cos - p.x * sen }))
  const xs = locais.map((p) => p.x)
  const ys = locais.map((p) => p.y)
  const caixa = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
  const cx = cantos.reduce((s, p) => s + p.x, 0) / n
  const cy = cantos.reduce((s, p) => s + p.y, 0) / n
  const raios = cantos.map((p) => Math.hypot(p.x - cx, p.y - cy))
  const raio = raios.reduce((s, r) => s + r, 0) / n
  const comum = { convexa, lados: n, cos, sen, caixa, cx, cy, raio }
  if (retos && n === 4) return { ...comum, tipo: 'retangulo', asas: [caixa] }
  if (retos) {
    const asas = bracos(locais)
    if (asas !== null) return { ...comum, tipo: 'asas', asas }
  }
  const redonda = n >= LADOS_DA_REDONDA && convexa && raios.every((r) => Math.abs(r - raio) <= raio * VARIACAO_DO_RAIO)
  return { ...comum, tipo: redonda ? 'redonda' : 'livre', asas: [caixa] }
}
