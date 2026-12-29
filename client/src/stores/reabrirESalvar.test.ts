/**
 * REABRIR E SALVAR COM GENTE NO MAPA (29/12/2026), dois avisos do dono:
 * - reabrir a mesa com a jogadora olhando a praça deixava a praça sem ninguém: "ninguém nasce à vista" valia até no primeiro passo;
 * - com um guarda em ronda, o app pedia para salvar logo depois do Ctrl+S: o passo do guarda contava como mudança do mestre.
 * Vistos vermelhos antes. Dados inventados.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MapData, Token } from '../types/map'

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

const { hasUnsavedWork, useAdventureStore } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { usePatrulhaAndandoStore } = await import('./patrulhaAndandoStore')
const { saveOpenMap, subscribeToDirtyFlag, useSessionStore } = await import('./sessionStore')
const { cenaAbertaDaVida, useVidaStore } = await import('./vidaStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { parede, sala } = await import('../lib/perigoPlanta.fixture')
const { PASSO_DA_VIDA_MS } = await import('../lib/vida/tipos')
const { PASSO_DA_PATRULHA_MS } = await import('../lib/patrulhaAndando')

const ficha = (id: string, x: number, y: number, resto: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...resto })
const praca = (): MapData => ({
  ...createEmptyMap('praca', 'Praça', 24, 18, 50),
  walls: [parede('n', 100, 100, 1000, 100), parede('s', 100, 800, 1000, 800), parede('o', 100, 100, 100, 800), parede('l', 1000, 100, 1000, 800)],
  regions: [sala('p', 'Praça', 100, 100, 1000, 800)],
  tokens: [ficha('ana', 550, 450)],
  gente: [{ id: 'g', sala: 'p', quantidade: 12 }],
})
const gente = () => useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []
const andar = (ms: number, passo: number) => {
  for (let i = 0; i < ms / passo; i += 1) vi.advanceTimersByTime(passo)
}
let soltar = () => {}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000_000)
  useAdventureStore.getState().reset()
  soltar = subscribeToDirtyFlag()
})
afterEach(() => {
  soltar()
  usePatrulhaAndandoStore.getState().reset()
  useVidaStore.getState().definirFichasDosJogadores(new Set())
  useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, 50))
  useVidaStore.getState().reset()
  vi.useRealTimers()
})

it('reabrir com a jogadora na praça: a gente já está lá no primeiro passo; a que o mestre pinta depois não brota na frente dela', () => {
  useVidaStore.getState().definirFichasDosJogadores(new Set(['ana']))
  useMapStore.getState().loadMap(praca())
  andar(PASSO_DA_VIDA_MS * 3, PASSO_DA_VIDA_MS)
  expect(gente().length).toBeGreaterThanOrEqual(10)

  useAdventureStore.getState().reset()
  const { gente: _semGente, ...vazia } = praca()
  useMapStore.getState().loadMap(vazia)
  useMapStore.getState().porGenteNaSala('p', 'cheia')
  expect(useMapStore.getState().map.gente).toMatchObject([{ sala: 'p', quantidade: 40 }])
  andar(PASSO_DA_VIDA_MS * 5, PASSO_DA_VIDA_MS)
  expect(gente()).toEqual([])
})

it('guarda em ronda não pede para salvar, nem durante a gravação nem depois; a mudança do mestre pede', async () => {
  const guarda = ficha('guarda', 200, 200, { npc: true, patrulha: { pontos: [{ x: 200, y: 200 }, { x: 900, y: 200 }], atual: 0 } })
  const { gente: _semGente, ...vazia } = praca()
  useMapStore.getState().loadMap({ ...vazia, tokens: [guarda] })
  useSessionStore.getState().markSaved()
  usePatrulhaAndandoStore.getState().ligar('guarda')
  const ondeEsta = () => useMapStore.getState().map.tokens[0].x
  await saveOpenMap(async () => andar(PASSO_DA_PATRULHA_MS * 8, PASSO_DA_PATRULHA_MS))
  const noMeio = ondeEsta()
  expect(noMeio, 'andou enquanto o disco gravava').toBeGreaterThan(200)
  expect(hasUnsavedWork()).toBe(false)
  andar(PASSO_DA_PATRULHA_MS * 8, PASSO_DA_PATRULHA_MS)
  expect(ondeEsta()).toBeGreaterThan(noMeio)
  expect(hasUnsavedWork()).toBe(false)

  useMapStore.getState().addWall(parede('nova', 300, 500, 500, 500))
  andar(PASSO_DA_PATRULHA_MS * 8, PASSO_DA_PATRULHA_MS)
  expect(hasUnsavedWork(), 'a parede nova, com o guarda andando por cima').toBe(true)
  useMapStore.getState().undo()
  expect(hasUnsavedWork(), 'desfeita').toBe(false)
})
