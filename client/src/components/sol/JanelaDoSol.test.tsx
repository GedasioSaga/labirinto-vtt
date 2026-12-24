import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import { useJanelaDoSol } from '../../stores/janelaDoSolStore'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import { PeriodoDaSessaoSection } from '../PeriodoDaSessaoSection'
import { JanelaDoSol } from './JanelaDoSol'

/*
 * A JANELA "SOL E SOMBRA" (pedido de 24/12/2026: tirar o sol da página Cena e pôr em Período, com um botão de expandir que
 * abre uma janela). Só o que o mestre faz: Expandir, mexer, trocar de cena, mover pela alça, Esc e reabrir.
 */

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  localStorage.clear()
  useJanelaDoSol.setState({ aberta: false, lugar: null, peloTeclado: false })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const cena = (nome: string, comSombra: boolean): MapData => ({ ...createEmptyMap(`map_${nome}`, nome, 20, 16, 64), externa: true, ...(comSombra ? { sombras: SOMBRAS_PADRAO } : {}) })
const abrirCena = (mapa: MapData) => act(() => useMapStore.getState().loadMap(mapa))
const janela = () => container.querySelector<HTMLElement>('[role="dialog"]')
const resumo = () => container.querySelector('[data-linha-do-sol] .lb-field__hint')?.textContent
const sol = () => useMapStore.getState().map.sombras?.sol

/** O botão pelo nome que se lê ou se ouve; `click()` sem ponteiro = o Enter do teclado. */
function botao(nome: string, dentro: HTMLElement | null = container): HTMLButtonElement | undefined {
  return Array.from(dentro?.querySelectorAll('button') ?? []).find((b) => (b.getAttribute('aria-label') ?? b.textContent) === nome)
}
function clicar(alvo: HTMLButtonElement | undefined): void {
  if (alvo === undefined) throw new Error('botão fora da tela')
  act(() => {
    alvo.focus()
    alvo.click()
  })
}
const teclar = (init: KeyboardEventInit) => act(() => void document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })))

it('abre de Período, muda o sol da cena aberta, segue a troca de cena, fecha no Esc e reabre onde ficou', () => {
  abrirCena(cena('Vale', true))
  act(() =>
    root.render(
      <>
        <PeriodoDaSessaoSection periodo="dia" externa onPeriodoChange={() => {}} onExternaChange={() => {}} />
        <JanelaDoSol />
      </>,
    ),
  )
  expect(resumo()).toBe('Pela hora, força 30%')
  const expandir = botao('Expandir')
  clicar(expandir)
  expect(janela()?.contains(document.activeElement)).toBe(true)
  expect(janela()?.textContent).toContain('Vale')

  clicar(botao('Parado', janela()))
  expect(sol()?.modo).toBe('fixo')
  expect(resumo()).toBe('Parado, força 30%')

  // Trocar de cena com ela aberta: mostra a nova. Sem a sombra ligada, diz por quê e oferece a chave ali mesmo.
  abrirCena(cena('Cripta', false))
  expect(janela()?.textContent).toContain('Cripta')
  expect(botao('Parado', janela())?.matches(':disabled')).toBe(true)
  clicar(botao('Ligar a sombra', janela()))
  expect(useMapStore.getState().map.sombras?.ligado).toBe(true)
  expect(botao('Ligar a sombra', janela())).toBeUndefined()

  // A alça anda com as setas, o lugar fica neste computador, e o Esc devolve o foco a quem abriu.
  act(() => botao('Mover a janela Sol e sombra', janela())?.focus())
  teclar({ key: 'ArrowDown', shiftKey: true })
  const lugar = useJanelaDoSol.getState().lugar
  expect(JSON.parse(localStorage.getItem('lb-janela-do-sol') ?? 'null')).toEqual(lugar)
  teclar({ key: 'Escape' })
  expect(useJanelaDoSol.getState().aberta).toBe(false)
  expect(document.activeElement).toBe(expandir)

  clicar(expandir)
  expect(janela()?.parentElement?.style.transform).toBe(`translate(${lugar?.x}px, ${lugar?.y}px)`)
})
