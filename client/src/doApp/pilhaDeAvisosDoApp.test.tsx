import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/** Quantas vezes o App desenhou o editor: o mapa dublê é desenhado junto com ele. */
const editor = vi.hoisted(() => ({ desenhos: 0 }))
vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => {
    editor.desenhos += 1
    return <div className="duble-do-canvas" />
  },
}))

const { default: App } = await import('../App')
const { useSoLeituraStore } = await import('../stores/soLeituraStore')
const { useToastStore } = await import('../stores/toastStore')

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  window.localStorage.clear()
})
afterEach(() => {
  act(() => useToastStore.setState({ toasts: [] }))
  act(() => useSoLeituraStore.setState({ arquivos: {} }))
  document.body.replaceChildren()
})

/**
 * Com a loja cheia aberta, redesenhar o editor por causa de um aviso que some sozinho prendia a tela do mestre por mais
 * de 200 ms (medido em 30/12/2026 na jornada da loja).
 */
it('um aviso que entra, some ou é dispensado aparece na tela sem redesenhar o editor inteiro', async () => {
  const lugar = document.body.appendChild(document.createElement('div'))
  const raiz = createRoot(lugar)
  await act(async () => raiz.render(<App />))
  const clicar = (texto: string) => act(async () => [...lugar.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim().startsWith(texto))?.click())
  await clicar('Criar Mapas')
  await clicar('Criar mapa')
  const avisos = (): (string | null)[] => [...lugar.querySelectorAll('.gr-torrada:not(.gr-sai)')].map((aviso) => aviso.textContent)
  const antes = editor.desenhos
  expect(antes).toBeGreaterThan(0)

  act(() => useToastStore.setState({ toasts: [{ id: 'a', kind: 'info', text: 'Garoa pagou 40.' }] }))
  expect(avisos()).toEqual([expect.stringContaining('Garoa pagou 40.')])
  act(() => useToastStore.setState({ toasts: [] }))
  expect(avisos()).toEqual([])
  expect(editor.desenhos).toBe(antes)

  await act(async () => raiz.unmount())
})
