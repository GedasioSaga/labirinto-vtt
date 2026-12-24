import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, vi } from 'vitest'

/**
 * Montagem dos testes dos tabuleiros no jsdom: React de verdade, sem canvas
 * (o jsdom não pinta; a madeira fica na cor de base) e clique por botão.
 */

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let raiz: Root | null = null
let caixa: HTMLDivElement | null = null

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null)
})

afterEach(() => {
  const montada = raiz
  if (montada !== null) act(() => montada.unmount())
  caixa?.remove()
  raiz = null
  caixa = null
  vi.restoreAllMocks()
})

export function montar(elemento: ReactElement): HTMLDivElement {
  const nova = document.createElement('div')
  document.body.append(nova)
  const novaRaiz = createRoot(nova)
  act(() => novaRaiz.render(elemento))
  caixa = nova
  raiz = novaRaiz
  return nova
}

/** O estado seguinte na MESMA tela montada: o que é da tela (escolha aberta, minimizada) continua. */
export function trocar(elemento: ReactElement): void {
  const montada = raiz
  if (montada === null) throw new Error('nada montado')
  act(() => montada.render(elemento))
}

/** Um clique de gente: entre um e outro passa um segundo. Sem ele, a trava do clique duplo engoliria o lance seguinte. */
const PAUSA_ENTRE_CLIQUES_MS = 1000

export function clicar(el: Element | null | undefined): void {
  const adiante = performance.now() + PAUSA_ENTRE_CLIQUES_MS
  vi.spyOn(performance, 'now').mockReturnValue(adiante)
  clicarEmSeguida(el)
}

/** O segundo clique de um par: sem pausa nenhuma. */
export function clicarEmSeguida(el: Element | null | undefined): void {
  if (!(el instanceof HTMLElement)) throw new Error('nada para clicar')
  act(() => el.click())
}

export function casa(onde: ParentNode, nome: string): HTMLButtonElement | null {
  return onde.querySelector<HTMLButtonElement>(`button[data-casa="${nome}"]`)
}

export function botaoComTexto(onde: ParentNode, texto: string): HTMLButtonElement | undefined {
  return Array.from(onde.querySelectorAll('button')).find((b) => b.textContent === texto || b.getAttribute('aria-label') === texto)
}
