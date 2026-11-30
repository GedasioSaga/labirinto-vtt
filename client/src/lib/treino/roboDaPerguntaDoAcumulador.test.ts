// @vitest-environment node
/**
 * L4 do laboratório de mecânicas (ACU, docs/design/laboratorio-de-mecanicas/PLANO.md §6), o caso do robô (regra do dono:
 * toda mecânica nova entra no balanceador): a regra de subir com a pergunta na batalha. O robô não abre a mira nem manda
 * a resposta, então fica com o padrão da pergunta (como o NPC): com o padrão Não, a Carga do Brakka não sobe em nenhuma
 * das 20 lutas; com o padrão Sim, sobe ao acertar, como a regra sem pergunta. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../batalha/requisitos/modelo'
import { novoCartao, type CartaoDaFicha } from '../personagem'
import { bastiao, brakka, comAs, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { comecarLuta } from './lutaAutomatica'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** A semente e as lutas dos casos do laboratório no balanceador (`roboDaFormula.test.ts`). */
const SEMENTE = 3012
const LUTAS = 20
/** 40 lutas (20 com cada padrão): acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 120_000

/** A Carga do Brakka: sobe 1 ao acertar, só com Sim na pergunta (sem resposta = `padrao`). */
function cartaoDaCarga(padrao: boolean): CartaoDaFicha {
  const acumulador: AcumuladorDaFicha = {
    v: VERSAO_DO_ACUMULADOR,
    id: 'acu_carga',
    nome: 'Carga Magnética',
    maximo: 3,
    sobe: [{ quando: 'acerta', quanto: 1, pergunta: { texto: 'O alvo tem algo magnético?', padrao } }],
    desce: [{ quando: 'fimDaBatalha' }],
    ganho: { ganho: 'nada' },
  }
  return { ...novoCartao('Carga Magnética'), acumulador: { ...acumulador } }
}

/** O maior nível que a Carga chegou em `LUTAS` lutas do Brakka contra o Bastião, passo a passo. */
function maiorNivelEmLutas(padrao: boolean): number {
  const lutadores = lutadoresDe([
    { ficha: comAs(brakka.ficha, [cartaoDaCarga(padrao)]), lado: 'a' },
    { ficha: bastiao.ficha, lado: 'b' },
  ])
  let maior = 0
  for (let n = 0; n < LUTAS; n += 1) {
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
    while (luta.passo() !== null) {
      for (const combate of Object.values(luta.cena().turnos.combate ?? {})) maior = Math.max(maior, combate.acumuladores?.acu_carga ?? 0)
    }
  }
  return maior
}

describe('L4 (ACU): o robô e a pergunta do subir do acumulador', () => {
  it(
    'em 20 lutas, com o padrão Não a Carga nunca sobe; com o padrão Sim, sobe ao acertar',
    () => {
      expect([maiorNivelEmLutas(false), maiorNivelEmLutas(true) > 0]).toEqual([0, true])
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
