/**
 * A NARRAÇÃO NA TELA (26/12/2026) no fio. Subir na tela é do envelope da mensagem AO VIVO (`chat.msg.tela`,
 * `sussurro.msg.tela`, com os ajustes do mestre), nunca da linha: a história de quem entra ou volta não a leva, e frase velha
 * não sobe. A página responde `narracao.subiu` quando a frase aparece de verdade; quantas subiram é só do mestre.
 */
import { ehTextoAte, isRecord } from '../lib/fio/validar'
import { lerAjustesDaNarracao, type AjustesDaNarracao } from '../regras/narracao'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

/** Jogador -> mestre: a linha `id` apareceu na tela dela. */
export interface NarracaoSubiuMessage {
  type: 'narracao.subiu'
  id: string
}

export function parseNarracaoSubiu(value: Record<string, unknown>): NarracaoSubiuMessage | null {
  return ehTextoAte(value.id, 1, REQ_ID_MAX_LENGTH) ? { type: 'narracao.subiu', id: value.id } : null
}

/** O `tela` do envelope, só com a linha marcada como do Narrador; sem ela, ou torto, a linha fica no chat. */
export function lerTelaDaNarracao(msg: { narrador?: true }, value: unknown): { tela?: AjustesDaNarracao } {
  return msg.narrador === true && isRecord(value) ? { tela: lerAjustesDaNarracao(value) } : {}
}
