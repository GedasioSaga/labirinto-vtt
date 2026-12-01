/**
 * B9b DO BALANCEADOR (sobra 2 da B4 e sobra 3 da B6, docs/design/balanceador-completo/PLANO.md §6): o "nunca usada" do
 * cartão "O que ficou de fora" diz o motivo conhecido do robô quando há um (o golpe que perde para o de mais dano), e a
 * técnica que saiu só no contra-ataque diz "usada só no contra-ataque", não "nunca usada".
 */
import { describe, expect, it } from 'vitest'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { novoCartao, type Personagem } from '../personagem'
import { lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from './fichasDeTreino.testkit'
import { coberturaDoBalanco, inventarioDaLuta } from './inventarioDaLuta'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** O Zé com o Corte Duplo e um Peteleco de 1 de dano. */
function zeComPeteleco(): Personagem {
  const base = ze(60)
  return { ...base, abas: { ...base.abas, [ABA_DAS_TECNICAS]: [...(base.abas[ABA_DAS_TECNICAS] ?? []), { ...novoCartao('Peteleco'), id: 'tec_peteleco', campos: { acao: 'Simples', dano: '1' } }] } }
}

describe('B9b: o motivo do "nunca usada"', () => {
  const lutadores = lutadoresDe([
    { ficha: zeComPeteleco(), lado: 'a' },
    { ficha: MARINHEIRO, lado: 'b' },
  ])
  const inventario = inventarioDaLuta(lutadores, SISTEMA_DO_TESTE, true)
  const doZe = inventario.fichas.find((ficha) => ficha.nome === 'Zé')
  const motivoDe = (nome: string, noContra?: ReadonlyMap<string, number>): string | undefined =>
    coberturaDoBalanco(inventario, OPCOES_DO_BALANCEADOR, 10, () => undefined, (vaga) => (doZe?.vagas.includes(vaga) === true ? noContra : undefined)).nuncaUsadas[0]?.tecnicas.find((tecnica) => tecnica.nome === nome)?.motivo

  it('(1) o golpe mais fraco diz que o de mais dano sempre ganhou; o mais forte fica só com o "nunca usada"', () => {
    expect(motivoDe('Peteleco')).toBe('nunca usada em 10 lutas: o golpe de mais dano (Corte Duplo) sempre ganhou dela')
    expect(motivoDe('Corte Duplo')).toBe('nunca usada em 10 lutas')
  })

  it('(2) a técnica que saiu só no contra-ataque diz "usada só no contra-ataque", com as vezes', () => {
    expect(motivoDe('Corte Duplo', new Map([['tec_corte', 3]]))).toBe('usada só no contra-ataque (3 vezes em 10 lutas)')
  })
})
