/**
 * APONTAR POR CIMA DO SEGREDO (27/12/2026). Sinal, laser, traço da régua e marca passavam a cena inteira e sumiam só em
 * cima da sala secreta fechada: o vão desenhava o contorno dela na tela de quem recebia. A regra: com e sem o segredo, a
 * tela é igual. O que só quem aponta conhece (a sala em que a ficha dele está) segue sem passar.
 *
 * O mapa de quem recebe manda: a casa de teto que mora na zona oculta, a sala que a zona esconde de quem está dentro dela e o teto
 * da sala secreta não estão na tela da Bia, e nada some em cima deles. A casa à vista continua segurando.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region, Token } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'
import type { PlayerMessage } from './protocol'

const CODE = 'AB12CD'
const COFRE: Region = {
  id: 'cofre', tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cofre' }, secret: true,
  points: [{ x: 400, y: 200 }, { x: 600, y: 200 }, { x: 600, y: 400 }, { x: 400, y: 400 }],
}
const TRACO = [{ x: 200, y: 300 }, { x: 420, y: 300 }, { x: 500, y: 300 }, { x: 580, y: 300 }, { x: 700, y: 300 }]
const DENTRO = { x: 500, y: 300 }

const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: `ficha-${id}`, x, y, size: 1, image: null })
const LONGE = { x: 100, y: 100 }
const mundo = (regions: Region[], ana = LONGE, concealZones: MapData['concealZones'] = []): HostWorld => {
  const map: MapData = { ...createEmptyMap('m', 'Salao', 30, 10, 50), tokens: [ficha('ana', ana.x, ana.y), ficha('bia', 300, 100)], regions, concealZones }
  return { open: { sceneId: 's', name: 'Salao', map }, background: [] }
}

function mesa(inicio: HostWorld, visionRadius = 5000) {
  let n = 0
  let relogio = 0
  const s = createHostSession({ code: CODE, visionRadius, now: () => relogio, randomId: () => `id-${(n += 1)}` })
  const ids: Record<string, string> = {}
  for (const [cliente, nome, id] of [['c1', 'Ana', 'ana'], ['c2', 'Bia', 'bia']] as const) {
    const msg = s.handleMessage(cliente, { type: 'join', code: CODE, name: nome }, inicio).outbound[0]?.msg
    if (msg?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(msg.playerId, id)
    ids[id] = msg.playerId
  }
  s.broadcast(inicio)
  relogio += 60_000
  /** O que a Bia recebe quando a Ana faz isto. */
  const manda = (msg: PlayerMessage, agora = inicio) => s.handleMessage('c1', msg, agora).outbound.filter((o) => o.clientId === 'c2').map((o) => o.msg)
  return { s, manda, ids }
}

const GESTOS: [string, PlayerMessage][] = [
  ['sinal', { type: 'signal', ...DENTRO }],
  ['laser', { type: 'laser', points: TRACO }],
  ['traço da régua', { type: 'route.show', to: 'Bia', points: TRACO }],
  ['marca', { type: 'destination', ...DENTRO }],
]

describe('apontar por cima da sala secreta', () => {
  it.each(GESTOS)('%s: a tela da Bia é a mesma com e sem a sala que ninguém descobriu', (_nome, gesto) => {
    const recebido = mesa(mundo([COFRE])).manda(gesto)
    expect(recebido).toHaveLength(1)
    expect(recebido).toEqual(mesa(mundo([])).manda(gesto))
  })

  it.each(GESTOS)('%s: a Ana está dentro da sala, e a Bia não a conhece: o que é de dentro não passa', (_nome, gesto) => {
    const recebido = JSON.stringify(mesa(mundo([COFRE], { x: 450, y: 250 })).manda(gesto))
    for (const x of ['420', '500', '580']) expect(recebido).not.toContain(x)
  })

  it('a marca posta antes não some da tela da Bia quando a Ana descobre a sala', () => {
    const t = mesa(mundo([COFRE]))
    expect(t.manda({ type: 'destination', ...DENTRO })).toHaveLength(1)
    const depois = t.s.broadcast(mundo([COFRE], { x: 450, y: 250 })).outbound.filter((o) => o.clientId === 'c2' && o.msg.type === 'destinations')
    expect(depois).toEqual([])
  })
})

/** A casa de teto, comum ou secreta, no mesmo lugar do cofre. */
const casa = (extra: Partial<Region>): Region => ({ ...COFRE, id: 'segredo-casa', room: { shape: 'rect', name: 'segredo-casa', roof: true }, secret: undefined, ...extra })
const ZONA: MapData['concealZones'] = [{ id: 'segredo-zona', name: 'segredo-zona', revealed: false, points: [{ x: 350, y: 150 }, { x: 650, y: 150 }, { x: 650, y: 450 }, { x: 350, y: 450 }] }]
const NO_COFRE = { x: 450, y: 250 }

describe('apontar pelo mapa de quem recebe', () => {
  const lugares: [string, HostWorld, HostWorld][] = [
    ['a casa de teto na zona oculta', mundo([casa({})], LONGE, ZONA), mundo([])],
    ['a sala secreta na zona, com a Ana dentro', mundo([{ ...COFRE, id: 'segredo-cofre' }], NO_COFRE, ZONA), mundo([], NO_COFRE)],
    ['a sala secreta de teto, sem zona', mundo([casa({ secret: true })]), mundo([])],
  ]
  it.each(lugares)('%s: os quatro gestos chegam à Bia como na mesa sem nada ali', (_lugar, com, sem) => {
    for (const [nome, gesto] of GESTOS) {
      const recebido = mesa(com).manda(gesto)
      expect(recebido, nome).toHaveLength(1)
      expect(recebido, nome).toEqual(mesa(sem).manda(gesto))
      expect(JSON.stringify(recebido), nome).not.toContain('segredo')
    }
  })

  it('controle: a casa de teto à vista segura os quatro gestos', () => {
    for (const [nome, gesto] of GESTOS) {
      const recebido = JSON.stringify(mesa(mundo([casa({})])).manda(gesto))
      for (const x of ['420', '500', '580']) expect(recebido, nome).not.toContain(x)
    }
  })

  it('"Revelar planta": a tela da Bia é a mesma com e sem a casa de teto na zona', () => {
    const revelada = (w: HostWorld) => {
      const t = mesa(w, 120)
      t.s.revealPlan(t.ids.bia, w)
      return t.s.broadcast(w).outbound.filter((o) => o.clientId === 'c2').map((o) => o.msg)
    }
    const com = revelada(mundo([casa({})], LONGE, ZONA))
    expect(com.map((m) => m.type)).toContain('snapshot')
    expect(com).toEqual(revelada(mundo([])))
  })
})
