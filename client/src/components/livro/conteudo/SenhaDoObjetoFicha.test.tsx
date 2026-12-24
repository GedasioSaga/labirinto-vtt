import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { novoDesafio } from '../../../lib/desafios'
import { createEmptyMap } from '../../../lib/mapFactory'
import { criarMovel } from '../../../lib/mobilia'
import { useMapStore } from '../../../stores/mapStore'
import { ConteudoDoObjetoFicha } from '../ConteudoDoObjetoFicha'

/*
 * A SENHA NA FICHA DO COFRE (23/12/2026), do cofre novo (sem campo nenhum): o cofre com puzzle diz que é ele a tranca, sem
 * pedir outra senha; sem ele, a senha se escolhe ali e a digitação inteira é um Ctrl+Z.
 */

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  localStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

function FichaDoCofre() {
  const cofre = useMapStore((state) => state.map.props[0])
  return cofre === undefined ? null : <ConteudoDoObjetoFicha prop={cofre} />
}

const secao = () => container.querySelector('.lb-senha-do-objeto')
const opcao = (nome: string) => Array.from(container.querySelectorAll<HTMLButtonElement>('.lb-senha-do-objeto [role="radio"]')).find((b) => b.textContent === nome)
const fechadura = () => useMapStore.getState().map.props[0]?.conteudo?.fechadura

function escrever(campo: HTMLInputElement, texto: string): void {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(campo, texto)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

it('o cofre com puzzle preso diz que é ele a tranca e não oferece a senha; sem puzzle, a senha digitada é um Ctrl+Z só', () => {
  const cofre = criarMovel('cofre', { x: 100, y: 100 }, 50, 'cofre-1')
  const puzzle = { ...novoDesafio('d1', 'puzzle', { tipo: 'objeto', propId: 'cofre-1' }), nome: 'Fusíveis da sala' }
  act(() => useMapStore.setState({ map: { ...createEmptyMap('m1', 'Sala', 10, 10, 50), props: [cofre], desafios: [puzzle] } }))
  act(() => root.render(<FichaDoCofre />))
  expect(secao()?.textContent).toContain('Abre quando o puzzle for resolvido: Fusíveis da sala')
  expect(opcao('Teclado')).toBeUndefined()

  act(() => useMapStore.setState({ map: { ...createEmptyMap('m1', 'Sala', 10, 10, 50), props: [cofre] } }))
  act(() => opcao('Teclado')?.click())
  expect(fechadura()).toMatchObject({ tipo: 'senha' })
  const deFabrica = fechadura()?.senha
  const campo = container.querySelector<HTMLInputElement>('.lb-senha-do-objeto input')
  if (campo === null) throw new Error('sem o campo da senha')
  for (const texto of ['f', 'fa', 'farol', 'farol1887']) escrever(campo, texto)
  expect(fechadura()?.senha).toBe('farol1887')
  act(() => useMapStore.getState().undo())
  expect(fechadura()?.senha).toBe(deFabrica)
})
