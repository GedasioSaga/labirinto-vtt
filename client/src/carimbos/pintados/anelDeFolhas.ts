/**
 * FOLHAS EM VOLTA DA COPA (22/12/2026): a meia-lua de folhas que caiu em volta de uma árvore. Três ou quatro fecham a volta
 * e prendem a copa no chão. Como lê a 25% de zoom: um colar salpicado de cor quente, cheio no meio e ralo nas pontas.
 *
 * TEM LADO CERTO: o meio do carimbo fica na beira da copa, a 1,6 casa do meio da árvore, e o giro diz para que lado dela
 * ele vai (0 = à direita, 90 = embaixo). Os oito desenhos são os oito rumos do mesmo arco, uns mais cheios que os outros,
 * um com falha no meio. Por isso o CACHO de quatro folhas, que não tem lado e vai solto no campo, é outro carimbo.
 *
 * As folhas caem em ninhos: uma grande, de pontas, e as menores em volta. O lugar dos ninhos é escrito à mão em cada arco.
 * Sorteado, o arco perdia a curva e lia como folhas jogadas. A beira de dentro é firme, a de fora se desmancha.
 */
import type { Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca, VOLTA } from './_folha'
import { corDaFolha, LENHO, porFolhaCaida, type CorDaFolha, type Feitio } from './_folhaCaida'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASA = 56
const CASAS = 2.4
const RAIO = (CASAS * CASA) / 2
/** Do meio da árvore à beira da copa (px): o meio do carimbo cai em cima dela. */
const BEIRA_DA_COPA = 1.6 * CASA
/** Meia abertura do arco (radianos), vista do meio da árvore: quatro arcos fecham a volta. */
const ABERTURA = 0.7

interface CoresDaQueda {
  readonly folhas: readonly CorDaFolha[]
  readonly fundo: Rgb
}

const OUTONO: CoresDaQueda = {
  folhas: [corDaFolha('#c27d4e', '#935334', '#6f3e2b'), corDaFolha('#cea256', '#a87c42', '#835c36'), corDaFolha('#b86a53', '#8c4a3a', '#693629'), corDaFolha('#dcb665', '#b98a48', '#8f6638')],
  fundo: [0x5a, 0x40, 0x34],
}
const VERDE: CoresDaQueda = {
  folhas: [corDaFolha('#7b9c4f', '#557539', '#3f5a31'), corDaFolha('#8fae5a', '#668740', '#4a6534'), corDaFolha('#658a4b', '#456838', '#34502f'), corDaFolha('#b5b35c', '#8b8a42', '#686634')],
  fundo: PISO_DA_FOLHA,
}
const VINHO: CoresDaQueda = {
  folhas: [corDaFolha('#a35a55', '#7b3f42', '#5c3036'), corDaFolha('#b56d5f', '#8b4b45', '#683736'), corDaFolha('#8d4a55', '#693742', '#4f2a35'), corDaFolha('#c58a63', '#98614a', '#714538')],
  fundo: [0x55, 0x36, 0x38],
}
const FRIO: CoresDaQueda = {
  folhas: [corDaFolha('#8b9fb3', '#5f768f', '#465a71'), corDaFolha('#7089a6', '#4c678a', '#394f6c'), corDaFolha('#a4b1bc', '#788998', '#586876'), corDaFolha('#8b8ea6', '#626683', '#494c64')],
  fundo: [0x38, 0x48, 0x5e],
}
/** De cada cem folhas, até que número vai cada uma das cores. */
const MISTURA = [36, 68, 90, 100] as const

/** Um arco: os ninhos (onde, de -1, uma ponta, a 1, a outra; e quantas folhas) e as folhas que o vento levou para fora. */
interface Arco {
  readonly ninhos: readonly (readonly [onde: number, folhas: number])[]
  readonly soltas: number
}

const ARCOS: readonly Arco[] = [
  { ninhos: [[-0.88, 2], [-0.54, 4], [-0.18, 5], [0.16, 5], [0.5, 3], [0.84, 2]], soltas: 3 },
  { ninhos: [[-0.8, 1], [-0.42, 2], [-0.04, 4], [0.38, 2], [0.8, 1]], soltas: 2 },
  { ninhos: [[-0.9, 1], [-0.58, 4], [-0.24, 5], [0.44, 4], [0.8, 2]], soltas: 2 },
  { ninhos: [[-0.86, 2], [-0.5, 3], [-0.14, 5], [0.2, 4], [0.54, 4], [0.9, 1]], soltas: 3 },
  { ninhos: [[-0.84, 1], [-0.36, 3], [0.02, 3], [0.46, 3], [0.86, 1]], soltas: 2 },
  { ninhos: [[-0.86, 1], [-0.52, 4], [-0.16, 4], [0.18, 6], [0.52, 4], [0.88, 2]], soltas: 3 },
  { ninhos: [[-0.82, 2], [-0.46, 4], [0.2, 5], [0.56, 3], [0.9, 1]], soltas: 2 },
  { ninhos: [[-0.78, 1], [-0.4, 2], [0.06, 4], [0.44, 2], [0.84, 1]], soltas: 2 },
]

/** O raio (px) da folha grande de cada ninho, da pequena e da que o vento levou: o menor e o quanto varia. */
const GRANDE = [5.3, 2.1] as const
const PEQUENA = [3, 2] as const
const SOLTA = [2.9, 1.8] as const
/** Até onde o ninho se afasta da copa, e a folha que o vento levou: a queda rareia para fora (px). */
const FAIXA = 14
const LONGE = [15, 17] as const
/** Duas folhas chegam até esta fração da soma dos raios: folha não é disco, e a este ponto as pontas quase se tocam. */
const APERTO = 0.94
const TENTATIVAS = 24

interface Lugar {
  readonly x: number
  readonly y: number
  readonly raio: number
}

/** Quanto da largura da faixa sobra em cada ponto do arco: cheia no meio, fina nas pontas, como a lua. */
function gordura(onde: number): number {
  return Math.max(0, 1 - onde * onde)
}

function noArco(onde: number, fora: number): Ponto {
  return [Math.cos(onde * ABERTURA) * (BEIRA_DA_COPA + fora) - BEIRA_DA_COPA, Math.sin(onde * ABERTURA) * (BEIRA_DA_COPA + fora)]
}

/** Onde cai cada folha do arco, antes do giro. */
function lugaresDoArco(arco: Arco, semente: number): Lugar[] {
  const sorte = sorteioDaPeca(semente, 8300)
  const postas: Lugar[] = []
  const cabe = ([x, y]: Ponto, raio: number): boolean =>
    Math.hypot(x, y) + raio < RAIO * 0.98 && Math.hypot(x + BEIRA_DA_COPA, y) > BEIRA_DA_COPA - 3 && postas.every((p) => Math.hypot(p.x - x, p.y - y) > (p.raio + raio) * APERTO)
  const por = (raio: number, sorteado: (t: number) => Ponto): void => {
    for (let t = 0; t < TENTATIVAS; t += 1) {
      const p = sorteado(postas.length * TENTATIVAS + t)
      if (!cabe(p, raio)) continue
      postas.push({ x: p[0], y: p[1], raio })
      return
    }
  }
  const meios = arco.ninhos.map(([onde], i): Ponto => noArco(onde, 1 + FAIXA * gordura(onde) * sorte(i, 11) ** 1.4))
  meios.forEach((meio, i) => por(GRANDE[0] + GRANDE[1] * sorte(i, 12), () => meio))
  arco.ninhos.forEach(([, folhas], i) => {
    for (let k = 1; k < folhas; k += 1) {
      const raio = PEQUENA[0] + PEQUENA[1] * sorte(i * 9 + k, 13)
      por(raio, (n) => {
        const rumo = sorte(n, 14) * VOLTA
        const longe = (GRANDE[0] + raio) * 0.95 + 11 * sorte(n, 15) ** 1.7
        return [meios[i][0] + Math.cos(rumo) * longe, meios[i][1] + Math.sin(rumo) * longe]
      })
    }
  })
  for (let k = 0; k < arco.soltas; k += 1) {
    por(SOLTA[0] + SOLTA[1] * sorte(k, 16), (n) => {
      const onde = (sorte(n, 17) * 2 - 1) * 0.8
      return noArco(onde, (LONGE[0] + LONGE[1] * sorte(n, 18)) * (0.35 + 0.65 * gordura(onde)))
    })
  }
  return postas
}

/** A cor de cada folha anda pela mistura em passos iguais: sorteada, três vizinhas saíam da mesma cor. */
function corDa(cores: CoresDaQueda, i: number, semente: number): CorDaFolha {
  const t = ((0.17 + i * 0.618 + semente * 0.37) % 1) * 100
  return cores.folhas[Math.max(0, MISTURA.findIndex((ate) => t < ate))]
}

function porFolhas(c: ContextoDoCarimbo, cena: Cena, cores: CoresDaQueda, lugares: readonly Lugar[], salto: number): void {
  const sorte = sorteioDaPeca(c.semente, salto)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  cena.corDoPiso = cores.fundo
  // Da menor para a maior: onde duas pontas se cruzam, a grande fica por cima.
  const ordem = lugares.map((l, i) => ({ ...l, i })).sort((p, q) => p.raio - q.raio)
  for (const { x, y, raio, i } of ordem) {
    const feitio: Feitio = raio >= GRANDE[0] ? (sorte(i, 1) < 0.75 ? 'cinco' : 'tres') : sorte(i, 1) < 0.72 ? 'gota' : 'tres'
    const comprimento = raio * (feitio === 'gota' ? 2.05 : 1.72)
    porFolhaCaida(
      c,
      cena,
      {
        feitio,
        x: x * co - y * si,
        y: x * si + y * co,
        rumo: sorte(i, 2) * VOLTA,
        comprimento,
        largura: comprimento * (feitio === 'gota' ? 0.5 + 0.2 * sorte(i, 3) : 1.08 + 0.2 * sorte(i, 3)),
        curva: (sorte(i, 4) - 0.5) * 0.36,
        tomba: (sorte(i, 5) - 0.5) * 0.5,
        semente: 1 + i,
      },
      corDa(cores, i, c.semente),
    )
  }
}

function anel(id: string, nome: string, cores: CoresDaQueda): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => porFolhas(c, cena, cores, lugaresDoArco(ARCOS[c.semente % ARCOS.length], c.semente), 8400),
  })
}

// ---------- o cacho solto ----------

const CASAS_DO_CACHO = 0.9
/** As quatro folhas: a grande e as três encostadas nela (raio em px, quantos graus depois da anterior e a folga entre as duas). */
const DO_CACHO = [
  { raio: 6.9, depois: 0, folga: 0 },
  { raio: 5.4, depois: 0, folga: 0 },
  { raio: 4.3, depois: 124, folga: 0.6 },
  { raio: 3.4, depois: 108, folga: 4.2 },
] as const

function lugaresDoCacho(semente: number): Lugar[] {
  const sorte = sorteioDaPeca(semente, 8500)
  const [grande, ...outras] = DO_CACHO
  const primeiro = sorte(0, 1) * VOLTA
  // A grande fica do lado oposto ao da segunda: o cacho inteiro sai no meio do carimbo.
  const meio: Ponto = [-Math.cos(primeiro) * 4, -Math.sin(primeiro) * 4]
  let rumo = primeiro
  return [
    { x: meio[0], y: meio[1], raio: grande.raio },
    ...outras.map(({ raio, depois, folga }, i) => {
      rumo += ((depois + (sorte(i, 2) - 0.5) * 44) * Math.PI) / 180
      const longe = grande.raio + raio + folga + 1.2 * sorte(i, 3)
      return { x: meio[0] + Math.cos(rumo) * longe, y: meio[1] + Math.sin(rumo) * longe, raio }
    }),
  ]
}

export const carimbo = anel('anel-de-folhas', 'Folhas em volta da copa', OUTONO)
export const verde = anel('anel-de-folhas-verde', 'Folhas verdes em volta da copa', VERDE)
export const vinho = anel('anel-de-folhas-vinho', 'Folhas cor de vinho em volta da copa', VINHO)
export const frio = anel('anel-de-folhas-frio', 'Folhas azuladas em volta da copa', FRIO)

/** Quatro folhas juntas, sem lado certo, para soltar no campo. */
export const cacho = carimboPintado({
  id: 'anel-de-folhas-cacho',
  nome: 'Cacho de folhas caídas',
  casas: CASAS_DO_CACHO,
  altura: 0,
  sombra: 'nenhuma',
  montar: (c, cena) => porFolhas(c, cena, OUTONO, lugaresDoCacho(c.semente), 8600),
})

export const paleta: readonly Rgb[] = [...[OUTONO, VERDE, VINHO, FRIO].flatMap((q) => q.folhas.flatMap((f) => [f.claro, f.escuro, f.beira])), LENHO]
