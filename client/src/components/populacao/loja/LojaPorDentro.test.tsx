/** A lista de mercadorias da loja aberta para escrever: o grupo "Lista e preços" não fecha embaixo de quem digita. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { sala } from '../../../lib/perigoPlanta.fixture'
import { useAdventureStore } from '../../../stores/adventureStore'
import { useLivroDoMestreStore } from '../../../stores/livroDoMestreStore'
import { useMapStore } from '../../../stores/mapStore'
import { PaginaPopulacao } from '../PaginaPopulacao'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false }))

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
  const balcao = { id: 'v', x: 300, y: 250, width: 200, height: 50, src: '', linkedMapPath: null, mobilia: 'balcao' as const }
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'Vila', 20, 20, 50), regions: [sala('l', 'Armazém', 100, 100, 500, 500)], props: [balcao] })
  useLivroDoMestreStore.setState({ pagina: 'populacao' })
  act(() => root.render(<PaginaPopulacao />))
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  useAdventureStore.getState().reset()
})

const clicar = (nome: RegExp): void => {
  const botao = [...container.querySelectorAll<HTMLElement>('[aria-label="Lojas desta cena"] :is(button, summary)')].find((b) => nome.test(b.textContent ?? ''))
  if (botao === undefined) throw new Error(`sem o botão ${nome}`)
  act(() => botao.click())
}
/** A tecla cai onde está o foco. O navegador tira o foco de quem está num grupo fechado; o jsdom não, então a conta é daqui. */
const digitar = (letra: string): void => {
  const campo = document.activeElement
  if (!(campo instanceof HTMLInputElement) || campo.closest('details:not([open])') !== null) throw new Error(`a letra "${letra}" caiu fora do campo`)
  const escrever = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    escrever?.call(campo, campo.value + letra)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

it('digitar o nome da mercadoria nova não fecha a lista nem tira o foco; depois, abrir e fechar é só do clique', () => {
  clicar(/^Armazém/)
  clicar(/^Abrir a loja/)
  clicar(/^Pôr mercadorias no balcão/)
  expect([useMapStore.getState().map.pins[0]?.loja, useMapStore.getState().map.pins[0]?.vitrine], 'a loja nasce vazia, já com a vitrine').toEqual([[], {}])
  clicar(/^\+ Mercadoria/)
  const campo = [...container.querySelectorAll('label')].find((l) => l.textContent === 'Mercadoria 1')?.control
  const lista = campo?.closest('details')
  act(() => campo?.focus())
  digitar('P')
  digitar('a')
  expect(useMapStore.getState().map.pins[0]?.loja?.[0]?.nome).toBe('Pa')
  expect([document.activeElement === campo, lista?.open]).toEqual([true, true])

  clicar(/^Lista e preços/)
  expect(lista?.open).toBe(false)
  const pino = useMapStore.getState().map.pins[0]
  act(() => useMapStore.getState().updatePin(pino?.id ?? '', { loja: [{ id: 'nova', nome: '', preco: '' }] }))
  expect(lista?.open, 'a lista que o mestre fechou não abre sozinha').toBe(false)
})
