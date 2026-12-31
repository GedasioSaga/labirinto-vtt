import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { novoItemDoCatalogo } from '../lib/acervoDeItens'
import { useAcervoDeItensStore } from '../stores/acervoDeItensStore'
import type { LojaItem, PinKind } from '../types/map'
import { FichaDoPino } from './livro/FichaDoPino'
import { PinLojaControls } from './PinLojaControls'

/**
 * LOJA COM PREÇOS no painel do pino: o mestre liga a loja, escreve cada
 * mercadoria (nome, preço, estoque) e tira a que não vende mais. Estoque vazio
 * = sem conta (não acaba). Só o "!"/"?" vira banca.
 */

describe('PinLojaControls', () => {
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

  let proximo = 0
  const novoId = (): string => `item-${(proximo += 1)}`

  function render(loja: LojaItem[] | null, onChange: (loja: LojaItem[] | undefined) => void): void {
    act(() => root.render(<PinLojaControls loja={loja} onChange={onChange} novoId={novoId} />))
  }

  function botao(nome: string): HTMLButtonElement {
    const achado = [...container.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === nome)
    if (achado === undefined) throw new Error(`sem botão "${nome}"`)
    return achado
  }

  function campo(rotulo: string): HTMLInputElement {
    const label = [...container.querySelectorAll('label')].find((l) => l.textContent === rotulo)
    const alvo = label === undefined ? null : document.getElementById(label.htmlFor)
    if (!(alvo instanceof HTMLInputElement)) throw new Error(`sem campo "${rotulo}"`)
    return alvo
  }

  function digitar(input: HTMLInputElement, valor: string): void {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    if (setter === undefined) throw new Error('jsdom sem setter de value')
    act(() => {
      setter.call(input, valor)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  const XAROPE: LojaItem = { id: 'x', nome: 'Xarope', preco: '1 moeda', estoque: 3 }

  it('ligar a loja já traz uma mercadoria em branco para escrever; desligar tira a loja', () => {
    proximo = 0
    const onChange = vi.fn()
    render(null, onChange)
    const ligar = container.querySelector<HTMLInputElement>('input[type="checkbox"]')
    if (ligar === null) throw new Error('sem chave da loja')
    act(() => ligar.click())
    expect(onChange).toHaveBeenLastCalledWith([{ id: 'item-1', nome: '', preco: '' }])
    render([XAROPE], onChange)
    const desligar = container.querySelector<HTMLInputElement>('input[type="checkbox"]')
    if (desligar === null) throw new Error('sem chave da loja')
    act(() => desligar.click())
    expect(onChange).toHaveBeenLastCalledWith(undefined)
  })

  it('loja cheia: a lista do Acervo de cada mercadoria só nasce quando o mestre chega nela, e a escolha continua valendo', () => {
    const acervo = Array.from({ length: 40 }, (_, i) => ({ ...novoItemDoCatalogo('arma'), id: `coisa-${i}`, nome: `Coisa ${i}`, preco: 10 }))
    useAcervoDeItensStore.setState({ itens: acervo, pastas: [] })
    const onChange = vi.fn()
    render(Array.from({ length: 30 }, (_, i) => ({ id: `m-${i}`, nome: `Coisa ${i}`, preco: '', acervo: { itemId: `coisa-${i}`, preco: 10 } })), onChange)
    const seletor = container.querySelector('select')
    if (seletor === null) throw new Error('sem seletor')
    expect(container.querySelectorAll('option').length, 'só a escolhida de cada uma').toBeLessThanOrEqual(60)
    expect(seletor.value).toBe('coisa-0')
    act(() => seletor.focus())
    expect(seletor.querySelectorAll('optgroup option').length).toBe(40)
    act(() => {
      seletor.value = 'coisa-7'
      seletor.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onChange.mock.lastCall?.[0]?.[0]).toMatchObject({ id: 'm-0', nome: 'Coisa 7', acervo: { itemId: 'coisa-7' } })
    useAcervoDeItensStore.setState({ itens: [], pastas: [] })
  })

  it('nome, preço e estoque de cada mercadoria, com rótulo de verdade', () => {
    const onChange = vi.fn()
    render([XAROPE], onChange)
    digitar(campo('Mercadoria 1'), 'Xarope de tosse')
    expect(onChange).toHaveBeenLastCalledWith([{ ...XAROPE, nome: 'Xarope de tosse' }])
    // Mudou de propósito no a810fe600 (25/11): o preço é número de berries (o texto "2 moedas" não muda nada).
    digitar(campo('Preço da mercadoria 1'), '2')
    expect(onChange).toHaveBeenLastCalledWith([{ ...XAROPE, preco: '2' }])
    digitar(campo('Estoque da mercadoria 1'), '5')
    expect(onChange).toHaveBeenLastCalledWith([{ ...XAROPE, estoque: 5 }])
  })

  it('estoque vazio é "sem conta": o campo some do item, não vira zero', () => {
    const onChange = vi.fn()
    render([XAROPE], onChange)
    digitar(campo('Estoque da mercadoria 1'), '')
    expect(onChange).toHaveBeenLastCalledWith([{ id: 'x', nome: 'Xarope', preco: '1 moeda' }])
  })

  it('"+ Mercadoria" acrescenta no fim; "Tirar" tira só aquela, e tirar a última desliga a loja', () => {
    proximo = 0
    const onChange = vi.fn()
    render([XAROPE], onChange)
    act(() => botao('+ Mercadoria').click())
    expect(onChange).toHaveBeenLastCalledWith([XAROPE, { id: 'item-1', nome: '', preco: '' }])
    act(() => botao('Tirar Xarope').click())
    expect(onChange).toHaveBeenLastCalledWith(undefined)
  })
})

describe('FichaDoPino: a loja na ficha do pino', () => {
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

  function painel(kind: PinKind): void {
    act(() =>
      root.render(
        <FichaDoPino
          key={kind}
          pinId="botica"
          kind={kind}
          onKindChange={() => {}}
          description="Botica"
          onDescriptionChange={() => {}}
          locked={false}
          onLockedChange={() => {}}
          image={null}
          onChooseImage={() => {}}
          onImageBlob={() => {}}
          onClearImage={() => {}}
          marco={false}
          onMarcoChange={() => {}}
          lerDePerto={null}
          onLerDePertoChange={() => {}}
          iconChoice={null}
          quemVe={null}
          loja={{ pinId: 'botica', loja: null, onChange: () => {} }}
        />,
      ),
    )
  }

  /** Os recursos que o "+ Adicionar ao pino" oferece; sem o botão, nenhum. */
  function oferecidos(): string[] {
    const mais = [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Adicionar ao pino')
    if (mais === undefined) return []
    act(() => mais.click())
    return [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent ?? '')
  }

  const ofereceLoja = (): boolean => oferecidos().some((item) => item.includes('Loja com preços'))

  it('o "!" e o "?" oferecem "Loja com preços" no "+ Adicionar ao pino"; a viagem e a alavanca não', () => {
    painel('exclamacao')
    expect(ofereceLoja()).toBe(true)
    painel('interrogacao')
    expect(ofereceLoja()).toBe(true)
    painel('viagem')
    expect(ofereceLoja()).toBe(false)
    painel('alavanca')
    expect(ofereceLoja()).toBe(false)
  })
})
