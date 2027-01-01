import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import type { MapData } from '../../types/map'
import { cantoDaSombra, conferir, prepararTerreno } from './terrenoDaSombra'

const G = 50
const VAZIO: MapData = { ...createEmptyMap('m', 'Mapa', 60, 40, G), offFloor: 'free' }
const casas = (...pontos: readonly (readonly [number, number])[]) => pontos.map(([x, y]) => ({ x: x * G, y: y * G }))
const parede = (x1: number, y1: number, x2: number, y2: number) => ({ id: `p${x1}-${y1}`, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null })
const sala = { id: 's', points: casas([10, 10], [16, 10], [16, 16], [10, 16]), tag: '', fillColor: '#333333', fillPattern: 'solid' as const, data: {}, room: { name: 'Cofre' } } // as const: o padrão é um dos dois do tipo
const lugar = { id: 'l', tipo: 'circo' as const, tamanho: 'medio' as const, cor: 'vinho', entrada: 0 as const, gente: 'media' as const, semente: 3, x: 40 * G, y: 4 * G, largura: 12 * G, altura: 10 * G, pecas: [{ tipo: 'objeto' as const, id: 'placa' }], placa: 'placa' } // as const: valores das listas do tipo
const agua = (pontos: readonly (readonly [number, number])[], tipo: 'lago' | 'rio', largura: number) => ({ id: tipo, tipo, pontos: casas(...pontos), largura: largura * G, cor: '#3a6b7c' })
const com = (muda: object): MapData => ({ ...VAZIO, ...muda })
const ali = (map: MapData, em: readonly [number, number], lados: readonly [number, number] = [8, 6]) => conferir(prepararTerreno(map, [0]), em, lados)

describe('a sombra do lugar que vai nascer', () => {
  it('diz por que não cabe, encosta sem reclamar, e cresce só até o maior mapa', () => {
    const cheio = com({
      regions: [sala], walls: [parede(10, 10, 16, 10), parede(16, 10, 16, 16), parede(24, 20, 24, 30)], props: [criarMovel('caixa', { x: 5.5 * G, y: 30.5 * G }, G, 'caixa'), { ...criarMovel('caixa', { x: 46 * G, y: 9 * G }, G, 'placa'), luminoso: { texto: 'Circo Estrela' } }],
      aguas: [agua([[44, 24], [54, 24], [54, 34], [44, 34]], 'lago', 1)], lugares: [lugar],
    })
    expect([ali(cheio, [12, 12]), ali(cheio, [22, 22]), ali(cheio, [2, 27]), ali(cheio, [46, 26]), ali(cheio, [42, 6])].map((c) => c.porque)).toEqual([
      'Tem uma sala aqui.', 'Tem uma parede aqui.', 'Tem um objeto aqui.', 'Tem água aqui.', 'Aqui já está “Circo Estrela”.',
    ])
    // Rente à sala, dos dois lados, e rente ao circo: não sobra casa nenhuma entre eles.
    expect([ali(cheio, [16, 10]), ali(cheio, [2, 10]), ali(cheio, [32, 5])].map((c) => c.cabe)).toEqual([true, true, true])
    expect([ali(VAZIO, [56, 36]), ali(VAZIO, [70, 2]), ali(VAZIO, [995, 2])].map(({ cabe, cresce, semMapa }) => [cabe, cresce, semMapa]), 'para fora do mapa').toEqual([[true, true, false], [true, true, false], [false, false, true]])
    expect([cantoDaSombra([20.4, 10.4], [8, 6]), cantoDaSombra([1, 1], [8, 6])], 'no meio do ponteiro, e sem sair pelo começo').toEqual([[16, 7], [0, 0]])
  })

  it('o rio na diagonal segura só onde ele corre, e a ficha que anda não refaz a conta', () => {
    const rio = com({ aguas: [agua([[2, 2], [58, 38]], 'rio', 2)] })
    expect([ali(rio, [48, 2]).cabe, ali(rio, [2, 30]).cabe, ali(rio, [26, 17]).porque]).toEqual([true, true, 'Tem água aqui.'])
    const antes = prepararTerreno(rio, [0])
    expect(prepararTerreno({ ...rio, tokens: [...rio.tokens], pins: [...rio.pins] }, [0]), 'uma ficha andou').toBe(antes)
    expect(prepararTerreno({ ...rio, walls: [parede(1, 1, 5, 1)] }, [0]), 'uma parede nova').not.toBe(antes)
  })

  it('a praia cabe na beira só com o mar dela virado para a água', () => {
    const costa = prepararTerreno(com({ aguas: [agua([[-20, -20], [80, -20], [80, 12], [60, 12], [40, 12], [20, 12], [0, 12], [-20, 12]], 'lago', 1)] }), [0])
    const lados = [30, 22] as const // as const: o par tem dois números
    const virada = ([0, 2] as const).map((entrada) => [6, 7, 8, 9].map((y) => conferir(costa, [10, 12 - y], lados, { entrada, tamanho: 'medio' }))) // as const: duas das quatro entradas
    expect(virada[0].some((c) => c.cabe && c.noMar), 'a entrada na terra').toBe(true)
    expect(virada[1].every((c) => !c.cabe && c.porque?.includes('Gire com R') === true), 'de costas').toBe(true)
    expect(conferir(prepararTerreno(VAZIO, [0]), [5, 5], lados, { entrada: 0, tamanho: 'medio' }), 'longe da água, ela traz o mar').toMatchObject({ cabe: true, noMar: false })
  })
})
