// @vitest-environment node
/**
 * L4 do laboratório de mecânicas (SOS, docs/design/laboratorio-de-mecanicas/PLANO.md §6), o caso do robô (regra do dono:
 * toda mecânica nova entra no balanceador; achado 4 do auditor do bloco 4): o "Só se" do multiplicador extra
 * (`COBERTURA_DO_MULTIPLICADOR_EXTRA`). Em 20 lutas do Brakka com a Execução (x2 só se o alvo estiver abaixo de 30%) contra
 * o Bastião, o dano dobra só nos golpes em que o alvo já estava abaixo de 30%. E o "pelas costas" (`alvoDeCostas`,
 * `COBERTURA_DOS_REQUISITOS_DO_SO_SE`): B7b do balanceador, com o mapa as fichas têm frente, e dobra só nas costas. E o "soma
 * +N" (achado 7 do auditor do bloco 5): o Peso (+20, sem "Só se") chega em todo golpe. 3 testes.
 */
import { describe, expect, it } from 'vitest'
import { MULTIPLICADOR_DA_CARGA } from '../batalha/combate'
import type { MultiplicadorExtra } from '../batalha/mecanica/modelo'
import type { Personagem } from '../personagem'
import { vidasDaCena } from '../vidaDaFicha'
import { bastiao, brakka, comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { atrasDaFrente, pegadaDaCasa } from '../batalha/area'
import { CENA_DO_TREINO, comecarLuta, retomarLuta, type LutaEmAndamento } from './lutaAutomatica'
import type { FrentesDaLuta, PosicoesDaLuta } from './mesaEmMemoria'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** A semente e as lutas dos casos do laboratório no balanceador (`roboDaFormula.test.ts`). */
const SEMENTE = 3012
const LUTAS = 20
/** B7b: as lutas que começam com o Bastião de costas (cada uma dá vários golpes pelas costas). */
const LUTAS_DE_COSTAS = 5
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
  /** B7b: quem bateu estava atrás da frente do alvo; `null` = a luta sem mapa. */
  costas: boolean | null
  /** B7c (g): a carga do Concentrar que o golpe gastou (0 a 3; `MULTIPLICADOR_DA_CARGA`). */
  carga: number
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

/** B7b: com o mapa, as casas e as frentes de começo (ausente = as de sempre: cada ficha olha para o meio da grade). */
interface ComMapa {
  posicoes?: PosicoesDaLuta
  frentes?: FrentesDaLuta
}

/** Quem ataca (`de`) está atrás da frente do alvo, pela mesa de agora; `null` = a luta sem mapa (sem frente). */
function pelasCostas(luta: LutaEmAndamento, de: string, alvo: string): boolean | null {
  const posicao = luta.mesa().posicaoDoToken
  const doAlvo = posicao?.(CENA_DO_TREINO, alvo) ?? null
  const deQuem = posicao?.(CENA_DO_TREINO, de) ?? null
  if (doAlvo === null || deQuem === null || doAlvo.direcao === null) return null
  return atrasDaFrente(pegadaDaCasa(doAlvo.casa), doAlvo.direcao, pegadaDaCasa(deQuem.casa))
}

/** Cada golpe da Execução nas `lutas` lutas, passo a passo, com a vida do alvo (e, com o mapa, as costas) lidas antes do passo que o deu. */
function golpesDaExecucao(extras: readonly MultiplicadorExtra[], mapa?: ComMapa, lutas = LUTAS): GolpeVisto[] {
  const lutadores = lutadoresDe([
    { ficha: brakkaComAExecucao(extras), lado: 'a' },
    { ficha: bastiao.ficha, lado: 'b' },
  ])
  // B7d (a): o mapa virou padrão no balanceador; sem `mapa` aqui é a luta sem posição, como sempre foi neste teste.
  const opcoes = { ...OPCOES_DO_BALANCEADOR, mapa: mapa !== undefined }
  const vistos: GolpeVisto[] = []
  for (let n = 0; n < lutas; n += 1) {
    const comecada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes })
    const gravada = comecada.gravar()
    if (mapa?.posicoes !== undefined) gravada.posicoes = mapa.posicoes
    if (mapa?.frentes !== undefined) gravada.frentes = mapa.frentes
    const luta = mapa?.posicoes === undefined && mapa?.frentes === undefined ? comecada : retomarLuta(gravada, SISTEMA_DO_LABORATORIO, opcoes)
    const jaVistos = new Set<string>()
    for (;;) {
      const vidas = vidasDaCena(luta.mesa().tokens(), luta.mesa().personagens(), SISTEMA_DO_LABORATORIO)
      const costas = new Map(luta.mesa().tokens().map((token) => [token.id, pelasCostas(luta, 'treino_tok_a1', token.id)]))
      if (luta.passo() === null) break
      for (const golpe of luta.cena().turnos.golpes ?? []) {
        if (golpe.nome !== 'Execução' || jaVistos.has(golpe.id)) continue
        jaVistos.add(golpe.id)
        for (const alvo of golpe.alvos) {
          const vida = vidas.get(alvo.tokenId)
          if (vida === undefined || alvo.dano === null) continue
          vistos.push({ abaixo: vida.atual * 100 < vida.maximo * LIMIAR, dano: alvo.dano, costas: costas.get(alvo.tokenId) ?? null, carga: golpe.carga ?? 0 })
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
    'B7b: com o mapa, o "pelas costas" dobra só nas costas (as fichas viram para onde andam; o Bastião de costas para o Brakka)',
    () => {
      const costas = soOX2([{ id: 's1', tipo: 'alvoDeCostas' }])
      // Começo de sempre: os dois se olham e se encontram de frente. De costas: o Bastião olha para leste, o Brakka colado a oeste.
      const vistos = [
        ...golpesDaExecucao(costas, {}),
        ...golpesDaExecucao(costas, { posicoes: { treino_tok_a1: { col: 5, row: 3 }, treino_tok_b1: { col: 6, row: 3 } }, frentes: { treino_tok_b1: 'leste' } }, LUTAS_DE_COSTAS),
      ]
      const danos = (deCostas: boolean): number[] => [...new Set(vistos.filter((visto) => visto.costas === deCostas).map((visto) => visto.dano))].sort((a, b) => a - b)
      // B7c (g), apurado: de frente aparece também o 350, a carga 3 do Concentrar (x3,5, `MULTIPLICADOR_DA_CARGA`). Com o mapa
      // os dois começam longe; nas vezes em que nenhum golpe alcança, o robô concentra, e a Execução que chega gasta as 3
      // cargas. Não é defeito: todo golpe de frente é a base vezes a carga dele; o x2 do "Só se", nunca.
      const deFrente = danos(false)
      const soACarga = vistos.filter((visto) => visto.costas === false).every((visto) => visto.dano === BASE * (MULTIPLICADOR_DA_CARGA[visto.carga] ?? 1))
      expect([danos(true), deFrente.includes(BASE), deFrente.includes(BASE * 2), vistos.every((visto) => visto.costas !== null), soACarga]).toEqual([[BASE * 2], true, false, true, true])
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
