/**
 * LUGARES PRONTOS (30/12/2026): o parque de diversões, o circo, o jardim, os teatros e a arena que o mestre põe com um botão. O lugar é feito das
 * peças de sempre (chão, parede, sala, objeto, árvore, água e gente); aqui fica só a lista do que ele pôs, para poder refazer e tirar.
 * É do mestre: nunca vai ao jogador (`lib/nevoa/pacoteDoRecorte.ts`).
 */
import type { NoPiso } from './pisos'

export const TIPOS_DE_LUGAR = ['parque', 'circo', 'jardim', 'teatroAberto', 'teatroFechado', 'arena'] as const
export type TipoDeLugar = (typeof TIPOS_DE_LUGAR)[number]

export const TAMANHOS_DO_LUGAR = ['pequeno', 'medio', 'grande'] as const
export type TamanhoDoLugar = (typeof TAMANHOS_DO_LUGAR)[number]

export const GENTES_DO_LUGAR = ['nenhuma', 'pouca', 'media', 'cheia'] as const
export type GenteDoLugar = (typeof GENTES_DO_LUGAR)[number]

/** As cores do lugar, em pares que combinam: o pano (lona, toldo, estofado) e o detalhe. */
export const CORES_DO_LUGAR = ['vinho', 'azul', 'verde', 'ocre', 'roxo', 'cinza'] as const
export type CorDoLugar = (typeof CORES_DO_LUGAR)[number]

/** Para que lado do mapa a entrada dá: sul, oeste, norte ou leste, em quartos de volta no sentido do relógio. */
export const ENTRADAS_DO_LUGAR = [0, 1, 2, 3] as const
export type EntradaDoLugar = (typeof ENTRADAS_DO_LUGAR)[number]

export const PECAS_DO_LUGAR = ['chao', 'sala', 'parede', 'objeto', 'arvore', 'agua', 'gente'] as const
export type TipoDePecaDoLugar = (typeof PECAS_DO_LUGAR)[number]

/** Uma coisa que o lugar pôs no mapa: o tipo dela e o id. */
export interface PecaDoLugar {
  readonly tipo: TipoDePecaDoLugar
  readonly id: string
}

/** O que o mestre escolhe antes de pôr. */
export interface EscolhasDoLugar {
  readonly tipo: TipoDeLugar
  readonly tamanho: TamanhoDoLugar
  readonly cor: CorDoLugar
  readonly entrada: EntradaDoLugar
  readonly gente: GenteDoLugar
  readonly semente: number
}

export interface LugarNoMapa extends EscolhasDoLugar, NoPiso {
  readonly id: string
  /** O canto de cima e da esquerda, em px de mundo. */
  readonly x: number
  readonly y: number
  /** O tamanho, em px de mundo, já com a entrada virada. */
  readonly largura: number
  readonly altura: number
  /** O objeto que mostra o nome (o letreiro da entrada). Ausente = o mestre apagou a placa. */
  readonly placa?: string
  readonly pecas: readonly PecaDoLugar[]
  /** Posto pela cidade ("Pontos turísticos"): sai e volta com ela. */
  readonly daCidade?: true
}
