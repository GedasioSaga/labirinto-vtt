/**
 * DADOS 3D, a câmera e a mesa: quase de cima (78°), para a face de cima ser a mais de frente para quem olha.
 * O chão da mesa é y = 0; x cresce para a direita e z para quem olha. Porte de dados-3d.html:1500-1523.
 */
import { normalizar, somar, type Vetor } from './vetores'

export const RAD = Math.PI / 180
export const INCLINACAO = 78 * RAD
export const SEN = Math.sin(INCLINACAO)
export const COS = Math.cos(INCLINACAO)
export const DISTANCIA = 16
export const OLHO: Vetor = [0, SEN * DISTANCIA, COS * DISTANCIA]
export const DIRECAO_DO_OLHO: Vetor = normalizar(OLHO)
export const LUZ: Vetor = normalizar([-0.2, 1, 0.12])
/** O meio do caminho entre a luz e o olho (o brilho especular). */
export const MEIO: Vetor = normalizar(somar(LUZ, DIRECAO_DO_OLHO))

/** O retângulo em que a mesa é desenhada, em px de CSS (`dpr` só multiplica na hora de desenhar). */
export interface Cena {
  largura: number
  altura: number
  dpr: number
  /** Quantos px de CSS vale uma unidade do mundo no chão. */
  px: number
  cx: number
  cy: number
}

/** Só o que a projeção usa. */
export type Projecao = Pick<Cena, 'px' | 'cx' | 'cy'>

export function cenaDe(largura: number, altura: number, dpr: number): Cena {
  return { largura, altura, dpr, px: altura / 4.4, cx: largura / 2, cy: altura * 0.56 }
}

/** O ponto do mundo na tela: [x, y, escala da perspectiva]. */
export function projetar(p: Vetor, cena: Projecao): Vetor {
  const yc = p[1] * COS - p[2] * SEN
  const zc = p[1] * SEN + p[2] * COS
  const s = DISTANCIA / (DISTANCIA - zc)
  return [cena.cx + cena.px * s * p[0], cena.cy - cena.px * s * yc, s]
}

export interface ExtensaoDaMesa {
  meiaLargura: number
  zFundo: number
  zFrente: number
}

/** O que cabe na mesa, em unidades do mundo (o chão em y = 0). */
export function extensaoDaMesa(cena: Cena): ExtensaoDaMesa {
  return { meiaLargura: cena.largura / 2 / cena.px, zFundo: -cena.cy / (cena.px * SEN), zFrente: (cena.altura - cena.cy) / (cena.px * SEN) }
}
