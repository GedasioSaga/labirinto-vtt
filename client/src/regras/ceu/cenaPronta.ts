/**
 * A CENA PRONTA "BASE NO CÉU" (30/12/2026): sete chãos em alturas e tamanhos diferentes, ligados por sete pontes tortas, com os prédios, o
 * dirigível atracado, a água que cai e as nuvens. Tudo o que está aqui o mestre também faz à mão, com as mesmas peças. A cena entra por cima
 * do que existe e nada sai; o mapa só cresce, e só se for menor que ela. O fundo e a hora só entram se a cena ainda não os tem. Pura.
 */
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { criarMovel } from '../../lib/mobilia'
import { buildCorridorShape, buildFloorShapeFromDrag, buildFormaLivre } from '../../lib/floorTool'
import { foraDoChaoLivre } from '../../lib/offFloor'
import { comPeriodoFixo } from '../../lib/periodo'
import type { Carimbo, FloorPiece, FloorShape, MapData, PlataformaNoAr, Prop, TipoMobilia } from '../../types/map'
import { MATERIAL_DA_CARA } from './plataforma'

export type HoraDaBase = 'dia' | 'noite'
export const LARGURA_DA_BASE = 60
export const ALTURA_DA_BASE = 48

type Ponto = readonly [x: number, y: number]

interface Chao {
  readonly forma: FloorShape | null
  readonly flutua: PlataformaNoAr
  readonly giro?: number
  /** Fora do que a cara traz. */
  readonly material?: string
}

interface Objeto {
  readonly tipo: TipoMobilia
  readonly em: Ponto
  readonly giro?: number
  readonly versao?: string
  /** Quantas vezes o tamanho de fábrica, na largura e na altura. */
  readonly vezes?: Ponto
}

const xy = ([x, y]: Ponto): { x: number; y: number } => ({ x, y })
const redonda = ([x, y]: Ponto, rx: number, ry: number): FloorShape => ({ kind: 'ellipse', cx: x, cy: y, rx, ry })
const reta = ([x, y]: Ponto, w: number, h: number): FloorShape => ({ kind: 'rect', cx: x, cy: y, w, h })
const caminho = (largura: number, ...pontos: readonly Ponto[]): FloorShape | null => buildCorridorShape(pontos.map(xy), largura)

/** Os chãos, em casas. As pontes vêm primeiro: o piso de cada plataforma cobre a ponta delas. */
const CHAOS: readonly Chao[] = [
  { forma: caminho(2.6, [14.8, 15.6], [16.6, 16.8], [19.6, 18]), flutua: { cara: 'ponte' } },
  { forma: caminho(3.2, [36.8, 18.6], [40.6, 16.6], [44, 16.2]), flutua: { cara: 'ponte', metal: 'cobre' } },
  { forma: caminho(1.4, [34.6, 26.4], [37.4, 28.6], [39.6, 29.4]), flutua: { cara: 'passarela' } },
  { forma: caminho(2, [40.6, 32.6], [38.8, 34.2], [37.7, 35.4]), flutua: { cara: 'ponte' } },
  { forma: caminho(2, [20.6, 7.2], [22.2, 10], [23.6, 13.6]), flutua: { cara: 'ponte' } },
  { forma: caminho(1.4, [21.4, 26.8], [18.4, 29.4], [16.8, 32], [14.8, 34]), flutua: { cara: 'passarela' } },
  { forma: caminho(1.4, [46.2, 22], [45.8, 25.4], [43.6, 28.6]), flutua: { cara: 'passarela' } },
  { forma: redonda([28, 21], 10, 9.4), flutua: { cara: 'ferro', altura: 70, lateral: 1 } },
  { forma: reta([9.6, 14.2], 12.4, 8.4), giro: -7, flutua: { cara: 'ferro', metal: 'cobre', altura: 45, embaixo: 'tanques' } },
  { forma: buildFloorShapeFromDrag('emL', { x: 42.6, y: 6.4 }, { x: 58, y: 23 }, 6)?.shape ?? null, flutua: { cara: 'ferro', altura: 90 } },
  { forma: buildFloorShapeFromDrag('anel', { x: 33.4, y: 39.4 }, { x: 40.6, y: 45.4 }, 6)?.shape ?? null, flutua: { cara: 'ferro', altura: 30, embaixo: 'ganchos' } },
  { forma: redonda([42, 30.4], 3.5, 3.1), flutua: { cara: 'pedra', altura: 55 } },
  { forma: reta([19.4, 5], 7.2, 6), giro: 9, flutua: { cara: 'pedra', altura: 80 } },
  { forma: buildFormaLivre(([[5.2, 33.6], [8.4, 31.2], [12.6, 31], [16.2, 32.8], [17.4, 36], [15.8, 39.6], [12.4, 41.4], [8, 41], [4.6, 38.6], [3.8, 35.8]] as const).map(xy)), flutua: { cara: 'rocha', altura: 40 }, material: 'grama-escura' },
]

/** O que se ergue nos chãos, na ordem de desenho. */
const OBJETOS: readonly Objeto[] = [
  { tipo: 'escadaEmCaracol', em: [35.2, 21.6], versao: 'comCorrimao' },
  { tipo: 'canoGrosso', em: [31.8, 28.2], giro: 24, vezes: [3.4, 1] },
  { tipo: 'turbinaDeSustentacao', em: [20.8, 21.8], versao: 'comGrade' },
  { tipo: 'predioRedondo', em: [28, 18.8], versao: 'comTorre' },
  { tipo: 'cupulaDeCobre', em: [24, 27], versao: 'pequena' },
  { tipo: 'jardimSuspenso', em: [29.4, 25.6], giro: 6 },
  { tipo: 'posteComRelogio', em: [34, 14.8] },
  { tipo: 'lampiao', em: [21.4, 16.4], versao: 'posteAGas' },
  { tipo: 'lampiao', em: [35, 25], versao: 'posteAGas' },
  // A casa de máquinas, a oeste.
  { tipo: 'cupulaDeCobre', em: [7, 14.6], versao: 'gasta' },
  { tipo: 'caldeiraDeFornalha', em: [12.6, 11.8], giro: -7 },
  { tipo: 'motorAVapor', em: [11.8, 15.4], giro: -7 },
  { tipo: 'canoGrosso', em: [10.6, 17.2], giro: -7, vezes: [2.4, 1] },
  { tipo: 'tanqueDeVapor', em: [4.4, 18], giro: 83, versao: 'emPe' },
  // O ancoradouro, a leste: a torre, o cais e o guindaste.
  { tipo: 'torreDeAtracar', em: [53.4, 9.8] },
  { tipo: 'elevadorDeGrade', em: [44.6, 8.6] },
  { tipo: 'holofoteGiratorio', em: [56.8, 7.6] },
  { tipo: 'antenaGiratoria', em: [48.8, 9.2] },
  { tipo: 'barril', em: [44, 12.2] },
  { tipo: 'caixa', em: [44.9, 12.6], giro: 14 },
  { tipo: 'lampiao', em: [48.4, 20.6], versao: 'posteAGas' },
  // O anel de vigia, o terraço da estátua, o campanário e a ilha.
  { tipo: 'farol', em: [39.2, 40.8] },
  { tipo: 'paraRaios', em: [28, 41.6], versao: 'comGlobo' },
  { tipo: 'estatua', em: [42, 30.2] },
  { tipo: 'campanario', em: [17.8, 4.4], giro: 9 },
  { tipo: 'jardimSuspenso', em: [21.6, 3.6], giro: 99, versao: 'verde', vezes: [0.75, 0.75] },
  { tipo: 'laranjeiraEmCanteiro', em: [8.6, 35] },
  { tipo: 'bancoDePraca', em: [9.8, 37.6], giro: -12 },
  // O que fica no ar: o balão, o dirigível atracado, a água.
  { tipo: 'balaoDeSustentacao', em: [7.4, 25], giro: -5, vezes: [0.95, 0.95] },
  { tipo: 'dirigivelDeGomos', em: [54, 21.4], giro: -90, vezes: [0.86, 0.86] },
  { tipo: 'cascataDoCeu', em: [25.4, 33], vezes: [1, 1.05] },
  { tipo: 'cascataDoCeu', em: [14.6, 21.2], versao: 'comCalha', vezes: [0.85, 1.1] },
  { tipo: 'cascataDoCeu', em: [10.6, 43.8], versao: 'fios', vezes: [1.5, 0.85] },
  { tipo: 'cascataDoCeu', em: [44, 35.2], versao: 'fios', vezes: [0.7, 0.8] },
  { tipo: 'passarosLonge', em: [33.4, 5] },
  { tipo: 'passarosLonge', em: [51, 39.6], versao: 'revoada' },
]

/** As árvores da ilha, vistas de cima: o carimbo, o lugar e o tamanho em casas. */
const ARVORES: readonly (readonly [tipo: string, em: Ponto, casas: number])[] = [
  ['copa-redonda-oliva', [6.9, 38], 3.4], ['copa-redonda', [14, 33.9], 3], ['copa-redonda-meia-luz', [14.9, 37.6], 2.3],
]
/** As nuvens soltas: os lugares e os tamanhos são os mesmos nas duas horas, e o tom é o da hora. */
const NUVENS: readonly (readonly [em: Ponto, vezes: Ponto, rente: boolean])[] = [
  [[37.6, 24.2], [0.9, 0.8], true], [[20.6, 40.8], [1.25, 1.2], false], [[51.4, 45], [1.5, 1.2], false], [[36, 3], [1.1, 0.9], true], [[3.6, 5.2], [1.1, 1.1], false], [[50.6, 32.4], [0.8, 0.8], false],
]

const FUNDO: Readonly<Record<HoraDaBase, NonNullable<MapData['ladoDeFora']>>> = {
  dia: { paisagem: 'nuvens', altura: 'media', vida: 50 },
  noite: { paisagem: 'nuvens', altura: 'media', vida: 50, hora: 'noite', cor: '#2f4a78' },
}

const naGrade = (forma: FloorShape, g: number): FloorShape => {
  switch (forma.kind) {
    case 'rect':
      return { ...forma, cx: forma.cx * g, cy: forma.cy * g, w: forma.w * g, h: forma.h * g }
    case 'ellipse':
      return { ...forma, cx: forma.cx * g, cy: forma.cy * g, rx: forma.rx * g, ry: forma.ry * g }
    case 'corridor':
      return { ...forma, points: forma.points.map((p) => ({ x: p.x * g, y: p.y * g, width: p.width * g })) }
    case 'poly':
      return { ...forma, points: forma.points.map((p) => ({ x: p.x * g, y: p.y * g })) }
    default:
      return forma
  }
}

export interface BaseFeita {
  readonly map: MapData
  /** O que a cena já tinha e ficou como estava. */
  readonly avisos: readonly string[]
}

/** O mapa com a base no céu por cima, no andar dado. */
export function comABaseNoCeu(map: MapData, piso: number, hora: HoraDaBase, novoId: () => string): BaseFeita {
  const { grid } = map
  const doPiso = piso === 0 ? {} : { piso }
  const chaos = CHAOS.flatMap(({ forma, flutua, giro, material }): FloorPiece[] => forma === null ? [] : [{
    id: novoId(), op: 'add', modifiers: {}, shape: naGrade(forma, grid), ...doPiso, flutua, material: material ?? MATERIAL_DA_CARA[flutua.cara],
    ...(giro === undefined ? {} : { rotation: giro }),
  }])
  const objeto = ({ tipo, em: [x, y], giro, versao, vezes: [largo, alto] = [1, 1] }: Objeto): Prop => {
    const { width, height } = pegadaDeFabrica(tipo, versao, grid, 'frente', 'retangular')
    return {
      ...criarMovel(tipo, { x: x * grid, y: y * grid }, grid, novoId()), width: width * largo, height: height * alto, ...doPiso,
      ...(giro === undefined ? {} : { rotation: giro }), ...(versao === undefined ? {} : { mobiliaVersao: versao }),
    }
  }
  const daHora = hora === 'noite' ? 'daNoite' : 'branca'
  const nuvens = NUVENS.map(([em, vezes, rente]) => objeto({ tipo: 'nuvemSolta', em, vezes, versao: rente && hora === 'dia' ? 'rente' : daHora }))
  const arvores = ARVORES.map(([tipo, [x, y], casas]): Carimbo => ({ id: novoId(), tipo, x: x * grid, y: y * grid, tamanho: casas * grid, giro: 0, ...doPiso }))
  const comPecas: MapData = {
    ...map,
    width: Math.max(map.width, LARGURA_DA_BASE),
    height: Math.max(map.height, ALTURA_DA_BASE),
    floor: [...map.floor, ...chaos],
    props: [...map.props, ...OBJETOS.map(objeto), ...nuvens],
    carimbos: [...(map.carimbos ?? []), ...arvores],
  }
  const avisos: string[] = []
  const temFundo = map.ladoDeFora !== undefined && map.ladoDeFora.desligado !== true
  if (temFundo) avisos.push('A cena já tinha um fundo, e ele ficou.')
  if (map.periodoFixo !== undefined && map.periodoFixo !== hora) avisos.push('A cena já tinha uma hora fixa, e ela ficou.')
  if (!foraDoChaoLivre(map)) avisos.push('Nesta cena só se anda e se vê no Chão, então cada jogador vê só a plataforma em que está. Para verem a base inteira, deixe "Fora do Chão" livre na página Cena.')
  const comFundo = temFundo ? comPecas : { ...comPecas, ladoDeFora: FUNDO[hora] }
  return { map: map.periodoFixo === undefined && hora === 'noite' ? comPeriodoFixo(comFundo, 'noite') : comFundo, avisos }
}
