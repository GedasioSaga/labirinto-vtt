/**
 * O EDITOR DE TEXTO ACOMPANHA A MEMÓRIA: o que chega da outra tela depois de ele
 * abrir entra no texto que está à vista. Antes ele continuava com o de quando
 * abriu, e a tecla seguinte gravava o velho por cima. Dados inventados.
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Editor } from '@tiptap/core'
import { textoPlano } from '../../lib/preparo/enciclopedia'
import type { TextoRico } from '../../lib/preparo/tipos'
import { useDuasVersoes } from '../estado/duasVersoes'
import { EditorDeTexto } from './EditorDeTexto'

vi.setConfig({ testTimeout: 30_000 })
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
vi.mock('../midia', () => ({ useRaizDaMidia: () => null, urlDaMidia: () => null }))

const documento = (...linhas: string[]): TextoRico => ({ type: 'doc', content: linhas.map((texto) => ({ type: 'paragraph', content: [{ type: 'text', text: texto }] })) })
const linhas = (texto: TextoRico | undefined) => textoPlano(texto).trim().split('\n')

let raiz: Root
let caixa: HTMLElement
let entregues: TextoRico[]
const mostrar = (texto: TextoRico) =>
  act(async () => raiz.render(<EditorDeTexto texto={texto} rotulo="Roteiro" convite="" editavel aoMudar={(novo) => entregues.push(novo)} />))
const campo = () => {
  const no = caixa.querySelector<HTMLElement & { editor?: Editor }>('.pr-texto__campo')
  if (no?.editor === undefined) throw new Error('o editor não abriu')
  return no.editor
}
/** Digita no fim do parágrafo `qual` (a partir de 0). */
const digitar = (texto: string, qual = 0) =>
  act(async () => {
    const { doc } = campo().state
    let fim = 0
    doc.forEach((no, onde, indice) => {
      if (indice === qual) fim = onde + no.nodeSize - 1
    })
    campo().commands.insertContentAt(fim, texto)
  })

beforeEach(() => {
  entregues = []
  useDuasVersoes.setState({ onde: null })
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
})
afterEach(async () => {
  await act(async () => raiz.unmount())
  caixa.remove()
})

it('o texto que chega depois de abrir aparece, não conta como edição, e a tecla seguinte vai com ele', async () => {
  await mostrar(documento('O cais dorme.', 'Fim.'))
  await mostrar(documento('O barqueiro mente.', 'Fim.'))
  expect(caixa.textContent).toContain('O barqueiro mente.')
  await act(async () => new Promise((pronto) => setTimeout(pronto, 300)))
  expect(entregues).toEqual([])
  await digitar(' E foge.')
  await act(async () => new Promise((pronto) => setTimeout(pronto, 300)))
  expect(linhas(entregues.at(-1))).toEqual(['O barqueiro mente. E foge.', 'Fim.'])
  // Desfazer tira só o que se digitou aqui, e não o que veio da outra tela.
  await act(async () => void campo().commands.undo())
  expect(linhas(campo().getJSON() as TextoRico)).toEqual(['O barqueiro mente.', 'Fim.'])
})

it('chegou no meio da digitação: parágrafos diferentes se juntam; no mesmo, ficam as duas versões, com aviso', async () => {
  await mostrar(documento('O cais dorme.', 'Fim.'))
  await digitar(' Chove.', 1)
  await mostrar(documento('O barqueiro mente.', 'Fim.'))
  expect(linhas(campo().getJSON() as TextoRico)).toEqual(['O barqueiro mente.', 'Fim. Chove.'])
  expect(useDuasVersoes.getState().onde).toBeNull()
  await digitar(' E foge.')
  await mostrar(documento('O barqueiro ri.', 'Fim. Chove.'))
  await act(async () => new Promise((pronto) => setTimeout(pronto, 300)))
  expect(linhas(entregues.at(-1))).toEqual(['O barqueiro ri.', 'O barqueiro mente. E foge.', 'Fim. Chove.'])
  expect(useDuasVersoes.getState().onde).toBe('Roteiro')
})
