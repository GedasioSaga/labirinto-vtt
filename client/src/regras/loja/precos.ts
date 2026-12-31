import { maiorDesconto } from './escrita'
import { subidaDoAtraso } from './fiado'
import { JEITOS } from './jeitos'
import { faixaDela, liga, livres, pct, podeVer, SOLTA, type CoisaNaLoja, type Mercadoria, type MundoDaLoja, type NaMochila } from './mundo'
import { limitar } from './sorteio'

/**
 * O PREÇO DE CADA COISA. Tudo em moeda inteira: cobrar arredonda para cima, pagar arredonda para baixo, e assim nenhuma volta dá lucro.
 */

/** O maior corte que uma conversa consegue, somando tudo. A conta do que a loja paga conta com ele. */
export const CORTE_MAX = 0.3
/** Folga da conta com vírgula antes de arredondar. */
const QUASE_NADA = 1e-9

/** O pouco do mundo de que o preço da etiqueta depende. */
type ComPrecos = Pick<MundoDaLoja, 'regras'> & { loja: Pick<MundoDaLoja['loja'], 'noticias'> }

/** E o pouco da mercadoria. */
type ComEtiqueta = Pick<Mercadoria, 'preco' | 'qtd' | 'comum' | 'novidade'> & { coisa: Pick<CoisaNaLoja, 'tipo'> }

export const mesmaCoisa = (a: Pick<CoisaNaLoja, 'id'>, b: Pick<CoisaNaLoja, 'id'>): boolean => a.id === b.id

/** Preço de tabela com as notícias do dia. */
function daTabela(mundo: ComPrecos, preco: number, categoria: string): number {
  if (!liga(mundo, 'eventos')) return preco
  const soma = mundo.loja.noticias.reduce((f, noticia) => (noticia.ligada === true && noticia.categoria === categoria ? f + noticia.pct / 100 : f), 1)
  return preco * Math.max(0.1, soma)
}

/** Estoque abaixo do costume encarece, acima barateia. Sem conta de estoque, nada muda. */
function daFalta(mundo: ComPrecos, m: Pick<Mercadoria, 'comum'>, qtd: number): number {
  if (!liga(mundo, 'escassez') || !Number.isFinite(qtd)) return 1
  return limitar(1 + pct(mundo, 'escassez') * (1 - qtd / Math.max(1, m.comum)), 0.5, 1.6)
}

const daNovidade = (mundo: ComPrecos, m: Pick<Mercadoria, 'novidade'>): number => (liga(mundo, 'novidade') && m.novidade ? 1 - pct(mundo, 'novidade') : 1)

/** O que a pessoa muda no preço dela: a faixa da amizade desconta, a conta atrasada pode subir. */
export function fatorDaPessoa(mundo: MundoDaLoja, quem: string): number {
  const desconto = faixaDela(mundo, quem)?.desconto ?? 0
  const sobe = subidaDoAtraso(mundo, quem)
  return ((100 - desconto) * (100 + sobe)) / 10_000
}

/** Quanto custa a unidade que sai com `qtd` na vitrine. O preço a conferir (`null`) não chega aqui: não vai para a bandeja. `fator`: o da pessoa. */
export function precoDaEtiqueta(mundo: ComPrecos, m: ComEtiqueta, qtd: number = m.qtd, fator = 1): number {
  if (m.preco === null || m.preco === 0) return 0
  return Math.max(1, Math.ceil(daTabela(mundo, m.preco, m.coisa.tipo) * daFalta(mundo, m, qtd) * daNovidade(mundo, m) * fator - QUASE_NADA))
}

/** Levar várias: cada uma sai pelo preço da vitrine naquele momento, senão comprar em lote e devolver aos poucos daria lucro. */
export function totalDaCompra(mundo: ComPrecos, m: Mercadoria, n: number, fator = 1): number {
  let total = 0
  for (let k = 0; k < n; k++) total += precoDaEtiqueta(mundo, m, m.qtd - k, fator)
  return total
}

/** O corte que a loja aceita, no segredo: o do mestre, o jeito dela e a `folga` da amizade (em %). */
export function corteDaLoja(mundo: Pick<MundoDaLoja, 'regras'> & { loja: Pick<MundoDaLoja['loja'], 'jeito'> }, folga = 0): number {
  if (!liga(mundo, 'pechincha')) return 0
  return limitar(pct(mundo, 'pechincha') + JEITOS[mundo.loja.jeito].folga + folga / 100, 0.02, CORTE_MAX)
}

/** A loja só compra o tipo de coisa que também vende, a não ser que o mestre abra para tudo. O escondido não conta: entregaria que existe. */
const interessa = (mundo: MundoDaLoja, quem: string, tipo: string): boolean => liga(mundo, 'compraTudo') || mundo.loja.estoque.some((m) => m.coisa.tipo === tipo && podeVer(mundo, quem, m))

/** O que a loja paga por uma unidade, e até onde sobe na conversa. `depois`: quantas ela já terá recebido. */
export function pagaPorUma(mundo: MundoDaLoja, quem: string, v: NaMochila, depois = 1): { paga: number; teto: number } {
  const zero = { paga: 0, teto: 0 }
  if (!liga(mundo, 'vender') || v.usa) return zero
  // A mesma coisa em duas etiquetas: vale a mais barata, senão a volta por ela daria lucro.
  const iguais = mundo.loja.estoque.flatMap((m) => (mesmaCoisa(m.coisa, v.coisa) && podeVer(mundo, quem, m) && m.preco !== null ? [{ preco: m.preco, qtd: m.qtd, comum: m.comum, novidade: m.novidade, tipo: m.coisa.tipo }] : []))
  if (iguais.length === 0 && (v.valor === null || v.coisa.oculta === true || !interessa(mundo, quem, v.coisa.tipo))) return zero
  const menorFator = 1 - maiorDesconto(mundo) / 100
  const contas = (iguais.length > 0 ? iguais : [{ preco: v.valor ?? 0, qtd: 0, comum: 1, novidade: false, tipo: v.coisa.tipo }]).map((m) => {
    const cheio = daTabela(mundo, m.preco, m.tipo) * daFalta(mundo, m, m.qtd + depois)
    const cru = cheio * pct(mundo, 'vender')
    // O menor preço pelo qual qualquer pessoa tiraria a coisa da loja: é o teto do que ela paga.
    const teto = cheio * daNovidade(mundo, m) * (liga(mundo, 'pechincha') ? 1 - CORTE_MAX : 1) * menorFator
    const paga = Math.floor(Math.min(cru, teto) + QUASE_NADA)
    return { paga, teto: Math.max(paga, Math.floor(Math.min(cru * 1.25, teto) + QUASE_NADA)) }
  })
  return contas.reduce((menor, conta) => (conta.paga < menor.paga ? conta : menor))
}

/** O que a loja não compra dela, mas aceita de presente, com a amizade ligada. O que ela mesma não conhece por inteiro fica de fora. */
export const soDePresente = (mundo: MundoDaLoja, quem: string, v: NaMochila): boolean =>
  liga(mundo, 'amizade') && !v.usa && v.coisa.oculta !== true && !v.coisa.id.startsWith(SOLTA) && pagaPorUma(mundo, quem, v).paga === 0

export function totalDaVenda(mundo: MundoDaLoja, quem: string, v: NaMochila, n: number): { paga: number; teto: number } {
  let paga = 0
  let teto = 0
  for (let k = 1; k <= n; k++) {
    const uma = pagaPorUma(mundo, quem, v, k)
    paga += uma.paga
    teto += uma.teto
  }
  return { paga, teto }
}

export interface ContaDaBandeja {
  etiqueta: number
  leva: number
  entrega: number
  /** O que ela paga; negativo = a loja é que paga. */
  saldo: number
  sobra: number
  poupou: number
}

/** A conta da bandeja. O que já foi combinado na pechincha vale pelo combinado; o resto, pela etiqueta. */
export function contaDe(mundo: MundoDaLoja, quem: string): ContaDaBandeja {
  const p = mundo.pessoas[quem]
  const combinado = p.acordo
  const fator = fatorDaPessoa(mundo, quem)
  let etiqueta = 0
  let leva = combinado?.lado === 'compra' ? combinado.valor : 0
  for (const { m: id, n } of p.bandeja.leva) {
    const m = mundo.loja.estoque.find((x) => x.id === id)
    if (m === undefined) continue
    const total = totalDaCompra(mundo, m, n, fator)
    etiqueta += total
    if (combinado?.lado !== 'compra' || combinado.itens[id] === undefined) leva += total
  }
  let entrega = combinado?.lado === 'venda' ? combinado.valor : 0
  for (const { v: id, n } of p.bandeja.entrega) {
    const v = p.mochila.find((x) => x.id === id)
    if (v !== undefined && (combinado?.lado !== 'venda' || combinado.itens[id] === undefined)) entrega += totalDaVenda(mundo, quem, v, n).paga
  }
  const saldo = leva - entrega
  return { etiqueta, leva, entrega, saldo, sobra: p.bolsa - saldo, poupou: Math.max(0, etiqueta - leva) }
}

/** Dá para pôr mais uma destas na bandeja? */
export const temLivre = (mundo: MundoDaLoja, m: Mercadoria): boolean => m.preco !== null && livres(mundo, m) >= 1
