/**
 * "FAZER UM MAPA DAQUI" do lado da mesa (24/12/2026, plano P6): o mapa nasce
 * salvo, na pasta, sem tocar no que está aberto, e o pedido repetido não faz outro.
 */
import { expect, it, vi } from 'vitest'
import type { IndiceDasPastas } from '../../lib/pastasDeMapas'
import type { MapData } from '../../types/map'

const disco = vi.hoisted(() => ({ salvos: [] as unknown[], indice: { pastas: [{ id: 'pasta-1', nome: 'Ilhas' }], mapas: [] } as unknown }))
vi.mock('@tauri-apps/api/path', async (original) => ({ ...(await original<typeof import('@tauri-apps/api/path')>()), join: async (...partes: string[]) => partes.join('/') }))
vi.mock('../../lib/fsDaJanela', async (original) => ({
  ...(await original<typeof import('../../lib/fsDaJanela')>()),
  exists: async (caminho: string) => (disco.salvos as MapData[]).some((mapa) => caminho === `maps/${mapa.id}/map.json`),
}))
vi.mock('../../lib/mapFileIO', async (original) => ({
  ...(await original<typeof import('../../lib/mapFileIO')>()),
  mapDirFor: async (id: string) => `maps/${id}`,
  listSavedMaps: async () => [{ id: 'map_velho', name: 'Praia' }],
  saveMapToAppData: async (mapa: MapData) => void disco.salvos.push(mapa),
}))
vi.mock('../../lib/pastasDeMapas', async (original) => ({
  ...(await original<typeof import('../../lib/pastasDeMapas')>()),
  mudarIndiceDasPastas: async (mudar: (indice: IndiceDasPastas) => IndiceDasPastas) => (disco.indice = mudar(disco.indice as IndiceDasPastas)),
}))

const { useMapStore } = await import('../../stores/mapStore')
const { fazerMapa } = await import('./mapaQueNasce')

const CHAVE = 'map_00000000-0000-4000-8000-000000000001'

it('nasce salvo, com nome próprio, na pasta da campanha, e clicar de novo não faz outro', async () => {
  const aberto = useMapStore.getState().map
  const pedido = { chave: CHAVE, nome: 'Praia', pasta: { id: 'pasta-1' }, fundo: null }
  expect(await fazerMapa(pedido)).toBeNull()
  expect(await fazerMapa(pedido)).toBeNull()
  expect(disco.salvos).toHaveLength(1)
  expect(disco.salvos[0]).toMatchObject({ id: CHAVE, name: 'Praia (2)', width: 30, height: 20, tokens: [], pins: [] })
  expect(disco.indice).toMatchObject({ mapas: [{ chave: CHAVE, pastaId: 'pasta-1' }] })
  // A mesa aberta fica como estava.
  expect(useMapStore.getState().map).toBe(aberto)
})
