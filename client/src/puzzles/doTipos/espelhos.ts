/**
 * ESPELHOS E FEIXE DE LUZ no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { QuemMexe } from '../tipos'

// ------------------------------------------------------------------ espelhos e feixe de luz (28/11, 10º da fila de puzzles)

/**
 * ESPELHOS E FEIXE DE LUZ (`docs/design/puzzles/FILA.md`): uma grade de pedra
 * na parede, um lampião que lança um feixe e espelhos de bronze que o jogador
 * gira de 45 em 45 graus (e, se o mestre ligar, muda de casa) até o feixe
 * chegar a todos os olhos de cristal. Pedras barram o feixe; o prisma divide o
 * feixe (metade passa reto, metade reflete) e, com as cores ligadas, o tinge, e
 * então cada olho só acende com a cor dele. Por lances: cabe na mesa por turno.
 *
 * O tabuleiro é um dos de fábrica ou o que o mestre monta (`pecas`). A casa e o
 * giro de cada peça montada são o resolvido do mestre; a busca do editor confere
 * que algum giro das peças móveis acende todos os olhos (sempre solucionável).
 * O começo sai do `embaralho`. Mora no `futuro`.
 */
export interface EspelhosDoPuzzle {
  tipo: 'espelhos'
  desenho: DesenhoDosEspelhos
  /** No desenho `fabrica`: qual dos tabuleiros de fábrica. */
  fabrica: TabuleiroDeFabrica
  /** No desenho `montado`: casas por lado (5 a 9) e as peças, na casa e no giro do resolvido. */
  lado: number
  pecas: PecaDeLuz[]
  material: MaterialDosEspelhos
  /** Os prismas tingem o feixe e cada olho pede a cor dele; desligado, qualquer luz acende qualquer olho. */
  cores: boolean
  /** As peças móveis também mudam de casa; desligado, só giram. */
  mover: boolean
  embaralho: number
  /**
   * O espelho que falta (29/11, pedido do dono): `true` = o primeiro espelho
   * móvel que o feixe toca no resolvido está FORA da grade e vira um item do
   * acervo (o encaixe `peca-que-falta`, em `encaixes`), que o mestre esconde no
   * mapa. A casa dele fica tracejada até alguém encaixar o item; depois ele gira
   * (e muda de casa) como os outros. Só resolve com ele na grade. Ausente = como
   * antes.
   */
  pecaFora?: true
}

/**
 * A peça que falta na vista (espelhos e fios, 29/11): o índice dela em `pecas`
 * e se já foi encaixada. Fora (`posta: false`), a casa é um encaixe tracejado e a
 * peça não conta para o feixe nem para a corrente.
 */
export interface PecaQueFaltaNaVista {
  peca: number
  posta: boolean
}

/** Uma peça do tabuleiro dos espelhos. */
export interface PecaDeLuz {
  tipo: TipoDaPecaDeLuz
  /** A casa (linha × lado + coluna). */
  casa: number
  /** Espelho e prisma: 0 a 3, de 45 em 45 graus no sentido horário (0 —, 1 \, 2 |, 3 /). Lampião: para onde lança (0 cima, 1 direita, 2 baixo, 3 esquerda). Pedra e olho: 0. */
  giro: number
  /** O jogador não mexe nela. Lampião, pedra e olho são sempre fixos. */
  fixa: boolean
  /** Prisma: a cor com que tinge o feixe; olho: a cor que pede. `branca` = sem cor (o prisma não tinge, o olho aceita qualquer luz). */
  cor: CorDaLuz
  /** Prisma: divide o feixe (metade passa reto, metade reflete como um espelho); desligado, o feixe só atravessa. */
  divide: boolean
}

export type DesenhoDosEspelhos = 'fabrica' | 'montado'
export const DESENHOS_DOS_ESPELHOS: readonly DesenhoDosEspelhos[] = ['fabrica', 'montado']
export type TabuleiroDeFabrica = 'primeiro' | 'colunas' | 'dois' | 'vitral' | 'cripta'
export const TABULEIROS_DE_FABRICA: readonly TabuleiroDeFabrica[] = ['primeiro', 'colunas', 'dois', 'vitral', 'cripta']
export type MaterialDosEspelhos = 'bronze' | 'prata'
export const MATERIAIS_DOS_ESPELHOS: readonly MaterialDosEspelhos[] = ['bronze', 'prata']
export type TipoDaPecaDeLuz = 'lampiao' | 'espelho' | 'prisma' | 'pedra' | 'olho'
export const TIPOS_DAS_PECAS_DE_LUZ: readonly TipoDaPecaDeLuz[] = ['lampiao', 'espelho', 'prisma', 'pedra', 'olho']
export type CorDaLuz = 'branca' | 'vermelha' | 'verde' | 'azul' | 'ambar'
export const CORES_DA_LUZ: readonly CorDaLuz[] = ['branca', 'vermelha', 'verde', 'azul', 'ambar']
export const LADO_DOS_ESPELHOS_MIN = 5
export const LADO_DOS_ESPELHOS_MAX = 9
export const LADO_DOS_ESPELHOS_PADRAO = 7
/** As posições de um espelho ou prisma (de 45 em 45 graus; meia volta dá o mesmo espelho) e os lados do lampião. */
export const GIROS_DO_ESPELHO = 4
/** O máximo de peças que o jogador mexe (a busca da solução fica curta). */
export const MOVEIS_DOS_ESPELHOS_MAX = 10
/** O máximo de peças num tabuleiro. */
export const PECAS_DOS_ESPELHOS_MAX = 48

/** No tabuleiro: o giro e a casa de cada peça móvel (na ordem das peças), os movimentos e a última peça de cada pessoa. */
export interface EspelhosNoProgresso {
  giros: number[]
  casas: number[]
  movimentos: number
  ultimas: { peca: number; por: QuemMexe }[]
}

/** Uma peça como o jogador a vê: onde está agora e, se ele a mexe, o número dela nas ações (`movel`). */
export type PecaDeLuzNaVista = Omit<PecaDeLuz, 'fixa'> & { movel: number | null }

/**
 * O tabuleiro como o jogador o vê (lista branca do recorte): todas as peças onde
 * estão agora; a tela traça o feixe a partir delas. Nunca vão a semente nem a
 * casa do resolvido das peças que mudam de casa.
 */
export interface EspelhosNaVista {
  material: MaterialDosEspelhos
  lado: number
  cores: boolean
  mover: boolean
  pecas: PecaDeLuzNaVista[]
  movimentos: number
  /** A última peça móvel de cada pessoa ("Bento"). */
  ultimas: { peca: number; por: string }[]
  /** O espelho que falta, quando ele está fora da grade (o encaixe dele vai em `encaixes`). Ausente = como antes. */
  pecaQueFalta?: PecaQueFaltaNaVista
}
