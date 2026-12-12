import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapData } from '../types/map'

/**
 * CARACTERIZAÇÃO da batalha na cena aberta do editor (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12/PLANO.md): ligar a batalha One Piece na cena
 * aberta põe a faixa da ordem, marca o editor e põe o Judge no mapa (a
 * reserva do App quando a batalha ligou sem ele); desligar tira tudo.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))

const { default: App } = await import('../App')
const { createEmptyMap } = await import('../lib/mapFactory')
const { useMapStore } = await import('../stores/mapStore')
const { useAdventureStore } = await import('../stores/adventureStore')
const { useSessionStore } = await import('../stores/sessionStore')
const { judgeDaCena, useBatalhaStore } = await import('../stores/batalhaStore')
const { useLivroDoMestreStore } = await import('../stores/livroDoMestreStore')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  window.localStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => useSessionStore.getState().markSaved())
  act(() => root.unmount())
  container.remove()
  window.localStorage.clear()
})

function botao(nome: string, exato: boolean): HTMLButtonElement {
  const achado = [...container.querySelectorAll('button')].find((b) => {
    const texto = (b.textContent ?? '').trim()
    return exato ? texto === nome : texto.startsWith(nome)
  })
  if (!achado) throw new Error(`sem o botão "${nome}"`)
  return achado
}

function retrato(chave: string) {
  const editor = container.querySelector<HTMLElement>('.lb-editor')
  return {
    marca: editor?.dataset.batalha ?? null,
    faixas: [...(container.querySelector('.mb-faixas')?.children ?? [])].map((filho) => filho.className),
    judge: judgeDaCena(useBatalhaStore.getState(), chave),
  }
}

describe('App: a batalha na cena aberta', () => {
  it('ligar põe a faixa e o Judge no centro (mapa sem fichas); desligar tira', async () => {
    await act(async () => root.render(<App />))
    await act(async () => botao('Criar Mapas', false).click())
    await act(async () => botao('Criar mapa', true).click())
    const mapa: MapData = createEmptyMap('m-batalha', 'Mapa da batalha', 12, 8, 50)
    act(() => useMapStore.getState().loadMap(mapa))
    const chave = useAdventureStore.getState().activeSceneId ?? useMapStore.getState().map.id
    const antes = retrato(chave)
    act(() => useBatalhaStore.getState().ligar(chave))
    const ligada = retrato(chave)
    act(() => useBatalhaStore.getState().desligar(chave))
    expect({ antes, ligada, depois: retrato(chave) }).toMatchSnapshot()
  })

  it('os dois livros saem da frente na batalha e voltam como estavam ao acabar', async () => {
    vi.spyOn(window, 'innerWidth', 'get').mockImplementation(() => 1440)
    await act(async () => root.render(<App />))
    await act(async () => botao('Criar Mapas', false).click())
    await act(async () => botao('Criar mapa', true).click())
    const chave = useAdventureStore.getState().activeSceneId ?? useMapStore.getState().map.id
    const livros = () => {
      const editor = container.querySelector<HTMLElement>('.lb-editor')
      return { mestreRecolhido: useLivroDoMestreStore.getState().recolhido, mesa: editor?.dataset.coldir, lugar: editor?.dataset.mesa ?? null }
    }
    const antes = livros()
    act(() => useBatalhaStore.getState().ligar(chave))
    const naBatalha = livros()
    act(() => useBatalhaStore.getState().desligar(chave))
    expect({ antes, naBatalha, depois: livros() }).toMatchSnapshot()
    vi.restoreAllMocks()
  })
})
