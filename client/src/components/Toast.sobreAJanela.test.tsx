import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ToastMessage } from '../stores/toastStore'
import { Toast } from './Toast'

/** A janela do Grimório sobre a coluna da pilha, em 1280 x 720: o aviso do que se fez NELA abre na frente; o que já estava, recolhe. */

const SAIU: ToastMessage = { id: 'a1', kind: 'info', text: 'A página saiu do caderno do grupo.' }
const caixa = (left: number, top: number, width: number, height: number): DOMRect => new DOMRect(left, top, width, height)

let container: HTMLDivElement
let root: Root
beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('innerWidth', 1280)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(320)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return this.className.includes('gr-dlg') ? caixa(260, 38, 760, 644) : caixa(944, 16, 320, 48)
  })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const mostrar = (toasts: ToastMessage[]) => act(() => root.render(<Toast toasts={toasts} onDismiss={() => undefined} />))
const abreAJanela = () => {
  const fundo = document.body.appendChild(document.createElement('div'))
  fundo.className = 'gr-dlg-fundo'
  fundo.appendChild(document.createElement('div')).className = 'gr-dlg'
}
/** A pilha mede de novo no quadro depois que a árvore muda. */
const doisQuadros = () => act(() => new Promise<void>((pronto) => requestAnimationFrame(() => requestAnimationFrame(() => pronto()))))
const recolhida = (): boolean | undefined => container.querySelector('.lb-toaststack')?.classList.contains('lb-toaststack--recolhida')

it('o aviso que chega com a janela aberta aparece na frente dela; o de antes da janela recolhe na pílula', async () => {
  abreAJanela()
  mostrar([])
  mostrar([SAIU])
  expect([recolhida(), container.querySelector('.lb-toastpilula') !== null]).toEqual([false, true])

  document.querySelector('.gr-dlg-fundo')?.remove()
  await doisQuadros()
  abreAJanela()
  await doisQuadros()
  expect(recolhida()).toBe(true)
})
