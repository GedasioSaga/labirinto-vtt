// @vitest-environment node
/**
 * Transformações, etapa M2 (docs/design/transformacoes/PLANO.md, D5 e a forma que tranca): as ligações que a peça da forma
 * grava nos Requisitos da técnica (um lugar só: o requisito).
 *
 * Cópia única: a técnica que vale em todas as Partes do grupo ganha na raiz um "Um destes" só com B3 "Numa forma <Parte N>"
 * de cada Parte; com qualquer Parte ligada, o requisito passa.
 * Tranca: a técnica trancada pela forma ganha o B3 "Numa forma <esta>" com "não"; com a forma ligada, o menu a apaga.
 */
import { describe, expect, it } from 'vitest'
import { motivoDosRequisitosNoMenu } from '../../../../lib/batalha/requisitos/portao'
import type { ContextoDosRequisitos } from '../../../../lib/batalha/requisitos/contexto'
import type { Referencia } from '../../../../lib/batalha/requisitos/modelo'
import { novoCartao } from '../../../../lib/personagem'
import { blocoCru, todosCru } from '../requisitosDoCartao'
import { comATecnicaNaForma, comATecnicaNoGrupo, comATecnicaTrancada, pedeAForma, trancaAForma, valeNoGrupo } from './ligacoes'

const PARTES: Referencia[] = [
  { id: 'p1', nome: 'Parte 1' },
  { id: 'p2', nome: 'Parte 2' },
  { id: 'p3', nome: 'Parte 3' },
]
const [P1, P2, P3] = PARTES as [Referencia, Referencia, Referencia]

const naForma = (formas: readonly Referencia[]): ContextoDosRequisitos => ({ quemUsa: { tokenId: 't', nome: 'Kael', formas } })

describe('M2 (D5): a técnica de cópia única vale em todas as Partes do grupo', () => {
  it('marcar no grupo troca o B3 da forma por um "Um destes" com as 3 Partes; desmarcar volta ao B3 da forma', () => {
    const daParte2 = comATecnicaNaForma({ ...novoCartao('Sopro'), id: 'sopro' }, P2, true)
    const noGrupo = comATecnicaNoGrupo(daParte2, P2, PARTES, true)
    const opcoes = todosCru(blocoCru(noGrupo), 'usar').flatMap((peca) => (typeof peca === 'object' && peca !== null && !Array.isArray(peca) && Array.isArray(peca.umDestes) ? peca.umDestes : []))
    const voltou = comATecnicaNoGrupo(noGrupo, P2, PARTES, false)
    expect([
      todosCru(blocoCru(noGrupo), 'usar').length,
      opcoes.map((opcao) => (typeof opcao === 'object' && opcao !== null && !Array.isArray(opcao) && typeof opcao.forma === 'object' && opcao.forma !== null && !Array.isArray(opcao.forma) ? opcao.forma.nome : null)),
      valeNoGrupo(noGrupo, PARTES),
      PARTES.map((parte) => pedeAForma(noGrupo, parte)),
      [valeNoGrupo(voltou, PARTES), pedeAForma(voltou, P2), pedeAForma(voltou, P1)],
    ]).toEqual([1, ['Parte 1', 'Parte 2', 'Parte 3'], true, [true, true, true], [false, true, false]])
  })

  it('com a Parte 2 ligada o requisito passa; sem forma nenhuma, o menu apaga', () => {
    const noGrupo = comATecnicaNoGrupo(comATecnicaNaForma({ ...novoCartao('Sopro'), id: 'sopro' }, P1, true), P1, PARTES, true)
    expect([motivoDosRequisitosNoMenu(noGrupo.requisitos, 'usar', naForma([P2])), motivoDosRequisitosNoMenu(noGrupo.requisitos, 'usar', naForma([])) !== null]).toEqual([null, true])
  })
})

describe('M2: a forma que tranca técnicas enquanto dura', () => {
  it('trancar grava o B3 com "não" (e não conta como técnica da forma); destrancar tira', () => {
    const trancada = comATecnicaTrancada({ ...novoCartao('Corte'), id: 'corte' }, P3, true)
    const destrancada = comATecnicaTrancada(trancada, P3, false)
    expect([todosCru(blocoCru(trancada), 'usar'), trancaAForma(trancada, P3), pedeAForma(trancada, P3), trancaAForma(destrancada, P3), destrancada.requisitos]).toEqual([
      [expect.objectContaining({ tipo: 'naForma', nao: true, forma: { id: 'p3', nome: 'Parte 3' } })],
      true,
      false,
      false,
      undefined,
    ])
  })

  it('com a forma ligada o menu apaga a técnica trancada com o motivo; fora dela, passa', () => {
    const trancada = comATecnicaTrancada({ ...novoCartao('Corte'), id: 'corte' }, P3, true)
    expect([motivoDosRequisitosNoMenu(trancada.requisitos, 'usar', naForma([P3])), motivoDosRequisitosNoMenu(trancada.requisitos, 'usar', naForma([P1]))]).toEqual([expect.stringContaining('fora da forma Parte 3'), null])
  })
})
