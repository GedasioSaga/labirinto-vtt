/**
 * A ANIMAÇÃO DE LUGAR na página do jogador (`main.tsx`), do toque ao cartão. A primeira vez toca inteira; quem já viu recebe a versão de
 * 1 segundo; com "Não toca", vai direto ao cartão. "Pular" leva ao fim num quadro só, e fechar solta tudo da placa.
 *
 * Mesma costura de `main.revelacaoSobreOCartao.test.tsx`: a `PlayerView` vira uma lista de botões de pino e o `WebSocket`, um mestre falso.
 * O desenho é de dublê (o jsdom não tem placa de vídeo): ele anota o que pediram e que instante pintaram.
 */
import { act } from 'react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { CENARIO_PADRAO } from '../cenario/catalogo'
import type { OpcoesDaCena } from '../cenario/lugares/dados'
import type { EscolhasDoLugar } from '../cenario/lugares/escolhas'
import { createEmptyMap } from '../lib/mapFactory'
import type { Pin, Token } from '../types/map'
import { PRAZO_DA_IMPORTACAO_MS } from './importacaoDaPagina.testkit'

type PlayerViewProps = Parameters<(typeof import('./PlayerView'))['PlayerView']>[0]

const { DURACAO_S, cenas } = vi.hoisted(() => ({ DURACAO_S: 4, cenas: [] as { opcoes: OpcoesDaCena; instantes: number[]; descartada: boolean }[] }))

vi.mock('../cenario/lugares/motor/criar', () => ({
  criarLugar: (_estilo: unknown, _tela: unknown, _imagem: unknown, opcoes: OpcoesDaCena) => {
    const cena = { opcoes, instantes: [] as number[], descartada: false }
    cenas.push(cena)
    return {
      duracaoS: DURACAO_S,
      pronto: Promise.resolve(),
      atualizar: (t: number) => void cena.instantes.push(t),
      ajustarTela: () => Promise.resolve(),
      volume: () => undefined,
      descartar: () => void (cena.descartada = true),
    }
  },
}))

vi.mock('./PlayerView', () => ({
  OWN_TOKEN_CSS: '#4ea1ff',
  PlayerView: ({ map, onPinOpen }: PlayerViewProps) => (
    <div data-testid="mapa">
      {map.pins.map((pin) => (
        <button key={pin.id} type="button" data-pin={pin.id} onClick={() => onPinOpen?.(pin.id)}>
          {pin.id}
        </button>
      ))}
    </div>
  ),
}))

const CODE = 'ABC123'

class MestreFalso {
  static ultimo: MestreFalso | null = null
  readonly url: string
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  constructor(url: string) {
    this.url = url
    MestreFalso.ultimo = this
  }
  send(): void {}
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
}

function mestre(): MestreFalso {
  const atual = MestreFalso.ultimo
  if (atual === null) throw new Error('a página não abriu o socket')
  return atual
}

const ANA: Token = { id: 'heroi', characterId: null, name: 'Ana', x: 100, y: 100, size: 1, image: null }
/** Sem imagem, o nome vira o assunto: a página toda corre sem o jsdom precisar abrir uma foto. */
const salao = (escolhas: EscolhasDoLugar = {}): Pin => ({
  id: 'salao', x: 150, y: 100, kind: 'exclamacao', nome: 'Salão do trono', description: 'As cadeiras estão viradas.', image: null,
  cenario: { ...CENARIO_PADRAO, quando: 'sempre', lugar: { animacao: 'porta-dupla', ...escolhas } },
})
let rev = 0
function mandarOMapa(pin: Pin): void {
  rev += 1
  act(() => mestre().manda({ type: 'snapshot', rev, map: { ...createEmptyMap('m1', '', 10, 10, 50), pins: [pin], tokens: [ANA] }, vision: [], ownTokens: ['heroi'], concealed: [] }))
}

const passar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
async function abrirOPino(id = 'salao'): Promise<void> {
  act(() => document.querySelector<HTMLButtonElement>(`[data-pin="${id}"]`)?.click())
  await passar(300)
}
async function apertar(rotulo: string): Promise<void> {
  const botao = document.querySelector<HTMLButtonElement>('.lb-lugar__botao')
  expect(botao?.textContent).toBe(rotulo)
  act(() => botao?.click())
  await passar(600)
}
const cartao = (): Element | null => document.querySelector('.pp-pincard')
const animacao = (): Element | null => document.querySelector('.lb-lugar')

beforeAll(async () => {
  vi.useFakeTimers()
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('WebSocket', MestreFalso)
  const raiz = document.createElement('div')
  raiz.id = 'root'
  document.body.appendChild(raiz)
  localStorage.setItem('labirinto.ultima-entrada', JSON.stringify({ code: CODE, name: 'Ana' }))
  sessionStorage.setItem('labirinto.resume', JSON.stringify({ code: CODE, token: 'tok' }))
  // A tela da animação só baixa na hora: aqui ela já está à mão, e o relógio falso não espera por disco.
  await import('../cenario/lugares/tela/RevelacaoDoLugar')
  await act(async () => {
    await import('./boot')
  })
  act(() => mestre().abre())
  act(() => mestre().manda({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Ana' }))
}, PRAZO_DA_IMPORTACAO_MS)

afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

it('a primeira vez toca inteira e pula para o fim; a segunda é a de 1 segundo; "Não toca" abre o cartão direto', async () => {
  mandarOMapa(salao())
  await abrirOPino()
  expect(cenas.at(-1)?.opcoes).toMatchObject({ nome: 'Salão do trono', curta: false })
  expect(cartao(), 'o cartão espera a animação').toBeNull()
  await apertar('Pular')
  expect(cenas.at(-1)?.instantes.at(-1), 'pular pinta o último instante').toBe(DURACAO_S)
  await apertar('Fechar')
  expect(animacao()).toBeNull()
  expect(cenas.at(-1)?.descartada, 'fechada, nada fica na placa').toBe(true)
  expect(cartao(), 'o texto não foi escrito na animação: o cartão vem depois').not.toBeNull()

  await abrirOPino()
  expect(cenas).toHaveLength(2)
  expect(cenas.at(-1)?.opcoes.curta).toBe(true)
  await apertar('Pular')
  await apertar('Fechar')

  mandarOMapa(salao({ volta: 'nada' }))
  await abrirOPino()
  expect(cenas, 'quem já viu não vê de novo').toHaveLength(2)
  expect(cartao()).not.toBeNull()
})

it('o texto escrito na animação chega à última letra, mesmo com emoji, e a tela para sozinha', async () => {
  const texto = 'Cuidado: \u{1F525} quente'
  mandarOMapa({ ...salao({ texto: true }), id: 'forja', description: texto })
  await abrirOPino('forja')
  expect(document.querySelector('.lb-lugar__botao')?.textContent).toBe('Pular')
  await passar(6000)
  expect(document.querySelector('.lb-lugar__texto span')?.textContent).toBe(texto)
  await apertar('Fechar')
  expect(cartao(), 'já leu na animação').toBeNull()
})
