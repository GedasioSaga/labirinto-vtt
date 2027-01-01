/**
 * AS MEGAESTRUTURAS (31/12/2026): a construção colossal em que se entra, posta num clique. Ela é feita das peças de sempre (chão, parede, sala, porta,
 * objeto, água, muralha com andar, abismo, elevador, escada, veículo e gente); aqui fica só a lista do que ela pôs e o que o mestre escolheu, para
 * poder mudar, refazer e tirar. É do mestre: nunca vai ao jogador (`lib/nevoa/pacoteDoRecorte.ts`), porque contaria o que há lá dentro.
 */
import type { CrescimentoDoMapa } from './marinha'
import type { NoPiso } from './pisos'

export const TIPOS_DE_MEGA = ['torreFabrica', 'barragem', 'casteloGigante', 'cidadeQueAnda'] as const
export type TipoDeMega = (typeof TIPOS_DE_MEGA)[number]

export const TAMANHOS_DA_MEGA = ['pequena', 'media', 'grande'] as const
export type TamanhoDaMega = (typeof TAMANHOS_DA_MEGA)[number]
export const MATERIAIS_DA_MEGA = ['pedra', 'ferro', 'latao'] as const
export type MaterialDaMega = (typeof MATERIAIS_DA_MEGA)[number]
export const ESTADOS_DA_MEGA = ['funcionando', 'parada', 'emRuina', 'destruida'] as const
export type EstadoDaMega = (typeof ESTADOS_DA_MEGA)[number]
export const HORAS_DA_MEGA = ['comoEsta', 'dia', 'noite'] as const
export type HoraDaMega = (typeof HORAS_DA_MEGA)[number]
export const DONOS_DO_CANHAO_DA_MEGA = ['grupo', 'inimigo', 'enfeite'] as const
export type DonoDoCanhaoDaMega = (typeof DONOS_DO_CANHAO_DA_MEGA)[number]
/** Para que lado do mapa a entrada dá: sul, oeste, norte ou leste, em quartos de volta no sentido do relógio. */
export const ENTRADAS_DA_MEGA = [0, 1, 2, 3] as const
export type EntradaDaMega = (typeof ENTRADAS_DA_MEGA)[number]
/** Em cima de que a cidade anda. */
export const BASES_DA_CIDADE = ['esteiras', 'pernas'] as const
export type BaseDaCidade = (typeof BASES_DA_CIDADE)[number]
export const BRILHOS_DO_POCO = ['brasa', 'verde', 'nenhum'] as const
export type BrilhoDoPoco = (typeof BRILHOS_DO_POCO)[number]

/** Tudo que gira, fumega, pisca e corre nela, num lugar só. */
export interface OQueSeMexe {
  readonly ligado: boolean
  /** Do vapor, da fumaça, da brasa e das luzes. 1 = a de fábrica. */
  readonly forca: number
  /** Do que gira e do que anda. 1 = a de fábrica. */
  readonly velocidade: number
}

/** O que muda nela sem refazer nada. `false` = desliga. */
export interface MudancaNaMega {
  readonly mexe?: OQueSeMexe
  readonly respira?: boolean
  readonly acordado?: boolean
}

/** O que o mestre escolhe antes de pôr. */
export interface EscolhasDaMega {
  readonly tipo: TipoDeMega
  readonly tamanho: TamanhoDaMega
  readonly andares: number
  readonly material: MaterialDaMega
  /** `#rrggbb`: a faixa pintada das peças e a tinta das paredes. */
  readonly cor: string
  readonly estado: EstadoDaMega
  readonly mexe: OQueSeMexe
  readonly canhoes: number
  readonly canhoesDeQuem: DonoDoCanhaoDaMega
  readonly chamines: number
  readonly hora: HoraDaMega
  /** Quanta gente de fundo, de 0 a 60. */
  readonly gente: number
  readonly entrada: EntradaDaMega
  readonly semente: number
  /** Só na torre-fábrica: o que arde no fundo do poço. */
  readonly brilho?: BrilhoDoPoco
  /** Só na muralha-barragem: quantas comportas se abrem. */
  readonly comportas?: number
  /** Só no castelo-gigante: o rosto respira e solta o bafo. */
  readonly respira?: true
  /** Só no castelo-gigante: os olhos acendem, e o chão treme de tempo em tempo. */
  readonly acordado?: true
  /** Só na cidade que anda: as esteiras ou as pernas do veículo. O que fica no mapa de dentro é o convés dela. */
  readonly base?: BaseDaCidade
}

export const PECAS_DA_MEGA = ['chao', 'sala', 'parede', 'objeto', 'arvore', 'agua', 'gente', 'escada', 'abismo', 'plataforma', 'ficha'] as const
export type TipoDePecaDaMega = (typeof PECAS_DA_MEGA)[number]

/** Uma coisa que ela pôs no mapa. O `piso` só vem quando não é o dela (os andares de cima e de baixo). */
export interface PecaDaMega {
  readonly tipo: TipoDePecaDaMega
  readonly id: string
  readonly piso?: number
  /** Ficou de outro arranjo porque o mestre mexeu nela (`PecaDoLugar.doMestre`). */
  readonly doMestre?: true
}

export interface MegaNoMapa extends EscolhasDaMega, NoPiso {
  readonly id: string
  readonly nome: string
  /** O canto de cima e da esquerda e o tamanho, em px de mundo, já com a entrada virada. */
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
  /** O objeto que mostra o nome. Ausente = o mestre apagou a placa, ou ela não tem placa. */
  readonly placa?: string
  /** O resumo do que foi posto: diferente do de agora, o mestre mexeu, e Refazer pergunta antes. */
  readonly marca: string
  readonly pecas: readonly PecaDaMega[]
  /** O mapa cresceu para ela: tirada, ele volta (`regras/megaestruturas/tamanho.ts`). Ausente = ela coube no que havia. */
  readonly cresceu?: CrescimentoDoMapa
}
