import type { MapData } from '../../types/map'
import { AREA_DE_GENTE_LIGADA_PADRAO } from '../../types/mapa/vida'
import { temMoradores } from '../../regras/moradia/quemMoraOnde'
import type { CenaDaVida } from './tipos'

/**
 * QUEM TEM VIDA numa cena: as fichas com `vida` e as áreas de gente ligadas. É o que
 * decide se o relógio da vida roda (cena sem vida: nada novo roda) e quais fichas a
 * rotina e a patrulha antigas pulam (um dono por ficha).
 */

const NINGUEM: ReadonlySet<string> = new Set()
const guardadas = new WeakMap<readonly unknown[], ReadonlySet<string>>()

/** Os ids das fichas com vida do mapa (guardados pela lista de fichas: o tique comum não varre de novo). */
export function fichasComVidaDe(map: MapData): ReadonlySet<string> {
  const guardada = guardadas.get(map.tokens)
  if (guardada !== undefined) return guardada
  let ids: Set<string> | null = null
  for (const token of map.tokens) {
    if (token.vida === undefined) continue
    ids ??= new Set()
    ids.add(token.id)
  }
  const achadas = ids ?? NINGUEM
  guardadas.set(map.tokens, achadas)
  return achadas
}

/** Os ids das fichas com vida de todas as cenas (o mesmo conjunto vazio quando não há nenhuma). */
export function fichasComVidaNasCenas(cenas: readonly CenaDaVida[]): ReadonlySet<string> {
  let todas: Set<string> | null = null
  for (const cena of cenas) {
    const daCena = fichasComVidaDe(cena.map)
    if (daCena.size === 0) continue
    todas ??= new Set()
    for (const id of daCena) todas.add(id)
  }
  return todas ?? NINGUEM
}

/** A cena tem alguma área de gente ligada ou alguma casa com moradores. */
export function temGente(map: MapData): boolean {
  return temMoradores(map) || (map.gente ?? []).some((area) => (area.ligada ?? AREA_DE_GENTE_LIGADA_PADRAO) && area.quantidade > 0)
}

/** Alguma cena tem vida (ficha com vida ou gente ligada). */
export function algumaCenaComVida(cenas: readonly CenaDaVida[]): boolean {
  return cenas.some((cena) => temGente(cena.map) || fichasComVidaDe(cena.map).size > 0)
}

/** `paradas` mais as fichas com vida, para a rotina e a patrulha antigas pularem; sem vida, o MESMO `paradas`. */
export function paradasComAsFichasComVida(paradas: ReadonlySet<string>, cenas: readonly CenaDaVida[]): ReadonlySet<string> {
  const comVida = fichasComVidaNasCenas(cenas)
  if (comVida.size === 0) return paradas
  return new Set([...paradas, ...comVida])
}
