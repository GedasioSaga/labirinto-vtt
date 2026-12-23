import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { GradeDaSala } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'

/*
 * A ARRUMAÇÃO DO DEPÓSITO (22/12/2026, item 17): a base, o armazém D4 e a garagem D5; as D1 a D3 são da adega e nunca chegam aqui.
 * As regras DE-1 a DE-14 (§4) e os arranjos casa a casa (§7) estão em `docs/design/referencias-casas/deposito.md`.
 * ENCAIXE: ainda devolve sempre `null`.
 */

/** `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarDeposito(_grade: GradeDaSala, _variante: VarianteDoInterior, _o: OpcoesDaArrumacaoNova, _reservada: Uint8Array, _sorte: () => number): Arranjo | null {
  return null
}
