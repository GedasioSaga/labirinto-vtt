import type { FloorPiece, RegionPoint } from '../types/map'
import { amostrasDoChao, DEFAULT_STEP, sampleFloorGrid } from './floorAmostras'
import { compileFloor, type CompiledFloor } from './floorSdf'
import { simplifyPolygon } from './regionSmoothing'

/**
 * Extrai o contorno do chão (lib/floorSdf.ts) em anéis fechados: amostra a
 * distância numa grade (lib/floorAmostras.ts) e roda marching squares com interpolação linear. Anel
 * externo e buraco saem com orientação oposta; `buildFloorOutline` agrupa cada
 * buraco dentro do menor anel externo que o contém, que é o formato que o
 * render (pixi/drawFloor.ts) precisa para `fill()` + `cut()`.
 */

export { sampleFloorGrid }

export interface FloorPolygon {
  outer: RegionPoint[]
  holes: RegionPoint[][]
}

export interface ContourOptions {
  /** Distância entre amostras, em px de mundo. Menor = mais fiel, mais lento. */
  step?: number
  /** Desvio máximo aceito na simplificação, em px de mundo. 0 desliga. */
  tolerance?: number
  /**
   * Retângulo do mapa, em px de mundo. Chão fora dele é cortado: a névoa do
   * jogador só cobre o mapa, então chão além da borda aparecia descoberto.
   */
  clip?: FloorClip
  /** Teto de amostras da grade; acima dele o passo cresce. Padrão `MAX_FLOOR_SAMPLES`. */
  maxSamples?: number
}

export interface FloorClip {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Retângulo do mapa como recorte do chão; `undefined` se o mapa não tem tamanho. */
export function mapFloorClip(map: { width: number; height: number; grid: number }): FloorClip | undefined {
  const maxX = map.width * map.grid
  const maxY = map.height * map.grid
  return maxX > 0 && maxY > 0 ? { minX: 0, minY: 0, maxX, maxY } : undefined
}

const DEFAULT_TOLERANCE = 0.35

export function signedArea(ring: RegionPoint[]): number {
  let area = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    area += ring[j].x * ring[i].y - ring[i].x * ring[j].y
  }
  return area / 2
}

export function pointInRing(point: RegionPoint, ring: readonly RegionPoint[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[j]
    const b = ring[i]
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside
    }
  }
  return inside
}

/**
 * Marching squares sobre `values` (cols × rows, linha a linha). Dentro = valor
 * negativo. A borda da grade precisa estar fora (valor positivo) para todo
 * anel fechar — `extractFloorRings` garante isso com uma moldura.
 */
export function marchingSquares(
  values: Float32Array,
  cols: number,
  rows: number,
  originX: number,
  originY: number,
  step: number,
): RegionPoint[][] {
  const at = (i: number, j: number) => values[j * cols + i]
  // Id de aresta compartilhado entre células vizinhas: horizontal (i,j)-(i+1,j) = par; vertical (i,j)-(i,j+1) = ímpar.
  const hEdge = (i: number, j: number) => (j * cols + i) * 2
  const vEdge = (i: number, j: number) => (j * cols + i) * 2 + 1
  const edgePoint = new Map<number, RegionPoint>()
  const next = new Map<number, number>()

  const crossing = (edge: number, x0: number, y0: number, v0: number, x1: number, y1: number, v1: number) => {
    if (!edgePoint.has(edge)) {
      const t = v0 / (v0 - v1)
      edgePoint.set(edge, { x: originX + (x0 + (x1 - x0) * t) * step, y: originY + (y0 + (y1 - y0) * t) * step })
    }
  }

  for (let j = 0; j + 1 < rows; j += 1) {
    const linha = j * cols
    for (let i = 0; i + 1 < cols; i += 1) {
      // Célula toda dentro ou toda fora (quase todas): nenhuma aresta cruza,
      // pula antes de montar os objetos da célula. Era a alocação por célula,
      // milhões delas no chão de 200 × 200 casas, que pesava ao abrir (F5).
      const dentro = values[linha + i] < 0
      if (values[linha + i + 1] < 0 === dentro && values[linha + cols + i + 1] < 0 === dentro && values[linha + cols + i] < 0 === dentro) continue
      // Cantos no sentido horário da tela: a (topo-esq), b (topo-dir), c (baixo-dir), d (baixo-esq).
      const corners = [
        { x: i, y: j, v: at(i, j) },
        { x: i + 1, y: j, v: at(i + 1, j) },
        { x: i + 1, y: j + 1, v: at(i + 1, j + 1) },
        { x: i, y: j + 1, v: at(i, j + 1) },
      ]
      const edges = [hEdge(i, j), vEdge(i + 1, j), hEdge(i, j + 1), vEdge(i, j)]
      const entries: number[] = []
      const exits: number[] = []
      const order: { edge: number; entry: boolean }[] = []
      for (let k = 0; k < 4; k += 1) {
        const p = corners[k]
        const q = corners[(k + 1) % 4]
        const pIn = p.v < 0
        const qIn = q.v < 0
        if (pIn === qIn) continue
        crossing(edges[k], p.x, p.y, p.v, q.x, q.y, q.v)
        order.push({ edge: edges[k], entry: !pIn })
      }
      if (order.length === 0) continue
      // Gira a lista para começar numa entrada: [entrada1, saída1, entrada2, saída2].
      while (!order[0].entry) order.push(order.shift() as { edge: number; entry: boolean })
      for (let k = 0; k < order.length; k += 2) {
        entries.push(order[k].edge)
        exits.push(order[k + 1].edge)
      }
      if (entries.length === 1) {
        next.set(exits[0], entries[0])
      } else {
        // Sela: o centro decide se as duas partes de dentro se ligam.
        const center = (corners[0].v + corners[1].v + corners[2].v + corners[3].v) / 4
        if (center < 0) {
          next.set(exits[0], entries[1])
          next.set(exits[1], entries[0])
        } else {
          next.set(exits[0], entries[0])
          next.set(exits[1], entries[1])
        }
      }
    }
  }

  const rings: RegionPoint[][] = []
  const visited = new Set<number>()
  for (const start of next.keys()) {
    if (visited.has(start)) continue
    const ring: RegionPoint[] = []
    let edge: number | undefined = start
    while (edge !== undefined && !visited.has(edge)) {
      visited.add(edge)
      ring.push(edgePoint.get(edge) as RegionPoint)
      edge = next.get(edge)
    }
    if (ring.length >= 3) rings.push(ring)
  }
  return rings
}

function intersectBounds(a: FloorClip, b: FloorClip): FloorClip | null {
  const minX = Math.max(a.minX, b.minX)
  const minY = Math.max(a.minY, b.minY)
  const maxX = Math.min(a.maxX, b.maxX)
  const maxY = Math.min(a.maxY, b.maxY)
  return minX < maxX && minY < maxY ? { minX, minY, maxX, maxY } : null
}

function boundingDiagonal(ring: RegionPoint[]): number {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of ring) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  return Math.hypot(maxX - minX, maxY - minY)
}

/**
 * Teto de amostras da grade fina. O passo pedido (2 px) sobre um chão muito
 * grande vira dezenas de milhões de amostras: um chão de 12 800 px levava 2 s
 * e ~160 MB por contorno, refeito a cada mudança de peça, e o WebView caía
 * (pedido 03/10/2026). 4 M amostras = um chão de 4 000 × 4 000 px no passo 2
 * — mapa de tamanho comum (30 × 20 casas de 64 px) fica bem abaixo e não muda.
 */
export const MAX_FLOOR_SAMPLES = 4_000_000

/**
 * Passo da grade para `bounds`: o pedido, ou o menor que cabe no teto de
 * amostras. Chão grande perde detalhe abaixo do passo novo, que de longe
 * (onde um chão desse tamanho é visto inteiro) não aparece.
 */
export function floorSampleStep(bounds: FloorClip, step: number, maxSamples = MAX_FLOOR_SAMPLES): number {
  const width = bounds.maxX - bounds.minX
  const height = bounds.maxY - bounds.minY
  // +5: a moldura de amostras fora do chão, como `extractFloorRings` monta.
  const samplesAt = (s: number) => (width / s + 5) * (height / s + 5)
  if (!(maxSamples > 0) || samplesAt(step) <= maxSamples) return step
  return Math.max(step, Math.ceil(Math.sqrt((width * height) / maxSamples) + 1))
}

/** Anéis fechados do chão, sem agrupar. Externos e buracos têm sinal de área oposto. */
export function extractFloorRings(pieces: FloorPiece[], options: ContourOptions = {}): RegionPoint[][] {
  return aneisDoCampo(compileFloor(pieces), options)
}

/**
 * Os anéis de um campo de distância já montado: o mesmo contorno do Chão para
 * quem combina as peças de outro jeito (o terreno com material,
 * `lib/terrenoDoChao.ts`, funde o mesmo material e ondula a borda).
 */
export function aneisDoCampo(compiled: CompiledFloor, options: ContourOptions = {}): RegionPoint[][] {
  const tolerance = options.tolerance ?? DEFAULT_TOLERANCE
  const { clip } = options
  const bounds = clip && compiled.bounds ? intersectBounds(compiled.bounds, clip) : compiled.bounds
  if (!bounds) return []
  const step = floorSampleStep(bounds, options.step ?? DEFAULT_STEP, options.maxSamples)

  // Moldura de 2 amostras fora do chão: garante borda da grade positiva.
  const originX = Math.floor(bounds.minX / step) * step - step * 2
  const originY = Math.floor(bounds.minY / step) * step - step * 2
  const cols = Math.ceil((bounds.maxX - originX) / step) + 3
  const rows = Math.ceil((bounds.maxY - originY) / step) + 3
  const values = amostrasDoChao(compiled, originX, originY, cols, rows, step)
  // Interseção de campos de distância: o maior valor vence, e a borda do mapa
  // vira contorno interpolado como qualquer outra borda do chão.
  if (clip) {
    for (let j = 0; j < rows; j += 1) {
      const y = originY + j * step
      for (let i = 0; i < cols; i += 1) {
        const x = originX + i * step
        const outside = Math.max(clip.minX - x, x - clip.maxX, clip.minY - y, y - clip.maxY)
        const k = j * cols + i
        if (outside > values[k]) values[k] = outside
      }
    }
  }
  for (let i = 0; i < cols; i += 1) {
    values[i] = 1
    values[(rows - 1) * cols + i] = 1
  }
  for (let j = 0; j < rows; j += 1) {
    values[j * cols] = 1
    values[j * cols + cols - 1] = 1
  }

  const rings = marchingSquares(values, cols, rows, originX, originY, step)
  if (tolerance <= 0) return rings
  return rings.map((ring) => {
    const diagonal = boundingDiagonal(ring)
    return diagonal > 0 ? simplifyPolygon(ring, tolerance / diagonal) : ring
  })
}

/**
 * CONTORNO GUARDADO por versão do chão (F5, 27/10/2026: abrir o mapa grande
 * refazia o mesmo contorno em várias telas e a cada abertura). Primeiro pela
 * lista de peças (a store é imutável: mesma lista = mesmo chão); depois pelo
 * DESENHO das peças (forma, operação, giro, visibilidade, modificadores, o
 * que o campo de distância lê em `floorSdf.ts`) e pelas opções, para o mapa
 * aberto de novo e a lista nova com as mesmas peças. Quem recebe só lê.
 */
const contornosPorLista = new WeakMap<FloorPiece[], Map<string, FloorPolygon[]>>()
const contornosRecentes: Array<{ chave: string; polygons: FloorPolygon[] }> = []
/** Quantos desenhos de chão ficam guardados (o do editor, o da visão, as camadas de cor). */
const CONTORNOS_GUARDADOS = 8

/** Número que não é finito vira texto: no JSON ele viraria `null` e dois chãos diferentes teriam a mesma chave. */
function semNaoFinito(_chave: string, valor: unknown): unknown {
  return typeof valor === 'number' && !Number.isFinite(valor) ? `n:${valor}` : valor
}

function chaveDoContorno(pieces: readonly FloorPiece[], opcoes: string): string {
  const desenho = pieces.map((p) => [p.shape, p.op, p.rotation ?? 0, !!p.hidden, p.modifiers])
  return `${opcoes}|${JSON.stringify(desenho, semNaoFinito)}`
}

function chaveDasOpcoes(options: ContourOptions): string {
  const { clip } = options
  return JSON.stringify([options.step ?? null, options.tolerance ?? null, options.maxSamples ?? null, clip ? [clip.minX, clip.minY, clip.maxX, clip.maxY] : null], semNaoFinito)
}

/** Agrupa os anéis em polígonos com buracos, maior primeiro. Guardado por versão do chão (acima). */
export function buildFloorOutline(pieces: FloorPiece[], options: ContourOptions = {}): FloorPolygon[] {
  const opcoes = chaveDasOpcoes(options)
  let daLista = contornosPorLista.get(pieces)
  const daMesmaLista = daLista?.get(opcoes)
  if (daMesmaLista !== undefined) return daMesmaLista
  const chave = chaveDoContorno(pieces, opcoes)
  const k = contornosRecentes.findIndex((e) => e.chave === chave)
  let polygons: FloorPolygon[]
  if (k >= 0) {
    polygons = contornosRecentes[k].polygons
    contornosRecentes.push(...contornosRecentes.splice(k, 1))
  } else {
    polygons = contornarChao(pieces, options)
    contornosRecentes.push({ chave, polygons })
    if (contornosRecentes.length > CONTORNOS_GUARDADOS) contornosRecentes.shift()
  }
  if (daLista === undefined) {
    daLista = new Map()
    contornosPorLista.set(pieces, daLista)
  }
  daLista.set(opcoes, polygons)
  return polygons
}

function contornarChao(pieces: FloorPiece[], options: ContourOptions): FloorPolygon[] {
  const rings = extractFloorRings(pieces, options)
  if (rings.length === 0) return []
  const withArea = rings.map((ring) => ({ ring, area: signedArea(ring) }))
  // O maior anel é sempre externo: o sinal dele define a orientação "externa".
  const outerSign = Math.sign(withArea.reduce((a, b) => (Math.abs(b.area) > Math.abs(a.area) ? b : a)).area)
  const outers = withArea.filter((r) => Math.sign(r.area) === outerSign).sort((a, b) => Math.abs(b.area) - Math.abs(a.area))
  const holes = withArea.filter((r) => Math.sign(r.area) !== outerSign)
  const polygons: FloorPolygon[] = outers.map((o) => ({ outer: o.ring, holes: [] }))

  for (const hole of holes) {
    let owner = -1
    for (let k = 0; k < outers.length; k += 1) {
      if (pointInRing(hole.ring[0], outers[k].ring)) owner = k // menor que contém vence: lista está do maior para o menor
    }
    if (owner >= 0) polygons[owner].holes.push(hole.ring)
  }
  return polygons
}
