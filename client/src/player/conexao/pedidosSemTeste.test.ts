/**
 * Caracterização da Fase 3: pedidos do jogador que não tinham teste próprio
 * (medida, usar item, mochila, cenário lido, caminho, aura, item aceso). Prende
 * o que sai para o mestre e o que volta, antes de saírem da closure.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addToken, createEmptyMap } from '../../lib/mapFactory'
import { createPlayerConnection, type SocketLike } from '../playerConnection'

class FakeSocket implements SocketLike {
  readyState = 0
  sent: unknown[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  send(data: string): void {
    this.sent.push(JSON.parse(data))
  }
  close(): void {}
  open(): void {
    this.readyState = 1
    this.onopen?.(new Event('open'))
  }
  receive(message: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) }))
  }
}

const mapa = addToken(createEmptyMap('m1', '', 10, 10, 50), { id: 't1', characterId: null, name: 'Aria', x: 75, y: 75, size: 1, image: null })

function conectar() {
  const sockets: FakeSocket[] = []
  const connection = createPlayerConnection({
    url: 'ws://host/ws',
    code: 'ABC123',
    name: 'Diego',
    storage: null,
    createSocket: () => {
      const socket = new FakeSocket()
      sockets.push(socket)
      return socket
    },
  })
  const socket = sockets[0]
  if (!socket) throw new Error('socket não criado')
  socket.open()
  socket.receive({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Diego' })
  return { connection, socket }
}

function jogando() {
  const { connection, socket } = conectar()
  socket.receive({ type: 'snapshot', rev: 1, map: mapa, vision: [], ownTokens: ['t1'], concealed: [] })
  if (connection.getState().status !== 'playing') throw new Error('esperava jogando')
  socket.sent.length = 0
  return { connection, socket }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('pedidos sem teste próprio', () => {
  it('antes de jogar, os pedidos com promessa recusam na hora', async () => {
    const { connection, socket } = conectar()
    socket.sent.length = 0
    const respostas = await Promise.all([
      connection.usarItemFora('t1', 'v1', 't2'),
      connection.pedirNaMochila({ type: 'mochila.largar', tokenId: 't1', vagaId: 'v1', quantidade: 1 }),
    ])
    expect(respostas).toMatchInlineSnapshot(`
      [
        "Você ainda não está na mesa",
        "Você ainda não está na mesa",
      ]
    `)
    expect(socket.sent).toEqual([])
  })

  it('jogando: o que sai para o mestre e o que volta', async () => {
    vi.useFakeTimers()
    const { connection, socket } = jogando()
    const naoEDele = await connection.pedirNaMochila({ type: 'mochila.largar', tokenId: 'outra', vagaId: 'v1', quantidade: 1 })
    const uso = connection.usarItemFora('t1', 'v1', 't2')
    const mochila = connection.pedirNaMochila({ type: 'mochila.largar', tokenId: 't1', vagaId: 'v1', quantidade: 2 })
    const retornos = [
      connection.cenarioLido('pino-1'),
      connection.setOwnTokenAura('t1', true),
      connection.acenderItem('t1', 'i1', true),
    ]
    connection.resetRouteShare()
    connection.compartilharMedida(null)
    vi.advanceTimersByTime(20_000)
    expect({ naoEDele, retornos, uso: await uso, mochila: await mochila }).toMatchInlineSnapshot(`
      {
        "mochila": "O mestre não respondeu: tente de novo",
        "naoEDele": "Essa ficha não é sua",
        "retornos": [
          true,
          false,
          false,
        ],
        "uso": "O mestre não respondeu: tente de novo",
      }
    `)
    expect(socket.sent).toMatchInlineSnapshot(`
      [
        {
          "alvoTokenId": "t2",
          "reqId": "u1",
          "tokenId": "t1",
          "type": "item.usar",
          "vagaId": "v1",
        },
        {
          "quantidade": 2,
          "reqId": "m2",
          "tokenId": "t1",
          "type": "mochila.largar",
          "vagaId": "v1",
        },
        {
          "pinId": "pino-1",
          "type": "cenario.lido",
        },
        {
          "medida": null,
          "type": "medida.compartilhar",
        },
        {
          "n": 1,
          "type": "ping",
        },
        {
          "n": 2,
          "type": "ping",
        },
      ]
    `)
  })
})
