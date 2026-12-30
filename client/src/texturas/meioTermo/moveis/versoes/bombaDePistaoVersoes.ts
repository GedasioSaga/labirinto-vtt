/** As versões desenhadas da bomba de pistão (14/12/2026): batendo é o desenho do arquivo principal. */
import type { VersoesDesenhadas } from '.'
import { montarBombaParada } from '../bombaDePistao'
import { soOsDesenhos, VERSOES_NOVAS_DE_ANTES } from '../vapor/indice'

export const versoesDaBombaDePistao: VersoesDesenhadas = {
  parada: montarBombaParada,
  ...soOsDesenhos(VERSOES_NOVAS_DE_ANTES.bombaDePistao),
}
