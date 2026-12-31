import type { LojaItem } from './pinos'

/**
 * A VITRINE DA LOJA (30/12/2026): o lugar, as prateleiras e as regras da loja de um pino "!". As mercadorias, os preços e o estoque
 * continuam em `Pin.loja`: a vitrine é a cara delas. Só do mestre: o que uma jogadora recebe sai por `regras/loja/vista.ts`, campo a campo.
 */

/** O lugar desenhado atrás das mercadorias (`regras/loja/cenarios.ts`). */
export type LugarDaLoja = 'feira' | 'liso' | 'ferreiro' | 'boticario' | 'taverna' | 'livraria' | 'joalheiro' | 'armazem' | 'viajante' | 'clandestino' | 'leilao'

/** Como a loja negocia (`regras/loja/jeitos.ts`). */
export type JeitoDaLoja = 'generoso' | 'avarento' | 'orgulhoso' | 'medroso' | 'apressado'

/** As escolhas da aba Regras (`regras/loja/escolhas.ts`). */
export type ChaveDaRegra =
  | 'cena' | 'pechincha' | 'paciencia' | 'conversa' | 'balanca' | 'vender' | 'compraTudo' | 'troca' | 'recompra' | 'escassez' | 'eventos' | 'renova' | 'novidade' | 'balcao' | 'fila'
  | 'mestreResponde' | 'esperaVoce'

export interface PrateleiraDaLoja {
  id: string
  nome: string
}

export interface RegraEscolhida {
  liga: boolean
  /** O número da regra que tem um (o desconto máximo, quanto ela paga). Ausente = o de fábrica. */
  valor?: number
}

/** Uma notícia que mexe no preço de uma categoria do Acervo, em %. */
export interface NoticiaDaLoja {
  id: string
  nome: string
  categoria: string
  pct: number
  ligada?: true
}

/** Tudo opcional: ausente = o de fábrica, e não fica no arquivo. */
export interface VitrineDaLoja {
  /** Ausente = a barraca de feira. */
  cenario?: LugarDaLoja
  /** A imagem do mestre no lugar do cenário: a referência de mídia (`midia:<id>`), nunca embutida. */
  fundo?: string
  /** Quem vende, se o mestre quiser dizer: um nome e uma imagem. Ausente = a loja fala por si. */
  quem?: { nome?: string; imagem?: string }
  jeito?: JeitoDaLoja
  /** O humor com que ela amanhece, de 0 a 100. */
  humor?: number
  /** Quantas coisas cabem numa página. */
  porPagina?: number
  /** Ausente = uma prateleira só. */
  prateleiras?: PrateleiraDaLoja[]
  /** Só o que difere da fábrica. */
  regras?: Partial<Record<ChaveDaRegra, RegraEscolhida>>
  /** Ausente = as de fábrica, todas desligadas. */
  noticias?: NoticiaDaLoja[]
  /** O que abre o que está debaixo do balcão. Nunca vai a jogadora nenhuma. */
  senha?: string
  /** O dia do calendário em que o estoque foi renovado pela última vez. */
  renovouNoDia?: number
}

/** A loja inteira como o mestre a arruma: o que a tela dele muda e o que um modelo guarda. */
export interface LojaDoMestre {
  nome: string
  itens: LojaItem[]
  vitrine: VitrineDaLoja
}
