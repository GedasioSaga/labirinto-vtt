/** Os textos do rastro de UMA ficha, um lugar só para a ficha e para os dois menus do botão direito. */
import type { RastroDaFicha } from '../../regras/rastros'
import type { QuemDeixaRastro } from '../../types/mapa/rastros'

export const RASTROS_DA_FICHA: readonly RastroDaFicha[] = ['cena', 'sempre', 'nunca']

export const NOME_DO_RASTRO: Readonly<Record<RastroDaFicha, string>> = {
  cena: 'Segue a cena',
  sempre: 'Sempre deixa',
  nunca: 'Nunca deixa',
}

const O_QUE_A_CENA_DIZ: Readonly<Record<QuemDeixaRastro, string>> = {
  jogadores: 'Nesta cena, só a ficha de jogador deixa.',
  todos: 'Nesta cena, todos deixam.',
  escolhidas: 'Nesta cena, só deixa quem você escolher.',
}

/** A frase do que muda na mesa, embaixo da escolha. */
export function fraseDoRastro(rastro: RastroDaFicha, cena: { ligado: boolean; quem: QuemDeixaRastro }): string {
  if (rastro === 'nunca') return 'Anda sem marcar o chão, como um fantasma.'
  if (!cena.ligado) return 'Os rastros desta cena estão desligados: ninguém deixa.'
  if (rastro === 'cena') return O_QUE_A_CENA_DIZ[cena.quem]
  return cena.quem === 'escolhidas' ? 'Deixa rastro: é uma das que você escolheu.' : 'Deixa rastro mesmo com a cena em "Só jogadores".'
}
