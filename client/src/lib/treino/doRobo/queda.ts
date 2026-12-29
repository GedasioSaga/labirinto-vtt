import type { RespostaDaQueda } from '../../batalha/combate'
import { perguntasDaQueda } from '../../batalha/queda'
import type { TurnosDaCena } from '../../batalha/turnos'
import { OPCOES_DE_HOJE, type OpcoesDoRobo } from '../opcoesDoRobo'

/**
 * O ROBÔ NA QUEDA (a peça "De pé"): quem chega a 0 de vida com a técnica aberta espera a resposta de "Você caiu. Ativar X?".
 * O robô tenta cada técnica da pergunta, na ordem da ficha, e por fim "Cair", que a mesa sempre aceita: ninguém fica preso
 * na pergunta. O preço, o dado e as condições de cada vez são do motor. Puro.
 */

type AsQuedas = Pick<TurnosDaCena, 'quedas' | 'cartas'>

/** A pergunta que espera uma ficha do robô, com as respostas na ordem de tentar; `null` = nenhuma ficha dele espera. */
export function quedaDoRobo(turnos: AsQuedas, doRobo: (tokenId: string) => boolean, opcoes: Pick<OpcoesDoRobo, 'queda'> = OPCOES_DE_HOJE): { tokenId: string; pedidos: RespostaDaQueda[] } | null {
  const espera = perguntasDaQueda(turnos).find(({ queda }) => doRobo(queda.tokenId))?.queda
  if (espera === undefined) return null
  const { tokenId } = espera
  const tecnicas = opcoes.queda ? (espera.tecnicas ?? []) : []
  return { tokenId, pedidos: [...tecnicas.map((cartaoId): RespostaDaQueda => ({ tokenId, cartaoId })), { tokenId, cartaoId: null }] }
}

/** Alguma ficha na ordem ainda espera a resposta da queda (de gente ou do robô)? Quem saiu da luta não segura ninguém. */
export function temPerguntaDaQueda(turnos: AsQuedas): boolean {
  return perguntasDaQueda(turnos).length > 0
}
