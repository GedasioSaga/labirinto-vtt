/**
 * O FORMATO 25 DO MAPA (28/12/2026): a época da cena e a parede de hoje do prédio voltam iguais e gravam o 25, para o app de
 * antes abrir só para leitura em vez de apagá-las. O mapa sem nenhuma das duas grava o texto de antes. E a cena que o mestre cria
 * nasce na época da cena de onde ele veio.
 */
import { afterEach, expect, it } from 'vitest'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, Region } from '../../types/map'
import type { MaterialDoPredio } from '../../types/mapa/predios'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'

const mapa = (novos: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m_centro', 'Centro', 640, 640, 64), ...novos })
const formatoGravado = (texto: string): unknown => JSON.parse(texto).versaoDoFormato
const predioDe = (material?: MaterialDoPredio): Region => ({
  id: 'predio',
  points: [{ x: 0, y: 0 }, { x: 256, y: 0 }, { x: 256, y: 256 }, { x: 0, y: 256 }],
  tag: '',
  fillColor: '#8899aa',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Prédio', predio: { andares: 1, jeito: 'casa', ...(material === undefined ? {} : { material }) } },
})

afterEach(() => {
  useAdventureStore.setState({ adventure: null, activeSceneId: null })
})

it('a época e a parede de tijolo voltam iguais e gravam o 25; sem elas, o texto de antes', () => {
  for (const novos of [{ epoca: 'moderno' }, { epoca: 'medieval' }, { regions: [predioDe('tijolo')] }, { regions: [predioDe('vidro')] }] satisfies Partial<MapData>[]) {
    const texto = serializeMap(mapa(novos))
    expect(formatoGravado(texto), JSON.stringify(novos).slice(0, 40)).toBe(25)
    expect(deserializeMap(texto)).toMatchObject(novos)
    expect(JSON.parse(serializeMap(deserializeMap(texto))), 'ler e gravar de novo dá o mesmo mapa').toEqual(JSON.parse(texto))
  }
  const semEpoca = serializeMap(mapa())
  expect(semEpoca).not.toContain('epoca')
  expect(formatoGravado(semEpoca)).toBeUndefined()
  // A parede que o app de antes já conhece continua no formato dela.
  expect(formatoGravado(serializeMap(mapa({ regions: [predioDe('pedra')] })))).toBe(formatoGravado(serializeMap(mapa({ regions: [predioDe()] }))))
})

it('a época torta sai e o mapa abre', () => {
  const torto = JSON.parse(serializeMap(mapa({ epoca: 'moderno' })))
  torto.epoca = 'futuro'
  const lido = deserializeMap(JSON.stringify(torto))
  expect(lido.name).toBe('Centro')
  expect('epoca' in lido).toBe(false)
})

it('a cena criada a partir de uma cena moderna nasce moderna; de uma sem escolha, sem escolha', () => {
  useMapStore.getState().loadMap(mapa({ epoca: 'moderno' }))
  useAdventureStore.getState().createScene('Delegacia', null)
  expect([useMapStore.getState().map.name, useMapStore.getState().map.epoca]).toEqual(['Delegacia', 'moderno'])
  useMapStore.getState().mudarEpocaDaCena(null)
  useAdventureStore.getState().createScene('Porão', null)
  expect('epoca' in useMapStore.getState().map).toBe(false)
})
