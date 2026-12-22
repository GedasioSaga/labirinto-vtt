/** O que cobre o mapa (goal de 22/12/2026, item 20): como o telhado e a copa abrem. Contas em `regras/coberturas.ts`. */

export interface CoberturasDoMapa {
  /** O telhado abre só no que a ficha enxerga. Ausente ou desligado = abre a casa inteira, como antes. `forca` em %, 20 a 100. */
  telhado?: { ligado: boolean; forca: number }
  /**
   * A copa cobre o que está embaixo e abre em volta da ficha. Ausente ou desligada = árvore no chão, como antes.
   * `forca` em %, 30 a 100; `clareira` = o raio aberto, em casas, 1 a 8.
   */
  copa?: { ligada: boolean; forca: number; clareira: number }
}
