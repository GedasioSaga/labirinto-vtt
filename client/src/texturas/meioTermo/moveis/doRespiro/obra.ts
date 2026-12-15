/**
 * O QUE AS TRÊS VERSÕES DO RESPIRO DIVIDEM (14/12/2026): a obra (o tamanho, as cores, como um ponto do respiro vai para
 * a tela), os atalhos para as chapas e as barras de `daTrelica/ferro.ts`, a sombra no chão e os parafusos
 * vermelho-ferrugem.
 */
import type { Rgb } from '../../../ruido'
import { AZINHAVRE, barraDeFerro, chapaRebitada, unitario, type BarraDeFerro, type ChapaRebitada, type OpcoesDoFerro } from '../daTrelica/ferro'
import { barraNoAr, type OpcoesDaBarra } from '../doCorpoEmPe/barras'
import { quina } from '../doCorpoEmPe/chapaEmPe'
import { noOlhar, type Ponto3 } from '../doCorpoEmPe/corpo'
import { assentar, degrau, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { cabecaSextavada } from '../doTubulao/flange'
import type { Forma } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type MaterialDaPeca, type Sombra } from '../motor'
import { LUZ, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'

/** Um dos dois metais do respiro. */
export interface Metal {
  readonly mat: MaterialDaPeca
  readonly tons: TonsDoMetal
}

export interface Obra {
  /** A grossura dos detalhes: cresce menos que o respiro. Num respiro de três casas o parafuso não tem o triplo do tamanho. */
  readonly d: number
  readonly olhar: Olhar
  readonly semente: number
  /** Leva um ponto do respiro (x para a direita, y para baixo, z do chão) para o quarto de volta em que ele está. */
  readonly girado: (p: Ponto3) => Ponto3
  readonly moldura: Metal
  readonly grade: Metal
}

/** O escuro de dentro: o mais escuro que o motor guarda sem trocar a cor. */
export const ESCURO: Rgb = [0x44, 0x3a, 0x47]

/** O vermelho-ferrugem dos parafusos: sempre este, seja qual for o metal do resto. */
const TONS_DO_PARAFUSO: TonsDoMetal = {
  sombra: [0x56, 0x32, 0x38],
  meio: [0x70, 0x40, 0x43],
  luz: [0x90, 0x57, 0x53],
  faixa: [0xb4, 0x80, 0x74],
}

export function barraDa(o: Obra, metal: Metal, p: BarraDeFerro, opcoes: Omit<OpcoesDoFerro, 'k'>): PecaNaVista {
  return barraDeFerro({ ...p, a: o.girado(p.a), b: o.girado(p.b), vira: unitario(o.girado(p.vira)) }, o.olhar, metal.tons, metal.mat, { k: o.d, ...opcoes })
}

/** Uma barra redonda: é o brilho no meio dela que diz que é metal. */
export function varaoDa(o: Obra, metal: Metal, a: Ponto3, b: Ponto3, raio: number, opcoes: OpcoesDaBarra): PecaNaVista {
  return barraNoAr(o.girado(a), o.girado(b), raio, o.olhar, metal.tons, metal.mat, opcoes)
}

/** A mesma peça com manchas de azinhavre: sem elas o cobre velho passa por madeira. */
export function comAzinhavre(p: PecaNaVista, d: number, quanto: number): PecaNaVista {
  const daPele = p.o.textura
  return {
    ...p,
    o: {
      ...p.o,
      textura: (u, v, X, Y, peca, s, escala) => {
        daPele?.(u, v, X, Y, peca, s, escala)
        puxar(s, AZINHAVRE, quanto * degrau(-0.04, 0.28, ruido((X * 0.15) / d + peca.sv, (Y * 0.15) / d + 5)))
        assentar(s)
      },
    },
  }
}

/** Uma chapa; se ela está de costas para quem olha, a lista sai vazia. */
export function chapaDa(o: Obra, metal: Metal, p: ChapaRebitada, opcoes: Omit<OpcoesDoFerro, 'k'>): PecaNaVista[] {
  const feita = chapaRebitada({ ...p, contorno: p.contorno.map(o.girado), rebites: p.rebites.map(o.girado), vira: unitario(o.girado(p.vira)) }, o.olhar, metal.tons, metal.mat, { k: o.d, ...opcoes })
  return feita === null ? [] : [feita]
}

/** Um parafuso sextavado, com a quina gasta e o miolo afundado. */
export function parafusoDa(o: Obra, em: Ponto3, raio: number, semente: number): PecaNaVista {
  const [x, y] = noOlhar(o.girado(em), o.olhar)
  const { d } = o
  const forma = cabecaSextavada(x, y, raio, semente * 1.7)
  const passo = 0.6 * d
  return {
    forma,
    mat: o.moldura.mat,
    o: {
      bisel: 0,
      contorno: 0.42,
      metal: 0,
      semente,
      projeta: { dist: 1.3 * d, forca: 0.4, suave: 0.8 * d },
      textura: (_u, _v, X, Y, peca, s) => {
        const dentro = -forma.d(X, Y)
        const encosta = (forma.d(X - passo * 0.79, Y - passo * 0.61) + dentro) / passo
        const doMeio = Math.hypot(X - x, Y - y)
        const grao = ruido((X * 0.3) / d + peca.su, (Y * 0.3) / d + peca.sv)
        const noMiolo = ((X - x) * LUZ[0] + (Y - y) * LUZ[1]) / Math.max(0.1, doMeio)
        const direta = 0.4 + grao * 0.3 + 0.8 * encosta * quina(dentro - 0.5 * d, 0.9 * d) - 0.5 * noMiolo * quina(doMeio - 0.42 * raio, 0.5 * d)
        pintarTom(TONS_DO_PARAFUSO, direta, s)
        puxar(s, TONS_DO_PARAFUSO.faixa, 0.5 * quina(dentro - 0.7 * d, 0.6 * d) * degrau(0.2, 0.8, encosta))
        assentar(s)
      },
    },
  }
}

/** A sombra no chão de uma coisa baixa: a forma dela arrastada até onde a sombra do alto cai. */
export function sombraRasa(arrastada: (anda: readonly [number, number]) => Forma, alto: number, d: number): Sombra {
  return { forma: arrastada([SOMBRA_X * alto, SOMBRA_Y * alto]), z: 0, forca: 0.5, suave: 1.8 * d }
}
