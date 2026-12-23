import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { GradeDaSala } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'

/*
 * A ARRUMAÇÃO DO TEMPLO (no moderno, Capela) (22/12/2026, item 17): a base e as variantes R1 a R6.
 * As regras TE-1 a TE-13 (§4) e os arranjos casa a casa (§7) estão em `docs/design/referencias-casas/templo.md`.
 * ENCAIXE: ainda devolve sempre `null`.
 */

/** `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarTemplo(_grade: GradeDaSala, _variante: VarianteDoInterior, _o: OpcoesDaArrumacaoNova, _reservada: Uint8Array, _sorte: () => number): Arranjo | null {
  return null
}
