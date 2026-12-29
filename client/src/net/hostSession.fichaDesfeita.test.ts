/** E10: a ficha dada a um jogador e desfeita com Ctrl+Z não pode deixar o id dela no cartão dele. */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'

const CODE = 'AB12CD'
const FICHA: Token = { id: 'tok-nova', characterId: null, name: 'Brasa', x: 125, y: 125, size: 1, image: null }
const cena = (tokens: Token[]): MapData => ({ ...createEmptyMap('mapa', 'Vila', 20, 20, 50), tokens })

describe('ficha dada e desfeita', () => {
  it.each([
    ['no mapa solto', null],
    ['na aventura', 'cena-vila'],
  ])('%s: o jogador volta a esperar, sem código no lugar do nome, e o refazer devolve a ficha a ele', (_onde, sceneId) => {
    const mundo = (tokens: Token[]): HostWorld => ({ open: { sceneId, name: 'Vila', map: cena(tokens) }, background: [] })
    const sessao = createHostSession({ code: CODE, visionRadius: 300, now: () => 0, randomId: () => 'id-1' })
    const [boasVindas] = sessao.handleMessage('c1', { type: 'join', code: CODE, name: 'Carla' }, mundo([FICHA])).outbound
    if (boasVindas?.msg.type !== 'welcome') throw new Error('esperava welcome')
    sessao.assignToken(boasVindas.msg.playerId, FICHA.id)
    const doCartao = (tokens: Token[]) => sessao.listPlayers(mundo(tokens)).map(({ status, tokenIds }) => ({ status, tokenIds }))

    expect(doCartao([FICHA])).toEqual([{ status: 'playing', tokenIds: [FICHA.id] }])
    expect(doCartao([])).toEqual([{ status: 'waiting', tokenIds: [] }])
    expect(doCartao([FICHA])).toEqual([{ status: 'playing', tokenIds: [FICHA.id] }])
  })
})
