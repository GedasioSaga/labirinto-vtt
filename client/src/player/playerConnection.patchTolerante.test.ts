/**
 * LEITOR TOLERANTE NO PATCH DA TELA (`view.patch`, Fase 2 da arrumação, item 2): um campo opcional torto sai sozinho,
 * com aviso (a rota e o nome do campo, nunca o valor), e vale o que já estava (como se não tivesse vindo). Só o
 * obrigatório torto (`rev`, `base`, `map`, `vision`) ou o patch que não encaixa na base pede a tela inteira.
 *
 * O teste de "hoje" (caracterização) grava o patch válido: ele tem de continuar dando o mesmo.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { createPlayerConnection, type SocketLike } from './playerConnection'

class FakeSocket implements SocketLike {
  readyState = 0
  sent: { type: string; [chave: string]: unknown }[] = []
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

/** A Ana conectada e já com a tela cheia de rev 1 (a base dos patches). */
function conectadaComTela() {
  const sockets: FakeSocket[] = []
  const connection = createPlayerConnection({
    url: 'ws://host/ws',
    code: 'ABC123',
    name: 'Ana',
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
  socket.receive({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Ana' })
  socket.receive({ type: 'snapshot', rev: 1, map: createEmptyMap('m1', '', 10, 10, 50), vision: [], ownTokens: ['tok-ana'], concealed: [], porAtravessar: ['pa'] })
  const pedidosDaInteira = () => socket.sent.filter((mensagem) => mensagem.type === 'view.resync')
  return { connection, socket, pedidosDaInteira }
}

let aviso: MockInstance<typeof console.warn>
beforeEach(() => {
  aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => aviso.mockRestore())

describe('patch da tela (view.patch)', () => {
  it('hoje: o patch válido aplica o que mudou, sem pedir a inteira nem avisar', () => {
    const { connection, socket, pedidosDaInteira } = conectadaComTela()
    socket.receive({ type: 'patch', rev: 2, base: 1, ownTokens: ['tok-ana', 'tok-bia'], concealed: [[{ x: 1, y: 1 }]], porAtravessar: [] })
    const state = connection.getState()
    expect(state.rev).toBe(2)
    expect(state.ownTokens).toEqual(['tok-ana', 'tok-bia'])
    expect(state.concealed).toEqual([[{ x: 1, y: 1 }]])
    expect(state.porAtravessar).toEqual([])
    expect(pedidosDaInteira()).toEqual([])
    expect(aviso).not.toHaveBeenCalled()
  })

  it('opcional torto sai sozinho com aviso e o patch aplica (antes pedia a inteira); obrigatório torto ainda pede a inteira', () => {
    const { connection, socket, pedidosDaInteira } = conectadaComTela()
    const portasAntes = connection.getState().porAtravessar
    socket.receive({ type: 'patch', rev: 2, base: 1, ownTokens: 'tok-bia', concealed: 'escuro', porAtravessar: [7], explored: 'névoa', caminhos: 'trilha' })
    const state = connection.getState()
    expect(state.rev).toBe(2)
    expect(state.ownTokens).toEqual(['tok-ana'])
    expect(state.porAtravessar).toEqual(portasAntes)
    expect(pedidosDaInteira()).toEqual([])
    const avisos = aviso.mock.calls.map((chamada) => String(chamada[0]))
    const campos = ['ownTokens', 'concealed', 'porAtravessar', 'explored', 'caminhos']
    expect(campos.filter((campo) => !avisos.some((texto) => texto.includes('jogador:view.patch') && texto.includes(`"${campo}"`)))).toEqual([])
    expect(avisos.some((texto) => texto.includes('escuro') || texto.includes('trilha'))).toBe(false)

    socket.receive({ type: 'patch', rev: 3, base: 1, vision: 'torta' })
    expect(connection.getState().rev).toBe(2)
    expect(pedidosDaInteira()).toEqual([{ type: 'view.resync' }])
  })
})
