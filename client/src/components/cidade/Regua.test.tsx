/** A RÉGUA DO CARTÃO: o pedido que não entrou não deixa na tela um número que a cidade não tem. */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { Regua } from './Regua'

it('a régua volta ao valor da ilha quando o pedido não entra, e espera a mão soltar', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  const caixa = document.body.appendChild(document.createElement('div'))
  const raiz = createRoot(caixa)
  const mostrar = (valor: number, recusas: number): void => act(() => raiz.render(<Regua id="giro" rotulo="Giro" valor={valor} limites={[0, 359]} passo={1} dizer={(v) => `${v}°`} recusas={recusas} aoMudar={() => undefined} />))
  const regua = (): HTMLInputElement => {
    const achada = caixa.querySelector<HTMLInputElement>('#giro')
    if (achada === null) throw new Error('sem a régua')
    return achada
  }
  const mao = (evento: string): void => act(() => { regua().dispatchEvent(new Event(evento, { bubbles: true })) })
  const levar = (valor: number): void => {
    act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(regua(), String(valor)) })
    mao('input')
    act(() => { vi.runAllTimers() })
  }
  mostrar(10, 0)
  mao('pointerdown')
  levar(90)
  mao('pointerup')
  expect(regua().value).toBe('90')
  mostrar(10, 1)
  expect(regua().value).toBe('10')
  // A recusa que chega com a mão na régua não a puxa: ela volta ao soltar.
  mao('pointerdown')
  levar(120)
  mostrar(10, 2)
  expect(regua().value).toBe('120')
  mao('pointerup')
  expect(regua().value).toBe('10')
  act(() => raiz.unmount())
  caixa.remove()
  vi.useRealTimers()
})
