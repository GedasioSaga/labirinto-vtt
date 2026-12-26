import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import type { ColheitaDoObjeto } from '../../types/mapa/objetos'
import { lugaresDasPecas, quantasNaMesa, textoDoLugar, type FichaComMochila } from './ondeEsta'

const objeto = (id: string, dados: Partial<MapData['props'][number]>): MapData['props'][number] => ({ id, src: '', x: 0, y: 0, width: 64, height: 64, rotation: 0, linkedMapPath: null, ...dados })
const joia = { nome: 'Joia', itemId: 'joia' }
const bau = (aberto?: { por: string; em: number }) => objeto('bau', { mobilia: 'bau', conteudo: { itens: [{ item: joia, quantidade: 1 }], moedas: 0, armadilha: null, ...(aberto === undefined ? {} : { aberto }) } })
const horta = (regra: Partial<ColheitaDoObjeto>) => objeto('horta', { colheita: { itens: [{ id: 'l1', item: joia, quantidade: 2 }, { id: 'l2', item: { nome: 'Erva' }, quantidade: 1 }], vezes: 'uma', para: 'grupo', sai: 'tudo', ...regra } })

function onde(props: MapData['props'], fichas: readonly FichaComMochila[] = []): { textos: string[]; emJogo: number } {
  const lugares = lugaresDasPecas([{ id: 'm', nome: 'Farol', aqui: true, naMesa: true, map: { ...createEmptyMap('m', 'Farol', 640, 640, 64), props } }], fichas).get('joia') ?? []
  return { textos: lugares.map((lugar) => textoDoLugar(lugar)), emJogo: quantasNaMesa(lugares) }
}

describe('onde está cada peça', () => {
  it('o baú já aberto não conta mais a peça: ela saiu com quem abriu', () => {
    expect(onde([bau()])).toEqual({ textos: ['Dentro do baú, neste mapa'], emJogo: 1 })
    expect(onde([bau({ por: 'Helena', em: 1 })])).toEqual({ textos: [], emJogo: 0 })
    expect(onde([bau({ por: 'Helena', em: 1 })], [{ nome: 'Helena', mochila: [{ id: 'v1', nome: 'Joia', itemId: 'joia' }] }])).toEqual({ textos: ['Na mochila de Helena'], emJogo: 1 })
  })

  it('a lista do que se colhe conta o que ainda dá para colher; o sorteio só diz que pode sair', () => {
    const colheu = (quantidade: number) => ({ de: 'grupo', quem: 'Helena', dia: 1, levou: [{ id: 'l1', quantidade }] })
    expect(onde([horta({})])).toEqual({ textos: ['Para colher, neste mapa'], emJogo: 2 })
    expect(onde([horta({ feitas: [colheu(1)] })]).emJogo).toBe(1)
    expect(onde([horta({ feitas: [colheu(2)] })])).toEqual({ textos: [], emJogo: 0 })
    // Volta a dar no outro dia, ou para a outra jogadora: continua sendo de lá que ela sai.
    expect(onde([horta({ vezes: 'dia', feitas: [colheu(2)] })]).emJogo).toBe(2)
    expect(onde([horta({ sai: 'sorteado' })])).toEqual({ textos: ['Pode sair na colheita, neste mapa'], emJogo: 0 })
  })
})
