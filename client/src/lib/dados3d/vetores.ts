/**
 * DADOS 3D, a matemática: vetores de 3 números e quatérnios [w, x, y, z]. Porte direto do protótipo aprovado
 * (docs/design/dado-de-teste/dados-3d.html:1073-1126). Puro: sem DOM, sem canvas, sem acaso.
 */

export type Vetor = [number, number, number]
export type Quaternio = [number, number, number, number]

export const somar = (a: Vetor, b: Vetor): Vetor => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const subtrair = (a: Vetor, b: Vetor): Vetor => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const escalar = (a: Vetor, k: number): Vetor => [a[0] * k, a[1] * k, a[2] * k]
export const ponto = (a: Vetor, b: Vetor): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cruz = (a: Vetor, b: Vetor): Vetor => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const comprimento = (a: Vetor): number => Math.hypot(a[0], a[1], a[2])
export const normalizar = (a: Vetor): Vetor => escalar(a, 1 / comprimento(a))
export const media = (pontos: readonly Vetor[]): Vetor => escalar(pontos.reduce<Vetor>((s, p) => somar(s, p), [0, 0, 0]), 1 / pontos.length)
/** A direção de `de` para `para`, com comprimento 1. */
export const rumo = (de: Vetor, para: Vetor): Vetor => normalizar(subtrair(para, de))

/** O giro nenhum. */
export const Q_ID: Quaternio = [1, 0, 0, 0]

export function qEixo(eixo: Vetor, angulo: number): Quaternio {
  const s = Math.sin(angulo / 2)
  return [Math.cos(angulo / 2), eixo[0] * s, eixo[1] * s, eixo[2] * s]
}

export function qMul(a: Quaternio, b: Quaternio): Quaternio {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ]
}

export const qConj = (q: Quaternio): Quaternio => [q[0], -q[1], -q[2], -q[3]]

export function qNorm(q: Quaternio): Quaternio {
  const l = Math.hypot(q[0], q[1], q[2], q[3])
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
}

/** O ponto `p` girado por `q`. */
export function girar(q: Quaternio, p: Vetor): Vetor {
  const [w, x, y, z] = q
  const tx = 2 * (y * p[2] - z * p[1])
  const ty = 2 * (z * p[0] - x * p[2])
  const tz = 2 * (x * p[1] - y * p[0])
  return [p[0] + w * tx + (y * tz - z * ty), p[1] + w * ty + (z * tx - x * tz), p[2] + w * tz + (x * ty - y * tx)]
}

/** O menor giro que leva a direção `a` à direção `b` (as duas com comprimento 1). */
export function qDe(a: Vetor, b: Vetor): Quaternio {
  const d = ponto(a, b)
  if (d < -0.999999) {
    let eixo = cruz([1, 0, 0], a)
    if (comprimento(eixo) < 1e-6) eixo = cruz([0, 1, 0], a)
    return qEixo(normalizar(eixo), Math.PI)
  }
  const c = cruz(a, b)
  return qNorm([1 + d, c[0], c[1], c[2]])
}

/** O caminho mais curto entre dois giros; `t` de 0 a 1. */
export function qSlerp(a: Quaternio, b: Quaternio, t: number): Quaternio {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  let bb = b
  if (d < 0) {
    bb = [-b[0], -b[1], -b[2], -b[3]]
    d = -d
  }
  if (d > 0.9995) return qNorm([a[0] + (bb[0] - a[0]) * t, a[1] + (bb[1] - a[1]) * t, a[2] + (bb[2] - a[2]) * t, a[3] + (bb[3] - a[3]) * t])
  const th = Math.acos(d)
  const s = Math.sin(th)
  const ka = Math.sin((1 - t) * th) / s
  const kb = Math.sin(t * th) / s
  return [a[0] * ka + bb[0] * kb, a[1] * ka + bb[1] * kb, a[2] * ka + bb[2] * kb, a[3] * ka + bb[3] * kb]
}

/** O ângulo entre dois giros, em graus. */
export const qAngulo = (a: Quaternio, b: Quaternio): number =>
  (2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180) / Math.PI
