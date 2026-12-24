/** O fôlego das fichas dela na tela (23/12/2026): a mesma conta do mestre, para o arrasto parar onde ele pararia. */
import { vehicleCarrying } from '../../lib/vehicle'
import { casasDoPasso, casasGastas, type GastoDeFolego } from '../../regras/vida/folego'
import type { PendingMove } from './ajudantesDoEstado'
import type { PlayerState } from './estado'

type Tela = Pick<PlayerState, 'avisosDaVida' | 'batalha' | 'fichaDoFolego' | 'folego' | 'map'>

export interface FolegoDela {
  limite: readonly [casas: number, segundos: number]
  gastos: readonly GastoDeFolego[] | undefined
}

/** `[casas, segundos]` do fôlego que vale para esta ficha agora; `null` = anda livre (desligado, batalha, a bordo). */
function limiteDoFolego(tela: Tela, tokenId: string): readonly [casas: number, segundos: number] | null {
  const limite = tela.avisosDaVida?.furtividade?.fo
  if (limite === undefined || tela.batalha === true || tela.map === undefined) return null
  return vehicleCarrying(tela.map, tokenId) === null ? limite : null
}

/** Quantas casas ela ainda anda agora, contando o passo que o mestre ainda não respondeu. Sem fôlego: `Infinity`. */
export function folegoDaFicha(tela: Tela, pending: ReadonlyMap<string, PendingMove>, tokenId: string, agora: number): number {
  const limite = limiteDoFolego(tela, tokenId)
  const map = tela.map
  if (limite === null || map === undefined || !(map.grid > 0)) return Number.POSITIVE_INFINITY
  let noAr = 0
  for (const move of pending.values()) if (move.tokenId === tokenId) noAr += casasDoPasso(map, { x: move.prevX, y: move.prevY }, move)
  return Math.max(0, limite[0] - casasGastas(tela.folego?.[tokenId] ?? [], agora) - noAr)
}

/** O que o mostrador conta: a ficha que ela segura ou moveu por último; antes disso, a primeira dela. `null` = nada a mostrar. */
export function folegoDoMostrador(tela: Tela): FolegoDela | null {
  const movida = tela.map?.tokens.find((t) => t.id === tela.fichaDoFolego)?.id
  const ficha = movida ?? tela.avisosDaVida?.furtividade?.t
  const limite = ficha === undefined ? null : limiteDoFolego(tela, ficha)
  return ficha === undefined || limite === null ? null : { limite, gastos: tela.folego?.[ficha] }
}
