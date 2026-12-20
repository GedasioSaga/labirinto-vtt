import { describe, expect, it } from 'vitest'
import { alvoDaQuantidade, FATOR_DA_QUANTIDADE } from './quantidade'

describe('alvoDaQuantidade: a régua da arrumação pela quantidade', () => {
  // A cozinha média de 8x6 (48 casas): piso 16, alvo 32 e teto 42 por 100 casas = 8, 15 e 20 peças.
  const cozinha = { piso: 8, alvo: 15, teto: 20 }

  it('a Média e a quantidade ausente são o alvo de hoje', () => {
    expect(alvoDaQuantidade(cozinha)).toBe(15)
    expect(alvoDaQuantidade(cozinha, 'media')).toBe(15)
  })

  it('a Pouca fica no piso mais metade do que passa dele; a Muita, 1,6 vez, até o teto', () => {
    expect(alvoDaQuantidade(cozinha, 'pouca')).toBe(8 + 3)
    expect(alvoDaQuantidade(cozinha, 'cheia')).toBe(20)
    // O quarto rico de 6x5 (30 casas): piso 5, alvo 8, teto 10.
    expect(alvoDaQuantidade({ piso: 5, alvo: 8, teto: 10 }, 'pouca')).toBe(6)
    expect(alvoDaQuantidade({ piso: 5, alvo: 8, teto: 10 }, 'cheia')).toBe(10)
    expect(FATOR_DA_QUANTIDADE).toEqual({ pouca: 0.5, media: 1, cheia: 1.6 })
  })

  it('pelo menos 1 peça de diferença, sem passar do piso nem do teto', () => {
    // 1 acima do piso: a metade arredonda para baixo, mas a Pouca ainda tira 1; a Muita põe 1 se o teto deixa.
    expect(alvoDaQuantidade({ piso: 3, alvo: 4, teto: 6 }, 'pouca')).toBe(3)
    expect(alvoDaQuantidade({ piso: 3, alvo: 4, teto: 6 }, 'cheia')).toBe(5)
    // O alvo no piso: a Pouca não desce dele. O alvo no teto: a Muita não sobe.
    expect(alvoDaQuantidade({ piso: 2, alvo: 2, teto: 6 }, 'pouca')).toBe(2)
    expect(alvoDaQuantidade({ piso: 2, alvo: 2, teto: 6 }, 'cheia')).toBe(3)
    expect(alvoDaQuantidade({ piso: 2, alvo: 6, teto: 6 }, 'cheia')).toBe(6)
  })

  it('a régua torta (o teto do mestre abaixo do piso) nunca troca o sentido', () => {
    // O teto escolhido pelo mestre manda: piso e alvo descem com ele, e nada passa do alvo para o lado errado.
    const torta = { piso: 4, alvo: 3, teto: 3 }
    expect(alvoDaQuantidade(torta, 'pouca')).toBeLessThanOrEqual(3)
    expect(alvoDaQuantidade(torta, 'cheia')).toBe(3)
  })
})
