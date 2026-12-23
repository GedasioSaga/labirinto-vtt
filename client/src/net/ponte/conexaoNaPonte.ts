/**
 * A CONEXÃO DE CADA JOGADOR (22/12/2026, item 38): o `ping` diz quanto a última ida e volta levou, e a tela do mestre mostra
 * ao lado do nome. Só para o mestre: nada disto vai a outro jogador, nem à lista dos jogadores, que grava a mesa no disco
 * a cada mudança. A queda também tira o número (`vigiaDasConexoesNaPonte.ts`).
 */
import type { PlayerInfo } from '../hostSession'
import type { PingMessage } from '../protocol'
import type { HostBridgeDeps } from './tiposDaPonte'

export function avisarConexao(
  deps: Pick<HostBridgeDeps, 'onConexaoDoJogador'>,
  jogadores: readonly PlayerInfo[],
  clientId: string,
  ping: PingMessage,
): void {
  const jogador = jogadores.find((candidato) => candidato.clientId === clientId)
  if (jogador === undefined) return
  // Aba escondida: o navegador segura o ping, e o tempo dele não diz nada da rede. Sem `ms`: a página ainda não mediu.
  deps.onConexaoDoJogador?.(jogador.playerId, ping.away === true ? null : (ping.ms ?? null))
}
