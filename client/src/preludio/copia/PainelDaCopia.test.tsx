import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CopiaNoDrive } from './ponteDaCopia'

/** Restaurar uma data do Prelúdio: a lista e a confirmação saíram para `components/copia/EscolhaDaData.tsx`, e aqui tudo continua igual. */

const restaurarCopia = vi.hoisted(() => vi.fn())
const COPIAS: CopiaNoDrive[] = [1, 2].map((n) => ({ id: `c${n}`, nome: `copia-${n}`, quando: new Date(2026, 10, 9 - n, 21, 30).getTime(), arquivos: n, bytes: 1024 * n }))

vi.mock('./ponteDaCopia', () => ({
  contaDoGoogle: async () => ({ ok: true, valor: { credenciaisNaBuild: true, email: 'mestre@example.com' } }),
  // Acabou de copiar: a cópia diária não sai sozinha no meio do teste.
  ultimaCopia: async () => ({ ok: true, valor: { quando: Date.now(), arquivos: 1, bytes: 1 } }),
  copiasNoDrive: async () => ({ ok: true, valor: COPIAS }),
  restaurarCopia,
  ouvirAndamento: () => () => undefined,
}))

const { PainelDaCopia } = await import('./PainelDaCopia')

let container: HTMLDivElement
let root: Root

beforeEach(async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  restaurarCopia.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => root.render(<PainelDaCopia />))
  await clicar('Restaurar uma data…')
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const botoes = (): (string | null)[] => [...container.querySelectorAll('fieldset button')].map((b) => b.textContent)

function botao(nome: string): HTMLButtonElement {
  const achado = [...container.querySelectorAll('button')].find((b) => b.textContent === nome)
  if (achado === undefined) throw new Error(`sem o botão "${nome}"`)
  return achado
}

const clicar = (nome: string) => act(async () => botao(nome).click())
const esc = () => act(async () => void document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })))

it('a mais nova já vem escolhida; confirmar restaura a data escolhida', async () => {
  const datas = [...container.querySelectorAll<HTMLInputElement>('fieldset input')]
  expect(datas.map((data) => data.checked)).toEqual([true, false])
  expect(botoes()).toEqual(['Restaurar esta data…', 'Fechar'])
  await act(async () => datas[1].click())
  await clicar('Restaurar esta data…')
  const confirmacao = container.querySelector('[role="group"][aria-label="Confirmar a restauração"]')
  expect(confirmacao?.textContent).toContain('O de agora não se perde: fica guardado na pasta de dados do app.')
  expect(botoes()).toEqual(['Restaurar esta data', 'Manter o de agora'])
  expect(document.activeElement).toBe(botao('Manter o de agora'))
  restaurarCopia.mockResolvedValue({ ok: true, valor: { arquivos: 2, guardadoEm: null } })
  await clicar('Restaurar esta data')
  expect(restaurarCopia).toHaveBeenCalledWith('c2')
  expect(container.querySelector('fieldset')).toBeNull()
  expect(container.textContent).toContain('O Prelúdio voltou para a cópia de')
})

it('Esc fecha a confirmação, com o foco de volta no botão que a abriu, e depois a lista', async () => {
  await clicar('Restaurar esta data…')
  await esc()
  expect(document.activeElement).toBe(botao('Restaurar esta data…'))
  await esc()
  expect(container.querySelector('fieldset')).toBeNull()
  expect(restaurarCopia).not.toHaveBeenCalled()
})
