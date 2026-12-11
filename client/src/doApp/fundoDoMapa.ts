import { convertFileSrc } from '@tauri-apps/api/core'
import { loadImagePixels } from '../lib/imagePixels'
import { layoutMapFrame, MINIMAP_FRAME_STYLE } from '../lib/mapFrame'
import { buildMinimapFromImage, MINIMAP_IMAGE_DEFAULTS } from '../lib/minimapFromImage'
import { traceMapDetails } from '../lib/traceDetails'
import { traceFloorPieces } from '../lib/traceImage'
import { fitTitleFont } from '../pixi/frameTitle'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData } from '../types/map'
import { reportFileError } from './ajudantesDoEditor'

/** "Chão", "Linhas e portas" e "Recriar minimapa" a partir da imagem de fundo (menu Arquivo do livro do mestre). */
export interface AcoesDoFundo {
  handleFloorFromBackground: () => Promise<void>
  handleDetailsFromBackground: () => Promise<void>
  handleMinimapFromBackground: () => Promise<void>
}

/** O mapa aberto: a imagem de fundo dele é a fonte, e a moldura dele ganha a fonte do título. */
export function acoesDoFundo(map: MapData): AcoesDoFundo {
  const { addFloorPieces, addMapDetails, applyMinimapTrace, setMapFrame } = useMapStore.getState()

  /**
   * "Chão a partir da imagem de fundo": lê os pixels da MESMA imagem que
   * `redrawBackground` (PixiCanvas.tsx) desenha em (0,0) sem escala — então
   * pixel da imagem === px de mundo, sem conversão. Todas as peças entram
   * numa entrada de histórico só (`addFloorPieces`). Falha de carga vira
   * toast, nunca silêncio.
   */
  const handleFloorFromBackground = async () => {
    if (map.background.type !== 'image' || !map.background.src) return
    try {
      const pixels = await loadImagePixels(convertFileSrc(map.background.src))
      const pieces = traceFloorPieces(pixels.data, pixels.width, pixels.height, {}, () => crypto.randomUUID())
      if (pieces.length === 0) {
        useToastStore.getState().push('info', 'Nenhum chão encontrado na imagem de fundo.')
        return
      }
      addFloorPieces(pieces)
      useToastStore.getState().push('info', `Chão criado a partir da imagem: ${pieces.length} peças.`)
    } catch (err) {
      reportFileError('criar o chão a partir da imagem de fundo', err)
    }
  }

  /** "Linhas e portas a partir da imagem de fundo" — mesmo contrato de `handleFloorFromBackground`, 1 undo. */
  const handleDetailsFromBackground = async () => {
    if (map.background.type !== 'image' || !map.background.src) return
    try {
      const pixels = await loadImagePixels(convertFileSrc(map.background.src))
      const { lines, markers } = traceMapDetails(pixels.data, pixels.width, pixels.height, {}, () => crypto.randomUUID())
      if (lines.length === 0 && markers.length === 0) {
        useToastStore.getState().push('info', 'Nenhuma linha ou porta encontrada na imagem de fundo.')
        return
      }
      addMapDetails(lines, markers)
      useToastStore.getState().push('info', `Criadas ${lines.length} linhas e ${markers.length} portas a partir da imagem.`)
    } catch (err) {
      reportFileError('criar linhas e portas a partir da imagem de fundo', err)
    }
  }

  /**
   * "Recriar minimapa a partir da imagem de fundo": pipeline completo
   * (lib/minimapFromImage.ts) — chão, linhas, portas, pontilhado, detalhes
   * escuros e calibração do contorno — aplicado em 1 undo, já com o render
   * fiel ligado. Roda no thread principal e leva alguns segundos.
   */
  const handleMinimapFromBackground = async () => {
    if (map.background.type !== 'image' || !map.background.src) return
    try {
      useToastStore.getState().push('info', 'Recriando o minimapa a partir da imagem — pode levar alguns segundos.')
      const pixels = await loadImagePixels(convertFileSrc(map.background.src))
      // Deixa o aviso aparecer antes do cálculo pesado travar o thread.
      await new Promise((resolve) => setTimeout(resolve, 50))
      const options = { ...MINIMAP_IMAGE_DEFAULTS, rect: { x: 0, y: 0, w: pixels.width, h: pixels.height } }
      const result = buildMinimapFromImage(pixels.data, pixels.width, pixels.height, options, () => crypto.randomUUID())
      if (result.pieces.length === 0) {
        useToastStore.getState().push('info', 'Nenhum chão encontrado na imagem de fundo.')
        return
      }
      applyMinimapTrace(result.pieces, result.lines, result.markers, {
        fillColor: options.floorColor,
        strokeColor: options.strokeColor,
        strokeWidth: result.strokeWidth,
        strokeAlpha: options.strokeAlpha,
        lineAlpha: options.lineAlpha,
        renderMode: 'raster',
      })
      // Com moldura: escolhe a fonte do título comparando com a própria imagem (pixi/frameTitle.ts).
      if (map.frame) {
        const layout = layoutMapFrame(map.frame.w, map.frame.h, map.frame.title)
        const titleFont = fitTitleFont(
          pixels.data,
          pixels.width,
          pixels.height,
          layout,
          map.frame.x - layout.content.x,
          map.frame.y - layout.content.y,
          MINIMAP_FRAME_STYLE.titleBarFill,
        )
        if (titleFont) setMapFrame({ ...map.frame, titleFont })
      }
      useToastStore
        .getState()
        .push('info', `Minimapa recriado: ${result.pieces.length} peças, ${result.lines.length} linhas, ${result.markers.length} marcadores.`)
    } catch (err) {
      reportFileError('recriar o minimapa a partir da imagem de fundo', err)
    }
  }

  return { handleFloorFromBackground, handleDetailsFromBackground, handleMinimapFromBackground }
}
