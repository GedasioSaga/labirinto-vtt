/**
 * LIVROS CAÍDOS (22/12/2026): de um a três livros velhos largados no chão, cada um num giro: fechado, aberto para cima ou
 * de bruços. Vão ao pé da estante, na biblioteca saqueada, no quarto revirado, embaixo da mesa. Como lê a 25% de zoom:
 * um a três retângulos de cor apagada (azul, musgo, vinho) com um fio creme de um lado; o ouro e a escrita somem.
 *
 * O que faz o livro ser livro está em `_livroNoChao.ts`; aqui estão os arranjos, escritos um a um. Cada livro é uma coisa
 * de cor: dois da mesma cor encostados viravam uma mancha só, por isso as cores do arranjo não se repetem. A altura é a de
 * um livro deitado (0,05 casa), e quem faz a sombra é o programa.
 */
import type { Rgb } from '../../texturas/ruido'
import { ESCURO_DO_PAPEL } from '../../texturas/meioTermo/moveis/apoioDosLivrosEPapeis'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { CAPAS, CORES_DO_LIVRO, porAberto, porDeBrucos, porFechado, type CorDaCapa, type Gravura, type Pagina } from './_livroNoChao'
import { CORES_DO_PAPEL, escritoNaFolha, noArranjo, PAPEIS, porPapel, type CorDoPapel, type Escrito } from './_papelNoChao'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Os meios lados do livro fechado (px): a largura, da lombada à boca, e a altura. O aberto tem o dobro da largura. */
const TAMANHOS = { p: [5.2, 7.3], m: [5.9, 8.4], g: [6.7, 9.5] } as const
type Tamanho = keyof typeof TAMANHOS

type Meio = readonly [x: number, y: number, graus: number]
type Caido =
  | { readonly jeito: 'fechado'; readonly em: Meio; readonly t: Tamanho; readonly cor: CorDaCapa; readonly gravura: Gravura; readonly entreabre?: number; readonly fita?: true }
  | { readonly jeito: 'aberto'; readonly em: Meio; readonly t: Tamanho; readonly cor: CorDaCapa; readonly paginas: readonly [Pagina, Pagina]; readonly torce?: number; readonly noAr?: readonly [-1 | 1, number]; readonly fita?: true }
  | { readonly jeito: 'bruços'; readonly em: Meio; readonly t: Tamanho; readonly cor: CorDaCapa; readonly gravura: Gravura; readonly torce?: number }
  | { readonly jeito: 'folha'; readonly em: Meio; readonly escrito: Escrito; readonly papel: CorDoPapel }
type Arranjo = readonly Caido[]

const fechado = (em: Meio, t: Tamanho, cor: CorDaCapa, gravura: Gravura, entreabre?: number, fita?: true): Caido => ({ jeito: 'fechado', em, t, cor, gravura, entreabre, fita })
const aberto = (em: Meio, t: Tamanho, cor: CorDaCapa, paginas: readonly [Pagina, Pagina], torce?: number, noAr?: readonly [-1 | 1, number], fita?: true): Caido => ({ jeito: 'aberto', em, t, cor, paginas, torce, noAr, fita })
const deBrucosEm = (em: Meio, t: Tamanho, cor: CorDaCapa, gravura: Gravura, torce?: number): Caido => ({ jeito: 'bruços', em, t, cor, gravura, torce })
const folha = (em: Meio, escrito: Escrito, papel: CorDoPapel): Caido => ({ jeito: 'folha', em, escrito, papel })

const UM: readonly Arranjo[] = [
  [fechado([0, 0, 14], 'm', 'azul', 'medalhao')],
  [fechado([0, 0, -24], 'm', 'vinho', 'losango', 1.6)],
  [fechado([0, 0, 38], 'g', 'musgo', 'etiqueta')],
  [fechado([0, 0, -10], 'm', 'couro', 'losango', undefined, true)],
  [fechado([0, 0, 200], 'g', 'azul', 'lisa', 2)],
  [fechado([0, 0, 28], 'm', 'musgo', 'cantoneiras')],
  [fechado([0, 0, -36], 'g', 'vinho', 'medalhao')],
  [fechado([0, 0, 168], 'p', 'couro', 'losango', 1.2)],
]

const EM_ANGULO: readonly Arranjo[] = [
  [fechado([-7, 2, -18], 'm', 'vinho', 'losango'), fechado([7, -1, 44], 'm', 'azul', 'medalhao')],
  [fechado([3, 6, 96], 'g', 'musgo', 'etiqueta'), fechado([-2, -5, 24], 'm', 'vinho', 'medalhao', 1.4)],
  [fechado([8, 3, 30], 'm', 'couro', 'medalhao'), fechado([-7, -2, -40], 'g', 'azul', 'lisa')],
  [fechado([-6, 5, 62], 'm', 'azul', 'losango'), fechado([4, -4, -14], 'm', 'musgo', 'medalhao', undefined, true)],
  [fechado([6, 5, -56], 'g', 'vinho', 'lisa'), fechado([-5, -4, 12], 'p', 'couro', 'etiqueta')],
  [fechado([-8, -1, 8], 'm', 'musgo', 'losango', 1.6), fechado([7, 2, -34], 'm', 'azul', 'etiqueta')],
  [fechado([1, -6, 82], 'm', 'azul', 'losango'), fechado([0, 5, -20], 'g', 'vinho', 'medalhao')],
  [fechado([7, -3, 50], 'p', 'musgo', 'lisa'), fechado([-6, 2, -8], 'm', 'couro', 'medalhao', 1.4)],
]

/** O trio deita numa faixa: larga ao longo da estante e rasa, para caber entre ela e quem passa. */
const TRIO: readonly Arranjo[] = [
  [deBrucosEm([-13, 1, 74], 'm', 'vinho', 'losango', 6), fechado([4, -4, 22], 'm', 'azul', 'medalhao'), fechado([15, 4, -38], 'p', 'musgo', 'etiqueta')],
  [fechado([-14, -3, -20], 'g', 'musgo', 'medalhao'), aberto([4, 3, 8], 'p', 'vinho', ['texto', 'gravura'], 3), fechado([18, -5, 50], 'p', 'azul', 'losango')],
  [fechado([12, 2, 64], 'm', 'couro', 'losango'), fechado([-3, -4, -26], 'm', 'azul', 'lisa', 1.6), deBrucosEm([-15, 4, 18], 'p', 'musgo', 'etiqueta', -6)],
  [aberto([-10, 2, -14], 'p', 'azul', ['capitulo', 'texto'], 3, [1, 0.6]), fechado([8, -3, 34], 'm', 'vinho', 'medalhao'), fechado([17, 5, 80], 'p', 'musgo', 'lisa')],
  [fechado([-16, 3, 40], 'p', 'azul', 'etiqueta'), deBrucosEm([0, -2, 100], 'm', 'musgo', 'medalhao', 6), fechado([15, 2, -16], 'm', 'vinho', 'losango', 1.4)],
  [fechado([-15, -3, 72], 'm', 'vinho', 'losango'), fechado([-5, 4, 6], 'm', 'azul', 'medalhao'), aberto([13, -2, -20], 'p', 'couro', ['texto', 'verso'], 4)],
  [fechado([16, -2, 24], 'm', 'musgo', 'losango', undefined, true), fechado([4, 3, -48], 'm', 'vinho', 'lisa'), deBrucosEm([-13, -1, -74], 'm', 'azul', 'etiqueta', -7)],
  [deBrucosEm([13, 1, 60], 'm', 'azul', 'losango', 5), fechado([-1, 3, -30], 'p', 'couro', 'etiqueta'), fechado([-15, -3, 16], 'g', 'vinho', 'medalhao')],
]

const ABERTO: readonly Arranjo[] = [
  [aberto([0, 0, -12], 'm', 'vinho', ['capitulo', 'texto'], 2, [1, 0.62])],
  [aberto([0, 0, 24], 'm', 'azul', ['texto', 'gravura'], 3)],
  [aberto([0, 0, -34], 'g', 'musgo', ['gravura', 'texto'], 2, [-1, 0.55])],
  [aberto([0, 0, 10], 'm', 'couro', ['texto', 'texto'], 4, undefined, true)],
  [aberto([0, 0, 40], 'm', 'azul', ['capitulo', 'gravura'], 2)],
  [aberto([0, 0, -20], 'g', 'vinho', ['texto', 'verso'], 3, [1, 0.7])],
  [aberto([0, 0, 16], 'm', 'musgo', ['texto', 'capitulo'], 3, [-1, 0.6])],
  [aberto([0, 0, -44], 'm', 'couro', ['gravura', 'texto'], 2, undefined, true)],
]

const DE_BRUCOS: readonly Arranjo[] = [
  [deBrucosEm([0, 0, 18], 'm', 'azul', 'medalhao', 6)],
  [deBrucosEm([0, 0, -26], 'm', 'vinho', 'losango', -5)],
  [deBrucosEm([0, 0, 64], 'g', 'musgo', 'etiqueta', 4)],
  [deBrucosEm([0, 0, -8], 'm', 'couro', 'medalhao', 7)],
  [deBrucosEm([0, 0, 36], 'g', 'vinho', 'medalhao', -4)],
  [deBrucosEm([0, 0, -52], 'm', 'azul', 'etiqueta', 8)],
  [deBrucosEm([0, 0, 10], 'm', 'musgo', 'losango', -6)],
  [deBrucosEm([0, 0, -38], 'g', 'azul', 'lisa', 5)],
]

const MISTURA: readonly Arranjo[] = [
  // Um que caiu aberto, com o fechado em cima da beira.
  [aberto([-6, 4, -16], 'm', 'vinho', ['capitulo', 'texto'], 3, [-1, 0.6]), fechado([11, -7, 40], 'm', 'azul', 'medalhao')],
  // De bruços, e a folha que se soltou dele.
  [folha([13, 9, 34], 'pagina', 'creme'), deBrucosEm([-4, -2, 22], 'm', 'musgo', 'losango', 7)],
  // Os três fechados, em escada.
  [fechado([-11, 8, 70], 'm', 'couro', 'medalhao'), fechado([0, -2, 24], 'g', 'azul', 'etiqueta'), fechado([11, -10, -30], 'm', 'vinho', 'losango', 1.4)],
  // Um só, aberto, com duas folhas soltas.
  [folha([-13, -8, -48], 'verso', 'velho'), folha([12, 11, 66], 'pagina', 'creme'), aberto([0, 0, 14], 'm', 'azul', ['texto', 'gravura'], 3)],
  // Dois de bruços, um por cima do outro.
  [deBrucosEm([8, 6, -40], 'm', 'vinho', 'lisa', -6), fechado([-8, -4, 12], 'm', 'musgo', 'medalhao', undefined, true)],
  // O fechado embaixo do aberto.
  [fechado([9, 8, -58], 'g', 'musgo', 'etiqueta'), aberto([-4, -4, 26], 'p', 'couro', ['texto', 'texto'], 4, undefined, true)],
  // Três: um de cada jeito.
  [fechado([12, 9, 36], 'm', 'azul', 'lisa'), deBrucosEm([-9, 8, -64], 'p', 'vinho', 'etiqueta', 7), aberto([2, -9, -10], 'p', 'musgo', ['capitulo', 'texto'], 2, [1, 0.6])],
  // O entreaberto e a carta que estava dentro.
  [folha([6, 8, 20], 'carta', 'novo'), fechado([-5, -2, -28], 'g', 'vinho', 'medalhao', 2), fechado([12, -11, 62], 'p', 'azul', 'losango')],
]

/** O número de cada livro, para o pano, o gasto e as palavras dele. */
const numero = (c: ContextoDoCarimbo, k: number): number => 7600 + c.semente * 41 + k * 13

function porCaido(c: ContextoDoCarimbo, cena: Cena, q: Caido, k: number): void {
  const lugar = noArranjo(c, ...q.em)
  const sem = numero(c, k)
  if (q.jeito === 'folha') {
    const [a, b] = [5.4, 7.4]
    porPapel(c, cena, { ...lugar, a, b, cor: PAPEIS[q.papel], sem, riscos: escritoNaFolha(q.escrito, a, b, sem), rasgado: q.escrito === 'pagina' ? [3] : undefined, orelha: [1, 3.4, 3.6], ergue: [[60, 1.8, 0.1]] })
    return
  }
  const [a, b] = TAMANHOS[q.t]
  const capa = CAPAS[q.cor]
  if (q.jeito === 'fechado') porFechado(c, cena, { ...lugar, a, b, capa, sem, gravura: q.gravura, entreabre: q.entreabre, fita: q.fita })
  else if (q.jeito === 'aberto') porAberto(c, cena, { ...lugar, w: a * 1.72, h: b * 0.93, capa, sem, paginas: q.paginas, torce: q.torce, noAr: q.noAr, fita: q.fita })
  else porDeBrucos(c, cena, { ...lugar, w: a * 1.5, h: b * 0.96, capa, sem, gravura: q.gravura, torce: q.torce })
}

function livros(id: string, nome: string, casas: number, desenhos: readonly Arranjo[]): CarimboPintado {
  return carimboPintado({ id, nome, casas, altura: 0.05, sombra: 'deitada', montar: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PAPEL
    desenhos[c.semente % desenhos.length].forEach((q, k) => porCaido(c, cena, q, k))
  } })
}

export const carimbo = livros('livro-caido', 'Livros caídos', 0.9, MISTURA)
export const um = livros('livro-caido-um', 'Livro caído', 0.45, UM)
export const emAngulo = livros('livro-caido-em-angulo', 'Dois livros caídos', 0.7, EM_ANGULO)
export const trio = livros('livro-caido-trio', 'Três livros ao pé da estante', 1, TRIO)
export const abertos = livros('livro-caido-aberto', 'Livro caído aberto', 0.6, ABERTO)
export const deBrucos = livros('livro-caido-de-brucos', 'Livro caído de bruços', 0.6, DE_BRUCOS)

export const paleta: readonly Rgb[] = [...CORES_DO_LIVRO, ...CORES_DO_PAPEL]
