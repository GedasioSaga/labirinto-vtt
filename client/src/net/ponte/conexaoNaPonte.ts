/**
 * A CONEXÃO DE CADA JOGADOR (22/12/2026, item 38): o `ping` diz quanto a última ida e volta levou, e a tela do mestre mostra
 * ao lado do nome. Só para o mestre: nada disto vai a outro jogador. NEUTRO até a frente H1 encher.
 */
import type { PlayerInfo } from '../hostSession'
import type { PingMessage } from '../protocol'
import type { HostBridgeDeps } from './tiposDaPonte'

export function avisarConexao(
  _deps: Pick<HostBridgeDeps, 'onConexaoDoJogador'>,
  _jogadores: readonly PlayerInfo[],
  _clientId: string,
  _ping: PingMessage,
): void {
  return undefined
}
