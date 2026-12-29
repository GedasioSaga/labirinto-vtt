// @vitest-environment node
/**
 * A QUEDA DESFEITA (29/12/2026): o Desfazer da vez, do golpe e da queda, cada um sozinho e em sequência, e jogar de novo por
 * cima (a batalha não tem Refazer: passar ou bater de novo é o refazer dela). E a pergunta que ficou de quem saiu da luta,
 * ou da batalha que acabou.
 */
import { describe, expect, it } from 'vitest'
import { combatentesIniciais, jaCaiuNaBatalha } from '../lib/batalha/turnos'
import { quedaDoRobo, temPerguntaDaQueda } from '../lib/treino/doRobo/queda'
import { ativar, batalha, bater, cair, cena, CENA, comPeca, contraUm, derrubados, doModelo, fase, HEROI, heroina, MESTRE, naVezDe, pessoa, PIRATA, queSegura, recurso, selosDe, token, type Prova } from './batalhaFabrica.queda.testkit'

const RIVAL = 'Rival'
const contraORival = (vida = 1): Prova => batalha([{ ficha: queSegura(HEROI, 100, comPeca({ vida })), lado: 'a' }, { ficha: heroina((dono) => doModelo('depoisDeDerrubar', 'Fúria', dono), RIVAL), lado: 'b' }])

/** Desfaz a última linha de pé que tem este texto (ou é deste tipo). */
function desfazer(prova: Prova, qual: string): void {
  const linha = [...cena(prova).registro].reverse().find((candidata) => candidata.desfeita === undefined && (candidata.tipo === qual || candidata.texto.includes(qual)))
  if (linha === undefined) throw new Error(`sem a linha "${qual}"`)
  expect(prova.loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
}
const jaCaiu = (prova: Prova): boolean => jaCaiuNaBatalha(cena(prova).turnos, token(prova), pessoa(prova).id)
/** A conta inteira da queda: a vida, o SP, a fase, os selos, o derrubado de quem bateu e o "já caiu". */
const conta = (prova: Prova): unknown[] => [recurso(prova, 'hp'), recurso(prova, 'sp'), fase(prova) ?? 'inteiro', selosDe(prova).includes('De pé'), derrubados(prova, RIVAL), jaCaiu(prova)]

const INTEIRA = [300, 100, 'inteiro', false, 0, false]
const PERGUNTANDO = [0, 100, 'pergunta', false, 0, false]

describe('desfazer', () => {
  // Com 0 de vida (a peça deixa), a ficha sem o selo já contaria como caída no meio do Desfazer.
  it.each([1, 0])('a vez em que o tempo de pé acabou, com %i de vida: passar de novo a derruba outra vez, com o derrubado contado uma vez', (vida) => {
    const prova = contraORival(vida)
    bater(prova, RIVAL, [HEROI])
    ativar(prova)
    for (let vezes = 0; vezes < 3; vezes += 1) naVezDe(prova, HEROI, true)
    const ultimaVez = conta(prova)
    naVezDe(prova, RIVAL)
    const caiu = [0, 50, 'caiu', false, 1, true]
    expect(conta(prova)).toEqual(caiu)
    desfazer(prova, 'vez')
    expect(conta(prova)).toEqual(ultimaVez)
    naVezDe(prova, RIVAL)
    expect(conta(prova)).toEqual(caiu)
  })

  it('o golpe leva junto a queda que veio dele, a queda sozinha volta à pergunta, e bater de novo pergunta de novo', () => {
    const prova = contraORival()
    bater(prova, RIVAL, [HEROI])
    expect([conta(prova), cair(prova), conta(prova)]).toEqual([PERGUNTANDO, true, [0, 100, 'caiu', false, 1, true]])
    // Só a queda; e, com ela de volta, o golpe.
    desfazer(prova, 'caiu')
    expect(conta(prova)).toEqual(PERGUNTANDO)
    cair(prova)
    desfazer(prova, 'golpe')
    expect(conta(prova)).toEqual(INTEIRA)
    // De novo, agora ativando e pagando um turno: o golpe desfeito devolve também o preço e o turno.
    bater(prova, RIVAL, [HEROI])
    expect([conta(prova), ativar(prova)]).toEqual([PERGUNTANDO, true])
    naVezDe(prova, HEROI)
    expect(conta(prova)).toEqual([1, 70, 'dePe', true, 0, false])
    desfazer(prova, 'golpe')
    expect(conta(prova)).toEqual(INTEIRA)
  })
})

describe('a pergunta sem ninguém para responder', () => {
  it('quem sai da ordem com ela aberta não prende o robô nem a mesa; desfazer a saída a devolve', () => {
    const prova = contraUm(queSegura())
    bater(prova, PIRATA, [HEROI])
    const doToken = token(prova)
    expect(prova.loja.getState().tirarCombatente(CENA, doToken)).toBe(true)
    const { turnos } = cena(prova)
    expect([temPerguntaDaQueda(turnos), quedaDoRobo(turnos, () => true), prova.loja.getState().responderQueda(CENA, MESTRE, { tokenId: doToken, cartaoId: null })]).toEqual([false, null, false])
    desfazer(prova, 'saiu da luta')
    expect([temPerguntaDaQueda(cena(prova).turnos), ativar(prova), fase(prova)]).toEqual([true, true, 'dePe'])
  })

  it('a batalha que acaba com ela aberta a leva embora: a ficha fica com 0, e a batalha nova não pergunta de novo', () => {
    const prova = contraUm(queSegura())
    bater(prova, PIRATA, [HEROI])
    const { loja, mesa } = prova
    loja.getState().desligar(CENA)
    expect([loja.getState().cenas[CENA], recurso(prova, 'hp')]).toEqual([undefined, 0])
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map(({ id }) => id))), regras: null, desempate: 'd20' })
    naVezDe(prova, PIRATA)
    expect([fase(prova), temPerguntaDaQueda(cena(prova).turnos)]).toEqual(['caiu', false])
  })
})
