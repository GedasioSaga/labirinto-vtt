import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { createEmptyMap } from '../../lib/mapFactory'
import { doorForPlayer, withoutLock } from '../../lib/nevoa/pecasParaJogador'
import { novoPersonagem, paraOFio, type Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import type { CarriedItem, MapData, Token } from '../../types/map'
import { FechaduraDoJogador } from './FechaduraDoJogador'

/**
 * A PORTA QUE CHAMA (28/12/2026): a ficha encosta na porta trancada e o convite do minigame aparece sozinho na tela da jogadora, uma
 * vez por encostada. A porta passa pelo recorte de verdade: o convite só sabe o que ela pode saber.
 */
const LOCK_PICK: CarriedItem = { id: 'v1', nome: 'Lock pick' }
/** A ficha com o Lock pick, como a LAN a entrega à jogadora: sem a mochila. */
const FICHA_PELA_LAN = paraOFio({ ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Ana'), mochila: [LOCK_PICK] })
const NA_PORTA = 340
const NA_PORTA_UM_PASSO = 350
const LONGE = 200

let caixa: HTMLDivElement
let raiz: Root
const onJogar = vi.fn()

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }))
  vi.useFakeTimers()
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
})

afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
  onJogar.mockClear()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function mapa(x: number, fechadura: Fechadura, mochila: CarriedItem[], comAjudante: boolean): MapData {
  const door = doorForPlayer(withoutLock({ open: false, locked: true, kind: 'normal', fechadura }))
  const ana: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x, y: 225, size: 1, image: null, mochila }
  return {
    ...createEmptyMap('m', 'Sala', 16, 10, 50),
    walls: [{ id: 'w-porta', x1: 400, y1: 200, x2: 400, y2: 250, blocksLight: true, blocksMove: true, door }],
    tokens: comAjudante ? [ana, { ...ana, id: 'tok-ajudante', name: 'Ajudante', y: 235 }] : [ana],
  }
}

interface Cena {
  fechadura?: Fechadura
  mochila?: CarriedItem[]
  podeChamar?: boolean
  /** Uma segunda ficha dela (o ajudante contratado) encosta na mesma porta. */
  comAjudante?: boolean
  fichaDeAna?: Personagem | null
}

/** A ficha para em `x` e o tempo da encostada passa. */
function parar(x: number, { fechadura = { tipo: 'lockpick', dificuldade: 'facil', chamaAoEncostar: true }, mochila = [LOCK_PICK], podeChamar = true, comAjudante = false, fichaDeAna = null }: Cena = {}) {
  act(() =>
    raiz.render(
      <FechaduraDoJogador
        map={mapa(x, fechadura, mochila, comAjudante)}
        ownTokens={['tok-ana', 'tok-ajudante']}
        resposta={undefined}
        onJogar={onJogar}
        onSair={() => {}}
        fichaDoToken={(tokenId) => (tokenId === 'tok-ana' ? fichaDeAna : null)}
        atributosDoSistema={[]}
        podeChamar={podeChamar}
      />,
    ),
  )
  act(() => vi.advanceTimersByTime(400))
}

const convite = () => document.querySelector<HTMLElement>('[aria-label="Convite para abrir a porta"]')
const botoes = () => [...document.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent)
const tocar = (nome: string) => act(() => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === nome)?.click())

it('encostar na porta trancada chama o minigame uma vez por encostada, diz o item que falta e não conta segredo', () => {
  parar(LONGE)
  expect(convite()).toBeNull()

  parar(NA_PORTA)
  expect(convite()?.textContent).toContain('Porta trancada: Lock pick.')
  expect(botoes()).toEqual(['Tentar abrir', 'Fechar aviso'])

  // Fechou: um passo ainda encostada não chama de novo; afastar e voltar chama, e tentar leva a moldura ao host.
  tocar('Fechar aviso')
  parar(NA_PORTA_UM_PASSO)
  expect(convite()).toBeNull()
  parar(LONGE)
  parar(NA_PORTA)
  expect(convite()).not.toBeNull()
  tocar('Tentar abrir')
  expect(onJogar).toHaveBeenCalledWith('w-porta', 'tok-ana', null)
  expect(convite()).toBeNull()
  tocar('Desistir')

  // A porta de antes não chama, e em batalha (ou com cartão aberto) nenhuma chama: fica a pílula de sempre.
  parar(LONGE)
  parar(NA_PORTA, { fechadura: { tipo: 'lockpick', dificuldade: 'facil' } })
  expect(convite()).toBeNull()
  parar(LONGE)
  parar(NA_PORTA, { podeChamar: false })
  expect(convite()).toBeNull()
  expect(botoes()).toEqual(['Tentar abrir'])

  // Sem o item, ela lê o que falta e não há o que tentar.
  parar(LONGE)
  parar(NA_PORTA, { mochila: [] })
  expect(convite()?.textContent).toContain('Falta um Lock pick na mochila.')
  expect(botoes()).toEqual(['Fechar aviso'])

  // Com ficha ligada e nada no boneco, a tela dela não sabe da mochila da ficha: diz o que falta, mas quem confere é o mestre.
  parar(LONGE)
  parar(NA_PORTA, { mochila: [], fichaDeAna: FICHA_PELA_LAN })
  expect(convite()?.textContent).toContain('Falta um Lock pick na mochila.')
  expect(botoes()).toEqual(['Tentar abrir', 'Fechar aviso'])

  // Duas fichas dela na mesma porta: o x (e desistir do minigame) vale para as duas, sem um segundo convite igual.
  for (const saida of ['Fechar aviso', 'Tentar abrir']) {
    parar(LONGE)
    parar(NA_PORTA, { comAjudante: true })
    expect(convite()).not.toBeNull()
    tocar(saida)
    if (saida === 'Tentar abrir') tocar('Desistir')
    parar(NA_PORTA, { comAjudante: true })
    expect(convite()).toBeNull()
  }

  parar(LONGE)
  parar(NA_PORTA, { fechadura: { tipo: 'senha', dificuldade: 'facil', senha: 'CORVO', travaApos: 3, erros: 2, chamaAoEncostar: true } })
  expect(convite()?.textContent).toContain('Porta trancada: Senha.')
  expect(document.body.innerHTML).not.toMatch(/corvo|trava|erro/i)
})
