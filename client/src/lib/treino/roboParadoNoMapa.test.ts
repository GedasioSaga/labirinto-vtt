// @vitest-environment node
/**
 * O robô parado no mapa (achado do "Achar os números" de 04/12; consertado no bloco 18, docs/design/balanceador-completo/
 * PLANO.md, "Para o bloco 18"): com o mapa, as 6 Presas enfraquecidas (HP ×0,1, Dano ×0,5, Atributos ×0,2, Técnicas ×0,1)
 * paravam de agir contra o Bastião e as lutas empatavam no teto de 30 rodadas (o registro só com "Vez:"). A causa era o
 * andar do robô, não a procura: as Presas andam 1 casa por vez, o Bastião derruba quem chega, e os caídos ficam na casa
 * deles (como na Arena). Com as casas mais perto do alvo tapadas por caídos, o andar (a conta do xadrez) não achava casa
 * melhor e a ficha passava a vez; cercado de caídos, o Bastião também. A opção `contornar` (ligada no balanceador): o
 * andar dá a volta pela distância a pé, e a casa de quem caiu não tapa o andar. Desligada, a luta empata como antes.
 */
import { describe, expect, it } from 'vitest'
import { bastiao, presa } from '../laboratorio/personas.testkit'
import { rodarBalanco } from './balanceador'
import { ajustarLutadores } from './balanceadorComum'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import type { EscolhaDaVaga } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const PRESAS_FRACAS = { hp: 0.1, escudo: 0, dano: 0.5, atributos: 0.2, tecnicas: 0.1, custo: 1 }
const LUTAS = 10
const TETO_MS = 120_000

/** Quantas das lutas do Bastião contra as 6 Presas fracas empatam no teto de rodadas. */
function lutasNoTeto(mapa: boolean): number {
  const presas = Array.from({ length: 6 }, (): EscolhaDaVaga => ({ ficha: presa.ficha, lado: 'b' }))
  const lutadores = ajustarLutadores(lutadoresDe([{ ficha: bastiao.ficha, lado: 'a' }, ...presas]), new Set([presa.ficha.id]), PRESAS_FRACAS, SISTEMA_DO_TESTE)
  return rodarBalanco({ sistema: SISTEMA_DO_TESTE, lutadores, semente: 4242, n: LUTAS, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa } }).noTeto
}

describe('o Bastião contra 6 Presas fracas (bloco 18: o robô parado no mapa)', () => {
  it('sem o mapa, a luta acaba antes do teto', { timeout: TETO_MS }, () => {
    expect(lutasNoTeto(false)).toBeLessThan(LUTAS / 2)
  })

  it('com o mapa, a mesma luta acaba antes do teto (o robô dá a volta nos caídos)', { timeout: TETO_MS }, () => {
    expect(lutasNoTeto(true)).toBeLessThan(LUTAS / 2)
  })
})
