import { beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import * as mapFactory from '../lib/mapFactory'
import { criarMovel } from '../lib/doMobilia/catalogo'
import type { MapData, Region, Wall } from '../types/map'

/**
 * TROCAR SEGURO na fatia (PARTE-4, I3, teste 2): a sala com móveis, "Trocar os móveis" por um Quarto, depois um
 * "Outro" e uma troca de modelo na mesma escolha; um Ctrl+Z ("Desfazer") devolve o mapa igual ao de antes, num passo só.
 */

const s = () => useMapStore.getState()
const GRADE = 64
const SALA: Region = {
  id: 'r-casa',
  tag: 'sala',
  fillColor: '#8a6a44',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Casa' },
  points: [{ x: 0, y: 0 }, { x: 6 * GRADE, y: 0 }, { x: 6 * GRADE, y: 5 * GRADE }, { x: 0, y: 5 * GRADE }],
}
// A parede de baixo com a porta no meio (casa 2 a 3).
const parede = (id: string, x1: number, x2: number, door: Wall['door']): Wall => ({ id, x1, y1: 5 * GRADE, x2, y2: 5 * GRADE, blocksLight: true, blocksMove: true, door })

describe('interior: Trocar e Desfazer', () => {
  let antes: MapData
  beforeEach(() => {
    const base = mapFactory.createEmptyMap('m', 'M', 10, 8, GRADE)
    s().loadMap({
      ...base,
      regions: [SALA],
      walls: [parede('w-1', 0, 2 * GRADE, null), parede('w-porta', 2 * GRADE, 3 * GRADE, { open: false, locked: false, kind: 'normal' }), parede('w-2', 3 * GRADE, 6 * GRADE, null)],
      props: [criarMovel('caixa', { x: GRADE / 2, y: GRADE / 2 }, GRADE, 'velha-1'), criarMovel('barril', { x: 5.5 * GRADE, y: GRADE / 2 }, GRADE, 'velha-2')],
    })
    antes = s().map
  })

  it('Trocar, Outro e troca de modelo são um passo só; o Desfazer devolve o mapa de antes', () => {
    const chave = 'interior:r-casa:1'
    const primeiro = s().mobiliarSala({ salaId: 'r-casa', modeloId: 'quarto', modo: 'trocar', vez: 1 }, chave)
    expect(primeiro?.tirados.slice().sort()).toEqual(['velha-1', 'velha-2'])
    expect(primeiro?.postos.length).toBeGreaterThan(0)
    expect(s().map.props.some((p) => p.id === 'velha-1')).toBe(false)
    const outro = s().mobiliarSala({ salaId: 'r-casa', modeloId: 'quarto', modo: 'trocar', vez: primeiro?.vez ?? 1, outro: true, tirarAntes: primeiro?.postos }, chave)
    expect(outro?.vez).not.toBe(primeiro?.vez)
    s().mobiliarSala({ salaId: 'r-casa', modeloId: 'cozinha', modo: 'trocar', vez: outro?.vez ?? 1, tirarAntes: outro?.postos }, chave)
    expect(s().past.length).toBe(1)

    s().undo()
    expect(s().map).toEqual(antes)
  })
})
