/**
 * O FORMATO 14 DO MAPA (26/12/2026): o objeto que virou veículo (`Token.corpo`: o bote ou o carro inteiro vai guardado na ficha).
 * O app de antes veria só um disco com o nome, sem o desenho, e o salvaria por cima. Com o 14 ele abre o mapa só para leitura e
 * avisa. O objeto guardado também pode levar campo de outro formato (o que se colhe, a senha), que nenhuma das outras contas vê.
 * Também conta o veículo que "Só anda na água" (`TokenVehicle.soNaAgua`), com corpo ou sem: a versão de antes perderia a chave.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato14 = Pick<MapData, 'tokens'>

export function usaCampoDoFormato14({ tokens }: MapaDoFormato14): boolean {
  return tokens.some(({ corpo, veiculo }) => corpo !== undefined || veiculo?.soNaAgua === true)
}
