import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { selectionOfItem } from '../lib/selectionModel'
import type { MapData, Stair, Token, Wall } from '../types/map'
import { ESCADA_NO_PROPRIO_PISO_TEXT, ESCADA_SEM_DESTINO_TEXT } from './mapa/textos'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/**
 * PISOS NA MESMA CENA no editor do mestre: pôr a ficha e a escada em outro
 * piso passa pelo Ctrl+Z, e arrastar a ficha só esbarra na parede do piso dela.
 */
const parede: Wall = { id: 'parede-do-primeiro', x1: 300, y1: 0, x2: 300, y2: 800, blocksLight: true, blocksMove: true, door: null, piso: 1 }
const heroi: Token = { id: 'heroi', characterId: null, name: 'Herói', x: 200, y: 200, size: 1, image: null }
const escada: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 100, y1: 100, x2: 100, y2: 180 }], stepWidth: 40 }

function sampleMap(): MapData {
  return { ...createEmptyMap('m', 'M', 20, 20, 40), walls: [parede], tokens: [heroi], stairs: [escada] }
}

const current = (): MapData => useMapStore.getState().map
const ficha = (): Token => {
  const found = current().tokens.find((t) => t.id === 'heroi')
  if (found === undefined) throw new Error('herói sumiu')
  return found
}

beforeEach(() => {
  useMapStore.getState().loadMap(sampleMap())
})

describe('mapStore — pisos na mesma cena', () => {
  it('no térreo, a parede do 1º piso não barra o arrasto; no 1º piso, barra', () => {
    useMapStore.getState().moveToken('heroi', 500, 200)
    expect(ficha()).toMatchObject({ x: 500, y: 200 })
    useMapStore.getState().loadMap({ ...sampleMap(), tokens: [{ ...heroi, piso: 1 }] })
    useMapStore.getState().moveToken('heroi', 500, 200)
    expect(ficha()).toMatchObject({ x: 200, y: 200, piso: 1 })
  })

  it('ficha para o 2º piso: um passo de Ctrl+Z; repetir o mesmo piso não empilha passo', () => {
    useMapStore.getState().setTokenPiso('heroi', 2)
    useMapStore.getState().setTokenPiso('heroi', 2)
    expect(ficha().piso).toBe(2)
    expect(useMapStore.getState().past).toHaveLength(1)
    useMapStore.getState().undo()
    expect('piso' in ficha()).toBe(false)
  })

  it('escada: liga ao 1º piso e volta a ser enfeite', () => {
    useMapStore.getState().setStairPisos('escada', { levaAoPiso: 1 })
    expect(current().stairs[0].levaAoPiso).toBe(1)
    useMapStore.getState().setStairPisos('escada', { levaAoPiso: null })
    expect('levaAoPiso' in current().stairs[0]).toBe(false)
    expect(useMapStore.getState().past).toHaveLength(2)
  })

  it('duplicar, vendo o 1º piso, a escada que vem do térreo: a cópia também liga os dois pisos', () => {
    useMapStore.getState().setStairPisos('escada', { levaAoPiso: 1 })
    useMapStore.getState().setPisoAtivo(1)
    useMapStore.getState().setSelection(selectionOfItem({ kind: 'stair', id: 'escada' }))
    useMapStore.getState().duplicateSelected()
    expect(current().stairs.map((e) => [e.piso ?? 0, e.levaAoPiso])).toEqual([[0, 1], [0, 1]])
  })

  it('levar a escada ao piso aonde ela já leva: ela vai sem destino e o mestre é avisado; a outros pisos, a ligação fica', () => {
    useToastStore.setState({ toasts: [] })
    useMapStore.getState().setStairPisos('escada', { levaAoPiso: 1 })
    useMapStore.getState().setSelection(selectionOfItem({ kind: 'stair', id: 'escada' }))
    useMapStore.getState().moverSelecaoAoPiso(2)
    expect(current().stairs[0]).toMatchObject({ piso: 2, levaAoPiso: 1 })
    expect(useToastStore.getState().toasts).toEqual([])

    useMapStore.getState().moverSelecaoAoPiso(1)
    expect(current().stairs[0].piso).toBe(1)
    expect(current().stairs[0]).not.toHaveProperty('levaAoPiso')
    expect(useToastStore.getState().toasts.map((t) => t.text)).toEqual([ESCADA_SEM_DESTINO_TEXT])
  })

  it('a ficha da escada não aceita "Piso" e "Leva ao piso" iguais: a ligação fica como estava, com aviso, e quem digita 12 passa pelo 1 sem perder nada', () => {
    const pisos = (): (number | undefined)[] => [current().stairs[0].piso ?? 0, current().stairs[0].levaAoPiso]
    const avisos = (): string[] => useToastStore.getState().toasts.map((t) => t.text)
    useToastStore.setState({ toasts: [] })
    useMapStore.getState().setStairPisos('escada', { levaAoPiso: 1 })
    expect(avisos()).toEqual([])

    useMapStore.getState().setStairPisos('escada', { piso: 1 })
    expect(pisos()).toEqual([0, 1])
    expect(avisos()).toEqual([ESCADA_NO_PROPRIO_PISO_TEXT])
    useMapStore.getState().setStairPisos('escada', { piso: 12 })
    expect(pisos()).toEqual([12, 1])

    useMapStore.getState().setStairPisos('escada', { levaAoPiso: 12 })
    expect(pisos()).toEqual([12, 1])
    // Só as duas mudanças que valeram entram no Ctrl+Z.
    expect(useMapStore.getState().past).toHaveLength(2)
  })
})
