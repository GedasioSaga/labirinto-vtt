/**
 * A COPA QUE ESCONDE QUEM ESTÁ EMBAIXO (22/12/2026, item 20; `coberturas.copa.esconde`): com a chave ligada, a ficha do
 * mestre debaixo de copa fechada não vai no recorte da jogadora (nem o nome, nem o lugar, nem a tocha presa nela), e
 * volta quando a copa abre para ela. As fichas do grupo e a TV da mesa seguem como eram.
 */
import { expect, it } from 'vitest'
import type { MapData, Token } from '../types/map'
import type { CoberturasDoMapa } from '../types/mapa/coberturas'
import { criarToquesNaTela } from '../player/vista/toquesNaTela'
import { filterMapForGroup, filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { pointInPolygonInclusive } from './roomNesting'

const CASA = 50
const RAIO = 12 * CASA
const DONAS = { ana: ['ficha-ana'], bia: ['ficha-bia'] }
const RUA = { x: 3, y: 10 }
/** Debaixo da mesma copa que o Lobo, a duas casas dele. */
const DEBAIXO = { x: 9, y: 10 }

const ficha = (id: string, name: string, casa: { x: number; y: number }): Token => ({ id, characterId: null, name, x: casa.x * CASA, y: casa.y * CASA, size: 1, image: null })

/** Uma copa vista de cima, de 6 casas, com o Lobo no meio, a Bia num canto e um baú; a Ana, onde o caso pede. */
function mapa(ana: { x: number; y: number }, copa: NonNullable<CoberturasDoMapa['copa']>, lobo = { x: 11, y: 10 }): MapData {
  return {
    ...createEmptyMap('m', 'M', 1000, 1000, CASA),
    offFloor: 'free',
    carimbos: [{ id: 'copa', tipo: 'copa-redonda', x: 11 * CASA, y: 10 * CASA, tamanho: 6 * CASA, giro: 0 }],
    props: [{ id: 'bau', src: '', x: 11 * CASA, y: 11 * CASA, width: 40, height: 30, linkedMapPath: null, mobilia: 'bau', conteudo: { itens: [], moedas: 12, armadilha: null } }],
    lights: [{ id: 'tocha', x: lobo.x * CASA, y: lobo.y * CASA, radius: 100, color: '#ffcc88', intensity: 1, attachedTokenId: 'ficha-lobo' }],
    tokens: [ficha('ficha-ana', 'Ana', ana), ficha('ficha-bia', 'Bia', { x: 11, y: 8.5 }), ficha('ficha-lobo', 'Lobo cinzento', lobo)],
    coberturas: { copa },
  }
}

const SO_COBRE = { ligada: true, forca: 100, clareira: 3 }
const ESCONDE = { ...SO_COBRE, esconde: true }

const daAna = (map: MapData) => filterMapForPlayer(map, 'ana', DONAS, RAIO).map
const fichasDe = (map: MapData) => map.tokens.map((t) => t.id).sort()

it('de fora, o Lobo debaixo da copa não vai no fio; a colega e a TV da mesa seguem; debaixo da copa, ele volta', () => {
  const escondido = daAna(mapa(RUA, ESCONDE))
  expect(fichasDe(escondido), 'a Bia é do grupo e fica').toEqual(['ficha-ana', 'ficha-bia'])
  for (const segredo of ['ficha-lobo', 'Lobo cinzento', 'tocha']) expect(JSON.stringify(escondido), segredo).not.toContain(segredo)

  const tudo = ['ficha-ana', 'ficha-bia', 'ficha-lobo']
  expect(fichasDe(daAna(mapa(RUA, SO_COBRE))), 'com a chave desligada, como antes').toEqual(tudo)
  expect(fichasDe(daAna(mapa(DEBAIXO, ESCONDE))), 'a copa abriu para ela').toEqual(tudo)
  expect(fichasDe(daAna(mapa(RUA, ESCONDE, { x: 8.2, y: 10 }))), 'meio corpo fora da folhagem aparece').toEqual(tudo)
  expect(fichasDe(daAna({ ...mapa(RUA, ESCONDE), hiddenLayers: ['terreno'] })), 'a copa que não chega a ela não esconde ninguém').toEqual(tudo)
  expect(fichasDe(filterMapForGroup(mapa(RUA, ESCONDE), [{ tokenIds: ['ficha-ana', 'ficha-bia'], visionRadius: RAIO }]).map), 'a TV da mesa').toEqual(tudo)

  // Na cena escura, com a Ana vendo a 3 casas: a roda de claro da tocha do Lobo diria onde ele está.
  const claroNoLobo = (map: MapData) =>
    filterMapForPlayer({ ...map, dark: true }, 'ana', DONAS, 3 * CASA).vision.some((anel) => pointInPolygonInclusive({ x: 11 * CASA, y: 10 * CASA }, anel))
  expect(claroNoLobo(mapa(RUA, SO_COBRE)), 'a tocha do Lobo clareia').toBe(true)
  expect(claroNoLobo(mapa(RUA, ESCONDE)), 'debaixo da copa fechada, a tocha não entrega o lugar').toBe(false)
})

it('o toque dela não acha o baú debaixo da copa fechada, com a chave ligada ou não, e acha quando ela abre ou com as copas desligadas', () => {
  const tocar = (ana: { x: number; y: number }, copa: NonNullable<CoberturasDoMapa['copa']>) => {
    const vista = filterMapForPlayer(mapa(ana, copa), 'ana', DONAS, RAIO)
    const scene = { world: { toLocal: (p: { x: number; y: number }) => p }, camera: { scale: 1 } }
    const ctx = { latestRef: { current: { map: vista.map, vision: vista.vision, ownTokens: ['ficha-ana'], onObjetoAbrir: () => {} } }, sceneRef: { current: scene } }
    const { objetoAbrivelAtScreen } = criarToquesNaTela(ctx as unknown as Parameters<typeof criarToquesNaTela>[0]) // `as`: só o que a busca do toque lê; a cena de verdade pede Pixi.
    return objetoAbrivelAtScreen(scene as unknown as Parameters<typeof objetoAbrivelAtScreen>[0], 11 * CASA, 11 * CASA) // `as`: idem.
  }
  // A chave só decide sobre as fichas: o baú está debaixo da folhagem nos dois casos, e tocá-lo dali diria que ele existe.
  for (const copa of [SO_COBRE, ESCONDE]) {
    expect(tocar(RUA, copa)).toBeNull()
    expect(tocar(DEBAIXO, copa)).toBe('bau')
  }
  expect(tocar(RUA, { ...SO_COBRE, ligada: false }), 'sem copas, a árvore fica no chão e o baú à vista').toBe('bau')
})
