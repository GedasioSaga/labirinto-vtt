/**
 * A CONEXÃO DE CADA JOGADOR, lado da página (22/12/2026, item 38): o `ping` leva a ida e volta medida. A página de verdade
 * num socket falso, com os dois `pong` que a mesa manda: o da sala na hora e o da sessão depois.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { createPlayerConnection, PING_INTERVAL_MS, type SocketLike } from '../playerConnection'

class SocketFalso implements SocketLike {
  readyState = 0
  readonly pings: Record<string, unknown>[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  constructor(private readonly aoPing: (socket: SocketFalso, n: unknown) => void) {}
  send(texto: string): void {
    const lida: Record<string, unknown> = JSON.parse(texto)
    if (lida.type !== 'ping') return
    this.pings.push(lida)
    this.aoPing(this, lida.n)
  }
  close(): void {
    this.readyState = 3
  }
  recebe(mensagem: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(mensagem) }))
  }
}

/** A Gina jogando; a sala responde o ping em `mesa.salaMs` e a sessão do mestre, em 2,3 s: depois de o ping seguinte sair. */
function jogando() {
  const mesa = { salaMs: 40, escondida: false }
  const sockets: SocketFalso[] = []
  createPlayerConnection({
    url: 'ws://mesa/ws',
    code: 'ABC123',
    name: 'Gina',
    storage: null,
    isHidden: () => mesa.escondida,
    createSocket: () => {
      const socket = new SocketFalso((quem, n) => {
        setTimeout(() => quem.recebe({ type: 'pong' }), mesa.salaMs)
        setTimeout(() => quem.recebe({ type: 'pong', n }), 2_300)
      })
      sockets.push(socket)
      return socket
    },
  })
  const [socket] = sockets
  if (socket === undefined) throw new Error('sem socket')
  socket.readyState = 1
  socket.onopen?.(new Event('open'))
  socket.recebe({ type: 'welcome', playerId: 'p1', resumeToken: 'tok' })
  socket.recebe({ type: 'snapshot', rev: 1, map: createEmptyMap('m1', 'Mapa', 10, 10, 50), vision: [] })
  /** Passam `quantos` pings; devolve o tempo que cada um levou ao mestre. */
  const passa = (quantos: number): unknown[] => {
    const antes = socket.pings.length
    vi.advanceTimersByTime(quantos * PING_INTERVAL_MS)
    return socket.pings.slice(antes).map((ping) => ping.ms)
  }
  return { mesa, socket, passa }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

it('o ping leva a ida e volta: o pong atrasado da sessão não vira o do seguinte, um tranco só não muda o número, e aba escondida não mede', () => {
  const { mesa, socket, passa } = jogando()
  // O primeiro ainda não mediu nada; dali em diante, o que a sala levou, e nunca menos.
  expect(passa(4)).toEqual([undefined, 40, 40, 40])

  // Uma resposta só demorou (a página carregava alguma coisa): a mediana segura.
  mesa.salaMs = 900
  expect(passa(1)).toEqual([40])
  mesa.salaMs = 40
  expect(passa(1)).toEqual([40])
  // A rede piorou de verdade: o número acompanha.
  mesa.salaMs = 300
  expect(passa(3)).toEqual([40, 300, 300])

  mesa.escondida = true
  expect(passa(2)).toEqual([undefined, undefined])
  expect(socket.pings.at(-1)).toEqual({ type: 'ping', away: true, n: 11 })
  // De volta à vista, o número recomeça do que é medido à vista.
  mesa.escondida = false
  mesa.salaMs = 60
  expect(passa(2)).toEqual([undefined, 60])
})
