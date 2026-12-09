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
  const entra = (clientId: string, name: string, tokenId: string): string => {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, world).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, tokenId)
    return welcome.playerId
  }
  entra('c-ana', 'Ana', 't-ana')
  const bruno = entra('c-bruno', 'Bruno', 't-bruno')
  s.broadcast(world)
  const de = (clientId: string, msg: Record<string, unknown>): HostResult => s.handleMessage(clientId, msg, world)
  return { s, world, bruno, de }
}

const para = (r: HostResult, clientId: string) => r.outbound.filter((o) => o.clientId === clientId).map((o) => o.msg)

/** Ana (encostada) desafia Bruno e ele aceita: o id da partida. */
function comecar(de: ReturnType<typeof sala>['de']): string {
  const oferta = para(de('c-ana', { type: 'jogoDeMesa.abrir', propId: 'mesa-1' }), 'c-ana')[0]
  if (oferta?.type !== 'jogoDeMesa.mesa') throw new Error('a mesa devia abrir')
  const convidados = oferta.convidaveis.map((c) => c.ref)
  const convite = para(de('c-ana', { type: 'jogoDeMesa.desafiar', propId: 'mesa-1', jogo: 'damas', convidados, reqId: 'r1' }), 'c-ana')[0]
  if (convite?.type !== 'jogoDeMesa.convite') throw new Error('o desafio devia sair')
  de('c-bruno', { type: 'jogoDeMesa.responder', convite: convite.convite, aceito: true })
  return convite.convite
}

describe('jogos de mesa na sessão', () => {
  it('ficha longe → recusado "longe"; encostada → a mesa com os jogos, os colegas da cena e o mestre; cadeira → "indisponivel"', () => {
    const { de } = sala()
    const longe = { type: 'jogoDeMesa.recusado', propId: 'mesa-1', motivo: 'longe' }
    expect(para(de('c-bruno', { type: 'jogoDeMesa.abrir', propId: 'mesa-1' }), 'c-bruno')).toEqual([longe])
    expect(para(de('c-bruno', { type: 'jogoDeMesa.desafiar', propId: 'mesa-1', jogo: 'damas', convidados: ['mestre'], reqId: 'r1' }), 'c-bruno')).toEqual([longe])

    expect(para(de('c-ana', { type: 'jogoDeMesa.abrir', propId: 'mesa-1' }), 'c-ana')).toEqual([
      { type: 'jogoDeMesa.mesa', propId: 'mesa-1', jogos: [{ id: 'damas', nome: 'Damas de mentira', min: 2, max: 2 }], convidaveis: [{ ref: expect.any(String), nome: 'Bruno' }], mestre: true },
    ])
    expect(para(de('c-ana', { type: 'jogoDeMesa.abrir', propId: 'cadeira-1' }), 'c-ana')).toEqual([{ type: 'jogoDeMesa.recusado', propId: 'cadeira-1', motivo: 'indisponivel' }])
  })

  it('Dispensar quem caiu conta como desistência: no envio seguinte, Ana recebe o fim e vence', () => {
    const { s, world, bruno, de } = sala()
    const partida = comecar(de)
    s.disconnect('c-bruno')
    expect(s.dismissPlayer(bruno)).toBe(true)
    expect(para(s.broadcast(world), 'c-ana')).toContainEqual({ type: 'jogoDeMesa.fim', partida, resultado: { vencedores: [0], empate: false, motivo: 'desistência' } })
  })

  it('a mesa que sai do mapa no meio da partida encerra a partida para os dois, com o motivo', () => {
    const { s, world, de } = sala()
    const partida = comecar(de)
    const semMesa: HostWorld = { ...world, open: { ...world.open, map: { ...world.open.map, props: [] } } }
    const envio = s.broadcast(semMesa)
    const fim = { type: 'jogoDeMesa.fim', partida, motivo: 'A mesa saiu do mapa.' }
    expect(para(envio, 'c-ana')).toContainEqual(fim)
    expect(para(envio, 'c-bruno')).toContainEqual(fim)
    expect(s.jogosDeMesa().partidas).toMatchObject([{ partida, acabou: true }])
  })
})
