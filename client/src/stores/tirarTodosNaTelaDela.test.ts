/**
 * "TIRAR TODOS" DO VEÍCULO, COM A SALA ABERTA (28/12/2026): cada jogadora sai na casa que o mapa da tela dela dá, como quando ela
 * mesma sai pela porta, e ninguém cai em cima de ninguém. As stores e a ponte são as de verdade; só o transporte é falso.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MapData, Token, Wall } from '../types/map'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readTextFile: vi.fn(async () => ''), writeTextFile: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false }))

const { useAdventureStore, hostWorldOf } = await import('./adventureStore')
const { useDonosDasFichasStore } = await import('./donosDasFichasStore')
const { useMapStore } = await import('./mapStore')
const { ligarSalaAoEnvio } = await import('./enviarParaCena')
const { createEmptyMap } = await import('../lib/mapFactory')
const { createHostBridge } = await import('../net/hostBridge')

const G = 50
const NAVIO = { x: 525, y: 525 }
type Ponto = { x: number; y: number }
const ficha = (id: string, p: Ponto, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: p.x, y: p.y, size: 1, image: null, ...extra })

/** O navio com `dentro` no convés e a Ana na sala, dona da ficha dela; o mestre toca em "Tirar todos". Onde cada uma saiu. */
async function tiraTodos(fora: Partial<MapData>, dentro: readonly Token[]): Promise<Map<string, Ponto>> {
  useAdventureStore.getState().reset()
  useDonosDasFichasStore.getState().clear()
  useMapStore.getState().loadMap({ ...createEmptyMap('m-porto', 'Porto', 30, 20, G), ...fora, tokens: [ficha('navio', NAVIO, { size: 2, veiculo: { lugares: 8 } }), ...(fora.tokens ?? [])] })
  useAdventureStore.getState().virarAventura(null)
  const conves = useAdventureStore.getState().criarMapaDeDentro('navio', 'Convés', null)
  if (conves === null) throw new Error('não criou o convés')
  useAdventureStore.getState().applyPlayerChangeToBackgroundScene(conves, (map) => ({ ...map, tokens: [...map.tokens, ...dentro] }))

  const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
  const bridge = createHostBridge({
    invoke: async (cmd: string) => (cmd === 'net_start_room' ? { code: 'TIR123', urls: [], qrSvg: '<svg/>' } : undefined),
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
  ouvintes.get('net:message')?.({ payload: { clientId: 'c-ana', msg: { type: 'join', code: 'TIR123', name: 'Ana' } } })
  const [ana] = bridge.players()
  if (ana === undefined) throw new Error('a Ana não entrou')
  bridge.assignToken(ana.playerId, 'ana')
  ligarSalaAoEnvio(() => bridge)
  expect(useAdventureStore.getState().tirarTodosDoVeiculo('navio')).toBe(dentro.length)
  await bridge.stop()
  const ids = new Set(dentro.map((t) => t.id))
  return new Map(useMapStore.getState().map.tokens.filter((t) => ids.has(t.id)).map(({ id, x, y }) => [id, { x, y }]))
}

describe('"Tirar todos" do veículo', () => {
  afterEach(() => ligarSalaAoEnvio(() => null))

  it('a parede e a ficha que ela não vê não mudam a casa em que ela sai; à vista, mudam; e quem o mestre escondeu não sai na casa dela', async () => {
    const lugar = { x: 325, y: 325 }
    const anaSai = async (fora: Partial<MapData>): Promise<Ponto> => {
      const casa = (await tiraTodos(fora, [ficha('ana', lugar)])).get('ana')
      if (casa === undefined) throw new Error('a Ana deveria sair')
      return casa
    }
    const vazia = await anaSai({})
    const porta = useMapStore.getState().map.pins.find((p) => p.presoA === 'navio')
    if (porta === undefined) throw new Error('o navio tem porta')
    const meio = { x: (porta.x + vazia.x) / 2, y: (porta.y + vazia.y) / 2 }
    const [dx, dy] = [vazia.y - porta.y, porta.x - vazia.x]
    const parede: Wall = { id: 'parede', x1: meio.x - dx, y1: meio.y - dy, x2: meio.x + dx, y2: meio.y + dy, blocksLight: false, blocksMove: true, door: null }
    const [a, b] = [{ x: vazia.x - 70, y: vazia.y - 70 }, { x: vazia.x + 70, y: vazia.y + 70 }]
    const zona = { id: 'zona', name: 'zona', revealed: false, points: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }] }
    for (const [oque, fora] of Object.entries<Partial<MapData>>({ parede: { walls: [parede] }, ficha: { tokens: [ficha('npc', vazia)] } })) {
      expect.soft(await anaSai(fora), `${oque}: o controle, à vista`).not.toEqual(vazia)
      expect.soft(await anaSai({ ...fora, concealZones: [zona] }), `${oque}: na zona oculta`).toEqual(vazia)
    }

    const doMestre = ficha('vulto', lugar, { hidden: true, playerCharacter: true })
    for (const dentro of [[doMestre, ficha('ana', lugar)], [ficha('ana', lugar), doMestre]]) {
      const casas = await tiraTodos({}, dentro)
      expect.soft(casas.get('vulto'), `quem sai antes: ${dentro[0]?.id}`).not.toEqual(casas.get('ana'))
    }
  })
})
