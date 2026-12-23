import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { GradeDaSala } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'

/*
 * A ARRUMAÇÃO DO QUINTAL (22/12/2026, item 17): só a base.
 * As regras QU-1 a QU-14 (§4) e os arranjos casa a casa (§7) estão em `docs/design/referencias-casas/quintal.md`.
 * ENCAIXE: ainda devolve sempre `null`.
 */

/** `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarQuintal(_grade: GradeDaSala, _variante: VarianteDoInterior, _o: OpcoesDaArrumacaoNova, _reservada: Uint8Array, _sorte: () => number): Arranjo | null {
  return null
}
