/**
 * O FORMATO 10 DO MAPA (26/12/2026): o que se colhe do objeto (`Prop.colheita`). A 0.6.62, que conhece até o 9, não lê o
 * campo e gravaria por cima sem a lista do mestre e sem o que já saiu; com o 10 ela abre o mapa só para leitura.
 * Mapa sem lista nenhuma grava como antes.
 *
 * Quem mora onde (`MapData.moradia`: as casas com moradores e as lojas abertas) também: a 0.6.62 apagaria a lista ao salvar.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato10 = Pick<MapData, 'props' | 'regions' | 'moradia'>

/** O mapa usa algum campo que o app do formato 9 perderia ao gravar? O interior guardado pelo "arrumar de novo" também conta. */
export function usaCampoDoFormato10({ props, regions, moradia }: MapaDoFormato10): boolean {
  if (moradia !== undefined) return true
  const guardadas = regions.flatMap(({ estadoDoInterior: estado }) => (estado === undefined ? [] : [...estado.mexidas, ...estado.tiradas]))
  return [...props, ...guardadas].some((objeto) => objeto.colheita !== undefined)
}
