import type { ComponentProps } from 'react'
import type { PincelNasCamadas } from '../components/FloorLayersList'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { selectionOfItem } from '../lib/selectionModel'
import { ruasDosBairros } from '../regras/cidade/ruas'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import type { FloorPiece, MapData } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** As props do chão (peça selecionada, estilo, moldura e camadas) e dos lados do polígono no painel de propriedades. */
export type PropsDoChaoNoPainel = Pick<PropsDoPainel, 'polygonSides' | 'selectedFloorPiece' | 'floorPieceControls' | 'floorStyle' | 'floorLayers'>

/** O que as props do chão leem do App. */
export interface ContextoDoChaoNoPainel extends Pick<MapStoreState, 'polygonSides'> {
  map: MapData
  selectedFloorPiece: FloorPiece | null
  selectedFloorIndex: number
  pincelNasCamadas: PincelNasCamadas | undefined
}

/** Os controles do chão: cada mudança na peça passa pelo histórico (Ctrl+Z), como antes de sair do App. */
export function propsDoChaoNoPainel(ctx: ContextoDoChaoNoPainel): PropsDoChaoNoPainel {
  const { map, polygonSides, selectedFloorPiece, selectedFloorIndex, pincelNasCamadas } = ctx
  const acoes = useMapStore.getState()
  return {
    polygonSides: {
      sides: polygonSides,
      onSidesChange: acoes.setPolygonSides,
    },
    selectedFloorPiece: selectedFloorPiece,
    floorPieceControls: {
      index: selectedFloorIndex,
      count: map.floor.length,
      grid: map.grid,
      onChange: (patch) => selectedFloorPiece && acoes.updateFloorPiece(selectedFloorPiece.id, patch),
      onReorder: (delta) => selectedFloorPiece && acoes.reorderFloorPiece(selectedFloorPiece.id, delta),
      // removeSelected (não removeFloorPiece) para também limpar a seleção.
      onRemove: acoes.removeSelected,
    },
    floorStyle: {
      style: map.floorStyle,
      onStyleChange: acoes.setFloorStyle,
      frame: map.frame,
      // Moldura nova envolve o mapa inteiro (moldura de mapa desenhado à mão); a recriação usa retângulo próprio.
      onFrameChange: (frame) => acoes.setMapFrame(frame),
      defaultFrameRect: { x: 0, y: 0, w: map.width * map.grid, h: map.height * map.grid },
      hasFloorContent: map.floor.length > 0 || map.lines.length > 0 || map.markers.length > 0,
    },
    floorLayers: {
      floor: map.floor,
      foraDaLista: map.cidade === undefined ? undefined : ruasDosBairros(map.cidade),
      floorFillColor: map.floorStyle.fillColor,
      selectedPieceId: selectedFloorPiece?.id ?? null,
      onSelect: (id) => acoes.setSelection(selectionOfItem({ kind: 'floor', id })),
      onToggleLock: (id, locked) => acoes.updateFloorPiece(id, { locked: locked || undefined }),
      onColorChange: (id, color) => acoes.updateFloorPiece(id, { fillColor: color }),
      onReorder: (id, delta) => acoes.reorderFloorPiece(id, delta),
      onToggleHidden: (id, hidden) => acoes.updateFloorPiece(id, { hidden: hidden || undefined }),
      onRename: (id, nome) => acoes.updateFloorPiece(id, { nome }),
      pincel: pincelNasCamadas,
    },
  }
}
