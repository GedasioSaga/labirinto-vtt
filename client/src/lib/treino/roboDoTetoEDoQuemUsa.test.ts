// @vitest-environment node
/**
 * G1 e G2 do kit magnético (docs/design/kit-magnetico/PLANO.md §10), os casos do robô (regra do dono: toda opção nova entra
 * no balanceador). O teto da rodada somando todas as regras e a etiqueta na ficha de quem ataca são do motor: o robô não
 * decide nada, e a luta de teste passa pelo mesmo host. Com a Carga do Brakka subindo ao acertar E ao apanhar, o teto 1
 * segura o nível no número da rodada em toda luta; com a regra "ao apanhar de quem é Metálico", só o Bastião Metálico sobe
 * a Carga. 2 testes.
 */
import { describe, expect, it } from 'vitest'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../batalha/requisitos/modelo'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'
import { bastiao, brakka, comAs, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { comecarLuta } from './lutaAutomatica'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** A semente dos casos do laboratório no balanceador (`roboDaFormula.test.ts`). */
const SEMENTE = 3012
const LUTAS = 10
/** 20 lutas por teste: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 120_000
/** O máximo alto: a Carga nunca para no teto do medidor antes do fim da luta. */
const MAXIMO = 99

function cartaoDaCarga(sobe: AcumuladorDaFicha['sobe'], sobePorRodada?: number): CartaoDaFicha {
  const acumulador: AcumuladorDaFicha = { v: VERSAO_DO_ACUMULADOR, id: 'acu_carga', nome: 'Carga Magnética', maximo: MAXIMO, sobe, desce: [{ quando: 'fimDaBatalha' }], ganho: { ganho: 'nada' }, ...(sobePorRodada === undefined ? {} : { sobePorRodada }) }
  return { ...novoCartao('Carga Magnética'), acumulador: { ...acumulador } }
}

/** Em `LUTAS` lutas do Brakka (com a Carga) contra o `rival`, passo a passo: o maior nível e se passou alguma vez do número da rodada. */
function lutas(carga: CartaoDaFicha, rival: Personagem): { maior: number; passouDaRodada: boolean } {
  const lutadores = lutadoresDe([
    { ficha: comAs(brakka.ficha, [carga]), lado: 'a' },
    { ficha: rival, lado: 'b' },
  ])
  let maior = 0
  let passouDaRodada = false
  for (let n = 0; n < LUTAS; n += 1) {
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
    while (luta.passo() !== null) {
      const { turnos } = luta.cena()
      for (const combate of Object.values(turnos.combate ?? {})) {
        const nivel = combate.acumuladores?.acu_carga ?? 0
        maior = Math.max(maior, nivel)
        if (nivel > turnos.rodada) passouDaRodada = true
      }
    }
  }
  return { maior, passouDaRodada }
}

describe('G1 e G2: o robô e a Carga com o teto da rodada e a etiqueta de quem ataca', () => {
  it(
    'G1: subindo ao acertar e ao apanhar com o teto 1 somando tudo, a Carga sobe e nunca passa do número da rodada',
    () => {
      const { maior, passouDaRodada } = lutas(cartaoDaCarga([{ quando: 'acerta', quanto: 1 }, { quando: 'apanha', quanto: 1 }], 1), bastiao.ficha)
      expect([maior > 0, passouDaRodada]).toEqual([true, false])
    },
    TEMPO_DAS_LUTAS_MS,
  )
  it(
    'G2: a Carga que sobe ao apanhar de quem é Metálico sobe contra o Bastião Metálico e não sobe contra o de sempre',
    () => {
      const carga = cartaoDaCarga([{ quando: 'apanha', quanto: 1, se: { em: 'todo', etiqueta: 'Metálico', etiquetaEm: 'quemUsa' } }])
      const metalico = lutas(carga, { ...bastiao.ficha, etiquetas: ['Metálico'] })
      const deSempre = lutas(carga, bastiao.ficha)
      expect([metalico.maior > 0, deSempre.maior]).toEqual([true, 0])
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
