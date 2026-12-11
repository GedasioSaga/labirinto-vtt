import type { ComponentProps } from 'react'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import type { Drawing, DrawingCap, DrawingDash, Region } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** As props do desenho, do texto e do caminho no painel de propriedades (o selecionado ou a preferência do próximo). */
export type PropsDoDesenhoNoPainel = Pick<
  PropsDoPainel,
  'lineCap' | 'lineShape' | 'fill' | 'drawingStyle' | 'pathStyle' | 'selectedTextLabel' | 'textLabel'
>

type TextoNoMapa = Extract<Drawing, { kind: 'text' }>

/** O que as props do desenho leem do App: o desenho e a região selecionados e as preferências da próxima forma. */
export interface ContextoDoDesenhoNoPainel
  extends Pick<
    MapStoreState,
    | 'activeTool'
    | 'drawCap'
    | 'drawDash'
    | 'regionFillEnabled'
    | 'drawColor'
    | 'drawWidth'
    | 'drawFilled'
    | 'drawFillAlpha'
    | 'drawFontSize'
    | 'drawFontFamily'
    | 'pathColor'
    | 'pathWidthCells'
  > {
  selectedDrawing: Drawing | null
  selectedTextLabel: TextoNoMapa | null
  selectedRegion: Region | null
  liveSliderChange: (key: string, applyLive: () => void) => void
}

/** Os controles do desenho: cada mudança no selecionado passa pelo histórico (Ctrl+Z), como antes de sair do App. */
export function propsDoDesenhoNoPainel(ctx: ContextoDoDesenhoNoPainel): PropsDoDesenhoNoPainel {
  const { activeTool, selectedDrawing, selectedTextLabel, selectedRegion, liveSliderChange } = ctx
  const { drawCap, drawDash, regionFillEnabled, drawColor, drawWidth, drawFilled, drawFillAlpha, drawFontSize, drawFontFamily, pathColor, pathWidthCells } = ctx
  const acoes = useMapStore.getState()

  const handleTextChange = (text: string) => {
    if (!selectedTextLabel) return
    acoes.updateTextLabel(selectedTextLabel.id, { text })
  }

  const handleTextColorChange = (color: string) => {
    if (!selectedTextLabel) return
    acoes.updateTextLabel(selectedTextLabel.id, { color })
  }

  const handleTextFontSizeChange = (fontSize: number) => {
    if (!selectedTextLabel) return
    acoes.updateTextLabel(selectedTextLabel.id, { fontSize })
  }

  const handleTextFontFamilyChange = (fontFamily: string) => {
    if (!selectedTextLabel) return
    acoes.setTextFontFamily(selectedTextLabel.id, fontFamily)
  }

  return {
    lineCap:
      activeTool === 'brush' || activeTool === 'line' || activeTool === 'curve'
        ? {
            cap: drawCap,
            onCapChange: acoes.setDrawCap,
            // Pincel não entra: a aparência do traço livre já é a
            // textura (caneta/lápis/marcador) — ver LineCapControls.
            dash: activeTool === 'brush' ? null : { dash: drawDash, onDashChange: acoes.setDrawDash },
          }
        : selectedDrawing && 'cap' in selectedDrawing
          ? {
              cap: selectedDrawing.cap ?? 'round',
              onCapChange: (cap: DrawingCap) => acoes.setDrawingCap(selectedDrawing.id, cap),
              dash:
                selectedDrawing.kind === 'line' || selectedDrawing.kind === 'curve'
                  ? {
                      dash: selectedDrawing.dash ?? 'solid',
                      onDashChange: (dash: DrawingDash) => acoes.setDrawingDash(selectedDrawing.id, dash),
                    }
                  : null,
            }
          : null,
    lineShape:
      selectedDrawing?.kind === 'line'
        ? { kind: 'line', onConvertToCurve: () => acoes.convertDrawingToCurve(selectedDrawing.id), onConvertToLine: null }
        : selectedDrawing?.kind === 'curve'
          ? {
              kind: 'curve',
              onConvertToCurve: () => acoes.convertDrawingToCurve(selectedDrawing.id),
              onConvertToLine: selectedDrawing.points.length === 2 ? () => acoes.convertDrawingToLine(selectedDrawing.id) : null,
            }
          : null,
    fill: selectedRegion
      ? { filled: selectedRegion.filled ?? true, onFilledChange: (f: boolean) => acoes.setRegionFilled(selectedRegion.id, f) }
      : selectedDrawing && 'filled' in selectedDrawing
        ? {
            filled: selectedDrawing.filled,
            onFilledChange: (f: boolean) => acoes.setDrawingFilled(selectedDrawing.id, f),
            fillAlpha: selectedDrawing.fillAlpha,
            // Onda 1, item 4 — ver liveSliderChange no App.
            onFillAlphaChange: (a: number) =>
              liveSliderChange(`drawing-fillalpha-${selectedDrawing.id}`, () =>
                useMapStore.getState().setDrawingFillAlphaLive(selectedDrawing.id, a),
              ),
          }
        : { filled: regionFillEnabled, onFilledChange: acoes.setRegionFillEnabled },
    drawingStyle: selectedDrawing && selectedDrawing.kind !== 'text' ? {
      // Desenho já selecionado: o painel edita ELE, não a preferência do próximo.
      target: 'selected',
      color: selectedDrawing.color,
      onColorChange: (c: string) =>
        liveSliderChange(`drawing-color-${selectedDrawing.id}`, () =>
          useMapStore.getState().setDrawingColorLive(selectedDrawing.id, c),
        ),
      width: selectedDrawing.width,
      onWidthChange: (w: number) =>
        liveSliderChange(`drawing-width-${selectedDrawing.id}`, () =>
          useMapStore.getState().setDrawingWidthLive(selectedDrawing.id, w),
        ),
      filled: drawFilled,
      onFilledChange: acoes.setDrawFilled,
      fillAlpha: drawFillAlpha,
      onFillAlphaChange: acoes.setDrawFillAlpha,
      showFilled: false,
      showWidth: true,
      fontSize: drawFontSize,
      onFontSizeChange: acoes.setDrawFontSize,
      fontFamily: drawFontFamily,
      onFontFamilyChange: acoes.setDrawFontFamily,
      showFontSize: false,
    } : {
      color: drawColor,
      onColorChange: acoes.setDrawColor,
      width: drawWidth,
      onWidthChange: acoes.setDrawWidth,
      filled: drawFilled,
      onFilledChange: acoes.setDrawFilled,
      fillAlpha: drawFillAlpha,
      onFillAlphaChange: acoes.setDrawFillAlpha,
      showFilled: activeTool === 'circle' || activeTool === 'ellipse' || activeTool === 'rect' || activeTool === 'polygon',
      showWidth: activeTool !== 'text',
      fontSize: drawFontSize,
      onFontSizeChange: acoes.setDrawFontSize,
      fontFamily: drawFontFamily,
      onFontFamilyChange: acoes.setDrawFontFamily,
      showFontSize: activeTool === 'text',
    },
    pathStyle: {
      color: pathColor,
      onColorChange: acoes.setPathColor,
      widthCells: pathWidthCells,
      onWidthCellsChange: acoes.setPathWidthCells,
    },
    selectedTextLabel: selectedTextLabel,
    textLabel: {
      onTextChange: handleTextChange,
      onColorChange: handleTextColorChange,
      onFontSizeChange: handleTextFontSizeChange,
      onFontFamilyChange: handleTextFontFamilyChange,
    },
  }
}
