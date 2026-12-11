import { activeConcealZones, type ActiveZone } from './salaSecreta'
import { boxRings, boxTouchesAny, ZONE_BUCKET, ZONE_BUCKET_MAX, zoneBucketKey } from './caixas'
import { cellKeyAt, unveiledCellsOf } from '../concealBrush'
import type { MapData, RegionPoint } from '../../types/map'
import { pointInRing } from '../floorContour'
import { cacheDoRecorte } from '../cacheDoRecorte'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'

/**
 * ZONAS OCULTAS: as zonas ativas para este jogador, com o índice por bloco que responde rápido se um ponto está escondido.
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 */
export function faseDasZonasOcultas(ctx: {
  map: MapData
  revealedToPlayer: ReturnType<typeof faseDasCamadasEDosOlhos>['revealedToPlayer']
}) {
  const { map, revealedToPlayer } = ctx


  // Zona oculta ativa: ponto dentro dela não conta como visível nem explorado.
  // A visão continua passando (a zona esconde conteúdo, não é parede).
  // PINCEL DE REVELAR: ponto numa célula que o mestre pintou deixa de ser
  // escondido POR ESTA zona — outra zona ativa por cima continua valendo.
  // Zona revelada SÓ a este jogador ("Revelar para…") não esconde nada dele:
  // sai daqui, e com ela o preto, o veto de memória e o veto de visão.
  const playerConcealZones = activeConcealZones(map).filter((zone) => !revealedToPlayer(zone.id))
  const concealRings = playerConcealZones.map((z) => z.points.map((p) => ({ x: p.x, y: p.y })))
  const zones: ActiveZone[] = playerConcealZones.flatMap((zone, i) =>
    boxRings([concealRings[i]]).map((boxed) => ({ ...boxed, unveiled: unveiledCellsOf(zone) })),
  )
  const hidesPoint = (zone: ActiveZone, point: RegionPoint): boolean =>
    point.x >= zone.minX &&
    point.x <= zone.maxX &&
    point.y >= zone.minY &&
    point.y <= zone.maxY &&
    pointInRing(point, zone.ring) &&
    !(zone.unveiled.size > 0 && zone.unveiled.has(cellKeyAt(point)))
  // ÍNDICE DAS ZONAS em blocos de mundo: o corte de texturas e penhascos testa
  // dezenas de milhares de pontos por recorte (a cada passo da ficha), quase
  // todos longe de toda zona. O bloco do ponto diz quais zonas podem contê-lo.
  const zoneBuckets = new Map<number, ActiveZone[]>()
  /** Zona sem caixa finita ou grande demais para o índice: testada sempre, como antes. */
  const zonesEverywhere: ActiveZone[] = []
  for (const zone of zones) {
    const bx0 = Math.floor(zone.minX / ZONE_BUCKET)
    const bx1 = Math.floor(zone.maxX / ZONE_BUCKET)
    const by0 = Math.floor(zone.minY / ZONE_BUCKET)
    const by1 = Math.floor(zone.maxY / ZONE_BUCKET)
    if (![bx0, bx1, by0, by1].every(Number.isFinite) || (bx1 - bx0 + 1) * (by1 - by0 + 1) > ZONE_BUCKET_MAX || Math.abs(bx0) > 30000 || Math.abs(bx1) > 30000 || Math.abs(by0) > 30000 || Math.abs(by1) > 30000) {
      zonesEverywhere.push(zone)
      continue
    }
    for (let bx = bx0; bx <= bx1; bx += 1) {
      for (let by = by0; by <= by1; by += 1) {
        const key = zoneBucketKey(bx, by)
        const list = zoneBuckets.get(key)
        if (list === undefined) zoneBuckets.set(key, [zone])
        else list.push(zone)
      }
    }
  }
  const inConcealZone = (point: RegionPoint): boolean => {
    if (zones.length === 0) return false
    // Sem o cache (teste de igualdade), o caminho antigo: zona a zona.
    if (!cacheDoRecorte.ligado) return zones.some((zone) => hidesPoint(zone, point))
    if (zonesEverywhere.length > 0 && zonesEverywhere.some((zone) => hidesPoint(zone, point))) return true
    const near = zoneBuckets.get(zoneBucketKey(Math.floor(point.x / ZONE_BUCKET), Math.floor(point.y / ZONE_BUCKET)))
    return near !== undefined && near.some((zone) => hidesPoint(zone, point))
  }
  /** Algum ponto da lista numa zona ativa? A caixa da lista longe de toda zona responde sem olhar ponto a ponto. */
  const anyInConcealZone = (points: readonly RegionPoint[]): boolean => boxTouchesAny(points, zones) && points.some(inConcealZone)
  return { playerConcealZones, concealRings, zones, inConcealZone, anyInConcealZone }
}
