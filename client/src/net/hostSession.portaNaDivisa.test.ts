import { describe, expect, it } from 'vitest'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { addDoorOnWall, addRoom, createEmptyMap, revealSecretPassage, setWallDoor, tirarPorta } from '../lib/mapFactory'
import type { DoorState, MapData, Token } from '../types/map'
import { createHostSession } from './hostSession'
import type { HostMessage } from './protocol'

/**
 * A PORTA ENTRE DUAS SALAS COLADAS (24/12/2026): cada sala tem a sua parede em x = 512, e a porta corta só a da Adega.
 * Pela rede: aberta, a jogadora vê e passa; fechada e trancada, não; e o segredo (a porta secreta, a sala secreta do
 * outro lado) não perde um pedaço de parede que o conte.
 */
const CODE = 'DIV001'
const GABI = { x: 448, y: 160 }

const ficha = (id: string, name: string, x: number, y: number): Token => ({ id, characterId: null, name, x, y, size: 1, image: null })

function mesa(porta: Partial<DoorState> | null, leste: { secret?: boolean } = {}): { map: MapData; portaId: string } {
  const adega = buildRoomFromDraft('r-adega', ['a0', 'a1', 'a2', 'a3'], { x: 0, y: 0 }, { x: 512, y: 320 }, undefined, undefined, 'Adega')
  const forja = buildRoomFromDraft('r-forja', ['f0', 'f1', 'f2', 'f3'], { x: 512, y: 0 }, { x: 1024, y: 320 }, undefined, undefined, 'Forja')
  const base = addRoom(addRoom(createEmptyMap('map_divisa', 'Porto', 40, 20, 64), adega.region, adega.walls), { ...forja.region, ...leste }, forja.walls)
  const comPorta = addDoorOnWall({ ...base, tokens: [ficha('gabi', 'Gabi', GABI.x, GABI.y), ficha('bigorna', 'Bigorna rachada', 640, 160)] }, 'a1', { x: 512, y: 160 }, 32, 'normal')
  const portaId = comPorta.walls.find((w) => w.door !== null)?.id ?? ''
  const map = porta === null ? tirarPorta(comPorta, portaId) : setWallDoor(comPorta, portaId, { open: false, locked: false, kind: 'normal', ...porta })
  return { map, portaId }
}

function sentar(map: MapData) {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const first = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Gabi' }, map).outbound[0]?.msg
  if (first?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(first.playerId, 'gabi')
  return s
}

type Snapshot = Extract<HostMessage, { type: 'snapshot' }>
function tela(s: ReturnType<typeof sentar>, map: MapData): Snapshot {
  const snap = s.broadcast(map).outbound.find((m) => m.clientId === 'c1' && m.msg.type === 'snapshot')?.msg
  if (snap?.type !== 'snapshot') throw new Error('esperava snapshot para a Gabi')
  return snap
}

/** Alguma parede sem porta do pacote cobre a altura da porta? */
const paredeNaPorta = (snap: Snapshot): boolean =>
  snap.map.walls.some((w) => w.door === null && Math.abs(w.x1 - 512) < 1 && Math.abs(w.x2 - 512) < 1 && Math.min(w.y1, w.y2) < 160 && Math.max(w.y1, w.y2) > 160)
const passa = (s: ReturnType<typeof sentar>, map: MapData): boolean =>
  s.handleMessage('c1', { type: 'token.move', reqId: 'm1', tokenId: 'gabi', x: 608, y: 160 }, map).applyMove !== undefined

describe('a porta entre duas salas coladas, pela rede', () => {
  it('aberta mostra e deixa passar; fechada, trancada e tirada seguram; a secreta e a sala secreta não perdem parede', () => {
    const resultado = (porta: Partial<DoorState> | null, leste?: { secret?: boolean }) => {
      const { map, portaId } = mesa(porta, leste)
      const s = sentar(map)
      const snap = tela(s, map)
      const texto = JSON.stringify(snap)
      return { ve: texto.includes('Bigorna rachada'), paredeNaPorta: paredeNaPorta(snap), porta: texto.includes(portaId), passa: passa(s, map) }
    }
    expect(resultado({ open: true }), 'aberta').toEqual({ ve: true, paredeNaPorta: false, porta: true, passa: true })
    expect(resultado({ open: false }), 'fechada').toEqual({ ve: false, paredeNaPorta: false, porta: true, passa: false })
    expect(resultado({ locked: true }), 'trancada').toEqual({ ve: false, paredeNaPorta: false, porta: true, passa: false })
    expect(resultado(null), 'tirada').toMatchObject({ ve: false, paredeNaPorta: true, passa: false })
    expect(resultado({ open: true, secret: true }), 'secreta').toEqual({ ve: false, paredeNaPorta: true, porta: false, passa: false })
    // A sala do outro lado é secreta: a parede dela fica de pé atrás da porta aberta, e nada de lá sai.
    expect(resultado({ open: true }, { secret: true }), 'sala secreta').toMatchObject({ ve: false, paredeNaPorta: true })

    // O pacote da secreta não tem ponta de parede no lugar da porta (144 e 176): nenhuma emenda a conta. Revelada, abre.
    const { map, portaId } = mesa({ open: false, secret: true })
    const s = sentar(map)
    const pontas = tela(s, map).map.walls.flatMap((w) => (Math.abs(w.x1 - 512) < 1 && Math.abs(w.x2 - 512) < 1 ? [w.y1, w.y2] : []))
    expect(pontas.filter((y) => y > 100 && y < 200)).toEqual([])
    const revelada = setWallDoor(revealSecretPassage(map, portaId), portaId, { open: true, locked: false, kind: 'normal' })
    expect(paredeNaPorta(tela(s, revelada))).toBe(false)
    expect(passa(s, revelada)).toBe(true)

    // A memória: ela viu a porta aberta e foi para longe. A parede lembrada continua com o vão, e não volta a tapar.
    const longe = { ...revelada, tokens: revelada.tokens.map((t) => (t.id === 'gabi' ? { ...t, x: 2400, y: 1150 } : t)) }
    expect(paredeNaPorta(tela(s, longe))).toBe(false)
  })
})
