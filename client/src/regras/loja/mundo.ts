import type { ContaNaLoja, FaixaDaAmizade, JeitoDaLoja, LivroDaLoja, LugarDaLoja, NoticiaDaLoja, PrateleiraDaLoja } from '../../types/mapa/loja'
import { CASA_DE_FABRICA, type CasaDaLoja } from './casa'
import type { RegrasDaLoja } from './escolhas'
import { caixaDeHoje, contaNoLivro, type RegraDoCaixa } from './livro'
import type { PechinchaAberta, Sentiu } from './pechincha'

/**
 * A LOJA ENQUANTO ALGUÉM ESTÁ NELA: o lugar, o que há na vitrine, quem entrou, as bandejas e as conversas. Só do mestre. As mercadorias
 * vêm do pino e a mochila e a bolsa vêm da ficha a cada gesto (`doPino.ts`); o resto mora na memória da sala. Pura: sem tela e sem relógio.
 */

/** O começo do id da coisa digitada na mochila: sem o do Acervo ela não vira mercadoria inteira, e a loja não a recebe. */
export const SOLTA = 'solta:'
/** Uma coisa como a loja a conhece. `id`: o do Acervo; a digitada tem um só dela (`SOLTA`), e nunca é igual a outra. */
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
  /** Só a partir desta faixa da amizade. */
  faixa?: string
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
  /** O teste de perícia desta conversa, já rolado. */
  teste?: { passou: boolean }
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
  pagando: { saldo: number; fiado?: true } | null
  /** De quem é a conta no livro. Ausente = a da própria pessoa. */
  de?: string
  /** O lance dela que está na frente num leilão: essas moedas não compram outra coisa. */
  preso?: number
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
    /** A mercadoria que está no martelo: uma dela não se vende enquanto isso. */
    noMartelo?: string
  }
  /** Ausente = a de fábrica. */
  casa?: CasaDaLoja
  livro?: LivroDaLoja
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

export const casaDe = (mundo: Pick<MundoDaLoja, 'casa'>): CasaDaLoja => mundo.casa ?? CASA_DE_FABRICA
export const contaDela = (mundo: Pick<MundoDaLoja, 'livro' | 'pessoas'>, quem: string): ContaNaLoja => contaNoLivro(mundo.livro, mundo.pessoas[quem]?.de ?? quem, mundo.pessoas[quem]?.nome ?? '')
export const regraDoCaixa = (mundo: Pick<MundoDaLoja, 'regras' | 'casa'>): RegraDoCaixa => ({ liga: liga(mundo, 'caixa'), cheio: valorDe(mundo, 'caixa'), volta: casaDe(mundo).caixa.volta })
/** `null` = a loja sem conta de caixa: compra sem fim, como antes. */
export const noCaixa = (mundo: Pick<MundoDaLoja, 'regras' | 'casa' | 'livro' | 'dia'>): number | null => (liga(mundo, 'caixa') ? caixaDeHoje(mundo.livro, mundo.dia, regraDoCaixa(mundo)) : null)
/** Quando o caixa não alcança, a loja completa em coisas: aí comprar e vender cabem na mesma bandeja. */
export const completaEmTroca = (mundo: Pick<MundoDaLoja, 'regras' | 'casa'>): boolean => liga(mundo, 'caixa') && casaDe(mundo).caixa.quandoAcaba === 'troca'
export const livreNaBolsa = (p: Pick<PessoaNaLoja, 'bolsa' | 'preso'>): number => p.bolsa - (p.preso ?? 0)

/** A faixa em que estes pontos caem: a mais alta que eles alcançam. */
export const faixaDos = (faixas: readonly FaixaDaAmizade[], pontos: number): FaixaDaAmizade => faixas.reduce((melhor, faixa) => (faixa.de <= pontos && faixa.de >= melhor.de ? faixa : melhor))
/** `null` = a amizade está desligada. */
export const faixaDela = (mundo: Pick<MundoDaLoja, 'regras' | 'casa' | 'livro' | 'pessoas'>, quem: string): FaixaDaAmizade | null => (liga(mundo, 'amizade') ? faixaDos(casaDe(mundo).amizade.faixas, contaDela(mundo, quem).amizade ?? 0) : null)
/** A coisa de uma faixa só aparece dela para cima. Com a amizade desligada, ou a faixa apagada, fica guardada. */
function abreAFaixa(mundo: MundoDaLoja, quem: string, faixa: string | undefined): boolean {
  if (faixa === undefined) return true
  const alvo = casaDe(mundo).amizade.faixas.find(({ id }) => id === faixa)
  return alvo !== undefined && liga(mundo, 'amizade') && (contaDela(mundo, quem).amizade ?? 0) >= alvo.de
}

/** A última que as duas podem pôr na bandeja: leva quem fechar antes. */
const daQuemFechar = (mundo: MundoDaLoja, m: Mercadoria): boolean => liga(mundo, 'disputa') && m.qtd === 1 && casaDe(mundo).disputa.modo === 'antes'
/** O que sobra na vitrine depois das bandejas de quem está na loja. `quem`: a última em disputa só conta a bandeja dela. */
export const livres = (mundo: MundoDaLoja, m: Mercadoria, quem?: string): number => {
  const dividida = daQuemFechar(mundo, m)
  return m.qtd - (mundo.loja.noMartelo === m.id ? 1 : 0) - Object.entries(mundo.pessoas).reduce((soma, [k, p]) => soma + (p.dentro && (!dividida || k === quem) ? naBandeja(p, m.id) : 0), 0)
}
const quer = (p: PessoaNaLoja, id: string): boolean => p.dentro && (naBandeja(p, id) > 0 || (p.olhando !== null && 'm' in p.olhando && p.olhando.m === id))
/** Duas querem a última: ela e mais alguém a olham de perto ou a têm na bandeja. */
export const disputada = (mundo: MundoDaLoja, quem: string, m: Mercadoria): boolean =>
  liga(mundo, 'disputa') && m.qtd === 1 && m.preco !== null && mundo.loja.noMartelo !== m.id && quer(mundo.pessoas[quem], m.id) && Object.entries(mundo.pessoas).some(([k, p]) => k !== quem && quer(p, m.id))
/** As outras pessoas que querem a última que ela quer. */
export const rivais = (mundo: MundoDaLoja, quem: string, id: string): string[] => Object.keys(mundo.pessoas).filter((k) => k !== quem && quer(mundo.pessoas[k], id))
/** De quem é a bandeja que está com a última. */
export const comQuemEsta = (mundo: MundoDaLoja, quem: string, m: Mercadoria): string | null => Object.keys(mundo.pessoas).find((k) => k !== quem && mundo.pessoas[k].dentro && naBandeja(mundo.pessoas[k], m.id) > 0) ?? null
export const vePorBaixo = (mundo: MundoDaLoja, quem: string): boolean => liga(mundo, 'balcao') && mundo.pessoas[quem]?.sabeSenha === true
export const podeVer = (mundo: MundoDaLoja, quem: string, m: Mercadoria): boolean => (!m.escondida || vePorBaixo(mundo, quem)) && abreAFaixa(mundo, quem, m.faixa)
/** Nem debaixo do balcão nem guardada para uma faixa: é onde a loja põe o que compra. */
export const paraTodos = (m: Pick<Mercadoria, 'escondida' | 'faixa'>): boolean => !m.escondida && m.faixa === undefined
export const atendida = (mundo: MundoDaLoja, quem: string): boolean => !liga(mundo, 'fila') || mundo.fila[0] === quem
