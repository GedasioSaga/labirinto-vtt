/**
 * O FORMATO 11 DO MAPA (26/12/2026): o veículo com mapa de dentro (`TokenVehicle.entrada`), o que conta a tripulação e o de
 * mais de 12 lugares. O app do formato 10 lê "20 lugares" como lixo e APAGA o veículo ao salvar, e perderia a porta: com o
 * 11 ele abre o mapa só para leitura e avisa. Veículo de até 12 lugares sem mapa de dentro grava como antes.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato11 = Pick<MapData, 'tokens'>

/** O teto de lugares até o formato 10. */
const LUGARES_DE_ANTES = 12

export function usaCampoDoFormato11({ tokens }: MapaDoFormato11): boolean {
  return tokens.some(({ veiculo }) => veiculo !== undefined && (veiculo.lugares > LUGARES_DE_ANTES || veiculo.entrada !== undefined || veiculo.contaTripulacao !== undefined))
}
