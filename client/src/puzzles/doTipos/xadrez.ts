/**
 * XADREZ COM REGRAS no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { QuemMexe } from '../tipos'

// ------------------------------------------------------------------ xadrez com regras (29/11, 4ª leva)

export type CorDaPeca = 'branca' | 'preta'
export type TipoDaPeca = 'rei' | 'dama' | 'torre' | 'bispo' | 'cavalo' | 'peao'
/** Uma peça no tabuleiro: a casa (`linha * lado + coluna`, a fileira 0 é a de cima), a cor e o tipo. */
export interface PecaDoXadrez {
  casa: number
  cor: CorDaPeca
  tipo: TipoDaPeca
}
/** Uma marca no chão do tabuleiro: a casa e o tipo de peça branca que ela pede. */
export interface MarcaDoXadrez {
  casa: number
  tipo: TipoDaPeca
}
/** `mate` = dar xeque-mate no rei preto; `marcas` = levar as brancas às casas marcadas. */
export type ObjetivoDoXadrez = 'mate' | 'marcas'
export type AcabamentoDoXadrez = 'nogueira' | 'pedra'
/** Como a partida está, com as brancas na vez. `escapou` = daqui não há mais solução (só o Recomeçar). */
export type EstadoDoXadrez = 'jogando' | 'resolvido' | 'escapou' | 'afogado' | 'perdeu'

/**
 * XADREZ COM REGRAS: um problema de xadrez num tabuleiro de 4 a 8 casas de lado,
 * montado pelo mestre (ou partindo de uma posição pronta, `pronta`). As peças
 * andam pela regra do xadrez; no mate as pretas respondem sozinhas, nas marcas
 * elas são sentinelas paradas. Mora no `futuro`.
 */
export interface XadrezDoPuzzle {
  tipo: 'xadrez'
  lado: number
  objetivo: ObjetivoDoXadrez
  pecas: PecaDoXadrez[]
  marcas: MarcaDoXadrez[]
  acabamento: AcabamentoDoXadrez
  /** A posição pronta de onde o mestre partiu; ausente = montada à mão. */
  pronta?: string
  /** Castiga a cada tantos lances (o lance que resolve não castiga). Ausente = só no fim. */
  castigoACada?: number
  /** As regras que ligam e desligam (30/11). Ausente = nenhuma: o puzzle salvo antes relê igual. */
  regras?: RegrasDoXadrez
  /** O mate mais longo que a busca confere: 3 (ausente), 4 ou 5 lances. */
  mateAte?: number
  /** O selo da conferência longa do editor (30/11): só vale com a chave desta posição. Ausente = a conferência de sempre. */
  selo?: SeloDoXadrez
}

/** Um lance do selo: o das brancas e a resposta das pretas como o host a dá (ausente no lance do mate). */
export interface LanceDoSelo {
  de: number
  para: number
  promove?: TipoDaPeca
  resposta?: { de: number; para: number; promove?: TipoDaPeca }
}

/**
 * O SELO DA CONFERÊNCIA LONGA (30/11): a posição cheia com mate em 4 ou 5 que a
 * busca de sempre não fecha no teto dela foi conferida pelo editor, num
 * worker, sem teto curto. O host aceita o selo só com a chave igual (a forma da
 * posição, as regras, o mate pedido e a versão da busca e dos tetos) e não
 * busca de novo; a linha guarda a resposta das pretas que o host dá, então o
 * Ver resolvido não precisa de busca.
 */
export interface SeloDoXadrez {
  chave: string
  minimo: number
  linha: LanceDoSelo[]
}

/**
 * As regras do xadrez que o mestre liga e desliga (30/11). Cada uma ausente =
 * desligada, como era antes: o peão anda uma casa e vira dama, sem roque, e as
 * sentinelas das marcas ficam paradas.
 */
export interface RegrasDoXadrez {
  /** O peão da segunda fileira pode andar duas casas (a partir de 5 x 5). */
  passoDuplo?: true
  /** O peão captura en passant o que passou ao lado dele no passo duplo (precisa do passo duplo). */
  enPassant?: true
  /** O roque pequeno e o grande: o rei na última fileira e a torre no canto, sem terem andado. */
  roque?: true
  /** `escolha` = o peão que chega ao fim vira dama, torre, bispo ou cavalo; ausente = sempre dama. */
  promocao?: 'escolha'
  /** Nas marcas: depois de cada lance branco, uma sentinela anda pela regra dela. */
  sentinelasAndam?: true
}

/** No tabuleiro: a forma da posição quando a partida começou, as peças de agora e os lances do jogador. */
export interface XadrezNoProgresso {
  posicao: string
  pecas: PecaDoXadrez[]
  lances: number
  /** Os direitos de roque de agora (1 e 2 = brancas para o lado h e o lado a; 4 e 8 = pretas). Ausente = nenhum. */
  direitos?: number
  /** A casa do en passant para o próximo lance. Ausente = nenhuma. */
  enPassant?: number
  /** O último lance: de onde, para onde e quem (e a peça da promoção); no mate (e com as sentinelas andando), a resposta das pretas e as peças antes dela. Ausente = ninguém ainda, ou depois do Recomeçar. */
  ultima?: { de: number; para: number; por: QuemMexe; promove?: TipoDaPeca; resposta?: { de: number; para: number; promove?: TipoDaPeca }; antes?: PecaDoXadrez[] }
}

/**
 * O tabuleiro como o jogador o vê (lista branca do recorte): o tamanho, o
 * objetivo, as peças e as marcas de agora, os lances, o mínimo da posição, como
 * a partida está e o último lance. A solução nunca vai.
 */
export interface XadrezNaVista {
  lado: number
  objetivo: ObjetivoDoXadrez
  acabamento: AcabamentoDoXadrez
  pecas: PecaDoXadrez[]
  marcas: MarcaDoXadrez[]
  lances: number
  minimo: number | null
  estado: EstadoDoXadrez
  ultima: { de: number; para: number; por: string; promove?: TipoDaPeca; resposta: { de: number; para: number; promove?: TipoDaPeca } | null; antes: PecaDoXadrez[] | null } | null
  /** As regras ligadas (30/11); ausente = nenhuma. A tela calcula os lances com elas. */
  regras?: RegrasDoXadrez
  /** Os direitos de roque de agora; ausente = nenhum. */
  direitos?: number
  /** A casa do en passant de agora; ausente = nenhuma. */
  enPassant?: number
}
