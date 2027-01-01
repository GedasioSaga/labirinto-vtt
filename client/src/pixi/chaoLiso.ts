import type { Graphics } from 'pixi.js'
import { pieceBounds, pontosDoCorredor, regularPolygonVertices, shapeCenter } from '../lib/floorSdf'
import type { FloorPiece, RegionPoint } from '../types/map'

/**
 * O CHÃO LISO DE ESPERA (P31, P45): a peça de Chão num tom só, com a forma limpa dela, enquanto a pintura do material não chega.
 */

/** Lados do polígono que faz as vezes da elipse: numa espera de segundos ninguém vê a diferença. */
const LADOS_DA_ELIPSE = 48

const girar = (pontos: readonly RegionPoint[], graus: number, { x: cx, y: cy }: RegionPoint): RegionPoint[] => {
  if (graus === 0) return [...pontos]
  const [cos, sin] = [Math.cos((graus * Math.PI) / 180), Math.sin((graus * Math.PI) / 180)]
  return pontos.map(({ x, y }) => ({ x: cx + (x - cx) * cos - (y - cy) * sin, y: cy + (x - cx) * sin + (y - cy) * cos }))
}

/** O contorno da área; `null` = a forma não é uma área fechada só. */
function contornoDaPeca({ shape, rotation = 0 }: FloorPiece): RegionPoint[] | null {
  if (shape.kind === 'corridor' || shape.kind === 'blocos') return null
  const centro = shapeCenter(shape)
  if (shape.kind === 'poly') return girar(shape.points, rotation, centro)
  const { x: cx, y: cy } = centro
  if (shape.kind === 'polygon') return girar(regularPolygonVertices(shape.radius, shape.sides).map((p) => ({ x: cx + p.x, y: cy + p.y })), rotation, centro)
  if (shape.kind === 'ellipse') return girar(Array.from({ length: LADOS_DA_ELIPSE }, (_, k) => ({ x: cx + shape.rx * Math.cos((k / LADOS_DA_ELIPSE) * Math.PI * 2), y: cy + shape.ry * Math.sin((k / LADOS_DA_ELIPSE) * Math.PI * 2) })), rotation, centro)
  const [w, h] = [shape.w / 2, shape.h / 2]
  return girar([{ x: cx - w, y: cy - h }, { x: cx + w, y: cy - h }, { x: cx + w, y: cy + h }, { x: cx - w, y: cy + h }], rotation, centro)
}

/** Riscos seguidos de blocos, uma linha da grade por vez: mil células viram poucos retângulos. */
function* corridasDeBlocos(cells: readonly { col: number; row: number }[]): Generator<{ col: number; row: number; quantas: number }> {
  const emOrdem = [...cells].sort((a, b) => a.row - b.row || a.col - b.col)
  let corrida: { col: number; row: number; quantas: number } | null = null
  for (const { col, row } of emOrdem) {
    if (corrida !== null && corrida.row === row && col <= corrida.col + corrida.quantas) {
      corrida.quantas = Math.max(corrida.quantas, col - corrida.col + 1)
      continue
    }
    if (corrida !== null) yield corrida
    corrida = { col, row, quantas: 1 }
  }
  if (corrida !== null) yield corrida
}

/** Pinta a peça inteira na cor. `folga`: quanto passa da forma limpa para cada lado, em px do mapa (a beira da pintura ondula e solta pedras). */
export function pintarLisa(g: Graphics, peca: FloorPiece, cor: number | string, folga = 0): void {
  const { shape } = peca
  if (shape.kind === 'corridor') {
    const linha = pontosDoCorredor(shape)
    g.poly(linha.map(({ x, y }) => ({ x, y })), false)
    g.stroke({ width: Math.max(...linha.map((p) => p.width)) + folga * 2, color: cor, join: 'round', cap: 'round' })
    return
  }
  if (shape.kind === 'blocos') {
    for (const { col, row, quantas } of corridasDeBlocos(shape.cells)) g.rect(col * shape.cell - folga, row * shape.cell - folga, quantas * shape.cell + folga * 2, shape.cell + folga * 2)
    g.fill({ color: cor })
    return
  }
  const contorno = contornoDaPeca(peca)
  if (contorno === null) return
  g.poly(contorno)
  g.fill({ color: cor })
  if (folga > 0) g.poly(contorno).stroke({ width: folga * 2, color: cor, join: 'round' })
}

/** Um buraco posto depois da área a corta, e o tom liso o taparia: essa espera a pintura. */
export function temBuracoDepois(floor: readonly FloorPiece[], onde: number): boolean {
  const a = pieceBounds(floor[onde])
  return floor.some((p, i) => {
    if (i <= onde || p.op !== 'subtract' || p.hidden === true) return false
    const b = pieceBounds(p)
    return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY
  })
}
