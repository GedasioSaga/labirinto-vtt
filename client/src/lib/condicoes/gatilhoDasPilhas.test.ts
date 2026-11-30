// @vitest-environment node
/**
 * L5 do laboratório de mecânicas (PIL, docs/design/laboratorio-de-mecanicas/PLANO.md §6): o "Ao chegar a N pilhas" na
 * leitura e na regra de sempre (`estourarAsPilhas`, a mesma da ficha e do selo). O "some" com a luta está em
 * lib/treino/roboDasPilhas.test.ts; aqui, o "continua" (dispara uma vez e fica) e o leitor (guarda o N; o "a cada" com
 * ele é torto). 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { gatilhoLido } from '../itens/pecasDoItem'
import { estourarAsPilhas } from './gatilho'

const DANO = { tipo: 'dano', valor: 10 } as const

describe('L5 (PIL): o gatilho de pilhas na leitura e na regra', () => {
  it('"continua" dispara uma vez ao chegar às N pilhas e fica; o leitor guarda o N e recusa o "a cada" com ele', () => {
    const gatilho = { pilhas: 5, aoDisparar: 'continua' } as const
    expect(estourarAsPilhas({ pilhas: 4 }, gatilho)).toEqual({ item: { pilhas: 4 }, dispara: false })
    const estourou = estourarAsPilhas({ pilhas: 5 }, gatilho)
    expect(estourou).toEqual({ item: { pilhas: 5, gatilhoFeito: true }, dispara: true })
    expect(estourarAsPilhas(estourou.item ?? {}, gatilho).dispara).toBe(false)

    expect(gatilhoLido({ turnos: 1, vezes: 'uma', aoDisparar: 'continua', pilhas: 5, pecas: [DANO] })).toEqual({ turnos: 1, vezes: 'uma', aoDisparar: 'continua', pilhas: 5, pecas: [DANO] })
    expect(gatilhoLido({ turnos: 1, vezes: 'cada', aoDisparar: 'continua', pilhas: 5, pecas: [DANO] })).toBeUndefined()
  })
})
