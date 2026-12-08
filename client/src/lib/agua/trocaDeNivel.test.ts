import { describe, expect, it } from 'vitest'
import { criarNiveisDasAguas, curvaDaTroca } from './trocaDeNivel'

/**
 * A TROCA DE NÍVEL (aprovação do dono de 08/12/2026, `docs/design/agua-niveis/PLANO.md` seção 11): animada em
 * 1,2 s na curva cubic-bezier(0.65, 0, 0.35, 1); trocar no meio volta de onde está, no tempo proporcional; com
 * menos movimento, 200 ms; a laje sai molhada e seca em 8 s.
 */
describe('a troca de nível da água', () => {
  it('sobe em 1,2 s na curva, volta do meio no tempo que falta, e com menos movimento leva 200 ms', () => {
    const n = criarNiveisDasAguas()
    n.mirar('a', 0, 0, false)
    n.mirar('a', 1, 0, false)
    n.andar(300)
    expect(n.estado('a').nivel).toBeCloseTo(curvaDaTroca(0.25), 5)
    // Metade do caminho em 600 ms (a curva é simétrica).
    n.andar(600)
    expect(n.estado('a').nivel).toBeCloseTo(0.5, 3)
    // Volta no meio: sai de 0,5 e leva 0,6 s para chegar em 0.
    n.mirar('a', 0, 600, false)
    n.andar(900)
    expect(n.estado('a').nivel).toBeCloseTo(0.5 - 0.5 * curvaDaTroca(0.5), 3)
    expect(n.andar(1199)).toBe(true)
    n.andar(1200)
    expect(n.estado('a').nivel).toBe(0)
    // Menos movimento: a subida inteira em 200 ms.
    n.mirar('a', 1, 5000, true)
    n.andar(5100)
    expect(n.estado('a').nivel).toBeGreaterThan(0)
    n.andar(5200)
    expect(n.estado('a').nivel).toBe(1)
  })

  it('a laje encharca na Alta e, com a água embaixo, seca em 8 s; a água nova nasce no nível sem troca', () => {
    const n = criarNiveisDasAguas()
    n.mirar('ponte', 1, 0, false)
    expect(n.estado('ponte')).toEqual({ nivel: 1, molhada: 1 })
    expect(n.ativo()).toBe(false)
    n.mirar('ponte', 0, 1000, false)
    n.andar(1000 + 1200)
    expect(n.estado('ponte').nivel).toBe(0)
    expect(n.estado('ponte').molhada).toBeCloseTo(1, 1)
    // Anda de 100 em 100 ms (como os quadros): 4 s depois, meia seca; 8 s depois, seca.
    let agora = 2200
    while (agora < 6200) n.andar((agora += 100))
    expect(n.estado('ponte').molhada).toBeCloseTo(0.5, 1)
    while (agora < 10300) n.andar((agora += 100))
    expect(n.estado('ponte').molhada).toBe(0)
    expect(n.ativo()).toBe(false)
  })
})
