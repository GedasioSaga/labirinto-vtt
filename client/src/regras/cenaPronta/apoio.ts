/**
 * O QUE AS CENAS PRONTAS TÊM EM COMUM (30/12/2026): o objeto escrito em casas, a forma do Chão posta na grade do mapa, e o fundo e a hora, que
 * só entram se a cena ainda não os tem. Quem usa: `regras/ceu/cenaPronta.ts` e `regras/transmissao/cenaPronta.ts`. Pura.
 */
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { criarMovel } from '../../lib/mobilia'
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

/** A forma escrita em casas, em px de mundo. */
export function naGrade(forma: FloorShape, g: number): FloorShape {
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

/** O objeto da cena no mapa, no tamanho de fábrica da versão dele. */
export function objetoNoMapa({ tipo, em: [x, y], giro, versao, vezes: [largo, alto] = [1, 1] }: ObjetoDaCena, grid: number, piso: number, novoId: () => string): Prop {
  const { width, height } = pegadaDeFabrica(tipo, versao, grid, 'frente', 'retangular')
  return {
    ...criarMovel(tipo, { x: x * grid, y: y * grid }, grid, novoId()), width: width * largo, height: height * alto, ...(piso === 0 ? {} : { piso }),
    ...(giro === undefined ? {} : { rotation: giro }), ...(versao === undefined ? {} : { mobiliaVersao: versao }),
  }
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
