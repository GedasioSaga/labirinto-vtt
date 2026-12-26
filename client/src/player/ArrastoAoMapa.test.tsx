/**
 * ARRASTAR O ITEM AO MAPA NUM PISO ALTO (26/12/2026): com um piso embaixo a página monta dois mapas, e o de baixo, borrado e
 * sem toque, vem primeiro. O item tem de cair no mapa em que ela joga, na casa pela câmera dele.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useArrastoAoMapa } from './ArrastoAoMapa'
import type { InventorySlot } from './inventario'

const TOCHA: InventorySlot = { key: 'tocha', kind: 'item', nome: 'Tocha', quantidade: 1, itemIds: ['i1'], glyph: 'tocha' } as InventorySlot /* só o que o arrasto lê */
const CASA = { col: 3, row: 2 }
const onSoltar = vi.fn()
const onLonge = vi.fn()

function Quadrado() {
  const { comecar, camada } = useArrastoAoMapa({ casasDe: () => ({ casas: [CASA], grid: 50 }), onSoltar, onLonge })
  return <button type="button" onPointerDown={(e) => comecar(e, TOCHA)}>Tocha{camada}</button>
}

let caixa: HTMLDivElement
let raiz: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
})
afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
  Reflect.deleteProperty(document, 'elementFromPoint')
  vi.clearAllMocks()
})

it('num piso alto, o item cai no mapa em que ela joga, e não no de baixo', () => {
  const mapa = (camera: string, embaixo: boolean) => {
    const pai = document.body.appendChild(document.createElement('div'))
    if (embaixo) pai.setAttribute('data-vista-de-baixo', '')
    const canvas = pai.appendChild(document.createElement('canvas'))
    canvas.dataset.camera = camera
    return canvas
  }
  mapa('400 300 0.4', true)
  const dela = mapa('0 0 1', false)
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => dela })
  act(() => raiz.render(<Quadrado />))

  const gesto = (alvo: EventTarget, tipo: string, clientX: number, clientY: number) =>
    act(() => void alvo.dispatchEvent(new PointerEvent(tipo, { bubbles: true, button: 0, pointerId: 5, pointerType: 'mouse', clientX, clientY })))
  const botao = caixa.querySelector('button')
  if (botao === null) throw new Error('sem o quadrado')
  gesto(botao, 'pointerdown', 500, 400)
  gesto(window, 'pointermove', 300, 200)
  gesto(window, 'pointermove', 175, 125)
  gesto(window, 'pointerup', 175, 125)
  expect(onSoltar).toHaveBeenCalledExactlyOnceWith(TOCHA, CASA)
  expect(onLonge).not.toHaveBeenCalled()
})
