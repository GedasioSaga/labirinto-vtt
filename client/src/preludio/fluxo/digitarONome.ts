/**
 * LETRA É NOME OU É ATALHO? Com a caixa escolhida, N, L, P e 1 a 5 são atalhos,
 * mas quem começa a digitar "Lobos famintos" está escrevendo o nome dela. É nome
 * quando a letra não é atalho, quando vem maiúscula, quando vem logo atrás de um
 * atalho (e então ele se desfaz) ou quando a pessoa acabou de clicar de novo na
 * caixa já escolhida: dois cliques lentos demais para o navegador contar como um par.
 *
 * O atalho vale na hora, sem esperar para ver se vem outra letra: quem usa N
 * para criar vê a caixa nascer com a tecla. Quem escreve "noite" a vê sumir.
 */

/** Letras mais juntas que isto são uma palavra. */
const NUMA_PALAVRA_MS = 400
/** Por este tempo depois do segundo clique, letra é nome. */
const QUIS_ABRIR_MS = 3000
const LETRA = /^[\p{L}\p{N}]$/u
/** Emendadas, e nenhum nome começa assim: a mesma letra (P e P marca e desmarca) e o número do tipo com a letra de um atalho (4 e N: vira pista, e vem a próxima). */
const DOIS_ATALHOS = /^(?:nn|ll|pp|[1-5][nlp])$/

export interface Tecla {
  readonly key: string
  readonly timeStamp: number
}

export interface NomeDigitado {
  readonly texto: string
  /** O passo de antes dos atalhos que eram letras; `null` = nenhum chegou a valer. */
  readonly voltarA: number | null
}

export class Digitacao {
  private atalhos: { readonly id: string; readonly quando: number; readonly texto: string; readonly antes: number } | null = null
  private clique: { readonly id: string; readonly quando: number } | null = null

  clicouDeNovo(id: string, quando: number): void {
    this.atalhos = null
    this.clique = { id, quando }
  }

  /** O começo do nome que esta tecla escreve; `null` = ela não é de nome (é atalho, ou não é letra). */
  nome(id: string, { key, timeStamp }: Tecla, ehAtalho: boolean): NomeDigitado | null {
    const palavra = this.palavraEm(timeStamp, key, id)
    const quisAbrir = this.clique?.id === id && timeStamp - this.clique.quando < QUIS_ABRIR_MS
    const letra = LETRA.test(key) && (palavra !== null || quisAbrir || key !== key.toLowerCase() || !ehAtalho)
    if (!letra && !(palavra !== null && key === ' ')) return null
    this.atalhos = null
    this.clique = null
    return { texto: (palavra?.texto ?? '') + key, voltarA: palavra?.antes ?? null }
  }

  /**
   * O N já abriu o nome da caixa que criou, e é nesse campo que cai a letra
   * seguinte: logo atrás dele, ela é da palavra começada na outra caixa.
   * Maiúscula não: nenhuma palavra é "nFarol", e o nome é o da caixa nova.
   */
  noCampoNovo({ key, timeStamp }: Tecla): (NomeDigitado & { readonly id: string }) | null {
    const palavra = this.palavraEm(timeStamp, key)
    if (palavra === null) return null
    this.atalhos = null
    return LETRA.test(key) && key === key.toLowerCase() ? { id: palavra.id, texto: palavra.texto + key, voltarA: palavra.antes } : null
  }

  /** Um atalho valeu: se a palavra continuar, ele era a primeira letra dela. */
  valeuAtalho(id: string, { key, timeStamp }: Tecla, antes: number): void {
    this.atalhos = { id, quando: timeStamp, texto: key, antes }
  }

  /** A palavra que esta tecla continua. */
  private palavraEm(agora: number, key: string, id = this.atalhos?.id): Digitacao['atalhos'] {
    const { atalhos } = this
    return atalhos !== null && atalhos.id === id && !DOIS_ATALHOS.test(atalhos.texto + key) && agora - atalhos.quando < NUMA_PALAVRA_MS ? atalhos : null
  }
}
