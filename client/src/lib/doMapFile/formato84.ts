/**
 * O FORMATO 84 DO MAPA (01/01/2027): as plantas que o mestre tirou da cidade (`MapData.cidade.tirado`) e o moinho com lado ou pás próprios.
 * O app de antes leria a cidade sem as marcas e traria toda árvore de volta, e jogaria fora o moinho que não entende, sem aviso. Com o 84 ele
 * abre só para leitura e avisa. Cidade em que nada disso foi mexido grava igual ao que era. Quem lê é `cidadeDoArquivo.ts`.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato84 = Pick<MapData, 'cidade'>

/** O moinho de antes: o número, o lugar e o tamanho. */
const SO_O_LUGAR = 4

export const usaCampoDoFormato84 = ({ cidade }: MapaDoFormato84): boolean =>
  cidade !== undefined && (cidade.tirado !== undefined || (cidade.moinhos?.lugares ?? []).some((m) => m.length > SO_O_LUGAR))
