import { describe, expect, it } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import type { Agua, MapData, Pin, Token } from '../types/map'
import { createHostSession, DOOR_TOGGLE_MIN_INTERVAL_MS, type HostResult } from './hostSession'

/**
 * ALAVANCA LIGADA A UMA ÁGUA na sessão do mestre (pedido de 08/12/2026). Diego,
 * encostado na válvula, puxa: a sessão manda o integrador trocar o nível da
 * água ligada, mesmo fora da vista dele, e a resposta é o mesmo "puxada" de
 * sempre, sem dizer qual água. A alavanca sem nada ligado continua "stuck".
 */

const CODE = 'AB12CD'
const DIEGO = { playerId: 'id-1', playerName: 'Diego' }
/** O canal da outra sala, atrás do muro: o id não pode sair para o jogador. */
const CANAL: Agua = { id: 'canal-9b2f', tipo: 'rio', pontos: [{ x: 800, y: 100 }, { x: 800, y: 900 }], cor: '#3b4c3c', barra: true }

function ficha(id: string, x: number, y: number): Token {
  return { id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null }
}

function alavanca(id: string, aguaLigada?: string): Pin {
  return { ...buildPin(id, { x: 200, y: 200 }, 'alavanca'), description: 'Válvula', ...(aguaLigada === undefined ? {} : { aguaLigada }) }
}

function esgoto(nivel?: 'alta'): MapData {
  return {
    ...createEmptyMap('esgoto', 'Esgoto', 1000, 1000, 40),
    walls: [{ id: 'muro', x1: 500, y1: 0, x2: 500, y2: 1000, blocksLight: true, blocksMove: true, door: null }],
    aguas: [nivel === undefined ? CANAL : { ...CANAL, nivel }],
    pins: [alavanca('valvula', 'canal-9b2f'), { ...alavanca('solta'), x: 160, y: 240 }],
    tokens: [ficha('diego', 180, 200)],
  }
}

function puxar(map: MapData, pinId: string): HostResult {
  let clock = 0
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => clock, randomId: () => `id-${(n += 1)}` })
  const joined = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Diego' }, map).outbound[0]?.msg
  if (joined?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(joined.playerId, 'diego')
  s.broadcast(map)
  clock += DOOR_TOGGLE_MIN_INTERVAL_MS
  return s.handleMessage('c1', { type: 'pin.lever', pinId }, map)
}

describe('puxar a alavanca ligada a uma água', () => {
  it('a água baixa sobe e a alta baixa, fora da vista; a resposta é a de sempre e não diz qual água', () => {
    const subir = puxar(esgoto(), 'valvula')
    expect(subir.applyNivelDaAgua).toEqual({ aguaId: 'canal-9b2f', nivel: 'alta', ...DIEGO })
    expect(subir.outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.lever.answer', answer: 'pulled' } }])
    expect(JSON.stringify(subir.outbound)).not.toContain('canal-9b2f')
    expect(subir.applyDoor).toBeUndefined()
    expect(puxar(esgoto('alta'), 'valvula').applyNivelDaAgua).toEqual({ aguaId: 'canal-9b2f', nivel: 'baixa', ...DIEGO })
  })

  it('sem nada ligado (ou com a água apagada), a resposta continua stuck e nada muda', () => {
    const solta = puxar(esgoto(), 'solta')
    expect(solta.applyNivelDaAgua).toBeUndefined()
    expect(solta.outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.lever.rejected', reason: 'stuck' } }])
    const semAgua = puxar({ ...esgoto(), aguas: [] }, 'valvula')
    expect(semAgua.applyNivelDaAgua).toBeUndefined()
    expect(semAgua.outbound[0]?.msg).toEqual({ type: 'pin.lever.rejected', reason: 'stuck' })
  })
})
