/**
 * Os contornos lembrados (`Exploration.rings`): como um anel de visão vira memória, quando ele não é guardado e quando um cobre o
 * outro. Saiu de `lib/exploration.ts` em 01/01/2027.
 */
import { anelNaBorda } from '../../regras/bordaDoMapa'
import type { RegionPoint } from '../../types/map'
import { dentroDoAnel } from '../faixasDoPoligono'
import { simplifyRing } from '../refineFloor'
import { boxOf, MAX_MEMORY_VERTICES, MEMORY_QUANTUM, type Exploration, type MemoryRing } from './formaDaMemoria'
import { ringTouchesRect, type ZoneBox } from './geometria'

/** Desvio máximo da simplificação do contorno lembrado, em px de mundo. */
const MEMORY_SIMPLIFY_TOLERANCE = 0.5
/**
 * Coordenada máxima em px de mundo do campo `ringsFar`: a origem do anel vai
 * como inteiro de meio pixel de 32 bits. Nenhum mapa chega perto; o teto só
 * barra coordenada absurda.
 */
const MEMORY_FAR_COORD_LIMIT = 1_000_000_000
/**
 * Maior largura (e altura) de um anel do campo `ringsFar`, em px de mundo: os
 * vértices vão como deslocamento de meio pixel de 16 bits SEM sinal a partir
 * do canto da caixa do anel (0..65535 meios pixels). Anel de visão maior que
 * isso não é guardado — fica só o bitset, como antes.
 */
const MEMORY_FAR_SPAN_LIMIT = 32_767

/**
 * O MAPA ACABA NA BORDA (`regras/bordaDoMapa.ts`): o contorno lembrado para nela, também quando o mapa diminui. Muda `exp`.
 */
export function apararNaBorda(exp: Exploration, largura = exp.cols * exp.cell, altura = exp.rows * exp.cell): void {
  const cabe = (r: MemoryRing): boolean => r.minX >= 0 && r.minY >= 0 && r.maxX <= largura && r.maxY <= altura
  if (!exp.rings.every(cabe)) exp.rings = exp.rings.flatMap((r) => (cabe(r) ? r : (memoryRingOf(anelNaBorda({ largura, altura }, r.points)) ?? [])))
  exp.ringVertices = exp.rings.reduce((total, r) => total + r.points.length, 0)
}

/** O anel cabe no campo `ringsFar`: origem no Int32 e caixa no deslocamento de 16 bits. */
function fitsFarField(box: { minX: number; minY: number; maxX: number; maxY: number }): boolean {
  if (Math.max(Math.abs(box.minX), Math.abs(box.maxX), Math.abs(box.minY), Math.abs(box.maxY)) > MEMORY_FAR_COORD_LIMIT) return false
  return box.maxX - box.minX <= MEMORY_FAR_SPAN_LIMIT && box.maxY - box.minY <= MEMORY_FAR_SPAN_LIMIT
}

/**
 * Anel simplificado e encaixado na malha de meio pixel, sem vértice repetido e
 * sem repetir o primeiro ponto no fim. Devolve `null` quando sobra menos de um
 * triângulo ou quando o anel não cabe em nenhum dos dois campos do fio.
 */
function memoryRingOf(ring: readonly RegionPoint[]): MemoryRing | null {
  if (ring.length < 3) return null
  const box = boxOf(ring)
  if (box === null || !fitsFarField(box)) return null
  const simplified = simplifyRing(ring.map((p) => ({ x: p.x, y: p.y })), MEMORY_SIMPLIFY_TOLERANCE)
  const points: RegionPoint[] = []
  for (const p of simplified) {
    const q = { x: Math.round(p.x / MEMORY_QUANTUM) * MEMORY_QUANTUM, y: Math.round(p.y / MEMORY_QUANTUM) * MEMORY_QUANTUM }
    const last = points[points.length - 1]
    if (last !== undefined && last.x === q.x && last.y === q.y) continue
    points.push(q)
  }
  const first = points[0]
  const last = points[points.length - 1]
  if (points.length > 3 && first !== undefined && last !== undefined && first.x === last.x && first.y === last.y) points.pop()
  if (points.length < 3) return null
  const quantized = boxOf(points)
  // A quantização pode alargar a caixa em meio pixel: confere de novo o que vai no fio.
  return quantized === null || !fitsFarField(quantized) ? null : { points, ...quantized }
}

/**
 * Mesmo anel, vértice a vértice. A varredura angular da visão é determinística,
 * então token parado devolve o anel idêntico — e `ringCovers` não pega esse
 * caso, porque vértice em cima da borda não conta como dentro.
 */
export function sameRing(a: MemoryRing, b: MemoryRing): boolean {
  if (a.points.length !== b.points.length) return false
  for (let i = 0; i < a.points.length; i += 1) {
    if (a.points[i].x !== b.points[i].x || a.points[i].y !== b.points[i].y) return false
  }
  return true
}

/**
 * `inner` está dentro de `outer`. Testa vértices E meios de aresta: só os
 * vértices deixariam passar uma aresta que sai e volta pelo lado côncavo de
 * `outer`. Não é prova para todo polígono, mas o erro possível é da ordem do
 * vão entre duas amostras, e só descarta memória — nunca inventa memória.
 */
export function ringCovers(outer: MemoryRing, inner: MemoryRing): boolean {
  if (inner.minX < outer.minX || inner.maxX > outer.maxX || inner.minY < outer.minY || inner.maxY > outer.maxY) return false
  const points = inner.points
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const a = points[j]
    const b = points[i]
    if (!dentroDoAnel(b, outer.points)) return false
    if (!dentroDoAnel({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, outer.points)) return false
  }
  return true
}

/**
 * Guarda o contorno de um anel de visão, para a memória ter a MESMA borda que
 * o jogador viu ao vivo.
 *
 * SEGURANÇA: anel que encosta em área proibida (a zona oculta ativa, e o que
 * mais o chamador passar) não é guardado. O contorno exato desenharia a borda
 * dela na tela do jogador com a precisão do anel; perto dessas áreas continua
 * valendo só o bitset conservador, que já pula a célula inteira que as toca.
 * A sala secreta FECHADA não é mais área proibida para a visão (caça de
 * 12/11/2026, N3): ao vivo ela é chão vazio, e a memória a guarda igual — o
 * recorte do host responde "não explorado" lá dentro (`lib/fogFilter.ts`).
 *
 * Também não guarda anel já contido em outro guardado: o snapshot é remarcado
 * a cada mudança do mestre, então parado ou andando pouco o mesmo anel chegaria
 * de novo.
 */
export function rememberRing(exp: Exploration, ring: readonly RegionPoint[], zones: readonly ZoneBox[]): void {
  if (exp.ringVertices >= MAX_MEMORY_VERTICES) return
  const candidate = memoryRingOf(anelNaBorda({ largura: exp.cols * exp.cell, altura: exp.rows * exp.cell }, ring))
  if (candidate === null) return
  for (const z of zones) {
    if (candidate.maxX < z.minX || candidate.minX > z.maxX || candidate.maxY < z.minY || candidate.minY > z.maxY) continue
    if (ringTouchesRect(candidate.points, z.minX, z.minY, z.maxX, z.maxY)) return
  }
  if (exp.ringVertices + candidate.points.length > MAX_MEMORY_VERTICES) return
  for (const stored of exp.rings) {
    if (sameRing(stored, candidate) || ringCovers(stored, candidate)) return
  }
  exp.rings.push(candidate)
  exp.ringVertices += candidate.points.length
}

/** Ponto dentro de algum contorno lembrado. */
export function isPointInMemoryRings(exp: Exploration, point: RegionPoint): boolean {
  for (const r of exp.rings) {
    if (point.x < r.minX || point.x > r.maxX || point.y < r.minY || point.y > r.maxY) continue
    if (dentroDoAnel(point, r.points)) return true
  }
  return false
}
