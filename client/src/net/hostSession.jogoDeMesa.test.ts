/**
 * JOGOS DE MESA na sessão do mestre (fatia F4 de docs/design/jogos-de-mesa/PLANO.md):
 * tocar na mesa só vale com uma ficha encostada; encostada, a mesa oferece os
 * jogos do catálogo, os colegas da cena e o mestre. Objeto que não é mesa não oferece nada.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Prop, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { motorDeMentira } from './jogoDeMesa.fixture'

const CODE = 'AB12CD'
const GRID = 40
const token = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: `ficha-${id}`, x, y, size: 1, image: null })
const MESA: Prop = { id: 'mesa-1', src: '', x: 220, y: 180, width: 60, height: 60, linkedMapPath: null, mobilia: 'mesaDeJogo' }

function sala() {
  let n = 0
  const map: MapData = {
    ...createEmptyMap('taverna', 'Taverna', 1000, 1000, GRID),
    props: [MESA, { ...MESA, id: 'cadeira-1', x: 140, mobilia: 'cadeira' }],
    tokens: [token('t-ana', 180, 200), token('t-bruno', 600, 600)],
  }
  const world: HostWorld = { open: { sceneId: 's-taverna', name: 'Taverna', map }, background: [] }
  const s = createHostSession({ code: CODE, visionRadius: 900, now: () => 0, randomId: () => `id-${(n += 1)}`, jogosDeMesa: { damas: motorDeMentira } })
  const entra = (clientId: string, name: string, tokenId: string) => {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, world).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, tokenId)
  }
  entra('c-ana', 'Ana', 't-ana')
  entra('c-bruno', 'Bruno', 't-bruno')
  s.broadcast(world)
  return (clientId: string, msg: Record<string, unknown>): HostResult => s.handleMessage(clientId, msg, world)
}

const para = (r: HostResult, clientId: string) => r.outbound.filter((o) => o.clientId === clientId).map((o) => o.msg)

describe('jogos de mesa na sessão', () => {
  it('ficha longe → recusado "longe"; encostada → a mesa com os jogos, os colegas da cena e o mestre; cadeira → "indisponivel"', () => {
    const de = sala()
    const longe = { type: 'jogoDeMesa.recusado', propId: 'mesa-1', motivo: 'longe' }
    expect(para(de('c-bruno', { type: 'jogoDeMesa.abrir', propId: 'mesa-1' }), 'c-bruno')).toEqual([longe])
    expect(para(de('c-bruno', { type: 'jogoDeMesa.desafiar', propId: 'mesa-1', jogo: 'damas', convidados: ['mestre'], reqId: 'r1' }), 'c-bruno')).toEqual([longe])

    expect(para(de('c-ana', { type: 'jogoDeMesa.abrir', propId: 'mesa-1' }), 'c-ana')).toEqual([
      { type: 'jogoDeMesa.mesa', propId: 'mesa-1', jogos: [{ id: 'damas', nome: 'Damas de mentira', min: 2, max: 2 }], convidaveis: [{ ref: expect.any(String), nome: 'Bruno' }], mestre: true },
    ])
    expect(para(de('c-ana', { type: 'jogoDeMesa.abrir', propId: 'cadeira-1' }), 'c-ana')).toEqual([{ type: 'jogoDeMesa.recusado', propId: 'cadeira-1', motivo: 'indisponivel' }])
  })
})
