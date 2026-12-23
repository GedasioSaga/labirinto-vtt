import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CANAIS_NEUTROS } from '../../regras/canaisDeSom'
import { PREFERENCIA_DE_SOM_PADRAO, useSomStore } from '../../stores/somStore'
import { ControleDeSom } from '../ControleDeSom'

/* MÚSICA, EFEITOS E SALA no "Som da mesa" do jogador (pedido do dono, 23/12/2026). No mestre o controle segue um só. */

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useSomStore.setState({ ...PREFERENCIA_DE_SOM_PADRAO, canais: CANAIS_NEUTROS })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  useSomStore.setState({ ...PREFERENCIA_DE_SOM_PADRAO, canais: CANAIS_NEUTROS })
})

const barras = () => [...container.querySelectorAll<HTMLInputElement>('input[type="range"]')]
const estado = () => barras().map((barra) => `${barra.labels?.[0]?.textContent}: ${barra.getAttribute('aria-valuetext')}`)
const interruptor = (nome: string): HTMLElement => {
  const achado = container.querySelector<HTMLElement>(`[role="switch"][aria-label="${nome}"]`)
  if (achado === null) throw new Error(`sem o liga/desliga de "${nome}"`)
  return achado
}

it('cada som tem a barra e o liga/desliga com nome, e mexer num não mexe nos outros', () => {
  const tocar = vi.fn()
  act(() => root.render(<ControleDeSom variante="flutuante" tocar={tocar} destravar={() => () => undefined} />))
  act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Som"]')?.click())
  expect(estado()).toEqual(['Volume geral: 35%', 'Música ambiente: 100%', 'Efeitos sonoros: 100%', 'Efeitos de sala: 100%'])
  for (const nome of ['Música ambiente', 'Efeitos sonoros', 'Efeitos de sala']) expect(interruptor(nome).getAttribute('aria-checked')).toBe('true')

  // A alça da música vai a 40% e é solta: só ela muda, e a amostra toca no volume dela.
  const musica = barras()[1]
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(musica, '40')
    musica?.dispatchEvent(new Event('input', { bubbles: true }))
    musica?.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect(estado()).toEqual(['Volume geral: 35%', 'Música ambiente: 40%', 'Efeitos sonoros: 100%', 'Efeitos de sala: 100%'])
  expect(tocar.mock.calls).toEqual([['item', 'musica']])

  // Desligar a sala não toca nada nem mexe nos outros; a barra dela guarda o volume.
  act(() => interruptor('Efeitos de sala').click())
  expect(interruptor('Efeitos de sala').getAttribute('aria-checked')).toBe('false')
  expect(interruptor('Efeitos sonoros').getAttribute('aria-checked')).toBe('true')
  expect(estado()).toEqual(['Volume geral: 35%', 'Música ambiente: 40%', 'Efeitos sonoros: 100%', 'Efeitos de sala: 100%, desligado'])
  expect(tocar).toHaveBeenCalledTimes(1)

  // No mestre (a ficha do livro) há uma barra só.
  act(() => root.render(<ControleDeSom key="mestre" variante="ficha" tocar={tocar} destravar={() => () => undefined} />))
  expect(barras()).toHaveLength(1)
})

it('no toque, rolar o painel com o dedo na barra não mexe no volume; arrastar de lado e o toque parado mexem', () => {
  const tocar = vi.fn()
  act(() => root.render(<ControleDeSom variante="flutuante" tocar={tocar} destravar={() => () => undefined} />))
  act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Som"]')?.click())
  const musica = barras()[1]
  if (musica === undefined) throw new Error('sem a barra da música')
  const dedo = (tipo: string, clientX: number, clientY: number) =>
    act(() => void musica.dispatchEvent(new PointerEvent(tipo, { bubbles: true, isPrimary: true, pointerId: 5, pointerType: 'touch', clientX, clientY })))
  /** O que o navegador faz sozinho com o dedo: já ao encostar, leva a alça até ele. */
  const alcaNoDedo = (valor: string) =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(musica, valor)
      musica.dispatchEvent(new Event('input', { bubbles: true }))
    })
  const soltou = () => act(() => void musica.dispatchEvent(new Event('change', { bubbles: true })))
  const volume = () => `${musica.value} ${useSomStore.getState().canais.musica.volume}`

  // Para cima: a página fica com o gesto e o cancela. A alça não saiu do lugar em momento nenhum.
  dedo('pointerdown', 60, 200)
  alcaNoDedo('18')
  expect(volume()).toBe('100 1')
  dedo('pointermove', 62, 180)
  dedo('pointercancel', 62, 180)
  // O navegador ainda manda o fim da barra ao soltar: sem mudança, sem amostra.
  soltou()
  expect(volume()).toBe('100 1')

  // De lado: segue o dedo assim que ele anda, e a amostra toca ao soltar.
  dedo('pointerdown', 60, 200)
  alcaNoDedo('18')
  dedo('pointermove', 90, 203)
  alcaNoDedo('35')
  expect(volume()).toBe('35 0.35')
  expect(tocar).not.toHaveBeenCalled()
  dedo('pointerup', 90, 203)
  soltou()
  expect(tocar.mock.calls).toEqual([['item', 'musica']])

  // O toque parado vai para onde o dedo tocou.
  dedo('pointerdown', 130, 200)
  alcaNoDedo('60')
  dedo('pointerup', 131, 200)
  soltou()
  expect(volume()).toBe('60 0.6')
})
