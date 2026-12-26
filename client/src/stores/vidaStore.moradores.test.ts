/**
 * OS MORADORES NA STORE (26/12/2026): sem casa ligada nada muda; ligada, o relógio da vida anda com os moradores no lugar
 * da gente de fundo da sala; o Ctrl+Z do botão leva todos embora e a gente de fundo volta.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MapData } from '../types/map'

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

const { useMapStore } = await import('./mapStore')
const { cenaAbertaDaVida, useVidaStore } = await import('./vidaStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { parede, sala } = await import('../lib/perigoPlanta.fixture')
const { PASSO_DA_VIDA_MS } = await import('../lib/vida/tipos')

const cama = (id: string, x: number) => ({ id, x, y: 200, width: 50, height: 100, src: '', linkedMapPath: null, mobilia: 'catre' as const })
const casa = (): MapData => ({
  ...createEmptyMap('m', 'Vila', 20, 20, 50),
  walls: [parede('n', 100, 100, 500, 100), parede('s', 100, 500, 500, 500), parede('o', 100, 100, 100, 500), parede('l', 500, 100, 500, 500)],
  regions: [sala('c', 'Casa', 100, 100, 500, 500)],
  props: [cama('a', 200), cama('b', 300)],
  gente: [{ id: 'g', sala: 'c', quantidade: 12 }],
})

const gente = () => useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []
/** Anda uns passos da gente (o tique da vida é mais curto que o passo dela). */
const andar = (tiques = 12) => {
  for (let i = 0; i < tiques; i += 1) {
    vi.setSystemTime(Date.now() + PASSO_DA_VIDA_MS)
    vi.advanceTimersByTime(PASSO_DA_VIDA_MS)
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  useMapStore.getState().loadMap(casa())
})
afterEach(() => {
  useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, 50))
  useVidaStore.getState().reset()
  vi.useRealTimers()
})

it('ligada, os moradores tomam o lugar da gente solta, cada um na sua cama; desfeito o botão, ela volta', () => {
  andar()
  expect(gente().length).toBeGreaterThan(2)
  expect(gente().every((f) => f.morador === undefined)).toBe(true)

  useMapStore.getState().porMoradores([{ lugar: { sala: 'c' }, moradores: 2 }])
  andar()
  expect(gente().map((f) => f.morador?.casa)).toEqual(['casa-1', 'casa-1'])
  expect(new Set(gente().map((f) => f.morador?.cama)).size).toBe(2)

  useMapStore.getState().undo()
  expect(useMapStore.getState().map.moradia).toBeUndefined()
  expect(gente().some((f) => f.morador !== undefined)).toBe(false)
  andar()
  expect(gente().length).toBeGreaterThan(2)
})
