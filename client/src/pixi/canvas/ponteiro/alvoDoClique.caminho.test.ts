import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { virarNovo } from '../../../regras/pinos/molde'
import { novaTrilha, porTrilha } from '../../../regras/pinos/trilha'
import { useMaoDosPinos } from '../../../stores/maoDosPinosStore'
import { useMapStore } from '../../../stores/mapStore'
import type { Pin } from '../../../types/map'
import { criarEstadoDoGesto } from '../estadoDoGesto'
import { criarAlvoDoClique } from './alvoDoClique'

/** "Ligar clicando no mapa": enquanto o caminho se liga, o clique no vazio é do gesto. Sem isso o pino aberto fechava, e o Pronto sumia com o painel. */
describe('ligar um caminho clicando no mapa', () => {
  it('o clique no pino o põe no fio; o clique no vazio não solta o pino aberto; terminado, o vazio volta a ser do editor', () => {
    const pino = (id: string, x: number): Pin => virarNovo({ id, x, y: 100, kind: 'exclamacao', description: '', image: null })
    const daEstatua = pino('estatua', 100)
    const map = { ...porTrilha(createEmptyMap('m', 'Pinos', 40, 40, 50), novaTrilha('fio', 'Fio', 0)), pins: [daEstatua, pino('bau', 500)] }
    useMapStore.getState().loadMap(map)
    useMapStore.getState().setSelectedPin(daEstatua.id)
    const { tocarNosPinos } = criarAlvoDoClique({
      camera: { x: 0, y: 0, scale: 1 },
      doPisoEmEdicao: (m) => m,
      gesto: criarEstadoDoGesto(),
      pinosNoToque: () => undefined,
      selosDoPiso: () => [],
      pinosNovos: { pinoEm: ({ x }) => (x === 500 ? 'bau' : null), tocar: () => false },
      applyCamera: () => undefined,
    })
    const passos = (): (string | undefined)[] | undefined => useMapStore.getState().map.trilhasDePinos?.[0].passos.map(({ pinId }) => pinId)

    useMaoDosPinos.getState().ligar('fio')
    expect([tocarNosPinos({ x: 900, y: 900 }), passos(), useMapStore.getState().selectedPinId], 'no vazio').toEqual([true, [], 'estatua'])
    expect([tocarNosPinos({ x: 500, y: 100 }), passos()], 'no baú').toEqual([true, ['bau']])
    useMaoDosPinos.getState().ligar(null)
    expect(tocarNosPinos({ x: 900, y: 900 }), 'sem ligar').toBe(false)
  })
})
