import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcervoDeItens, ItemDoCatalogo } from '../lib/acervoDeItens'
import type { AlvoDoAcervo } from '../lib/party'

/**
 * O ACERVO DE ITENS no painel do mestre: a grade por categoria, a janela do
 * item (criar com imagem colada, editar) e o "Dar a…" que entrega a um
 * personagem com a quantidade. O disco e a imagem são de mentira.
 */

const REF_COLADA = `midia:${'1'.repeat(64)}.webp`
const POCAO: ItemDoCatalogo = { id: 'item_pocao', nome: 'Poção', imagem: `midia:${'2'.repeat(64)}.webp`, descricao: 'Cura 50 HP.', categoria: 'Consumível', preco: 120, empilhavel: true, pasta: 'pasta_consumivel' }
const ESPADA: ItemDoCatalogo = { id: 'item_espada', nome: 'Espada', imagem: null, descricao: '', categoria: 'Arma', preco: null, empilhavel: false, pasta: 'pasta_arma' }
const ALVOS: AlvoDoAcervo[] = [
  { tokenId: 'luffy', sceneId: 'c1', nome: 'Luffy', cena: 'Porto' },
  { tokenId: 'zoro', sceneId: null, nome: 'Zoro', cena: 'Mapa' },
]

/** As pastas que a leitura faz das categorias de antes (`pastasDasCategorias`), com outros ids. */
const PASTAS = [
  { id: 'pasta_consumivel', nome: 'Consumível' },
  { id: 'pasta_arma', nome: 'Arma' },
]

let noDisco: AcervoDeItens = { itens: [], categorias: [], pastas: [] }
const gravados: AcervoDeItens[] = []

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true, invoke: vi.fn(), convertFileSrc: (caminho: string) => caminho }))

vi.mock('../lib/acervoDeItens', async (importOriginal) => {
  const original = await importOriginal<typeof import('../lib/acervoDeItens')>()
  return {
    ...original,
    lerAcervoDeItens: vi.fn(async () => ({ acervo: noDisco, aviso: null, lido: true })),
    gravarAcervoDeItens: vi.fn(async (acervo: AcervoDeItens) => {
      gravados.push(acervo)
      noDisco = acervo
    }),
  }
})

vi.mock('../lib/imagemDoItem', () => ({
  imagemDoItemDoBlob: vi.fn(async () => REF_COLADA),
  escolherImagemDoItem: vi.fn(async () => null),
}))

const { AcervoDeItensPanel, itensPorCategoria } = await import('./AcervoDeItensPanel')
const { imagemDoItemDoBlob } = await import('../lib/imagemDoItem')

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  noDisco = { itens: [POCAO, ESPADA], categorias: ['Arma', 'Consumível'], pastas: PASTAS }
  gravados.length = 0
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function montar(onDar = vi.fn(() => true), alvos: readonly AlvoDoAcervo[] = ALVOS) {
  await act(async () => {
    root.render(<AcervoDeItensPanel alvos={alvos} onDar={onDar} />)
  })
  return onDar
}

function botao(texto: string, dentro: ParentNode = document.body): HTMLButtonElement {
  const achado = Array.from(dentro.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === texto || b.getAttribute('aria-label') === texto)
  if (achado === undefined) throw new Error(`sem o botão ${texto}`)
  return achado
}

/** Os nomes das pastas de cima, na ordem da tela. */
function pastasDeCima(): (string | null)[] {
  return Array.from(host.querySelectorAll(':scope .lb-itens__grupos > .lb-itens__pasta[data-pasta-id]')).map((pasta) => pasta.getAttribute('aria-label'))
}

function janela(): HTMLElement {
  const achada = document.body.querySelector<HTMLElement>('[role="dialog"]')
  if (achada === null) throw new Error('a janela do item não abriu')
  return achada
}

function digitar(campo: HTMLInputElement, valor: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    setter?.call(campo, valor)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('AcervoDeItensPanel', () => {
  it('as pastas de cima vêm por nome, cada uma com os itens dela; a página Itens ainda ordena por categoria', async () => {
    await montar()
    expect(pastasDeCima()).toEqual(['Arma', 'Consumível'])
    expect(host.querySelector('.lb-itens__item img')?.getAttribute('src')).toBe(`/media/${'2'.repeat(64)}.webp`)
    expect(itensPorCategoria([{ ...ESPADA, categoria: '' }, { ...POCAO, categoria: 'Outra' }], ['Arma'])).toEqual([
      { categoria: 'Outra', itens: [{ ...POCAO, categoria: 'Outra' }] },
      { categoria: 'Sem categoria', itens: [{ ...ESPADA, categoria: '' }] },
    ])
  })

  it('"Dar a…" do item empilhável entrega ao personagem escolhido, com a quantidade', async () => {
    const onDar = await montar()
    act(() => botao('Abrir Poção', host).click())
    const dialogo = janela()
    const alvo = dialogo.querySelector<HTMLSelectElement>('select[aria-label="Personagem que recebe o item"]')
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
    act(() => {
      setter?.call(alvo, 'c1|luffy')
      alvo?.dispatchEvent(new Event('change', { bubbles: true }))
    })
    const quantidade = dialogo.querySelector<HTMLInputElement>('input[aria-label="Quantidade"]')
    if (quantidade === null) throw new Error('sem a quantidade no empilhável')
    digitar(quantidade, '3')
    act(() => botao('Dar', dialogo).click())
    expect(onDar).toHaveBeenCalledWith(POCAO, ALVOS[0], 3)
    expect(dialogo.querySelector('.lb-item-janela__resultado')?.textContent).toBe('Dado a Luffy (×3).')
  })

  it('o não empilhável vai um por vez, sem campo de quantidade', async () => {
    const onDar = await montar()
    act(() => botao('Abrir Espada', host).click())
    expect(janela().querySelector('input[aria-label="Quantidade"]')).toBeNull()
    act(() => botao('Dar', janela()).click())
    expect(onDar).toHaveBeenCalledWith(ESPADA, ALVOS[0], 1)
  })

  // Mudou de propósito no e32166c46 (E3, "Dar a…" para várias fichas): sem token sem ficha, a seção do token some;
  // o "como dar" sem ficha nenhuma mora no `DarAFichas` (a aventura com a mochila na ficha).
  it('sem personagem com token, a janela não mostra o "Dar a…" do token', async () => {
    await montar(vi.fn(() => true), [])
    act(() => botao('Abrir Poção', host).click())
    expect(janela().querySelector('select[aria-label="Personagem que recebe o item"]')).toBeNull()
    expect(janela().textContent).not.toContain('Dar a…')
  })

  it('"+ Item" cria com a imagem COLADA, e o item entra na grade', async () => {
    await montar()
    act(() => botao('Novo item', host).click())
    const dialogo = janela()
    const area = dialogo.querySelector<HTMLElement>('[role="region"][aria-label="Colar ou soltar imagem do item"]')
    if (area === null) throw new Error('sem a área de colar')
    const png = new File(['x'], 'espada.png', { type: 'image/png' })
    const colagem = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(colagem, 'clipboardData', { value: { files: [png], items: [], types: ['Files'] } })
    await act(async () => {
      area.dispatchEvent(colagem)
    })
    expect(imagemDoItemDoBlob).toHaveBeenCalledWith(png)
    expect(dialogo.querySelector('.lb-item-janela__imagem img')?.getAttribute('src')).toBe(`/media/${'1'.repeat(64)}.webp`)

    const nome = dialogo.querySelector<HTMLInputElement>('input[maxlength="60"]')
    if (nome === null) throw new Error('sem o nome')
    digitar(nome, 'Lança')
    // Mudou de propósito no 043052451 (E2, o editor do item por tipo): o campo Categoria saiu; o tipo manda e é pedido.
    const outros = Array.from(dialogo.querySelectorAll<HTMLButtonElement>('[role="radiogroup"][aria-label="Tipo do item"] [role="radio"]')).find((opcao) => opcao.textContent?.includes('Outros'))
    if (outros === undefined) throw new Error('sem o tipo Outros')
    act(() => outros.click())
    await act(async () => {
      botao('Criar item', dialogo).click()
    })
    const salvo = gravados.at(-1)
    expect(salvo?.itens.at(-1)).toMatchObject({ nome: 'Lança', imagem: REF_COLADA, empilhavel: false, preco: null })
    expect(salvo?.categorias).toEqual(['Arma', 'Consumível'])
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    expect(pastasDeCima()).toEqual(['Arma', 'Consumível'])
  })
})

describe('AcervoDeItensPanel — arrastar ao mapa (ITEM NO MAPA)', () => {
  async function montarComMapa(onSoltarNoMapa = vi.fn(() => true)) {
    await act(async () => {
      root.render(<AcervoDeItensPanel alvos={ALVOS} onDar={vi.fn(() => true)} onSoltarNoMapa={onSoltarNoMapa} />)
    })
    return onSoltarNoMapa
  }

  function arrastar(alvo: HTMLElement, ate: { x: number; y: number }, altKey: boolean): void {
    act(() => void alvo.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, isPrimary: true, pointerId: 7, clientX: 10, clientY: 10 })))
    act(() => void window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, clientX: ate.x, clientY: ate.y })))
    act(() => void window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, clientX: ate.x, clientY: ate.y, altKey })))
  }

  it('soltar no mapa entrega o item e o ponto; com Alt pede o pino; o clique do gesto não abre a janela', async () => {
    const onSoltarNoMapa = await montarComMapa()
    expect(host.textContent).toContain('Arraste um item até o mapa')
    const pocao = botao('Abrir Poção', host)
    arrastar(pocao, { x: 300, y: 200 }, false)
    expect(onSoltarNoMapa).toHaveBeenLastCalledWith(POCAO, 300, 200, false)
    act(() => pocao.click())
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    arrastar(botao('Abrir Espada', host), { x: 320, y: 220 }, true)
    expect(onSoltarNoMapa).toHaveBeenLastCalledWith(ESPADA, 320, 220, true)
  })

  it('o arrasto NATIVO da foto não começa: ele cancelaria o gesto (pointercancel) e soltar no mapa não poria nada', async () => {
    await montarComMapa()
    const arrastoNativo = new Event('dragstart', { bubbles: true, cancelable: true })
    act(() => void botao('Abrir Poção', host).dispatchEvent(arrastoNativo))
    expect(arrastoNativo.defaultPrevented).toBe(true)
  })

  it('o "+" do cartão põe o item no centro da vista, sem abrir a janela nem começar arrasto; sem o pedido, não há "+"', async () => {
    const onPorNoCentro = vi.fn()
    await act(async () => {
      root.render(<AcervoDeItensPanel alvos={ALVOS} onDar={vi.fn(() => true)} onSoltarNoMapa={vi.fn(() => true)} onPorNoCentro={onPorNoCentro} />)
    })
    const mais = botao('Pôr Poção no centro do mapa', host)
    expect(mais.tabIndex).toBe(0)
    act(() => void mais.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, isPrimary: true, pointerId: 9, clientX: 10, clientY: 10 })))
    act(() => void window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 9, clientX: 200, clientY: 200 })))
    expect(document.body.querySelector('.lb-acervo__fantasma')).toBeNull()
    act(() => void window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, clientX: 200, clientY: 200 })))
    act(() => mais.click())
    expect(onPorNoCentro).toHaveBeenCalledTimes(1)
    expect(onPorNoCentro).toHaveBeenCalledWith(POCAO)
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()

    await montarComMapa()
    expect(Array.from(host.querySelectorAll('button')).some((b) => (b.getAttribute('aria-label') ?? '').startsWith('Pôr '))).toBe(false)
  })

  it('toque parado continua abrindo a janela; Esc no meio do arrasto desiste sem pôr nada', async () => {
    const onSoltarNoMapa = await montarComMapa()
    const pocao = botao('Abrir Poção', host)
    act(() => void pocao.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, isPrimary: true, pointerId: 3, clientX: 10, clientY: 10 })))
    act(() => void window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, clientX: 200, clientY: 200 })))
    expect(document.body.querySelector('.lb-acervo__fantasma')?.textContent).toContain('Poção')
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
    act(() => void window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3, clientX: 200, clientY: 200 })))
    expect(onSoltarNoMapa).not.toHaveBeenCalled()
    expect(document.body.querySelector('.lb-acervo__fantasma')).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 0))
    act(() => pocao.click())
    expect(janela().textContent).toContain('Poção')
  })
})
