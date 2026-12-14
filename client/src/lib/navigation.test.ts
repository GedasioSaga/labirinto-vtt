import { describe, expect, it } from 'vitest'
import { SCREEN_PARENT, createMapScreen, parentScreen } from './navigation'
import { FEATURES } from './features'
import type { Screen } from '../types/screen'

describe('parentScreen', () => {
  it('menu é ponto fixo — voltar no topo não explode', () => {
    expect(parentScreen('menu')).toBe('menu')
  })

  it('map-type volta para menu', () => {
    expect(parentScreen('map-type')).toBe('menu')
  })

  it('new-dungeon volta para menu com as flags padrão (seletor de tipo escondido)', () => {
    expect(parentScreen('new-dungeon')).toBe('menu')
  })

  it('new-dungeon volta para map-type com otherMapTypes ligado', () => {
    expect(parentScreen('new-dungeon', { ...FEATURES, otherMapTypes: true })).toBe('map-type')
  })

  it('Criar Mapas abre o formulário direto com as flags padrão, e o seletor com a flag ligada', () => {
    expect(createMapScreen()).toBe('new-dungeon')
    expect(createMapScreen({ ...FEATURES, otherMapTypes: true })).toBe('map-type')
  })

  it('voltar no tempo volta para a lista de mapas, de onde abriu', () => {
    expect(parentScreen('voltar-no-tempo')).toBe('load-map')
  })

  it('load-map volta para menu', () => {
    expect(parentScreen('load-map')).toBe('menu')
  })

  it('options volta para menu', () => {
    expect(parentScreen('options')).toBe('menu')
  })

  it('editor volta para menu', () => {
    expect(parentScreen('editor')).toBe('menu')
  })

  it('SCREEN_PARENT cobre as 6 telas', () => {
    const screens: Screen[] = ['menu', 'map-type', 'new-dungeon', 'load-map', 'voltar-no-tempo', 'options', 'editor']
    for (const screen of screens) {
      expect(SCREEN_PARENT[screen]).toBeDefined()
    }
  })
})
