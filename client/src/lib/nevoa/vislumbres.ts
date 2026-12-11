/**
 * VISLUMBRES PELAS ABERTURAS: o pedaço de dentro do prédio fechado que o jogador vê pela porta ou janela aberta.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import { type Box, type BoxedRing, boxRings, type ClosedRoof } from './caixas'
import type { MapData, RegionPoint, Token, Wall } from '../../types/map'
import { type Segment, wallLetsSightThrough } from '../visibility'
import { wallLineSamples } from './amostras'
import { pointOnPolygonBorder } from '../roomNesting'
import { distanceToWall, DOOR_REACH_CELLS, tokenRadiusOf } from '../doorReach'
import { REVEAL_BRUSH_CELL } from '../revealBrushCell'

/** Cone pelo vão de UMA ficha do jogador num prédio de teto fechado (`PlayerMapView.glimpses`). */
export interface Glimpse {
  roof: ClosedRoof
  /** Olhar da ficha pela conta do jogador, com a mobília DESTE prédio no caminho. */
  sight: BoxedRing[]
  /** Olhar da mesma ficha pela conta da autoridade: o cone nunca passa dele. */
  authority: BoxedRing[]
  /** Onde procurar as células do cone: caixa do prédio ∩ caixa do olhar. */
  box: Box
}

/** Folga, em px de mundo, para a janela desenhada à mão contar como da BORDA do prédio. */
const OPENING_BORDER_TOLERANCE = 2
/** Teto de células por cone: prédio absurdo (ou coordenada torta) não trava o host — erra para o lado de esconder. */
const MAX_GLIMPSE_CELLS = 250_000

interface GlimpseInput {
  map: MapData
  roofs: readonly ClosedRoof[]
  /** As paredes como o jogador as conhece (porta secreta já virou parede). */
  walls: readonly Wall[]
  tokens: readonly Token[]
  /**
   * Olhar da ficha de índice `index` (o de `tokens`) pela conta da autoridade,
   * no escuro DESTE prédio: o cone nunca passa dele.
   */
  authorityFor: (roof: ClosedRoof, token: Token, index: number) => RegionPoint[][]
  /** Olhar da ficha pela conta do jogador (`segments`), no mesmo escuro de `authorityFor`. */
  sightFor: (roof: ClosedRoof, token: Token, segments: Segment[]) => RegionPoint[][]
  peekDoorIds: ReadonlySet<string> | undefined
  /** Obstáculos do olhar de quem está do lado de fora deste prédio. */
  segmentsFor: (roof: ClosedRoof) => Segment[]
}

/**
 * JANELA, PORTA ABERTA, GRADE E ESPIAR em prédio de teto fechado. Vão é uma
 * parede da BORDA do prédio que a visão atravessa (`wallLetsSightThrough`); a
 * ficha está JUNTO dele na mesma distância de alcançar uma porta
 * (`DOOR_REACH_CELLS` além da borda da ficha). Só essa ficha ganha cone — de
 * longe, o prédio é telhado, mesmo com a janela à vista. Sem grade válida no
 * mapa, nenhum cone: na dúvida, o teto fica fechado.
 */
export function glimpsesThroughOpenings(input: GlimpseInput): Glimpse[] {
  const { map, roofs, walls, tokens } = input
  const grid = map.grid
  if (tokens.length === 0 || roofs.length === 0 || !Number.isFinite(grid) || grid <= 0) return []
  const out: Glimpse[] = []
  for (const roof of roofs) {
    if (roof.broken) continue
    const openings = walls.filter(
      (w) => wallLetsSightThrough(w, input.peekDoorIds) && wallLineSamples(w).every((p) => pointOnPolygonBorder(p, roof.points, OPENING_BORDER_TOLERANCE)),
    )
    if (openings.length === 0) continue
    let segments: Segment[] | null = null
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i]
      const reach = tokenRadiusOf(token, grid) + grid * DOOR_REACH_CELLS
      if (!openings.some((w) => distanceToWall(token, w) <= reach)) continue
      if (segments === null) segments = input.segmentsFor(roof)
      const sight = boxRings(input.sightFor(roof, token, segments))
      const authority = boxRings(input.authorityFor(roof, token, i))
      if (sight.length === 0 || authority.length === 0) continue
      // No escuro o olhar são vários anéis: a caixa de busca cobre todos.
      const box = {
        minX: Math.max(roof.minX, Math.min(...sight.map((b) => b.minX))),
        minY: Math.max(roof.minY, Math.min(...sight.map((b) => b.minY))),
        maxX: Math.min(roof.maxX, Math.max(...sight.map((b) => b.maxX))),
        maxY: Math.min(roof.maxY, Math.max(...sight.map((b) => b.maxY))),
      }
      if (box.minX > box.maxX || box.minY > box.maxY) continue
      out.push({ roof, sight, authority, box })
    }
  }
  return out
}

/** Células do pincel (`REVEAL_BRUSH_CELL`) nas caixas cujo CENTRO passa em `test`. Caixa grande demais não entra. */
export function cellsWhere(boxes: readonly Box[], test: (point: RegionPoint) => boolean): string[] {
  const keys = new Set<string>()
  for (const box of boxes) {
    const col0 = Math.floor(box.minX / REVEAL_BRUSH_CELL)
    const col1 = Math.floor(box.maxX / REVEAL_BRUSH_CELL)
    const row0 = Math.floor(box.minY / REVEAL_BRUSH_CELL)
    const row1 = Math.floor(box.maxY / REVEAL_BRUSH_CELL)
    const count = (col1 - col0 + 1) * (row1 - row0 + 1)
    if (!Number.isFinite(count) || count > MAX_GLIMPSE_CELLS) continue
    for (let col = col0; col <= col1; col += 1) {
      for (let row = row0; row <= row1; row += 1) {
        const center = { x: (col + 0.5) * REVEAL_BRUSH_CELL, y: (row + 0.5) * REVEAL_BRUSH_CELL }
        if (test(center)) keys.add(`${col},${row}`)
      }
    }
  }
  return [...keys]
}
