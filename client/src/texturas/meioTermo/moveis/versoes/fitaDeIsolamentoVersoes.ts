/** As versões da FITA DE ISOLAMENTO (28/12/2026): a 1ª, esticada, é o desenho de `../fitaDeIsolamento.ts`. */
import { montarFita, VERMELHA_E_BRANCA, ZEBRADA } from '../fitaDeIsolamento'
import type { VersoesDesenhadas } from '.'

export const versoesDaFitaDeIsolamento = {
  frouxa: montarFita('frouxa', ZEBRADA),
  arrebentada: montarFita('arrebentada', ZEBRADA),
  vermelhaEBranca: montarFita('esticada', VERMELHA_E_BRANCA),
} as const satisfies VersoesDesenhadas
