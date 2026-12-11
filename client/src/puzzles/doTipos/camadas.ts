/**
 * SOBREPOR CAMADAS no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
// ------------------------------------------------------------------ sobrepor camadas (28/11, 6º da fila de puzzles)

/**
 * SOBREPOR CAMADAS (`docs/design/puzzles/FILA.md`): uma mesa de luz e 2 a 5
 * lâminas (vidro pintado, papel vegetal ou grade de ferro), cada uma com um
 * pedaço da mesma figura, cortada em cacos. As lâminas são itens do acervo
 * (pasta "Peça de puzzle"), um por encaixe, que o grupo acha no mapa e põe na
 * mesa. Na mesa, cada uma gira de 90 em 90 graus (se `rotacaoImporta`; ela
 * pousa torta) e muda de altura na pilha (se `ordemImporta`; então cada uma tem
 * manchas que só as de cima tapam). Cede com todas na mesa, de pé e na ordem.
 * Mora no `futuro`; os encaixes do puzzle são as lâminas, na ordem certa, de
 * baixo para cima (a regra é a do lugar certo: cada lâmina tem o seu encaixe).
 */
export interface CamadasDoPuzzle {
  tipo: 'camadas'
  material: MaterialDasCamadas
  figura: FiguraDasCamadas
  /** Na figura `codigo`: letras e números, de 1 a `CODIGO_MAX`. */
  codigo: string
  /** Na figura `imagem`: `midia:<id>`; `null` = ainda sem imagem. */
  imagem: string | null
  ordemImporta: boolean
  rotacaoImporta: boolean
  /** O corte dos cacos, quem fica com cada um, as manchas e o giro de cada lâmina ao pousar. */
  semente: number
}

export type MaterialDasCamadas = 'vidro' | 'papel' | 'ferro'
export const MATERIAIS_DAS_CAMADAS: readonly MaterialDasCamadas[] = ['vidro', 'papel', 'ferro']

export type FiguraDasCamadas = 'farol' | 'rosa' | 'chave' | 'mariposa' | 'codigo' | 'imagem'
export const FIGURAS_DAS_CAMADAS: readonly FiguraDasCamadas[] = ['farol', 'rosa', 'chave', 'mariposa', 'codigo', 'imagem']

/** A marca gravada no canto de cada lâmina (sorteada pela semente: não diz a ordem). */
export type MarcaDaLamina = 'sol' | 'lua' | 'estrela' | 'olho' | 'coroa'
export const MARCAS_DAS_LAMINAS: readonly MarcaDaLamina[] = ['sol', 'lua', 'estrela', 'olho', 'coroa']

export const LAMINAS_MIN = 2
export const LAMINAS_MAX = 5
export const LAMINAS_PADRAO = 3
export const CODIGO_DAS_CAMADAS_MAX = 6
/** Os cacos da figura (a grade de 5 x 5 com algumas casas partidas em dois): o leitor da vista não aceita índice maior. */
export const CACOS_MAX = 50

/** Na mesa: a pilha (ids dos encaixes, de baixo para cima) e o giro de cada lâmina posta (quartos de volta, sentido horário). */
export interface CamadasNoProgresso {
  pilha: string[]
  giros: Record<string, number>
}

/**
 * A mesa como o jogador a vê (lista branca do recorte): a figura, o corte e as
 * lâminas que estão nela, de baixo para cima, com os cacos e as manchas de
 * cada uma. Nunca vão: a ordem certa, o giro de quando pousa, a semente e as
 * lâminas que ainda não estão na mesa (só quantas são).
 */
export interface CamadasNaVista {
  material: MaterialDasCamadas
  figura: FiguraDasCamadas
  /** Só na figura `codigo`. */
  codigo: string
  /** Só na figura `imagem` (`midia:<id>`; `null` = sem imagem ainda). */
  imagem: string | null
  /** A semente do corte (só a forma dos cacos). */
  corte: number
  ordemImporta: boolean
  rotacaoImporta: boolean
  total: number
  pilha: LaminaNaVista[]
}

export interface LaminaNaVista {
  encaixeId: string
  nome: string
  imagem: string | null
  /** Quem a pôs ("Lara"). */
  por: string
  /** Quartos de volta no sentido horário (0 a 3). */
  giro: number
  marca: MarcaDaLamina
  /** Os cacos que ela pinta e as manchas que ela tem (índices do corte). */
  cacos: number[]
  manchas: number[]
}
