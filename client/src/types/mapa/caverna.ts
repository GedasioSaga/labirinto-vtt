/**
 * A CAVERNA (29/12/2026): a rocha em que o mestre cava com o mouse. Cada meio quadrado guarda um código (rocha, chão ou
 * nada), em blocos curtos de texto, como o quintal da cidade. A rocha não é parede no mapa: quem a transforma em parede, em
 * desenho e no que a jogadora conhece são as contas de `regras/caverna/`, `texturas/caverna/` e `lib/nevoa/`.
 * Medida em quadrados do mapa em que ela nasceu (`grade`), para mudar o quadriculado depois não encolher caverna nenhuma.
 */
import type { NoPiso } from './pisos'

export type RochaDaCaverna = 'cinza' | 'parda' | 'vulcanica' | 'gelo' | 'arenito' | 'cristal'

/** O que os controles do cartão mudam. Nada aqui mexe em onde se pisa. De 0 a 1. */
export interface AparenciaDaCaverna {
  rocha: RochaDaCaverna
  enrugada: number
  pedras: number
  plantas: number
  umidade: number
  /** `#rrggbb`: a rocha pronta tingida de outra cor. Ausente = a cor dela. */
  corDaPedra?: string
  corDoChao?: string
  /** O quanto ela é escura por natureza, com a luz própria à vista. Só desenho: não muda o que se enxerga. Ausente = clara. */
  escuro?: number
  /** `#rrggbb` do escuro. Ausente = o azul fundo de sempre. */
  corDoEscuro?: string
}

/** 16 x 16 quadrados, ou 32 x 32 células. `id` = `coluna,linha`; `p` = os códigos em base64 (`regras/caverna/malha.ts`). */
export interface BlocoDaCaverna {
  id: string
  p: string
}

export interface CaraDaCaverna {
  /** O quadrado da caverna, em px de mundo. */
  grade: number
  /** O sorteio das dobras, das pedras e das plantas ("Sorteio novo"). */
  grao: number
  aparencia: AparenciaDaCaverna
}

/** A caverna de um andar. Bloco que não está na lista é um bloco sem caverna nenhuma. */
export interface CavernaDoMapa extends CaraDaCaverna, NoPiso {
  blocos: readonly BlocoDaCaverna[]
}
