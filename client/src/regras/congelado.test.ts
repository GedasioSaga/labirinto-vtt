import { describe, expect, it } from 'vitest'
import { estaCongelada } from './congelado'

/**
 * A leitura única do congelado. Caracterizada contra a de `lib/congelar.ts` e o
 * `t.congelado === true` / `!== true` que cada tela escrevia à mão (antes).
 */

const valores: unknown[] = [true, false, undefined, null, 'true', 1, 0, {}, []]

describe('regras/congelado: estaCongelada', () => {
  it.each(valores.map((valor) => ({ valor })))('congelado = $valor', ({ valor }) => {
    expect(estaCongelada({ congelado: valor })).toBe(valor === true)
  })

  it('sem o campo: solta', () => {
    expect(estaCongelada({})).toBe(false)
  })

  it('só true conta', () => {
    expect(valores.filter((valor) => estaCongelada({ congelado: valor }))).toEqual([true])
  })
})
