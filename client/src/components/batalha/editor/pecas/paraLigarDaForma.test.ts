// @vitest-environment node
/**
 * Transformações, etapa M3b (docs/design/transformacoes/PLANO.md, pendência 8): a linha "Para ligar, precisa: Nada | Nível
 * anterior | Concentração N | Vida abaixo de N%" do editor da forma. Uma coisa, um lugar: ela grava o mesmo campo
 * `requisitos` da linha Requisitos (o "Para ligar" que o portão da forma já lê), e o que ela não conhece fica como veio.
 */
import { describe, expect, it } from 'vitest'
import { lerRequisitos } from '../../../../lib/batalha/requisitos/ler'
import { paraLigarDe, requisitosComParaLigar } from './paraLigarDaForma'

describe('M3b: a linha "Para ligar, precisa" da forma', () => {
  it('Concentração 2 grava o A5 que gasta ao ligar; Nível anterior grava a ordem das Partes; Vida abaixo de 30%; Nada tira tudo', () => {
    const concentracao = requisitosComParaLigar(undefined, { tipo: 'concentracao', n: 2 })
    const lido = lerRequisitos(concentracao).bloco?.usar?.todos[0]
    const anterior = requisitosComParaLigar(concentracao, { tipo: 'nivelAnterior' })
    const vida = requisitosComParaLigar(anterior, { tipo: 'vidaAbaixo', porcento: 30 })
    expect([
      lido !== undefined && 'tipo' in lido && lido.tipo === 'concentracao' ? [lido.n, lido.gasta, lido.nao] : lido,
      paraLigarDe(concentracao),
      [paraLigarDe(anterior), lerRequisitos(anterior).bloco?.forma?.partesEmOrdem, lerRequisitos(anterior).bloco?.usar],
      paraLigarDe(vida),
      requisitosComParaLigar(vida, { tipo: 'nada' }),
    ]).toEqual([[2, true, undefined], { tipo: 'concentracao', n: 2 }, [{ tipo: 'nivelAnterior' }, true, undefined], { tipo: 'vidaAbaixo', porcento: 30 }, undefined])
  })

  it('com outro requisito na linha Requisitos a linha só avisa ("outros"), e trocar a escolha guarda o que ela não conhece', () => {
    const outros = { v: 1, usar: { todos: [{ id: 'r1', tipo: 'sp', n: 50 }] }, evoluir: { grupo: { todos: [{ id: 'r2', tipo: 'rodada', n: 3 }] }, dura: 'umUso' } }
    const trocado = requisitosComParaLigar(outros, { tipo: 'concentracao', n: 3 })
    expect([paraLigarDe(outros), paraLigarDe(trocado), trocado?.evoluir]).toEqual([{ tipo: 'outros' }, { tipo: 'concentracao', n: 3 }, outros.evoluir])
  })
})
