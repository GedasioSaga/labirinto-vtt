/**
 * O CAMINHO CURVO (14/12/2026): por onde passa uma mangueira, um cano dobrado ou uma serpentina, dito por poucos pontos no
 * espaço. A curva passa por todos eles (Catmull-Rom) e sai em pedaços curtos, como o `doFeixe/canoFino.ts` pede. É dos
 * aparelhos de laboratório: o tanque de vidro, a cuba de composto e o destilador.
 */
import type { Ponto3 } from '../doCorpoEmPe/corpo'

/** A curva que passa por `pontos`, com `passos` pedaços entre um ponto e o seguinte. */
export function curvaPelos(pontos: readonly Ponto3[], passos: number): Ponto3[] {
  const em = (i: number): Ponto3 => pontos[Math.min(pontos.length - 1, Math.max(0, i))]
  const saida: Ponto3[] = [pontos[0]]
  for (let i = 0; i + 1 < pontos.length; i += 1) {
    const [a, b, c, d] = [em(i - 1), em(i), em(i + 1), em(i + 2)]
    for (let j = 1; j <= passos; j += 1) {
      const t = j / passos
      const no = (n: 0 | 1 | 2): number => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)
      saida.push([no(0), no(1), no(2)])
    }
  }
  return saida
}
