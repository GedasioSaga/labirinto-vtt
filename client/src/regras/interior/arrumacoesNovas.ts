import type { Arranjo, OpcoesDoArranjo } from './arranjo'
import type { CenaDaArrumacao } from './arrumacoes'
import type { GradeDaSala } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'

/**
 * AS ARRUMAÇÕES DOS SETE MODELOS que hoje saem do sorteio peça a peça (22/12/2026, item 17): entram no fim da cadeia de
 * `arrumacoes.ts`, uma por cômodo. VAZIA até a frente D encher: sempre `null`, e o sorteio de sempre.
 */
export function arrumacaoNova(_grade: GradeDaSala, _variante: VarianteDoInterior, _opcoes: OpcoesDoArranjo, _cena: CenaDaArrumacao, _reservada: Uint8Array, _sorte: () => number): Arranjo | null {
  return null
}
