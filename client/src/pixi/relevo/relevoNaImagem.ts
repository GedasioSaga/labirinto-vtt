import type { Rectangle } from 'pixi.js'
import type { MapData } from '../../types/map'
import { relevoDoMapa } from './relevoDoMapa'
import { relevoAParte, relevoSoCores, type RelevoPintado } from './relevoNoPalco'

/** O relevo de uma imagem exportada. `nitida: false` (a miniatura): só as cores. `null` = sem relevo no andar. */
export async function relevoDaImagem(map: MapData, piso: number, quadro: Pick<Rectangle, 'x' | 'y' | 'width' | 'height'>, escala: number, nitida: boolean): Promise<RelevoPintado | null> {
  const relevo = relevoDoMapa(map, piso)
  if (relevo === null) return null
  if (nitida) {
    try {
      return await relevoAParte(relevo, { minX: quadro.x, minY: quadro.y, maxX: quadro.x + quadro.width, maxY: quadro.y + quadro.height }, escala)
    } catch (erro: unknown) {
      console.warn('[exportar] o relevo da imagem falhou; ele sai só com as cores', erro)
    }
  }
  return relevoSoCores(relevo)
}
