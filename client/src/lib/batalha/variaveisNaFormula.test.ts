// @vitest-environment node
/**
 * L4 do laboratório de mecânicas (FOR, docs/design/laboratorio-de-mecanicas/PLANO.md §6): as variáveis da batalha na
 * fórmula, lidas na hora como os Valores da ficha. Teste (2), a metade da fórmula: a Fúria Crescente ("10 + Vida que
 * falta / 10") a 50 de 100 dá 15; "do alvo" lê o alvo do golpe (sem ele, a conta fecha alvo a alvo); o SP e a mesma
 * leitura da CD e do custo (`lerFormula`). A metade do robô: lib/treino/roboDaFormula.test.ts. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { ficha, sistema } from './fichasDaFatiaB.testkit'
import { alvoDaFormula, lerDano, lerFormula } from './formula'

describe('L4 (FOR): as variáveis da batalha na fórmula', () => {
  it('a Fúria Crescente a 50 de 100 dá 15; "do alvo" lê o alvo; o SP que falta vale na CD e no custo', () => {
    const cheio = ficha('Brakka', { forca: 60 }, { hp: 100, sp: 80, escudo: 0 }, {})
    const ferido = { ...cheio, recursos: { ...cheio.recursos, hp: 50, sp: 30 } }
    const furia = lerDano('10 + Vida que falta / 10', { personagem: ferido, sistema, arma: null, vidaDoAlvo: null })
    expect(furia).toEqual({ tipo: 'valor', valor: 15, conta: '10 + 50 Vida que falta / 10 = 15' })

    expect(lerDano('Vida que falta do alvo', { personagem: ferido, sistema, arma: null, vidaDoAlvo: null }).tipo).toBe('precisaAlvo')
    const alvo = { ...cheio, recursos: { ...cheio.recursos, hp: 30, escudo: 12 } }
    const peloAlvo = lerDano('Vida que falta do alvo + Escudo do alvo', { personagem: ferido, sistema, arma: null, vidaDoAlvo: alvoDaFormula(alvo, sistema) })
    expect(peloAlvo).toMatchObject({ tipo: 'valor', valor: 82 })

    expect(lerFormula('10 + SP que falta', { personagem: ferido, sistema, arma: null, vidaDoAlvo: null })).toMatchObject({ tipo: 'valor', valor: 60 })
  })
})
