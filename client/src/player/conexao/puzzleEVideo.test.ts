/**
 * Caracterização da Fase 3 (rodada 2): a vista do puzzle que chega (`receberPuzzle`) e a
 * cutscene em vídeo desta tela (`prepararCutsceneVideo`), que não tinham teste do lado do
 * jogador. Prende o estado e o que sai para o mestre, antes de saírem da closure.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { novoDesafio } from '../../lib/desafios'
import { addToken, createEmptyMap } from '../../lib/mapFactory'
import { vistaParaABoneco } from '../../net/puzzleNoHost'
import { createPlayerConnection, type SocketLike, type PlayerConnectionOptions } from '../playerConnection'
import type { AvisosDaBaixa } from '../baixarVideoDaCutscene'

const baixas: Array<{ url: string; video: string; avisos: AvisosDaBaixa; cancelar: ReturnType<typeof vi.fn> }> = []
vi.mock('../baixarVideoDaCutscene', () => ({
  baixarVideoDaCutscene: (url: string, video: string, avisos: AvisosDaBaixa) => {
    const cancelar = vi.fn()
    baixas.push({ url, video, avisos, cancelar })
    return { cancelar }
  },
}))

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
const VIDEO = `${'a'.repeat(64)}.mp4`

function jogando(extra: Partial<PlayerConnectionOptions> = {}) {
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
    ...extra,
  })
  const socket = sockets[0]
  if (!socket) throw new Error('socket não criado')
  socket.open()
  socket.receive({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Diego' })
  socket.receive({ type: 'snapshot', rev: 1, map: mapa, vision: [], ownTokens: ['t1'], concealed: [] })
  if (connection.getState().status !== 'playing') throw new Error('esperava jogando')
  socket.sent.length = 0
  return { connection, socket }
}

afterEach(() => {
  vi.useRealTimers()
  baixas.length = 0
})

describe('receberPuzzle (caracterização)', () => {
  it('a recusa sem puzzle aberto vira aviso que some sozinho; o fechado de outro desafio não muda nada', () => {
    vi.useFakeTimers()
    const { connection, socket } = jogando()
    socket.receive({ type: 'puzzle.recusado', desafioId: 'd1', motivo: 'fechadura_travada_por_rodadas' })
    const aviso = connection.getState().puzzleRecusado
    expect(aviso).toMatchObject({ desafioId: 'd1', motivo: 'fechadura_travada_por_rodadas' })
    expect(typeof aviso?.id).toBe('number')
    const antes = connection.getState()
    socket.receive({ type: 'puzzle.fechado', desafioId: 'outro', motivo: 'mestre' })
    expect(connection.getState().puzzle).toBeUndefined()
    expect(connection.getState().puzzleRecusado).toEqual(antes.puzzleRecusado)
    expect(socket.sent).toEqual([])
    vi.advanceTimersByTime(3999)
    expect(connection.getState().puzzleRecusado).toBeDefined()
    vi.advanceTimersByTime(1)
    expect(connection.getState().puzzleRecusado).toBeUndefined()
  })

  it('o cartão do fim recebe também o material que voltou para a mochila', () => {
    const { connection, socket } = jogando()
    const desafio = novoDesafio('d1', 'puzzle', { tipo: 'ponto', x: 75, y: 75 })
    const { minigame } = desafio
    if (minigame.jogo !== 'puzzle') throw new Error('esperava o puzzle')
    socket.receive({ type: 'puzzle.vista', desafioId: 'd1', vista: vistaParaABoneco({ ...desafio, minigame }, mapa.tokens[0], [], () => null) })
    const fim = { por: 'Diego', modo: 'texto', texto: 'Pronto.', premio: { itens: [], moedas: 0, documentos: [] }, abriuPorta: false, voltou: [{ nome: 'Tábua', quantidade: 6 }] }
    socket.receive({ type: 'puzzle.resolvido', desafioId: 'd1', ...fim })
    expect(connection.getState().puzzle?.resolvido).toEqual(fim)
  })
})

describe('prepararCutsceneVideo (caracterização)', () => {
  it('modo treino: o vídeo já está no computador, pronto na hora', () => {
    const { connection, socket } = jogando({ baseDoVideo: 'file:///videos/' })
    socket.receive({ type: 'cutscene.video.preparar', exibicao: 3, video: VIDEO, titulo: 'A chegada' })
    expect(connection.getState().cutsceneVideo).toEqual({ exibicao: 3, video: VIDEO, titulo: 'A chegada', jaLargou: false, pct: 100, url: `file:///videos/${VIDEO}` })
    expect(socket.sent).toEqual([{ type: 'cutscene.video.pronta', exibicao: 3 }])
    expect(baixas).toHaveLength(0)
  })

  it('na sala: baixa com andamento, termina pronto, e o preparo seguinte larga a baixa anterior', () => {
    const { connection, socket } = jogando()
    socket.receive({ type: 'cutscene.video.preparar', exibicao: 3, video: VIDEO, titulo: 'A chegada' })
    expect(connection.getState().cutsceneVideo).toEqual({ exibicao: 3, video: VIDEO, titulo: 'A chegada', jaLargou: false, pct: 0 })
    expect(socket.sent).toEqual([{ type: 'cutscene.video.progresso', exibicao: 3, pct: 0 }])
    expect(baixas).toHaveLength(1)
    expect(baixas[0]?.url.endsWith(VIDEO)).toBe(true)
    baixas[0]?.avisos.aoAndar(40)
    expect(connection.getState().cutsceneVideo?.pct).toBe(40)
    baixas[0]?.avisos.aoTerminar('blob:um')
    expect(connection.getState().cutsceneVideo).toEqual({ exibicao: 3, video: VIDEO, titulo: 'A chegada', jaLargou: false, pct: 100, url: 'blob:um' })
    expect(socket.sent.slice(1)).toEqual([
      { type: 'cutscene.video.progresso', exibicao: 3, pct: 40 },
      { type: 'cutscene.video.pronta', exibicao: 3 },
    ])
    const revogar = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    socket.receive({ type: 'cutscene.video.preparar', exibicao: 4, video: VIDEO, titulo: 'Outra' })
    expect(revogar).toHaveBeenCalledWith('blob:um')
    expect(connection.getState().cutsceneVideo).toMatchObject({ exibicao: 4, pct: 0 })
    baixas[1]?.avisos.aoFalhar()
    expect(connection.getState().cutsceneVideo).toMatchObject({ exibicao: 4, falhou: true })
    expect(socket.sent.at(-1)).toEqual({ type: 'cutscene.video.progresso', exibicao: 4, pct: 0, falhou: true })
    revogar.mockRestore()
  })
})
