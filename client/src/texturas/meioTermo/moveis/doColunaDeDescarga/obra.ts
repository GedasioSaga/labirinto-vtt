/**
 * AS MEDIDAS DA COLUNA DE DESCARGA (14/12/2026), em px do protótipo de 2 x 2 casas (112 x 112 px; o menor lado manda na
 * escala), e o que as partes dividem. O meio da pegada é o eixo da coluna; y positivo é a frente, z sobe do chão.
 */
import type { MaterialDaPeca } from '../motor'
import { naTela } from '../tubosEmDuasVistas'
import type { TonsDoMetal } from '../doTubulao/chapa'
import type { Perfil, Ponto3 } from '../doCorpoEmPe/corpo'
import type { Tanque } from '../doTanqueDeVidro/obra'

export type VersaoDaColuna = 'ativa' | 'apagada'

export const LADO_DA_PEGADA = 112
export const GRAUS = Math.PI / 180

/**
 * A bobina: nove voltas de fio de cobre numa espiral apertada em cone, de 1,6 casa por fora. O meio do fio vai do raio
 * `fora` (rente ao chão, a `pe` de altura) ao raio `dentro` (a `alto`), e `fio` é o raio do fio.
 */
export const BOBINA = { fora: 43.45, dentro: 14.95, voltas: 9, pe: 7, alto: 44, fio: 1.35 } as const
/** Os seis pezinhos de louça em que a volta de fora se apoia. */
export const PES = { quantos: 6, r: 42.6, raio: 2.3, alto: 5.9 } as const
/** O anel de aterramento no chão, com os oito parafusos. */
export const ANEL: Perfil = [
  [53.6, 0],
  [53.6, 2.4],
  [52.4, 3.6],
  [48.8, 3.6],
  [47.6, 2.4],
  [47.6, 0],
]
export const BOCA_DO_ANEL = 47.6
export const ALTO_DO_ANEL = 3.6

/** O isolador de louça: o pé dentro da bobina e quatro saias, cada uma menor que a de baixo. */
export const SAIAS = [20, 18.4, 16.8, 15.2] as const
export const PE_DO_ISOLADOR = 43
export const PASSO_DAS_SAIAS = 10.5
export const ALTO_DO_ISOLADOR = 90.5
/** O colar de cobre em que a esfera assenta, e a esfera (vidro liso de 0,5 casa). */
export const COLAR: Perfil = [
  [8.4, 89.2],
  [10.6, 90.2],
  [10.8, 93.4],
  [9.6, 95.2],
  [6.4, 95.6],
]
export const ESFERA = { z: 104, raio: 14 } as const
/** As quatro argolas de prender pulso, nas quinas: a distância do eixo e o ângulo de cada uma (graus, sem giro). */
export const ARGOLAS = { r: 63, angulos: [45, 135, 225, 315], fora: 7.4, pano: 5, dentro: 3.2 } as const
/** As argolas que recebem um arco quando a coluna está ativa (três das quatro). */
export const COM_ARCO = [0, 1, 3] as const

export interface Coluna {
  readonly k: number
  /** A escala do que é fino (o arco, o elo): cresce pela raiz. */
  readonly kd: number
  readonly quartos: number
  readonly versao: VersaoDaColuna
  /** Os arcos e o brilho dentro da esfera: só na ativa, e não com a descarga desligada na ficha. */
  readonly acesa: boolean
  readonly cobre: TonsDoMetal
  readonly ferro: TonsDoMetal
  readonly louca: TonsDoMetal
  readonly matCobre: MaterialDaPeca
  readonly matLouca: MaterialDaPeca
  readonly matFerro: MaterialDaPeca
  readonly semente: number
}

/** Um ponto da coluna (px do protótipo, a partir do eixo, sem giro) no lugar dele na tela, com a altura. */
export function noLugar(q: Coluna, x: number, y: number, z: number): Ponto3 {
  const [a, b] = naTela(q.quartos, x * q.k, y * q.k)
  return [a, b, z * q.k]
}

/** O ponto da planta da tela (px do protótipo) no objeto sem giro. */
export function noObjeto(q: Coluna, x: number, y: number): readonly [number, number] {
  return naTela((4 - q.quartos) % 4, x, y)
}

/** Para o torneado do tanque de vidro: tudo sai no cobre da bobina. */
export function comoTanque(q: Coluna): Tanque {
  return { k: q.k, kd: q.kd, quartos: q.quartos, latao: q.cobre, ferro: q.cobre, matLatao: q.matCobre, matFerro: q.matCobre, semente: q.semente }
}

/** O perfil do isolador, montado das saias: o miolo e, em cada saia, a aba de baixo, a beira e o telhadinho de cima. */
export function perfilDoIsolador(): Perfil {
  const p: [number, number][] = [
    [9.6, PE_DO_ISOLADOR],
    [8.2, PE_DO_ISOLADOR + 2],
  ]
  SAIAS.forEach((raio, i) => {
    const z = PE_DO_ISOLADOR + 4.5 + i * PASSO_DAS_SAIAS
    p.push([8.2, z], [raio - 0.4, z + 1.5], [raio, z + 3.2], [8.8, z + 8])
  })
  p.push([8.2, ALTO_DO_ISOLADOR - 1], [6, ALTO_DO_ISOLADOR])
  return p
}
