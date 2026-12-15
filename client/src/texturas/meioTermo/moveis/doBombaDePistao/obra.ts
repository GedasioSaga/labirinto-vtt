/**
 * AS MEDIDAS DA BOMBA DE PISTÃO (14/12/2026), em px do protótipo (56 px = 1 casa; a pegada de 3 x 2 casas tem 168 x 112 px
 * e o menor lado manda na escala), e o que as partes dividem. O meio da pegada é a origem; x vai para o volante, y para a
 * frente, z sobe do chão.
 */
import type { MaterialDaPeca } from '../motor'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import type { TonsDoMetal } from '../doTubulao/chapa'
import type { Perfil, Ponto3 } from '../doCorpoEmPe/corpo'
import type { Tanque } from '../doTanqueDeVidro/obra'
import type { ParaATela } from './solido'

export type VersaoDaBomba = 'batendo' | 'parada'

export const LADO_DA_PEGADA = 112
/** Meia pegada de 3 x 2 casas, para dar o pivô da animação em fração dela. */
export const MEIA_PEGADA = { x: 84, y: 56 } as const
export const GRAUS = Math.PI / 180

/** A chapa de ferro em que tudo se apoia. */
export const BASE = { x0: -82, x1: 82, y0: -47, y1: 47, alto: 8 } as const
/**
 * Os dois cilindros de latão em pé (0,8 casa de diâmetro no corpo), lado a lado ao longo do balancim, embaixo do braço
 * esquerdo, com um vão de 6 px entre os corpos (5 entre os flanges) e o flange do da esquerda 2 px para dentro da beira da
 * chapa. Um atrás do outro (em y), na 3/4 eles se fundiam numa coluna só. O da direita passa a 0,3 px do aro do volante.
 */
export const CILINDROS: readonly (readonly [number, number])[] = [
  [-57, 0],
  [-6, 0],
]
/** O raio do flange: o corpo tem 22,4 (0,8 casa); o flange passa só 0,6 dele, para os dois caberem na chapa. */
export const RAIO_DO_FLANGE = 23
export const PERFIL_DO_CILINDRO: Perfil = [
  [RAIO_DO_FLANGE, 8],
  [RAIO_DO_FLANGE, 11.4],
  [22.4, 12.6],
  [22.4, 56.4],
  [RAIO_DO_FLANGE, 57.6],
  [RAIO_DO_FLANGE, 61.2],
  [21.6, 62.2],
  [20.8, 64.4],
  [7.6, 65],
  [6.4, 65.8],
  [6.4, 70.6],
  [4.8, 71.4],
  [2.6, 71.4],
]
/** Onde a haste do pistão sai do cilindro. */
export const BOCA_DO_CILINDRO = 66
/** O eixo do balancim, no alto do cavalete, e a meia largura dele até os mancais. */
export const EIXO = { x: 4, z: 96, meio: 13 } as const
/**
 * O balancim: 2,4 casas de ponta a ponta (`meio` para cada lado do eixo), 8 de largura, o tampo `alto` acima do eixo, as
 * pontas `ponta` abaixo dele e a barriga `barriga` mais funda no meio; `haste` é onde pega o elo da cruzeta (no meio dos dois cilindros) e `biela`, onde pega a biela.
 */
export const BALANCIM = { meio: 67.2, largura: 4, alto: 4, ponta: 3, barriga: 4, haste: -36, biela: 62 } as const
/** Quanto o balancim está inclinado em cada versão (graus; positivo baixa a ponta dos cilindros). */
export const INCLINACAO: Readonly<Record<VersaoDaBomba, number>> = { batendo: 10, parada: -10 }
/** O volante deitado de 1,2 casa com seis raios, e o pino da manivela em cima de um dos raios. */
export const VOLANTE = { x: 48, y: 16, z: 38, fora: 33.6, dentro: 28.6, meiaAltura: 3.5, raios: 6, pino: [66, 8] } as const
export const MANOMETRO = { x: -28, y: 38, z: 30, r: 5.6 } as const
/** Onde o manômetro pega no cilindro da esquerda (na frente dele, na altura do cano). */
export const TOMADA_DO_MANOMETRO = [-43.4, 17.8] as const
export const ALAVANCA = { pe: [-12, 38, 10], ponta: [-4, 44, 44] } as const
export const POCA = { x: -60, y: 50.5 } as const

export interface Bomba {
  readonly k: number
  readonly kd: number
  readonly quartos: number
  readonly versao: VersaoDaBomba
  /** A inclinação do balancim, em radianos. */
  readonly inclinacao: number
  readonly ferro: TonsDoMetal
  readonly escuro: TonsDoMetal
  readonly latao: TonsDoMetal
  readonly matFerro: MaterialDaPeca
  readonly matLatao: MaterialDaPeca
  readonly semente: number
}

/** Um ponto da bomba (px do protótipo, sem giro) no lugar dele na tela, com a altura. */
export function noLugar(q: Bomba, x: number, y: number, z: number): Ponto3 {
  const [a, b] = naTela(q.quartos, x * q.k, y * q.k)
  return [a, b, z * q.k]
}

/** O ponto da planta da tela (px do protótipo) no objeto sem giro. */
export function noObjeto(q: Bomba, x: number, y: number): readonly [number, number] {
  return naTela((4 - q.quartos) % 4, x, y)
}

/** Do objeto para a tela: o ponto (com a escala) e o rumo (só o giro), para os sólidos de faces planas. */
export function paraATela(q: Bomba): ParaATela {
  return {
    ponto: (x, y, z) => noLugar(q, x, y, z),
    rumo: (x, y, z) => {
      const [a, b] = naTela(q.quartos, x, y)
      return [a, b, z]
    },
  }
}

/** Um ponto preso ao balancim, no objeto: `d` ao longo dele a partir do eixo, `h` para cima dele, `w` de lado. */
export function presoAoBalancim(q: Bomba, d: number, h: number, w: number): Ponto3 {
  const [c, s] = [Math.cos(q.inclinacao), Math.sin(q.inclinacao)]
  return [EIXO.x + d * c - h * s, w, EIXO.z + d * s + h * c]
}

/** Para o torneado do tanque de vidro: o latão é o dos cilindros, o ferro é o do corpo. */
export function comoTanque(q: Bomba): Tanque {
  return { k: q.k, kd: q.kd, quartos: q.quartos, latao: q.latao, ferro: q.ferro, matLatao: q.matLatao, matFerro: q.matFerro, semente: q.semente }
}

/** Um grupo de peças com o lugar dele (px do protótipo, sem giro) e a altura do alto, para a ordem de pintura. */
export interface Posta {
  readonly pecas: readonly PecaNaVista[]
  readonly x: number
  readonly y: number
  /** A altura do alto do grupo; negativa = vai ao chão, antes de tudo. */
  readonly z: number
  readonly vez: number
}

/** De cima pinta do mais baixo ao mais alto; na 3/4, de trás para a frente. O que é do chão vai sempre antes. */
export function emOrdem(q: Bomba, olhar: Olhar, postas: readonly Posta[]): PecaNaVista[] {
  const chave = (p: Posta): number => (p.z < 0 ? -1e6 : olhar === 0 ? p.z : naTela(q.quartos, p.x, p.y)[1])
  return [...postas].sort((a, b) => chave(a) - chave(b) || a.vez - b.vez).flatMap((p) => p.pecas)
}
