/**
 * AS MEDIDAS DO CADINHO DE FUNDIÇÃO (14/12/2026), em px do protótipo de 2 x 2 casas (112 x 112 px; o menor lado manda na
 * escala), e o que as partes dividem. O lugar de cada coisa é dito no espaço (x e y na planta, com o meio da pegada em
 * 0, 0 e y positivo para a frente; z do chão para cima), e as duas vistas saem dele (`tubosEmDuasVistas.ts`).
 */
import type { MaterialDaPeca } from '../motor'
import { naTela } from '../tubosEmDuasVistas'
import type { TonsDoMetal } from '../doTubulao/chapa'
import type { Perfil, Ponto3 } from '../doCorpoEmPe/corpo'
import type { Tanque } from '../doTanqueDeVidro/obra'

export type VersaoDoCadinho = 'cheio' | 'vazio'

export const LADO_DA_PEGADA = 112
/** O meio do pote na planta: um pouco à esquerda, para o bico caber na pegada. */
export const POTE = { x: -5, y: 0 } as const
/** A boca: o raio de dentro, o pé da face de dentro da beira e o alto dela. */
export const RAIO_DA_BOCA = 39.6
export const PE_DA_BOCA = 57
export const ALTO_DA_BEIRA = 64.6
/** Até onde vai o metal derretido (rente ao pé da beira) e onde fica a borra fria no pote vazio. */
export const NIVEL: Readonly<Record<VersaoDoCadinho, number>> = { cheio: PE_DA_BOCA, vazio: 24 }

/** A pele de fora: o fundo redondo, assentado no U, e a parede que sobe até a beira. */
export const PAREDE: Perfil = [
  [26, 7],
  [34.6, 8.4],
  [40.2, 12.4],
  [43.4, 19.6],
  [45, 31],
  [45.5, 45],
  [45.6, 58],
]
/** A beira grossa, com o furo da boca; o bico sai dela, à direita. */
export const BEIRA: Perfil = [
  [44.6, 55.2],
  [47.2, 56.8],
  [47.8, 59.2],
  [47.8, 62.6],
  [46.6, 64.6],
  [41.6, 64.6],
  [RAIO_DA_BOCA, 63.2],
  [RAIO_DA_BOCA, PE_DA_BOCA],
]

/**
 * Os munhões: a altura do eixo, o raio e de onde até onde saem do eixo do pote (de cada lado, px de través). Altos, na
 * beira: o pote fica pendurado por eles, com o fundo a 7 px do chão. Na 3/4, a 40 px, o braço de trás e o munhão dele
 * ficavam inteiros atrás do pote e o da frente lia como um poste com pé em T (caneca num pedestal).
 */
export const MUNHAO = { z: 59, raio: 6, de: 43, ate: 55 } as const
/** Os braços do U (a partir do meio do pote): de través, ao longo do bico e o alto. */
export const BRACO = { de: 45.3, ate: 53.7, meiaLargura: 7.5, alto: 55 } as const
/** A capa que prende cada munhão no alto do braço: a de trás passa ~0,2 casa acima do aro, na 3/4. */
export const CAPA = { de: 47.2, ate: 52.2, meiaLargura: 9, z0: 61.4, z1: 73 } as const
/** Os pés do U, deitados no chão embaixo de cada braço, ao longo do bico. */
export const PE = { a0: -27, a1: 23, de: 44, ate: 55, alto: 5 } as const
/**
 * A travessa do U, deitada no chão embaixo do pote, de um braço ao outro: baixa (o vão entre ela e o fundo do pote mostra
 * que ele está pendurado) e mais larga que o braço, para aparecer dos dois lados do braço da frente na 3/4.
 */
export const BARRA_DO_U = { alto: 3, meiaLargura: 11 } as const
/** A ponta do bico de derramar (px a partir do meio do pote, no rumo do bico). */
export const PONTA_DO_BICO = 58.6

export interface Cadinho {
  readonly k: number
  /** A escala do que é fino (parafuso, gancho): cresce pela raiz. */
  readonly kd: number
  readonly quartos: number
  readonly versao: VersaoDoCadinho
  readonly ferro: TonsDoMetal
  readonly escuro: TonsDoMetal
  readonly mat: MaterialDaPeca
  readonly semente: number
}

/** Um ponto do cadinho (px do protótipo, a partir do meio da pegada) no lugar dele na tela, com a altura. */
export function noLugar(q: Cadinho, x: number, y: number, z: number): Ponto3 {
  const [a, b] = naTela(q.quartos, x * q.k, y * q.k)
  return [a, b, z * q.k]
}

/** O ponto da planta da tela (px da tela, a partir do meio do pote) de volta no objeto sem giro (px do protótipo). */
export function noObjeto(q: Cadinho, x: number, y: number): readonly [number, number] {
  return naTela((4 - q.quartos) % 4, x / q.k, y / q.k)
}

/** Para o torneado do tanque de vidro: tudo sai no ferro do corpo. */
export function comoTanque(q: Cadinho, tons: TonsDoMetal = q.ferro): Tanque {
  return { k: q.k, kd: q.kd, quartos: q.quartos, latao: tons, ferro: tons, matLatao: q.mat, matFerro: q.mat, semente: q.semente }
}
