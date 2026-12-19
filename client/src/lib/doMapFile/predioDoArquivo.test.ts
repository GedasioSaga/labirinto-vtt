/**
 * PRÉDIO NO ARQUIVO (Cidade viva, A0): o prédio da sala e os efeitos da cena vão e voltam; o torto sai com aviso, e a
 * sala e o resto do mapa abrem.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'

afterEach(() => {
  vi.restoreAllMocks()
})

const sala = (id: string, room: Record<string, unknown>) => ({
  id,
  points: [{ x: 0, y: 0 }, { x: 128, y: 0 }, { x: 128, y: 128 }, { x: 0, y: 128 }],
  tag: 'sala',
  fillColor: '#3a7ad0',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: id, ...room },
})

describe('prédio no arquivo do mapa', () => {
  it('o prédio da sala e os efeitos da cena vão e voltam; a sala sem prédio volta sem a chave', () => {
    const torre = { andares: 6, jeito: 'torre', material: 'pedra', corDaParede: '#9d968a', alturaDoAndar: 'alta' }
    const efeitos = {
      altura: { ligado: true, valor: 'baixa' },
      sombra: { ligado: false, valor: 150 },
      janelas: { ligado: true, valor: 30 },
      corte: { ligado: true, valor: 400 },
      veu: { ligado: true, valor: 50 },
      figuranteAbre: { ligado: true, minS: 2, maxS: 8 },
    }
    const bruto = { ...createEmptyMap('m', 'Rua', 640, 640, 64), regions: [sala('r-torre', { roof: true, predio: torre }), sala('r-casa', { roof: true })], predios: efeitos }
    const lido = deserializeMap(JSON.stringify(bruto))
    expect(lido.regions.map((r) => r.room?.predio)).toEqual([torre, undefined])
    expect(Object.hasOwn(lido.regions[1].room ?? {}, 'predio'), 'a sala sem prédio não ganha a chave').toBe(false)
    expect(lido.predios).toEqual(efeitos)
    const salvo = serializeMap(lido)
    expect(deserializeMap(salvo)).toEqual(lido)
    expect(serializeMap(deserializeMap(salvo)), 'a segunda gravação é igual à primeira').toBe(salvo)
  })

  it('torto (andares 99, jeito inventado, efeito de tipo errado) sai com aviso; a sala e o resto do mapa ficam', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const bruto = {
      ...createEmptyMap('m', 'Rua', 640, 640, 64),
      regions: [
        sala('r-alta', { roof: true, predio: { andares: 99, jeito: 'torre' } }),
        sala('r-inventada', { roof: true, predio: { andares: 2, jeito: 'castelo' } }),
        sala('r-boa', { roof: true, predio: { andares: 2, jeito: 'sobrado', material: 'vidro', corDaParede: 'azul', alturaDoAndar: 'altissima' } }),
      ],
      predios: { sombra: 'muita', veu: { ligado: true, valor: 500 }, janelas: { ligado: false, valor: 60 } },
    }
    const lido = deserializeMap(JSON.stringify(bruto))
    expect(lido.regions.map((r) => r.room?.predio)).toEqual([undefined, undefined, { andares: 2, jeito: 'sobrado' }])
    expect(lido.regions.filter((r) => Object.hasOwn(r.room ?? {}, 'predio')).map((r) => r.id), 'o prédio torto não deixa a chave').toEqual(['r-boa'])
    expect(lido.regions.map((r) => [r.room?.name, r.room?.roof]), 'a sala fica, com o teto').toEqual([['r-alta', true], ['r-inventada', true], ['r-boa', true]])
    expect(lido.predios, 'o efeito torto sai e o valor fora do limite fica no limite').toEqual({ veu: { ligado: true, valor: 100 }, janelas: { ligado: false, valor: 60 } })
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('"predio"'))
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('"predios.sombra"'))
    // Os efeitos todos tortos: a chave nem fica no mapa.
    expect('predios' in deserializeMap(JSON.stringify({ ...bruto, predios: 'alto' }))).toBe(false)
  })
})
