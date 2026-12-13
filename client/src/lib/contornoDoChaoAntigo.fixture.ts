/**
 * REFERÊNCIA CONGELADA do contorno do chão (13/12/2026, antes da frente F4 da
 * 0.6.39): a conta que mede TODAS as peças em cada amostra, copiada do commit
 * 4f087afb4. Só os testes usam. Não conserte nem acelere nada aqui: é contra
 * ela que o contorno por ladrilho (`floorAmostras.ts`) prova que não mudou um
 * ponto do chão, e portanto nem a tela nem quem vê o quê.
 *
 * As formas cuja conta não mudou (retângulo, elipse, polígono regular e
 * corredor) e o marching squares são os de verdade; o polígono livre, os
 * blocos, a ordem das peças, a grade grossa, a costura e a tinta em blocos são
 * a cópia.
 */
import type { Drawing, FloorPiece, FloorShape, PinceladaDeTextura, Region, RegionPoint } from '../types/map'
import { dentroDoPoligono, formaDoBalde } from './baldeDeTextura'
import { floorSampleStep, marchingSquares, type ContourOptions } from './floorContour'
import { pieceBounds, pieceDistance, shapeCenter, valueNoise, type Bounds } from './floorSdf'
import { simplifyPolygon } from './regionSmoothing'
import type { Caixa } from './texturas'

interface Ponto {
  x: number
  y: number
}

// ---------------------------------------------------------------- o polígono livre (polygonSdf.ts)

const POLIGONO_PEQUENO = 24
const ANEIS_DO_INDICE = 4

function distanciaAoLado(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const ex = bx - ax
  const ey = by - ay
  const wx = px - ax
  const wy = py - ay
  const lengthSq = ex * ex + ey * ey
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * ex + wy * ey) / lengthSq))
  return Math.hypot(wx - ex * t, wy - ey * t)
}

function cruza(px: number, py: number, ax: number, ay: number, bx: number, by: number): boolean {
  return (ay > py) !== (by > py) && px < ((bx - ax) * (py - ay)) / (by - ay) + ax
}

function poligonoPorForcaBruta(px: number, py: number, vertices: readonly Ponto[]): number {
  let best = Infinity
  let inside = false
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i, i += 1) {
    const a = vertices[j]
    const b = vertices[i]
    best = Math.min(best, distanciaAoLado(px, py, a.x, a.y, b.x, b.y))
    if (cruza(px, py, a.x, a.y, b.x, b.y)) inside = !inside
  }
  return inside ? -best : best
}

export function poligonoDeAntes(vertices: readonly Ponto[]): (x: number, y: number) => number {
  const n = vertices.length
  if (n < 3) return () => Infinity
  if (n <= POLIGONO_PEQUENO) return (x, y) => poligonoPorForcaBruta(x, y, vertices)
  const xs = vertices.map((v) => v.x)
  const ys = vertices.map((v) => v.y)
  const [minX, minY, maxX, maxY] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  const cell = Math.max(4, Math.sqrt(((maxX - minX + 1) * (maxY - minY + 1)) / n) * 2)
  const margin = cell * (ANEIS_DO_INDICE + 1)
  const originX = minX - margin
  const originY = minY - margin
  const cols = Math.ceil((maxX - minX + 2 * margin) / cell) + 1
  const rows = Math.ceil((maxY - minY + 2 * margin) / cell) + 1
  const cells: number[][] = Array.from({ length: cols * rows }, () => [])
  const rowEdges: number[][] = Array.from({ length: rows }, () => [])
  const ponta = (i: number) => vertices[(i + n - 1) % n]
  for (let i = 0; i < n; i += 1) {
    const a = ponta(i)
    const b = vertices[i]
    const c0 = Math.floor((Math.min(a.x, b.x) - originX) / cell)
    const c1 = Math.floor((Math.max(a.x, b.x) - originX) / cell)
    const r0 = Math.floor((Math.min(a.y, b.y) - originY) / cell)
    const r1 = Math.floor((Math.max(a.y, b.y) - originY) / cell)
    for (let r = r0; r <= r1; r += 1) {
      rowEdges[r].push(i)
      for (let c = c0; c <= c1; c += 1) cells[r * cols + c].push(i)
    }
  }
  return (x, y) => {
    const ci = Math.floor((x - originX) / cell)
    const cj = Math.floor((y - originY) / cell)
    if (ci < 0 || cj < 0 || ci >= cols || cj >= rows) return poligonoPorForcaBruta(x, y, vertices)
    let inside = false
    for (const e of rowEdges[cj]) if (cruza(x, y, ponta(e).x, ponta(e).y, vertices[e].x, vertices[e].y)) inside = !inside
    let best = Infinity
    for (let ring = 0; ring <= ANEIS_DO_INDICE; ring += 1) {
      for (let r = cj - ring; r <= cj + ring; r += 1) {
        if (r < 0 || r >= rows) continue
        const edgeOfRing = r === cj - ring || r === cj + ring
        for (let c = ci - ring; c <= ci + ring; c += edgeOfRing ? 1 : 2 * ring) {
          if (c >= 0 && c < cols) {
            for (const e of cells[r * cols + c]) best = Math.min(best, distanciaAoLado(x, y, ponta(e).x, ponta(e).y, vertices[e].x, vertices[e].y))
          }
          if (ring === 0) break
        }
      }
      if (best <= ring * cell) break
    }
    const magnitude = Math.min(best, ANEIS_DO_INDICE * cell)
    return inside ? -magnitude : magnitude
  }
}

// ---------------------------------------------------------------- os blocos (floorBlocks.ts)

const JANELA = 2

export function blocosDeAntes(shape: Extract<FloorShape, { kind: 'blocos' }>): (x: number, y: number) => number {
  const { cell } = shape
  const chave = (col: number, row: number) => `${col},${row}`
  const cheias = new Set(shape.cells.map((c) => chave(c.col, c.row)))
  return (x, y) => {
    const col = Math.floor(x / cell)
    const row = Math.floor(y / cell)
    let melhor = JANELA * cell
    for (let c = col - JANELA; c <= col + JANELA; c += 1) {
      for (let r = row - JANELA; r <= row + JANELA; r += 1) {
        if (!cheias.has(chave(c, r))) continue
        const x0 = c * cell
        const y0 = r * cell
        const x1 = x0 + cell
        const y1 = y0 + cell
        if (!cheias.has(chave(c, r - 1))) melhor = Math.min(melhor, distanciaAoLadoDoBloco(x, y, x0, y0, x1, y0))
        if (!cheias.has(chave(c, r + 1))) melhor = Math.min(melhor, distanciaAoLadoDoBloco(x, y, x0, y1, x1, y1))
        if (!cheias.has(chave(c - 1, r))) melhor = Math.min(melhor, distanciaAoLadoDoBloco(x, y, x0, y0, x0, y1))
        if (!cheias.has(chave(c + 1, r))) melhor = Math.min(melhor, distanciaAoLadoDoBloco(x, y, x1, y0, x1, y1))
      }
    }
    return cheias.has(chave(col, row)) ? -melhor : melhor
  }
}

/** A ordem das contas dos blocos (`px - x0 - ex * t`) não é a do polígono: o último bit pode mudar. */
function distanciaAoLadoDoBloco(px: number, py: number, x0: number, y0: number, x1: number, y1: number): number {
  const ex = x1 - x0
  const ey = y1 - y0
  const comprimentoQuadrado = ex * ex + ey * ey
  const t = comprimentoQuadrado === 0 ? 0 : Math.max(0, Math.min(1, ((px - x0) * ex + (py - y0) * ey) / comprimentoQuadrado))
  return Math.hypot(px - x0 - ex * t, py - y0 - ey * t)
}

// ---------------------------------------------------------------- a peça e o chão inteiro (floorSdf.ts)

const FOLGA_DO_DESCARTE = 8

function medidorDaPeca(piece: FloorPiece): (x: number, y: number) => number {
  const { shape, modifiers } = piece
  if (shape.kind !== 'poly' && shape.kind !== 'blocos') return (x, y) => pieceDistance(piece, x, y)
  const distancia = shape.kind === 'poly' ? poligonoDeAntes(shape.points) : blocosDeAntes(shape)
  const center = shapeCenter(shape)
  return (x, y) => {
    let px = x - center.x
    let py = y - center.y
    const rotation = piece.rotation ?? 0
    if (rotation !== 0) {
      const rad = (-rotation * Math.PI) / 180
      const cos = Math.cos(rad)
      const sin = Math.sin(rad)
      const rx = px * cos - py * sin
      py = px * sin + py * cos
      px = rx
    }
    let d = distancia(px + center.x, py + center.y) - Math.max(0, modifiers.rounding ?? 0)
    const noise = modifiers.noise
    if (noise && noise.amplitude > 0 && noise.scale > 0) d += valueNoise(x / noise.scale, y / noise.scale, noise.seed) * noise.amplitude
    return d - (modifiers.grow ?? 0)
  }
}

function distanciaACaixa(b: Bounds, x: number, y: number): number {
  return Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minY - y, 0, y - b.maxY))
}

interface ChaoDeAntes {
  sample: (x: number, y: number) => number
  bounds: Bounds | null
  lipschitz: number
}

export function chaoDeAntes(pieces: readonly FloorPiece[]): ChaoDeAntes {
  const entries = pieces.filter((piece) => !piece.hidden).map((piece) => ({ piece, bounds: pieceBounds(piece), medir: medidorDaPeca(piece) }))
  let bounds: Bounds | null = null
  let inclinacao = 0
  for (const { piece, bounds: b } of entries) {
    const { noise } = piece.modifiers
    if (noise && noise.amplitude > 0 && noise.scale > 0) inclinacao = Math.max(inclinacao, (6.5 * noise.amplitude) / noise.scale)
    if (piece.op !== 'add') continue
    bounds =
      bounds === null
        ? { ...b }
        : { minX: Math.min(bounds.minX, b.minX), minY: Math.min(bounds.minY, b.minY), maxX: Math.max(bounds.maxX, b.maxX), maxY: Math.max(bounds.maxY, b.maxY) }
  }
  const sample = (x: number, y: number): number => {
    let d = Infinity
    for (const { piece, bounds: b, medir } of entries) {
      const fora = x < b.minX - FOLGA_DO_DESCARTE || x > b.maxX + FOLGA_DO_DESCARTE || y < b.minY - FOLGA_DO_DESCARTE || y > b.maxY + FOLGA_DO_DESCARTE
      const p = fora ? Math.max(distanciaACaixa(b, x, y), FOLGA_DO_DESCARTE) : medir(x, y)
      d = piece.op === 'add' ? Math.min(d, p) : Math.max(d, -p)
    }
    return d
  }
  return { sample, bounds, lipschitz: (1 + inclinacao) * 1.25 }
}

// ---------------------------------------------------------------- a grade de amostras (floorContour.ts)

function naCostura(sample: ChaoDeAntes['sample'], x: number, y: number, probe: number): number {
  const value = sample(x, y)
  if (Math.abs(value) > 1e-6 || value < 0) return value
  const inside = (dx: number, dy: number): boolean => sample(x + dx * probe, y + dy * probe) < 0
  const across =
    (inside(-1, 0) && inside(1, 0)) || (inside(0, -1) && inside(0, 1)) || (inside(-1, -1) && inside(1, -1) && inside(1, 1) && inside(-1, 1))
  return across ? -1e-6 : value
}

function gradeDeAntes({ sample, lipschitz }: ChaoDeAntes, originX: number, originY: number, cols: number, rows: number, step: number): Float32Array {
  const fator = step <= 2 ? 8 : Math.max(2, Math.round(16 / step))
  const coarseStep = step * fator
  const coarseCols = Math.ceil((cols - 1) / fator) + 1
  const coarseRows = Math.ceil((rows - 1) / fator) + 1
  const coarse = new Float32Array(coarseCols * coarseRows)
  for (let cj = 0; cj < coarseRows; cj += 1) {
    for (let ci = 0; ci < coarseCols; ci += 1) coarse[cj * coarseCols + ci] = sample(originX + ci * coarseStep, originY + cj * coarseStep)
  }
  const reach = lipschitz * (coarseStep * Math.SQRT2 + 2 * step)
  const uniforme = new Float32Array((coarseCols - 1) * (coarseRows - 1))
  for (let cj = 0; cj + 1 < coarseRows; cj += 1) {
    for (let ci = 0; ci + 1 < coarseCols; ci += 1) {
      const k = cj * coarseCols + ci
      let maior = coarse[k]
      for (const v of [coarse[k + 1], coarse[k + coarseCols], coarse[k + coarseCols + 1]]) if (Math.abs(v) > Math.abs(maior)) maior = v
      uniforme[cj * (coarseCols - 1) + ci] = Math.abs(maior) > reach ? Math.sign(maior) : 0
    }
  }
  const values = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j += 1) {
    const cj = Math.min(Math.floor(j / fator), coarseRows - 2)
    for (let i = 0; i < cols; i += 1) {
      const sinal = uniforme[cj * (coarseCols - 1) + Math.min(Math.floor(i / fator), coarseCols - 2)]
      values[j * cols + i] = sinal !== 0 ? sinal * coarseStep : naCostura(sample, originX + i * step, originY + j * step, step * 0.25)
    }
  }
  return values
}

/** Os anéis do chão pela conta de antes, com as mesmas opções de `extractFloorRings`. */
export function aneisDeAntes(pieces: readonly FloorPiece[], options: ContourOptions = {}): RegionPoint[][] {
  const compiled = chaoDeAntes(pieces)
  const { clip } = options
  let bounds = compiled.bounds
  if (bounds !== null && clip !== undefined) {
    bounds = { minX: Math.max(bounds.minX, clip.minX), minY: Math.max(bounds.minY, clip.minY), maxX: Math.min(bounds.maxX, clip.maxX), maxY: Math.min(bounds.maxY, clip.maxY) }
    if (!(bounds.minX < bounds.maxX && bounds.minY < bounds.maxY)) bounds = null
  }
  if (bounds === null) return []
  const step = floorSampleStep(bounds, options.step ?? 2, options.maxSamples)
  const originX = Math.floor(bounds.minX / step) * step - step * 2
  const originY = Math.floor(bounds.minY / step) * step - step * 2
  const cols = Math.ceil((bounds.maxX - originX) / step) + 3
  const rows = Math.ceil((bounds.maxY - originY) / step) + 3
  const values = gradeDeAntes(compiled, originX, originY, cols, rows, step)
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i
      if (clip !== undefined) {
        const x = originX + i * step
        const y = originY + j * step
        const fora = Math.max(clip.minX - x, x - clip.maxX, clip.minY - y, y - clip.maxY)
        if (fora > values[k]) values[k] = fora
      }
      if (i === 0 || j === 0 || i === cols - 1 || j === rows - 1) values[k] = 1
    }
  }
  const tolerance = options.tolerance ?? 0.35
  const rings = marchingSquares(values, cols, rows, originX, originY, step)
  if (tolerance <= 0) return rings
  return rings.map((ring) => {
    const xs = ring.map((p) => p.x)
    const ys = ring.map((p) => p.y)
    const diagonal = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
    return diagonal > 0 ? simplifyPolygon(ring, tolerance / diagonal) : ring
  })
}

// ---------------------------------------------------------------- a tinta em blocos (chaoPintado.ts)

function caixaDosPontos(pontos: readonly RegionPoint[], folga: number): Caixa {
  const xs = pontos.map((p) => p.x)
  const ys = pontos.map((p) => p.y)
  return { minX: Math.min(...xs) - folga, minY: Math.min(...ys) - folga, maxX: Math.max(...xs) + folga, maxY: Math.max(...ys) + folga }
}

function distanciaAoTraco(p: RegionPoint, pontos: readonly RegionPoint[]): number {
  if (pontos.length === 1) return Math.hypot(p.x - pontos[0].x, p.y - pontos[0].y)
  let menor = Infinity
  for (let i = 0; i + 1 < pontos.length; i += 1) {
    const a = pontos[i]
    const b = pontos[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const l2 = dx * dx + dy * dy
    const u = l2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    menor = Math.min(menor, Math.hypot(p.x - (a.x + dx * u), p.y - (a.y + dy * u)))
  }
  return menor
}

interface PassoDeAntes {
  caixa: Caixa
  cobre: (p: RegionPoint) => boolean
  tem: boolean
}

function passoDeAntes(item: PinceladaDeTextura, regioes: readonly Region[], desenhos: readonly Drawing[]): PassoDeAntes | null {
  if (item.tipo === 'pincel' || item.tipo === 'borracha') {
    if (item.pontos.length === 0 || !(item.raio > 0)) return null
    return { caixa: caixaDosPontos(item.pontos, item.raio), cobre: (p) => distanciaAoTraco(p, item.pontos) <= item.raio, tem: item.tipo === 'pincel' }
  }
  if (item.tipo === 'sala') {
    const regiao = regioes.find((r) => r.id === item.regiao)
    if (regiao === undefined || regiao.points.length < 3) return null
    return { caixa: caixaDosPontos(regiao.points, 0), cobre: (p) => dentroDoPoligono(p, regiao.points), tem: false }
  }
  const forma = formaDoBalde(item.alvo, regioes, desenhos)
  if (forma === null) return null
  return { caixa: forma.caixa, cobre: (p) => dentroDoPoligono(p, forma.contorno), tem: item.tipo === 'balde' }
}

/** `celulasDoChaoPintado` como era: cada célula pergunta a cada passo, um por um. */
export function celulasDeAntes(passos: readonly PinceladaDeTextura[], regioes: readonly Region[], desenhos: readonly Drawing[], lado: number, area: Caixa): { col: number; row: number }[] {
  if (passos.length === 0 || !(Number.isFinite(lado) && lado > 0)) return []
  const celulas = new Map<string, { col: number; row: number; tem: boolean }>()
  for (const item of passos) {
    const passo = passoDeAntes(item, regioes, desenhos)
    if (passo === null) continue
    const maxX = Math.min(passo.caixa.maxX, area.maxX)
    const maxY = Math.min(passo.caixa.maxY, area.maxY)
    for (let col = Math.ceil(Math.max(passo.caixa.minX, area.minX) / lado - 0.5); (col + 0.5) * lado <= maxX; col += 1) {
      for (let row = Math.ceil(Math.max(passo.caixa.minY, area.minY) / lado - 0.5); (row + 0.5) * lado <= maxY; row += 1) {
        if (passo.cobre({ x: (col + 0.5) * lado, y: (row + 0.5) * lado })) celulas.set(`${col},${row}`, { col, row, tem: passo.tem })
      }
    }
  }
  return [...celulas.values()].filter((c) => c.tem).map(({ col, row }) => ({ col, row }))
}
