import { beforeEach, describe, expect, it, vi } from 'vitest'
import { tamanhoNaturalDoTipo } from '../carimbos/catalogo'
import { cadeadoDoItem, contarTravados, resumoDosVarios } from '../lib/edicaoEmMassa/mudarVarios'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { unidadeDoRelevo } from '../lib/relevo'
import type { SelectionSet } from '../lib/selectionModel'
import type { Carimbo, Light, MapData, Prop, Token } from '../types/map'
import { useMapStore } from './mapStore'
import { subscribeToShapesRedraw } from './shapesSubscription'
import { useToastStore } from './toastStore'

/**
 * EDITAR VÁRIOS DE UMA VEZ (22/12/2026, item 26): cor, tamanho e cadeado mudam em todos os escolhidos num passo só
 * do Ctrl+Z. O travado só aceita o cadeado, e quem bate no limite do tipo para nele sem segurar os outros.
 */

const GRADE = 50
const VAZIO = createEmptyMap('m-massa', 'Taverna', 20, 20, GRADE)
const NATURAL = tamanhoNaturalDoTipo('pinheiro', unidadeDoRelevo(VAZIO), GRADE)

const cadeira = criarMovel('cadeira', { x: 100, y: 100 }, GRADE, 'cadeira')
const presa = { ...criarMovel('cadeira', { x: 200, y: 100 }, GRADE, 'presa'), locked: true }
const pinheiro: Carimbo = { id: 'pinheiro', tipo: 'pinheiro', x: 300, y: 300, tamanho: Math.round(NATURAL), giro: 0 }
const tocha: Light = { id: 'tocha', x: 400, y: 100, radius: 200, color: '#ffcc88', intensity: 1 }
/** Já no maior tamanho da ficha: aumentar não a encolhe nem segura os outros. */
const gigante: Token = { id: 'gigante', characterId: null, name: 'Gigante', x: 500, y: 500, size: 6, image: null }

const TODOS: SelectionSet = [
  { kind: 'prop', id: 'cadeira' },
  { kind: 'prop', id: 'presa' },
  { kind: 'carimbo', id: 'pinheiro' },
  { kind: 'light', id: 'tocha' },
  { kind: 'token', id: 'gigante' },
]
const AZUL = '#2266aa'

const loja = () => useMapStore.getState()
const mapa = (): MapData => loja().map
const travas = () => [...mapa().props, ...(mapa().carimbos ?? []), ...mapa().lights, ...mapa().tokens].map((item) => item.locked === true)

beforeEach(() => {
  useToastStore.setState({ toasts: [] })
  loja().loadMap({ ...VAZIO, props: [cadeira, presa], carimbos: [pinheiro], lights: [tocha], tokens: [gigante] })
  loja().setSelection(TODOS)
})

describe('editar vários de uma vez', () => {
  it('"Sua cor" arrastada em vários é um passo por tinta, e a cor pronta é sempre um passo', () => {
    const postes = ['a', 'b'].map((id, i) => criarMovel('posteDeFio', { x: 100 + 100 * i, y: 100 }, GRADE, id))
    loja().loadMap({ ...VAZIO, props: postes })
    loja().setSelection(postes.map(({ id }) => ({ kind: 'prop', id })))
    for (const corpo of ['#101010', '#202020', '#303030']) loja().mudarPinturaDosVarios({ corpo, faixa: '#35618f' }, undefined, 'corpo')
    for (const faixa of ['#404040', '#505050']) loja().mudarPinturaDosVarios({ corpo: '#303030', faixa }, undefined, 'faixa')
    expect(loja().past).toHaveLength(2)
    for (const corpo of ['#8f999f', '#34496b']) loja().mudarPinturaDosVarios({ corpo, faixa: '#59646c' })
    expect(loja().past).toHaveLength(4)
    for (let i = 0; i < 4; i += 1) loja().undo()
    expect(mapa().props).toEqual(postes)
  })

  it('rios, lagos, trilhos, barrancos, abismos e zonas também mudam em massa, no que cada um tem, e a camada trancada os segura', () => {
    const quadrado = [[100, 100], [300, 100], [300, 300], [100, 300]].map(([x, y]) => ({ x, y }))
    const reta = (y: number) => [{ x: 50, y }, { x: 950, y }]
    const terreno: MapData = {
      ...VAZIO,
      aguas: [
        { id: 'rio', tipo: 'rio', pontos: reta(500), cor: '#3f7fa6', corPronta: 'rio' },
        { id: 'rio2', tipo: 'rio', pontos: reta(600), cor: '#3f7fa6', largura: 5 },
        { id: 'lago', tipo: 'lago', pontos: quadrado, cor: '#3f7fa6', ilhas: [[150, 150, 250, 150, 250, 250, 150, 250]] },
      ],
      trilhos: [{ id: 'trilho', pontos: reta(700), tipo: 'carga', bitola: 1.2 }, { id: 'trilho2', pontos: reta(800), tipo: 'metro', bitola: 1 }],
      barranco: { quadrado: GRADE, origem: { x: 0, y: 0 }, riscos: [{ id: 'risco', pontos: quadrado, lado: 1 }], quadrados: [], rampas: [] },
      abismos: [{ id: 'abismo', pontos: quadrado }, { id: 'abismo2', pontos: quadrado, brilho: 'verde' }],
      concealZones: [{ id: 'zona', name: 'Zona', points: quadrado, revealed: false }],
    }
    const escolher = (...itens: readonly (readonly [SelectionSet[number]['kind'], string])[]): void => loja().setSelection(itens.map(([kind, id]) => ({ kind, id })))
    loja().loadMap(terreno)
    const aberto = mapa()
    escolher(['agua', 'rio'], ['agua', 'rio2'], ['trilho', 'trilho'], ['trilho', 'trilho2'])
    loja().mudarCorDosVarios(AZUL)
    expect(mapa().aguas?.map((a) => [a.cor, a.corPronta])).toEqual([[AZUL, undefined], [AZUL, undefined], ['#3f7fa6', undefined]])
    loja().mudarTamanhoDosVarios(1.5)
    expect([mapa().aguas?.map((a) => a.largura), mapa().trilhos?.map((t) => t.bitola)]).toEqual([[3, 6, undefined], [1.8, 1.5]])
    expect([mapa().trilhos?.[0].pontos, loja().past.length]).toEqual([reta(700), 2])

    escolher(['agua', 'lago'], ['barranco', 'risco'], ['abismo', 'abismo'], ['abismo', 'abismo2'], ['zone', 'zona'])
    loja().mudarTamanhoDosVarios(1.5)
    const maior = [[50, 50], [350, 50], [350, 350], [50, 350]].map(([x, y]) => ({ x, y }))
    expect([mapa().aguas?.[2].pontos, mapa().barranco?.riscos[0].pontos, mapa().abismos?.[0].pontos, mapa().concealZones[0].points]).toEqual([maior, maior, maior, maior])
    expect(mapa().aguas?.[2].ilhas).toEqual([[125, 125, 275, 125, 275, 275, 125, 275]])
    loja().mudarBrilhoDosVarios('brasa')
    expect([mapa().abismos?.map((a) => a.brilho), loja().past.length]).toEqual([['brasa', 'brasa'], 4])

    for (let i = 0; i < 4; i += 1) loja().undo()
    expect(mapa()).toEqual(aberto)
    loja().loadMap({ ...terreno, versaoDasCamadas: 2, lockedLayers: ['terreno', 'chao'] })
    const trancado = mapa()
    escolher(['agua', 'rio'], ['trilho', 'trilho'], ['abismo', 'abismo'])
    loja().mudarCorDosVarios(AZUL)
    loja().mudarTamanhoDosVarios(2)
    expect([mapa() === trancado, loja().past]).toEqual([true, []])
  })

  it('cor, tamanho e cadeado mudam em todos, um passo cada, e o travado só aceita o cadeado', () => {
    const aberto = mapa()

    // Arrastar no seletor de cor manda uma cor atrás da outra: um passo só.
    loja().mudarCorDosVarios('#113355')
    loja().mudarCorDosVarios(AZUL)
    expect(mapa().props.map((p) => p.mobiliaCor)).toEqual([AZUL, undefined])
    expect([mapa().lights[0].color, mapa().tokens[0].color]).toEqual([AZUL, AZUL])
    expect(mapa().carimbos).toBe(aberto.carimbos)
    expect(loja().past).toHaveLength(1)

    loja().mudarTamanhoDosVarios(1.5)
    const [maior, igual] = mapa().props
    expect([maior.width, maior.height, maior.x, maior.y]).toEqual([cadeira.width * 1.5, cadeira.height * 1.5, 100, 100])
    expect([igual.width, igual.height]).toEqual([presa.width, presa.height])
    expect(mapa().carimbos?.[0].tamanho).toBeCloseTo(pinheiro.tamanho * 1.5, 0)
    expect(mapa().lights[0].radius).toBe(300)
    expect(mapa().tokens[0].size).toBe(6)
    // O carimbo para nos 250% do natural dele, o mesmo limite da ficha e da alça.
    loja().mudarTamanhoDosVarios(4)
    expect(mapa().carimbos?.[0].tamanho).toBeCloseTo(NATURAL * 2.5, 0)
    expect(loja().past).toHaveLength(3)

    loja().travarOsVarios(true)
    expect(travas()).toEqual([true, true, true, true, true])
    // Tudo travado: cor e tamanho não mexem em nada, e não sobra passo vazio no Ctrl+Z.
    loja().mudarCorDosVarios('#ff0000')
    loja().mudarTamanhoDosVarios(0.5)
    expect(loja().past).toHaveLength(4)
    loja().travarOsVarios(false)
    expect(travas()).toEqual([false, false, false, false, false])

    for (let passo = 0; passo < 5; passo++) loja().undo()
    expect(mapa()).toEqual(aberto)

    // LARGOU A SELEÇÃO com tudo travado: o laço e o Ctrl+A pulam o travado, e "Destravar tudo" solta o piso num passo só.
    loja().setSelection(TODOS)
    loja().travarOsVarios(true)
    loja().setSelection([])
    expect(cadeadoDoItem(mapa(), { kind: 'light', id: 'tocha' })).toBe('travado')
    expect(contarTravados(mapa(), 0, [{ kind: 'light', id: 'tocha' }])).toEqual({ todos: 5, fora: 4 })
    loja().destravarTodosDoPiso()
    expect(travas()).toEqual([false, false, false, false, false])
    expect(useToastStore.getState().toasts.at(-1)?.text).toBe('5 itens destravados — Ctrl+Z desfaz')
    loja().undo()
    expect(travas()).toEqual([true, true, true, true, true])
    loja().undo()

    // A FICHA DE JOGADOR fica fora do cadeado de vários: travada, a dona para de andar. A já travada entra, para ter volta.
    const deJogador = new Set(['gigante'])
    const contagem = () => { const r = resumoDosVarios(mapa(), TODOS, deJogador); return [r.travados, r.comCadeado, r.jogadoresFora] }
    loja().setSelection(TODOS)
    expect(contagem()).toEqual([1, 4, 1])
    loja().travarOsVarios(true, undefined, deJogador)
    expect(travas()).toEqual([true, true, true, true, false])
    expect(contagem()).toEqual([4, 4, 1])
    loja().undo()
    loja().travarOsVarios(true)
    expect(contagem()).toEqual([5, 5, 0])
    loja().travarOsVarios(false, undefined, deJogador)
    expect(travas()).toEqual([false, false, false, false, false])
    loja().undo()
    loja().undo()

    // A MOLDURA em volta do grupo segue o tamanho novo, e o Ctrl+Z, com só móveis e fichas escolhidos.
    loja().setSelection([{ kind: 'prop', id: 'cadeira' }, { kind: 'token', id: 'gigante' }])
    const redesenhar = vi.fn()
    const parar = subscribeToShapesRedraw(redesenhar)
    loja().mudarTamanhoDosVarios(0.9)
    expect(redesenhar).toHaveBeenCalledTimes(1)
    loja().undo()
    expect(redesenhar).toHaveBeenCalledTimes(2)
    parar()
  })
})

/** Uma mesa de 4 por 2 casas com um prato em cada canto (um deles travado), e outra girada com o prato na ponta. */
const G = 64
const mesaDe = (id: string, x: number, resto: Partial<Prop> = {}): Prop => ({ ...criarMovel('mesa', { x: x * G, y: 5 * G }, G, id), width: 4 * G, height: 2 * G, ...resto })
const pratoEm = (id: string, x: number, y: number, resto: Partial<Prop> = {}): Prop => ({ ...criarMovel('pratos', { x: x * G, y: y * G }, G, id), width: 0.4 * G, height: 0.4 * G, ...resto })
const RAIZ = Math.SQRT1_2
const POSTA: readonly Prop[] = [
  mesaDe('reta', 5), pratoEm('no', 3.2, 4.2), pratoEm('ne', 6.8, 4.2), pratoEm('so', 3.2, 5.8, { locked: true }), pratoEm('se', 6.8, 5.8),
  mesaDe('girada', 12, { rotation: 45 }), pratoEm('ponta', 12 + 1.7 * RAIZ, 5 + 1.7 * RAIZ, { rotation: 45 }),
]
const DONA_DE: Readonly<Record<string, string>> = { no: 'reta', ne: 'reta', so: 'reta', se: 'reta', ponta: 'girada' }

/** Quanto o prato passa da beira da mesa dele, em px: positivo = pendurado para fora. */
function sobra(prato: Prop, mesa: Prop): number {
  const a = ((mesa.rotation ?? 0) * Math.PI) / 180
  const dx = prato.x - mesa.x
  const dy = prato.y - mesa.y
  const u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) + prato.width / 2 - mesa.width / 2
  const v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) + prato.height / 2 - mesa.height / 2
  return Math.max(u, v)
}

describe('o que está em cima dos móveis mudados em massa', () => {
  const objeto = (id: string): Prop => {
    const achado = mapa().props.find((p) => p.id === id)
    if (achado === undefined) throw new Error(`sumiu do mapa: ${id}`)
    return achado
  }
  const escolher = (ids: readonly string[]): void => loja().setSelection(ids.map((id) => ({ kind: 'prop', id })))

  it('-10% seis vezes numa mesa posta: nenhum prato passa da beira, o travado inclusive, e cada Ctrl+Z volta um passo', () => {
    // Só as mesas; e as mesas com os pratos, que encolhem junto.
    for (const escolhidos of [['reta', 'girada'], POSTA.map((p) => p.id)]) {
      loja().loadMap({ ...createEmptyMap('m-posta', 'Copa', 20, 12, G), props: [...POSTA] })
      escolher(escolhidos)
      const passos = [mapa()]
      for (let vez = 0; vez < 6; vez += 1) {
        loja().mudarTamanhoDosVarios(0.9)
        passos.push(mapa())
        for (const [prato, mesa] of Object.entries(DONA_DE)) expect({ vez, prato, passa: sobra(objeto(prato), objeto(mesa)) > 0.01 }).toEqual({ vez, prato, passa: false })
      }
      expect(objeto('reta').width).toBeCloseTo(4 * G * 0.9 ** 6, 1)
      // O travado anda com a mesa, no tamanho dele.
      expect([objeto('so').width, objeto('so').locked]).toEqual([0.4 * G, true])
      for (const antes of passos.slice(0, -1).reverse()) {
        loja().undo()
        expect(mapa()).toEqual(antes)
      }
    }
  })

  it('a mesa secreta encolhida em massa, ou apagada com um prato travado em cima, não manda nada à jogadora', () => {
    const lara: Token = { id: 'lara', characterId: null, name: 'Lara', x: 5 * G, y: 9 * G, size: 1, image: null }
    const chegam = (): string[] => filterMapForPlayer(mapa(), 'p1', { p1: ['lara'] }, 1200).map.props.map((p) => p.id)
    const abrir = (resto: Partial<Prop>): void => {
      loja().loadMap({ ...createEmptyMap('m-secreta', 'Copa', 20, 12, G), tokens: [lara], props: POSTA.map((p) => (p.id === 'reta' ? { ...p, ...resto } : p)) })
      escolher(['reta', 'girada'])
    }
    abrir({})
    expect(chegam().sort()).toEqual(POSTA.map((p) => p.id).sort())
    for (const resto of [{ secret: true }, { hidden: true }] as const) {
      abrir(resto)
      expect(chegam()).toEqual(['girada', 'ponta'])
      for (let vez = 0; vez < 6; vez += 1) loja().mudarTamanhoDosVarios(0.9)
      expect(chegam()).toEqual(['girada', 'ponta'])
      escolher(['reta'])
      loja().removeSelected()
      expect(mapa().props.map((p) => p.id)).toEqual(['so', 'girada', 'ponta'])
      expect(chegam()).toEqual(['girada', 'ponta'])
    }
  })
})
