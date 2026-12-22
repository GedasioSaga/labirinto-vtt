/** ITEM 10 (22/12/2026): no balão "Luz da cena", cada efeito liga e desliga, e o arrasto da força é um passo só do Ctrl+Z. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMapStore } from '../../stores/mapStore'
import { LuzVivaDaCena } from './LuzVivaDaCena'

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const { luzViva: _antes, ...map } = useMapStore.getState().map
  useMapStore.setState({ map, past: [], future: [] })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<LuzVivaDaCena />))
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
})

const campo = (tipo: string): HTMLInputElement | null => container.querySelector(`input[type="${tipo}"]`)

function arrastarPara(valor: number): void {
  const deslizante = campo('range')
  if (deslizante === null) throw new Error('sem o deslizante da força')
  // O React só vê a mudança pelo setter nativo do input.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(deslizante, String(valor))
  act(() => void deslizante.dispatchEvent(new Event('input', { bubbles: true })))
}

describe('as chaves da luz viva', () => {
  it('liga na força de partida, o arrasto vira um passo só, e desligar guarda a força', () => {
    expect(campo('range')).toBeNull()
    act(() => campo('checkbox')?.click())
    expect(useMapStore.getState().map.luzViva).toEqual({ realce: { ligado: true, valor: 60 } })

    const passos = useMapStore.getState().past.length
    for (const valor of [70, 80, 90]) arrastarPara(valor)
    act(() => vi.runOnlyPendingTimers())
    expect(useMapStore.getState().map.luzViva?.realce).toEqual({ ligado: true, valor: 90 })
    expect(useMapStore.getState().past).toHaveLength(passos + 1)

    act(() => campo('checkbox')?.click())
    expect(useMapStore.getState().map.luzViva?.realce).toEqual({ ligado: false, valor: 90 })
    expect(campo('range')).toBeNull()
  })
})
