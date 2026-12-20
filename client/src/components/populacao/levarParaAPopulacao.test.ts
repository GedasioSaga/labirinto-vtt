/**
 * "LEVAR PARA A POPULAÇÃO" pelas duas stores (Cidade viva, parte 6, fatia d): a zona nasce na cidade (um passo da
 * população), a área aponta para ela (um passo do mapa), o passo da gente vê os mesmos valores e a aba abre a zona.
 * O Ctrl+Z do mapa devolve o arquivo da cena igual ao de antes, byte a byte.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => ''),
  readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })),
  remove: vi.fn(async () => undefined),
  copyFile: vi.fn(async () => undefined),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => 'C:/appdata'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))

const { useAdventureStore } = await import('../../stores/adventureStore')
const { useMapStore } = await import('../../stores/mapStore')
const { useLivroDoMestreStore } = await import('../../stores/livroDoMestreStore')
const { parseAdventure } = await import('../../lib/adventure')
const { createEmptyMap } = await import('../../lib/mapFactory')
const { serializeMap } = await import('../../lib/mapFile')
const { mapaComAsZonas } = await import('../../lib/vida/gente/area')
const { efetivoDaArea, zonasDaCampanha } = await import('../../regras/populacao/efetivo')
const { levarParaAPopulacao } = await import('./levarParaAPopulacao')
type Region = import('../../types/map').Region
type MapData = import('../../types/map').MapData

function sala(id: string, nome: string, x: number): Region {
  return { id, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [{ x, y: 0 }, { x: x + 400, y: 0 }, { x: x + 400, y: 300 }, { x, y: 300 }] }
}

function cena(): MapData {
  return {
    ...createEmptyMap('m_vila', 'Vila', 30, 10, 50),
    regions: [sala('taverna', 'Taverna', 0), sala('praca', 'Praça', 500), sala('beco', 'Beco', 1000)],
    gente: [
      { id: 'g-taverna', sala: 'taverna', quantidade: 40, fazer: 'assiste', senta: { ligado: true, chance: 30, quantos: 50, minS: 10, maxS: 40 } },
      { id: 'g-praca', sala: 'praca', quantidade: 24 },
      { id: 'g-beco', sala: 'beco', quantidade: 12, fazer: 'fila', susto: { ligado: false, volta: 120 } },
    ],
  }
}

const loja = () => useAdventureStore.getState()

/** Os valores que o passo usa de uma área da cópia (que já traz os da zona escritos nela). */
function valores(area: NonNullable<MapData['gente']>[number]) {
  const e = efetivoDaArea(area)
  return { quantidade: e.quantidade, ligada: e.ligada, fazer: e.fazer, porHora: e.porHora, senta: e.senta, susto: e.susto, balanco: e.balanco }
}

describe('levar a sala de antes para a População', () => {
  beforeEach(() => {
    const aventura = parseAdventure(JSON.stringify({ version: 1, id: 'adv_vila', name: 'Vila', startSceneId: 'vila', scenes: [{ id: 'vila', name: 'Vila', file: 'scenes/vila/map.json' }] }))
    useAdventureStore.setState({ adventure: aventura, structureDirty: false, historicoDaPopulacao: null })
    useMapStore.getState().loadMap(cena())
  })

  it('a zona nasce com os valores da Taverna, a área aponta para ela, o passo vê o mesmo e o Ctrl+Z do mapa devolve a cena byte a byte', () => {
    const cidadeId = loja().criarCidade({ nome: 'Vila do Vau', semente: 'vau', epoca: 'medieval', moradores: 10 })
    if (cidadeId === null) throw new Error('a vila não nasceu')
    const arquivoAntes = serializeMap(useMapStore.getState().map)
    const passoAntes = mapaComAsZonas(useMapStore.getState().map, zonasDaCampanha(loja().adventure?.populacao)).gente
    const passosDaPopulacao = loja().historicoDaPopulacao?.passado.length ?? 0
    const passosDoMapa = useMapStore.getState().past.length

    const zonaId = levarParaAPopulacao('g-taverna', cidadeId)
    if (zonaId === null) throw new Error('não levou')
    expect(loja().historicoDaPopulacao?.passado.length, 'um passo da população').toBe(passosDaPopulacao + 1)
    expect(useMapStore.getState().past.length, 'um passo do mapa').toBe(passosDoMapa + 1)
    const zona = loja().adventure?.populacao?.cidades[0]?.zonas.find((z) => z.id === zonaId)
    expect(zona).toMatchObject({ nome: 'Taverna', padrao: 'medio', moradores: 40, lotacao: 40, fazer: 'assiste', senta: { ligado: true, chance: 30, quantos: 50, minS: 10, maxS: 40 } })
    const gente = useMapStore.getState().map.gente ?? []
    expect(gente.map((a) => a.zona), 'só a Taverna foi levada').toEqual([zonaId, undefined, undefined])
    // O que o passo da gente lê (a cópia com as zonas e o teto, já com os valores escritos) vale o mesmo de antes.
    const passoDepois = mapaComAsZonas(useMapStore.getState().map, zonasDaCampanha(loja().adventure?.populacao)).gente ?? []
    expect(passoDepois.map(valores)).toEqual((passoAntes ?? []).map(valores))
    expect(useLivroDoMestreStore.getState().zonaPedida, 'a aba abre a zona nova').toBe(zonaId)

    useMapStore.getState().undo()
    expect(serializeMap(useMapStore.getState().map), 'o Ctrl+Z do mapa devolve a cena igual').toBe(arquivoAntes)
  })
})
