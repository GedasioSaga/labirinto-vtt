/**
 * O INVENTÁRIO DA LUTA (B4 do balanceador completo, PLANO §3.3, item 3): a ficha com uma técnica À mão, uma de custo
 * perguntado na hora e uma de custo em HP que a derrubaria. A À mão e a de HP saem puladas, cada uma com o motivo do
 * registro de cobertura (o mesmo que o robô segue), e o Corte Duplo, que o robô usa, não. B5: a de custo perguntado com
 * valor de partida ("10% do SP") saiu das puladas: o robô a paga pela opção "Custo perguntado na hora", e com ela
 * desligada o "nunca usada" diz a opção.
 */
import { describe, expect, it } from 'vitest'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'
import { PULOS_DO_ROBO } from './coberturaDoRobo'
import { lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from './fichasDeTreino.testkit'
import { coberturaDoBalanco, inventarioDaLuta } from './inventarioDaLuta'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

function tecnicaDeCampos(id: string, nome: string, campos: Record<string, string>, extra: Partial<CartaoDaFicha> = {}): CartaoDaFicha {
  return { ...novoCartao(nome), id, campos, ...extra }
}

/** O Zé (300 de HP) com as três técnicas que o robô deixa de fora. */
function zeComAsPuladas(): Personagem {
  const base = ze(60)
  return {
    ...base,
    abas: {
      ...base.abas,
      [ABA_DAS_TECNICAS]: [
        ...(base.abas[ABA_DAS_TECNICAS] ?? []),
        tecnicaDeCampos('tec_desenho', 'Desenho Livre', { acao: 'Simples', dano: 'Força + 10' }, { aMao: true }),
        tecnicaDeCampos('tec_olhar_fundo', 'Olhar Fundo', { acao: 'Simples', custo: '10% do SP', dano: 'Força + 20' }),
        tecnicaDeCampos('tec_golpe_final', 'Golpe Final', { acao: 'Simples', custo: '400 HP', dano: 'Força + 200' }),
      ],
    },
  }
}

describe('o inventário da luta (B4)', () => {
  it('à mão e custo em HP que derruba saem puladas com o motivo; o golpe e o custo perguntado (B5), não', () => {
    const lutadores = lutadoresDe([
      { ficha: zeComAsPuladas(), lado: 'a' },
      { ficha: MARINHEIRO, lado: 'b' },
    ])
    const inventario = inventarioDaLuta(lutadores, SISTEMA_DO_TESTE)
    const doZe = inventario.fichas.find((ficha) => ficha.nome === 'Zé')
    expect(doZe?.puladas).toEqual([
      { nome: 'Desenho Livre', motivo: PULOS_DO_ROBO.aMao },
      { nome: 'Golpe Final', motivo: PULOS_DO_ROBO.custoQueDerruba },
    ])
    expect(doZe?.usaveis.map((tecnica) => [tecnica.nome, tecnica.opcoes])).toEqual([
      ['Corte Duplo', []],
      ['Olhar Fundo', ['custoPerguntado']],
    ])

    // No resultado: as puladas por ficha, e o Corte Duplo sem uso nas lutas é "nunca usado"; com uso, sai da lista.
    const semUso = coberturaDoBalanco(inventario, OPCOES_DO_BALANCEADOR, 10, () => undefined)
    // B7d (a): o Mapa ligado por padrão (era desligado da B7 à B7c): nada desligado.
    expect(semUso.desligadas).toEqual([])
    expect(semUso.puladas).toEqual([{ origem: doZe?.origem, nome: 'Zé', tecnicas: doZe?.puladas }])
    // B9b (sobra 2 da B4): o Olhar Fundo bate menos que o Corte Duplo, então o "nunca usada" diz o motivo do robô.
    expect(semUso.nuncaUsadas).toEqual([
      { origem: doZe?.origem, nome: 'Zé', tecnicas: [{ nome: 'Corte Duplo', motivo: 'nunca usada em 10 lutas' }, { nome: 'Olhar Fundo', motivo: 'nunca usada em 10 lutas: o golpe de mais dano (Corte Duplo) sempre ganhou dela' }] },
    ])
    const desligado = coberturaDoBalanco(inventario, { ...OPCOES_DO_BALANCEADOR, custoPerguntado: false }, 10, () => undefined)
    expect(desligado.nuncaUsadas[0]?.tecnicas[1]).toEqual({ nome: 'Olhar Fundo', motivo: 'Custo perguntado na hora desligado' })
    const comUso = coberturaDoBalanco(inventario, OPCOES_DO_BALANCEADOR, 10, (vaga) => (doZe?.vagas.includes(vaga) === true ? new Map([['tec_corte', 4], ['tec_olhar_fundo', 1]]) : undefined))
    expect(comUso.nuncaUsadas).toEqual([])
  })
})
