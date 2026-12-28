import { create } from 'zustand'
import type { ImagemDoQuadro } from '../../lib/preparo/imagemDoQuadro'
import type { LeituraDoQuadro } from '../../lib/preparo/leituraDoQuadro'

/**
 * O QUADRO ABERTO, visto de fora do editor e sem puxar o tldraw (fatia F3b):
 * a busca (Ctrl+K) acha os cartões dele e põe um verbete nele. O editor do
 * quadro se registra ao montar e sai ao desmontar; fora do quadro, `null`.
 */

export interface CartaoNoQuadroAberto {
  /** O id da forma no tldraw (`shape:…`). */
  readonly formaId: string
  /** O verbete do Prelúdio que o cartão desenha (já achado pelo id do Grimório, se for o caso). */
  readonly verbeteId: string
}

export interface QuadroAberto {
  readonly id: string
  readonly nome: string
  /** Pode receber cartão novo (não é só para ver nem está travado). */
  readonly editavel: boolean
  cartoes(): readonly CartaoNoQuadroAberto[]
  /** O que está escrito nele agora, com o que ainda não foi ao disco. */
  leitura(): LeituraDoQuadro
  /** Leva a câmera até a forma (cartão, nota, moldura…), em qualquer página, e a seleciona. */
  irAoCartao(formaId: string): void
  /** Afasta a câmera até a página inteira caber: é onde para quem pediu o quadro, e não um ponto dele. */
  verTudo(): void
  /** Põe o cartão do verbete no meio da vista, com as setas das ligações. */
  porNoQuadro(verbeteId: string): void
}

let aberto: QuadroAberto | null = null

export function definirQuadroAberto(quadro: QuadroAberto | null): void {
  aberto = quadro
}

export function quadroAberto(): QuadroAberto | null {
  return aberto
}

/** O que está escolhido no quadro aberto (um só): a faixa da sessão põe no mapa o cartão escolhido, e mostra a imagem escolhida. */
export type EscolhaNoQuadro =
  | { readonly t: 'nada' }
  | { readonly t: 'imagem'; readonly formaId: string; readonly imagem: ImagemDoQuadro }
  | { readonly t: 'cartao'; readonly verbeteId: string }

export const NADA_ESCOLHIDO: EscolhaNoQuadro = { t: 'nada' }

export const useEscolhaNoQuadro = create<{ escolha: EscolhaNoQuadro }>()(() => ({ escolha: NADA_ESCOLHIDO }))

/** O verbete vira cartão? Página e sessão não (o Grimório também só tinha personagem, cenário e item). */
export function viraCartao(tipo: string): boolean {
  return tipo !== 'pagina' && tipo !== 'sessao'
}

/** O que a gaveta de verbetes põe no arrasto: o id do verbete (o quadro lê no soltar). */
export const MIME_DO_VERBETE = 'application/x-preludio-verbete'

/** Até quando o foco fica onde o teclado o pôs (as abas da sessão), sem o quadro que abre tomá-lo. */
let focoForaAte = 0
const JANELA_DO_FOCO_MS = 2000

export function guardarFocoFora(): void {
  focoForaAte = Date.now() + JANELA_DO_FOCO_MS
}

export function focoFicaFora(): boolean {
  return Date.now() < focoForaAte
}
