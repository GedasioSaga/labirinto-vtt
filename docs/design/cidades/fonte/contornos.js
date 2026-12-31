/** Distância e casca de contornos: o que o pintor da cidade usa em telhado, praça e sombra. */
import { distanciaAoTrecho } from './contas.js'

/** Distância até a beira de um contorno convexo no sentido horário da tela: positiva dentro. */
export function distanciaAoConvexo(P, x, y) {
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

export function distanciaAoContorno(P, x, y) {
  let menor = Infinity
  let dentro = false
  for (let i = 0, j = P.length - 1; i < P.length; j = i, i += 1) {
    menor = Math.min(menor, distanciaAoTrecho(x, y, P[j][0], P[j][1], P[i][0], P[i][1]))
    if (P[i][1] > y !== P[j][1] > y && x < P[j][0] + ((y - P[j][1]) * (P[i][0] - P[j][0])) / (P[i][1] - P[j][1])) dentro = !dentro
  }
  return dentro ? menor : -menor
}

export function cascoConvexo(pontos) {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const vira = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const metade = (lista) => {
    const h = []
    for (const v of lista) {
      while (h.length > 1 && vira(h[h.length - 2], h[h.length - 1], v) <= 1e-9) h.pop()
      h.push(v)
    }
    h.pop()
    return h
  }
  return [...metade(p), ...metade([...p].reverse())]
}
