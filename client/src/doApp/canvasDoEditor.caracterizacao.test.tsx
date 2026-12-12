import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * CARACTERIZAÇÃO das props que o App passa ao canvas (Fase 3 da arrumação):
 * o canvas de verdade precisa de WebGL, então o dublê guarda o que recebeu.
 * O snapshot do `App.caracterizacao` vê o DOM, não estas props: este caso
 * prende os nomes, os tipos e os valores simples delas antes de a tela do
 * editor sair do `App.tsx`.
 */

const recebidas: Record<string, unknown>[] = []

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: (props: Record<string, unknown>) => {
    recebidas.push(props)
    return <div className="duble-do-canvas" />
  },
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
  recebidas.length = 0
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

/** Nome, tipo e (quando simples) o valor de cada prop, em ordem de nome. */
function resumo(props: Record<string, unknown>): string[] {
  return Object.keys(props)
    .sort()
    .map((nome) => {
      const valor = props[nome]
      if (valor === null || typeof valor === 'boolean' || typeof valor === 'number' || typeof valor === 'string') return `${nome}: ${String(valor)}`
      if (valor === undefined) return `${nome}: undefined`
      if (typeof valor === 'function') return `${nome}: função`
      return `${nome}: ${Array.isArray(valor) ? 'lista' : 'objeto'} ${JSON.stringify(Object.keys(valor).sort())}`
    })
}

describe('App: as props do canvas do editor', () => {
  it('o editor aberto passa ao canvas as mesmas props', async () => {
    await act(async () => root.render(<App />))
    await act(async () => botao('Criar Mapas', false).click())
    await act(async () => botao('Criar mapa', true).click())
    act(() => useMapStore.getState().loadMap(createEmptyMap('m-canvas', 'Mapa do canvas', 20, 15, 50)))
    act(() => useSessionStore.getState().markSaved())
    const ultima = recebidas.at(-1)
    if (ultima === undefined) throw new Error('o canvas não montou')
    expect(resumo(ultima)).toMatchSnapshot()
    // O menu do token: sem sala, nenhum token tem dono.
    const menu = ultima.menuDoToken
    if (typeof menu !== 'object' || menu === null || !('tem' in menu) || typeof menu.tem !== 'function') throw new Error('sem o menu do token')
    expect(menu.tem('qualquer')).toBe(false)
    const canvas = container.querySelector('.lb-editor__canvas')
    expect(canvas?.className).toBe('lb-editor__canvas')
  })
})
