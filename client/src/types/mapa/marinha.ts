/**
 * AS BASES DA MARINHA (31/12/2026): a base inteira que o mestre põe com um botão, do posto de vigia à ilha. Ela é feita das peças de sempre (chão,
 * parede, sala, porta, objeto, água, altura, árvore e gente); aqui fica só a lista do que ela pôs e o que o mestre escolheu, para poder refazer e
 * tirar. É do mestre: nunca vai ao jogador (`lib/nevoa/pacoteDoRecorte.ts`), porque contaria o que há dentro dos prédios.
 */
import type { ImagemDaPintura } from './objetos'
import type { NoPiso } from './pisos'

export const TIPOS_DE_BASE = ['simples', 'media', 'gigante', 'fortaleza', 'ilha'] as const
export type TipoDeBase = (typeof TIPOS_DE_BASE)[number]

/** Os jeitos de cada tipo: a planta muda inteira de um para o outro. */
export const JEITOS_DA_BASE = {
  simples: ['vigia', 'fortim'],
  media: ['patio', 'doca'],
  gigante: ['estaleiro', 'quartel'],
  fortaleza: ['aneis', 'estrela'],
  ilha: ['baia', 'pico', 'comprida'],
} as const satisfies Record<TipoDeBase, readonly string[]>
export type JeitoDaBase = (typeof JEITOS_DA_BASE)[TipoDeBase][number]

export const TAMANHOS_DA_BASE = ['menor', 'normal', 'maior'] as const
export type TamanhoDaBase = (typeof TAMANHOS_DA_BASE)[number]

/** Os prédios que o mestre conta. A casa é a da vila, só na ilha. */
export const PREDIOS_DA_BASE = ['comando', 'alojamento', 'refeitorio', 'enfermaria', 'arsenal', 'prisao', 'radio', 'almirante', 'paiol', 'oficina', 'hangar', 'casa'] as const
export type PredioDaBase = (typeof PREDIOS_DA_BASE)[number]

/** Onde os canhões ficam: em cima da muralha, nas torres e na bateria do chão. */
export const LUGARES_DO_CANHAO = ['muralha', 'torres', 'bateria'] as const
export type LugarDoCanhao = (typeof LUGARES_DO_CANHAO)[number]

export const EMBLEMAS_DA_BASE = ['nosso', 'imagem', 'nenhum'] as const
export type EmblemaDaBase = (typeof EMBLEMAS_DA_BASE)[number]
export const DONOS_DO_CANHAO = ['grupo', 'inimigo', 'enfeite'] as const
export type DonoDoCanhao = (typeof DONOS_DO_CANHAO)[number]
export const ENTORNOS_DA_BASE = ['mar', 'terra'] as const
export type EntornoDaBase = (typeof ENTORNOS_DA_BASE)[number]
export const HORAS_DA_BASE = ['comoEsta', 'dia', 'noite'] as const
export type HoraDaBase = (typeof HORAS_DA_BASE)[number]
export const ESTADOS_DA_BASE = ['nova', 'emUso', 'abandonada', 'destruida'] as const
export type EstadoDaBase = (typeof ESTADOS_DA_BASE)[number]
/** Para que lado do mapa o portão dá: sul, oeste, norte ou leste, em quartos de volta no sentido do relógio. */
export const ENTRADAS_DA_BASE = [0, 1, 2, 3] as const
export type EntradaDaBase = (typeof ENTRADAS_DA_BASE)[number]

/** O que o mestre escolhe antes de pôr. */
export interface EscolhasDaBase {
  readonly tipo: TipoDeBase
  readonly jeito: JeitoDaBase
  readonly tamanho: TamanhoDaBase
  /** `#rrggbb`: a faixa dos muros e das torres, e o telhado dos prédios. */
  readonly faixa: string
  readonly telhado: string
  readonly emblema: EmblemaDaBase
  /** Só com `emblema: 'imagem'`. */
  readonly imagem?: ImagemDaPintura
  /** Quantos de cada prédio. Ausente = os do tipo da base. */
  readonly predios?: Readonly<Partial<Record<PredioDaBase, number>>>
  /** Quantos canhões em cada lugar. Ausente = os do tipo da base. */
  readonly canhoes?: Readonly<Partial<Record<LugarDoCanhao, number>>>
  readonly canhoesDeQuem: DonoDoCanhao
  readonly entorno: EntornoDaBase
  readonly hora: HoraDaBase
  /** Quanta gente de fundo, de 0 a 60. */
  readonly guarnicao: number
  readonly estado: EstadoDaBase
  readonly entrada: EntradaDaBase
  readonly semente: number
}

export const PECAS_DA_BASE = ['chao', 'sala', 'parede', 'objeto', 'arvore', 'agua', 'gente', 'escada', 'relevo'] as const
export type TipoDePecaDaBase = (typeof PECAS_DA_BASE)[number]

/** Uma coisa que a base pôs no mapa. O `piso` só vem quando não é o da base (os andares da torre). */
export interface PecaDaBase {
  readonly tipo: TipoDePecaDaBase
  readonly id: string
  readonly piso?: number
  /** Ficou de outro arranjo porque o mestre mexeu nela (`PecaDoLugar.doMestre`). */
  readonly doMestre?: true
}

/** O tamanho do mapa, em quadrados, antes e depois de ele crescer para a base caber. */
export interface CrescimentoDoMapa {
  readonly de: readonly [largura: number, altura: number]
  readonly para: readonly [largura: number, altura: number]
}

export interface BaseNoMapa extends EscolhasDaBase, NoPiso {
  readonly id: string
  readonly nome: string
  /** O canto de cima e da esquerda e o tamanho, em px de mundo, já com a entrada virada. */
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
  /** O objeto que mostra o nome. Ausente = o mestre apagou a placa. */
  readonly placa?: string
  /** O resumo do que foi posto: diferente do de agora, o mestre mexeu, e Refazer pergunta antes. */
  readonly marca: string
  readonly pecas: readonly PecaDaBase[]
  /** O mapa cresceu para ela: tirada, ele volta (`regras/marinha/tamanho.ts`). Ausente = ela coube no que havia. */
  readonly cresceu?: CrescimentoDoMapa
}
