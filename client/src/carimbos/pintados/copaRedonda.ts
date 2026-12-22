/**
 * COPA REDONDA (22/12/2026): a árvore fechada vista do alto, sem galho nem tronco à vista. Como lê a 25% de zoom: um
 * monte verde de beira recortada, claro em cima à esquerda e fundo embaixo à direita.
 *
 * A copa é feita de GOMOS, os cachos de folhas de uma árvore de verdade: seis ou sete em volta e um no meio, o mais
 * alto. Cada gomo tem quatro rodas de folhas, cada roda menor e mais alta que a de fora, e joga sombra no gomo de
 * baixo. O tom sobe em degraus, um por roda, e o recorte das folhas faz a passagem: não há degradê nem mancha de
 * brilho. Só de rodas em volta de um centro (sem gomos) ela lia como alcachofra; só de rodas certinhas em cada gomo, como
 * suculenta: por isso as folhas de dentro viram mais e umas soltas caem por cima. Nenhuma folha deixa ver o chão, porque
 * cada gomo tem a massa escura dele por baixo. Sem sombra de contato: a copa está duas casas acima do chão, e quem faz
 * a sombra dela é o programa.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { elipse } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, porFolha, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 3.5
/** O raio da copa em px do protótipo: a ponta da folha mais comprida encosta nele. */
const RAIO = (CASAS * 56) / 2

interface CoresDaCopa {
  /** Do fundo entre as folhas ao miolo que pega sol. */
  readonly escada: readonly Rgb[]
  /** O amarelado das folhas de cima, do lado da luz. */
  readonly quente: Rgb
}

const VERDE: CoresDaCopa = {
  escada: ['#2f5f42', '#397149', '#458253', '#53955f', '#69a66d', '#7fb27a'].map(rgb),
  quente: rgb('#a5bd6a'),
}
const OLIVA: CoresDaCopa = {
  escada: ['#37502f', '#425f35', '#4f6f3b', '#607f45', '#758f50', '#8ca262'].map(rgb),
  quente: rgb('#b9b163'),
}

/** Uma roda de folhas do gomo, em frações do raio dele; `degrau` é o tom na escada, `vira` o quanto a folha foge do rumo certo. */
interface Roda {
  readonly ponta: number
  readonly folhas: number
  readonly comprimento: number
  readonly largura: number
  readonly degrau: number
  readonly vira: number
}

const RODAS: readonly Roda[] = [
  { ponta: 1, folhas: 15, comprimento: 0.52, largura: 0.44, degrau: 0.9, vira: 0.5 },
  { ponta: 0.75, folhas: 12, comprimento: 0.46, largura: 0.41, degrau: 1.8, vira: 0.8 },
  { ponta: 0.52, folhas: 8, comprimento: 0.42, largura: 0.38, degrau: 2.6, vira: 1.2 },
  { ponta: 0.31, folhas: 4, comprimento: 0.38, largura: 0.35, degrau: 3.3, vira: 1.9 },
]

/** Quantas folhas soltas caem por cima de cada gomo. */
const SOLTAS = 6

/** Quanto a roda de cima escorrega para a luz (fração do raio do gomo). */
const PUXA = 0.16
/** Quantos degraus o lugar do gomo na copa e a virada da folha para a luz valem. */
const DEGRAUS_DO_LUGAR = 1.35
const DEGRAUS_DA_VIRADA = 0.85
/** A partir deste degrau a folha do lado da luz puxa para o amarelado. */
const DEGRAU_QUENTE = 2.9

interface Gomo {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** Quantos degraus de luz o lugar dele soma: positivo em cima à esquerda. */
  readonly luz: number
}

function gomosDaCopa(giro: number, semente: number): Gomo[] {
  const sorte = sorteioDaPeca(semente, 5400)
  const emVolta = 6 + (semente % 2)
  const gomos = Array.from({ length: emVolta }, (_, i): Gomo => {
    const a = giro + ((i + (sorte(i, 1) - 0.5) * 0.45) / emVolta) * VOLTA
    const raio = RAIO * (emVolta === 6 ? 0.41 + 0.07 * sorte(i, 2) : 0.36 + 0.09 * sorte(i, 2))
    const longe = RAIO * 0.985 - raio - RAIO * 0.07 * sorte(i, 3)
    const x = Math.cos(a) * longe
    const y = Math.sin(a) * longe
    return { x, y, raio, luz: ((x * LUZ_X + y * LUZ_Y) / RAIO) * DEGRAUS_DO_LUGAR }
  })
  // O do lado da luz fica por cima do vizinho de baixo à direita; o do meio é o mais alto de todos.
  gomos.sort((p, q) => p.luz - q.luz)
  const desvio = sorte(20, 1) * VOLTA
  gomos.push({ x: (LUZ_X * 0.1 + Math.cos(desvio) * 0.05) * RAIO, y: (LUZ_Y * 0.1 + Math.sin(desvio) * 0.05) * RAIO, raio: RAIO * 0.43, luz: 0.45 })
  return gomos
}

/** As folhas de um gomo, da roda de fora para a de dentro: em cada roda, primeiro as pares, depois as ímpares por cima. As soltas vêm no fim. */
function porGomo(c: ContextoDoCarimbo, cena: Cena, cores: CoresDaCopa, gomo: Gomo, numero: number): void {
  // A massa de folhas do gomo: fecha os vãos e faz a sombra larga dele nos gomos de baixo.
  cena.partes.push(
    c.peca(elipse(gomo.x, gomo.y, gomo.raio * 0.72, gomo.raio * 0.72), { classe: 'folha', rgb: cores.escada[0] }, { bisel: 0, contorno: 0, semente: numero + 1, projeta: { dist: 11, forca: 0.42, suave: 7 } }),
  )
  const daRoda = (r: number): ((i: number, k: number) => number) => sorteioDaPeca(c.semente, 5500 + numero * 41 + r * 7)
  const folha = (x: number, y: number, rumo: number, comprimento: number, largura: number, curva: number, tom: number, quente: boolean, semente: number): void => {
    const cor = tomDaEscada(cores.escada, Math.round(tom * 2) / 2)
    porFolha(c, cena, { x, y, rumo, comprimento, largura, curva, bojo: 0.15, cheia: 0.35 }, quente && tom >= DEGRAU_QUENTE ? misturar(cor, cores.quente, 0.34) : cor, {
      bisel: 1.4,
      contorno: 0.13,
      dobra: 0.075,
      nervura: 0.05,
      semente: numero * 60 + semente,
      projeta: { dist: 2.4, forca: 0.24, suave: 1.6 },
    })
  }
  RODAS.forEach((roda, r) => {
    const sorte = daRoda(r)
    const puxa = PUXA * gomo.raio * (1 - roda.ponta)
    const cx = gomo.x + LUZ_X * puxa + (sorte(1, 11) - 0.5) * 0.12 * gomo.raio
    const cy = gomo.y + LUZ_Y * puxa + (sorte(2, 11) - 0.5) * 0.12 * gomo.raio
    const n = roda.folhas
    const defasagem = sorte(0, 1) * VOLTA
    for (const par of [0, 1]) {
      for (let i = par; i < n; i += 2) {
        const a = defasagem + ((i + (sorte(i, 2) - 0.5) * 0.6) / n) * VOLTA
        const comprimento = roda.comprimento * gomo.raio * (0.86 + 0.28 * sorte(i, 3))
        const ponta = roda.ponta * gomo.raio * (0.9 + 0.1 * sorte(i, 4)) - (par === 1 ? 0.03 * gomo.raio : 0)
        const pe = Math.max(0, ponta - comprimento)
        const virada = Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y
        const tom = roda.degrau + gomo.luz + DEGRAUS_DA_VIRADA * virada * roda.ponta + (sorte(i, 5) - 0.5) * 0.5
        const largura = roda.largura * gomo.raio * (0.86 + 0.28 * sorte(i, 8))
        folha(cx + Math.cos(a) * pe, cy + Math.sin(a) * pe, a + (sorte(i, 7) - 0.5) * roda.vira, comprimento, largura, (sorte(i, 9) - 0.5) * 0.4, tom, virada + gomo.luz > 0, r * 15 + i)
      }
    }
  })
  const sorte = daRoda(RODAS.length)
  for (let i = 0; i < SOLTAS; i += 1) {
    const a = ((i + sorte(i, 2)) / SOLTAS) * VOLTA
    const longe = 0.22 + 0.4 * sorte(i, 3)
    const virada = Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y
    const comprimento = gomo.raio * (0.36 + 0.1 * sorte(i, 4))
    const tom = 4 - 2.7 * longe + gomo.luz + DEGRAUS_DA_VIRADA * virada * longe + (sorte(i, 5) - 0.5) * 0.5
    folha(gomo.x + Math.cos(a) * longe * gomo.raio * 0.5, gomo.y + Math.sin(a) * longe * gomo.raio * 0.5, a + (sorte(i, 7) - 0.5) * 2, comprimento, comprimento * 0.84, (sorte(i, 9) - 0.5) * 0.5, tom, virada + gomo.luz > 0, 50 + i)
  }
}

function copa(id: string, nome: string, cores: CoresDaCopa): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 2,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      // O miolo: fecha o vão onde três gomos se encontram.
      cena.partes.push(c.peca(elipse(0, 0, RAIO * 0.6, RAIO * 0.6), { classe: 'folha', rgb: cores.escada[0] }, { bisel: 0, contorno: 0, tom: 0.92 }))
      gomosDaCopa(c.giro, c.semente).forEach((gomo, numero) => porGomo(c, cena, cores, gomo, numero))
    },
  })
}

export const carimbo = copa('copa-redonda', 'Copa redonda', VERDE)
/** A mesma copa em oliva, para misturar na mata: uma quente para cada 4 a 6 verdes. */
export const oliva = copa('copa-redonda-oliva', 'Copa redonda oliva', OLIVA)

export const paleta: readonly Rgb[] = [...VERDE.escada, VERDE.quente, ...OLIVA.escada, OLIVA.quente]
