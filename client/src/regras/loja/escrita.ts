import type { FaixaDaAmizade } from '../../types/mapa/loja'
import { AMIZADE_MAX } from './casa'
import { comMudanca, mudancaOuNada, type MudancaNoLivro } from './livro'
import { casaDe, contaDela, liga, regraDoCaixa, type MundoDaLoja } from './mundo'

/** O QUE UM GESTO ESCREVE NO LIVRO: muda o livro do rascunho e devolve a mudança, para ir na mesma gravação da bolsa. */

export type Escrita = Partial<Omit<MudancaNoLivro, 'de' | 'nome'>>

/** `{}` = nada a escrever (a loja sem regra nova). A frase = não dá, e o rascunho inteiro cai com ela. */
export function escrever(mundo: MundoDaLoja, quem: string, muda: Escrita): { livro?: MudancaNoLivro } | string {
  const { de, nome } = contaDela(mundo, quem)
  const caixa = regraDoCaixa(mundo)
  const mudanca = mudancaOuNada({ de, nome, caixa: 0, amizade: 0, fiados: [], ...muda }, caixa)
  if (mudanca === null) return {}
  const livro = comMudanca(mundo.livro, mudanca, mundo.dia, caixa)
  if (typeof livro === 'string') return livro
  mundo.livro = livro
  return { livro: mudanca }
}

/** A amizade que sobe por comprar ou presentear: uma vez por dia do calendário cada um. */
export function subida(mundo: MundoDaLoja, quem: string, por: 'compra' | 'presente'): Pick<Escrita, 'amizade' | 'subiu'> {
  const { porCompra, porPresente } = casaDe(mundo).amizade
  const quanto = por === 'compra' ? porCompra : porPresente
  if (!liga(mundo, 'amizade') || quanto === 0) return {}
  const conta = contaDela(mundo, quem)
  const antes = conta.subiuEm?.[por] ?? null
  return antes === mundo.dia ? {} : { amizade: Math.min(quanto, AMIZADE_MAX - (conta.amizade ?? 0)), subiu: { por, antes, depois: mundo.dia } }
}

/** O maior desconto que alguém alcança: o que a loja paga por uma coisa conta com ele, senão a volta daria lucro a quem é da casa. */
export const maiorDesconto = (mundo: Pick<MundoDaLoja, 'regras' | 'casa'>): number => (liga(mundo, 'amizade') ? casaDe(mundo).amizade.faixas.reduce((maior: number, { desconto }: FaixaDaAmizade) => Math.max(maior, desconto), 0) : 0)
