import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import { LigarVisualNovo } from './LigarVisualNovo'

/** O que as frentes vão ligar em `lib/mapaNovo.ts`: aqui, só as sombras, para o teste não depender de qual já chegou. */
vi.mock('../../lib/mapaNovo', async (importOriginal) => {
  const comVisualNovo = (map: MapData): MapData => (map.sombras === undefined ? { ...map, sombras: SOMBRAS_PADRAO } : map)
  return { ...(await importOriginal<typeof import('../../lib/mapaNovo')>()), comVisualNovo, faltaVisualNovo: (map: MapData) => comVisualNovo(map) !== map }
})

let raiz: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
})

function abre(map: MapData): void {
  useMapStore.setState({ map, past: [], future: [] })
  act(() => root.render(<LigarVisualNovo />))
}

it('no mapa de antes o botão aparece; o clique liga, ele some, e o Ctrl+Z traz os dois de volta', () => {
  abre(createEmptyMap('m1', 'De antes', 10, 10, 64))
  act(() => raiz.querySelector('button')?.click())
  expect(useMapStore.getState().map.sombras).toEqual(SOMBRAS_PADRAO)
  expect(raiz.innerHTML).toBe('')
  act(() => useMapStore.getState().undo())
  expect(useMapStore.getState().map.sombras).toBeUndefined()
  expect(raiz.querySelector('button')?.textContent).toBe('Ligar o visual novo')
})

it('com o visual novo já no mapa, mesmo desligado pelo mestre, a página não ganha nada', () => {
  abre({ ...createEmptyMap('m2', 'Novo', 10, 10, 64), sombras: { ...SOMBRAS_PADRAO, ligado: false } })
  expect(raiz.innerHTML).toBe('')
})
