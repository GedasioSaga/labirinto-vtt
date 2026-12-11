import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Pin, Stair } from '../../types/map'
import type { PinTravelChoice } from '../../lib/pinTravelers'
import * as superficie from '../PlayerPinCard'
import { CabecaDoPino, PlayerPinCard } from '../PlayerPinCard'

/**
 * CARACTERIZAÇÃO da Fase 3 (corte do `PlayerPinCard.tsx`): o HTML do cartão em
 * cada forma do pino, gravado no código de antes do corte. Mover os textos, a
 * cabeça, a loja e as props para `cartaoDoPino/` não pode mudar um caractere.
 */

const NADA = (): void => {}
const NADA_BOOL = (): boolean => true
const SOBE: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 0, y1: 0, x2: 0, y2: -80 }], stepWidth: 40 }
const DESCE: Stair = { ...SOBE, direction: 'down' }
const DUAS: readonly PinTravelChoice[] = [
  { id: 't1', name: 'Capa azul' },
  { id: 't2', name: 'Lia' },
]

function pino(extra: Partial<Pin> = {}): Pin {
  return { id: 'p1', x: 10, y: 10, kind: 'exclamacao', description: '', image: null, ...extra }
}

const viagem = (extra: Partial<Pin> = {}): Pin => pino({ kind: 'viagem', ...extra })
const jogo = (extra: Partial<Pin> = {}): Pin => pino({ kind: 'minigame', ...extra })

type Props = Parameters<typeof PlayerPinCard>[0]
type Extra = Omit<Props, 'pin' | 'onClose' | 'stairs'> & { stairs?: Props['stairs'] }

/** Cada caso: o pino e as props do cartão. O nome é a chave do snapshot. */
const CASOS: readonly [string, Pin, Extra][] = [
  ['interrogação vazia', pino({ kind: 'interrogacao' }), {}],
  ['exclamação com símbolo e item', pino({ icon: 'bau', description: 'Um baú velho.', item: { nome: 'Chave do Escudo' } }), { onTakeItem: NADA }],
  ['item esperando', pino({ description: 'x', item: { nome: 'Corda' } }), { onTakeItem: NADA, takeWaiting: true }],
  ['item longe', pino({ description: 'x', item: { nome: 'Corda' } }), { onTakeItem: NADA, longe: true }],
  [
    'loja',
    pino({
      description: 'Banca.',
      loja: [
        { id: 'a', nome: 'Xarope', preco: '3', estoque: 2 },
        { id: 'b', nome: 'Pão', preco: '1', estoque: 0 },
        { id: 'c', nome: 'Mapa', preco: 'caro' },
      ],
    }),
    { onBuy: NADA },
  ],
  [
    'loja com compra',
    pino({ description: 'Banca.', loja: [{ id: 'a', nome: 'Xarope', preco: '3' }] }),
    { onBuy: NADA, compra: { id: 1, pinId: 'p1', itemId: 'a', nome: 'Xarope', phase: 'sent' } },
  ],
  ['só de perto, longe', pino({ longe: true }), {}],
  ['viagem pede', viagem(), { onRequestTravel: NADA }],
  ['viagem pede com texto', viagem({ description: 'Uma porta.' }), { onRequestTravel: NADA }],
  ['viagem esperando', viagem(), { onRequestTravel: NADA, travelWaiting: true }],
  ['viagem livre', viagem({ passagem: 'livre' }), { onRequestTravel: NADA }],
  ['viagem passe', viagem({ passagem: 'passe' }), { onRequestTravel: NADA }],
  ['viagem trancada aceita', viagem({ passagem: 'trancada', motivo: 'desabou' }), { onRequestTravel: NADA, onWatch: NADA }],
  ['viagem trancada vigiando', viagem({ passagem: 'trancada' }), { onRequestTravel: NADA, onWatch: NADA, watching: true }],
  ['viagem trancada muda', viagem({ passagem: 'trancada', mudo: true }), { onRequestTravel: NADA }],
  ['viagem trancada com chave', viagem({ passagem: 'trancada', chave: 'Chave de ferro' }), { onRequestTravel: NADA }],
  ['viagem longe', viagem(), { onRequestTravel: NADA, longe: true }],
  ['viagem congelada', viagem(), { onRequestTravel: NADA, longe: true, congelado: true }],
  ['viagem a bordo', viagem(), { onRequestTravel: NADA, aBordo: true }],
  ['viagem só marco', viagem({ soMarco: true }), { onRequestTravel: NADA }],
  ['viagem só ida', viagem({ semVolta: true }), { onRequestTravel: NADA }],
  ['viagem dá vista e barrada', viagem({ daVista: 3, barradaDaqui: true }), { onRequestTravel: NADA, onPeek: NADA, onBarrar: NADA }],
  ['viagem espiando', viagem({ daVista: 3 }), { onRequestTravel: NADA, onPeek: NADA, peekWaiting: true }],
  ['cabine longe', viagem({ cabine: 'longe' }), { onRequestTravel: NADA, onChamarCabine: NADA_BOOL }],
  ['cabine ocupada', viagem({ cabine: 'ocupada' }), { onRequestTravel: NADA }],
  ['escada sobe pede', viagem({ escadaId: 'escada' }), { onRequestTravel: NADA, stairs: [SOBE] }],
  ['escada desce livre', viagem({ escadaId: 'escada', passagem: 'livre' }), { onRequestTravel: NADA, stairs: [DESCE] }],
  ['escada desce passe', viagem({ escadaId: 'escada', passagem: 'passe' }), { onRequestTravel: NADA, stairs: [DESCE] }],
  ['escada trancada com chave', viagem({ escadaId: 'escada', passagem: 'trancada', chave: 'Chave' }), { onRequestTravel: NADA, stairs: [SOBE] }],
  [
    'encruzilhada',
    viagem({
      escolhas: [
        { id: 'a', rotulo: 'Porta' },
        { id: 'b', rotulo: 'Poço', soIda: true },
        { id: 'c', rotulo: 'Grade' },
      ],
    }),
    { onRequestTravel: NADA },
  ],
  [
    'encruzilhada trancada',
    viagem({
      passagem: 'trancada',
      escolhas: [
        { id: 'a', rotulo: 'Porta' },
        { id: 'b', rotulo: 'Poço' },
      ],
    }),
    { onRequestTravel: NADA, onWatch: NADA },
  ],
  [
    'encruzilhada fechada misturada',
    viagem({
      passagem: 'trancada',
      motivo: 'alagada',
      escolhas: [
        { id: 'a', rotulo: 'Porta' },
        { id: 'b', rotulo: 'Poço' },
        { id: 'c', rotulo: 'Grade', passagem: 'livre' },
      ],
    }),
    { onRequestTravel: NADA, onWatch: NADA },
  ],
  ['fechadura errada', pino({ segredoPublico: { forma: 'teclado' } }), { onTryLock: NADA, lockPhase: 'wrong' }],
  ['fechadura cedo demais', viagem({ segredoPublico: { forma: 'teclado' } }), { onTryLock: NADA, lockPhase: 'too_soon', onRequestTravel: NADA }],
  ['alavanca', pino({ kind: 'alavanca' }), { onPullLever: NADA }],
  ['dança', jogo({ description: 'Uma pista.', minigameVisivel: { jogo: 'danca', entrada: 'mestre' } }), {}],
  ['pesca no pino', jogo({ minigameVisivel: { jogo: 'pesca', entrada: 'pino' } }), { onPescar: NADA }],
  ['pesca no pino longe', jogo({ minigameVisivel: { jogo: 'pesca', entrada: 'pino' } }), { onPescar: NADA, longe: true }],
  ['pesca sem gesto', jogo({ minigameVisivel: { jogo: 'pesca', entrada: 'pino' } }), {}],
  ['tiro no pino', jogo({ minigameVisivel: { jogo: 'tiro', entrada: 'pino' } }), { onAtirar: NADA }],
  ['tiro sem gesto', jogo({ minigameVisivel: { jogo: 'tiro', entrada: 'pino' } }), { longe: true }],
  ['fogo no pino', jogo({ minigameVisivel: { jogo: 'fogo', entrada: 'pino', npc: 'Lenhador', fala: 'Socorro!' } }), { onApagarFogo: NADA }],
  ['fogo longe', jogo({ minigameVisivel: { jogo: 'fogo', entrada: 'pino' } }), { onApagarFogo: NADA, longe: true }],
  ['fogo sem gesto', jogo({ minigameVisivel: { jogo: 'fogo', entrada: 'pino' } }), {}],
  ['bolha no pino', jogo({ minigameVisivel: { jogo: 'bolha', entrada: 'pino' } }), { onApagarComBolhas: NADA }],
  ['bolha sem gesto', jogo({ minigameVisivel: { jogo: 'bolha', entrada: 'pino' } }), { longe: true }],
  ['alavanca da ponte', jogo({ minigameVisivel: { jogo: 'alavanca', entrada: 'pino', cena: 'ponte' } }), { onGirarAlavanca: NADA }],
  ['alavanca da ponte longe', jogo({ minigameVisivel: { jogo: 'alavanca', entrada: 'pino', cena: 'canhao' } }), { onGirarAlavanca: NADA, longe: true }],
  ['alavanca sem gesto', jogo({ minigameVisivel: { jogo: 'alavanca', entrada: 'pino' } }), {}],
  ['puzzle', jogo({ minigameVisivel: { jogo: 'puzzle', entrada: 'pino' } }), { onExaminar: NADA }],
  ['puzzle longe', jogo({ minigameVisivel: { jogo: 'puzzle', entrada: 'pino' } }), { onExaminar: NADA, longe: true }],
]

/** Os ids do `useId` dependem de quantos já nasceram: o snapshot guarda só a forma. */
function semIds(html: string): string {
  return html.replace(/«r[0-9a-z]+»|:r[0-9a-z]+:|_r_[0-9a-z]+_/g, 'ID')
}

describe('PlayerPinCard: caracterização do corte (Fase 3)', () => {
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

  function render(pin: Pin, extra: Extra): void {
    const { stairs = [], ...resto } = extra
    act(() => root.render(<PlayerPinCard pin={pin} onClose={NADA} stairs={stairs} {...resto} />))
  }

  it('a superfície do módulo continua a mesma', () => {
    expect(Object.keys(superficie).sort()).toEqual(['CabecaDoPino', 'PlayerPinCard'])
  })

  it.each(CASOS)('%s', (_nome, pin, extra) => {
    render(pin, extra)
    expect(semIds(container.innerHTML)).toMatchSnapshot()
  })

  it('a pergunta de passar: só ida e "Quem passa?"', () => {
    render(viagem({ semVolta: true }), { onRequestTravel: NADA, travelers: DUAS })
    const pedir = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Pedir para passar')
    act(() => pedir?.click())
    expect(semIds(container.innerHTML)).toMatchSnapshot()
  })

  it('a pergunta da escada com chave e duas fichas', () => {
    render(viagem({ escadaId: 'escada', passagem: 'trancada', chave: 'Chave' }), { onRequestTravel: NADA, stairs: [DESCE], travelers: DUAS })
    const usar = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Usar Chave')
    act(() => usar?.click())
    expect(semIds(container.innerHTML)).toMatchSnapshot()
  })

  it('a cabeça do pino em cada forma', () => {
    const formas: Pin[] = [
      pino(),
      pino({ kind: 'interrogacao' }),
      pino({ icon: 'armadilha' }),
      viagem({ icon: 'bau' }),
      pino({ kind: 'alavanca', icon: 'bau' }),
      jogo({ minigameVisivel: { jogo: 'pesca', entrada: 'pino' } }),
      jogo(),
    ]
    act(() =>
      root.render(
        <>
          {formas.map((pin, i) => (
            <CabecaDoPino key={i} pin={pin} />
          ))}
        </>,
      ),
    )
    expect(container.innerHTML).toMatchSnapshot()
  })
})
