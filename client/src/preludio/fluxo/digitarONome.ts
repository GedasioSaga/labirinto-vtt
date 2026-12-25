import type { Fluxo } from '../../lib/preparo/tipos'

/**
 * LETRA É NOME OU É ATALHO? Com a caixa escolhida, N, L, P e 1 a 5 são atalhos,
 * mas quem começa a digitar "Lobos famintos" está escrevendo o nome dela. É nome
 * quando a letra não é atalho, quando vem maiúscula, quando vem logo atrás de um
 * atalho (e então ele se desfaz) ou quando a pessoa acabou de clicar de novo na
 * caixa já escolhida: dois cliques lentos demais para o navegador contar como um par.
 */

/** Letras mais juntas que isto são uma palavra. */
const NUMA_PALAVRA_MS = 700
/** Por este tempo depois do segundo clique, letra é nome. */
const QUIS_ABRIR_MS = 3000
const LETRA = /^[\p{L}\p{N}]$/u

export interface Tecla {
  readonly key: string
  readonly timeStamp: number
}

export interface NomeDigitado {
  readonly texto: string
  /** O fluxo de antes dos atalhos que eram letras; `null` = nenhum chegou a valer. */
  readonly voltarA: Fluxo | null
}

export class Digitacao {
  private atalhos: { readonly id: string; readonly quando: number; readonly texto: string; readonly antes: Fluxo } | null = null
  private clique: { readonly id: string; readonly quando: number } | null = null

  clicouDeNovo(id: string, quando: number): void {
    this.atalhos = null
    this.clique = { id, quando }
  }

  /** O começo do nome que esta tecla escreve; `null` = ela não é de nome (é atalho, ou não é letra). */
  nome(id: string, { key, timeStamp }: Tecla, ehAtalho: boolean): NomeDigitado | null {
    const palavra = this.palavraEm(id, timeStamp)
    const quisAbrir = this.clique?.id === id && timeStamp - this.clique.quando < QUIS_ABRIR_MS
    const letra = LETRA.test(key) && (quisAbrir || key !== key.toLowerCase() || !ehAtalho)
    if (!letra && !(palavra !== null && key === ' ')) return null
    this.atalhos = null
    this.clique = null
    return { texto: (palavra?.texto ?? '') + key, voltarA: palavra?.antes ?? null }
  }

  /** Um atalho valeu: se a palavra continuar, ele era a primeira letra dela. */
  valeuAtalho(id: string, { key, timeStamp }: Tecla, antes: Fluxo): void {
    const palavra = this.palavraEm(id, timeStamp)
    this.atalhos = { id, quando: timeStamp, texto: (palavra?.texto ?? '') + key, antes: palavra?.antes ?? antes }
  }

  private palavraEm(id: string, agora: number): Digitacao['atalhos'] {
    return this.atalhos !== null && this.atalhos.id === id && agora - this.atalhos.quando < NUMA_PALAVRA_MS ? this.atalhos : null
  }
}
