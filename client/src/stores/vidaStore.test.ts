/**
 * O RELÓGIO DA VIDA (R0.1): em cena com vida, um tique muda o mapa UMA vez (todas as
 * fichas com vida juntas), fora do Ctrl+Z; a patrulha antiga pula a ficha com vida;
 * cena sem vida não liga relógio nenhum.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

const { useMapStore } = await import('./mapStore')
const { usePatrulhaAndandoStore } = await import('./patrulhaAndandoStore')
const { useVidaStore } = await import('./vidaStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { mulberry32 } = await import('../lib/dados3d/acaso')
const { parede, sala } = await import('../lib/perigoPlanta.fixture')
const { PASSO_DA_VIDA_MS } = await import('../lib/vida/tipos')

const GRID = 50

function npc(id: string, x: number, y: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: id, x, y, size: 1, image: null, npc: true, ...extra }
}

/** O salão de 30 x 20 casas, fechado por quatro paredes. */
function salao(tokens: Token[]): MapData {
  return {
    ...createEmptyMap('m', 'Salão', 30, 20, GRID),
    walls: [parede('n', 0, 0, 1500, 0), parede('s', 0, 1000, 1500, 1000), parede('o', 0, 0, 0, 1000), parede('l', 1500, 0, 1500, 1000)],
    regions: [sala('salao', 'Salão', 0, 0, 1500, 1000)],
    tokens,
  }
}

/** 30 fichas com vida espalhadas pelo salão, 6 por fileira. */
function trintaComVida(): Token[] {
  return Array.from({ length: 30 }, (_, i) => npc(`n${i}`, 125 + (i % 6) * 250, 125 + Math.floor(i / 6) * 175, { vida: {} }))
}

let agora = 0
function proximoTique(): void {
  agora += PASSO_DA_VIDA_MS
  vi.setSystemTime(agora)
}

beforeEach(() => {
  vi.useFakeTimers()
  agora = 0
  vi.setSystemTime(agora)
  vi.spyOn(Math, 'random').mockImplementation(mulberry32(11))
})

afterEach(() => {
  useVidaStore.getState().reset()
  usePatrulhaAndandoStore.getState().reset()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('o relógio da vida', () => {
  it('em cena com vida, 30 fichas dão 1 mudança do mapa por tique, fora do Ctrl+Z', () => {
    useMapStore.getState().loadMap(salao(trintaComVida()))
    const inicio = new Map(useMapStore.getState().map.tokens.map((t) => [t.id, { x: t.x, y: t.y }]))
    let mudancas = 0
    const parar = useMapStore.subscribe(
      (estado) => estado.map,
      () => {
        mudancas += 1
      },
    )
    const porTique: number[] = []
    for (let k = 0; k < 10; k += 1) {
      proximoTique()
      const antes = mudancas
      useVidaStore.getState().darPasso()
      porTique.push(mudancas - antes)
    }
    parar()
    expect(porTique).toEqual(Array.from({ length: 10 }, () => 1))
    const andaram = useMapStore.getState().map.tokens.filter((t) => {
      const de = inicio.get(t.id)
      return de !== undefined && (de.x !== t.x || de.y !== t.y)
    })
    // A mudança única leva as fichas todas: em 2 s, quase todas saíram do lugar.
    expect(andaram.length).toBeGreaterThan(20)
    expect(useMapStore.getState().past).toHaveLength(0)
    expect(useVidaStore.getState().fichas.size).toBe(30)
  })

  it('a patrulha antiga pula a ficha com vida (e segue com ela ligada); cena sem vida não liga relógio', () => {
    const rota = { pontos: [{ x: 125, y: 125 }, { x: 625, y: 125 }], atual: 0 }
    useMapStore.getState().loadMap(salao([npc('guarda', 125, 125, { patrulha: rota, vida: {} })]))
    usePatrulhaAndandoStore.getState().ligar('guarda')
    for (let k = 0; k < 10; k += 1) {
      proximoTique()
      usePatrulhaAndandoStore.getState().darPasso()
    }
    const guarda = useMapStore.getState().map.tokens.find((t) => t.id === 'guarda')
    expect(guarda === undefined ? null : { x: guarda.x, y: guarda.y }).toEqual({ x: 125, y: 125 })
    expect(usePatrulhaAndandoStore.getState().andando.has('guarda')).toBe(true)
    usePatrulhaAndandoStore.getState().reset()

    // A mesma ficha sem vida: o relógio da vida não liga, e nada muda sozinho.
    useMapStore.getState().loadMap(salao([npc('guarda', 125, 125, { patrulha: rota })]))
    const mapa = useMapStore.getState().map
    vi.advanceTimersByTime(PASSO_DA_VIDA_MS * 10)
    expect(useMapStore.getState().map).toBe(mapa)
    expect(useVidaStore.getState().fichas.size).toBe(0)
    expect(useVidaStore.getState().gente.size).toBe(0)
    // E sem vida a patrulha a anda, como sempre: o pulo de cima foi pela vida, não por uma patrulha que não andava.
    usePatrulhaAndandoStore.getState().ligar('guarda')
    for (let k = 0; k < 10; k += 1) {
      proximoTique()
      usePatrulhaAndandoStore.getState().darPasso()
    }
    expect(useMapStore.getState().map.tokens.find((t) => t.id === 'guarda')?.x).toBeGreaterThan(125)
  })
})
