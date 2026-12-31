/** O PARQUE GRANDE no meio da cidade: gramado, trilhas de terra, chafariz no cruzamento delas e copas em grupos. */
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, sorte } from '../contas.js'

const passosDaVolta = 28
const guardadas = new WeakMap()

const meioDo = (p) => {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  return [(x0 + x1) / 2, (y0 + y1) / 2]
}

/** Uma volta por dentro da beira e duas trilhas que se cruzam no meio: saem do contorno, nunca se gravam. */
export function trilhasDoParque({ p }) {
  let feitas = guardadas.get(p)
  if (feitas) return feitas
  const [x, y] = meioDo(p)
  const em = (t, r, desvia = 0) => {
    const f = ((t % 1) + 1) % 1 * p.length
    const [a, b] = [p[Math.floor(f)], p[(Math.floor(f) + 1) % p.length]]
    const [px, py] = [a[0] + (b[0] - a[0]) * (f % 1), a[1] + (b[1] - a[1]) * (f % 1)]
    return [x + (px - x) * r - (py - y) * desvia, y + (py - y) * r + (px - x) * desvia]
  }
  const q = sorte(71, Math.round(x), Math.round(y))
  const atravessa = (t) => [1, 0.62, 0.3, 0.1].map((r) => em(t, r, 0.16 * Math.sin(r * 3.1))).concat([0.1, 0.3, 0.62, 1].map((r) => em(t + 0.5, r, 0.16 * Math.sin(r * 3.1))))
  feitas = [Array.from({ length: passosDaVolta + 1 }, (_, k) => em(k / passosDaVolta, 0.66)), atravessa(q), atravessa(q + 0.25)]
  guardadas.set(p, feitas)
  return feitas
}

/** As copas do parque; o meio e as trilhas ficam livres. */
export function vidaDoParque(praca, { por, copa }) {
  const { p } = praca
  const [x, y] = meioDo(p)
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  const trilhas = trilhasDoParque(praca)
  por('chafariz', x, y)
  const passo = 3.3
  for (let j = 0; y0 + j * passo < y1; j += 1) {
    for (let i = 0; x0 + i * passo < x1; i += 1) {
      const s = (k) => sorte(72, Math.round(x0) + i, Math.round(y0) + j, k)
      const [px, py] = [x0 + (i + 0.5 + (s(0) - 0.5) * 0.8) * passo, y0 + (j + 0.5 + (s(1) - 0.5) * 0.8) * passo]
      // Em grupos, com clareiras no gramado.
      if (sorte(73, Math.floor((x0 + i * passo) / 9), Math.floor((y0 + j * passo) / 9)) < 0.3 || s(2) > 0.86) continue
      const raio = 1.1 + s(3) * 1.2
      if (comprimento(px - x, py - y) < 4.6 + raio || !dentroDoContorno(p, px, py)) continue
      const naBeira = p.some((a, k) => distanciaAoTrecho(px, py, a[0], a[1], p[(k + 1) % p.length][0], p[(k + 1) % p.length][1]) < raio + 1.4)
      if (naBeira || trilhas.some((t) => t.some((a, k) => k && distanciaAoTrecho(px, py, t[k - 1][0], t[k - 1][1], a[0], a[1]) < raio * 0.8 + 0.8))) continue
      copa(px, py, raio, s(4))
    }
  }
}
