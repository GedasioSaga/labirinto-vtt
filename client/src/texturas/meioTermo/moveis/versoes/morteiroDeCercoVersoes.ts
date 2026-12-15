/**
 * Versões do MORTEIRO DE CERCO: `carregado` (a bala de ferro com a cinta roxa fosca enchendo a boca). A primeira, `vazio`,
 * é a de `../morteiroDeCerco.ts`; as duas saem da mesma `montarMorteiroCom`, na mesma pegada e com os mesmos lugares de
 * material.
 */
import { montarMorteiroCom } from '../morteiroDeCerco'
import type { VersoesDesenhadas } from '.'

export const versoesDoMorteiroDeCerco: VersoesDesenhadas = {
  carregado: montarMorteiroCom(true),
}
