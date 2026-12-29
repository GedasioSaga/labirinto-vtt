/** E08: diminuir o mapa não apaga nada, diz o que ficou fora, e "Trazer todos" põe de volta com o arranjo, num Ctrl+Z só. */
import { beforeEach, describe, expect, it } from 'vitest'
import { buildLineDrawing, buildRoomFromDraft } from '../lib/drawingFactory'
import { createEmptyMap, setMapSize } from '../lib/mapFactory'
import { conjuntosDeFora } from '../lib/foraDoMapa/conjuntos'
import { pecasDeFora } from '../lib/foraDoMapa/fora'
import { contaDasPecas } from '../lib/foraDoMapa/textos'
import { MINIGAME_BOLHA_PADRAO } from '../minigames/bolha/tipos'
import { bytesDe, gravarBits, porBit, quantasCasas, retangulosDoGas } from '../regras/gas'
import type { MapData } from '../types/map'
import { useAdventureStore } from './adventureStore'
import { trazerNoMapa } from './mapa/trazerNoMapa'
import { useMapStore } from './mapStore'
import { irAoConjunto, trazerEMostrar } from './oQueFicouFora'
import { useToastStore } from './toastStore'

const GRADE = 50

/** Uma casa de paredes soltas no canto direito, com cama, ficha e pino; e uma ficha longe dela, que fica no mapa. */
function mapaComCasa(id = 'mapa'): MapData {
  const vazio = createEmptyMap(id, 'Vila', 40, 40, GRADE)
  const parede = (n: number, x1: number, y1: number, x2: number, y2: number) => ({ id: `w${n}`, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
  return {
    ...vazio,
    walls: [parede(1, 1500, 1500, 1800, 1500), parede(2, 1800, 1500, 1800, 1700), parede(3, 1800, 1700, 1500, 1700), parede(4, 1500, 1700, 1500, 1500)],
    props: [{ id: 'cama', src: '', x: 1575, y: 1575, width: 50, height: 100, linkedMapPath: null, mobilia: 'catre' }],
    tokens: [
      { id: 'dona', characterId: null, name: 'Dona da casa', x: 1675, y: 1625, size: 1, image: null },
      { id: 'longe', characterId: null, name: 'Viajante', x: 125, y: 125, size: 1, image: null },
    ],
    pins: [{ id: 'pino', x: 1725, y: 1575, kind: 'exclamacao', description: 'Carta na mesa', image: null }],
  }
}

const lugares = (map: MapData) => ({
  parede: { x: map.walls[0].x1, y: map.walls[0].y1 },
  cama: { x: map.props[0].x, y: map.props[0].y },
  dona: { x: map.tokens[0].x, y: map.tokens[0].y },
  pino: { x: map.pins[0].x, y: map.pins[0].y },
})
/** Onde cada coisa está em relação ao canto da casa. */
const arranjo = (map: MapData) => {
  const { parede, ...resto } = lugares(map)
  return Object.values(resto).map(({ x, y }) => [x - parede.x, y - parede.y])
}
const conta = (map: MapData) => contaDasPecas(pecasDeFora(map).fora.map((peca) => peca.item.kind))
const contaDasCortadas = (map: MapData) => contaDasPecas(pecasDeFora(map).cortadas.map((peca) => peca.item.kind))
const trazerTudo = (map: MapData) => trazerNoMapa(map, pecasDeFora(map).fora.map((peca) => peca.item)).map

describe('o que fica fora do mapa', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] })
    useMapStore.setState({ map: mapaComCasa(), past: [], future: [] })
  })

  it('diminuir conta a casa inteira, trazer a põe de volta com o arranjo e um Ctrl+Z desfaz', () => {
    const antes = useMapStore.getState().map
    useMapStore.getState().setMapSize(20, 20)
    const pequeno = useMapStore.getState().map

    expect(useToastStore.getState().toasts.map((t) => t.text)).toEqual(['Ficou fora do mapa: 1 pino, 1 ficha, 1 móvel, 4 paredes. Nada foi apagado.'])
    expect(pequeno.walls).toBe(antes.walls)
    const conjuntos = conjuntosDeFora(pequeno, pecasDeFora(pequeno).fora)
    // A casa é UMA linha, com o nome de quem mora nela; a ficha que ficou no mapa não entra.
    expect(conjuntos.map((c) => [c.nome, c.detalhe])).toEqual([['Dona da casa', 'e mais 1 pino, 1 móvel, 4 paredes (Carta na mesa)']])

    useMapStore.getState().trazerParaDentro(conjuntos.flatMap((c) => c.itens))
    const trazido = useMapStore.getState().map
    expect(conta(trazido)).toBe('')
    expect(arranjo(trazido)).toEqual(arranjo(antes))
    expect(lugares(trazido).parede).toEqual({ x: 700, y: 800 })
    expect(trazido.tokens[1]).toBe(antes.tokens[1])
    expect(useMapStore.getState().past).toHaveLength(2)

    useMapStore.getState().undo()
    expect(lugares(useMapStore.getState().map)).toEqual(lugares(antes))

    // A sala entra pelo nome que o mestre deu; a região comum, que não tem nome, pela conta.
    const sala = buildRoomFromDraft('sala', ['a', 'b', 'c', 'd'], { x: 500, y: 100 }, { x: 700, y: 300 }, undefined, undefined, 'Cozinha')
    const comum = { ...sala.region, id: 'comum', room: undefined, points: sala.region.points.map(({ x, y }) => ({ x, y: y + 400 })) }
    const comSalas = { ...createEmptyMap('salas', 'Salas', 5, 20, GRADE), regions: [sala.region, comum], walls: sala.walls }
    expect(conjuntosDeFora(comSalas, pecasDeFora(comSalas).fora).map((c) => c.nome)).toEqual(['Cozinha', '1 sala'])
  })

  it('o que está inteiro além da borda conta como fora, mesmo encostado nela ou numa peça cortada', () => {
    const diminuir = (map: MapData, largura: number, altura: number): MapData => {
      useToastStore.setState({ toasts: [] })
      useMapStore.setState({ map, past: [], future: [] })
      useMapStore.getState().setMapSize(largura, altura)
      return useMapStore.getState().map
    }
    const avisos = () => useToastStore.getState().toasts.map((t) => t.text)

    // Seis salas em fila, parede com parede, de 5 casas cada.
    const salas = [0, 1, 2, 3, 4, 5].map((n) => buildRoomFromDraft(`sala${n}`, [`${n}a`, `${n}b`, `${n}c`, `${n}d`], { x: n * 250, y: 0 }, { x: n * 250 + 250, y: 250 }))
    const masmorra = { ...createEmptyMap('masmorra', 'Masmorra', 30, 10, GRADE), regions: salas.map((sala) => sala.region), walls: salas.flatMap((sala) => sala.walls) }
    const noMeioDaSala = diminuir(masmorra, 7, 10)
    expect(conta(noMeioDaSala)).toBe('4 salas')
    expect(contaDasCortadas(noMeioDaSala)).toBe('1 sala')
    expect(avisos()).toEqual(['Ficou fora do mapa: 4 salas. Nada foi apagado.'])
    const naParede = diminuir(masmorra, 5, 10)
    expect(conta(naParede)).toBe('5 salas')
    expect(contaDasCortadas(naParede)).toBe('')

    // A borda em cima da parede da casa: ela inteira está fora, e volta inteira.
    const casa = mapaComCasa()
    const rente = diminuir(casa, 30, 40)
    expect(conta(rente)).toBe('1 pino, 1 ficha, 1 móvel, 4 paredes')
    expect(arranjo(trazerTudo(rente))).toEqual(arranjo(casa))

    // A estrada em diagonal que a borda corta passa ao lado da casa, sem encostar: a casa não é dela.
    const comEstrada = diminuir({ ...casa, drawings: [buildLineDrawing('estrada', { x: 100, y: 900 }, { x: 1900, y: 1990 }, '#886644', 10)] }, 20, 20)
    expect(contaDasCortadas(comEstrada)).toBe('1 desenho')
    expect(arranjo(trazerTudo(comEstrada))).toEqual(arranjo(casa))

    // A borda no meio da casa: a parede do lado de fora é da casa, e trazê-la sozinha a desmancharia. Vazia, o aviso diz.
    const cortada = diminuir(casa, 33, 40)
    expect(conta(cortada)).toBe('1 pino, 1 ficha')
    expect(contaDasCortadas(cortada)).toBe('3 paredes')
    diminuir({ ...casa, props: [], tokens: [], pins: [] }, 33, 40)
    expect(avisos()).toEqual(['A borda corta: 3 paredes. Nada foi apagado.'])
  })

  it('na cena de fundo, cada mudança é um passo no desfazer dela e a cena aberta não sente', () => {
    const cripta = mapaComCasa('mapa-cripta')
    useAdventureStore.setState({ cache: { cripta: { status: 'ok', map: cripta, past: [], future: [], camera: null } }, dirty: {} })
    const daCripta = () => {
      const slot = useAdventureStore.getState().cache.cripta
      if (slot.status !== 'ok') throw new Error('a cripta devia estar carregada')
      return slot
    }
    const aberta = useMapStore.getState().map

    const passo = useAdventureStore.getState().passoNaCenaDeFundo
    passo('cripta', (map) => setMapSize(map, 20, 20))
    expect(conta(daCripta().map)).toBe('1 pino, 1 ficha, 1 móvel, 4 paredes')
    passo('cripta', (map) => trazerNoMapa(map, pecasDeFora(map).fora.map((peca) => peca.item)).map)

    expect(conta(daCripta().map)).toBe('')
    expect(daCripta().past.map((m) => m.width)).toEqual([40, 20])
    expect(useMapStore.getState().map).toBe(aberta)
  })

  it('a poça, o gás, o papel e o selo de jogo também contam, com "Ir até" e "Trazer" num Ctrl+Z só', () => {
    const [colunas, linhas] = [40, 20]
    const bits = new Uint8Array(bytesDe(colunas * linhas))
    for (const [coluna, linha] of [[32, 8], [33, 8], [33, 9]]) porBit(bits, linha * colunas + coluna, true)
    const porao: MapData = {
      ...createEmptyMap('porao', 'Porão', colunas, linhas, GRADE),
      pocas: [
        { id: 'poca', x: 1625, y: 325, raio: 1, liquido: 'agua' },
        { id: 'de-dentro', x: 125, y: 125, raio: 1, liquido: 'agua' },
      ],
      gas: { casa: GRADE, colunas, linhas, gases: [{ id: 'nevoeiro', cor: '#8fa27a', casas: [{ bits: gravarBits(bits) }] }] },
      documentos: [{ id: 'bilhete', docId: 'doc', lugar: { tipo: 'ponto', x: 1725, y: 325 }, depois: 'fica' }],
      desafios: [{ id: 'bolha', nome: 'Emboscada', lugar: { tipo: 'ponto', x: 1675, y: 325 }, outrosLugares: [{ lugar: { tipo: 'ponto', x: 1675, y: 825 } }], minigame: MINIGAME_BOLHA_PADRAO }],
    }
    useMapStore.setState({ map: porao, past: [], future: [] })
    useMapStore.getState().setMapSize(20, 20)
    const pequeno = useMapStore.getState().map
    expect(useToastStore.getState().toasts.map((t) => t.text)).toEqual(['Ficou fora do mapa: 1 poça, 1 gás, 1 papel, 2 selos de jogo. Nada foi apagado.'])
    const conjuntos = conjuntosDeFora(pequeno, pecasDeFora(pequeno).fora)
    expect(conjuntos.map((c) => [c.nome, c.detalhe])).toEqual([['Emboscada', 'e mais 1 poça, 1 papel'], ['1 gás', ''], ['Emboscada · ponto 2', 'selo de jogo']])

    // "Ir até": a câmera vai, e nada que o editor não sabe escolher entra na seleção.
    for (const conjunto of conjuntos) irAoConjunto(conjunto)
    expect(useMapStore.getState().selection).toEqual([])
    expect(useMapStore.getState().map).toBe(pequeno)

    trazerEMostrar(conjuntos.flatMap((c) => c.itens))
    const trazido = useMapStore.getState().map
    expect(conta(trazido)).toBe('')
    expect(trazido.pocas?.[1]).toBe(porao.pocas?.[1])
    // O arranjo fica: tudo andou o mesmo tanto, em casas inteiras.
    const andou = (trazido.pocas?.[0]?.x ?? 0) - 1625
    expect(andou).toBeLessThan(0)
    expect(Math.abs(andou) % GRADE).toBe(0)
    expect(trazido.documentos?.[0]?.lugar).toEqual({ tipo: 'ponto', x: 1725 + andou, y: 325 })
    expect(trazido.desafios?.[0]).toMatchObject({ lugar: { tipo: 'ponto', x: 1675 + andou, y: 325 }, outrosLugares: [{ lugar: { tipo: 'ponto', x: 1675 + andou, y: 825 } }] })
    const gas = trazido.gas
    const [nevoeiro] = gas?.gases ?? []
    if (gas === undefined || nevoeiro === undefined) throw new Error('o gás devia estar no mapa')
    expect(quantasCasas(gas, nevoeiro, 0)).toBe(3)
    expect(retangulosDoGas(gas, nevoeiro, 0)[0]).toMatchObject({ x: 1600 + andou, y: 400 })

    expect(useMapStore.getState().past).toHaveLength(2)
    useMapStore.getState().undo()
    expect(useMapStore.getState().map).toEqual(pequeno)
  })
})
