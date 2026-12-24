import type { PendingLetter } from './registrosDaSessao'

/** Os pedidos dos jogadores que esperam a resposta do mestre, como a sessão os guarda. */
export interface PedidosAbertos {
  /** Um por jogador, pela chave `playerId`: porta, esconder-se, item, compra, agir numa ficha, disputa da porta, ficha, chamado. */
  umPorJogador: readonly ReadonlyMap<string, unknown>[]
  /** Vários por jogador, pela chave do pedido: a troca com o NPC e a ação no ponto. */
  variosPorJogador: readonly ReadonlyMap<string, { playerId: string }>[]
  bilhetes: ReadonlyMap<string, PendingLetter>
}

/**
 * Algo deste jogador espera o mestre? É o que o "Pedindo" do Grupo conta, junto com a passagem (`travelPending`): antes
 * ele só via a passagem, e o pedido de uma porta trancada ou um chamado deixava o filtro em 0. Pedido novo que espere o
 * mestre entra na lista de `hostSession.ts`.
 */
export function temPedidoAberto(playerId: string, pedidos: PedidosAbertos): boolean {
  if (pedidos.umPorJogador.some((mapa) => mapa.has(playerId))) return true
  if (pedidos.variosPorJogador.some((mapa) => [...mapa.values()].some((pedido) => pedido.playerId === playerId))) return true
  return [...pedidos.bilhetes.values()].some((bilhete) => bilhete.fromPlayerId === playerId)
}
