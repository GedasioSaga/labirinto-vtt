import type { Graphics } from 'pixi.js'
import type { MarcaDeTerreno } from '../regras/movimento/marcas'
import { CONVEYOR_CHEVRON_ALPHA, CONVEYOR_MARK_SCREEN_PX } from './drawConveyors'
import { WALL_COLOR } from './drawWalls'
import { pixelGrid, strokeWidthInWorld } from './pixelAlign'

/** TERRENO DIFÍCIL no editor do mestre: triângulos vazados, com o traço e a força das setas da esteira. Sem marca, limpa a camada. */
export function drawTerrenoDificil(graphics: Graphics, marcas: readonly MarcaDeTerreno[], cameraScale: number, rendererResolution: number): void {
  graphics.clear()
  if (marcas.length === 0) return
  for (const [a, b, c] of marcas) graphics.moveTo(a.x, a.y).lineTo(b.x, b.y).lineTo(c.x, c.y).closePath()
  const width = strokeWidthInWorld(pixelGrid(cameraScale, rendererResolution, CONVEYOR_MARK_SCREEN_PX))
  graphics.stroke({ width, color: WALL_COLOR, alpha: CONVEYOR_CHEVRON_ALPHA, cap: 'round', join: 'round' })
}
