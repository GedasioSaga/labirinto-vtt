// @vitest-environment node
/**
 * A QUEDA NOS CANTOS (29/12/2026): os lugares em que "está caindo agora?" era decidido duas vezes, ou julgado depois de a
 * cena já ter marcado a pessoa como caída. A bancada é a de `batalhaFabrica.queda.testkit.ts`; o caminho comum mora em
 * `batalhaFabrica.queda.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../components/batalha/editor/gravarNoCartao'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { lerInvocacao } from '../lib/batalha/invocacao'
import type { MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import { guardarMecanica, mecanicaDoModelo } from '../lib/batalha/mecanica/modelos'
import { camposComTextoGerado } from '../lib/batalha/mecanica/textoGerado'
import { NOME_DO_CANSACO } from '../lib/batalha/recursosDaBatalha'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../lib/batalha/requisitos/modelo'
import type { CondicaoNaHabilidade } from '../lib/condicoes/modelo'
import { novoCartao, type CartaoDaFicha, type MecanicaGuardada, type Personagem } from '../lib/personagem'
import { SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import {
  ativar,
  atacar,
  batalha,
  bater,
  cair,
  caido,
  cena,
  CENA,
  comForma,
  comMais,
  comPeca,
  comRequisito,
  contraUm,
  derrubados,
  doModelo,
  fase,
  FRACO,
  HEROI,
  heroina,
  MESTRE,
  naVezDe,
  passar,
  pessoa,
  pirata,
  PIRATA,
  queSegura,
  recurso,
  selosDe,
  token,
  vidaNaFicha,
  type Prova,
} from './batalhaFabrica.queda.testkit'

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

/** Quem conta derrubados: a ficha do outro lado com o modelo que abre depois de derrubar. */
const RIVAL = 'Rival'
const rival = (): Personagem => heroina((dono) => doModelo('depoisDeDerrubar', 'Fúria', dono), RIVAL)

describe('uma queda, uma decisão só', () => {
  it('a técnica que pede um acumulador que sobe com este mesmo golpe abre, e o prêmio de quem bateu só sai quando ela cai', () => {
    const furia = { v: VERSAO_DO_ACUMULADOR, id: 'acu_raiva', nome: 'Raiva', maximo: 3, sobe: [{ quando: 'apanha', quanto: 1 }], desce: [], ganho: { ganho: 'nada' } } satisfies AcumuladorDaFicha
    const dona = heroina((dono) => comRequisito(doModelo('segurarAQueda', 'Última Força', dono), { id: 'raiva', tipo: 'contador', acumulador: { id: furia.id, nome: furia.nome }, nivel: 1 }))
    const prova = batalha([{ ficha: comMais(dona, [{ ...novoCartao('Raiva'), acumulador: { ...furia } }]), lado: 'a' }, { ficha: rival(), lado: 'b' }])
    bater(prova, RIVAL, [HEROI])
    expect([fase(prova), derrubados(prova, RIVAL)]).toEqual(['pergunta', 0])
    cair(prova)
    expect([fase(prova), derrubados(prova, RIVAL)]).toEqual(['caiu', 1])
  })

  it('a técnica que o mapa fecha (aliado perto demais) não abre pergunta, e quem bateu leva o derrubado na hora', () => {
    const dona = heroina((dono) => comRequisito(doModelo('segurarAQueda', 'Última Força', dono), { id: 'sozinha', tipo: 'sozinho', casas: 12 }))
    const prova = batalha([{ ficha: dona, lado: 'a' }, { ficha: pirata('Amiga'), lado: 'a' }, { ficha: rival(), lado: 'b' }], { mapa: true })
    bater(prova, RIVAL, [HEROI])
    expect([fase(prova), derrubados(prova, RIVAL)]).toEqual(['caiu', 1])
  })
})

function cartaoDaPeca(id: string, nome: string, mecanica: MecanicaGuardada): CartaoDaFicha {
  return { ...novoCartao(nome), id, campos: camposComTextoGerado({}, mecanica, SISTEMA_DO_TESTE, 'tecnica'), mecanica }
}
const LOBO = cartaoDaPeca('tec_lobo', 'Lobo', { versao: 15, acao: 'livre', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, pecas: [{ tipo: 'invocacao', nome: 'Lobo', vida: 60, dano: 20, casas: 1, max: 1, concentracao: 0, ultra: false, carga: 3, someComODono: true }] })
const SANGRIA = cartaoDaPeca('tec_sangria', 'Sangria', guardarMecanica({ ...mecanicaDoModelo('golpe', SISTEMA_DO_TESTE), custos: [{ recurso: 'hp', quanto: { fixo: 20 }, quando: 'aoUsar' }] }))

/** Agarra e não solta; solta só se quem segura cair. */
const AGARRADO: CondicaoNaHabilidade = { nome: 'Agarrado', cor: '#888888', simbolo: 'rede', tipo: 'negativa', pecas: [{ tipo: 'agarra', segura: 'Segurando', soltaAoCair: true }], prazo: { modo: 'ateTirar', deNovo: 'renova' }, saidas: [] }
const ABRACO = ((): CartaoDaFicha => {
  const mecanica: MecanicaV1 = { ...mecanicaDoModelo('golpe', SISTEMA_DO_TESTE), custos: [], teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: AGARRADO }] }
  const montado = cartaoComAMecanica(novoCartao('Abraço'), mecanica, 'mestre', { personagem: pirata(), sistema: SISTEMA_DO_TESTE })
  if (montado === null) throw new Error('o editor recusou o Abraço')
  return montado
})()

describe('os turnos de pé que acabam', () => {
  it('"aguentou, fica com N" com 0 de vida: nunca conta como caída, então quem ela agarra segue agarrado', () => {
    const quemAguenta = queSegura(HEROI, 100, comPeca({ turnos: 1, vida: 0, cadaTurno: { jeito: 'todas' }, aoAcabar: 30 }))
    const prova = contraUm(comMais(quemAguenta, [ABRACO]))
    expect(prova.loja.getState().agir(CENA, MESTRE, naVezDe(prova, HEROI), { tipo: 'habilidade', cartaoId: ABRACO.id, armaId: null, alvos: [{ tokenId: token(prova, PIRATA), dano: 10 }], surpresa: false, perfurante: false, custo: null, acao: 'simples' })).toBe(true)
    const golpeId = cena(prova).turnos.golpes?.[0]?.id
    if (golpeId !== undefined) prova.loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId, tokenId: token(prova, PIRATA) })
    expect(selosDe(prova, PIRATA)).toEqual(['Agarrado'])
    bater(prova, PIRATA, [HEROI])
    ativar(prova)
    expect([recurso(prova, 'hp'), fase(prova)]).toEqual([0, 'dePe'])
    naVezDe(prova, HEROI)
    naVezDe(prova, PIRATA)
    expect([recurso(prova, 'hp'), fase(prova), selosDe(prova, PIRATA)]).toEqual([30, 'inteiro', ['Agarrado']])
  })
})

describe('o preço e o dado de quem ativa', () => {
  it('o Overload cansa como os outros, passe ou não no dado; desligado, não cansa; com Transformação, quem cansa é a forma', () => {
    const cansadaCom = (mudar: (mecanica: MecanicaV1) => MecanicaV1, d20 = 10): boolean => {
      const prova = contraUm(queSegura(HEROI, 100, mudar))
      bater(prova, PIRATA, [HEROI])
      prova.dado.valor = d20
      expect(ativar(prova)).toBe(true)
      return selosDe(prova).includes(NOME_DO_CANSACO)
    }
    const comDado = comPeca({ entrada: { jeito: 'todas', dado: { lados: 20, passa: 8 } } })
    expect([cansadaCom((mecanica) => mecanica), cansadaCom(comDado, 1), cansadaCom(comPeca({ cansa: false })), cansadaCom(comForma)]).toEqual([true, true, false, false])
  })

  it('no NPC, o dado que todos viram rolar vai no texto de todos, e o preço fica com o mestre', () => {
    const chefe: Personagem = { ...queSegura('Chefe', 100, comPeca({ entrada: { jeito: 'todas', dado: { lados: 20, passa: 8 } } })), tipo: 'npc' }
    const prova = batalha([{ ficha: chefe, lado: 'b' }, { ficha: ligeiro(), lado: 'a' }])
    bater(prova, LIGEIRO, ['Chefe'])
    ativar(prova, 'Chefe')
    const linha = cena(prova).registro.at(-1)
    expect([linha?.texto.includes('pagou 20 SP; d20 10 contra 8: passou'), linha?.publico?.texto.endsWith('de pé (d20 10 contra 8: passou)'), linha?.publico?.texto.includes('SP')]).toEqual([true, true, false])
    // Sem Transformação, o corte de tela diz "De pé", não "Transformação".
    expect(cena(prova).efeitos?.find((efeito) => efeito.tipo === 'transformacao')).toMatchObject({ forma: 'Última Força', dePe: true })
  })
})

describe('a queda pelo próprio preço em vida', () => {
  it('o invocado que some com o dono espera a resposta: ativando, ele fica; caindo, ele sai', () => {
    const conta = (resposta: (prova: Prova) => boolean): (string | number | undefined)[] => {
      const prova = batalha([{ ficha: comMais(queSegura(), [LOBO, SANGRIA]), lado: 'a' }, { ficha: pirata(), lado: 'b' }], { invocados: true })
      const { loja } = prova
      const vez = naVezDe(prova, HEROI)
      const opcao = lerInvocacao(LOBO, { personagem: pessoa(prova), sistema: SISTEMA_DO_TESTE, carga: 0 })?.opcoes[0]?.chave ?? ''
      expect(loja.getState().invocar(CENA, MESTRE, { tipo: 'invocar', tokenId: token(prova), cartaoId: LOBO.id, opcao, custo: null, acao: 'livre' })).toBe(true)
      expect(loja.getState().colocarInvocado(CENA, cena(prova).turnos.invocacoes?.[0]?.id ?? '', { x: 25, y: 25 })).not.toBeNull()
      vidaNaFicha(prova, 20)
      expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'habilidade', cartaoId: SANGRIA.id, armaId: null, alvos: [{ tokenId: token(prova, PIRATA), dano: 10 }], surpresa: false, perfurante: false, custo: null, acao: 'simples' })).toBe(true)
      const lobos = (): number => (cena(prova).turnos.invocados ?? []).length
      const naPergunta = [recurso(prova, 'hp'), fase(prova), lobos()]
      expect(resposta(prova)).toBe(true)
      return [...naPergunta, fase(prova), lobos()]
    }
    expect([conta(ativar), conta(cair)]).toEqual([
      [0, 'pergunta', 1, 'dePe', 1],
      [0, 'pergunta', 1, 'caiu', 0],
    ])
  })
})
