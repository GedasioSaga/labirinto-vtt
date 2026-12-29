/**
 * O TREM DO PISO DE BAIXO NO EDITOR (29/12/2026): quem edita a muralha vê o trem que passa embaixo dela, e só esse. No térreo e em "Não
 * ver" não há nenhum. Ele não conta como trem do piso em edição nem solta fumaça.
 */
import { Container, Ticker } from 'pixi.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Trilho } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'
import type { VagaoNoDesenho } from './desenhoDosVagoes'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readDir: vi.fn(async () => []), readTextFile: vi.fn(async () => '') }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p) }))

/** O que cada desenho recebeu no último quadro, na ordem em que nasceram. */
const { telas } = vi.hoisted(() => {
  const telas: { vagoes: readonly VagaoNoDesenho[] }[] = []
  return { telas }
})
vi.mock('./desenhoDosVagoes', () => ({
  criarDesenhoDosVagoes: () => {
    const tela: (typeof telas)[number] = { vagoes: [] }
    telas.push(tela)
    return {
      carros: new Container(),
      fumacas: new Container(),
      mostrar: (vagoes: readonly VagaoNoDesenho[]) => void (tela.vagoes = vagoes),
      temFumaca: () => false,
      portasMexendo: () => false,
      destruir: () => undefined,
    }
  },
}))

const { createEmptyMap } = await import('../../lib/mapFactory')
const { useAndarDeBaixoNoEditor } = await import('../../stores/andarDeBaixoNoEditorStore')
const { useMapStore } = await import('../../stores/mapStore')
const { TIQUE_DO_TREM_MS, useTrensStore } = await import('../../stores/trensStore')
const { criarTrensNoMapa } = await import('./trensNoMapa')

const G = 50
const linha = (id: string, y: number, piso?: number): Trilho => ({ id, tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 81 }, (_, i) => ({ x: i * G, y: y * G })), ...(piso === undefined ? {} : { piso }) })
const trem = (id: string, trilho: string): Trem => ({ id, trilho, pos: 24, sentido: 1, velocidade: 6, vagoes: [{ id: `${id}1`, tipo: 'diesel' }, { id: `${id}2`, tipo: 'fechado' }] })

beforeEach(() => {
  vi.useFakeTimers()
  telas.length = 0
  useAndarDeBaixoNoEditor.setState({ modo: 'nitido' })
})
afterEach(() => {
  useTrensStore.getState().reset()
  vi.useRealTimers()
})

describe('o trem do piso de baixo no editor', () => {
  it('passa embaixo de quem edita o piso de cima, e some no térreo e em "Não ver"', () => {
    const relogio = new Ticker()
    const el = document.createElement('div')
    useMapStore.getState().loadMap({
      ...createEmptyMap('m', 'Muralha', 80, 20, G),
      trilhos: [linha('chao', 5), linha('alto', 12, 1)],
      trens: [trem('baixo', 'chao'), trem('cima', 'alto')],
    })
    vi.advanceTimersByTime(TIQUE_DO_TREM_MS)
    const embaixo = criarTrensNoMapa({ el, relogio, calmo: () => true, buscar: () => null, embaixo: true })
    const vistos = (): string[] => {
      vi.advanceTimersByTime(TIQUE_DO_TREM_MS)
      relogio.update(performance.now())
      return telas[0].vagoes.map((v) => v.chave)
    }
    expect(vistos()).toEqual([])
    useMapStore.setState({ pisoAtivo: 1 })
    expect(vistos()).toEqual(['baixo|baixo1', 'baixo|baixo2'])

    useTrensStore.getState().acelerar('baixo')
    useTrensStore.getState().acelerar('baixo')
    const de = telas[0].vagoes[0].x
    for (let k = 0; k < 20; k += 1) vistos()
    expect(telas[0].vagoes[0].x - de).toBeGreaterThan(G)
    expect(telas[0].vagoes.map((v) => v.fumaca)).toEqual([0, 0])
    expect(el.dataset.vagoes).toBeUndefined()

    useAndarDeBaixoNoEditor.setState({ modo: 'oculto' })
    expect(vistos()).toEqual([])
    embaixo.destruir()
    expect(relogio.count).toBe(0)
  })
})
