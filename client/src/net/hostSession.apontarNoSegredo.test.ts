/**
 * APONTAR POR CIMA DO SEGREDO (27/12/2026). Sinal, laser, traço da régua e marca passavam a cena inteira e sumiam só em
 * cima da sala secreta fechada: o vão desenhava o contorno dela na tela de quem recebia. A regra: com e sem o segredo, a
 * tela é igual. O que só quem aponta conhece (a sala em que a ficha dele está) segue sem passar.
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
const mundo = (regions: Region[], ana = { x: 100, y: 100 }): HostWorld => {
  const map: MapData = { ...createEmptyMap('m', 'Salao', 30, 10, 50), tokens: [ficha('ana', ana.x, ana.y), ficha('bia', 300, 100)], regions }
  return { open: { sceneId: 's', name: 'Salao', map }, background: [] }
}

function mesa(inicio: HostWorld) {
  let n = 0
  let relogio = 0
  const s = createHostSession({ code: CODE, visionRadius: 5000, now: () => relogio, randomId: () => `id-${(n += 1)}` })
  for (const [cliente, nome, id] of [['c1', 'Ana', 'ana'], ['c2', 'Bia', 'bia']] as const) {
    const msg = s.handleMessage(cliente, { type: 'join', code: CODE, name: nome }, inicio).outbound[0]?.msg
    if (msg?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(msg.playerId, id)
  }
  s.broadcast(inicio)
  relogio += 60_000
  /** O que a Bia recebe quando a Ana faz isto. */
  const manda = (msg: PlayerMessage, agora = inicio) => s.handleMessage('c1', msg, agora).outbound.filter((o) => o.clientId === 'c2').map((o) => o.msg)
  return { s, manda }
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
