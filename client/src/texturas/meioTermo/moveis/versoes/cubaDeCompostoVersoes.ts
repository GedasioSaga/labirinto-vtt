/** As versões desenhadas da cuba de composto (14/12/2026): a cheia é o desenho do arquivo principal. */
import type { VersoesDesenhadas } from '.'
import { montarCubaTransbordando, montarCubaVazia } from '../cubaDeComposto'

export const versoesDaCubaDeComposto: VersoesDesenhadas = {
  vazia: montarCubaVazia,
  transbordando: montarCubaTransbordando,
}
