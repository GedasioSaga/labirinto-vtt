/** AS VERSÕES DA ESTÁTUA COLOSSAL (22/12/2026, item 16 do goal). A 1ª, ajoelhada e de coroa, é o desenho de `estatuaColossal.ts`. */
import type { VersoesDesenhadas } from '.'
import { montarColossoDebrucado, montarColossoGuerreiro, montarColossoSentado } from '../estatuaColossal'

export const versoesDaEstatuaColossal: VersoesDesenhadas = {
  sentada: montarColossoSentado,
  guerreiro: montarColossoGuerreiro,
  debrucada: montarColossoDebrucado,
}
