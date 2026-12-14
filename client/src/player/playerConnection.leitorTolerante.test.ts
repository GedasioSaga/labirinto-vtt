/**
 * LEITOR TOLERANTE (Fase 2 da arrumação, item 2; auditoria de 10/12/2026): um campo opcional torto
 * sai sozinho, com aviso no console, e o resto do pacote vale. Campo obrigatório torto ainda recusa
 * aquele pacote. Uma rota que lança vira aviso, e a mensagem seguinte é tratada.
 *
 * Os testes de "hoje" (caracterização) gravam o pacote válido: ele tem de continuar dando o mesmo.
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

/** A Ana conectada, já com o `welcome`; o mapa e a batalha chegam em cada teste. */
function conectar() {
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
  const recusas = () => socket.sent.filter((mensagem) => mensagem.type === 'view.rejected')
  return { connection, socket, recusas }
}

const MAPA = createEmptyMap('m1', '', 10, 10, 50)

function tela(rev: number, extra: Record<string, unknown> = {}) {
  return { type: 'snapshot', rev, map: MAPA, vision: [], ownTokens: ['tok-ana'], concealed: [], ...extra }
}

/** O recorte mínimo da batalha (o mesmo de `playerConnection.recusaDaBatalha.test.ts`), mais as reações. */
function recorte(reacoes: unknown[]) {
  return { rodada: 1, turno: { n: 0, m: 0 }, vez: null, proxima: null, minhaVez: false, vezForaDaVista: false, cartas: [], registro: [], regras: null, reacoes }
}

const REACAO = { golpeId: 'g1', tokenId: 'tok-ana', atacante: 'Ogro', nome: 'Pancada', dano: 4 }

let aviso: MockInstance<typeof console.warn>
beforeEach(() => {
  aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => aviso.mockRestore())

describe('tela (snapshot) com campo opcional torto', () => {
  it('hoje: a tela válida chega inteira, sem recusa nem aviso', () => {
    const { connection, socket, recusas } = conectar()
    socket.receive(tela(1, { partyTokens: ['tok-bia'], sceneName: 'Cripta', batalha: true, waiting: ['tok-ana'] }))
    const state = connection.getState()
    expect(state.status).toBe('playing')
    expect(state.rev).toBe(1)
    expect(state.ownTokens).toEqual(['tok-ana'])
    expect(state.partyTokens).toEqual(['tok-bia'])
    expect(state.sceneName).toBe('Cripta')
    expect(state.batalha).toBe(true)
    expect(recusas()).toEqual([])
    expect(aviso).not.toHaveBeenCalled()
  })

  it('opcional torto sai sozinho com aviso e a tela vale; obrigatório torto ainda recusa a tela', () => {
    const { connection, socket, recusas } = conectar()
    socket.receive(tela(1, { hazards: 'torto', sceneName: '', batalha: 'sim', partyTokens: ['tok-bia'] }))
    const state = connection.getState()
    expect(state.rev).toBe(1)
    expect(state.hazards).toEqual([])
    expect(state.sceneName).toBeUndefined()
    expect(state.batalha).toBeUndefined()
    expect(state.partyTokens).toEqual(['tok-bia'])
    expect(recusas()).toEqual([])
    const avisos = aviso.mock.calls.map((chamada) => String(chamada[0]))
    expect(avisos.some((texto) => texto.includes('jogador:snapshot') && texto.includes('"hazards"'))).toBe(true)
    expect(avisos.some((texto) => texto.includes('"sceneName"'))).toBe(true)

    socket.receive(tela(2, { vision: 'torta' }))
    expect(connection.getState().rev).toBe(1)
    expect(recusas()).toEqual([{ type: 'view.rejected', campo: 'vision' }])
  })
})

describe('remendo (patch) com o grupo', () => {
  it('a lista nova troca a de antes e `[]` esvazia; ausente (mestre antigo) ou torta vale a de antes, sem pedir a tela inteira', () => {
    const { connection, socket } = conectar()
    const grupo = () => connection.getState().partyTokens
    socket.receive(tela(1, { partyTokens: ['tok-bia', 'tok-caio'] }))
    socket.receive({ type: 'patch', rev: 2, base: 1 })
    expect(grupo()).toEqual(['tok-bia', 'tok-caio'])
    socket.receive({ type: 'patch', rev: 3, base: 2, partyTokens: ['tok-caio'] })
    expect(grupo()).toEqual(['tok-caio'])
    expect(aviso).not.toHaveBeenCalled()
    socket.receive({ type: 'patch', rev: 4, base: 3, partyTokens: [7] })
    expect(grupo()).toEqual(['tok-caio'])
    expect(aviso.mock.calls.some((chamada) => String(chamada[0]).includes('"partyTokens"'))).toBe(true)
    socket.receive({ type: 'patch', rev: 5, base: 4, partyTokens: [] })
    expect(grupo()).toEqual([])
    expect(connection.getState().rev).toBe(5)
    expect(socket.sent.some((mensagem) => mensagem.type === 'view.resync')).toBe(false)
  })
})

describe('caixa de reação da batalha (batalha.estado)', () => {
  it('hoje: a reação válida chega com os opcionais dela', () => {
    const { connection, socket } = conectar()
    socket.receive(tela(1))
    socket.receive({ type: 'batalha.estado', estado: recorte([{ ...REACAO, perfurante: true, overload: true }]) })
    expect(connection.getState().batalhaEstado?.reacoes).toEqual([{ ...REACAO, perfurante: true, overload: true }])
    expect(aviso).not.toHaveBeenCalled()
  })

  it('um opcional torto na reação: a caixa chega sem ele, com aviso (antes o recorte inteiro sumia)', () => {
    const { connection, socket } = conectar()
    socket.receive(tela(1))
    socket.receive({ type: 'batalha.estado', estado: recorte([{ ...REACAO, perfurante: true, surpresa: 'sim', semSaidas: [] }]) })
    expect(connection.getState().batalhaEstado?.reacoes).toEqual([{ ...REACAO, perfurante: true }])
    const avisos = aviso.mock.calls.map((chamada) => String(chamada[0]))
    expect(avisos.some((texto) => texto.includes('"surpresa"'))).toBe(true)
    expect(avisos.some((texto) => texto.includes('"semSaidas"'))).toBe(true)
  })
})

describe('despacho protegido no jogador', () => {
  it('a rota que lança vira aviso, e a mensagem seguinte é tratada', () => {
    const { connection, socket } = conectar()
    let quebrar = true
    connection.subscribe(() => {
      if (quebrar) {
        quebrar = false
        throw new Error('ouvinte quebrado')
      }
    })
    expect(() => socket.receive(tela(1))).not.toThrow()
    expect(aviso.mock.calls.some((chamada) => String(chamada[0]).includes('"snapshot"'))).toBe(true)
    socket.receive(tela(2, { partyTokens: ['tok-bia'] }))
    expect(connection.getState().rev).toBe(2)
    expect(connection.getState().partyTokens).toEqual(['tok-bia'])
  })
})
