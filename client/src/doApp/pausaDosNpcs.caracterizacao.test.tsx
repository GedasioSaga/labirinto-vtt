import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * CARACTERIZAÇÃO do "Pausar NPCs" da barra de cima (Fase 3 da arrumação): com
 * algum NPC andando sozinho e o livro da mesa sem sala (navegador puro), o
 * botão mora no alto do editor e mostra a pausa da store. Prende o botão
 * antes de ele sair do `App.tsx`.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))
vi.mock('../stores/npcsAndando', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../stores/npcsAndando')>()),
  useAlgumNpcAndando: () => true,
}))

const { default: App } = await import('../App')
const { useSessionStore } = await import('../stores/sessionStore')
const { usePausaDosNpcsStore } = await import('../stores/pausaDosNpcsStore')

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
  act(() => usePausaDosNpcsStore.setState({ pausadaDesde: null }))
  act(() => useSessionStore.getState().markSaved())
  act(() => root.unmount())
  container.remove()
  window.localStorage.clear()
})

function botaoQueComeca(nome: string): HTMLButtonElement | undefined {
  return [...container.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim().startsWith(nome))
}

describe('App: o botão "Pausar NPCs" da barra de cima', () => {
  it('aparece com NPC andando e mostra a pausa da store', async () => {
    await act(async () => root.render(<App />))
    await act(async () => botaoQueComeca('Criar Mapas')?.click())
    await act(async () => [...container.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim() === 'Criar mapa')?.click())
    const pausa = () => container.querySelector('.lb-editor__top .lb-npcs-pausa')?.outerHTML ?? '(sem botão)'
    expect(pausa()).toMatchSnapshot()
    act(() => usePausaDosNpcsStore.setState({ pausadaDesde: 1 }))
    expect(pausa()).toMatchSnapshot()
  })
})
