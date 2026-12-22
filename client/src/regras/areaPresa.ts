/** OS LIMITES DA ÁREA PRESA À FICHA (22/12/2026, item 32; `types/mapa/areaPresa.ts`). Pura. */
import type { AreaPresa } from '../types/mapa/areaPresa'
import type { Faixa } from './faixa'

/** Por ficha. */
export const AREAS_PRESAS_MAX = 3
/** O tamanho da forma, em casas. */
export const CASAS_DA_AREA_PRESA_MAX = 10
export const NOME_DA_AREA_MAX = 40
/** A força do desenho, em passos de `PASSO_DA_FORCA_DA_AREA`. */
export const FORCA_DA_AREA: Faixa = { minimo: 0.1, maximo: 1, padrao: 0.5 }
export const PASSO_DA_FORCA_DA_AREA = 0.05
/** Como a área nasce em "Nova área": em volta da ficha, 2 casas, à vista de todos. */
export const AREA_NOVA: Readonly<Omit<AreaPresa, 'id'>> = { nome: 'Área', cor: '#d9a441', forca: FORCA_DA_AREA.padrao, forma: { tipo: 'raio', casas: 2 } }
