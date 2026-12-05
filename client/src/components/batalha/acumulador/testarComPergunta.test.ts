// @vitest-environment node
/**
 * L4 do laboratório ("Ficou da 9b-ACU" (f), ACU 4, docs/design/laboratorio-de-mecanicas/PLANO.md §6): o "Testar" do editor
 * dos Acumuladores com a regra que pergunta na batalha ("O alvo tem algo magnético?"). Antes, a regra com pergunta não
 * subia no Testar (decisão q da L4). Agora há "Acertou um golpe, respondeu Sim" (sobe) e "…, respondeu Não" (não sobe),
 * pelo motor da batalha. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../../../lib/batalha/requisitos/modelo'
import { nivelDoAcumulador } from '../../../lib/batalha/acumuladorNaBatalha'
import { eventosDoTeste, passoDoTeste, testeNovo } from './acumuladoresDaFicha'

const CARGA: AcumuladorDaFicha = {
  v: VERSAO_DO_ACUMULADOR,
  id: 'acu_carga',
  nome: 'Carga Magnética',
  maximo: 3,
  sobe: [{ quando: 'acerta', quanto: 1, pergunta: { texto: 'O alvo tem algo magnético?', padrao: false } }],
  desce: [{ quando: 'fimDaBatalha' }],
  ganho: { ganho: 'nada' },
}

describe('o Testar do acumulador com a pergunta (L4, 9b-ACU (f), ACU 4)', () => {
  it('"Acertou um golpe, respondeu Sim" sobe 1 e "…, respondeu Não" não sobe', () => {
    const eventos = eventosDoTeste(CARGA)
    const sim = eventos.find((evento) => evento.rotulo === 'Acertou um golpe, respondeu Sim')
    const nao = eventos.find((evento) => evento.rotulo === 'Acertou um golpe, respondeu Não')
    const depoisDoSim = sim === undefined ? null : nivelDoAcumulador(passoDoTeste(CARGA, testeNovo(CARGA), sim).combate, CARGA.id)
    const depoisDoNao = nao === undefined ? null : nivelDoAcumulador(passoDoTeste(CARGA, testeNovo(CARGA), nao).combate, CARGA.id)
    expect({ depoisDoSim, depoisDoNao }).toEqual({ depoisDoSim: 1, depoisDoNao: 0 })
  })
})
