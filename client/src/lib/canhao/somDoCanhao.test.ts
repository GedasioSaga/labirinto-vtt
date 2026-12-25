import { describe, expect, it } from 'vitest'
import { naDistancia, partituraDoTiro } from './somDoCanhao'

/**
 * OS SONS DO CANHÃO (25/12/2026): o que uma tela ouve sai só do tiro que chegou a ela, e longe soa mais baixo e abafado.
 */
const GRADE = 50
const BOCA = { x: 0, y: 0 }
const QUEDA = { x: 10 * GRADE, y: 0 }

describe('os sons do canhão', () => {
  it('cada tipo tem o seu, na hora de cada coisa, e quem não vê nada só sente o baque', () => {
    const arco = partituraDoTiro({ modelo: 'morteiro', forma: 'arco', voo: 1.2, area: 2.1, origem: BOCA, quedas: [QUEDA] }, 'perto', GRADE)
    expect(arco.map((t) => t.som)).toEqual(['morteiro', 'assobio', 'cai'])
    expect(arco[2]?.em).toBeCloseTo(1.2)
    // A boca fora da luz dela não chega no fio: a tela dela não ouve o disparo.
    const semBoca = partituraDoTiro({ modelo: 'morteiro', forma: 'arco', voo: 1.2, area: 2.1, quedas: [QUEDA] }, [BOCA], GRADE)
    expect(semBoca.map((t) => t.som)).toEqual(['assobio', 'cai'])
    const noEscuro = partituraDoTiro({ modelo: 'gigante', forma: 'arco', voo: 1.5, area: 4.2, quedas: [], tremor: { px: 6, s: 1 } }, [BOCA], GRADE)
    expect(noEscuro).toEqual([{ som: 'longeNoEscuro', em: 1.5, casas: 0, vol: 0.5 }])
  })

  it('a 20 casas o volume cai à metade e o agudo some', () => {
    const [, , perto] = partituraDoTiro({ modelo: 'morteiro', forma: 'arco', voo: 1, area: 2, origem: BOCA, quedas: [QUEDA] }, [QUEDA], GRADE)
    const [, , longe] = partituraDoTiro({ modelo: 'morteiro', forma: 'arco', voo: 1, area: 2, origem: BOCA, quedas: [QUEDA] }, [{ x: 30 * GRADE, y: 0 }], GRADE)
    expect([perto?.casas, longe?.casas]).toEqual([0, 20])
    expect(naDistancia(20).volume).toBeCloseTo(naDistancia(0).volume / 2)
    expect(naDistancia(20).corteHz).toBeLessThan(naDistancia(0).corteHz / 4)
  })
})
