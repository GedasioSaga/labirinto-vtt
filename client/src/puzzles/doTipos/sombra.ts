/**
 * A SOMBRA PROJETADA no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { QuemMexe } from '../tipos'

// ------------------------------------------------------------------ a sombra projetada (28/11, 8º da fila de puzzles)

/**
 * A SOMBRA PROJETADA (`docs/design/puzzles/FILA.md`): um lampião numa bancada
 * diante de uma parede de pedra, e entre os dois de 1 a 4 recortes, cada um num
 * trilho (uma fileira da bancada). Cada recorte é uma faixa da figura; o
 * jogador gira (de 45 em 45 graus) e corre cada um pelo trilho até as sombras,
 * juntas, formarem a figura na moldura da parede. Com `luzMove`, o lampião
 * também corre no trilho dele, e a sombra de cada fileira anda de um tanto
 * diferente (a de perto do lampião aumenta mais e anda mais).
 *
 * `embaralho`: a semente de tudo o que o jogador não vê (em que fileira vai cada
 * faixa, a casa certa de cada uma, a casa certa do lampião e o começo). O certo
 * sai da semente, então sempre tem solução. Mora no `futuro`.
 */
export interface SombraDoPuzzle {
  tipo: 'sombra'
  figura: FiguraDaSombra
  /** Só na figura `imagem` (`midia:<id>`; `null` = sem imagem ainda): o escuro dela vira sombra. */
  imagem: string | null
  material: MaterialDaSombra
  /** Quantos recortes (faixas da figura), de 1 a 4. */
  pecas: number
  luzMove: boolean
  embaralho: number
}

export type FiguraDaSombra = 'corvo' | 'gato' | 'lobo' | 'chave' | 'imagem'
export const FIGURAS_DA_SOMBRA: readonly FiguraDaSombra[] = ['corvo', 'gato', 'lobo', 'chave', 'imagem']

export type MaterialDaSombra = 'madeira' | 'ferro'
export const MATERIAIS_DA_SOMBRA: readonly MaterialDaSombra[] = ['madeira', 'ferro']

export const PECAS_DA_SOMBRA_MIN = 1
export const PECAS_DA_SOMBRA_MAX = 4
export const PECAS_DA_SOMBRA_PADRAO = 2
/** Os giros de um recorte: 8 posições de 45 graus (0 = em pé, o certo). */
export const GIROS_DA_SOMBRA = 8
/** As casas do trilho de cada recorte e as do trilho do lampião. */
export const CASAS_DO_TRILHO = 7
export const CASAS_DA_LUZ = 5
/** O alvo do lampião nas ações (os recortes vão de 0 a `pecas - 1`). */
export const ALVO_DA_LUZ = -1

/** Na bancada: o giro e a casa de cada recorte (na ordem das faixas), a casa do lampião, os movimentos e quem mexeu por último. */
export interface SombraNoProgresso {
  giros: number[]
  casas: number[]
  luz: number
  movimentos: number
  ultimas: { peca: number; por: QuemMexe }[]
}

/**
 * A bancada como o jogador a vê (lista branca do recorte). Cada recorte leva a
 * fileira (o que se vê na bancada), a casa, o giro e o `desvio`: quanto a sombra
 * dele está fora do lugar dela na moldura, em unidades do quadro (é o que a
 * parede mostra). Nunca vão a semente, as casas certas nem a do lampião.
 */
export interface SombraNaVista {
  figura: FiguraDaSombra
  imagem: string | null
  material: MaterialDaSombra
  luzMove: boolean
  luz: number
  movimentos: number
  pecas: { fileira: number; casa: number; giro: number; desvio: number }[]
  /** A última peça de cada pessoa ("Bento"); -1 = o lampião. */
  ultimas: { peca: number; por: string }[]
}
