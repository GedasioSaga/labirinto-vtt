/**
 * O FORMATO 30 DO MAPA (28/12/2026): o nome próprio da rua pintada (`AreaDeGente.nome`) e as bancas da feira em mais de uma fileira
 * na rua (`BancasNaSala.casas`). O app de antes leria o mapa e o gravaria sem o nome, e a feira esqueceria de quais bancas é dona.
 * Com o 30 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'
import { BANCAS_DA_FEIRA } from '../../types/populacao'

export type MapaDoFormato30 = Pick<MapData, 'gente' | 'bancasDaFeira'>

export function usaCampoDoFormato30({ gente, bancasDaFeira }: MapaDoFormato30): boolean {
  return (gente ?? []).some((area) => area.nome !== undefined) || (bancasDaFeira ?? []).some((b) => b.casas !== undefined || b.ids.length > BANCAS_DA_FEIRA.max)
}
