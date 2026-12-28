import { expect, it } from 'vitest'
import type { Drawing, MapData, Region, RegionPoint, Wall } from '../../../types/map'
import { criarMovel } from '../../../lib/doMobilia/catalogo'
import { girar } from '../gradeDaSala'
import { casaPlanejada } from './casaPlanejada.fixture'
import { comodosDoLugar, type ComodoAchado, type LugarDosComodos } from './comodosAchados'
import { oQueParecem } from './oQueParece'

// A CASA COM AS PAREDES DO DONO (27/12/2026): 18x12 feita à mão. A sala de baixo dá para a rua; o cômodo de cima à
// esquerda se liga a ela por porta, o do meio por uma passagem sem porta, e o da direita não tem porta nenhuma.

const G = 64
const CANTO: RegionPoint = { x: 4 * G, y: 3 * G }

type Trecho = readonly [string, number, number, number, number, ('porta' | 'secreta')?]

const TRECHOS: readonly Trecho[] = [
  ['norte', 0, 0, 18, 0],
  ['oeste', 0, 0, 0, 12],
  ['leste', 18, 0, 18, 12],
  ['sul-1', 0, 12, 4, 12],
  ['rua', 4, 12, 5, 12, 'porta'],
  ['sul-2', 5, 12, 18, 12],
  ['meio', 10, 0, 10, 12],
  ['divisa', 6, 0, 6, 5],
  ['de-cima-1', 0, 5, 2, 5],
  ['porta', 2, 5, 3, 5, 'secreta'],
  ['de-cima-2', 3, 5, 7, 5],
  // Daqui até x = 8,5 não há parede: é a passagem do cômodo do meio.
  ['de-cima-3', 8.5, 5, 10, 5],
]

/** As paredes da casa no mundo, giradas `giro` graus em volta do canto dela. */
function paredesDaCasa(giro = 0): Wall[] {
  const ponto = (x: number, y: number): RegionPoint => girar({ x: CANTO.x + x * G, y: CANTO.y + y * G }, CANTO, giro)
  return TRECHOS.map(([id, x1, y1, x2, y2, porta]) => {
    const a = ponto(x1, y1)
    const b = ponto(x2, y2)
    return { id, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: true, blocksMove: true, door: porta === undefined ? null : { open: false, locked: false, kind: 'normal', ...(porta === 'secreta' ? { secret: true } : {}) } }
  })
}

const casa = (nome: string): Region => ({
  id: 'casa', tag: 'sala', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome },
  points: [[0, 0], [18, 0], [18, 12], [0, 12]].map(([x, y]) => ({ x: CANTO.x + x * G, y: CANTO.y + y * G })),
})

const casas = (comodos: readonly ComodoAchado[]): number[] => comodos.map((c) => c.casas).sort((a, b) => a - b)
const paredes = (giro = 0): LugarDosComodos => ({ tipo: 'paredes', piso: 0, pontos: [{ x: 5, y: 11 }, { x: 5, y: 13 }].map((p) => girar({ x: CANTO.x + p.x * G, y: CANTO.y + p.y * G }, CANTO, giro)) })

it('acha os cômodos da casa do dono, com Sala e só com paredes, e diz o que cada um parece', () => {
  const soParedes: Pick<MapData, 'grid' | 'regions' | 'walls' | 'props' | 'drawings'> = { grid: G, regions: [], walls: paredesDaCasa(), props: [], drawings: [] }
  const comSala = { ...soParedes, regions: [casa('Casa')] }

  const achados = comodosDoLugar(soParedes, paredes())
  expect(casas(achados.comodos)).toEqual([20, 30, 70, 96])
  expect(casas(comodosDoLugar(comSala, { tipo: 'sala', salaId: 'casa' }).comodos)).toEqual([20, 30, 70, 96])
  // A casa torta no mapa e a que não cai na grade dão os mesmos cômodos.
  expect(casas(comodosDoLugar({ ...soParedes, walls: paredesDaCasa(30) }, paredes(30)).comodos)).toEqual([20, 30, 70, 96])
  // Dentro de uma Sala, a casa só de paredes não existe: quem manda é a ficha da Sala.
  expect(comodosDoLugar(comSala, paredes()).comodos).toEqual([])
  // Com a passagem sem porta deixando de separar, a sala de baixo e o cômodo do meio viram um só.
  expect(achados.passagens).toBe(1)
  expect(casas(comodosDoLugar(soParedes, paredes(), { vaoSepara: false }).comodos)).toEqual([30, 90, 96])

  const de = (n: number, mapa = soParedes, lista = achados.comodos): string | null | undefined => {
    const k = lista.findIndex((c) => c.casas === n)
    return oQueParecem(mapa, lista, 'medieval')[k]?.modelo
  }
  expect([de(70), de(20), de(30)]).toEqual(['salaDeEstar', 'cozinha', 'quarto'])
  const texto: Drawing = { id: 't', kind: 'text', x: CANTO.x + 2 * G, y: CANTO.y + 2 * G, text: 'Cozinha', color: '#000000', fontSize: 20 }
  const cama = criarMovel('camaDeCasal', { x: CANTO.x + 8 * G, y: CANTO.y + 2 * G }, G, 'cama')
  const comPistas = { ...soParedes, drawings: [texto], props: [cama] }
  expect([de(30, comPistas), de(20, comPistas)]).toEqual(['cozinha', 'quarto'])

  // O nome da casa diz o cômodo principal: o maior com porta da rua. O resto da casa segue pelo tamanho.
  const naTaverna = oQueParecem(soParedes, achados.comodos, 'medieval', 'Taverna do Javali')
  expect(naTaverna.map((p) => p.modelo).sort()).toEqual(['cozinha', 'quarto', 'salaDeEstar', 'taverna'])
  expect(naTaverna[achados.comodos.findIndex((c) => c.casas === 70)]).toMatchObject({ modelo: 'taverna', porque: { de: 'casa', escrito: 'Taverna do Javali' } })

  // A prova cruzada: a planta do programa, sem as marcas, dá de volta os cômodos que o gerador fez.
  for (const [W, H, vez] of [[14, 10, 1], [16, 12, 2], [18, 12, 3]] as const) {
    const planejada = casaPlanejada('prova', W, H, { aresta: 2, casa: Math.floor(W / 2) }, 'medieval', 'medio', vez)
    if (planejada === null) throw new Error(`sem planta de ${W}x${H}`)
    const { mapa, planta } = planejada
    const semMarcas = { ...mapa, drawings: [], walls: mapa.walls.map(({ planta: _marca, ...w }) => w), regions: mapa.regions.map(({ planta: _marca, ...r }) => r) }
    const doGerador = planta.comodos.map((c) => c.casas.length).filter((n) => n >= 2).sort((a, b) => a - b)
    expect(casas(comodosDoLugar(semMarcas, { tipo: 'sala', salaId: 'sala' }).comodos), `${W}x${H}`).toEqual(doGerador)
  }
})
