/**
 * PINCEL DE REVELAR NO CHÃO: o chão, a parede e o desenho cortados nas células que o pincel revelou, e o chão sem o nome dado pelo mestre.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { Drawing, FloorPiece, RegionPoint, Wall } from '../../types/map'
import { pieceBounds, pieceDistance } from '../floorSdf'
import { cellCenter } from '../concealBrush'
import { REVEAL_BRUSH_CELL } from '../revealBrushCell'
import { boxOf } from './caixas'
import { pointInRing } from '../floorContour'
import { obraQueSeVe } from '../../regras/cidade/mar/obraDaRua'

/**
 * Chão sem as peças escondidas, cacheado pelo array imutável `map.floor`: o
 * contorno do chão (visão) é cacheado pela referência. Mais de uma chave por
 * chão: a visão do jogador, o cone de cada prédio e o segundo recorte de quem
 * espia pela porta aberta (com o chão do prédio espiado) pedem recortes
 * diferentes no mesmo snapshot — com uma chave só um apagava o outro
 * (contorno refeito a cada passo).
 */
const playerFloorCache = new WeakMap<readonly unknown[], Map<string, unknown[]>>()
/** Recortes guardados por chão; passou disso, descarta o mais antigo (chão novo a cada edição, então é raro). */
const MAX_FLOOR_CUTS = 8

export function floorWithout(floor: FloorPiece[], hiddenIds: ReadonlySet<string>): FloorPiece[] {
  return listaSemIds(floor, hiddenIds)
}

/**
 * A lista sem os ids, guardada pela referência dela como `floorWithout` (a mesma
 * cache): as Salas e os desenhos que são chão na visão enviada (`regioesDaVisao`)
 * voltam na MESMA lista a cada recorte, e o contorno do chão segue cacheado.
 */
export function listaSemIds<T extends { id: string }>(lista: T[], hiddenIds: ReadonlySet<string>): T[] {
  if (hiddenIds.size === 0) return lista
  const key = [...hiddenIds].sort().join('|')
  let cuts = playerFloorCache.get(lista) as Map<string, T[]> | undefined
  const cached = cuts?.get(key)
  if (cached !== undefined) return cached
  const out = lista.filter((f) => !hiddenIds.has(f.id))
  if (cuts === undefined) {
    cuts = new Map()
    playerFloorCache.set(lista, cuts)
  }
  if (cuts.size >= MAX_FLOOR_CUTS) {
    const oldest = cuts.keys().next()
    if (oldest.done !== true) cuts.delete(oldest.value)
  }
  cuts.set(key, out)
  return out
}

/**
 * O pedaço de uma peça de chão ESCONDIDA que cai nas células que o pincel
 * revelou, como peça de blocos na grade do pincel (`REVEAL_BRUSH_CELL`, a
 * mesma origem de `cellKeyAt`). Célula entra quando o CENTRO dela está no
 * chão da peça. Nada da forma original atravessa — nem medida, nem ruído, nem
 * giro —, só as células pintadas: o resto da peça é o que a zona esconde.
 * Sem célula nenhuma no chão, `null`.
 */
export function floorInCells(piece: FloorPiece, cells: readonly string[]): FloorPiece | null {
  const b = pieceBounds(piece)
  const blocos: { col: number; row: number }[] = []
  for (const key of cells) {
    const c = cellCenter(key)
    if (c === null || c.x < b.minX || c.x > b.maxX || c.y < b.minY || c.y > b.maxY) continue
    if (pieceDistance(piece, c.x, c.y) > 0) continue
    blocos.push({ col: Math.floor(c.x / REVEAL_BRUSH_CELL), row: Math.floor(c.y / REVEAL_BRUSH_CELL) })
  }
  if (blocos.length === 0) return null
  const out: FloorPiece = { id: `${piece.id}~pincel`, shape: { kind: 'blocos', cell: REVEAL_BRUSH_CELL, cells: blocos }, op: piece.op, modifiers: {} }
  if (piece.fillColor !== undefined) out.fillColor = piece.fillColor
  // TERRENO (CHÃO E CAMINHO, 12/11/2026): o pedaço revelado guarda o material e o
  // "Conta como Chão" desligado — sem ele, um caminho que não limita passaria a limitar
  // nas células reveladas. A borda decorativa fica: a forma aqui é de células.
  if (piece.material !== undefined) out.material = piece.material
  if (piece.soPintura === true) out.soPintura = true
  if (piece.noFundo === true) out.noFundo = true
  // A moldura da plataforma no ar fica de fora: a beira seria a do pedaço pintado, e não a da plataforma.
  return out
}

/**
 * A peça de chão como o jogador a recebe: sem o NOME que o mestre deu à camada
 * ("Covil do dragão" contaria o que a sala é) e sem a escolha do mato da beira
 * dela (as peças de mato vão prontas). Cacheado pela peça — a store é
 * imutável, então a peça sem mudança volta o MESMO objeto e o "só o que mudou"
 * do pacote não reenvia o chão inteiro a cada recorte. Sem nenhum dos dois: a própria peça.
 */
const floorWithoutName = new WeakMap<FloorPiece, FloorPiece>()
export function floorPieceForPlayer(piece: FloorPiece): FloorPiece {
  if (piece.nome === undefined && piece.mato === undefined && piece.obra === undefined && piece.largo === undefined) return piece
  let out = floorWithoutName.get(piece)
  if (out === undefined) {
    out = { ...piece }
    delete out.nome
    delete out.mato
    // Que a rua dá a volta num parque ou numa praça, só o mestre sabe: ela vê a rua e o gramado.
    delete out.largo
    if (out.obra !== undefined) out.obra = obraQueSeVe(out.obra)
    floorWithoutName.set(piece, out)
  }
  return out
}

/** Passo, em px de mundo, da amostragem da parede que entra no pedaço pintado: um quarto da célula do pincel. */
const BRUSH_WALL_STEP = REVEAL_BRUSH_CELL / 4
/** Acima disto (parede de ~50 mil px) a parede não é recortada e não sai: erra para o lado de esconder. */
const BRUSH_WALL_MAX_STEPS = 20_000

/**
 * Trechos da parede em que as amostras passam em `shown`, como paredes
 * novas (`<id>~pincel<n>`). As pontas de cada trecho são amostras que
 * passaram, então o trecho nunca avança sobre o escondido: erra até um passo
 * para DENTRO. Coordenada não-finita ou parede enorme não sai.
 */
export function wallRunsWhere(wall: Wall, shown: (p: RegionPoint) => boolean): Wall[] {
  const steps = Math.ceil(Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) / BRUSH_WALL_STEP)
  if (!Number.isFinite(steps) || steps > BRUSH_WALL_MAX_STEPS) return []
  const n = Math.max(1, steps)
  const runs: Wall[] = []
  let start: RegionPoint | null = null
  let end: RegionPoint | null = null
  for (let i = 0; i <= n + 1; i += 1) {
    const t = i / n
    const p = i <= n ? { x: wall.x1 + (wall.x2 - wall.x1) * t, y: wall.y1 + (wall.y2 - wall.y1) * t } : null
    if (p !== null && shown(p)) {
      if (start === null) start = p
      end = p
      continue
    }
    // Amostra escondida (ou o fim da parede) fecha o trecho aberto.
    if (start !== null && end !== null && (start.x !== end.x || start.y !== end.y)) {
      runs.push({ ...wall, id: `${wall.id}~pincel${runs.length}`, x1: start.x, y1: start.y, x2: end.x, y2: end.y })
    }
    start = null
    end = null
  }
  return runs
}

/**
 * Pontos ao longo da parede a cada `BRUSH_WALL_STEP`, pontas inclusas — a
 * mesma malha de `wallRunsWhere`. `null` = coordenada não-finita ou parede
 * enorme: quem pergunta escolhe o lado de esconder.
 */
export function wallStepSamples(wall: Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>): RegionPoint[] | null {
  const steps = Math.ceil(Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) / BRUSH_WALL_STEP)
  if (!Number.isFinite(steps) || steps > BRUSH_WALL_MAX_STEPS) return null
  const n = Math.max(1, steps)
  return Array.from({ length: n + 1 }, (_, i) => ({ x: wall.x1 + ((wall.x2 - wall.x1) * i) / n, y: wall.y1 + ((wall.y2 - wall.y1) * i) / n }))
}

/** Contorno de uma forma: vértices em ordem; `closed` fecha o último no primeiro e a forma tem interior. */
export interface ShapeOutline {
  points: RegionPoint[]
  closed: boolean
}

/**
 * Passo, em px de mundo, da amostragem densa que pergunta se a forma tem
 * trecho escondido: meia célula do pincel, então toda célula que a forma
 * cobre por dentro recebe ao menos uma amostra.
 */
const BRUSH_SHAPE_STEP = REVEAL_BRUSH_CELL / 2
/** Acima disto a forma não é amostrada e conta como tendo trecho escondido: erra para o lado de esconder. */
const BRUSH_SHAPE_MAX_SAMPLES = 40_000
/** Lados do polígono que envolve círculo e elipse no contorno de desenho. */
const ELLIPSE_OUTLINE_SIDES = 16

/**
 * Algum ponto da forma cai em `hidden`? Amostra cada aresta a cada
 * `BRUSH_SHAPE_STEP` e, com a forma fechada, uma grade no interior. Forma
 * grande demais ou coordenada não-finita responde "sim".
 */
export function hasHiddenStretch(outline: ShapeOutline, hidden: (p: RegionPoint) => boolean): boolean {
  const pts = outline.points
  const box = boxOf(pts)
  if (box === null) return false
  if (pts.length === 1) return hidden(pts[0])
  let budget = BRUSH_SHAPE_MAX_SAMPLES
  const edges = outline.closed && pts.length >= 3 ? pts.length : pts.length - 1
  for (let i = 0; i < edges; i += 1) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / BRUSH_SHAPE_STEP))
    budget -= steps + 1
    if (!Number.isFinite(steps) || budget < 0) return true
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps
      if (hidden({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) return true
    }
  }
  if (!outline.closed || pts.length < 3) return false
  const cols = Math.ceil((box.maxX - box.minX) / BRUSH_SHAPE_STEP) + 1
  const rows = Math.ceil((box.maxY - box.minY) / BRUSH_SHAPE_STEP) + 1
  if (!Number.isFinite(cols * rows) || cols * rows > budget) return true
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const p = { x: box.minX + i * BRUSH_SHAPE_STEP, y: box.minY + j * BRUSH_SHAPE_STEP }
      if (pointInRing(p, pts) && hidden(p)) return true
    }
  }
  return false
}

/** Polígono que ENVOLVE a elipse (circunscrito): a amostragem nunca fica aquém da borda desenhada. */
function ellipseOutline(cx: number, cy: number, rx: number, ry: number): RegionPoint[] {
  const grow = 1 / Math.cos(Math.PI / ELLIPSE_OUTLINE_SIDES)
  return Array.from({ length: ELLIPSE_OUTLINE_SIDES }, (_, i) => {
    const a = (2 * Math.PI * i) / ELLIPSE_OUTLINE_SIDES
    return { x: cx + Math.cos(a) * rx * grow, y: cy + Math.sin(a) * ry * grow }
  })
}

/** O contorno de um desenho para `hasHiddenStretch`: traço aberto, forma com área fechada, texto no ponto de âncora. */
export function drawingOutline(drawing: Drawing): ShapeOutline {
  switch (drawing.kind) {
    case 'freehand':
    case 'curve':
    case 'path':
      return { points: drawing.points, closed: false }
    case 'line':
      return {
        points: [
          { x: drawing.x1, y: drawing.y1 },
          { x: drawing.x2, y: drawing.y2 },
        ],
        closed: false,
      }
    case 'text':
      return { points: [{ x: drawing.x, y: drawing.y }], closed: false }
    case 'polygon':
      return { points: drawing.points, closed: true }
    case 'circle':
      return { points: ellipseOutline(drawing.cx, drawing.cy, drawing.radius, drawing.radius), closed: true }
    case 'ellipse':
      return { points: ellipseOutline(drawing.cx, drawing.cy, drawing.rx, drawing.ry), closed: true }
    case 'rect':
      return {
        points: [
          { x: drawing.x, y: drawing.y },
          { x: drawing.x + drawing.w, y: drawing.y },
          { x: drawing.x + drawing.w, y: drawing.y + drawing.h },
          { x: drawing.x, y: drawing.y + drawing.h },
        ],
        closed: true,
      }
  }
}
