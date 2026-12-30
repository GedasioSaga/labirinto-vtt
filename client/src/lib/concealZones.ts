import type { ConcealZone, RegionPoint } from '../types/map'
import { pointInRing } from './floorContour'
import { roomCentroid } from './roomRotation'

/** Da borda de cima ao meio do nome, e do centro ao meio dele na zona baixa, em múltiplos da fonte. */
const DESCE_DA_BORDA = 1.1
const DESCE_DO_CENTRO = 1.7
/** A zona com menos altura que isto, em linhas de texto, não tem onde pôr o nome no alto. */
const LINHAS_PARA_CABER_NO_ALTO = 3

/**
 * Onde fica o nome da zona: logo abaixo da borda de cima, porque a zona costuma cobrir uma Sala e o nome dela mora no centro. Na zona baixa
 * demais, logo abaixo do centro.
 */
export function ancoraDoNomeDaZona(points: readonly RegionPoint[], fonte: number): RegionPoint {
  const centro = roomCentroid(points)
  // As alturas em que a borda cruza a vertical do centro, de cima para baixo.
  const cortes = points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length]
    return b === undefined || (a.x > centro.x) === (b.x > centro.x) ? [] : [a.y + ((centro.x - a.x) * (b.y - a.y)) / (b.x - a.x)]
  }).sort((a, b) => a - b)
  const [alto, baixo] = cortes
  if (alto === undefined || baixo === undefined || baixo - alto < LINHAS_PARA_CABER_NO_ALTO * fonte) return { x: centro.x, y: centro.y + DESCE_DO_CENTRO * fonte }
  return { x: centro.x, y: alto + DESCE_DA_BORDA * fonte }
}

/** Zona que contém o ponto. De trás para a frente: a desenhada por último fica por cima. */
export function findConcealZoneAt(zones: readonly ConcealZone[], point: RegionPoint): ConcealZone | null {
  for (let i = zones.length - 1; i >= 0; i--) {
    const zone = zones[i]
    if (zone.points.length >= 3 && pointInRing(point, zone.points)) return zone
  }
  return null
}

/** Texto do rótulo no editor: nome (ou o padrão) e o estado quando revelada. */
export function concealZoneLabel(zone: ConcealZone): string {
  const name = zone.name.trim() === '' ? 'Zona oculta' : zone.name.trim()
  return zone.revealed ? `${name} (revelada)` : name
}
