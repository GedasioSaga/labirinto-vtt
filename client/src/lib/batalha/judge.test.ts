import { describe, expect, it } from 'vitest'
import { centroDaCasaNaArena, fichasQueOJudgeTapa } from '../arena/grade'
import { casasQueOJudgeTapa, judgePertoDoGrupo } from './judge'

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

describe('judgePertoDoGrupo (L10d, o Judge do mapa da aventura com a folga da Arena)', () => {
  const grid = 50
  const centro = (col: number, row: number) => ({ x: (col + 0.5) * grid, y: (row + 0.5) * grid })
  it('não para com a ficha a 2 colunas dos pés (a folga de cada lado, como o árbitro da Arena)', () => {
    // O Bastião a 2 colunas à direita da casa que seria a melhor (2 ao norte do grupo): sem a folga, o sprite encosta nele.
    const fichas = [centro(5, 5), centro(7, 3)]
    const casaDe = (ponto: { x: number; y: number }) => `${Math.floor(ponto.x / grid)},${Math.floor(ponto.y / grid)}`
    const ocupadas = new Set(fichas.map(casaDe))
    const grade = { grid, colunas: 12, linhas: 12, passoLivre: () => true, noChao: () => true, ocupada: (ponto: { x: number; y: number }) => ocupadas.has(casaDe(ponto)) }
    expect(judgePertoDoGrupo([centro(5, 5)], null, grade)).toEqual(centro(4, 3))
  })
})
