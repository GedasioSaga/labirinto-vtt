import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { misturar } from '../../regras/alquimia/livre/misturar'
import { anotarNoCaderno } from '../../regras/alquimia/livre/caderno'
import type { IngredienteNaMesa } from '../../regras/alquimia/bancadaLivre'
import { alquimiaDoGrupo, guardarAlquimiaDoGrupo } from '../../stores/alquimiaDoGrupoStore'
import { useToastStore } from '../../stores/toastStore'
import { CadernoDoMestre } from './CadernoDoMestre'

/** O caderno do mestre, por cliques: o "Desfazer" devolve só o que ele tirou, e o número parado diz por quê. */

let container: HTMLDivElement
let root: Root
beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  useToastStore.setState({ toasts: [] })
  guardarAlquimiaDoGrupo({ paginas: [] })
  act(() => root.render(<CadernoDoMestre aberto onFechar={() => undefined} />))
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const janela = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]') ?? document.body
const botao = (nome: string): HTMLButtonElement | undefined => [...janela().querySelectorAll('button')].find((um) => um.textContent?.trim().startsWith(nome))
const marca = (nome: string): HTMLInputElement | undefined => [...janela().querySelectorAll<HTMLInputElement>('input')].find((um) => [...(um.labels ?? [])].some((rotulo) => rotulo.textContent?.trim() === nome) || um.getAttribute('aria-label') === nome)
const clica = (alvo: HTMLElement | undefined): void => {
  expect(alvo, 'o controle está na tela').toBeDefined()
  act(() => alvo?.click())
}
const descobre = (id: string, quem: string): void => {
  const mesa: IngredienteNaMesa[] = [{ id, gesto: 'extrair' }, { id: 'agua', gesto: null }]
  act(() => guardarAlquimiaDoGrupo(anotarNoCaderno(alquimiaDoGrupo(), misturar(mesa), quem, mesa).grupo))
}
const paginas = (): string[] => (alquimiaDoGrupo()?.paginas ?? []).map(({ chave, quem }) => `${chave} ${quem}`).sort()

it('"Desfazer" devolve a página que o mestre tirou, com quem a achou, e deixa a que o jogador achou no meio', () => {
  descobre('aquatica', 'Caio')
  clica(botao('Bálsamo de Orvalho'))
  clica(marca('No caderno do grupo'))
  expect(paginas()).toEqual([])
  descobre('azul', 'Bia')
  const [aviso] = useToastStore.getState().toasts
  act(() => aviso.actions?.find(({ label }) => label === 'Desfazer')?.run())
  expect(paginas()).toEqual(['c:aquatica Caio', 'c:azul Bia'])
  // Pelo teclado, sem alcançar o aviso: religar a chave também devolve a do Caio, e não uma "que o mestre mostrou".
  act(() => useToastStore.setState({ toasts: [] }))
  clica(marca('No caderno do grupo'))
  expect(useToastStore.getState().toasts).toHaveLength(1)
  clica(marca('No caderno do grupo'))
  expect(paginas()).toEqual(['c:aquatica Caio', 'c:azul Bia'])
  expect(useToastStore.getState().toasts, 'o aviso sem nada a desfazer sai').toEqual([])
})

it('com a chave desligada, os números dela param, dizem por quê, e o botão liga de volta', () => {
  clica(marca('Números e regras') ?? botao('Números e regras'))
  clica(botao('Flor Aquática'))
  const parado = (nome: string): boolean => marca(nome)?.closest('fieldset')?.disabled === true
  const campos = (): [boolean, boolean] => [parado('Vida que cura'), parado('Turnos de Congelado')]
  expect(campos()).toEqual([false, false])
  clica(marca('O que cuida'))
  expect(campos()).toEqual([true, false])
  expect(janela().textContent).toContain('Parado: “O que cuida” está desligado.')
  clica(botao('Ligar “O que cuida”'))
  expect(campos()).toEqual([false, false])
  expect(janela().textContent).not.toContain('Parado:')
})
