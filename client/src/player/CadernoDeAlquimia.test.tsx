// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { CadernoNaTela } from '../regras/alquimia/bancadaLivre'
import { CadernoDeAlquimia } from './CadernoDeAlquimia'
import { useCadernoNaTela } from './cadernoNaTela'

let container: HTMLDivElement
let root: Root
beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const CADERNO: CadernoNaTela = {
  paginas: [
    { secao: 'uma', nome: 'Extrato de Teste', faz: 'Cura um pouco.', forma: 'Poção', cor: '#ea808b', receita: [{ id: 'vitalis', gesto: 'extrair' }], quem: 'Ana' },
    { secao: 'duas', nome: 'Fumaça de Teste', faz: 'Atrapalha a visão.', forma: 'Fumaça', cor: '#86a78c', receita: [{ id: 'liana', gesto: 'ferver' }, { id: 'olho', gesto: 'moer' }], quem: '', mudou: true },
  ],
  faltam: { uma: 12, duas: 62 },
}

it('o caderno se lê longe da mesa: aparece com a primeira página, abre, procura e fecha', () => {
  // O jsdom não tem o diálogo do navegador.
  HTMLDialogElement.prototype.showModal = function abrir(this: HTMLDialogElement) { this.open = true }
  HTMLDialogElement.prototype.close = function fechar(this: HTMLDialogElement) { this.open = false; this.dispatchEvent(new Event('close')) }
  act(() => root.render(<CadernoDeAlquimia />))
  expect(container.querySelector('button')).toBeNull()

  act(() => useCadernoNaTela.setState({ caderno: CADERNO }))
  const linha = container.querySelector('button')
  expect(linha?.textContent).toContain('2 de 76 páginas')
  act(() => linha?.click())
  const paginas = (): (string | null)[] => [...container.querySelectorAll('dialog article')].map((pagina) => pagina.textContent)
  expect(paginas()).toHaveLength(2)
  // Só a página que as regras de agora já não dão leva a marca.
  expect(paginas().map((texto) => texto?.includes('As regras mudaram'))).toEqual([false, true])

  // Sem acento e em minúscula, como se digita com pressa.
  const procura = container.querySelector<HTMLInputElement>('dialog input[type="search"]')
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(procura, 'visao')
    procura?.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(paginas()).toEqual([expect.stringContaining('Fumaça de Teste')])

  act(() => container.querySelector<HTMLButtonElement>('dialog .alq-topo button')?.click())
  expect(container.querySelector('dialog')).toBeNull()
})
