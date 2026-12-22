import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Token } from '../types/map'
import { createHostSession } from './hostSession'
import { hostPlayerChanges } from './playerChanges'

// JEITO DE ANDAR (22/12/2026, item 22): a dona troca o da PRÓPRIA ficha, só entre os que o mestre deixou (`doDono`).
// Voar passa por cima de parede e buraco: sem as duas travas, a página trocada atravessaria o mapa.

const CODIGO = 'JEITO1'

const ficha = (id: string, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: 'Herói', x: 100, y: 100, size: 1, image: null, ...extra })

/** A Ana pode nadar e voar; o Beto, nada. */
const mapa = (): MapData => ({ ...createEmptyMap('m1', 'Mesa', 40, 40, 50), tokens: [ficha('da-ana', { movimento: { doDono: ['nadar', 'voar'] } }), ficha('do-beto')] })

it('a dona troca só para o jeito que o mestre deixou, e só na ficha dela', () => {
  let n = 0
  const session = createHostSession({ code: CODIGO, visionRadius: 2000, now: () => 0, randomId: () => `id-${++n}` })
  for (const [clientId, nome, tokenId] of [['c1', 'Ana', 'da-ana'], ['c2', 'Beto', 'do-beto']] as const) {
    const welcome = session.handleMessage(clientId, JSON.stringify({ type: 'join', code: CODIGO, name: nome }), mapa()).outbound.find((o) => o.msg.type === 'welcome')
    if (welcome?.msg.type !== 'welcome') throw new Error('join não devolveu welcome')
    session.assignToken(welcome.msg.playerId, tokenId)
  }
  const pedir = (clientId: string, tokenId: string, jeito: string, altura?: number) => session.handleMessage(clientId, JSON.stringify({ type: 'token.jeito', tokenId, jeito, altura }), mapa()).applyTokenEdit

  expect(pedir('c1', 'da-ana', 'escalar'), 'o mestre não deixou escalar').toBeUndefined()
  expect(pedir('c2', 'da-ana', 'voar'), 'a ficha é da Ana').toBeUndefined()
  expect(pedir('c2', 'do-beto', 'voar'), 'nenhum jeito deixado').toBeUndefined()

  const ordem = pedir('c1', 'da-ana', 'voar', 2.5)
  expect(ordem).toEqual({ tokenId: 'da-ana', movimento: { jeito: 'voar', altura: 2.5 } })
  useMapStore.getState().loadMap(mapa())
  if (ordem === undefined) throw new Error('sem ordem para aplicar')
  hostPlayerChanges.applyTokenEdit(ordem)
  expect(useMapStore.getState().map.tokens.map((t) => t.movimento), 'o que o mestre deixou continua gravado').toEqual([{ jeito: 'voar', altura: 2.5, doDono: ['nadar', 'voar'] }, undefined])
})
