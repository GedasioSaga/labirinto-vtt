/**
 * FECHAR E REABRIR O PAINEL NÃO REFAZ O ESTILO DUAS VEZES (27/12/2026, R03):
 * medir depois de o React mexer na tela, ou mexer nos livros um desenho depois
 * do painel, fazia o navegador refazer duas vezes o estilo do quadro inteiro.
 * A medida e a decisão dos livros saem antes, com a tela ainda intacta, e pela
 * largura de agora, não pela que o painel fechado guardou. E com um quadro
 * grande à vista o painel diz isso na tela, para trocar parado (`aoLado.css`).
 * As páginas do Prelúdio são de mentira; o quadro é só as caixas das formas.
 *
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { LARGURA_PADRAO } from '../../lib/larguraDaPagina'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { abrirAoLado, fecharAoLado, usePainelAoLado } from './estado'
import { PreludioAoLado } from './PreludioAoLado'

vi.mock('./ConteudoDoPainel', () => ({ ConteudoDoPainel: () => createElement('div', { className: 'formas' }) }))

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let raiz: Root | null = null

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  usePainelAoLado.setState({ aberto: false, montado: false })
  document.body.replaceChildren()
  window.localStorage.clear()
})

it('mede e mexe nos livros com a tela ainda intacta, e o livro da mesa decide pela largura de agora', async () => {
  // Com o painel de 400 px o livro da mesa cabe; com o de 464, não (medidas.ts).
  vi.stubGlobal('innerWidth', 640 + 12 + 2 * 64 + LARGURA_PADRAO + 420)
  let natural = 464
  const painel = () => document.querySelector<HTMLElement>('[data-preludio-ao-lado]')
  // Cada leitura de tamanho e cada livro que se mexe: o painel estava aberto na tela nessa hora?
  const lidas: boolean[] = []
  const anotar = () => {
    lidas.push(painel()?.dataset.aberto !== undefined)
  }
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function largura(this: HTMLElement) {
    anotar()
    return this.style.width === '' ? natural : Number.parseFloat(this.style.width)
  })
  const estiloDeVerdade = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((elemento, pseudo) => {
    anotar()
    return estiloDeVerdade(elemento, pseudo)
  })
  const abrirLivroDaMesa = vi.fn()
  useLivroDoMestreStore.getState().setRecolhido(false)
  const pararDeOuvir = useLivroDoMestreStore.subscribe(anotar)
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => raiz?.render(createElement(PreludioAoLado, { aoAbrirNaMesa: async () => ({ t: 'abriu' as const }), livroDaMesaAberto: true, abrirLivroDaMesa, emBatalha: false })))
  await act(async () => abrirAoLado())
  expect(abrirLivroDaMesa.mock.calls).toEqual([[false]])

  // Um quadro com muitas formas, quase todas fora da vista: não pesa.
  const formas = Array.from({ length: 80 }, (_, i) => {
    const forma = document.createElement('div')
    forma.className = 'tl-shape'
    forma.style.display = i < 40 ? 'block' : 'none'
    return forma
  })
  document.querySelector('.formas')?.append(...formas)
  lidas.length = 0
  await act(async () => fecharAoLado())
  expect(painel()?.dataset.aberto).toBeUndefined()
  expect(painel()?.style.width).toBe('464px')
  expect(painel()?.dataset.quadroGrande).toBeUndefined()
  expect(useLivroDoMestreStore.getState().recolhido).toBe(false)
  expect(lidas.length).toBeGreaterThan(1)
  expect(lidas).not.toContain(false)

  // Fechado, os livros voltaram e o painel ficou mais estreito. E o quadro ficou todo à vista.
  for (const forma of formas) forma.style.display = 'block'
  natural = 400
  lidas.length = 0
  abrirLivroDaMesa.mockClear()
  await act(async () => abrirAoLado())
  expect(painel()?.dataset.aberto).toBeDefined()
  expect(painel()?.style.width).toBe('')
  expect(painel()?.dataset.quadroGrande).toBe('')
  expect(lidas.length).toBeGreaterThan(1)
  expect(lidas).not.toContain(true)
  expect(abrirLivroDaMesa).not.toHaveBeenCalled()
  expect(useLivroDoMestreStore.getState().recolhido).toBe(true)
  pararDeOuvir()
})
