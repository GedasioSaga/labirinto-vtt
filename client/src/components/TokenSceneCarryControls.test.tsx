import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PARTY_CENTER_LABEL, type PartyDestination } from '../lib/party'
import { ENVIAR, ENVIO_FALHOU, TokenSceneCarryControls } from './TokenSceneCarryControls'

/*
 * A página Ficha ganha "Enviar para cena": o mestre muda o zumbi (ou a ficha
 * do jogador) de cena sem apagar e recriar (e perder nome, cor e foto).
 */

const DESTINOS: PartyDestination[] = [
  { sceneId: 's-terreo', name: 'Térreo', arrivals: [{ pinId: 'alcapao', label: 'Alçapão' }] },
  { sceneId: 's-sotao', name: 'Sótão', arrivals: [] },
]

describe('TokenSceneCarryControls', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  function render(props: { destinations?: PartyDestination[]; onCarry?: (sceneId: string, pinId: string | null) => boolean }): void {
    act(() =>
      root.render(<TokenSceneCarryControls tokenName="Zumbi" destinations={props.destinations ?? DESTINOS} onCarry={props.onCarry ?? (() => true)} />),
    )
  }

  function botao(nome: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find((b) => b.textContent === nome)
  }

  function escolher(select: HTMLSelectElement, valor: string): void {
    act(() => {
      select.value = valor
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }

  it('o destino e a chegada já à vista, e "Enviar" leva ao alçapão escolhido', () => {
    const onCarry = vi.fn(() => true)
    render({ onCarry })
    const form = container.querySelector('form')
    expect(form?.getAttribute('aria-label')).toBe('Enviar Zumbi para outra cena')
    const [cena, chegada] = Array.from(container.querySelectorAll('select'))
    if (cena === undefined || chegada === undefined) throw new Error('faltam as listas de cena e chegada')
    expect(Array.from(cena.options).map((o) => o.textContent)).toEqual(['Térreo', 'Sótão'])
    expect(Array.from(chegada.options).map((o) => o.textContent)).toEqual([PARTY_CENTER_LABEL, 'Alçapão'])

    escolher(chegada, 'alcapao')
    act(() => botao(ENVIAR)?.click())
    expect(onCarry).toHaveBeenCalledWith('s-terreo', 'alcapao')
    expect(onCarry).toHaveBeenCalledTimes(1)
  })

  it('trocar de cena volta a chegada ao centro: o pino escolhido era da outra cena', () => {
    const onCarry = vi.fn(() => true)
    render({ onCarry })
    const [cena, chegada] = Array.from(container.querySelectorAll('select'))
    if (cena === undefined || chegada === undefined) throw new Error('faltam as listas de cena e chegada')
    escolher(chegada, 'alcapao')
    escolher(cena, 's-sotao')
    act(() => botao(ENVIAR)?.click())
    expect(onCarry).toHaveBeenCalledWith('s-sotao', null)
  })

  it('não deu (a cena ou a ficha mudou): o formulário fica aberto com o aviso', () => {
    render({ onCarry: () => false })
    act(() => botao(ENVIAR)?.click())
    expect(container.querySelector('form')).not.toBeNull()
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(ENVIO_FALHOU)
  })

  it('sem outra cena (mapa solto ou aventura de uma cena só) não há nada a mostrar', () => {
    render({ destinations: [] })
    expect(container.innerHTML).toBe('')
  })
})
