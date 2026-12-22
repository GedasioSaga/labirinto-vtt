import { beforeEach, describe, expect, it, vi } from 'vitest'
import { tamanhoNaturalDoTipo } from '../carimbos/catalogo'
import { cadeadoDoItem, contarTravados } from '../lib/edicaoEmMassa/mudarVarios'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { unidadeDoRelevo } from '../lib/relevo'
import type { SelectionSet } from '../lib/selectionModel'
import type { Carimbo, Light, MapData, Token } from '../types/map'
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
