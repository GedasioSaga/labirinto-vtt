/**
 * O QUE AS CENAS PRONTAS TÊM EM COMUM (30/12/2026): o objeto escrito em casas, a forma do Chão posta na grade do mapa, e o fundo e a hora, que
 * só entram se a cena ainda não os tem. Cada cena é escrita com o canto em zero, e `canto` a leva para onde ela nasce. Quem usa: as quatro cenas que `cenas.ts` levanta. Pura.
 */
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { criarMovel } from '../../lib/mobilia'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { foraDoChaoLivre } from '../../lib/offFloor'
import { comPeriodoFixo } from '../../lib/periodo'
import type { FloorShape, MapData, Prop, TipoMobilia } from '../../types/map'

export type HoraDaCena = 'dia' | 'noite'
export type Ponto = readonly [x: number, y: number]

/** Um objeto da cena, em casas. */
export interface ObjetoDaCena {
  readonly tipo: TipoMobilia
  readonly em: Ponto
  readonly giro?: number
  readonly versao?: string
  /** Quantas vezes o tamanho de fábrica, na largura e na altura. */
  readonly vezes?: Ponto
}

export const xy = ([x, y]: Ponto): { x: number; y: number } => ({ x, y })

const NO_CANTO: Ponto = [0, 0]

/** A forma escrita em casas, em px de mundo, com a cena em `canto` (em casas). */
export function naGrade(forma: FloorShape, g: number, [cx, cy]: Ponto = NO_CANTO): FloorShape {
  switch (forma.kind) {
    case 'rect':
      return { ...forma, cx: (cx + forma.cx) * g, cy: (cy + forma.cy) * g, w: forma.w * g, h: forma.h * g }
    case 'ellipse':
      return { ...forma, cx: (cx + forma.cx) * g, cy: (cy + forma.cy) * g, rx: forma.rx * g, ry: forma.ry * g }
    case 'corridor':
      return { ...forma, points: forma.points.map((p) => ({ x: (cx + p.x) * g, y: (cy + p.y) * g, width: p.width * g })) }
    case 'poly':
      return { ...forma, points: forma.points.map((p) => ({ x: (cx + p.x) * g, y: (cy + p.y) * g })) }
    default:
      return forma
  }
}

/** O objeto da cena no mapa, no tamanho de fábrica da versão dele. */
export function objetoNoMapa({ tipo, em: [x, y], giro, versao, vezes: [largo, alto] = [1, 1] }: ObjetoDaCena, grid: number, piso: number, novoId: () => string, [cx, cy]: Ponto = NO_CANTO): Prop {
  const { width, height } = pegadaDeFabrica(tipo, versao, grid, 'frente', 'retangular')
  // A 1ª versão não vai ao arquivo: gravada aqui, a cena aberta do disco pareceria mexida.
  const gravada = normalizarVersaoDoMovel(tipo, versao)
  return {
    ...criarMovel(tipo, { x: (cx + x) * grid, y: (cy + y) * grid }, grid, novoId()), width: width * largo, height: height * alto, ...(piso === 0 ? {} : { piso }),
    ...(giro === undefined ? {} : { rotation: giro }), ...(gravada === undefined ? {} : { mobiliaVersao: gravada }),
  }
}

/** O que a cena refeita guarda da que estava ali, e até onde ela vai. */
export interface DeAntesDaCena {
  /** Até onde vai o mar de quem tem um, em casas. Ausente = até a borda do mapa. */
  readonly fimDoMar?: Ponto
  /** Os ids das linhas de trem, na ordem da cena: o trem e a estação que o mestre pôs nelas continuam ali. */
  readonly linhas?: readonly string[]
}

export interface CenaFeita {
  readonly map: MapData
  /** O que a cena já tinha e ficou como estava. */
  readonly avisos: readonly string[]
}

/** O mapa com o fundo e a hora da cena, se ele ainda não os tem. `soNoChao` = o aviso de quem deixou a visão presa ao Chão. */
export function comFundoEHora(map: MapData, hora: HoraDaCena, fundo: NonNullable<MapData['ladoDeFora']>, soNoChao: string): CenaFeita {
  const avisos: string[] = []
  const temFundo = map.ladoDeFora !== undefined && map.ladoDeFora.desligado !== true
  if (temFundo) avisos.push('A cena já tinha um fundo, e ele ficou.')
  if (map.periodoFixo !== undefined && map.periodoFixo !== hora) avisos.push('A cena já tinha uma hora fixa, e ela ficou.')
  if (!foraDoChaoLivre(map)) avisos.push(soNoChao)
  const comFundo = temFundo ? map : { ...map, ladoDeFora: fundo }
  return { map: map.periodoFixo === undefined && hora === 'noite' ? comPeriodoFixo(comFundo, 'noite') : comFundo, avisos }
}
