/**
 * LAJES SOLTAS DO PISO (22/12/2026): a laje arrancada e fora do lugar, vista de cima. Como lê a 25% de zoom: um quadrado
 * claro e torto, com um canto comido, ao lado de um quadrado escuro. Gasta qualquer piso de laje em poucos cliques.
 *
 * É RENTE: a sombra é pintada aqui e o programa não faz outra. Tem de ser assim por causa do VÃO, o buraco de onde a
 * laje saiu: pela silhueta, o programa jogaria a sombra de um buraco no piso.
 *
 * Os desenhos com vão são os de índice par: neles o giro é um quarto de volta inteiro, e o buraco cai alinhado com as
 * juntas do piso. O que está torto é só a laje.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { chapa, faceCaindo, tampo, type Face, type TonsDaPedra } from '../../texturas/meioTermo/moveis/pedraPartida'
import { sorteioDaPeca, VOLTA } from './_folha'
import { girar, GRAU, porCaco, porChapa, porTrinca } from './_entulho'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.45

interface Laje {
  readonly x: number
  readonly y: number
  readonly grau: number
  /** O contorno, px, com a laje de pé. */
  readonly pontos: readonly Ponto[]
  /** De onde cada trinca começa (na beira) até onde some. */
  readonly trincas?: readonly (readonly [Ponto, Ponto])[]
  /** Uma beira lascada por cima: o ponto por onde ela passa (px), para onde cai (graus) e quanto. */
  readonly lascas?: readonly (readonly [number, number, number, number])[]
}

interface Desenho {
  /** O buraco de onde a laje saiu: centro e lados (px). */
  readonly vao?: readonly [number, number, number, number]
  /** A primeira fica embaixo. */
  readonly lajes: readonly Laje[]
  /** Cacos: x, y e raio (px). */
  readonly cacos: readonly (readonly [number, number, number])[]
}

const DESENHOS: readonly Desenho[] = [
  // A laje arrancada, torta, meio por cima do vão.
  {
    vao: [-12, 8, 43, 41],
    lajes: [{ x: 9, y: -7, grau: 24, pontos: [[-21, -20], [21, -20], [21, 4], [15, 8], [13, 14], [6, 16], [4, 20], [-21, 20]], trincas: [[[-21, 4], [4, 1]]], lascas: [[14, 9, 45, 0.5]] }],
    cacos: [[-24, 18, 3.6], [-15, 23, 2.4], [-20, 8, 1.8], [29, 16, 3], [32, 9, 1.8]],
  },
  // Uma laje torta de canto comido e as três lascas que saíram dela.
  {
    lajes: [
      { x: 25, y: 19, grau: 30, pontos: [[-7, -5], [5, -7], [8, 1], [2, 7], [-6, 5]] },
      { x: -4, y: -4, grau: 11, pontos: [[-24, -23], [24, -23], [24, 1], [18, 5], [17, 12], [9, 14], [7, 23], [-24, 23]], trincas: [[[-3, -23], [1, 4]]], lascas: [[15, 10, 48, 0.55]] },
    ],
    cacos: [[30, 7, 3.4], [12, 28, 3], [34, 14, 1.7], [18, 31, 1.6]],
  },
  // Partida em quatro, ainda quase no lugar.
  {
    lajes: [
      { x: -15, y: -14, grau: -4, pontos: [[-13, -13], [11, -13], [13, -5], [10, 3], [13, 11], [3, 13], [-5, 10], [-13, 12]] },
      { x: 14, y: -13, grau: 5, pontos: [[-11, -13], [14, -13], [14, 9], [6, 12], [-2, 9], [-10, 12], [-13, 3], [-10, -5]] },
      { x: -13, y: 15, grau: 3, pontos: [[-14, -11], [-6, -13], [2, -10], [10, -12], [12, -3], [9, 5], [12, 13], [-14, 13]], trincas: [[[-14, 3], [-1, 9]]] },
      { x: 16, y: 16, grau: 11, pontos: [[-10, -13], [-2, -9], [7, -12], [14, -9], [14, 6], [7, 8], [5, 14], [-12, 14], [-9, 5], [-13, -4]] },
    ],
    cacos: [[1, 1, 2.4], [30, 27, 2.6], [-1, -5, 1.4], [33, 20, 1.5]],
  },
  // Pilha de três lascas chatas.
  {
    lajes: [
      { x: 8, y: 9, grau: 20, pontos: [[-19, -12], [2, -17], [19, -9], [17, 9], [3, 15], [-15, 11]] },
      { x: -8, y: 2, grau: -12, pontos: [[-17, -10], [-2, -16], [17, -11], [15, 7], [4, 14], [-14, 12]], lascas: [[8, 8, 60, 0.5]] },
      { x: 3, y: -9, grau: 8, pontos: [[-14, -8], [1, -12], [15, -7], [12, 5], [2, 11], [-12, 8]] },
    ],
    cacos: [[-26, 17, 3], [30, -9, 2.6], [-20, 23, 1.8], [27, -16, 1.6]],
  },
  // O vão aberto, com os restos dentro.
  {
    vao: [0, 0, 47, 45],
    lajes: [
      { x: 27, y: -17, grau: 40, pontos: [[-11, -8], [6, -10], [12, -1], [6, 9], [-9, 7]] },
      { x: -10, y: 9, grau: -16, pontos: [[-9, -7], [7, -9], [11, 2], [3, 8], [-10, 6]] },
    ],
    cacos: [[10, 11, 4], [4, -9, 3], [14, 3, 2.2], [-13, -11, 2.4], [-2, 17, 1.7], [18, -6, 1.6], [-28, 26, 2.6], [-33, 18, 1.6]],
  },
  // Rachada ao meio, com a metade menor escorregada.
  {
    lajes: [
      { x: 17, y: 9, grau: 27, pontos: [[-11, -17], [13, -17], [13, 17], [-7, 17], [-10, 9], [-5, 2], [-10, -7]], lascas: [[8, 12, 45, 0.5]] },
      { x: -12, y: -5, grau: -9, pontos: [[-17, -21], [14, -21], [15, -11], [20, -4], [14, 4], [16, 12], [13, 20], [-17, 20]], trincas: [[[-17, -7], [6, -4]]] },
    ],
    cacos: [[2, 24, 3.2], [9, -24, 2.6], [-3, 30, 1.7], [31, -14, 1.8]],
  },
  // Rastro de cinco cacos chatos, do maior ao menor.
  {
    lajes: [
      { x: -22, y: -9, grau: 14, pontos: [[-13, -10], [4, -13], [13, -3], [8, 10], [-10, 9]] },
      { x: 1, y: 3, grau: -25, pontos: [[-10, -8], [5, -9], [11, 0], [3, 9], [-9, 6]] },
      { x: 14, y: -15, grau: 40, pontos: [[-7, -6], [5, -7], [8, 2], [-1, 7], [-7, 4]] },
      { x: 25, y: 9, grau: 8, pontos: [[-7, -5], [4, -6], [7, 2], [0, 6], [-6, 4]] },
      { x: -10, y: 21, grau: -8, pontos: [[-6, -4], [4, -5], [6, 2], [-2, 5]] },
    ],
    cacos: [[32, -4, 2.6], [12, 21, 2.2], [-27, 13, 1.9], [26, 23, 1.6]],
  },
  // Duas soltas, uma montada na outra.
  {
    lajes: [
      { x: -11, y: 9, grau: -14, pontos: [[-17, -16], [17, -16], [17, 16], [-9, 16], [-11, 11], [-17, 9]], lascas: [[-12, 11, 135, 0.5]] },
      { x: 11, y: -8, grau: 31, pontos: [[-16, -16], [6, -16], [9, -11], [16, -9], [16, 16], [-16, 16]], trincas: [[[2, 16], [-2, -3]]] },
    ],
    cacos: [[-31, -10, 3], [22, 22, 2.8], [-26, -18, 1.8], [28, 17, 1.6]],
  },
]

/** O fundo do vão: a massa cinza-parda em que a laje assentava, com a marca dela e grãos soltos. */
function texturaDoVao(claro: Rgb, escuro: Rgb): Textura {
  return (_u, _v, x, y, p, s) => {
    const nuvem = ruido(x * 0.09 + p.su, y * 0.09 + p.sv)
    const torrao = ruido(x * 0.34 + p.sv, y * 0.34 + p.su)
    const grao = ruido(x * 0.95 + p.su, y * 0.95 + p.sv)
    const k = Math.max(0, Math.min(1, 0.5 + nuvem * 0.8 + torrao * 0.5))
    for (let i = 0; i < 3; i += 1) s[i] = escuro[i] + (claro[i] - escuro[i]) * k
    s[3] += grao > 0.27 ? 0.16 : grao < -0.32 ? -0.14 : grao * 0.1
  }
}

function porVao(c: ContextoDoCarimbo, cena: Cena, [vx, vy, w, h]: readonly [number, number, number, number], tons: TonsDaPedra, fundo: readonly [Rgb, Rgb]): void {
  const quinas: readonly (readonly [number, number])[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  const forma = chapa(quinas.map(([sx, sy]) => girar(c.giro, vx + (sx * w) / 2, vy + (sy * h) / 2)), 1.6, 1.3, 40 + c.semente)
  // A beira do piso em volta: embaixo à direita ela pega luz, em cima à esquerda ela só escurece o buraco.
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tons[2] }, { dx: 0.75, dy: 0.85, bisel: 0, contorno: 0, alfa: 0.62, suave: 0.7, semente: 30 }))
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: fundo[0] }, { bisel: 0, contorno: 0.16, recesso: { k: 2.8, forca: 0.36 }, semente: 31, textura: texturaDoVao(fundo[0], fundo[1]) }))
}

function lajes(id: string, nome: string, tons: TonsDaPedra, fundo: readonly [Rgb, Rgb], piso: Rgb): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = piso
    const sorte = sorteioDaPeca(c.semente, 4600)
    const desenho = DESENHOS[c.semente % DESENHOS.length]
    if (desenho.vao !== undefined) porVao(c, cena, desenho.vao, tons, fundo)
    desenho.cacos.forEach(([cx, cy, raio], k) => {
      const [x, y] = girar(c.giro, cx, cy)
      porCaco(c, cena, { x, y, raio, rumo: c.giro + sorte(k, 21) * VOLTA, comprido: 0.3 * sorte(k, 22), numero: 80 + k }, tons, sorte, { z: 0.8 + raio * 0.35 })
    })
    desenho.lajes.forEach((l, i) => {
      const rumo = c.giro + l.grau * GRAU
      const [x, y] = girar(c.giro, l.x, l.y)
      const noMapa = ([px, py]: Ponto): Ponto => {
        const [gx, gy] = girar(rumo, px, py)
        return [x + gx, y + gy]
      }
      const forma = chapa(l.pontos.map(noMapa), 1.1, 0.9, c.semente * 9 + i)
      const pende = (k: number) => (sorte(i * 3 + k, 2) - 0.5) * 0.12
      const faces: Face[] = [tampo(0, pende(1), pende(2))]
      for (const [lx, ly, cai, queda] of l.lascas ?? []) {
        const [gx, gy] = girar(rumo, lx, ly)
        faces.push(faceCaindo(gx, gy, 0, rumo + cai * GRAU, queda))
      }
      porChapa(c, cena, forma, x, y, faces, tons, { grossura: 1.45, z: 3.2, bisel: 1.3, contorno: 0.12, tom: 0.96 + 0.08 * sorte(i, 5), semente: 50 + i * 4, projeta: { dist: 2.4, forca: 0.36, suave: 1.4 } })
      l.trincas?.forEach(([de, ate], k) => porTrinca(c, cena, noMapa(de), noMapa(ate), tons, sorte, i * 3 + k))
    })
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

const tons = (sombra: string, meio: string, luz: string): TonsDaPedra => [rgb(sombra), rgb(meio), rgb(luz)]

const CINZA = tons('#767167', '#9a9589', '#bebaae')
const ARENITO = tons('#847258', '#aa9676', '#cebe9e')

export const carimbo = lajes('lajes-soltas', 'Lajes soltas do piso', CINZA, [rgb('#8f8676'), rgb('#6d6558')], [0x45, 0x43, 0x40])
/** As mesmas lajes em arenito, para o piso de pedra clara e o templo do deserto. */
export const areia = lajes('lajes-soltas-areia', 'Lajes soltas de arenito', ARENITO, [rgb('#96805f'), rgb('#735f45')], [0x5c, 0x4e, 0x3a])

export const paleta: readonly Rgb[] = [...CINZA, ...ARENITO]
