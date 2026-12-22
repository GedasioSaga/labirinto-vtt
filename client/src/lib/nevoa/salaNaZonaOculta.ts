/**
 * A SALA QUE MORA NA ZONA OCULTA: para o jogador, ali é chão, e a sala não está no mapa dele. A régua é a do recorte
 * (`mora`, em `zonaComoChao.ts`): a maior parte dela na zona, com algum trecho que o pincel de revelar não mostrou.
 * Quem chama: `regras/somPelaPorta.ts` (o som de uma sala dessas não chega a ninguém).
 */
import type { MapData, Region } from '../../types/map'
import { pointInRing } from '../floorContour'
import { mapaDoPiso } from '../pisos'
import { interiorSamples, mostly } from './amostras'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { hasHiddenStretch } from './pincelNoChao'

export function salaNaZonaOculta(map: MapData, sala: Pick<Region, 'points' | 'piso'>, zonaRevelada: (zoneId: string) => boolean = () => false): boolean {
  const { zones, inConcealZone } = faseDasZonasOcultas({ map: mapaDoPiso(map, sala.piso ?? 0), revealedToPlayer: zonaRevelada })
  if (zones.length === 0) return false
  return (
    mostly(interiorSamples(sala.points, sala.points), (p) => zones.some((zona) => pointInRing(p, zona.ring))) &&
    hasHiddenStretch({ points: sala.points, closed: true }, inConcealZone)
  )
}
