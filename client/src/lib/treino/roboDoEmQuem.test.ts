// @vitest-environment node
/**
 * L4 do laboratório de mecânicas (EMQ, docs/design/laboratorio-de-mecanicas/PLANO.md §6), o caso do robô (regra do dono:
 * toda mecânica nova entra no balanceador): a técnica de golpe que também tira uma condição do inimigo (o Choque Térmico
 * da Lyra: 45 de dano e tira o Queimando) é um golpe para o robô, não uma cura de aliado. Em 20 lutas contra o Brakka, ela
 * aparece nas "mais usadas". O caso do motor: lib/batalha/emQuemPorEfeito.test.ts. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { brakka, comAs, comDano, lyra, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { rodarBalanco } from './balanceador'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** A semente e as lutas dos casos do laboratório no balanceador (`roboDaReacao.test.ts`). */
const SEMENTE = 3012
const LUTAS = 20
/** 20 lutas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 60_000

describe('L4 (EMQ): o robô e o tirar condições no inimigo', () => {
  it(
    'em 20 lutas do balanceador, a Lyra usa o Choque Térmico (dano e tira o Queimando do inimigo) e ele aparece nas mais usadas',
    () => {
      const choque = tecnica('Choque Térmico', lyra.ficha, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, 45), efeitos: [{ tipo: 'tirarSelos', quais: { nomes: ['Queimando'] } }] }))
      const lutadores = lutadoresDe([
        { ficha: comAs(lyra.ficha, [choque]), lado: 'a' },
        { ficha: brakka.ficha, lado: 'b' },
      ])
      const balanco = rodarBalanco({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE, n: LUTAS, opcoes: OPCOES_DO_BALANCEADOR })
      expect(balanco.tecnicas.map((uma) => `${uma.quem}: ${uma.nome}`)).toContain('Lyra: Choque Térmico')
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
