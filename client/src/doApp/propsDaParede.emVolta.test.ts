import { beforeEach, describe, expect, it } from 'vitest'
import { addDoorOnWall, createEmptyMap } from '../lib/mapFactory'
import { buildWallFromDraft } from '../lib/drawingFactory'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Wall } from '../types/map'
import { propsDaParedeNoPainel } from './propsDaParede'

/** PORTA, "Parede em volta": a cor, o tipo, a espessura e a ponta valem para a parede que a porta partiu; sem parede encostada, param. */

const mapaAtual = (): MapData => useMapStore.getState().map
const porta = (): Wall => {
  const achada = mapaAtual().walls.find((w) => w.door !== null)
  if (achada === undefined) throw new Error('o mapa do teste ficou sem porta')
  return achada
}
const estilo = () => {
  const { doorKind, doorMode, wallKind, wallThickness, wallLineStyle, wallMaterial, wallAcabamento, wallFeitio } = useMapStore.getState()
  return propsDaParedeNoPainel({ map: mapaAtual(), selectedWall: porta(), doorKind, doorMode, wallKind, wallThickness, wallLineStyle, wallMaterial, wallAcabamento, wallFeitio }).wallStyle
}

beforeEach(() => {
  const inteira = buildWallFromDraft('w', { x: 0, y: 0 }, { x: 640, y: 0 })
  const vizinha = buildWallFromDraft('outra', { x: 640, y: 0 }, { x: 640, y: 320 })
  const base: MapData = { ...createEmptyMap('m', 'Mapa', 20, 20, 64), walls: [inteira, vizinha] }
  useMapStore.setState({ map: addDoorOnWall(base, 'w', { x: 320, y: 0 }, 64, 'normal'), past: [], future: [] })
})

describe('"Parede em volta" da porta', () => {
  it('cor, tipo, espessura e ponta chegam aos dois pedaços da parede, e não à parede do lado', () => {
    estilo().cor?.onColorChange('#ff0000')
    estilo().onWallKindChange('interior')
    estilo().onThicknessChange?.('thick')
    estilo().onLineStyleChange?.('straight')
    const { walls } = mapaAtual()
    expect(walls).toHaveLength(4)
    for (const w of walls.filter((w) => w.id !== 'outra')) expect(w).toMatchObject({ color: '#ff0000', wallKind: 'interior', thickness: 'thick', lineStyle: 'straight' })
    expect(walls.find((w) => w.id === 'outra')?.color).toBeUndefined()
    useMapStore.getState().undo()
    expect(mapaAtual().walls.every((w) => w.lineStyle === undefined)).toBe(true)
  })

  it('porta solta: para, e diz por quê; com parede, vale', () => {
    expect(estilo().portaSolta).toBe(false)
    useMapStore.setState({ map: { ...mapaAtual(), walls: [porta()] } })
    expect(estilo().portaSolta).toBe(true)
    expect(estilo().onLineStyleChange).toBeUndefined()
  })
})
