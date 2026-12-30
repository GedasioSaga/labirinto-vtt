/** A linha amostrada, a curva suave que passa por todos os pontos e o ruído que tira a cara de régua da margem (P46). Pura. */
import { comprimento, mistura, sorte, type Ponto } from '../contas'

/** Linha amostrada a cada ~`passo`, reta entre os pontos. */
export function amostrar(p: readonly Ponto[], passo = 1): Ponto[] {
  const saida: Ponto[] = [p[0]]
  for (let i = 1; i < p.length; i += 1) {
    const [ax, ay] = p[i - 1]
    const [bx, by] = p[i]
    const n = Math.max(1, Math.round(comprimento(bx - ax, by - ay) / passo))
    for (let k = 1; k <= n; k += 1) saida.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n])
  }
  return saida
}

/**
 * Curva suave que passa por todos os pontos. A tangente leva em conta o tamanho de cada trecho: com pontos desiguais (traço à
 * mão) a curva comum dá laço.
 */
export function curva(p: readonly Ponto[], passo = 1.5): Ponto[] {
  if (p.length < 3) return amostrar(p, passo)
  const n = p.length
  const fecha = p[0][0] === p[n - 1][0] && p[0][1] === p[n - 1][1]
  const d: number[] = []
  for (let i = 1; i < n; i += 1) d.push(comprimento(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) || 1e-6)
  const tangente = (i: number): Ponto => {
    const antes = i > 0 ? i - 1 : fecha ? n - 2 : -1
    const depois = i < n - 1 ? i : fecha ? 0 : -1
    if (antes < 0) return [(p[1][0] - p[0][0]) / d[0], (p[1][1] - p[0][1]) / d[0]]
    if (depois < 0) return [(p[n - 1][0] - p[n - 2][0]) / d[n - 2], (p[n - 1][1] - p[n - 2][1]) / d[n - 2]]
    const da = d[antes]
    const dd = d[depois]
    const noEixo = (k: 0 | 1): number => (((p[antes + 1][k] - p[antes][k]) / da) * dd + ((p[depois + 1][k] - p[depois][k]) / dd) * da) / (da + dd)
    return [noEixo(0), noEixo(1)]
  }
  const t = p.map((_, i) => tangente(i))
  const saida: Ponto[] = []
  for (let i = 0; i < n - 1; i += 1) {
    const quantos = Math.max(1, Math.round(d[i] / passo))
    for (let k = 0; k < quantos; k += 1) {
      const u = k / quantos
      const u2 = u * u
      const u3 = u2 * u
      const h = [2 * u3 - 3 * u2 + 1, (u3 - 2 * u2 + u) * d[i], -2 * u3 + 3 * u2, (u3 - u2) * d[i]]
      const noEixo = (e: 0 | 1): number => h[0] * p[i][e] + h[1] * t[i][e] + h[2] * p[i + 1][e] + h[3] * t[i + 1][e]
      saida.push([noEixo(0), noEixo(1)])
    }
  }
  saida.push(p[n - 1])
  return saida
}

const TABELA = new Float32Array(65536)
for (let i = 0; i < 65536; i += 1) TABELA[i] = sorte(11, i) - 0.5

/** Ruído de valor em tabela, de -0,5 a 0,5, com período de 256. */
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
  return mistura(a + (TABELA[y0 + x1] - a) * fx, c + (TABELA[y1 + x1] - c) * fx, fy)
}
