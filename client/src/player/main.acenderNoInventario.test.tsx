/**
 * BUG DO ACENDER (dono, 04/12/2026 23h04, na 0.6.24: "não consigo mais acender objetos que geram luz").
 *
 * O caso real do dono: a ficha do jogador é uma PEÇA DO ACERVO (`npc: true`) ligada a um personagem
 * do tipo Jogador, com a mochila migrada para a ficha (o boneco só a mostra). O recorte marca essa
 * ficha `emprestada` (`lentNpc` em lib/fogFilter.ts), mas o host a conta como dele de verdade
 * (`fichasDoPersonagem`) e aceita o `item.acender` dela — e manda o tokenId dela em `personagens.tokens`.
 * O "Acender" sumia do Inventário do painel e da tela grande porque a tela usava só o `editable`.
 *
 * Os dois formatos da Tocha: item do Acervo com luz na mochila de uma ficha própria comum (Jill, o
 * Lampião) e a ficha ligada do dono (Vincent, a Tocha). Mesmo molde de `main.inventario.test.tsx`.
 */
import { act, createElement } from 'react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { CarriedItem, LuzDoItem, Token } from '../types/map'
import { PRAZO_DA_IMPORTACAO_MS } from './importacaoDaPagina.testkit'

vi.mock('./PlayerView', () => ({
  OWN_TOKEN_CSS: '#4ea1ff',
  PlayerView: () => createElement('div', { 'data-testid': 'mapa' }),
}))

const CODE = 'ACD123'

class MestreFalso {
  static ultimo: MestreFalso | null = null
  readonly url: string
  readyState = 0
  sent: unknown[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  constructor(url: string) {
    this.url = url
    MestreFalso.ultimo = this
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data))
  }
  close(): void {
    this.readyState = 3
  }
  abre(): void {
    this.readyState = 1
    this.onopen?.(new Event('open'))
  }
  manda(message: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) }))
  }
  enviados(tipo: string): unknown[] {
    return this.sent.filter((m) => typeof m === 'object' && m !== null && 'type' in m && m.type === tipo)
  }
}

function mestre(): MestreFalso {
  const atual = MestreFalso.ultimo
  if (atual === null) throw new Error('a página não abriu o socket')
  return atual
}

/** A luz da Tocha do Acervo do dono (o item como está no disco dele). */
const LUZ: LuzDoItem = { cor: '#ffe9c2', alcanceEmCasas: 4.5, forca: 1, crepita: true }
const TOCHA: CarriedItem = { id: 'v-tocha', nome: 'Tocha', itemId: 'item_tocha', categoria: 'miscellaneous', empilhavel: true, luz: LUZ, tipo: 'outros' }
const LAMPIAO: CarriedItem = { id: 'v-lampiao', nome: 'Lampião', itemId: 'item_lampiao', luz: LUZ, tipo: 'outros' }

function ficha(id: string, name: string, x: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name, x, y: 100, size: 1, image: null, ...extra }
}

function painel(): HTMLElement {
  const achado = Array.from(document.querySelectorAll<HTMLElement>('.pp-panel section')).find((s) => s.querySelector('h2')?.textContent === 'Inventário')
  if (achado === undefined) throw new Error('o painel não tem o Inventário')
  return achado
}

function quadradoDoPainel(nome: string): HTMLButtonElement {
  const achado = painel().querySelector<HTMLButtonElement>(`.pp-comigo__quadrado[title="${nome}"]`)
  if (achado === null) throw new Error(`sem o quadrado "${nome}" no painel`)
  return achado
}

function telaGrande(): HTMLElement | null {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).find((d) => document.getElementById(d.getAttribute('aria-labelledby') ?? '')?.textContent === 'Inventário') ?? null
}

function botoes(dentro: ParentNode): string[] {
  return Array.from(dentro.querySelectorAll('button')).map((b) => b.textContent?.trim() ?? '')
}

function botao(texto: string, dentro: ParentNode): HTMLButtonElement {
  const achado = Array.from(dentro.querySelectorAll('button')).find((b) => b.textContent?.trim() === texto)
  if (!(achado instanceof HTMLButtonElement)) throw new Error(`sem o botão "${texto}" em: ${botoes(dentro).join(' / ')}`)
  return achado
}

beforeAll(async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('WebSocket', MestreFalso)
  const raiz = document.createElement('div')
  raiz.id = 'root'
  document.body.appendChild(raiz)
  localStorage.setItem('labirinto.ultima-entrada', JSON.stringify({ code: CODE, name: 'Bia' }))
  sessionStorage.setItem('labirinto.resume', JSON.stringify({ code: CODE, token: 'tok' }))
  await act(async () => {
    await import('./boot')
  })
  act(() => mestre().abre())
  act(() => {
    mestre().manda({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Bia' })
    mestre().manda({
      type: 'snapshot',
      rev: 1,
      map: {
        ...createEmptyMap('m1', '', 12, 6, 50),
        tokens: [
          ficha('jill', 'Jill', 100, { mochila: [LAMPIAO] }),
          // A peça do acervo ligada ao personagem Jogador, como o recorte a manda: `emprestada` (lentNpc).
          ficha('vincent', 'Vincent G.', 300, { npc: true, emprestada: true, characterId: 'pers_vincent', mochila: [TOCHA] }),
        ],
      },
      vision: [],
      ownTokens: ['jill', 'vincent'],
      partyTokens: [],
      concealed: [],
    })
    // O host manda as fichas DELE de verdade (`fichasDoPersonagem`): a peça ligada ao Jogador está entre elas.
    mestre().manda({
      type: 'personagens',
      personagens: [],
      tokens: [
        { tokenId: 'jill', nome: 'Jill', personagemId: null },
        { tokenId: 'vincent', nome: 'Vincent G.', personagemId: null },
      ],
    })
  })
}, PRAZO_DA_IMPORTACAO_MS)

afterAll(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

describe('main.tsx: o Acender do item que ilumina no Inventário (bug de 04/12)', () => {
  it('painel: o item do Acervo com luz numa ficha comum mostra "Acender"', () => {
    act(() => quadradoDoPainel('Lampião').click())
    const faixa = painel().querySelector<HTMLElement>('[role="group"][aria-label="Lampião"]')
    if (faixa === null) throw new Error('a faixa do Lampião não abriu')
    expect(botoes(faixa)).toContain('Acender')
  })

  it('painel: a Tocha da ficha ligada (peça do acervo, mochila na ficha) mostra "Acender" e o toque pede à mesa', () => {
    act(() => quadradoDoPainel('Tocha').click())
    const faixa = painel().querySelector<HTMLElement>('[role="group"][aria-label="Tocha"]')
    if (faixa === null) throw new Error('a faixa da Tocha não abriu')
    expect(botoes(faixa)).toContain('Acender')
    act(() => botao('Acender', faixa).click())
    expect(mestre().enviados('item.acender')).toEqual([{ type: 'item.acender', tokenId: 'vincent', itemId: 'v-tocha', acesa: true }])
  })

  it('tela grande: a ficha ligada também mostra "Acender" na Tocha', () => {
    // O pedido acima acendeu a Tocha na tela (otimista); o mestre a devolve apagada para a tela grande começar do zero.
    act(() => {
      mestre().manda({
        type: 'snapshot',
        rev: 2,
        map: {
          ...createEmptyMap('m1', '', 12, 6, 50),
          tokens: [ficha('jill', 'Jill', 100, { mochila: [LAMPIAO] }), ficha('vincent', 'Vincent G.', 300, { npc: true, emprestada: true, characterId: 'pers_vincent', mochila: [TOCHA] })],
        },
        vision: [],
        ownTokens: ['jill', 'vincent'],
        partyTokens: [],
        concealed: [],
      })
    })
    const expandir = painel().querySelector<HTMLButtonElement>('button[aria-label="Abrir o inventário"]')
    if (expandir === null) throw new Error('sem o expandir')
    act(() => expandir.click())
    const tela = telaGrande()
    if (tela === null) throw new Error('a tela grande não abriu')
    act(() => botao('Vincent G.', tela).click())
    const vaga = tela.querySelector<HTMLButtonElement>('[role="grid"] [role="gridcell"] button[aria-label^="Tocha"]')
    if (vaga === null) throw new Error('sem a vaga da Tocha na tela grande')
    act(() => vaga.click())
    expect(botoes(tela)).toContain('Acender')
  })
})
