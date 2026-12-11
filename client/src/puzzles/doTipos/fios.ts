/**
 * FIOS E CONEXÕES no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { QuemMexe } from '../tipos'
import type { PecaQueFaltaNaVista } from './espelhos'

// ------------------------------------------------------------------ fios e conexões (28/11, 11º da fila de puzzles)

/**
 * FIOS E CONEXÕES (`docs/design/puzzles/FILA.md`): um painel elétrico na parede,
 * numa grade de 4 x 4 a 8 x 8, em dois modos à escolha do mestre.
 *
 * - `girar`: cada casa tem uma peça de fio de cobre (reta, curva, tê ou cruz) que
 *   o jogador gira de 90 em 90 graus até a corrente sair das fontes e chegar a
 *   todas as lâmpadas. Com `cores`, cada lâmpada só acende com a fonte da cor
 *   dela, e duas fontes de cores diferentes na mesma rede dão curto.
 * - `pares`: terminais de cor aos pares; o jogador puxa um fio de um terminal até
 *   o outro da mesma cor, casa a casa, sem cruzar outro fio. Com `cobrir`, toda
 *   casa precisa de fio.
 *
 * A placa é de fábrica, gerada (tamanho, quantos, semente) ou montada pelo
 * mestre (`pecas`). Sempre solucionável: a gerada e a de fábrica nascem da
 * solução, e a montada o editor confere (e mostra uma solução). Mora no `futuro`.
 */
export interface FiosDoPuzzle {
  tipo: 'fios'
  modo: ModoDosFios
  desenho: DesenhoDosFios
  /** No desenho `fabrica`: qual das placas de fábrica (ela decide o modo). */
  fabrica: PlacaDeFabrica
  /** Na gerada e na montada: casas por lado (4 a 8). */
  lado: number
  /** Na gerada: no modo girar, quantas lâmpadas (1 a 6); no de pares, quantos pares (2 a 6). */
  quantos: number
  /** Na gerada, no modo girar: quantas fontes (1 a 3; cada uma com a sua cor). */
  fontes: number
  semente: number
  /** Na montada: as peças no giro do resolvido (girar) ou os terminais (pares). */
  pecas: PecaDeFio[]
  material: MaterialDosFios
  /** Girar: cada lâmpada só acende com a fonte da cor dela (e cores diferentes na mesma rede dão curto). */
  cores: boolean
  /** Pares: toda casa precisa de fio para resolver. */
  cobrir: boolean
  /** O começo do modo girar: os giros das peças saem desta semente. */
  embaralho: number
  /**
   * O fusível que falta (29/11, pedido do dono), só no modo girar: `true` = o
   * primeiro cano reto que a corrente atravessa no resolvido vira um fusível
   * cravado no giro certo, FORA do painel: um item do acervo (o encaixe
   * `peca-que-falta`), que o mestre esconde no mapa. Sem ele a corrente para no
   * soquete vazio; só resolve com ele encaixado. Ausente = como antes.
   */
  pecaFora?: true
}

/** Uma peça da placa. */
export interface PecaDeFio {
  forma: FormaDoFio
  /** A casa (linha × lado + coluna). */
  casa: number
  /** Em passos de 90 graus no sentido horário (0 a 3). Fonte e lâmpada: para onde sai o fio (0 cima, 1 direita, 2 baixo, 3 esquerda). Terminal: 0. */
  giro: number
  /** O jogador não gira esta peça. Fonte, lâmpada, terminal e cruz são sempre fixas. */
  fixa: boolean
  /** A cor (0 a 5) da fonte, da lâmpada e do terminal; as outras peças, 0. */
  cor: number
}

export type ModoDosFios = 'girar' | 'pares'
export const MODOS_DOS_FIOS: readonly ModoDosFios[] = ['girar', 'pares']
export type DesenhoDosFios = 'fabrica' | 'gerado' | 'montado'
export const DESENHOS_DOS_FIOS: readonly DesenhoDosFios[] = ['fabrica', 'gerado', 'montado']
export type PlacaDeFabrica = 'caixa' | 'elevador' | 'maquinas' | 'tomadas' | 'central' | 'telefonista'
export const PLACAS_DE_FABRICA: readonly PlacaDeFabrica[] = ['caixa', 'elevador', 'maquinas', 'tomadas', 'central', 'telefonista']
export type MaterialDosFios = 'latao' | 'ferro'
export const MATERIAIS_DOS_FIOS: readonly MaterialDosFios[] = ['latao', 'ferro']
export type FormaDoFio = 'fonte' | 'destino' | 'reta' | 'curva' | 'te' | 'cruz' | 'terminal'
export const FORMAS_DO_FIO: readonly FormaDoFio[] = ['fonte', 'destino', 'reta', 'curva', 'te', 'cruz', 'terminal']
export const LADO_DOS_FIOS_MIN = 4
export const LADO_DOS_FIOS_MAX = 8
export const LADO_DOS_FIOS_PADRAO = 5
/** As cores dos fios (vermelho, azul, verde, amarelo, violeta, laranja): no máximo 6 pares. */
export const CORES_DOS_FIOS = 6
export const FONTES_DOS_FIOS_MAX = 3
export const LAMPADAS_DOS_FIOS_MAX = 6
export const PARES_DOS_FIOS_MIN = 2
export const PARES_DOS_FIOS_MAX = 6
/** As posições de uma peça (de 90 em 90 graus). */
export const GIROS_DO_FIO = 4

/** Na placa: o giro de cada peça que gira (modo girar), o fio de cada par (modo pares), os movimentos e a última peça de cada pessoa. */
export interface FiosNoProgresso {
  giros: number[]
  /** O fio de cada par: as casas, a partir de um dos terminais; vazio = sem fio. */
  caminhos: number[][]
  movimentos: number
  /** `peca`: a peça que gira (girar) ou o par (pares). */
  ultimas: { peca: number; por: QuemMexe }[]
}

/** Uma peça como o jogador a vê: onde está e o giro de agora e, se ele a gira, o número dela nas ações (`movel`). */
export type PecaDeFioNaVista = Omit<PecaDeFio, 'fixa'> & { movel: number | null }

/**
 * A placa como o jogador a vê (lista branca do recorte): as peças no giro de
 * agora e os fios puxados; a tela calcula a corrente com a mesma regra do host.
 * Nunca vão a semente, o embaralho nem a solução.
 */
export interface FiosNaVista {
  modo: ModoDosFios
  material: MaterialDosFios
  lado: number
  cores: boolean
  cobrir: boolean
  pecas: PecaDeFioNaVista[]
  caminhos: number[][]
  movimentos: number
  /** A última peça (ou par) de cada pessoa ("Bento"). */
  ultimas: { peca: number; por: string }[]
  /** O fusível que falta (o soquete; o encaixe dele vai em `encaixes`). Ausente = como antes. */
  pecaQueFalta?: PecaQueFaltaNaVista
}
