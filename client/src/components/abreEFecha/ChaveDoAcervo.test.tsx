import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { novoItemDoCatalogo } from '../../lib/acervoDeItens'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { AbreEFechaDoObjeto } from './AbreEFechaDoObjeto'

/** A CHAVE SAI DO ACERVO (ideia 8, 27/12/2026): escolher o item grava o nome dele, que é o que a tranca confere na mochila. */

let container: HTMLDivElement
let root: Root
const antes = useAcervoDeItensStore.getState()

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  useAcervoDeItensStore.setState(antes, true)
})

const jaula = (): Prop => {
  const achada = useMapStore.getState().map.props.find(({ id }) => id === 'j1')
  if (achada === undefined) throw new Error('a jaula sumiu do mapa')
  return achada
}
const botao = (nome: string): HTMLButtonElement => {
  const achado = [...container.querySelectorAll('button')].find((b) => b.textContent === nome)
  if (achado === undefined) throw new Error(`sem o botão "${nome}"`)
  return achado
}

describe('ChaveDoAcervo', () => {
  it('escolher no Acervo grava o nome do item na tranca, fecha a escolha e devolve o foco', () => {
    const itens = ['Tocha', 'Chave do carcereiro'].map((nome) => ({ ...novoItemDoCatalogo(), id: nome, nome }))
    useAcervoDeItensStore.setState({ itens, recarregar: async () => undefined })
    const peca: Prop = { ...criarMovel('jaulaDeChao', { x: 100, y: 100 }, 50, 'j1'), abreEFecha: { jogador: true, trancado: true } }
    useMapStore.setState({ map: { ...createEmptyMap('m1', 'Cadeia', 10, 10, 50), props: [peca] } })
    const Ficha = () => <AbreEFechaDoObjeto prop={useMapStore((s) => s.map.props[0])} />
    act(() => root.render(<Ficha />))

    act(() => botao('Escolher do acervo').click())
    const opcao = [...container.querySelectorAll<HTMLElement>('[role="option"]')].find((li) => li.getAttribute('aria-label')?.startsWith('Chave do carcereiro'))
    act(() => opcao?.click())

    expect(jaula().abreEFecha).toEqual({ jogador: true, trancado: true, chave: 'Chave do carcereiro' })
    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(document.activeElement).toBe(botao('Escolher do acervo'))
    expect(container.querySelector<HTMLInputElement>('input[type="text"]')?.value).toBe('Chave do carcereiro')
  })
})
