import { describe, expect, it } from 'vitest'
import { comIdsNovos } from './idsDaCopia'
import { cenaQueApontaParaTudo } from './idsDaCopia.fixture'
import type { MapData } from '../types/map'

/** Os ids `velho-` que os campos do mapa ainda citam, fora os da própria peça e os que quem copia já troca. */
function citados(map: MapData): string[] {
  const semOsDaPeca = {
    ...map,
    estados: map.regions.map(({ estadoDoInterior }) => estadoDoInterior),
    regions: [],
    walls: [],
    lights: [],
    drawings: [],
    props: map.props.map(({ automacao }) => automacao),
    tokens: map.tokens.map(({ vida }) => vida),
    pins: map.pins.map(({ id: _id, ...resto }) => resto),
  }
  return [...new Set(JSON.stringify(semOsDaPeca).match(/velho-\w+/g) ?? [])].sort()
}

describe('comIdsNovos', () => {
  it('troca todo campo que cita uma sala, parede, objeto, luz, ficha, desenho ou pino; id fora da tabela fica', () => {
    const cena = cenaQueApontaParaTudo()
    expect(citados(cena)).toHaveLength(10)
    const novos = (itens: readonly { id: string }[]) => new Map(itens.map(({ id }) => [id, id.replace('velho-', 'novo-')]))
    const tabelas = { region: novos(cena.regions), wall: novos(cena.walls), prop: novos(cena.props), light: novos(cena.lights), token: novos(cena.tokens), drawing: novos(cena.drawings), pin: novos(cena.pins) }

    const trocada = comIdsNovos(cena, tabelas)
    expect(citados(trocada)).toEqual([])
    // Só os ids mudaram: trocados de volta, é a mesma cena.
    expect(JSON.parse(JSON.stringify({ ...trocada, regions: [], walls: [] }).replaceAll('novo-', 'velho-'))).toEqual(JSON.parse(JSON.stringify({ ...cena, regions: [], walls: [] })))
    expect(comIdsNovos(cena, { region: new Map() })).toBe(cena)
  })
})
