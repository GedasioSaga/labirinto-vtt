import { expect, it, vi } from 'vitest'
import { contextoDeCamadas } from '../lib/camadas/consulta'
import { MODELO_PADRAO } from '../lib/camadas/padrao'
import { createEmptyMap } from '../lib/mapFactory'
import { subscribeToGridRedraw } from '../stores/gridSubscription'
import { useMapStore } from '../stores/mapStore'
import type { Wall } from '../types/map'
import { createChangeGate, shapesLayerDeps, type ShapesLayer, type ShapesSnapshot } from './shapesRedraw'
import { lugaresDaCena, NO_EDITOR } from './sombra/lugarDaPeca'
import { novasMedidas } from './sombra/medidas'
import { criarSombraDoChao, type CenaDoChao } from './sombra/sombraDoChao'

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

/** O bloco de sombra além da borda nova sai da conta dos que se repintam: a sombra dele ficava na tela, sem a peça. */
it('o mapa que encolhe leva junto a sombra do que estava além da borda nova', () => {
  const longe: Wall = { id: 'p', x1: 28 * 64, y1: 64, x2: 28 * 64, y2: 7 * 64, blocksLight: true, blocksMove: true, door: null }
  const camadas = contextoDeCamadas(createEmptyMap('m1', 'Mapa', 40, 20, 64))
  const comLargura = (larguraDoMapa: number): CenaDoChao => ({
    chave: 'cena',
    paredes: [longe],
    objetos: [],
    telhados: [],
    lugares: lugaresDaCena(NO_EDITOR, { modelo: MODELO_PADRAO, alfa: () => 1, pares: [] }, camadas.camadaDe, [longe], []),
    grid: 64,
    larguraDoMapa,
    alturaDoMapa: 20,
    pe: { largura: 0.8, forca: 1 },
    sol: null,
  })
  const vista = { x: -24 * 64, y: 0, escala: 1, largura: 512, altura: 512 }
  const sombra = criarSombraDoChao({ pedir: vi.fn(), medidas: novasMedidas() })
  const manchas = () => sombra.no.children.flatMap((camada) => camada.children).length
  sombra.definir(comLargura(40))
  sombra.pintar(vista, Infinity)
  expect(manchas()).toBe(1)

  sombra.definir(comLargura(20))
  sombra.pintar(vista, Infinity)

  expect(manchas()).toBe(0)
  sombra.destruir()
})
