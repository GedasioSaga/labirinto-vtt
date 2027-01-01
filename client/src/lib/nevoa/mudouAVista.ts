/**
 * A MUDANÇA QUE ELA VÊ (01/01/2027): o mestre mexeu numa ponta da peça comprida, e ela está na outra. Ela só recebe a peça nova quando o
 * que mudou está à vista; até lá, a peça segue como ela a viu. A pergunta é sobre o LUGAR: a cara nova (cor, material, nome) se vê de
 * qualquer ponta e chega logo, no lugar em que ela viu a peça. Toda peça responde como uma de chão, pela distância até a borda. Pura.
 */
import type { Drawing, FloorPiece, FloorShape, MapLine, Region, RegionPoint, Wall } from '../../types/map'
import { pieceBounds, pieceDistance } from '../floorSdf'
import type { Box } from './caixas'
import { drawingOutline } from './pincelNoChao'

/** Onde a peça está. */
export type FormaDaPeca = Pick<FloorPiece, 'shape' | 'modifiers' | 'rotation'>

export interface OlharDela {
  readonly grid: number
  readonly aVista: (p: RegionPoint) => boolean
  /** As caixas, em px, de tudo o que ela vê agora. */
  readonly olhares: readonly Box[]
}

/** Quanto a borda anda, em px, para contar como mudança. */
const MUDANCA_PX = 1

/** Algum ponto à vista está mais perto, mais longe ou do outro lado da borda do que estava? De meia em meia casa, a até uma casa dela. */
export function mudouAVista(era: FormaDaPeca, eh: FormaDaPeca, { grid, aVista, olhares }: OlharDela): boolean {
  const [velha, nova] = [comoPeca(era), comoPeca(eh)]
  const [a, b] = [pieceBounds(velha), pieceBounds(nova)]
  const passo = grid / 2
  const noPasso = (v: number): number => Math.ceil(v / passo) * passo
  for (const olho of olhares) {
    const [x1, y1] = [Math.min(Math.max(a.maxX, b.maxX) + grid, olho.maxX), Math.min(Math.max(a.maxY, b.maxY) + grid, olho.maxY)]
    for (let y = noPasso(Math.max(Math.min(a.minY, b.minY) - grid, olho.minY)); y <= y1; y += passo) {
      for (let x = noPasso(Math.max(Math.min(a.minX, b.minX) - grid, olho.minX)); x <= x1; x += passo) {
        const [antes, agora] = [pieceDistance(velha, x, y, 2 * grid), pieceDistance(nova, x, y, 2 * grid)]
        if (Math.abs(antes - agora) <= MUDANCA_PX) continue
        const naBorda = (antes <= 0) !== (agora <= 0) || Math.min(Math.abs(antes), Math.abs(agora)) < grid
        if (naBorda && aVista({ x, y })) return true
      }
    }
  }
  return false
}

const comoPeca = (forma: FormaDaPeca): FloorPiece => ({ id: '', op: 'add', ...forma })

const areas = new WeakMap<readonly RegionPoint[], FloorShape>()
/** A forma de um contorno cheio; a mesma, enquanto os pontos são os mesmos: as contas da distância ficam guardadas por ela. */
export function formaDaArea(pontos: readonly RegionPoint[]): FormaDaPeca | null {
  if (pontos.length < 3) return null
  const shape = areas.get(pontos) ?? { kind: 'poly', points: [...pontos] }
  areas.set(pontos, shape)
  return { shape, modifiers: {} }
}

const caminhos = new WeakMap<readonly RegionPoint[], { readonly largura: number; readonly shape: FloorShape }>()
/** Idem, a de um traço com esta largura, em px. */
export function formaDoCaminho(pontos: readonly RegionPoint[], largura: number): FormaDaPeca | null {
  if (pontos.length < 2) return null
  const antes = caminhos.get(pontos)
  const shape: FloorShape = antes?.largura === largura ? antes.shape : { kind: 'corridor', points: pontos.map(({ x, y }) => ({ x, y, width: largura })) }
  caminhos.set(pontos, { largura, shape })
  return { shape, modifiers: {} }
}

/** O que uma peça da planta tem para comparar: a cara, sem o lugar; a forma, `null` = vale ver a peça; e a de agora no lugar da velha. */
interface ComoSeCompara<T> {
  readonly cara: (peca: T) => unknown
  readonly forma: (peca: T) => FormaDaPeca | null
  /** `null` = é outra forma, e a velha não serve à cara de agora. */
  readonly noLugarDe: (eh: T, era: T) => T | null
}

const igual = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)
const fechado = (pontos: readonly RegionPoint[]): readonly RegionPoint[] => [...pontos, ...pontos.slice(0, 1)]

const DO_CHAO: ComoSeCompara<FloorPiece> = {
  cara: ({ shape: _forma, modifiers: _borda, rotation: _giro, ...cara }) => cara,
  forma: ({ shape, modifiers, rotation }) => ({ shape, modifiers, rotation }),
  noLugarDe: (eh, era) => {
    const suave = ({ shape }: FloorPiece): unknown => ('suave' in shape ? shape.suave : null)
    const mesmaForma = eh.shape.kind === era.shape.kind && suave(eh) === suave(era) && igual(eh.modifiers, era.modifiers)
    return mesmaForma ? { ...eh, shape: era.shape, ...(era.rotation === eh.rotation ? {} : { rotation: era.rotation }) } : null
  },
}

const DA_LINHA: ComoSeCompara<MapLine> = {
  cara: ({ points: _onde, ...cara }) => cara,
  forma: ({ points, closed, width }) => formaDoCaminho(closed ? fechado(points) : points, width),
  noLugarDe: (eh, era) => ({ ...eh, points: era.points }),
}

const DA_SALA: ComoSeCompara<Region> = {
  cara: ({ points: _onde, ...cara }) => cara,
  forma: ({ points }) => formaDaArea(points),
  noLugarDe: (eh, era) => ({ ...eh, points: era.points }),
}

const DA_PAREDE: ComoSeCompara<Wall> = {
  cara: ({ x1: _x1, y1: _y1, x2: _x2, y2: _y2, ...cara }) => cara,
  // A porta é pequena, e quem a vê a vê inteira.
  forma: ({ x1, y1, x2, y2, door }) => (door === null ? formaDoCaminho([{ x: x1, y: y1 }, { x: x2, y: y2 }], 0) : null),
  noLugarDe: (eh, { x1, y1, x2, y2 }) => ({ ...eh, x1, y1, x2, y2 }),
}

const LUGAR_DO_DESENHO: ReadonlySet<string> = new Set(['points', 'pontosChave', 'x', 'y', 'w', 'h', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'radius', 'rx', 'ry'])

function desenhoNoLugarDe(eh: Drawing, era: Drawing): Drawing | null {
  switch (eh.kind) {
    case 'line':
      return era.kind !== eh.kind ? null : { ...eh, x1: era.x1, y1: era.y1, x2: era.x2, y2: era.y2 }
    case 'rect':
      return era.kind !== eh.kind ? null : { ...eh, x: era.x, y: era.y, w: era.w, h: era.h }
    case 'circle':
      return era.kind !== eh.kind ? null : { ...eh, cx: era.cx, cy: era.cy, radius: era.radius }
    case 'ellipse':
      return era.kind !== eh.kind ? null : { ...eh, cx: era.cx, cy: era.cy, rx: era.rx, ry: era.ry }
    case 'curve':
    case 'path':
    case 'freehand':
    case 'polygon':
      return era.kind !== eh.kind ? null : { ...eh, points: era.points }
    case 'text':
      return null
  }
}

const DO_DESENHO: ComoSeCompara<Drawing> = {
  cara: (d) => Object.entries(d).filter(([chave]) => !LUGAR_DO_DESENHO.has(chave)),
  forma: (d) => {
    if (d.kind === 'text') return null
    const { points, closed } = drawingOutline(d)
    return 'filled' in d && d.filled ? formaDaArea(points) : formaDoCaminho(closed ? fechado(points) : points, d.width)
  },
  noLugarDe: desenhoNoLugarDe,
}

/** A versão que ela recebe da peça à vista em que o mestre mexeu: a de agora, a que ela viu, ou a de agora no lugar em que a viu. */
export type ComoElaVe<T> = (era: T, eh: T) => T
export interface MudancasAVista {
  readonly chao: ComoElaVe<FloorPiece>
  readonly linha: ComoElaVe<MapLine>
  readonly sala: ComoElaVe<Region>
  readonly parede: ComoElaVe<Wall>
  readonly desenho: ComoElaVe<Drawing>
}

/** A regra `comoElaVe` da lembrança (`memoriaDaPlanta.ts`) para cada tipo de peça da planta. */
export function mudancasAVista(olhar: OlharDela): MudancasAVista {
  const pergunta = <T>({ cara, forma, noLugarDe }: ComoSeCompara<T>): ComoElaVe<T> => (era, eh) => {
    const velha = igual(cara(era), cara(eh)) ? era : noLugarDe(eh, era)
    if (velha === null || igual(velha, eh)) return eh
    const [a, b] = [forma(velha), forma(eh)]
    return a === null || b === null || mudouAVista(a, b, olhar) ? eh : velha
  }
  return { chao: pergunta(DO_CHAO), linha: pergunta(DA_LINHA), sala: pergunta(DA_SALA), parede: pergunta(DA_PAREDE), desenho: pergunta(DO_DESENHO) }
}
