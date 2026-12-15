/**
 * AS VERSÕES DO TUBULÃO (14/12/2026). A primeira, `reto`, é a do registro (`montarTubulao`) e não entra aqui.
 */
import type { VersoesDesenhadas } from '.'
import { montarTubulaoBoca, montarTubulaoCotovelo, montarTubulaoJuncaoEmT, montarTubulaoRompido, montarTubulaoValvulao } from '../tubulao'

export const versoesDoTubulao: VersoesDesenhadas = {
  cotovelo: montarTubulaoCotovelo,
  juncaoEmT: montarTubulaoJuncaoEmT,
  valvulao: montarTubulaoValvulao,
  boca: montarTubulaoBoca,
  rompido: montarTubulaoRompido,
}
