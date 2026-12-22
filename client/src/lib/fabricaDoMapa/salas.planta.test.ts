import { describe, expect, it } from 'vitest'
import type { MapData, Prop, Wall } from '../../types/map'
import { buildRoomFromDraft } from '../drawingFactory'
import { EMPTY_AREA_SELECTION, moveAreaSelection } from '../areaSelection'
import { addRoom, createEmptyMap, moveRegion, removeRegion, rotateRegion } from '../mapFactory'
import { comSelecaoNoPiso, pisoDe } from '../pisos'

/**
 * A CASA LEVA A PLANTA (parte 5, P0b, `docs/planos/cidade-viva/PARTE-5-PLANTA.md`): mover, girar e apagar a casa levam
 * as paredes e os móveis com `planta.casa` da subárvore que estão dentro do contorno dela, inteiros. O móvel posto à
 * mão e o marcado que o mestre arrastou para fora da casa ficam onde estão, como hoje.
 */

const MARCA = { casa: 'casa', assinatura: 'a1' }

/** A divisória que a planta pôs no meio da casa 0..640 (grade de 64). */
const DIVISORIA: Wall = { id: 'div', x1: 320, y1: 0, x2: 320, y2: 640, blocksLight: true, blocksMove: true, door: null, planta: MARCA }

function movel(id: string, x: number, y: number, extra: Partial<Prop> = {}): Prop {
  return { id, src: 'x.png', x, y, width: 64, height: 64, linkedMapPath: null, ...extra }
}

/** A casa com a planta (divisória e cama), o móvel posto à mão e um móvel marcado que o mestre levou para fora. */
function casaComPlanta(): MapData {
  const casa = buildRoomFromDraft('casa', ['c0', 'c1', 'c2', 'c3'], { x: 0, y: 0 }, { x: 640, y: 640 })
  const map = addRoom(createEmptyMap('m', 'M', 30, 20, 64), casa.region, [...casa.walls, DIVISORIA])
  return {
    ...map,
    props: [
      movel('cama', 160, 160, { planta: { casa: 'casa' }, rotation: 180 }),
      movel('mesa', 480, 160, { planta: { casa: 'casa' }, rotation: 270 }),
      movel('aMao', 480, 480),
      movel('foraDaCasa', 900, 100, { planta: { casa: 'casa' } }),
    ],
  }
}

const parede = (map: MapData, id: string): Wall | undefined => map.walls.find((w) => w.id === id)
const objeto = (map: MapData, id: string): Prop | undefined => map.props.find((p) => p.id === id)

describe('a casa leva a planta (P0b)', () => {
  it('mover leva a divisória e os móveis da planta, inteiros, uma vez só, também pela seleção em área; o móvel à mão e o marcado fora da casa ficam', () => {
    const antes = casaComPlanta()
    const movido = moveRegion(antes, 'casa', 64, 128)
    expect(parede(movido, 'div')).toMatchObject({ x1: 384, y1: 128, x2: 384, y2: 768, planta: MARCA })
    expect(objeto(movido, 'cama')).toMatchObject({ x: 224, y: 288, rotation: 180 })
    expect(objeto(movido, 'aMao')).toEqual(objeto(antes, 'aMao'))
    expect(objeto(movido, 'foraDaCasa')).toEqual(objeto(antes, 'foraDaCasa'))

    // O laço pega a casa, as paredes e os móveis: a casa leva a planta, e a seleção não a move de novo.
    const tudo = { ...EMPTY_AREA_SELECTION, regions: ['casa'], walls: ['c0', 'c1', 'c2', 'c3', 'div'], props: ['cama', 'mesa', 'aMao'] }
    const peloLaco = moveAreaSelection(antes, tudo, 64, 128)
    expect(parede(peloLaco, 'div')).toEqual(parede(movido, 'div'))
    expect(objeto(peloLaco, 'cama')).toEqual(objeto(movido, 'cama'))
    expect(objeto(peloLaco, 'mesa')).toEqual(objeto(movido, 'mesa'))
    expect(objeto(peloLaco, 'aMao')).toMatchObject({ x: 544, y: 608 })
  })

  it('"Levar ao piso" sobe a casa com a divisória e os móveis da planta; o móvel à mão, o marcado fora dela e o que já estava em outro piso ficam', () => {
    const base = casaComPlanta()
    const antes = { ...base, props: [...base.props, movel('noOutroPiso', 160, 480, { planta: { casa: 'casa' }, piso: 2 })] }
    const levado = comSelecaoNoPiso(antes, [{ kind: 'region', id: 'casa' }], 1)
    expect(levado.walls.map((w) => [w.id, pisoDe(w)])).toEqual([['c0', 1], ['c1', 1], ['c2', 1], ['c3', 1], ['div', 1]])
    expect(levado.props.map((p) => [p.id, pisoDe(p)])).toEqual([['cama', 1], ['mesa', 1], ['aMao', 0], ['foraDaCasa', 0], ['noOutroPiso', 2]])
    // Escolher a casa junto com uma parede dela leva a mesma planta.
    expect(comSelecaoNoPiso(antes, [{ kind: 'wall', id: 'c0' }], 1).props).toEqual(levado.props)
    // O móvel que o mestre pôs em outro piso é de lá: apagar a casa não o leva.
    expect(removeRegion(antes, 'casa').props.map((p) => p.id)).toEqual(['aMao', 'foraDaCasa', 'noOutroPiso'])
  })

  it('girar 90° leva as peças da planta em volta do pivô da casa e soma o giro do móvel, de 0° a 360°', () => {
    const antes = casaComPlanta()
    const girado = rotateRegion(antes, 'casa', 90)
    // Pivô (320, 320), sentido do relógio na tela: (x, y) vai para (640 - y, x).
    expect(parede(girado, 'div')).toMatchObject({ x1: 640, y1: 320, x2: 0, y2: 320, planta: MARCA })
    expect(objeto(girado, 'cama')).toMatchObject({ x: 480, y: 160, rotation: 270 })
    const mesa = objeto(girado, 'mesa')
    expect(mesa).toMatchObject({ x: 480, y: 480 })
    expect(mesa !== undefined && 'rotation' in mesa).toBe(false)
    expect(objeto(girado, 'aMao')).toEqual(objeto(antes, 'aMao'))
    expect(objeto(girado, 'foraDaCasa')).toEqual(objeto(antes, 'foraDaCasa'))
  })

  it('apagar a casa tira a divisória e os móveis da planta; o móvel à mão, o marcado fora dela e a planta de outra casa ficam', () => {
    const base = casaComPlanta()
    const vizinha = buildRoomFromDraft('vizinha', ['v0', 'v1', 'v2', 'v3'], { x: 768, y: 0 }, { x: 1152, y: 640 })
    const daVizinha: Wall = { ...DIVISORIA, id: 'divVizinha', x1: 960, x2: 960, planta: { casa: 'vizinha', assinatura: 'a2' } }
    const antes = { ...addRoom(base, vizinha.region, [...vizinha.walls, daVizinha]), props: [...base.props, movel('camaVizinha', 1000, 300, { planta: { casa: 'vizinha' } })] }
    const apagado = removeRegion(antes, 'casa')
    expect(apagado.walls.map((w) => w.id).sort()).toEqual(['divVizinha', 'v0', 'v1', 'v2', 'v3'])
    expect(apagado.props.map((p) => p.id).sort()).toEqual(['aMao', 'camaVizinha', 'foraDaCasa'])
  })
})
