/**
 * FOLHAS AVULSAS (22/12/2026): de uma a cinco folhas pousadas, sem se encostar, para soltar no gramado, na trilha, no
 * piso da casa abandonada. Como lê a 25% de zoom: um ou mais pingos de cor viva.
 *
 * É o ponto de cor mais forte do mapa: duas ou três peças bastam numa cena. Cada folha é uma gota de ponta fina, dobrada
 * pela nervura; a larga tem o pé redondo e a estreita, em cunha, e com isso duas vizinhas não parecem carimbo uma da
 * outra. Com o talo grosso ela lia como girino, e com a beira gorda, como bala: daí o talo fino e as metades chapadas.
 * É rente ao chão: a sombra é pintada aqui, o programa não faz outra.
 */
import type { Rgb } from '../../texturas/ruido'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { corDaFolha, LENHO, porFolhaCaida, type CorDaFolha } from './_folhaCaida'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 0.8
const CASA = 56
const RAIO = (CASAS * CASA) / 2

const CORES = {
  amarelo: corDaFolha('#e6cb72', '#c99a48', '#a2733a'),
  laranja: corDaFolha('#dd8450', '#bd5d3a', '#93452f'),
  ocre: corDaFolha('#cea256', '#a87c42', '#835c36'),
  ferrugem: corDaFolha('#c27d4e', '#935334', '#6f3e2b'),
  oliva: corDaFolha('#8f9d50', '#66763a', '#4c5a31'),
  vinho: corDaFolha('#a35a55', '#7b3f42', '#5c3036'),
} as const satisfies Readonly<Record<string, CorDaFolha>>

/** Uma folha pousada: o meio dela em frações do raio, o rumo em graus e o comprimento, sem o talo, em casas. */
interface Pousada {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly tamanho: number
  readonly cor: keyof typeof CORES
  /** Largura sobre comprimento. */
  readonly gorda: number
  readonly curva: number
  readonly tomba: number
}

function pousada(x: number, y: number, rumo: number, tamanho: number, cor: keyof typeof CORES, gorda: number, curva: number, tomba: number): Pousada {
  return { x, y, rumo, tamanho, cor, gorda, curva, tomba }
}

/** Os oito arranjos, escritos um a um: com duas ou três folhas, o lugar e o corpo de cada uma são o desenho. */
const DESENHOS: readonly (readonly Pousada[])[] = [
  // Três, com a grande de um lado e as duas menores do outro.
  [pousada(-0.36, 0.1, -56, 0.23, 'laranja', 0.66, 0.14, 0.18), pousada(0.36, -0.42, 24, 0.2, 'amarelo', 0.46, -0.2, -0.1), pousada(0.4, 0.46, 160, 0.14, 'ferrugem', 0.7, 0.12, 0.1)],
  // Uma.
  [pousada(0.08, 0, 36, 0.25, 'amarelo', 0.62, 0.18, 0.2)],
  // Fileira solta de cinco.
  [pousada(-0.78, 0.22, 78, 0.15, 'ferrugem', 0.5, 0.18, 0.1), pousada(-0.34, -0.2, -34, 0.19, 'amarelo', 0.66, -0.12, 0.18), pousada(0.02, 0.32, 200, 0.13, 'oliva', 0.68, 0.1, -0.1), pousada(0.32, -0.16, -64, 0.2, 'laranja', 0.48, 0.2, 0.1), pousada(0.76, 0.16, 100, 0.14, 'ocre', 0.64, 0.1, 0.1)],
  // Duas quase encostadas.
  [pousada(-0.16, 0.16, 206, 0.22, 'ferrugem', 0.68, 0.12, 0.18), pousada(0.12, -0.1, 70, 0.19, 'ocre', 0.48, -0.22, -0.1)],
  // Três, de outro jeito: duas juntas e uma que rolou.
  [pousada(0.32, 0.26, 128, 0.22, 'vinho', 0.5, 0.2, 0.12), pousada(-0.14, -0.34, 10, 0.19, 'ocre', 0.7, 0.12, -0.18), pousada(-0.52, 0.4, 62, 0.14, 'laranja', 0.6, 0.14, 0.1)],
  // Uma, da outra cor e mais larga.
  [pousada(-0.06, 0, -128, 0.24, 'laranja', 0.7, -0.18, -0.22)],
  // Fileira de cinco, mais aberta numa ponta.
  [pousada(-0.78, -0.06, 152, 0.13, 'ocre', 0.66, 0.1, 0.1), pousada(-0.4, 0.26, 18, 0.19, 'laranja', 0.5, 0.2, 0.1), pousada(-0.06, -0.26, 254, 0.14, 'ferrugem', 0.64, 0.12, 0.1), pousada(0.32, 0.2, 128, 0.2, 'amarelo', 0.66, -0.12, -0.18), pousada(0.78, -0.22, -70, 0.15, 'vinho', 0.52, 0.18, 0.1)],
  // Duas, uma virada para cada lado.
  [pousada(0.32, 0.12, 58, 0.22, 'amarelo', 0.52, 0.2, 0.12), pousada(-0.3, -0.14, -40, 0.19, 'vinho', 0.7, 0.12, -0.18)],
]

const GRAU = Math.PI / 180

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = [0x5a, 0x40, 0x34]
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  DESENHOS[c.semente % DESENHOS.length].forEach((f, i) => {
    const comprimento = f.tamanho * CASA
    porFolhaCaida(
      c,
      cena,
      {
        feitio: 'gota',
        x: (f.x * co - f.y * si) * RAIO,
        y: (f.x * si + f.y * co) * RAIO,
        rumo: c.giro + f.rumo * GRAU,
        comprimento,
        largura: comprimento * f.gorda,
        curva: f.curva,
        tomba: f.tomba,
        semente: 1 + i,
      },
      CORES[f.cor],
    )
  })
}

export const carimbo = carimboPintado({ id: 'folha-avulsa', nome: 'Folhas avulsas', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })

export const paleta: readonly Rgb[] = [...Object.values(CORES).flatMap((x) => [x.claro, x.escuro, x.beira]), LENHO]
