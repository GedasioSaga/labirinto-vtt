/**
 * PAPÉIS SOLTOS (22/12/2026): folhas que alguém deixou cair, cada uma num giro, com a orelha, a ponta levantando do chão
 * e a escrita em linhas marrons. Vão em escritório revirado, biblioteca, sala de aula, arquivo, cela. Como lê a 25% de
 * zoom: três a cinco retângulos creme de bico, com a sombra firme de um lado; a escrita some.
 *
 * Fica pequeno de propósito (a folha tem de 0,2 a 0,3 casa): maior, lia como documento para clicar. O que faz a folha ser
 * folha está em `_papelNoChao.ts`; aqui estão os arranjos, escritos um a um: dois ou três papéis se cobrem e um fica
 * de fora, porque a distâncias iguais eles liam como confete. É rente ao chão: a sombra é pintada aqui.
 */
import { hash, type Rgb } from '../../texturas/ruido'
import { ESCURO_DO_PAPEL } from '../../texturas/meioTermo/moveis/apoioDosLivrosEPapeis'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import {
  CORES_DO_PAPEL, escritaBorrada, escritoNaFolha, noArranjo, PAPEIS, porAmassada, porBola, porMolhada, porPapel, porUmidade,
  type CorDoPapel, type Ergue, type Escrito, type Molhada, type Orelha, type Quina, type Vinco,
} from './_papelNoChao'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Os meios lados de cada tamanho de folha (px): a grande, a média, a estreita do leque, o bilhete, a tira e a deitada. */
const TAMANHOS = { g: [6.2, 8.4], m: [5.4, 7.4], e: [4.6, 7.6], p: [4.3, 5.5], t: [3.6, 7.8], d: [7.6, 5.4] } as const
type Tamanho = keyof typeof TAMANHOS

interface Detalhe {
  readonly orelha?: Orelha
  readonly ergue?: readonly Ergue[]
  readonly vincos?: readonly Vinco[]
  readonly rasgado?: readonly Quina[]
  readonly enrola?: Quina
}

/** Uma folha: o meio (px, com o carimbo sem giro), o giro em graus, o tamanho, o que tem escrito e a cor. A última é a de cima. */
type Largada = readonly [x: number, y: number, graus: number, tamanho: Tamanho, escrito: Escrito, cor: CorDoPapel, detalhe?: Detalhe]
type Arranjo = readonly Largada[]

/** A carta dobrada em três: dois vincos de lado a lado, um para cima e um para baixo. */
const EM_TRES: readonly Vinco[] = [[0, -2.8, 0, 0.3], [0, 2.8, 0, -0.3]]
const AO_MEIO: readonly Vinco[] = [[0, 0, 0, 0.36]]

const UMA: readonly Arranjo[] = [
  [[0, 0, -12, 'g', 'carta', 'novo', { orelha: [1, 4.4, 4], ergue: [[70, 2.2, 0.1]] }]],
  [[0, 0, 22, 'm', 'lista', 'creme', { orelha: [0, 3.6, 4.4], ergue: [[30, 2.4, 0]] }]],
  [[0, 0, -28, 'g', 'lacrada', 'novo', { vincos: EM_TRES, ergue: [[90, 2, 0.4]] }]],
  [[0, 0, 9, 'g', 'pagina', 'velho', { rasgado: [3], orelha: [2, 4, 4.6], ergue: [[-60, 1.8, 0.2]] }]],
  [[0, 0, 34, 'd', 'esboco', 'creme', { enrola: 1, ergue: [[180, 1.4, 0.3]] }]],
  [[0, 0, -19, 'g', 'contas', 'novo', { vincos: AO_MEIO, ergue: [[45, 2, 0.2]] }]],
  [[0, 0, 16, 'g', 'verso', 'pardo', { orelha: [1, 5.6, 5], ergue: [[120, 2.4, 0]] }]],
  [[0, 0, -40, 'g', 'carta', 'creme', { enrola: 2, orelha: [0, 3.4, 3.8] }]],
]

const EM_CRUZ: readonly Arranjo[] = [
  [[4.5, 2.5, 66, 'm', 'verso', 'velho'], [-2.5, -1, -16, 'g', 'carta', 'novo', { orelha: [1, 4.4, 4] }]],
  [[-4, 3, -46, 'g', 'pagina', 'creme', { rasgado: [1] }], [3.5, -2, 30, 'm', 'lista', 'novo', { orelha: [0, 3.4, 4] }]],
  [[-2, -4, 8, 'm', 'contas', 'velho'], [1, 3, 78, 'g', 'carta', 'creme', { ergue: [[90, 2.4, 0]] }]],
  [[5, 1, 122, 'm', 'lista', 'pardo'], [-2.5, 0, 34, 'g', 'lacrada', 'novo', { vincos: EM_TRES }]],
  [[-3, 3, 70, 't', 'lista', 'creme'], [2, -1.5, -8, 'g', 'esboco', 'novo', { orelha: [3, 4, 4.4] }]],
  [[3, 4, 52, 'm', 'carta', 'velho', { orelha: [2, 3.6, 3.6] }], [-2.5, -2.5, -30, 'g', 'verso', 'creme', { orelha: [1, 5, 4.4] }]],
  [[-4, 1, -66, 'g', 'carta', 'creme'], [3.5, -0.5, 6, 'm', 'contas', 'novo', { vincos: AO_MEIO }]],
  [[3, -4, 58, 'd', 'esboco', 'velho', { enrola: 1 }], [-2, 3, -22, 'g', 'pagina', 'novo', { rasgado: [3], orelha: [2, 4, 4] }]],
]

/** O leque: de onde ele abre, o raio até o meio das folhas e o giro de cada uma, da de baixo para a de cima. */
interface Leque {
  readonly pe: readonly [number, number]
  readonly raio: number
  readonly folhas: readonly (readonly [graus: number, sai: number, tamanho: Tamanho, escrito: Escrito, cor: CorDoPapel, detalhe?: Detalhe])[]
}

const LEQUES: readonly Leque[] = [
  { pe: [0, 9], raio: 10.4, folhas: [[-47, 0, 'e', 'lista', 'pardo'], [-16, 0.8, 'e', 'contas', 'velho'], [14, 0.2, 'e', 'pagina', 'creme'], [46, 0, 'e', 'carta', 'novo', { orelha: [1, 3.4, 3.4] }]] },
  { pe: [1, 9], raio: 10, folhas: [[50, 0.6, 'e', 'verso', 'velho'], [20, 0, 'e', 'carta', 'creme'], [-12, 0.8, 'e', 'lista', 'pardo'], [-44, 0, 'e', 'esboco', 'novo', { orelha: [0, 3.4, 3.6] }]] },
  { pe: [-3, 8], raio: 10.2, folhas: [[-40, 0, 'e', 'carta', 'velho'], [-9, 0, 'e', 'pagina', 'pardo'], [23, 1.2, 'e', 'verso', 'creme'], [56, 0, 'e', 'lacrada', 'novo', { ergue: [[-90, 2.2, 0.1]] }]] },
  { pe: [0, 10], raio: 10.6, folhas: [[-52, 0.8, 'e', 'lista', 'velho'], [-20, 0, 'e', 'carta', 'creme'], [11, 1.4, 'e', 'contas', 'pardo', { orelha: [1, 3.4, 3.8] }], [42, 0, 'e', 'lista', 'novo']] },
  { pe: [2, 9], raio: 10, folhas: [[58, 0, 'e', 'pagina', 'pardo'], [27, 1, 'e', 'carta', 'velho'], [-4, 0, 'e', 'verso', 'creme', { orelha: [0, 3.6, 3.6] }], [-37, 0.6, 'e', 'lista', 'novo']] },
  { pe: [-1, 9.5], raio: 10.4, folhas: [[-60, 0, 'e', 'esboco', 'velho'], [-28, 0.8, 'e', 'carta', 'creme'], [5, 0, 'e', 'lista', 'velho'], [37, 0.4, 'e', 'carta', 'novo', { orelha: [2, 3.6, 3.6] }]] },
  { pe: [0, 9], raio: 10.2, folhas: [[47, 0, 'e', 'carta', 'pardo'], [16, 0, 'e', 'contas', 'creme'], [-15, 1.2, 'e', 'lacrada', 'novo'], [-48, 0, 'e', 'verso', 'velho', { orelha: [0, 3.6, 3.4] }]] },
  { pe: [1, 10], raio: 10.6, folhas: [[-44, 0.6, 'e', 'pagina', 'velho', { rasgado: [3] }], [-13, 0, 'e', 'lista', 'creme'], [18, 1, 'e', 'esboco', 'pardo'], [50, 0, 'e', 'carta', 'novo', { orelha: [1, 3.4, 3.6] }]] },
]

const MISTURA: readonly Arranjo[] = [
  // Duas cobertas e um bilhete que voou.
  [[6, 6, 40, 'm', 'lista', 'velho'], [-6, 1, -12, 'g', 'carta', 'novo', { orelha: [1, 4.4, 4] }], [13, -14, 72, 'p', 'esboco', 'creme', { ergue: [[0, 2.2, 0]] }]],
  // Três em escada, e o bilhete embaixo.
  [[-7, -9, -40, 'm', 'verso', 'pardo'], [2, 1, 14, 'g', 'pagina', 'creme', { rasgado: [3] }], [-15, 9, 66, 'p', 'lista', 'novo', { orelha: [1, 3, 3] }], [12, 11, -24, 'm', 'contas', 'velho', { enrola: 1 }]],
  // A pilha escorregada: quatro quase no mesmo lugar.
  [[-2, -10, 82, 'm', 'contas', 'velho'], [7, -3, -34, 'm', 'carta', 'creme', { orelha: [2, 3.6, 3.6] }], [-7, 4, 18, 'g', 'lacrada', 'novo', { vincos: EM_TRES }], [12, 15, 108, 't', 'lista', 'pardo']],
  // Duas em V e uma sozinha.
  [[-9, 1, 56, 'g', 'carta', 'velho'], [2, -5, -8, 'g', 'lista', 'novo', { orelha: [0, 4, 4.4] }], [14, 13, 28, 'm', 'verso', 'creme', { orelha: [1, 4.4, 4] }]],
  // Cinco: o monte no meio, com as beiradas para todo lado.
  [[10, -8, 24, 'm', 'pagina', 'creme'], [-4, -9, -58, 'm', 'carta', 'pardo'], [-10, 6, -16, 'm', 'esboco', 'novo', { orelha: [3, 3.6, 4] }], [4, 4, 46, 'g', 'contas', 'creme'], [18, 7, -74, 'p', 'verso', 'novo']],
  // Uma fila que o vento levou.
  [[-13, 9, 74, 'm', 'pagina', 'velho', { rasgado: [1] }], [-4, 1, 26, 'm', 'carta', 'novo', { orelha: [1, 3.8, 3.8] }], [6, -6, -30, 'm', 'lista', 'creme', { ergue: [[-90, 2.4, 0]] }], [15, -14, 12, 'p', 'esboco', 'pardo']],
  // Três cobertas com a grande por cima, e o bilhete longe.
  [[8, 5, -46, 'm', 'lista', 'creme'], [6, -10, 62, 'm', 'carta', 'velho'], [-5, -3, 10, 'g', 'verso', 'pardo', { orelha: [1, 5, 4.4] }], [-12, 16, -76, 'p', 'contas', 'novo', { orelha: [0, 3, 3] }]],
  // O leque desfeito.
  [[-12, 4, -52, 'm', 'carta', 'creme'], [-5, -4, -18, 'm', 'lista', 'velho'], [6, -5, 20, 'g', 'carta', 'novo', { vincos: AO_MEIO }], [11, 11, 84, 'm', 'verso', 'creme', { orelha: [2, 4.2, 4] }]],
]

/** Dez folhas: a maior parte num monte escorrido, as outras saindo dele. Com as dez a distâncias iguais, era confete. */
const TAPETE: readonly Arranjo[] = [
  [[-19, -6, 40, 'm', 'verso', 'pardo'], [-12, 7, -24, 'g', 'pagina', 'velho'], [-7, -7, 14, 'm', 'lista', 'velho'], [5, 9, 78, 'm', 'contas', 'creme'], [9, -10, -40, 'm', 'carta', 'velho'], [-1, 0, -10, 'g', 'carta', 'creme'], [12, 1, 26, 'g', 'lista', 'novo', { orelha: [1, 4, 4] }], [21, -14, 62, 'p', 'esboco', 'creme'], [-4, 21, 12, 'p', 'verso', 'novo', { orelha: [0, 3, 3] }], [22, 14, -36, 'm', 'carta', 'novo', { orelha: [2, 3.6, 3.6] }]],
  [[14, -18, 18, 'm', 'pagina', 'velho'], [6, -9, 72, 'g', 'carta', 'pardo'], [-4, -15, -28, 'm', 'lista', 'creme'], [13, 0, -58, 'm', 'verso', 'velho'], [-3, 1, 32, 'g', 'contas', 'creme'], [5, 9, -12, 'g', 'lacrada', 'novo', { vincos: EM_TRES }], [-8, 14, 54, 'm', 'carta', 'velho'], [-19, 4, -6, 'm', 'esboco', 'novo', { orelha: [0, 3.6, 4] }], [-21, 18, 80, 'p', 'lista', 'creme'], [23, 12, 40, 'p', 'verso', 'creme', { orelha: [2, 3, 3] }]],
  [[-20, 14, 58, 'm', 'carta', 'velho'], [-14, 5, -14, 'm', 'verso', 'pardo'], [-5, 9, 82, 'g', 'lista', 'velho'], [-6, -3, 22, 'g', 'pagina', 'creme', { rasgado: [3] }], [5, 4, -34, 'm', 'contas', 'creme'], [4, -9, 60, 'm', 'carta', 'novo'], [15, -5, 4, 'g', 'lista', 'novo', { orelha: [1, 4.2, 4] }], [15, -19, -50, 'm', 'esboco', 'velho'], [-12, -19, 34, 'p', 'verso', 'novo', { orelha: [1, 3, 3] }], [14, 18, -72, 'p', 'contas', 'creme']],
  [[2, -21, 86, 'm', 'lista', 'velho'], [-10, -14, -36, 'm', 'pagina', 'creme'], [9, -11, 18, 'g', 'verso', 'pardo', { orelha: [1, 5, 4.4] }], [-15, -2, 48, 'm', 'carta', 'velho'], [-2, -4, -8, 'g', 'contas', 'creme'], [12, 3, -56, 'm', 'lista', 'novo'], [-9, 10, 28, 'm', 'carta', 'novo'], [4, 14, -20, 'g', 'carta', 'creme', { orelha: [2, 4, 4] }], [21, 14, 66, 'p', 'esboco', 'novo'], [-22, 16, -10, 'p', 'lista', 'creme']],
  [[-22, -10, 20, 'm', 'verso', 'velho'], [-13, -13, -50, 'm', 'carta', 'pardo'], [-13, 0, 70, 'g', 'lista', 'velho'], [-3, -8, 8, 'm', 'pagina', 'creme'], [2, 5, -26, 'g', 'contas', 'creme'], [10, -4, 44, 'm', 'carta', 'novo'], [13, 10, 84, 'm', 'lista', 'velho'], [20, 1, -14, 'm', 'lacrada', 'novo', { ergue: [[60, 2.2, 0]] }], [-10, 17, 36, 'p', 'verso', 'novo', { orelha: [3, 3, 3] }], [17, -20, -62, 'p', 'esboco', 'creme']],
  [[8, 20, 74, 'm', 'contas', 'velho'], [-4, 14, -18, 'g', 'carta', 'velho'], [12, 9, 28, 'm', 'lista', 'creme'], [-14, 5, 52, 'm', 'verso', 'pardo', { orelha: [2, 4.4, 4] }], [1, 2, -34, 'g', 'pagina', 'creme', { rasgado: [1] }], [13, -4, -4, 'm', 'carta', 'novo'], [-8, -8, 10, 'g', 'carta', 'novo', { vincos: AO_MEIO }], [4, -16, 62, 'm', 'lista', 'velho'], [-22, -14, -40, 'p', 'verso', 'creme'], [22, -17, 26, 'p', 'esboco', 'novo', { orelha: [1, 3, 3] }]],
  [[-8, 20, 34, 'm', 'carta', 'velho'], [4, 14, -46, 'g', 'verso', 'pardo'], [-16, 9, 6, 'm', 'lista', 'velho'], [-5, 5, 68, 'm', 'pagina', 'creme'], [11, 3, 16, 'g', 'contas', 'creme'], [-12, -5, -30, 'm', 'esboco', 'novo'], [1, -7, -12, 'g', 'carta', 'novo', { orelha: [0, 4.2, 4.2] }], [14, -12, 50, 'm', 'lista', 'velho', { enrola: 2 }], [22, 14, -66, 'p', 'verso', 'creme'], [-20, -18, 24, 'p', 'carta', 'creme']],
  [[20, 4, 56, 'm', 'lista', 'pardo'], [11, 13, -22, 'm', 'carta', 'velho'], [13, -7, 80, 'g', 'verso', 'velho'], [1, 9, 24, 'g', 'pagina', 'creme'], [3, -14, -10, 'm', 'contas', 'velho'], [-2, -2, 46, 'g', 'carta', 'creme'], [-12, 7, -36, 'm', 'lista', 'novo', { orelha: [3, 3.6, 3.6] }], [-11, -9, 12, 'g', 'lacrada', 'novo', { vincos: EM_TRES }], [-22, 18, 72, 'p', 'esboco', 'creme'], [19, -20, -48, 'p', 'verso', 'novo', { orelha: [2, 3, 3] }]],
]

/** Uma coisa amassada: a folha meio aberta (`f`) ou a bola (`b`, com o raio em px). */
type Amasso = readonly ['f', x: number, y: number, graus: number, Tamanho, Escrito, CorDoPapel] | readonly ['b', x: number, y: number, graus: number, raio: number, CorDoPapel]

const AMASSADAS: readonly (readonly Amasso[])[] = [
  [['f', -4, 1, -16, 'g', 'carta', 'novo'], ['b', 9, 6, 20, 4.6, 'creme']],
  [['b', -1, 0, 0, 6.2, 'novo'], ['b', 10, -8, 50, 3.6, 'velho']],
  [['f', 2, -2, 40, 'g', 'lista', 'creme'], ['b', -10, 8, 80, 4.2, 'novo']],
  [['b', -7, -4, 10, 5.4, 'creme'], ['b', 6, 5, 70, 4.8, 'novo'], ['b', 7, -9, 30, 3.2, 'velho']],
  [['f', 0, 0, 12, 'g', 'contas', 'novo']],
  [['b', 5, -5, 0, 5, 'novo'], ['f', -5, 4, -48, 'm', 'carta', 'creme']],
  [['b', 0, 1, 40, 6.6, 'creme'], ['b', -11, -6, 0, 3.4, 'novo']],
  [['f', 4, 3, 24, 'm', 'lista', 'novo'], ['b', -8, -5, 90, 5, 'velho'], ['b', -5, 9, 15, 3.2, 'creme']],
]

/** As molhadas: o meio, o giro, o tamanho e a cor. */
type Ensopada = readonly [x: number, y: number, graus: number, Tamanho, CorDoPapel]

const MOLHADAS: readonly (readonly Ensopada[])[] = [
  [[5, 5, 38, 'm', 'velho'], [-5, -2, -14, 'g', 'creme']],
  [[0, 0, 20, 'g', 'creme']],
  [[-8, 6, 62, 'm', 'pardo'], [6, 6, 12, 'm', 'velho'], [-1, -7, -26, 'g', 'creme']],
  [[7, -4, -50, 'm', 'velho'], [-5, 3, 8, 'g', 'creme']],
  [[-6, -6, 30, 'm', 'creme'], [8, 4, -18, 'g', 'velho'], [-9, 10, 74, 'p', 'creme']],
  [[0, 2, -34, 'g', 'velho'], [9, -9, 24, 'p', 'creme']],
  [[-7, 0, 84, 'm', 'velho'], [5, -5, 16, 'm', 'creme'], [4, 10, -40, 'p', 'pardo']],
  [[3, -4, 46, 'g', 'creme'], [-8, 7, -8, 'm', 'velho']],
]

/** O número de cada folha, para o grão, o contorno e as palavras dela. */
const numero = (c: ContextoDoCarimbo, k: number): number => 7100 + c.semente * 37 + k * 5

/** O que o arranjo não escreve sai do sorteio: a ponta que levanta e, de vez em quando, a orelha. */
function daLinha(c: ContextoDoCarimbo, cena: Cena, [x, y, graus, tamanho, escrito, cor, detalhe = {}]: Largada, k: number): void {
  const [a, b] = TAMANHOS[tamanho]
  const sem = numero(c, k)
  const sorte = (i: number): number => hash(i, sem, 7001)
  const orelha: Orelha | undefined = detalhe.orelha ?? (sorte(1) < 0.3 ? [Math.floor(sorte(2) * 4) as Quina, a * (0.5 + 0.2 * sorte(3)), a * (0.5 + 0.2 * sorte(4))] : undefined)
  const ergue = detalhe.ergue ?? [[sorte(5) * 360, 1.4 + 1.1 * sorte(6), 0.1 + 0.25 * sorte(7)] as const]
  porPapel(c, cena, { ...noArranjo(c, x, y, graus), a, b, cor: PAPEIS[cor], sem, riscos: escritoNaFolha(escrito, a, b, sem), orelha, ergue, vincos: detalhe.vincos, rasgado: detalhe.rasgado, enrola: detalhe.enrola })
}

function doLeque({ pe: [px, py], raio, folhas }: Leque): Arranjo {
  return folhas.map(([graus, sai, tamanho, escrito, cor, detalhe]) => {
    const t = (graus * Math.PI) / 180
    return [px + Math.sin(t) * (raio + sai), py - Math.cos(t) * (raio + sai), graus, tamanho, escrito, cor, detalhe]
  })
}

function papeis(id: string, nome: string, casas: number, montar: (c: ContextoDoCarimbo, cena: Cena) => void): CarimboPintado {
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PAPEL
    montar(c, cena)
  } })
}

const soltos = (id: string, nome: string, casas: number, desenhos: readonly Arranjo[]): CarimboPintado =>
  papeis(id, nome, casas, (c, cena) => desenhos[c.semente % desenhos.length].forEach((folha, k) => daLinha(c, cena, folha, k)))

function montarAmassadas(c: ContextoDoCarimbo, cena: Cena): void {
  AMASSADAS[c.semente % AMASSADAS.length].forEach((q, k) => {
    const sem = numero(c, k) + 1
    const lugar = noArranjo(c, q[1], q[2], q[3])
    if (q[0] === 'b') porBola(c, cena, lugar, q[4], PAPEIS[q[5]], sem)
    else {
      const [a, b] = TAMANHOS[q[4]]
      porAmassada(c, cena, { ...lugar, a, b, cor: PAPEIS[q[6]], sem, riscos: escritoNaFolha(q[5], a, b, sem) })
    }
  })
}

function montarMolhadas(c: ContextoDoCarimbo, cena: Cena): void {
  const folhas = MOLHADAS[c.semente % MOLHADAS.length].map(([x, y, graus, tamanho, cor], k): Molhada => {
    const [a, b] = TAMANHOS[tamanho]
    const sem = numero(c, k) + 2
    return { ...noArranjo(c, x, y, graus), a, b, cor: PAPEIS[cor], sem, riscos: escritaBorrada(a, b, sem) }
  })
  porUmidade(c, cena, folhas, numero(c, 0))
  for (const q of folhas) porMolhada(c, cena, q)
}

export const carimbo = soltos('papeis-soltos', 'Papéis soltos', 1, MISTURA)
export const uma = soltos('papeis-soltos-uma', 'Folha solta', 0.45, UMA)
export const emCruz = soltos('papeis-soltos-em-cruz', 'Duas folhas em cruz', 0.6, EM_CRUZ)
export const leque = soltos('papeis-soltos-leque', 'Leque de papéis', 0.75, LEQUES.map(doLeque))
export const tapete = soltos('papeis-soltos-tapete', 'Tapete de papéis', 1.3, TAPETE)
export const amassada = papeis('papeis-soltos-amassada', 'Papel amassado', 0.65, montarAmassadas)
export const molhada = papeis('papeis-soltos-molhada', 'Papéis molhados', 0.75, montarMolhadas)

export const paleta: readonly Rgb[] = CORES_DO_PAPEL
