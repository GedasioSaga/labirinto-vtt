/** A grade, a escala, o modo de medir e as regras de movimento (saíram do `types/map.ts`, Fase 3). */

import type { CustoDoTerreno } from './movimento'

/** 'triangle' (F3, dívida "grid-triangular"): matemática em pixi/triGrid.ts.
 *  Render/snap/medição ainda não ligados no PixiCanvas — ver contrato do
 *  agente C6. Nenhum consumidor existente faz switch exaustivo sobre este
 *  tipo (confirmado por rg antes de acrescentar 'triangle'), então a adição
 *  não quebra nenhum arquivo fora desta fase. */
export type GridShape = 'square' | 'hex' | 'triangle'

/** Os três interruptores "Grudar … na grade" (o `SnapTargets` de `pixi/grid.ts`, dito aqui para o tipo do mapa não importar do canvas). */
export interface EncaixeNaGrade {
  token: boolean
  wall: boolean
  prop: boolean
}

/** Valores default = cópia literal do que drawGrid.ts:4 / drawHexGrid.ts:4
 *  hardcodam hoje, para que mapa antigo abra visualmente idêntico. */
export interface GridSettings {
  color: string
  opacity: number
  lineWidth: number
  lineStyle: 'solid' | 'dashed' | 'dotted'
}

export interface MapScale {
  unitsPerCell: number // 5 (ft) ou 1.5 (m)
  unit: string // texto livre, sem enum
  precision: number // casas decimais no rótulo
}

/** 'hex' só é válido com gridShape 'hex'; os outros 4, com 'square'.
 *  'euclidean' vale nos dois. setGridShape reseta o modo. */
export type MeasurementMode =
  | 'chessboard' // D&D 5e: max(dx,dy)
  | 'alternating' // 3.5e 5-10-5
  | 'euclidean'
  | 'manhattan'
  | 'hex'

/**
 * Regras de movimento da CENA para as fichas dos jogadores (o mestre anda sem
 * limite). Tudo opcional: mapa salvo antes deste campo abre com movimento
 * livre, igual a sempre. Leitura segura (arquivo cru, snapshot) em
 * `lib/movementRules.ts`. Atravessa para o jogador: é regra da mesa, não
 * segredo — a tela dele precisa dela para parar a ficha no alcance.
 */
export interface MovementRules {
  /** Passo máximo por movimento, em QUADRADOS da régua da cena. `undefined` === livre,
   *  sem linha de migração: `readMovementRules` lê o objeto `movement` inteiro. */
  maxStepCells?: number
  /** `true`: uma ficha não pode parar em cima de outra ('Lugar ocupado').
   *  `undefined` === desligado, sem linha de migração (mesma leitura acima). */
  tokensOccupy?: boolean
  /** O TERRENO CUSTA (22/12/2026, itens 22 e 30): presente = ligado, até vazio. Ausente = toda casa custa 1. Grava o formato 8. */
  terreno?: CustoDoTerreno
}
