import type { JeitoDaLoja, LugarDaLoja, NoticiaDaLoja, PrateleiraDaLoja } from '../../types/mapa/loja'
import type { RegrasDaLoja } from './escolhas'
import type { PechinchaAberta, Sentiu } from './pechincha'

/**
 * A LOJA ENQUANTO ALGUÉM ESTÁ NELA: o lugar, o que há na vitrine, quem entrou, as bandejas e as conversas. Só do mestre. As mercadorias
 * vêm do pino e a mochila e a bolsa vêm da ficha a cada gesto (`doPino.ts`); o resto mora na memória da sala. Pura: sem tela e sem relógio.
 */

/** Uma coisa como a loja a conhece. `id`: o do Acervo; a digitada tem um só dela, e nunca é igual a outra. */
export interface CoisaNaLoja {
  id: string
  nome: string
  /** A categoria do Acervo, como o mestre a escreveu: é por ela que as notícias e o "só compra o que vende" se guiam. */
  tipo: string
  /** O que ela só acha olhando de perto. */
  defeito?: string
  /** De um verbete que as jogadoras não conhecem por inteiro: não se compara nem vira mercadoria nova. */
  oculta?: true
}

export interface Mercadoria {
  id: string
  coisa: CoisaNaLoja
  /** Em moedas; `null` = o preço antigo que o mestre ainda confere, e não se vende. */
  preco: number | null
  /** `Infinity` = sem conta de estoque. */
  qtd: number
  /** Quantas costuma haver: a falta, a sobra e o estoque que renova contam a partir daqui. */
  comum: number
  escondida: boolean
  destaque: boolean
  novidade: boolean
  prateleira: string
  /** A escolha do mestre. Ausente = a tela dela decide pela imagem. */
  expor?: 'pe' | 'moldura'
}

export interface NaMochila {
  /** O id da vaga. */
  id: string
  coisa: CoisaNaLoja
  qtd: number
  usa: boolean
  /** O preço do Acervo; `null` = sem preço, e a loja só compra se também vender. */
  valor: number | null
}

export interface Bandeja {
  leva: { m: string; n: number }[]
  entrega: { v: string; n: number }[]
}

export interface Negocio extends PechinchaAberta {
  /** O último valor a que qualquer fala leva. */
  limite: number
  /** O que está em conversa: a mercadoria (ou a vaga) e quantas. */
  itens: Record<string, number>
  /** O preço de cada uma quando a conversa abriu: o mestre mudou, a conversa acaba. */
  base: Record<string, number>
}

export interface Acordo {
  lado: 'compra' | 'venda'
  itens: Record<string, number>
  base: Record<string, number>
  valor: number
}

export interface PessoaNaLoja {
  nome: string
  bolsa: number
  mochila: NaMochila[]
  dentro: boolean
  bandeja: Bandeja
  olhando: { m: string } | { v: string } | null
  viu: Record<string, true>
  sabeSenha: boolean
  negocio: Negocio | null
  acordo: Acordo | null
  /** Em que dia a loja deixou de vender isto a ela, e em que dia já se pechinchou por isto. */
  barrado: Record<string, number>
  conversado: Record<string, number>
  /** A oferta que espera o mestre, com o que a loja responderia. */
  esperando: { valor: number; seria: Sentiu; pedido: number } | null
  /** A compra que espera o mestre, com a conta que ela viu. */
  pagando: { saldo: number } | null
}

export interface Recompra {
  id: string
  quem: string
  m: string
  n: number
  valor: number
  dia: number
}

export interface BilheteDaLoja {
  /** O nome da coisa fica como `{i}`: quem monta a vista põe o que ela pode ler. */
  texto: string
  coisa?: { m: string } | { v: string }
  /** Ausente = de todo mundo que está na loja. */
  para?: string
  vez: number
}

export interface MundoDaLoja {
  semente: number
  vez: number
  dia: number
  regras: RegrasDaLoja
  loja: {
    nome: string
    cenario: LugarDaLoja
    fundo?: string
    quem?: { nome?: string; imagem?: string }
    porPagina: number
    jeito: JeitoDaLoja
    humor: number
    prateleiras: PrateleiraDaLoja[]
    estoque: Mercadoria[]
    noticias: NoticiaDaLoja[]
    senha: string
    recompra: Recompra[]
  }
  pessoas: Record<string, PessoaNaLoja>
  fila: string[]
  bilhetes: BilheteDaLoja[]
}

/** A pessoa que acabou de chegar, sem nada na mão. */
export const pessoaNova = (nome: string, bolsa: number, mochila: NaMochila[]): PessoaNaLoja => ({
  nome, bolsa, mochila, dentro: false, bandeja: { leva: [], entrega: [] }, olhando: null, viu: {}, sabeSenha: false, negocio: null, acordo: null, barrado: {}, conversado: {}, esperando: null, pagando: null,
})

export const liga = (mundo: Pick<MundoDaLoja, 'regras'>, chave: keyof RegrasDaLoja): boolean => mundo.regras[chave].liga
export const valorDe = (mundo: Pick<MundoDaLoja, 'regras'>, chave: keyof RegrasDaLoja): number => mundo.regras[chave].valor
export const pct = (mundo: Pick<MundoDaLoja, 'regras'>, chave: keyof RegrasDaLoja): number => mundo.regras[chave].valor / 100
export const mercadoria = (mundo: MundoDaLoja, id: string): Mercadoria | undefined => mundo.loja.estoque.find((m) => m.id === id)
export const naBandeja = (pessoa: Pick<PessoaNaLoja, 'bandeja'>, id: string): number => pessoa.bandeja.leva.find((l) => l.m === id)?.n ?? 0

/** O que sobra na vitrine depois das bandejas de quem está na loja. */
export const livres = (mundo: MundoDaLoja, m: Mercadoria): number => m.qtd - Object.values(mundo.pessoas).reduce((soma, p) => soma + (p.dentro ? naBandeja(p, m.id) : 0), 0)
/** De quem é a bandeja que está com a última. */
export const comQuemEsta = (mundo: MundoDaLoja, quem: string, m: Mercadoria): string | null => Object.keys(mundo.pessoas).find((k) => k !== quem && mundo.pessoas[k].dentro && naBandeja(mundo.pessoas[k], m.id) > 0) ?? null
export const vePorBaixo = (mundo: MundoDaLoja, quem: string): boolean => liga(mundo, 'balcao') && mundo.pessoas[quem]?.sabeSenha === true
export const podeVer = (mundo: MundoDaLoja, quem: string, m: Mercadoria): boolean => !m.escondida || vePorBaixo(mundo, quem)
export const atendida = (mundo: MundoDaLoja, quem: string): boolean => !liga(mundo, 'fila') || mundo.fila[0] === quem
