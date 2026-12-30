// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { FloorPiece, MapData, Prop, Region } from '../../types/map'
import { criarPlataformasNoAr } from './plataformasNoAr'

/** AS PLATAFORMAS NO AR no palco: a moldura só é refeita quando muda algo que ela lê, e muda junto com o que abre a beira. */

const G = 50
const PLATAFORMA: FloorPiece = { id: 'p1', op: 'add', modifiers: {}, material: 'ferro-rebitado-latao', flutua: { cara: 'ferro' }, shape: { kind: 'ellipse', cx: 10 * G, cy: 10 * G, rx: 4 * G, ry: 4 * G } }
const cadeira = (x: number): Prop => ({ id: 'cadeira', src: '', x, y: 10 * G, width: G, height: G, rotation: 0, linkedMapPath: null })
const SALA: Region = {
  id: 'sala', points: [{ x: 14 * G, y: 8 * G }, { x: 18 * G, y: 8 * G }, { x: 18 * G, y: 12 * G }, { x: 14 * G, y: 12 * G }],
  tag: '', fillColor: '#555555', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Sala' },
}
const ponte = (x: number): Prop => ({ ...cadeira(x), id: 'ponte', mobilia: 'ponte', width: 4 * G })

describe('as plataformas no ar no palco', () => {
  it('arrastar uma cadeira não refaz a moldura; a ponte e a sala que encostam refazem', () => {
    const noAr = criarPlataformasNoAr()
    const mapa: MapData = createEmptyMap('m', 'Céu', 30, 30, G)
    const floor = [PLATAFORMA]
    const moldura = (muda: Partial<MapData>) => {
      noAr.atualizar({ cena: 'a', mapa: { ...mapa, ...muda }, floor })
      return noAr.cima.children[0]
    }
    const primeira = moldura({ props: [cadeira(100)] })
    expect(primeira).toBeDefined()
    expect(moldura({ props: [cadeira(140)] }), 'a cadeira andou').toBe(primeira)
    const comPonte = moldura({ props: [cadeira(140), ponte(15 * G)] })
    expect(comPonte, 'a ponte chegou').not.toBe(primeira)
    expect(moldura({ props: [cadeira(140), ponte(15 * G)], regions: [SALA] }), 'a sala encostou').not.toBe(comPonte)
    noAr.destruir()
  })
})
