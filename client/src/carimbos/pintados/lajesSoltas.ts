/**
 * LAJES SOLTAS DO PISO (22/12/2026; refeitas no mesmo dia, depois do conselho): a laje fora do lugar, vista de cima. Como
 * lê a 25% de zoom: um quadrado claro e torto, com um canto comido. Gasta qualquer piso de laje em poucos cliques.
 *
 * São duas peças. As LAJES SOLTAS são só laje e caco, e servem em qualquer chão. A LAJE ARRANCADA traz o VÃO, o buraco de
 * onde ela saiu, e só faz sentido em piso de laje; antes ele vinha em dois dos desenhos soltos, o giro era sorteado no
 * clique, e na grama ou na neve lia como um quadrado de terra colado.
 *
 * O vão fica sempre deitado na grade do mapa, porque o piso não gira: o que está torto é a laje. Ele tem a medida da lajota do
 * programa, 1 por 0,5 casa, para o mestre encostá-lo nas juntas. Quatro coisas dizem que ali falta uma laje, e não que
 * alguém pôs um quadrado: a borda lascada, o canto quebrado, a massa que ficou grudada junto da beira e o farelo de terra
 * que passou por cima dela.
 *
 * As duas são RENTES: a sombra é pintada aqui e o programa não faz outra. Pela silhueta, ele jogaria a sombra de um buraco
 * no piso.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { poligono, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { desvioDaProjecao, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { chapa, faceCaindo, tampo, type Face, type TonsDaPedra } from '../../texturas/meioTermo/moveis/pedraPartida'
import { emGrade, graoEm, paraFora, salto, vai, type Grade } from './_chaoSujo'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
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
  /** A primeira fica embaixo. */
  readonly lajes: readonly Laje[]
  /** Cacos: x, y e raio (px). */
  readonly cacos: readonly (readonly [number, number, number])[]
}

const DESENHOS: readonly Desenho[] = [
  // Uma lajota comprida que perdeu a ponta, e a ponta ao lado.
  {
    lajes: [
      { x: 21, y: 18, grau: 64, pontos: [[-10, -6], [4, -9], [11, -1], [5, 8], [-8, 7]] },
      { x: -5, y: -6, grau: 24, pontos: [[-27, -16], [27, -16], [27, -2], [20, 1], [18, 9], [10, 10], [7, 16], [-27, 16]], trincas: [[[-9, -16], [-3, 4]]], lascas: [[18, 6, 42, 0.5]] },
    ],
    cacos: [[31, 3, 3.2], [7, 26, 3], [-24, 19, 2.2], [32, 12, 1.7], [15, 32, 1.6]],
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
  // Caiu de chapa e abriu em três, com o meio em cacos.
  {
    lajes: [
      { x: -16, y: -10, grau: -14, pontos: [[-14, -15], [13, -16], [10, -5], [14, 3], [3, 14], [-6, 10], [-14, 13]] },
      { x: 16, y: -14, grau: 17, pontos: [[-9, -13], [13, -13], [13, 14], [5, 11], [-2, 15], [-11, 4], [-7, -3]], lascas: [[8, 9, 50, 0.5]] },
      { x: 2, y: 18, grau: 5, pontos: [[-20, 1], [-8, -8], [1, -11], [10, -7], [20, -10], [18, 12], [-19, 12]], trincas: [[[5, 12], [1, -3]]] },
    ],
    cacos: [[1, 1, 3], [7, -2, 1.8], [-7, 5, 2.1], [31, 8, 2.6], [-30, 12, 2.8], [-31, 20, 1.6], [28, 26, 1.8]],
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

/** Põe uma laje na cena, com as trincas dela. `numero` a separa das outras no sorteio. */
function porLaje(c: ContextoDoCarimbo, cena: Cena, l: Laje, numero: number, giro: number, tons: TonsDaPedra, sorte: (i: number, k: number) => number, alta: number): void {
  const rumo = giro + l.grau * GRAU
  const [x, y] = girar(giro, l.x, l.y)
  const noMapa = ([px, py]: Ponto): Ponto => {
    const [gx, gy] = girar(rumo, px, py)
    return [x + gx, y + gy]
  }
  const forma = chapa(l.pontos.map(noMapa), 1.1, 0.9, c.semente * 9 + numero)
  const pende = (k: number) => (sorte(numero * 3 + k, 2) - 0.5) * 0.12
  const faces: Face[] = [tampo(0, pende(1), pende(2))]
  for (const [lx, ly, cai, queda] of l.lascas ?? []) {
    const [gx, gy] = girar(rumo, lx, ly)
    faces.push(faceCaindo(gx, gy, 0, rumo + cai * GRAU, queda))
  }
  porChapa(c, cena, forma, x, y, faces, tons, { grossura: 1.45 * alta, z: 3.2 * alta, bisel: 1.3, contorno: 0.12, tom: 0.96 + 0.08 * sorte(numero, 5), semente: 50 + numero * 4, projeta: { dist: 2.4 * alta, forca: 0.36, suave: 1.4 } })
  l.trincas?.forEach(([de, ate], k) => porTrinca(c, cena, noMapa(de), noMapa(ate), tons, sorte, numero * 3 + k))
}

function porCacos(c: ContextoDoCarimbo, cena: Cena, cacos: Desenho['cacos'], giro: number, tons: TonsDaPedra, sorte: (i: number, k: number) => number): void {
  cacos.forEach(([cx, cy, raio], k) => {
    const [x, y] = girar(giro, cx, cy)
    porCaco(c, cena, { x, y, raio, rumo: giro + sorte(k, 21) * VOLTA, comprido: 0.3 * sorte(k, 22), numero: 80 + k }, tons, sorte, { z: 0.8 + raio * 0.35 })
  })
}

function lajes(id: string, nome: string, tons: TonsDaPedra, piso: Rgb): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = piso
    const sorte = sorteioDaPeca(c.semente, 4600)
    const desenho = DESENHOS[c.semente % DESENHOS.length]
    porCacos(c, cena, desenho.cacos, c.giro, tons, sorte)
    desenho.lajes.forEach((l, i) => porLaje(c, cena, l, i, c.giro, tons, sorte, 1))
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

// ---------- a laje arrancada, com o vão ----------

const CASAS_COM_O_VAO = 1.9

/** Um canto do vão, em px, e o tamanho dos bicos do lado que sai dele: 0 = a junta do piso, reta; mais que isso, pedra partida. */
type Canto = readonly [x: number, y: number, bico: number]

interface Arrancada extends Desenho {
  /** O contorno do vão, na volta do relógio. */
  readonly vao: readonly Canto[]
  /** Por onde a terra passou da borda: x, y e raio (px). */
  readonly terra: readonly (readonly [number, number, number])[]
}

/**
 * Os lados retos caem nas juntas da lajota do programa (56 por 28 px, uma fiada deslocada meia da outra) quando o clique é
 * no meio ou no canto de uma casa.
 */
const ARRANCADAS: readonly Arrancada[] = [
  // Uma lajota: a ponta dela ficou no chão, e a laje pousa com a quina por cima do vão.
  {
    vao: [[-31, -42, 0], [14, -42, 0], [14, -14, 0], [-42, -14, 0], [-42, -30, 3.4]],
    lajes: [{ x: 16, y: 5, grau: 27, pontos: [[-16, -13], [26, -13], [26, 13], [-26, 13], [-26, -3], [-19, -5]], trincas: [[[9, 13], [4, -4]]] }],
    cacos: [[-30, 3, 3.3], [-20, 11, 2.1], [-41, -3, 1.7], [31, -23, 2.8], [24, -33, 1.7], [-9, 24, 1.6], [-28, -28, 2.4], [-7, -33, 1.7]],
    terra: [[-20, -13, 13], [15, -31, 9]],
  },
  // A lajota e meia: a de cima saiu inteira, a de baixo partiu.
  {
    vao: [[-42, -42, 0], [14, -42, 0], [14, -14, 0], [22, -14, 3], [17, -5, 3.4], [23, 4, 3.4], [14, 14, 0], [-14, 14, 0], [-14, -14, 0], [-32, -14, 3.2], [-42, -23, 0]],
    lajes: [
      { x: 36, y: 25, grau: 22, pontos: [[-11, -12], [9, -13], [12, -4], [6, 3], [8, 12], [-11, 13]] },
      { x: -24, y: 17, grau: -34, pontos: [[-26, -13], [26, -13], [26, 13], [-15, 13], [-18, 7], [-26, 4]], trincas: [[[-4, -13], [2, 5]]] },
    ],
    cacos: [[34, -9, 2.6], [31, 2, 1.7], [-47, -8, 1.8], [10, 27, 2.1], [2, 38, 2.8], [22, -30, 1.8], [-24, -31, 2.4], [3, 2, 2]],
    terra: [[15, 7, 10], [-37, -16, 9], [-8, -42, 9]],
  },
  // A laje jogada de lado, e um canto que não saiu.
  {
    vao: [[-14, -14, 0], [42, -14, 0], [42, 14, 0], [3, 14, 3.4], [-4, 6, 3.2], [-14, 2, 0]],
    lajes: [{ x: -19, y: -17, grau: 62, pontos: [[-26, -13], [26, -13], [26, 13], [-8, 13], [-13, 6], [-26, 3]], trincas: [[[26, -4], [9, 1]]] }],
    cacos: [[-9, 25, 3.1], [-19, 21, 2], [2, 31, 1.7], [21, -24, 2.7], [30, -29, 1.7], [-39, 17, 2.3], [46, 22, 1.8], [30, 2, 2.6], [15, 7, 1.7]],
    terra: [[25, -14, 11], [-5, 14, 11]],
  },
  // A lajota rachou ao sair: uma metade para cada lado, e a de cima perdeu um pedaço.
  {
    vao: [[-14, -14, 0], [16, -14, 3.2], [24, -22, 3.2], [35, -14, 0], [42, -14, 0], [42, 14, 0], [-14, 14, 0]],
    lajes: [
      { x: -25, y: -24, grau: 14, pontos: [[-13, -13], [10, -13], [13, -6], [8, 0], [12, 7], [9, 13], [-13, 13]] },
      { x: 11, y: 33, grau: -24, pontos: [[-10, -13], [13, -13], [13, 13], [-12, 13], [-8, 6], [-13, -1], [-9, -7]] },
    ],
    cacos: [[-22, 22, 3], [-32, 27, 2.1], [-14, 35, 1.7], [3, -27, 2.6], [10, -34, 1.7], [36, 25, 2.4], [-27, 3, 2], [27, -1, 2.6], [4, 4, 1.8]],
    terra: [[-9, 15, 12], [43, 3, 9]],
  },
  // A laje só escorregou, e o vão aparece pela metade.
  {
    vao: [[-42, -42, 0], [4, -42, 3.2], [14, -35, 0], [14, -14, 0], [-42, -14, 0]],
    lajes: [{ x: 7, y: -9, grau: 9, pontos: [[-26, -8], [-19, -13], [26, -13], [26, 13], [-26, 13]], trincas: [[[26, 3], [9, -1]]] }],
    cacos: [[-46, -4, 2.7], [-38, 5, 1.7], [-25, 17, 3], [-14, 22, 1.8], [24, -38, 2.4], [31, -30, 1.7], [-33, -31, 2.2]],
    terra: [[-42, -27, 10], [-25, -13, 10]],
  },
  // A lajota foi quebrada no lugar: dois pedaços ficaram dentro.
  {
    vao: [[-14, -14, 0], [42, -14, 0], [42, 5, 3.2], [33, 14, 0], [-14, 14, 0]],
    lajes: [
      { x: 0, y: -1, grau: 12, pontos: [[-9, -8], [6, -9], [11, 0], [4, 9], [-9, 8]] },
      { x: 25, y: 2, grau: -17, pontos: [[-7, -7], [6, -8], [9, 1], [1, 8], [-8, 5]] },
      { x: 25, y: 32, grau: 34, pontos: [[-12, -10], [10, -12], [14, 1], [6, 11], [-11, 9]] },
      { x: -22, y: 26, grau: -20, pontos: [[-10, -8], [7, -10], [12, 2], [2, 10], [-9, 7]] },
    ],
    cacos: [[13, -4, 2.4], [14, 6, 1.7], [35, -8, 1.8], [2, 25, 2.6], [4, 37, 2], [-24, -10, 2.7], [-31, -2, 1.7], [16, -25, 2.3], [47, -19, 1.8]],
    terra: [[6, 15, 12], [-15, -4, 9]],
  },
  // Duas lajotas inteiras, uma de cada fiada.
  {
    vao: [[-42, -42, 0], [14, -42, 0], [14, -14, 0], [42, -14, 0], [42, 4, 3.4], [31, 14, 0], [-14, 14, 0], [-14, -14, 0], [-42, -14, 0]],
    lajes: [
      { x: 22, y: 31, grau: -9, pontos: [[-26, -13], [26, -13], [26, 13], [-26, 13]], trincas: [[[-8, 13], [-3, 1]]] },
      { x: -25, y: 15, grau: 68, pontos: [[-26, -13], [14, -13], [18, -6], [26, -3], [26, 13], [-26, 13]], lascas: [[20, -8, -40, 0.5]] },
    ],
    cacos: [[-46, -6, 2.6], [26, -29, 2.8], [35, -36, 1.8], [22, -39, 1.6], [-6, 47, 1.8], [-20, -29, 2.6], [2, -34, 1.7], [28, -3, 2.2]],
    terra: [[14, -24, 10], [-32, -13, 10], [43, -6, 8]],
  },
  // A ponta de uma lajota: o resto dela continua no chão, partido.
  {
    vao: [[-42, -42, 0], [-6, -42, 3.4], [-11, -33, 3.2], [-2, -26, 3.4], [-8, -14, 0], [-42, -14, 0]],
    lajes: [{ x: 9, y: 9, grau: 41, pontos: [[-16, -13], [14, -13], [10, -5], [18, 2], [12, 13], [-16, 13]], trincas: [[[-16, 2], [-3, -1]]] }],
    cacos: [[-32, 1, 3.2], [-22, 8, 2], [-41, 10, 1.7], [9, -24, 2.8], [17, -31, 1.8], [27, -14, 2.1], [-15, 27, 2.4], [-27, -30, 2.4], [-18, -20, 1.6]],
    terra: [[-28, -13, 12], [-3, -28, 9]],
  },
]

/** As cores do vão: a terra do leito (na sombra e na luz), a massa que segurava a laje e o farelo que passou da borda. */
interface CoresDoVao {
  readonly escura: Rgb
  readonly clara: Rgb
  readonly massa: Rgb
  readonly farelo: Rgb
}

/** O contorno do vão: a junta é reta; o lado partido vai em bicos desiguais. */
function contornoDoVao(cantos: readonly Canto[], sorte: (i: number, k: number) => number): Ponto[] {
  return cantos.flatMap(([ax, ay, bico], i): Ponto[] => {
    if (bico === 0) return [[ax, ay]]
    const [bx, by] = cantos[(i + 1) % cantos.length]
    const longe = Math.hypot(bx - ax, by - ay)
    const [tx, ty] = [(bx - ax) / longe, (by - ay) / longe]
    const n = Math.max(2, Math.round(longe / (bico * 1.7)))
    return Array.from({ length: n }, (_, k): Ponto => {
      if (k === 0) return [ax, ay]
      const corre = (longe * (k + (sorte(i * 20 + k, 31) - 0.5) * 0.6)) / n
      const fora = (k % 2 === 0 ? -1 : 1) * bico * (0.25 + 0.6 * sorte(i * 20 + k, 32))
      return [ax + tx * corre + ty * fora, ay + ty * corre - tx * fora]
    })
  })
}

/** Quantos px o leito fica abaixo do piso: a sombra da beira sai dele. */
const FUNDURA = 5.4
/** A largura do piso cortado que aparece por dentro do vão (px). */
const GROSSURA = 2.1
/** Quantas vezes se tenta pôr um torrão no fundo do vão; só entra o que cabe. */
const TORROES_NO_LEITO = 46
const CONTRA_A_LUZ = rgb('#1f1b17')

/** O leito: terra e massa seca, com a sombra da beira de cima à esquerda caindo nele. */
function porLeito(c: ContextoDoCarimbo, cena: Cena, vao: Grade, { escura, clara, massa }: CoresDoVao, s: number, sorte: (i: number, k: number) => number): void {
  const { x: sx, y: sy } = desvioDaProjecao(FUNDURA)
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const dentro = -vao.d(x, y)
    const nuvem = vai(x, y, 11, s) * 0.5 + vai(x, y, 4, s + 3) * 0.35
    const claro = graoEm(x, y, 2.2, 4700 + c.semente, 0.3)
    const escuro = graoEm(x + 23, y, 2.8, 4710 + c.semente, 0.26)
    const k = Math.max(0, Math.min(1.15, 0.4 + nuvem * 1.05 + claro * 0.4 - escuro * 0.42))
    // A massa grudada corre junto da beira, onde a laje se apoiava: é o que diz que ali assentava uma, e não que alguém cavou.
    const perto = passoSuave(2, 4, dentro) * passoSuave(12, 6, dentro)
    const grudada = passoSuave(0.02, 0.14, vai(x, y, 12, s + 7) * 0.4 + vai(x, y, 4, s + 9) * 0.22) * perto * (0.6 + 0.4 * vai(x, y, 2.2, s + 15))
    const sombra = 1 - 0.7 * passoSuave(-2.5, 1.5, vao.d(x - sx, y - sy)) - 0.12 * passoSuave(-7, 2, vao.d(x - sx * 2, y - sy * 2))
    for (let i = 0; i < 3; i += 1) {
      const daTerra = escura[i] + (clara[i] - escura[i]) * k
      q[i] = (daTerra + (massa[i] - daTerra) * grudada) * sombra
    }
  }
  cena.partes.push(c.peca(vao, { classe: 'liso', rgb: escura }, { bisel: 0, contorno: 0, semente: 30, textura }))
  // Uns torrões no fundo: sem eles o leito escuro lia como um recorte preto no piso claro.
  const [x0, y0, x1, y1] = vao.b
  const torrao: TonsDaPedra = [escura, misturar(escura, clara, 0.75), misturar(clara, massa, 0.55)]
  for (let k = 0; k < TORROES_NO_LEITO; k += 1) {
    const [x, y] = [x0 + (x1 - x0) * sorte(k, 61), y0 + (y1 - y0) * sorte(k, 62)]
    const raio = 1.2 + 2.4 * sorte(k, 63) ** 1.6
    if (vao.d(x, y) > -raio - 3) continue
    porCaco(c, cena, { x, y, raio, rumo: sorte(k, 64) * VOLTA, comprido: 0.25, numero: 500 + k }, torrao, sorte, { z: 1.4 })
  }
}

/** De frente para a luz a quebra do piso é clara; de costas, escura. As duas são meio transparentes: quem dá o tom é o piso. */
const QUEBRA_NA_LUZ = 0.72
const QUEBRA_NA_SOMBRA = 0.62

/** A grossura do piso por dentro do vão, clara do lado que olha para a luz e escura do outro: serve na lajota e no piso escuro. */
function porGrossura(c: ContextoDoCarimbo, cena: Cena, vao: Grade, tons: TonsDaPedra, s: number): void {
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const larga = GROSSURA + 1.1 * vai(x, y, 7, s + 21)
    const na = passoSuave(larga + 0.4, larga - 0.4, -vao.d(x, y))
    if (na === 0) {
      q[5] = 0
      return
    }
    const [gx, gy] = paraFora(vao, x, y)
    const luz = -(gx * LUZ_X + gy * LUZ_Y)
    const cor = luz > 0 ? tons[2] : CONTRA_A_LUZ
    for (let i = 0; i < 3; i += 1) q[i] = cor[i]
    q[5] = na * Math.min(1, Math.abs(luz) * 1.3) * (luz > 0 ? QUEBRA_NA_LUZ : QUEBRA_NA_SOMBRA)
  }
  cena.partes.push(c.peca(vao, { classe: 'liso', rgb: tons[1] }, { bisel: 0, contorno: 0, semente: 31, textura }))
}

/** De quantos em quantos px a junta perdeu uma lasca, e o tamanho dela: rasa e larga, como a pedra solta. */
const VAO_ENTRE_LASCAS = 13
const LARGA_DA_LASCA = [5, 14] as const
const FUNDA_DA_LASCA = [1.4, 4.4] as const

/** As lascas da borda: no piso vizinho, onde a laje foi arrancada, a pedra pulou rasa e a quebra fresca ficou à mostra. */
function porLascas(c: ContextoDoCarimbo, cena: Cena, cantos: readonly Canto[], tons: TonsDaPedra, sorte: (i: number, k: number) => number): void {
  cantos.forEach(([ax, ay, bico], i) => {
    const [bx, by] = cantos[(i + 1) % cantos.length]
    const longe = Math.hypot(bx - ax, by - ay)
    if (bico > 0 || longe < 12) return
    const [tx, ty] = [(bx - ax) / longe, (by - ay) / longe]
    const naLuz = -(ty * LUZ_X - tx * LUZ_Y)
    const quantas = Math.round(longe / VAO_ENTRE_LASCAS)
    for (let k = 0; k < quantas; k += 1) {
      const n = i * 20 + k
      if (sorte(n, 37) < 0.24) continue
      const tamanho = sorte(n, 33) ** 1.6
      const larga = LARGA_DA_LASCA[0] + (LARGA_DA_LASCA[1] - LARGA_DA_LASCA[0]) * tamanho
      const funda = FUNDA_DA_LASCA[0] + (FUNDA_DA_LASCA[1] - FUNDA_DA_LASCA[0]) * tamanho * (0.6 + 0.4 * sorte(n, 36))
      const meio = Math.max(larga / 2, Math.min(longe - larga / 2, ((k + 0.5 + (sorte(n, 34) - 0.5) * 0.7) / quantas) * longe))
      const torta = (sorte(n, 35) - 0.5) * 0.3
      const ponto = (corre: number, fora: number): Ponto => [ax + tx * (meio + corre * larga) + ty * fora * funda, ay + ty * (meio + corre * larga) - tx * fora * funda]
      const forma = poligono([ponto(-0.5, -0.12), ponto(-0.32 + torta, 0.72), ponto(0.02 + torta, 1), ponto(0.3 + torta * 0.6, 0.58), ponto(0.5, -0.12)])
      cena.partes.push(c.peca(forma, { classe: 'liso', rgb: naLuz > 0 ? tons[2] : CONTRA_A_LUZ }, { bisel: 0, contorno: 0.1, alfa: (naLuz > 0 ? QUEBRA_NA_LUZ : QUEBRA_NA_SOMBRA) * 0.9, semente: 200 + n }))
    }
  })
}

/** Até onde o farelo cai para dentro do vão e quanto ele sai da borda na volta inteira (px). */
const FARELO_PARA_DENTRO = 2.4
const FARELO_DA_BORDA = 6

/** O farelo de terra por cima da borda: grão solto, um tanto na volta inteira e uns montinhos por onde a terra passou. */
function porFarelo(c: ContextoDoCarimbo, cena: Cena, vao: Grade, terra: Arrancada['terra'], { escura, farelo }: CoresDoVao, s: number, sorte: (i: number, k: number) => number): void {
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const fora = vao.d(x, y)
    let k = 0.16 - Math.abs(fora) / FARELO_DA_BORDA + vai(x, y, 9, s + 41) * 0.5
    for (const [tx, ty, raio] of terra) k = Math.max(k, 1 - Math.hypot(x - tx, y - ty) / raio + vai(x, y, 5, s + 43) * 0.3)
    if (k <= 0 || fora < -FARELO_PARA_DENTRO) {
      q[5] = 0
      return
    }
    const grosso = graoEm(x, y, 2.6, 4720 + c.semente, 0.16 + 0.5 * k)
    const fino = graoEm(x + 41, y + 9, 1.5, 4730 + c.semente, 0.2 + 0.5 * k)
    q[5] = Math.max(passoSuave(0.4, 0.95, k) * 0.62, grosso * 0.92, fino * 0.7) * passoSuave(-FARELO_PARA_DENTRO, -FARELO_PARA_DENTRO / 2, fora)
    q[3] += vai(x, y, 2, s + 45) * 0.16 - grosso * 0.12
  }
  const [x0, y0, x1, y1] = vao.b
  cena.partes.push(c.peca({ b: [x0, y0, x1, y1], d: () => -99 }, { classe: 'liso', rgb: farelo }, { bisel: 0, contorno: 0, semente: 32, textura }))
  const torrao: TonsDaPedra = [misturar(farelo, escura, 0.55), farelo, misturar(farelo, [0xe2, 0xd8, 0xc6], 0.26)]
  terra.forEach(([tx, ty, raio], i) => {
    for (let k = 0; k < 7; k += 1) {
      const n = i * 10 + k
      const a = sorte(n, 51) * VOLTA
      const r = raio * 0.85 * Math.sqrt(sorte(n, 52))
      porCaco(c, cena, { x: tx + Math.cos(a) * r, y: ty + Math.sin(a) * r, raio: 0.8 + 2.1 * sorte(n, 53) ** 2, rumo: a, comprido: 0.2, numero: 400 + n }, torrao, sorte, { z: 0.8 })
    }
  })
}

/** O quadro da peça, para o farelo não passar dele (px do meio). */
const MEIO_DO_VAO = (CASAS_COM_O_VAO * 56) / 2 - 1
/** Quanto a grade do vão passa dele: a sombra e o farelo são lidos ali. */
const FOLGA_DO_VAO = 14

function arrancada(id: string, nome: string, tons: TonsDaPedra, cores: CoresDoVao, piso: Rgb): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = piso
    const sorte = sorteioDaPeca(c.semente, 4660)
    const { vao, lajes: soltas, cacos, terra } = ARRANCADAS[c.semente % ARRANCADAS.length]
    const s = salto(c.semente, 9)
    const forma = poligono(contornoDoVao(vao, sorte))
    const [x0, y0, x1, y1] = forma.b
    // A junta reta demais lia como recorte: ela treme menos de um pixel.
    const buraco = emGrade([Math.max(-MEIO_DO_VAO, x0 - FOLGA_DO_VAO), Math.max(-MEIO_DO_VAO, y0 - FOLGA_DO_VAO), Math.min(MEIO_DO_VAO, x1 + FOLGA_DO_VAO), Math.min(MEIO_DO_VAO, y1 + FOLGA_DO_VAO)], 0.8, (x, y) => forma.d(x, y) + vai(x, y, 6, s + 61) * 1.3)
    porLeito(c, cena, buraco, cores, s, sorte)
    porGrossura(c, cena, buraco, tons, s)
    porLascas(c, cena, vao, tons, sorte)
    porFarelo(c, cena, buraco, terra, cores, s, sorte)
    // O giro do carimbo só escolhe o desenho: o piso não gira, e o vão tem de cair nas juntas dele.
    porCacos(c, cena, cacos, 0, tons, sorte)
    soltas.forEach((l, i) => porLaje(c, cena, l, i, 0, tons, sorte, 1.5))
  }
  return carimboPintado({ id, nome, casas: CASAS_COM_O_VAO, altura: 0, sombra: 'nenhuma', montar })
}

// ---------- as peças ----------

const tons = (sombra: string, meio: string, luz: string): TonsDaPedra => [rgb(sombra), rgb(meio), rgb(luz)]

const CINZA = tons('#767167', '#9a9589', '#bebaae')
const ARENITO = tons('#847258', '#aa9676', '#cebe9e')

const PISO_CINZA: Rgb = [0x45, 0x43, 0x40]
const PISO_DE_ARENITO: Rgb = [0x5c, 0x4e, 0x3a]
const VAO_CINZA: CoresDoVao = { escura: rgb('#29241f'), clara: rgb('#5b5247'), massa: rgb('#7f776a'), farelo: rgb('#73695c') }
const VAO_DE_ARENITO: CoresDoVao = { escura: rgb('#362b20'), clara: rgb('#6e5a43'), massa: rgb('#968365'), farelo: rgb('#806a4e') }

export const carimbo = lajes('lajes-soltas', 'Lajes soltas do piso', CINZA, PISO_CINZA)
/** As mesmas lajes em arenito, para o piso de pedra clara e o templo do deserto. */
export const areia = lajes('lajes-soltas-areia', 'Lajes soltas de arenito', ARENITO, PISO_DE_ARENITO)
export const comVao = arrancada('lajes-soltas-vao', 'Laje arrancada com o vão', CINZA, VAO_CINZA, PISO_CINZA)
export const comVaoAreia = arrancada('lajes-soltas-vao-areia', 'Laje de arenito arrancada com o vão', ARENITO, VAO_DE_ARENITO, PISO_DE_ARENITO)

const coresDe = ({ escura, clara, massa, farelo }: CoresDoVao): readonly Rgb[] => [escura, clara, massa, farelo]
export const paleta: readonly Rgb[] = [...CINZA, ...ARENITO, ...coresDe(VAO_CINZA), ...coresDe(VAO_DE_ARENITO), CONTRA_A_LUZ]
