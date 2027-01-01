/**
 * Os contornos lembrados no fio, em base64: os de perto em `rings` e os além de 16.383 px em `ringsFar`. O formato é o de sempre,
 * byte a byte, nas casas em blocos e no fio antigo.
 */
import type { RegionPoint } from '../../types/map'
import { base64ToBytes, bytesToBase64 } from './base64'
import { boxOf, MAX_MEMORY_VERTICES, MEMORY_QUANTUM, type ExploredWire, type MemoryRing } from './formaDaMemoria'

/** Coordenada máxima em px de mundo que cabe no inteiro de meio pixel do campo `rings` (Int16). */
const MEMORY_COORD_LIMIT = 16_383
/** Bytes do maior `rings` possível: cada anel tem 1 inteiro de cabeçalho e no mínimo 3 vértices. */
const MAX_MEMORY_BYTES = (MAX_MEMORY_VERTICES * 2 + Math.ceil(MAX_MEMORY_VERTICES / 3)) * 2
/** Cabeçalho de um anel em `ringsFar`: nVértices (Int16) + origem x, y (Int32 cada). */
const FAR_RING_HEADER_BYTES = 10
/** Bytes do maior `ringsFar` possível: 4 bytes por vértice e um cabeçalho a cada 3 vértices, no mínimo. */
const MAX_FAR_MEMORY_BYTES = MAX_MEMORY_VERTICES * 4 + Math.floor(MAX_MEMORY_VERTICES / 3) * FAR_RING_HEADER_BYTES

/** O anel inteiro cabe no Int16 de meio pixel do campo antigo `rings`. */
function fitsNearField(ring: MemoryRing): boolean {
  return Math.max(Math.abs(ring.minX), Math.abs(ring.maxX), Math.abs(ring.minY), Math.abs(ring.maxY)) <= MEMORY_COORD_LIMIT
}

/**
 * Contornos lembrados que cabem no Int16 (até 16.383 px), em base64 — o campo
 * `rings`, no formato de sempre. Cada anel é `[nVértices, x0, y0, x1, y1, ...]`
 * em inteiros de 16 bits little-endian, na unidade de meio pixel de mundo
 * (`MEMORY_QUANTUM`) — little-endian explícito porque as duas pontas podem ser
 * máquinas diferentes.
 */
function encodeRings(rings: readonly MemoryRing[]): string {
  let total = 0
  for (const ring of rings) total += 1 + ring.points.length * 2
  const bytes = new Uint8Array(total * 2)
  const view = new DataView(bytes.buffer)
  let at = 0
  for (const ring of rings) {
    view.setInt16(at, ring.points.length, true)
    at += 2
    for (const p of ring.points) {
      view.setInt16(at, Math.round(p.x / MEMORY_QUANTUM), true)
      view.setInt16(at + 2, Math.round(p.y / MEMORY_QUANTUM), true)
      at += 4
    }
  }
  return bytesToBase64(bytes)
}

/**
 * Contornos lembrados além de 16.383 px, em base64. Cada anel é
 * `[nVértices Int16][origem x Int32][origem y Int32][dx0 dy0 dx1 dy1 ... Uint16]`,
 * little-endian, na unidade de meio pixel de mundo: a origem é o canto
 * mínimo da caixa do anel e cada vértice é o deslocamento a partir dele. Custa
 * os mesmos 4 bytes por vértice do campo antigo.
 */
function encodeFarRings(rings: readonly MemoryRing[]): string {
  let total = 0
  for (const ring of rings) total += FAR_RING_HEADER_BYTES + ring.points.length * 4
  const bytes = new Uint8Array(total)
  const view = new DataView(bytes.buffer)
  let at = 0
  for (const ring of rings) {
    const ox = Math.round(ring.minX / MEMORY_QUANTUM)
    const oy = Math.round(ring.minY / MEMORY_QUANTUM)
    view.setInt16(at, ring.points.length, true)
    view.setInt32(at + 2, ox, true)
    view.setInt32(at + 6, oy, true)
    at += FAR_RING_HEADER_BYTES
    for (const p of ring.points) {
      view.setUint16(at, Math.round(p.x / MEMORY_QUANTUM) - ox, true)
      view.setUint16(at + 2, Math.round(p.y / MEMORY_QUANTUM) - oy, true)
      at += 4
    }
  }
  return bytesToBase64(bytes)
}

/** Anéis lidos do fio e a soma dos vértices, que vale para os DOIS campos juntos. */
interface DecodedRings {
  rings: MemoryRing[]
  vertices: number
}

/** Campo ausente = fio antigo, que só tinha bitset: memória sem contorno, nunca erro. */
function decodeRings(value: unknown, into: DecodedRings): boolean {
  if (value === undefined) return true
  if (typeof value !== 'string') return false
  const bytes = base64ToBytes(value, MAX_MEMORY_BYTES)
  if (bytes === null || bytes.length % 2 !== 0) return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = 0
  while (at < bytes.length) {
    const count = view.getInt16(at, true)
    at += 2
    if (count < 3 || at + count * 4 > bytes.length) return false
    into.vertices += count
    if (into.vertices > MAX_MEMORY_VERTICES) return false
    const points: RegionPoint[] = []
    for (let i = 0; i < count; i += 1) {
      points.push({ x: view.getInt16(at, true) * MEMORY_QUANTUM, y: view.getInt16(at + 2, true) * MEMORY_QUANTUM })
      at += 4
    }
    const box = boxOf(points)
    if (box === null) return false
    into.rings.push({ points, ...box })
  }
  return true
}

/** Lê `ringsFar` (ver `encodeFarRings`). Ausente = nenhum anel longe. */
function decodeFarRings(value: unknown, into: DecodedRings): boolean {
  if (value === undefined) return true
  if (typeof value !== 'string') return false
  const bytes = base64ToBytes(value, MAX_FAR_MEMORY_BYTES)
  if (bytes === null) return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = 0
  while (at < bytes.length) {
    if (at + FAR_RING_HEADER_BYTES > bytes.length) return false
    const count = view.getInt16(at, true)
    const ox = view.getInt32(at + 2, true)
    const oy = view.getInt32(at + 6, true)
    at += FAR_RING_HEADER_BYTES
    if (count < 3 || at + count * 4 > bytes.length) return false
    into.vertices += count
    if (into.vertices > MAX_MEMORY_VERTICES) return false
    const points: RegionPoint[] = []
    for (let i = 0; i < count; i += 1) {
      points.push({ x: (ox + view.getUint16(at, true)) * MEMORY_QUANTUM, y: (oy + view.getUint16(at + 2, true)) * MEMORY_QUANTUM })
      at += 4
    }
    const box = boxOf(points)
    if (box === null) return false
    into.rings.push({ points, ...box })
  }
  return true
}

/**
 * Anel que cabe no Int16 vai no campo antigo `rings`, idêntico ao de sempre;
 * só o que passa de 16.383 px vai em `ringsFar`, que nem aparece quando vazio.
 */
export function contornosParaOFio(aneis: readonly MemoryRing[]): Pick<ExploredWire, 'rings' | 'ringsFar'> {
  const far = aneis.filter((ring) => !fitsNearField(ring))
  const rings = encodeRings(aneis.filter(fitsNearField))
  return far.length === 0 ? { rings } : { rings, ringsFar: encodeFarRings(far) }
}

/** Os dois campos lidos; `null` = algum está torto. */
export function contornosDoFio(rings: unknown, ringsFar: unknown): DecodedRings | null {
  const memory: DecodedRings = { rings: [], vertices: 0 }
  return decodeRings(rings, memory) && decodeFarRings(ringsFar, memory) ? memory : null
}
