import { describe, expect, it } from 'vitest'
import type { MapData, Prop } from '../types/map'
import { casasDeMetal, comMetalicoNoMapa, lerMetalico } from './metalDoMapa'

// L7g (fila nº 14d (b)): o objeto Metálico do mapa para o "Há metal ali?" do Passo de Tração.

const GRADE = 50

function objeto(id: string, casa: { col: number; row: number }, largura: number, altura: number, extra: Partial<Prop> = {}): Prop {
  return { id, src: '', x: casa.col * GRADE + (largura * GRADE) / 2, y: casa.row * GRADE + (altura * GRADE) / 2, width: largura * GRADE, height: altura * GRADE, linkedMapPath: null, ...extra }
}

describe('metalDoMapa', () => {
  it('as casas de metal são as que o objeto Metálico cobre (girado 90°, o lado troca); o objeto comum não conta', () => {
    const grade: Pick<MapData, 'props' | 'grid'> = {
      grid: GRADE,
      props: [objeto('grade-de-ferro', { col: 2, row: 1 }, 2, 1, { metalico: true }), objeto('mesa', { col: 6, row: 6 }, 1, 1), objeto('portao', { col: 8, row: 2 }, 3, 1, { metalico: true, rotation: 90 })],
    }
    expect(casasDeMetal(grade)).toEqual([
      { col: 2, row: 1 },
      { col: 3, row: 1 },
      { col: 9, row: 1 },
      { col: 9, row: 2 },
      { col: 9, row: 3 },
    ])
  })

  it('o mestre liga e desliga (só o true é gravado), e a leitura do disco tira o que não é true', () => {
    const mapa = { grid: GRADE, props: [objeto('bau', { col: 1, row: 1 }, 1, 1)] }
    const ligado = comMetalicoNoMapa(mapa, 'bau', true)
    expect(ligado.props[0]?.metalico).toBe(true)
    expect(Object.hasOwn(comMetalicoNoMapa(ligado, 'bau', false).props[0] ?? {}, 'metalico')).toBe(false)
    expect(comMetalicoNoMapa(ligado, 'bau', true)).toBe(ligado)
    // O disco pode trazer qualquer coisa no campo: só o true fica.
    const torto: unknown = 'sim'
    expect(Object.hasOwn(lerMetalico(Object.assign(objeto('x', { col: 0, row: 0 }, 1, 1), { metalico: torto })), 'metalico')).toBe(false)
    expect(lerMetalico(objeto('y', { col: 0, row: 0 }, 1, 1, { metalico: true })).metalico).toBe(true)
  })
})
