/**
 * O FORMATO 11 DO MAPA (26/12/2026): o veículo com mapa de dentro (`TokenVehicle.entrada`), o que conta a tripulação, o de
 * mais de 12 lugares, o que tem o volante com alguém escolhido ou vago (`motorista`) e o objeto de onde se pilota. O app do formato 10 lê "20 lugares" como lixo e APAGA o veículo ao salvar, e perderia a porta: com o
 * 11 ele abre o mapa só para leitura e avisa. Veículo de até 12 lugares sem mapa de dentro grava como antes.
 */
import type { MapData } from '../../types/map'
import { objetosComOsGuardados } from './formato10'

export type MapaDoFormato11 = Pick<MapData, 'tokens' | 'props' | 'regions'>

/** O teto de lugares até o formato 10. */
const LUGARES_DE_ANTES = 12

export function usaCampoDoFormato11(map: MapaDoFormato11): boolean {
  const veiculoNovo = map.tokens.some(({ veiculo }) => veiculo !== undefined && (veiculo.lugares > LUGARES_DE_ANTES || veiculo.entrada !== undefined || veiculo.contaTripulacao !== undefined || veiculo.motorista !== undefined))
  return veiculoNovo || objetosComOsGuardados(map).some((objeto) => objeto.comando !== undefined)
}
