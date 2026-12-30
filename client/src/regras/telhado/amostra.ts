/**
 * O QUE O TELHADO É EM CADA PONTO: a resposta que os quatro motores de forma (`formas/`) dão, e as poucas contas que eles
 * dividem. O pintor (`texturas/formasDoTelhado/`) lê isto e nada mais, então forma nova é motor novo, sem mexer nele. Puro.
 */

/**
 * `agua` = plano inclinado; `laje` = piso do terraço; `verde` = o canteiro do teto-jardim; `vidro` = a face em pé dos
 * dentes de serra; `empena` = o pedaço de parede que aparece na ponta; `parapeito` = a mureta do terraço.
 */
export type TipoDaFace = 'agua' | 'laje' | 'verde' | 'vidro' | 'empena' | 'parapeito'

/** A linha onde duas faces se encontram. `calha` é o fundo da borboleta; `degrau`, um telhado em cima do outro. */
export type TipoDaEmenda = 'nenhuma' | 'cumeeira' | 'espigao' | 'rincao' | 'quebra' | 'degrau' | 'calha'

export interface AmostraDoTelhado {
  /** De que face é o ponto: cada plano tem a sua, e o de cima da quebra é outra. */
  face: number
  tipo: TipoDaFace
  /** Altura em px do mapa, zero na ponta mais baixa. */
  z: number
  /** Px desde a ponta do beiral, já encurtados ou esticados pela inclinação (a 30 graus, os do mapa). */
  v: number
  /** Px ao longo da face. */
  u: number
  /** Para onde a água desce, no mapa (unitário). */
  dx: number
  dy: number
  /** A tangente da inclinação ali. */
  tan: number
  emenda: TipoDaEmenda
  /** Px até a emenda mais perto. */
  ate: number
  /** O ponto fica do lado alto da emenda (quebra e degrau). */
  acima: boolean
  /** 0 a 1: o quanto as duas faces viram uma para a outra. Na sala redonda, as quase iguais nem riscam. */
  forca: number
  /** Px ao longo da emenda, iguais dos dois lados dela. */
  aoLongo: number
  /** Px até a ponta de fora do telhado. */
  ponta: number
  /** Px desde a beira da tábua que fecha a empena; `Infinity` = longe dela. */
  testeira: number
  /** Luz somada pela própria forma (a ponta virada do pagode, a sombra da mureta). */
  luzExtra: number
}

export function novaAmostraDoTelhado(): AmostraDoTelhado {
  return { face: -1, tipo: 'agua', z: 0, v: 0, u: 0, dx: 0, dy: 1, tan: 0, emenda: 'nenhuma', ate: Infinity, acima: false, forca: 1, aoLongo: 0, ponta: 0, testeira: Infinity, luzExtra: 0 }
}

/** De onde vem a luz no mapa inteiro: de cima à esquerda, um tanto mais da esquerda (a mesma de `texturas/telhado.ts`). */
export const LUZ_X = -1 / Math.hypot(1, 0.45)
export const LUZ_Y = -0.45 / Math.hypot(1, 0.45)

const COS_DE_FABRICA = Math.cos(Math.PI / 6)
/** Acima disto as fiadas ficam tão finas que viram risco. */
const APERTO_MAXIMO = 1.7

export const tanDe = (graus: number): number => Math.tan((Math.min(75, Math.max(3, graus)) * Math.PI) / 180)

/** Quanto as fiadas se apertam vistas de cima nesta inclinação (1 a 30 graus). */
export const apertoDasFiadas = (tan: number): number => Math.min(APERTO_MAXIMO, COS_DE_FABRICA * Math.sqrt(1 + tan * tan))

/** O quanto duas faces viram uma para a outra, de 0 (quase o mesmo plano) a 1 (canto de 60 graus ou mais). */
export function forcaDaEmenda(ax: number, ay: number, bx: number, by: number): number {
  const abertura = Math.hypot(ax - bx, ay - by)
  return Math.min(1, abertura * abertura)
}

/** Um motor escreve a amostra do ponto; `false` = ali não há telhado (só o pagode recorta a própria beira). */
export type MotorDaForma = (x: number, y: number, dist: number, saida: AmostraDoTelhado) => boolean
