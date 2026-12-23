/**
 * CORDÃO DE HERA (22/12/2026): o fio de folhinhas que corre pela fenda da pedra, pelo muro ou pela viga, visto de cima.
 * Como lê a 25% de zoom: um traço verde miúdo que engrossa e afina, com pontas soltas para os lados.
 *
 * O CORRIDO é um módulo de 1,2 casa para riscar no modo Traço (`lib/tracoDoFio.ts`). São quatro desenhos, e o fio de todos
 * entra e sai no meio da altura do quadro, na horizontal: qualquer um emenda em qualquer outro, também de trás para a
 * frente. O giro só vira o desenho; quem o escolhe é o id de cada módulo. O que muda de um para o outro é o lugar onde a
 * folhagem engrossa e onde o fio aparece, porque é isso que o olho conta numa linha comprida.
 *
 * O TUFO DA QUINA cobre as duas pontas do fio onde o risco dobra. São hastes que se cruzam fora do meio: folhas em roda,
 * de um centro só, liam como flor.
 *
 * O cheio no meio e o de ramo têm 2 casas e marca forte: pousam-se um a um, por cima do corrido, e não se riscam.
 *
 * O que não serviu: o giro escolher o desenho (a reta repetia o mesmo a cada passo, como festão); toda peça engrossar no
 * meio (com quatro desenhos ou com um, a linha virava um colar de contas); e módulo de 2 casas no traço, comprido demais
 * para a curva.
 */
import type { Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { folhasDaHaste, haste, porHaste, porHera, SECA_DA_HERA, tonsDaHera, VERDE_DA_HERA, type CoresDaHera, type FeitioDaHera, type FolhaDeHera, type Haste } from './_hera'
import { CORDAO, CORDAO_SECO, CORDAO_TRES_PONTAS } from './daTabela/tipos'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Px entre dois pontos do fio: o mesmo passo das hastes. */
const PASSO = 2

interface NaPilha {
  readonly folha: FolhaDeHera
  /** De 0 (rente ao chão) a 1 (em cima de todas). */
  readonly alto: number
  readonly nova: number
}

/** As folhas, da mais baixa à mais alta; quem está em cima é mais claro. */
function porPilha(c: ContextoDoCarimbo, cena: Cena, pilha: NaPilha[], cores: CoresDaHera, semente: number): void {
  pilha.sort((a, b) => a.alto - b.alto)
  for (const { folha, alto, nova } of pilha) {
    const daVirada = Math.cos(folha.rumo) * LUZ_X + Math.sin(folha.rumo) * LUZ_Y
    const clarao = ruido(folha.x * 0.08 + semente * 3.3, folha.y * 0.08 + 7)
    const tom = 1.3 + 3 * alto + 1.4 * clarao + 0.6 * daVirada
    porHera(c, cena, folha, tonsDaHera(cores, Math.round(tom * 2) / 2, nova), { fio: folha.feitio === 'redonda' ? 0.4 : 0.5, alto: 1.3 + alto })
  }
}

const girada = (h: Haste, giro: number): Haste => {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return { pontos: h.pontos.map(([x, y]): Ponto => [x * co - y * si, x * si + y * co]), rumos: h.rumos.map((r) => r + giro) }
}

/** O fio deitado de -meia a +meia, na altura que `y` diz em cada lugar (0 a 1). */
function fioDeitado(meia: number, y: (t: number) => number): Haste {
  const passos = Math.round((2 * meia) / PASSO)
  const pontos = Array.from({ length: passos + 1 }, (_, i): Ponto => [-meia + (2 * meia * i) / passos, y(i / passos)])
  const rumos = pontos.map((_, i) => {
    const a = pontos[Math.max(0, i - 1)]
    const b = pontos[Math.min(passos, i + 1)]
    return Math.atan2(b[1] - a[1], b[0] - a[0])
  })
  return { pontos, rumos }
}

// ---------- o corrido, de riscar ----------

/** Um desenho do corrido. O lugar vai de 0 a 1 ao longo do fio. */
interface DesenhoDoFio {
  /** Quanto o fio sobe e desce (px): a onda larga e a curta. */
  readonly onda: readonly [number, number]
  /** Onde a folhagem engrossa (força positiva) e onde o fio aparece (negativa): o lugar, a meia largura e a força. */
  readonly folhagem: ReadonlyArray<readonly [number, number, number]>
  /** As pontas soltas: de onde cada uma larga o fio, para que lado, o comprimento (px) e quanto ela vira. */
  readonly pontas: ReadonlyArray<readonly [number, 1 | -1, number, number]>
}

const DESENHOS: readonly DesenhoDoFio[] = [
  { onda: [2.8, 0.9], folhagem: [[0.3, 0.13, 0.6], [0.72, 0.12, -0.45]], pontas: [[0.18, -1, 9, 0.6], [0.4, 1, 12, -0.5], [0.64, -1, 7, 0.4], [0.88, 1, 8, 0.5]] },
  { onda: [-2.4, 1.1], folhagem: [[0.18, 0.1, -0.4], [0.66, 0.15, 0.55]], pontas: [[0.1, 1, 8, -0.4], [0.3, -1, 13, 0.7], [0.58, 1, 8, 0.5], [0.8, -1, 10, -0.6]] },
  { onda: [1.8, -1.3], folhagem: [[0.48, 0.16, -0.45], [0.84, 0.09, 0.4]], pontas: [[0.16, 1, 10, 0.6], [0.36, -1, 8, -0.4], [0.62, 1, 14, -0.8], [0.9, -1, 7, 0.4]] },
  { onda: [-3, -0.8], folhagem: [[0.14, 0.09, 0.35], [0.46, 0.1, 0.5], [0.78, 0.11, -0.4]], pontas: [[0.08, -1, 8, 0.5], [0.34, 1, 9, 0.6], [0.54, -1, 12, -0.6], [0.66, 1, 7, 0.4], [0.87, 1, 9, -0.5]] },
]

interface Corrido {
  readonly feitio: FeitioDaHera
  readonly cores: CoresDaHera
  /** O comprimento da folha onde a folhagem é rala e onde é cheia (px). */
  readonly folha: readonly [number, number]
  /** 1 = a folhagem de sempre; menos que isso, mais fio à mostra. */
  readonly cobre: number
}

const CASAS_DO_CORRIDO = 1.2
/** Do meio do quadro a cada ponta do fio (px). No traço os módulos ficam a 0,8 do tamanho, ponta com ponta. */
const MEIA_DO_CORRIDO = 26.2
/** Px entre duas folhas do fio, antes de a folhagem ralear. */
const VAO_DO_CORRIDO = 2
/** A folhagem nas pontas do módulo e onde nenhum desenho mexe nela (0 = nada, 1 = cheia). */
const FOLHAGEM_DE_BASE = 0.5
/** Folhas a mais, fora do fio, num engrossado de força 1. */
const FOLHAS_DO_ENGROSSADO = 16

function montarCorrido(c: ContextoDoCarimbo, cena: Cena, j: Corrido): void {
  cena.corDoPiso = PISO_DA_FOLHA
  // A variante traz os dois: o rumo (já no `c.giro`) e o desenho. O mesmo desenho nos oito rumos é o mesmo ramo, só virado.
  const qual = Math.floor(c.semente / 8) % DESENHOS.length
  const desenho = DESENHOS[qual]
  const sorte = sorteioDaPeca(qual, 16600)
  const [larga, curta] = desenho.onda
  const fio = girada(
    fioDeitado(MEIA_DO_CORRIDO, (t) => Math.sin(Math.PI * t) ** 2 * (larga * Math.sin(VOLTA * t + 0.5) + curta * Math.sin(VOLTA * 2 * t))),
    c.giro,
  )
  const folhagem = (t: number): number =>
    Math.max(0.08, Math.min(1.1, j.cobre * desenho.folhagem.reduce((soma, [onde, meia, forca]) => soma + forca * Math.exp(-(((t - onde) / meia) ** 2)), FOLHAGEM_DE_BASE)))
  const [pequena, grande] = j.folha
  const pilha: NaPilha[] = []
  porHaste(c, cena, fio, j.cores.haste, 0.75, 3)
  folhasDaHaste(fio, { feitio: j.feitio, vao: [VAO_DO_CORRIDO, VAO_DO_CORRIDO], tamanho: [1, 1], abre: 1.05, semente: 900 + qual * 90 }).forEach(({ folha, ponta }, n) => {
    const cheia = folhagem(ponta)
    if (sorte(n, 1) > 0.25 + 1.2 * cheia) return
    const tamanho = (pequena + (grande - pequena) * cheia) * (0.72 + 0.44 * sorte(n, 4))
    pilha.push({ folha: { ...folha, comprimento: folha.comprimento * tamanho }, alto: (0.2 + 0.6 * sorte(n, 2)) * (0.6 + 0.4 * cheia), nova: sorte(n, 3) < 0.2 ? 0.8 : 0 })
  })
  desenho.folhagem.forEach(([onde, meia, forca], q) => {
    for (let i = 0; i < Math.round(FOLHAS_DO_ENGROSSADO * forca * j.cobre); i += 1) {
      const n = 300 + q * 40 + i
      const [x, y] = fio.pontos[Math.round((fio.pontos.length - 1) * Math.min(1, Math.max(0, onde + 2.1 * meia * (sorte(n, 1) + sorte(n, 2) - 1))))]
      const longe = (sorte(n, 3) + sorte(n, 4) - 1) * 7.5
      const rumo = c.giro + (longe >= 0 ? 1 : -1) * Math.PI * (0.22 + 0.5 * sorte(n, 5))
      pilha.push({
        folha: { feitio: j.feitio, x: x - Math.sin(c.giro) * longe, y: y + Math.cos(c.giro) * longe, rumo, comprimento: grande * (0.7 + 0.34 * sorte(n, 6)), semente: 7000 + n },
        alto: 1 - Math.abs(longe) / 10,
        nova: 0,
      })
    }
  })
  desenho.pontas.forEach(([onde, lado, comprimento, vira], i) => {
    const em = Math.round((fio.pontos.length - 1) * onde)
    const [x, y] = fio.pontos[em]
    const h = haste({ x, y, rumo: fio.rumos[em] + lado * (0.6 + 0.6 * sorte(100 + i, 1)), comprimento, vira, treme: 0.5, numero: qual * 20 + i })
    porHaste(c, cena, h, j.cores.haste, 0.55, 10 + i)
    for (const { folha, ponta } of folhasDaHaste(h, { feitio: j.feitio, vao: [2.3, 3], tamanho: [grande * 0.86, pequena * 0.82], abre: 0.95, semente: 900 + qual * 90 + 10 + i })) {
      pilha.push({ folha, alto: 0.55 * (1 - ponta) + 0.25 * sorte(200 + i, 5), nova: ponta > 0.7 ? 0.75 : 0 })
    }
  })
  porPilha(c, cena, pilha, j.cores, qual)
}

// ---------- o tufo da quina ----------

const CASAS_DO_TUFO = 0.8
/** O rumo e o desvio do meio (px) de cada haste do tufo: nenhuma passa pelo centro, e duas nunca abrem o mesmo ângulo. */
const HASTES_DO_TUFO: ReadonlyArray<readonly [number, number]> = [[0.2, 3.2], [1.25, -2.6], [2.5, 2.2], [3.9, 4.2], [5.2, -3.4]]

function montarTufo(c: ContextoDoCarimbo, cena: Cena, j: Corrido): void {
  cena.corDoPiso = PISO_DA_FOLHA
  const sorte = sorteioDaPeca(c.semente, 16700)
  const [pequena, grande] = j.folha
  const pilha: NaPilha[] = []
  HASTES_DO_TUFO.forEach(([deitada, desvio], i) => {
    const rumo = c.giro + deitada + (sorte(i, 1) - 0.5) * 0.7
    const comprimento = 20 + 8 * sorte(i, 2)
    const vira = (sorte(i, 3) - 0.5) * 1.1
    const x = -Math.cos(rumo) * comprimento * 0.42 - Math.sin(rumo) * desvio
    const y = -Math.sin(rumo) * comprimento * 0.42 + Math.cos(rumo) * desvio
    const h = haste({ x, y, rumo: rumo - vira / 2, comprimento, vira, treme: 0.6, numero: 700 + c.semente * 20 + i })
    porHaste(c, cena, h, j.cores.haste, 0.6, 10 + i)
    for (const { folha, ponta } of folhasDaHaste(h, { feitio: j.feitio, vao: [2.6, 2.9], tamanho: [grande * 1.04, pequena * 0.9], abre: 1, semente: 5000 + c.semente * 90 + i })) {
      const meio = Math.sin(Math.PI * Math.min(1, ponta * 1.05))
      pilha.push({ folha, alto: 0.15 + 0.7 * meio + 0.15 * sorte(100 + i, 4), nova: ponta > 0.85 ? 0.7 : 0 })
    }
  })
  porPilha(c, cena, pilha, j.cores, c.semente)
}

// ---------- os que se pousam um a um ----------

interface Pousado {
  readonly casas: number
  readonly meia: number
  readonly folha: readonly [number, number]
  readonly vao: number
  /** Quantas pontas soltas saem para os lados, e o comprimento da maior (px). */
  readonly pontas: number
  readonly comprida: number
  /** Folhas a mais em volta do meio do fio. */
  readonly recheio: number
  /** O comprimento (px) do ramo que larga do meio e vai embora para um lado; 0 = sem ramo. */
  readonly ramo: number
}

/** Folhas a mais em cada ponta do fio. */
const NA_PONTA = 3

function montarPousado(c: ContextoDoCarimbo, cena: Cena, j: Pousado): void {
  cena.corDoPiso = PISO_DA_FOLHA
  const cores = VERDE_DA_HERA
  const feitio: FeitioDaHera = 'redonda'
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const sorte = sorteioDaPeca(c.semente, 16300)
  const daOnda = sorteioDaPeca(c.semente, 16100)
  const larga = (daOnda(0, 1) < 0.5 ? 1 : -1) * (0.8 + 1.4 * daOnda(0, 2))
  const curta = 1 + 0.9 * daOnda(0, 3)
  const fase = daOnda(0, 4) * VOLTA
  const fio = girada(
    fioDeitado(j.meia, (t) => larga * Math.sin(VOLTA * t) + curta * (Math.sin(VOLTA * 2 * t + fase) - Math.sin(fase))),
    c.giro,
  )
  const pilha: NaPilha[] = []
  porHaste(c, cena, fio, cores.haste, 0.75, 3)
  const [pequena, grande] = j.folha
  folhasDaHaste(fio, { feitio, vao: [j.vao, j.vao], tamanho: [1, 1], abre: 1.05, semente: c.semente * 90 }).forEach(({ folha, ponta }, n) => {
    const cheia = Math.sin(Math.PI * ponta) ** 0.8 * (0.75 + 0.5 * ruido(ponta * 7 + c.semente * 3.1, 2.2))
    // Folha miúda entre as grandes: todas do mesmo tamanho, o cordão lia como guirlanda de festa.
    const tamanho = (pequena + (grande - pequena) * cheia) * (0.72 + 0.44 * sorte(n, 4))
    pilha.push({ folha: { ...folha, comprimento: folha.comprimento * tamanho }, alto: 0.25 + 0.75 * sorte(n, 2), nova: sorte(n, 3) < 0.2 ? 0.8 : 0 })
  })
  /** Uma haste que larga do fio na altura `t` (0 a 1), com as folhas dela. */
  const brotar = (n: number, t: number, lado: number, abre: number, comprimento: number, vira: number): void => {
    const em = Math.round((fio.pontos.length - 1) * t)
    const [x, y] = fio.pontos[em]
    const h = haste({ x, y, rumo: fio.rumos[em] + lado * abre, comprimento, vira, treme: 0.6, numero: c.semente * 20 + n })
    porHaste(c, cena, h, cores.haste, 0.55, 10 + n)
    for (const { folha, ponta } of folhasDaHaste(h, { feitio, vao: [j.vao * 1.1, j.vao * 1.4], tamanho: [grande * 0.88, pequena * 0.85], abre: 0.95, semente: c.semente * 90 + 10 + n })) {
      pilha.push({ folha, alto: 0.6 * (1 - ponta) + 0.25 * sorte(200 + n, 5), nova: ponta > 0.7 ? 0.75 : 0 })
    }
  }
  for (let i = 0; i < j.pontas; i += 1) {
    const n = 100 + i
    const t = 0.08 + (0.84 * (i + 0.15 + 0.7 * sorte(n, 1))) / j.pontas
    brotar(i, t, i % 2 === c.semente % 2 ? 1 : -1, 0.5 + 0.7 * sorte(n, 2), j.comprida * (0.5 + 0.5 * sorte(n, 3)), (sorte(n, 4) - 0.5) * 1.2)
  }
  if (j.ramo > 0) {
    const lado = c.semente % 2 === 0 ? 1 : -1
    brotar(50, 0.3 + 0.14 * sorte(50, 1), lado, 0.75 + 0.25 * sorte(50, 2), j.ramo, -lado * 0.5)
  }
  for (let i = 0; i < NA_PONTA * 2; i += 1) {
    const n = 400 + i
    const [x, y] = fio.pontos[i % 2 === 0 ? 1 : fio.pontos.length - 2]
    const rumo = c.giro + (i % 2 === 0 ? Math.PI : 0) + (Math.floor(i / 2) - 1) * 1.15 + (sorte(n, 1) - 0.5) * 0.6
    pilha.push({ folha: { feitio, x: x + Math.cos(rumo) * 0.8, y: y + Math.sin(rumo) * 0.8, rumo, comprimento: pequena * (0.85 + 0.25 * sorte(n, 2)), semente: 8000 + n }, alto: 0.1 + 0.3 * sorte(n, 3), nova: 0 })
  }
  for (let i = 0; i < j.recheio; i += 1) {
    const n = 300 + i
    const t = 0.5 + 0.34 * (sorte(n, 1) + sorte(n, 2) - 1)
    const [x, y] = fio.pontos[Math.round((fio.pontos.length - 1) * t)]
    const longe = (sorte(n, 3) + sorte(n, 4) - 1) * 9
    const rumo = c.giro + (longe >= 0 ? 1 : -1) * Math.PI * (0.3 + 0.4 * sorte(n, 5))
    pilha.push({ folha: { feitio, x: x - si * longe, y: y + co * longe, rumo, comprimento: grande * (0.72 + 0.3 * sorte(n, 6)), semente: 7000 + n }, alto: 1 - Math.abs(longe) / 12, nova: 0 })
  }
  porPilha(c, cena, pilha, cores, c.semente)
}

// ---------- as fichas ----------

export type CordaoDeHera = CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'>

const VERDE: Corrido = { feitio: 'redonda', cores: VERDE_DA_HERA, folha: [6, 7.4], cobre: 1 }
const TRES: Corrido = { ...VERDE, feitio: 'tres', folha: [6.2, 7.8] }
const SECA: Corrido = { ...VERDE, cores: SECA_DA_HERA }

function corrido(id: string, nome: string, j: Corrido, traco: DefinicaoDeCarimbo['traco']): CordaoDeHera {
  return { ...carimboPintado({ id, nome, casas: CASAS_DO_CORRIDO, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montarCorrido(c, cena, j) }), traco }
}
const tufo = (id: string, nome: string, j: Corrido): CarimboPintado =>
  carimboPintado({ id, nome, casas: CASAS_DO_TUFO, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montarTufo(c, cena, j) })
const pousado = (id: string, nome: string, j: Pousado): CarimboPintado =>
  carimboPintado({ id, nome, casas: j.casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montarPousado(c, cena, j) })

export const carimbo = corrido('hera-em-cordao', 'Cordão de hera', VERDE, CORDAO)
export const tresPontas = corrido('hera-em-cordao-tres-pontas', 'Cordão de hera de três pontas', TRES, CORDAO_TRES_PONTAS)
export const falhado = corrido('hera-em-cordao-falhado', 'Cordão de hera falhado', { ...VERDE, cobre: 0.45 }, CORDAO)
export const seca = corrido('hera-em-cordao-seca', 'Cordão de hera seca', SECA, CORDAO_SECO)

export const quina = tufo('hera-em-cordao-quina', 'Tufo da quina do cordão', VERDE)
export const quinaTresPontas = tufo('hera-em-cordao-quina-tres-pontas', 'Tufo da quina de três pontas', TRES)
export const quinaSeca = tufo('hera-em-cordao-quina-seca', 'Tufo da quina seco', SECA)

const DE_DUAS_CASAS: Pousado = { casas: 2, meia: 48, folha: [5.4, 7.6], vao: 2.1, pontas: 7, comprida: 11, recheio: 0, ramo: 42 }
export const cheio = pousado('hera-em-cordao-cheio', 'Cordão de hera cheio no meio', { ...DE_DUAS_CASAS, pontas: 9, comprida: 15, recheio: 36, ramo: 0 })
export const comRamo = pousado('hera-em-cordao-ramo', 'Cordão de hera com ramo', DE_DUAS_CASAS)

export const paleta: readonly Rgb[] = [VERDE_DA_HERA, SECA_DA_HERA].flatMap((c) => [...c.escada, c.fio, c.nova, c.haste])
