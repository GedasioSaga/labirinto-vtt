/**
 * O CHÃO QUE MUDOU DE LUGAR VAI NA HORA (01/01/2027): levar um lugar inteiro levava as peças e deixava a grama e a areia no canto velho até a pintura
 * nova ficar pronta. Aqui se acha o que andou, girou ou saiu desde a pintura que está na tela; quem tira do canto velho e mostra no novo é
 * `terrenoDoChao.ts`, só no editor. A peça que mudou de feitio (um canto puxado, a largura) não entra: segue com a pintura de antes até a nova chegar.
 */
import { pieceBounds } from '../lib/floorSdf'
import type { FloorPiece } from '../types/map'
import { temBuracoDepois } from './chaoLiso'

type Limites = ReturnType<typeof pieceBounds>

export interface ChaoLevado {
  /** As que estão noutro lugar, inteiras. */
  readonly ids: ReadonlySet<string>
  /** Como elas, e as que saíram do mapa, estão na pintura da tela. */
  readonly deOnde: readonly FloorPiece[]
}

export const NADA_LEVADO: ChaoLevado = { ids: new Set(), deOnde: [] }

const comprimento = (pontos: readonly { readonly x: number; readonly y: number }[]): number =>
  pontos.reduce((soma, p, i) => (i === 0 ? 0 : soma + Math.hypot(p.x - pontos[i - 1].x, p.y - pontos[i - 1].y)), 0)

/** O tamanho do feitio, que andar e girar não mudam. */
function medida({ shape }: FloorPiece): number {
  switch (shape.kind) {
    case 'rect':
      return shape.w + shape.h
    case 'ellipse':
      return shape.rx + shape.ry
    case 'polygon':
      return shape.radius * shape.sides
    case 'blocos':
      return shape.cells.length * shape.cell
    case 'corridor':
      return comprimento(shape.points) + shape.points.reduce((soma, p) => soma + p.width, 0)
    case 'poly':
      return comprimento(shape.points)
  }
}

function andouInteira(era: FloorPiece, peca: FloorPiece): boolean {
  if (era === peca || era.shape.kind !== peca.shape.kind || era.material !== peca.material) return false
  if (era.shape === peca.shape && era.rotation === peca.rotation) return false
  const [antes, agora] = [medida(era), medida(peca)]
  if (Math.abs(antes - agora) > antes * 0.001) return false
  const [a, b] = [pieceBounds(era), pieceBounds(peca)]
  return Math.abs(a.minX - b.minX) + Math.abs(a.minY - b.minY) > 0.01 || (era.rotation ?? 0) !== (peca.rotation ?? 0)
}

/** `temTom`: a peça sabe aparecer lisa no canto novo. Sem isso ela fica com a pintura de antes, nos dois cantos. */
export function chaoLevado(naPintura: ReadonlyMap<string, FloorPiece>, floor: readonly FloorPiece[], temTom: (p: FloorPiece) => boolean): ChaoLevado {
  if (naPintura.size === 0) return NADA_LEVADO
  const ids = new Set<string>()
  const deOnde: FloorPiece[] = []
  const ficaram = new Set<string>()
  floor.forEach((peca, i) => {
    if (peca.hidden === true) return
    ficaram.add(peca.id)
    const era = naPintura.get(peca.id)
    if (era === undefined || !andouInteira(era, peca) || !temTom(peca) || temBuracoDepois(floor, i)) return
    ids.add(peca.id)
    deOnde.push(era)
  })
  for (const [id, era] of naPintura) if (!ficaram.has(id) && temTom(era)) deOnde.push(era)
  return deOnde.length === 0 ? NADA_LEVADO : { ids, deOnde }
}

export const juntar = (a: Limites | null, b: Limites): Limites =>
  a === null ? b : { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) }

export const seTocam = (a: Limites | null, b: Limites): boolean => a !== null && a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY
