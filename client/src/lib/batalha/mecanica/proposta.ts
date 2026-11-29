import type { CartaoDaFicha } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { lerMecanica, type MecanicaV1 } from './modelo'
import { guardarMecanica } from './modelos'
import { cartaoComTextoGerado, type CartaoComTexto } from './textoGerado'

/**
 * A DECISÃO DO MESTRE SOBRE A PROPOSTA DO DONO (fatia C2; condições personalizáveis, PLANO.md E7 e D5). Saiu do
 * `decidirProposta` do editor de habilidades (`components/batalha/editor/EditorDaHabilidade.tsx`) para a aba "Condições
 * dos jogadores" de Livros › Condições aprovar e recusar pela MESMA regra: aprovar pela aba e pela janela da ficha dá o
 * mesmo cartão.
 *
 * A regra: aceitar = a proposta vira a mecânica (inteira: o que o dono mandou na técnica toda, não só a condição), com os
 * campos de texto que a mecânica diz (`cartaoComTextoGerado`, o ponto único), e a proposta sai; recusar = só a proposta
 * sai. A proposta que não se lê (torta, ou de um app mais novo) não é aceita: sai como na recusa, e quem mostra o botão o
 * deixa apagado (`propostaQueSeAceita`).
 *
 * Puro: sem store, sem Tauri, sem DOM.
 */

/** O que a decisão dá: o cartão novo e, na aceita, a mecânica que passou a valer (o editor a põe no rascunho). */
export type DecisaoDaProposta = { tipo: 'aceita'; cartao: CartaoDaFicha; mecanica: MecanicaV1 } | { tipo: 'recusada'; cartao: CartaoDaFicha }

/** A mecânica que a proposta do cartão traz, quando ela se lê; `null` = sem proposta, ou proposta que não se lê. */
export function propostaQueSeAceita(cartao: Pick<CartaoDaFicha, 'mecanicaProposta'>): MecanicaV1 | null {
  if (cartao.mecanicaProposta === undefined) return null
  const lida = lerMecanica(cartao.mecanicaProposta)
  return lida.tipo === 'pecas' ? lida.mecanica : null
}

/**
 * Aceita ou recusa a proposta do cartão. `comTexto` = os campos de texto que a mecânica escreve (`'tecnica'` ou
 * `'arma'`); `null` no item, que não tem campo de texto.
 */
export function decidirProposta(cartao: CartaoDaFicha, aceitar: boolean, sistema: SistemaDeRpg, comTexto: CartaoComTexto | null): DecisaoDaProposta {
  const { mecanicaProposta: _fora, ...semProposta } = cartao
  const proposta = aceitar ? propostaQueSeAceita(cartao) : null
  if (proposta === null) return { tipo: 'recusada', cartao: semProposta }
  const aceito: CartaoDaFicha = { ...semProposta, mecanica: guardarMecanica(proposta) }
  return { tipo: 'aceita', cartao: comTexto === null ? aceito : cartaoComTextoGerado(cartao, aceito, sistema, comTexto), mecanica: proposta }
}
