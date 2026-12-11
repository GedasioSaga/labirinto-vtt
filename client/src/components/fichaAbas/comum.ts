import { createContext } from 'react'
import type { CartaoDaFicha } from '../../lib/personagem'
import type { AbaDoSistema } from '../../lib/sistemaDeRpg'
import { ABA_DAS_ARMAS } from '../../lib/batalha/leituraDaFicha'
import { categoriaSemTiro } from '../escolhaDeCampo'

/**
 * LC-2 (PENDENCIAS das condições personalizáveis, nº 7): o cartão que a janela abre já à vista ("Abrir a habilidade" de
 * Livros › Condições, `GavetaDaFicha`). A aba dele nasce escolhida e, na edição, ele nasce aberto e rolado até a vista.
 * `null` = nenhum (todo outro lugar que abre a ficha).
 */
export const CartaoParaAbrirContexto = createContext<string | null>(null)

/**
 * A arma tem categoria que não atira (Branca, Arremesso, Natural)? Então a
 * Capacidade e os tipos de bala saem da tela; o dado fica guardado e volta se
 * a categoria voltar a De fogo ou Híbrida. Sem categoria (arma antiga, ou
 * texto fora da lista) mostra tudo, como antes.
 */
export function armaQueNaoAtira(aba: AbaDoSistema, cartao: CartaoDaFicha): boolean {
  return aba.id === ABA_DAS_ARMAS && categoriaSemTiro(cartao.campos)
}
