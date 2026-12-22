/** A MASMORRA GERADA (22/12/2026, item 28): a planta (`gerarMasmorra`, da frente D) e ela no mapa. Pura. Em casas, y para o sul. */
import type { MapData, RegionPoint } from '../../types/map'
import type { QuantidadeDoInterior } from '../interior/arranjo'

export type TamanhoDaMasmorra = 'pequena' | 'media' | 'grande'
export type TemaDaMasmorra = 'cripta' | 'calabouco' | 'esgoto' | 'mina' | 'templo'

export interface PedidoDaMasmorra {
  readonly tamanho: TamanhoDaMasmorra
  readonly tema: TemaDaMasmorra
  readonly mobilia: QuantidadeDoInterior | 'sem'
  /** Corredores que dão a volta. */
  readonly lacos: boolean
  readonly semente: number
  readonly grade: number
}

export interface SalaDaMasmorra {
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
  /** O interior pronto dela; `null` = vazia. */
  readonly modeloId: string | null
}

export interface MasmorraGerada {
  readonly pedido: PedidoDaMasmorra
  readonly largura: number
  readonly altura: number
  readonly salas: readonly SalaDaMasmorra[]
  readonly corredores: readonly (readonly RegionPoint[])[]
  /** `de` e `para` são posições em `salas`. */
  readonly ligacoes: readonly { readonly de: number; readonly para: number; readonly porta: 'aberta' | 'fechada' | 'vao' }[]
}

/** NEUTRO até a frente D ligar: o mesmo mapa, nada posto. */
export function montarMasmorra(map: MapData, _planta: MasmorraGerada, _onde: RegionPoint, _novoId: () => string): { map: MapData; salas: number; pecas: number } {
  return { map, salas: 0, pecas: 0 }
}
