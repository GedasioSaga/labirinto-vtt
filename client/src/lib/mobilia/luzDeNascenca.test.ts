import { describe, expect, it } from 'vitest'
import { criarMovel } from '../mobilia'
import { MOVEIS_DA_MARINHA } from './doMovelDeImagem/marinha'
import { IDS_DA_MARINHA } from './doMovelDeImagem/ids'
import { TIPOS_MOBILIA } from './tipos'

const GRADE = 64
const novo = (tipo: (typeof TIPOS_MOBILIA)[number]) => criarMovel(tipo, { x: 0, y: 0 }, GRADE, 'movel')

describe('a luz com que o objeto nasce (a Marinha, 25/12/2026)', () => {
  it('só as peças da Marinha que a têm na tabela nascem acesas; nenhum outro objeto do catálogo ganhou luz nem cor', () => {
    const daMarinha: ReadonlySet<string> = new Set(IDS_DA_MARINHA)
    const outros = TIPOS_MOBILIA.filter((tipo) => !daMarinha.has(tipo))
    expect(outros.length).toBeGreaterThan(300)
    expect(outros.filter((tipo) => ['brilho', 'mobiliaCor', 'mobiliaCorDaLinha'].some((campo) => campo in novo(tipo)))).toEqual([])
    for (const tipo of IDS_DA_MARINHA) expect(novo(tipo).brilho, tipo).toEqual(MOVEIS_DA_MARINHA[tipo].luz)
    expect(novo('torreDeComunicacoes').brilho?.ritmo?.tipo).toBe('pulsa')
  })
})
