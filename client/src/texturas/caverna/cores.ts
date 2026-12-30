/**
 * AS CORES das seis rochas. Contidas (pastel, nunca neon) e sem preto puro: o escuro de cada uma é o tom fundo da própria
 * pedra. O ladrilho é o do programa; dele entra só a variação de luz.
 */
import type { AparenciaDaCaverna, RochaDaCaverna } from '../../types/mapa/caverna'

export type Rgb = readonly [number, number, number]

export interface TintaDaRocha {
  readonly topo: Rgb
  readonly face: Rgb
  readonly funda: Rgb
  readonly chao: Rgb
  readonly chao2: Rgb
  readonly pedra: Rgb
  /** O chão gasto dos níveis altos, e as pontes de pedra. */
  readonly laje: Rgb
  /** O fundo do abismo. */
  readonly breu: Rgb
  readonly ladrilho: string
  readonly ladrilhoDaLaje: string
  readonly contraste: number
}

export const ROCHAS: Readonly<Record<RochaDaCaverna, TintaDaRocha>> = {
  cinza: { topo: [62, 66, 80], face: [136, 137, 143], funda: [30, 31, 40], chao: [104, 92, 82], chao2: [86, 79, 75], pedra: [150, 152, 157], laje: [130, 126, 122], breu: [5, 5, 8], ladrilho: 'caverna-lisa', ladrilhoDaLaje: 'pedra-vulcanica', contraste: 1.5 },
  parda: { topo: [76, 63, 54], face: [156, 131, 107], funda: [40, 30, 26], chao: [124, 104, 82], chao2: [102, 86, 70], pedra: [166, 146, 122], laje: [156, 136, 111], breu: [7, 5, 4], ladrilho: 'caverna-de-lascas-cinza', ladrilhoDaLaje: 'caverna-lisa', contraste: 1.1 },
  vulcanica: { topo: [50, 43, 49], face: [108, 95, 101], funda: [23, 17, 21], chao: [92, 74, 71], chao2: [74, 61, 62], pedra: [112, 98, 100], laje: [116, 98, 99], breu: [7, 4, 5], ladrilho: 'pedra-vulcanica', ladrilhoDaLaje: 'pedra-vulcanica', contraste: 1.5 },
  gelo: { topo: [104, 128, 152], face: [186, 206, 220], funda: [50, 76, 106], chao: [146, 166, 182], chao2: [122, 146, 168], pedra: [194, 211, 222], laje: [184, 202, 212], breu: [6, 12, 22], ladrilho: 'gelo', ladrilhoDaLaje: 'gelo', contraste: 1.0 },
  arenito: { topo: [128, 94, 66], face: [204, 162, 116], funda: [76, 49, 36], chao: [170, 139, 103], chao2: [146, 117, 87], pedra: [204, 170, 128], laje: [200, 168, 127], breu: [12, 7, 5], ladrilho: 'caverna-lisa', ladrilhoDaLaje: 'pedra-vulcanica', contraste: 1.2 },
  cristal: { topo: [58, 55, 84], face: [122, 118, 158], funda: [28, 25, 48], chao: [92, 87, 112], chao2: [76, 73, 98], pedra: [136, 134, 172], laje: [122, 118, 146], breu: [5, 4, 11], ladrilho: 'caverna-lisa', ladrilhoDaLaje: 'pedra-vulcanica', contraste: 1.4 },
}

const luzDe = ([r, g, b]: Rgb): number => r * 0.3 + g * 0.59 + b * 0.11
export const lerCor = (cor: string): Rgb => [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16)) as unknown as Rgb // três pedaços de `#rrggbb`: o leitor do mapa e o seletor de cor só deixam passar esse formato

/** Um tom com a cor nova e a mesma diferença de luz que ele tinha para o tom de base: o volume da pedra continua. */
export const tingir = (tom: Rgb, base: Rgb, nova: Rgb): Rgb => {
  const quanto = luzDe(tom) / luzDe(base)
  return [Math.min(236, nova[0] * quanto), Math.min(236, nova[1] * quanto), Math.min(236, nova[2] * quanto)]
}

/** A cor lisa de cada código da malha, do abismo à rocha: o que se vê antes da pintura, e a miniatura. */
export const coresPorCodigo = ({ breu, chao, laje, topo }: TintaDaRocha): readonly Rgb[] => [breu, [chao[0] * 0.66, chao[1] * 0.66, chao[2] * 0.66], chao, laje, [Math.min(236, laje[0] * 1.1), Math.min(236, laje[1] * 1.1), Math.min(236, laje[2] * 1.1)], topo]

export function tintaDaCaverna({ rocha, corDaPedra, corDoChao }: AparenciaDaCaverna): TintaDaRocha {
  const pronta = ROCHAS[rocha]
  const pedra = corDaPedra === undefined ? null : lerCor(corDaPedra)
  const chao = corDoChao === undefined ? null : lerCor(corDoChao)
  return {
    ...pronta,
    ...(pedra === null ? {} : { topo: tingir(pronta.topo, pronta.face, pedra), face: pedra, funda: tingir(pronta.funda, pronta.face, pedra), pedra: tingir(pronta.pedra, pronta.face, pedra) }),
    ...(chao === null ? {} : { chao, chao2: tingir(pronta.chao2, pronta.chao, chao), laje: tingir(pronta.laje, pronta.chao, chao) }),
  }
}
