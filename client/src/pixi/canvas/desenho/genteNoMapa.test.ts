/**
 * O CONE DO GUARDA DA CENA ANTERIOR (bug de 22/12/2026): com os NPCs pausados o relógio da vida não anda, e a troca de
 * cena não mudava o `vidaStore`. O desenho só ouvia ele, e o cone e a gente da cena de onde o mestre saiu ficavam no
 * mapa da outra.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { VidaNoDesenho } from '../../gente/camadaDaGente'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => {
    throw new Error('sem disco neste teste')
  }),
  readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })),
  remove: vi.fn(async () => undefined),
  copyFile: vi.fn(async () => undefined),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))

/** O último desenho mandado à camada: o que o mestre está vendo. */
let naTela: VidaNoDesenho | null = null
vi.mock('../../gente/camadaDaGente', async () => {
  const { Container } = await import('pixi.js')
  return {
    criarCamadaDaGente: () => ({
      container: new Container(),
      mostrar: (vida: VidaNoDesenho) => {
        naTela = vida
      },
      destruir: () => undefined,
    }),
  }
})

const { Container, Ticker } = await import('pixi.js')
const { useAdventureStore } = await import('../../../stores/adventureStore')
const { useMapStore } = await import('../../../stores/mapStore')
const { usePausaDosNpcsStore } = await import('../../../stores/pausaDosNpcsStore')
const { useVidaStore } = await import('../../../stores/vidaStore')
const { createEmptyMap } = await import('../../../lib/mapFactory')
const { criarGenteNoMapa } = await import('./genteNoMapa')

const GRID = 50

beforeEach(() => {
  vi.useFakeTimers()
  naTela = null
})

afterEach(() => {
  usePausaDosNpcsStore.getState().retomar()
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, GRID))
  useVidaStore.getState().reset()
  vi.useRealTimers()
})

it('o mestre vê a gente, os cones e as marcas do piso em que está, e a troca de piso troca a gente na hora', () => {
  const quarto = (id: string, piso: number) => ({ id, points: [{ x: 100, y: 100 }, { x: 500, y: 100 }, { x: 500, y: 500 }, { x: 100, y: 500 }], tag: '', fillColor: '#222', fillPattern: 'solid' as const, data: {}, room: { shape: 'rect' as const, name: id }, piso })
  const cama = (id: string, x: number, piso: number) => ({ id, x, y: 200, width: 50, height: 100, src: '', linkedMapPath: null, mobilia: 'catre' as const, piso })
  const guarda = { id: 'g', characterId: null, name: 'Guarda', x: 700, y: 700, size: 1, image: null, npc: true, piso: 1, vida: { jeito: 'guarda' as const } }
  useMapStore.getState().loadMap({
    ...createEmptyMap('m', 'Sobrado', 30, 20, GRID),
    regions: [quarto('baixo', 0), quarto('cima', 1), { ...quarto('sotao', 1), points: [{ x: 800, y: 100 }, { x: 1200, y: 100 }, { x: 1200, y: 500 }, { x: 800, y: 500 }] }],
    props: [cama('a', 200, 0), cama('b', 200, 1), cama('c', 300, 1)],
    tokens: [guarda],
    gente: [{ id: 'fundo', sala: 'sotao', quantidade: 4 }],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'baixo' }, moradores: 3 }] },
  })
  const desenho = criarGenteNoMapa({ camada: new Container(), marcas: new Container(), relogio: new Ticker(), reducedMotion: () => true, ondeEstaAFicha: () => null, aoMarcar: () => undefined })
  // Meio segundo de vida: a gente e os moradores já estão na cena.
  for (let i = 0; i < 6; i += 1) {
    vi.setSystemTime(Date.now() + 100)
    useVidaStore.getState().darPasso()
  }
  const moradores = [...useVidaStore.getState().gente.values()].flat().filter((f) => f.morador !== undefined)
  expect(moradores.map((f) => f.morador?.piso).sort()).toEqual([0, 1, 1])
  expect(naTela?.gente.map((g) => g.id)).toEqual(moradores.filter((f) => f.morador?.piso === 0).map((f) => f.id))
  expect(naTela?.cones).toEqual([])
  useMapStore.getState().setPisoAtivo(1)
  expect(naTela?.gente, 'os dois de cima e os quatro do sótão').toHaveLength(6)
  expect(naTela?.cones).toHaveLength(1)
  useMapStore.getState().setPisoAtivo(0)
  expect(naTela?.gente).toHaveLength(1)
  desenho.destruir()
})

it('com os NPCs pausados, trocar de cena tira o cone da cena anterior, e voltar o devolve', () => {
  const guarda = { id: 'g', characterId: null, name: 'Guarda', x: 500, y: 500, size: 1, image: null, npc: true, vida: { jeito: 'guarda' as const } }
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'Pátio', 30, 20, GRID), tokens: [guarda] })
  const desenho = criarGenteNoMapa({ camada: new Container(), marcas: new Container(), relogio: new Ticker(), reducedMotion: () => true, ondeEstaAFicha: () => null, aoMarcar: () => undefined })
  // A segunda cena nasce antes do tique, para a primeira já ter o id dela na aventura; de volta ao pátio, o guarda olha.
  const vila = useAdventureStore.getState().createScene('Vila', null)
  const [patio] = Object.keys(useAdventureStore.getState().cache)
  if (vila === null || patio === undefined) throw new Error('as duas cenas não nasceram')
  useAdventureStore.getState().switchScene(patio)
  useVidaStore.getState().darPasso()
  expect(naTela?.cones).toHaveLength(1)

  usePausaDosNpcsStore.getState().pausar()
  useAdventureStore.getState().switchScene(vila)
  expect(naTela?.cones).toEqual([])
  useAdventureStore.getState().switchScene(patio)
  expect(naTela?.cones).toHaveLength(1)
  desenho.destruir()
})
