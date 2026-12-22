/** A imagem de fundo para os jogadores (goal de 22/12/2026, item 27). Lida em `lib/fundoDoJogador.ts`. */

/** Ausente = só o mestre vê a imagem de fundo, como antes. */
export interface FundoDoJogador {
  ligado: true
  /** O quanto a imagem aparece por cima da cor do mapa, em % (10 a 100). Ausente = inteira. */
  forca?: number
}
