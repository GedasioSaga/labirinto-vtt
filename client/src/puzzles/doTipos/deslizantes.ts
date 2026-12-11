/**
 * AS PEÇAS DESLIZANTES no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { QuemMexe } from '../tipos'

// ------------------------------------------------------------------ as peças deslizantes (28/11, 7º da fila de puzzles)

/**
 * AS PEÇAS DESLIZANTES (`docs/design/puzzles/FILA.md`): um tabuleiro de madeira
 * entalhada ou de bronze na parede, com a figura cortada numa grade de `lado` x
 * `lado` (3 a 5) e uma casa vazia (a de baixo à direita, na figura pronta). Só a
 * peça vizinha da casa vazia desliza, para dentro dela. Mora no `futuro`, como
 * as peças giratórias.
 *
 * As peças contam pela casa onde moram na figura pronta (0 = a de cima à
 * esquerda, na ordem de leitura); a peça `lado² - 1` é a vazia.
 *
 * `modo`: `figura` = cede com todas as peças no lugar; `chave` = só a peça-chave
 * (`chave`) precisa chegar à casa `alvo`, e as outras são blocos lisos.
 * `embaralho`: a semente do começo, que sai dela por deslizadas de verdade a
 * partir da figura pronta (então sempre tem volta). O começo e a semente ficam
 * só no host.
 */
export interface DeslizantesDoPuzzle {
  tipo: 'deslizantes'
  modo: ModoDasDeslizantes
  material: MaterialDasDeslizantes
  figura: FiguraDasDeslizantes
  /** Só na figura `imagem` (`midia:<id>`; `null` = sem imagem ainda). */
  imagem: string | null
  lado: number
  chave: number
  alvo: number
  embaralho: number
  /**
   * A peça que falta (29/11, pedido do dono): `true` = está FORA do quadro e
   * vira um item do acervo (o encaixe `peca-que-falta`, em `encaixes`), que o
   * mestre esconde no mapa. O jogador desliza as outras; o tabuleiro só fecha
   * quando alguém com o item o encaixa na casa vazia com a figura certa.
   * Ausente = a peça já vem no quadro e assenta sozinha (como antes). Só vale no
   * modo `figura`.
   */
  pecaFora?: true
}

export type ModoDasDeslizantes = 'figura' | 'chave'
export const MODOS_DAS_DESLIZANTES: readonly ModoDasDeslizantes[] = ['figura', 'chave']

export type MaterialDasDeslizantes = 'madeira' | 'bronze'
export const MATERIAIS_DAS_DESLIZANTES: readonly MaterialDasDeslizantes[] = ['madeira', 'bronze']

/** As figuras de fábrica são as da mesa de luz (sem o código), ou a imagem do mestre. */
export type FiguraDasDeslizantes = 'farol' | 'rosa' | 'chave' | 'mariposa' | 'imagem'
export const FIGURAS_DAS_DESLIZANTES: readonly FiguraDasDeslizantes[] = ['farol', 'rosa', 'chave', 'mariposa', 'imagem']

export const LADO_DAS_DESLIZANTES_MIN = 3
export const LADO_DAS_DESLIZANTES_MAX = 5
export const LADO_DAS_DESLIZANTES_PADRAO = 3
/** Quantas pessoas ficam com a última peça acesa no tabuleiro. */
export const ULTIMAS_DESLIZADAS_MAX = 6

/** No tabuleiro: a peça de cada casa, os lances feitos e a última peça de cada pessoa (a mais recente no fim). */
export interface DeslizantesNoProgresso {
  casas: number[]
  lances: number
  ultimas: { peca: number; por: QuemMexe }[]
}

/**
 * O tabuleiro como o jogador o vê (lista branca do recorte): a figura, onde
 * cada peça está, os lances e quem mexeu por último. No modo `chave`, a peça e a
 * casa da saída vão, porque o tabuleiro as mostra. Nunca vão a semente nem o começo.
 */
export interface DeslizantesNaVista {
  modo: ModoDasDeslizantes
  material: MaterialDasDeslizantes
  figura: FiguraDasDeslizantes
  imagem: string | null
  lado: number
  casas: number[]
  lances: number
  /** Só no modo `chave` (senão `null`). */
  chave: number | null
  alvo: number | null
  /** A última peça de cada pessoa ("Bento"), para acender. */
  ultimas: { peca: number; por: string }[]
  /** A peça que falta está fora do quadro: a casa vazia é um encaixe (o dela vai em `encaixes`). Ausente = como antes. */
  pecaFora?: true
}
