/**
 * O CTRL+Z DA PÁGINA POPULAÇÃO (conferência da 0.6.63): ela muda o mapa (moradores, lojas) e a campanha (cidades). O Ctrl+Z
 * desfaz a última coisa feita, na ordem, ali ou no mapa; os botões do alto, só o que é da página, e nunca calados.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { useDeslizantesEDesfazer } from '../../doApp/useDeslizantesEDesfazer'
import { parede, sala } from '../../lib/perigoPlanta.fixture'
import { useAdventureStore } from '../../stores/adventureStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { MapData } from '../../types/map'
import { PaginaPopulacao } from './PaginaPopulacao'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))

const movel = (id: string, mobilia: 'catre' | 'balcao', x: number) => ({ id, x, y: 250, width: 50, height: 100, src: '', linkedMapPath: null, mobilia })
const vila = (): MapData => ({ ...createEmptyMap('m', 'Vila', 20, 20, 50), regions: [sala('c', 'Casa da Rosa', 100, 100, 500, 500)], props: [movel('a', 'catre', 200), movel('b', 'catre', 300), movel('v', 'balcao', 400)] })

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  Element.prototype.scrollIntoView = () => undefined
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  window.localStorage.clear()
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(vila())
  useToastStore.setState({ toasts: [] })
  useLivroDoMestreStore.setState({ pagina: 'populacao' })
  act(() => root.render(<PaginaPopulacao />))
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  useAdventureStore.getState().reset()
})

/** O clique de verdade põe o foco no botão antes de agir. */
const clicar = (nome: RegExp): void => {
  const botao = [...container.querySelectorAll('button')].find((b) => nome.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))
  if (botao === undefined) throw new Error(`sem o botão ${nome}`)
  act(() => {
    botao.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    botao.focus()
    botao.click()
  })
}
/** A tecla vai para onde está o foco: no botão, ou no corpo da página quando ele sumiu ao ser clicado. */
const tecla = (key: 'z' | 'y'): void => {
  act(() => void (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true })))
}
const moradores = (): number => useMapStore.getState().map.moradia?.casas?.[0]?.moradores ?? 0
const lojas = (): number => useMapStore.getState().map.moradia?.lojas?.length ?? 0
const cidades = (): number => useAdventureStore.getState().adventure?.populacao?.cidades.length ?? 0
const criarCidade = (nome: string): void => {
  act(() => void useAdventureStore.getState().criarCidade({ nome, semente: nome, epoca: 'medieval', moradores: 100 }))
}

it('moradores, cidade, loja: o Ctrl+Z volta uma a uma, da última para a primeira, e o Ctrl+Y refaz na ordem', () => {
  clicar(/^Casa da Rosa/)
  clicar(/^Pôr 2 moradores/)
  criarCidade('Porto')
  clicar(/^Aumentar os moradores de Casa da Rosa/)
  expect([moradores(), cidades(), lojas()]).toEqual([3, 1, 0])
  tecla('z')
  expect([moradores(), cidades()], 'o + é a última coisa').toEqual([2, 1])
  tecla('z')
  expect([moradores(), cidades()], 'depois a cidade').toEqual([2, 0])
  tecla('z')
  expect([moradores(), cidades()], 'depois os moradores').toEqual([0, 0])
  tecla('z')
  expect(useMapStore.getState().map.props, 'nada mais foi feito ali').toHaveLength(3)
  tecla('y')
  expect([moradores(), cidades()]).toEqual([2, 0])
  tecla('y')
  tecla('y')
  expect([moradores(), cidades()]).toEqual([3, 1])
  clicar(/^Desfazer na população/)
  expect(moradores(), 'o botão faz o mesmo que a tecla').toBe(2)
})

/** O atalho da janela, que o app liga ao redor do livro. */
function AtalhoDaJanela() {
  useDeslizantesEDesfazer('editor')
  return null
}

it('a parede feita no mapa depois sai primeiro no Ctrl+Z, mesmo com o foco na página, e só então os moradores; o botão da página avisa', () => {
  act(() => root.render(<><AtalhoDaJanela /><PaginaPopulacao /></>))
  const paredes = (): number => useMapStore.getState().map.walls.length
  clicar(/^Casa da Rosa/)
  clicar(/^Pôr 2 moradores/)
  act(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    useMapStore.getState().addWall(parede('p', 600, 100, 600, 500))
  })
  clicar(/^Casa da Rosa/)
  clicar(/^Desfazer na população/)
  expect([paredes(), moradores()], 'o botão promete só o que é da página').toEqual([1, 2])
  expect(useToastStore.getState().toasts.map((t) => t.text).join()).toMatch(/mapa/)
  tecla('z')
  expect([paredes(), moradores()], 'a parede foi a última').toEqual([0, 2])
  tecla('z')
  expect([paredes(), moradores()]).toEqual([0, 0])
  tecla('y')
  expect([paredes(), moradores()], 'e o Ctrl+Y refaz na mesma ordem').toEqual([0, 2])
  tecla('y')
  expect([paredes(), moradores()]).toEqual([1, 2])

  // Voltar a uma cena traz o histórico dela, e isso não é coisa feita: a cidade criada na outra continua sendo a última.
  act(() => void useAdventureStore.getState().createScene('Cais', null))
  criarCidade('Porto')
  act(() => void useAdventureStore.getState().switchScene(useAdventureStore.getState().adventure?.scenes[0]?.id ?? ''))
  expect([paredes(), cidades()]).toEqual([1, 1])
  clicar(/^Casa da Rosa/)
  tecla('z')
  expect([paredes(), cidades()], 'a cidade foi a última, e não a parede antiga desta cena').toEqual([1, 0])
  tecla('z')
  expect(paredes(), 'depois dela, o Ctrl+Z é o da cena').toBe(0)
})
