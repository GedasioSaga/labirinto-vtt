/**
 * CONGELADO — a ficha congelada pelo mestre (`Token.congelado`), a mesma
 * leitura no mestre (que recusa o pedido) e no jogador (que apaga o botão e
 * mostra o aviso). Antes cada tela comparava o campo à mão.
 */

/** A ficha está congelada? Só `true` conta: o mapa do disco chega cru. */
export function estaCongelada(ficha: { readonly congelado?: unknown }): boolean {
  return ficha.congelado === true
}
