import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deixaRastro, rastroDaFicha, rastrosDe, rastrosNovos } from '../regras/rastros'
import { useMapStore } from '../stores/mapStore'
import type { Token } from '../types/map'
import { MenuDaSelecao } from './MenuDaSelecao'

/** O pedido do dono (23/12/2026): deixar rastro só de um NPC, tirando o dos outros no clique direito, com a mesa fechada. */

let container: HTMLDivElement
let root: Root

const ficha = (id: string): Token => ({ id, characterId: null, name: id, x: 32, y: 32, size: 1, image: null, color: '#3c8cff' })
const semRastro = (): string[] => useMapStore.getState().map.tokens.filter((t) => t.semRastro === true).map((t) => t.id)
const item = (texto: string): HTMLButtonElement | undefined => [...container.querySelectorAll('button')].find((b) => b.textContent?.replace('✓', '') === texto)
const abrirORastro = (): void => act(() => container.querySelector<HTMLButtonElement>('[data-menu-rastro]')?.click())

function abrir(escolhidas: readonly string[], ligado: boolean): void {
  const mapa = { ...createEmptyMap('m', 'Mapa', 8, 8, 64), tokens: ['nav', 'tree', 'guarda'].map(ficha), rastros: { ...rastrosNovos(), ligado } }
  useMapStore.setState({ map: mapa, selection: escolhidas.map((id) => ({ kind: 'token' as const, id })) })
  act(() => root.render(<MenuDaSelecao x={0} y={0} onClose={vi.fn()} />))
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

it('tira o rastro das fichas escolhidas de uma vez, e um Ctrl+Z devolve', () => {
  abrir(['nav', 'tree'], true)
  abrirORastro()
  act(() => item('Nunca deixa')?.click())
  expect(semRastro()).toEqual(['nav', 'tree'])

  act(() => useMapStore.getState().undo())
  expect(semRastro()).toEqual([])
})

it('"Só esta deixa rastro" no NPC: ele deixa, os outros não, mesmo com a cena em "Só jogadores"', () => {
  abrir(['guarda'], true)
  expect(useMapStore.getState().map.rastros?.quem).toBe('jogadores')
  abrirORastro()
  act(() => item('Só esta deixa rastro')?.click())
  const { map } = useMapStore.getState()
  const deixa = map.tokens.filter((t) => deixaRastro(rastrosDe(map.rastros), { id: t.id, deJogador: false, rastro: rastroDaFicha(t), vida: null, caida: false })).map((t) => t.id)
  expect(deixa).toEqual(['guarda'])
  expect(map.rastros?.quem).toBe('jogadores')

  act(() => useMapStore.getState().undo())
  expect(useMapStore.getState().map.rastros?.quem).toBe('jogadores')
  expect(semRastro()).toEqual([])
})

it('com os rastros da cena desligados, "Sempre deixa" num NPC liga a cena só para ele, e um Ctrl+Z desfaz os dois', () => {
  abrir(['guarda'], false)
  abrirORastro()
  act(() => item('Sempre deixa')?.click())
  const { map } = useMapStore.getState()
  expect(map.rastros).toMatchObject({ ligado: true, quem: 'escolhidas' })
  // Nem a ficha da jogadora passa a deixar: só a escolhida.
  expect(map.tokens.filter((t) => deixaRastro(rastrosDe(map.rastros), { id: t.id, deJogador: t.id === 'nav', rastro: rastroDaFicha(t), vida: null, caida: false })).map((t) => t.id)).toEqual(['guarda'])
  expect(useMapStore.getState().map.tokens.map(rastroDaFicha)).toEqual(['cena', 'cena', 'sempre'])

  act(() => useMapStore.getState().undo())
  expect(useMapStore.getState().map.rastros?.ligado).toBe(false)
  expect(useMapStore.getState().map.tokens.map(rastroDaFicha)).toEqual(['cena', 'cena', 'cena'])
})
