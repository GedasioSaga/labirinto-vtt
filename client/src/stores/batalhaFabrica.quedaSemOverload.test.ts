// @vitest-environment node
/**
 * A QUEDA SEM OVERLOAD (pedido de 29/12/2026: "tem como fazer tambem sem ser overload?"): os modelos "Segunda chance" e
 * "Golpe por derrubados" na store do app, do golpe que derruba até a queda de verdade, com cada Ação que o editor deixa
 * escolher. Nada do que é só do Overload vale aqui: nem o cansaço, nem o "uma por batalha", nem o golpe que não erra.
 */
import { describe, expect, it } from 'vitest'
import type { MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import { trocarUso } from '../lib/batalha/mecanica/modelos'
import type { Personagem } from '../lib/personagem'
import { ativar, batalha, bater, cena, CENA, contraUm, doModelo, fase, HEROI, heroina, MESTRE, naVezDe, passar, pessoa, pirata, PIRATA, recurso, selosDe, token, vidaNaFicha, type Prova } from './batalhaFabrica.queda.testkit'

const TECNICA = 'Última Força'

/** Cada Ação que a linha Ação do editor oferece (a Passiva fica de fora: o editor a recusa com o motivo). */
const ACOES: Readonly<Record<string, (mecanica: MecanicaV1) => MecanicaV1>> = {
  livre: (mecanica) => ({ ...mecanica, acao: 'livre' }),
  simples: (mecanica) => ({ ...mecanica, acao: 'simples' }),
  completa: (mecanica) => ({ ...mecanica, acao: 'completa' }),
  movimento: (mecanica) => ({ ...mecanica, acao: 'movimento' }),
  reacao: (mecanica) => trocarUso(mecanica, 'reacao'),
  naVezOuReacao: (mecanica) => trocarUso(mecanica, 'ativaOuReacao'),
  manter: (mecanica) => trocarUso(mecanica, 'manter'),
}

const comAAcao = (mudar: (mecanica: MecanicaV1) => MecanicaV1): Personagem => heroina((dono) => doModelo('segundaChance', TECNICA, dono, mudar))
const combateDe = (prova: Prova) => cena(prova).turnos.combate?.[pessoa(prova).id]
/** O cartão e o registro inteiros, como a mesa os lê. */
const tudoEscrito = (prova: Prova): string => JSON.stringify([pessoa(prova).abas, cena(prova).registro.map((linha) => [linha.texto, linha.publico])])

/** Cai pelo selo que queima, no começo da própria vez: a pergunta abre com a vez dela na mão. */
function cairNaPropriaVez(prova: Prova): void {
  naVezDe(prova, PIRATA)
  vidaNaFicha(prova, 1)
  expect(prova.loja.getState().porSelo(CENA, token(prova), { nome: 'Queimando', turnos: 1 })).toBe(true)
  naVezDe(prova, HEROI)
  const queima = (cena(prova).turnos.selos ?? []).find((selo) => selo.nome === 'Queimando')?.id ?? ''
  expect(prova.loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', tokenId: token(prova), cartaoId: queima, aplicar: true })).toBe(true)
}

describe('a técnica da queda que não é Overload', () => {
  it('em cada Ação: pergunta, paga, fica de pé sem gastar a ação da vez, cai no dado que falha, e a segunda queda segue os usos', () => {
    const conta = (mudar: (mecanica: MecanicaV1) => MecanicaV1, limite: MecanicaV1['limite']) => {
      const prova = contraUm(comAAcao((mecanica) => mudar({ ...mecanica, limite })))
      cairNaPropriaVez(prova)
      const naPergunta = fase(prova)
      expect(ativar(prova)).toBe(true)
      const ativada = [fase(prova), recurso(prova, 'sp')]
      // A ação da vez segue inteira: ela ataca depois de ativar.
      bater(prova, HEROI, [PIRATA], 10)
      naVezDe(prova, HEROI, true)
      const noTurno = [fase(prova), recurso(prova, 'sp')]
      prova.dado.valor = 1
      naVezDe(prova, HEROI, true)
      const noDado = fase(prova)
      vidaNaFicha(prova, 300)
      bater(prova, PIRATA, [HEROI])
      expect(tudoEscrito(prova)).not.toMatch(/overload/i)
      return { naPergunta, ativada, noTurno, noDado, segundaQueda: fase(prova), overload: combateDe(prova)?.overload === true, selos: selosDe(prova) }
    }
    const sempre = { naPergunta: 'pergunta', ativada: ['dePe', 80], noTurno: ['dePe', 70], noDado: 'caiu', overload: false, selos: [] }
    for (const [acao, mudar] of Object.entries(ACOES)) {
      expect(conta(mudar, { usosPorBatalha: 1 }), `${acao}, 1 uso`).toEqual({ ...sempre, segundaQueda: 'caiu' })
      expect(conta(mudar, {}), `${acao}, sem limite`).toEqual({ ...sempre, segundaQueda: 'pergunta' })
    }
  })

  it('por derrubados: fechada até o terceiro, depois é um golpe que o alvo pode defender, uma vez por batalha e sem cansaço', () => {
    const capangas = ['Capanga 1', 'Capanga 2', 'Capanga 3']
    const prova = batalha([{ ficha: heroina((dono) => doModelo('golpePorDerrubados', TECNICA, dono)), lado: 'a' }, ...capangas.map((nome) => ({ ficha: pirata(nome, 1), lado: 'b' as const })), { ficha: pirata(), lado: 'b' }])
    const cartaoId = Object.values(pessoa(prova).abas).flat().find((cartao) => cartao.nome === TECNICA)?.id ?? ''
    const usar = (): boolean => prova.loja.getState().agir(CENA, MESTRE, naVezDe(prova, HEROI), { tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: token(prova, PIRATA), dano: 40 }], surpresa: false, perfurante: false, custo: null, acao: null })
    expect(usar()).toBe(false)
    bater(prova, HEROI, capangas)
    passar(prova)
    expect([usar(), cena(prova).turnos.golpes?.length, recurso(prova, 'sp')]).toEqual([true, 1, 70])
    const golpeId = cena(prova).turnos.golpes?.[0]?.id ?? ''
    expect(prova.loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId, tokenId: token(prova, PIRATA) })).toBe(true)
    naVezDe(prova, HEROI, true)
    expect([usar(), combateDe(prova)?.overload === true, selosDe(prova)]).toEqual([false, false, []])
    expect(tudoEscrito(prova)).not.toMatch(/overload/i)
  })

  it('usada na reação, antes de cair: o selo entra antes do dano e segura a queda deste mesmo golpe', () => {
    const { requisitos: _semTranca, ...livre } = doModelo('segundaChance', TECNICA, pirata(), (mecanica) => ({ ...trocarUso(mecanica, 'reacao'), reacao: { defesa: { tipo: 'fica', porcento: 90 } } }))
    const prova = contraUm(heroina(() => livre))
    expect(prova.loja.getState().agir(CENA, MESTRE, naVezDe(prova, PIRATA), { tipo: 'atacar', armaId: null, alvos: [{ tokenId: token(prova), dano: 900 }], surpresa: false, perfurante: false })).toBe(true)
    const golpeId = cena(prova).turnos.golpes?.[0]?.id ?? ''
    expect(prova.loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId, tokenId: token(prova), cartaoId: livre.id, saida: 'metade', custo: null })).toBe(true)
    expect([recurso(prova, 'hp'), fase(prova), selosDe(prova)]).toEqual([0, 'dePe', ['De pé']])
  })
})
