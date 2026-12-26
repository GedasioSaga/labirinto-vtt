/**
 * A NARRAÇÃO NA TELA de ponta a ponta na página: a mensagem do mestre entra pela conexão de verdade, a frase sobe, espera a vez
 * da outra, diz ao mestre que subiu e some. Quem estava fora não vê frase velha.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { AJUSTES_DE_FABRICA, tempoDaParteMs } from '../../regras/narracao'
import { createPlayerConnection, type PlayerConnection, type SocketLike } from '../playerConnection'
import { NarracaoNaTela } from './NarracaoNaTela'
import { VENCE_EM_MS } from './filaDaNarracao'
import { DENTRO_DO_QUADRO, NO_MAPA, PLACARES, TELA_INTEIRA } from './oQueNaoCobrir'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
let raiz: Root | null = null

class FakeSocket implements SocketLike {
  readyState = 1
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  readonly mandadas: string[] = []
  send(data: string): void {
    this.mandadas.push(data)
  }
  close(): void {}
  receive(message: unknown): void {
    act(() => this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) })))
  }
}

function Pagina({ connection }: { connection: PlayerConnection }) {
  const state = useSyncExternalStore(connection.subscribe, connection.getState)
  return <NarracaoNaTela narracoes={state.narracoes} comJogo={false} acoes={connection} />
}

function naMesa() {
  const socket = new FakeSocket()
  const connection = createPlayerConnection({ url: 'ws://host/ws', code: 'ABC123', name: 'Ana', storage: null, createSocket: () => socket })
  socket.onopen?.(new Event('open'))
  socket.receive({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Ana' })
  socket.receive({ type: 'snapshot', rev: 1, map: createEmptyMap('m1', '', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
  const container = document.createElement('div')
  document.body.append(container)
  act(() => {
    raiz = createRoot(container)
    raiz.render(<Pagina connection={connection} />)
  })
  return {
    connection,
    socket,
    naTela: () => container.querySelector('[data-na-tela] .nr-texto')?.textContent ?? null,
    subiram: () => socket.mandadas.map((uma): { type: string; id?: string } => JSON.parse(uma)).flatMap((msg) => (msg.type === 'narracao.subiu' ? [msg.id] : [])),
  }
}

const tela = AJUSTES_DE_FABRICA
const linha = (id: string, text: string) => ({ id, from: 'Mestre', fromMaster: true, narrador: true, text, at: 1, mentions: [] })
/** Aos poucos: o relógio da saída só é armado depois que a página pinta o fim da leitura. */
function passa(ms: number): void {
  for (let andou = 0; andou < ms; andou += 50) act(() => vi.advanceTimersByTime(50))
}
const UMA_VEZ = tempoDaParteMs('A porta range.', tela.tempo) + 480 + 240

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  act(() => raiz?.unmount())
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('duas frases sobem uma de cada vez, cada uma avisa o mestre uma vez, e as duas ficam no chat', () => {
  const { connection, socket, naTela, subiram } = naMesa()
  socket.receive({ type: 'chat.msg', channel: 'global', msg: { ...linha('1', 'Conversa comum.'), narrador: undefined } })
  expect(naTela()).toBeNull()
  socket.receive({ type: 'chat.msg', channel: 'global', msg: linha('2', 'A porta range.'), tela })
  socket.receive({ type: 'sussurro.msg', msg: { id: '3', de: 'Mestre', deMestre: true, narrador: true, para: 'Ana', text: 'Só você ouve.', at: 1 }, tela })
  expect(naTela()).toBe('A porta range.')
  expect(subiram()).toEqual(['2'])
  passa(UMA_VEZ + 50)
  expect(naTela()).toBe('Só você ouve.')
  expect(subiram()).toEqual(['2', '3'])
  passa(UMA_VEZ + 50)
  expect(naTela()).toBeNull()
  expect(connection.getState().chat?.global.map((uma) => uma.text)).toEqual(['Conversa comum.', 'A porta range.'])
})

it('com a aba escondida ela espera; passou do prazo não sobe mais, e quem saiu por um instante lê no chat', () => {
  const { socket, connection, naTela, subiram } = naMesa()
  const escondida = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  socket.receive({ type: 'chat.msg', channel: 'global', msg: linha('1', 'Velha.'), tela })
  passa(VENCE_EM_MS + 1000)
  socket.receive({ type: 'chat.msg', channel: 'global', msg: linha('2', 'Nova.'), tela })
  escondida.mockReturnValue(false)
  passa(500)
  expect(naTela()).toBe('Nova.')
  expect(subiram()).toEqual(['2'])
  socket.receive({ type: 'chat.delete', channel: 'global', id: '2' })
  expect(naTela()).toBeNull()
  socket.receive({ type: 'away', away: true })
  socket.receive({ type: 'chat.msg', channel: 'global', msg: linha('3', 'Fora.'), tela })
  expect(connection.getState().narracoes ?? []).toEqual([])
  expect(connection.getState().chat?.global.map((uma) => uma.text)).toEqual(['Velha.', 'Fora.'])
})

it('tudo o que a frase desvia existe mesmo nas telas: uma classe renomeada não volta a ficar coberta em silêncio', () => {
  const pastas = ['player', 'components', 'minigames', 'transicoes', 'cenario'].map((pasta) => join(__dirname, '..', '..', pasta))
  const telas = pastas
    .flatMap((pasta) => readdirSync(pasta, { recursive: true, encoding: 'utf8' }).map((arquivo) => join(pasta, arquivo)))
    .filter((arquivo) => arquivo.endsWith('.tsx') && !arquivo.endsWith('.test.tsx'))
    .map((arquivo) => readFileSync(arquivo, 'utf8'))
    .join('\n')
  const classes = [...PLACARES, ...NO_MAPA, ...TELA_INTEIRA, ...DENTRO_DO_QUADRO.map(({ quadro }) => quadro)].flatMap((seletor) => seletor.split(' ')).map((um) => um.replace(/^\./, '').replace(/--jogo$/, '--'))
  expect(classes.filter((classe) => !telas.includes(classe))).toEqual([])
})
