/** O fantasma do último avistamento: onde a ficha foi vista pela última vez (saiu do `PlayerView.tsx`, Fase 3). */
import { Container, Graphics, Text } from 'pixi.js'
import { TOKEN_NAME_FILL_COLOR, TOKEN_NAME_OUTLINE_COLOR } from '../../pixi/constants'
import { tokenLabelTop } from '../../pixi/drawTokenHealth'
import type { LastSeenGhost } from '../lastSeen'
import { LABEL_FONT_SIZE, tokenRadius } from './fichas'

/**
 * ÚLTIMO AVISTAMENTO (`lastSeen.ts`): contorno tracejado e apagado, sem foto
 * nem cor, no ponto em que a ficha foi vista pela última vez — lê como
 * lembrança, nunca como a ficha de verdade. Traço e seta em px de TELA.
 */
export const GHOST_COLOR = 0xd1d5db
export const GHOST_ALPHA = 0.6
export const GHOST_LINE_PX = 1.5
export const GHOST_DASHES = 12
/** Parte de cada trecho do círculo que é traço; o resto é vão. */
export const GHOST_DASH_FILL = 0.55
/** Seta da direção em que a ficha andava: folga até o contorno, comprimento e meia largura. */
export const GHOST_ARROW_GAP_PX = 3
export const GHOST_ARROW_LENGTH_PX = 6
export const GHOST_ARROW_HALF_WIDTH_PX = 4
export const GHOST_LABEL_ALPHA = 0.8

export interface GhostView {
  wrapper: Container
  outline: Graphics
  arrow: Graphics
  label: Text
  /** Raio, zoom e direção desenhados por último: igual = nada a repintar. */
  key: string | null
}

export function createGhostView(): GhostView {
  const wrapper = new Container()
  const outline = new Graphics()
  const arrow = new Graphics()
  const label = new Text({ text: '', style: { fontSize: LABEL_FONT_SIZE, fill: TOKEN_NAME_FILL_COLOR, stroke: { color: TOKEN_NAME_OUTLINE_COLOR, width: 3 } } })
  label.anchor.set(0.5, 0)
  label.alpha = GHOST_LABEL_ALPHA
  wrapper.addChild(outline, arrow, label)
  return { wrapper, outline, arrow, label, key: null }
}

export function paintGhostView(view: GhostView, ghost: LastSeenGhost, grid: number, cameraScale: number): void {
  const radius = tokenRadius(ghost, grid)
  view.label.position.set(0, tokenLabelTop(radius, false))
  const key = `${radius}@${cameraScale}@${ghost.heading ?? 'sem-direcao'}`
  if (key === view.key) return
  view.key = key
  const px = 1 / cameraScale
  const step = (2 * Math.PI) / GHOST_DASHES
  view.outline.clear()
  for (let k = 0; k < GHOST_DASHES; k += 1) {
    const from = k * step
    view.outline.moveTo(Math.cos(from) * radius, Math.sin(from) * radius).arc(0, 0, radius, from, from + step * GHOST_DASH_FILL)
  }
  view.outline.stroke({ width: GHOST_LINE_PX * px, color: GHOST_COLOR, alpha: GHOST_ALPHA })
  view.arrow.clear()
  view.arrow.visible = ghost.heading !== null
  if (ghost.heading === null) return
  const base = radius + GHOST_ARROW_GAP_PX * px
  const half = GHOST_ARROW_HALF_WIDTH_PX * px
  view.arrow.poly([base, -half, base + GHOST_ARROW_LENGTH_PX * px, 0, base, half]).fill({ color: GHOST_COLOR, alpha: GHOST_ALPHA })
  view.arrow.rotation = ghost.heading
}
