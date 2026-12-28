/**
 * O FORMATO 28 DO MAPA (28/12/2026): o tempo, a luz e o volume que o mestre escolheu no pórtico voltam iguais e gravam o 28, para o
 * app de antes abrir só para leitura em vez de apagá-los. O pórtico sem escolha, ligado ou não, grava o texto de sempre.
 */
import { expect, it } from 'vitest'
import type { MapData, Prop } from '../../types/map'
import { createEmptyMap, setAparenciaDoMovel } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'
import { criarMovel, movelComOutroTipo } from '../mobilia'

const G = 64
const portico = (novos: Partial<Prop> = {}): Prop => ({ ...criarMovel('porticoDetector', { x: 200, y: 200 }, G, 'portico'), ...novos })
const mapa = (prop: Prop): MapData => ({ ...createEmptyMap('m', 'Saguão', 640, 640, G), props: [prop] })
const ida = (prop: Prop) => {
  const texto = serializeMap(mapa(prop))
  return { formato: JSON.parse(texto).versaoDoFormato, detector: deserializeMap(texto).props[0].detector, texto }
}

it('as escolhas voltam iguais e gravam o 28; sem escolha, o formato de sempre', () => {
  const escolhas = { segundos: 4.5, luz: 0.4, som: 0 }
  expect(ida(portico({ mobiliaVersao: 'ligado', detector: escolhas }))).toMatchObject({ formato: 28, detector: escolhas })
  for (const prop of [portico(), portico({ mobiliaVersao: 'ligado' })]) {
    expect(ida(prop)).toMatchObject({ formato: undefined, detector: undefined })
    expect(ida(prop).texto).not.toContain('detector"')
  }
})

it('o valor torto sai, o fora da faixa volta a ela, e o que é igual ao de fábrica não se grava', () => {
  const lido = (detector: unknown): unknown => {
    const cru = JSON.parse(serializeMap(mapa(portico())))
    cru.props[0].detector = detector
    return deserializeMap(JSON.stringify(cru)).props[0].detector
  }
  expect(lido({ segundos: 'muito', luz: null, som: 0.5, extra: 1 })).toEqual({ som: 0.5 })
  expect(lido({ segundos: 90, luz: -3, som: 7 })).toEqual({ segundos: 6, luz: 0 })
  for (const nada of ['ligado', 7, [], { segundos: 2, luz: 1, som: 1 }]) expect(lido(nada)).toBeUndefined()
})

it('a ficha muda um número de cada vez, voltar ao de fábrica tira o campo, e trocar de tipo também', () => {
  const com = (map: MapData, detector: NonNullable<Prop['detector']>): MapData => setAparenciaDoMovel(map, 'portico', { detector })
  const mudado = com(com(mapa(portico()), { segundos: 5 }), { som: 0.3 })
  expect(mudado.props[0].detector).toEqual({ segundos: 5, som: 0.3 })
  expect(com(com(mudado, { segundos: 2 }), { som: 1 }).props[0]).not.toHaveProperty('detector')
  expect(com(mudado, { som: 0.3 }), 'nada a mudar').toBe(mudado)
  expect(movelComOutroTipo(mudado.props[0], 'barril', G)).not.toHaveProperty('detector')
})
