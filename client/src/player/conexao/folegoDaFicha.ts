/** O fôlego das fichas dela na tela (23/12/2026): a mesma conta do mestre, para o arrasto parar onde ele pararia. */
import { vehicleCarrying } from '../../lib/vehicle'
import { casasGastas } from '../../regras/vida/folego'
import type { PendingMove } from './ajudantesDoEstado'
import type { PlayerState } from './estado'

type Tela = Pick<PlayerState, 'avisosDaVida' | 'batalha' | 'folego' | 'map'>

/** `[casas, segundos]` do fôlego que vale para esta ficha agora; `null` = anda livre (desligado, batalha, a bordo). */
export function limiteDoFolego(tela: Tela, tokenId: string): readonly [casas: number, segundos: number] | null {
  const limite = tela.avisosDaVida?.furtividade?.fo
  if (limite === undefined || tela.batalha === true || tela.map === undefined) return null
  return vehicleCarrying(tela.map, tokenId) === null ? limite : null
}

/** Quantas casas ela ainda anda agora, contando o passo que o mestre ainda não respondeu. Sem fôlego: `Infinity`. */
export function folegoDaFicha(tela: Tela, pending: ReadonlyMap<string, PendingMove>, tokenId: string, agora: number): number {
  const limite = limiteDoFolego(tela, tokenId)
  const grid = tela.map?.grid ?? 0
  if (limite === null || !(grid > 0)) return Number.POSITIVE_INFINITY
  let noAr = 0
  for (const move of pending.values()) if (move.tokenId === tokenId) noAr += Math.hypot(move.x - move.prevX, move.y - move.prevY) / grid
  return Math.max(0, limite[0] - casasGastas(tela.folego?.[tokenId] ?? [], agora) - noAr)
}
