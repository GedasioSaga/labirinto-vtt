import { describe, expect, it } from 'vitest'
import type { Agua } from '../../types/map'
import type { CampoComposto } from './campo'
import { campoDasAguas } from './corpos'
import { corProntaDaAgua } from './dados'

/**
 * O DESENHO DA ÁGUA no campo (pedido de 08/12/2026, `docs/design/agua-niveis/PLANO.md` seções 7 e 9b): o lago
 * parado leva o peso no alfa de `f4`, sem tocar o rio ao lado; a água de esgoto e a margem de pedra vão no `f5`,
 * com a vaga de cada água (o nível que sobe e desce no shader). Grade de 40: 1 px de mundo = 1 u.
 */
const GRID = 40

function lago(id: string, x0: number, extra: Partial<Agua> = {}): Agua {
  return { id, tipo: 'lago', cor: '#4b87a8', reto: true, pontos: [{ x: x0, y: 0 }, { x: x0 + 200, y: 0 }, { x: x0 + 200, y: 200 }, { x: x0, y: 200 }], ...extra }
}

function rio(id: string, extra: Partial<Agua> = {}): Agua {
  return { id, tipo: 'rio', cor: '#4b87a8', largura: 2, pontos: [{ x: 0, y: 600 }, { x: 400, y: 600 }], ...extra }
}

/** O texel que contém o ponto (px de mundo = u): o índice dele nos canais do campo. */
function texelEm(c: CampoComposto, x: number, y: number): number {
  return ((Math.floor(y / c.texel) - c.y0) * c.w + (Math.floor(x / c.texel) - c.x0)) * 4
}

describe('o desenho da água no campo', () => {
  it('o lago parado tem o alfa de f4 cheio; o lago de hoje e o rio ao lado, vazio', () => {
    const campo = campoDasAguas([lago('parado', 0, { parada: true }), lago('corre', 600), rio('rio')], GRID)
    expect(campo).not.toBeNull()
    if (campo === null) return
    expect(campo.f4[texelEm(campo, 100, 100) + 3]).toBe(255)
    expect(campo.f4[texelEm(campo, 700, 100) + 3]).toBe(0)
    expect(campo.f4[texelEm(campo, 200, 600) + 3]).toBe(0)
  })

  it('a água de esgoto, a margem de pedra e a vaga de cada água vão no f5', () => {
    const esgoto = rio('esgoto', { cor: corProntaDaAgua('esgoto'), beira: 'pedra' })
    const campo = campoDasAguas([lago('lago', 600), esgoto], GRID)
    expect(campo).not.toBeNull()
    if (campo === null) return
    const noEsgoto = texelEm(campo, 200, 600)
    const noLago = texelEm(campo, 700, 100)
    // Esgoto cheio, pedra cheia, vaga 1 (a segunda água) + 1.
    expect([campo.f5[noEsgoto], campo.f5[noEsgoto + 1], campo.f5[noEsgoto + 2]]).toEqual([255, 255, 2])
    expect([campo.f5[noLago], campo.f5[noLago + 1], campo.f5[noLago + 2]]).toEqual([0, 0, 1])
  })
})
