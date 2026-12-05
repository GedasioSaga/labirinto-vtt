// @vitest-environment node
/**
 * L4 do laboratório de mecânicas (SOS 1 e 2, docs/design/laboratorio-de-mecanicas/PLANO.md §6), o caso do robô (regra do
 * dono: toda mecânica nova entra no balanceador): o "Enquanto" da passiva (`COBERTURA_DO_ENQUANTO_DA_PASSIVA`). Em 20
 * lutas do Brakka com o Limiar Sangrento (+20 de Força enquanto a vida dele estiver abaixo de 30%) contra o Bastião, o
 * Golpe da Força (Força + 25) sai com os +20 só nos golpes em que o Brakka já estava abaixo de 30%. Ele começa a 33%,
 * então cruza o limiar no meio da luta.
 * Bloco 18 (linhas 9 e 9b, a parte do robô do (e)): o "Enquanto a técnica X estiver ligada" no retrato do robô. O robô
 * escolhe pelo dano que a tela mostraria (`tecnicasNoMenu` com o bônus das passivas); sem a ordem da batalha, a Força da
 * Fúria ficava "não sei" na conta dele (85 no Golpe da Força), e ele batia com o Golpe Firme (95), enquanto o host dava 105.
 * 2 testes.
 */
import { describe, expect, it } from 'vitest'
import { vidasDaCena } from '../vidaDaFicha'
import { brakkaComOLimiar, DANO_DO_GOLPE_DA_FORCA, LIMIAR_DO_LIMIAR } from '../laboratorio/limiarSangrento.testkit'
import { bastiao, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { comecarLuta } from './lutaAutomatica'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'
import { brakkaDaFuriaComDoisGolpes, DANO_DA_FORCA, DANO_DO_GOLPE_FIRME, FORCA_DA_FURIA } from './enquantoLigada.testkit'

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

/** As lutas do caso da Fúria: o 1º golpe do Brakka sai na 1ª vez dele (sem mapa), igual em toda semente. */
const LUTAS_DA_FURIA = 3
const GOLPES_DA_FURIA = new Set(['Golpe da Força', 'Golpe Firme', 'Golpe Sangrento'])

/** O 1º golpe do Brakka (nome e dano) em cada luta contra o Bastião, sem repetir. */
function primeirosGolpesDaFuria(ligada: boolean): string[] {
  const lutadores = lutadoresDe([
    { ficha: brakkaDaFuriaComDoisGolpes(ligada), lado: 'a' },
    { ficha: bastiao.ficha, lado: 'b' },
  ])
  const vistos = new Set<string>()
  for (let n = 0; n < LUTAS_DA_FURIA; n += 1) {
    // `mapa: false`: o golpe sai na 1ª vez, sem andar (como o caso do Limiar).
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false } })
    const brakkaTok = luta.mesa().vagas().find((vaga) => vaga.lado === 'a')?.tokenId
    while (luta.passo() !== null) {
      const golpe = (luta.cena().turnos.golpes ?? []).find((candidato) => candidato.atacanteTokenId === brakkaTok && GOLPES_DA_FURIA.has(candidato.nome))
      if (golpe === undefined) continue
      vistos.add(`${golpe.nome} ${golpe.alvos[0]?.dano ?? 'sem dano'}`)
      break
    }
  }
  return [...vistos]
}

describe('L4 (SOS 1 e 2): o robô e o "Enquanto" da passiva', () => {
  it(
    'bloco 18: com a Fúria ligada, o robô conta a Força da Fúria e bate com o Golpe da Força (105); desligada, com o Golpe Firme',
    () => {
      expect([primeirosGolpesDaFuria(true), primeirosGolpesDaFuria(false)]).toEqual([[`Golpe da Força ${DANO_DA_FORCA + FORCA_DA_FURIA}`], [`Golpe Firme ${DANO_DO_GOLPE_FIRME}`]])
    },
    TEMPO_DAS_LUTAS_MS,
  )

  it(
    'o Limiar Sangrento soma +20 de Força só nos golpes em que o Brakka já estava abaixo de 30% (20 lutas)',
    () => {
      expect(danosDoGolpeDaForca()).toEqual({ abaixo: [DANO_DO_GOLPE_DA_FORCA + LIMIAR_DO_LIMIAR], acima: [DANO_DO_GOLPE_DA_FORCA] })
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
