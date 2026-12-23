import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { GradeDaSala } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'

/*
 * A ARRUMAÇÃO DO POSTO DA GUARDA (no moderno, Delegacia) (22/12/2026, item 17): a base e as variantes G1 a G6.
 * As regras PG-1 a PG-13 (§4) e os arranjos casa a casa (§7) estão em `docs/design/referencias-casas/delegacia.md`.
 * ENCAIXE: ainda devolve sempre `null`.
 */

/** `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarDelegacia(_grade: GradeDaSala, _variante: VarianteDoInterior, _o: OpcoesDaArrumacaoNova, _reservada: Uint8Array, _sorte: () => number): Arranjo | null {
  return null
}
