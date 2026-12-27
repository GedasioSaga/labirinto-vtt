import type { Token } from '../types/map'
import type { AlcancePeloObjeto, PontoDoAlcance } from '../lib/tipoDoAlcancePeloObjeto'

/**
 * ALCANCE DE TOQUE — a régua única do "encostado", igual para o mestre (que
 * decide, `net/hostSession.ts`) e para o jogador (que só acende o botão ou diz
 * "Chegue mais perto", `player/main.tsx`). Antes eram três cópias da mesma
 * conta: `tokenReachesPin` em `lib/items.ts` e em `lib/doorReach.ts`, e
 * `tokenAlcancaPino` em `lib/ferrolho.ts`.
 */

/** Folga além da borda da ficha, em casas: porta, pino, item e ficha encostada. */
export const ALCANCE_DE_TOQUE_CASAS = 1

/** Raio da ficha em px de mundo (mesma conta do desenho). */
export function raioDaFicha(ficha: Pick<Token, 'size'>, grid: number): number {
  return (grid / 2) * ficha.size
}

/**
 * A ficha alcança o ponto (pino, selo, papel): o ponto até
 * `ALCANCE_DE_TOQUE_CASAS` casa além da borda dela. `pelosObjetos` (J9,
 * `alcancePeloObjeto` do recorte): o ponto no meio de um objeto que barra se
 * alcança encostando no objeto, com a mesma folga; ausente = só a distância.
 * Pino de escada (`escadaId`): encostar em qualquer parte da escada alcança o
 * pino da boca. Desafio preso a um objeto (`objetoId`): encostar em qualquer
 * lado do objeto alcança o selo do centro, sem parede no meio. As duas contas moram em `pelosObjetos`.
 */
export function alcancaPino(ficha: Pick<Token, 'x' | 'y' | 'size' | 'piso'>, ponto: PontoDoAlcance, grid: number, pelosObjetos?: AlcancePeloObjeto): boolean {
  const alcance = raioDaFicha(ficha, grid) + grid * ALCANCE_DE_TOQUE_CASAS
  if (Math.hypot(ficha.x - ponto.x, ficha.y - ponto.y) <= alcance) return true
  return pelosObjetos !== undefined && pelosObjetos(ficha, ponto, alcance)
}
