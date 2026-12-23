/**
 * A CONEXÃO DE CADA JOGADOR, lado do mestre (22/12/2026, item 38): o tempo do `ping` chega só à tela do mestre, no jogador
 * certo, e não passa pela lista dos jogadores (que grava a mesa no disco a cada mudança) nem pelo fio dos colegas.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { createHostBridge } from './hostBridge'

const SALA = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }

async function mesa() {
  const ouvintes = new Map<string, (evento: { payload: unknown }) => void>()
  const noFio: string[] = []
  const invoke = vi.fn(async (cmd: string, args?: unknown) => {
    if (cmd === 'net_send') noFio.push(JSON.stringify(args))
    return cmd === 'net_start_room' ? SALA : undefined
  })
  const naTelaDoMestre: [string, number | null][] = []
  const onPlayersChange = vi.fn()
  const mapa = createEmptyMap('m', 'Mapa', 30, 10, 50)
  const ponte = createHostBridge({
    invoke,
    listen: async (nome, ouvinte) => {
      ouvintes.set(nome, ouvinte)
      return () => undefined
    },
    getMap: () => mapa,
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    onPlayersChange,
    onConexaoDoJogador: (playerId, ms) => naTelaDoMestre.push([playerId, ms]),
    now: () => Date.now(),
  })
  await ponte.start()
  const emitir = (evento: string, payload: unknown) => ouvintes.get(evento)?.({ payload })
  const diz = (clientId: string, msg: unknown) => emitir('net:message', { clientId, msg })
  const entra = (clientId: string, name: string): string => {
    diz(clientId, { type: 'join', code: SALA.code, name })
    const jogador = ponte.players().find((p) => p.name === name)
    if (jogador === undefined) throw new Error(`${name} deveria ter entrado`)
    return jogador.playerId
  }
  const [ana, bia] = [entra('c1', 'Ana'), entra('c2', 'Bia')]
  onPlayersChange.mockClear()
  noFio.length = 0
  return { ana, bia, diz, cai: (clientId: string) => emitir('net:peer', { clientId, event: 'disconnected' }), naTelaDoMestre, onPlayersChange, noFio }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

it('cada ping leva o tempo só à tela do mestre; aba escondida, página sem medida e queda tiram o número', async () => {
  const m = await mesa()
  const tempos = [41, 57, 180, 960, 43]
  for (const [i, ms] of tempos.entries()) m.diz('c1', { type: 'ping', n: i + 1, ms })
  m.diz('c2', { type: 'ping', n: 1, ms: 310 })
  // Conexão que nunca entrou na sala não vira jogador nenhum.
  m.diz('c-estranha', { type: 'ping', n: 1, ms: 5 })
  expect(m.naTelaDoMestre.splice(0)).toEqual([...tempos.map((ms) => [m.ana, ms]), [m.bia, 310]])
  // A lista não muda (nada gravado), e no fio só sai o pong de cada um: a Bia não lê o tempo da Ana.
  expect(m.onPlayersChange).not.toHaveBeenCalled()
  expect(m.noFio).toHaveLength(6)
  expect(m.noFio.filter((texto) => !texto.includes('"type":"pong"') || texto.includes('"ms"'))).toEqual([])

  m.diz('c1', { type: 'ping', n: 6, away: true, ms: 41 })
  m.diz('c2', { type: 'ping', n: 2 })
  m.diz('c1', { type: 'ping', n: 7, ms: 45 })
  m.cai('c1')
  expect(m.naTelaDoMestre).toEqual([[m.ana, null], [m.bia, null], [m.ana, 45], [m.ana, null]])
})
