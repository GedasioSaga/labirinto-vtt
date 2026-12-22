/** OS ESTADOS DA SALA (22/12/2026, item 19): abandonada, saqueada, queimada e a volta ao arrumado. Pura. A frente D preenche. */
import type { MapData, NomeDoEstado } from '../../../types/map'

export interface PedidoDoEstado {
  readonly salaId: string
  readonly estado: NomeDoEstado
  /** 0.1 a 1. */
  readonly forca: number
  /** Outro jeito: outra vez. */
  readonly vez: number
  readonly sujeira: boolean
  readonly sumir: boolean
}

/** NEUTRO até a frente D ligar: o mesmo mapa. */
export function aplicarEstado(map: MapData, _pedido: PedidoDoEstado, _novoId: () => string): MapData {
  return map
}

/** NEUTRO até a frente D ligar: o mesmo mapa. */
export function voltarAoArrumado(map: MapData, _salaId: string): MapData {
  return map
}
