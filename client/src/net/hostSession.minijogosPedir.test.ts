/**
 * CARACTERIZAÇÃO (Fase 3, corte do hostSession): o pedido de minijogo pelo
 * cartão do pino (bolha, alavanca, tiro, fogo, pesca) e a recusa de quem não
 * entrou na sala, como a sessão responde hoje. Prende o comportamento antes de
 * os `handle*` dos minijogos saírem do closure de createHostSession.
 */
import { describe, expect, it } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { MINIGAME_ALAVANCA_PADRAO } from '../minigames/alavanca/tipos'
import { MINIGAME_BOLHA_PADRAO } from '../minigames/bolha/tipos'
import { MINIGAME_FOGO_PADRAO } from '../minigames/fogo/tipos'
import { MINIGAME_PESCA_PADRAO } from '../minigames/pesca/tipos'
import { MINIGAME_TIRO_PADRAO } from '../minigames/tiro/tipos'
import type { MapData, Pin, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

const CODE = 'AB12CD'
const PINO = 'pino-jogo'

const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: `ficha-${id}`, x, y, size: 1, image: null })

/** Ana encostada no pino; Bruno longe. Devolve quem manda e o resumo de cada resposta. */
function mesa(minigame: NonNullable<Pin['minigame']>) {
  let n = 0
  const map: MapData = {
    ...createEmptyMap('m-jogo', 'Jogo', 1000, 1000, 50),
    pins: [{ ...buildPin(PINO, { x: 300, y: 300 }, 'minigame'), minigame }],
    tokens: [ficha('t-ana', 300, 250), ficha('t-bruno', 100, 200)],
  }
  const world: HostWorld = { open: { sceneId: 's-jogo', name: 'Jogo', map }, background: [] }
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const entra = (clientId: string, name: string, tokenId: string): void => {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, world).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, tokenId)
  }
  entra('c-ana', 'Ana', 't-ana')
  entra('c-bruno', 'Bruno', 't-bruno')
  s.broadcast(world)
  const resumo = (r: HostResult): string[] => r.outbound.map((o) => `${o.clientId}:${o.msg.type}:${'motivo' in o.msg ? String(o.msg.motivo) : ''}${'reason' in o.msg ? String(o.msg.reason) : ''}`)
  return (clientId: string, msg: Record<string, unknown>): string[] => resumo(s.handleMessage(clientId, msg, world))
}

describe('minijogos na sessão: pedir pelo cartão do pino', () => {
  it('bolha: encostada recebe; a segunda vez fica ocupado; longe e pino errado recusam', () => {
    const de = mesa({ ...MINIGAME_BOLHA_PADRAO })
    expect([de('c-ana', { type: 'bolha.pedir', pinId: PINO }), de('c-ana', { type: 'bolha.pedir', pinId: PINO }), de('c-bruno', { type: 'bolha.pedir', pinId: PINO }), de('c-ana', { type: 'bolha.pedir', pinId: 'outro' })]).toMatchInlineSnapshot(`
      [
        [
          "c-ana:bolha.convite:",
        ],
        [
          "c-ana:bolha.recusado:ocupado",
        ],
        [
          "c-bruno:bolha.recusado:longe",
        ],
        [
          "c-ana:bolha.recusado:indisponivel",
        ],
      ]
    `)
  })

  it('alavanca: só com entrada pelo pino; mestre recusa', () => {
    const doMestre = mesa({ ...MINIGAME_ALAVANCA_PADRAO })
    const peloPino = mesa({ ...MINIGAME_ALAVANCA_PADRAO, entrada: 'pino' })
    expect([doMestre('c-ana', { type: 'alavanca.pedir', pinId: PINO }), peloPino('c-ana', { type: 'alavanca.pedir', pinId: PINO }), peloPino('c-bruno', { type: 'alavanca.pedir', pinId: PINO })]).toMatchInlineSnapshot(`
      [
        [
          "c-ana:alavanca.recusado:indisponivel",
        ],
        [
          "c-ana:alavanca.convite:",
          "c-ana:alavanca.estado:",
        ],
        [
          "c-bruno:alavanca.recusado:longe",
        ],
      ]
    `)
  })

  it('tiro: encostada recebe; longe recusa', () => {
    const de = mesa({ ...MINIGAME_TIRO_PADRAO })
    expect([de('c-ana', { type: 'tiro.pedir', pinId: PINO }), de('c-bruno', { type: 'tiro.pedir', pinId: PINO }), de('c-ana', { type: 'tiro.pedir', pinId: 'outro' })]).toMatchInlineSnapshot(`
      [
        [
          "c-ana:tiro.convite:",
          "c-ana:tiro.estado:",
        ],
        [
          "c-bruno:tiro.recusado:longe",
        ],
        [
          "c-ana:tiro.recusado:indisponivel",
        ],
      ]
    `)
  })

  it('pesca e fogo: pino de outro jogo recusa', () => {
    const pesca = mesa({ ...MINIGAME_PESCA_PADRAO })
    const fogo = mesa({ ...MINIGAME_FOGO_PADRAO, permitida: 'normal' })
    expect([pesca('c-ana', { type: 'pesca.pedir', pinId: PINO }), pesca('c-ana', { type: 'fogo.pedir', pinId: PINO }), fogo('c-ana', { type: 'pesca.pedir', pinId: PINO }), fogo('c-ana', { type: 'fogo.pedir', pinId: PINO })]).toMatchInlineSnapshot(`
      [
        [
          "c-ana:pesca.recusado:indisponivel",
        ],
        [
          "c-ana:fogo.recusado:indisponivel",
        ],
        [
          "c-ana:pesca.recusado:indisponivel",
        ],
        [
          "c-ana:fogo.convite:",
        ],
      ]
    `)
  })

  it('quem não entrou na sala ouve o erro de cada minijogo', () => {
    const de = mesa({ ...MINIGAME_BOLHA_PADRAO })
    const pedidos = ['bolha.pedir', 'alavanca.pedir', 'tiro.pedir', 'fogo.pedir', 'pesca.pedir'].map((type) => de('c-fora', { type, pinId: PINO }))
    expect(pedidos).toMatchInlineSnapshot(`
      [
        [
          "c-fora:error:not_joined",
        ],
        [
          "c-fora:error:not_joined",
        ],
        [
          "c-fora:error:not_joined",
        ],
        [
          "c-fora:error:not_joined",
        ],
        [
          "c-fora:error:not_joined",
        ],
      ]
    `)
  })
})
