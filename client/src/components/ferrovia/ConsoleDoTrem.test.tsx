/**
 * O CONSOLE DO TREM (29/12/2026): com a cena em batalha ou pausada o Acelerar fica apagado e não faz nada; e a barra vai com o mestre para
 * dentro do metrô, com os comandos que valem lá, sem mexer no mapa que está aberto.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Adventure } from '../../lib/adventure'
import type { MapData } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readDir: vi.fn(async () => []), readTextFile: vi.fn(async () => '') }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false, convertFileSrc: (caminho: string) => caminho }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p) }))

const { ConsoleDoTrem } = await import('./ConsoleDoTrem')
const { useAdventureStore } = await import('../../stores/adventureStore')
const { useMapStore } = await import('../../stores/mapStore')
const { usePausaDosNpcsStore } = await import('../../stores/pausaDosNpcsStore')
const { TIQUE_DO_TREM_MS, chaveDoTrem, useTrensStore } = await import('../../stores/trensStore')
const { createEmptyMap } = await import('../../lib/mapFactory')

const G = 50
const METRO: Trem = { id: 'metro', nome: 'Linha azul', trilho: 'l', pos: 30, sentido: 1, velocidade: 6, vagoes: [{ id: 'a', tipo: 'metroPonta' }, { id: 'b', tipo: 'metro' }, { id: 'c', tipo: 'metroCauda' }] }
const vivo = () => useTrensStore.getState().trens.get(chaveDoTrem('s_rua', METRO.id))
const tiques = (n: number): void => act(() => void vi.advanceTimersByTime(n * TIQUE_DO_TREM_MS))
const botoes = (): string[] => [...document.querySelectorAll('.lb-trem__botoes button')].map((b) => b.textContent ?? '')
function botao(texto: string): HTMLButtonElement {
  const achado = [...document.querySelectorAll<HTMLButtonElement>('.lb-trem__botoes button')].find((b) => b.textContent === texto)
  if (achado === undefined) throw new Error(`sem o botão ${texto}: ${botoes().join(', ')}`)
  return achado
}
const clicar = (texto: string): void => act(() => botao(texto).click())

/** A rua com a linha do metrô, aberta, e o console dele à mão. */
function abrirCidade(): void {
  const rua: MapData = { ...createEmptyMap('rua', 'Rua', 120, 20, G), trilhos: [{ id: 'l', tipo: 'metro', bitola: 1.1, pontos: Array.from({ length: 119 }, (_, i) => ({ x: (i + 1) * G, y: 10.5 * G })) }] }
  const cena = { id: 's_rua', name: 'Rua', file: 'map.json' }
  const adventure: Adventure = { version: 1, id: 'adv', name: 'Cidade', startSceneId: 's_rua', scenes: [cena] }
  void useAdventureStore.getState().open({ path: 'C:/mapas/cidade/map.json', map: rua, adventure, adventureDir: 'C:/mapas/cidade', activeSceneId: 's_rua', scenes: [{ entry: cena, status: 'ok', map: rua }], changedSceneIds: [], adventureChanged: false, legacySources: [] })
  useMapStore.getState().porTrem(METRO)
  useTrensStore.getState().abrir(METRO.id)
}

describe('o console do trem', () => {
  let raiz: Root
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.useFakeTimers({ now: 1_000_000 })
    document.body.innerHTML = '<div class="lb-editor__canvas"></div><div id="raiz"></div>'
    raiz = createRoot(document.getElementById('raiz') ?? document.body)
    act(abrirCidade)
    act(() => raiz.render(<ConsoleDoTrem caminhoDoMapa={null} />))
    tiques(1)
  })
  afterEach(() => {
    act(() => raiz.unmount())
    usePausaDosNpcsStore.getState().retomar()
    useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G))
    useTrensStore.getState().reset()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('com a cena parada o Acelerar fica apagado, e o clique não muda a marcha', () => {
    expect(botao('Acelerar').getAttribute('aria-disabled')).toBe('false')
    act(() => usePausaDosNpcsStore.getState().pausar())
    tiques(1)
    expect(botao('Acelerar').getAttribute('aria-disabled')).toBe('true')
    clicar('Acelerar')
    expect(vivo()?.estado.marcha).toBe(0)
    act(() => usePausaDosNpcsStore.getState().retomar())
    clicar('Acelerar')
    expect(vivo()?.estado.marcha).toBe(1)
  })

  it('vai com o mestre para dentro do metrô: os comandos valem lá, e o Voltar aos trilhos o traz de volta', () => {
    const daRua = botoes()
    expect(daRua).toEqual(expect.arrayContaining(['Montar', 'Andar sozinho']))
    let dentro: string | null = null
    act(() => {
      dentro = useAdventureStore.getState().criarDentroDoTrem(METRO.id, 'Por dentro', null)
    })
    expect(dentro).not.toBeNull()
    act(() => void useAdventureStore.getState().switchScene(dentro ?? ''))
    tiques(1)
    const mapaDeDentro = useMapStore.getState().map
    expect(botoes().filter((b) => ['Montar', 'Andar sozinho'].includes(b))).toEqual([])
    clicar('Acelerar')
    clicar('Acelerar')
    const antes = vivo()?.carros[0].x ?? NaN
    tiques(20)
    expect((vivo()?.carros[0].x ?? NaN) - antes).toBeGreaterThan(4 * G)
    expect(useMapStore.getState().map).toBe(mapaDeDentro)
    clicar('Voltar aos trilhos')
    expect(useAdventureStore.getState().activeSceneId).toBe('s_rua')
    expect(botoes()).toEqual(daRua)
  })
})
