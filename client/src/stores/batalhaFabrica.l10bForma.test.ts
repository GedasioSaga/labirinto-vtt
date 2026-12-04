// @vitest-environment node
/**
 * L10b do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L10, teste 1; FRM): a Transformação com o "ao
 * ligar", o Escudo da forma, o "acaba quando" e o "ao acabar", montada pelo Salvar do editor (`cartaoComAMecanica`) e
 * usada na store do app (`criarBatalhaStore`) sobre a mesa em memória com o mapa (as casas postas pela luta gravada). Nada
 * é posto à mão no estado da batalha: tudo entra por `agir`, `reagir` e `passarVez`.
 *
 * (1) O Urso do Kael: ao ligar, Amedrontado nos inimigos a até 2 casas (o Rugido); Escudo da forma 150, acaba quando zera.
 *     O Rugido pega os 2 lobos perto e deixa o de longe; o golpe de 200 zera o Escudo, e a forma acaba sozinha.
 * (2) O Manto de Chamas da Lyra: ao acabar, 40 de dano em todos a até 1 casa; o Desfazer o faz explodir no lobo colado.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { comAs, formaMontada as forma, PARTES_DO_URSO, passivaComGatilho } from '../lib/laboratorio/personas.testkit'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria, type PosicoesDaLuta } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

function comAForma(dono: Personagem, cartao: CartaoDaFicha): Personagem {
  return { ...dono, abas: { ...dono.abas, transformacoes: [cartao] } }
}

const lobo = (n: number): Personagem => ficha(`Lobo ${n}`, ATRIBUTOS, { hp: 500, sp: 50, escudo: 0 }, {})

/** A batalha com o dono no lado A e 3 lobos no B, nas casas pedidas (a 1, a 2 e a 6 casas do dono). `colado` troca o Lobo 1. */
function batalha(dono: Personagem, colado: Personagem = lobo(1)): { loja: LojaDaBatalha; mesa: MesaEmMemoria } {
  const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 3, row: 3 }, treino_tok_b1: { col: 4, row: 3 }, treino_tok_b2: { col: 5, row: 3 }, treino_tok_b3: { col: 9, row: 3 } }
  const lutadores = lutadoresDe([{ ficha: dono, lado: 'a' }, { ficha: colado, lado: 'b' }, { ficha: lobo(2), lado: 'b' }, { ficha: lobo(3), lado: 'b' }])
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadores, undefined, false, undefined, { posicoes })
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  return { loja, mesa }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(loja: LojaDaBatalha, nome: string): VezEsperada {
  for (let i = 0; i < 10; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

function token(loja: LojaDaBatalha, nome: string): string {
  const achada = cena(loja).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

function pessoa(mesa: MesaEmMemoria, nome: string): Personagem {
  const achada = mesa.personagens().find((candidato) => candidato.nome === nome)
  if (achada === undefined) throw new Error(`sem ${nome}`)
  return achada
}

const recurso = (mesa: MesaEmMemoria, nome: string, chave: 'hp' | 'escudo'): number => numeroDaFicha(pessoa(mesa, nome).recursos, chave)
const selosDe = (loja: LojaDaBatalha, tokenId: string): string[] => (cena(loja).turnos.selos ?? []).filter((selo) => selo.tokenId === tokenId).map((selo) => selo.nome)
const textos = (loja: LojaDaBatalha): string[] => cena(loja).registro.map((linha) => linha.texto)
const atacar = (tokenId: string, dano: number): PedidoDeAcao => ({ tipo: 'atacar', armaId: null, alvos: [{ tokenId, dano }], surpresa: false, perfurante: false })

/** O golpe esperando a reação de `tokenId` sai sem reação (o dano entra inteiro). */
function semReagir(loja: LojaDaBatalha, tokenId: string): void {
  const golpe = cena(loja).turnos.golpes?.[0]
  if (golpe !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: golpe.id, tokenId })).toBe(true)
}

describe('L10b (FRM): a forma inteira', () => {
  it('(1) o Urso do Kael: o Rugido pega os 2 lobos a até 2 casas, o Escudo da forma soma 150 e a forma acaba quando ele zera', () => {
    const base = ficha('Kael', ATRIBUTOS, { hp: 500, sp: 200, escudo: 0 }, {})
    const urso = forma('Urso', base, PARTES_DO_URSO)
    const { loja, mesa } = batalha(comAForma(base, urso))
    const doKael = token(loja, 'Kael')

    expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, 'Kael'), { tipo: 'transformar', cartaoId: urso.id, acao: 'livre', trocarImagem: false })).toBe(true)
    expect([selosDe(loja, token(loja, 'Lobo 1')), selosDe(loja, token(loja, 'Lobo 2')), selosDe(loja, token(loja, 'Lobo 3')), recurso(mesa, 'Kael', 'escudo')]).toEqual([['Amedrontado'], ['Amedrontado'], [], 150])

    // O Lobo 1 bate 200 (entram 160, depois do corte da ficha): o Escudo da forma zera (150) e o resto vai à vida (10); a
    // conferência depois da linha desliga o Urso.
    expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, 'Lobo 1'), atacar(doKael, 200))).toBe(true)
    semReagir(loja, doKael)
    expect([recurso(mesa, 'Kael', 'escudo'), recurso(mesa, 'Kael', 'hp'), pessoa(mesa, 'Kael').cartoesAtivos.includes(urso.id)]).toEqual([0, 490, false])
    expect(textos(loja).some((texto) => texto.includes('acabou (o Escudo da forma zerou)'))).toBe(true)
  })

  it('(2) o Manto de Chamas da Lyra explode ao acabar: 40 de dano em quem está a 1 casa; o lobo de longe não toma', () => {
    const base = ficha('Lyra', ATRIBUTOS, { hp: 450, sp: 200, escudo: 0 }, {})
    const manto = forma('Manto de Chamas', base, { aoAcabar: { casas: 1, quem: 'todos', dano: 40 } })
    const { loja, mesa } = batalha(comAForma(base, manto))
    const vez = naVezDe(loja, 'Lyra')
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'transformar', cartaoId: manto.id, acao: 'livre', trocarImagem: false })).toBe(true)
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'destransformar', cartaoId: manto.id })).toBe(true)
    expect([recurso(mesa, 'Lobo 1', 'hp'), recurso(mesa, 'Lobo 2', 'hp'), recurso(mesa, 'Lyra', 'hp')]).toEqual([460, 500, 450])
    expect(textos(loja).some((texto) => texto.includes('Manto de Chamas (ao acabar): 40 de dano em Lobo 1'))).toBe(true)
  })

  it('(3) L10d: a forma ligada pelo gatilho ("ao ser atingido") roda o "ao ligar" e o Escudo da forma, como o Ativar', () => {
    const base = ficha('Kael', ATRIBUTOS, { hp: 500, sp: 200, escudo: 0 }, {})
    const urso = forma('Urso', base, PARTES_DO_URSO)
    const pele = passivaComGatilho('Pele do Urso', base, { quando: 'aoSerAtingido', efeitos: [{ tipo: 'foraDaVez', acao: { tecnica: 'Urso' }, deGraca: true }] })
    const { loja, mesa } = batalha(comAs(comAForma(base, urso), [pele]))
    const doKael = token(loja, 'Kael')
    expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, 'Lobo 1'), atacar(doKael, 200))).toBe(true)
    semReagir(loja, doKael)
    // O Rugido pega os 2 lobos perto (não o de longe) e o Escudo de 150 segura quase todo o golpe.
    expect([selosDe(loja, token(loja, 'Lobo 1')), selosDe(loja, token(loja, 'Lobo 2')), selosDe(loja, token(loja, 'Lobo 3')), recurso(mesa, 'Kael', 'hp') > 400]).toEqual([['Amedrontado'], ['Amedrontado'], [], true])
  })

  it('(4) L10e: o "ao acabar" da conferência tira o Confuso (sai com dano) do lobo colado e avisa a queda dele na mesma hora', () => {
    const base = ficha('Lyra', ATRIBUTOS, { hp: 450, sp: 200, escudo: 0 }, {})
    const manto = forma('Manto Frágil', base, { aoLigar: { casas: 1, quem: 'inimigos', condicao: { nome: 'Confuso', turnos: 3 } }, escudo: 100, acabaQuando: { escudoZerou: true }, aoAcabar: { casas: 1, quem: 'todos', dano: 40 } })
    const fraco = ficha('Lobo 1', ATRIBUTOS, { hp: 30, sp: 50, escudo: 0 }, {})
    const uivo = passivaComGatilho('Último Uivo', fraco, { quando: 'aoCair', vezes: 'umaPorBatalha', efeitos: [{ tipo: 'aviso', texto: 'uiva ao cair' }] })
    const { loja } = batalha(comAForma(base, manto), comAs(fraco, [uivo]))
    const daLyra = token(loja, 'Lyra')
    expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, 'Lyra'), { tipo: 'transformar', cartaoId: manto.id, acao: 'livre', trocarImagem: false })).toBe(true)
    const confuso = selosDe(loja, token(loja, 'Lobo 1'))
    // O Lobo 2 zera o Escudo da forma; a conferência desliga o Manto, e o "ao acabar" derruba o Lobo 1 (30 de vida).
    expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, 'Lobo 2'), atacar(daLyra, 200))).toBe(true)
    semReagir(loja, daLyra)
    const fim = textos(loja).findIndex((texto) => texto.includes('Manto Frágil de Lyra acabou'))
    expect([confuso, selosDe(loja, token(loja, 'Lobo 1')), fim >= 0, textos(loja).slice(fim + 1).some((texto) => texto.includes('uiva ao cair'))]).toEqual([['Confuso'], [], true, true])
  })
})
