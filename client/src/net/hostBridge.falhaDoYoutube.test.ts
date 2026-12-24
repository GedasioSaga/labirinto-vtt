/**
 * O VÍDEO DE UMA SALA QUE NÃO TOCA NA TELA DE ALGUÉM (23/12/2026), da mensagem do jogador ao aviso do mestre: um aviso por
 * vídeo e por jogador, por mais que a tela tente de novo; novidade outra vez só quando o vídeo tocou nela ou quando o
 * mestre trocou o som. E quem não consegue ouvir o vídeo da sala onde está passa a ouvir o da vizinha.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import { usePausaDosSonsDaMesa } from '../stores/pausaDosSonsDaMesa'
import type { MapData, Region, Token, Wall } from '../types/map'
import { createHostBridge } from './hostBridge'

const ROOM = { code: 'YT56EF', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const G = 50
const FORJA = 'forjaaaaaaa'
const TAVERNA = 'tavernaaaaa'

const sala = (id: string, x1: number, x2: number, video: string, volume: number): Region => ({
  id,
  points: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: 500 }, { x: x1, y: 500 }],
  tag: 'sala',
  fillColor: '#333333',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: id },
  som: { fonte: `youtube:${video}`, volume, alcance: 20 },
})
const parede = (id: string, y1: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1: 500, y1, x2: 500, y2, blocksLight: true, blocksMove: true, door })
const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 225, size: 1, image: null })
const naForja = (video: string): MapData => ({
  ...createEmptyMap('m-forja', 'Forja', 20, 10, G),
  floor: [{ id: 'chao', shape: { kind: 'rect', cx: 500, cy: 250, w: 1000, h: 500 }, op: 'add', modifiers: {} }],
  regions: [sala('forja', 0, 500, video, 1), sala('taverna', 500, 1000, TAVERNA, 0.6)],
  walls: [parede('w1', 0, 200), parede('porta', 200, 300, { open: true, locked: false, kind: 'normal' }), parede('w2', 300, 500)],
  tokens: [ficha('t-ana', 425), ficha('t-bia', 375)],
})

beforeEach(() => {
  vi.useFakeTimers()
  usePausaDosSonsDaMesa.setState({ cena: false, salas: false })
})
afterEach(() => {
  vi.useRealTimers()
})

it('dois jogadores sem o vídeo: um aviso para cada um em dez tentativas; o que falhou dá a vez ao da sala vizinha, só a quem ele falhou', async () => {
  useMapStore.setState({ map: naForja(FORJA) })
  const mapa = (): MapData => useMapStore.getState().map
  const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
  /** Por conexão, a fonte dos sons de sala que a rede levou por último. */
  const ouve = new Map<string, string[]>()
  const invoke = vi.fn(async (cmd: string, args?: unknown) => {
    if (cmd === 'net_start_room') return ROOM
    if (cmd !== 'net_send') return undefined
    const { clientId, msg }: { clientId: string; msg: { type: string; lista?: { som: { fonte: string } }[] } } = JSON.parse(JSON.stringify(args))
    if (msg.type === 'somPelaPorta') ouve.set(clientId, (msg.lista ?? []).map((item) => item.som.fonte))
    return undefined
  })
  const avisos: string[] = []
  const bridge = createHostBridge({
    invoke,
    listen: async (nome, handler) => {
      ouvintes.set(nome, handler)
      return () => undefined
    },
    getMap: mapa,
    getWorld: () => ({ open: { sceneId: 's-forja', name: 'Forja', map: mapa() }, background: [] }),
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    toasts: { push: (_tipo, texto) => `aviso-${avisos.push(texto)}`, dismiss: () => undefined, toasts: () => [] },
  })
  await bridge.start()
  const diz = (clientId: string, msg: unknown) => ouvintes.get('net:message')?.({ payload: { clientId, msg } })
  for (const [clientId, name, tokenId] of [['c-ana', 'Ana', 't-ana'], ['c-bia', 'Bia', 't-bia']] as const) {
    diz(clientId, { type: 'join', code: ROOM.code, name })
    const jogador = bridge.players().find((p) => p.name === name)
    if (jogador === undefined) throw new Error(`${name} deveria ter entrado`)
    bridge.assignToken(jogador.playerId, tokenId)
  }
  /** O tempo passa com as duas telas vivas (o ping de sempre): o mestre desliga quem se cala. */
  const passa = async (ms: number) => {
    for (let falta = ms; falta > 0; falta -= 5_000) {
      for (const clientId of ['c-ana', 'c-bia']) diz(clientId, { type: 'ping' })
      await vi.advanceTimersByTimeAsync(Math.min(5_000, falta))
    }
  }
  const falha = (clientId: string, video: string, motivo: string) => diz(clientId, { type: 'som.falhou', instancia: `lugar-${video}`, motivo })
  /** Quem entrou nos avisos deste vídeo desde a última leitura. */
  const avisados = (): string[] => avisos.splice(0).flatMap((frase) => /na tela de (\w+)/.exec(frase)?.[1] ?? [])
  await passa(1_100)
  expect([ouve.get('c-ana'), ouve.get('c-bia')]).toEqual([[`youtube:${FORJA}`], [`youtube:${FORJA}`]])
  avisados()

  const nosAvisos: string[] = []
  for (let vez = 0; vez < 10; vez += 1) {
    falha('c-ana', FORJA, 'nao-carregou')
    falha('c-bia', FORJA, 'nao-carregou')
    nosAvisos.push(...avisados())
    await passa(30_000)
  }
  expect(nosAvisos).toEqual(['Ana', 'Bia'])
  expect(ouve.get('c-ana'), 'enquanto falha nela, ouve a vizinha').toEqual([`youtube:${TAVERNA}`])

  // Tocou na tela da Ana: se falhar outra vez, é novidade para ela, e só para ela.
  diz('c-ana', { type: 'som.tocou', instancia: `lugar-${FORJA}` })
  await passa(1_100)
  expect([ouve.get('c-ana'), ouve.get('c-bia')]).toEqual([[`youtube:${FORJA}`], [`youtube:${TAVERNA}`]])
  falha('c-ana', FORJA, 'youtube-bloqueado')
  falha('c-bia', FORJA, 'nao-carregou')
  expect(avisados()).toEqual(['Ana'])
  await passa(600_000)
  expect(ouve.get('c-ana'), 'o que o YouTube recusou não volta sozinho').toEqual([`youtube:${TAVERNA}`])

  // O mestre troca o som e depois volta a ele: vale tentar, e vale avisar.
  useMapStore.setState({ map: naForja('outrovideo1') })
  useMapStore.setState({ map: naForja(FORJA) })
  await passa(1_100)
  expect(ouve.get('c-ana')).toEqual([`youtube:${FORJA}`])
  falha('c-ana', FORJA, 'youtube-bloqueado')
  expect(avisados()).toEqual(['Ana'])
  await bridge.stop()
})
