/**
 * PEDRA SOLTA MÉDIA (22/12/2026): uma pedra só, vista de cima, a que mais se espalha pelo mapa. Como lê a 25% de zoom:
 * um caroço claro em cima, com duas ou três facetas escuras embaixo à direita.
 *
 * Oito pedras feitas à mão (ovo, hexágono, laje de sentar, bloco de quina viva, feijão, duas encostadas, com lascas em
 * volta e a rachada), todas de uma casa: girar troca a pedra. A sombra jogada no chão é do programa; aqui só o contato.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, type Cena, type MaterialDaPeca } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca } from './_folha'
import { formaDaRocha, texturaDaRocha, type LadoDaRocha, type Rocha, type TonsDaRocha } from './_rocha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.1

/** Um lado escrito à mão: o rumo (graus; 0 = direita, 90 = embaixo), a beira (px) e a queda. */
type Lado = readonly [number, number, number]

interface Pedra {
  readonly x: number
  readonly y: number
  readonly lados: readonly Lado[]
  readonly lascas: readonly Lado[]
  readonly alto: number
  readonly pende: readonly [number, number]
  /** A rachadura, em px a partir do meio da pedra. */
  readonly trinca: readonly Ponto[]
}

/** Cada desenho: a pedra e, em dois deles, as menores em volta. A primeira da lista fica embaixo. */
const DESENHOS: readonly (readonly Pedra[])[] = [
  // Ovo: oito lados parecidos, encosta larga embaixo à direita.
  [{ x: 0, y: 0, alto: 11, pende: [0.03, 0.02], lados: [[8, 25, 1.1], [52, 20, 1], [96, 18, 1.2], [140, 20, 1.6], [186, 25, 2.2], [228, 20, 2.4], [272, 17.5, 2], [318, 20.5, 1.5]], lascas: [[74, 14, 0.7]], trinca: [[-11, -4], [-6, -3], [-3, 1], [4, 2]] }],
  // Hexágono gasto.
  [{ x: 0, y: 0, alto: 12, pende: [-0.02, 0.05], lados: [[24, 24, 1.1], [82, 18.5, 1.1], [146, 23, 1.5], [204, 24, 2.4], [262, 18.5, 2.2], [326, 23, 1.6]], lascas: [[52, 19, 0.8], [115, 18, 0.9]], trinca: [] }],
  // Laje de sentar: baixa e larga, tampo grande.
  [{ x: 0, y: 0, alto: 6.5, pende: [0.02, 0.03], lados: [[2, 27, 1.2], [58, 21, 1.1], [92, 18, 1.2], [150, 24, 1.7], [184, 26, 2.2], [240, 20.5, 2.4], [274, 17.5, 2.2], [330, 24, 1.6]], lascas: [[34, 22, 0.6]], trinca: [[-18, 3], [-10, 1], [-5, 4], [4, 2], [9, 6]] }],
  // Bloco de quina viva: quatro lados e uma quina lascada.
  [{ x: 0, y: 0, alto: 12, pende: [0.04, -0.02], lados: [[14, 23, 1.3], [98, 17, 1.2], [192, 23.5, 2.4], [280, 17.5, 2.2], [322, 22, 1.1]], lascas: [[56, 17.5, 0.9]], trinca: [] }],
  // Feijão: comprido, com uma cinta de encosta de um lado só.
  [{ x: 0, y: 0, alto: 10, pende: [0.01, 0.06], lados: [[0, 28, 1.3], [48, 21, 1], [88, 15.5, 1], [128, 19, 1.3], [180, 27, 2], [226, 20, 2.4], [268, 14.5, 2.2], [312, 20, 1.8]], lascas: [[108, 13, 0.6]], trinca: [[15, -5], [10, -2], [8, 3]] }],
  // Com uma menor encostada.
  [
    { x: 18, y: 10, alto: 6, pende: [0, 0], lados: [[10, 10.5, 1.1], [70, 8.5, 1], [130, 9, 1.3], [200, 10, 2], [262, 8, 2], [320, 9.5, 1.5]], lascas: [], trinca: [] },
    { x: -5, y: -3, alto: 11, pende: [0.02, 0.03], lados: [[6, 21, 1.2], [60, 18, 1.1], [104, 17, 1.2], [158, 21, 1.8], [208, 21.5, 2.4], [262, 17, 2.2], [316, 19, 1.6]], lascas: [[82, 13.5, 0.8]], trinca: [] },
  ],
  // Com lascas soltas em meia-lua, do lado da sombra.
  [
    { x: 22, y: 5, alto: 3, pende: [0, 0], lados: [[20, 5, 1.2], [110, 4, 1.2], [215, 5, 2], [300, 4, 2]], lascas: [], trinca: [] },
    { x: 15, y: 17, alto: 3.4, pende: [0, 0], lados: [[0, 6, 1.2], [80, 4.4, 1.2], [170, 5.6, 2], [250, 4.4, 2]], lascas: [], trinca: [] },
    { x: 1, y: 21, alto: 2.6, pende: [0, 0], lados: [[40, 4.4, 1.2], [150, 4, 1.4], [265, 4.2, 2]], lascas: [], trinca: [] },
    { x: -5, y: -4, alto: 12, pende: [0.03, 0.02], lados: [[18, 19, 1.1], [72, 17, 1], [126, 18, 1.4], [184, 21, 2.2], [236, 18.5, 2.4], [296, 17.5, 1.9]], lascas: [[46, 14.5, 0.8]], trinca: [[-4, -12], [-2, -6], [-6, -2], [-3, 4]] },
  ],
  // Rachada: larga, com a trinca atravessando.
  [{ x: 0, y: 0, alto: 9.5, pende: [-0.03, 0.04], lados: [[16, 25, 1.1], [64, 20.5, 1], [112, 19, 1.3], [164, 25, 1.8], [214, 23, 2.4], [264, 18, 2.2], [312, 22, 1.7]], lascas: [[88, 15, 0.7], [348, 21, 0.9]], trinca: [[-15, -9], [-9, -5], [-6, 1], [1, 2], [5, 8], [12, 9]] }],
]

const GRAU = Math.PI / 180

function girar(giro: number, [x, y]: Ponto): Ponto {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [x * co - y * si, x * si + y * co]
}

function pedra(id: string, nome: string, tons: TonsDaRocha): CarimboPintado {
  const material: MaterialDaPeca = { classe: 'pedra', pedra: 'granito', rgb: tons[1] }
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = [0x45, 0x43, 0x40]
    const sorte = sorteioDaPeca(c.semente, 6400)
    // Um nada mais clara ou mais escura de uma para outra: o punhado não sai carimbado.
    const tom = 0.96 + 0.08 * sorte(0, 1)
    DESENHOS[c.semente % DESENHOS.length].forEach((desenho, k) => {
      const lado = ([rumo, beira, queda]: Lado): LadoDaRocha => {
        const r = rumo * GRAU + c.giro
        // A encosta que o giro leva para a luz encurta e a que leva para a sombra alarga: o tampo olha para a luz.
        const paraALuz = Math.cos(r) * -0.79 + Math.sin(r) * -0.61
        return { rumo: r, beira, queda: queda * 0.45 + (1.55 + 0.75 * paraALuz) * 0.55 }
      }
      const [x, y] = girar(c.giro, [desenho.x, desenho.y])
      const rocha: Rocha = { x, y, lados: desenho.lados.map(lado), lascas: desenho.lascas.map(lado), alto: desenho.alto, pende: desenho.pende, beiraGasta: Math.min(1.8, desenho.alto * 0.16) }
      const forma = formaDaRocha(rocha)
      cena.sombras.push(contato(forma, 0.24))
      cena.partes.push(c.peca(forma, material, { bisel: 1.4, contorno: 0.18, tom, semente: 1 + k * 7, textura: texturaDaRocha(rocha, tons), projeta: { dist: 2.4, forca: 0.3, suave: 1.6 } }))
      if (desenho.trinca.length < 2) return
      const trinca = desenho.trinca.map((p): Ponto => {
        const [tx, ty] = girar(c.giro, p)
        return [x + tx, y + ty]
      })
      // A trinca: o risco fundo e, do lado de baixo dele, a beira que pega luz.
      cena.partes.push(c.peca(cadeia(trinca.map(([tx, ty]): Ponto => [tx + 0.55, ty + 0.5]), 0.42), { classe: 'liso', rgb: tons[2] }, { bisel: 0, contorno: 0, alfa: 0.42, suave: 0.8, semente: 90 + k }))
      cena.partes.push(c.peca(cadeia(trinca, 0.4), { classe: 'liso', rgb: tons[0] }, { bisel: 0, contorno: 0, tom: 0.84, alfa: 0.7, suave: 0.6, semente: 95 + k }))
    })
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0.4, sombra: 'deitada', montar })
}

const GRANITO: TonsDaRocha = [rgb('#6e6a62'), rgb('#9a968b'), rgb('#bfbcaf')]
const ARENITO: TonsDaRocha = [rgb('#7c6449'), rgb('#ab9068'), rgb('#c8b187')]
const ARDOSIA: TonsDaRocha = [rgb('#4a5357'), rgb('#6b767a'), rgb('#97a2a4')]
const TERRA: TonsDaRocha = [rgb('#5c4a3a'), rgb('#8a7056'), rgb('#b59a78')]

export const carimbo = pedra('pedra-media', 'Pedra solta média', GRANITO)
/** A mesma pedra em arenito, para praia, deserto e trilha de terra clara. */
export const areia = pedra('pedra-media-areia', 'Pedra solta de arenito', ARENITO)
export const ardosia = pedra('pedra-media-ardosia', 'Pedra solta de ardósia', ARDOSIA)
export const terra = pedra('pedra-media-terra', 'Pedra solta de terra', TERRA)

export const paleta: readonly Rgb[] = [...GRANITO, ...ARENITO, ...ARDOSIA, ...TERRA]
