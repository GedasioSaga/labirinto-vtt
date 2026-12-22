import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { PRAZO_DA_IMPORTACAO_MS } from './importacaoDaPagina.testkit'
import type { AvisosDaBaixa } from './baixarVideoDaCutscene'

/**
 * A TV sem cena escolhida (o estado de fábrica de toda sala) também está na conta da cutscene:
 * tem de mostrar o vídeo e avisar o fim, senão a exibição fica presa em "tocando" no mestre.
 */

const baixas: AvisosDaBaixa[] = []
vi.mock('./baixarVideoDaCutscene', () => ({
  baixarVideoDaCutscene: (_url: string, _video: string, avisos: AvisosDaBaixa) => {
    baixas.push(avisos)
    return { cancelar: () => undefined }
  },
}))
vi.mock('./sonsAoVivoDoJogador', () => ({
  instalarSonsAoVivo: () => ({ esperando: () => 0, assinar: () => () => undefined, tocarParaOuvir: () => undefined, desinstalar: () => undefined }),
}))
vi.mock('./sonsDosObjetosDoJogador', () => ({ instalarSonsDosObjetos: () => () => undefined }))
vi.mock('./PlayerView', () => ({ PlayerView: () => createElement('div', { 'data-testid': 'mapa' }) }))

const CODE = 'ABC123'
const VIDEO = `${'a'.repeat(64)}.mp4`

class FakeWebSocket {
  static readonly instances: FakeWebSocket[] = []
  readyState = 0
  readonly sent: unknown[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this)
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data))
  }
  close(): void {
    this.readyState = 3
  }
  open(): void {
    this.readyState = 1
    act(() => this.onopen?.(new Event('open')))
  }
  receive(message: unknown): void {
    act(() => this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) })))
  }
}

let raiz: Root

beforeEach(() => {
  vi.useFakeTimers()
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('WebSocket', FakeWebSocket)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  URL.revokeObjectURL = () => undefined
  baixas.length = 0
  FakeWebSocket.instances.length = 0
  document.body.innerHTML = '<div id="root"></div>'
  const alvo = document.getElementById('root')
  if (alvo === null) throw new Error('sem #root')
  raiz = createRoot(alvo)
})

afterEach(() => {
  act(() => raiz.unmount())
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('a TV sem cena escolhida mostra a cutscene, não recomeça quando a cena chega, e avisa o fim', async () => {
  const { TableApp } = await import('./TableScreen')
  act(() => raiz.render(createElement(TableApp, { initialCode: CODE, tableKey: 'chave-da-tv' })))
  const socket = FakeWebSocket.instances.at(-1)
  if (socket === undefined) throw new Error('a TV não abriu socket')
  socket.open()
  socket.receive({ type: 'lobby.waiting' })
  expect(document.body.textContent).toContain('O mestre escolhe a cena')

  socket.receive({ type: 'cutscene.video.preparar', exibicao: 7, video: VIDEO, titulo: 'A queda' })
  act(() => baixas[0]?.aoTerminar('blob:v'))
  expect(socket.sent).toContainEqual({ type: 'cutscene.video.pronta', exibicao: 7 })
  socket.receive({ type: 'cutscene.video.tocar', exibicao: 7 })
  const video = document.querySelector('video')
  expect(video).not.toBeNull()

  // O mestre escolhe a cena da TV no meio do vídeo: é o mesmo <video>, que não volta ao começo.
  socket.receive({ type: 'snapshot', rev: 1, map: createEmptyMap('m1', 'Mapa', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
  expect(document.querySelector('[data-testid="mapa"]')).not.toBeNull()
  expect(document.querySelector('video')).toBe(video)

  act(() => video?.dispatchEvent(new Event('ended')))
  act(() => vi.advanceTimersByTime(300))
  expect(socket.sent).toContainEqual({ type: 'cutscene.video.fim', exibicao: 7 })
  expect(document.querySelector('video')).toBeNull()
}, PRAZO_DA_IMPORTACAO_MS)
