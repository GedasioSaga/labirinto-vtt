import { describe, expect, it } from 'vitest'
import { criarMovel } from '../mobilia'
import { IDS_DA_MARINHA, IDS_DO_CASSINO } from './doMovelDeImagem/ids'
import { MOVEIS_DAS_SALAS } from './doMovelDeImagem/todos'
import { TIPOS_MOBILIA } from './tipos'

const GRADE = 64
const novo = (tipo: (typeof TIPOS_MOBILIA)[number]) => criarMovel(tipo, { x: 0, y: 0 }, GRADE, 'movel')

describe('a luz com que o objeto nasce (a Marinha, 25/12/2026, e o Cassino, 26/12/2026)', () => {
  it('só as peças da Marinha e do Cassino que a têm na tabela nascem acesas; nenhum outro objeto do catálogo ganhou luz nem cor', () => {
    const comTabela = [...IDS_DA_MARINHA, ...IDS_DO_CASSINO]
    const daTabela: ReadonlySet<string> = new Set(comTabela)
    const outros = TIPOS_MOBILIA.filter((tipo) => !daTabela.has(tipo))
    expect(outros.length).toBeGreaterThan(300)
    expect(outros.filter((tipo) => ['brilho', 'mobiliaCor', 'mobiliaCorDaLinha'].some((campo) => campo in novo(tipo)))).toEqual([])
    for (const tipo of comTabela) expect(novo(tipo).brilho, tipo).toEqual(MOVEIS_DAS_SALAS[tipo].luz)
    expect(novo('torreDeComunicacoes').brilho?.ritmo?.tipo).toBe('pulsa')
  })
})
