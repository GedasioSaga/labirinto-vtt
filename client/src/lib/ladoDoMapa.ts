/**
 * O teto do lado do mapa, em casas, sozinho num arquivo: a página do jogador também confere por ele, e não deve carregar o
 * `mapFactory.ts` (o editor inteiro) por causa de um número.
 *
 * Era 500 (12/11/2026, E15, decisão 18); a cidade de 10.000 casas pede perto de 935.
 */
export const MAP_SIDE_MAX = 1000
