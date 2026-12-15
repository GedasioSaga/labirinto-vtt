/**
 * AS MEDIDAS DA CUBA DE COMPOSTO (14/12/2026), em px do protótipo de 4 x 4 casas (224 px de lado), e o que todas as
 * partes dela dividem: as cores do líquido, o giro e a direção do braço misturador.
 */
import type { Rgb } from '../../../ruido'
import type { Ponto } from '../formas'
import type { MaterialDaPeca } from '../motor'
import { naTela } from '../tubosEmDuasVistas'
import type { TonsDoMetal } from '../doTubulao/chapa'
import type { Ponto3 } from '../doCorpoEmPe/corpo'
import type { Tanque } from '../doTanqueDeVidro/obra'

export type VersaoDaCuba = 'cheia' | 'vazia' | 'transbordando'

export const LADO_DA_PEGADA = 224
/** A borda de cima: 3,8 casas de diâmetro e 0,35 casa de largura. */
export const RAIO_DA_BORDA = 106.4
export const RAIO_DE_DENTRO = 86.8
export const RAIO_DA_PAREDE = 101
/** O alto da borda e o do fundo de dentro. */
export const ALTURA = 64
export const FUNDO_DA_CUBA = 6
/** Até onde vai o líquido em cada versão. */
export const NIVEL: Readonly<Record<VersaoDaCuba, number>> = { cheia: 57, vazia: FUNDO_DA_CUBA, transbordando: ALTURA }
/** O braço misturador: o ângulo dele na planta, a altura do eixo e a grossura. */
export const ANGULO_DO_BRACO = 0.38
export const ALTURA_DO_BRACO = 69
export const RAIO_DO_BRACO = 4.8
/** As duas pás: a que distância do meio ao longo do braço, a meia largura e até onde descem com a cuba vazia. */
export const PAS = [-46, 43] as const
export const MEIA_PA = 14
export const PE_DA_PA = 30
/**
 * Os três pontos onde a espuma passa da borda na versão que transborda: o ângulo (0 = a frente, positivo = a direita, como
 * em `noLugar` com seno e cosseno) e a largura do lençol na beira, em px (0,3 a 0,4 casa). Uma lista só para as duas
 * pontas: a ilha encostada na parede (`conteudo.ts`) e o lençol que sai dela (`linguasDeEspuma`, em `ferragem.ts`).
 */
export const TRANSBORDOS = [
  { ang: -0.62, largura: 21.5 },
  { ang: 0.78, largura: 17 },
  { ang: -1.15, largura: 19 },
] as const
/** O ralo do fundo, em px do objeto. */
export const RALO = { x: 27, y: 21, r: 12.5 } as const

/** A ficha pede o fundo #3f2552: mais escuro que este o motor trocaria pela cor do piso. */
export const ROXO_FUNDO: Rgb = [0x3f, 0x25, 0x52]
export const ROXO_MEIO: Rgb = [0x5b, 0x3a, 0x72]
export const ESPUMA: Rgb = [0x9b, 0x86, 0xa8]
export const ESPUMA_FUNDA: Rgb = [0x6e, 0x58, 0x80]
export const CROSTA: Rgb = [0x8a, 0x76, 0x96]

export interface Cuba {
  readonly k: number
  readonly kd: number
  readonly quartos: number
  readonly versao: VersaoDaCuba
  readonly ferro: TonsDoMetal
  readonly cobre: TonsDoMetal
  readonly matFerro: MaterialDaPeca
  readonly matCobre: MaterialDaPeca
  readonly semente: number
}

/** Um ponto do objeto (px do protótipo) no lugar dele na tela: girado com o objeto e escalado. */
export function noLugar(q: Cuba, x: number, y: number, z: number): Ponto3 {
  const [a, b] = naTela(q.quartos, x * q.k, y * q.k)
  return [a, b, z * q.k]
}

/** Um ponto da planta já girada (px do protótipo) de volta ao objeto. */
export function noObjeto(quartos: number, x: number, y: number): Ponto {
  return naTela((((4 - quartos) % 4) + 4) % 4, x, y)
}

/** O que o torneado do tanque de vidro pede: aqui o cobre das cintas fica no lugar do latão. */
export function comoTanque(q: Cuba): Tanque {
  return { k: q.k, kd: q.kd, quartos: q.quartos, latao: q.cobre, ferro: q.ferro, matLatao: q.matCobre, matFerro: q.matFerro, semente: q.semente }
}

/** A direção do braço na planta girada (comprimento 1) e a de través. */
export function rumoDoBraco(quartos: number): { readonly u: Ponto; readonly w: Ponto } {
  const u = naTela(quartos, Math.cos(ANGULO_DO_BRACO), Math.sin(ANGULO_DO_BRACO))
  return { u, w: [-u[1], u[0]] }
}

/** Distância do ponto (x, y) ao segmento de `a` até `b`. */
export function aoSegmento(x: number, y: number, a: Ponto, b: Ponto): number {
  const bx = b[0] - a[0]
  const by = b[1] - a[1]
  const px = x - a[0]
  const py = y - a[1]
  const t = Math.min(1, Math.max(0, (px * bx + py * by) / Math.max(1e-6, bx * bx + by * by)))
  return Math.hypot(px - bx * t, py - by * t)
}
