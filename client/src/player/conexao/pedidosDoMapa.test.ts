/**
 * Caracterização da Fase 3: os pedidos do mapa que não tinham teste próprio
 * (fechadura, estátua, cabine, tranca de porta e de pino, veículo) mandam ao
 * mestre o mesmo de antes de saírem da closure de `createPlayerConnection`.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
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

function jogando() {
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
  socket.receive({ type: 'snapshot', rev: 1, map: createEmptyMap('m1', '', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
  if (connection.getState().status !== 'playing') throw new Error('esperava jogando')
  socket.sent.length = 0
  return { connection, socket }
}

describe('pedidos do mapa sem teste próprio', () => {
  it('mandam ao mestre o mesmo pedido e devolvem o mesmo resultado', () => {
    const { connection, socket } = jogando()
    const resultados = [
      connection.jogarNaFechadura('w1', 't1', { resultado: 'venceu', alargar: 0.2 }),
      connection.jogarNaFechadura('w1', undefined, null),
      connection.jogarNaFechadura('w1', 't1', { resultado: 'senha', senha: '1234' }),
      connection.sairDaFechadura('w1'),
      connection.empurrarEstatua('e1', 't1', 'cima', false),
      connection.empurrarEstatua('e1', 't1', 'esquerda', true),
      connection.callCabine('pino-1'),
      connection.barDoor('w2', true),
      connection.barDoor('w2', false),
      connection.barPin('pino-2', true),
      connection.leaveVehicle('t1'),
      connection.markDestination(75, 75),
      connection.clearDestination(),
    ]
    expect(resultados).toMatchInlineSnapshot(`
      [
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
      ]
    `)
    expect(socket.sent).toMatchInlineSnapshot(`
      [
        {
          "acao": {
            "jogada": {
              "alargar": 0.2,
              "resultado": "venceu",
            },
            "tipo": "fechadura",
          },
          "desafioId": "fechadura:w1",
          "rev": 0,
          "type": "puzzle.acao",
        },
        {
          "desafioId": "fechadura:w1",
          "type": "puzzle.entrar",
        },
        {
          "acao": {
            "jogada": {
              "resultado": "senha",
              "senha": "1234",
            },
            "tipo": "fechadura",
          },
          "desafioId": "fechadura:w1",
          "rev": 0,
          "type": "puzzle.acao",
        },
        {
          "desafioId": "fechadura:w1",
          "type": "puzzle.sair",
        },
        {
          "acao": {
            "direcao": "cima",
            "tipo": "empurrarNoMapa",
            "tokenId": "t1",
          },
          "desafioId": "estatuas:e1",
          "rev": 0,
          "type": "puzzle.acao",
        },
        {
          "acao": {
            "direcao": "esquerda",
            "puxar": true,
            "tipo": "empurrarNoMapa",
            "tokenId": "t1",
          },
          "desafioId": "estatuas:e1",
          "rev": 0,
          "type": "puzzle.acao",
        },
        {
          "pinId": "pino-1",
          "type": "cabine.call",
        },
        {
          "on": true,
          "type": "door.bar",
          "wallId": "w2",
        },
        {
          "on": false,
          "type": "door.bar",
          "wallId": "w2",
        },
        {
          "on": true,
          "pinId": "pino-2",
          "type": "pin.bar",
        },
        {
          "tokenId": "t1",
          "type": "vehicle.leave",
        },
        {
          "type": "destination",
          "x": 75,
          "y": 75,
        },
        {
          "clear": true,
          "type": "destination",
        },
      ]
    `)
  })

  it('sem socket aberto, nada sai', () => {
    const { connection, socket } = jogando()
    socket.readyState = 3
    expect([connection.barDoor('w2', true), connection.callCabine('p'), connection.sairDaFechadura('w1')]).toMatchInlineSnapshot(`
      [
        false,
        false,
        false,
      ]
    `)
    expect(socket.sent).toEqual([])
  })
})
