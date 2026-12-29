/**
 * A FICHA RECUSADA PELO LOBBY, no fio (29/12/2026): a ficha se grava antes da resposta, e recusada nada muda no mapa nem nas
 * mochilas. O motivo da mensagem segue o de sempre (`unavailable`): a página aberta desde antes da atualização lê uma recusa em vez
 * de esperar para sempre, e a nova lê o campo e diz por quê.
 */
export interface ComFichaRecusada {
  fichaRecusada?: true
}

/** O motivo só desta página, para o que o fio diz em `fichaRecusada`. */
export type FichaRecusada = 'ficha_recusada'

export { TEXTO_DA_FICHA_RECUSADA } from '../../regras/fichaRecusada'

/** O campo como chegou, para juntar à mensagem lida. */
export function lerFichaRecusada(valor: Record<string, unknown>): ComFichaRecusada {
  return valor.fichaRecusada === true ? { fichaRecusada: true } : {}
}

/** O motivo que a página mostra: o da ficha recusada vence o do fio. */
export function motivoNaTela<Motivo>(valor: Record<string, unknown>, motivo: Motivo): Motivo | FichaRecusada {
  return valor.fichaRecusada === true ? 'ficha_recusada' : motivo
}
