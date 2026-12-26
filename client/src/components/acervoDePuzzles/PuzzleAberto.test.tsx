import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import type { CartaoDoPuzzle } from '../../puzzles/acervo/agrupar'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { PuzzleAberto } from './PuzzleAberto'

/** O aviso "3 peças entraram no mapa… Ctrl+Z desfaz" ficava na tela depois do Ctrl+Z (caça a bugs de 26/12/2026). */

const PLACA = { id: 'placa', nome: 'Placa de teste', imagem: null, descricao: '', categoria: 'Peça de puzzle', preco: null, empilhavel: false } as unknown as ItemDoCatalogo // só o que a tela lê (fixture de teste)

const cartao = (noMapa: number): CartaoDoPuzzle => ({
  id: 'c', tipo: 'montado', nome: 'Porta de teste', arte: null, modeloId: null, mapas: [], outras: [], semEscolha: 0, recente: 0,
  pecas: [{ itemId: PLACA.id, nome: PLACA.nome, item: PLACA, soNoMapa: false, imagem: null, pedidas: 1, lugares: noMapa === 0 ? [] : [{ tipo: 'mochila', quem: 'Rute', naMesa: true, quantas: noMapa, copia: {} as never }] }],
})

let container: HTMLDivElement
let root: Root
const desenhar = (noMapa: number) =>
  act(() => root.render(<PuzzleAberto cartao={cartao(noMapa)} acoes={{ abrir: () => undefined, arrastar: () => undefined, engolirClique: () => false }} porNoMapa={() => 1} onErro={(erro) => expect(erro).toBe('')} onVoltar={() => undefined} />))
const aviso = () => container.querySelector('.pza-aberto__aviso')?.textContent ?? ''

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useAcervoDeItensStore.setState({ itens: [PLACA], podeGravar: true })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

it('o aviso de que as peças entraram some quando o Ctrl+Z as tira do mapa', async () => {
  desenhar(0)
  const por = [...container.querySelectorAll('button')].find((botao) => botao.textContent === 'Pôr todas no mapa')
  await act(async () => por?.click())
  desenhar(1)
  expect(aviso()).toContain('1 peça entrou no mapa')
  desenhar(0)
  expect(aviso()).toBe('')
})
