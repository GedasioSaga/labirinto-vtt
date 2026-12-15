import { describe, expect, it } from 'vitest'
import type { Abismo, Agua } from '../../types/map'
import { cachoeirasDoMapa } from './cachoeira'

/**
 * A CACHOEIRA (pedido de 08/12/2026, `docs/design/agua-niveis/PLANO.md` seção 5): a cortina cai pela beira de CIMA
 * da boca (a parede que aparece na vista de 3/4); a água que sai pela beira de baixo só faz espuma; o rio que chega
 * de lado não faz cortina. O jogador só vê a cachoeira da água que ele conhece. Grade de 40.
 */
const GRID = 40
const ABISMO: Abismo = { id: 'buraco', pontos: [{ x: 0, y: 200 }, { x: 400, y: 200 }, { x: 400, y: 400 }, { x: 0, y: 400 }] }

function rio(id: string, de: [number, number], ate: [number, number], extra: Partial<Agua> = {}): Agua {
  return { id, tipo: 'rio', cor: '#4b87a8', largura: 2, pontos: [{ x: de[0], y: de[1] }, { x: ate[0], y: ate[1] }], ...extra }
}

describe('a cachoeira na boca do abismo', () => {
  it('o rio que chega por cima cai pela beira de cima, o que sai por baixo faz espuma, o que chega de lado nada', () => {
    const cortinas = cachoeirasDoMapa([ABISMO], [rio('cima', [200, 0], [200, 200]), rio('baixo', [100, 400], [100, 600]), rio('lado', [-300, 300], [0, 300])], GRID, false)
    const queda = cortinas.filter((c) => c.tipo === 'cortina')
    expect(queda.map((c) => c.aguaId)).toEqual(['cima'])
    // A cortina tem a largura do rio (2 casas) na beira de cima, e a queda vai até 1,45 da altura da parede.
    expect(queda[0].centro).toBeCloseTo(200, 0)
    expect(queda[0].meia).toBeCloseTo(40, 0)
    const comAgua = queda[0].colunas.filter((c) => c.comAgua)
    expect(comAgua.every((c) => c.topo === 200 && Math.abs(c.queda - 96 * 1.45) < 1e-6)).toBe(true)
    // Os lados (pedra molhada e névoa) ficam na mesma parede, sem sair da boca.
    expect(queda[0].colunas.every((c) => c.x > 0 && c.x < 400)).toBe(true)
    expect(cortinas.filter((c) => c.tipo === 'espuma').map((c) => c.aguaId)).toEqual(['baixo'])
  })

  it('no jogador, só a água do recorte: a que ele não conhece perto da beira não cai', () => {
    const longe = rio('rio', [200, 0], [200, 200], { pontos: [], recorte: { celula: 40, trechos: [{ s0: 0, pontos: [200, 0, 200, 100] }] } })
    const perto = rio('rio', [200, 0], [200, 200], { pontos: [], recorte: { celula: 40, trechos: [{ s0: 0, pontos: [200, 0, 200, 200] }] } })
    expect(cachoeirasDoMapa([ABISMO], [longe], GRID, true)).toEqual([])
    expect(cachoeirasDoMapa([ABISMO], [perto], GRID, true).map((c) => c.tipo)).toEqual(['cortina'])
  })

  it('no jogador, o rio seco pela comporta continua com a cortina (o desenho a apaga no tempo da água, como no mestre)', () => {
    // Seco desde a medida 50 (bem antes da beira, em 200): o recorte chega assim logo depois do fechar.
    const seco = rio('rio', [200, 0], [200, 200], { pontos: [], recorte: { celula: 40, trechos: [{ s0: 0, pontos: [200, 0, 200, 200] }], seco: { desde: 50, segundos: 3 } } })
    expect(cachoeirasDoMapa([ABISMO], [seco], GRID, true).map((c) => c.tipo)).toEqual(['cortina'])
  })
})
