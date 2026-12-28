/**
 * A SESSÃO QUE O MESTRE ESCOLHEU FICA: na página Roteiro do Livro, com outra sessão em jogo, o botão põe em jogo a
 * escolhida, e nenhum botão a troca por outra. O disco é de mentira e os dados, inventados (repositório público).
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { IndiceDoPreparo } from '../../lib/preparo/tipos'
import { useMapStore } from '../../stores/mapStore'
import { usePreludio } from '../estado/preludio'
import { PaginaRoteiro } from './PaginaRoteiro'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const disco = vi.hoisted(() => ({ indice: null as IndiceDoPreparo | null, recusa: null as string | null }))

vi.mock('../midia', () => ({ prepararMidia: async () => null, urlDaMidia: () => null, useRaizDaMidia: () => null }))
vi.mock('../../lib/preparo/disco', async (importar) => {
  const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
  const verbetes = new Map(['a-guardada', 'a-em-jogo'].map((id, ordem) => [id, { ...verbeteNovo('sessao', `Inventada ${id}`, { campanhas: [], ordem }), id }]))
  const novo = async () => ({ estado: 'novo' })
  return {
    ...(await importar<typeof import('../../lib/preparo/disco')>()),
    lerIndiceDoPreparo: async () => ({ estado: 'ok', valor: structuredClone(disco.indice), aviso: null }),
    gravarIndiceDoPreparo: async (indice: IndiceDoPreparo) => {
      if (disco.recusa !== null) throw new Error(disco.recusa)
      disco.indice = structuredClone(indice)
    },
    listarNoPreparo: async (onde: string) => (onde === 'verbetes' ? [...verbetes.keys()] : []),
    lerVerbete: async (id: string) => ({ estado: 'ok', valor: verbetes.get(id), aviso: null }),
    lerRevelado: novo,
    lerTempo: novo,
  }
})

let raiz: Root
let casa: HTMLElement
const mapa = () => useMapStore.getState().map.id
const marcadas = () => ({ doMapa: disco.indice?.sessoesDosMapas?.find((uma) => uma.chave === mapa())?.sessaoId, emJogo: disco.indice?.emJogo })
const nota = () => casa.querySelector('.pr-roteiro__nota')
const apertar = () => act(async () => nota()?.querySelector('button')?.click())
const escolher = (id: string) =>
  act(async () => {
    const lista = casa.querySelector('select')
    if (lista === null) throw new Error('sem a lista de sessões')
    lista.value = id
    lista.dispatchEvent(new Event('change', { bubbles: true }))
  })

beforeEach(async () => {
  disco.recusa = null
  disco.indice = { formato: 1, campanhas: [], emJogo: 'a-em-jogo', sessoesDosMapas: [{ chave: mapa(), sessaoId: 'a-em-jogo' }], extras: {} }
  await usePreludio.getState().carregar()
  casa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(casa)
  await act(async () => raiz.render(<PaginaRoteiro aoAbrirNaMesa={async () => ({ t: 'abriu' })} />))
})
afterEach(() => {
  act(() => raiz.unmount())
  casa.remove()
})

it('escolher guarda com o mapa e diz; com outra em jogo, o botão põe em jogo a escolhida, que continua no mapa', async () => {
  await escolher('a-guardada')
  expect(marcadas()).toEqual({ doMapa: 'a-guardada', emJogo: 'a-em-jogo' })
  await apertar()
  expect(marcadas()).toEqual({ doMapa: 'a-guardada', emJogo: 'a-guardada' })
  expect(casa.querySelector('select')?.value).toBe('a-guardada')
  // Nada mais a resolver: a linha só confirma, sem botão.
  expect([nota()?.textContent, nota()?.querySelector('button')]).toEqual(['Guardada com este mapa.', null])
})

it('o disco recusou pôr em jogo: a tela diz o motivo e qual continua em jogo, a escolha fica, e Tentar de novo resolve', async () => {
  await escolher('a-guardada')
  expect(nota()?.textContent).toBe('Guardada com este mapa. A sessão em jogo agora é outra: Inventada a-em-jogo.Pôr esta sessão em jogo')
  disco.recusa = 'disco cheio'
  await apertar()
  expect(nota()?.getAttribute('role')).toBe('alert')
  expect(nota()?.textContent).toMatch(/^Não deu para gravar a sessão em jogo: .*A sessão em jogo agora é outra: Inventada a-em-jogo\.Tentar de novo$/)
  expect(marcadas()).toEqual({ doMapa: 'a-guardada', emJogo: 'a-em-jogo' })
  disco.recusa = null
  await apertar()
  expect(marcadas()).toEqual({ doMapa: 'a-guardada', emJogo: 'a-guardada' })
})
