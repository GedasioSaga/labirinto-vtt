/**
 * A SALA QUE MORA NA ZONA OCULTA: para o jogador, ali é chão, e a sala não está no mapa dele. A régua é a do recorte
 * (`mora`, em `zonaComoChao.ts`): a maior parte dela na zona, com algum trecho que o pincel de revelar não mostrou.
 * Quem chama: `regras/somPelaPorta.ts` (o som de uma sala dessas não chega a ninguém). Aqui também: quem está em cima da zona.
 */
import type { MapData, Region } from '../../types/map'
import { pointInRing } from '../floorContour'
import { mapaDoPiso, pisoDe } from '../pisos'
import { interiorSamples, mostly } from './amostras'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { hasHiddenStretch } from './pincelNoChao'

/**
 * As fichas de jogador que estão dentro da zona agora, pelo nome, para o aviso ao mestre: para elas ali é chão liso, e ao revelar
 * as paredes voltam em volta delas. Só no painel dele: nada disto vai pela rede. `deJogador`: `fichasDeJogadorNoMapa` (`lib/npcWatch.ts`).
 */
export function fichasDeJogadorNaZona(map: MapData, zonaId: string, deJogador: ReadonlySet<string>): string[] {
  const zona = map.concealZones.find((z) => z.id === zonaId)
  if (zona === undefined) return []
  return map.tokens.filter((t) => deJogador.has(t.id) && pisoDe(t) === pisoDe(zona) && pointInRing(t, zona.points)).map((t) => t.name)
}

export function salaNaZonaOculta(map: MapData, sala: Pick<Region, 'points' | 'piso'>, zonaRevelada: (zoneId: string) => boolean = () => false): boolean {
  const { zones, inConcealZone } = faseDasZonasOcultas({ map: mapaDoPiso(map, sala.piso ?? 0), revealedToPlayer: zonaRevelada })
  if (zones.length === 0) return false
  return (
    mostly(interiorSamples(sala.points, sala.points), (p) => zones.some((zona) => pointInRing(p, zona.ring))) &&
    hasHiddenStretch({ points: sala.points, closed: true }, inConcealZone)
  )
}
