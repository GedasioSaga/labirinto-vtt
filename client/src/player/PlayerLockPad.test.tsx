import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayerLockPad } from './PlayerLockPad'

/**
 * O CAMPO DA FECHADURA COM SEGREDO serve a dois lugares (uma coisa, um lugar;
 * docs/design/fechaduras/PLANO.md, G2): o cartão do pino ("Combinação", como
 * sempre) e a tela da Senha da porta ("Senha"). Guarda das duas: o rótulo, a
 * tentativa que sai e o "Tentar" desligado enquanto confere.
 */
let host: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function digitar(input: HTMLInputElement, texto: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    setter?.call(input, texto)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('PlayerLockPad no pino e na Senha da porta', () => {
  it('no pino: o rótulo de sempre ("Combinação") e a tentativa aparada', () => {
    const onTry = vi.fn()
    act(() => root.render(<PlayerLockPad pinId="cofre" lock={{ forma: 'teclado' }} sending={false} onTry={onTry} />))
    const input = host.querySelector<HTMLInputElement>('#pp-lock-input-cofre')
    expect(host.querySelector('label[for="pp-lock-input-cofre"]')?.textContent).toBe('Combinação')
    if (input === null) throw new Error('sem o campo')
    digitar(input, ' 6-12-18 ')
    act(() => host.querySelector('form')?.requestSubmit())
    expect(onTry).toHaveBeenCalledWith('6-12-18')
  })

  it('na Senha da porta: o rótulo "Senha", e conferindo o "Tentar" desliga', () => {
    act(() => root.render(<PlayerLockPad pinId="senha-x" lock={{ forma: 'teclado' }} rotulo="Senha" sending={true} onTry={() => {}} />))
    expect(host.querySelector('label[for="pp-lock-input-senha-x"]')?.textContent).toBe('Senha')
    const botao = host.querySelector<HTMLButtonElement>('button[type="submit"]')
    expect(botao?.disabled).toBe(true)
    expect(botao?.textContent).toBe('Conferindo…')
  })

  it('os volantes do pino continuam: girar e tentar manda os dígitos na ordem', () => {
    const onTry = vi.fn()
    act(() => root.render(<PlayerLockPad pinId="v" lock={{ forma: 'volantes', casas: 2 }} sending={false} onTry={onTry} />))
    act(() => host.querySelector<HTMLButtonElement>('[aria-label="Girar o volante 2 para baixo"]')?.click())
    act(() => host.querySelector('form')?.requestSubmit())
    expect(onTry).toHaveBeenCalledWith('09')
  })
})
