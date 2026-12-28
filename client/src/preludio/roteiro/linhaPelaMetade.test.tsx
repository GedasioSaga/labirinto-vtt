/**
 * A LINHA PELA METADE DA ABA ROTEIRO: o Livro mantém a aba montada, então sair dela não desmonta nada. O que o mestre
 * deixou escrito em "O que aconteceu" tem de estar no disco (de mentira) ao trocar de aba e ao recolher o Livro, uma vez
 * só; com a aba à vista a linha é dele, e só fechar o programa pergunta. Dados inventados (repositório público).
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import { dadosDaSessao } from '../../lib/preparo/sessoes'
import type { Verbete } from '../../lib/preparo/tipos'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { preludioDeixaFechar } from '../aoFechar'
import { usePreludio } from '../estado/preludio'
import { rascunhoSeguraAPagina } from '../estado/rascunhos'
import { PaginaRoteiro } from './PaginaRoteiro'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const disco = vi.hoisted(() => new Map<string, Verbete>())

vi.mock('../midia', () => ({ prepararMidia: async () => null, urlDaMidia: () => null, useRaizDaMidia: () => null }))
vi.mock('../../lib/preparo/disco', async (importar) => ({
  ...(await importar<typeof import('../../lib/preparo/disco')>()),
  lerIndiceDoPreparo: async () => ({ estado: 'ok', valor: { formato: 1, campanhas: [{ id: 'mar', nome: 'Mar inventado' }] }, aviso: null }),
  listarNoPreparo: async (onde: string) => (onde === 'verbetes' ? [...disco.keys()] : []),
  lerVerbete: async (id: string) => ({ estado: 'ok', valor: disco.get(id), aviso: null }),
  gravarVerbete: async (verbete: Verbete) => void disco.set(verbete.id, verbete),
  lerRevelado: async () => ({ estado: 'novo' }),
  lerTempo: async () => ({ estado: 'novo' }),
}))
vi.mock('../../lib/preparo/quadros', async (importar) => ({ ...(await importar<typeof import('../../lib/preparo/quadros')>()), listarQuadros: async () => [] }))

let raiz: Root
const anotado = (sessao: Verbete | undefined) => (sessao === undefined ? [] : dadosDaSessao(sessao).aconteceu.map(({ texto }) => texto))
const naLista = () => anotado(usePreludio.getState().verbetes.get('sessao'))
const noDisco = () => anotado(disco.get('sessao'))
const livro = (mudar: () => void) => act(async () => mudar())
const { abrirPagina, setRecolhido } = useLivroDoMestreStore.getState()
const escrever = (texto: string) =>
  act(async () => {
    const campo = document.querySelector<HTMLInputElement>('input[aria-label="Novo acontecimento"]')
    if (campo === null) throw new Error('o campo da linha nova não está na tela')
    // O React só vê a mudança pelo setter do próprio campo.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(campo, texto)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
const perguntar = vi.fn(async () => false)
const fecharOPrograma = () => act(() => preludioDeixaFechar({ esperaMaximaMs: 1000, perguntar }))

beforeEach(async () => {
  disco.clear()
  disco.set('sessao', { ...verbeteNovo('sessao', 'Sessão inventada', { campanhas: ['mar'] }), id: 'sessao' })
  perguntar.mockClear()
  abrirPagina('roteiro')
  await usePreludio.getState().carregar()
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => raiz.render(<PaginaRoteiro aoAbrirNaMesa={async () => ({ t: 'abriu' })} />))
})
afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
})

it('sair da aba ou recolher o Livro põe a linha na lista, uma vez só, e ela vai ao disco; com a aba à vista ninguém fica preso, e fechar o programa pergunta', async () => {
  await escrever('A ponte ca')
  await livro(() => abrirPagina('cena'))
  expect(naLista()).toEqual(['A ponte ca'])
  // Nada ficou por salvar: o programa fecha sem perguntar, e a linha está no arquivo.
  expect([await fecharOPrograma(), perguntar.mock.calls.length, noDisco()]).toEqual([true, 0, ['A ponte ca']])

  await livro(() => abrirPagina('roteiro'))
  await escrever('Beto fugiu')
  await livro(() => setRecolhido(true))
  expect(naLista()).toEqual(['A ponte ca', 'Beto fugiu'])

  await livro(() => setRecolhido(false))
  await escrever('A maré sub')
  expect(rascunhoSeguraAPagina()).toBe(false)
  expect([await fecharOPrograma(), perguntar.mock.calls.length, naLista().length]).toEqual([false, 1, 2])

  // Trocar de mapa desmonta a página: a linha entra uma vez, e as que já tinham entrado não voltam.
  act(() => raiz.render(null))
  expect(naLista()).toEqual(['A ponte ca', 'Beto fugiu', 'A maré sub'])
})
