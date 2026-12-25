import { create } from 'zustand'
import { CENARIO_PADRAO } from '../cenario/catalogo'
import type { VerbeteNaTela } from '../net/protocolo/verbetesRevelados'
import type { RevelacaoAberta } from './cenarioNaTela'

/**
 * O QUE VOCÊ JÁ SABE (24/12/2026): os cartões do Prelúdio que o mestre revelou
 * a esta jogadora. A conexão guarda a lista (`state.verbetes`); a tela a espelha
 * aqui para o Caderno a ler sem passar por todo o painel, como a releitura.
 */
interface VerbetesNaTela {
  readonly verbetes: readonly VerbeteNaTela[]
  /** O aviso de várias reveladas de uma vez, enquanto está na tela. */
  readonly novas: { readonly id: number; readonly quantas: number } | null
  /** Quantas vezes ela pediu para ir até as pistas: o painel atende cada pedido uma vez. */
  readonly pedidos: number
}
export const useVerbetesNaTela = create<VerbetesNaTela>()(() => ({ verbetes: [], novas: null, pedidos: 0 }))

/** Chegaram outras com o aviso ainda na tela: ele conta todas. */
export function avisarPistasNovas(recebidas: { readonly id: number; readonly quantas: number } | undefined): void {
  useVerbetesNaTela.setState(({ novas }) => ({ novas: recebidas === undefined ? null : { id: recebidas.id, quantas: recebidas.quantas + (novas?.quantas ?? 0) } }))
}

/** Abre o painel em Lugares, nas "Minhas pistas". */
export function irAsPistas(): void {
  useVerbetesNaTela.setState(({ pedidos }) => ({ novas: null, pedidos: pedidos + 1 }))
}

/** O cartão na tela: a revelação datilografada, com o retrato, o nome e o texto. */
export function revelacaoDoVerbete({ nome, texto, imagem }: VerbeteNaTela): RevelacaoAberta {
  return { imagem: imagem === undefined ? null : { src: imagem, cenario: CENARIO_PADRAO }, nome, descricao: texto, quando: 'primeira' }
}
