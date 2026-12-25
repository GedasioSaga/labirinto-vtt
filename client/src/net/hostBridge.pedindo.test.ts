import { afterEach, expect, it, vi } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { useToastStore } from '../stores/toastStore'
import type { AutomacaoDoAcionavel, MapData, Pin, Token } from '../types/map'
import { createHostBridge } from './hostBridge'

/**
 * O "PEDINDO" DO GRUPO E A ALAVANCA QUE ESPERA O MESTRE (24/12/2026). A pergunta "Deixar?" da alavanca ligada ao mundo, e a
 * da lista com "eu aprovo", mora na ponte, e não nas listas da sessão: o filtro ficava em 0 com o pedido na caixa do mestre.
 */
const ROOM = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }

const APROVA: AutomacaoDoAcionavel = {
  quem: 'aprova',
  soDePerto: true,
  deNovo: 'volta',
  travaS: 2,
  efeitos: [{ ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'O chão treme.' }],
}

afterEach(() => useToastStore.setState({ toasts: [] }))

async function mesa(ligacao: Partial<Pin>) {
  const handlers = new Map<string, (event: { payload: unknown }) => void>()
  const alavanca: Pin = { ...buildPin('alavanca-b', { x: 140, y: 100 }, 'alavanca'), ...ligacao }
  const lara: Token = { id: 'lara', characterId: null, name: 'Lara', x: 100, y: 100, size: 1, image: null }
  const map: MapData = { ...createEmptyMap('m', 'Casa das máquinas', 30, 10, 50), pins: [alavanca], tokens: [lara] }
  const bridge = createHostBridge({
    invoke: vi.fn(async (cmd: string) => (cmd === 'net_start_room' ? ROOM : undefined)),
    listen: vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
      handlers.set(name, handler)
      return vi.fn()
    }),
    getMap: () => map,
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    onPlayersChange: vi.fn(),
    now: () => 1_000_000,
    previaDoMundo: () => ({ perguntar: true, nome: 'Chave geral', mudanca: 'Energia: Ligada → Desligada', quantas: 2, lista: [], presos: [] }),
    previaDaAutomacao: () => ({ nome: 'Alavanca B', quantas: 1 }),
  })
  await bridge.start()
  const manda = (msg: unknown) => handlers.get('net:message')?.({ payload: { clientId: 'c1', msg } })
  manda({ type: 'join', code: ROOM.code, name: 'Lara' })
  const playerId = bridge.players()[0]?.playerId
  if (playerId === undefined) throw new Error('a Lara deveria ter entrado')
  bridge.assignToken(playerId, 'lara')
  const responder = (rotulo: string) => {
    const acao = useToastStore.getState().toasts.flatMap((t) => t.actions ?? []).find((a) => a.label === rotulo)
    if (acao === undefined) throw new Error(`sem o botão ${rotulo}`)
    acao.run()
  }
  return { bridge, manda, responder, pedindo: () => bridge.players()[0]?.pedindo === true }
}

it.each<[string, Partial<Pin>]>([
  ['o mundo que muda', { mudaOMundo: { estadoId: 'estado_energia', valor: 'Desligada', perguntar: true, deNovo: 'nada' } }],
  ['a lista com "eu aprovo"', { automacao: APROVA }],
])('puxou a alavanca e espera o mestre (%s): conta em "Pedindo" até a resposta', async (_nome, ligacao) => {
  const m = await mesa(ligacao)
  expect(m.pedindo()).toBe(false)
  m.manda({ type: 'pin.lever', pinId: 'alavanca-b' })
  await vi.waitFor(() => expect(m.pedindo()).toBe(true))
  m.responder('Recusar')
  expect(m.pedindo()).toBe(false)
  await m.bridge.stop()
})
