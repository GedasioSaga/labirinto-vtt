/**
 * A FURTIVIDADE SEM GUARDA (pedido do dono, 23/12/2026: "mesmo com o furtividade ligado, não aparece para o jogador o
 * novo modo"): numa cena sem nenhum NPC com vida, o relógio liga pela ficha da jogadora, o anel cresce com o andar dela
 * e a tela traz a pedra e a lanterna. Parada, nada novo sai; desligou, some.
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

const { useAdventureStore, hostWorldOf } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { mundoComAGenteDaVida, useVidaStore } = await import('./vidaStore')
const { usePausaDosNpcsStore } = await import('./pausaDosNpcsStore')
const { createEmptyMap } = await import('../lib/mapFactory')

const GRID = 50
const UM_TIQUE_MS = 250
const CRIS: Token = { id: 'cris', characterId: null, name: 'Cris', x: 125, y: 125, size: 1, image: null }

function patioVazio(): MapData {
  return { ...createEmptyMap('m', 'Pátio', 20, 10, GRID), tokens: [CRIS], vidaDaCena: { furtividade: { ligada: true } } }
}

/** O que a sala serve da furtividade da Cris agora (`net/vidaNoHost.ts` lê isto). */
const naTelaDaCris = () => mundoComAGenteDaVida(hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map)).open.furtiva?.get('cris')

beforeEach(() => {
  vi.useFakeTimers()
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(patioVazio())
  useVidaStore.getState().reset()
})
afterEach(() => {
  useVidaStore.getState().definirFichasDosJogadores(new Set())
  useVidaStore.getState().reset()
  vi.useRealTimers()
})

it('sem nenhum NPC na cena, a jogadora vê o anel, a pedra e a lanterna; parada não reenvia; desligar some com tudo', () => {
  expect(naTelaDaCris()).toBeUndefined()
  // Ela entrou na mesa: ninguém chama o tique à mão, o relógio liga sozinho.
  useVidaStore.getState().definirFichasDosJogadores(new Set(['cris']))
  vi.advanceTimersByTime(UM_TIQUE_MS)
  expect(naTelaDaCris()).toEqual({ a: 0, pd: [6, 10, 10], fo: [5, 3], la: 0, t: 'cris' })

  // Quatro casas de uma vez: "Passo: 3 casas" ou mais.
  const parada = useVidaStore.getState().telasDaFurtividade
  vi.advanceTimersByTime(UM_TIQUE_MS)
  expect(useVidaStore.getState().telasDaFurtividade).toBe(parada)
  useMapStore.getState().applyPlayerChange((m) => ({ ...m, tokens: m.tokens.map((t) => ({ ...t, x: t.x + 4 * GRID })) }))
  vi.advanceTimersByTime(UM_TIQUE_MS)
  expect(naTelaDaCris()?.a).toBeGreaterThanOrEqual(3)

  useVidaStore.getState().acenderLanterna('cris', true)
  expect(naTelaDaCris()?.la).toBe(1)

  // Os NPCs pausaram com o anel aberto: ninguém mais mede o passo, e ele sai da tela em vez de dizer "Parada". O resto fica.
  usePausaDosNpcsStore.getState().pausar()
  expect(naTelaDaCris()).toEqual({ pd: [6, 10, 10], fo: [5, 3], la: 1, t: 'cris' })
  usePausaDosNpcsStore.getState().retomar()
  vi.advanceTimersByTime(UM_TIQUE_MS)
  expect(naTelaDaCris()).toHaveProperty('a')

  useMapStore.getState().setFurtividadeDaCena({ ligada: false })
  expect(naTelaDaCris()).toBeUndefined()
  // Religar começa do zero: a lanterna que ficou acesa não volta acesa.
  useMapStore.getState().setFurtividadeDaCena({ ligada: true })
  vi.advanceTimersByTime(UM_TIQUE_MS)
  expect(naTelaDaCris()?.la).toBe(0)

  // Só a opção "Lanterna" desligada e religada: a que estava acesa também não volta.
  useVidaStore.getState().acenderLanterna('cris', true)
  useMapStore.getState().setFurtividadeDaCena({ ligada: true, lanterna: { ligada: false, raio: 3 } })
  vi.advanceTimersByTime(UM_TIQUE_MS)
  expect(naTelaDaCris()).not.toHaveProperty('la')
  useMapStore.getState().setFurtividadeDaCena({ ligada: true, lanterna: { ligada: true, raio: 3 } })
  vi.advanceTimersByTime(UM_TIQUE_MS)
  expect(naTelaDaCris()?.la).toBe(0)
})
