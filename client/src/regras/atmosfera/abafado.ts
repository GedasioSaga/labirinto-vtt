/**
 * QUANTO O CÉU CHEGA A ELA (31/12/2026): dentro de casa a chuva e o vento são abafados, e na caverna não há céu. Sai só do recorte dela. Com mais
 * de uma ficha, vale a que está mais ao ar livre. Pura.
 */
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import type { MapData, RegionPoint } from '../../types/map'
import { celulasDaCaverna, noEscuroDaCaverna } from '../caverna/escuro'
import { prediosComGente, prediosDoMapa } from '../cidade/imperio/tetosDasObras'
import { salasDeParedes } from './salasDeParedes'

const NA_CAVERNA = 1
const EM_CASA = 0.8
/** Embaixo do andar de cima, sem parede: ouve-se quase tudo. */
const NA_COBERTA = 0.35

/** 0 = na rua ou sem ficha na cena (a TV, a vista de cima); 1 = na caverna. */
export function quantoAbafa(recorte: MapData, minhas: readonly string[]): number {
  const fichas = recorte.tokens.filter(({ id }) => minhas.includes(id))
  if (fichas.length === 0) return 0
  const caverna = celulasDaCaverna(recorte, 0)
  const secas = new Set(recorte.ambienteSeco ?? [])
  const salas = recorte.regions.filter(({ id, points }) => secas.has(id) && points.length >= 3)
  const monumentos = prediosDoMapa(recorte)
  const dentroDe = [...salas.map(({ points }) => points), ...salasDeParedes(recorte, 0)]
  const dela = (p: RegionPoint): number => {
    if (caverna !== null && noEscuroDaCaverna(caverna, p.x, p.y)) return NA_CAVERNA
    if (dentroDe.some((pontos) => pointInPolygonInclusive(p, pontos, 0)) || prediosComGente(monumentos, [p]).length > 0) return EM_CASA
    return (recorte.ambienteCoberto ?? []).some((faixa) => pointInPolygonInclusive(p, faixa, 0)) ? NA_COBERTA : 0
  }
  return Math.min(...fichas.map(dela))
}
