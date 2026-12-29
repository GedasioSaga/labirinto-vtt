/**
 * O QUE A CASA LEVE NÃO COBRE (P30): sala, parede, água, abismo, trilho, objeto que barra, ficha, pino e escada do térreo,
 * em casas da grade da cidade. A casa nasce em volta; nada do mapa sai do lugar por causa dela. Puro.
 */
import { abismosDoMapa } from '../../lib/abismoPintado'
import { curvaGuardada } from '../../lib/agua/forma'
import { obstaculosDeObjeto } from '../../lib/obstaculosDeObjeto'
import { pisoDe } from '../../lib/pisos'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import type { MapData, RegionPoint } from '../../types/map'
import { linhaDoTrilho } from '../ferrovia/linha'
import type { Ponto } from './contas'
import type { Barrado } from './terreno'

/** Folga entre a casa e a parede, em casas. */
const FOLGA_DA_PAREDE = 0.5
/** Os dormentes passam da bitola, e o trem raspa em quem encosta neles. */
const FOLGA_DO_TRILHO = 1
/** Uma casa livre em volta de ficha, pino e escada: ninguém nasce emparedado. */
const EM_VOLTA_DE_GENTE = 1
/** Largura do rio sem largura guardada, em casas (a mesma de `lib/agua`). */
const LARGURA_DO_RIO = 2

type MapaDosObstaculos = Pick<MapData, 'grid' | 'walls' | 'regions' | 'props' | 'tokens' | 'pins' | 'stairs' | 'aguas' | 'abismos' | 'abismoPintado' | 'trilhos'>

function pares(xy: readonly number[], grade: number): Ponto[] {
  const pontos: Ponto[] = []
  for (let i = 0; i + 1 < xy.length; i += 2) pontos.push([xy[i] / grade, xy[i + 1] / grade])
  return pontos
}

export function obstaculosDoMapa(map: MapaDosObstaculos, grade: number): Barrado {
  const linhas: Barrado['linhas'][number][] = []
  const areas: Barrado['areas'][number][] = []
  const p = (x: number, y: number): Ponto => [x / grade, y / grade]
  const contorno = (pontos: readonly RegionPoint[]): Ponto[] => pontos.map((q) => p(q.x, q.y))
  const terreo = map.grid / grade

  for (const w of map.walls) if (pisoDe(w) === 0) linhas.push({ p: [p(w.x1, w.y1), p(w.x2, w.y2)], r: FOLGA_DA_PAREDE })
  for (const t of map.trilhos ?? []) if (pisoDe(t) === 0) linhas.push({ p: pares(linhaDoTrilho(t, map.grid).xy, grade), r: (t.bitola / 2 + FOLGA_DO_TRILHO) * terreo })
  for (const regiao of map.regions) if (pisoDe(regiao) === 0) areas.push({ p: contorno(regiao.points), chao: true })
  for (const agua of map.aguas ?? []) {
    if (pisoDe(agua) !== 0) continue
    const forma = pares(curvaGuardada(agua, map.grid), grade)
    if (agua.tipo === 'rio') linhas.push({ p: forma, r: ((agua.largura ?? LARGURA_DO_RIO) / 2 + 0.2) * terreo })
    else areas.push({ p: forma })
  }
  for (const abismo of abismosDoMapa(map) ?? []) if (pisoDe(abismo) === 0) areas.push({ p: contorno(abismo.pontos) })
  for (const obstaculo of obstaculosDeObjeto(map.props, map.grid, 0)) areas.push({ p: contorno(obstaculo.contorno) })
  for (const t of map.tokens) if (pisoDe(t) === 0) linhas.push({ p: [p(t.x, t.y)], r: (tokenSizeInSquares(t) / 2 + EM_VOLTA_DE_GENTE) * terreo, passageiro: true })
  for (const pino of map.pins) if (pisoDe(pino) === 0) linhas.push({ p: [p(pino.x, pino.y)], r: (0.5 + EM_VOLTA_DE_GENTE) * terreo, passageiro: true })
  for (const escada of map.stairs) {
    if (pisoDe(escada) !== 0) continue
    for (const s of escada.segments) linhas.push({ p: [p(s.x1, s.y1), p(s.x2, s.y2)], r: escada.stepWidth / 2 / grade + EM_VOLTA_DE_GENTE * terreo })
  }
  return { linhas: linhas.filter((l) => l.p.length > 0), areas }
}
