/**
 * A FORMA DA LUZ (22/12/2026, item 11): o raio claro e o cone. Pura, igual para o mestre e a jogadora.
 *
 * O cone recorta o que a luz ACENDE, no desenho e na regra: quem está atrás dele no escuro não é visto. O raio claro só
 * muda a força do claro; a parte fraca ilumina para a regra como sempre iluminou (decisão do Claude, contrato A2).
 * Ângulos em graus, 0 = leste, no sentido horário da tela (y para baixo). Sem `forma`, a luz redonda de sempre.
 */
import { pontaDoRaio } from '../../lib/fachoDoFarol'
import type { RegionPoint } from '../../types/map'
import type { FormaDaLuz } from '../../types/mapa/luzViva'

export interface LuzComForma {
  x: number
  y: number
  radius: number
  forma?: FormaDaLuz
}

const VOLTA = 360
const EM_RADIANOS = Math.PI / 180

/** O ângulo em graus trazido para 0 (inclusive) a 360. */
export function naVolta(graus: number): number {
  return ((graus % VOLTA) + VOLTA) % VOLTA
}

/** Para onde o ponto está, visto da luz: 0 = leste, sentido horário da tela. */
export function rumoDe(luz: RegionPoint, ponto: RegionPoint): number {
  return naVolta(Math.atan2(ponto.y - luz.y, ponto.x - luz.x) / EM_RADIANOS)
}

/** O ponto a `distancia` da luz no meio do cone (sem cone, para o leste, onde sempre morou a alça do raio). */
export function noEixoDoCone(luz: LuzComForma, distancia: number): RegionPoint {
  const giro = luz.forma?.cone === undefined ? 0 : (luz.forma.giro ?? 0)
  if (giro === 0) return { x: luz.x + distancia, y: luz.y }
  return { x: luz.x + Math.cos(giro * EM_RADIANOS) * distancia, y: luz.y + Math.sin(giro * EM_RADIANOS) * distancia }
}

/**
 * O pedaço de `poligono` (a visibilidade da luz, em estrela em volta dela) que o cone acende: a ponta na luz, as duas
 * beiras até a parede e, entre elas, os vértices do polígono. Sem cone, a MESMA referência.
 */
export function areaDaLuz(luz: LuzComForma, poligono: RegionPoint[]): RegionPoint[] {
  const cone = luz.forma?.cone
  if (cone === undefined || poligono.length < 3) return poligono
  const comeco = (luz.forma?.giro ?? 0) - cone / 2
  const beira = (graus: number) => pontaDoRaio(luz, poligono, graus * EM_RADIANOS, luz.radius)
  const dentro = poligono
    .map((ponto) => ({ ponto, passo: naVolta(rumoDe(luz, ponto) - comeco) }))
    .filter(({ passo }) => passo > 0 && passo < cone)
    .sort((a, b) => a.passo - b.passo)
  return [{ x: luz.x, y: luz.y }, beira(comeco), ...dentro.map(({ ponto }) => ponto), beira(comeco + cone)]
}

/** O ponto está dentro do cone? Sem cone, `true`. Não olha parede nem raio. */
export function dentroDoCone(luz: LuzComForma, ponto: RegionPoint): boolean {
  const cone = luz.forma?.cone
  if (cone === undefined || (ponto.x === luz.x && ponto.y === luz.y)) return true
  const doMeio = naVolta(rumoDe(luz, ponto) - (luz.forma?.giro ?? 0))
  return Math.min(doMeio, VOLTA - doMeio) <= cone / 2
}
