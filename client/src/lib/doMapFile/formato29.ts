/**
 * O FORMATO 29 DO MAPA (28/12/2026): o nome próprio da rua pintada (`AreaDeGente.nome`) e as bancas da feira em mais de uma fileira
 * na rua (`BancasNaSala.casas`). O app de antes leria o mapa e o gravaria sem o nome, e a feira esqueceria de quais bancas é dona.
 * Com o 29 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'
import { BANCAS_DA_FEIRA } from '../../types/populacao'

export type MapaDoFormato29 = Pick<MapData, 'gente' | 'bancasDaFeira'>

export function usaCampoDoFormato29({ gente, bancasDaFeira }: MapaDoFormato29): boolean {
  return (gente ?? []).some((area) => area.nome !== undefined) || (bancasDaFeira ?? []).some((b) => b.casas !== undefined || b.ids.length > BANCAS_DA_FEIRA.max)
}
