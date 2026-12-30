/**
 * QUEM MORA NA CASA (P32): a família sai do censo da População e tem de ser a mesma toda vez que o mestre clicar na casa,
 * também depois de mexer no resto do bairro, e ninguém pode ter duas casas.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { comBairro, mapaDeCapim } from '../../regras/cidade/cidadeGrande.testkit'
import { N } from '../../regras/cidade/modelos'
import { cenaDoMapa, comACidade, contaDoGesto } from '../../regras/cidade/noMapa'
import { familiasDaZona } from '../../regras/cidade/quemMora'
import { pessoaDoCenso } from '../../regras/populacao/censo'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import type { CasaLeve } from '../../types/mapa/cidade'
import type { Cidade, Zona } from '../../types/populacao'
import { QuemMoraNaCasa } from './QuemMoraNaCasa'

const POR_CASA = 3
const zona = (moradores: number): Zona => ({ id: 'z-cais', nome: 'Cais', uso: 'moradia', padrao: 'medio', moradores })
const cidade = (moradores: number): Cidade => ({ id: 'c1', nome: 'Vila', semente: 'maré', epoca: 'medieval', moradores, zonas: [zona(moradores)], consultados: [], cenas: [] })

let caixa: HTMLDivElement
let raiz: Root

const casas = (): readonly CasaLeve[] => useMapStore.getState().map.cidade?.casas ?? []
const familias = (moradores: number): ReadonlyMap<number, readonly number[]> => familiasDaZona(useMapStore.getState().map, zona(moradores))
function cartao(casa: CasaLeve): string[] {
  act(() => raiz.render(<QuemMoraNaCasa casa={casa} />))
  return [...caixa.querySelectorAll('li span')].map((s) => s.textContent ?? '')
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  useAdventureStore.getState().reset()
  const map = comBairro(mapaDeCapim(48), [[6, 6], [42, 6], [42, 42], [6, 42]], 7)
  useMapStore.getState().loadMap(map)
  useMapStore.getState().mudarQuemMora(map.cidade?.bairros[0].id ?? 0, { zona: 'z-cais', porCasa: POR_CASA })
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
  useAdventureStore.getState().reset()
})

it('a casa tem sempre a mesma família, também depois de outra sair, e ninguém mora em duas', () => {
  const [velha, ...outras] = [...casas()].sort((a, b) => a[N] - b[N])
  expect(outras.length, 'o bairro tem casas para comparar').toBeGreaterThan(10)
  cartao(velha)
  expect(caixa.textContent, 'sem População, o cartão diz como ligar').toContain('crie uma cidade com zonas na População')

  // Gente para umas três casas em cada quatro.
  const moradores = Math.floor((casas().length * POR_CASA * 3) / 4)
  act(() => {
    useAdventureStore.getState().virarAventura(null)
    useAdventureStore.setState(({ adventure }) => (adventure === null ? {} : { adventure: { ...adventure, populacao: { sessao: 1, cidades: [cidade(moradores)] } } }))
  })
  const antes = familias(moradores)
  const todos = [...antes.values()].flat()
  expect(new Set(todos).size, 'ninguém em duas casas').toBe(todos.length)
  expect(todos.length, 'todo mundo da zona tem casa').toBe(moradores)

  const comGente = outras.filter((c) => antes.get(c[N])?.length === POR_CASA)
  const familia = cartao(comGente[5])
  expect(familia).toHaveLength(POR_CASA)
  // O ofício guardado de quem o grupo já conhecia pode não combinar com o nome ("Caetano, costureira"): o cartão o lê combinado.
  const [n = 0] = antes.get(comGente[5][N]) ?? []
  const pessoa = pessoaDoCenso(cidade(moradores), zona(moradores), n)
  const [cru, combinado] = pessoa.dela ? ['costureiro', 'costureira'] : ['costureira', 'costureiro']
  const conhecer = (consultados: Cidade['consultados']) => act(() => useAdventureStore.setState(({ adventure }) => (adventure === null ? {} : { adventure: { ...adventure, populacao: { sessao: 1, cidades: [{ ...cidade(moradores), consultados }] } } })))
  conhecer([{ zona: pessoa.zona, n, oficio: cru, desde: 1, vista: 1, memorias: [] }])
  expect(cartao(comGente[5])[0]).toBe(`${pessoa.primeiro}${combinado}, ${pessoa.idade} anos`)
  conhecer([])
  act(() => {
    const { map } = useMapStore.getState()
    useMapStore.getState().loadMap(comACidade(map, contaDoGesto(cenaDoMapa(map), { tipo: 'apagarCasas', casas: [velha[N]] })))
  })
  const depois = familias(moradores)
  expect(comGente.filter((c) => depois.get(c[N])?.join() !== antes.get(c[N])?.join()), 'nenhuma outra família mudou').toEqual([])
  expect(cartao(comGente[5])).toEqual(familia)

  // PÔR NA RUA com o mestre noutro andar: a ficha nasce diante da casa, no térreo, e ele vai junto.
  act(() => useMapStore.setState({ pisoAtivo: 1 }))
  act(() => [...caixa.querySelectorAll('button')].find((b) => b.textContent === 'Pôr na rua')?.click())
  const { map, pisoAtivo } = useMapStore.getState()
  expect([map.tokens.map(pisoDe), pisoAtivo]).toEqual([[0], 0])
})
