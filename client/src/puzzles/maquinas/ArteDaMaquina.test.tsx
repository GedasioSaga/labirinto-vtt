import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ArteDaMaquina } from './ArteDaMaquina'
import { urlDaMaquina } from './imagens'

/**
 * Pelo túnel cada imagem chega na sua hora, e uma pode não chegar. O jsdom não carrega nenhuma: aqui o teste é a rede,
 * e entrega cada uma às `Image` que o código criou e às `<img>` da tela.
 */
class ImagemDaRede {
  static todas: ImagemDaRede[] = []
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  src = ''
  constructor() {
    ImagemDaRede.todas.push(this)
  }
}

let raiz: Root
let caixa: HTMLDivElement

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('Image', ImagemDaRede)
  ImagemDaRede.todas = []
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  act(() => raiz.render(<ArteDaMaquina modelo="comporta" inscricao="Comporta leste" />))
})

afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
  vi.unstubAllGlobals()
})

function entrega(id: string, chegou: boolean): void {
  const src = urlDaMaquina('comporta', id) ?? 'sem imagem'
  act(() => {
    for (const imagem of ImagemDaRede.todas.filter((i) => i.src === src)) (chegou ? imagem.onload : imagem.onerror)?.()
    for (const imagem of Array.from(caixa.querySelectorAll('img')).filter((i) => i.getAttribute('src') === src)) imagem.dispatchEvent(new Event(chegou ? 'load' : 'error'))
  })
}

const RESTO = ['cremalheira', 'pinhao', 'roda', 'agua', 'bocal-redondo', 'bocal-quadrado']
const carregando = (): boolean => caixa.querySelector('.qmq.is-carregando') !== null

it('o quadro só aparece quando a última parte chega: sem buraco preto no lugar da que demora', () => {
  for (const id of ['base', ...RESTO]) entrega(id, true)
  expect(carregando()).toBe(true)
  entrega('folha', true)
  expect(carregando()).toBe(false)
  expect(caixa.querySelector('[role="status"]')).toBeNull()
})

it('a parte que falha some, sem o ícone de imagem quebrada, e o quadro avisa', () => {
  for (const id of ['base', ...RESTO]) entrega(id, true)
  entrega('folha', false)
  expect(carregando()).toBe(false)
  expect(caixa.querySelector('[data-parte="folha"]')).toBeNull()
  expect(caixa.querySelector('[data-parte="roda"]')).not.toBeNull()
  expect(caixa.querySelector('[role="status"]')?.textContent).toContain('Uma parte da imagem não carregou')
})
