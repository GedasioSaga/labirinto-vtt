/**
 * O MESTRE PÕE A FICHA DELA EM ALGUM LUGAR, COM A SALA ABERTA (29/12/2026): "Enviar para perto de", a passageira do veículo que ele manda
 * para outra cena e a que ele tira do veículo sentam na casa que o mapa da tela dela dá. As stores e a ponte são as de verdade; só o
 * transporte é falso. "Tirar todos" está em `tirarTodosNaTelaDela.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MapData, Pin, Prop, Token, Wall } from '../types/map'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readTextFile: vi.fn(async () => ''), writeTextFile: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false }))

const { useAdventureStore, hostWorldOf } = await import('./adventureStore')
const { useDonosDasFichasStore } = await import('./donosDasFichasStore')
const { useMapStore } = await import('./mapStore')
const { enviarParaCena, ligarSalaAoEnvio } = await import('./enviarParaCena')
const { enviarParaPerto } = await import('./enviarParaPerto')
const { createEmptyMap } = await import('../lib/mapFactory')
const { createHostBridge } = await import('../net/hostBridge')

const G = 50
type Ponto = { x: number; y: number }
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })
const ALCAPAO: Pin = { id: 'alcapao', x: 725, y: 525, kind: 'viagem', description: 'Alçapão', image: null, destino: null }
const BOTE: Prop = { id: 'bote', src: '', x: 525, y: 525, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia: 'bote' }

/** A cena aberta (o porto) e a de fundo (a vila), com a Ana na sala, dona da ficha dela. */
async function mesa(porto: Partial<MapData>, vila: Partial<MapData> = {}): Promise<{ vila: string; lugar: (id: string) => Ponto }> {
  useAdventureStore.getState().reset()
  useDonosDasFichasStore.getState().clear()
  useMapStore.getState().loadMap({ ...createEmptyMap('m-porto', 'Porto', 30, 20, G), offFloor: 'free', ...porto })
  const vilaId = useAdventureStore.getState().createScene('Vila', null)
  const portoId = useAdventureStore.getState().adventure?.scenes[0]?.id ?? ''
  useAdventureStore.getState().switchScene(portoId)
  useAdventureStore.getState().updateBackgroundScene(vilaId, (map) => ({ ...map, width: 30, height: 20, grid: G, pins: [ALCAPAO], ...vila }))

  const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
  const bridge = createHostBridge({
    invoke: async (cmd: string) => (cmd === 'net_start_room' ? { code: 'ACO123', urls: [], qrSvg: '<svg/>' } : undefined),
    listen: async (nome: string, handler: (event: { payload: unknown }) => void) => {
      ouvintes.set(nome, handler)
      return () => undefined
    },
    getMap: () => useMapStore.getState().map,
    getWorld: () => hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map),
    applyMove: () => undefined,
    applyDoor: () => undefined,
    onPlayersChange: (players) => useDonosDasFichasStore.getState().setFromPlayers(players),
    now: () => 0,
  })
  await bridge.start()
  ouvintes.get('net:message')?.({ payload: { clientId: 'c-ana', msg: { type: 'join', code: 'ACO123', name: 'Ana' } } })
  const [ana] = bridge.players()
  if (ana === undefined) throw new Error('a Ana não entrou')
  bridge.assignToken(ana.playerId, 'ana')
  ligarSalaAoEnvio(() => bridge)
  return {
    vila: vilaId,
    lugar: (id) => {
      const mundo = hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map)
      const token = [mundo.open, ...mundo.background].flatMap((cena) => cena.map.tokens).find((t) => t.id === id)
      if (token === undefined) throw new Error(`${id} sumiu`)
      return { x: token.x, y: token.y }
    },
  }
}

/** Cada ação, com `extra` na cena em que a Ana chega: a casa dela, e o lugar em volta do qual ela é procurada. */
const ACOES: Record<string, (extra: Partial<MapData>) => Promise<{ ana: Ponto; de: Ponto }>> = {
  'enviar para perto de': async (extra) => {
    const { lugar } = await mesa({ ...extra, tokens: [...(extra.tokens ?? []), ficha('ana', 125, 125), ficha('alvo', 525, 525)] })
    expect(enviarParaPerto(['ana'], 'alvo')).toBe(true)
    return { ana: lugar('ana'), de: lugar('alvo') }
  },
  'mandar para outra cena o veículo com ela a bordo': async (extra) => {
    const { vila, lugar } = await mesa({ tokens: [ficha('ana', 375, 325), ficha('carroca', 325, 325, { veiculo: { lugares: 3, passageiros: ['ana'] } })] }, extra)
    expect(enviarParaCena(['carroca'], vila)).toBe(true)
    expect(useMapStore.getState().map.tokens).toEqual([])
    return { ana: lugar('ana'), de: lugar('carroca') }
  },
  'tirar do veículo': async (extra) => {
    const { lugar } = await mesa({ props: [BOTE], ...extra, tokens: [...(extra.tokens ?? []), ficha('ana', 525, 525)] })
    expect(useMapStore.getState().virarVeiculo('bote')).toBeNull()
    const bote = useMapStore.getState().map.tokens.find((t) => t.veiculo !== undefined)
    if (bote === undefined) throw new Error('o bote deveria ter virado veículo')
    useMapStore.getState().setVehiclePassenger(bote.id, 'ana', true)
    const de = lugar('ana')
    expect(useMapStore.getState().setVehiclePassenger(bote.id, 'ana', false)).toBe(true)
    return { ana: lugar('ana'), de }
  },
}

describe('a casa em que o mestre põe a ficha dela', () => {
  afterEach(() => ligarSalaAoEnvio(() => null))

  it.each(Object.entries(ACOES))('%s: a ficha e a parede que ela não vê não mudam a casa; à vista, mudam', async (_acao, faz) => {
    const { ana: vazia, de } = await faz({})
    const meio = { x: (de.x + vazia.x) / 2, y: (de.y + vazia.y) / 2 }
    const [dx, dy] = [vazia.y - de.y, de.x - vazia.x]
    const parede: Wall = { id: 'parede', x1: meio.x - dx, y1: meio.y - dy, x2: meio.x + dx, y2: meio.y + dy, blocksLight: false, blocksMove: true, door: null }
    // A zona cobre a parede inteira: a que só passa por ela está na tela.
    const [a, b] = [{ x: Math.min(de.x, vazia.x) - 125, y: Math.min(de.y, vazia.y) - 125 }, { x: Math.max(de.x, vazia.x) + 125, y: Math.max(de.y, vazia.y) + 125 }]
    const zona = { id: 'zona', name: 'zona', revealed: false, points: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }] }
    for (const [oque, extra] of Object.entries<Partial<MapData>>({ ficha: { tokens: [ficha('guarda', vazia.x, vazia.y)] }, parede: { walls: [parede] } })) {
      expect.soft((await faz(extra)).ana, `${oque}: o controle, à vista`).not.toEqual(vazia)
      expect.soft((await faz({ ...extra, concealZones: [zona] })).ana, `${oque}: na zona oculta`).toEqual(vazia)
    }
  })
})
