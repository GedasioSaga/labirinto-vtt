import { describe, expect, it } from 'vitest'
import { createHostSession } from './hostSession'
import { createEmptyMap } from '../lib/mapFactory'
import type { CarriedItem, MapData, Token } from '../types/map'

// INVENTÁRIO NO PAINEL (pedido do dono, 04/12/2026): arrastar o item da grade e soltar no mapa larga na CASA
// onde ele soltou, se for até 1 casa da ficha ("Onde soltar, perto"). O host confere de novo: mais longe recusa.

const CODIGO = 'SOLT01'
const GRADE = 50
const BARRA: CarriedItem = { id: 'vaga-barra', nome: 'Barra de Ouro', tipo: 'outros' }

/** A ficha da Ana no meio da casa (2, 2). */
function mapa(): MapData {
  const ana: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 2 * GRADE + GRADE / 2, y: 2 * GRADE + GRADE / 2, size: 1, image: null, mochila: [BARRA] }
  return { ...createEmptyMap('m1', 'Mesa', 12, 8, GRADE), tokens: [ana] }
}

function mesaDaAna() {
  let n = 0
  const session = createHostSession({ code: CODIGO, visionRadius: 2000, now: () => 0, randomId: () => `id-${++n}` })
  const r = session.handleMessage('c1', JSON.stringify({ type: 'join', code: CODIGO, name: 'Ana' }), mapa())
  const welcome = r.outbound.find((o) => o.msg.type === 'welcome')
  if (welcome === undefined || welcome.msg.type !== 'welcome') throw new Error('join não devolveu welcome')
  session.assignToken(welcome.msg.playerId, 'tok-ana')
  return session
}

const soltar = (col: number, row: number): string => JSON.stringify({ type: 'mochila.soltar', reqId: 'r1', tokenId: 'tok-ana', vagaId: 'vaga-barra', quantidade: 1, col, row })

describe('soltar o item arrastado numa casa do mapa', () => {
  it('na casa vizinha da ficha (na diagonal): o item sai da mochila e cai no meio daquela casa', () => {
    const r = mesaDaAna().handleMessage('c1', soltar(3, 3), mapa())
    expect(r.respostaDaMochila?.msg).toEqual({ type: 'mochila.resultado', reqId: 'r1', ok: true })
    expect(r.applyItems?.mochilas).toEqual([{ tokenId: 'tok-ana', mochila: [] }])
    expect(r.applyItems?.addProp).toMatchObject({ x: 3 * GRADE + GRADE / 2, y: 3 * GRADE + GRADE / 2, item: { nome: 'Barra de Ouro' } })
  })

  it('a 2 casas da ficha: recusa com "Solte perto da sua ficha." e nada sai da mochila', () => {
    const r = mesaDaAna().handleMessage('c1', soltar(4, 2), mapa())
    expect(r.applyItems).toBeUndefined()
    expect(r.respostaDaMochila?.msg).toMatchObject({ ok: false, motivo: 'Solte perto da sua ficha.' })
  })
})
