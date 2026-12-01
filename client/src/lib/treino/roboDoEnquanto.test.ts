// @vitest-environment node
/**
 * L4 do laboratório de mecânicas (SOS 1 e 2, docs/design/laboratorio-de-mecanicas/PLANO.md §6), o caso do robô (regra do
 * dono: toda mecânica nova entra no balanceador): o "Enquanto" da passiva (`COBERTURA_DO_ENQUANTO_DA_PASSIVA`). Em 20
 * lutas do Brakka com o Limiar Sangrento (+20 de Força enquanto a vida dele estiver abaixo de 30%) contra o Bastião, o
 * Golpe da Força (Força + 25) sai com os +20 só nos golpes em que o Brakka já estava abaixo de 30%. Ele começa a 33%,
 * então cruza o limiar no meio da luta. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { vidasDaCena } from '../vidaDaFicha'
import { brakkaComOLimiar, DANO_DO_GOLPE_DA_FORCA, LIMIAR_DO_LIMIAR } from '../laboratorio/limiarSangrento.testkit'
import { bastiao, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { comecarLuta } from './lutaAutomatica'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** A semente e as lutas dos casos do laboratório no balanceador (`roboDoSoSe.test.ts`). */
const SEMENTE = 3012
const LUTAS = 20
/** 20 lutas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 60_000
/** A vida de partida do Brakka: 200 de 600 (33%), logo acima do limiar. */
const VIDA_DE_PARTIDA = 200
const LIMIAR = 30

/** Os danos do Golpe da Força de cada lado do limiar (a vida do Brakka lida antes do passo que deu o golpe), sem repetir. */
function danosDoGolpeDaForca(): { abaixo: number[]; acima: number[] } {
  const lutadores = lutadoresDe([
    { ficha: brakkaComOLimiar(VIDA_DE_PARTIDA), lado: 'a' },
    { ficha: bastiao.ficha, lado: 'b' },
  ])
  const abaixo = new Set<number>()
  const acima = new Set<number>()
  for (let n = 0; n < LUTAS; n += 1) {
    // B7d (a): `mapa: false` porque o teste lê o dano de base do Golpe da Força; com o mapa (agora padrão) o começo longe
    // faz o robô concentrar, e o golpe que chega leva a carga (x3,5, a B7c (g)), que o `roboDoSoSe.test.ts` (2) já confere.
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false } })
    const jaVistos = new Set<string>()
    for (;;) {
      const vidas = vidasDaCena(luta.mesa().tokens(), luta.mesa().personagens(), SISTEMA_DO_LABORATORIO)
      if (luta.passo() === null) break
      for (const golpe of luta.cena().turnos.golpes ?? []) {
        if (golpe.nome !== 'Golpe da Força' || jaVistos.has(golpe.id)) continue
        jaVistos.add(golpe.id)
        const vida = vidas.get(golpe.atacanteTokenId)
        if (vida === undefined) continue
        for (const alvo of golpe.alvos) if (alvo.dano !== null && alvo.dano !== undefined) (vida.atual * 100 < vida.maximo * LIMIAR ? abaixo : acima).add(alvo.dano)
      }
    }
  }
  const ordem = (lista: Set<number>): number[] => [...lista].sort((a, b) => a - b)
  return { abaixo: ordem(abaixo), acima: ordem(acima) }
}

describe('L4 (SOS 1 e 2): o robô e o "Enquanto" da passiva', () => {
  it(
    'o Limiar Sangrento soma +20 de Força só nos golpes em que o Brakka já estava abaixo de 30% (20 lutas)',
    () => {
      expect(danosDoGolpeDaForca()).toEqual({ abaixo: [DANO_DO_GOLPE_DA_FORCA + LIMIAR_DO_LIMIAR], acima: [DANO_DO_GOLPE_DA_FORCA] })
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
