import { createExploration, markRings, type Exploration } from '../../lib/exploration'
import { filterMapForPlayer, type PlanMemory } from '../../lib/fogFilter'
import { createEmptyMap } from '../../lib/mapFactory'
import { chaoDesenhado } from '../../lib/offFloor'
import { wallLetsSightThrough } from '../../lib/visibility'
import type { MapData, Region, RegionPoint, Token, Wall } from '../../types/map'
import type { OQueElaConhece } from './escuroDeDentro'

/*
 * AS SITUAÇÕES DO FUNDO NO LUGAR DO ESCURO (só para teste): um mapa pequeno por situação, por onde a ficha passou e, em casas,
 * os pontos nunca vistos que têm de ficar escuros e os que têm de mostrar o fundo. A mesma lista serve a conta pura
 * (`escuroDeDentro.test.ts`) e a tela de verdade (`e2e/fundo-todas-as-situacoes.spec.ts`).
 */

export const G = 40
export const FICHA = 'tok-lara'
type Casa = readonly [number, number]

export interface Situacao {
  readonly nome: string
  readonly mapa: MapData
  /** Por onde a ficha passou, em casas; a última é onde ela está. */
  readonly caminho: readonly Casa[]
  readonly escuros: readonly Casa[]
  readonly fundos: readonly Casa[]
}

const ponto = ([x, y]: Casa): RegionPoint => ({ x: x * G, y: y * G })

export function muro(id: string, a: Casa, b: Casa, extra: Partial<Wall> = {}): Wall {
  return { id, x1: a[0] * G, y1: a[1] * G, x2: b[0] * G, y2: b[1] * G, blocksLight: true, blocksMove: true, door: null, ...extra }
}

const PORTA_FECHADA: Partial<Wall> = { door: { open: false, locked: false, kind: 'normal' } }

/** Um muro com um vão ou uma porta no meio: de `a` a `b`, e o que há entre as duas frações. */
function muroAberto(id: string, a: Casa, b: Casa, de: number, ate: number, porta: boolean): Wall[] {
  const em = (t: number): Casa => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  return [muro(`${id}1`, a, em(de)), ...(porta ? [muro(`${id}p`, em(de), em(ate), PORTA_FECHADA)] : []), muro(`${id}2`, em(ate), b)]
}

function forma(id: string, cor: string, pontos: readonly Casa[], extra: Partial<Region> = {}): Region {
  return { id, tag: 'sala', fillColor: cor, fillPattern: 'solid', data: {}, room: { shape: 'rect', name: '' }, points: pontos.map(ponto), ...extra }
}

const caixa = (x0: number, y0: number, x1: number, y1: number): Casa[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

/** As paredes em volta de um contorno, uma por lado. */
const paredesDe = (id: string, pontos: readonly Casa[]): Wall[] => pontos.map((p, i) => muro(`${id}${i}`, p, pontos[(i + 1) % pontos.length]))

const ficha = ([x, y]: Casa): Token => ({ id: FICHA, characterId: null, name: 'Lara', ...ponto([x, y]), size: 1, image: null, color: '#3cff00' })

function cena(nome: string, colunas: number, linhas: number, visao: number, campos: Partial<MapData>): MapData {
  return { ...createEmptyMap('map_fundo', nome, colunas, linhas, G), visionCells: visao, ladoDeFora: { paisagem: 'nuvens', altura: 'rente' }, offFloor: 'free', ...campos }
}

const MADEIRA = '#7a5a3a'
const CABINE = '#9a7040'

/** A cabine de cinco lados, como a da foto: `x` e `y` do canto, 5 casas por 3. */
const cabine = (x: number, y: number): Casa[] => [[x, y], [x + 5, y], [x + 5, y + 2], [x + 2.5, y + 3], [x, y + 2]]

const CASCO: Casa[] = [[4, 5], [33, 5], [40, 11], [33, 17], [4, 17]]
const CABINES: readonly Casa[][] = [cabine(9, 7.5), cabine(17, 7.5), cabine(25, 7.5), cabine(11, 12.5)]
/** A quinta, encostada na beira do casco. */
const DA_BEIRA = caixa(20, 14, 28, 17)

/** O navio da foto: cinco cabines fechadas num convés, a última encostada na beira. */
function navio(campos: Partial<MapData> = {}, comCasco = false): MapData {
  const salas = [...CABINES, DA_BEIRA]
  return cena('Navio', 44, 22, 12, {
    regions: [forma('casco', MADEIRA, CASCO), ...salas.map((s, i) => forma(`cabine${i}`, CABINE, s))],
    walls: [...salas.flatMap((s, i) => paredesDe(`c${i}-`, s)), ...(comCasco ? paredesDe('casco-', CASCO) : [])],
    ...campos,
  })
}

/** Uma volta pelo convés, por entre as cabines. */
const VOLTA: readonly Casa[] = [[6, 11.5], [7.5, 6.2], [15.5, 6.2], [23.5, 6.2], [32, 6.2], [35, 11.5], [31, 15.5], [29.5, 12.5], [18, 12.2], [18, 16], [8, 16]]
const NAS_CABINES: readonly Casa[] = [[11.5, 8.8], [19.5, 8.8], [27.5, 8.8], [13.5, 13.8], [24, 15.5]]

function masmorra(): MapData {
  const salas = [caixa(4, 4, 11, 9), caixa(17, 3, 25, 9), caixa(18, 14, 25, 20), caixa(5, 14, 11, 19)]
  const corredores = [caixa(11, 6, 17, 7.5), caixa(21, 9, 22.5, 14), caixa(11, 16, 18, 17.5), caixa(7, 9, 8.5, 14)]
  return cena('Masmorra', 34, 24, 9, {
    offFloor: 'blocked',
    regions: [...salas, ...corredores].map((s, i) => forma(`m${i}`, '#6a6a72', s)),
    walls: [
      ...paredesDaSala('a', salas[0], [['direita', 6, 7.5], ['baixo', 7, 8.5]]),
      ...paredesDaSala('b', salas[1], [['esquerda', 6, 7.5], ['baixo', 21, 22.5]]),
      ...paredesDaSala('c', salas[2], [['cima', 21, 22.5], ['esquerda', 16, 17.5]]),
      ...paredesDaSala('d', salas[3], [['cima', 7, 8.5], ['direita', 16, 17.5]]),
      muro('k1', [11, 6], [17, 6]), muro('k2', [11, 7.5], [17, 7.5]), muro('k3', [21, 9], [21, 14]), muro('k4', [22.5, 9], [22.5, 14]),
      muro('k5', [11, 16], [18, 16]), muro('k6', [11, 17.5], [18, 17.5]), muro('k7', [7, 9], [7, 14]), muro('k8', [8.5, 9], [8.5, 14]),
    ],
  })
}

type Lado = 'cima' | 'baixo' | 'esquerda' | 'direita'

/** As quatro paredes de uma sala retangular, com um vão (em casas) nos lados pedidos. */
function paredesDaSala(id: string, sala: readonly Casa[], vaos: readonly (readonly [Lado, number, number])[]): Wall[] {
  const [[x0, y0], , [x1, y1]] = sala
  const lados: Record<Lado, readonly [Casa, Casa]> = { cima: [[x0, y0], [x1, y0]], baixo: [[x0, y1], [x1, y1]], esquerda: [[x0, y0], [x0, y1]], direita: [[x1, y0], [x1, y1]] }
  return (['cima', 'baixo', 'esquerda', 'direita'] as const).flatMap((lado) => {
    const [a, b] = lados[lado]
    const vao = vaos.find(([qual]) => qual === lado)
    if (vao === undefined) return [muro(`${id}-${lado}`, a, b)]
    const [, de, ate] = vao
    return lado === 'cima' || lado === 'baixo'
      ? [muro(`${id}-${lado}1`, a, [de, a[1]]), muro(`${id}-${lado}2`, [ate, a[1]], b)]
      : [muro(`${id}-${lado}1`, a, [a[0], de]), muro(`${id}-${lado}2`, [a[0], ate], b)]
  })
}

const redonda = (cx: number, cy: number, raio: number): Casa[] => Array.from({ length: 28 }, (_, i): Casa => [cx + Math.cos((i / 28) * 2 * Math.PI) * raio, cy + Math.sin((i / 28) * 2 * Math.PI) * raio])

/** Duas salas e o corredor entre elas, no meio do céu. */
function duasSalas(): MapData {
  const a = caixa(5, 5, 12, 13)
  const b = caixa(20, 5, 27, 13)
  return cena('Corredor', 32, 18, 12, {
    offFloor: 'blocked',
    regions: [forma('a', '#5d6a7a', a), forma('b', '#5d6a7a', b), forma('k', '#5d6a7a', caixa(12, 8, 20, 10))],
    walls: [...paredesDaSala('a', a, [['direita', 8, 10]]), ...paredesDaSala('b', b, [['esquerda', 8, 10]]), muro('k1', [12, 8], [20, 8]), muro('k2', [12, 10], [20, 10])],
  })
}

/** A quina do navio com uma sala fechada, e uma cabine com porta no meio. `aberta`: a porta da cabine. */
export function navioComPorta(aberta: boolean): MapData {
  const casco = caixa(4, 4, 28, 14)
  const quina = caixa(4, 4, 11, 8)
  const comPorta = caixa(16, 6, 22, 10)
  const [antes, porta, depois] = muroAberto('porta', [16, 10], [22, 10], 1 / 3, 2 / 3, true)
  return cena('Porta', 32, 18, 14, {
    offFloor: 'blocked',
    regions: [forma('casco', MADEIRA, casco), forma('quina', CABINE, quina), forma('cabine', CABINE, comPorta)],
    walls: [
      ...paredesDe('casco-', casco), muro('q1', [11, 4], [11, 8]), muro('q2', [4, 8], [11, 8]),
      muro('p1', [16, 6], [22, 6]), muro('p2', [16, 6], [16, 10]), muro('p3', [22, 6], [22, 10]),
      antes, { ...porta, door: { open: aberta, locked: false, kind: 'normal' } }, depois,
    ],
  })
}

/** Uma plataforma no ar, de noite: uma sala fechada na beira de cima, e a vista alcança pouco. */
function plataforma(): MapData {
  const sala = caixa(16, 3, 22, 7)
  return cena('Plataforma', 40, 18, 5, {
    floor: [{ id: 'plataforma', op: 'add', modifiers: {}, shape: { kind: 'poly', points: caixa(4, 3, 36, 15).map(ponto) }, flutua: { cara: 'ferro' } }],
    regions: [forma('sala', CABINE, sala)],
    walls: paredesDe('s', sala),
  })
}

export const SITUACOES: readonly Situacao[] = [
  { nome: 'navio com salas fechadas, uma na beira', mapa: navio(), caminho: VOLTA, escuros: NAS_CABINES, fundos: [[24, 18.2]] },
  { nome: 'o mesmo navio com o casco de parede', mapa: navio({}, true), caminho: VOLTA, escuros: NAS_CABINES, fundos: [[24, 18.2], [10, 18], [2, 11], [38.5, 6.5], [36, 17]] },
  { nome: 'sala na quina e cabine com a porta fechada', mapa: navioComPorta(false), caminho: [[13, 12], [25, 12], [25, 5], [13, 5], [13, 12]], escuros: [[7, 6], [5, 5], [19, 8]], fundos: [[2.5, 6], [7, 2.8], [29.5, 9], [16, 15.5]] },
  { nome: 'ilha pequena', mapa: cena('Ilha', 24, 16, 9, { offFloor: 'blocked', regions: [forma('ilha', '#5f7a45', redonda(12, 8, 4))] }), caminho: [[12, 8]], escuros: [], fundos: [[2, 2], [22, 14]] },
  { nome: 'sala isolada no meio do céu', mapa: cena('Isolada', 24, 16, 9, { offFloor: 'blocked', regions: [forma('sala', '#5d6a7a', caixa(8, 5, 15, 11))], walls: paredesDe('s', caixa(8, 5, 15, 11)) }), caminho: [[11.5, 8]], escuros: [], fundos: [[7, 8], [16, 8], [11, 4], [11, 12], [7, 4], [20, 3]] },
  { nome: 'corredor entre duas salas', mapa: duasSalas(), caminho: [[8, 9], [16, 9], [24, 9]], escuros: [[16, 7], [16, 11.5]], fundos: [[16, 3], [16, 15.5], [3.5, 9], [28.5, 9]] },
  { nome: 'masmorra sem chão em volta', mapa: masmorra(), caminho: [[7.75, 8], [10, 6.75], [14, 6.75], [18, 6.75], [21.75, 8], [21.75, 11], [21.75, 15], [20, 16.75], [14, 16.75], [9, 16.75], [7.75, 15], [7.75, 11]], escuros: [[14, 11.5], [14, 8.5], [16.5, 14], [5.5, 11.5]], fundos: [[2.5, 6], [14, 2], [27, 6], [14, 21], [28, 12]] },
  { nome: 'convés aberto, com a vista curta', mapa: cena('Conves', 40, 18, 5, { regions: [forma('casco', MADEIRA, caixa(4, 3, 36, 15))], walls: paredesDe('casco-', caixa(4, 3, 36, 15)) }), caminho: [[7, 9], [12, 9]], escuros: [[17.6, 9]], fundos: [[21.5, 9], [33, 9], [10, 0.4], [2.5, 9]] },
  { nome: 'plataforma no ar vista em parte', mapa: plataforma(), caminho: [[8, 9], [14, 5], [14, 10], [19, 10], [24, 10], [24, 5]], escuros: [[19, 5], [17, 3.6]], fundos: [[29.4, 6], [29.6, 9], [33, 9], [19, 1.6], [2.4, 9]] },
]

/** O que chega à tela dela depois de passar pelo `caminho`: o recorte e a memória da mesa de verdade (`net/sessao/recorteNaSessao.ts`). */
export function oQueChegaAEla(mapa: MapData, caminho: readonly Casa[]): { map: MapData; vision: RegionPoint[][]; explored: Exploration } {
  const explored = createExploration({ width: mapa.width * mapa.grid, height: mapa.height * mapa.grid, grid: mapa.grid })
  const salas = new Set<string>()
  let planta: PlanMemory | undefined
  const recortar = (onde: Casa) =>
    filterMapForPlayer({ ...mapa, tokens: [...mapa.tokens, ficha(onde)] }, 'ana', { ana: [FICHA] }, (mapa.visionCells ?? 9) * G, explored, undefined, undefined, undefined, undefined, salas, undefined, undefined, undefined, planta)
  for (const onde of caminho) {
    const vista = recortar(onde)
    planta = vista.plan
    markRings(explored, vista.vision, vista.blocked)
    for (const sala of vista.rememberedRooms) {
      salas.add(sala.id)
      markRings(explored, [sala.points], [...vista.blocked, ...vista.unseenInsideRemembered, ...sala.roomsInside])
    }
  }
  const { map, vision } = recortar(caminho[caminho.length - 1])
  return { map, vision, explored }
}

export function conhecidoDela(mapa: MapData, caminho: readonly Casa[]): OQueElaConhece {
  const { map, vision, explored } = oQueChegaAEla(mapa, caminho)
  return {
    largura: map.width * map.grid,
    altura: map.height * map.grid,
    grid: map.grid,
    contornos: [...vision, ...explored.rings.map((r) => r.points)],
    explorado: explored,
    chao: chaoDesenhado(map),
    paredes: map.walls.filter((w) => !wallLetsSightThrough(w)),
  }
}
