/** O terreno: penhasco, barranco, quadrado alto, rampa e abismo (saíram do `types/map.ts`, Fase 3). */

import type { NoPiso } from './pisos'
import type { RegionPoint } from './salas'

/** O que um risco do pincel de penhasco faz: `riscar` põe penhasco na costa debaixo dele, `apagar` tira. */
export type ModoDoPenhasco = 'riscar' | 'apagar'

/** Quanto a parede de um risco de penhasco desce para o mar (`AJUSTE_DO_PENHASCO.fator` em `lib/relevo.ts`). */
export type AlturaDoPenhasco = 'baixo' | 'medio' | 'alto'

/**
 * Um risco do pincel de penhasco (`lib/penhasco.ts`). `piso` (`NoPiso`): o
 * piso em que foi riscado; ausente = térreo, mapa de antes abre igual.
 */
export interface TracoDePenhasco extends NoPiso {
  id: string
  modo: ModoDoPenhasco
  /** Raio do pincel, em px de mundo. */
  raio: number
  /** O caminho do pincel, em px de mundo. Um ponto só é um toque (um disco). */
  pontos: RegionPoint[]
  /**
   * A altura da parede deste risco. Ausente = Médio, a parede de antes da
   * altura existir: o mapa antigo abre igual, sem linha de migração, e o risco
   * Médio nem escreve o campo. Só o risco que põe penhasco tem altura (a
   * borracha tira de todas).
   */
  altura?: AlturaDoPenhasco
}

/** Espessura da parede de um barranco: 10, 16 ou 24 px num quadrado de 32 (`lib/barranco.ts`). */
export type AlturaDoBarranco = 'baixo' | 'medio' | 'alto'

/**
 * O material da face de um barranco (17/11/2026; os tons de cada um em
 * `texturas/meioTermo/barrancoPorChao.ts`). No risco e no quadrado alto,
 * ausente = Automático: o material sai do chão pintado no lado alto
 * (`lib/materialDoBarranco.ts`).
 */
export type MaterialDoBarranco = 'terra' | 'pedra' | 'areia' | 'neve' | 'grama'

/**
 * Um risco de barranco: a beira de cima, cortada livre (não segue a grade).
 * `lado` é para onde a parede cai (o lado BAIXO): 1 ou -1 em relação ao
 * sentido do risco. Altura ausente = Médio. Material ausente = Automático: o
 * mapa de antes abre igual.
 */
export interface RiscoDeBarranco extends NoPiso {
  id: string
  pontos: RegionPoint[]
  lado: 1 | -1
  altura?: AlturaDoBarranco
  material?: MaterialDoBarranco
}

/**
 * Um quadrado alto da área (platô). `alturas[k - 1]` é a espessura da parede
 * do degrau `k`; o nível do quadrado é `alturas.length` (1 a 3). Material
 * ausente = Automático.
 */
export interface QuadradoAlto extends NoPiso {
  x: number
  y: number
  alturas: AlturaDoBarranco[]
  material?: MaterialDoBarranco
}

/** Uma rampa: o vão de terra no barranco mais perto deste ponto (px de mundo). */
export interface RampaDeBarranco extends NoPiso {
  id: string
  x: number
  y: number
}

/** O brilho no fundo de um abismo (`lib/abismo.ts`): brasa vermelha ou verde. Ausente = sem brilho. */
export type BrilhoDoAbismo = 'brasa' | 'verde'

/**
 * Um abismo (`MapData.abismos`): a boca do buraco, um contorno fechado em px
 * de mundo. `piso` (`NoPiso`): ausente = térreo. `ilhas` (17/11/2026, o abismo
 * por pincel): chão de pé dentro do buraco, cada uma um contorno fechado
 * dentro da boca; o abismo contornado à mão não tem.
 */
export interface Abismo extends NoPiso {
  id: string
  pontos: RegionPoint[]
  brilho?: BrilhoDoAbismo
  ilhas?: RegionPoint[][]
}

/** Um quadrado cavado do abismo por pincel. `brilho`: o do buraco dele (ausente = sem brilho). `piso` (`NoPiso`): ausente = térreo. */
export interface QuadradoDoAbismo extends NoPiso {
  x: number
  y: number
  brilho?: BrilhoDoAbismo
}

/** O abismo pintado do mapa (`MapData.abismoPintado`, `lib/abismoPintado.ts`). */
export interface AbismoPintado {
  /** Lado do quadrado, em px de mundo (a grade de quando o primeiro traço nasceu). */
  quadrado: number
  /** Onde fica o canto do quadrado (0, 0), em px de mundo. */
  origem: RegionPoint
  quadrados: QuadradoDoAbismo[]
}

/** O barranco do mapa (`MapData.barranco`). */
export interface BarrancoDoMapa {
  /** Lado do quadrado da área alta, em px de mundo (a grade de quando a área nasceu). */
  quadrado: number
  /** Onde fica o canto do quadrado (0, 0), em px de mundo. */
  origem: RegionPoint
  riscos: RiscoDeBarranco[]
  quadrados: QuadradoAlto[]
  rampas: RampaDeBarranco[]
}
