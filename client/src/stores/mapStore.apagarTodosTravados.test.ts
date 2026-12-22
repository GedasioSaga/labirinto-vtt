import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { SelectionSet } from '../lib/selectionModel'
import type { Carimbo } from '../types/map'
import { runClipboardShortcut } from './mapClipboard'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/**
 * APAGAR RESPEITA O CADEADO (22/12/2026, item 26): "Apagar todos os objetos" e o Delete em vários levam só os soltos.
 * Antes, o carimbo travado ia embora junto com os outros. O Ctrl+X segue a mesma regra, e o aviso dele conta só o que saiu.
 */

const carimbo = (id: string, x: number, travado = false): Carimbo => ({ id, tipo: 'pinheiro', x, y: 100, tamanho: 40, giro: 0, ...(travado ? { locked: true } : {}) })
const CINCO = [carimbo('a', 50), carimbo('b', 100, true), carimbo('c', 150), carimbo('d', 200, true), carimbo('e', 250)]

const loja = () => useMapStore.getState()
const ids = () => loja().map.carimbos?.map((c) => c.id)
const todosNoMapa = (): SelectionSet => (loja().map.carimbos ?? []).map(({ id }) => ({ kind: 'carimbo', id }))
const avisos = () => useToastStore.getState().toasts.map((aviso) => aviso.text)

beforeEach(() => {
  useToastStore.setState({ toasts: [] })
  loja().loadMap({ ...createEmptyMap('m-apagar', 'Bosque', 20, 12, 50), continente: true, carimbos: CINCO })
})

describe('apagar respeita o cadeado', () => {
  it.each([
    ['Apagar todos os objetos', ['2 objetos travados ficaram. Destrave para apagar.'], () => loja().apagarTodosOsCarimbos()],
    ['Delete em todos os escolhidos', ['2 itens travados ficaram. Destrave para apagar.'], () => { loja().setSelection(todosNoMapa()); loja().removeSelected() }],
    ['Ctrl+X em todos os escolhidos', ['2 itens travados ficaram. Destrave para apagar.', '3 itens recortados — Ctrl+V cola perto do cursor, Ctrl+Z desfaz'], () => { loja().setSelection(todosNoMapa()); runClipboardShortcut('cut', null) }],
  ])('%s: os 2 travados ficam, num passo só, e o aviso diz quantos', (_gesto, esperados, apagar) => {
    apagar()
    expect(ids()).toEqual(['b', 'd'])
    expect(loja().past).toHaveLength(1)
    // O travado não fica escolhido: um segundo Delete por engano o levaria.
    expect(loja().selection).toEqual([])
    expect(avisos()).toEqual(esperados)
    // Só travados: nada some e nenhum passo vazio entra no Ctrl+Z.
    apagar()
    expect(ids()).toEqual(['b', 'd'])
    expect(loja().past).toHaveLength(1)
    loja().undo()
    expect(ids()).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})
