/** E08: diminuir o mapa não apaga nada, diz o que ficou fora, e "Trazer todos" põe de volta com o arranjo, num Ctrl+Z só. */
import { beforeEach, describe, expect, it } from 'vitest'
import { buildLineDrawing, buildRoomFromDraft } from '../lib/drawingFactory'
import { createEmptyMap, setMapSize } from '../lib/mapFactory'
import { chaoDaPrevia } from '../lib/foraDoMapa/chaoDaPrevia'
import { corMediaDosPixels } from '../lib/foraDoMapa/corDaImportada'
import { conjuntosDeFora } from '../lib/foraDoMapa/conjuntos'
import { pecasDeFora } from '../lib/foraDoMapa/fora'
import { contaDasPecas } from '../lib/foraDoMapa/textos'
import { MATERIAIS_DO_CHAO } from '../lib/terrenoDoChao'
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

  it('o gás trazido vai para a vaga mais perto do outro gás; sem vaga, fica por cima, com aviso e nada perdido', () => {
    const [colunas, linhas] = [40, 20]
    const comGas = (daqui: readonly (readonly [number, number])[], deFora: readonly (readonly [number, number])[]): MapData => {
      const bitsDe = (casas: readonly (readonly [number, number])[]): string => {
        const bits = new Uint8Array(bytesDe(colunas * linhas))
        for (const [coluna, linha] of casas) porBit(bits, linha * colunas + coluna, true)
        return gravarBits(bits)
      }
      return {
        ...createEmptyMap('cripta', 'Cripta', 20, linhas, GRADE),
        gas: { casa: GRADE, colunas, linhas, gases: [{ id: 'trazido', cor: '#8fa27a', casas: [{ bits: bitsDe(deFora) }] }, { id: 'de-dentro', cor: '#aa5500', casas: [{ bits: bitsDe(daqui) }] }] },
      }
    }
    const casasDe = (map: MapData, id: string): string[] => {
      const { gas } = map
      const g = gas?.gases.find((um) => um.id === id)
      if (gas === undefined || g === undefined) throw new Error(`o gás ${id} sumiu`)
      return retangulosDoGas(gas, g, 0).flatMap(({ x, y, w }) => Array.from({ length: w / GRADE }, (_, i) => `${x / GRADE + i},${y / GRADE}`))
    }
    const avisos = (): string[] => useToastStore.getState().toasts.map((t) => t.text)
    const AVISO = 'Não havia lugar livre: 1 gás ficou por cima de outro. Nada se perdeu.'
    const DE_FORA = [[32, 8], [33, 8], [33, 9]] as const

    // O outro gás está bem onde ele cairia: duas casas para cima há lugar, e a mancha anda inteira até lá.
    useMapStore.setState({ map: comGas([[18, 8], [19, 8], [19, 9], [18, 9], [17, 8], [17, 9]], DE_FORA), past: [], future: [] })
    trazerEMostrar(pecasDeFora(useMapStore.getState().map).fora.map((peca) => peca.item))
    const comVaga = useMapStore.getState().map
    expect(casasDe(comVaga, 'trazido')).toEqual(['18,6', '19,6', '19,7'])
    expect(casasDe(comVaga, 'de-dentro')).toHaveLength(6)
    expect(avisos()).toEqual([])

    // Sem casa livre no mapa: ele entra por cima, as casas dos dois seguem as mesmas, e um Ctrl+Z desfaz.
    const cheio = comGas(Array.from({ length: 20 * linhas }, (_, i) => [i % 20, Math.floor(i / 20)] as const), DE_FORA)
    useMapStore.setState({ map: cheio, past: [], future: [] })
    trazerEMostrar(pecasDeFora(cheio).fora.map((peca) => peca.item))
    const juntos = useMapStore.getState().map
    expect(casasDe(juntos, 'trazido')).toEqual(['18,8', '19,8', '19,9'])
    expect(casasDe(juntos, 'de-dentro')).toHaveLength(20 * linhas)
    expect(juntos.gas?.gases.map((g) => g.id)).toEqual(['de-dentro', 'trazido'])
    expect(avisos()).toEqual([AVISO])
    expect(useMapStore.getState().past).toHaveLength(1)
    useMapStore.getState().undo()
    expect(useMapStore.getState().map).toEqual(cheio)
  })

  it('a prévia do tamanho mostra o chão na cor do material e da textura, e o liso na cor dele', () => {
    const peca = (id: string, cx: number, material?: string): MapData['floor'][number] => ({ id, shape: { kind: 'rect', cx, cy: 500, w: 400, h: 400 }, op: 'add', modifiers: {}, ...(material === undefined ? {} : { material }) })
    const map: MapData = {
      ...createEmptyMap('praca', 'Praça', 40, 20, GRADE),
      floor: [peca('gramado', 300, 'grama'), peca('pintado', 1000), peca('liso', 1700)],
      texturas: [{ id: 'piso', tipo: 'balde', textura: 'lajotas', forca: 1, alvo: { tipo: 'area', pontos: [{ x: 800, y: 300 }, { x: 1200, y: 300 }, { x: 1200, y: 700 }, { x: 800, y: 700 }] } }],
    }
    const trechos = chaoDaPrevia(map, 0)
    const [grama, lajota] = trechos
    expect(trechos).toHaveLength(2)
    expect(grama?.color).toBe(MATERIAIS_DO_CHAO.find((material) => material.textura === 'grama')?.amostra)
    expect(lajota?.color).toMatch(/^#[0-9a-f]{6}$/)
    expect(trechos.map((t) => t.color)).not.toContain(map.floorStyle.fillColor)
    // Cada cor só em cima do chão dela.
    const colunas = (d: string | undefined): number[] => [...(d ?? '').matchAll(/M([\d.]+) /g)].map((m) => Number(m[1]))
    expect(Math.max(...colunas(grama?.d))).toBeLessThan(500)
    expect(Math.min(...colunas(lajota?.d))).toBeGreaterThan(780)
    // No piso de cima não há chão nenhum.
    expect(chaoDaPrevia(map, 1)).toEqual([])
  })

  it('a prévia do tamanho mostra o chão da textura importada na cor média da imagem dela', () => {
    const id = 'importada:musgo'
    const map: MapData = { ...createEmptyMap('praca', 'Praça', 40, 20, GRADE), floor: [{ id: 'clareira', shape: { kind: 'rect', cx: 500, cy: 500, w: 400, h: 400 }, op: 'add', modifiers: {}, material: id }] }
    // Dois pixels cheios, um pela metade e um transparente, que não conta.
    const cor = corMediaDosPixels([10, 200, 40, 255, 30, 100, 40, 255, 20, 150, 40, 128, 255, 0, 255, 0])
    expect(cor).toBe('#149628')
    // Enquanto a imagem não foi lida, o chão fica na cor da miniatura; a toda transparente não tem cor nenhuma.
    expect(chaoDaPrevia(map, 0)).toEqual([])
    expect(chaoDaPrevia(map, 0, new Map([[id, cor ?? '']])).map((t) => t.color)).toEqual(['#149628'])
    expect(corMediaDosPixels([255, 0, 255, 0])).toBeNull()
  })
})
