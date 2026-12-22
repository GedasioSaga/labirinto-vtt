/**
 * O TELHADO DE QUEM ESTÁ DENTRO (22/12/2026, item 20): a marca `tetoAberto`, com o modelo e a cor, só para a jogadora
 * que entrou e já viu a casa por fora. Quem está na rua segue com o teto fechado e nada de dentro, e o mapa sem
 * `coberturas` manda às duas o mesmo que mandava antes.
 */
import { expect, it } from 'vitest'
import type { MapData, Region, Wall } from '../types/map'
import { createExploration, markRings } from './exploration'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

const RAIO = 700
const DONAS = { ana: ['ficha-ana'], bia: ['ficha-bia'] }
const RUA = { x: 250, y: 600 }
const QUARTO_DA_ANA = { x: 175, y: 250 }

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, porta = false): Wall => ({
  id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: porta ? { open: false, locked: false, kind: 'normal' } : null,
})

/** A casa de 300 por 300 com uma parede no meio: a Ana fica no quarto da esquerda e o baú, no da direita. */
function mapa(ana: { x: number; y: number }, coberturas?: MapData['coberturas']): MapData {
  const casa: Region = {
    id: 'casa',
    points: [{ x: 100, y: 100 }, { x: 400, y: 100 }, { x: 400, y: 400 }, { x: 100, y: 400 }],
    tag: '', fillColor: '#123123', fillPattern: 'solid', data: {},
    room: { shape: 'rect', name: 'Casa', roof: true, modeloDoTeto: 'madeira', corDoTeto: '#4d5f4f' },
  }
  const ficha = (id: string, p: { x: number; y: number }) => ({ id, characterId: null, name: id, x: p.x, y: p.y, size: 1, image: null })
  return {
    ...createEmptyMap('m', 'M', 1000, 1000, 50),
    regions: [casa],
    walls: [
      parede('n', 100, 100, 400, 100), parede('l', 400, 100, 400, 400), parede('s', 400, 400, 100, 400), parede('o', 100, 400, 100, 100),
      parede('meio', 250, 100, 250, 400, true),
    ],
    props: [{ id: 'bau', kind: 'chest', name: 'Baú', x: 325, y: 250, width: 40, height: 40, rotation: 0, data: {} }],
    tokens: [ficha('ficha-ana', ana), ficha('ficha-bia', RUA)],
    ...(coberturas === undefined ? {} : { coberturas }),
  }
}

const LIGADO: MapData['coberturas'] = { telhado: { ligado: true, forca: 100 } }

/** O que a Ana já viu quando chega de fora: a rua e as paredes da casa. */
function vistoDaRua(map: MapData) {
  const explorado = createExploration(map)
  markRings(explorado, filterMapForPlayer({ ...map, tokens: map.tokens.map((t) => ({ ...t, ...RUA })) }, 'ana', DONAS, RAIO).vision)
  return explorado
}

const casaDe = (map: MapData) => map.regions.find((r) => r.id === 'casa')?.room

it('quem entrou leva a marca com o modelo e a cor; quem ficou na rua segue com o teto fechado e nada de dentro', () => {
  const map = mapa(QUARTO_DA_ANA, LIGADO)
  const ana = filterMapForPlayer(map, 'ana', DONAS, RAIO, vistoDaRua(map))
  expect(casaDe(ana.map)).toMatchObject({ tetoAberto: true, modeloDoTeto: 'madeira', corDoTeto: '#4d5f4f' })
  expect(casaDe(ana.map)?.roof, 'para ela o teto está aberto').toBeUndefined()
  expect(ana.map.props, 'a marca não traz o que ela não vê').toEqual([])

  const bia = filterMapForPlayer(map, 'bia', DONAS, RAIO, vistoDaRua(map))
  expect(casaDe(bia.map)?.roof).toBe(true)
  expect(casaDe(bia.map)).not.toHaveProperty('tetoAberto')
  expect(bia.map.props).toEqual([])
  expect(bia.map.tokens.map((t) => t.id), 'a Ana está debaixo do telhado').toEqual(['ficha-bia'])
})

it('sem ter visto a casa por fora, ou sem o campo no mapa, nada muda no que cada uma recebe', () => {
  const nasceuDentro = filterMapForPlayer(mapa(QUARTO_DA_ANA, LIGADO), 'ana', DONAS, RAIO)
  expect(casaDe(nasceuDentro.map), 'o desenho do prédio não conta o tamanho dele').not.toHaveProperty('tetoAberto')
  expect(casaDe(nasceuDentro.map)).not.toHaveProperty('corDoTeto')

  const antigo = mapa(QUARTO_DA_ANA)
  for (const quem of ['ana', 'bia']) {
    const semCampo = JSON.stringify(filterMapForPlayer(antigo, quem, DONAS, RAIO, vistoDaRua(antigo)).map)
    const { coberturas: _so, ...desligado } = filterMapForPlayer(mapa(QUARTO_DA_ANA, { telhado: { ligado: false, forca: 100 } }), quem, DONAS, RAIO, vistoDaRua(antigo)).map
    expect(semCampo, quem).not.toContain('tetoAberto')
    expect(JSON.stringify(desligado), `${quem}: desligado = o mapa antigo`).toBe(semCampo)
  }
})
