import { expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { subscribeToGridRedraw } from '../stores/gridSubscription'
import { useMapStore } from '../stores/mapStore'
import { createChangeGate, shapesLayerDeps, type ShapesLayer, type ShapesSnapshot } from './shapesRedraw'

/** 28/12/2026: ao mudar o tamanho do mapa, o chão, a grade e a borda ficavam do tamanho antigo até o próximo zoom. */
it('mudar só a largura do mapa acorda a grade e a borda e repinta o chão e a máscara da grade; arrastar a vista não', () => {
  useMapStore.getState().loadMap({
    ...createEmptyMap('m1', 'Mapa', 30, 20, 64),
    floor: [{ id: 'c1', op: 'add', shape: { kind: 'rect', cx: 960, cy: 640, w: 1920, h: 1280 }, modifiers: {} }],
  })
  const redesenhar = vi.fn()
  const parar = subscribeToGridRedraw(redesenhar)
  const camadas: readonly ShapesLayer[] = ['floor', 'gridMask']
  const portoes = camadas.map((camada) => ({ camada, mudou: createChangeGate() }))
  const repintam = () => {
    const { map, selection, activeTool, selectedConcealZoneId, selectedPinId } = useMapStore.getState()
    const vista: ShapesSnapshot = { map, selection, activeTool, selectedConcealZoneId, selectedPinId, travel: [], cameraScale: 1, rendererResolution: 1, rotatingRoom: false }
    return portoes.filter(({ camada, mudou }) => mudou(shapesLayerDeps(camada, vista))).map(({ camada }) => camada)
  }
  expect(repintam()).toEqual(['floor', 'gridMask'])

  useMapStore.getState().setMapSize(20, 20)

  expect(redesenhar).toHaveBeenCalledTimes(1)
  expect(repintam()).toEqual(['floor', 'gridMask'])
  expect(repintam()).toEqual([])
  parar()
})
