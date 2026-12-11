/**
 * CARACTERIZAÇÃO (Fase 3, corte do hostSession): como a sessão responde hoje
 * ao `documento.*` e ao `puzzle.*` do jogador nos casos sem conteúdo (quem não
 * entrou, papel ou desafio que não existe, a lista sem a ficha, o toque
 * repetido no mesmo instante). Prende o comportamento antes de os tratadores
 * de objeto, puzzle e documento saírem do closure de createHostSession.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

const CODE = 'AB12CD'

const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: `ficha-${id}`, x, y, size: 1, image: null })

function mesa() {
  let n = 0
  let agora = 1000
  const map: MapData = { ...createEmptyMap('m-sala', 'Sala', 1000, 1000, 50), tokens: [ficha('t-ana', 300, 250)] }
  const world: HostWorld = { open: { sceneId: 's-sala', name: 'Sala', map }, background: [] }
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const welcome = s.handleMessage('c-ana', { type: 'join', code: CODE, name: 'Ana' }, world).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 't-ana')
  s.broadcast(world)
  const resumo = (r: HostResult): string[] =>
    r.outbound.map((o) => {
      const m: Record<string, unknown> = { ...o.msg }
      return `${o.clientId}:${String(m.type)}:${String(m.motivo ?? m.reason ?? '')}` + (r.applyDocumento === undefined ? '' : ':aplica')
    })
  return {
    de: (clientId: string, msg: Record<string, unknown>): string[] => resumo(s.handleMessage(clientId, msg, world)),
    passar: (ms: number): void => {
      agora += ms
    },
  }
}

describe('documento e puzzle na sessão: os casos sem conteúdo', () => {
  it('documento: fora da sala, lista sem ficha, papel que não existe e o toque repetido', () => {
    const { de, passar } = mesa()
    const respostas = [
      de('c-fora', { type: 'documento.lido', docId: 'doc-1' }),
      de('c-ana', { type: 'documento.lido', docId: 'doc-1' }),
      de('c-ana', { type: 'documento.ler', docId: 'doc-1', daLista: true }),
      de('c-ana', { type: 'documento.ler', noMapaId: 'papel-1' }),
      de('c-ana', { type: 'documento.ler', noMapaId: 'papel-1' }),
    ]
    passar(300)
    respostas.push(de('c-ana', { type: 'documento.ler', noMapaId: 'papel-1', tokenId: 't-ana' }))
    expect(respostas).toMatchInlineSnapshot(`
      [
        [
          "c-fora:error:not_joined",
        ],
        [],
        [
          "c-ana:documento.recusado:nao_tem",
        ],
        [
          "c-ana:documento.recusado:indisponivel",
        ],
        [],
        [
          "c-ana:documento.recusado:indisponivel",
        ],
      ]
    `)
  })

  it('puzzle: fora da sala e desafio que não existe', () => {
    const { de } = mesa()
    expect([
      de('c-fora', { type: 'puzzle.entrar', desafioId: 'd-1' }),
      de('c-ana', { type: 'puzzle.entrar', desafioId: 'd-1' }),
      de('c-ana', { type: 'puzzle.sair', desafioId: 'd-1' }),
    ]).toMatchInlineSnapshot(`
      [
        [
          "c-fora:error:not_joined",
        ],
        [
          "c-ana:puzzle.recusado:indisponivel",
        ],
        [],
      ]
    `)
  })
})
