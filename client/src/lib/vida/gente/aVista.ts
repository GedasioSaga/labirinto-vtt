import type { MapData } from '../../../types/map'
import { hasLineOfSight } from '../../visibility'
import { pisoDe } from '../../pisos'
import { segmentosDoPiso } from '../cones'
import type { Figurante, Ponto } from '../tipos'
import { semQuemVaiNoTunel } from '../../../regras/ferrovia/naCena'

/**
 * À VISTA DE UM JOGADOR (R1.1 da rotina de NPC, "ninguém nasce à vista"): um ponto da cena que alguma ficha de jogador
 * vê agora, pela linha livre dos segmentos de visão do piso (`segmentosDoPiso`, parede e porta fechada tapam) e até
 * `VISTA_AO_NASCER_CASAS`. A conta é de propósito mais larga que a visão de verdade (que depende do raio da sala, da
 * luz e do fator de cada jogador): na dúvida, a gente nasce mais longe.
 */

/** O alcance da vista que barra o nascer, em casas (o maior raio de visão do app é 2000 px, 40 casas de 50 px). */
export const VISTA_AO_NASCER_CASAS = 40

/** A conta para o `passoDaGente` (`EntradaDaGente.aVista`); sem ficha de jogador na cena: `undefined` (ninguém olha). */
export function vistaDosJogadores(map: MapData, jogadores: ReadonlySet<string>): ((ponto: Ponto, piso: number) => boolean) | undefined {
  if (jogadores.size === 0 || map.grid <= 0) return undefined
  const olhos = semQuemVaiNoTunel(map).tokens.filter((t) => jogadores.has(t.id))
  if (olhos.length === 0) return undefined
  const alcance = VISTA_AO_NASCER_CASAS * map.grid
  return (ponto, piso) =>
    olhos.some((t) => pisoDe(t) === piso && Math.hypot(t.x - ponto.x, t.y - ponto.y) <= alcance && hasLineOfSight(t, ponto, segmentosDoPiso(map, piso)))
}

/** O figurante mais perto de `ponto`, até `raio` px; `null` = ninguém perto (o clique do "Falo com aquele ali"). */
export function figuranteMaisPerto(figurantes: readonly Figurante[], ponto: Ponto, raio: number): Figurante | null {
  let melhor: Figurante | null = null
  let menor = raio
  for (const f of figurantes) {
    const d = Math.hypot(f.x - ponto.x, f.y - ponto.y)
    if (d <= menor) {
      menor = d
      melhor = f
    }
  }
  return melhor
}
