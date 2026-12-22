/**
 * LASCAS DE MADEIRA (22/12/2026): os cacos e as farpas que ficam no chão em volta do móvel quebrado, da porta arrombada, do
 * caixote e do naufrágio. Como lê a 25% de zoom: meia dúzia de riscos claros cor de tábua, um ou dois maiores, cada um num
 * rumo.
 *
 * Por que assim: as lascas grandes são escritas à mão e as farpas caem em ninhos perto das pontas quebradas delas. A cor
 * puxa para o claro de dentro, que é o que se vê de longe na madeira recém-partida.
 * O que não serviu: todas do mesmo tamanho (palito de fósforo espalhado); farpa de duas pontas iguais (folha seca); a grande
 * comprida e fina (graveto, e sumia na terra a 64 px por casa): curta e larga ela lê como caco de tábua.
 */
import { misturar, type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { girar } from './_entulho'
import { sorteioDaPeca, VOLTA } from './_folha'
import { CERNE, MADEIRAS, porFarpa, porPedaco, porPregoSolto, type Madeira, type Sorte } from './_madeiraCaida'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1
/** Até onde a ponta de uma lasca vai a partir do meio, em px. */
const LONGE = 26.5

/** Uma lasca: da ponta em dentes à rasgada (px, com o carimbo sem giro), a largura e a madeira. A última é a de cima. */
type Lasca = readonly [x0: number, y0: number, x1: number, y1: number, largura: number, madeira: Madeira]

interface Desenho {
  readonly maiores: readonly Lasca[]
  /** Quantas farpas caem em volta das maiores. */
  readonly farpas: number
}

const CRUZADO: readonly Desenho[] = [
  { maiores: [[-20, 8, -10, 18, 3.8, 'escura'], [0, 20, 15, 11, 4.8, 'pinho'], [-3, -19, 19, -6, 5.6, 'madeira'], [-23, -6, 4, 3, 7, 'pinho']], farpas: 5 },
  { maiores: [[11, 8, 21, 14, 3.6, 'pinho'], [-21, 6, -5, 17, 5.2, 'pinho'], [20, -10, -7, -2, 6.6, 'madeira'], [8, -21, -3, 6, 5.2, 'pinho']], farpas: 5 },
  { maiores: [[8, 20, 20, 10, 3.8, 'pinho'], [-22, 4, -6, 13, 4.6, 'pinho'], [5, -20, 18, 0, 5.4, 'escura'], [-13, -20, -1, 7, 6.8, 'pinho']], farpas: 6 },
  { maiores: [[-2, 22, 11, 18, 3.6, 'pinho'], [7, -4, 21, 12, 4.4, 'pinho'], [-20, 14, 8, 3, 6.6, 'madeira'], [-17, -14, 6, -9, 5.6, 'pinho']], farpas: 5 },
  { maiores: [[5, 21, 18, 14, 3.8, 'escura'], [-22, -7, -8, -17, 4.8, 'madeira'], [22, -3, -5, 6, 7, 'pinho'], [12, -20, -2, 1, 5.2, 'pinho']], farpas: 6 },
  { maiores: [[-16, 19, -2, 16, 3.8, 'pinho'], [12, -15, 21, 2, 4.6, 'pinho'], [-22, 4, 2, -5, 5, 'pinho'], [-13, -18, 3, 4, 6.6, 'madeira']], farpas: 5 },
  { maiores: [[-22, -8, -11, -15, 3.8, 'pinho'], [8, -20, 19, -5, 5.2, 'pinho'], [-20, 9, 4, 13, 5.4, 'escura'], [6, 22, -4, -4, 6.6, 'pinho']], farpas: 5 },
  // Duas quase paralelas com uma atravessada em cima liam como boneco de palito.
  { maiores: [[-20, -3, -20, 8, 3.6, 'pinho'], [-11, 16, 6, 21, 4.6, 'madeira'], [20, -6, -6, 2, 5.6, 'pinho'], [-11, -17, 3, 7, 6.6, 'pinho']], farpas: 6 },
]

/** Põe uma lasca grande com o meio em (x, y), sem deixar a ponta sair do quadro. */
function porLasca(c: ContextoDoCarimbo, cena: Cena, x: number, y: number, rumo: number, comprimento: number, largura: number, cor: Rgb, numero: number, sorte: Sorte, pregos = 0): void {
  const vx = (Math.cos(rumo) * comprimento) / 2
  const vy = (Math.sin(rumo) * comprimento) / 2
  const longe = Math.max(Math.hypot(x + vx, y + vy), Math.hypot(x - vx, y - vy))
  const cabe = longe > LONGE ? LONGE / longe : 1
  porPedaco(
    c,
    cena,
    {
      de: girar(c.giro, (x - vx) * cabe, (y - vy) * cabe),
      ate: girar(c.giro, (x + vx) * cabe, (y + vy) * cabe),
      largura,
      // A lasca acabou de rasgar: a cor puxa para o claro de dentro.
      cor: misturar(cor, CERNE, 0.4),
      pontas: ['lascada', sorte(numero, 1) < 0.55 ? 'rasgada' : 'aguda'],
      numero,
      veios: largura > 4.2 ? 2 : 1,
      pregos,
      rachas: largura > 4 ? 1 : 0,
      cavacos: sorte(numero, 3) < 0.6 ? 1 : 0,
      afina: 0.1 + 0.4 * sorte(numero, 5),
      fibra: 1,
    },
    sorte,
    { z: 1.7, grossura: Math.min(0.8, largura * 0.14), tom: 0.95 + 0.1 * sorte(numero, 4) },
  )
}

/** Uma farpa ao sorteio: a maioria comprida e fina, uma ou outra curta e larga, e algumas com o claro de dentro para cima. */
function porMiuda(c: ContextoDoCarimbo, cena: Cena, x: number, y: number, rumo: number, tamanho: number, numero: number, sorte: Sorte): void {
  const larga = sorte(numero, 13) < 0.28
  const comprimento = larga ? tamanho * 0.85 : tamanho * 1.35
  const sai = Math.hypot(x, y) + comprimento / 2
  const cabe = sai > LONGE ? LONGE / sai : 1
  const largura = larga ? Math.min(4.2, comprimento * (0.36 + 0.12 * sorte(numero, 14))) : 1.9 + comprimento * 0.08
  const madeira = sorte(numero, 11) < 0.55 ? MADEIRAS.pinho : sorte(numero, 11) < 0.82 ? MADEIRAS.madeira : MADEIRAS.escura
  const [gx, gy] = girar(c.giro, x * cabe, y * cabe)
  porFarpa(c, cena, gx, gy, rumo + c.giro, comprimento, largura, misturar(madeira, CERNE, sorte(numero, 12) < 0.45 ? 0.9 : 0.55), numero, sorte)
}

/** Lugares em dois ninhos, com uma ou outra fugida: no mesmo passo uma da outra, liam como confete. */
function emNinhos(ninhos: readonly Ponto[], quantas: number, aperto: number, sorte: Sorte): Ponto[] {
  const postas: Ponto[] = []
  for (let k = 0; k < quantas; k += 1) {
    const [nx, ny] = ninhos[k % ninhos.length]
    let lugar: Ponto = [nx, ny]
    for (let vez = 0; vez < 10; vez += 1) {
      const a = sorte(40 + k + vez * 60, 21) * VOLTA
      const r = (k === quantas - 1 ? 2 : 1) * aperto * (0.35 + 0.8 * sorte(40 + k + vez * 60, 22))
      lugar = [nx + Math.cos(a) * r, ny + Math.sin(a) * r]
      if (Math.hypot(lugar[0], lugar[1]) < LONGE - 3 && postas.every((q) => Math.hypot(q[0] - lugar[0], q[1] - lugar[1]) > 4)) break
    }
    postas.push(lugar)
  }
  return postas
}

const TAMANHO_DA_FARPA = (sorte: Sorte, i: number) => 6.4 + 8 * sorte(i, 27) ** 1.6

/** As maiores escritas à mão e as farpas em ninhos junto das pontas quebradas das duas de cima. */
function montarPunhado(c: ContextoDoCarimbo, cena: Cena, d: Desenho, pregos: number): void {
  const sorte = sorteioDaPeca(c.semente, 9500 + pregos * 40)
  const maiores = d.maiores.slice(-2)
  const ninhos = maiores.map(([x0, y0, x1, y1]): Ponto => [x1 * 0.92 - x0 * 0.02, y1 * 0.92 - y0 * 0.02])
  emNinhos(ninhos, d.farpas, 7.5, sorte).forEach(([x, y], k) => porMiuda(c, cena, x, y, sorte(40 + k, 26) * VOLTA, TAMANHO_DA_FARPA(sorte, 40 + k), 40 + k, sorte))
  d.maiores.forEach(([x0, y0, x1, y1, largura, madeira], k) => {
    porLasca(c, cena, (x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0), largura, MADEIRAS[madeira], k + 1, sorte, k >= 2 && pregos > 0 ? 1 : 0)
  })
  // Os pregos soltos ficam junto da ponta em dentes, de onde saíram.
  const soltos = emNinhos(maiores.map(([x0, y0]): Ponto => [x0 * 0.82, y0 * 0.82]), pregos, 8, (i, k) => sorte(i + 700, k))
  for (const [k, [px, py]] of soltos.entries()) {
    const [x, y] = girar(c.giro, px, py)
    porPregoSolto(c, cena, x, y, sorte(k, 33) * VOLTA, 6 + 2.2 * sorte(k, 34), (sorte(k, 35) - 0.5) * 1.8, 400 + k * 3)
  }
}

/** Só as farpas: um ninho com a maior no meio e uma ou duas fugidas. */
function montarFarelo(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 9700)
  const a = sorte(0, 42) * VOLTA
  const ninhos: Ponto[] = [[Math.cos(a) * 6, Math.sin(a) * 6], [-Math.cos(a) * 9, -Math.sin(a) * 9]]
  const quantas = 6 + Math.round(3 * sorte(0, 41))
  emNinhos(ninhos, quantas, 8, sorte).forEach(([x, y], k) => porMiuda(c, cena, x, y, sorte(k, 46) * VOLTA, k === 0 ? 14 + 3 * sorte(k, 47) : TAMANHO_DA_FARPA(sorte, k), k + 1, sorte))
}

/** Um rastro no rumo do carimbo: as grandes na frente, as farpas ficando para trás, cada vez mais longe uma da outra. */
function montarRastro(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 9800)
  const quantas = 8 + Math.round(2 * sorte(0, 51))
  const curva = (sorte(0, 52) - 0.5) * 14
  for (let k = quantas - 1; k >= 0; k -= 1) {
    const t = (k / (quantas - 1)) ** 1.25
    const x = -17 + 40 * t + (sorte(k, 53) - 0.5) * 4
    const y = curva * (4 * t * (1 - t)) + (sorte(k, 54) - 0.5) * (14 - 5 * t)
    const rumo = (sorte(k, 56) - 0.5) * 1.7
    if (k < 2) porLasca(c, cena, x, y, rumo, (19 - k * 5) * (0.85 + 0.3 * sorte(k, 55)), 6 - k * 1.2, k === 0 ? MADEIRAS.pinho : MADEIRAS.madeira, k + 1, sorte)
    else porMiuda(c, cena, x, y, rumo, (12.5 - 6 * t) * (0.75 + 0.5 * sorte(k, 55)), k + 1, sorte)
  }
}

/** Encostado: cheio no alto do quadro, onde está a parede ou o móvel, e ralo para baixo. */
function montarDeUmLado(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 9900)
  const vira = sorte(0, 62) < 0.5 ? -1 : 1
  const ninhos: Ponto[] = [[vira * 12, -13], [-vira * 10, -11], [vira * (sorte(0, 63) - 0.3) * 14, 3]]
  emNinhos(ninhos, 9, 9, sorte).forEach(([x, y], k) => porMiuda(c, cena, x, Math.max(-20, y), (sorte(k, 64) - 0.5) * 2.4, TAMANHO_DA_FARPA(sorte, k), 10 + k, sorte))
  const maiores: readonly Lasca[] = [
    [vira * -20, -10 - 4 * sorte(1, 65), vira * -4, -14 + 9 * sorte(1, 66), 4.6, 'escura'],
    [vira * 20, -9 + 3 * sorte(2, 65), vira * 2, -16 - 3 * sorte(2, 66), 5.4, 'madeira'],
    [vira * -12, -16, vira * 13, -11 + 9 * sorte(3, 66), 6.6, 'pinho'],
  ]
  maiores.forEach(([x0, y0, x1, y1, largura, madeira], k) => {
    porLasca(c, cena, (x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0), largura, MADEIRAS[madeira], k + 1, sorte)
  })
}

function lascas(id: string, nome: string, montar: (c: ContextoDoCarimbo, cena: Cena) => void): CarimboPintado {
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

const cruzado = (k: number) => CRUZADO[k % CRUZADO.length]

export const carimbo = lascas('lascas-de-madeira', 'Lascas de madeira', (c, cena) => montarPunhado(c, cena, cruzado(c.semente), 0))
export const farelo = lascas('lascas-de-madeira-farelo', 'Farpas miúdas', montarFarelo)
export const rastro = lascas('lascas-de-madeira-rastro', 'Rastro de lascas', montarRastro)
/** TEM LADO CERTO: sem giro, a parede ou o móvel fica no alto do quadro. */
export const deUmLado = lascas('lascas-de-madeira-de-um-lado', 'Lascas encostadas', montarDeUmLado)
export const comPregos = lascas('lascas-de-madeira-com-pregos', 'Lascas com pregos', (c, cena) => montarPunhado(c, cena, cruzado(c.semente + 3), 3))

export const paleta: readonly Rgb[] = [...Object.values(MADEIRAS), CERNE]
