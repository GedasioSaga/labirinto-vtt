/**
 * Versões da TORRETA EM DOMO: `simples` (um cano) e `tripla` (três). A primeira, `dupla`, é a de `../torretaEmDomo.ts`,
 * e as três saem da mesma `montarTorreta`.
 */
import { canosDaTorreta, montarTorreta } from '../torretaEmDomo'
import type { VersoesDesenhadas } from '.'

export const versoesDaTorretaEmDomo: VersoesDesenhadas = {
  simples: montarTorreta(canosDaTorreta([0])),
  tripla: montarTorreta(canosDaTorreta([-27, 0, 27])),
}
