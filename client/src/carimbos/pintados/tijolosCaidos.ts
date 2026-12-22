/**
 * TIJOLOS E BLOCOS CAÍDOS (22/12/2026): o que se soltou da parede, visto bem de cima. Como lê a 25% de zoom: um ou mais
 * retângulos claros, tortos, com a beira de baixo escura. Conta de onde a parede caiu.
 *
 * De cima só se vê o tampo do bloco: nada de face de lado. Quem diz que ele é grosso são o fio de luz na beira de
 * cima, o risco escuro na de baixo, o canto lascado e a sombra. Os de antes eram caixotes em perspectiva e brigavam com
 * o mapa visto de cima.
 *
 * Cada desenho é escrito à mão: um bloco, dois cruzados, grupos, um meio enterrado, um partido. O tijolo de barro é
 * outro tipo, com desenhos dele: é menor, vem em mais pedaços e traz a massa agarrada.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { dentroDe, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { chapa, faceCaindo, tampo, type Face, type TonsDaPedra } from '../../texturas/meioTermo/moveis/pedraPartida'
import { sorteioDaPeca, VOLTA } from './_folha'
import { girar, GRAU, porCaco, porChapa, porTerra, porTrinca } from './_entulho'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.1

/** Um canto do bloco: 0 = em cima à esquerda, e daí no sentido do relógio. */
type Canto = 0 | 1 | 2 | 3

interface Bloco {
  readonly x: number
  readonly y: number
  /** Comprimento e largura do tampo, px. */
  readonly w: number
  readonly h: number
  readonly grau: number
  /** Os cantos lascados e o tamanho da lasca (px). */
  readonly lascas?: readonly (readonly [Canto, number])[]
  /** A ponta quebrada: o contorno desse lado sai em dentes. `d` = direita, `e` = esquerda. */
  readonly partido?: 'd' | 'e'
  /** A massa da parede ainda agarrada numa beira: onde (px do bloco) e o raio dela. */
  readonly massa?: readonly [number, number, number]
  /** Meio enterrado: a terra cobre a ponta direita. */
  readonly enterrado?: true
  /** De onde a trinca começa até onde some (px do bloco). */
  readonly trinca?: readonly [Ponto, Ponto]
}

interface Queda {
  /** O primeiro da lista fica embaixo. */
  readonly blocos: readonly Bloco[]
  /** Lascas soltas: x, y e raio (px). */
  readonly cacos: readonly (readonly [number, number, number])[]
}

/** Cantaria: blocos de 0,35 a 0,6 casa. */
const CANTARIA: readonly Queda[] = [
  // Um bloco só, de canto lascado.
  { blocos: [{ x: 0, y: -1, w: 35, h: 21, grau: 12, lascas: [[1, 8], [3, 4]], trinca: [[-8, -10.5], [-4, 5]] }], cacos: [[19, -11, 3], [23, -5, 1.8], [-17, 13, 2.2], [14, 15, 1.5]] },
  // Dois cruzados.
  { blocos: [{ x: 5, y: 3, w: 33, h: 17, grau: 68, lascas: [[2, 5]] }, { x: -3, y: -2, w: 34, h: 18, grau: 4, lascas: [[0, 5], [2, 7]] }], cacos: [[-14, 14, 2.6], [-19, 10, 1.6], [20, -10, 2]] },
  // Grupo de cinco.
  { blocos: [{ x: 13, y: -13, w: 21, h: 13, grau: 28, lascas: [[1, 4]] }, { x: -15, y: -10, w: 22, h: 14, grau: -34, lascas: [[3, 5]] }, { x: 16, y: 7, w: 20, h: 13, grau: 74, lascas: [[0, 4]] }, { x: -9, y: 13, w: 23, h: 14, grau: 14, lascas: [[2, 6]] }, { x: 0, y: -1, w: 25, h: 15, grau: -12, lascas: [[1, 6], [3, 3]] }], cacos: [[6, 21, 2], [-24, 4, 1.8], [25, -3, 1.6]] },
  // Meio enterrado: uma ponta some na terra.
  { blocos: [{ x: -1, y: 0, w: 37, h: 21, grau: -18, lascas: [[0, 7]], enterrado: true }], cacos: [[-20, -7, 2.4], [-17, 13, 1.7], [3, 16, 2.2]] },
  // Um bloco e as duas lascas grandes que saíram dele.
  { blocos: [{ x: 15, y: 11, w: 12, h: 9, grau: 52, partido: 'e' }, { x: 19, y: -7, w: 9, h: 8, grau: -20, partido: 'e' }, { x: -6, y: -3, w: 31, h: 20, grau: -8, partido: 'd', lascas: [[3, 5]] }], cacos: [[9, 2, 2], [22, 3, 1.6], [6, 17, 1.8], [-18, 14, 1.4]] },
  // Três, um meio em cima dos outros.
  { blocos: [{ x: -11, y: 8, w: 27, h: 16, grau: 20, lascas: [[3, 6]] }, { x: 12, y: 8, w: 26, h: 15, grau: -40, lascas: [[1, 5]] }, { x: 1, y: -7, w: 29, h: 17, grau: 5, lascas: [[2, 7]] }], cacos: [[-20, -7, 2.4], [22, -8, 1.8], [1, 21, 2.2]] },
  // Partido em dois: as metades se afastaram.
  { blocos: [{ x: 14, y: 5, w: 19, h: 19, grau: 24, partido: 'e', lascas: [[2, 5]] }, { x: -10, y: -3, w: 23, h: 19, grau: 6, partido: 'd', lascas: [[0, 4]] }], cacos: [[4, 11, 2.6], [0, 15, 1.5], [5, -12, 1.9], [22, -10, 1.5]] },
  // Quatro menores, em fila torta.
  { blocos: [{ x: -20, y: -5, w: 18, h: 11, grau: 62, lascas: [[1, 4]] }, { x: 21, y: 5, w: 18, h: 12, grau: -58, lascas: [[3, 4]] }, { x: -4, y: 4, w: 22, h: 13, grau: 10, lascas: [[2, 5]] }, { x: 7, y: -9, w: 20, h: 12, grau: -24, lascas: [[0, 4]] }], cacos: [[9, 13, 2.2], [-12, 15, 1.7], [-12, -13, 1.6]] },
]

const T = { w: 16.5, h: 8.6 }

/** Barro: tijolos de 0,3 por 0,15 casa, sempre mais de um. */
const BARRO: readonly Queda[] = [
  // Três soltos.
  { blocos: [{ x: -11, y: 6, ...T, grau: 24, massa: [-5.5, -2.4, 3.1] }, { x: 12, y: 5, ...T, grau: -38, lascas: [[1, 4]] }, { x: 0, y: -9, ...T, grau: 6, lascas: [[2, 3]] }], cacos: [[1, 13, 2], [-19, -5, 1.7], [18, -9, 2.2]] },
  // Dois cruzados e um que rolou.
  { blocos: [{ x: 14, y: -10, ...T, grau: 36, lascas: [[2, 3]] }, { x: -3, y: 4, ...T, grau: 82 }, { x: -6, y: 1, ...T, grau: 8, lascas: [[0, 3]], massa: [5.5, 2.2, 3] }], cacos: [[-15, 12, 2.4], [8, 12, 1.8], [-1, -12, 1.6]] },
  // Pilha tombada, de sete.
  { blocos: [{ x: 14, y: -12, ...T, grau: 40 }, { x: -17, y: -9, ...T, grau: -52, lascas: [[1, 3]] }, { x: 17, y: 5, ...T, grau: 82, massa: [5, -2.5, 3] }, { x: -13, y: 9, ...T, grau: 20 }, { x: 4, y: 14, ...T, grau: -16, lascas: [[3, 4]] }, { x: -4, y: -4, ...T, grau: -28, massa: [-6, 1.5, 3.4] }, { x: 5, y: 1, ...T, grau: 12, lascas: [[2, 3]] }], cacos: [[-24, 1, 1.8], [24, -4, 2], [-4, 20, 1.6]] },
  // Meio enterrados.
  { blocos: [{ x: 7, y: 9, ...T, grau: 34, enterrado: true }, { x: -8, y: -6, w: 17.5, h: 9.2, grau: -12, enterrado: true, lascas: [[0, 3]] }], cacos: [[-16, 6, 2], [13, -8, 2.3], [-5, 16, 1.6]] },
  // Meio tijolo, um inteiro e os cacos.
  { blocos: [{ x: 13, y: 4, w: 9.5, h: 8.6, grau: 42, partido: 'e' }, { x: -6, y: -2, ...T, grau: -14, lascas: [[1, 3]] }], cacos: [[4, 7, 2.8], [8, -8, 2.2], [-5, 11, 2.4], [18, -5, 1.6], [-16, 7, 1.7]] },
  // Quatro que caíram em pares.
  { blocos: [{ x: -12, y: 7, ...T, grau: 14, massa: [5.5, -2.6, 3.2] }, { x: 8, y: 9, ...T, grau: 2 }, { x: 14, y: -5, ...T, grau: -30, lascas: [[1, 4]] }, { x: -4, y: -5, ...T, grau: 8, massa: [-5, 2.4, 2.8] }], cacos: [[-20, -5, 2.2], [0, 17, 1.7], [22, 5, 1.8]] },
  // Partido em dois, com outro inteiro atrás.
  { blocos: [{ x: -2, y: -11, ...T, grau: -10, lascas: [[3, 3]] }, { x: 9, y: 5, w: 9, h: 8.6, grau: 28, partido: 'e' }, { x: -6, y: 3, w: 10, h: 8.6, grau: 6, partido: 'd', massa: [-3.4, 2, 2.6] }], cacos: [[2, 10, 1.8], [2, -2, 1.6], [17, -4, 1.9], [-14, 12, 1.7]] },
  // Fileira que caiu junta, ainda quase alinhada.
  { blocos: [{ x: -19, y: 2, ...T, grau: 70, massa: [-5, -2.4, 3.1] }, { x: -8, y: -1, ...T, grau: 82 }, { x: 3, y: 1, ...T, grau: 74, lascas: [[1, 3]] }, { x: 16, y: 4, ...T, grau: 38 }], cacos: [[9, -11, 2.1], [-3, 14, 1.8], [22, -7, 1.6]] },
]

const SINAL: readonly (readonly [number, number])[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]

/** O contorno do bloco em pé, sem o giro: quatro cantos ou, na ponta partida, uma beira em dentes. */
function contorno({ w, h, partido }: Bloco, sorte: (k: number) => number): Ponto[] {
  const hw = w / 2
  const hh = h / 2
  const torto = (k: number) => (sorte(k) - 0.5) * Math.min(1.8, h * 0.09)
  const dentes = (lado: number): Ponto[] => [-0.45, -0.05, 0.4].map((t, i): Ponto => [lado * (hw - w * (0.02 + 0.17 * sorte(20 + i))), t * h])
  const pontos: Ponto[] = [[-hw + torto(1), -hh + torto(2)], [hw + torto(3), -hh + torto(4)]]
  if (partido === 'd') pontos.push(...dentes(1))
  pontos.push([hw + torto(5) - (partido === 'd' ? w * 0.12 : 0), hh + torto(6)], [-hw + torto(7) + (partido === 'e' ? w * 0.1 : 0), hh + torto(8)])
  if (partido === 'e') pontos.push(...dentes(-1).reverse())
  return pontos
}

function porBloco(c: ContextoDoCarimbo, cena: Cena, b: Bloco, i: number, tons: TonsDaPedra, terra: Rgb): void {
  const sorte = sorteioDaPeca(c.semente, 4400 + i * 31)
  const rumo = c.giro + b.grau * GRAU
  const [x, y] = girar(c.giro, b.x, b.y)
  const noMapa = (px: number, py: number): Ponto => {
    const [gx, gy] = girar(rumo, px, py)
    return [x + gx, y + gy]
  }
  const forma = chapa(contorno(b, (k) => sorte(k, 1)).map(([px, py]) => noMapa(px, py)), Math.min(1.8, b.h * 0.12), Math.min(1.1, b.h * 0.07), c.semente * 11 + i)
  const pende = (k: number) => (sorte(k, 2) - 0.5) * 0.2
  const faces: Face[] = [tampo(0, pende(1), pende(2))]
  for (const [canto, tamanho] of b.lascas ?? []) {
    const [sx, sy] = SINAL[canto]
    const [lx, ly] = girar(rumo, sx * (b.w / 2 - tamanho * 0.55), sy * (b.h / 2 - tamanho * 0.45))
    faces.push(faceCaindo(lx, ly, 0, rumo + Math.atan2(sy, sx) + (sorte(canto, 3) - 0.5) * 0.7, 1.15))
  }
  porChapa(c, cena, forma, x, y, faces, tons, {
    grossura: Math.min(1.9, 0.7 + b.h * 0.06),
    bisel: Math.min(1.7, b.h * 0.12),
    contorno: 0.14,
    tom: 0.92 + 0.1 * sorte(3, 2),
    semente: 10 + i * 5,
    projeta: { dist: 1.6 + b.h * 0.08, forca: 0.34, suave: 1.3 },
  })
  const doSorteio = (n: number, s: number) => sorte(n, s + 30)
  if (b.massa !== undefined) {
    // A massa da parede, ainda presa: comprida, na beira, cortada junto com o tijolo.
    const [mx, my, raio] = b.massa
    const mancha = Array.from({ length: 8 }, (_, k): Ponto => {
      const a = (k / 8) * VOLTA
      const r = raio * (0.75 + 0.5 * sorte(k, 9))
      return noMapa(mx + Math.cos(a) * r * 1.7, my + Math.sin(a) * r)
    })
    cena.partes.push(c.peca(dentroDe(chapa(mancha, 0.6, 1, i + 3), forma), { classe: 'pedra', pedra: 'granito', rgb: MASSA }, { bisel: 0.6, contorno: 0.12, semente: 13 + i * 5, projeta: { dist: 0.7, forca: 0.25, suave: 0.8 } }))
  }
  if (b.trinca !== undefined) porTrinca(c, cena, noMapa(...b.trinca[0]), noMapa(...b.trinca[1]), tons, doSorteio, i)
  if (b.enterrado !== undefined) {
    // Dois montes, um na ponta e outro no lado comprido: um só, redondo e da largura do bloco, lia como topo de tora.
    const [lx, ly] = noMapa(b.w * 0.06, b.h * 0.5)
    porTerra(c, cena, lx, ly, b.w * 0.33, b.h * 0.27, rumo - 0.12, terra, doSorteio, i * 2)
    const [px, py] = noMapa(b.w * 0.43, b.h * 0.2)
    porTerra(c, cena, px, py, b.h * 0.98, b.w * 0.29, rumo + Math.PI / 2 + 0.5, terra, doSorteio, i * 2 + 1)
  }
}

function caidos(id: string, nome: string, quedas: readonly Queda[], tons: readonly TonsDaPedra[], terra: Rgb, fundo: Rgb): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = fundo
    const sorte = sorteioDaPeca(c.semente, 4500)
    const { blocos, cacos } = quedas[c.semente % quedas.length]
    cacos.forEach(([cx, cy, raio], k) => {
      const [x, y] = girar(c.giro, cx, cy)
      porCaco(c, cena, { x, y, raio, rumo: c.giro + sorte(k, 21) * VOLTA, comprido: 0.3 * sorte(k, 22), numero: 80 + k }, tons[k % tons.length], sorte)
    })
    blocos.forEach((b, i) => porBloco(c, cena, b, i, tons[i % tons.length], terra))
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0.2, sombra: 'deitada', montar })
}

const tons = (sombra: string, meio: string, luz: string): TonsDaPedra => [rgb(sombra), rgb(meio), rgb(luz)]

const CINZA: readonly TonsDaPedra[] = [tons('#767167', '#9a9589', '#bebaae'), tons('#6e6a62', '#908b80', '#b2aea2')]
const ARENITO: readonly TonsDaPedra[] = [tons('#847258', '#aa9676', '#cebe9e'), tons('#7a694f', '#a08c6c', '#c2b08e')]
const TIJOLO: readonly TonsDaPedra[] = [tons('#7a4636', '#a06752', '#b7866f'), tons('#6f4133', '#935b48', '#a87862'), tons('#7f4d3c', '#a8705b', '#bb8e79')]
const MASSA = rgb('#aaa08c')
/** A terra que cobre o bloco meio enterrado. */
const TERRA = { cinza: rgb('#85796a'), areia: rgb('#a08860'), barro: rgb('#7c5f4a') }

export const carimbo = caidos('tijolos-caidos', 'Tijolos e blocos caídos', CANTARIA, CINZA, TERRA.cinza, [0x45, 0x43, 0x40])
/** Os mesmos blocos em arenito, para o deserto e a pedra clara. */
export const areia = caidos('tijolos-caidos-areia', 'Blocos de arenito caídos', CANTARIA, ARENITO, TERRA.areia, [0x5c, 0x4e, 0x3a])
export const barro = caidos('tijolos-caidos-barro', 'Tijolos de barro caídos', BARRO, TIJOLO, TERRA.barro, [0x52, 0x34, 0x2a])

export const paleta: readonly Rgb[] = [...CINZA.flat(), ...ARENITO.flat(), ...TIJOLO.flat(), MASSA, ...Object.values(TERRA)]
