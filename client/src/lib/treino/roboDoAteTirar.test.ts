// @vitest-environment node
/**
 * Mecânica 16 no balanceador (regra do dono: toda mecânica nova entra no robô; `COBERTURA_DOS_GATILHOS_NOVOS`,
 * 'condicao:ateTirar'): a condição que o gatilho de uma passiva põe "até tirarem" atravessa a vez do alvo e sai quando
 * quem pôs usa a técnica que a gasta (o "tira condições" pelo nome). Em lutas automáticas: o Ímã acerta, o gatilho (uma
 * vez por batalha) põe a condição no Alvo, a vez do Alvo passa com ela, e a Descarga a tira.
 * Fichas, técnicas e a condição inventadas. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { condicaoDaFabrica } from '../condicoes/fabrica'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import type { CondicaoPropria } from '../../types/map'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 1612
const LUTAS = 5
/** 5 lutas curtas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 120_000
const CONDICAO = 'Imantado de Treino'
const DESCARGA = 'Descarga Inventada'
/** O dano da Descarga: acima da mão nua, para o robô escolhê-la; o Alvo aguenta várias rodadas. */
const DANO_DA_DESCARGA = 150

const ENRAIZADO = condicaoDaFabrica('enraizado')
if (ENRAIZADO === null) throw new Error('sem o Enraizado de fábrica')

/** A condição do catálogo da luta: até tirarem, sem peças (não muda a luta, só fica). */
const IMANTADO: CondicaoPropria = { id: 'cond_imantado_robo', nome: CONDICAO, cor: ENRAIZADO.cor, simbolo: ENRAIZADO.simbolo, tipo: 'negativa', pecas: [], prazo: { modo: 'ateTirar', deNovo: 'renova', umAlvo: true }, saidas: [] }

/** O Ímã: o gatilho que põe a condição até tirarem (uma vez por batalha) e a Descarga que a gasta. */
function ima(): Personagem {
  const base = ficha('Ímã de Treino', { forca: 40, agilidade: 90, resistencia: 40 }, { hp: 600, sp: 200, escudo: 0 }, {})
  const gatilho = tecnica('Gatilho de Treino', base, (modelo) => ({
    ...modelo,
    uso: 'passiva',
    acao: 'livre',
    custos: [],
    limite: {},
    dano: undefined,
    alvo: { quem: 'si', forma: { tipo: 'um' } },
    teste: { tipo: 'naoErra' },
    efeitos: [],
    pecas: [{ tipo: 'gatilho', quando: 'aoAcertar', n: 1, vezes: 'umaPorBatalha', pergunta: false, efeitos: [{ tipo: 'condAlvo', condicao: { nome: CONDICAO, turnos: 1 }, ateTirar: true }] }],
  }))
  const descarga = tecnica(DESCARGA, base, (golpe) => ({
    ...golpe,
    acao: 'simples',
    custos: [],
    limite: {},
    teste: { tipo: 'naoErra' },
    dano: comDano(golpe, DANO_DA_DESCARGA),
    efeitos: [{ tipo: 'tirarSelos', quais: { nomes: [CONDICAO] } }],
  }))
  return comAs(base, [gatilho, descarga])
}

const alvo = (): Personagem => ficha('Alvo de Treino', { forca: 10, agilidade: 10, resistencia: 10 }, { hp: 900, sp: 100, escudo: 0 }, {})

/** Em quantas lutas a condição passou pela vez de quem a tem e, depois, saiu numa linha da Descarga. */
function oQueAsLutasViram(): { atravessou: number; saiuNaDescarga: number; asDuas: number } {
  const lutadores = lutadoresDe([
    { ficha: ima(), lado: 'a' },
    { ficha: alvo(), lado: 'b' },
  ])
  const vistos = { atravessou: 0, saiuNaDescarga: 0, asDuas: 0 }
  for (let n = 0; n < LUTAS; n += 1) {
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR, catalogo: [IMANTADO] })
    let atravessou = false
    let saiu = false
    let antes: { comACondicao: string | null; vezDoToken: string | null } = { comACondicao: null, vezDoToken: null }
    while (luta.passo() !== null) {
      const { turnos, registro } = luta.cena()
      const comACondicao = (turnos.selos ?? []).find((selo) => selo.nome === CONDICAO)?.tokenId ?? null
      const vezDoToken = turnos.cartas.find((carta) => carta.id === turnos.vez)?.tokenId ?? null
      // A vez de quem tem a condição acabou (a vez andou para outro) e ela ficou.
      if (antes.comACondicao !== null && antes.vezDoToken === antes.comACondicao && vezDoToken !== antes.vezDoToken && comACondicao === antes.comACondicao) atravessou = true
      // Saiu: tinha, não tem, e a linha nova é a Descarga tirando.
      const recentes = registro.slice(-3).map((linha) => linha.texto)
      if (antes.comACondicao !== null && comACondicao === null && recentes.some((texto) => texto.includes(DESCARGA) && texto.includes(`tirou ${CONDICAO}`))) saiu = true
      antes = { comACondicao, vezDoToken }
    }
    if (atravessou) vistos.atravessou += 1
    if (saiu) vistos.saiuNaDescarga += 1
    if (atravessou && saiu) vistos.asDuas += 1
  }
  return vistos
}

describe('mecânica 16 no robô: a condição do gatilho "até tirarem"', () => {
  it(
    'em 5 lutas a condição atravessa a vez do alvo e sai quando quem pôs usa a técnica que a gasta',
    () => {
      const vistos = oQueAsLutasViram()
      expect.soft(vistos.atravessou, 'lutas em que a condição passou pela vez do alvo').toBeGreaterThanOrEqual(3)
      expect.soft(vistos.saiuNaDescarga, 'lutas em que a Descarga tirou a condição').toBeGreaterThanOrEqual(3)
      expect(vistos.asDuas, 'lutas com as duas coisas').toBeGreaterThanOrEqual(3)
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
