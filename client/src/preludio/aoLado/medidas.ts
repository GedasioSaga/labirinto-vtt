/**
 * AS MEDIDAS DO PAINEL AO LADO DO MAPA: a largura que o mestre arrasta e quais
 * livros saem da frente para o mapa continuar jogável. Regras puras; quem mede
 * e aplica é `useLivrosDoPainel.ts` e `BordaDoPainel.tsx`.
 */

/** Mais estreito que isto, as três vistas e a barra do quadro não cabem. */
export const LARGURA_MINIMA = 400
/** Teto de leitura: mais largo que isto é caso de janela própria. */
export const LARGURA_MAXIMA = 960
export const PASSO = 16
export const PASSO_LONGO = 64
export const CHAVE_DA_LARGURA = 'lb-preparo:largura-ao-lado'

/** Com menos mapa que isto ao abrir, um livro sai da frente. */
const MAPA_CONFORTAVEL = 640
/** Com o painel aberto o mestre reabre um livro: abaixo disto, o outro sai. */
const MAPA_MINIMO = 440
/** A lombada de cada livro com a margem (livro.css). */
const LOMBADA = 64
/** A folga entre o painel e o que está à direita dele. */
const FOLGA = 12

export function prenderLargura(largura: number): number {
  if (!Number.isFinite(largura)) return LARGURA_MINIMA
  return Math.round(Math.min(LARGURA_MAXIMA, Math.max(LARGURA_MINIMA, largura)))
}

/** `null` = o mestre nunca arrastou (vale a largura padrão do CSS), ou o guardado não presta. */
export function lerLargura(bruto: string | null): number | null {
  if (bruto === null || bruto.trim() === '') return null
  const numero = Number(bruto)
  return Number.isFinite(numero) && numero > 0 ? prenderLargura(numero) : null
}

export interface LivrosAbertos {
  readonly esquerdo: boolean
  readonly direito: boolean
}

export interface Vao {
  readonly janela: number
  readonly painel: number
  readonly paginaEsquerda: number
  readonly paginaDireita: number
}

/** O que sobra de mapa entre o livro do mestre e o painel. */
export function mapaQueSobra({ janela, painel, paginaEsquerda, paginaDireita }: Vao, livros: LivrosAbertos): number {
  return janela - painel - FOLGA - LOMBADA * 2 - (livros.esquerdo ? paginaEsquerda : 0) - (livros.direito ? paginaDireita : 0)
}

/** Ao abrir o painel: o livro do mestre recolhe primeiro; o da mesa (chat, grupo) só se ainda faltar mapa. */
export function livrosAoAbrir(vao: Vao, livros: LivrosAbertos): LivrosAbertos {
  if (mapaQueSobra(vao, livros) >= MAPA_CONFORTAVEL) return livros
  const semEsquerdo = { ...livros, esquerdo: false }
  return mapaQueSobra(vao, semEsquerdo) >= MAPA_CONFORTAVEL ? semEsquerdo : { esquerdo: false, direito: false }
}

/** Com o painel aberto, o mestre abriu um livro (`qual`): ele fica, e o outro sai se o mapa sumiu. */
export function livrosAoReabrir(vao: Vao, livros: LivrosAbertos, qual: keyof LivrosAbertos): LivrosAbertos {
  if (mapaQueSobra(vao, livros) >= MAPA_MINIMO) return livros
  return qual === 'esquerdo' ? { ...livros, direito: false } : { ...livros, esquerdo: false }
}
