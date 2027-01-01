import { describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { useFerramentaDaMarinha } from '../../stores/ferramentaDaMarinha'
import { pegarABase } from '../../stores/marinha/fazerABase'
import { useMapStore } from '../../stores/mapStore'
import { contaNaMao, useSombraDoLugar, type LugarNaMao } from '../../stores/sombraDoLugarStore'
import type { MapData } from '../../types/map'
import type { BaseNoMapa } from '../../types/mapa/marinha'
import { plantaDaBase } from '../marinha/planta'
import { ladosVirados } from '../marinha/levantar'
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
    // A lava e a água escondida dos jogadores não molham quem anda, mas estão no mapa do mestre.
    const [lago, rio] = [agua([[10, 10], [20, 10], [20, 20], [10, 20]], 'lago', 1), agua([[2, 30], [58, 30]], 'rio', 2)]
    expect([{ ...lago, liquido: 'lava' }, { ...lago, secret: true }, { ...rio, liquido: 'lava' }, { ...rio, secret: true }].map((a) => [ali(com({ aguas: [a] }), [11, 12]).porque, ali(com({ aguas: [a] }), [11, 27]).porque, ali(com({ aguas: [a] }), [30, 20]).cabe])).toEqual([
      ['Tem lava aqui.', null, true], ['Tem água aqui.', null, true], [null, 'Tem lava aqui.', true], [null, 'Tem água aqui.', true],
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

    // Levando um lugar, o mapa sem ele também só se refaz quando o terreno muda: o relógio da vida troca o mapa a cada passo de NPC.
    const semEle = vi.fn((m: MapData): MapData => ({ ...m, aguas: [] }))
    const levando: LugarNaMao = { dono: 'levar', nome: 'Circo', lados: [8, 6], porta: null, desniveis: [0], semEle, por: () => undefined }
    const passos = [rio, { ...rio, tokens: [...rio.tokens] }, { ...rio, tokens: [...rio.tokens] }, { ...rio, walls: [parede(1, 1, 5, 1)] }].map((m) => [contaNaMao(levando, m, 0, [26, 17]).cabe, semEle.mock.calls.length])
    expect(passos).toEqual([[true, 1], [true, 1], [true, 1], [true, 2]])
  })

  it('a base na mão: dois toques no R são dois giros, o clique põe a que está desenhada, e Mudar uma do mapa a larga', async () => {
    useMapStore.setState({ map: VAZIO, pisoAtivo: 0 })
    useFerramentaDaMarinha.getState().mudar({ entrada: 0, tamanho: 'menor' })
    const por = vi.fn()
    await pegarABase(por)
    const naMao = (): LugarNaMao => useSombraDoLugar.getState().naMao ?? expect.fail('nada na mão')
    const deitada = naMao().lados
    const girar = naMao().girar
    girar?.()
    girar?.()
    girar?.()
    const desenhada = useFerramentaDaMarinha.getState().escolhas
    expect([desenhada.entrada, naMao().porta?.lado, naMao().lados]).toEqual([3, 3, [deitada[1], deitada[0]]])

    // O tamanho novo ainda está na conta: o clique é o da sombra que ele vê.
    useFerramentaDaMarinha.getState().mudar({ tamanho: 'maior' })
    naMao().por({ em: [1, 1] }, false)
    expect(por.mock.calls).toEqual([[{ em: [1, 1] }, desenhada]])
    expect(ladosVirados(plantaDaBase(desenhada), 3)).toEqual(naMao().lados)
    await vi.waitFor(() => expect(naMao().lados).not.toEqual([deitada[1], deitada[0]]))

    const doMapa: BaseNoMapa = { ...desenhada, id: 'b', nome: 'Forte', x: 0, y: 0, largura: 10 * G, altura: 10 * G, marca: '', pecas: [] }
    useFerramentaDaMarinha.getState().mudarABase(doMapa)
    expect(useSombraDoLugar.getState().naMao).toBeNull()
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
