// @vitest-environment node
/**
 * L4 do laboratório de mecânicas, nº 9b (FOR 2, docs/design/laboratorio-de-mecanicas/PLANO.md §6), o caso do robô (regra
 * do dono: toda mecânica nova entra no balanceador): a Prece da Clériga cura "Vida que falta do alvo / 2", a conta que
 * fecha alvo a alvo na store. Antes ela era recusada ("o mestre precisa conferir a fórmula da cura") e o robô nunca a
 * via sair; agora, em 20 lutas, ela aparece nas "mais usadas". 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { bastiao, brakka, cleriga, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { rodarBalanco } from './balanceador'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** A semente e as lutas dos casos do laboratório no balanceador (`roboDaFormula.test.ts`). */
const SEMENTE = 3012
const LUTAS = 20
/** 20 lutas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 60_000

describe('L4 (FOR, nº 9b): o robô e a cura pela vida que falta do alvo', () => {
  it(
    'em 20 lutas do balanceador, a Clériga cura o Bastião com a Prece e ela aparece nas mais usadas',
    () => {
      const prece = tecnica('Prece', cleriga.ficha, (golpe): MecanicaV1 => ({
        ...golpe,
        custos: [],
        alvo: { quem: 'aliados', forma: { tipo: 'varios', max: 3 } },
        teste: { tipo: 'naoErra' },
        dano: undefined,
        efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: 'Vida que falta do alvo / 2' }, emQuem: 'alvo' }],
      }))
      const lutadores = lutadoresDe([
        { ficha: { ...cleriga.ficha, abas: { ...cleriga.ficha.abas, [ABA_DAS_TECNICAS]: [prece] } }, lado: 'a' },
        { ficha: bastiao.ficha, lado: 'a' },
        { ficha: brakka.ficha, lado: 'b' },
      ])
      const balanco = rodarBalanco({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE, n: LUTAS, opcoes: OPCOES_DO_BALANCEADOR })
      expect(balanco.tecnicas.map((uma) => `${uma.quem}: ${uma.nome}`)).toContain('Clériga: Prece')
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
