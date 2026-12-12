import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapData, Token } from '../types/map'

/**
 * CARACTERIZAÇÃO do "Acender"/"Apagar" de um item da mochila pelo cartão
 * Luzes do painel da ficha (Fase 3 da arrumação): o NPC sem ficha de
 * personagem grava a mochila nova no boneco, fora do Ctrl+Z. Prende isso
 * antes de a mochila sair do `App.tsx`.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))

const { default: App } = await import('../App')
const { createEmptyMap } = await import('../lib/mapFactory')
const { useMapStore } = await import('../stores/mapStore')
const { useSessionStore } = await import('../stores/sessionStore')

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

function botao(nome: string, dentro: ParentNode = container): HTMLButtonElement | undefined {
  return [...dentro.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim() === nome)
}

const NPC: Token = {
  id: 'npc-luz',
  characterId: null,
  name: 'Vigia',
  x: 275,
  y: 225,
  size: 1,
  image: null,
  mochila: [
    { id: 'pao', nome: 'Pão' },
    { id: 'vela', nome: 'Vela', luz: { cor: '#ffe2b0', alcanceEmCasas: 3, forca: 0.8 } },
  ],
}

describe('App: o item que ilumina na mochila do NPC', () => {
  it('"Acender" e "Apagar" trocam a vaga certa, fora do desfazer', async () => {
    await act(async () => root.render(<App />))
    await act(async () => [...container.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim().startsWith('Criar Mapas'))?.click())
    await act(async () => botao('Criar mapa')?.click())
    const mapa: MapData = { ...createEmptyMap('m-luz', 'Mapa da luz', 20, 15, 50), tokens: [NPC] }
    act(() => useMapStore.getState().loadMap(mapa))
    act(() => useSessionStore.getState().markSaved())
    act(() => useMapStore.getState().setSelection([{ kind: 'token', id: NPC.id }]))
    const livro = () => container.querySelector<HTMLElement>('aside[aria-label="Livro do mestre"]') ?? container
    const passado = useMapStore.getState().past.length
    const mochila = () => useMapStore.getState().map.tokens.find((t) => t.id === NPC.id)?.mochila
    // O cartão Luzes nasce fechado: abre pelo cabeçalho, como o mestre.
    const luzes = [...livro().querySelectorAll('button')].find((b) => (b.textContent ?? '').trim().startsWith('Luzes'))
    if (luzes === undefined) throw new Error('sem o cartão Luzes na ficha')
    act(() => luzes.click())
    const acender = botao('Acender', livro())
    if (acender === undefined) throw new Error('sem o "Acender" no painel da ficha')
    act(() => acender.click())
    expect(mochila()).toMatchSnapshot()
    expect(useMapStore.getState().past.length).toBe(passado)
    const apagar = botao('Apagar', livro())
    if (apagar === undefined) throw new Error('sem o "Apagar" no painel da ficha')
    act(() => apagar.click())
    expect(mochila()).toMatchSnapshot()
  })
})
