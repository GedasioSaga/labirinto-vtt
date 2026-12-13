/**
 * VULTO SEM DONO (0.6.39): a ficha de colega que o recorte manda sem o rosto (no escuro, longe demais para o rosto, ou
 * com outro nome posto pelo mestre) não pode vir apontada como "ficha de jogador". `partyTokens` e o `party.update`
 * (nome do jogador + ids das fichas dele) desfaziam o disfarce que o próprio recorte pôs.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Token } from '../types/map'
import { createHostSession } from './hostSession'

const CODE = 'AB12CD'
const RAIO = 700

function ficha(id: string, x: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: `ficha-${id}`, x, y: 100, size: 1, image: null, ...extra }
}

/** O que a Ana recebe do Bruno: as fichas apontadas como de colega e o que o grupo diz dele. */
function doBrunoParaAna(doBruno: Token, extra: Partial<MapData> = {}) {
  const map: MapData = { ...createEmptyMap('m', 'Mesa', 30, 10, 50), tokens: [ficha('da-ana', 100), doBruno], ...extra }
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const entra = (clientId: string, name: string, tokenId: string): void => {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, map).outbound.find((o) => o.clientId === clientId)?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, tokenId)
  }
  entra('c1', 'Ana', 'da-ana')
  entra('c2', 'Bruno', doBruno.id)
  const snap = s.broadcast(map).outbound.find((o) => o.clientId === 'c1' && o.msg.type === 'snapshot')?.msg
  if (snap?.type !== 'snapshot') throw new Error('esperava snapshot')
  const grupo = s.partyUpdates(map).outbound.find((o) => o.clientId === 'c1')?.msg
  if (grupo?.type !== 'party.update') throw new Error('esperava party.update')
  return { naTela: snap.map.tokens.some((t) => t.id === doBruno.id), partyTokens: snap.partyTokens, bruno: grupo.members.find((m) => m.name === 'Bruno') }
}

describe('a ficha de colega sem rosto não sai apontada como de jogador', () => {
  it('controle: perto e com o próprio nome, a ficha sai como de colega', () => {
    const { naTela, partyTokens, bruno } = doBrunoParaAna(ficha('do-bruno', 200))
    expect(naTela).toBe(true)
    expect(partyTokens).toEqual(['do-bruno'])
    expect(bruno?.tokenIds).toEqual(['do-bruno'])
  })

  it.each<[string, Token, Partial<MapData>]>([
    ['vulto no escuro, longe de toda luz', ficha('do-bruno', 100 + RAIO * 0.8), {}],
    ['longe demais para o rosto ("Rostos só de perto")', ficha('do-bruno', 350), { faceRangeCells: 3 }],
    ['com outro nome para os jogadores', ficha('do-bruno', 200, { publicName: 'Mercador' }), {}],
    ['sem nome para os jogadores', ficha('do-bruno', 200, { publicName: '' }), {}],
  ])('%s: chega na tela, mas nem o snapshot nem o grupo dizem de quem é', (_caso, doBruno, extra) => {
    const { naTela, partyTokens, bruno } = doBrunoParaAna(doBruno, extra)
    expect(naTela).toBe(true)
    expect(partyTokens).toEqual([])
    // Ele continua na lista do grupo, "aqui": só a ligação com a ficha sai.
    expect(bruno?.where).toBe('aqui')
    expect(bruno?.tokenIds).toBeUndefined()
  })
})
