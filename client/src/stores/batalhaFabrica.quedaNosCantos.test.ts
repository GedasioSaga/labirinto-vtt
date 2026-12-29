// @vitest-environment node
/**
 * A QUEDA NOS CANTOS (29/12/2026): os lugares em que "está caindo agora?" era decidido duas vezes, ou julgado depois de a
 * cena já ter marcado a pessoa como caída. A bancada é a de `batalhaFabrica.queda.testkit.ts`; o caminho comum mora em
 * `batalhaFabrica.queda.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import type { Personagem } from '../lib/personagem'
import { ativar, atacar, batalha, caido, cena, CENA, fase, FRACO, HEROI, MESTRE, naVezDe, passar, pirata, PIRATA, queSegura, token, type Prova } from './batalhaFabrica.queda.testkit'

const LIGEIRO = 'Ligeiro'
/** Joga antes da Heroína: ela fica por último na ordem. */
const ligeiro = (): Personagem => ficha(LIGEIRO, { ...FRACO, agilidade: 40 }, { hp: 2000, sp: 50, escudo: 0 }, {})

const contra = (rival: Personagem): Prova => batalha([{ ficha: queSegura(), lado: 'a' }, { ficha: rival, lado: 'b' }])
const daVez = (prova: Prova): string | undefined => cena(prova).turnos.cartas.find((carta) => carta.id === cena(prova).turnos.vez)?.nome

/** `quem` bate e ninguém responde a REAÇÃO: o golpe fica esperando a virada da rodada. */
function baterSemResposta(prova: Prova, quem: string): void {
  expect(prova.loja.getState().agir(CENA, MESTRE, naVezDe(prova, quem), atacar([token(prova)]))).toBe(true)
}

describe('cair na virada da rodada, pelo golpe que ninguém respondeu', () => {
  it('a última da ordem: a pergunta abre e espera a vez dela, em vez de vencer na mesma virada', () => {
    const prova = contra(ligeiro())
    baterSemResposta(prova, LIGEIRO)
    naVezDe(prova, HEROI)
    passar(prova)
    expect([daVez(prova), fase(prova), caido(prova)]).toEqual([LIGEIRO, 'pergunta', false])
    expect([ativar(prova), fase(prova)]).toEqual([true, 'dePe'])
  })

  it('a primeira da ordem: ganha a vez com a pergunta aberta, e só cai se a vez dela acabar sem resposta', () => {
    const prova = contra(pirata())
    baterSemResposta(prova, PIRATA)
    naVezDe(prova, HEROI)
    naVezDe(prova, PIRATA)
    passar(prova)
    expect([daVez(prova), fase(prova)]).toEqual([HEROI, 'pergunta'])
    passar(prova)
    expect([fase(prova), caido(prova)]).toEqual(['caiu', true])
  })
})
