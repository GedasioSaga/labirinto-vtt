// @vitest-environment node
/**
 * L6 DO LABORATÓRIO (PRO e ACO, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, testes 1 e 2), no motor puro:
 *  1. o Provocado forte do Bastião (o bloqueio "Só mira quem pôs") recusa o golpe de alvo escolhido em outro, com o motivo
 *     "Provocado: só mira Bastião"; o leve (o Ataca com "contra quem não é quem pôs") dá desvantagem contra outro e nada
 *     contra o Bastião.
 *  2. a Pressa da Inspirar Pressa (+1 Simples) dá 2 Simples na vez; a Lentidão (−1 Bônus) tira a Bônus dada pelo mestre.
 */
import { describe, expect, it } from 'vitest'
import type { CondicaoMontada, CondicaoNaHabilidade } from '../condicoes/modelo'
import { traduzirCondicao } from '../condicoes/traducao'
import { brakka, ENCANTADO, ERGUIDO, erguer, LENTIDAO, morvath, PRESSA, PROVOCADO, PROVOCADO_LEVE, rosa, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { acoesDaVez } from './acoes'
import type { SeloDaBatalha } from './combate'
import { acoesDosSelos, comandadaPeloMestre, motivoDoProvocado, vantagemDaReacao } from './condicoes'
import { aliadosNaLuta, ladoNaBatalha, quemLutaPeloDono, type Equipe } from './equipes'
import { sugestaoParaNpc } from './golpe'
import { turnosVazios } from './turnos'

const BASTIAO = 'p_bastiao'
const CLERIGA = 'p_cleriga'
const NOMES: Readonly<Record<string, string>> = { [BASTIAO]: 'Bastião', [CLERIGA]: 'Clériga' }
const nomeDe = (personagemId: string): string | null => NOMES[personagemId] ?? null

/** A condição da técnica como o catálogo a monta (o id da criada). */
function montada(condicao: CondicaoNaHabilidade): CondicaoMontada {
  return { id: `cond_${condicao.nome}`, nome: condicao.nome, tipo: condicao.tipo, pecas: condicao.pecas, prazo: condicao.prazo, saidas: condicao.saidas }
}

/** O selo que a técnica de `quemPos` põe em `tokenId`, como o host o guarda. */
function selo(condicao: CondicaoNaHabilidade, tokenId: string, quemPos?: string): SeloDaBatalha {
  const traduzido = traduzirCondicao(montada(condicao), quemPos === undefined ? {} : { quemPos: { personagemId: quemPos } })
  const turnos = traduzido.turnos ?? null
  return { id: `selo_${condicao.nome}_${tokenId}`, tokenId, nome: traduzido.nome, turnos, total: turnos, ...(traduzido.regras === undefined ? {} : { regras: traduzido.regras }), ...(traduzido.posPor === undefined ? {} : { posPor: traduzido.posPor }) }
}

describe('L6 do laboratório: Provocar e Ações na vez no motor', () => {
  it('PRO: o forte recusa a Clériga com "Provocado: só mira Bastião" e aceita o Bastião; o leve dá desvantagem só contra outro', () => {
    const selos = [selo(PROVOCADO, 'tok_marinheiro', BASTIAO)]
    expect(motivoDoProvocado(selos, 'tok_marinheiro', CLERIGA, nomeDe)).toBe('Provocado: só mira Bastião')
    expect(motivoDoProvocado(selos, 'tok_marinheiro', BASTIAO, nomeDe)).toBeNull()
    // Quem não está provocado mira quem quiser; posto pelo mestre (sem quem pôs), o bloqueio não prende ninguém.
    expect(motivoDoProvocado(selos, 'tok_outro', CLERIGA, nomeDe)).toBeNull()
    expect(motivoDoProvocado([selo(PROVOCADO, 'tok_marinheiro')], 'tok_marinheiro', CLERIGA, nomeDe)).toBeNull()

    const leve = [selo(PROVOCADO_LEVE, 'tok_marinheiro', BASTIAO)]
    // Ataca com desvantagem = quem reage rola com vantagem.
    expect(vantagemDaReacao(undefined, [], {}, leve, CLERIGA)).toBe('vantagem')
    expect(vantagemDaReacao(undefined, [], {}, leve, BASTIAO)).toBeUndefined()
  })

  it('ACO: a Pressa dá a 2ª Simples na vez; a Lentidão tira a Bônus que o mestre deu', () => {
    const comPressa = acoesDaVez(undefined, undefined, null, 2, undefined, 0, acoesDosSelos([selo(PRESSA, 'tok_rosa')], 'tok_rosa'))
    expect(comPressa.simples).toEqual({ usadas: 0, total: 2 })
    const extras = { simples: 0, bonus: 1, mov: 0, duracao: 'rodada' as const } // as const: o literal da duração, não conversão
    const comLentidao = acoesDaVez(undefined, extras, null, 2, undefined, 0, acoesDosSelos([selo(LENTIDAO, 'tok_rosa')], 'tok_rosa'))
    expect(comLentidao.bonus).toEqual({ usadas: 0, total: 0 })
    // Sem condição, as de sempre.
    expect(acoesDaVez(undefined, extras, null, 2).bonus).toEqual({ usadas: 0, total: 1 })
  })
})

describe('L6 do laboratório: Lutar por quem usou (LAD) no motor', () => {
  const YUME = 'p_yume'
  const ROSA = 'p_rosa'
  const BRAKKA = 'p_brakka'
  const personagens: Personagem[] = [
    { ...yume.ficha, id: YUME, tipo: 'npc' },
    { ...rosa.ficha, id: ROSA, tipo: 'npc' },
    { ...brakka.ficha, id: BRAKKA, tipo: 'npc', recursos: { ...brakka.ficha.recursos, hp: 300 } },
  ]
  const equipes: Equipe[] = [
    { id: 'eq_a', nome: 'A', cor: '#3f7fbf', membros: [YUME] },
    { id: 'eq_b', nome: 'B', cor: '#c0533a', membros: [ROSA, BRAKKA] },
  ]
  const cartas = [YUME, ROSA, BRAKKA].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))
  const ctx = { personagens, sistema: SISTEMA_DO_LABORATORIO, equipes, caidos: new Set<string>() }

  it('o Encantado da Yume põe a Rosa do lado dela (aliados e alvo sugerido); sem o selo, ou posto pelo mestre, ela volta', () => {
    const turnos = { ...turnosVazios(), cartas, selos: [selo(ENCANTADO, `tok_${ROSA}`, YUME)] }
    const lados = { equipes, personagens, invocados: quemLutaPeloDono(turnos) }
    expect(ladoNaBatalha(ROSA, lados)).toBe('eq_a')
    expect([...aliadosNaLuta(ROSA, [YUME, ROSA, BRAKKA], lados)]).toEqual([YUME])
    // O alvo sugerido da Rosa encantada é o Brakka (o antigo colega), não a Yume.
    expect(sugestaoParaNpc(personagens[1], { turnos, registro: [], regras: null }, ctx).alvoTokenId).toBe(`tok_${BRAKKA}`)
    // O prazo acabou (o selo saiu): volta ao lado dela. Posto pelo mestre (sem quem pôs), ninguém troca de lado.
    expect(ladoNaBatalha(ROSA, { equipes, personagens, invocados: quemLutaPeloDono({ ...turnos, selos: [] }) })).toBe('eq_b')
    expect(ladoNaBatalha(ROSA, { equipes, personagens, invocados: quemLutaPeloDono({ ...turnos, selos: [selo(ENCANTADO, `tok_${ROSA}`)] }) })).toBe('eq_b')
  })

  it('o PJ encantado por outro é do mestre até o prazo; posto por ele mesmo, segue dele', () => {
    const selos = [selo(ENCANTADO, `tok_${ROSA}`, YUME)]
    expect(comandadaPeloMestre(selos, `tok_${ROSA}`, new Set([ROSA]))).toBe(true)
    expect(comandadaPeloMestre(selos, `tok_${ROSA}`, new Set([YUME, ROSA]))).toBe(false)
    expect(comandadaPeloMestre([], `tok_${ROSA}`, new Set([ROSA]))).toBe(false)
  })

  it('o Erguer do Morvath monta no editor (o reviver no inimigo caído com o Erguido) e o Erguido luta por quem usou', () => {
    const cartao = erguer(morvath.ficha)
    expect(cartao.nome).toBe('Erguer')
    const turnos = { ...turnosVazios(), cartas, selos: [selo(ERGUIDO, `tok_${BRAKKA}`, YUME)] }
    expect(ladoNaBatalha(BRAKKA, { equipes, personagens, invocados: quemLutaPeloDono(turnos) })).toBe('eq_a')
  })

  it('PRO (sobra da L6a): o alvo sugerido da Rosa provocada é quem provocou, mesmo com outro mais ferido', () => {
    const turnos = { ...turnosVazios(), cartas, selos: [selo(PROVOCADO, `tok_${YUME}`, BRAKKA)] }
    // A Yume provocada pelo Brakka inteiro (600 de 600) e a Rosa ferida (100 de 450): sem a provocação, a Rosa (a mais ferida).
    const semProvocacao = { ...turnos, selos: [] }
    const brakkaInteiro = personagens.map((umPersonagem) => (umPersonagem.id === BRAKKA ? { ...umPersonagem, recursos: { ...umPersonagem.recursos, hp: 600 } } : umPersonagem))
    const rosaFerida = brakkaInteiro.map((umPersonagem) => (umPersonagem.id === ROSA ? { ...umPersonagem, recursos: { ...umPersonagem.recursos, hp: 100 } } : umPersonagem))
    expect(sugestaoParaNpc(rosaFerida[0], { turnos: semProvocacao, registro: [], regras: null }, { ...ctx, personagens: rosaFerida }).alvoTokenId).toBe(`tok_${ROSA}`)
    expect(sugestaoParaNpc(rosaFerida[0], { turnos, registro: [], regras: null }, { ...ctx, personagens: rosaFerida }).alvoTokenId).toBe(`tok_${BRAKKA}`)
  })

  it('L6c (e): o invocado da Rosa encantada luta pela Yume, e o Brakka encantado pelo Esqueleto da Yume conta pela Yume', () => {
    const ESQUELETO_DA_ROSA = 'p_esqueleto_rosa'
    const ESQUELETO_DA_YUME = 'p_esqueleto_yume'
    const invocados = [
      { tokenId: 'tok_esq_rosa', personagemId: ESQUELETO_DA_ROSA, donoPersonagemId: ROSA },
      { tokenId: 'tok_esq_yume', personagemId: ESQUELETO_DA_YUME, donoPersonagemId: YUME },
    ]
    const encantada = { ...turnosVazios(), cartas, invocados, selos: [selo(ENCANTADO, `tok_${ROSA}`, YUME)] }
    expect(ladoNaBatalha(ESQUELETO_DA_ROSA, { equipes, personagens, invocados: quemLutaPeloDono(encantada) })).toBe('eq_a')
    const peloEsqueleto = { ...turnosVazios(), cartas, invocados, selos: [selo(ENCANTADO, `tok_${BRAKKA}`, ESQUELETO_DA_YUME)] }
    expect(ladoNaBatalha(BRAKKA, { equipes, personagens, invocados: quemLutaPeloDono(peloEsqueleto) })).toBe('eq_a')
  })

  it('L6c: o alvo sugerido do painel do mestre lê o lado de agora (o Brakka mira a Rosa encantada; a Yume, não)', () => {
    const rosaFerida = personagens.map((umPersonagem) => (umPersonagem.id === ROSA ? { ...umPersonagem, recursos: { ...umPersonagem.recursos, hp: 100 } } : umPersonagem))
    const turnos = { ...turnosVazios(), cartas, selos: [selo(ENCANTADO, `tok_${ROSA}`, YUME)] }
    const cena = { turnos, registro: [], regras: null }
    expect(sugestaoParaNpc(rosaFerida[2], cena, { ...ctx, personagens: rosaFerida }).alvoTokenId).toBe(`tok_${ROSA}`)
    expect(sugestaoParaNpc(rosaFerida[0], cena, { ...ctx, personagens: rosaFerida }).alvoTokenId).toBe(`tok_${BRAKKA}`)
  })
})
