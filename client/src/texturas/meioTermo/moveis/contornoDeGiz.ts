/**
 * CONTORNO DE GIZ (lote M7 da Cidade viva, 28/12/2026): o traço branco em volta de onde o corpo caiu. Só o contorno, nada
 * dentro: sem rosto, sem sangue, sem corpo.
 *
 * O corpo é uma silhueta (cabeça, tronco, braços e pernas soldados com junta macia) e o giz é a beira dela. O giz falha: o grão
 * do piso aparece no meio do traço, há pedaços quase sem pó e um halo fraco do pó que caiu ao lado.
 *
 * RENTE AO CHÃO: sem altura e sem sombra. Mais comprido, o corpo cresce com a pegada; a grossura do giz segue o menor lado. Sem
 * material no painel. As outras versões moram em `versoes/contornoDeGizVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { BRANCO_FOSCO, ESCURO_NEUTRO } from './apoioDaPericia'
import { macio, preso } from './apoioDasCordas'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type MontarMovel } from './contexto'
import { capsula, elipse, type Forma, type Ponto } from './formas'
import { ruido } from './motor'

/** A pegada de partida (px): 1,7 x 1,1 casa. */
const PEGADA: Ponto = [1.7 * G, 1.1 * G]
const GIZ: Rgb = [0xea, 0xe6, 0xda]
/** A meia grossura do traço e a do halo de pó (px). */
const TRACO = 1.25
const HALO = 3.2
/** O piso esfregado em volta do risco: é ele que separa o giz de um piso claro. */
const PISO_ESFREGADO: Rgb = [0x5a, 0x52, 0x4a]
const ESFREGADO = 2.8
/** Quanto uma parte do corpo derrete na outra (px). */
const JUNTA = 2.4

/** Uma parte do corpo no tamanho de partida: a cápsula de um ponto ao outro, com o raio. */
export type Parte = readonly [ax: number, ay: number, bx: number, by: number, raio: number]
export interface Corpo {
  readonly cabeca: readonly [x: number, y: number]
  readonly partes: readonly Parte[]
}

/** De lado: um braço dobrado por cima da cabeça, o outro à frente, e as pernas abertas em passo. */
const DE_LADO: Corpo = {
  cabeca: [-34, -5],
  partes: [
    [-26, -4, -20, -3, 3.2],
    [-18, -2, 1, 2, 8.6],
    [2, 2, 6, 3, 8.2],
    [-17, -7, -21, -20, 3.4],
    [-21, -20, -35, -23.5, 2.9],
    [-15, 5, -9, 20, 3.4],
    [-9, 20, -23, 25, 2.9],
    [6, -1, 24, -12, 4.8],
    [24, -12, 40, -7, 3.8],
    [40, -7, 42.5, -11, 2.8],
    [7, 6, 22, 17, 4.8],
    [22, 17, 39, 20, 3.8],
    [39, 20, 42, 24.5, 2.8],
  ],
}

/** A união com a junta derretida: o pescoço e as virilhas de um corpo, e não de bolas encostadas. */
function soldar(a: Forma, b: Forma, k: number): Forma {
  return {
    b: [Math.min(a.b[0], b.b[0]), Math.min(a.b[1], b.b[1]), Math.max(a.b[2], b.b[2]), Math.max(a.b[3], b.b[3])],
    d(x, y) {
      const [p, q] = [a.d(x, y), b.d(x, y)]
      const h = Math.max(k - Math.abs(p - q), 0) / k
      return Math.min(p, q) - h * h * k * 0.25
    },
  }
}

export function montarGiz({ cabeca, partes }: Corpo, apagado = false): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    const [ex, ey] = [c.w / PEGADA[0], c.h / PEGADA[1]]
    const k = Math.min(ex, ey)
    const corpo = partes
      .map(([ax, ay, bx, by, r]) => capsula(ax * ex, ay * ey, bx * ex, by * ey, r * k))
      .reduce((soma, parte) => soldar(soma, parte, JUNTA * k), elipse(cabeca[0] * ex, cabeca[1] * ey, 7.4 * k, 6.4 * k))
    /** A beira da silhueta, `meia` px para cada lado. */
    const beira = (meia: number): Forma => ({ b: [corpo.b[0] - meia, corpo.b[1] - meia, corpo.b[2] + meia, corpo.b[3] + meia], d: (x, y) => Math.abs(corpo.d(x, y)) - meia })
    const gasto = (x: number, y: number): number => (apagado ? macio((ruido(x * 0.035 + 4.2, y * 0.035) + 0.34) * 2.2) : 1)
    cena.partes.push(
      c.peca(beira(ESFREGADO * k), liso(PISO_ESFREGADO), { tabua: 0, bisel: 0, contorno: 0, alfa: apagado ? 0.22 : 0.4, suave: 1.4, semente: 3 }),
      c.peca(beira(HALO * k), liso(GIZ), {
        tabua: 0, bisel: 0, contorno: 0, suave: 3, semente: 1,
        textura: (_u, _v, x, y, _p, s) => {
          s[5] = (apagado ? 0.3 : 0.15) * preso(0.7 + ruido(x * 0.25, y * 0.25) * 0.9, 0, 1)
        },
      }),
      c.peca(beira(TRACO * k), liso(GIZ), {
        tabua: 0, bisel: 0, contorno: 0, suave: 0.7, semente: 2,
        textura: (_u, _v, x, y, _p, s) => {
          // O grão do piso come o giz; e em dois ou três pedaços quem riscou levantou a mão.
          const grao = preso(0.86 + ruido(x * 0.9 + 3.1, y * 0.9) * 1.15, 0.12, 1)
          const mao = 0.3 + 0.7 * macio((ruido(x * 0.055 + 9.4, y * 0.055 + 2.7) + 0.4) * 3.4)
          s[5] = 0.96 * grao * mao * gasto(x, y)
          s[0] = BRANCO_FOSCO[0] + (GIZ[0] - BRANCO_FOSCO[0]) * grao
        },
      }),
    )
  }
}

export const montarContornoDeGiz = montarGiz(DE_LADO)
export const montarGizMeioApagado = montarGiz(DE_LADO, true)
