/** A folha do mundo fora do mapa dela: a tela da mesa desenha a do grupo e a larga; a jogadora em outra cena a abre pelo painel, e ela fecha sozinha. */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { PlayerState } from '../conexao/estado'
import { PRAZO_DA_IMPORTACAO_MS } from '../importacaoDaPagina.testkit'
import { DEFAULT_PLAYER_SETTINGS, PlayerPanel } from '../PlayerPanel'
import { NO_ZOOM_STEP } from '../playerZoom'
import { usarMundoDeLonge } from './usarMundoDeLonge'

const NADA = (): void => undefined
vi.mock('./MundoNaPagina', () => ({ default: ({ mundo }: { mundo: { folha: string } }) => createElement('div', { 'data-testid': 'folha' }, mundo.folha) }))
vi.mock('../PlayerView', () => ({ PlayerView: () => createElement('div', { 'data-testid': 'mapa' }) }))
vi.mock('../sonsAoVivoDoJogador', () => ({ instalarSonsAoVivo: () => ({ esperando: () => 0, assinar: () => () => undefined, tocarParaOuvir: () => undefined, desinstalar: () => undefined }) }))
vi.mock('../sonsDosObjetosDoJogador', () => ({ instalarSonsDosObjetos: () => () => undefined }))

const sockets: SocketDeMentira[] = []
class SocketDeMentira {
  readyState = 0
  onopen: ((e: Event) => void) | null = null
  onmessage: ((e: MessageEvent) => void) | null = null
  constructor() { sockets.push(this) }
  send = NADA
  close = NADA
  chega(m: unknown): void { act(() => this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(m) }))) }
}
let caixa: HTMLDivElement, raiz: Root
beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('WebSocket', SocketDeMentira)
  sockets.length = 0
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
})
afterEach(() => { act(() => raiz.unmount()); caixa.remove(); vi.unstubAllGlobals() })
/** A que está à vista: a guardada atrás da cena não conta. */
const folha = (): string | null | undefined => { const f = caixa.querySelector('[data-testid="folha"]'); return f?.closest('[data-guardado]') ? undefined : f?.textContent }
const esperar = (valor: string | undefined): Promise<void> => vi.waitFor(async () => { await act(async () => undefined); expect(folha()).toBe(valor) })

it('a tela da mesa desenha a folha do lugar dela, e a larga na troca de cena', async () => {
  const { TableApp } = await import('../TableScreen')
  act(() => raiz.render(createElement(TableApp, { initialCode: 'ABC123', tableKey: 'chave-da-tv' })))
  const tv = sockets[0], tela = (rev: number, place: string) => ({ type: 'snapshot', rev, place, map: createEmptyMap('m1', 'Mapa', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
  tv.readyState = 1
  act(() => tv.onopen?.(new Event('open')))
  tv.chega(tela(1, 'p1'))
  tv.chega({ type: 'mundo.folha', lugar: 'p1', folha: 'FOLHA-1', grupo: null })
  await esperar('FOLHA-1')
  expect(caixa.querySelectorAll('button')).toHaveLength(0)
  tv.chega(tela(2, 'p2'))
  await esperar(undefined)
}, PRAZO_DA_IMPORTACAO_MS)

it('o botão aparece com a folha, abre o mapa, e ele fecha com o Esc, com o fim, com a troca de cena e com a batalha', async () => {
  const mundo = { m1: { lugar: 'm1', nome: 'Aldren', folha: 'FOLHA-2', grupo: null } }
  function Tela({ estado }: { estado: Pick<PlayerState, 'mundosParaConsultar' | 'place' | 'batalha'> }) {
    const longe = usarMundoDeLonge(estado, NO_ZOOM_STEP)
    return <>
      <PlayerPanel
        characters={[{ id: 't1', name: 'Lara' }]} characterColor="#fff" settings={DEFAULT_PLAYER_SETTINGS} onSettingsChange={NADA} onFocusToken={NADA}
        signalArmed={false} onToggleSignal={NADA} measureArmed={false} onToggleMeasure={NADA} laserArmed={false} onToggleLaser={NADA} onToggleNote={NADA} onRenameToken={NADA} onChangeTokenPhoto={async () => {}}
        mundos={longe.botoes} onAbrirMundo={longe.abrir}
      />
      {longe.elemento}
    </>
  }
  const por = (estado: Pick<PlayerState, 'mundosParaConsultar' | 'place' | 'batalha'>): void => act(() => raiz.render(<Tela estado={estado} />))
  const botao = (nome: string): HTMLButtonElement | undefined => [...caixa.querySelectorAll('button')].find((b) => b.textContent === nome)
  const abrir = async (): Promise<void> => { const b = botao('Mapa do mundo'); if (!b) throw new Error('sem o botão'); b.focus(); act(() => b.click()); await esperar('FOLHA-2') }

  por({ place: 'p1' })
  expect(botao('Mapa do mundo')).toBeUndefined()
  por({ place: 'p1', mundosParaConsultar: mundo })
  await abrir()
  expect(document.activeElement?.textContent).toBe('Voltar para a cena')
  act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
  expect(folha()).toBeUndefined()
  expect(document.activeElement).toBe(botao('Mapa do mundo'))

  await abrir()
  por({ place: 'p1' })
  expect(folha()).toBeUndefined()
  por({ place: 'p1', mundosParaConsultar: mundo })
  expect(folha()).toBeUndefined()

  await abrir()
  por({ place: 'p2', mundosParaConsultar: mundo })
  expect(folha()).toBeUndefined()

  await abrir()
  por({ place: 'p2', mundosParaConsultar: mundo, batalha: true })
  expect(folha()).toBeUndefined()

  // Parada na cena, a folha se pinta atrás dela; o mestre que a recolhe leva também a guardada.
  por({ place: 'p2', mundosParaConsultar: mundo })
  await vi.waitFor(async () => { await act(async () => undefined); expect(caixa.querySelector('[data-guardado] [data-testid="folha"]')).not.toBeNull() }, { timeout: 5_000 })
  expect(folha()).toBeUndefined()
  por({ place: 'p2' })
  expect(caixa.querySelector('[data-testid="folha"]')).toBeNull()
}, PRAZO_DA_IMPORTACAO_MS)
