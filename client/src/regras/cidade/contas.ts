/**
 * CONTAS da cidade (P30): sorte com semente, distâncias, retângulo girado, malha e índice por blocos. Puro e sem estado.
 * Medida em casas da grade da cidade. Veio do protótipo aprovado (`docs/design/cidades/contas.js`), com a mesma conta.
 */

export type Ponto = readonly [number, number]
/** `[x0, y0, x1, y1]`. */
export type Caixa = readonly [number, number, number, number]
export type Cantos = readonly [Ponto, Ponto, Ponto, Ponto]

/** Sorteio de 0 a 1 que depende só dos números de entrada: nunca uma fila, para mexer num canto não mudar o outro. */
export function sorte(...numeros: readonly number[]): number {
  let h = 2166136261
  for (const v of numeros) {
    h = Math.imul(h ^ (v | 0), 16777619)
    h ^= h >>> 13
  }
  h = Math.imul(h ^ (h >>> 15), 0x5bd1e995)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}

/** Um número inteiro, sempre o mesmo, para um texto (a chave do sorteio de uma rua que o mestre puxou). */
export function numeroDoTexto(texto: string): number {
  let h = 2166136261
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), 16777619)
  return h >>> 1
}

export const comprimento = (x: number, y: number): number => Math.sqrt(x * x + y * y)
export const entre = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v)
export const mistura = (a: number, b: number, t: number): number => a + (b - a) * t
/** 0 antes de `a`, 1 depois de `b`, e uma curva macia entre os dois. */
export const suave = (a: number, b: number, t: number): number => {
  const v = entre((t - a) / (b - a), 0, 1)
  return v * v * (3 - 2 * v)
}
/** Duas casas decimais bastam (1/100 de casa da grade) e deixam o arquivo do mapa pequeno. O `+ 0` tira o sinal do zero negativo, que o arquivo não guarda. */
export const curto = (v: number): number => Math.round(v * 100) / 100 + 0
/** O giro da casa, em radianos. Sem o sinal do zero, como em `curto`. */
export const milesimo = (v: number): number => Math.round(v * 1000) / 1000 + 0

export function distanciaAoTrecho(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const l = dx * dx + dy * dy
  const t = l > 0 ? entre(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0
  return comprimento(px - ax - dx * t, py - ay - dy * t)
}

const lado = (ax: number, ay: number, bx: number, by: number, px: number, py: number): number => (bx - ax) * (py - ay) - (by - ay) * (px - ax)

/** Onde os dois trechos se cruzam; `null` = não se cruzam. */
export function cruzamentoDosTrechos(a: Ponto, b: Ponto, c: Ponto, d: Ponto): Ponto | null {
  const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])
  if (Math.abs(den) < 1e-9) return null
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den
  const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [mistura(a[0], b[0], t), mistura(a[1], b[1], t)] : null
}
const trechosSeCruzam = (a: Ponto, b: Ponto, c: Ponto, d: Ponto): boolean => cruzamentoDosTrechos(a, b, c, d) !== null

/** Distância exata de um retângulo (4 cantos) a um trecho; 0 quando se tocam. */
export function distanciaDoRetangulo(P: Cantos, a: Ponto, b: Ponto): number {
  let menor = Infinity
  let dentro = true
  for (let i = 0; i < 4; i += 1) {
    const p = P[i]
    const q = P[(i + 1) % 4]
    if (lado(p[0], p[1], q[0], q[1], a[0], a[1]) < 0) dentro = false
    if (trechosSeCruzam(p, q, a, b)) return 0
    menor = Math.min(menor, distanciaAoTrecho(p[0], p[1], a[0], a[1], b[0], b[1]), distanciaAoTrecho(a[0], a[1], p[0], p[1], q[0], q[1]), distanciaAoTrecho(b[0], b[1], p[0], p[1], q[0], q[1]))
  }
  return dentro ? 0 : menor
}

export const areaDoContorno = (p: readonly Ponto[]): number => Math.abs(p.reduce((soma, [x, y], i) => soma + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)) / 2

export function dentroDoContorno(p: readonly Ponto[], x: number, y: number): boolean {
  let d = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    if (p[i][1] > y !== p[j][1] > y && x < p[j][0] + ((y - p[j][1]) * (p[i][0] - p[j][0])) / (p[i][1] - p[j][1])) d = !d
  }
  return d
}

/** Os 4 cantos de um retângulo girado: trás-esquerda, trás-direita, frente-direita, frente-esquerda. */
export function cantosDoRetangulo(x: number, y: number, giro: number, frente: number, fundo: number, folga = 0): Cantos {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  const w = frente / 2 + folga
  const d = fundo / 2 + folga
  return [
    [x - w * co + d * si, y - w * si - d * co],
    [x + w * co + d * si, y + w * si - d * co],
    [x + w * co - d * si, y + w * si + d * co],
    [x - w * co - d * si, y - w * si + d * co],
  ]
}

function separados(P: Cantos, Q: Cantos, folga: number): boolean {
  for (let i = 0; i < 2; i += 1) {
    const nx = P[i + 1][0] - P[i][0]
    const ny = P[i + 1][1] - P[i][1]
    const l = comprimento(nx, ny)
    let a0 = Infinity
    let a1 = -Infinity
    let b0 = Infinity
    let b1 = -Infinity
    for (const p of P) {
      const t = (p[0] * nx + p[1] * ny) / l
      if (t < a0) a0 = t
      if (t > a1) a1 = t
    }
    for (const p of Q) {
      const t = (p[0] * nx + p[1] * ny) / l
      if (t < b0) b0 = t
      if (t > b1) b1 = t
    }
    if (a1 + folga <= b0 || b1 + folga <= a0) return true
  }
  return false
}

/** Dois retângulos girados se tocam (ou ficam a menos de `folga` nos eixos deles)? */
export const retangulosSeTocam = (P: Cantos, Q: Cantos, folga = 0): boolean => !separados(P, Q, folga) && !separados(Q, P, folga)

/** O ponto da linha mais perto de (x, y), e a distância até ele. */
export function pontoMaisPerto(linha: readonly Ponto[], x: number, y: number): { readonly x: number; readonly y: number; readonly d: number } {
  let melhor = { x: linha[0][0], y: linha[0][1], d: comprimento(linha[0][0] - x, linha[0][1] - y) }
  for (let i = 1; i < linha.length; i += 1) {
    const [ax, ay] = linha[i - 1]
    const [bx, by] = linha[i]
    const l2 = (bx - ax) ** 2 + (by - ay) ** 2
    const t = l2 === 0 ? 0 : entre(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l2, 0, 1)
    const px = ax + (bx - ax) * t
    const py = ay + (by - ay) * t
    const d = comprimento(px - x, py - y)
    if (d < melhor.d) melhor = { x: px, y: py, d }
  }
  return melhor
}

export function caixaDosPontos(pontos: readonly Ponto[], folga = 0): Caixa {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of pontos) {
    if (x < x0) x0 = x
    if (y < y0) y0 = y
    if (x > x1) x1 = x
    if (y > y1) y1 = y
  }
  return [x0 - folga, y0 - folga, x1 + folga, y1 + folga]
}

export const caixasSeTocam = (a: Caixa, b: Caixa): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** Tira os pontos que não mudam o traço em mais de `tolerancia` (Douglas-Peucker). */
export function enxugar(p: readonly Ponto[], tolerancia: number): Ponto[] {
  if (p.length < 3) return p.slice()
  const fica = new Uint8Array(p.length)
  fica[0] = 1
  fica[p.length - 1] = 1
  const pilha: [number, number][] = [[0, p.length - 1]]
  for (let trecho = pilha.pop(); trecho !== undefined; trecho = pilha.pop()) {
    const [a, b] = trecho
    let pior = tolerancia
    let qual = -1
    for (let i = a + 1; i < b; i += 1) {
      const d = distanciaAoTrecho(p[i][0], p[i][1], p[a][0], p[a][1], p[b][0], p[b][1])
      if (d > pior) {
        pior = d
        qual = i
      }
    }
    if (qual > 0) {
      fica[qual] = 1
      pilha.push([a, qual], [qual, b])
    }
  }
  return p.filter((_, i) => fica[i] === 1)
}

/** Índice em blocos de `tamanho` casas da grade: "quem está perto daqui" sem percorrer a cidade. */
export class Blocos<T> {
  private readonly blocos = new Map<number, T[]>()
  private readonly tamanho: number

  constructor(tamanho = 12) {
    this.tamanho = tamanho
  }

  por([x0, y0, x1, y1]: Caixa, coisa: T): void {
    const l = this.tamanho
    for (let i = Math.floor(x0 / l); i <= Math.floor(x1 / l); i += 1) {
      for (let j = Math.floor(y0 / l); j <= Math.floor(y1 / l); j += 1) {
        // Dois blocos longe um do outro podem dar a mesma chave em mapa com lado negativo: só sobra candidato, e a conta exata o recusa.
        const k = i * 4096 + j
        const lista = this.blocos.get(k)
        if (lista !== undefined) lista.push(coisa)
        else this.blocos.set(k, [coisa])
      }
    }
  }

  perto([x0, y0, x1, y1]: Caixa): readonly T[] {
    const l = this.tamanho
    const i0 = Math.floor(x0 / l)
    const i1 = Math.floor(x1 / l)
    const j0 = Math.floor(y0 / l)
    const j1 = Math.floor(y1 / l)
    if (i0 === i1 && j0 === j1) return this.blocos.get(i0 * 4096 + j0) ?? []
    const achados = new Set<T>()
    for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) for (const c of this.blocos.get(i * 4096 + j) ?? []) achados.add(c)
    return [...achados]
  }
}

/** O que cada meia casa da malha tem. */
export const LIVRE = 0
export const FORA = 1
export const RUA = 2
export const CASA = 3
export const BARRADO = 4
export const RESERVADO = 5

export interface Malha {
  readonly x0: number
  readonly y0: number
  readonly L: number
  readonly A: number
  readonly m: Uint8Array
}

/** Malha de meia casa: recusa barata antes da conta exata. Nasce toda `FORA`. */
export function novaMalha([x0, y0, x1, y1]: Caixa): Malha {
  const ox = Math.floor(x0)
  const oy = Math.floor(y0)
  const L = (Math.ceil(x1) - ox) * 2
  const A = (Math.ceil(y1) - oy) * 2
  return { x0: ox, y0: oy, L, A, m: new Uint8Array(L * A).fill(FORA) }
}

export function naMalha(M: Malha, x: number, y: number): number {
  const i = Math.floor((x - M.x0) * 2)
  const j = Math.floor((y - M.y0) * 2)
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? FORA : M.m[j * M.L + i]
}

/** Chama `f(índice)` em cada meia casa com o centro dentro do contorno. */
export function varrerContorno(M: Malha, p: readonly Ponto[], f: (q: number) => void): void {
  const cx = caixaDosPontos(p)
  const j0 = Math.max(0, Math.floor((cx[1] - M.y0) * 2))
  const j1 = Math.min(M.A - 1, Math.ceil((cx[3] - M.y0) * 2))
  for (let j = j0; j <= j1; j += 1) {
    const y = M.y0 + (j + 0.5) / 2
    const xs: number[] = []
    for (let i = 0, k = p.length - 1; i < p.length; k = i, i += 1) {
      if (p[i][1] > y !== p[k][1] > y) xs.push(p[k][0] + ((y - p[k][1]) * (p[i][0] - p[k][0])) / (p[i][1] - p[k][1]))
    }
    xs.sort((a, b) => a - b)
    for (let t = 0; t + 1 < xs.length; t += 2) {
      const ate = Math.min(M.L - 1, Math.ceil((xs[t + 1] - M.x0) * 2 - 0.5) - 1)
      for (let i = Math.max(0, Math.ceil((xs[t] - M.x0) * 2 - 0.5)); i <= ate; i += 1) f(j * M.L + i)
    }
  }
}

/** Chama `f(índice)` em cada meia casa a até `raio` da linha. */
export function varrerLinha(M: Malha, linha: readonly Ponto[], raio: number, f: (q: number) => void): void {
  for (let k = 1; k < linha.length; k += 1) {
    const [ax, ay] = linha[k - 1]
    const [bx, by] = linha[k]
    const cx = caixaDosPontos([linha[k - 1], linha[k]], raio)
    const j1 = Math.min(M.A - 1, Math.ceil((cx[3] - M.y0) * 2))
    const i1 = Math.min(M.L - 1, Math.ceil((cx[2] - M.x0) * 2))
    for (let j = Math.max(0, Math.floor((cx[1] - M.y0) * 2)); j <= j1; j += 1) {
      for (let i = Math.max(0, Math.floor((cx[0] - M.x0) * 2)); i <= i1; i += 1) {
        if (distanciaAoTrecho(M.x0 + (i + 0.5) / 2, M.y0 + (j + 0.5) / 2, ax, ay, bx, by) <= raio) f(j * M.L + i)
      }
    }
  }
}

export interface MedidaDaLinha {
  readonly total: number
  /** O ponto a `s` casas do começo. */
  readonly em: (s: number) => Ponto
  /** De onde até onde a linha pode estar na caixa, em casas do começo, na ordem dela. */
  readonly naCaixa: (caixa: Caixa) => readonly (readonly [de: number, ate: number])[]
}

export function medirLinha(linha: readonly Ponto[]): MedidaDaLinha {
  const acumulado = [0]
  for (let i = 1; i < linha.length; i += 1) acumulado.push(acumulado[i - 1] + comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1]))
  // A busca continua de onde parou: quem anda pela rua pede pontos quase em ordem.
  let i = 1
  return {
    total: acumulado[acumulado.length - 1],
    em: (s) => {
      if (acumulado[i - 1] > s) i = 1
      while (i < linha.length - 1 && acumulado[i] < s) i += 1
      const t = (s - acumulado[i - 1]) / (acumulado[i] - acumulado[i - 1] || 1)
      return [mistura(linha[i - 1][0], linha[i][0], t), mistura(linha[i - 1][1], linha[i][1], t)]
    },
    naCaixa: ([x0, y0, x1, y1]) => {
      const trechos: [number, number][] = []
      for (let k = 1; k < linha.length; k += 1) {
        const [ax, ay] = linha[k - 1]
        const [bx, by] = linha[k]
        if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue
        const ultimo = trechos[trechos.length - 1]
        if (ultimo !== undefined && ultimo[1] === acumulado[k - 1]) ultimo[1] = acumulado[k]
        else trechos.push([acumulado[k - 1], acumulado[k]])
      }
      return trechos
    },
  }
}

/** A menor distância do ponto à linha. */
export function distanciaDaLinha(linha: readonly Ponto[], x: number, y: number): number {
  let menor = Infinity
  for (let i = 1; i < linha.length; i += 1) menor = Math.min(menor, distanciaAoTrecho(x, y, linha[i - 1][0], linha[i - 1][1], linha[i][0], linha[i][1]))
  return menor
}
