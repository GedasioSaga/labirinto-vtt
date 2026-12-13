/**
 * FAIXAS DO POLÍGONO (0.6.39): a resposta tem de ser a MESMA da conta que lê o
 * polígono inteiro. É ela que decide o que sai do mapa do mestre para o
 * jogador; um ponto trocado mostra o que estava escondido.
 *
 * A conta de antes está congelada aqui (não importada), para uma mudança nela
 * não mudar a régua junto. O custo é contado em leituras de vértice, não em ms.
 */
import { describe, expect, it } from 'vitest'
import type { RegionPoint } from '../types/map'
import { cacheDoRecorte } from './cacheDoRecorte'
import { cruzamentosNaLinha, dentroDoAnel, dentroOuNaBorda, naBordaDoPoligono } from './faixasDoPoligono'

// ---------------------------------------------------------------------------
// A conta de 13/12/2026, congelada.

function dentroDeAntes(p: RegionPoint, anel: readonly RegionPoint[]): boolean {
  let dentro = false
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i, i += 1) {
    const a = anel[j]
    const b = anel[i]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

function distanciaDeAntes(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

const naBordaDeAntes = (p: RegionPoint, pol: readonly RegionPoint[], tol: number): boolean =>
  pol.some((a, i) => distanciaDeAntes(p, a, pol[(i + 1) % pol.length]) <= tol)

function inclusivoDeAntes(p: RegionPoint, pol: readonly RegionPoint[], tol: number): boolean {
  if (pol.length < 3) return false
  if (naBordaDeAntes(p, pol, tol)) return true
  let dentro = false
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i, i += 1) {
    const a = pol[i]
    const b = pol[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

function cruzamentosDeAntes(anel: readonly RegionPoint[], y: number): number[] {
  const xs: number[] = []
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i, i += 1) {
    const a = anel[j]
    const b = anel[i]
    if (a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y))
  }
  return xs
}

// ---------------------------------------------------------------------------
// Os polígonos, com semente fixa.

/** mulberry32: a mesma semente dá sempre a mesma sequência. */
function sorteio(semente: number): () => number {
  let s = semente
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const P = (x: number, y: number): RegionPoint => ({ x, y })

/** A volta de `n` vértices com o raio sorteado até `quebra` para dentro. */
const volta = (n: number, cx: number, cy: number, raio: number, quebra: number, sorte: () => number): RegionPoint[] =>
  Array.from({ length: n }, (_, i) => {
    const r = raio * (1 - quebra + quebra * sorte())
    return P(cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r)
  })

/** Côncava em quase todo vértice. */
const estrela = (n: number, cx: number, cy: number, raio: number, sorte: () => number): RegionPoint[] => volta(n, cx, cy, raio, 0.65, sorte)

/** Escada de casas inteiras: só aresta horizontal e vertical, com vértices na mesma altura dos pontos de prova. */
function escada(degraus: number): RegionPoint[] {
  const pts = [P(0, 0)]
  for (let i = 0; i < degraus; i += 1) pts.push(P((i + 1) * 40, i * 40), P((i + 1) * 40, (i + 1) * 40))
  return [...pts, P(0, degraus * 40)]
}

/** A sala com um furo num anel só: vai até o furo, dá a volta nele ao contrário e volta pelo mesmo caminho. */
function comFuro(sorte: () => number): RegionPoint[] {
  const fora = estrela(40, 500, 500, 400, () => 1)
  const furo = estrela(30, 500, 500, 160, sorte).reverse()
  return [...fora, fora[0], ...furo, furo[0], fora[0]]
}

const sorte = sorteio(20261213)
const POLIGONOS: Record<string, RegionPoint[]> = {
  'convexo de 60 lados': estrela(60, 300, 300, 250, () => 1),
  'estrela côncava de 400 pontas': estrela(400, 900, 400, 700, sorte),
  'escada de arestas retas': escada(30),
  'anel que se cruza': Array.from({ length: 120 }, () => P(sorte() * 800, sorte() * 600)),
  'anel repetido (duas voltas)': (() => {
    const uma = estrela(50, 400, 400, 300, sorte)
    return [...uma, ...uma]
  })(),
  'vértices repetidos em seguida': estrela(40, 400, 400, 300, sorte).flatMap((p) => [p, p, { ...p }]),
  'furo no mesmo anel': comFuro(sorte),
  'arestas altas com serrilha': Array.from({ length: 200 }, (_, i) => P(i * 5, i % 2 === 0 ? 0 : 3000 + sorte())),
  'fita de altura zero': Array.from({ length: 40 }, (_, i) => P(i * 10, 70)),
  'coordenada negativa e quebrada': estrela(90, -1234.567, -987.654, 333.333, sorte),
  'coordenada enorme': estrela(40, 3e9, 3e9, 5000, sorte),
  'vértice que não é número': [...estrela(40, 400, 400, 300, sorte), P(Number.NaN, 10), P(20, Number.POSITIVE_INFINITY)],
  'poucos vértices': estrela(5, 400, 400, 300, sorte),
  'dois pontos': [P(0, 0), P(100, 100)],
  vazio: [],
}

/** Sorteados na caixa, em cima de vértice e de aresta, a um fio da borda e da folga, e nas alturas dos vértices. */
function provasDe(pol: readonly RegionPoint[]): RegionPoint[] {
  const provas = [P(0, 0), P(Number.NaN, 5), P(5, Number.NaN), P(Number.POSITIVE_INFINITY, 5), P(5, Number.NEGATIVE_INFINITY)]
  const xs = pol.map((p) => p.x).filter(Number.isFinite)
  const ys = pol.map((p) => p.y).filter(Number.isFinite)
  if (xs.length === 0) return provas
  const [x0, x1, y0, y1] = [Math.min(...xs) - 20, Math.max(...xs) + 20, Math.min(...ys) - 20, Math.max(...ys) + 20]
  for (let i = 0; i < 500; i += 1) provas.push(P(x0 + sorte() * (x1 - x0), y0 + sorte() * (y1 - y0)))
  pol.forEach((a, i) => {
    const b = pol[(i + 1) % pol.length]
    const t = sorte()
    const na = P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)
    provas.push({ ...a }, na, P(x0 + sorte() * (x1 - x0), a.y))
    for (const d of [0.5, 0.5 + 1e-10, 2, 2.0000001, 1e-9]) provas.push(P(na.x, na.y + d), P(na.x, na.y - d), P(na.x - d, na.y), P(a.x + d, a.y))
  })
  return provas
}

const FOLGAS = [0.5, 2, 1.25, 0, -1, 3, Number.NaN]

describe('faixas do polígono: a mesma resposta da conta inteira', () => {
  for (const [nome, pol] of Object.entries(POLIGONOS)) {
    it(nome, () => {
      const provas = provasDe(pol)
      const trocadas: string[] = []
      for (const p of provas) {
        if (dentroDoAnel(p, pol) !== dentroDeAntes(p, pol)) trocadas.push(`dentro ${p.x},${p.y}`)
        for (const tol of FOLGAS) {
          if (naBordaDoPoligono(p, pol, tol) !== naBordaDeAntes(p, pol, tol)) trocadas.push(`borda(${tol}) ${p.x},${p.y}`)
          if (dentroOuNaBorda(p, pol, tol) !== inclusivoDeAntes(p, pol, tol)) trocadas.push(`inclusivo(${tol}) ${p.x},${p.y}`)
        }
        const xs: number[] = []
        cruzamentosNaLinha(pol, p.y, xs)
        // Bit a bit, e na mesma ordem: o trecho marcado no explorado sai destes números.
        if (!Object.is(JSON.stringify(xs), JSON.stringify(cruzamentosDeAntes(pol, p.y)))) trocadas.push(`linha ${p.y}`)
      }
      expect(trocadas).toEqual([])
    })
  }

  it('a lista editada é lista nova: a faixa da lista velha não responde por ela', () => {
    const velha = estrela(60, 300, 300, 250, () => 1)
    expect(dentroDoAnel(P(300, 300), velha)).toBe(true)
    const nova = velha.map((p) => P(p.x + 1000, p.y))
    expect(dentroDoAnel(P(300, 300), nova)).toBe(false)
    expect(dentroDoAnel(P(1300, 300), nova)).toBe(true)
  })
})

describe('faixas do polígono: o custo não cresce com o polígono', () => {
  /** O mesmo polígono, com cada leitura de altura de vértice contada. */
  function contado(pol: readonly RegionPoint[]): { pol: RegionPoint[]; leituras: () => number } {
    let n = 0
    const espiado = pol.map((p) => ({
      x: p.x,
      get y() {
        n += 1
        return p.y
      },
    }))
    return { pol: espiado, leituras: () => n }
  }

  it('2 mil perguntas a um anel de 3 mil vértices leem menos de 5% do que a conta inteira lê', () => {
    // Como um anel de visão: milhares de vértices, arestas curtas.
    const anel = volta(3000, 2000, 2000, 1800, 0.03, sorteio(7))
    const provas = Array.from({ length: 2000 }, () => P(sorte() * 4000, sorte() * 4000))
    const medir = (ligado: boolean): number => {
      const { pol, leituras } = contado(anel)
      cacheDoRecorte.ligado = ligado
      try {
        for (const p of provas) {
          dentroDoAnel(p, pol)
          dentroOuNaBorda(p, pol)
        }
      } finally {
        cacheDoRecorte.ligado = true
      }
      return leituras()
    }
    const inteira = medir(false)
    const porFaixa = medir(true)
    expect(inteira).toBeGreaterThan(2000 * 3000)
    expect(porFaixa / inteira).toBeLessThan(0.05)
  })
})
