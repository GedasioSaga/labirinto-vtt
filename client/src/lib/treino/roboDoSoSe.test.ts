// @vitest-environment node
/**
 * L4 do laboratório de mecânicas (SOS, docs/design/laboratorio-de-mecanicas/PLANO.md §6), o caso do robô (regra do dono:
 * toda mecânica nova entra no balanceador; achado 4 do auditor do bloco 4): o "Só se" do multiplicador extra
 * (`COBERTURA_DO_MULTIPLICADOR_EXTRA`). Em 20 lutas do Brakka com a Execução (x2 só se o alvo estiver abaixo de 30%) contra
 * o Bastião, o dano dobra só nos golpes em que o alvo já estava abaixo de 30%. E o "pelas costas" (`alvoDeCostas`,
 * `COBERTURA_DOS_REQUISITOS_DO_SO_SE`): a luta de teste não tem mapa nem frente, então o "Só se" não liga nunca. E o "soma
 * +N" (achado 7 do auditor do bloco 5): o Peso (+20, sem "Só se") chega em todo golpe. 3 testes.
 */
import { describe, expect, it } from 'vitest'
import type { MultiplicadorExtra } from '../batalha/mecanica/modelo'
import type { Personagem } from '../personagem'
import { vidasDaCena } from '../vidaDaFicha'
import { bastiao, brakka, comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { comecarLuta } from './lutaAutomatica'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** A semente e as lutas dos casos do laboratório no balanceador (`roboDaFormula.test.ts`). */
const SEMENTE = 3012
const LUTAS = 20
/** 20 lutas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 60_000
/** O dano da Execução: acima dos 70 do Golpe Sangrento, para o robô (que bate com o mais forte) usá-la sempre. */
const BASE = 100
const LIMIAR = 30
/** O "+N" do Peso (`COBERTURA_DO_MULTIPLICADOR_EXTRA.soma`): somado na base antes de multiplicar. */
const SOMA_DO_PESO = 20

/** Um golpe da Execução: se o alvo estava abaixo de 30% antes dele, e o dano que chegou. */
interface GolpeVisto {
  abaixo: boolean
  dano: number
}

/** O x2 da Execução com o "Só se" dado. */
const soOX2 = (soSe: MultiplicadorExtra['soSe']): MultiplicadorExtra[] => [{ nome: 'Execução', vezes: 2, soSe }]

function brakkaComAExecucao(extras: readonly MultiplicadorExtra[]): Personagem {
  const execucao = tecnica('Execução', brakka.ficha, (golpe) => {
    const dano = comDano(golpe, BASE)
    if (dano === undefined) throw new Error('o modelo golpe veio sem dano')
    return { ...golpe, custos: [], dano: { ...dano, multiplicadores: { ...dano.multiplicadores, extra: [...extras] } } }
  })
  return comAs(brakka.ficha, [execucao])
}

/** Cada golpe da Execução nas `LUTAS` lutas, passo a passo, com a vida do alvo lida antes do passo que o deu. */
function golpesDaExecucao(extras: readonly MultiplicadorExtra[]): GolpeVisto[] {
  const lutadores = lutadoresDe([
    { ficha: brakkaComAExecucao(extras), lado: 'a' },
    { ficha: bastiao.ficha, lado: 'b' },
  ])
  const vistos: GolpeVisto[] = []
  for (let n = 0; n < LUTAS; n += 1) {
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
    const jaVistos = new Set<string>()
    for (;;) {
      const vidas = vidasDaCena(luta.mesa().tokens(), luta.mesa().personagens(), SISTEMA_DO_LABORATORIO)
      if (luta.passo() === null) break
      for (const golpe of luta.cena().turnos.golpes ?? []) {
        if (golpe.nome !== 'Execução' || jaVistos.has(golpe.id)) continue
        jaVistos.add(golpe.id)
        for (const alvo of golpe.alvos) {
          const vida = vidas.get(alvo.tokenId)
          if (vida === undefined || alvo.dano === null) continue
          vistos.push({ abaixo: vida.atual * 100 < vida.maximo * LIMIAR, dano: alvo.dano })
        }
      }
    }
  }
  return vistos
}

/** Os danos de cada lado do limiar, sem repetir. */
function danosPorLado(vistos: readonly GolpeVisto[]): { abaixo: number[]; acima: number[] } {
  const de = (abaixo: boolean): number[] => [...new Set(vistos.filter((visto) => visto.abaixo === abaixo).map((visto) => visto.dano))].sort((a, b) => a - b)
  return { abaixo: de(true), acima: de(false) }
}

describe('L4 (SOS): o robô e o "Só se" do multiplicador extra', () => {
  it(
    'em 20 lutas, a Execução dobra o dano só nos golpes em que o Bastião já estava abaixo de 30%',
    () => {
      expect(danosPorLado(golpesDaExecucao(soOX2([{ id: 's1', tipo: 'alvoVida', porcento: LIMIAR, lado: 'abaixo' }])))).toEqual({ abaixo: [BASE * 2], acima: [BASE] })
    },
    TEMPO_DAS_LUTAS_MS,
  )

  it(
    'em 20 lutas, o "pelas costas" nunca liga: a luta de teste não tem mapa nem frente (não sei = não dobra)',
    () => {
      const vistos = golpesDaExecucao(soOX2([{ id: 's1', tipo: 'alvoDeCostas' }]))
      expect([vistos.length > 0, [...new Set(vistos.map((visto) => visto.dano))]]).toEqual([true, [BASE]])
    },
    TEMPO_DAS_LUTAS_MS,
  )

  it(
    'em 20 lutas, o "soma +N" sem "Só se" (o Peso, +20) chega em todo golpe da Execução, na base',
    () => {
      const vistos = golpesDaExecucao([{ nome: 'Peso', vezes: 1, soma: SOMA_DO_PESO }])
      expect([vistos.length > 0, [...new Set(vistos.map((visto) => visto.dano))]]).toEqual([true, [BASE + SOMA_DO_PESO]])
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
