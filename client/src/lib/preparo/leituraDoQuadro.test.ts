/**
 * O QUADRO LIDO SEM O TLDRAW: as molduras na ordem de leitura, a moldura de cada
 * cartão, o texto nos dois formatos (o de hoje e o do Grimório) e a busca nele.
 * Nomes inventados (o repositório é público).
 */
import { describe, expect, it } from 'vitest'
import { buscarNosQuadros } from './buscaNosQuadros'
import { comEstaPrimeiro, lerFoto } from './leituraDoQuadro'

type Registro = Record<string, unknown> & { id: string }

const forma = (id: string, type: string, parentId: string | undefined, x: number, y: number, props: Record<string, unknown> = {}, rotation = 0): Registro => ({
  id: `shape:${id}`,
  typeName: 'shape',
  type,
  x,
  y,
  rotation,
  props,
  ...(parentId === undefined ? {} : { parentId }),
})
const moldura = (id: string, nome: string, parentId: string | undefined, x: number, y: number, w = 400, h = 300) => forma(id, 'frame', parentId, x, y, { name: nome, w, h })
const cartao = (id: string, parentId: string | undefined, x: number, y: number) => forma(id, 'character-card', parentId, x, y, { personagemId: `v-${id}`, w: 100, h: 80 })
const pagina = (id: string, index: string): Registro => ({ id: `page:${id}`, typeName: 'page', name: id, index })
const loja = (registros: readonly Registro[]) => ({ store: Object.fromEntries(registros.map((registro) => [registro.id, registro])) })
const rico = (...paragrafos: string[]) => ({ type: 'doc', content: paragrafos.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) })

/** O quadro de hoje: duas páginas, a segunda gravada antes no arquivo. */
const DE_HOJE = {
  session: {},
  document: loja([
    pagina('dois', 'a2'),
    pagina('um', 'a1'),
    moldura('fim', 'A despedida', 'page:dois', 0, 0),
    // Pousadas à mão: a da esquerda ficou 6 px mais baixa que a da direita.
    moldura('direita', 'O cais', 'page:um', 500, 0),
    moldura('esquerda', 'A taverna', 'page:um', 0, 6),
    moldura('embaixo', 'A estrada', 'page:um', 0, 700),
    moldura('dentro', 'O porão', 'shape:esquerda', 200, 150, 180, 140),
    cartao('na-taverna', 'shape:esquerda', 10, 10),
    cartao('no-porao', 'shape:dentro', 10, 10),
    // Em grupo dentro da moldura, e pousado por cima dela sem ser filho.
    forma('grupo', 'group', 'shape:direita', 20, 20),
    cartao('no-grupo', 'shape:grupo', 5, 5),
    cartao('por-cima', 'page:um', 700, 150),
    cartao('solto', 'page:um', 2000, 2000),
    // Mesma posição do "por-cima", na outra página: lá não há moldura nenhuma ali.
    cartao('na-outra', 'page:dois', 700, 150),
    forma('nota', 'note', 'shape:esquerda', 0, 0, { richText: rico('O taverneiro Bênto', 'mente sobre a chave.') }),
    forma('nota-2', 'note', 'page:dois', 0, 0, { richText: rico('Bento foge de barco') }),
    forma('seta', 'arrow', 'page:um', 0, 0, { richText: rico('deve dinheiro a') }),
    forma('vazia', 'text', 'page:um', 0, 0, { richText: rico('') }),
  ]),
}

/** O quadro do Grimório que nunca foi aberto aqui: `{store}`, `props.text` e formas sem página. */
const ANTIGO = loja([moldura('m-antiga', 'A casa do Bento', undefined, 0, 0), cartao('c-antigo', undefined, 50, 50), forma('n-antiga', 'note', undefined, 0, 0, { text: 'O BENTO dorme cedo' }), forma('t-antigo', 'text', undefined, 0, 0, { text: 7 })])

describe('o quadro lido sem o tldraw', () => {
  it('molduras e cartões na ordem de leitura, página por página, cada cartão na moldura em que ele está', () => {
    const { molduras, cartoes, escritos } = lerFoto(DE_HOJE)
    expect(molduras.map(({ nome, dentroDe }) => [nome, dentroDe])).toEqual([
      ['A taverna', null],
      ['O porão', 'shape:esquerda'],
      ['O cais', null],
      ['A estrada', null],
      ['A despedida', null],
    ])
    expect(cartoes.map(({ verbeteId, molduraId }) => [verbeteId, molduraId])).toEqual([
      ['v-na-taverna', 'shape:esquerda'],
      ['v-no-porao', 'shape:dentro'],
      ['v-no-grupo', 'shape:direita'],
      ['v-por-cima', 'shape:direita'],
      ['v-solto', null],
      ['v-na-outra', null],
    ])
    expect(escritos.map(({ tipo, texto }) => [tipo, texto])).toEqual([
      ['nota', 'O taverneiro Bênto\nmente sobre a chave.'],
      ['nota', 'Bento foge de barco'],
      ['seta', 'deve dinheiro a'],
    ])

    // A moldura do mapa aberto vem na frente com as de dentro dela; o resto fica na ordem.
    const { molduras: comTaverna, daqui } = comEstaPrimeiro([...molduras].reverse().sort((a, b) => Number(a.dentroDe !== null) - Number(b.dentroDe !== null)), 'shape:esquerda')
    expect(comTaverna.map(({ nome }) => nome)).toEqual(['A taverna', 'O porão', 'A despedida', 'A estrada', 'O cais'])
    expect([...daqui]).toEqual(['shape:esquerda', 'shape:dentro'])

    // O arquivo mexido à mão, com uma moldura dentro dela mesma, não trava nem some.
    const emLaco = lerFoto(loja([moldura('a', 'A', 'shape:b', 0, 0), moldura('b', 'B', 'shape:a', 0, 900), cartao('c', 'shape:a', 0, 0)]))
    expect(emLaco.molduras.map(({ nome }) => nome)).toEqual(['A', 'B'])
    expect(lerFoto(null)).toEqual({ molduras: [], cartoes: [], escritos: [], imagens: [] })
  })

  it('a busca acha nome de quadro, de moldura e texto, sem acento, no formato de hoje e no do Grimório', () => {
    const quadros = [
      { id: 'q-hoje', nome: 'Porto', leitura: lerFoto(DE_HOJE) },
      { id: 'q-antigo', nome: 'Bento e os outros', leitura: lerFoto(ANTIGO) },
    ]
    const { achados, aMais } = buscarNosQuadros(quadros, 'bento')
    expect(achados.map(({ quadroId, tipo, formaId, trecho }) => [quadroId, tipo, formaId, trecho.achado])).toEqual([
      ['q-antigo', 'quadro', null, 'Bento'],
      ['q-antigo', 'moldura', 'shape:m-antiga', 'Bento'],
      ['q-hoje', 'nota', 'shape:nota', 'Bênto'],
      ['q-hoje', 'nota', 'shape:nota-2', 'Bento'],
      ['q-antigo', 'nota', 'shape:n-antiga', 'BENTO'],
    ])
    expect(aMais).toBe(0)
    expect(buscarNosQuadros(quadros, 'bento', 2)).toMatchObject({ achados: [{ tipo: 'quadro' }, { tipo: 'moldura' }], aMais: 3 })

    // Todas as palavras no mesmo texto; uma em cada nota não é achado.
    expect(buscarNosQuadros(quadros, 'chave bento').achados.map(({ formaId }) => formaId)).toEqual(['shape:nota'])
    expect(buscarNosQuadros(quadros, 'chave barco').achados).toEqual([])
    expect(buscarNosQuadros(quadros, 'dinheiro').achados).toMatchObject([{ tipo: 'seta', trecho: { antes: 'deve ', achado: 'dinheiro', depois: ' a' } }])
    expect(buscarNosQuadros(quadros, '  ').achados).toEqual([])
  })
})
