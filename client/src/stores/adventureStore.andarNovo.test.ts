/**
 * ANDAR NOVO HERDA E PERGUNTA (pedido de 07/12/2026: "criei um andar de baixo
 * e ficou com esse grid e esse negocio envolta, tem como desabilitar?"; a
 * resposta dele: "Ele herda e pergunta, além de da para desligar nas
 * configurações"). O andar que nasce da escada vem com a grade do andar de onde
 * ela sai, e "Trazer as paredes do prédio" desligado deixa só a escada par.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { MapData, Stair } from '../types/map'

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
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => 'C:/appdata'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))

const { useAdventureStore, subscribeToTravelLinks } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { useSessionStore } = await import('./sessionStore')
const { createEmptyMap, addRoom } = await import('../lib/mapFactory')
const { buildRoomFromDraft } = await import('../lib/drawingFactory')

subscribeToTravelLinks()

/** A escada desce, dentro da Casa: o andar novo é o de baixo. */
const ESCADA: Stair = { id: 'escada-terreo', shape: 'straight', direction: 'down', segments: [{ x1: 400, y1: 300, x2: 400, y2: 180 }], stepWidth: 64 }

/** Térreo com a Casa e a grade como o mestre deixou: desligada, hexagonal e vermelha. */
function terreoSemGrade(): MapData {
  const casa = buildRoomFromDraft('casa', ['c1', 'c2', 'c3', 'c4'], { x: 192, y: 128 }, { x: 576, y: 448 }, undefined, undefined, 'Casa')
  const vazio = createEmptyMap('map_raiz', 'Térreo', 30, 20, 64)
  const comGrade: MapData = {
    ...vazio,
    showGrid: false,
    gridShape: 'hex',
    gridSettings: { color: '#ff0000', opacity: 0.6, lineWidth: 2, lineStyle: 'dashed' },
  }
  return addRoom(comGrade, casa.region, casa.walls)
}

function montar(map: MapData): void {
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(map)
  useSessionStore.getState().markSaved()
  useAdventureStore.getState().createScene('Praça', null)
  const terreo = useAdventureStore.getState().adventure?.scenes[0].id ?? ''
  useAdventureStore.getState().switchScene(terreo)
  useMapStore.getState().addStair(ESCADA)
}

function mapaDoFundo(sceneId: string): MapData {
  const slot = useAdventureStore.getState().cache[sceneId]
  if (slot?.status !== 'ok') throw new Error(`cena ${sceneId} fora do cache`)
  return slot.map
}

beforeEach(() => {
  useAdventureStore.getState().reset()
})

describe('andar novo herda e pergunta', () => {
  it('herda a grade do andar de onde a escada sai: desligada lá, desligada aqui, com a forma e o estilo dela', () => {
    montar(terreoSemGrade())
    const novo = useAdventureStore.getState().createFloorFromStair('escada-terreo', 'livre')
    if (novo === null) throw new Error('não criou o andar')

    const baixo = mapaDoFundo(novo)
    expect(baixo.showGrid).toBe(false)
    expect(baixo.gridShape).toBe('hex')
    expect(baixo.gridSettings).toEqual({ color: '#ff0000', opacity: 0.6, lineWidth: 2, lineStyle: 'dashed' })
  })

  it('"Trazer as paredes do prédio" desligado: só a escada par, sem a Sala e sem as paredes', () => {
    montar(terreoSemGrade())
    const novo = useAdventureStore.getState().createFloorFromStair('escada-terreo', 'livre', false)
    if (novo === null) throw new Error('não criou o andar')

    const baixo = mapaDoFundo(novo)
    expect(baixo.walls).toEqual([])
    expect(baixo.regions).toEqual([])
    expect(baixo.stairs).toHaveLength(1)
    expect(baixo.stairs[0].direction).toBe('up')
    expect(baixo.stairs[0].segments).toEqual(ESCADA.segments)
  })
})
