/** As versões desenhadas da bússola de pedestal (14/12/2026): a que gira é o desenho do arquivo principal. */
import type { VersoesDesenhadas } from '.'
import { montarBussolaDePedestalApagada, montarBussolaDePedestalApontando } from '../bussolaDePedestal'

export const versoesDaBussolaDePedestal: VersoesDesenhadas = {
  apontando: montarBussolaDePedestalApontando,
  apagada: montarBussolaDePedestalApagada,
}
