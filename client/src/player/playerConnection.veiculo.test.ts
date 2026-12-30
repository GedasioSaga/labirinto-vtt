/**
 * VEÍCULO no cliente do jogador: "Subir"/"Descer" mandam só os ids; a recusa
 * do host vira o aviso curto do rodapé ("Veículo cheio", "Chegue mais perto do
 * veículo"); e o passo de quem vai a bordo sem dirigir volta com "A bordo:
 * desça para andar".
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import type { Token } from '../types/map'
import { latestActionNotice } from './moveNotice'
import { createPlayerConnection, MOVE_NOTICE_TTL_MS, travelPhaseOfSceneChange, type SocketLike } from './playerConnection'
import { travelNoticeText } from './travelNoticeText'

class FakeSocket implements SocketLike {
  readyState = 0
  sent: unknown[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  send(data: string): void {
    const message: unknown = JSON.parse(data)
    this.sent.push(message)
    if (typeof message === 'object' && message !== null && 'type' in message && message.type === 'ping') this.receive({ type: 'pong' })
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

function conectado() {
  const sockets: FakeSocket[] = []
  const connection = createPlayerConnection({
    url: 'ws://host/ws',
    code: 'ABC123',
    name: 'Lia',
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
  socket.receive({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Lia' })
  return { connection, socket }
}

const ficha = (id: string, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y: 100, size: 1, image: null, ...extra })

function snapshot(rev: number, tokens: Token[], own: string[]) {
  return { type: 'snapshot', rev, map: { ...createEmptyMap('m1', '', 10, 10, 50), tokens }, vision: [], ownTokens: own, concealed: [] }
}

const aviso = (connection: ReturnType<typeof conectado>['connection']) => latestActionNotice(connection.getState().doorNotice, connection.getState().moveNotice)?.text ?? null

describe('veículo no cliente do jogador', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('"Subir" e "Descer" mandam só os ids; sem mesa, nada sai', () => {
    const { connection, socket } = conectado()
    socket.receive(snapshot(1, [ficha('lia', 100), ficha('cesto', 150, { embarcavel: true })], ['lia']))
    expect(connection.boardVehicle('lia', 'cesto')).toBe(true)
    expect(socket.sent.at(-1)).toEqual({ type: 'vehicle.board', tokenId: 'lia', vehicleId: 'cesto' })
    expect(connection.leaveVehicle('lia')).toBe(true)
    expect(socket.sent.at(-1)).toEqual({ type: 'vehicle.leave', tokenId: 'lia' })
    expect(connection.boardVehicle('', 'cesto')).toBe(false)
  })

  it('a recusa "cheio" e "longe" vira aviso curto que some sozinho; motivo desconhecido não vira frase', () => {
    const { connection, socket } = conectado()
    socket.receive(snapshot(1, [ficha('lia', 100), ficha('cesto', 150, { embarcavel: true })], ['lia']))
    socket.receive({ type: 'vehicle.rejected', reason: 'cheio' })
    expect(aviso(connection)).toBe('Veículo cheio')
    vi.advanceTimersByTime(MOVE_NOTICE_TTL_MS)
    expect(aviso(connection)).toBeNull()
    socket.receive({ type: 'vehicle.rejected', reason: 'longe' })
    expect(aviso(connection)).toBe('Chegue mais perto do veículo')
    vi.advanceTimersByTime(MOVE_NOTICE_TTL_MS)
    socket.receive({ type: 'vehicle.rejected', reason: 'sem_saida' })
    expect(aviso(connection)).toBe('Não dá para sair aqui agora: não há terra firme por perto')
    vi.advanceTimersByTime(MOVE_NOTICE_TTL_MS)
    socket.receive({ type: 'vehicle.rejected', reason: 'locked' })
    expect(aviso(connection)).toBe('O mestre segurou sua ficha')
    vi.advanceTimersByTime(MOVE_NOTICE_TTL_MS)
    socket.receive({ type: 'vehicle.rejected', reason: 'outra-coisa' })
    expect(aviso(connection)).toBeNull()
  })

  it('quem dirige leva o carro inteiro na hora, já virado e com quem vai junto; a recusa devolve tudo como estava', () => {
    const { connection, socket } = conectado()
    const corpo: Token['corpo'] = { objeto: { id: '', src: '', x: 0, y: 0, width: 150, height: 75, linkedMapPath: null, mobilia: 'carroModerno' } }
    const carro = ficha('carro', 200, { y: 200, size: 3, rotation: 90, corpo })
    // A Bia senta uma casa atrás de quem dirige; a Rute está a pé, fora do carro.
    const fichas = [carro, ficha('lia', 200, { y: 200, aBordo: { motorista: true } }), ficha('bia', 150, { y: 200 }), ficha('rute', 350, { y: 350 })]
    socket.receive(snapshot(1, fichas, ['lia']))
    const naTela = () => (connection.getState().map?.tokens ?? []).map(({ id, x, y, rotation }) => ({ id, x: Math.round(x), y: Math.round(y), rotation }))
    const antes = naTela()
    expect(connection.requestMove('lia', 200, 400)).toBe(true)
    expect(naTela()).toEqual([
      { id: 'carro', x: 200, y: 400, rotation: 180 },
      { id: 'lia', x: 200, y: 400, rotation: undefined },
      { id: 'bia', x: 200, y: 350, rotation: undefined },
      { id: 'rute', x: 350, y: 350, rotation: undefined },
    ])
    // A tela do mestre que saiu antes do passo não puxa o carro de volta.
    socket.receive(snapshot(2, fichas, ['lia']))
    expect(naTela()[0]).toEqual({ id: 'carro', x: 200, y: 400, rotation: 180 })
    socket.receive({ type: 'token.move.rejected', reqId: 'm1', reason: 'fora_da_agua' })
    expect(naTela()).toEqual(antes)
    expect(aviso(connection)).toBe('O bote não sai da água')

    // O ARRASTO (F1): a trilha vai com o passo, o carro fica com o rumo do fim dela, e o mestre pode parar antes.
    const trilha = [[200, 200, 90], [230, 230, 135], [240, 300, 200]] as const
    expect(connection.requestMove('lia', 240, 300, trilha)).toBe(true)
    expect(socket.sent.at(-1)).toMatchObject({ type: 'token.move', x: 240, y: 300, trilha })
    expect(naTela()[0]).toEqual({ id: 'carro', x: 240, y: 300, rotation: 200 })
    socket.receive({ type: 'token.move.accepted', reqId: 'm2', x: 230, y: 230, rumo: 135, parou: 'agua' })
    expect(naTela()[0]).toEqual({ id: 'carro', x: 230, y: 230, rotation: 135 })
    expect(aviso(connection), 'parou antes de onde ela soltou: diz por quê').toBe('A água barra a passagem')
  })

  it('o veículo de disco também vai na hora, com quem a mesa disse e a porta dele, sem virar; a recusa devolve tudo', () => {
    const { connection, socket } = conectado()
    const porta = (x: number, minhas: string[]) => ({ ...buildPin(`porta-${x}`, { x, y: 200 }, 'viagem'), doVeiculo: { minhas } })
    const fichas = [ficha('barco', 200, { y: 200, rotation: 90 }), ficha('lia', 220, { y: 180, aBordo: { motorista: true, leva: ['barco', 'bia'] } }), ficha('bia', 150, { y: 230 }), ficha('rute', 350, { y: 350 })]
    const mapa = (rev: number, tokens = fichas) => {
      const s = snapshot(rev, tokens, ['lia'])
      return { ...s, map: { ...s.map, pins: [porta(200, ['lia']), porta(400, [])] } }
    }
    socket.receive(mapa(1))
    const naTela = () => {
      const map = connection.getState().map
      return [...(map?.tokens ?? []), ...(map?.pins ?? [])].map(({ x, y }) => [x, y])
    }
    const antes = naTela()
    const depois = [[300, 220], [320, 200], [250, 250], [350, 350], [300, 220], [400, 200]]
    expect(connection.requestMove('lia', 320, 200)).toBe(true)
    expect(naTela()).toEqual(depois)
    expect(connection.getState().map?.tokens[0]?.rotation).toBe(90)
    // A tela do mestre que saiu antes do passo não puxa o barco de volta.
    socket.receive(mapa(2))
    expect(naTela()).toEqual(depois)
    socket.receive({ type: 'token.move.rejected', reqId: 'm1', reason: 'wall' })
    expect(naTela()).toEqual(antes)
    // A mesa parou o barco antes: todos ficam onde ela disse.
    connection.requestMove('lia', 320, 200)
    socket.receive({ type: 'token.move.accepted', reqId: 'm2', x: 270, y: 180 })
    expect(naTela()).toEqual([[250, 200], [270, 180], [200, 230], [350, 350], [250, 200], [400, 200]])

    // O mestre antigo não manda quem vai junto: só a ficha dela anda, como era.
    socket.receive(mapa(3, fichas.map((t) => (t.id === 'lia' ? { ...t, aBordo: { motorista: true } } : t))))
    connection.requestMove('lia', 320, 200)
    expect(naTela().slice(0, 4)).toEqual([[200, 200], [320, 200], [150, 230], [350, 350]])
  })

  it('o passo de quem vai a bordo sem dirigir volta: a ficha fica e o aviso diz para descer', () => {
    const { connection, socket } = conectado()
    socket.receive(snapshot(1, [ficha('lia', 100, { aBordo: { motorista: false } })], ['lia']))
    expect(connection.requestMove('lia', 150, 100)).toBe(true)
    const pedido = socket.sent.at(-1) as { type: string; reqId: string }
    expect(pedido.type).toBe('token.move')
    socket.receive({ type: 'token.move.rejected', reqId: pedido.reqId, reason: 'a_bordo' })
    expect(connection.getState().map?.tokens.find((t) => t.id === 'lia')?.x).toBe(100)
    expect(aviso(connection)).toBe('A bordo: desça para andar')
  })

  it('a bordo do veículo que outro jogador dirigiu: "Você viajou no veículo", não "O mestre levou você"', () => {
    const { connection, socket } = conectado()
    socket.receive(snapshot(1, [ficha('lia', 100, { aBordo: { motorista: false } })], ['lia']))
    socket.receive({ type: 'scene.changed', by: 'veiculo' })
    const travel = connection.getState().travel
    expect(travel?.phase).toBe('rode')
    expect(travel === undefined ? null : travelNoticeText(travel)).toBe('Você viajou no veículo')
  })

  it('o "by" da troca de cena vira o aviso certo; valor desconhecido é a chegada de sempre', () => {
    expect(travelPhaseOfSceneChange(undefined)).toBe('arrived')
    expect(travelPhaseOfSceneChange('master')).toBe('moved')
    expect(travelPhaseOfSceneChange('gather')).toBe('gathered')
    expect(travelPhaseOfSceneChange('veiculo')).toBe('rode')
    expect(travelPhaseOfSceneChange('carroça')).toBe('arrived')
  })

  it('quem estava no ar e chega ao chão Caída lê de quantas casas caiu, por 6 segundos; pela escada, em pé, nada aparece', () => {
    const nave = (altura?: number): Token => ({
      ...ficha('nave', 250, { size: 7, embarcavel: true, ...(altura === undefined ? {} : { movimento: { altura } }) }),
      corpo: { objeto: { id: 'o', src: '', x: 0, y: 0, width: 350, height: 175, linkedMapPath: null, mobilia: 'dirigivelPequeno' } },
    })
    const lia = (extra: Partial<Token> = {}): Token => ficha('lia', 250, extra)
    const { connection, socket } = conectado()
    socket.receive(snapshot(1, [nave(8), lia({ movimento: { altura: 8 } })], ['lia']))
    socket.receive(snapshot(2, [nave(8), lia({ conditions: ['caido'] })], ['lia']))
    expect(aviso(connection)).toBe('Você caiu de 8 casas')
    // A tela seguinte não repete nem apaga o aviso.
    vi.advanceTimersByTime(4000)
    socket.receive(snapshot(3, [nave(8), lia({ conditions: ['caido'] })], ['lia']))
    expect(aviso(connection)).toBe('Você caiu de 8 casas')
    vi.advanceTimersByTime(2100)
    expect(aviso(connection)).toBeNull()

    socket.receive(snapshot(4, [nave(3), lia({ movimento: { altura: 3 } })], ['lia']))
    socket.receive(snapshot(5, [nave(3), lia()], ['lia']))
    expect(aviso(connection)).toBeNull()
  })

  it('a recusa "a_bordo" da passagem usa a mesma frase do cartão do pino', () => {
    expect(travelNoticeText({ id: 1, phase: 'rejected', reason: 'a_bordo' })).toBe('A bordo: desça para viajar')
  })
})
