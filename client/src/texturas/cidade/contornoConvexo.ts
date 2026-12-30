/** CONTORNO CONVEXO: a sombra varrida na direção do sol e a distância até a beira. Puro. */
import type { Ponto } from '../../regras/cidade/contas'
import { DIRECAO_DA_SOMBRA } from '../../lib/sombra'

/** O contorno e ele mesmo levado `quanto` casas na direção da sombra, num só. */
export const varrer = (P: readonly Ponto[], quanto: number): Ponto[] => (quanto === 0 ? cascoConvexo(P) : cascoConvexo([...P, ...P.map(([x, y]): Ponto => [x + DIRECAO_DA_SOMBRA.x * quanto, y + DIRECAO_DA_SOMBRA.y * quanto])]))

/** Distância até a beira de um contorno convexo no sentido horário da tela: positiva dentro. */
export function distanciaAoConvexo(P: readonly Ponto[], x: number, y: number): number {
  let menor = Infinity
  for (let i = 0; i < P.length; i += 1) {
    const a = P[i]
    const b = P[(i + 1) % P.length]
    const ex = b[0] - a[0]
    const ey = b[1] - a[1]
    const d = (ex * (y - a[1]) - ey * (x - a[0])) / Math.sqrt(ex * ex + ey * ey)
    if (d < menor) menor = d
  }
  return menor
}

function cascoConvexo(pontos: readonly Ponto[]): Ponto[] {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const vira = (o: Ponto, a: Ponto, b: Ponto): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const metade = (lista: readonly Ponto[]): Ponto[] => {
    const h: Ponto[] = []
    for (const v of lista) {
      while (h.length > 1 && vira(h[h.length - 2], h[h.length - 1], v) <= 1e-9) h.pop()
      h.push(v)
    }
    h.pop()
    return h
  }
  return [...metade(p), ...metade([...p].reverse())]
}
