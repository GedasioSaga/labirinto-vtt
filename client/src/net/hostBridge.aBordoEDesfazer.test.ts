/**
 * QUEM VAI JUNTO, NA CASA CERTA (28/12/2026), pela ponte e com a travessia de verdade (`travessiaDaFicha`, `hopVehicleSeated`). A
 * passageira que atravessa a bordo senta pelo mapa que a tela dela tem; no "Desfazer" do diário, cada ficha da jogadora volta ao
 * ponto exato de onde saiu, também a que foi de carona. O Ctrl+Z do mestre está em `stores/enviarParaCena.test.ts`.
 */
import { describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { strictlyInside } from '../lib/nevoa/salaSecreta'
import { travessiaDaFicha } from '../lib/travessiaDaFicha'
import type { TravelLogEntry } from '../lib/travelLog'
import type { MapData, Pin, RegionPoint, Token, Wall } from '../types/map'
import { createHostBridge } from './hostBridge'
import type { HostWorld } from './hostSession'
import { createPlayerChanges } from './playerChanges'

const ROOM = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const G = 50
type Ponto = { x: number; y: number }

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })
const pino = (id: string, x: number, y: number, sceneId: string, pinId: string): Pin => ({ id, x, y, kind: 'viagem', description: id, image: null, passagem: 'livre', destino: { sceneId, pinId } })
const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]

/** A estrada aberta e a vila de fundo, guardadas de verdade: cada mudança da ponte entra no mapa. */
async function mesa(estrada: Partial<MapData>, vila: Partial<MapData>, donas: Record<string, string[]>) {
  const cenas = new Map<string, MapData>([
    ['estrada', { ...createEmptyMap('m-estrada', 'Estrada', 60, 14, G), ...estrada }],
    ['vila', { ...createEmptyMap('m-vila', 'Vila', 40, 14, G), ...vila }],
  ])
  const mapa = (sceneId: string): MapData => {
    const map = cenas.get(sceneId)
    if (map === undefined) throw new Error(`sem a cena ${sceneId}`)
    return map
  }
  const world = (): HostWorld => ({ open: { sceneId: 'estrada', name: 'Estrada', map: mapa('estrada') }, background: [{ sceneId: 'vila', name: 'Vila', map: mapa('vila') }] })
  const { applyMove, applyVehicleHop } = createPlayerChanges({
    aplicar: (sceneId = 'estrada', muda) => {
      cenas.set(sceneId, muda(mapa(sceneId)))
    },
    cenaComMarca: () => null,
    salvarPersonagem: () => undefined,
    salvarPersonagens: () => true,
  })
  let diario: TravelLogEntry[] = []
  let relogio = 0
  const handlers = new Map<string, (event: { payload: unknown }) => void>()
  /** As trocas de cena que cada uma recebeu. */
  const trocasDeCena: string[] = []
  const bridge = createHostBridge({
    invoke: vi.fn(async (cmd: string, args?: unknown) => {
      if (cmd === 'net_start_room') return ROOM
      if (cmd !== 'net_send' || typeof args !== 'object' || args === null || !('clientId' in args) || !('msg' in args)) return undefined
      const { clientId, msg } = args
      if (typeof msg === 'object' && msg !== null && 'type' in msg && msg.type === 'scene.changed') trocasDeCena.push(String(clientId))
      return undefined
    }),
    listen: vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
      handlers.set(name, handler)
      return vi.fn()
    }),
    getMap: () => mapa('estrada'),
    getWorld: world,
    applyMove,
    applyVehicleHop,
    applyDoor: vi.fn(),
    applyTransfer: ({ fromSceneId, toSceneId, ...pedido }) => {
      const passou = travessiaDaFicha({ map: mapa(fromSceneId), past: [], future: [] }, { map: mapa(toSceneId), past: [], future: [] }, pedido, (id) => `${id}-novo`)
      if (passou === null) return false
      cenas.set(fromSceneId, passou.origem.map).set(toSceneId, passou.destino.map)
      return true
    },
    onPlayersChange: vi.fn(),
    onTravelLogChange: (log) => {
      diario = log
    },
    now: () => (relogio += 60_000),
  })
  await bridge.start()
  const pede = (nome: string, msg: unknown) => handlers.get('net:message')?.({ payload: { clientId: `c-${nome}`, msg } })
  const playerId = (nome: string): string => {
    const player = bridge.players().find((p) => p.name === nome)
    if (player === undefined) throw new Error(`${nome} deveria ter entrado`)
    return player.playerId
  }
  for (const [nome, fichas] of Object.entries(donas)) {
    pede(nome, { type: 'join', code: ROOM.code, name: nome })
    for (const id of fichas) bridge.assignToken(playerId(nome), id)
  }
  /** O mestre mexe numa ficha da cena. */
  const muda = (sceneId: string, id: string, troca: Partial<Token>): void => {
    cenas.set(sceneId, { ...mapa(sceneId), tokens: mapa(sceneId).tokens.map((t) => (t.id === id ? { ...t, ...troca } : t)) })
  }
  return { bridge, pede, playerId, muda, trocasDeCena, diario: () => diario, token: (sceneId: string, id: string) => mapa(sceneId).tokens.find((t) => t.id === id) }
}

describe('a casa de quem vai junto', () => {
  it.each(['vila', 'estrada'])('a passageira senta pela tela dela na chegada (cena %s): a parede e a ficha da zona oculta não mudam a casa, a sala secreta não a recebe; à vista, mudam', async (destino) => {
    /** O Beto dirige a carroça com a Ana dentro; ele a leva pelo poço, para a outra cena ou para outro ponto desta. */
    const chega = async (extra: Partial<MapData>, parada: readonly Token[] = []): Promise<Ponto> => {
      const saida = pino('saida', destino === 'vila' ? 1025 : 2025, 375, 'estrada', 'poco')
      const naEstrada: Partial<MapData> = {
        tokens: [ficha('carroca', 325, 325, { veiculo: { lugares: 3, passageiros: ['beto', 'ana'] } }), ficha('beto', 275, 325), ficha('ana', 375, 325), ...(destino === 'vila' ? [] : parada)],
        pins: [pino('poco', 325, 375, destino, 'saida'), ...(destino === 'vila' ? [] : [saida])],
      }
      const m = await mesa(destino === 'vila' ? naEstrada : { ...naEstrada, ...extra }, destino === 'vila' ? { pins: [saida], tokens: [...parada], ...extra } : {}, { Beto: ['beto'], Ana: ['ana'] })
      m.pede('Beto', { type: 'pin.travel.request', pinId: 'poco' })
      const [ana, carroca] = [m.token(destino, 'ana'), m.token(destino, 'carroca')]
      if (ana === undefined || carroca === undefined || carroca.x < 900) throw new Error('a carroça deveria ter atravessado com a Ana')
      casco = { x: carroca.x, y: carroca.y }
      return { x: ana.x, y: ana.y }
    }
    let casco: Ponto = { x: 0, y: 0 }
    const vazia = await chega({})
    // Uma parede atravessada entre a carroça e a casa da Ana.
    const meio = { x: (casco.x + vazia.x) / 2, y: (casco.y + vazia.y) / 2 }
    const [dx, dy] = [(vazia.y - casco.y) * 0.8, (casco.x - vazia.x) * 0.8]
    const parede: Wall = { id: 'parede-meio', x1: meio.x - dx, y1: meio.y - dy, x2: meio.x + dx, y2: meio.y + dy, blocksLight: true, blocksMove: true, door: null }
    const zona = { id: 'segredo-zona', name: 'segredo', revealed: false, points: caixa(meio.x - 60, meio.y - 60, meio.x + 60, meio.y + 60) }
    expect(await chega({ walls: [parede] }), 'o controle').not.toEqual(vazia)
    expect(await chega({ walls: [parede], concealZones: [zona] })).toEqual(vazia)
    const guarda = ficha('guarda', vazia.x, vazia.y)
    expect(await chega({}, [guarda]), 'o controle, com a ficha').not.toEqual(vazia)
    expect(await chega({ concealZones: [zona] }, [guarda])).toEqual(vazia)
    const sala = caixa(vazia.x - 20, vazia.y - 25, vazia.x + 25, vazia.y + 25)
    const naSala = await chega({ regions: [{ id: 'segredo-sala', points: sala, tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, secret: true }] })
    expect(strictlyInside(sala, naSala), 'dentro da sala secreta').toBe(false)
  })

  it('"Desfazer" do diário: as fichas da jogadora voltam ao ponto, ao piso e ao tamanho exatos de antes, a que foi de carona (também a que estava em cima dela) e a que foi noutra viagem', async () => {
    const antes = { ana: { x: 312, y: 331, piso: 0, size: 1 }, coruja: { x: 268, y: 389, piso: 0, size: 0.5 }, gato: { x: 316, y: 325, piso: 0, size: 0.5 }, falcao: { x: 358, y: 297, piso: 1, size: 0.5 } }
    const m = await mesa(
      { tokens: [ficha('ana', 312, 331), ficha('coruja', 268, 389, { size: 0.5 }), ficha('gato', 316, 325, { size: 0.5 }), ficha('falcao', 358, 297, { piso: 1, size: 0.5 })], pins: [pino('poco', 325, 375, 'vila', 'saida')] },
      { pins: [pino('saida', 1025, 375, 'estrada', 'poco')] },
      { Ana: ['ana', 'coruja', 'gato', 'falcao'] },
    )
    expect(m.bridge.sendPlayer(m.playerId('Ana'), 'vila', 'saida')).toBe(true)
    expect([m.token('vila', 'coruja'), m.token('estrada', 'falcao')], 'a coruja foi de carona; o falcão, noutro andar, ficou').not.toContain(undefined)
    expect(m.bridge.sendPlayer(m.playerId('Ana'), 'vila', 'saida', undefined, 'falcao')).toBe(true)
    expect(m.diario().map((linha) => linha.tokenId)).toEqual(['falcao', 'ana'])
    expect(m.bridge.undoTravel(m.diario()[0].id)).toBe(true)
    const lugar = (id: string) => {
      const token = m.token('estrada', id)
      return token === undefined ? null : { x: token.x, y: token.y, piso: token.piso ?? 0, size: token.size }
    }
    expect({ ana: lugar('ana'), coruja: lugar('coruja'), gato: lugar('gato'), falcao: lugar('falcao') }).toEqual(antes)
    expect(m.diario()).toEqual([])
  })

  it('"Desfazer" traz de volta quem ela levava e não é de ninguém, ao ponto exato e ainda preso a ela, ou ao lado de quem parou ali; quem o mestre soltou lá fica lá', async () => {
    /** A viagem e a volta, com a Bia já no lugar do ferido (`parada`), ou longe dele. */
    const desfeita = async (parada: Partial<Token> = {}) => {
      const m = await mesa(
        {
          tokens: [
            ficha('ana', 312, 331),
            ficha('coruja', 268, 389, { size: 0.5 }),
            ficha('ferido', 361, 340, { levadoPor: 'ana', size: 0.75 }),
            ficha('vulto', 300, 280, { levadoPor: 'ana', hidden: true }),
            ficha('cabra', 350, 290, { levadoPor: 'ana' }),
            ficha('bia', 900, 340),
          ],
          pins: [pino('poco', 325, 375, 'vila', 'saida')],
        },
        { pins: [pino('saida', 1025, 375, 'estrada', 'poco')] },
        { Ana: ['ana', 'coruja'], Bia: ['bia'] },
      )
      expect(m.bridge.sendPlayer(m.playerId('Ana'), 'vila', 'saida')).toBe(true)
      m.muda('vila', 'cabra', { levadoPor: null })
      m.muda('estrada', 'bia', parada)
      expect(m.bridge.undoTravel(m.diario()[0].id)).toBe(true)
      const lugar = (id: string) => {
        const token = m.token('estrada', id)
        return token === undefined ? null : { x: token.x, y: token.y, piso: token.piso ?? 0, size: token.size, levadoPor: token.levadoPor ?? null }
      }
      return { m, lugar }
    }
    const { m, lugar } = await desfeita()
    expect({ ana: lugar('ana'), ferido: lugar('ferido'), vulto: lugar('vulto'), cabra: lugar('cabra') }).toEqual({
      ana: { x: 312, y: 331, piso: 0, size: 1, levadoPor: null },
      ferido: { x: 361, y: 340, piso: 0, size: 0.75, levadoPor: 'ana' },
      vulto: { x: 300, y: 280, piso: 0, size: 1, levadoPor: 'ana' },
      cabra: null,
    })
    expect(m.token('vila', 'cabra')).toBeDefined()
    expect(m.token('vila', 'ferido')).toBeUndefined()
    // A Bia parou no lugar dele: ele volta ao lado, sem empilhar. Quem está fora da tela da Ana não muda a casa.
    const aoLado = (await desfeita({ x: 361, y: 340 })).lugar('ferido')
    if (aoLado === null) throw new Error('o ferido deveria ter voltado')
    expect(aoLado).toMatchObject({ piso: 0, size: 0.75, levadoPor: 'ana' })
    expect(Math.hypot(aoLado.x - 361, aoLado.y - 340), 'longe da Bia').toBeGreaterThan(0.75 * G)
    expect((await desfeita({ x: 361, y: 340, hidden: true })).lugar('ferido')).toEqual(lugar('ferido'))
  })

  it('"Desfazer" traz de volta a ficha de outra jogadora que ela levava, ao ponto exato ou ao lado de quem a dona vê ali; a dona vai junto, menos se deixou outra ficha lá', async () => {
    /** A Ana leva a Bia; `parada`, uma ficha do mestre no lugar de onde a Bia saiu; `outra`, a segunda ficha da Bia na vila. */
    const desfeita = async ({ parada, outra = false }: { parada?: Partial<Token>; outra?: boolean } = {}) => {
      const m = await mesa(
        {
          tokens: [ficha('ana', 312, 331), ficha('bia', 361, 340, { levadoPor: 'ana', size: 0.75 }), ficha('guarda', 900, 340)],
          pins: [pino('poco', 325, 375, 'vila', 'saida')],
        },
        { tokens: outra ? [ficha('lobo', 300, 300)] : [], pins: [pino('saida', 1025, 375, 'estrada', 'poco')] },
        { Ana: ['ana'], Bia: outra ? ['bia', 'lobo'] : ['bia'] },
      )
      expect(m.bridge.sendPlayer(m.playerId('Ana'), 'vila', 'saida')).toBe(true)
      if (parada !== undefined) m.muda('estrada', 'guarda', { x: 361, y: 340, ...parada })
      m.trocasDeCena.length = 0
      expect(m.bridge.undoTravel(m.diario()[0].id)).toBe(true)
      const bia = m.token('estrada', 'bia')
      return { bia: bia === undefined ? null : { x: bia.x, y: bia.y, size: bia.size, levadoPor: bia.levadoPor }, foram: m.trocasDeCena }
    }
    const deAntes = { x: 361, y: 340, size: 0.75, levadoPor: 'ana' }
    expect(await desfeita()).toEqual({ bia: deAntes, foram: ['c-Ana', 'c-Bia'] })
    expect((await desfeita({ parada: { hidden: true } })).bia, 'a que a tela dela não mostra não a desvia').toEqual(deAntes)
    const aoLado = (await desfeita({ parada: {} })).bia
    expect(aoLado, 'à vista, ela senta ao lado').toMatchObject({ size: 0.75, levadoPor: 'ana' })
    expect(aoLado).not.toEqual(deAntes)
    expect(await desfeita({ outra: true })).toEqual({ bia: deAntes, foram: ['c-Ana'] })
  })
})
