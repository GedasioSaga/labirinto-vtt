/**
 * A MURETA DO CANHÃO (26/12/2026): a peça na torre ou na muralha atira por cima da mureta dela. A primeira parede do caminho,
 * até 3 casas da boca, é a do cômodo em que a peça está e deixa o tiro reto sair; as de depois seguram. Na casa grande a
 * parede do outro lado da sala fica longe da boca e segura como sempre.
 *
 * A porta fechada à vista não é mureta: a bala bate nela e a arromba. A porta secreta é parede dos dois lados (no mapa do
 * mestre e no da jogadora), então a tela dela nunca diz qual das duas é.
 */
import { MIN_HIT_DISTANCE, PARALLEL_EPSILON, type Segment } from '../lib/linhaDeVisao'
import type { Ponto } from './canhao'

/** Até onde a parede ainda é a do cômodo da peça, em casas a partir da boca. */
export const MURETA_CASAS = 3
/** Duas salas coladas têm cada uma a sua parede na mesma linha, e a quina junta duas: contam como uma só. */
export const ESPESSURA_DA_MURETA_CASAS = 0.6

/** Um trecho que segura a bala. */
export interface TrechoDoTiro extends Segment {
  /** A porta fechada que ela arromba. */
  readonly porta?: true
  /** A boca já está do lado de fora da parede (a peça atravessa a muralha): a mureta já ficou para trás. */
  readonly jaFora?: true
}

interface Cruzamento {
  readonly d: number
  readonly trecho: TrechoDoTiro
}

/** Cada parede que a reta de `de` até `ate` cruza, da mais perto para a mais longe, em px. */
function cruzamentos(de: Ponto, ate: Ponto, paredes: readonly TrechoDoTiro[]): Cruzamento[] {
  const dx = ate.x - de.x
  const dy = ate.y - de.y
  const longe = Math.hypot(dx, dy)
  if (longe < MIN_HIT_DISTANCE) return []
  const lista: Cruzamento[] = []
  for (const s of paredes) {
    // A janela que só segura o olhar de longe não segura a bala.
    if (s.soDePerto !== undefined) continue
    const ex = s.x2 - s.x1
    const ey = s.y2 - s.y1
    const denom = dx * ey - dy * ex
    if (Math.abs(denom) < PARALLEL_EPSILON) continue
    const t = ((s.x1 - de.x) * ey - (s.y1 - de.y) * ex) / denom
    const u = ((s.x1 - de.x) * dy - (s.y1 - de.y) * dx) / denom
    if (t * longe > MIN_HIT_DISTANCE && t <= 1 && u >= 0 && u <= 1) lista.push({ d: t * longe, trecho: s })
  }
  return lista.sort((a, b) => a.d - b.d)
}

/** A que distância da boca, em px, a bala para a caminho de `ate`; `null` = nada a segura. */
export function distanciaAteQuemSegura(boca: Ponto, ate: Ponto, paredes: readonly TrechoDoTiro[], grid: number): number | null {
  let fimDaMureta: number | null = null
  for (const { d, trecho } of cruzamentos(boca, ate, paredes)) {
    if (trecho.porta === true) return d
    if (fimDaMureta === null) {
      const espessura = ESPESSURA_DA_MURETA_CASAS * grid
      if (d > (trecho.jaFora === true ? espessura : MURETA_CASAS * grid)) return d
      fimDaMureta = trecho.jaFora === true ? espessura : d + espessura
    }
    if (d > fimDaMureta) return d
  }
  return null
}
