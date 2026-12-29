/**
 * A MONTANHA e o PENHASCO em degraus: que altura cada um soma a cada meio quadrado do mapa. Cada andar da montanha é um
 * contorno torto, recuado o bastante para caber a face e ainda sobrar chão, e puxado para o norte: a frente (o sul)
 * fica mais larga e é ela que a vista inclinada mostra.
 */
import { caixaDosPontos, comprimento, dentroDoContorno, entre, sorte } from './contas.js'

export const BEIRAS = ['rochosa', 'aPique', 'emDegraus']
const FACE_MAXIMA = 4.2

/** Quantos quadrados de chão a face de uma queda ocupa. É ela, larga, que dá a altura vista de cima. */
export function larguraDaFace(queda, beira = 0) {
  if (beira === 1) return Math.min(FACE_MAXIMA, 0.3 + 0.1 * queda)
  if (beira === 2) return Math.min(FACE_MAXIMA, 1 + 0.4 * queda)
  return entre(0.7 + 0.42 * queda, 0.9, FACE_MAXIMA)
}

/** Chão que sobra em cada andar além da face do andar de cima. */
const SOBRA_DO_ANDAR = 3
const RAIO_DO_TOPO = 3

/** Os degraus de cada andar: `[altura acima do chão da montanha]`, do pé ao topo. */
export function alturasDosAndares({ altura, andares }) {
  const n = entre(Math.round(andares), 1, Math.round(altura))
  return Array.from({ length: n }, (_, i) => Math.round((altura * (i + 1)) / n))
}

/** Raio da montanha para o rumo `a`: cinco ondas sorteadas. `andar` muda um pouco a volta de cada um. */
function volta(semente, andar, irregular, a) {
  let r = 1
  for (let k = 2; k <= 7; k += 1) {
    const fase = sorte(semente, k, 1) * Math.PI * 2 + (sorte(semente, k, 2, andar) - 0.5) * 0.9
    r += Math.cos(a * k + fase) * irregular * (0.3 / (k * 0.55)) * (0.5 + sorte(semente, k, 3))
  }
  return r
}

/** Distância (em quadrados) de cada célula de dentro até a de fora mais perto; 0 fora. */
function paraDentro(dentro, L, A) {
  const d = new Float32Array(L * A)
  for (let q = 0; q < d.length; q += 1) d[q] = dentro[q] ? 1e3 : 0
  const passa = (q, v, custo) => { if (d[v] + custo < d[q]) d[q] = d[v] + custo }
  for (let j = 1; j < A - 1; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passa(q, q - 1, 0.5); passa(q, q - L, 0.5); passa(q, q - L - 1, 0.707); passa(q, q - L + 1, 0.707) }
  for (let j = A - 2; j > 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passa(q, q + 1, 0.5); passa(q, q + L, 0.5); passa(q, q + L + 1, 0.707); passa(q, q + L - 1, 0.707) }
  return d
}

const guardados = new WeakMap()

/**
 * `{ i0, j0, L, A, degrau, coube, meios }`: a altura que a forma soma em cada meio quadrado (0 = fora), quantos andares
 * couberam e o meio e o raio de cada andar (é por onde as escadas sobem). A forma é imutável: a conta é feita uma vez.
 */
export function degrausDaMontanha(m) {
  const pronto = guardados.get(m)
  if (pronto) return pronto
  const alturas = alturasDosAndares(m)
  const alcance = m.raio * 1.9 + 2
  const i0 = Math.floor((m.x - alcance) * 2)
  const j0 = Math.floor((m.y - alcance) * 2)
  const L = Math.ceil(alcance * 4) + 2
  const A = L
  const degrau = new Uint8Array(L * A)
  const meios = []
  let antes = null
  let coube = 0
  let [cy, raio] = [m.y, m.raio]
  for (let n = 0; n < alturas.length; n += 1) {
    const queda = alturas[n] - (n ? alturas[n - 1] : 0)
    const recuo = n ? larguraDaFace(queda, BEIRAS.indexOf(m.beira)) + SOBRA_DO_ANDAR : 0
    if (n) {
      // O que sobra da largura é repartido entre os andares; o meio sobe para o norte: na frente fica o
      // patamar largo e a parede alta que se veem na vista inclinada.
      const livre = Math.max(0, m.raio - RAIO_DO_TOPO - recuo * (alturas.length - 1)) * 0.3
      const passo = recuo + livre / Math.max(1, alturas.length - 1)
      raio -= passo
      cy -= Math.min(3.4, passo * 0.42)
    }
    if (raio < RAIO_DO_TOPO * 0.75 && n) break
    const dentro = new Uint8Array(L * A)
    let quantas = 0
    for (let j = 1; j < A - 1; j += 1) {
      for (let i = 1; i < L - 1; i += 1) {
        const q = j * L + i
        if (n && antes[q] < recuo) continue
        const x = (i0 + i + 0.5) / 2 - m.x
        const y = ((j0 + j + 0.5) / 2 - cy) * 1.12
        const d = comprimento(x, y)
        if (d < raio * 1.9 && d < raio * volta(m.semente, n, m.irregular, Math.atan2(y, x))) {
          dentro[q] = 1
          quantas += 1
        }
      }
    }
    if (quantas < 40) break
    for (let q = 0; q < dentro.length; q += 1) if (dentro[q]) degrau[q] = alturas[n]
    antes = paraDentro(dentro, L, A)
    meios.push({ x: m.x, y: cy, raio, altura: alturas[n], baixo: n ? alturas[n - 1] : 0 })
    coube += 1
  }
  const r = { i0, j0, L, A, degrau, coube, meios }
  guardados.set(m, r)
  return r
}

/** O contorno da área alta de um penhasco: a beira puxada e, do lado alto, a volta de trás arredondada. */
export function contornoDoPenhasco(p) {
  const { linha, lado, fundo } = p
  const n = linha.length
  const tras = linha.map((ponto, i) => {
    const a = linha[Math.max(0, i - 1)]
    const b = linha[Math.min(n - 1, i + 1)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    // Nas pontas a área fecha arredondada, senão o fim do penhasco sai cortado a régua.
    const t = n > 1 ? Math.sin((entre(Math.min(i, n - 1 - i) / Math.max(1, (n - 1) * 0.28), 0, 1) * Math.PI) / 2) : 1
    const d = fundo * (0.45 + 0.55 * t)
    return [ponto[0] + ((b[1] - a[1]) / l) * d * lado, ponto[1] - ((b[0] - a[0]) / l) * d * lado]
  })
  return [...linha, ...tras.reverse()]
}

export function degrausDoPenhasco(p) {
  const pronto = guardados.get(p)
  if (pronto) return pronto
  const contorno = contornoDoPenhasco(p)
  const [x0, y0, x1, y1] = caixaDosPontos(contorno, 1)
  const i0 = Math.floor(x0 * 2)
  const j0 = Math.floor(y0 * 2)
  const L = Math.ceil(x1 * 2) - i0
  const A = Math.ceil(y1 * 2) - j0
  const degrau = new Uint8Array(L * A)
  for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) if (dentroDoContorno(contorno, (i0 + i + 0.5) / 2, (j0 + j + 0.5) / 2)) degrau[j * L + i] = p.altura
  const r = { i0, j0, L, A, degrau }
  guardados.set(p, r)
  return r
}
