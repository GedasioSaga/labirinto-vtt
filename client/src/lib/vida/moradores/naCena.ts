import type { MapData } from '../../../types/map'
import type { AreaDeGente } from '../../../types/mapa/vida'
import type { Moradia } from '../../../types/mapa/moradia'
import { moradiaDaCena } from '../../../regras/moradia/quemMoraOnde'
import type { Figurante } from '../tipos'

/** A gente da cena, separada: a de fundo (das áreas) e os moradores das casas. Cada uma tem o seu passo. */
export function separarMoradores(gente: readonly Figurante[]): { deFundo: readonly Figurante[]; moradores: readonly Figurante[] } {
  const moradores = gente.filter((f) => f.morador !== undefined)
  return moradores.length === 0 ? { deFundo: gente, moradores } : { deFundo: gente.filter((f) => f.morador === undefined), moradores }
}

const prontas = new WeakMap<AreaDeGente[], { moradia: Moradia; regions: MapData['regions']; gente: AreaDeGente[] }>()

/**
 * A cópia do mapa para o passo da gente de fundo: a sala que é casa com moradores não ganha figurante solto, porque quem
 * está ali agora tem nome de cama. A que também é loja aberta segue com os fregueses. O mapa de verdade não muda: tirou os
 * moradores, a gente de fundo volta.
 */
export function semGenteNasCasas(map: MapData): MapData {
  const { gente, moradia } = map
  if (gente === undefined || moradia?.casas === undefined) return map
  const antes = prontas.get(gente)
  if (antes !== undefined && antes.moradia === moradia && antes.regions === map.regions) return antes.gente === gente ? map : { ...map, gente: antes.gente }
  const { casas, lojas } = moradiaDaCena(map)
  const comFregues = new Set(lojas.map((l) => l.lugar?.id))
  const salas = new Set(casas.flatMap((c) => (c.lugar === null || comFregues.has(c.lugar.id) ? [] : c.lugar.partes.flatMap((p) => (p.tipo === 'sala' ? p.salas.map((s) => s.id) : [])))))
  const ficam = gente.filter((a) => !salas.has(a.sala))
  const pronta = ficam.length === gente.length ? gente : ficam
  prontas.set(gente, { moradia, regions: map.regions, gente: pronta })
  return pronta === gente ? map : { ...map, gente: pronta }
}
