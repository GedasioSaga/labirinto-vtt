// @vitest-environment node
/**
 * Transformações, rodada 2 (docs/design/transformacoes/PLANO.md, F4): o "Para ligar: vida abaixo de N%" da forma no portão da
 * store (o que a linha "Para ligar, precisa" do editor grava, `paraLigarDaForma.ts`). Com a vida acima de N%, o `agir` recusa e
 * o motivo é o do portão; com a vida abaixo, liga. Tudo entra por `agir`.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { podeAgir } from '../lib/batalha/golpe'
import { formaMontada } from '../lib/laboratorio/personas.testkit'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import type { Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaDaLuta } from '../lib/treino/mesaEmMemoria'
import { personagemDoTokenNa } from './batalha/cena'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ATRIBUTOS = { forca: 30, agilidade: 40, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }
const HP_MAXIMO = 500
/** O "Para ligar" como o disco o guarda (o A2 que a linha do editor grava): vida abaixo de 30%. */
const VIDA_ABAIXO_DE_30 = { v: 1, usar: { todos: [{ id: 'rvida', tipo: 'vida', porcento: 30, lado: 'abaixo' }] } }

function batalha(dono: Personagem): { loja: LojaDaBatalha; mesa: MesaDaLuta } {
  const lobo = ficha('Lobo', ATRIBUTOS, { hp: 500, sp: 50, escudo: 0 }, {})
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: dono, lado: 'a' }, { ficha: lobo, lado: 'b' }]))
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

/** O Kael com a vida em `hp` de 500 e a forma com o "Para ligar: vida abaixo de 30%". */
function kaelComVida(hp: number): { dono: Personagem; formaId: string } {
  const base = ficha('Kael', ATRIBUTOS, { hp: HP_MAXIMO, sp: 200, escudo: 0 }, {})
  const forma = { ...formaMontada('Despertar do Dragão', base, { dura: 4 }), requisitos: VIDA_ABAIXO_DE_30 }
  return { dono: { ...base, recursos: { ...base.recursos, hp }, abas: { ...base.abas, transformacoes: [forma] } }, formaId: forma.id }
}

/** Liga a forma na vez do Kael pela store; devolve o que o `agir` disse, o motivo do mesmo portão e a forma ligada depois. */
function ligarNaVez(hp: number): { ligou: boolean; motivo: string | null; ligada: string | undefined; formaId: string } {
  const { dono, formaId } = kaelComVida(hp)
  const { loja, mesa } = batalha(dono)
  const pedido = { tipo: 'transformar', cartaoId: formaId, acao: 'livre', trocarImagem: false } as const // as const: só fixa os literais ('transformar', 'livre') do pedido; não cala erro de tipo
  const vez = naVezDe(loja, 'Kael')
  const { turnos, regras } = cena(loja)
  const carta = turnos.cartas.find((candidata) => candidata.id === vez.cartaId)
  const personagens = mesa.personagens()
  const personagem = personagens.find((candidato) => candidato.id === carta?.personagemId) ?? null
  if (carta === undefined || personagem === null) throw new Error('o Kael sem carta ou sem ficha')
  // O motivo lido ANTES do pedido, pelo mesmo `podeAgir` que a store chama em `mudarForma` (o `agir` só diz sim ou não).
  const motivo = podeAgir({ turnos, carta, personagem, sistema: mesa.sistema(), regras, autor: MESTRE, personagens, personagemDoToken: personagemDoTokenNa(turnos) }, pedido)
  const ligou = loja.getState().agir(CENA, MESTRE, vez, pedido)
  return { ligou, motivo, ligada: cena(loja).turnos.formas?.[personagem.id]?.cartaoId, formaId }
}

describe('F4: a forma com "Para ligar: vida abaixo de 30%" no portão da store', () => {
  it('com a vida em 60% (acima de 30%), o agir recusa, a forma não liga e o motivo é o da vida', () => {
    const { ligou, motivo, ligada } = ligarNaVez(300)
    expect([ligou, ligada, motivo]).toEqual([false, undefined, 'Falta: vida abaixo de 30%, tem 60%'])
  })

  it('com a vida em 20% (abaixo de 30%), a mesma forma liga', () => {
    const { ligou, motivo, ligada, formaId } = ligarNaVez(100)
    expect([ligou, motivo, ligada]).toEqual([true, null, formaId])
  })
})
