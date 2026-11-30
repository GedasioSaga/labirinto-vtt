// @vitest-environment node
/**
 * L4 do laboratório de mecânicas (FOR, docs/design/laboratorio-de-mecanicas/PLANO.md §6), o caso do robô (regra do dono:
 * toda mecânica nova entra no balanceador): a Fúria Crescente do Brakka lê a "Vida que falta" na hora. Cheio, ela dá 40
 * (perde para o Golpe Sangrento de 70); ferido, passa dele, e o robô, que bate com o golpe mais forte da conta de agora,
 * passa a usá-la: em 20 lutas ela aparece nas "mais usadas". 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { brakka, bastiao, comAs, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { rodarBalanco } from './balanceador'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** A semente e as lutas dos casos do laboratório no balanceador (`roboDaReacao.test.ts`). */
const SEMENTE = 3012
const LUTAS = 20
/** 20 lutas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 60_000

describe('L4 (FOR): o robô e a fórmula com a vida que falta', () => {
  it(
    'em 20 lutas do balanceador, o Brakka usa a Fúria Crescente quando ferido e ela aparece nas mais usadas',
    () => {
      const furia = tecnica('Fúria Crescente', brakka.ficha, (golpe) => ({ ...golpe, custos: [], dano: golpe.dano === undefined ? undefined : { ...golpe.dano, base: { formula: '40 + Vida que falta / 4' } } }))
      const lutadores = lutadoresDe([
        { ficha: comAs(brakka.ficha, [furia]), lado: 'a' },
        { ficha: bastiao.ficha, lado: 'b' },
      ])
      const balanco = rodarBalanco({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE, n: LUTAS, opcoes: OPCOES_DO_BALANCEADOR })
      expect(balanco.tecnicas.map((uma) => `${uma.quem}: ${uma.nome}`)).toContain('Brakka: Fúria Crescente')
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
