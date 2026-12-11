import { describe, expect, it } from 'vitest'
import * as tipos from '../tipos'

/**
 * CARACTERIZAÇÃO do contrato dos puzzles (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12/PLANO.md). O `tipos.ts` reparte os blocos das
 * mecânicas em `doTipos/` e continua sendo a porta: toda constante que ele
 * exportava continua saindo dele, com o mesmo nome e o mesmo valor. Os tipos o
 * `tsc` confere; aqui ficam os valores (o que existe em tempo de execução).
 */
describe('tipos dos puzzles: o que sai em tempo de execução', () => {
  it('as constantes exportadas continuam com os mesmos nomes e valores', () => {
    const emOrdem = Object.fromEntries(Object.entries(tipos).sort(([a], [b]) => a.localeCompare(b)))
    expect(emOrdem).toMatchSnapshot()
  })
})
