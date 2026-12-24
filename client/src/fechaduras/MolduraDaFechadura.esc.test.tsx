import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MolduraDaFechadura } from './MolduraDaFechadura'

/** O "Testar a fechadura" da ficha da porta (24/12/2026): o Esc fecha só o que está por cima, e o editor não solta a porta por baixo. */
let host: HTMLDivElement
let root: Root
const editor = vi.fn((evento: KeyboardEvent) => evento.key)
const aoFechar = vi.fn()

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  editor.mockClear()
  aoFechar.mockClear()
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
  // O editor ouve na janela desde antes de a moldura abrir.
  window.addEventListener('keydown', editor)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(<MolduraDaFechadura fechadura={{ tipo: 'arrombar', dificuldade: 'normal' }} semente={7} titulo="Testar a fechadura" estado={{ fase: 'jogando' }} aviso={null} aoTerminar={() => {}} aoTentarSenha={() => {}} aoTentarDeNovo={() => {}} aoFechar={aoFechar} />))
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  window.removeEventListener('keydown', editor)
  vi.unstubAllGlobals()
})

const teclarEsc = () => act(() => void (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })))

it('no "Ver como é", o Esc volta ao teste; o seguinte fecha o teste; o editor não ouve nenhum dos dois', () => {
  const verComoE = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Ver como é'))
  expect(verComoE).toBeDefined()
  act(() => verComoE?.click())
  expect([...document.querySelectorAll('button')].some((b) => b.textContent === 'Voltar ao jogo')).toBe(true)

  teclarEsc()
  expect(aoFechar).not.toHaveBeenCalled()
  expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  teclarEsc()
  expect(aoFechar).toHaveBeenCalledTimes(1)
  expect(editor).not.toHaveBeenCalled()
})
