/**
 * O JUIZ NA MESA (R4.2 da rotina de NPC): a mesa julga com o MESMO módulo da prova das 200 perseguições
 * (`regras/vida/juiz.ts`, sobre `vistaDoJuiz`), e "foi pega" só chega à ficha (congelada) depois da decisão do mestre.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FichaComVida } from '../lib/vida/fichas'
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

const { useAdventureStore } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { useVidaStore } = await import('./vidaStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { prender, soltar, vistaDoJuiz } = await import('../lib/vida/guarda')
const { esperaOMestre, foiPega, juizDepois, novoJuiz } = await import('../regras/vida/juiz')

const GRID = 50

function mapa(): MapData {
  const tome: Token = { id: 'tome', characterId: null, name: 'Tomé', x: 125, y: 125, size: 1, image: null, npc: true, vida: { jeito: 'guarda' } }
  const cris: Token = { id: 'cris', characterId: null, name: 'Cris', x: 175, y: 125, size: 1, image: null }
  // R5.1: com a Furtividade desligada o guarda só avisa; aqui ele corre atrás.
  return { ...createEmptyMap('m', 'Pátio', 10, 10, GRID), tokens: [tome, cris], vidaDaCena: { furtividade: { ligada: true } } }
}

/** O Tomé alcançou a Cris e espera o mestre. */
const ALCANCOU: FichaComVida = { sala: null, alvo: null, esperaAte: 0, guarda: { fase: 'alcancou', desde: 0, alvo: 'cris', foco: { x: 175, y: 125 } } }

const cris = () => useMapStore.getState().map.tokens.find((t) => t.id === 'cris')

describe('o juiz da mesa (R4.2)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useAdventureStore.getState().reset()
    useMapStore.getState().loadMap(mapa())
    useVidaStore.getState().reset()
  })
  afterEach(() => {
    useVidaStore.getState().reset()
    vi.useRealTimers()
  })

  it('julga com o mesmo módulo do teste, e a ficha só fica presa depois de "Prender"', () => {
    let agora = 0
    let esperado = novoJuiz('cris')
    // O alcance: o juiz da mesa espera o mestre, e a Cris segue andando (nada chega a ela).
    useVidaStore.getState().mudarOsGuardas((_fs, a) => {
      agora = a
      return new Map([['tome', ALCANCOU]])
    })
    esperado = juizDepois(esperado, vistaDoJuiz(useVidaStore.getState().fichas, 'cris'), agora)
    expect(useVidaStore.getState().juizes.get('cris')).toEqual(esperado)
    expect(esperaOMestre(useVidaStore.getState().juizes.get('cris'))).toBe(true)
    expect(foiPega(useVidaStore.getState().juizes.get('cris'))).toBe(false)
    expect(cris()?.congelado).toBeUndefined()

    // "Prender Cris": pega, e a ficha fica congelada (a trava do Congelar), fora do Ctrl+Z.
    useVidaStore.getState().mudarOsGuardas((fs, a) => {
      agora = a
      return prender(fs, 'tome', a)
    })
    esperado = juizDepois(esperado, vistaDoJuiz(useVidaStore.getState().fichas, 'cris'), agora)
    expect(useVidaStore.getState().juizes.get('cris')).toEqual(esperado)
    expect(foiPega(useVidaStore.getState().juizes.get('cris'))).toBe(true)
    expect(cris()?.congelado).toBe(true)
    expect(useMapStore.getState().past).toHaveLength(0)

    // "Soltar Cris": o Tomé volta, a ficha anda de novo e o juiz larga.
    useVidaStore.getState().mudarOsGuardas((fs, a) => soltar(fs, 'cris', a), ['cris'])
    expect(useVidaStore.getState().fichas.get('tome')?.guarda?.fase).toBe('volta')
    expect(cris()?.congelado).toBeUndefined()
    expect(foiPega(useVidaStore.getState().juizes.get('cris'))).toBe(false)
  })
})
