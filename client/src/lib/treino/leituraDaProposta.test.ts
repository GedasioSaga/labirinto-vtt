import { describe, expect, it } from 'vitest'
import { lerProposta, type AvisoDoAchar, type PropostaDoAchar } from './balanceadorComum'

/** A proposta do caso do dono (HP ×0,27, Técnicas ×0,36) com a conferência e os avisos do teste. */
function proposta(mediana: number, vitoria: number, avisos: readonly AvisoDoAchar[]): PropostaDoAchar {
  return {
    ajuste: { hp: 0.27, escudo: 0, dano: 1, atributos: 1, tecnicas: 0.36, custo: 1 },
    tentativas: [],
    hoje: { mediana: 14.9, vitoria: 0 },
    conferencia: { n: 200, mediana, q25: 14, q75: 18, vitoria, vitoriaMin: vitoria - 0.07, vitoriaMax: vitoria + 0.07 },
    avisos: [...avisos],
    usosDasTecnicas: {},
  }
}

describe('a leitura da proposta usa uma régua só: a do pedido (±1,5 turno e ±10 pontos)', () => {
  it('o caso do dono (16,3 turnos e 55% para 15 e 50%) está dentro: sem o aviso de longe e com a confiança média', () => {
    const leitura = lerProposta(proposta(16.3, 0.55, [{ tipo: 'longe', meta: 'turnos', chegou: 16.1 }]), 15, 0.5)
    expect(leitura.avisos).toEqual([])
    expect(leitura.nivel).toBe('media')
    expect(leitura.faltaTurnos).toBeCloseTo(1.3)
  })

  it('fora da régua (17 turnos para 15) o aviso fica e a confiança é baixa', () => {
    const leitura = lerProposta(proposta(17, 0.55, [{ tipo: 'longe', meta: 'turnos', chegou: 17 }]), 15, 0.5)
    expect(leitura.avisos.map((aviso) => aviso.tipo)).toEqual(['longe'])
    expect(leitura.nivel).toBe('baixa')
  })

  it('o limite de um botão dentro da régua também sai; o aviso que só informa fica', () => {
    const leitura = lerProposta(proposta(16, 0.47, [{ tipo: 'limiteVitoria', botao: 'tecnicas' }, { tipo: 'semVida' }]), 15, 0.5)
    expect(leitura.avisos.map((aviso) => aviso.tipo)).toEqual(['semVida'])
    expect(leitura.nivel).toBe('media')
  })
})
