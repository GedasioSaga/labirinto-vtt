import type { RegionPoint } from '../../types/map'

/**
 * As perguntas de geometria que o relevo faz aos milhares: "o ponto está
 * dentro deste polígono?" (por faixas), a caixa dos pontos e as oito direções
 * em volta. Saiu de `lib/relevo.ts` na Fase 3 do plano, sem mudar
 * comportamento.
 */

export function pontoFinito(p: RegionPoint): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y)
}

export interface Caixa {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export function caixaDe(pontos: readonly RegionPoint[]): Caixa {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of pontos) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY }
}

/**
 * Polígono pronto para MUITAS perguntas "o ponto está dentro?". Os lados ficam
 * separados em faixas horizontais, e o raio do teste (para a direita, na
 * altura do ponto) só pode cruzar lados da faixa do ponto. O balde gera
 * polígonos de mais de mil vértices e a classificação das divisas faz milhares
 * de perguntas: sem as faixas, o mapa real de teste levava ~40 ms só nisto.
 */
export interface PoligonoDeConsulta {
  pontos: readonly RegionPoint[]
  caixa: Caixa
  alturaDaFaixa: number
  /** Para cada faixa, o índice `i` dos lados (de `pontos[i]` a `pontos[i + 1]`) que passam por ela. */
  faixas: number[][]
}

/** Lados por faixa, em média: poucos o bastante para o teste ser barato, sem faixa demais em polígono pequeno. */
const LADOS_POR_FAIXA = 8
const TETO_DE_FAIXAS = 512

export function prepararConsulta(pontos: readonly RegionPoint[]): PoligonoDeConsulta {
  const caixa = caixaDe(pontos)
  const total = Math.min(TETO_DE_FAIXAS, Math.max(1, Math.ceil(pontos.length / LADOS_POR_FAIXA)))
  const alturaDaFaixa = (caixa.maxY - caixa.minY) / total
  const consulta: PoligonoDeConsulta = { pontos, caixa, alturaDaFaixa, faixas: Array.from({ length: total }, () => []) }
  for (let i = 0; i < pontos.length; i += 1) {
    const a = pontos[i]
    const b = pontos[(i + 1) % pontos.length]
    // Lado deitado nunca cruza o raio horizontal (o teste exige um ponta de cada lado).
    if (a.y === b.y) continue
    const ate = faixaDe(consulta, Math.max(a.y, b.y))
    for (let f = faixaDe(consulta, Math.min(a.y, b.y)); f <= ate; f += 1) consulta.faixas[f].push(i)
  }
  return consulta
}

function faixaDe(c: PoligonoDeConsulta, y: number): number {
  if (!(c.alturaDaFaixa > 0)) return 0
  return Math.min(c.faixas.length - 1, Math.max(0, Math.floor((y - c.caixa.minY) / c.alturaDaFaixa)))
}

/** O mesmo teste de paridade de `isPointInPolygon`, só com os lados da faixa do ponto. */
export function contem(c: PoligonoDeConsulta, p: RegionPoint): boolean {
  const { caixa, pontos } = c
  if (p.x < caixa.minX || p.x > caixa.maxX || p.y < caixa.minY || p.y > caixa.maxY) return false
  let dentro = false
  for (const i of c.faixas[faixaDe(c, p.y)]) {
    const a = pontos[i]
    const b = pontos[(i + 1) % pontos.length]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

/** Oito direções (de 45 em 45 graus), em vetor unitário: a volta que a checagem do mar olha. */
export const DIRECOES_EM_VOLTA: readonly (readonly [number, number])[] = Array.from({ length: 8 }, (_, i): readonly [number, number] => {
  const t = (i / 8) * Math.PI * 2
  return [Math.cos(t), Math.sin(t)]
})
