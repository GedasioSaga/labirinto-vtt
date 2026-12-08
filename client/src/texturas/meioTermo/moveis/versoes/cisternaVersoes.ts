/**
 * As VERSÕES da cisterna (08/12/2026, protótipo aprovado `docs/design/agua-niveis/`, parte 5): a 1ª, Com água, é o
 * desenho de `MONTADORES` (`../cisterna.ts`); a Seca é o mesmo poço vazio, o barro escuro com pedrinhas no fundo.
 */
import type { VersoesDesenhadas } from '.'
import { montarCisternaSeca } from '../cisterna'

export const versoesDaCisterna: VersoesDesenhadas = {
  seca: montarCisternaSeca,
}
