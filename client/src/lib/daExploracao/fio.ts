import type { RegionPoint } from '../../types/map'
import {
  boxOf,
  byteLength,
  MAX_EXPLORED_CELLS,
  MAX_MEMORY_VERTICES,
  MEMORY_QUANTUM,
  type Exploration,
  type ExploredWire,
  type MemoryRing,
} from './formaDaMemoria'

/**
 * A memória do jogador no fio (`ExploredWire`): o bitset e os contornos
 * lembrados em base64, e a leitura do que chega pela rede. Saiu de
 * `lib/exploration.ts` na Fase 3 do plano, sem mudar o formato nem um byte.
 */

const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/
/** `String.fromCharCode(...bytes)` estoura a pilha com array grande: converte em pedaços. */
const BASE64_CHUNK = 0x8000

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

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + BASE64_CHUNK))
  }
  return btoa(binary)
}

/**
 * O `bits` do fio de quem já tinha saído (`antes` virou `fio`), refeito só no trecho que mudou: quem anda acende uma faixa, e o
 * resto do texto é o mesmo. Três bytes são quatro letras; o trecho começa e acaba em múltiplo de três.
 */
export function bitsRefeitos(antes: Uint8Array, fio: string, agora: Uint8Array): string {
  if (antes.length !== agora.length) return bytesToBase64(agora)
  let primeiro = 0
  while (primeiro < agora.length && antes[primeiro] === agora[primeiro]) primeiro += 1
  if (primeiro === agora.length) return fio
  let ultimo = agora.length - 1
  while (antes[ultimo] === agora[ultimo]) ultimo -= 1
  const [de, ate] = [Math.floor(primeiro / 3), Math.floor(ultimo / 3) + 1]
  return fio.slice(0, de * 4) + bytesToBase64(agora.subarray(de * 3, ate * 3)) + fio.slice(ate * 4)
}

function base64ToBytes(value: string, maxBytes: number): Uint8Array | null {
  // Confere o tamanho antes do atob: string gigante não chega a ser decodificada.
  if (value.length % 4 !== 0 || value.length > Math.ceil(maxBytes / 3) * 4 || !BASE64_PATTERN.test(value)) return null
  let binary: string
  try {
    binary = atob(value)
  } catch {
    return null
  }
  if (binary.length > maxBytes) return null
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i)
  return out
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
export function encodeExploration(exp: Exploration, bits: string = bytesToBase64(exp.bits)): ExploredWire {
  const near = exp.rings.filter(fitsNearField)
  const far = exp.rings.filter((ring) => !fitsNearField(ring))
  const wire: ExploredWire = { cell: exp.cell, cols: exp.cols, rows: exp.rows, bits, rings: encodeRings(near) }
  if (far.length > 0) wire.ringsFar = encodeFarRings(far)
  return wire
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

/** Vem pela rede: qualquer campo fora do formato devolve `null`, nunca lança. */
export function decodeExploration(wire: unknown): Exploration | null {
  if (typeof wire !== 'object' || wire === null || Array.isArray(wire)) return null
  const { cell, cols, rows, bits, rings, ringsFar } = wire as Record<string, unknown> // objeto não nulo e não lista, conferido acima; cada campo é checado abaixo
  if (typeof cell !== 'number' || !Number.isFinite(cell) || cell <= 0) return null
  if (!isPositiveInteger(cols) || !isPositiveInteger(rows)) return null
  if (cols * rows > MAX_EXPLORED_CELLS) return null
  if (typeof bits !== 'string') return null
  const bytes = byteLength(cols, rows)
  if (bits.length !== Math.ceil(bytes / 3) * 4) return null
  const out = base64ToBytes(bits, bytes)
  if (out === null || out.length !== bytes) return null
  const memory: DecodedRings = { rings: [], vertices: 0 }
  if (!decodeRings(rings, memory) || !decodeFarRings(ringsFar, memory)) return null
  return { cell, cols, rows, bits: out, rings: memory.rings, ringVertices: memory.vertices }
}
