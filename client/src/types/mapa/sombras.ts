/** As sombras novas da cena (goal de 22/12/2026, itens 1 a 5). Lidas em `regras/sombra/leitura.ts`. */

/** De onde vem o sol: da hora da cena, parado num ângulo, ou sem sol (cripta: só o pé e a tocha). */
export const MODOS_DO_SOL = ['hora', 'fixo', 'nenhum'] as const
export type ModoDoSol = (typeof MODOS_DO_SOL)[number]

/** As sombras novas da cena. Ausente = as de antes, iguais. */
export interface SombrasDoMapa {
  /** false guarda os números e volta ao desenho de antes. */
  ligado: boolean
  /** A faixa escura no pé da parede e do móvel. Largura em casas, 0 a 1,2; força 0 a 1. */
  pe: { largura: number; forca: number }
  sol: {
    modo: ModoDoSol
    /** Para onde a sombra cai, em graus inteiros (0 = direita, 90 = baixo). No modo 'hora', é a das 9h. */
    direcao: number
    /** Casas de sombra por casa de altura, 0 a 2. */
    comprimento: number
    /** Borda macia, em casas, 0 a 1. */
    desfoque: number
    /** 0 a 1. */
    forca: number
  }
  /** A sombra embaixo das fichas. */
  fichas: { ligado: boolean; forca: number }
  /** A sombra que a tocha projeta (item 5). */
  luzes: { ligado: boolean; forca: number }
}

/** Só o que muda; cada grupo aceita um pedaço. */
export type MudancaDasSombras = Partial<Pick<SombrasDoMapa, 'ligado'>> & {
  readonly [G in 'pe' | 'sol' | 'fichas' | 'luzes']?: Partial<SombrasDoMapa[G]>
}
