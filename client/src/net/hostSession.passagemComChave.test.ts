import { expect, it } from 'vitest'
import { criarMovel } from '../lib/doMobilia/catalogo'
import { createEmptyMap } from '../lib/mapFactory'
import { comPassagemNoMapa } from '../regras/abreEFecha/trocar'
import type { MapData, Prop, Token } from '../types/map'
import { createHostSession } from './hostSession'

/**
 * A CELA TRANCADA E A CHAVE DA MOCHILA (ideia 8 do dono, 27/12/2026): quem tem o item com o nome da tranca abre e destranca; quem não
 * tem lê "Está trancado". A tranca escreve o nome de outro jeito que a mochila: assim se vê que ele não sai do mestre nem para quem abriu.
 */
const CASA = 50
const NA_TRANCA = 'CHAVE DO CARCEREIRO'
const CELA: Prop = { ...criarMovel('celaComGrade', { x: 300, y: 300 }, CASA, 'cela'), abreEFecha: { trancado: true, chave: NA_TRANCA, jogador: true, dano: 7 } }
const ficha = (id: string, x: number, resto: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y: 375, size: 1, image: null, ...resto })

it('a chave da mochila abre a cela trancada, quem não a tem lê "trancado", e o nome da tranca não sai do mestre', () => {
  let n = 0
  let map: MapData = { ...createEmptyMap('m', 'Prisão', 20, 20, CASA), props: [CELA], tokens: [ficha('ana', 275), ficha('bia', 325, { mochila: [{ id: 'i1', nome: 'Chave do carcereiro' }] })] }
  const fio: string[] = []
  const s = createHostSession({ code: 'PR12AB', visionRadius: 900, now: () => (n += 1000), randomId: () => `id-${(n += 1)}` })
  const mundo = () => ({ open: { sceneId: 's', name: 'Cena', map }, background: [] })
  const difunde = (): void => void s.broadcast(mundo()).outbound.forEach(({ msg }) => fio.push(JSON.stringify(msg)))
  for (const nome of ['ana', 'bia']) {
    const chegou = s.handleMessage(nome, { type: 'join', code: 'PR12AB', name: nome }, mundo()).outbound[0]?.msg
    if (chegou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(chegou.playerId, nome)
  }
  const abre = (quem: string) => {
    const { outbound, applyPassagem } = s.handleMessage(quem, { type: 'passagem.mover', propId: 'cela', abrir: true }, mundo())
    fio.push(...outbound.map(({ msg }) => JSON.stringify(msg)))
    if (applyPassagem !== undefined) map = comPassagemNoMapa(map, applyPassagem.propId, applyPassagem.abrir, applyPassagem.destranca)
    difunde()
    return { recebeu: outbound.map(({ msg }) => msg), abriu: applyPassagem?.destranca }
  }
  difunde()
  expect(fio.join()).toContain('"passagemNaTela":{"toca":true}')

  expect(abre('ana')).toEqual({ recebeu: [{ type: 'passagem.recusado', propId: 'cela', motivo: 'trancado' }], abriu: undefined })
  expect(map.props[0]).toBe(CELA)

  expect(abre('bia')).toEqual({ recebeu: [], abriu: true })
  expect(map.props[0]).toMatchObject({ mobiliaVersao: 'aberta', abreEFecha: { chave: NA_TRANCA, jogador: true } })
  expect(map.props[0].abreEFecha?.trancado, 'destrancada, como a porta').toBeUndefined()

  expect(fio.length).toBeGreaterThan(2)
  expect(fio.join()).not.toMatch(/CHAVE DO CARCEREIRO|"trancado":|"dano"|abreEFecha/)
})
