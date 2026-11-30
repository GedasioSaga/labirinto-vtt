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
import { LENTIDAO, PRESSA, PROVOCADO, PROVOCADO_LEVE } from '../laboratorio/personas.testkit'
import { acoesDaVez } from './acoes'
import type { SeloDaBatalha } from './combate'
import { acoesDosSelos, motivoDoProvocado, vantagemDaReacao } from './condicoes'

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
