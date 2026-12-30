/**
 * O FORMATO 60 DO MAPA (30/12/2026): a capital de um império, o deserto e a areia de ferro em volta da cidade e a tempestade de ferro. O app
 * de antes leria a capital como cidade sem monumento, com as casas de outra cor, a areia como grama, e gravaria por cima. Com o 60 ele abre
 * só para leitura e avisa. O 59 é de outro recurso, que entra por outro ramo.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato60 = Pick<MapData, 'cidade' | 'ambiente'>

export const usaCampoDoFormato60 = ({ cidade, ambiente }: MapaDoFormato60): boolean =>
  cidade?.imperio !== undefined
  || cidade?.monumentos !== undefined
  || cidade?.aquedutos !== undefined
  || cidade?.terreno !== undefined
  || cidade?.pronta?.escolhas.imperio !== undefined
  || cidade?.pronta?.escolhas.terreno !== undefined
  || ambiente?.tempestadeDeFerro !== undefined
