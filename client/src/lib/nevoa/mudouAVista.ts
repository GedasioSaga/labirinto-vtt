/**
 * A MUDANÇA QUE ELA VÊ (01/01/2027): o mestre mexeu numa ponta da peça comprida, e ela está na outra. Ela só recebe a peça nova quando o
 * que mudou está à vista; até lá, a peça segue como ela a viu. A pergunta é sobre o LUGAR: com outra cara (cor, material, nome), a peça
 * toda é outra, e vale a regra de sempre. Toda peça responde como uma de chão, pela distância até a borda. Pura.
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

/** Uma peça da planta: a cara, sem o lugar, e a forma. */
interface PecaNoLugar {
  readonly cara: unknown
  readonly forma: FormaDaPeca | null
}

function chaoNoLugar({ shape, modifiers, rotation, ...cara }: FloorPiece): PecaNoLugar {
  return { cara: [cara, modifiers, shape.kind, 'suave' in shape ? shape.suave : null], forma: { shape, modifiers, rotation } }
}

const fechado = (pontos: readonly RegionPoint[]): readonly RegionPoint[] => [...pontos, ...pontos.slice(0, 1)]

function linhaNoLugar({ points, ...cara }: MapLine): PecaNoLugar {
  return { cara, forma: formaDoCaminho(cara.closed ? fechado(points) : points, cara.width) }
}

function salaNoLugar({ points, ...cara }: Region): PecaNoLugar {
  return { cara, forma: formaDaArea(points) }
}

/** A porta é pequena, e quem a vê a vê inteira. */
function paredeNoLugar({ x1, y1, x2, y2, ...cara }: Wall): PecaNoLugar {
  return { cara, forma: cara.door === null ? formaDoCaminho([{ x: x1, y: y1 }, { x: x2, y: y2 }], 0) : null }
}

const LUGAR_DO_DESENHO: ReadonlySet<string> = new Set(['points', 'pontosChave', 'x', 'y', 'w', 'h', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'radius', 'rx', 'ry'])

function desenhoNoLugar(d: Drawing): PecaNoLugar {
  const cara = Object.entries(d).filter(([chave]) => !LUGAR_DO_DESENHO.has(chave))
  if (d.kind === 'text') return { cara, forma: null }
  const { points, closed } = drawingOutline(d)
  return { cara, forma: 'filled' in d && d.filled ? formaDaArea(points) : formaDoCaminho(closed ? fechado(points) : points, d.width) }
}

type Mudou<T> = (era: T, eh: T) => boolean
export interface MudancasAVista {
  readonly chao: Mudou<FloorPiece>
  readonly linha: Mudou<MapLine>
  readonly sala: Mudou<Region>
  readonly parede: Mudou<Wall>
  readonly desenho: Mudou<Drawing>
}

/** A regra `mudouAVista` da lembrança (`memoriaDaPlanta.ts`) para cada tipo de peça da planta. */
export function mudancasAVista(olhar: OlharDela): MudancasAVista {
  const pergunta = <T>(noLugar: (peca: T) => PecaNoLugar): Mudou<T> => (era, eh) => {
    const [a, b] = [noLugar(era), noLugar(eh)]
    if (a.forma === null || b.forma === null || JSON.stringify(a.cara) !== JSON.stringify(b.cara)) return true
    // A mesma peça, em outro objeto: vale a de agora, e a pergunta não se repete.
    return JSON.stringify(era) === JSON.stringify(eh) || mudouAVista(a.forma, b.forma, olhar)
  }
  return { chao: pergunta(chaoNoLugar), linha: pergunta(linhaNoLugar), sala: pergunta(salaNoLugar), parede: pergunta(paredeNoLugar), desenho: pergunta(desenhoNoLugar) }
}
