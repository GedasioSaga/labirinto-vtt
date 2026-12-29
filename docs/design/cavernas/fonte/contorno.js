/**
 * O CONTORNO de um conjunto de células, em voltas fechadas e lisas. Serve à prévia do gesto e, na próxima fatia, a
 * quem precisar da beira da caverna como linha. Puro.
 */
import { CELULAS } from './caverna.js'

/** As voltas em torno das células em que `vale(i, j)`, dentro do retângulo de células. Pontos em quadrados. */
export function contornos(vale, [i0, j0, i1, j1]) {
  // Cada lado entre dentro e fora é um passo, sempre com o dentro à direita; os passos se emendam em voltas.
  const passos = new Map()
  const por = (a, b, c, d) => {
    const chave = `${a},${b}`
    if (passos.has(chave)) passos.get(chave).push([c, d])
    else passos.set(chave, [[c, d]])
  }
  for (let j = j0; j < j1; j += 1) {
    for (let i = i0; i < i1; i += 1) {
      if (!vale(i, j)) continue
      if (!vale(i, j - 1)) por(i, j, i + 1, j)
      if (!vale(i + 1, j)) por(i + 1, j, i + 1, j + 1)
      if (!vale(i, j + 1)) por(i + 1, j + 1, i, j + 1)
      if (!vale(i - 1, j)) por(i, j + 1, i, j)
    }
  }
  const voltas = []
  for (const [chave, saidas] of passos) {
    while (saidas.length) {
      const volta = [chave.split(',').map(Number)]
      let p = saidas.pop()
      while (p[0] !== volta[0][0] || p[1] !== volta[0][1]) {
        volta.push(p)
        p = passos.get(`${p[0]},${p[1]}`).pop()
      }
      voltas.push(alisar(alisar(volta)).map(([x, y]) => [x / CELULAS, y / CELULAS]))
    }
  }
  return voltas
}

/** Corta as quinas: cada lado vira dois pontos, a um quarto de cada ponta. */
function alisar(p) {
  return p.flatMap(([x, y], i) => {
    const [u, v] = p[(i + 1) % p.length]
    return [[x * 0.75 + u * 0.25, y * 0.75 + v * 0.25], [x * 0.25 + u * 0.75, y * 0.25 + v * 0.75]]
  })
}
