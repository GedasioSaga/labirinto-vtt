/**
 * O RUÍDO DA CAVERNA e as contas de linha que a cidade não tem. O ruído é preso ao lugar: o mesmo ponto dá o mesmo valor
 * para o gesto, a beira e o pintor, no mestre e na jogadora. Puro.
 */
import { comprimento, sorte, type Caixa, type Ponto } from '../cidade/contas'

/** Período de 256: num mapa ele nunca chega a se repetir à vista. */
export const TABELA = Float32Array.from({ length: 65536 }, (_, i) => sorte(11, i) - 0.5)

/** Ruído de valor, de -0,5 a 0,5. */
export function ruido(x: number, y: number): number {
  const xf = Math.floor(x)
  const yf = Math.floor(y)
  let fx = x - xf
  let fy = y - yf
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  const x0 = xf & 255
  const x1 = (xf + 1) & 255
  const y0 = (yf & 255) << 8
  const y1 = ((yf + 1) & 255) << 8
  const a = TABELA[y0 + x0]
  const c = TABELA[y1 + x0]
  const cima = a + (TABELA[y0 + x1] - a) * fx
  return cima + (c + (TABELA[y1 + x1] - c) * fx - cima) * fy
}

/** O tremor da beira da rocha, em quadrados. Preso ao lugar, e não ao sorteio: "Sorteio novo" muda as dobras, nunca onde se pisa. */
export const tremor = (x: number, y: number): number => ruido(x * 0.4 + 17, y * 0.4) * 0.95 + ruido(x * 1.1 + 31, y * 1.1 + 5) * 0.5 + ruido(x * 2.6 + 3, y * 2.6 + 13) * 0.24

/** Até onde a beira anda para o lado do chão e para dentro da rocha, em quadrados. Para dentro é menos: a parede de meio quadrado continua parede, mesmo em diagonal. */
export const BEIRA_PARA_FORA = 0.3
export const BEIRA_PARA_DENTRO = 0.15

export const alargar = ([x0, y0, x1, y1]: Caixa, f: number): Caixa => [x0 - f, y0 - f, x1 + f, y1 + f]
export const juntar = (a: Caixa | null, b: Caixa | null): Caixa | null => (a === null ? b : b === null ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])])

/** Linha amostrada a cada ~`passo`, reta entre os pontos. */
export function amostrar(p: readonly Ponto[], passo = 1): Ponto[] {
  const o: Ponto[] = [p[0]]
  for (let i = 1; i < p.length; i += 1) {
    const [ax, ay] = p[i - 1]
    const [bx, by] = p[i]
    const n = Math.max(1, Math.round(comprimento(bx - ax, by - ay) / passo))
    for (let k = 1; k <= n; k += 1) o.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n])
  }
  return o
}

/** Curva suave por todos os pontos. A tangente leva em conta o tamanho de cada trecho: no traço à mão, a curva comum dá laço. */
export function curva(p: readonly Ponto[], passo = 1.5): Ponto[] {
  if (p.length < 3) return amostrar(p, passo)
  const n = p.length
  const d: number[] = []
  for (let i = 1; i < n; i += 1) d.push(comprimento(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) || 1e-6)
  const tangente = (i: number): Ponto => {
    if (i === 0) return [(p[1][0] - p[0][0]) / d[0], (p[1][1] - p[0][1]) / d[0]]
    if (i === n - 1) return [(p[n - 1][0] - p[n - 2][0]) / d[n - 2], (p[n - 1][1] - p[n - 2][1]) / d[n - 2]]
    const da = d[i - 1]
    const dd = d[i]
    const eixo = (k: 0 | 1): number => (((p[i][k] - p[i - 1][k]) / da) * dd + ((p[i + 1][k] - p[i][k]) / dd) * da) / (da + dd)
    return [eixo(0), eixo(1)]
  }
  const t = p.map((_, i) => tangente(i))
  const o: Ponto[] = []
  for (let i = 0; i < n - 1; i += 1) {
    const quantos = Math.max(1, Math.round(d[i] / passo))
    for (let k = 0; k < quantos; k += 1) {
      const u = k / quantos
      const u2 = u * u
      const u3 = u2 * u
      const h = [2 * u3 - 3 * u2 + 1, (u3 - 2 * u2 + u) * d[i], -2 * u3 + 3 * u2, (u3 - u2) * d[i]]
      const eixo = (e: 0 | 1): number => h[0] * p[i][e] + h[1] * t[i][e] + h[2] * p[i + 1][e] + h[3] * t[i + 1][e]
      o.push([eixo(0), eixo(1)])
    }
  }
  o.push(p[n - 1])
  return o
}

export function tamanhoDaLinha(linha: readonly Ponto[]): number {
  let total = 0
  for (let i = 1; i < linha.length; i += 1) total += comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1])
  return total
}
