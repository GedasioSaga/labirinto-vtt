import { describe, expect, it } from 'vitest'
import { applyItemChange, carriedItemsOf } from '../lib/items'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

/**
 * TROCA COM NPC, N1 (pedido do dono de 02/12/2026: "Mestre aprova antes"; docs/design/itens-rework/PLANO.md,
 * "Troca com NPC e fim do Caderno (02/12)"). Diego, encostado na Zulmira (NPC do mestre), pede para dar a Barra
 * de Ouro a ela. O pedido vai à Caixa do mestre e NADA sai da mochila até o "Aceitar"; aceitar move; recusar
 * devolve ao jogador o motivo do mestre.
 */

const CODE = 'AB12CD'
const GRID = 40

function token(id: string, x: number, y: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, ...extra }
}

function mansao(): MapData {
  return {
    ...createEmptyMap('mapa-mansao', 'Mansão', 1000, 1000, GRID),
    tokens: [token('diego', 180, 200, { moedas: 10, mochila: [{ id: 'v-ouro', nome: 'Barra de Ouro' }] }), token('zulmira', 140, 200, { npc: true, name: 'Zulmira 2' })],
  }
}

function sequentialIds(): () => string {
  let n = 0
  return () => {
    n += 1
    return `id-${n}`
  }
}

function mesa() {
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: sequentialIds() })
  let world: HostWorld = { open: { sceneId: 'cena-mansao', name: 'Mansão', map: mansao() }, background: [] }
  const joined = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Diego' }, world).outbound[0]?.msg
  if (joined?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(joined.playerId, 'diego')
  s.broadcast(world)
  return {
    s,
    get world() {
      return world
    },
    aplicar(result: HostResult) {
      if (result.applyItems === undefined) throw new Error('esperava applyItems')
      world = { ...world, open: { ...world.open, map: applyItemChange(world.open.map, result.applyItems) } }
    },
    mochila: (id: string) => carriedItemsOf(world.open.map.tokens.find((t) => t.id === id) ?? token(id, 0, 0)).map((item) => item.nome),
  }
}

function pedirABarra(m: ReturnType<typeof mesa>): HostResult {
  return m.s.handleMessage('c1', { type: 'troca.dar', reqId: 'r1', tokenId: 'diego', vagaId: 'v-ouro', quantidade: 1, paraTokenId: 'zulmira' }, m.world)
}

describe('troca com NPC: o mestre aprova antes (N1)', () => {
  it('o pedido ao NPC vai à Caixa sem mover o item; o "Aceitar" move a Barra para a Zulmira', () => {
    const m = mesa()
    const pedido = pedirABarra(m)
    expect(pedido.respostaDaTroca?.msg).toEqual({ type: 'troca.resultado', reqId: 'r1', estado: 'aguarda', oQue: 'Barra de Ouro', quem: 'Zulmira 2' })
    expect(pedido.pedidoAoNpc).toMatchObject({ playerName: 'Diego', deNome: 'nome-diego', paraNome: 'Zulmira 2', verbo: 'dar', oQue: 'Barra de Ouro' })
    expect(pedido.applyItems).toBeUndefined()
    const requestId = pedido.pedidoAoNpc?.requestId ?? ''
    expect(m.s.isPedidoAoNpcPending(requestId)).toBe(true)

    const aceito = m.s.aprovarPedidoAoNpc(requestId, m.world)
    expect(aceito.respostaDaTroca?.msg).toMatchObject({ estado: 'aceito', oQue: 'Barra de Ouro' })
    m.aplicar(aceito)
    expect(m.mochila('diego')).toEqual([])
    expect(m.mochila('zulmira')).toEqual(['Barra de Ouro'])
    expect(m.s.isPedidoAoNpcPending(requestId)).toBe(false)
  })

  it('o "Recusar" devolve o motivo do mestre ao jogador e nada sai da mochila', () => {
    const m = mesa()
    const requestId = pedirABarra(m).pedidoAoNpc?.requestId ?? ''
    const recusa = m.s.recusarPedidoAoNpc(requestId, 'A Zulmira não confia em você.')
    expect(recusa.respostaDaTroca).toEqual({ clientId: 'c1', msg: { type: 'troca.resultado', reqId: 'r1', estado: 'recusado', motivo: 'A Zulmira não confia em você.' } })
    expect(recusa.applyItems).toBeUndefined()
    expect(m.mochila('diego')).toEqual(['Barra de Ouro'])
  })
})
