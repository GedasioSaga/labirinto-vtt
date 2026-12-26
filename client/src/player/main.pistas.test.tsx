/**
 * MINHAS PISTAS montado na página do jogador (`main.tsx`), de ponta a ponta
 * sem navegador: o que liga o toque no pino à aba Lugares e a aba aos dois
 * cartões de pista. Os outros testes provam cada peça sozinha (host, conexão,
 * componentes); este quebra se a costura sair de `main.tsx` — o `onPinOpen`
 * que manda `clue.read`, o `clues`/`onOpenClue` do Painel, o cartão da pista
 * reaberta com "Mostrar para…" e o cartão "Gabi mostrou".
 *
 * Só o que o jsdom não tem é trocado: a `PlayerView` (Pixi pede WebGL) vira
 * uma lista de botões, um por pino, que chama o mesmo `onPinOpen`; e o
 * `WebSocket` vira um falso que faz o papel do mestre.
 */
import { act } from 'react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { Pin } from '../types/map'
import { PRAZO_DA_IMPORTACAO_MS } from './importacaoDaPagina.testkit'

type PlayerViewProps = Parameters<(typeof import('./PlayerView'))['PlayerView']>[0]

vi.mock('./PlayerView', () => ({
  OWN_TOKEN_CSS: '#4ea1ff',
  PlayerView: ({ map, onPinOpen }: PlayerViewProps) => (
    <div data-testid="mapa">
      {map.pins.map((pin) => (
        <button key={pin.id} type="button" data-pin={pin.id} onClick={() => onPinOpen?.(pin.id)}>
          {`pino ${pin.id}`}
        </button>
      ))}
    </div>
  ),
}))

const FOTO = 'data:image/png;base64,QklMSEVURQ=='
const AS_21_15 = new Date(2026, 8, 23, 21, 15).getTime()
const CODE = 'ABC123'

/** O mestre do outro lado do fio: guarda o que o jogador mandou e entrega o que o teste manda. */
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

function pino(id: string, description: string, image: string | null = null): Pin {
  return { id, x: 100, y: 100, kind: 'exclamacao', description, image }
}

function botao(nome: string | RegExp, dentro: ParentNode = document): HTMLButtonElement {
  const achado = Array.from(dentro.querySelectorAll('button')).find((b) =>
    typeof nome === 'string' ? b.textContent === nome : nome.test(b.textContent ?? ''),
  )
  if (!achado) throw new Error(`sem o botão ${String(nome)}`)
  return achado
}

function dialogo(): HTMLElement {
  const aberto = document.querySelector<HTMLElement>('[role="dialog"]')
  if (!aberto) throw new Error('nenhum cartão aberto')
  return aberto
}

beforeAll(async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('WebSocket', MestreFalso)
  const raiz = document.createElement('div')
  raiz.id = 'root'
  document.body.appendChild(raiz)
  // A aba já tinha entrado nesta sala: a página volta direto, sem o formulário.
  localStorage.setItem('labirinto.ultima-entrada', JSON.stringify({ code: CODE, name: 'Gabi' }))
  sessionStorage.setItem('labirinto.resume', JSON.stringify({ code: CODE, token: 'tok' }))
  await act(async () => {
    await import('./boot')
  })
  act(() => mestre().abre())
  act(() => {
    mestre().manda({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Gabi' })
    mestre().manda({
      type: 'snapshot',
      rev: 1,
      map: { ...createEmptyMap('m1', '', 10, 10, 50), pins: [pino('bilhete', 'Bilhete\nEncontre-me na torre.', FOTO)] },
      vision: [],
      ownTokens: [],
      concealed: [],
    })
  })
}, PRAZO_DA_IMPORTACAO_MS)

afterAll(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

describe('main.tsx: Minhas pistas de ponta a ponta', () => {
  it('abrir o pino no mapa é ler: a página pede ao mestre para guardar a pista', () => {
    expect(mestre().sent[0]).toEqual({ type: 'join', code: CODE, name: 'Gabi', resume: 'tok' })
    act(() => botao('pino bilhete').click())
    expect(mestre().enviados('clue.read')).toEqual([{ type: 'clue.read', pinId: 'bilhete' }])
    act(() => botao('Fechar', dialogo()).click())
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('a pista guardada aparece na aba Lugares e reabre com a foto; "Mostrar para…" chega a Ana', () => {
    act(() => mestre().manda({ type: 'clue.added', clue: { id: 'c1', title: 'Bilhete', text: 'Bilhete\nEncontre-me na torre.', image: FOTO, at: AS_21_15 } }))
    const caderno = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((b) => /Lugares/.test(b.textContent ?? ''))
    if (!caderno) throw new Error('sem a aba Lugares')
    act(() => caderno.click())
    const painel = document.querySelector('[role="tabpanel"]:not([hidden])')
    if (!painel) throw new Error('sem o painel de Lugares')
    expect(painel.textContent).toContain('Minhas pistas')
    act(() => botao(/^Bilhete/, painel).click())

    const cartao = dialogo()
    expect(cartao.querySelector('h2')?.textContent).toBe('Bilhete')
    expect(cartao.querySelector('img')?.getAttribute('src')).toBe(FOTO)
    expect(cartao.textContent).toContain('Encontre-me na torre.')

    act(() => botao('Mostrar para…', cartao).click())
    expect(mestre().enviados('clue.peers')).toEqual([{ type: 'clue.peers' }])
    act(() => mestre().manda({ type: 'clue.peers', names: ['Ana'] }))
    act(() => botao('Ana', dialogo()).click())
    expect(mestre().enviados('clue.show')).toEqual([{ type: 'clue.show', clueId: 'c1', to: 'Ana' }])
    act(() => mestre().manda({ type: 'clue.show.result', to: 'Ana', ok: true }))
    expect(dialogo().textContent).toContain('Mostrado para Ana.')
    act(() => botao('Fechar', dialogo()).click())
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('um colega mostrou: abre o cartão "Ana mostrou: Chave", sem "Mostrar para…"', () => {
    act(() => mestre().manda({ type: 'clue.shown', from: 'Ana', clue: { id: 'c2', title: 'Chave', text: 'Chave torta', image: null, at: AS_21_15, from: 'Ana' } }))
    const cartao = dialogo()
    expect(cartao.querySelector('h2')?.textContent).toBe('Ana mostrou: Chave')
    expect(Array.from(cartao.querySelectorAll('button')).map((b) => b.textContent)).toEqual(['Fechar'])
  })

  it('duas reveladas de uma vez: um aviso diz quantas e onde estão, e leva até elas', () => {
    act(() => botao('Fechar', dialogo()).click())
    act(() => botao('Jogo').click())
    const revelar = (id: string, nome: string, novas?: number) => mestre().manda({ type: 'verbetes.revelados', verbetes: [{ id, nome, texto: '' }], sairam: [], fechar: [], ...(novas === undefined ? {} : { novas }) })
    act(() => {
      revelar('vb-farol', 'Farol inventado')
      revelar('vb-moinho', 'Moinho inventado', 2)
    })
    const aviso = Array.from(document.querySelectorAll('[role="status"]')).find((um) => /pistas novas/.test(um.textContent ?? ''))
    if (!aviso) throw new Error('sem o aviso das pistas novas')
    expect(aviso.textContent).toContain('2 pistas novas em Lugares › Minhas pistas')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    act(() => botao('Ver', aviso).click())
    const painel = document.querySelector('[role="tabpanel"]:not([hidden])')
    expect(painel?.querySelector('section[aria-label="O que você já sabe"]')?.textContent).toBe('O que você já sabeMoinho inventadoFarol inventado')
    expect(document.activeElement?.textContent).toBe('Lugares')
    expect(document.body.textContent).not.toContain('pistas novas')
  })

  /** Uma revelação só, como o host a manda: o cartão na lista e, logo atrás, o pedido de abrir. */
  const revelarUma = (id: string, nome: string, texto = 'Um lugar inventado.') => {
    act(() => mestre().manda({ type: 'verbetes.revelados', verbetes: [{ id, nome, texto }], sairam: [], fechar: [] }))
    act(() => mestre().manda({ type: 'cenario.ler', pinId: `verbete:${id}`, nome, texto }))
  }
  const ocultar = (id: string) => act(() => mestre().manda({ type: 'verbetes.revelados', verbetes: [], sairam: [id], fechar: [`verbete:${id}`] }))
  const cartaoAberto = (): string | null => document.querySelector('.lb-revelacao__nome')?.textContent ?? null
  /** Todos os avisos de pistas à vista: um só, ou nenhum. */
  const avisos = (): string[] => Array.from(document.querySelectorAll('.pp-notice--pistas span')).map((um) => um.textContent ?? '')
  const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms))
  const fecharOCartao = () => {
    const oBotao = botao(/^(Pular|Fechar)$/, document.querySelector('.lb-revelacao-jogo') ?? document)
    if (oBotao.textContent === 'Pular') act(() => oBotao.click())
    act(() => botao('Fechar', oBotao.parentElement ?? document).click())
    passar(300)
  }

  it('com um cartão aberto, a próxima revelação não o troca: entra no aviso, que tem o tempo dele depois de fechar', () => {
    vi.useFakeTimers()
    revelarUma('vb-gruta', 'Gruta inventada')
    revelarUma('vb-ponte', 'Ponte inventada')
    expect(cartaoAberto()).toBe('Gruta inventada')
    expect(avisos()).toEqual(['1 pista nova em Lugares › Minhas pistas'])
    // Ler com calma não gasta o tempo do aviso.
    passar(60_000)
    fecharOCartao()
    expect(cartaoAberto()).toBeNull()
    expect(avisos()).toEqual(['1 pista nova em Lugares › Minhas pistas'])
    passar(8_000)
    expect(avisos()).toHaveLength(1)
    passar(1_100)
    expect(avisos()).toEqual([])

    // "Ver" com o cartão ainda na tela: ele fecha, conta como lido, e o painel abre nas pistas.
    revelarUma('vb-torre', 'Torre inventada')
    revelarUma('vb-poco', 'Poço inventado')
    act(() => botao('Ver').click())
    passar(300)
    expect([cartaoAberto(), avisos(), document.activeElement?.textContent]).toEqual([null, [], 'Lugares'])
    expect(mestre().enviados('cenario.lido')).toEqual(['vb-gruta', 'vb-torre'].map((id) => ({ type: 'cenario.lido', pinId: `verbete:${id}` })))
    vi.useRealTimers()
  })

  it('o número do aviso conta só as que ela ainda não abriu: a mesma de novo, a que foi ocultada, a que ela abriu', () => {
    vi.useFakeTimers()
    revelarUma('vb-cais', 'Cais inventado')
    revelarUma('vb-mina', 'Mina inventada')
    revelarUma('vb-horta', 'Horta inventada')
    expect(avisos()).toEqual(['2 pistas novas em Lugares › Minhas pistas'])
    // De novo, com mais uma parte: a que está na conta não conta duas vezes, e a que está aberta só ganha o texto.
    revelarUma('vb-mina', 'Mina inventada', 'Um lugar inventado. E mais uma parte.')
    revelarUma('vb-cais', 'Cais inventado', 'Um lugar inventado. E mais uma parte.')
    expect([cartaoAberto(), document.querySelector('.lb-revelacao__texto')?.textContent]).toEqual(['Cais inventado', 'Um lugar inventado. E mais uma parte.'])
    expect(avisos()).toEqual(['2 pistas novas em Lugares › Minhas pistas'])
    ocultar('vb-horta')
    expect(avisos()).toEqual(['1 pista nova em Lugares › Minhas pistas'])
    fecharOCartao()
    revelarUma('vb-mina', 'Mina inventada', 'Um lugar inventado. E mais duas partes.')
    expect([cartaoAberto(), avisos()]).toEqual(['Mina inventada', []])
    revelarUma('vb-horta', 'Horta inventada')
    ocultar('vb-horta')
    expect(avisos()).toEqual([])
    // Duas de uma vez, e uma delas é a que ela está lendo.
    const texto = 'Um lugar inventado. E mais três partes.'
    act(() => mestre().manda({ type: 'verbetes.revelados', verbetes: [{ id: 'vb-horta', nome: 'Horta inventada', texto }], sairam: [], fechar: [] }))
    act(() => mestre().manda({ type: 'verbetes.revelados', verbetes: [{ id: 'vb-mina', nome: 'Mina inventada', texto }], sairam: [], fechar: [], novas: 2 }))
    expect([cartaoAberto(), avisos()]).toEqual(['Mina inventada', ['1 pista nova em Lugares › Minhas pistas']])
    vi.useRealTimers()
  })
})
