/**
 * O CANTEIRO DO GUINDASTE (14/12/2026): o que as partes do guindaste de torre (`guindasteDeTorre.ts`) têm em comum. As
 * medidas são ditas em px do protótipo, num guindaste de 3 casas de altura de pegada, com a origem no meio dela, a lança
 * para a direita e a altura contada do chão; `girado` leva cada ponto para a tela.
 */
import { barraDeFerro, chapaRebitada, interno, somar, unitario, cruzar, type BarraDeFerro, type ChapaRebitada, type OpcoesDoFerro } from '../daTrelica/ferro'
import { barraNoAr, caboNoAr } from '../doCorpoEmPe/barras'
import type { Ponto3 } from '../doCorpoEmPe/corpo'
import type { TonsDoMetal } from '../doTubulao/chapa'
import type { MaterialDaPeca } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'

/** As alturas das partes (px do protótipo, do chão). */
export const ALTURAS = { prato: 130, deBaixo: 137, deCima: 155, ponta: 214 } as const

export interface CoresDoGuindaste {
  readonly longarina: TonsDoMetal
  readonly diagonal: TonsDoMetal
  readonly no: TonsDoMetal
  readonly cabo: TonsDoMetal
  readonly cobre: TonsDoMetal
  readonly cobreEscuro: TonsDoMetal
}

/** Onde cada parte fica ao longo da peça (px). */
export interface LugaresDoGuindaste {
  readonly comeco: number
  readonly torre: number
  readonly carrinho: number
  readonly fim: number
}

export interface Canteiro {
  readonly k: number
  readonly olhar: Olhar
  /** De que lado da lança vão a cabine e a carga: o que fica de frente para quem olha. */
  readonly lado: 1 | -1
  readonly girado: (q: Ponto3) => Ponto3
  readonly cores: CoresDoGuindaste
  readonly ferro: MaterialDaPeca
  readonly cobre: MaterialDaPeca
  readonly lugares: LugaresDoGuindaste
}

/** Uma barra do guindaste, dita no referencial da peça. */
export function barraDo(a: Canteiro, b: BarraDeFerro, tons: TonsDoMetal, o: Omit<OpcoesDoFerro, 'k'>): PecaNaVista {
  return barraDeFerro({ ...b, a: a.girado(b.a), b: a.girado(b.b), vira: a.girado(b.vira) }, a.olhar, tons, a.ferro, { k: a.k, ...o })
}

/** Uma chapa do guindaste (nenhuma peça, se ela está de costas). */
export function chapaDo(a: Canteiro, p: ChapaRebitada, tons: TonsDoMetal, o: Omit<OpcoesDoFerro, 'k'>, mat = a.ferro): PecaNaVista[] {
  const feita = chapaRebitada({ ...p, contorno: p.contorno.map(a.girado), vira: a.girado(p.vira), rebites: p.rebites.map(a.girado), furos: p.furos?.map(a.girado) }, a.olhar, tons, mat, { k: a.k, ...o })
  return feita === null ? [] : [feita]
}

/** Uma barra redonda ou um cabo esticado. */
export function varaDo(a: Canteiro, de: Ponto3, ate: Ponto3, raio: number, tons: TonsDoMetal, semente: number, claro = 0.6, afastada?: number): PecaNaVista {
  return barraNoAr(a.girado(de), a.girado(ate), raio, a.olhar, tons, a.ferro, { semente, claro, afastada, ferrugem: 0.4 })
}

export function cordaDo(a: Canteiro, pontos: readonly Ponto3[], raio: number, tons: TonsDoMetal, semente: number, claro = 0.6, afastada?: number): PecaNaVista {
  return caboNoAr(pontos.map(a.girado), raio, a.olhar, tons, a.ferro, { semente, claro, afastada, ferrugem: 0.3 })
}

/** Para onde olha a face de contorno `p`, para fora do `miolo` (comprimento 1). */
export function paraFora(p: readonly Ponto3[], miolo: Ponto3): Ponto3 {
  const n = unitario(cruzar(somar(p[1], p[0], -1), somar(p[2], p[0], -1)))
  return interno(n, somar(p[0], miolo, -1)) < 0 ? [-n[0], -n[1], -n[2]] : n
}

/** Um bloco de faces planas: a face de cima e as de lado, as de trás primeiro. */
export interface Bloco {
  readonly x: number
  readonly y: number
  readonly meiaX: number
  readonly meiaY: number
  readonly z0: number
  readonly z1: number
  /** Quanto ele está virado em volta do próprio meio (radianos). */
  readonly ang?: number
}

export interface FaceDoBloco {
  readonly qual: 'topo' | 'lado'
  readonly contorno: readonly Ponto3[]
  readonly vira: Ponto3
  /** O meio da face, os dois rumos dela e as meias medidas. */
  readonly meio: Ponto3
  readonly u: Ponto3
  readonly v: Ponto3
  readonly meiaU: number
  readonly meiaV: number
}

export function facesDoBloco(b: Bloco): FaceDoBloco[] {
  const [c, s] = [Math.cos(b.ang ?? 0), Math.sin(b.ang ?? 0)]
  const e1: Ponto3 = [c, s, 0]
  const e2: Ponto3 = [-s, c, 0]
  const pe: Ponto3 = [b.x, b.y, (b.z0 + b.z1) / 2]
  const face = (qual: 'topo' | 'lado', meio: Ponto3, u: Ponto3, v: Ponto3, meiaU: number, meiaV: number, vira: Ponto3): FaceDoBloco => ({
    qual,
    meio,
    u,
    v,
    meiaU,
    meiaV,
    vira,
    contorno: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => somar(somar(meio, u, i * meiaU), v, j * meiaV)),
  })
  const alto = (b.z1 - b.z0) / 2
  const lados = [
    { n: e1, longe: b.meiaX, meiaU: b.meiaY },
    { n: e2, longe: b.meiaY, meiaU: b.meiaX },
    { n: somar([0, 0, 0], e1, -1), longe: b.meiaX, meiaU: b.meiaY },
    { n: somar([0, 0, 0], e2, -1), longe: b.meiaY, meiaU: b.meiaX },
  ].map(({ n, longe, meiaU }) => face('lado', somar(pe, n, longe), cruzar(n, [0, 0, 1]), [0, 0, 1], meiaU, alto, n))
  return [...lados, face('topo', [b.x, b.y, b.z1], e1, somar([0, 0, 0], e2, -1), b.meiaX, b.meiaY, [0, 0, 1])]
}
