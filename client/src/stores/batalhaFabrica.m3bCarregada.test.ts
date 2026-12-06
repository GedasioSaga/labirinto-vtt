// @vitest-environment node
/**
 * Transformações, etapa M3b (docs/design/transformacoes/PLANO.md, pendência 8): a forma Carregada na store do app. O "Para
 * ligar" da forma com o A5 "Concentração: 2 cargas" que gasta (o que a linha "Para ligar, precisa" e o tipo Carregada
 * gravam) recusa com menos cargas, GASTA as 2 ao ligar e o Desfazer da linha as devolve. Tudo entra por `agir`.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { formaMontada } from '../lib/laboratorio/personas.testkit'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import type { Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ATRIBUTOS = { forca: 30, agilidade: 40, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }
/** O "Para ligar" da Carregada como o disco o guarda (o A5 que gasta). */
const CONCENTRACAO_2 = { v: 1, usar: { todos: [{ id: 'rcarga', tipo: 'concentracao', n: 2, gasta: true }] } }

function batalha(dono: Personagem): LojaDaBatalha {
  const lobo = ficha('Lobo', ATRIBUTOS, { hp: 500, sp: 50, escudo: 0 }, {})
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: dono, lado: 'a' }, { ficha: lobo, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  return loja
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(loja: LojaDaBatalha, nome: string, pularAgora = false): VezEsperada {
  for (let i = 0; i < 10; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (!(pularAgora && i === 0) && turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

describe('M3b: a forma Carregada ("Para ligar: Concentração 2", que gasta)', () => {
  it('recusa com 0 e com 1 carga; com 2 liga e gasta as 2; o Desfazer da linha devolve as 2 e desliga a forma', () => {
    const base = ficha('Kael', ATRIBUTOS, { hp: 500, sp: 200, escudo: 0 }, {})
    const forma = { ...formaMontada('Modo Sábio', base, { dura: 4 }), requisitos: CONCENTRACAO_2 }
    const loja = batalha({ ...base, abas: { ...base.abas, transformacoes: [forma] } })
    const ligar = { tipo: 'transformar', cartaoId: forma.id, acao: 'livre', trocarImagem: false } as const // as const: só fixa os literais ('transformar', 'livre') do pedido; não cala erro de tipo
    const kaelId = (): string | null | undefined => cena(loja).turnos.cartas.find((carta) => carta.nome === 'Kael')?.personagemId
    const carga = (): number | undefined => cena(loja).turnos.combate?.[kaelId() ?? '']?.carga
    const primeira = naVezDe(loja, 'Kael')
    const comZero = loja.getState().agir(CENA, MESTRE, primeira, ligar)
    expect(loja.getState().agir(CENA, MESTRE, primeira, { tipo: 'concentrar' })).toBe(true)
    const comUma = loja.getState().agir(CENA, MESTRE, primeira, ligar)
    const segunda = naVezDe(loja, 'Kael', true)
    expect(loja.getState().agir(CENA, MESTRE, segunda, { tipo: 'concentrar' })).toBe(true)
    const antesDeLigar = carga()
    const comDuas = loja.getState().agir(CENA, MESTRE, segunda, ligar)
    const ligada = cena(loja).turnos.formas?.[kaelId() ?? '']?.cartaoId
    const depoisDeLigar = carga()
    const linha = cena(loja).registro.find((candidata) => candidata.tipo === 'transformacao')
    expect(loja.getState().desfazer(CENA, linha?.id ?? '', MESTRE)).toBe(true)
    expect([comZero, comUma, antesDeLigar, comDuas, ligada, depoisDeLigar, carga(), cena(loja).turnos.formas?.[kaelId() ?? '']]).toEqual([false, false, 2, true, forma.id, 0, 2, undefined])
  })
})
