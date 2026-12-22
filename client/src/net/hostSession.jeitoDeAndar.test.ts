/**
 * O JEITO DE ANDAR PELA MESA (goal de 22/12/2026, item 22): a jogadora põe a própria ficha para voar porque o mestre
 * deixou, cruza o rio que barrava e volta a andar. Ficha emprestada, NPC, ficha do colega e jeito que o mestre não deixou
 * são recusados em silêncio. O colega só recebe a altura, e o que ela não vê continua sem se denunciar.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import type { Agua, MapData, Prop, Token } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'
import { hostPlayerChanges } from './playerChanges'

const G = 50
const CODIGO = 'VOAR01'
const RIO: Agua = { id: 'rio', tipo: 'lago', reto: true, cor: '#2f6f8f', barra: true, pontos: [{ x: 6 * G, y: 0 }, { x: 8 * G, y: 0 }, { x: 8 * G, y: 20 * G }, { x: 6 * G, y: 20 * G }] }
const TONEL: Prop = { id: 'tonel', src: '', x: 10.5 * G, y: 4.5 * G, width: G, height: G, linkedMapPath: null, mobilia: 'tonelDeAdega', barraPassagem: true, alturaDaSombra: 3 }

function ficha(id: string, lin: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: id, x: 4.5 * G, y: (lin + 0.5) * G, size: 1, image: null, ...extra }
}

const mapaDaMesa = (): MapData => ({
  ...createEmptyMap('m', 'Mesa', 30, 20, G),
  aguas: [RIO],
  props: [TONEL],
  movement: { terreno: {} },
  tokens: [ficha('ana', 4, { movimento: { doDono: ['voar'] } }), ficha('beto', 6), ficha('corvo', 8, { npc: true, movimento: { doDono: ['voar'] } })],
})

describe('token.jeito na mesa', () => {
  let s: HostSession
  // O relógio anda 1 s por mensagem: a troca do jeito tem intervalo mínimo (`TOKEN_JEITO_MIN_INTERVAL_MS`).
  let agora = 0
  const mapa = (): MapData => useMapStore.getState().map
  const daAna = (): Token | undefined => mapa().tokens.find((t) => t.id === 'ana')
  const manda = (clientId: string, msg: Record<string, unknown>) => {
    agora += 1000
    const r = s.handleMessage(clientId, JSON.stringify(msg), mapa())
    if (r.applyTokenEdit !== undefined) hostPlayerChanges.applyTokenEdit(r.applyTokenEdit)
    if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y)
    return r
  }
  const andar = (x: number): unknown => manda('c1', { type: 'token.move', reqId: 'r', tokenId: 'ana', x, y: 4.5 * G }).outbound[0]?.msg

  function abrir(visao: number): void {
    let n = 0
    useMapStore.getState().loadMap(mapaDaMesa())
    s = createHostSession({ code: CODIGO, visionRadius: visao, now: () => agora, randomId: () => `id-${(n += 1)}` })
    for (const [clientId, tokens] of [['c1', ['ana', 'corvo']], ['c2', ['beto']]] as const) {
      const welcome = s.handleMessage(clientId, { type: 'join', code: CODIGO, name: clientId }, mapa()).outbound.find((o) => o.msg.type === 'welcome')?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      for (const token of tokens) s.assignToken(welcome.playerId, token)
    }
    s.broadcast(mapa())
  }

  beforeEach(() => abrir(2000))

  it('ela liga o voo que o mestre deixou, cruza o rio, e volta a andar; o colega só lê a altura', () => {
    expect(andar(9.5 * G)).toMatchObject({ type: 'token.move.rejected', reason: 'agua' })

    manda('c1', { type: 'token.jeito', tokenId: 'ana', jeito: 'voar' })
    expect(daAna()?.movimento).toEqual({ jeito: 'voar', doDono: ['voar'] })
    const vista = s.broadcast(mapa()).outbound.flatMap((o) => (o.clientId === 'c2' && (o.msg.type === 'snapshot' || o.msg.type === 'delta') ? [o.msg.map.tokens.find((t) => t.id === 'ana')?.movimento] : []))
    expect(vista.at(-1)).toEqual({ altura: 1 })
    expect(andar(9.5 * G)).toMatchObject({ type: 'token.move.accepted', x: 9.5 * G })

    manda('c1', { type: 'token.jeito', tokenId: 'ana', jeito: 'andar' })
    expect(daAna()?.movimento).toEqual({ doDono: ['voar'] })
    s.broadcast(mapa())
    expect(andar(4.5 * G)).toMatchObject({ type: 'token.move.rejected', reason: 'agua' })
  })

  it('recusa o jeito que o mestre não deixou, o NPC emprestado e a ficha do colega, sem mudar nada', () => {
    const antes = mapa()
    for (const [quem, tokenId, jeito] of [['c1', 'ana', 'nadar'], ['c1', 'corvo', 'voar'], ['c1', 'beto', 'voar'], ['c2', 'ana', 'voar']] as const) {
      expect(manda(quem, { type: 'token.jeito', tokenId, jeito }).applyTokenEdit).toBeUndefined()
    }
    expect(mapa()).toBe(antes)
  })

  it('voando sobre o escuro, o móvel alto que ela não vê responde como parede', () => {
    abrir(3 * G)
    manda('c1', { type: 'token.jeito', tokenId: 'ana', jeito: 'voar' })
    s.broadcast(mapa())
    expect(andar(12.5 * G)).toMatchObject({ type: 'token.move.rejected', reason: 'wall' })
  })
})
