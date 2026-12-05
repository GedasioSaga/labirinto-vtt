import { describe, expect, it } from 'vitest'
import { conjuntoDeEtiquetas, etiquetasLidasEm } from './conjuntoDeEtiquetas'

/**
 * O CONJUNTO DE ETIQUETAS (pedido de 04/12/2026, docs/design/kit-magnetico/PLANO.md "Etiquetas para escolher"): o
 * seletor mostra para escolher as etiquetas que as regras leem, cada uma com quem a lê.
 */
describe('conjunto de etiquetas', () => {
  it('traz a etiqueta que uma técnica lê, com o nome dela, e a embutida Metálico mesmo sem fonte nenhuma', () => {
    // Uma técnica do livro com o "só em quem é Voador" no alvo, e uma condição com o Deslocamento "só se tiver Escamado".
    const rede = { nome: 'Rede de Caça', mecanica: { alvo: { quem: 'inimigos', exigeEtiqueta: 'Voador' } } }
    const lodo = { pecas: [{ tipo: 'deslocamento', porcento: -50, se: { etiqueta: 'Escamado' } }] }
    const conjunto = conjuntoDeEtiquetas({
      leitores: [
        { nome: 'Rede de Caça', etiquetas: etiquetasLidasEm(rede) },
        { nome: 'Lodo', etiquetas: etiquetasLidasEm(lodo) },
      ],
      usadas: ['madeira'],
      criadas: [],
      postas: [],
    })
    expect(conjunto.map((etiqueta) => [etiqueta.nome, etiqueta.lidaPor])).toEqual([
      ['Escamado', ['Lodo']],
      ['madeira', []],
      ['Metálico', ['o «Há metal ali?» do Mover']],
      ['Voador', ['Rede de Caça']],
    ])
    expect(conjuntoDeEtiquetas({ leitores: [], usadas: [], criadas: [], postas: [] }).map((etiqueta) => etiqueta.nome)).toEqual(['Metálico'])
  })

  it('junta sem repetir pela chave (sem acento nem caixa): a criada «metalico» é a Metálico embutida', () => {
    const conjunto = conjuntoDeEtiquetas({ leitores: [{ nome: 'Ímã', etiquetas: ['METÁLICO'] }], usadas: ['Metalico'], criadas: ['metalico', 'Voador'], postas: ['voador'] })
    expect(conjunto.map((etiqueta) => [etiqueta.nome, etiqueta.criada, etiqueta.emUso, etiqueta.lidaPor.length])).toEqual([
      ['Metálico', true, true, 2],
      ['Voador', true, true, 0],
    ])
  })
})
