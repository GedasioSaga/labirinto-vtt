import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { boardVehicle } from '../../lib/vehicle'
import type { MapData, Prop } from '../../types/map'
import { objetoViraVeiculo, porQueNaoVira, veiculoViraObjeto } from './conversao'

const G = 64
function mapaCom(prop: Partial<Prop>): MapData {
  const base = createEmptyMap('m', 'Estrada', 30, 30, G)
  const mesa: Prop = { id: 'mesa', src: '', x: 300, y: 300, width: 64, height: 64, linkedMapPath: null, mobilia: 'mesa' }
  const carro: Prop = { id: 'carro', src: '', x: 640, y: 640, width: 3.5 * G, height: 1.7 * G, linkedMapPath: null, mobilia: 'carroModerno', ...prop }
  return { ...base, props: [mesa, carro, { ...mesa, id: 'mesa2' }], tokens: [{ id: 'ana', characterId: null, name: 'Ana', x: 640, y: 780, size: 1, image: null }] }
}

describe('o objeto vira veículo e volta igual', () => {
  it('sem andar: a mesma lista de objetos, campo a campo; com cor, giro e trava', () => {
    for (const extra of [{}, { rotation: 45, locked: true, playerLabel: 'Fusca', secret: true, mobiliaCor: '#aa3322' }] satisfies Partial<Prop>[]) {
      const antes = mapaCom(extra)
      const feito = objetoViraVeiculo(antes, 'carro', 'v')
      expect(feito.props.map((p) => p.id)).toEqual(['mesa', 'mesa2'])
      expect(feito.tokens[0]).toMatchObject({ id: 'v', size: 3.5, veiculo: { lugares: 4 } })
      expect(veiculoViraObjeto(feito, 'v')?.map.props).toEqual(antes.props)
      expect(veiculoViraObjeto(feito, 'v')?.map.tokens).toEqual(antes.tokens)
    }
  })

  it('o mapa grava o formato 14 só enquanto o objeto é veículo: o app de antes abre só para leitura', () => {
    const formato = (mapa: MapData): unknown => JSON.parse(serializeMap(mapa)).versaoDoFormato
    const feito = objetoViraVeiculo(mapaCom({ rotation: 45 }), 'carro', 'v')
    expect(formato(feito)).toBe(14)
    expect(deserializeMap(serializeMap(feito)).tokens.find((t) => t.id === 'v')?.corpo).toEqual(feito.tokens[0]?.corpo)
    const deVolta = veiculoViraObjeto(feito, 'v')
    expect(deVolta && formato(deVolta.map)).toBeUndefined()
  })

  it('o que só o objeto faz recusa, com o motivo, e o mapa fica como está', () => {
    const comSom = mapaCom({ empurravel: 'empurrar' })
    expect(porQueNaoVira(comSom, 'carro')).toContain('empurrar')
    expect(objetoViraVeiculo(comSom, 'carro', 'v')).toBe(comSom)
    expect(porQueNaoVira(comSom, 'mesa')).toBe('Este objeto não vira veículo.')
  })

  it('com gente a bordo, a volta deixa a pessoa a pé no mapa', () => {
    const subiu = boardVehicle(objetoViraVeiculo(mapaCom({}), 'carro', 'v'), 'v', 'ana')
    expect(subiu.ok && veiculoViraObjeto(subiu.map, 'v')?.map.tokens.map((t) => t.id)).toEqual(['ana'])
  })
})
