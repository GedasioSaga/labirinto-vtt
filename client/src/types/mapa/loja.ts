import type { LojaItem } from './pinos'

/**
 * A VITRINE DA LOJA (30/12/2026): o lugar, as prateleiras e as regras da loja de um pino "!". As mercadorias, os preços e o estoque
 * continuam em `Pin.loja`: a vitrine é a cara delas. Só do mestre: o que uma jogadora recebe sai por `regras/loja/vista.ts`, campo a campo.
 */

/** O lugar desenhado atrás das mercadorias (`regras/loja/cenarios.ts`). */
export type LugarDaLoja = 'feira' | 'liso' | 'ferreiro' | 'boticario' | 'taverna' | 'livraria' | 'joalheiro' | 'armazem' | 'viajante' | 'clandestino' | 'leilao'

/** Como a loja negocia (`regras/loja/jeitos.ts`). */
export type JeitoDaLoja = 'generoso' | 'avarento' | 'orgulhoso' | 'medroso' | 'apressado'

/** As escolhas da aba Regras da casa (`regras/loja/escolhas.ts`). */
export type ChaveDaRegra =
  | 'cena' | 'pechincha' | 'paciencia' | 'conversa' | 'balanca' | 'vender' | 'compraTudo' | 'troca' | 'recompra' | 'escassez' | 'eventos' | 'renova' | 'novidade' | 'balcao' | 'fila'
  | 'mestreResponde' | 'esperaVoce' | 'caixa' | 'amizade' | 'fiado' | 'encomenda' | 'pericia' | 'disputa' | 'leilao'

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

/** Uma faixa da amizade, com o nome que o mestre escreve. `de`: a partir de quantos pontos; `desconto` na etiqueta e `folga` na pechincha, em %. */
export interface FaixaDaAmizade {
  id: string
  nome: string
  de: number
  desconto: number
  folga: number
}

/** Os valores das REGRAS DA CASA (31/12/2026) além do número de cada regra. Só o que difere da fábrica (`regras/loja/casa.ts`). */
export interface RegrasDaCasa {
  caixa?: { volta?: number; quandoAcaba?: 'espera' | 'troca' }
  amizade?: { faixas?: FaixaDaAmizade[]; porCompra?: number; porPresente?: number }
  fiado?: { prazo?: number; quemNaoPaga?: 'nada' | 'sobe' | 'naoVende'; sobe?: number }
  encomenda?: { sinal?: number }
  pericia?: { nome?: string; muda?: 'paciencia' | 'piso' }
  disputa?: { modo?: 'antes' | 'lance' }
  leilao?: { passo?: number }
}

/** O que uma ficha levou para pagar depois. */
export interface FiadoDaLoja {
  id: string
  valor: number
  /** O dia do calendário em que levou, e o último dia para pagar. */
  dia: number
  vence: number
}

/** A conta de uma ficha na loja. `de`: o personagem, ou o token quando não há personagem ligado. */
export interface ContaNaLoja {
  de: string
  nome: string
  /** De 0 a 100. Ausente = 0. */
  amizade?: number
  /** O dia em que subiu por comprar e por presentear. */
  subiuEm?: { compra?: number; presente?: number }
  /** Até quanto ela pode dever. Ausente = o da regra. */
  limite?: number
  fiados?: FiadoDaLoja[]
}

/** `pedida`: espera o mestre. `proposta`: espera o sinal dela. `feita`: sinal pago, chega no dia `chega`. */
export interface EncomendaDaLoja {
  id: string
  de: string
  nome: string
  /** O que ela pediu, com as palavras dela. */
  texto: string
  estado: 'pedida' | 'proposta' | 'feita' | 'recusada'
  item?: LojaItem
  preco?: number
  sinal?: number
  dias?: number
  chega?: number
}

/** O LIVRO da loja: o que muda com as vendas e não é estoque. Só do mestre; escrito na mesma gravação da bolsa (`regras/loja/livro.ts`). */
export interface LivroDaLoja {
  /** Quanto havia, e em que dia se contou. Ausente = cheio. */
  caixa?: { tem: number; dia: number }
  contas?: ContaNaLoja[]
  encomendas?: EncomendaDaLoja[]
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
  casa?: RegrasDaCasa
  livro?: LivroDaLoja
}

/** A loja inteira como o mestre a arruma: o que a tela dele muda e o que um modelo guarda. */
export interface LojaDoMestre {
  nome: string
  itens: LojaItem[]
  vitrine: VitrineDaLoja
}
