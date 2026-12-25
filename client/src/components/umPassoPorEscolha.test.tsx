/** CADA ESCOLHA DE COR É UM CTRL+Z (25/12/2026): nos seletores que mudam o mapa e no editor de puzzle, que tem o desfazer dele. */
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { corDoPinoParaGravar } from '../lib/pins'
import { puzzleDoModelo } from '../puzzles/padroes'
import { useFerramentaDaAgua } from '../stores/ferramentaDaAgua'
import { useMapStore } from '../stores/mapStore'
import type { Agua, Pin, Token } from '../types/map'
import { AguaControls } from './AguaControls'
import { CorDoPino } from './livro/CorETamanhoDoPino'
import { useEditorDoPuzzleStore } from './puzzles/editorDoPuzzleStore'
import { EditorDoPuzzleNaTela } from './puzzles/EditorDoPuzzle'
import { JeitoNaFicha } from './vida/JeitoNaFicha'

const LAGO: Agua = { id: 'lago', tipo: 'lago', pontos: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }], cor: '#2d5f8c' }
const PINO: Pin = { id: 'pino', x: 50, y: 50, kind: 'interrogacao', description: '', image: null }
const FICHA: Token = { id: 'ficha', characterId: null, name: 'Bicho', x: 100, y: 100, size: 1, image: null, vida: { jeito: 'bicho' } }

let palco: HTMLDivElement
let raiz: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  palco = document.createElement('div')
  document.body.appendChild(palco)
  raiz = createRoot(palco)
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 20, 20, 40), aguas: [LAGO], pins: [PINO], tokens: [FICHA] })
  useFerramentaDaAgua.setState({ tipo: 'lago', escolhida: 'lago', pincel: null })
})

afterEach(() => {
  act(() => raiz.unmount())
  palco.remove()
  window.localStorage.clear()
})

function Pino() {
  const cor = useMapStore((estado) => estado.map.pins[0]?.cor)
  return <CorDoPino cor={cor ?? null} onCorChange={(nova) => useMapStore.getState().updatePin('pino', { cor: corDoPinoParaGravar(nova) })} />
}

function Ficha() {
  const token = useMapStore((estado) => estado.map.tokens[0])
  return token?.vida === undefined ? null : <JeitoNaFicha token={token} vida={token.vida} />
}

function seletor(): HTMLInputElement {
  const campo = document.querySelector('input[type="color"]')
  if (!(campo instanceof HTMLInputElement)) throw new Error('sem o seletor de cor')
  return campo
}

/** O que o navegador manda numa escolha: um `input` por movimento do arrasto e um `change` só, quando o seletor fecha. */
function escolher(cores: readonly string[]): void {
  const gravar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  for (const cor of cores) {
    act(() => {
      gravar?.call(seletor(), cor)
      seletor().dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  act(() => {
    seletor().dispatchEvent(new Event('change', { bubbles: true }))
  })
}

function duasEscolhas(tela: ReactNode, desfazer: () => void): string[] {
  act(() => raiz.render(tela))
  const antes = seletor().value
  escolher(['#102030', '#203040'])
  escolher(['#705060', '#807060'])
  const vistas = [seletor().value]
  act(desfazer)
  vistas.push(seletor().value)
  act(desfazer)
  vistas.push(seletor().value === antes ? 'a de antes' : seletor().value)
  return vistas
}

describe('cada escolha de cor é um Ctrl+Z', () => {
  it.each<[string, ReactNode]>([
    ['água', <AguaControls key="agua" />],
    ['pino', <Pino key="pino" />],
    ['jeito da ficha', <Ficha key="ficha" />],
  ])('%s: o 1º Ctrl+Z devolve a primeira escolha; o 2º, a cor de antes', (_nome, tela) => {
    expect(duasEscolhas(tela, () => useMapStore.getState().undo())).toEqual(['#807060', '#203040', 'a de antes'])
  })

  it('visual do puzzle: o mesmo, no Desfazer do editor', () => {
    useEditorDoPuzzleStore.getState().abrir({ tipo: 'rascunho', puzzle: puzzleDoModelo('fonte') })
    const desfazer = () => document.querySelector<HTMLButtonElement>('button[title="Desfazer (Ctrl+Z)"]')?.click()
    expect(duasEscolhas(<EditorDoPuzzleNaTela />, desfazer)).toEqual(['#807060', '#203040', 'a de antes'])
  })
})
