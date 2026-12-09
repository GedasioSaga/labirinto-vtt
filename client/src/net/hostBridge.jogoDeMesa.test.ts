/**
 * JOGOS DE MESA, lado do integrador (fatia F4 de docs/design/jogos-de-mesa/PLANO.md):
 * o jogador desafia o mestre pela rede, o painel acompanha por
 * `onJogosDeMesaChange`, e o mestre aceita e joga pela ponte, vendo só a
 * visão do lugar dele.
 */
import { describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Prop, Token } from '../types/map'
import { createHostBridge } from './hostBridge'
import { motorDeMentira } from './jogoDeMesa.fixture'
import type { JogosDeMesaNoMestre } from './jogoDeMesaNoHost'

const ROOM = { code: 'M3SA01', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const MESA: Prop = { id: 'mesa-1', src: '', x: 220, y: 180, width: 60, height: 60, linkedMapPath: null, mobilia: 'mesaDeJogo' }
const GABI: Token = { id: 'ficha-gabi', characterId: null, name: 'Gabi', x: 180, y: 200, size: 1, image: null }

async function sala() {
  const map: MapData = { ...createEmptyMap('taverna', 'Taverna', 1000, 1000, 40), props: [MESA], tokens: [GABI] }
  const handlers = new Map<string, (event: { payload: unknown }) => void>()
  const invoke = vi.fn(async (cmd: string, _args?: unknown) => (cmd === 'net_start_room' ? ROOM : undefined))
  const listen = vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
    handlers.set(name, handler)
    return vi.fn()
  })
  const onJogosDeMesaChange = vi.fn<(jogos: JogosDeMesaNoMestre) => void>()
  const bridge = createHostBridge({
    invoke,
    listen,
    getMap: () => map,
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    unlockAndOpenDoor: vi.fn(),
    applyItems: vi.fn(),
    onJogosDeMesaChange,
    jogosDeMesa: { damas: motorDeMentira },
    now: () => 0,
  })
  await bridge.start()
  const emit = (msg: Record<string, unknown>) => handlers.get('net:message')?.({ payload: { clientId: 'c-gabi', msg } })
  emit({ type: 'join', code: ROOM.code, name: 'Gabi' })
  const gabi = bridge.players().find((p) => p.name === 'Gabi')
  if (gabi === undefined) throw new Error('Gabi deveria ter entrado')
  bridge.assignToken(gabi.playerId, GABI.id)
  const enviados = () => invoke.mock.calls.filter(([cmd]) => cmd === 'net_send').map(([, args]) => JSON.stringify(args))
  return { bridge, emit, invoke, enviados, onJogosDeMesaChange }
}

describe('hostBridge: jogos de mesa', () => {
  it('Gabi desafia o mestre; o mestre aceita pela ponte e joga um lance pela ponte', async () => {
    const { bridge, emit, invoke, enviados, onJogosDeMesaChange } = await sala()
    emit({ type: 'jogoDeMesa.desafiar', propId: 'mesa-1', jogo: 'damas', convidados: ['mestre'], reqId: 'r1' })
    const convite = bridge.jogosDeMesa()?.convites[0]
    expect(convite).toMatchObject({ propId: 'mesa-1', lugarDoMestre: 1, nomes: ['Gabi', 'Mestre'] })
    expect(onJogosDeMesaChange).toHaveBeenLastCalledWith(expect.objectContaining({ convites: [expect.objectContaining({ lugarDoMestre: 1 })] }))
    const partida = convite?.convite ?? ''

    bridge.responderConviteDeMesa(partida, true)
    await vi.waitFor(() => expect(enviados().some((e) => e.includes('jogoDeMesa.estado') && e.includes('c-gabi'))).toBe(true))
    emit({ type: 'jogoDeMesa.lance', partida, versao: 0, indice: 0 })
    expect(onJogosDeMesaChange.mock.lastCall?.[0].partidas[0]).toMatchObject({ partida, versao: 1, vez: 1, lugarDoMestre: 1, lances: [1, 2], visao: { total: 1, segredo: 'segredo do 1' } })

    invoke.mockClear()
    bridge.jogarNaMesa(partida, 1, 1)
    await vi.waitFor(() => expect(enviados().filter((e) => e.includes('jogoDeMesa.estado'))).toEqual([expect.stringContaining('"total":3')]))
    expect(bridge.jogosDeMesa()?.partidas[0]).toMatchObject({ versao: 2, vez: 0 })
  })
})
