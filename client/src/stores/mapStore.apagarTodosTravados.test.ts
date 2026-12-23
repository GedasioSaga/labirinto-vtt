import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import type { SelectionSet } from '../lib/selectionModel'
import type { Carimbo, Prop } from '../types/map'
import { runClipboardShortcut } from './mapClipboard'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/**
 * APAGAR RESPEITA O CADEADO (22/12/2026, item 26): "Apagar todos os objetos" e o Delete em vários levam só os soltos.
 * Antes, o carimbo travado ia embora junto com os outros. O Ctrl+X segue a mesma regra, e o aviso dele conta só o que saiu.
 * O travado em cima de um móvel solto também fica (23/12/2026): a mesa saía e levava o prato travado sem dizer.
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

  it.each([
    ['Delete', () => loja().removeSelected()],
    ['Ctrl+X', () => { runClipboardShortcut('cut', null) }],
  ])('%s na mesa solta: o prato travado em cima dela fica, conta uma vez no aviso e o vaso solto vai junto', (gesto, apagar) => {
    const mesa = criarMovel('mesa', { x: 200, y: 200 }, 50, 'mesa')
    const banco = criarMovel('cadeira', { x: 400, y: 200 }, 50, 'banco')
    const prato = { ...criarMovel('pratos', { x: 180, y: 200 }, 50, 'prato'), locked: true }
    const vaso: Prop = { ...criarMovel('vaso', { x: 220, y: 200 }, 50, 'vaso'), width: 18, height: 18, emCima: true }
    for (const escolhidos of [['mesa'], ['mesa', 'banco'], ['mesa', 'prato']]) {
      useToastStore.setState({ toasts: [] })
      loja().loadMap({ ...createEmptyMap('m-mesa', 'Copa', 20, 12, 50), props: [mesa, banco, prato, vaso] })
      const aberto = loja().map
      loja().setSelection(escolhidos.map((id) => ({ kind: 'prop', id })))
      apagar()
      const sairam = new Set([...escolhidos.filter((id) => id !== 'prato'), 'vaso'])
      expect(loja().map.props.map((p) => p.id)).toEqual(aberto.props.map((p) => p.id).filter((id) => !sairam.has(id)))
      expect(loja().map.props.find((p) => p.id === 'prato')).toEqual(prato)
      expect(avisos()[0]).toBe('1 item travado ficou. Destrave para apagar.')
      expect(avisos().filter((aviso) => aviso.includes('travado'))).toHaveLength(1)
      // O recorte não leva o que ficou: colado, o prato sairia em dobro.
      if (gesto === 'Ctrl+X') expect(loja().clipboard?.items.map((item) => item.id).sort()).toEqual([...sairam].sort())
      expect(loja().past).toHaveLength(1)
      loja().undo()
      expect(loja().map).toEqual(aberto)
    }
  })
})
