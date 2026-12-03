import { describe, expect, it } from 'vitest'
import { centroDaCasaNaArena, fichasQueOJudgeTapa } from '../arena/grade'
import { casasQueOJudgeTapa } from './judge'

describe('casasQueOJudgeTapa (L11, Ficou da F1 (a))', () => {
  it('conta a fileira logo abaixo dos pés, nas 3 colunas: a ficha de lá tem as pílulas embaixo do sprite', () => {
    const pes = { col: 5, row: 5 }
    const abaixo = casasQueOJudgeTapa(pes).filter((casa) => casa.row === pes.row + 1)
    expect(abaixo).toEqual([{ col: 4, row: 6 }, { col: 5, row: 6 }, { col: 6, row: 6 }])
    // A conta da grade da Arena lê a mesma regra: a ficha logo abaixo dos pés conta como tapada; 2 abaixo, não.
    const judge = centroDaCasaNaArena(pes)
    const colada = { id: 'colada', ...centroDaCasaNaArena({ col: 4, row: 6 }) }
    const longe = { id: 'longe', ...centroDaCasaNaArena({ col: 5, row: 7 }) }
    expect(fichasQueOJudgeTapa(judge, [colada, longe])).toEqual(['colada'])
  })
})
