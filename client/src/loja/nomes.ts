import type { DesenhoDaCoisa } from '../regras/loja/desenhoDaCategoria'

/** Como cada tipo de coisa se chama na tela. */
export const NOME_DO_TIPO: Readonly<Record<DesenhoDaCoisa, string>> = {
  arma: 'Arma', armadura: 'Armadura', ferramenta: 'Ferramenta', remedio: 'Remédio', erva: 'Erva', comida: 'Comida', bebida: 'Bebida', livro: 'Livro',
  papel: 'Papel', joia: 'Joia', tecido: 'Tecido', casa: 'Para a casa', curiosidade: 'Curiosidade', segredo: 'Fora da lei',
}
