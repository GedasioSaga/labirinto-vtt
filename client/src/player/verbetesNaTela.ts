import { create } from 'zustand'
import { CENARIO_PADRAO } from '../cenario/catalogo'
import type { VerbeteNaTela } from '../net/protocolo/verbetesRevelados'
import type { RevelacaoAberta } from './cenarioNaTela'

/**
 * O QUE VOCÊ JÁ SABE (24/12/2026): os cartões do Prelúdio que o mestre revelou
 * a esta jogadora. A conexão guarda a lista (`state.verbetes`); a tela a espelha
 * aqui para o Caderno a ler sem passar por todo o painel, como a releitura.
 */
export const useVerbetesNaTela = create<{ verbetes: readonly VerbeteNaTela[] }>()(() => ({ verbetes: [] }))

/** O cartão na tela: a revelação datilografada, com o retrato, o nome e o texto. */
export function revelacaoDoVerbete({ nome, texto, imagem }: VerbeteNaTela): RevelacaoAberta {
  return { imagem: imagem === undefined ? null : { src: imagem, cenario: CENARIO_PADRAO }, nome, descricao: texto, quando: 'primeira' }
}
