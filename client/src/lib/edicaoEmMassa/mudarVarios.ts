/** EDIÇÃO EM MASSA (22/12/2026, item 26): a mesma mudança em vários itens selecionados. Pura. A frente E preenche. */
import type { MapData } from '../../types/map'
import type { SelectionKind } from '../../types/tools'
import type { SelectionSet } from '../selectionModel'

export type MudancaEmMassa =
  /** `null` = a cor de fábrica, só nos tipos em que ela é opcional. */
  | { readonly tipo: 'cor'; readonly cor: string | null }
  /** 0,1 a 10, em volta do centro de cada item. */
  | { readonly tipo: 'tamanho'; readonly fator: number }
  | { readonly tipo: 'cadeado'; readonly travado: boolean }

/** NEUTRO até a frente E ligar: o mesmo mapa. */
export function mudarVarios(map: MapData, _selecao: SelectionSet, _mudanca: MudancaEmMassa): MapData {
  return map
}

/** Solta o cadeado de todos os itens do tipo no piso. NEUTRO até a frente E ligar: o mesmo mapa. */
export function destravarNoPiso(map: MapData, _tipo: SelectionKind, _piso: number): MapData {
  return map
}
