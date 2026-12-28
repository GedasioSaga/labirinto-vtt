/**
 * O PÓRTICO DETECTOR PARA A JOGADORA (28/12/2026): com o pórtico que ela já recebe vão só a versão e os três números, e a tela dela
 * decide pelas fichas que ela vê. O NPC secreto que cruza apita na tela do mestre e não muda nada na dela: nem luz, nem som, nem campo.
 */
import { expect, it } from 'vitest'
import { quemPassou } from '../regras/detectorDeMetais'
import type { MapData, Prop, Token } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { criarMovel } from './mobilia'

const G = 50
const boneco = (id: string, x: number, y: number, novos: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...novos })
const portico = (novos: Partial<Prop> = {}): Prop => ({ ...criarMovel('porticoDetector', { x: 500, y: 500 }, G, 'portico'), mobiliaVersao: 'ligado', ...novos })
const saguao = (npc: Token, prop: Prop = portico()): MapData => ({ ...createEmptyMap('m', 'Saguão', 1000, 1000, G), tokens: [boneco('ana', 500, 700), npc], props: [prop] })
const dela = (mapa: MapData): MapData => filterMapForPlayer(mapa, 'p1', { p1: ['ana'] }, 700).map

it('com o pórtico vão a versão e os números na faixa, e mais nada', () => {
  const cheio = { segundos: 4, luz: 0.5, som: 0, chave: 'segredo do mestre' }
  const [visto] = dela(saguao(boneco('rato', 100, 100), portico({ detector: cheio }))).props
  expect(visto).toMatchObject({ mobilia: 'porticoDetector', mobiliaVersao: 'ligado', detector: { segundos: 4, luz: 0.5, som: 0 } })
  expect(JSON.stringify(visto)).not.toContain('segredo')
  expect(dela(saguao(boneco('rato', 100, 100))).props[0], 'como nasce, sem o campo').not.toHaveProperty('detector')
  expect(dela(saguao(boneco('rato', 100, 100), portico({ secret: true }))).props).toEqual([])
})

it('o NPC secreto que cruza dispara com as fichas do mestre e não com as dela; à vista, dispara nas duas', () => {
  const cena = (npc: Partial<Token>): [MapData, MapData] => [saguao(boneco('rato', 500, 470, npc)), saguao(boneco('rato', 500, 530, npc))]
  const apitos = ([antes, agora]: readonly [MapData, MapData]): string[] => quemPassou(agora.props, antes.tokens, agora.tokens)
  for (const [npc, naTelaDela] of [[{ hidden: true }, []], [{}, ['portico']]] as const) {
    const [antes, agora] = cena(npc)
    expect(apitos([antes, agora]), 'mestre').toEqual(['portico'])
    expect(apitos([dela(antes), dela(agora)]), 'jogadora').toEqual(naTelaDela)
  }
  const [antes, agora] = cena({ hidden: true })
  expect(JSON.stringify(dela(agora)), 'o recorte dela é o mesmo antes e depois').toBe(JSON.stringify(dela(antes)))
})
